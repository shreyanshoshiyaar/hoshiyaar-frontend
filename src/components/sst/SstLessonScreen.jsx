import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useModuleItems } from '../../hooks/useModuleItems';
import SimpleLoading from '../ui/SimpleLoading.jsx';
import LessonHeader from '../Learn/LessonHeader.jsx';
import ConceptExitConfirm from '../modals/ConceptExitConfirm.jsx';
import { getStageInfoForIndex } from '../../utils/moduleStages.js';
import { playTtsAudio, stopAllAudio, unlockMobileAudio, prefetchTts } from '../../utils/audioPreloadService.js';
import { ttsQuery } from '../../utils/lessonLanguage.js';
import { getApiBase } from '../../utils/apiBase.js';
import SstScene, { viewRatio } from './SstScene.jsx';
import { renderClue, applySet, loadKit, kitOfItems, activeKitId, personOf } from './kits.js';
import {
  parseIJ, isSstCard, isBoardQuestion, segmentOf, routeForCard, cardText, speakable, readingMs,
} from './sstLesson.js';
import SstAnswerBuilder from './SstAnswerBuilder.jsx';
import { getCharacterImage } from '../../utils/characterImages.js';

// The Social Science V2 lesson screen. It plays a run of cards: story pages with an animated picture,
// boards whose drawing changes line by line (touch, button, slider), quick questions, clues with the
// clue bag, and the Yaad Hai? recap pages. Questions, the break and Well done use the usual pages.

