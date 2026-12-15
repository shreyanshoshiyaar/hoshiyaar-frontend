import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import confetti from 'canvas-confetti';
import examService from '../../services/examService.js';
import { useAccess } from '../../context/AccessContext.jsx';
import DesktopSideNav from '../layout/DesktopSideNav.jsx';

// Shared pieces of Exam mode (kid app): page shell, buttons, tags, the result screens (score, answers, fix-it plan)
// and the WhatsApp report status. Colours: Hoshi blue (#1E65FA, dark #0A3DAA) in place of the prototype's purple; the tone named "purple" is that blue.

export const FEELINGS = ['Not ready yet', 'Okay-ish', 'Ready, I know it!'];
export const chapterShort = (t) => String(t || '').replace(/^Chapter\s*\d+\s*[:.-]\s*/i, '').trim() || String(t || '');
export const fmtDay = (iso) => {
  if (!iso) return '';
  const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso}T00:00:00+05:30` : iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
};
export const errReason = (e) => e?.response?.data?.reason || '';
export const errMessage = (e, fallback = 'Something went wrong. Please try again.') =>
  e?.response?.data?.message || (e?.code === 'ECONNABORTED' || !e?.response ? 'No internet? Check the connection and try again.' : fallback);

// Phone: one column (with the bottom bar when nav). Desktop: the app's side panel on the left, the page beside it.
export const Page = ({ children, nav = false, className = '' }) => (
  <div className="min-h-[100dvh] bg-[#F5F8FF] text-[#111B33] font-sans md:flex">
    <DesktopSideNav />
    <div className="flex-1 min-w-0">
      <div className={`mx-auto w-full max-w-md md:max-w-xl px-4 md:px-6 pt-[max(env(safe-area-inset-top),12px)] md:pt-8 ${nav ? 'pb-[110px] md:pb-10' : 'pb-10'} ${className}`}>{children}</div>
    </div>
  </div>
);

export const Title = ({ children, className = '' }) => (
  <h1 className={`text-[22px] leading-tight font-black my-2 ${className}`} style={{ fontFamily: "var(--f-display, 'Fredoka', sans-serif)" }}>{children}</h1>
);

// Round icon buttons (back, close, prev / next): white circle with a soft edge, like the app's other round buttons
const ICONS = {
  back: <path d="M15 18l-6-6 6-6" />,
  next: <path d="M9 6l6 6-6 6" />,
  close: <path d="M18 6L6 18M6 6l12 12" />,
};
export const Icon = ({ name, className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ICONS[name]}</svg>
);
export const IconBtn = ({ name, label, onClick, className = '' }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#E2E8F0] bg-white text-[#1E293B] shadow-[0_2px_0_0_#E2E8F0] transition active:translate-y-[1px] active:shadow-none ${className}`}
  >
    <Icon name={name} />
  </button>
);

// Back: round arrow, with where it goes next to it ("Exam mode", "My results"…); no label = just the arrow
export const BackLink = ({ onClick, children = 'Exam mode' }) => {
  const label = String(children || '').replace(/^[←‹]\s*/, '');
  return (
    <button type="button" onClick={onClick} className="group -ml-0.5 flex min-h-[44px] items-center gap-2.5 py-1" aria-label={label ? `Back to ${label}` : 'Back'}>
      <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#E2E8F0] bg-white text-[#1E293B] shadow-[0_2px_0_0_#E2E8F0] transition group-active:translate-y-[1px] group-active:shadow-none">
        <Icon name="back" />
      </span>
      {label && <span className="text-[15px] font-extrabold text-[#334155]">{label}</span>}
    </button>
  );
};

