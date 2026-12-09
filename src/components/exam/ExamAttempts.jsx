import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import examService from '../../services/examService.js';
import { Page, Title, Heading, BackLink, Btn, Pill, Card, AttemptResult, WhatsAppStatus, FEELINGS, chapterShort, fmtDay, errMessage } from './ExamUI.jsx';

// Attempts history for one chapter: date, score (change vs the attempt before), feeling before the exam and the
// WhatsApp report status. Tap one to see its answers and fix-it plan.
export function ExamAttempts() {
  const { chapterId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    examService.attempts(chapterId).then(setData).catch((e) => setError(errMessage(e, 'Could not load attempts.')));
  }, [chapterId]);

  const toExam = () => navigate('/exam', { replace: true });
  if (error) return <Page><BackLink onClick={toExam} /><Card><p className="font-bold text-[#8A1F1F]">{error}</p></Card></Page>;
  if (!data) return <Page><div className="mt-16 h-40 rounded-2xl bg-white/80 animate-pulse" /></Page>;

  const list = data.attempts;
  const title = list[0]?.chapterTitle || '';
  const best = list.length ? Math.max(...list.map((a) => a.score)) : null;
  const max = list[0]?.maxScore;
  const left = Math.max(0, data.attemptsPerMonth - (data.used || 0));

  return (
    <Page>
      <BackLink onClick={toExam} />
      <Heading kicker="Your attempts">{chapterShort(title) || 'Exam'}</Heading>
      <Pill className="mb-2.5">{data.used || 0} of {data.attemptsPerMonth} used this month{best != null ? ` · best ${best}/${max}` : ''}</Pill>
      {list.length === 0 && <Card>No attempts yet</Card>}
      {list.map((a, j) => {
        const prev = list[j + 1];
        const diff = prev ? a.score - prev.score : null;
        return (
          <button key={a._id} type="button" onClick={() => navigate(`/exam/attempt/${a._id}`)} className="mb-2.5 block w-full rounded-2xl border-[1.5px] border-[#DDE6F5] bg-white px-3.5 py-3 text-left">
            <div className="flex items-center justify-between gap-2">
              <b>Attempt {list.length - j} · {fmtDay(a.submittedAt)}</b>
              <Pill tone="green">{a.score}/{a.maxScore}{diff != null ? ` ${diff >= 0 ? '↑ +' : '↓ '}${diff}` : ''}</Pill>
            </div>
            <small className="font-semibold text-[#55637D]">
              Feeling before: {a.feeling != null ? FEELINGS[a.feeling] : '-'} · <WhatsAppStatus attempt={a} compact />
            </small>
          </button>
        );
      })}
      {left > 0
        ? <Btn onClick={() => navigate(`/exam/${chapterId}`)}>Retake ▶ ({left} left)</Btn>
        : <Btn disabled>Retake opens {fmtDay(data.resetsOn)}</Btn>}
    </Page>
  );
}

// One past attempt: score, answers, fix-it plan
export function ExamReview() {
  const { attemptId } = useParams();
  const navigate = useNavigate();
  const fromResults = new URLSearchParams(useLocation().search).get('from') === 'results';
  const [attempt, setAttempt] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    examService.attempt(attemptId).then((r) => setAttempt(r.attempt)).catch((e) => setError(errMessage(e, 'Could not load this attempt.')));
  }, [attemptId]);
  const back = () => (fromResults ? navigate('/exam/results', { replace: true })
    : attempt ? navigate(`/exam/${attempt.chapterId}/attempts`, { replace: true }) : navigate('/exam', { replace: true }));
  if (error) return <Page><BackLink onClick={back} /><Card><p className="font-bold text-[#8A1F1F]">{error}</p></Card></Page>;
  if (!attempt) return <Page><div className="mt-16 h-40 rounded-2xl bg-white/80 animate-pulse" /></Page>;
  return (
    <Page>
      <BackLink onClick={back}>{fromResults ? '← My results' : '← Attempts'}</BackLink>
      <AttemptResult attempt={attempt} onDone={() => navigate('/exam', { replace: true })} />
    </Page>
  );
}

