import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import examService from '../../services/examService.js';
import { refreshExamStatus } from '../../hooks/useExamMode.js';
import { playTtsAudio, stopAllAudio } from '../../utils/audioPreloadService.js';
import { useSpeechAnswer, speechSupported } from './useSpeechAnswer.js';
import { Page, Title, BackLink, Btn, Pill, Marks, Card, AttemptResult, FEELINGS, chapterShort, fmtDay, errMessage, errReason, AttemptDots, DISPLAY, IconBtn, Heading } from './ExamUI.jsx';

const FEEL_ICONS = ['😟', '🙂', '😎'];

// One chapter exam: intro → how do you feel → questions (type or speak) → review & submit → checking → score →
// answers → fix-it plan. The questions come from the chapter's own lessons and are drawn when the learner taps
// Start (new ones first). Nothing counts until Submit; the drawn paper and answers in progress are kept on the
// phone for this session, so a reload does not lose them.

const draftKey = (id) => `exam_draft_${id}`;
const readDraft = (id) => { try { return JSON.parse(sessionStorage.getItem(draftKey(id)) || 'null'); } catch (_) { return null; } };
const writeDraft = (id, d) => { try { sessionStorage.setItem(draftKey(id), JSON.stringify(d)); } catch (_) {} };
const clearDraft = (id) => { try { sessionStorage.removeItem(draftKey(id)); } catch (_) {} };

function Checking() {
  const [k, setK] = useState(0);
  const lines = ['Reading your answers…', 'Checking the key points…', 'Writing your fix-it plan…'];
  useEffect(() => { const id = setInterval(() => setK((x) => Math.min(x + 1, lines.length - 1)), 2200); return () => clearInterval(id); }, []);
  return (
    <div className="pt-20 text-center">
      <style>{'@keyframes hyWrite{0%,100%{transform:translate(0,0) rotate(-8deg)}25%{transform:translate(10px,-4px) rotate(4deg)}50%{transform:translate(20px,0) rotate(-8deg)}75%{transform:translate(10px,4px) rotate(4deg)}}'}</style>
      <div className="mx-auto flex h-[120px] w-[120px] items-center justify-center rounded-full bg-[#E3EDFF]">
        <span className="-ml-5 text-[56px] leading-none" style={{ animation: 'hyWrite 1.6s ease-in-out infinite' }} aria-hidden="true">✍️</span>
      </div>
      <div className="mt-4 text-[21px] font-black" style={DISPLAY}>Hoshi is checking your answers</div>
      <p className="mt-1 text-[15px] font-bold text-[#1E65FA]" aria-live="polite">{lines[k]}</p>
      <div className="mx-auto mt-3 flex w-24 gap-1.5">
        {lines.map((_, j) => <i key={j} className={`h-1.5 flex-1 rounded-full transition-colors ${j <= k ? 'bg-[#1E65FA]' : 'bg-[#DAE3F5]'}`} />)}
      </div>
      <div className="mx-5 mt-6 rounded-xl bg-[#E3F6E8] px-3 py-2 text-[14px] font-bold text-[#1D6B32]">Your report will go to your parent on WhatsApp automatically</div>
    </div>
  );
}

