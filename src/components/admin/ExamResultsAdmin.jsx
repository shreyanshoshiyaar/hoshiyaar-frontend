import React, { useCallback, useEffect, useMemo, useState } from 'react';
import examService from '../../services/examService';

// Admin → Exams → Results: who took which exam, scores, parent reports, students who left halfway, and summaries by
// chapter, class, student and concept. "Report" opens the same full report the student sees.

const fmt = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
const pctTone = (p) => (p >= 60 ? 'bg-emerald-100 text-emerald-800' : p >= 30 ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-700');
const REPORT = {
  sent: ['Sent', 'bg-emerald-100 text-emerald-800'], failed: ['Failed', 'bg-red-100 text-red-700'],
  no_number: ['No number', 'bg-slate-200 text-slate-700'], off: ['Off', 'bg-slate-200 text-slate-700'], pending: ['Waiting', 'bg-amber-100 text-amber-800'],
};
const FEEL = ['Not ready', 'Okay-ish', 'Ready'];
const sel = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:outline-none';
const th = 'px-3 py-2 text-left text-[11px] font-black uppercase tracking-wide text-slate-500';
const td = 'px-3 py-2 text-sm text-slate-700 align-top';

const Card = ({ label, value, sub, tone = 'text-slate-800' }) => (
  <div className="rounded-xl border border-slate-200 bg-white p-4">
    <div className="text-[11px] font-black uppercase tracking-wide text-slate-500">{label}</div>
    <div className={`mt-1 text-2xl font-black ${tone}`}>{value}</div>
    {sub && <div className="mt-0.5 text-xs font-medium text-slate-500">{sub}</div>}
  </div>
);
const Pill = ({ children, cls }) => <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold ${cls}`}>{children}</span>;
const Who = ({ s }) => (
  <div className="min-w-0">
    <div className="font-bold text-slate-800">{s?.name || 'Student'} {s?.pro && <Pill cls="bg-amber-100 text-amber-800">PRO</Pill>} {s?.team && <Pill cls="bg-slate-200 text-slate-600">team</Pill>}</div>
    <div className="text-xs text-slate-500">{[s?.classLevel && `Class ${s.classLevel}`, s?.phone || s?.username].filter(Boolean).join(' · ')}</div>
  </div>
);

const csvOf = (rows) => {
  const head = ['Submitted', 'Student', 'Class', 'Phone', 'Pro', 'Chapter', 'Attempt', 'Score', 'Out of', '%', 'Skipped', 'Spoken', 'Feeling', 'Report'];
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = rows.map((r) => [new Date(r.submittedAt).toISOString(), r.student?.name, r.student?.classLevel, r.student?.phone, r.student?.pro ? 'yes' : '', r.chapter,
    r.attemptNo, r.score, r.maxScore, r.pct, r.skipped, r.spoken, FEEL[r.feeling] ?? '', REPORT[r.report]?.[0] || r.report].map(q).join(','));
  return [head.map(q).join(','), ...lines].join('\n');
};

export default function ExamResultsAdmin() {
  const [days, setDays] = useState('30');
  const [classLevel, setClassLevel] = useState('');
  const [chapterId, setChapterId] = useState('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [team, setTeam] = useState(false);
  const [view, setView] = useState('attempts');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [chapterList, setChapterList] = useState([]);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const out = await examService.adminResults({ days, classLevel, chapterId, q, team: team ? '1' : '' });
      setData(out);
      if (!chapterId && !q && !classLevel) setChapterList(out.byChapter.map((c) => ({ id: c.chapterId, title: c.title })));
    } catch (e) { setError(e?.response?.data?.message || 'Could not load exam results'); } finally { setLoading(false); }
  }, [days, classLevel, chapterId, q, team]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { const t = setTimeout(() => setQ(search.trim()), 400); return () => clearTimeout(t); }, [search]);

  const download = () => {
    const blob = new Blob(['﻿' + csvOf(data?.attempts || [])], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `exam-results-${days === 'all' ? 'all-time' : `${days}-days`}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  const s = data?.summary;
  const chapters = useMemo(() => {
    const m = new Map(chapterList.map((c) => [c.id, c]));
    (data?.byChapter || []).forEach((c) => m.set(c.chapterId, { id: c.chapterId, title: c.title }));
    return [...m.values()].sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }));
  }, [chapterList, data]);
  const pick = (cid) => { setChapterId(cid); setView('attempts'); };

  const tabs = [
    ['attempts', `Exams (${data?.attempts?.length ?? 0})`], ['students', `Students (${data?.byStudent?.length ?? 0})`],
    ['chapters', 'By chapter'], ['classes', 'By class'], ['concepts', 'Weak concepts'], ['halfway', `Left halfway (${data?.halfway?.length ?? 0})`],
  ];

  return (
    <div className="space-y-4" data-exam-results>
      <div className="flex flex-wrap items-center gap-2">
        <select className={sel} value={days} onChange={(e) => setDays(e.target.value)} aria-label="Period">
          <option value="1">Today (24 h)</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="all">All time</option>
        </select>
        <select className={sel} value={classLevel} onChange={(e) => setClassLevel(e.target.value)} aria-label="Class">
          <option value="">All classes</option>{['1-5', '6', '7', '8', '9', '10'].map((c) => <option key={c} value={c}>Class {c}</option>)}
        </select>
        <select className={`${sel} max-w-xs`} value={chapterId} onChange={(e) => setChapterId(e.target.value)} aria-label="Chapter">
          <option value="">All chapters</option>{chapters.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <input className={`${sel} w-56`} placeholder="Search name or phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="flex items-center gap-1.5 text-sm font-bold text-slate-600"><input type="checkbox" checked={team} onChange={(e) => setTeam(e.target.checked)} /> Include team accounts</label>
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={load} className="rounded-lg bg-slate-200 px-3 py-2 text-sm font-bold text-slate-700">{loading ? 'Loading…' : '↻ Refresh'}</button>
          <button type="button" disabled={!data?.attempts?.length} onClick={download} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white disabled:opacity-40">⬇ Download CSV</button>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</div>}

      {s && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-exam-summary>
          <Card label="Exams taken" value={s.attempts} sub={`${s.students} student${s.students === 1 ? '' : 's'} · ${s.retakes} retake${s.retakes === 1 ? '' : 's'}`} />
          <Card label="Average score" value={`${s.avgPct}%`} tone={s.avgPct >= 60 ? 'text-emerald-700' : s.avgPct >= 30 ? 'text-amber-700' : 'text-red-600'} sub={`${s.over60} scored 60%+ · ${s.under30} under 30%`} />
          <Card label="Questions skipped" value={s.questions ? `${Math.round((100 * s.skipped) / s.questions)}%` : '0%'} sub={`${s.skipped} of ${s.questions} answers`} />
          <Card label="Answered by voice" value={s.spoken} sub="exams with a spoken answer" />
          <Card label="Left halfway" value={s.halfway} sub="started, not submitted (last 2 days)" tone={s.halfway > s.attempts ? 'text-red-600' : 'text-slate-800'} />
          <Card label="Parent reports" value={s.reports.sent} sub={`sent · ${s.reports.failed} failed · ${s.reports.no_number} no number · ${s.reports.off + s.reports.pending} off/waiting`} />
        </div>
      )}

      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setView(k)} data-results-tab={k}
            className={`-mb-px rounded-t-lg border px-3 py-2 text-sm font-bold ${view === k ? 'border-slate-200 border-b-white bg-white text-indigo-700' : 'border-transparent text-slate-500 hover:text-slate-700'}`}>{label}</button>
        ))}
      </div>

      {data && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          {view === 'attempts' && (
            <table className="min-w-full divide-y divide-slate-100" data-results-attempts>
              <thead className="bg-slate-50"><tr><th className={th}>When</th><th className={th}>Student</th><th className={th}>Chapter</th><th className={th}>Score</th><th className={th}>Answers</th><th className={th}>Feeling</th><th className={th}>Parent report</th><th className={th} /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.attempts.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className={`${td} whitespace-nowrap text-xs`}>{fmt(r.submittedAt)}</td>
                    <td className={td}><Who s={r.student} /></td>
                    <td className={td}><div className="font-semibold">{r.chapter}</div><div className="text-xs text-slate-500">Attempt {r.attemptNo} this month</div></td>
                    <td className={td}><Pill cls={pctTone(r.pct)}>{r.score}/{r.maxScore} · {r.pct}%</Pill></td>
                    <td className={`${td} text-xs`}>{r.questions} questions{r.skipped ? ` · ${r.skipped} skipped` : ''}{r.spoken ? ` · ${r.spoken} spoken` : ''}</td>
                    <td className={`${td} text-xs`}>{FEEL[r.feeling] ?? ''}</td>
                    <td className={td} title={r.reportError || ''}><Pill cls={(REPORT[r.report] || REPORT.pending)[1]}>{(REPORT[r.report] || [r.report])[0]}</Pill></td>
                    <td className={td}><a href={`/exam/attempt/${r.id}`} target="_blank" rel="noreferrer" className="whitespace-nowrap text-sm font-bold text-indigo-600 hover:underline">Report ↗</a></td>
                  </tr>
                ))}
                {!data.attempts.length && <tr><td className={`${td} text-center text-slate-500`} colSpan={8}>No exams in this period.</td></tr>}
              </tbody>
            </table>
          )}

          {view === 'students' && (
            <table className="min-w-full divide-y divide-slate-100" data-results-students>
              <thead className="bg-slate-50"><tr><th className={th}>Student</th><th className={th}>Exams</th><th className={th}>Chapters</th><th className={th}>Average</th><th className={th}>Best</th><th className={th}>Parent number</th><th className={th}>Last exam</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.byStudent.map((st) => (
                  <tr key={st.id} className="cursor-pointer hover:bg-slate-50" onClick={() => { setSearch(st.phone || st.username || st.name); setView('attempts'); }} title="Show this student's exams">
                    <td className={td}><Who s={st} /></td><td className={td}>{st.exams}</td><td className={td}>{st.chapters}</td>
                    <td className={td}><Pill cls={pctTone(st.avgPct)}>{st.avgPct}%</Pill></td><td className={td}>{st.best}%</td>
                    <td className={`${td} text-xs`}>{st.parentNumber ? 'Saved' : '—'}</td><td className={`${td} whitespace-nowrap text-xs`}>{fmt(st.last)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {view === 'chapters' && (
            <table className="min-w-full divide-y divide-slate-100" data-results-chapters>
              <thead className="bg-slate-50"><tr><th className={th}>Chapter</th><th className={th}>Exams</th><th className={th}>Students</th><th className={th}>Average</th><th className={th}>Best</th><th className={th}>60%+</th><th className={th}>Left halfway</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.byChapter.map((c) => (
                  <tr key={c.chapterId} className="cursor-pointer hover:bg-slate-50" onClick={() => pick(c.chapterId)} title="Show this chapter's exams">
                    <td className={td}><div className="font-semibold">{c.title}</div><div className="text-xs text-slate-500">{c.subject}</div></td>
                    <td className={td}>{c.attempts}</td><td className={td}>{c.students}</td>
                    <td className={td}>{c.attempts ? <Pill cls={pctTone(c.avgPct)}>{c.avgPct}%</Pill> : '—'}</td>
                    <td className={td}>{c.attempts ? `${c.best}%` : '—'}</td><td className={td}>{c.over60}</td><td className={td}>{c.halfway}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {view === 'classes' && (
            <table className="min-w-full divide-y divide-slate-100" data-results-classes>
              <thead className="bg-slate-50"><tr><th className={th}>Class</th><th className={th}>Exams</th><th className={th}>Students</th><th className={th}>Average</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.byClass.map((c) => (
                  <tr key={c.classLevel} className="cursor-pointer hover:bg-slate-50" onClick={() => { setClassLevel(c.classLevel === '?' ? '' : c.classLevel); setView('attempts'); }}>
                    <td className={`${td} font-bold`}>Class {c.classLevel}</td><td className={td}>{c.attempts}</td><td className={td}>{c.students}</td><td className={td}><Pill cls={pctTone(c.avgPct)}>{c.avgPct}%</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {view === 'concepts' && (
            <table className="min-w-full divide-y divide-slate-100" data-results-concepts>
              <thead className="bg-slate-50"><tr><th className={th}>Concept</th><th className={th}>Chapter</th><th className={th}>Answers</th><th className={th}>Marks got</th><th className={th}>Skipped</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.weakConcepts.map((c) => (
                  <tr key={`${c.chapter}|${c.concept}`}>
                    <td className={`${td} font-semibold`}>{c.concept}</td><td className={`${td} text-xs`}>{c.chapter}</td><td className={td}>{c.answers}</td>
                    <td className={td}><Pill cls={pctTone(c.pct)}>{c.got}/{c.marks} · {c.pct}%</Pill></td><td className={td}>{c.skipped}</td>
                  </tr>
                ))}
                {!data.weakConcepts.length && <tr><td className={`${td} text-center text-slate-500`} colSpan={5}>Not enough answers yet (a concept needs at least 3).</td></tr>}
              </tbody>
            </table>
          )}

          {view === 'halfway' && (
            <table className="min-w-full divide-y divide-slate-100" data-results-halfway>
              <thead className="bg-slate-50"><tr><th className={th}>Started</th><th className={th}>Student</th><th className={th}>Chapter</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.halfway.map((h, i) => (
                  <tr key={i}><td className={`${td} whitespace-nowrap text-xs`}>{fmt(h.startedAt)}</td><td className={td}><Who s={h.student} /></td><td className={td}>{h.chapter}</td></tr>
                ))}
                {!data.halfway.length && <tr><td className={`${td} text-center text-slate-500`} colSpan={3}>Nobody left an exam halfway in the last 2 days.</td></tr>}
              </tbody>
            </table>
          )}
        </div>
      )}
      {data?.truncated && <div className="text-xs text-slate-500">Showing the latest 1,000 exams; the summary counts all of them. Narrow the filters or download the CSV.</div>}
      <div className="text-xs text-slate-500">An exam left halfway is kept for 2 days only, so that list never goes further back. Team accounts are left out unless ticked.</div>
    </div>
  );
}