// Page heading as text, no box: a small coloured line above, the title in the display font with one word picked
// out in Hoshi blue and a hand-drawn yellow underline, and a short line below
export const Heading = ({ kicker, children, accent, sub, className = '' }) => (
  <div className={`mb-3 mt-2 ${className}`}>
    {kicker && <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#1E65FA]">{kicker}</p>}
    <h1 className="mt-0.5 text-[30px] font-black leading-[1.1] text-[#0F1B3D]" style={DISPLAY}>
      {children}
      {accent && (
        <>
          {' '}
          <span className="relative inline-block text-[#1E65FA]">
            {accent}
            <svg viewBox="0 0 120 12" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full" aria-hidden="true">
              <path d="M2 8 Q 20 2, 40 7 T 80 6 T 118 5" fill="none" stroke="#FFC107" strokeWidth="5" strokeLinecap="round" />
            </svg>
          </span>
        </>
      )}
    </h1>
    {!accent && (
      <svg viewBox="0 0 120 12" className="mt-1.5 h-3 w-24" aria-hidden="true">
        <path d="M2 8 Q 20 2, 40 7 T 80 6 T 118 5" fill="none" stroke="#FFC107" strokeWidth="5" strokeLinecap="round" />
      </svg>
    )}
    {sub && <p className={`${accent ? 'mt-3' : 'mt-1.5'} text-[15px] font-semibold leading-snug text-[#55637D]`}>{sub}</p>}
  </div>
);

export const Btn = ({ kind = 'primary', className = '', ...p }) => {
  // The app's own button colours: green "go" buttons (as Continue / All lessons in Learn), plain white for the second
  // choice, amber for Pro, Hoshi blue only for the speak button. Blue elsewhere marks what is selected.
  const k = {
    primary: 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white shadow-[0_4px_0_0_#15803D] active:translate-y-[2px] active:shadow-[0_2px_0_0_#15803D]',
    ghost: 'bg-white text-[#1E293B] border-2 border-[#E2E8F0] shadow-[0_3px_0_0_#E2E8F0] active:translate-y-[2px] active:shadow-none',
    blue: 'bg-[#1E65FA] text-white shadow-[0_4px_0_0_#0A3DAA] active:translate-y-[2px] active:shadow-[0_2px_0_0_#0A3DAA]',
    gold: 'bg-gradient-to-b from-[#FFD54F] to-[#FFC107] text-[#3D2500] shadow-[0_4px_0_0_#F57F17] active:translate-y-[2px] active:shadow-[0_2px_0_0_#F57F17]',
    green: 'bg-gradient-to-b from-[#4ADE80] to-[#16A34A] text-white shadow-[0_4px_0_0_#15803D]',
  }[kind];
  return (
    <button
      type="button"
      {...p}
      className={`block w-full min-h-[46px] my-2 rounded-[14px] px-3 py-2.5 text-[16px] font-extrabold transition disabled:bg-none disabled:bg-[#D3DCEB] disabled:text-white disabled:shadow-none disabled:border-transparent disabled:translate-y-0 ${k} ${className}`}
    />
  );
};

export const Pill = ({ tone = 'purple', children, className = '' }) => {
  const t = {
    purple: 'bg-[#E3EDFF] text-[#0A3DAA]', green: 'bg-[#E3F6E8] text-[#1D6B32]', yellow: 'bg-[#FFF4C2] text-[#6B5600]',
    red: 'bg-[#FDE3E3] text-[#8A1F1F]', grey: 'bg-[#EEE] text-[#777]', pro: 'bg-[#FFF3D6] text-[#6B4A00] border-[1.5px] border-[#E2B23A]',
  }[tone];
  return <span className={`inline-block whitespace-nowrap rounded-lg px-2 py-0.5 text-[11.5px] font-extrabold ${t} ${className}`}>{children}</span>;
};

export const Marks = ({ children }) => <Pill tone="pro" className="text-[12px]">{children}</Pill>;

export const DISPLAY = { fontFamily: "var(--f-display, 'Fredoka', sans-serif)" };

// Exams left this month as dots: filled = still available
export const AttemptDots = ({ used = 0, limit = 3, light = false }) => (
  <span className="inline-flex items-center gap-1" aria-label={`${Math.max(0, limit - used)} of ${limit} exams left this month`}>
    {Array.from({ length: limit }, (_, k) => (
      <i key={k} className={`h-2.5 w-2.5 rounded-full ${k < limit - used ? (light ? 'bg-white' : 'bg-[#1E65FA]') : (light ? 'bg-white/30' : 'bg-[#D3DCEB]')}`} />
    ))}
  </span>
);

// Score as a ring: green for a good score, Hoshi blue in the middle, amber when low
const ringColour = (p) => (p >= 0.8 ? '#22C55E' : p >= 0.5 ? '#1E65FA' : '#F5A524');
const ScoreRing = ({ score, max }) => {
  const r = 38; const c = 2 * Math.PI * r; const p = max ? Math.max(0, Math.min(1, score / max)) : 0;
  return (
    <div className="relative h-[96px] w-[96px] shrink-0">
      <svg viewBox="0 0 96 96" className="h-full w-full -rotate-90">
        <circle cx="48" cy="48" r={r} fill="none" stroke="#E3EDFF" strokeWidth="9" />
        <circle cx="48" cy="48" r={r} fill="none" stroke={ringColour(p)} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - p)} style={{ transition: 'stroke-dashoffset 1s ease-out' }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <b className="text-[26px] font-black text-[#0F1B3D]" style={DISPLAY}>{score}</b>
        <small className="mt-0.5 text-[12px] font-bold text-[#55637D]">of {max}</small>
      </div>
    </div>
  );
};

const scoreWords = (pct) => (pct >= 80 ? ['Superstar! 🌟', 'You really know this chapter.']
  : pct >= 50 ? ['Good work! 👍', 'A few gaps to fix and you are there.']
    : pct > 0 ? ['Good try! 💪', 'Hoshi made you a plan to fix the gaps.']
      : ["Let's learn this together", 'Every expert started here. Your fix-it plan is ready.']);

export const Card = ({ className = '', children, ...p }) => (
  <div {...p} className={`mb-2.5 rounded-2xl border-[1.5px] border-[#DDE6F5] bg-white px-3.5 py-3 ${className}`}>{children}</div>
);

const Box = ({ tone, label, children }) => {
  const t = { green: 'bg-[#E3F6E8] text-[#1D6B32]', red: 'bg-[#FDE3E3] text-[#8A1F1F]', yellow: 'bg-[#FFF4C2] text-[#6B5600]', grey: 'bg-[#EEE] text-[#666]', blue: 'bg-[#E6F0FC] text-[#1A4F8A]', purple: 'bg-[#EEF4FF] text-[#111B33]' }[tone];
  return (
    <div className={`my-1.5 rounded-xl px-3 py-2 text-[14.5px] ${t}`}>
      {label && <div className="mb-0.5 text-[12px] font-extrabold">{label}</div>}
      {children}
    </div>
  );
};

// The report to the parent: sent / sending / not sent (with Try again)
export function WhatsAppStatus({ attempt, poll = false, compact = false }) {
  const [status, setStatus] = useState(attempt?.whatsapp?.status || attempt?.whatsappStatus || 'pending');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setStatus(attempt?.whatsapp?.status || attempt?.whatsappStatus || 'pending'); }, [attempt?._id]);
  // Just submitted: the report is sent in the background; check a few times
  useEffect(() => {
    if (!poll || status !== 'pending' || !attempt?._id) return undefined;
    let n = 0;
    const id = setInterval(async () => {
      n += 1;
      try {
        const r = await examService.attempt(attempt._id);
        const s = r?.attempt?.whatsapp?.status;
        if (s && s !== 'pending') { setStatus(s); clearInterval(id); }
      } catch (_) {}
      if (n >= 12) clearInterval(id);
    }, 2500);
    return () => clearInterval(id);
  }, [poll, status, attempt?._id]);

  const resend = async () => {
    setBusy(true);
    try { setStatus((await examService.resend(attempt._id))?.status || 'failed'); } catch (_) { setStatus('failed'); }
    setBusy(false);
  };

  if (compact) {
    const label = { sent: 'sent to parent ✓', pending: 'sending to parent…', off: 'report not sent (off)', failed: 'report not sent', no_number: 'no parent number' }[status] || status;
    return <span className={status === 'sent' ? 'text-[#1D6B32]' : status === 'pending' ? 'text-[#6B5600]' : 'text-[#8A1F1F]'}>{label}</span>;
  }
  if (status === 'sent') return <Box tone="green"><b>✓ Report sent to parent on WhatsApp</b></Box>;
  if (status === 'pending') return <Box tone="yellow"><b>Sending your report to your parent on WhatsApp…</b></Box>;
  return (
    <Box tone="red">
      <b>{status === 'off' ? 'Report not sent: WhatsApp is switched off on this server' : status === 'no_number' ? "Report not sent: add your parent's number" : 'Report not sent yet'}</b>
      {status !== 'off' && (
        <button type="button" disabled={busy} onClick={resend} className="ml-2 underline font-extrabold">{busy ? 'Sending…' : 'Try again'}</button>
      )}
    </Box>
  );
}