function Question({ paper: exam, i, answer, mode, onChange, onNext, onSkip, onBack, onLeave }) {
  const q = exam.questions[i];
  const [heardOpen, setHeardOpen] = useState(mode === 'spoken' && Boolean(answer));
  const speech = useSpeechAnswer({
    onText: (t) => { onChange((answer && mode === 'spoken' ? `${answer} ` : '') + t, 'spoken'); setHeardOpen(true); },
  });
  useEffect(() => { setHeardOpen(mode === 'spoken' && Boolean(answer)); speech.stop(); }, [i]);
  useEffect(() => () => stopAllAudio(), []);

  return (
    <>
      <div className="mt-1.5 flex items-center justify-between">
        <IconBtn name="back" label="Back" onClick={onBack} />
        <Pill>Q{i + 1} of {exam.questions.length}</Pill>
        <IconBtn name="close" label="Leave the exam" onClick={onLeave} />
      </div>
      <div className="my-2 flex gap-1.5">
        {exam.questions.map((_, j) => <i key={j} className={`h-[7px] flex-1 rounded-full transition-colors ${j < i ? 'bg-[#1E65FA]' : j === i ? 'bg-[#9DBEFD]' : 'bg-[#DAE3F5]'}`} />)}
      </div>
      <div className="my-2.5 rounded-[18px] border-[1.5px] border-[#DDE6F5] bg-white px-3.5 pb-3.5 pt-3 shadow-[0_3px_0_0_#DDE6F5]">
        <div className="flex items-center justify-between gap-2">{q.concept ? <Pill>{q.concept}</Pill> : <span />}<Marks>{q.marks} mark{q.marks > 1 ? 's' : ''}</Marks></div>
        <div className="mt-2 flex items-start gap-2">
          <p className="flex-1 text-[19px] font-extrabold leading-snug" style={DISPLAY}>{q.text}</p>
          <button type="button" aria-label="Read the question aloud" onClick={() => playTtsAudio(q.text)} className="shrink-0 h-10 w-10 rounded-full bg-[#E3EDFF] text-[18px] active:scale-95">🔊</button>
        </div>
      </div>

      {speech.listening ? (
        <Card className="text-center !py-4 font-extrabold text-[#C0392B]">
          <span className="mr-1.5 inline-block h-3 w-3 animate-pulse rounded-full bg-[#E74C3C]" />Listening… speak now
          {speech.interim && <p className="mt-2 text-[14px] font-semibold text-[#111B33]">{speech.interim}</p>}
        </Card>
      ) : null}
      {!speech.listening && heardOpen && mode === 'spoken' ? (
        <>
          <div className="text-[12px] font-extrabold">Hoshi heard (tap to edit):</div>
          <textarea
            rows={4}
            value={answer}
            onChange={(e) => onChange(e.target.value, 'spoken')}
            className="w-full resize-none rounded-[14px] border-2 border-[#ECD36A] bg-[#FFF8D6] p-2.5 text-[16px] font-semibold outline-none"
          />
        </>
      ) : !speech.listening && (
        <textarea
          rows={5}
          value={answer}
          placeholder="Type your answer here, or tap the mic to speak…"
          onChange={(e) => onChange(e.target.value, 'typed')}
          className="w-full resize-none rounded-[14px] border-2 border-[#CFE0FF] bg-white p-2.5 text-[16px] font-semibold outline-none focus:border-[#9DBEFD]"
        />
      )}
      {speech.error && <p className="mt-1 text-[13px] font-bold text-[#8A1F1F]">{speech.error}</p>}
      {speechSupported() && (
        <Btn kind="blue" onClick={speech.toggle}>
          {speech.listening ? '■ Stop' : heardOpen && mode === 'spoken' ? '🎤 Speak more' : '🎤 Tap to speak'}
        </Btn>
      )}
      <Btn disabled={!answer.trim() || speech.listening} onClick={onNext}>Next</Btn>
      <button type="button" className="w-full min-h-[40px] font-extrabold text-[#0A3DAA]" onClick={onSkip}>Skip · I don't know yet</button>
    </>
  );
}

