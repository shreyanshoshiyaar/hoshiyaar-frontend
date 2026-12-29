import React from 'react';
import { useParams } from 'react-router-dom';
import { getApiBase } from '../../utils/apiBase.js';

// Weekly parent report, opened from a WhatsApp link with no login (/r/<signed child id>).
// This week's lessons, answers right, stars and time, how each lesson went, and the next lesson to unlock.
const api = (path, body) => fetch(`${getApiBase()}/api/weekly-report/${path}`, body
  ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  : undefined).then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }));

const LEVEL = {
  solid: { tag: 'SOLID', chip: 'text-[#15803D] bg-[#DCFCE7]', bar: '#16A34A' },
  shaky: { tag: 'SHAKY', chip: 'text-[#92400E] bg-[#FEF3C7]', bar: '#D97706' },
  not_yet: { tag: 'NOT YET', chip: 'text-[#5B5470] bg-[#E9E5F4]', bar: '#8A80A8' },
};

function Stat({ n, label, gold }) {
  return (
    <div className="flex-1 rounded-[13px] bg-white/10 py-3.5 px-2 text-center">
      <div style={{ fontFamily: 'Fredoka, sans-serif' }} className={`text-[26px] font-bold leading-tight ${gold ? 'text-[#FFD98A]' : 'text-white'}`}>{n}</div>
      <div className="text-[11px] font-bold text-[#C4B5FD]">{label}</div>
    </div>
  );
}

