import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useModuleItems } from '../../hooks/useModuleItems';
import SimpleLoading from '../ui/SimpleLoading.jsx';
import LessonHeader from '../Learn/LessonHeader.jsx';
import ConceptExitConfirm from '../modals/ConceptExitConfirm.jsx';
import { getStageInfoForIndex } from '../../utils/moduleStages.js';
import { playTtsAudio, stopAllAudio, unlockMobileAudio } from '../../utils/audioPreloadService.js';
import SstScene, { viewRatio } from './SstScene.jsx';
import { renderClue, applySet } from './scenes.js';
import {
  parseIJ, isSstCard, isBoardQuestion, segmentOf, routeForCard, cardText, speakable, readingMs,
} from './sstLesson.js';
import SstAnswerBuilder from './SstAnswerBuilder.jsx';
import { getCharacterImage } from '../../utils/characterImages.js';

// The Social Science V2 lesson screen. It plays a run of cards: story pages with an animated picture,
// boards whose drawing changes line by line (touch, button, slider), quick questions, clues with the
// clue bag, and the Yaad Hai? recap pages. Questions, the break and Well done use the usual pages.

const NAME_COLOUR = { babloo: '#1E65FA', myra: '#7C3AED', hoshi: '#1E65FA', 'arpit sir': '#0D9488', ruhaan: '#059669' };
const LINK_COLOUR = { BECAUSE: '#2463DC', SO: '#E8552D', BUT: '#6E3AA0', AND: '#0E4B5A', START: '#0E4B5A' };
const nameColour = (s) => NAME_COLOUR[String(s || '').trim().toLowerCase()] || '#14213D';
const FONT = "'Fredoka', 'Nunito', Trebuchet MS, sans-serif";
const ty = (it) => String(it?.type || '').toLowerCase();
const isNarrator = (s) => !s || /^narrat/i.test(String(s).trim());

/** What kind of page a card opens: a story picture, a board step, a recap page. */
const headKind = (it) => {
  const t = ty(it);
  const ij = parseIJ(it);
  if (t === 'comic') return ij.scene || it?.imageUrl ? 'picture' : 'page-title';
  if (t === 'blackboard' || t === 'board' || t === 'blackboard-step') return ij.scene ? 'step' : 'board-title';
  if (t === 'recap-page') return 'recap';
  return null;
};
const isBeat = (it) => {
  const t = ty(it);
  if (headKind(it) && t !== 'recap-page') return false;
  return t === 'story' || t === 'clue' || t === 'recap-page' || t === 'logic-line' || t === 'flash-card' || isBoardQuestion(it);
};
const action = (it) => {
  const ij = parseIJ(it);
  if (Array.isArray(ij.touch)) return { kind: 'touch', at: ij.touch };
  if (ij.button) return { kind: 'button', label: ij.button };
  if (ij.slider) return { kind: 'slider', key: ij.slider.key, label: ij.slider.label || '' };
  return null;
};

export default function SstLessonScreen() {
  const { moduleNumber, index } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { items, loading, error } = useModuleItems(moduleNumber);
  const startIdx = parseInt(index, 10) || 0;
  const [pos, setPos] = useState(startIdx);
  // A new card in the address (Back from a question page, another lesson): start there. Not on first open,
  // or it would undo the step over the title row that the player has just made.
  const lastStart = useRef(`${moduleNumber}:${startIdx}`);
  useEffect(() => {
    const k = `${moduleNumber}:${startIdx}`;
    if (lastStart.current !== k) { lastStart.current = k; setPos(startIdx); }
  }, [startIdx, moduleNumber]);

  const suffix = useMemo(() => {
    const sp = new URLSearchParams(location.search);
    sp.delete('sstWrite');
    const s = sp.toString();
    return s ? `?${s}` : '';
  }, [location.search]);

  const list = items || [];
  const seg = useMemo(() => (list.length ? segmentOf(list, Math.min(pos, list.length - 1)) : { start: 0, end: 0 }), [list, pos]);
  const it = list[pos];

  // ---------- leaving this screen ----------
  const leaveTo = useCallback((idx) => {
    stopAllAudio();
    if (idx >= list.length) {
      const sp = new URLSearchParams(location.search);
      const done = new URLSearchParams();
      done.set('moduleId', String(moduleNumber));
      done.set('chapter', String(moduleNumber));
      ['chapterId', 'unitId', 'title'].forEach((k) => sp.get(k) && done.set(k, sp.get(k)));
      navigate(`/lesson-complete?${done.toString()}`);
      return;
    }
    navigate(`${routeForCard(moduleNumber, list, idx)}${suffix}`);
  }, [list, location.search, moduleNumber, navigate, suffix]);

  // An answer-part reached from the written answer page: go past the parts
  useEffect(() => {
    if (!list.length || ty(it) !== 'answer-part') return;
    let j = pos;
    while (j < list.length && ty(list[j]) === 'answer-part') j += 1;
    leaveTo(j);
  }, [it, list, pos, leaveTo]);

  if (loading) return <SimpleLoading text="Loading lesson..." />;
  if (error || !list.length) return <SimpleLoading text="Could not load this lesson." />;
  if (!it) return <LeaveNow go={() => leaveTo(list.length)} />;
  if (ty(it) === 'answer-part') return <SimpleLoading text="" />;

  if (ty(it) === 'descriptive') {
    return (
      <SstAnswerBuilder
        items={list}
        index={pos}
        moduleNumber={moduleNumber}
        onBack={() => (pos > 0 ? navigate(`${routeForCard(moduleNumber, list, pos - 1)}${suffix}`) : navigate('/learn'))}
        onWrite={() => {
          const sp = new URLSearchParams(location.search);
          sp.set('sstWrite', '1');
          navigate(`/learn/module/${moduleNumber}/descriptive/${pos}?${sp.toString()}`);
        }}
      />
    );
  }

  return (
    <SegmentPlayer
      key={`${moduleNumber}:${seg.start}`}
      items={list}
      seg={seg}
      pos={pos}
      setPos={setPos}
      moduleNumber={moduleNumber}
      leaveTo={leaveTo}
      onBackOut={() => {
        if (seg.start > 0) navigate(`${routeForCard(moduleNumber, list, seg.start - 1)}${suffix}`);
        else return 'exit';
        return null;
      }}
    />
  );
}