export default function ExamRun() {
  const { chapterId } = useParams();
  const navigate = useNavigate();
  const [exam, setExam] = useState(null);
  const [paper, setPaper] = useState(null); // { startId, questions, maxScore }
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState('intro');
  const [feel, setFeel] = useState(null);
  const [q, setQ] = useState(0);
  const [ans, setAns] = useState([]);
  const [modes, setModes] = useState([]);
  const [fromReview, setFromReview] = useState(false);
  const [result, setResult] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const submitting = useRef(false);
  const toExam = () => navigate('/exam', { replace: true });

  useEffect(() => {
    let alive = true;
    examService.chapter(chapterId).then((d) => {
      if (!alive) return;
      setExam(d);
      const saved = readDraft(chapterId);
      const n = saved?.paper?.questions?.length || 0;
      if (n && Array.isArray(saved.ans) && saved.ans.length === n && ['q', 'review'].includes(saved.step)) {
        setPaper(saved.paper); setAns(saved.ans); setModes(saved.modes || Array(n).fill('typed')); setFeel(saved.feel ?? null);
        setQ(Math.min(saved.q || 0, n - 1)); setStep(saved.step);
      }
    }).catch((e) => {
      if (!alive) return;
      const r = errReason(e);
      setError(r === 'pro' ? 'Exams on this chapter come with HoshiYaar Pro.' : r === 'not_available' ? 'Exam mode is not available yet.' : errMessage(e, 'Could not load the exam.'));
    });
    return () => { alive = false; };
  }, [chapterId]);

  useEffect(() => {
    if (paper && ['q', 'review'].includes(step)) writeDraft(chapterId, { step, feel, q, ans, modes, paper });
  }, [paper, step, feel, q, ans, modes]);
  useEffect(() => { window.scrollTo(0, 0); }, [step, q]);

  const leave = () => {
    if (window.confirm("Leave the exam? Your answers won't be saved and this attempt won't count.")) { clearDraft(chapterId); toExam(); }
  };
  const setAnswer = (text, mode) => {
    setAns((a) => a.map((x, j) => (j === q ? text : x)));
    setModes((m) => m.map((x, j) => (j === q ? mode : x)));
  };
  const next = () => {
    if (fromReview || q === paper.questions.length - 1) { setFromReview(false); setStep('review'); } else setQ(q + 1);
  };

  // Start: the server draws this exam's questions from the chapter's lessons
  const [startError, setStartError] = useState('');
  const startPaper = async () => {
    if (starting) return;
    setStarting(true);
    setStartError('');
    try {
      const p = await examService.start(chapterId);
      const n = p.questions.length;
      setPaper(p); setAns(Array(n).fill('')); setModes(Array(n).fill('typed'));
      setQ(0); setFromReview(false); setStep('q');
    } catch (e) {
      const reason = errReason(e);
      setStartError(reason === 'limit' ? `All exams for this chapter are used this month. They open again on ${fmtDay(e.response?.data?.resetsOn)}.`
        : reason === 'no_parent_number' ? "Add your parent's WhatsApp number in Exam mode first."
          : errMessage(e, 'Could not start the exam. Please try again.'));
    }
    setStarting(false);
  };

  const submit = async () => {
    if (submitting.current) return;
    submitting.current = true;
    setSubmitError('');
    setStep('checking');
    try {
      const r = await examService.submit(chapterId, {
        startId: paper.startId,
        feeling: feel,
        answers: paper.questions.map((x, j) => ({ qid: x.qid, answer: ans[j] || '', mode: modes[j] || 'typed' })),
      });
      clearDraft(chapterId);
      refreshExamStatus();
      setResult(r);
      setStep('result');
    } catch (e) {
      const reason = errReason(e);
      if (reason === 'no_start') {
        // The drawn paper expired (2 days) or the lessons changed: start again
        clearDraft(chapterId); setPaper(null); setStep('intro');
        setStartError(errMessage(e));
        submitting.current = false;
        return;
      }
      setSubmitError(reason === 'limit' ? `All exams for this chapter are used this month. They open again on ${fmtDay(e.response?.data?.resetsOn)}.`
        : reason === 'no_parent_number' ? "Add your parent's WhatsApp number in Exam mode first."
          : errMessage(e, 'Could not check your answers. Your answers are safe: please try again.'));
      setStep('review');
    }
    submitting.current = false;
  };

  if (error) return <Page><BackLink onClick={toExam} /><Card><p className="font-bold text-[#8A1F1F]">{error}</p></Card></Page>;
  if (!exam) return <Page><div className="mt-16 h-40 rounded-2xl bg-white/80 animate-pulse" /></Page>;

  const limit = exam.attemptsPerMonth;
  const answered = ans.filter((x) => x.trim()).length;

  return (
    <Page>
      {step === 'intro' && (
        <>
          <BackLink onClick={toExam} />
          <Heading kicker={`${exam.className ? `Class ${exam.className} ` : ''}${exam.subjectName} · Chapter exam`}>{chapterShort(exam.title)}</Heading>
          <div className="mb-2.5 grid grid-cols-3 gap-2">
            {[
              [exam.questionCount, 'questions'],
              [exam.maxScore != null ? exam.maxScore : '—', 'marks'],
              [`~${exam.minutes}`, 'minutes'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-2xl border-[1.5px] border-[#DDE6F5] bg-white py-2.5 text-center">
                <b className="block text-[22px] font-black leading-none text-[#0A3DAA]" style={DISPLAY}>{v}</b>
                <small className="text-[12.5px] font-bold text-[#55637D]">{l}</small>
              </div>
            ))}
          </div>
          <Card className="space-y-1.5 text-[14.5px] font-semibold">
            <div>🎤 Speak or type each answer</div>
            <div>🧠 Hoshi marks it like a teacher</div>
            <div>🛠️ You get a fix-it plan at the end</div>
          </Card>
          <Card className="flex items-center justify-between"><span className="font-bold">Exams left this month</span><AttemptDots used={exam.used} limit={limit} /></Card>
          {startError && <Card className="!border-[#E05555] !bg-[#FDE3E3] font-bold text-[#8A1F1F]">{startError}</Card>}
          {!exam.hasParentNumber ? (
            <>
              <Card className="!border-[#E05555] !bg-[#FDE3E3] font-bold text-[#8A1F1F]">Add Mummy or Papa's WhatsApp number in Exam mode to start.</Card>
              <Btn onClick={toExam}>Add the number</Btn>
            </>
          ) : exam.used >= limit ? (
            <Btn disabled>Retake opens {fmtDay(exam.resetsOn)}</Btn>
          ) : (
            <Btn onClick={() => setStep('feel')}>Let's start ▶</Btn>
          )}
        </>
      )}

      {step === 'feel' && (
        <>
          <BackLink onClick={() => setStep('intro')}>{''}</BackLink>
          <div className="text-[12px] font-extrabold uppercase tracking-wide text-[#55637D]">Before we start</div>
          <Title>How do you feel about {chapterShort(exam.title)}?</Title>
          {FEELINGS.map((f, i) => (
            <button
              key={f}
              type="button"
              onClick={() => setFeel(i)}
              className={`my-2 flex w-full min-h-[60px] items-center gap-3 rounded-2xl border-2 px-3.5 py-3 text-left text-[18px] font-extrabold transition ${feel === i ? 'border-[#1E65FA] bg-[#1E65FA] text-white shadow-[0_4px_0_0_#0A3DAA]' : 'border-[#E2E8F0] bg-white text-[#1E293B] shadow-[0_3px_0_0_#E2E8F0]'}`}
              style={DISPLAY}
            ><span className="text-[28px] leading-none">{FEEL_ICONS[i]}</span>{f}</button>
          ))}
          {startError && <Card className="!border-[#E05555] !bg-[#FDE3E3] font-bold text-[#8A1F1F]">{startError}</Card>}
          <Btn disabled={feel === null || starting} onClick={startPaper}>{starting ? 'Getting your questions…' : 'Start the exam ▶'}</Btn>
        </>
      )}

      {step === 'q' && paper && (
        <Question
          paper={paper}
          i={q}
          answer={ans[q] || ''}
          mode={modes[q] || 'typed'}
          onChange={setAnswer}
          onNext={next}
          onSkip={() => { setAnswer('', 'typed'); next(); }}
          onBack={() => (fromReview ? (setFromReview(false), setStep('review')) : q > 0 ? setQ(q - 1) : setStep('feel'))}
          onLeave={leave}
        />
      )}

      {step === 'review' && paper && (
        <>
          <div className="mt-1.5 flex justify-end"><IconBtn name="close" label="Leave the exam" onClick={leave} /></div>
          <Title>Almost done! 🎉</Title>
          <p className="-mt-1 mb-2.5 text-[14.5px] font-semibold text-[#55637D]">You answered {answered} of {paper.questions.length}. Tap a question to change your answer.</p>
          {paper.questions.map((x, j) => (
            <button
              key={x.qid}
              type="button"
              onClick={() => { setQ(j); setFromReview(true); setStep('q'); }}
              className="mb-1.5 flex w-full items-center justify-between gap-2 rounded-2xl border-[1.5px] border-[#DDE6F5] bg-white px-3 py-2.5 text-left"
            >
              <span className="flex min-w-0 items-center gap-2.5 text-[14.5px]">
                <b className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] ${ans[j]?.trim() ? 'bg-[#1E65FA] text-white' : 'bg-[#FFF4C2] text-[#6B5600]'}`}>{j + 1}</b>
                <span className="min-w-0">{x.concept || x.text} · <b>{x.marks}m</b></span>
              </span>
              <Pill tone={ans[j]?.trim() ? 'green' : 'yellow'}>{ans[j]?.trim() ? 'answered' : 'skipped'}</Pill>
            </button>
          ))}
          <Card className="flex items-center justify-between"><b>Total</b><Marks>{paper.maxScore} marks</Marks></Card>
          {submitError && <Card className="!border-[#E05555] !bg-[#FDE3E3] font-bold text-[#8A1F1F]">{submitError}</Card>}
          <Btn onClick={submit}>Submit my answers</Btn>
        </>
      )}

      {step === 'checking' && <Checking />}

      {step === 'result' && result && (
        <>
        <BackLink onClick={toExam} />
        <AttemptResult
          attempt={result.attempt}
          used={result.used}
          attemptsPerMonth={result.attemptsPerMonth}
          resetsOn={result.resetsOn}
          justSubmitted
          onDone={toExam}
        />
        </>
      )}
    </Page>
  );
}