const tone = (a) => (a.got === a.marks ? 'green' : a.got === 0 ? 'red' : 'yellow');

// Score, then answers one by one, then the fix-it plan. Used right after an exam and from Attempts.
// "Last time 10/16 · ↑ better" under the score. Compared in percent, as two exams of a chapter can have different marks.
function LastTime({ now, prev }) {
  const p = (x) => (x.maxScore ? x.score / x.maxScore : 0);
  const d = Math.round((p(now) - p(prev)) * 100);
  const word = d > 0 ? `↑ ${d}% better` : d < 0 ? `↓ ${-d}% lower` : 'same as before';
  return (
    <small className={`mt-1.5 inline-block rounded-full px-2.5 py-0.5 text-[13px] font-bold ${d > 0 ? 'bg-[#E3F6E8] text-[#1D6B32]' : d < 0 ? 'bg-[#FFF4C2] text-[#6B5600]' : 'bg-[#EEF2F8] text-[#475569]'}`}>
      Last time {prev.score}/{prev.maxScore} · {word}
    </small>
  );
}

// Under the fix-it plan, for learners without Pro: the moment a parent sees the score and the plan is where they
// decide, so offer Pro right there. Hidden for Pro learners, admins, and while the status is unknown.
// Shown on the score screen and under the fix-it plan. The Pro status is read once per result (useExamPro).
const useExamPro = () => {
  const [info, setInfo] = useState(null);
  useEffect(() => {
    let live = true;
    examService.home().then((d) => { if (live) setInfo(d); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return info;
};
function ProUnderPlan({ navigate, info, where, pct }) {
  const { access } = useAccess();
  if (!info || info.pro !== false) return null;
  // The live Pro price (Admin → Payments), else the relaunch price
  const price = Number(access?.plan?.amount) || 99;
  const was = Number(access?.plan?.discountedFrom) || 0;
  const locked = (info.chapters || []).filter((c) => c.locked).length;
  const head = pct < 60
    ? 'Gaps like these are hiding in other chapters too'
    : 'Great score! Is every chapter this strong?';
  return (
    <div data-exam-pro-cta={where} className="mb-3 rounded-2xl bg-gradient-to-br from-[#4C1D95] to-[#2E0854] px-3.5 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_4px_0_0_#1E0538]">
      <b className="block text-[18px] leading-tight text-[#FDE68A]" style={DISPLAY}>{head}</b>
      {locked > 0 && <p className="mt-1 text-[13.5px] font-bold text-white/80">🔒 {locked} more chapter exam{locked === 1 ? ' is' : 's are'} locked</p>}
      <ul className="mt-2.5 space-y-1 text-[14px] font-bold text-white">
        {['Every lesson and every chapter exam', 'A fix-it plan after each exam', 'WhatsApp report to parents every time'].map((t) => (
          <li key={t} className="flex items-center gap-2"><span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[#FCD34D] text-[12px] font-black text-[#3B0764]">✓</span>{t}</li>
        ))}
      </ul>
      <div className="mt-2.5 flex items-baseline gap-2">
        {was > price && <s className="text-[14px] font-bold text-white/55">₹{was}</s>}
        <b className="text-[21px] font-black text-[#FDE68A]" style={DISPLAY}>₹{price}</b>
        <span className="text-[13px] font-bold text-white/80">for 6 months · less than ₹{Math.ceil(price / 6)} a month</span>
      </div>
      <Btn kind="gold" className="!mb-0 !mt-2.5 !text-[17px] !bg-gradient-to-r !from-[#FDE68A] !via-[#FCD34D] !to-[#F59E0B] !text-[#3B0764] !shadow-[0_4px_0_0_#B45309]" onClick={() => navigate('/subscription')}>Unlock Pro, ₹{price}</Btn>
    </div>
  );
}

export function AttemptResult({ attempt, used, attemptsPerMonth = 3, resetsOn, justSubmitted = false, onDone }) {
  const navigate = useNavigate();
  const [view, setView] = useState('score');
  const [i, setI] = useState(0);
  const answers = attempt.answers || [];
  const left = used == null ? null : Math.max(0, attemptsPerMonth - used);
  const proInfo = useExamPro();
  useEffect(() => { window.scrollTo(0, 0); }, [view, i]);
  useEffect(() => {
    if (!justSubmitted || !attempt.maxScore || attempt.score / attempt.maxScore < 0.8) return;
    try { confetti({ particleCount: 110, spread: 75, origin: { y: 0.3 }, colors: ['#1E65FA', '#FFD54F', '#22C55E', '#FFFFFF'] }); } catch (_) { /* no confetti */ }
  }, [justSubmitted, attempt._id]);

  if (view === 'score') {
    const pct = attempt.maxScore ? Math.round((attempt.score / attempt.maxScore) * 100) : 0;
    const [head, line] = scoreWords(pct);
    return (
      <>
        <div className="mb-3 mt-3">
          <p className="text-[12px] font-extrabold uppercase tracking-[0.16em] text-[#1E65FA]">{chapterShort(attempt.chapterTitle)} · attempt {attempt.attemptNo}</p>
          <div className="mt-2 flex items-center gap-4">
            <ScoreRing score={attempt.score} max={attempt.maxScore} />
            <div className="min-w-0">
              <div className="text-[25px] font-black leading-[1.1] text-[#0F1B3D]" style={DISPLAY}>{head}</div>
              <svg viewBox="0 0 120 12" className="mt-1 h-3 w-20" aria-hidden="true"><path d="M2 8 Q 20 2, 40 7 T 80 6 T 118 5" fill="none" stroke="#FFC107" strokeWidth="5" strokeLinecap="round" /></svg>
              <p className="mt-1 text-[14.5px] font-semibold leading-snug text-[#55637D]">{line}</p>
              {attempt.previous && <LastTime now={attempt} prev={attempt.previous} />}
            </div>
          </div>
        </div>
        <Card className="!px-3.5 !py-2.5">
          <div className="mb-1 text-[12px] font-extrabold uppercase tracking-wide text-[#55637D]">Concept by concept</div>
          {answers.map((a) => {
            const t = tone(a);
            return (
              <div key={a.qid} className="py-1.5">
                <div className="flex items-center justify-between gap-2 text-[14px] font-bold">
                  <span className="min-w-0 truncate">{a.concept || a.text}</span>
                  <span className={{ green: 'text-[#1D6B32]', yellow: 'text-[#8A6A00]', red: 'text-[#B42318]' }[t]}>{a.got}/{a.marks}</span>
                </div>
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-[#EEF2F8]">
                  <div className={`h-full rounded-full ${{ green: 'bg-[#22C55E]', yellow: 'bg-[#F5B400]', red: 'bg-[#EF4444]' }[t]}`} style={{ width: `${a.marks ? Math.max(4, (a.got / a.marks) * 100) : 0}%` }} />
                </div>
              </div>
            );
          })}
        </Card>
        <WhatsAppStatus attempt={attempt} poll={justSubmitted} />
        <Btn onClick={() => { setI(0); setView('answers'); }}>See my answers</Btn>
        <Btn kind="ghost" onClick={() => setView('fix')}>{answers.some((a) => a.got < a.marks) ? 'Skip to fix-it plan' : 'Next'}</Btn>
        <ProUnderPlan navigate={navigate} info={proInfo} where="score" pct={pct} />
      </>
    );
  }

  if (view === 'answers') {
    const a = answers[i];
    return (
      <>
        <div className="mt-2 flex items-center justify-between">
          <IconBtn name="back" label={i > 0 ? 'Previous question' : 'Back to my score'} onClick={() => (i > 0 ? setI(i - 1) : setView('score'))} />
          <Pill>Q{i + 1} · {a.got}/{a.marks}</Pill>
          {i < answers.length - 1
            ? <IconBtn name="next" label="Next question" onClick={() => setI(i + 1)} />
            : <button type="button" onClick={() => setView('fix')} className="flex h-10 items-center gap-1 rounded-full bg-[#1E65FA] pl-3.5 pr-2 text-[14px] font-extrabold text-white shadow-[0_2px_0_0_#0A3DAA]">Plan<Icon name="next" className="h-4 w-4" /></button>}
        </div>
        <div className="my-1.5 flex justify-center gap-1.5">
          {answers.map((x, k) => (
            <button key={x.qid} type="button" aria-label={`Question ${k + 1}`} onClick={() => setI(k)}
              className={`h-2.5 rounded-full transition-all ${k === i ? 'w-6' : 'w-2.5'} ${{ green: 'bg-[#22C55E]', yellow: 'bg-[#F5B400]', red: 'bg-[#EF4444]' }[tone(x)]} ${k === i ? '' : 'opacity-50'}`} />
          ))}
        </div>
        <p className="my-2 text-[17px] font-extrabold leading-snug" style={DISPLAY}>{a.text}</p>
        <Box tone="purple" label={`Your answer (${a.skipped ? 'skipped' : a.mode})`}>{a.skipped ? <i>No answer</i> : `"${a.answer}"`}</Box>
        {a.analysis ? (
          // The teacher's analysis: what is right, wrong, missing, and language (typed answers only)
          <>
            {a.analysis.right && <Box tone="green" label={`✓ What's right (+${a.got})`}>{a.analysis.right}</Box>}
            {a.analysis.wrong && <Box tone="red" label="✗ What's wrong">{a.analysis.wrong}</Box>}
            {a.analysis.missing && <Box tone="yellow" label={a.got < a.marks ? `+ What's missing (−${a.marks - a.got})` : '+ To make it even better'}>{a.analysis.missing}</Box>}
            {!a.skipped && a.mode === 'typed' && a.analysis.grammar && <Box tone="grey" label="✎ Language (no marks lost)">{a.analysis.grammar}</Box>}
          </>
        ) : (
          <>
            {a.right.length > 0 && <Box tone="green" label={`What you got right (+${a.got})`}>{a.right.map((x, k) => <div key={k}>{x}</div>)}</Box>}
            {a.got < a.marks && !a.skipped && a.miss.length > 0 && <Box tone="red" label={`Concept gap (−${a.marks - a.got})`}>{a.miss.map((x, k) => <div key={k}>{x}</div>)}</Box>}
            {!a.skipped && a.mode === 'typed' && a.tips.length > 0 && <Box tone="yellow" label="Language tip (no marks lost)">{a.tips.map((x, k) => <div key={k}>{x}</div>)}</Box>}
          </>
        )}
        {!a.skipped && a.mode === 'spoken' && <Box tone="grey">Spoken answer: grammar not marked</Box>}
        {a.modelAnswer && <Box tone="blue" label="Correct answer">{a.modelAnswer}</Box>}
      </>
    );
  }

  // Fix-it plan: one step per Unit to revise (a Unit that teaches several weak concepts comes once), the most marks
  // to win back first. Each step opens that Unit in Learn.
  const weak = answers.filter((a) => a.got < a.marks);
  const openUnit = (unitId) => navigate(`/learn?${new URLSearchParams({ chapterId: attempt.chapterId, unitId }).toString()}`);
  const unitsOf = (a) => (a.units?.length ? a.units : (a.unitId && a.unitTitle ? [{ unitId: a.unitId, title: a.unitTitle }] : []));
  const steps = [];
  const byUnit = new Map();
  for (const a of weak) {
    const lost = a.marks - a.got;
    const us = unitsOf(a);
    for (const u of us.length ? us : [{ unitId: '', title: 'Revise this in Learn' }]) {
      if (!byUnit.has(u.unitId)) { const st = { ...u, lost: 0, concepts: [] }; byUnit.set(u.unitId, st); steps.push(st); }
      const st = byUnit.get(u.unitId);
      st.lost += lost;
      st.concepts.push({ name: a.concept || a.text, got: a.got });
    }
  }
  steps.sort((x, y) => y.lost - x.lost);
  return (
    <>
      <IconBtn name="back" label="Back to my answers" className="mt-1.5" onClick={() => { setI(Math.max(0, answers.length - 1)); setView('answers'); }} />
      <Heading kicker={chapterShort(attempt.chapterTitle)} accent="plan" sub={steps.length ? `${steps.length} thing${steps.length > 1 ? 's' : ''} to revise, the most marks first` : 'Nothing to fix this time!'}>Your fix-it</Heading>
      <div className="mt-3">
        {steps.length ? steps.map((st, k) => (
          <div key={st.unitId || k} className="mb-2.5 rounded-2xl border-[1.5px] border-[#FBD38D] border-l-[6px] border-l-[#F2A024] bg-white px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <small className="font-extrabold uppercase tracking-wide text-[#B45309]">Step {k + 1}</small>
              <Pill tone="yellow">Up to {st.lost} mark{st.lost > 1 ? "s" : ""}</Pill>
            </div>
            <b className="mt-1 block text-[17px] leading-tight" style={DISPLAY}>{st.title}</b>
            <div className="mt-1.5 flex flex-wrap gap-1">
              {st.concepts.map((c) => <Pill key={c.name} tone={c.got === 0 ? 'red' : 'yellow'}>{c.name}</Pill>)}
            </div>
            {st.unitId && <Btn className="!mb-0 !mt-2.5 !min-h-[42px] !py-2 !text-[15px]" onClick={() => openUnit(st.unitId)}>Revise now ▶</Btn>}
          </div>
        )) : <Box tone="green"><b>Full marks. Superstar!</b></Box>}
      </div>
      <ProUnderPlan navigate={navigate} info={proInfo} where="plan" pct={(attempt.maxScore ? Math.round((attempt.score / attempt.maxScore) * 100) : 0)} />
      {left != null && (
        <Card className="flex items-center justify-between gap-2">
          <span className="text-[14.5px] font-bold">{left > 0 ? `Retake when ready · ${left} left this month` : `No retakes left · opens again ${fmtDay(resetsOn)}`}</span>
          <AttemptDots used={attemptsPerMonth - left} limit={attemptsPerMonth} />
        </Card>
      )}
      <Btn kind="ghost" onClick={() => setView('score')}>Back to my score</Btn>
      <Btn onClick={onDone}>Back to Exam mode</Btn>
    </>
  );
}