function SegmentPlayer({ items, seg, pos, setPos, moduleNumber, leaveTo, onBackOut }) {
  const it = items[pos];
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState('speaking'); // speaking | waiting | idle
  const [acted, setActed] = useState(() => new Set());
  const [busyUntil, setBusyUntil] = useState(0);
  const [slide, setSlide] = useState(null); // live slider value
  const [replay, setReplay] = useState(0);
  const [exitOpen, setExitOpen] = useState(false);
  const tok = useRef(0);

  // keep the URL on the card being played, so leaving and coming back resumes here
  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      u.pathname = `/learn/module/${moduleNumber}/sst/${pos}`;
      window.history.replaceState(window.history.state, '', u.toString());
    } catch { /* ignore */ }
  }, [pos, moduleNumber]);

  // ---------- voice ----------
  const hush = useCallback(() => {
    tok.current += 1;
    stopAllAudio();
    try { window.speechSynthesis?.cancel(); } catch { /* ignore */ }
  }, []);
  const say = useCallback((text, speaker, onEnd) => {
    const my = ++tok.current;
    const s = speakable(text);
    let done = false;
    const fin = () => {
      if (done || my !== tok.current) return;
      done = true;
      clearTimeout(guard);
      onEnd?.();
    };
    const guard = setTimeout(fin, readingMs(s) + 15000);
    if (!s) { setTimeout(fin, 250); return; }
    playTtsAudio(s, isNarrator(speaker) ? 'Narrator' : speaker, fin);
  }, []);
  useEffect(() => () => hush(), [hush]);
  useEffect(() => {
    const onVis = () => { if (document.hidden) hush(); else setReplay((n) => n + 1); };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [hush]);

  // ---------- the page this card belongs to ----------
  const headIdx = useMemo(() => {
    for (let j = pos; j >= seg.start; j -= 1) {
      const k = headKind(items[j]);
      if (k === 'picture' || k === 'step' || k === 'recap') return j;
      if (k === 'page-title' || k === 'board-title') return j;
    }
    return seg.start;
  }, [items, pos, seg.start]);
  const head = items[headIdx];
  const mode = (() => {
    const k = headKind(head);
    if (k === 'step' || k === 'board-title') return 'board';
    if (k === 'recap') return 'recap';
    return 'story';
  })();

  const nextHeadAfter = (j) => {
    for (let x = j + 1; x < seg.end; x += 1) if (headKind(items[x])) return x;
    return seg.end;
  };

  // ---------- moving ----------
  const nextBeat = useCallback((from) => {
    for (let j = from + 1; j < seg.end; j += 1) if (isBeat(items[j])) return j;
    return seg.end;
  }, [items, seg.end]);

  const goTo = useCallback((j) => {
    hush();
    setSlide(null);
    if (j >= seg.end) { leaveTo(seg.end); return; }
    setPos(j);
  }, [hush, leaveTo, seg.end, setPos]);

  // Not a card to play (a title or a picture row): step over it
  useEffect(() => {
    if (it && !isBeat(it)) {
      const j = nextBeat(pos);
      if (j >= seg.end) leaveTo(seg.end); else setPos(j);
    }
  }, [it, pos, nextBeat, seg.end, leaveTo, setPos]);

  // A run of flash cards plays as one beat: stand on its first card
  const cardRun = useMemo(() => {
    if (ty(it) !== 'flash-card') return null;
    let a = pos; while (a > seg.start && ty(items[a - 1]) === 'flash-card') a -= 1;
    let b = pos; while (b + 1 < seg.end && ty(items[b + 1]) === 'flash-card') b += 1;
    return { a, b };
  }, [it, items, pos, seg.start, seg.end]);

  /** After a line: wait for the child's action, or play on (inside the same page only). */
  const afterLine = useCallback(() => {
    const act = action(it);
    if (act && !acted.has(pos)) { setPhase('waiting'); return; }
    const j = nextBeat(cardRun ? cardRun.b : pos);
    const sameHead = nextHeadAfter(pos) > j;
    const opensNow = j < seg.end && (ty(items[j]) === 'clue' || isBoardQuestion(items[j]));
    if (playing && j < seg.end && (sameHead || opensNow)) { setPos(j); return; }
    setPhase('idle');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [it, acted, pos, nextBeat, cardRun, playing, items, seg.end, setPos]);

  // Arriving on a card
  useEffect(() => {
    if (!it || !isBeat(it)) return;
    if (!playing) { setPhase('idle'); return; }
    const t = ty(it);
    if (t === 'clue') { setPhase('waiting'); return; }
    if (t === 'flash-card') { setPhase('idle'); return; }
    if (isBoardQuestion(it)) { setPhase('waiting'); say(cardText(it), it.speaker || 'Arpit Sir'); return; }
    setPhase('speaking');
    say(cardText(it), it.speaker || (t === 'story' ? 'Narrator' : 'Hoshi'), afterLine);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos, replay, playing]);

  // ---------- the child's action on a board line ----------
  const doAction = useCallback(() => {
    if (acted.has(pos)) return;
    const ij = parseIJ(it);
    const ms = Number(ij.duration_ms) || 700;
    hush();
    setActed((s) => new Set(s).add(pos));
    setSlide(null);
    setBusyUntil(Date.now() + ms);
    setPhase('speaking');
    window.setTimeout(() => {
      const j = nextBeat(pos);
      if (j < seg.end && nextHeadAfter(pos) > j) setPos(j);
      else setPhase('idle');
    }, ms + 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acted, pos, it, hush, nextBeat, seg.end, setPos]);

  // ---------- board state: start of the step + every change up to this line ----------
  const stepIdx = mode === 'board' && headKind(head) === 'step' ? headIdx : null;
  const [qDone, setQDone] = useState(() => new Set());
  const boardState = useMemo(() => {
    if (stepIdx == null) return null;
    const ij = parseIJ(items[stepIdx]);
    const st = JSON.parse(JSON.stringify(ij.start || {}));
    for (let j = stepIdx + 1; j <= pos && j < seg.end; j += 1) {
      const row = items[j];
      const rij = parseIJ(row);
      if (!rij.set) continue;
      if (j < pos) { applySet(st, rij.set); continue; }
      // the line being played: its change shows now, or after the child's action / the right answer
      if (isBoardQuestion(row)) { if (qDone.has(j)) applySet(st, rij.set); continue; }
      if (!action(row) || acted.has(j)) applySet(st, rij.set);
    }
    if (slide && action(it)?.kind === 'slider') st[action(it).key] = slide.v;
    return st;
  }, [stepIdx, items, pos, seg.end, acted, qDone, slide, it]);

  const keyLine = useMemo(() => {
    if (stepIdx == null) return '';
    let w = '';
    for (let j = stepIdx + 1; j <= pos && j < seg.end; j += 1) {
      const rij = parseIJ(items[j]);
      if (rij.write && (j < pos || !action(items[j]) || acted.has(j))) w = rij.write;
    }
    return w;
  }, [stepIdx, items, pos, seg.end, acted]);

  // ---------- controls ----------
  const busy = Date.now() < busyUntil;
  const onNext = useCallback(() => {
    unlockMobileAudio();
    if (Date.now() < busyUntil) return;
    if (ty(it) === 'clue') return; // the clue has its own buttons
    if (isBoardQuestion(it) && !qDone.has(pos)) return;
    if (action(it) && !acted.has(pos)) { doAction(); return; }
    goTo(nextBeat(cardRun ? cardRun.b : pos));
  }, [busyUntil, it, qDone, pos, acted, doAction, goTo, nextBeat, cardRun]);

  const onPrev = useCallback(() => {
    for (let j = (cardRun ? cardRun.a : pos) - 1; j >= seg.start; j -= 1) {
      if (isBeat(items[j]) && !(ty(items[j]) === 'flash-card' && ty(items[j - 1]) === 'flash-card')) {
        hush();
        setActed((s) => { const n = new Set(s); n.delete(j); return n; });
        setQDone((s) => { const n = new Set(s); n.delete(j); return n; });
        setPos(j);
        return;
      }
    }
    if (onBackOut() === 'exit') setExitOpen(true);
  }, [cardRun, pos, seg.start, items, hush, setPos, onBackOut]);

  const togglePlay = () => {
    if (playing) { hush(); setPlaying(false); setPhase('idle'); } else { setPlaying(true); setReplay((n) => n + 1); }
  };

  // ---------- clues ----------
  const clueIdx = useMemo(() => items.map((x, j) => (ty(x) === 'clue' ? j : -1)).filter((j) => j >= 0), [items]);
  const bagKey = `sst_bag_${moduleNumber}`;
  const [kept, setKept] = useState(() => {
    try { return new Set(JSON.parse(sessionStorage.getItem(bagKey) || '[]')); } catch { return new Set(); }
  });
  useEffect(() => { try { sessionStorage.setItem(bagKey, JSON.stringify([...kept])); } catch { /* ignore */ } }, [kept, bagKey]);
  const found = useMemo(() => new Set([...kept, ...clueIdx.filter((j) => j < pos)]), [kept, clueIdx, pos]);
  const [bagOpen, setBagOpen] = useState(false);
  const [clueOpen, setClueOpen] = useState(false);
  useEffect(() => { setClueOpen(false); }, [pos]);
  const bag = clueIdx.length ? (
    <button
      type="button"
      onClick={() => { hush(); setBagOpen(true); }}
      className="absolute top-2 right-2 z-10 w-12 h-12 rounded-full bg-[#FFE14D] border-[3px] border-[#2E1F0A] flex items-center justify-center shadow-md"
      aria-label="Clue bag"
      data-sst-bag
    >
      <span className="text-xl" aria-hidden="true">🎒</span>
      <b className="absolute -top-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full bg-[#E5392C] text-white text-xs font-black flex items-center justify-center">{found.size}</b>
    </button>
  ) : null;

  let pageTitle = '';
  const isWide = typeof window !== 'undefined' && window.innerWidth >= 768;
  const line = isBeat(it) && ty(it) === 'story' ? it : null;
  const act = line ? action(line) : null;
  const waitingAct = act && !acted.has(pos) && phase === 'waiting';

  // ---------- pictures ----------
  const pic = (row, cls = '') => {
    const ij = parseIJ(row);
    if (!ij.scene && !row?.imageUrl) return null;
    return (
      <div className={`relative w-full rounded-2xl overflow-hidden border-[3px] border-[#2E1F0A] bg-white ${cls}`} style={{ aspectRatio: String(viewRatio(ij.view)) }}>
        <SstScene scene={ij.scene} state={ij.state || ij.start} view={ij.view} cast={ij.cast} fallback={row?.imageUrl || ''} />
      </div>
    );
  };

  let body = null;
  if (mode === 'story') {
    let picRow = null; let title = '';
    for (let j = pos; j >= seg.start; j -= 1) {
      const k = headKind(items[j]);
      if (k === 'picture' && !picRow) picRow = items[j];
      if (k === 'page-title') { title = cardText(items[j]); break; }
      if (k === 'step' || k === 'recap' || k === 'board-title') break;
    }
    const lines = [];
    for (let j = headIdx; j <= pos && j < seg.end; j += 1) if (ty(items[j]) === 'story') lines.push([j, items[j]]);
    pageTitle = title;
    const ratio = picRow ? viewRatio(parseIJ(picRow).view) : 1;
    body = (
      <div className="flex-1 flex flex-col md:flex-row md:items-center md:gap-6 px-2.5 sm:px-5 md:px-6 pt-2.5 pb-28 md:pb-28 bg-[#FEFEF6]" data-sst-story>
        {picRow && (
          <div className="w-full md:w-1/2 lg:w-7/12 flex-shrink-0 flex justify-center">
            <div className="relative w-full rounded-[18px] overflow-hidden border-2 border-[#CFCDC6] shadow-[0_4px_0_#CFCDC6] bg-white"
              style={{ aspectRatio: String(ratio), maxWidth: `calc(${isWide ? 70 : 36}dvh * ${ratio})` }}>
              <SstScene scene={parseIJ(picRow).scene} state={parseIJ(picRow).state || parseIJ(picRow).start} view={parseIJ(picRow).view} cast={parseIJ(picRow).cast} fallback={picRow?.imageUrl || ''} />
              {bag}
            </div>
          </div>
        )}
        <div className={`flex-1 flex flex-col gap-2.5 sm:gap-3.5 mt-2.5 md:mt-0 min-w-0 ${picRow ? '' : 'md:max-w-3xl md:mx-auto w-full'}`}>
          {lines.map(([j, l]) => <Line key={j} row={l} active={j === pos} />)}
        </div>
      </div>
    );
  } else if (mode === 'board') {
    let titleRow = null; const steps = [];
    for (let j = headIdx; j >= seg.start; j -= 1) { if (headKind(items[j]) === 'board-title') { titleRow = items[j]; break; } }
    const from = titleRow ? items.indexOf(titleRow) : headIdx;
    for (let j = from; j < seg.end; j += 1) {
      const k = headKind(items[j]);
      if (k === 'step') steps.push(j);
      else if (k && k !== 'board-title') break;
      else if (k === 'board-title' && j !== from) break;
    }
    const ij = stepIdx != null ? parseIJ(items[stepIdx]) : {};
    const view = ij.view || '0 0 360 270';
    const vb = view.split(/[\s,]+/).map(Number);
    const dur = Number(parseIJ(it).duration_ms) || 700;
    body = (
      <div className="flex-1 flex flex-col gap-2 sm:gap-3 px-2.5 sm:px-4 pb-28 bg-[#0E1724]" data-sst-board>
        {steps.length > 1 && (
          <div className="flex gap-2 sm:gap-3 overflow-x-auto pt-1 no-scrollbar">
            {steps.map((s, n) => {
              const on = s === stepIdx; const done = s < (stepIdx ?? -1);
              return (
                <button key={s} type="button" onClick={() => { const j = nextBeat(s); goTo(j); }}
                  style={{ fontFamily: "'Nunito', system-ui, sans-serif" }}
                  className={`shrink-0 flex items-center gap-2 rounded-lg sm:rounded-2xl px-3 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-black uppercase tracking-wide border sm:border-2 whitespace-nowrap ${on ? 'bg-[#122238] text-white border-[#1F6FE5] shadow-[0_0_14px_rgba(31,111,229,0.4)]' : 'bg-[#121E2B] text-[#9BB4CE] border-[#1E2E40] opacity-80'}`}>
                  <span className={`w-5 h-5 sm:w-7 sm:h-7 rounded-full flex items-center justify-center text-xs font-black ${on ? 'bg-[#1F6FE5] text-white shadow-[0_0_10px_rgba(31,111,229,0.7)]' : done ? 'bg-emerald-500 text-white' : 'bg-[#1F3144] text-slate-300'}`}>{n + 1}</span>
                  <span className="max-w-[140px] truncate">{cardText(items[s])}</span>
                </button>
              );
            })}
          </div>
        )}
        {stepIdx != null && (
          <div className="relative mx-auto rounded-[18px] sm:rounded-[26px] overflow-hidden bg-white" style={{ aspectRatio: String(viewRatio(view)), width: `min(100%, calc(40dvh * ${viewRatio(view)}))`, border: '1.5px solid rgba(255,255,255,0.16)', boxShadow: '0 0 0 1px rgba(255,255,255,0.08), 0 0 30px rgba(124,211,255,0.12), 0 24px 48px rgba(0,0,0,0.9)' }}>
            <SstScene scene={ij.scene} state={boardState} view={view} durationMs={slide ? 0 : dur} fallback={items[stepIdx]?.imageUrl || ''} />
            {bag}
            {waitingAct && act.kind === 'touch' && (
              <button type="button" onClick={doAction} aria-label="Touch here" data-sst-touch
                className="absolute w-[50px] h-[50px] -ml-[25px] -mt-[25px] rounded-full bg-[#E8552D]/80 border-[3px] border-white ring-[3px] ring-[#2E1F0A] animate-pulse"
                style={{ left: `${((act.at[0] - vb[0]) / vb[2]) * 100}%`, top: `${((act.at[1] - vb[1]) / vb[3]) * 100}%` }} />
            )}
          </div>
        )}
        <div style={{ fontFamily: FONT }}
          className={`rounded-[14px] px-3 py-2 min-h-[40px] text-center font-semibold text-[15px] sm:text-[17px] leading-snug border ${keyLine ? 'bg-amber-400/15 text-amber-300 border-amber-400/40' : 'bg-[#121E2B] text-[#9BB4CE] border-[#1E2E40]'}`} data-sst-strip>
          {keyLine || cardText(items[stepIdx ?? headIdx])}
        </div>
        {line && <Line row={line} active board />}
        {waitingAct && act.kind !== 'touch' && (
          <div className="rounded-[20px] border border-[#1F6FE5]/40 bg-[#0E1A29]/95 p-3.5 shadow-[0_8px_30px_rgba(0,0,0,0.6)]" data-sst-panel>
            {act.kind === 'button' && (
              <button type="button" onClick={doAction} className="w-full rounded-xl bg-[#1F6FE5] hover:bg-[#185BC5] border border-[#7CD3FF]/30 text-white font-black py-2.5 shadow-[0_4px_20px_rgba(31,111,229,0.45)] active:scale-95">{act.label}</button>
            )}
            {act.kind === 'slider' && (
              <label className="block">
                <span className="block text-xs sm:text-sm font-black uppercase tracking-wider text-amber-300 mb-2">{act.label}</span>
                <input type="range" min="0" max="1" step="0.01" defaultValue="0" className="w-full accent-amber-400"
                  onChange={(e) => { const v = Number(e.target.value); setSlide({ v }); if (v >= 0.96) doAction(); }} />
              </label>
            )}
          </div>
        )}
        {isBoardQuestion(it) && (
          <BoardQuestion
            key={pos}
            row={it}
            say={say}
            onRight={() => setQDone((s) => new Set(s).add(pos))}
            onDone={() => { const j = nextBeat(pos); goTo(j); }}
            busy={busy}
          />
        )}
      </div>
    );
  } else {
    // Yaad Hai? page: big question, logic lines one by one, then the cards
    const lines = []; const cards = [];
    for (let j = headIdx + 1; j < seg.end; j += 1) {
      const t = ty(items[j]);
      if (headKind(items[j])) break;
      if (t === 'logic-line' && j <= pos) lines.push([j, items[j]]);
      if (t === 'flash-card' && cardRun && j >= cardRun.a && j <= cardRun.b) cards.push([j, items[j]]);
    }
    body = (
      <div className="flex-1 flex flex-col gap-3 px-4 pb-28" style={{ background: 'linear-gradient(#EFE4FA,#DCEBFF,#FFF3D6)' }} data-sst-recap>
        <div className="pt-2">
          <span className="inline-block rounded-full bg-[#7A2EC0] text-white text-xs font-black px-3 py-1">{head?.cardTitle || 'Yaad Hai?'}</span>
          <h2 className="mt-2 text-xl font-black text-[#14213D] leading-snug">{cardText(head)}</h2>
        </div>
        <div className="flex flex-col gap-2">
          {lines.map(([j, l]) => (
            <div key={j} className={`flex items-start gap-2 rounded-xl bg-white/85 px-3 py-2 border-2 ${j === pos ? 'border-[#E8552D]' : 'border-transparent'}`}>
              <b className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black text-white" style={{ background: LINK_COLOUR[String(l.cardTitle || '').toUpperCase()] || '#0E4B5A' }}>{l.cardTitle}</b>
              <span className="text-[15px] font-bold text-[#14213D]">{cardText(l)}</span>
            </div>
          ))}
        </div>
        {cards.length > 0 && (
          <div className="grid grid-cols-2 gap-3" data-sst-cards>
            {cards.map(([j, c]) => <FlashCard key={j} row={c} say={say} hush={hush} />)}
          </div>
        )}
      </div>
    );
  }

  // ---------- header ----------
  const stageInfo = getStageInfoForIndex(items, pos);
  const header = (
    <LessonHeader
      onBack={onPrev}
      title={mode === 'board' ? 'BOARD TIME' : mode === 'recap' ? 'YAAD HAI?' : (pageTitle || 'STORY')}
      currentIndex={pos}
      total={items.length}
      stageInfo={stageInfo}
      theme={mode === 'board' ? 'blackboard' : 'light'}
      onSkip={() => leaveTo(seg.end)}
    />
  );

  const dark = mode === 'board';
  const width = mode === 'story' ? 'max-w-full md:max-w-5xl' : mode === 'board' ? 'max-w-full md:max-w-3xl' : 'max-w-[430px]';
  const clueRow = ty(it) === 'clue' ? it : null;
  const nextLabel = waitingAct ? (act.kind === 'button' ? act.label : act.kind === 'slider' ? 'Do it for me' : 'Touch it for me') : 'Next';
  const hideNext = clueRow || (isBoardQuestion(it) && !qDone.has(pos));

  return (
    <div className={`min-h-[100dvh] flex flex-col ${dark ? 'bg-[#0E1724]' : mode === 'story' ? 'bg-[#FEFEF6]' : 'bg-[#F4F8FB]'}`}>
      <div className={`w-full mx-auto flex-1 flex flex-col relative ${width}`}>
        {header}
        {body}
        {clueRow && (
          <ClueSheet
            row={clueRow}
            open={clueOpen}
            onOpen={() => { setClueOpen(true); say(cardText(clueRow), clueRow.speaker || 'Myra'); }}
            onKeep={() => { hush(); setKept((s) => new Set(s).add(pos)); setClueOpen(false); goTo(nextBeat(pos)); }}
          />
        )}
        {bagOpen && <ClueBag items={items} clueIdx={clueIdx} found={found} onClose={() => setBagOpen(false)} />}
        {!hideNext && (
          <div className="fixed bottom-0 left-0 right-0 z-20">
            <div className={`mx-auto px-3 sm:px-6 pb-3 sm:pb-5 pt-2 flex items-center gap-2 ${width} ${dark ? 'bg-gradient-to-t from-[#0E1724] via-[#0E1724]/95 to-transparent' : mode === 'story' ? 'bg-[#FEFEF6] border-t border-[#D5E0EC]' : 'bg-gradient-to-t from-white via-white/90 to-transparent'}`}>
              <button type="button" onClick={onPrev} aria-label="Back one line" className={`w-12 h-12 rounded-[16px] font-black ${dark ? 'bg-[#0D1623] border border-white/10 text-slate-200' : 'bg-white border-2 border-[#CFCDC6] shadow-[0_2px_0_#CFCDC6] text-[#152238]'}`}>‹</button>
              <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} data-sst-play className={`w-12 h-12 rounded-[16px] font-black ${dark ? 'bg-[#0D1623] border border-white/10 text-slate-200' : 'bg-white border-2 border-[#CFCDC6] shadow-[0_2px_0_#CFCDC6] text-[#152238]'}`}>{playing ? '❚❚' : '▶'}</button>
              <button type="button" onClick={onNext} disabled={busy} data-sst-next
                className={`flex-1 h-12 rounded-[16px] font-black text-white text-lg italic uppercase tracking-wider bg-[#1F6FE5] hover:bg-[#185BC5] border-2 border-[#7CD3FF]/60 transition-all ${dark ? 'shadow-[0_4px_20px_rgba(31,111,229,0.45)]' : 'shadow-[0_4px_0_#1550B0]'} ${phase === 'idle' || waitingAct ? '' : 'opacity-90'} ${busy ? 'opacity-60' : ''}`}>
                {nextLabel}
              </button>
            </div>
          </div>
        )}
      </div>
      {exitOpen && <ConceptExitConfirm isOpen onClose={() => setExitOpen(false)} onConfirm={() => window.history.length > 1 ? window.history.back() : window.location.assign('/learn')} />}
    </div>
  );
}

function LeaveNow({ go }) {
  useEffect(() => { go(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function Line({ row, active, board = false }) {
  const sp = row?.speaker;
  const text = cardText(row);
  if (board) {
    // Board line: dark card with a round face, as on the Science board
    return (
      <div className={`w-full bg-[#0A111A]/85 rounded-[16px] sm:rounded-[22px] p-2 sm:p-2.5 flex items-start gap-2 sm:gap-3 border ${active ? 'border-[#1F6FE5] shadow-[0_0_24px_rgba(31,111,229,0.32)]' : 'border-white/10 opacity-75'}`} data-sst-line={active ? 'active' : undefined}>
        <div className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-[#182332] flex-shrink-0 ${active ? 'border-2 border-[#1F6FE5]' : 'border border-white/20'}`}>
          <img src={getCharacterImage(sp || 'arpit sir', 'arpit_sir')} alt={sp || 'Teacher'} className="w-full h-full object-cover" />
        </div>
        <div className="flex-1 min-w-0">
          <span style={{ fontFamily: "'Nunito', sans-serif" }} className="block text-[11px] sm:text-xs font-black uppercase tracking-wider text-[#1F6FE5]">{sp || 'Arpit Sir'}</span>
          <p style={{ fontFamily: FONT }} className="text-[15px] sm:text-[17px] md:text-[19px] font-medium leading-[1.32] text-white">{text}</p>
        </div>
      </div>
    );
  }
  if (isNarrator(sp)) {
    // Story narration: the yellow caption card of the Science comic
    return (
      <div className={`w-full p-3.5 sm:p-4 md:p-5 rounded-[16px] sm:rounded-[18px] bg-[#FEF08A] border-2 border-[#EAB308] shadow-[0_3px_0_0_#CA8A04] transition-all ${active ? 'ring-2 ring-amber-400 -translate-y-0.5' : 'opacity-90'}`} data-sst-line={active ? 'active' : undefined}>
        <p style={{ fontFamily: FONT }} className="text-[15px] sm:text-[18px] md:text-[19px] font-medium leading-[1.38] text-[#292524]">{text}</p>
      </div>
    );
  }
  // Story speech: white card with the speaker's face, as in the Science comic
  return (
    <div className={`w-full flex items-center gap-2.5 sm:gap-[14px] p-2.5 sm:p-3.5 rounded-[16px] sm:rounded-[18px] bg-white border-2 transition-all ${active ? 'border-[#1F6FE5] shadow-[0_4px_16px_rgba(31,111,229,0.18)] -translate-y-0.5 ring-2 ring-[#7CD3FF]/50' : 'border-[#CFCDC6] opacity-90'}`} data-sst-line={active ? 'active' : undefined}>
      <div className="flex-shrink-0 w-11 h-11 sm:w-16 sm:h-16 rounded-[12px] sm:rounded-[14px] overflow-hidden border border-[#CFCDC6]/70 bg-[#EEF4FB]">
        <img src={getCharacterImage(sp, 'hoshi')} alt={sp} className="w-full h-full object-cover" />
      </div>
      <div className="flex-1 min-w-0">
        <span style={{ fontFamily: FONT, color: nameColour(sp) }} className="block text-[16px] sm:text-[22px] font-bold leading-tight">{sp}</span>
        <p style={{ fontFamily: FONT }} className="text-[15px] sm:text-[18px] md:text-[19px] font-medium leading-[1.32] text-[#152238]">{text}</p>
      </div>
    </div>
  );
}

function BoardQuestion({ row, say, onRight, onDone }) {
  const ij = parseIJ(row);
  const react = ij.react || {};
  const options = Array.isArray(row.options) ? row.options : [];
  const anyAnswer = !!ij.any_answer;
  const [off, setOff] = useState(() => new Set());
  const [right, setRight] = useState(null);
  const [reply, setReply] = useState('');
  const pick = (o) => {
    if (right || off.has(o)) return;
    const ok = anyAnswer || String(o).trim() === String(row.answer || '').trim();
    const r = react[o] || (ok ? 'Yes!' : 'Try again.');
    setReply(r);
    if (ok) {
      setRight(o);
      onRight();
      say(r, row.speaker || 'Arpit Sir', () => onDone());
    } else {
      setOff((s) => new Set(s).add(o));
      say(r, row.speaker || 'Arpit Sir');
    }
  };
  return (
    <div className="fixed inset-x-0 bottom-0 z-30" data-sst-question>
      <div className="max-w-3xl mx-auto rounded-t-3xl bg-[#0E1A29] border-t-2 border-x border-[#1F6FE5]/50 shadow-[0_-8px_30px_rgba(0,0,0,0.6)] p-4 pb-6">
        <b className="block text-xs font-black uppercase tracking-wider text-amber-300">⚡ Quick question · {row.speaker || 'Arpit Sir'}</b>
        <p style={{ fontFamily: FONT }} className="text-[17px] font-medium text-white mb-3">{cardText(row)}</p>
        <div className="flex flex-col gap-2">
          {options.map((o) => {
            const isOff = off.has(o); const isRight = right === o;
            return (
              <button key={o} type="button" onClick={() => pick(o)} disabled={isOff || !!right}
                className={`text-left rounded-xl border-2 px-3 py-2.5 font-bold ${isRight ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : isOff ? 'border-red-400/70 bg-red-500/15 text-red-200 opacity-70' : 'border-[#1E2E40] bg-[#121E2B] text-slate-100'}`}>
                {o}
              </button>
            );
          })}
        </div>
        {reply && <p className={`mt-3 text-sm font-bold ${right ? 'text-emerald-300' : 'text-red-300'}`}>{reply}</p>}
        {right && (
          <button type="button" onClick={onDone} className="mt-3 w-full h-12 rounded-[16px] bg-[#1F6FE5] border border-[#7CD3FF]/30 text-white font-black uppercase shadow-[0_4px_20px_rgba(31,111,229,0.45)]">Continue</button>
        )}
      </div>
    </div>
  );
}

function FlashCard({ row, say, hush }) {
  const [open, setOpen] = useState(false);
  const ij = parseIJ(row);
  const flip = () => {
    if (open) { hush(); setOpen(false); return; }
    setOpen(true);
    const trick = String(row.explanation || '').trim();
    say(`${row.cardTitle || ''}. ${cardText(row)}${trick ? `. Trick: ${trick}` : ''}`, 'Hoshi');
  };
  return (
    <button type="button" onClick={flip} data-sst-card={open ? 'open' : 'closed'}
      className="text-left rounded-2xl border-[3px] border-[#14213D] bg-white overflow-hidden shadow-[0_3px_0_0_#14213D] min-h-[150px] flex flex-col">
      {!open ? (
        <>
          {(ij.scene || row.imageUrl) && (
            <div className="w-full bg-[#EAF6FF]" style={{ aspectRatio: String(viewRatio(ij.view)) }}>
              <SstScene scene={ij.scene} state={ij.state} view={ij.view} fallback={row.imageUrl || ''} />
            </div>
          )}
          <div className="p-2 flex-1 flex flex-col justify-center">
            <b className="text-sm font-black text-[#14213D] leading-tight">{row.cardTitle}</b>
            <span className="text-[11px] font-bold text-slate-500">Tap to open</span>
          </div>
        </>
      ) : (
        <>
          <div className="p-2 flex-1">
            <b className="block text-sm font-black text-[#14213D] leading-tight mb-1">{row.cardTitle}</b>
            <span className="text-[13px] font-bold text-[#14213D] leading-snug">{cardText(row)}</span>
          </div>
          {row.explanation && <div className="bg-[#FFE14D] px-2 py-1.5 text-[12px] font-black text-[#2E1F0A]">Trick: {row.explanation}</div>}
        </>
      )}
    </button>
  );
}

function ClueSheet({ row, open, onOpen, onKeep }) {
  const ij = parseIJ(row);
  let art = '';
  try { art = ij.drawing ? renderClue(ij.drawing, open) : ''; } catch { art = ''; }
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-5" style={{ background: 'rgba(10,29,43,0.85)' }} data-sst-clue={open ? 'open' : 'closed'}>
      <div className="w-full max-w-[400px] flex flex-col items-center gap-3">
        <b className="text-[#FFE14D] text-lg font-black">{row.cardTitle || 'A clue!'}</b>
        <button type="button" onClick={open ? undefined : onOpen} className="w-full aspect-[300/240] [&>svg]:w-full [&>svg]:h-full" aria-label={open ? row.cardTitle : 'Open the clue'}
          dangerouslySetInnerHTML={art ? { __html: art } : undefined}>
          {art ? undefined : <span className="text-6xl">{open ? '📜' : '✉️'}</span>}
        </button>
        {open && <p className="rounded-xl bg-white px-3 py-2 text-[15px] font-bold text-[#14213D]"><b style={{ color: nameColour(row.speaker) }}>{row.speaker}: </b>{cardText(row)}</p>}
        <button type="button" onClick={open ? onKeep : onOpen}
          className="w-full h-12 rounded-xl bg-[#FFE14D] border-[3px] border-[#2E1F0A] text-[#2E1F0A] font-black">
          {open ? (ij.keep_button || 'Keep it in the clue bag') : (ij.button || 'Open it')}
        </button>
      </div>
    </div>
  );
}

function ClueBag({ items, clueIdx, found, onClose }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center" style={{ background: 'rgba(10,29,43,0.7)' }} onClick={onClose} data-sst-bag-open>
      <div className="w-full max-w-[430px] rounded-t-3xl sm:rounded-3xl bg-white p-4 pb-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-3">
          <b className="text-lg font-black text-[#14213D]">🎒 Clue bag · {found.size} of {clueIdx.length}</b>
          <button type="button" onClick={onClose} className="w-9 h-9 rounded-full bg-slate-100 font-black" aria-label="Close">✕</button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {clueIdx.map((j) => {
            const c = items[j]; const has = found.has(j); const ij = parseIJ(c);
            let art = '';
            try { art = has && ij.drawing ? renderClue(ij.drawing, true) : ''; } catch { art = ''; }
            return (
              <div key={j} className={`rounded-xl border-2 p-1.5 ${has ? 'border-[#2E1F0A] bg-[#FFF8DC]' : 'border-dashed border-slate-300 bg-slate-50'}`}>
                <div className="aspect-[300/240] [&>svg]:w-full [&>svg]:h-full" dangerouslySetInnerHTML={art ? { __html: art } : undefined}>{art ? undefined : <span className="block text-center text-2xl text-slate-300 pt-3">?</span>}</div>
                <span className="block text-[11px] font-black text-center text-[#14213D] truncate">{has ? c.cardTitle : 'Not found yet'}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export { isSstCard };
