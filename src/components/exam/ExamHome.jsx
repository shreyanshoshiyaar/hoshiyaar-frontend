import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import examService from '../../services/examService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { setLastWorld } from '../../utils/world.js';
import BottomNavigation from '../layout/BottomNavigation.jsx';
import { Page, Title, Btn, Pill, Marks, Card, fmtDay, errMessage, errReason, AttemptDots, DISPLAY, Heading } from './ExamUI.jsx';

// Exam mode page: parent's WhatsApp number (required), then the chapters with an exam.
//   Exam mode is a Pro feature: on the free plan every chapter shows PRO and opens the Pro sheet (unless the
//   exam_mode setting gives free users the first few chapters).
//   Each chapter: x/3 used this month, best score, Take exam / Retake / Attempts.

// The parent's number: typed here, sent to the server, saved. Used by the sheet that opens on "Take exam" (first time)
// and by "Change" on the saved number.
function NumberForm({ onSaved, saveLabel = 'Save number', autoFocus = false }) {
  const [num, setNum] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const digits = num.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (digits.length !== 10) { setMsg('Enter a 10 digit number'); return; }
    setBusy(true);
    setMsg('');
    try {
      onSaved(await examService.saveParentNumber(digits));
    } catch (e) {
      setMsg(errMessage(e));
      setBusy(false);
    }
  };
  return (
    <>
      <div className="mt-2 flex items-center gap-2">
        <span className="rounded-xl border-2 border-[#CFE0FF] bg-white px-2.5 py-2.5 text-[16px] font-bold text-[#111B33]">+91</span>
        <input
          inputMode="tel"
          autoComplete="tel"
          maxLength={14}
          autoFocus={autoFocus}
          value={num}
          onChange={(e) => setNum(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') save(); }}
          placeholder="98xxx xxxxx"
          aria-label="Parent's WhatsApp number"
          className="min-w-0 flex-1 rounded-xl border-2 border-[#CFE0FF] bg-white px-3 py-2.5 text-[16px] font-semibold text-[#111B33] outline-none focus:border-[#9DBEFD]"
        />
      </div>
      {msg && <p className="mt-1 text-[13px] font-bold text-[#B42318]">{msg}</p>}
      <Btn disabled={busy} onClick={save}>{busy ? 'Saving…' : saveLabel}</Btn>
    </>
  );
}

// Saved number with "Change". With no number yet nothing shows here: "Take exam" asks for it (NumberSheet).
function ParentNumber({ data, onSaved }) {
  const [editing, setEditing] = useState(false);
  if (!data.hasParentNumber) return null;
  if (!editing) {
    return (
      <div className="mb-2.5 flex items-center justify-between rounded-xl bg-[#E3F6E8] px-3 py-1.5 text-[13.5px] font-extrabold text-[#1D6B32]">
        <span>Report goes to +91 {data.parentNumber}</span>
        <button type="button" className="min-h-[34px] underline" onClick={() => setEditing(true)}>Change</button>
      </div>
    );
  }
  return (
    <div className="mb-2.5 rounded-2xl border-2 border-[#CFE0FF] bg-white p-3 font-bold text-[#111B33]">
      Change Mummy or Papa&apos;s WhatsApp number
      <NumberForm autoFocus onSaved={(r) => { onSaved(r); setEditing(false); }} />
      <button type="button" className="w-full min-h-[36px] font-extrabold text-[#0A3DAA]" onClick={() => setEditing(false)}>Cancel</button>
    </div>
  );
}

// First "Take exam" without a parent number: ask for it, then open that exam
const NumberSheet = ({ chapter, onClose, onSaved }) => (
  <div className="fixed inset-0 z-[2100] flex items-end bg-[#111B33]/55" onClick={onClose}>
    <div role="dialog" aria-label="Parent's WhatsApp number" className="mx-auto w-full max-w-md rounded-t-3xl bg-white px-[18px] pb-[max(26px,env(safe-area-inset-bottom))] pt-5" onClick={(e) => e.stopPropagation()}>
      <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#E2E8F0]" aria-hidden="true" />
      <p className="text-[12px] font-black uppercase tracking-[0.12em] text-[#1E65FA]">One step before your exam</p>
      <Title>Who should get your report?</Title>
      <p className="text-[14px] font-semibold text-[#55637D]">Add Mummy or Papa&apos;s WhatsApp number. After the exam, Hoshi sends them your score and what to practise.</p>
      <NumberForm autoFocus saveLabel="Save & start exam ▶" onSaved={onSaved} />
      <Btn kind="ghost" onClick={onClose}>Not now</Btn>
    </div>
  </div>
);

function ChapterCard({ c, data, onPro, onNeedNumber, navigate }) {
  if (c.locked) {
    // Not in the free plan: say plainly that this chapter's exam unlocks with Pro, and open the Pro sheet on tap
    return (
      <button type="button" onClick={onPro} aria-label={`${c.title}: unlocks with HoshiYaar Pro`} className="mb-2.5 block w-full rounded-2xl border-[1.5px] border-[#E2B23A] bg-[#FFFAF0] px-3.5 py-3 text-left shadow-[0_3px_0_0_#F1DDA6]">
        <div className="flex items-start justify-between gap-2"><b className="text-[15.5px] leading-snug text-[#111B33]" style={DISPLAY}>{c.title}</b><Pill tone="pro">PRO 🔒</Pill></div>
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-[#FFF3D6] px-3 py-2">
          <span className="text-[13px] font-extrabold text-[#6B4A00]">🔒 This exam unlocks with HoshiYaar Pro</span>
          <span className="shrink-0 text-[12.5px] font-black text-[#B7791F]">See plans ›</span>
        </div>
      </button>
    );
  }
  const limit = data.attemptsPerMonth;
  const full = c.used >= limit;
  const noNumber = !data.hasParentNumber;
  const start = () => (noNumber ? onNeedNumber(c) : navigate(`/exam/${c.chapterId}`));
  const history = () => navigate(`/exam/${c.chapterId}/attempts`);
  return (
    <Card className="shadow-[0_3px_0_0_#DDE6F5]">
      <div className="flex items-start justify-between gap-2"><b className="text-[15.5px] leading-snug" style={DISPLAY}>{c.title}</b><span className="flex shrink-0 items-center gap-1.5">{!data.pro && c.free && <Pill tone="green">FREE</Pill>}<Marks>{c.maxScore != null ? `${c.maxScore} marks` : `${c.questionCount} Qs`}</Marks></span></div>
      {c.best != null && (
        <div className="mt-1.5 flex items-center gap-2">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF2F8]">
            <div className="h-full rounded-full bg-[#22C55E]" style={{ width: `${Math.max(4, (c.best / (c.bestMax ?? c.maxScore ?? 1)) * 100)}%` }} />
          </div>
          <small className="shrink-0 font-extrabold text-[#1D6B32]">Best {c.best}/{c.bestMax ?? c.maxScore}</small>
        </div>
      )}
      <div className="mt-1.5 flex items-center gap-2 text-[12.5px] font-bold text-[#55637D]">
        <AttemptDots used={c.used} limit={limit} /><span>{Math.max(0, limit - c.used)} of {limit} left this month{c.draft ? ' · draft (admins only)' : ''}</span>
      </div>
      {full ? (
        <div className="flex gap-2">
          <Btn disabled className="!my-1.5 !min-h-[40px] !py-2 !text-[14px]">Retake opens {fmtDay(data.resetsOn)}</Btn>
          <Btn kind="ghost" className="!my-1.5 !min-h-[40px] !py-2 !text-[14px]" onClick={history}>Attempts ({c.attempts})</Btn>
        </div>
      ) : c.attempts > 0 ? (
        <div className="flex gap-2">
          <Btn className="!my-1.5 !min-h-[40px] !py-2 !text-[14px]" onClick={start}>Retake ▶</Btn>
          <Btn kind="ghost" className="!my-1.5 !min-h-[40px] !py-2 !text-[14px]" onClick={history}>Attempts ({c.attempts})</Btn>
        </div>
      ) : (
        <Btn className="!mb-0" onClick={start}>Take exam ▶</Btn>
      )}
    </Card>
  );
}

// "My results": the way back to every exam taken. A bright card (it was easy to miss as a plain white row), with the
// learner's own numbers once there are some.
function ResultsCard({ chapters, onClick }) {
  const taken = chapters.reduce((n, c) => n + (c.attempts || 0), 0);
  const scored = chapters.filter((c) => c.best != null && (c.bestMax ?? c.maxScore));
  const bestPct = scored.length ? Math.round(Math.max(...scored.map((c) => (c.best / (c.bestMax ?? c.maxScore)) * 100))) : null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative mb-3 block w-full overflow-hidden rounded-[20px] px-4 py-3.5 text-left text-white shadow-[0_4px_0_0_#3B2BB5,0_10px_24px_-10px_rgba(59,43,181,0.6)] transition-transform active:translate-y-[2px] active:shadow-[0_2px_0_0_#3B2BB5]"
      style={{ background: 'linear-gradient(120deg, #1E65FA 0%, #5B3DF5 60%, #8B3DF5 100%)' }}
    >
      {/* playful shapes behind the text */}
      <span className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/10" aria-hidden="true" />
      <span className="pointer-events-none absolute right-16 -bottom-10 h-20 w-20 rounded-full bg-[#FFC107]/25" aria-hidden="true" />
      <span className="pointer-events-none absolute right-24 top-2 text-[13px] opacity-80" aria-hidden="true">✦</span>
      <span className="pointer-events-none absolute right-[4.5rem] bottom-3 text-[10px] opacity-70" aria-hidden="true">✦</span>
      <span className="relative flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 ring-1 ring-white/30" aria-hidden="true">
          {/* Rising score bars with a gold star on the best one */}
          <svg viewBox="0 0 32 32" className="h-8 w-8">
            <rect x="4" y="19" width="6" height="9" rx="2" fill="#FFFFFF" opacity="0.65" />
            <rect x="13" y="14" width="6" height="14" rx="2" fill="#FFFFFF" opacity="0.85" />
            <rect x="22" y="9" width="6" height="19" rx="2" fill="#FFFFFF" />
            <path d="M25 1.6l1.5 3.1 3.4.5-2.5 2.4.6 3.4-3-1.6-3 1.6.6-3.4-2.5-2.4 3.4-.5z" fill="#FFC107" stroke="#E09B00" strokeWidth="0.8" strokeLinejoin="round" />
            <path d="M3 15.5l8-5 6 2.5 4.5-4" fill="none" stroke="#FFC107" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <b className="block text-[18px] leading-tight" style={DISPLAY}>My results</b>
          <span className="mt-0.5 block text-[12.5px] font-semibold text-white/85">
            {taken ? `${taken} exam${taken === 1 ? '' : 's'} taken${bestPct != null ? ` · best ${bestPct}%` : ''}` : 'Your scores and fix-it plans live here'}
          </span>
        </span>
        <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[13px] font-extrabold text-[#3B2BB5] shadow-[0_2px_0_0_rgba(0,0,0,0.15)] transition-transform group-hover:translate-x-0.5">See all ›</span>
      </span>
    </button>
  );
}

const ProSheet = ({ onClose, onPro }) => (
  <div className="fixed inset-0 z-[2100] flex items-end bg-[#111B33]/55" onClick={onClose}>
    <div className="mx-auto w-full max-w-md rounded-t-3xl bg-white px-[18px] pb-[max(26px,env(safe-area-inset-bottom))] pt-5" onClick={(e) => e.stopPropagation()}>
      <Title>Exams on every chapter with HoshiYaar Pro</Title>
      <Card>✓ All chapters<br />✓ Report to your parent after every exam<br />✓ 3 exams per chapter each month</Card>
      <Btn kind="gold" onClick={onPro}>See Pro plans</Btn>
      <Btn kind="ghost" onClick={onClose}>Maybe later</Btn>
    </div>
  </div>
);

// Chapters are shown one class at a time. A learner sees only their own class (no tabs); an admin sees a tab per
// class, opening on their own class (else the lowest), and the last tab picked is remembered.
const classNo = (name) => Number(String(name || '').replace(/\D/g, '')) || 99;
const CLASS_KEY = 'exam_home_class';

export default function ExamHome() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [sheet, setSheet] = useState(false);
  const [askNumber, setAskNumber] = useState(null); // the chapter whose exam opens once the number is saved
  const [picked, setPicked] = useState(() => { try { return localStorage.getItem(CLASS_KEY) || ''; } catch (_) { return ''; } });
  const pickClass = (name) => { setPicked(name); try { localStorage.setItem(CLASS_KEY, name); } catch (_) { /* ignore */ } };
  const chapters = data?.chapters || [];
  const classes = [...new Set(chapters.map((c) => String(c.className || '')).filter(Boolean))].sort((a, b) => classNo(a) - classNo(b));
  const mine = classes.find((n) => classNo(n) === classNo(user?.classLevel));
  const active = classes.includes(picked) ? picked : (mine || classes[0] || '');
  const shown = classes.length > 1 ? chapters.filter((c) => String(c.className) === active) : chapters;

  const load = async () => {
    setError('');
    try { setData(await examService.home()); } catch (e) {
      if (errReason(e) === 'not_available') { navigate('/home', { replace: true }); return; }
      setError(errMessage(e, 'Could not load Exam mode.'));
    }
  };
  useEffect(() => { load(); }, []);
  // Exam mode is Science-only: opening it switches the learner's picked world to Science (Home, Learn and the tabs follow)
  useEffect(() => { if (user?._id) setLastWorld('science', user); }, [user?._id]);

  return (
    // Desktop: a wider page with the chapters two to a row (one long row each looked empty and stretched)
    <Page nav className="lg:max-w-4xl">
      <Heading className="!mt-4" kicker={`Science${active ? ` · Class ${active}` : ''}`} accent="mode" sub="Answer like in school. Hoshi marks it and shows you what to fix.">Exam</Heading>
      {classes.length > 1 && (
        <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Class">
          {classes.map((n) => (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={n === active}
              onClick={() => pickClass(n)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-[14px] font-extrabold transition-colors ${n === active ? 'bg-[#1E65FA] text-white shadow-[0_2px_0_0_#0A3DAA]' : 'border-2 border-[#E2E8F0] bg-white text-[#475569]'}`}
            >
              Class {n}
            </button>
          ))}
        </div>
      )}
      {!data && !error && (
        <div className="space-y-2.5 mt-3" aria-label="Loading">
          {[0, 1, 2].map((k) => <div key={k} className="h-[92px] rounded-2xl bg-white/80 border border-[#DDE6F5] animate-pulse" />)}
        </div>
      )}
      {error && (<Card><p className="font-bold text-[#8A1F1F]">{error}</p><Btn onClick={load}>Try again</Btn></Card>)}
      {data && (
        <>
          <ResultsCard chapters={chapters} onClick={() => navigate('/exam/results')} />
          {/* The parent number only matters once an exam can be taken (Pro, or a free chapter if the setting gives some) */}
          {chapters.some((c) => !c.locked) && <ParentNumber data={data} onSaved={(r) => setData({ ...data, ...r })} />}
          {data.pro ? null : Number(data.freeChapters) > 0 ? (
            <Pill tone="pro" className="mb-2.5">{Number(data.freeChapters) >= 999 ? `Free plan: ${data.attemptsPerMonth} exams a month on each chapter` : `Free plan: ${data.freeChapters} chapter${Number(data.freeChapters) === 1 ? '' : 's'} free · the rest unlock with Pro 🔒`}</Pill>
          ) : (
            <div className="mb-2.5 rounded-2xl border-[1.5px] border-[#E2B23A] bg-[#FFFAF0] px-3.5 py-3">
              <b className="block text-[15px] text-[#111B33]">Exam mode comes with HoshiYaar Pro 🔒</b>
              <small className="font-semibold text-[#55637D]">Chapter exams marked by AI, a fix-it plan, and a report to Mummy or Papa after every exam.</small>
              <Btn kind="gold" className="!mb-0" onClick={() => navigate('/subscription')}>See Pro plans</Btn>
            </div>
          )}
          {shown.length === 0 && <Card>No chapter exams yet for your class. They are coming soon!</Card>}
          <div className="grid gap-2.5 lg:grid-cols-2 lg:gap-4 [&>*]:!mb-0">
            {shown.map((c) => <ChapterCard key={c.chapterId} c={c} data={data} onPro={() => setSheet(true)} onNeedNumber={setAskNumber} navigate={navigate} />)}
          </div>
        </>
      )}
      {askNumber && (
        <NumberSheet
          chapter={askNumber}
          onClose={() => setAskNumber(null)}
          onSaved={(r) => { setData({ ...data, ...r }); const id = askNumber.chapterId; setAskNumber(null); navigate(`/exam/${id}`); }}
        />
      )}
      {sheet && <ProSheet onClose={() => setSheet(false)} onPro={() => navigate('/subscription')} />}
      <BottomNavigation />
    </Page>
  );
}
