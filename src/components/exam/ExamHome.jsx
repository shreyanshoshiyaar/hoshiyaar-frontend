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

function ParentNumber({ data, onSaved }) {
  const [editing, setEditing] = useState(!data.hasParentNumber);
  const [num, setNum] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setEditing(!data.hasParentNumber); }, [data.hasParentNumber]);

  const save = async () => {
    const digits = num.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
    if (digits.length !== 10) { setMsg('Enter a 10 digit number'); return; }
    setBusy(true);
    setMsg('');
    try {
      const r = await examService.saveParentNumber(digits);
      onSaved(r);
      setEditing(false);
      setNum('');
    } catch (e) {
      setMsg(errMessage(e));
    }
    setBusy(false);
  };

  if (!editing) {
    return (
      <div className="mb-2.5 flex items-center justify-between rounded-xl bg-[#E3F6E8] px-3 py-1.5 text-[13.5px] font-extrabold text-[#1D6B32]">
        <span>Parent WhatsApp: +91 {data.parentNumber}</span>
        <button type="button" className="min-h-[34px] underline" onClick={() => setEditing(true)}>Change</button>
      </div>
    );
  }
  return (
    <div className="mb-2.5 rounded-2xl border-2 border-[#E05555] bg-[#FDE3E3] p-3 font-bold text-[#8A1F1F]">
      {data.hasParentNumber ? "Change Mummy or Papa's WhatsApp number" : "Add Mummy or Papa's WhatsApp number to unlock exams."}
      <p className="mt-0.5 text-[12.5px] font-semibold opacity-90">Your exam report goes to this number after every exam.</p>
      <div className="mt-2 flex items-center gap-2">
        <span className="rounded-xl border-2 border-[#CFE0FF] bg-white px-2.5 py-2.5 text-[16px] font-bold text-[#111B33]">+91</span>
        <input
          inputMode="tel"
          autoComplete="tel"
          maxLength={14}
          value={num}
          onChange={(e) => setNum(e.target.value)}
          placeholder="98xxx xxxxx"
          className="min-w-0 flex-1 rounded-xl border-2 border-[#CFE0FF] bg-white px-3 py-2.5 text-[16px] font-semibold text-[#111B33] outline-none focus:border-[#9DBEFD]"
        />
      </div>
      {msg && <p className="mt-1 text-[13px]">{msg}</p>}
      <Btn disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save number'}</Btn>
      {data.hasParentNumber && <button type="button" className="w-full min-h-[36px] text-[#0A3DAA] font-extrabold" onClick={() => setEditing(false)}>Cancel</button>}
    </div>
  );
}

function ChapterCard({ c, data, onPro, navigate }) {
  if (c.locked) {
    return (
      <button type="button" onClick={onPro} className="mb-2.5 block w-full rounded-2xl border-[1.5px] border-[#E2B23A] bg-[#FFFAF0] px-3.5 py-3 text-left">
        <div className="flex items-center justify-between gap-2"><b className="text-[15px]">{c.title}</b><Pill tone="pro">PRO 🔒</Pill></div>
        <small className="font-bold text-[#55637D]">Unlock with Pro</small>
      </button>
    );
  }
  const limit = data.attemptsPerMonth;
  const full = c.used >= limit;
  const noNumber = !data.hasParentNumber;
  const start = () => navigate(`/exam/${c.chapterId}`);
  const history = () => navigate(`/exam/${c.chapterId}/attempts`);
  return (
    <Card className="shadow-[0_3px_0_0_#DDE6F5]">
      <div className="flex items-start justify-between gap-2"><b className="text-[15.5px] leading-snug" style={DISPLAY}>{c.title}</b><Marks>{c.maxScore != null ? `${c.maxScore} marks` : `${c.questionCount} Qs`}</Marks></div>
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
          <Btn disabled={noNumber} className="!my-1.5 !min-h-[40px] !py-2 !text-[14px]" onClick={start}>Retake ▶</Btn>
          <Btn kind="ghost" className="!my-1.5 !min-h-[40px] !py-2 !text-[14px]" onClick={history}>Attempts ({c.attempts})</Btn>
        </div>
      ) : (
        <Btn disabled={noNumber} className="!mb-0" onClick={start}>{noNumber ? 'Take exam (locked)' : 'Take exam ▶'}</Btn>
      )}
    </Card>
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
    <Page nav>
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
          <button
            type="button"
            onClick={() => navigate('/exam/results')}
            className="mb-2.5 flex w-full items-center justify-between rounded-2xl border-[1.5px] border-[#DDE6F5] bg-white px-3.5 py-3 text-left active:bg-[#F5F8FF]"
          >
            <span className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E3EDFF] text-[#1E65FA]" aria-hidden="true">
                <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" viewBox="0 0 24 24"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>
              </span>
              <span>
                <b className="block text-[15px] text-[#111B33]">My results</b>
                <small className="font-semibold text-[#55637D]">Every exam you have taken, and what to practise</small>
              </span>
            </span>
            <span className="text-[20px] font-bold text-[#94A3B8]">›</span>
          </button>
          {/* The parent number only matters once an exam can be taken (Pro, or a free chapter if the setting gives some) */}
          {chapters.some((c) => !c.locked) && <ParentNumber data={data} onSaved={(r) => setData({ ...data, ...r })} />}
          {data.pro ? null : Number(data.freeChapters) > 0 ? (
            <Pill tone="pro" className="mb-2.5">Free plan: exams on {data.freeChapters} chapters</Pill>
          ) : (
            <div className="mb-2.5 rounded-2xl border-[1.5px] border-[#E2B23A] bg-[#FFFAF0] px-3.5 py-3">
              <b className="block text-[15px] text-[#111B33]">Exam mode comes with HoshiYaar Pro 🔒</b>
              <small className="font-semibold text-[#55637D]">Chapter exams marked by AI, a fix-it plan, and a report to Mummy or Papa after every exam.</small>
              <Btn kind="gold" className="!mb-0" onClick={() => navigate('/subscription')}>See Pro plans</Btn>
            </div>
          )}
          {shown.length === 0 && <Card>No chapter exams yet for your class. They are coming soon!</Card>}
          {shown.map((c) => <ChapterCard key={c.chapterId} c={c} data={data} onPro={() => setSheet(true)} navigate={navigate} />)}
        </>
      )}
      {sheet && <ProSheet onClose={() => setSheet(false)} onPro={() => navigate('/subscription')} />}
      <BottomNavigation />
    </Page>
  );
}
