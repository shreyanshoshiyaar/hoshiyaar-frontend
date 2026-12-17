import React, { useEffect, useMemo, useRef, useState } from 'react';
import LessonHeader from '../Learn/LessonHeader.jsx';
import { getStageInfoForIndex } from '../../utils/moduleStages.js';
import { playTtsAudio, stopAllAudio } from '../../utils/audioPreloadService.js';
import { parseIJ, cardText, speakable } from './sstLesson.js';

// A long answer built in parts (Social Science V2). Plan -> one part at a time (three lines to pick
// from, a wrong line is switched off with its reply) -> the full answer -> write it on the usual
// answer page (its box, Speak and checker stay as they are).

const PART_COLOURS = ['#9CCBF7', '#F7B0C2', '#B4E3AE', '#FFE08A'];
const shuffle = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

export default function SstAnswerBuilder({ items, index, onBack, onWrite }) {
  const q = items[index];
  const parts = useMemo(() => {
    const out = [];
    for (let j = index + 1; j < items.length && String(items[j]?.type || '').toLowerCase() === 'answer-part'; j += 1) out.push(items[j]);
    return out;
  }, [items, index]);
  const [step, setStep] = useState(-1); // -1 plan, 0..n-1 parts, n full answer
  const [off, setOff] = useState(() => new Set());
  const [reply, setReply] = useState('');
  const [built, setBuilt] = useState([]);
  const tok = useRef(0);
  const opts = useMemo(() => (step >= 0 && step < parts.length ? shuffle(parts[step].options || []) : []), [step, parts]);

  const say = (text, speaker = 'Arpit Sir') => {
    tok.current += 1;
    const s = speakable(text);
    if (s) playTtsAudio(s, speaker);
  };
  useEffect(() => () => stopAllAudio(), []);
  useEffect(() => {
    if (step === -1) say(cardText(q), q?.speaker || 'Arpit Sir');
    else if (step < parts.length) say(`${parts[step].cardTitle}. ${cardText(parts[step])}`, parts[step].speaker || 'Arpit Sir');
    else say(built.join(' '), 'Arpit Sir');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  const pick = (o) => {
    const p = parts[step];
    if (off.has(o)) return;
    const ok = String(o).trim() === String(p.answer || '').trim();
    const react = parseIJ(p).react || {};
    if (!ok) {
      setOff((s) => new Set(s).add(o));
      const r = react[o] || 'Not quite. Try another line.';
      setReply(r);
      say(r, p.speaker || 'Arpit Sir');
      return;
    }
    setBuilt((b) => [...b, o]);
    setOff(new Set());
    setReply('');
    setStep((s) => s + 1);
  };

  const stageInfo = getStageInfoForIndex(items, index);
  const ij = parseIJ(q);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F4F8FB]" data-sst-builder={step < 0 ? 'plan' : step < parts.length ? `part${step + 1}` : 'full'}>
      <div className="w-full max-w-[430px] mx-auto flex-1 flex flex-col">
        <LessonHeader onBack={onBack} title="LONG ANSWER" currentIndex={index} total={items.length} stageInfo={stageInfo} theme="light" onSkip={onWrite} />
        <div className="flex-1 px-4 pb-28 flex flex-col gap-3">
          <h2 className="text-lg font-black text-[#14213D] leading-snug pt-1">{cardText(q)}</h2>

          <div className="flex flex-col gap-1.5">
            {parts.map((p, n) => (
              <div key={n} className={`rounded-xl px-3 py-2 border-2 border-[#14213D]/10 ${step >= 0 && step < parts.length && n !== step ? 'opacity-45' : ''}`} style={{ background: PART_COLOURS[n % 4] }}>
                <b className="block text-[11px] font-black text-[#14213D] uppercase">{n + 1}. {p.cardTitle}</b>
                <span className="text-[13px] font-bold text-[#14213D]">{built[n] || cardText(p)}</span>
              </div>
            ))}
          </div>

          {step === -1 && (
            <>
              {q.explanation && <p className="rounded-xl bg-white border-2 border-slate-200 px-3 py-2 text-sm font-bold text-slate-600">{q.explanation}</p>}
              <p className="text-sm font-bold text-slate-600">Add one point to each part{ij.parts ? ` (${parts.length} parts)` : ''}. Your answer builds up on the board.</p>
            </>
          )}

          {step >= 0 && step < parts.length && (
            <div className="flex flex-col gap-2" data-sst-part-options>
              <b className="text-xs font-black uppercase text-[#0E4B5A]">Pick the line for part {step + 1}</b>
              {opts.map((o) => (
                <button key={o} type="button" onClick={() => pick(o)} disabled={off.has(o)}
                  className={`text-left rounded-xl border-2 px-3 py-2.5 text-[14px] font-bold ${off.has(o) ? 'border-[#D63A4C] bg-[#FDECEE] text-[#8C1524] opacity-70' : 'border-slate-200 bg-white text-[#14213D]'}`}>
                  {o}
                </button>
              ))}
              {reply && <p className="text-sm font-bold text-[#8C1524]">{reply}</p>}
            </div>
          )}

          {built.length > 0 && (
            <div className="rounded-2xl border-[5px] border-[#8A5A2B] bg-[#1E3A30] p-3" data-sst-answer-board>
              <b className="block text-[11px] font-black uppercase text-[#FFE66B] mb-1">{step >= parts.length ? 'Your full answer' : 'Your answer so far'}</b>
              <p className="text-[14px] font-bold text-white leading-relaxed">
                {built.map((b, n) => <span key={n} className="rounded px-0.5" style={{ boxShadow: `inset 0 -3px 0 ${PART_COLOURS[n % 4]}` }}>{b} </span>)}
              </p>
            </div>
          )}
        </div>
      </div>
      {(step === -1 || step >= parts.length) && (
        <div className="fixed bottom-0 left-0 right-0 z-20">
          <div className="max-w-[430px] mx-auto px-4 pb-4 pt-2 bg-gradient-to-t from-white via-white/90 to-transparent">
            <button type="button" onClick={() => (step === -1 ? setStep(parts.length ? 0 : parts.length) : onWrite())} data-sst-next
              className="w-full h-12 rounded-xl bg-[#2463DC] text-white font-black uppercase shadow-[0_4px_0_0_#1747A6]">
              {step === -1 ? 'Start building' : 'Now write it'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