// My results: every exam the learner has taken, any time (even for a chapter that is locked, in another class or
// no longer has an exam), a summary, and which concepts are strong or need practice in their latest exams.
export function ExamResults() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState({});
  useEffect(() => {
    examService.results().then(setData).catch((e) => setError(errMessage(e, 'Could not load your results.')));
  }, []);
  const toExam = () => navigate('/exam', { replace: true });
  const view = (id) => navigate(`/exam/attempt/${id}?from=results`);
  if (error) return <Page><BackLink onClick={toExam} /><Card><p className="font-bold text-[#8A1F1F]">{error}</p></Card></Page>;
  if (!data) return <Page><div className="mt-16 h-40 rounded-2xl bg-white/80 animate-pulse" /></Page>;
  const pctOf = (a) => (a.maxScore ? Math.round((a.score / a.maxScore) * 100) : 0);
  const { totals } = data;
  return (
    <Page>
      <BackLink onClick={toExam} />
      <Heading kicker="Exam mode" accent="results">My</Heading>
      {totals.exams === 0 ? (
        <Card>
          <p className="font-bold">No exams yet.</p>
          <p className="text-[14px] font-semibold text-[#55637D]">Take a chapter exam and your results will be kept here.</p>
          <Btn onClick={toExam}>Go to Exam mode</Btn>
        </Card>
      ) : (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2 text-center">
            {[[totals.exams, totals.exams === 1 ? 'exam' : 'exams'], [totals.chapters, totals.chapters === 1 ? 'chapter' : 'chapters'], [`${totals.averagePercent ?? 0}%`, 'average']].map(([n, l]) => (
              <div key={l} className="rounded-2xl border-[1.5px] border-[#DDE6F5] bg-white py-2.5">
                <b className="block text-[22px] leading-tight text-[#111B33]" style={{ fontFamily: "var(--f-display, 'Fredoka', sans-serif)" }}>{n}</b>
                <small className="font-bold text-[#55637D]">{l}</small>
              </div>
            ))}
          </div>

          {data.practice.length > 0 && (
            <Card>
              <b className="block text-[15px]">Needs practice</b>
              <small className="font-semibold text-[#55637D]">From your latest exam of each chapter</small>
              {data.practice.map((c) => (
                <button key={`${c.chapterId}-${c.concept}`} type="button" onClick={() => view(c.attemptId)} className="mt-1.5 flex w-full items-center justify-between gap-2 rounded-xl bg-[#FDE3E3] px-3 py-2 text-left text-[14px] font-bold text-[#8A1F1F]">
                  <span>{c.concept}<small className="block font-semibold opacity-80">{chapterShort(c.chapterTitle)}</small></span>
                  <span className="shrink-0">{c.got}/{c.marks}</span>
                </button>
              ))}
            </Card>
          )}
          {data.strong.length > 0 && (
            <Card>
              <b className="block text-[15px]">Strong in</b>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {data.strong.map((c) => <Pill key={`${c.chapterId}-${c.concept}`} tone="green">{c.concept}</Pill>)}
              </div>
            </Card>
          )}

          <b className="mb-1.5 mt-3 block text-[15px] text-[#111B33]">By chapter</b>
          {data.chapters.map((c) => {
            const last = c.attempts[0];
            const prev = c.attempts[1];
            const diff = prev ? pctOf(last) - pctOf(prev) : null;
            const shown = open[c.chapterId] ? c.attempts : c.attempts.slice(0, 3);
            return (
              <Card key={c.chapterId}>
                <div className="flex items-start justify-between gap-2">
                  <b className="text-[15px]">{c.chapterTitle}</b>
                  <Pill tone="green" className="shrink-0">Best {c.best.score}/{c.best.maxScore}</Pill>
                </div>
                <small className="font-bold text-[#55637D]">
                  {c.attempts.length} {c.attempts.length === 1 ? 'exam' : 'exams'}{diff != null ? ` · last one ${diff > 0 ? `↑ ${diff}% better` : diff < 0 ? `↓ ${-diff}% lower` : 'same as before'}` : ''}
                </small>
                {shown.map((a) => (
                  <button key={a._id} type="button" onClick={() => view(a._id)} className="mt-1.5 flex w-full items-center justify-between rounded-xl border-[1.5px] border-[#E2E8F0] bg-white px-3 py-2 text-left text-[14px] font-bold text-[#1E293B] active:bg-[#F5F8FF]">
                    <span>Exam {a.number} · {fmtDay(a.submittedAt)}</span>
                    <span className="flex items-center gap-2">{a.score}/{a.maxScore} <span className="text-[#94A3B8]">›</span></span>
                  </button>
                ))}
                {c.attempts.length > 3 && (
                  <button type="button" onClick={() => setOpen({ ...open, [c.chapterId]: !open[c.chapterId] })} className="mt-1 min-h-[34px] text-[13px] font-extrabold text-[#0A3DAA]">
                    {open[c.chapterId] ? 'Show fewer' : `Show all ${c.attempts.length}`}
                  </button>
                )}
              </Card>
            );
          })}
        </>
      )}
    </Page>
  );
}