const NAME_COLOUR = { babloo: '#2463DC', myra: '#7A2EC0', hoshi: '#0F7CA8', 'arpit sir': '#A8481A', ruhaan: '#0E7A3A', aaji: '#A63C6A', gargi: '#0E7A6B', 'shinde kaka': '#7A4A10', raghu: '#39425E', 'somi tai': '#B3261E', gauri: '#A63C6A', 'chhata chacha': '#8C2A1E', 'sarpanch ji': '#1C6B3A', 'secretary ji': '#2B5580', 'patwari ji': '#7A4A12', sonu: '#8A5A00', "sonu's baba": '#4A5A2A', 'zila president': '#9A3412', "gauri's dadi": '#6E3AA0', 'dolly aunty': '#A63C6A', 'iqbal uncle': '#2F6B3F', 'shabana ji': '#0E6B72', 'lata ji': '#8A4B00', 'nani': '#9C3D10', 'mausaji': '#5A4A00', 'kamla ji': '#1F6B3A', 'karthik': '#1C4E9C', 'anita': '#7A2E8A', 'sameer': '#23693A', 'anu': '#B23A6F', 'kabir': '#8A5200', 'geeta aunty': '#2F5597', 'dadaji': '#8A4B16', "anu's maa": '#A3266B', 'rohan': '#3E7A1F', 'kavya': '#13706F', 'chachi': '#2F7A3A', 'chacha': '#9C5200', 'sahil': '#3B6E22', 'farmer': '#8A5A00', 'rajesh uncle': '#1F5F99', 'harpreet ji': '#A8481A', 'nanu': '#7A4A00', 'kanji kaka': '#B4500B', 'rafiq chacha': '#1F5FB0', 'rosy aunty': '#B3265A', 'murugan uncle': '#3F6B1E', 'farida didi': '#8A5A00', 'jasuben': '#1B6B3A', 'gopal bhai': '#14706A', deepa: '#A3245C', dadi: '#5E3B1E', 'salma chachi': '#0B6B5E', rukma: '#B0331C', amma: '#A3261B', 'tc uncle': '#26314F', montu: '#5E3B1E' };
const LINK_COLOUR = { BECAUSE: '#2463DC', SO: '#E8552D', BUT: '#6E3AA0', AND: '#0E4B5A', START: '#0E4B5A' };
const nameColour = (s) => personOf(s)?.color || NAME_COLOUR[String(s || '').trim().toLowerCase()] || '#14213D';
// Look and sizes follow the SS V2 developer pack (prototype and theme.css)
const FONT = 'Fredoka, "Baloo 2", "Trebuchet MS", sans-serif';
const face = (s) => personOf(s)?.image || getCharacterImage(isNarrator(s) ? 'hoshi' : s, 'hoshi', activeKitId());
const mmss = (sec) => { const t = Math.max(0, Math.floor(sec || 0)); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
const ty = (it) => String(it?.type || '').toLowerCase();
// When the top back was last pressed (kept outside the screen, so stepping back into another part still counts it)
let lastTopBack = 0;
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

  // This lesson's drawing kit (each chapter can have its own)
  const kitId = useMemo(() => kitOfItems(list), [list]);
  const [kitReady, setKitReady] = useState('');
  useEffect(() => {
    if (!list.length) return undefined;
    let live = true;
    loadKit(kitId).finally(() => { if (live) setKitReady(kitId || 'base'); });
    return () => { live = false; };
  }, [kitId, list.length]);

  if (loading || (list.length && kitReady !== (kitId || 'base'))) return <SimpleLoading text="Loading lesson..." />;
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
  const navigate = useNavigate();
  const it = items[pos];
  const [playing, setPlaying] = useState(true);
  const [phase, setPhase] = useState('speaking'); // speaking | waiting | idle
  const [acted, setActed] = useState(() => new Set());
  const [busyUntil, setBusyUntil] = useState(0);
  const [slide, setSlide] = useState(null); // live slider value
  const [replay, setReplay] = useState(0);
  const [exitOpen, setExitOpen] = useState(false);
  const tok = useRef(0);
  const audioRef = useRef(null);
  const [speed, setSpeed] = useState(1);
  const speedRef = useRef(1);
  const [clock, setClock] = useState({ cur: 0, dur: 0 });
  const [barSmall, setBarSmall] = useState(false);
  useEffect(() => {
    const t = setInterval(() => {
      const a = audioRef.current;
      if (!a) return;
      const dur = Number.isFinite(a.duration) ? a.duration : 0;
      setClock((c) => (Math.floor(c.cur) === Math.floor(a.currentTime || 0) && Math.floor(c.dur) === Math.floor(dur) ? c : { cur: a.currentTime || 0, dur }));
    }, 250);
    return () => clearInterval(t);
  }, []);
  const toggleSpeed = () => {
    const n = speed === 1 ? 1.15 : speed === 1.15 ? 1.25 : speed === 1.25 ? 0.9 : 1;
    setSpeed(n); speedRef.current = n;
    if (audioRef.current) { try { audioRef.current.playbackRate = n; } catch { /* ignore */ } }
  };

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
    const a = playTtsAudio(s, isNarrator(speaker) ? 'Narrator' : speaker, fin);
    if (a) {
      try { a.defaultPlaybackRate = speedRef.current; a.playbackRate = speedRef.current; } catch { /* ignore */ }
      audioRef.current = a;
      setClock({ cur: 0, dur: 0 });
    }
  }, []);
  useEffect(() => () => hush(), [hush]);
  // Fetch the next few lines' voice ahead (as Science does), so a line starts as soon as the last one ends
  useEffect(() => {
    const base = getApiBase();
    let n = 0;
    for (let j = pos + 1; j < seg.end && n < 3; j += 1) {
      const x = items[j];
      if (!isBeat(x) || ty(x) === 'clue' || ty(x) === 'flash-card') continue;
      const txt = String(speakable(cardText(x))).replace(/["*_]/g, '').trim();
      if (!txt) continue;
      const sp = x.speaker || (ty(x) === 'story' ? 'Narrator' : 'Hoshi');
      prefetchTts(`${base}/api/ai/tts?${ttsQuery(txt, isNarrator(sp) ? 'Narrator' : sp)}`, { priority: n === 0 });
      n += 1;
    }
  }, [pos, items, seg.end]);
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
  // The picture / board stays put; only the lines under it scroll, and each new line scrolls into view
  const linesRef = useRef(null);
  useEffect(() => {
    const box = linesRef.current;
    if (!box) return undefined;
    const t = setTimeout(() => box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' }), 60);
    return () => clearTimeout(t);
  }, [pos, phase]);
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

  // ---------- header ----------
  // Skip, as in Science: the comic skips to the board, the board skips to what comes after it
  const skipSection = () => {
    hush();
    const boardHead = (k) => k === 'step' || k === 'board-title';
    const inBoard = mode === 'board';
    for (let j = pos + 1; j < seg.end; j += 1) {
      const k = headKind(items[j]);
      if (!k) continue;
      if (!inBoard && boardHead(k)) { const b = nextBeat(j); if (b < seg.end) { setSlide(null); setPos(b); return; } }
      if (inBoard && !boardHead(k)) { const b = nextBeat(j); if (b < seg.end) { setSlide(null); setPos(b); return; } }
    }
    leaveTo(seg.end);
  };
  // Top back, as in Science: one press steps back a line, two presses within 2 seconds ask to quit
  const onTopBack = () => {
    const now = Date.now();
    if (now - lastTopBack < 2000) { lastTopBack = 0; hush(); setExitOpen(true); return; }
    lastTopBack = now;
    for (let j = (cardRun ? cardRun.a : pos) - 1; j >= seg.start; j -= 1) {
      if (isBeat(items[j]) && !(ty(items[j]) === 'flash-card' && ty(items[j - 1]) === 'flash-card')) {
        hush();
        setActed((x) => { const n = new Set(x); n.delete(j); return n; });
        setQDone((x) => { const n = new Set(x); n.delete(j); return n; });
        setPos(j);
        return;
      }
    }
  };
  const stageInfo = getStageInfoForIndex(items, pos);
  const header = (
    <LessonHeader
      onBack={onTopBack}
      title={mode === 'board' ? 'BOARD' : mode === 'recap' ? 'YAAD HAI?' : 'STORY'}
      currentIndex={pos}
      total={items.length}
      stageInfo={stageInfo}
      theme="light"
      onSkip={skipSection}
    />
  );

  const line = isBeat(it) && ty(it) === 'story' ? it : null;
  const act = line ? action(line) : null;
  const waitingAct = act && !acted.has(pos) && phase === 'waiting';

  // ---------- pictures ----------
  const pic = (row, cls = '') => {
    const ij = parseIJ(row);
    if (!ij.scene && !row?.imageUrl) return null;
    return (
      <div className={`relative mx-auto rounded-[20px] overflow-hidden border-4 border-[#2E1F0A] bg-white shadow-[0_5px_0_#0b3a4640] ${cls}`}
        style={{ aspectRatio: String(viewRatio(ij.view)), width: `min(100%, max(240px, calc((100dvh - 430px) * ${viewRatio(ij.view)})))` }}>
        <SstScene scene={ij.scene} state={ij.state || ij.start} view={ij.view} cast={ij.cast} fallback={row?.imageUrl || ''} />
      </div>
    );
  };

  let body = null;
  let onForward = null;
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
    body = (
      <div className="flex-1 min-h-0 flex flex-col gap-3 px-3 pt-1 bg-[#FCFEF2]" data-sst-story>
        {title && <h2 className="flex-none text-center text-[19px] font-semibold text-[#14213D] pt-1" style={{ fontFamily: FONT }}>{title}</h2>}
        {picRow && <div className="relative flex-none" data-sst-pinned>{pic(picRow)}{bag}</div>}
        <div ref={linesRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar flex flex-col pt-1 pb-44" data-sst-lines>
          {lines.map(([j, l]) => <Line key={j} row={l} active={j === pos} speaking={j === pos && phase === 'speaking'} />)}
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
    const stepLines = []; let stepTotal = 0;
    if (stepIdx != null) {
      for (let j = stepIdx + 1; j < seg.end && !headKind(items[j]); j += 1) {
        if (ty(items[j]) !== 'story') continue;
        stepTotal += 1;
        if (j <= pos) stepLines.push([j, items[j]]);
      }
    }
    onForward = () => {
      const after = steps.find((x) => x > (stepIdx ?? headIdx));
      if (after != null) { goTo(nextBeat(after)); return; }
      const last = steps.length ? steps[steps.length - 1] : headIdx;
      goTo(nextHeadAfter(last));
    };
    body = (
      <div className="flex-1 min-h-0 flex flex-col bg-[#DDF0F5]" data-sst-board>
        {steps.length > 1 && (
          <div className="flex-none flex gap-[9px] overflow-x-auto px-3 pt-2 pb-2 no-scrollbar">
            {steps.map((s, n) => {
              const on = s === stepIdx; const done = s < (stepIdx ?? -1);
              return (
                <button key={s} type="button" onClick={() => { const j = nextBeat(s); goTo(j); }}
                  className={`shrink-0 flex items-center gap-2 rounded-[11px] border-2 pl-2 pr-3.5 py-1.5 min-h-[42px] text-[14.5px] font-extrabold ${on ? 'bg-[#0E4B5A] border-[#0E4B5A] text-white' : 'bg-[#EEF8FB] border-[#9CC3CF] text-[#3c5a66]'}`}>
                  <i className={`not-italic w-[25px] h-[25px] rounded-full grid place-items-center text-[14px] ${on ? 'bg-[#F6CB1C] text-[#2b2200]' : done ? 'bg-[#2DBE5C] text-white' : 'bg-[#C5DDE5]'}`}>{n + 1}</i>
                  <span className="max-w-[170px] truncate">{cardText(items[s])}</span>
                </button>
              );
            })}
          </div>
        )}
        {stepIdx != null && (
          <div data-sst-pinned className="relative mx-auto rounded-[20px] overflow-hidden border-4 border-[#2E1F0A] bg-white shadow-[0_5px_0_#0b3a4640] flex-none"
            style={{ width: `min(calc(100% - 24px), max(240px, calc((100dvh - 430px) * ${viewRatio(view)})))` }}>
            <div className="relative" style={{ aspectRatio: String(viewRatio(view)) }}>
              <SstScene key={`step-${stepIdx}`} scene={ij.scene} state={boardState} view={view} durationMs={slide ? 0 : dur} fallback={items[stepIdx]?.imageUrl || ''} />
              {bag}
              {waitingAct && act.kind === 'touch' && (
                <button type="button" onClick={doAction} aria-label="Touch here" data-sst-touch
                  className="absolute w-[50px] h-[50px] -ml-[25px] -mt-[25px] rounded-full bg-[#E8552D]/80 border-[3px] border-white ring-[3px] ring-[#2E1F0A] animate-pulse"
                  style={{ left: `${((act.at[0] - vb[0]) / vb[2]) * 100}%`, top: `${((act.at[1] - vb[1]) / vb[3]) * 100}%` }} />
              )}
            </div>
            <div style={{ fontFamily: FONT }}
              className={`min-h-[44px] border-t-4 border-[#2E1F0A] grid place-items-center text-center px-3 pt-[7px] pb-[6px] text-[16.5px] font-semibold leading-tight ${keyLine ? 'bg-[#14213D] text-[#FFE66B]' : 'bg-[#FFF1B8] text-[#5d4a12]'}`} data-sst-strip>
              {keyLine || cardText(items[stepIdx ?? headIdx])}
            </div>
          </div>
        )}
        <div ref={linesRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain no-scrollbar flex flex-col px-[13px] pt-[11px] pb-28" data-sst-lines>
          {stepLines.map(([j, l]) => (
            <Line key={j} row={l} board active={j === pos} speaking={j === pos && phase === 'speaking'}
              lineNo={stepLines.findIndex(([k]) => k === j) + 1} lineOf={stepTotal}
              tip={j === pos && waitingAct && act.kind === 'touch' ? 'Touch the board, or press Next' : ''}>
              {j === pos && waitingAct && act.kind !== 'touch' && (
                <div className="mt-[9px] rounded-[14px] border-2 border-[#9CC3CF] bg-[#EEF8FB] px-3 pt-[9px] pb-3" data-sst-panel>
                  <div className="flex justify-between items-center gap-2 mb-2">
                    <b style={{ fontFamily: FONT }} className="text-[14.5px] font-semibold text-[#A63410] uppercase whitespace-nowrap">{act.kind === 'button' ? 'Your turn' : act.label}</b>
                    <span className="text-[12px] font-extrabold text-[#3c5a66] uppercase whitespace-nowrap">{act.kind === 'button' ? 'Tap to play board' : 'Drag to play board'}</span>
                  </div>
                  {act.kind === 'button' && (
                    <button type="button" onClick={doAction} style={{ fontFamily: FONT }}
                      className="w-full min-h-[48px] rounded-[14px] bg-[#FFE14D] border-[3px] border-[#2E1F0A] text-[17.5px] font-semibold text-[#2E1F0A] shadow-[0_4px_0_#2E1F0A] active:translate-y-[3px] active:shadow-[0_1px_0_#2E1F0A]">{act.label}</button>
                  )}
                  {act.kind === 'slider' && (
                    <input type="range" min="0" max="1" step="0.01" defaultValue="0" aria-label={act.label} className="sst-slider"
                      style={{ '--v': `${Math.round((slide?.v || 0) * 100)}%` }}
                      onChange={(e) => { const v = Number(e.target.value); setSlide({ v }); if (v >= 0.96) doAction(); }} />
                  )}
                </div>
              )}
            </Line>
          ))}
        </div>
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
      <div ref={linesRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-3 px-4 pb-28" style={{ background: 'linear-gradient(#EFE4FA,#DCEBFF,#FFF3D6)' }} data-sst-recap>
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

  const clueRow = ty(it) === 'clue' ? it : null;
  const nextLabel = 'Next';
  const hideNext = clueRow || (isBoardQuestion(it) && !qDone.has(pos));

  return (
    <div className="h-[100dvh] flex flex-col bg-[#F4F8FB] overflow-hidden">
      <div className="w-full max-w-[430px] mx-auto flex-1 min-h-0 flex flex-col relative">
        <div className="flex-none">{header}</div>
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
        {!hideNext && mode === 'story' && (
          <div className="fixed bottom-0 left-0 right-0 z-20">
            {/* Same player and Continue as the Science comic page */}
            <div className="max-w-[430px] mx-auto bg-[#FEFEF6] px-3 pt-2 pb-3 border-t border-[#D5E0EC] flex flex-col gap-2">
              <div className="flex items-center gap-2 w-full">
                {!barSmall ? (
                  <div className="flex-1 min-w-0 bg-white rounded-[18px] border-2 border-[#CFCDC6] shadow-[0_2px_0_#CFCDC6] p-1.5 flex items-center justify-between gap-1.5">
                    <button type="button" onClick={togglePlay} aria-label={playing ? 'Stop audio' : 'Play audio'} data-sst-play
                      className={`w-9 h-9 rounded-full text-white flex items-center justify-center shadow-md active:scale-95 transition-all flex-shrink-0 ${playing ? 'bg-amber-500 hover:bg-amber-600' : 'bg-[#1F6FE5] hover:bg-[#185BC5]'}`}>
                      {playing
                        ? <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2" /></svg>
                        : <svg className="w-4 h-4 fill-current ml-0.5" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
                    </button>
                    <div className="flex-1 flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-bold text-[#152238] font-mono flex-shrink-0">{mmss(clock.cur)}</span>
                      <div className="flex-1 h-1.5 bg-[#EEF4FB] rounded-full overflow-hidden relative">
                        <div className="h-full bg-[#1F6FE5] rounded-full transition-all relative" style={{ width: `${clock.dur ? Math.min(100, (clock.cur / clock.dur) * 100) : 0}%` }}>
                          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white border-2 border-[#1F6FE5] rounded-full shadow" />
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-[#4A5B74] font-mono flex-shrink-0">{mmss(clock.dur)}</span>
                    </div>
                    <button type="button" onClick={toggleSpeed} style={{ fontFamily: "'Nunito', sans-serif" }}
                      className="bg-[#1F6FE5] hover:bg-[#1550B0] active:scale-95 text-white font-bold text-[10px] px-2 py-1 rounded-[8px] border border-[#1550B0] shadow-sm flex-shrink-0">
                      {speed}x
                    </button>
                    <button type="button" onClick={() => setBarSmall(true)} aria-label="Minimize audio player"
                      className="w-7 h-7 rounded-full hover:bg-[#EEF4FB] active:scale-95 text-[#4A5B74] flex items-center justify-center flex-shrink-0">
                      <svg className="w-3.5 h-3.5 stroke-[2.5]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
                    </button>
                  </div>
                ) : (
                  <div className="flex-1 min-w-0 bg-white rounded-[18px] border-2 border-[#CFCDC6] shadow-[0_2px_0_#CFCDC6] p-1.5 px-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <button type="button" onClick={togglePlay} aria-label={playing ? 'Stop audio' : 'Play audio'} data-sst-play
                        className={`w-8 h-8 rounded-full text-white flex items-center justify-center shadow-md active:scale-95 flex-shrink-0 ${playing ? 'bg-amber-500' : 'bg-[#1F6FE5]'}`}>
                        {playing
                          ? <svg className="w-3 h-3 fill-current" viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1.5" /><rect x="14" y="5" width="4" height="14" rx="1.5" /></svg>
                          : <svg className="w-3.5 h-3.5 fill-current ml-0.5" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>}
                      </button>
                      <span style={{ fontFamily: "'Nunito', sans-serif" }} className="text-[11px] font-bold text-[#152238] truncate">{playing ? 'Playing...' : 'Story Audio'}</span>
                    </div>
                    <button type="button" onClick={() => setBarSmall(false)} aria-label="Expand audio player" style={{ fontFamily: "'Nunito', sans-serif" }}
                      className="bg-[#EEF4FB] hover:bg-slate-200 text-[#152238] text-[10px] font-bold px-2 py-1 rounded-md flex items-center gap-1 flex-shrink-0">
                      <span>Expand</span>
                      <svg className="w-3 h-3 stroke-[3]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" /></svg>
                    </button>
                  </div>
                )}
                <button type="button" onClick={() => linesRef.current?.scrollBy({ top: 220, behavior: 'smooth' })} aria-label="Scroll down"
                  className="w-[46px] h-[46px] bg-white hover:bg-[#EEF4FB] active:translate-y-[1px] active:shadow-none rounded-[16px] border-2 border-[#CFCDC6] shadow-[0_2px_0_#CFCDC6] flex items-center justify-center text-[#152238] flex-shrink-0">
                  <svg className="w-4 h-4 stroke-[2.5]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M7 8l5 5 5-5M7 13l5 5 5-5" /></svg>
                </button>
              </div>
              <button type="button" onClick={onNext} disabled={busy} data-sst-next style={{ fontFamily: "'Barlow Condensed', Impact, sans-serif" }}
                className={`w-full relative py-3 px-4 rounded-[16px] bg-[#1F6FE5] hover:bg-[#185BC5] active:bg-[#1550B0] active:translate-y-[1px] transition-transform shadow-[0_4px_0_#1550B0] border-2 border-[#7CD3FF]/60 flex items-center justify-center ${busy ? 'opacity-60' : ''}`}>
                <span className="text-white text-xl font-black italic tracking-wider uppercase drop-shadow-sm flex items-center justify-center gap-2">
                  <span>➔</span><span>CONTINUE</span>
                </span>
              </button>
            </div>
          </div>
        )}
        {!hideNext && mode !== 'story' && (
          <div className="fixed bottom-0 left-0 right-0 z-20">
            <div className={`max-w-[430px] mx-auto flex gap-[7px] px-3 pt-[9px] pb-[13px] ${mode === 'board' ? 'bg-[#DDF0F5]' : 'bg-white/90'}`}>
              <button type="button" onClick={onPrev} aria-label="Back one line" className="flex-1 min-h-[50px] rounded-[14px] bg-white border-2 border-[#9CC3CF] text-[14.5px] font-extrabold text-[#14213D] whitespace-nowrap">‹ Prev</button>
              <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} data-sst-play className="flex-1 min-h-[50px] rounded-[14px] bg-[#FFE9A8] border-2 border-[#E0B029] text-[14.5px] font-extrabold text-[#14213D] whitespace-nowrap">{playing ? '❚❚ Pause' : '▶ Play'}</button>
              <button type="button" onClick={onNext} disabled={busy} data-sst-next
                className={`flex-[1.25] min-h-[50px] rounded-[14px] bg-[#2463DC] border-2 border-[#2463DC] text-white text-[14.5px] font-extrabold whitespace-nowrap px-2 ${busy ? 'opacity-60' : ''}`}>
                {nextLabel === 'Next' ? 'Next ›' : nextLabel}
              </button>
              {onForward && (
                <button type="button" onClick={onForward} data-sst-forward className="flex-1 min-h-[50px] rounded-[14px] bg-white border-2 border-[#9CC3CF] text-[14.5px] font-extrabold text-[#14213D] whitespace-nowrap">Forward »</button>
              )}
            </div>
          </div>
        )}
      </div>
      {exitOpen && (
        <ConceptExitConfirm
          onContinue={() => { setExitOpen(false); if (playing) setReplay((n) => n + 1); }}
          onQuit={() => {
            // Back to this chapter's map, like the Science lesson pages
            const sp = new URLSearchParams(window.location.search);
            const q = new URLSearchParams();
            ['chapterId', 'unitId'].forEach((k) => sp.get(k) && q.set(k, sp.get(k)));
            q.set('world', 'sst');
            navigate(`/learn?${q.toString()}`);
          }}
        />
      )}
    </div>
  );
}

function LeaveNow({ go }) {
  useEffect(() => { go(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function Line({ row, active, speaking = false, board = false, lineNo = 0, lineOf = 0, tip = '', children = null }) {
  const sp = row?.speaker;
  const text = cardText(row);
  const pill = speaking ? <s className="absolute right-[11px] top-[9px] no-underline text-[13px] font-extrabold text-[#1d56c4] bg-[#E7F0FF] rounded-[9px] px-[9px] py-px">Speaking</s> : null;
  if (!board && isNarrator(sp)) {
    return (
      <div className={`relative rounded-[17px] border-2 border-b-[5px] bg-[#FFF59B] px-[13px] py-[11px] mb-[11px] transition-shadow ${active ? 'border-[#E3B600] shadow-[0_0_0_3px_#EBCB2E55]' : 'border-[#EBCB2E]'}`} data-sst-line={active ? 'active' : undefined}>
        {pill && <s className="absolute right-[11px] top-[9px] no-underline text-[13px] font-extrabold text-[#6a5200] bg-[#F6DC6A] rounded-[9px] px-[9px] py-px">Narrating</s>}
        <p style={{ fontFamily: FONT }} className={`text-[17.5px] font-medium leading-[1.36] text-[#14213D] ${pill ? 'pr-[84px]' : ''}`}>{text}</p>
      </div>
    );
  }
  if (board) {
    return (
      <div className={`relative grid grid-cols-[46px_1fr] gap-[13px] items-center rounded-[17px] border-2 bg-white px-3 py-[9px] mb-[11px] transition-shadow ${active ? 'border-[#E8552D] shadow-[0_0_0_3px_#E8552D2e]' : 'border-[#B9D6DF] opacity-[.62]'}`} data-sst-line={active ? 'active' : undefined}>
        {pill}
        <img src={face(sp || 'arpit sir')} alt={sp || 'Arpit Sir'} className="w-[46px] h-[46px] rounded-full object-cover bg-[#E5F0F5] self-start" />
        <div className="min-w-0">
          <small className="block text-[13px] font-extrabold text-[#3c5a66]">
            <b style={{ fontFamily: FONT, color: nameColour(sp || 'arpit sir') }} className="text-[15.5px] font-semibold">{sp || 'Arpit Sir'}</b>{lineOf ? ` · line ${lineNo} of ${lineOf}` : ''}
          </small>
          <p style={{ fontFamily: FONT }} className="text-[17.5px] font-medium leading-[1.36] text-[#14213D]">{text}</p>
          {tip && <div className="text-[14px] font-extrabold text-[#A63410] mt-[3px]">{tip}</div>}
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className={`relative grid grid-cols-[54px_1fr] gap-[13px] items-center rounded-[17px] border-2 bg-white px-[13px] py-[11px] mb-[11px] transition-shadow ${active ? 'border-[#2463DC] shadow-[0_0_0_3px_#2463DC2b]' : 'border-[#D9D8CC]'}`} data-sst-line={active ? 'active' : undefined}>
      {pill}
      <img src={face(sp)} alt={sp} className="w-[54px] h-[54px] rounded-[13px] object-cover bg-[#E5F0F5]" />
      <div className="min-w-0">
        <b style={{ fontFamily: FONT, color: nameColour(sp) }} className="block text-[17px] font-semibold leading-[1.1]">{sp}</b>
        <p style={{ fontFamily: FONT }} className="text-[17.5px] font-medium leading-[1.36] text-[#14213D]">{text}</p>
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
  const sp = row.speaker || 'Arpit Sir';
  return (
    <div className="fixed inset-0 z-30 flex items-end" style={{ background: '#0a1d2b88' }} data-sst-question>
      <div className="w-full max-w-[430px] mx-auto max-h-[96%] overflow-y-auto bg-white rounded-t-[30px] p-5">
        <div className="flex items-center gap-[13px]">
          <img src={face(sp)} alt={sp} className="w-14 h-14 rounded-full object-cover bg-[#E5F0F5]" />
          <div className="flex-1">
            <b style={{ fontFamily: FONT }} className="block text-[19px] font-semibold leading-[1.1] text-[#14213D]">{sp}</b>
            <small className="text-[14.5px] text-[#54657a]">Quick question</small>
          </div>
          {!right && <button type="button" onClick={onDone} className="bg-[#EDF2F8] rounded-[14px] px-[15px] py-[9px] font-extrabold text-[14.5px] text-[#14213D]">Skip ›</button>}
        </div>
        <h3 className="text-[20px] font-extrabold text-[#14213D] mt-3.5 mb-3 leading-snug">{cardText(row)}</h3>
        {options.map((o, n) => {
          const isOff = off.has(o); const isRight = right === o;
          return (
            <button key={o} type="button" onClick={() => pick(o)} disabled={isOff || !!right}
              className={`flex items-center gap-[13px] w-full text-left border-2 rounded-[15px] px-3.5 py-[11px] mb-2.5 min-h-[54px] font-bold text-[16.5px] leading-[1.28] ${isRight ? 'bg-[#E9FBEF] border-[#2DBE5C] shadow-[0_0_0_3px_#2DBE5C22] text-[#14213D]' : isOff ? 'bg-[#FDECEE] border-[#D63A4C] text-[#8c1524]' : 'bg-[#F4F7FA] border-[#D8DFE8] text-[#14213D]'} ${right && !isRight ? 'opacity-50' : ''}`}>
              <i className="not-italic shrink-0 w-[34px] h-[34px] rounded-full bg-white grid place-items-center font-extrabold text-[15px] shadow-[0_1px_3px_#0002]">{String.fromCharCode(65 + n)}</i>
              {o}
            </button>
          );
        })}
        {reply && (
          <div className={`flex gap-2.5 items-start rounded-[15px] border-2 p-3 mt-1 ${right ? 'bg-[#E9FBEF] border-[#2DBE5C] text-[#0F5A2C]' : 'bg-[#FDECEE] border-[#D63A4C] text-[#8C1524]'}`}>
            <img src={face(sp)} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
            <p className="text-[15.5px] font-bold leading-snug"><b className="block">{right ? 'Super!' : 'Not quite!'}</b>{reply}</p>
          </div>
        )}
        {right && (
          <button type="button" onClick={onDone} className="mt-3 w-full h-12 rounded-[14px] bg-[#22A04B] text-white text-[17px] font-extrabold shadow-[0_4px_0_#157535]">Continue</button>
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