export default function WeeklyReportPage() {
  const { token } = useParams();
  const [r, setR] = React.useState(null);
  const [err, setErr] = React.useState('');

  const load = React.useCallback(() => api(encodeURIComponent(token)).then(({ ok, data }) => (ok ? setR(data) : setErr(data.message || 'This report link is not valid.'))).catch(() => setErr('Could not load the report. Please check your internet and try again.')), [token]);
  React.useEffect(() => { load(); }, [load]);

  if (err) return <div className="min-h-screen bg-[#FFFDF8] flex items-center justify-center p-6 text-center font-bold text-slate-600" data-weekly-report="error">{err}</div>;
  if (!r) return <div className="min-h-screen bg-[#FFFDF8]" />;

  const t = r.totals;
  const name = (r.name || 'Your child').split(' ')[0];
  const p = r.pass || {};

  const topics = [
    ...r.played.filter((x) => x.total > 0),
    ...r.upcoming.map((u) => ({ ...u, level: 'not_yet', upcoming: true })),
  ];

  return (
    <div className="min-h-screen bg-[#FFFDF8] text-[#1B1340]" style={{ fontFamily: "'Nunito', sans-serif" }} data-weekly-report="ok">
      <div className="max-w-md mx-auto pb-8">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#EDE7F6]">
          <div>
            <p className="text-[20px] font-bold" style={{ fontFamily: 'Fredoka, sans-serif' }}>This week</p>
            <p className="text-[13px] text-[#6B6382]">{r.name || 'Your child'}{r.classLevel ? ` · Class ${r.classLevel}` : ''} · {r.subjectName}</p>
          </div>
          <span className="rounded-full bg-[#DCFCE7] px-3 py-1.5 text-[12.5px] font-extrabold text-[#15803D] whitespace-nowrap">{r.week.from} – {r.week.to}</span>
        </div>

        <div className="mx-5 mt-4 rounded-[20px] bg-[#2E1065] p-5 space-y-4">
          <p className="text-[23px] font-semibold leading-[1.3] text-white" style={{ fontFamily: 'Fredoka, sans-serif' }} data-report-headline>
            {t.lessonsPlayed
              ? `${t.lessonsFinished ? 'Finished' : 'Played'} ${t.lessonsFinished || t.lessonsPlayed} ${(t.lessonsFinished || t.lessonsPlayed) === 1 ? 'mission' : 'missions'}${t.total ? ` and got ${t.right} of ${t.total} practice questions right` : ''}.`
              : `${name} didn't play this week. One mission takes about 10 minutes.`}
          </p>
          <div className="flex gap-2">
            <Stat n={t.stars} label="stars" gold />
            <Stat n={t.percent == null ? '–' : `${t.percent}%`} label="correct" />
            <Stat n={`${t.minutes}m`} label="time spent" />
          </div>
          {r.rankNote && <p className="text-[13.5px] leading-snug text-[#B9ADE0]">{t.lessonsPlayed ? `Based on ${t.lessonsPlayed} ${t.lessonsPlayed === 1 ? 'mission' : 'missions'}. ` : ''}We will not rank your child against the class until they have finished five.</p>}
        </div>

        {topics.length > 0 && (
          <div className="mx-5 mt-6">
            <p className="text-[18px] font-semibold" style={{ fontFamily: 'Fredoka, sans-serif' }}>What they have understood</p>
            <div className="mt-3 space-y-2.5">
              {topics.map((x) => {
                const L = LEVEL[x.level];
                return (
                  <div key={x.id} className={`rounded-[14px] border border-[#EDE7F6] p-3.5 ${x.upcoming ? 'bg-[#F7F5FC]' : 'bg-white'}`} data-report-topic={x.level}>
                    <div className="flex items-center justify-between gap-2.5">
                      <span className={`text-[14.5px] font-extrabold ${x.upcoming ? 'text-[#6B6382]' : ''}`}>{x.title}</span>
                      <span className={`rounded-full px-2 py-1 text-[11px] font-black whitespace-nowrap ${L.chip}`}>{L.tag}{x.upcoming ? '' : ` — ${x.right}/${x.total}`}</span>
                    </div>
                    {!x.upcoming && (
                      <div className="mt-2 h-[7px] rounded-full bg-[#EDE7F6] overflow-hidden">
                        <div className="h-[7px] rounded-full" style={{ width: `${Math.round((x.right / x.total) * 100)}%`, background: L.bar }} />
                      </div>
                    )}
                    {x.upcoming && x.number && <p className="mt-2 text-[13px] text-[#6B6382]">Comes up in mission {x.number}.</p>}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {(r.played.length > 0 || r.upcoming.length > 0) && (
          <div className="mx-5 mt-6">
            <p className="text-[18px] font-semibold" style={{ fontFamily: 'Fredoka, sans-serif' }}>Missions played</p>
            <div className="mt-3 space-y-2">
              {r.played.map((x) => (
                <div key={x.id} className="flex items-center gap-3 rounded-[14px] bg-white border border-[#EDE7F6] p-3" data-report-played>
                  <span className="w-[40px] h-[40px] shrink-0 rounded-[11px] bg-[#DCFCE7] flex items-center justify-center" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 20 20"><path d="M5 10.4l3.2 3.2L15 6.8" fill="none" stroke="#15803D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[15px] font-extrabold">{x.number && !/^level\s*\d/i.test(x.title) ? `${x.number} · ` : ''}{x.title}</p>
                    <p className="text-[12.5px] text-[#6B6382]">{x.date} · {x.minutes} {x.minutes === 1 ? 'minute' : 'minutes'}</p>
                  </div>
                  {x.stars > 0 && <span className="text-[13px] font-black text-[#E8A317] whitespace-nowrap">+{x.stars} ★</span>}
                </div>
              ))}
              {r.chapter && r.chapter.lessonsLeft > 0 && (
                <p className="pt-1 text-[13px] text-[#6B6382]">{r.chapter.lessonsLeft} more {r.chapter.lessonsLeft === 1 ? 'mission' : 'missions'} to go in this chapter ({r.chapter.title}).</p>
              )}
            </div>
          </div>
        )}

        {/* Sent only to students with a pass: nothing to sell here, just what comes next */}
        {r.unlockNext && (
          <div className="mx-5 mt-6 rounded-[20px] bg-[#F5F3FF] border border-[#E3DCF2] p-5" data-report-next>
            <p className="text-[19px] font-semibold text-[#3B2A7A]" style={{ fontFamily: 'Fredoka, sans-serif' }}>Up next</p>
            <p className="mt-1 text-[14px] leading-relaxed text-[#4B3F72]">
              “{r.unlockNext.title}” is the next mission on the map{r.unlockNext.because ? `. It follows “${r.unlockNext.because.title}”, where ${name} got ${r.unlockNext.because.right} of ${r.unlockNext.because.total} right` : ''}.
            </p>
          </div>
        )}

        <p className="mt-10 pt-5 px-5 border-t border-[#EDE7F6] text-center text-[12.5px] text-[#6B6382]">Sent every Sunday on WhatsApp · reply STOP to stop anytime</p>
      </div>
    </div>
  );
}
