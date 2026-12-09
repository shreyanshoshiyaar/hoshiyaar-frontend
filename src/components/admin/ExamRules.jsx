import React, { useEffect, useState } from 'react';
import examService from '../../services/examService';

// Admin → Exams → Exam rules: who sees exam mode, what free (non-Pro) students get, and the limits. Applies to every
// chapter. Saved on the server (setting "exam_mode"); students see a change within a minute.

const ALL = 999; // "every chapter" for free students
const msgOf = (e, fallback) => e?.response?.data?.message || fallback;

const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="block text-xs font-black uppercase tracking-wide text-slate-500">{label}</span>
    <div className="mt-1">{children}</div>
    {hint && <span className="mt-1 block text-xs font-medium text-slate-500">{hint}</span>}
  </label>
);
const input = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold focus:border-indigo-500 focus:outline-none';
const num = (v) => (v === '' || v == null ? '' : String(v));

export default function ExamRules() {
  const [rules, setRules] = useState(null);
  const [f, setF] = useState(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const fill = (r) => {
    setRules(r);
    const free = Number(r.freeChaptersPerSubject) || 0;
    setF({
      audience: r.audience || 'admins',
      freeMode: free === 0 ? 'none' : free >= ALL ? 'all' : 'some',
      freeChapters: free > 0 && free < ALL ? String(free) : '2',
      attemptsPerMonth: num(r.attemptsPerMonth),
      sameForFree: r.freeAttemptsPerMonth == null,
      freeAttemptsPerMonth: num(r.freeAttemptsPerMonth ?? r.attemptsPerMonth),
      questionsPerExam: num(r.questionsPerExam),
      minutesPerQuestion: num(r.minutesPerQuestion),
      whatsappTemplate: r.whatsappTemplate || '',
    });
  };
  useEffect(() => {
    examService.adminRules().then((d) => fill(d.rules)).catch((e) => setError(msgOf(e, 'Could not load the exam rules')));
  }, []);

  if (!f) return error ? <div className="mb-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div> : null;

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const int = (v) => (String(v).trim() === '' ? NaN : Number(v));
  const freeChaptersPerSubject = f.freeMode === 'none' ? 0 : f.freeMode === 'all' ? ALL : int(f.freeChapters);
  const freeAttempts = f.sameForFree ? null : int(f.freeAttemptsPerMonth);

  const summary = () => {
    const who = { off: 'Hidden from everyone', admins: 'Admins only (testing)', all: 'All students' }[rules.audience] || rules.audience;
    const fc = Number(rules.freeChaptersPerSubject) || 0;
    const free = fc === 0 ? 'Pro only' : fc >= ALL ? 'free on every chapter' : `free on the first ${fc} chapter${fc === 1 ? '' : 's'}`;
    return `${who} · ${free} · Pro ${rules.attemptsPerMonth} exams/chapter a month${fc ? ` · free ${rules.freeAttemptsPerMonth ?? rules.attemptsPerMonth}` : ''}`;
  };

  const save = async () => {
    setError(''); setNote('');
    const body = {
      audience: f.audience,
      freeChaptersPerSubject,
      attemptsPerMonth: int(f.attemptsPerMonth),
      freeAttemptsPerMonth: freeAttempts,
      questionsPerExam: int(f.questionsPerExam),
      minutesPerQuestion: int(f.minutesPerQuestion),
      whatsappTemplate: f.whatsappTemplate.trim(),
    };
    if (f.audience !== rules.audience && f.audience === 'off' && !window.confirm('Hide exam mode from everyone, admins included?')) return;
    if (f.audience !== rules.audience && f.audience === 'all' && !window.confirm('Show exam mode to ALL students now?')) return;
    setSaving(true);
    try {
      const d = await examService.adminSaveRules(body);
      fill(d.rules);
      setNote('Saved. Students see the new rules within a minute.');
    } catch (e) {
      setError(msgOf(e, 'Could not save the exam rules'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-start justify-between gap-3 text-left">
        <div>
          <div className="text-lg font-black text-slate-800">Exam rules</div>
          <div className="text-sm font-medium text-slate-500">{summary()}</div>
        </div>
        <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm font-bold text-slate-700">{open ? 'Close' : 'Change'}</span>
      </button>

      {open && (
        <div className="mt-5 space-y-5">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Who sees exam mode">
              <select className={input} value={f.audience} onChange={set('audience')}>
                <option value="all">All students</option>
                <option value="admins">Admins only (testing)</option>
                <option value="off">Hidden from everyone</option>
              </select>
            </Field>
            <Field label="Free (non-Pro) students can take exams on" hint="Counted per class, in chapter order. Pro students get every chapter.">
              <div className="flex gap-2">
                <select className={input} value={f.freeMode} onChange={set('freeMode')}>
                  <option value="none">No chapters (Pro only)</option>
                  <option value="some">The first few chapters</option>
                  <option value="all">Every chapter</option>
                </select>
                {f.freeMode === 'some' && (
                  <input className={`${input} w-24`} type="number" min={1} max={50} value={f.freeChapters} onChange={set('freeChapters')} aria-label="Number of free chapters" />
                )}
              </div>
            </Field>
            <Field label="Pro: exams per chapter each month" hint="Resets on the 1st (India time). Counted when the exam is submitted.">
              <input className={input} type="number" min={1} max={50} value={f.attemptsPerMonth} onChange={set('attemptsPerMonth')} />
            </Field>
            <Field label="Free: exams per chapter each month" hint={f.freeMode === 'none' ? 'Used only when free students get some chapters.' : 'On the chapters free students can take.'}>
              <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-700">
                <input type="checkbox" checked={f.sameForFree} onChange={set('sameForFree')} /> Same as Pro
              </label>
              {!f.sameForFree && <input className={input} type="number" min={1} max={50} value={f.freeAttemptsPerMonth} onChange={set('freeAttemptsPerMonth')} />}
            </Field>
            <Field label="Questions in each exam" hint="A chapter with more questions in its bank gives a different mix on each retake.">
              <input className={input} type="number" min={1} max={30} value={f.questionsPerExam} onChange={set('questionsPerExam')} />
            </Field>
            <Field label="Minutes shown per question" hint="Only the time estimate on the exam's first screen. There is no timer.">
              <input className={input} type="number" min={1} max={15} value={f.minutesPerQuestion} onChange={set('minutesPerQuestion')} />
            </Field>
            <Field label="Parent report WhatsApp template" hint="Must be approved by Meta. Change only if a new template was approved.">
              <input className={input} value={f.whatsappTemplate} onChange={set('whatsappTemplate')} />
            </Field>
          </div>

          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</div>}
          {note && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{note}</div>}
          <div className="flex gap-2">
            <button type="button" disabled={saving} onClick={save} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">{saving ? 'Saving…' : 'Save rules'}</button>
            <button type="button" disabled={saving} onClick={() => { fill(rules); setError(''); setNote(''); }} className="rounded-lg bg-slate-100 px-4 py-2 text-sm font-bold text-slate-700">Undo changes</button>
          </div>
        </div>
      )}
    </div>
  );
}
