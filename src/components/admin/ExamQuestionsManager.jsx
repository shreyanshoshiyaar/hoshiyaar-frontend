import React, { useCallback, useEffect, useState } from 'react';
import examService from '../../services/examService';

// Admin → Exams: one chapter's exam question bank (written-answer questions marked by the AI against key points).
// Add / edit / switch off / reorder questions here, or upload an Excel / CSV sheet. "Download sheet" gives the bank as
// a sheet, which is also the template.

const EMPTY = { text: '', modelAnswer: '', keyPoints: '', marks: '', topic: '', unitIds: [], active: true };
const msgOf = (e, fallback) => e?.response?.data?.message || fallback;

const toBase64 = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1] || '');
  r.onerror = () => reject(new Error('Could not read the file'));
  r.readAsDataURL(file);
});

function QuestionForm({ initial, units, saving, onSave, onCancel }) {
  const [f, setF] = useState(initial);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  // Units: tick one or more; the first ticked (in unit order) is the main one
  const toggleUnit = (id) => setF({ ...f, unitIds: f.unitIds.includes(id) ? f.unitIds.filter((x) => x !== id) : units.map((u) => u.unitId).filter((x) => x === id || f.unitIds.includes(x)) });
  const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none';
  return (
    <div className="space-y-3 rounded-xl border-2 border-indigo-200 bg-indigo-50/40 p-4">
      <label className="block text-xs font-bold text-slate-600">Question
        <textarea className={input} rows={2} value={f.text} onChange={set('text')} placeholder="Why do wet clothes dry faster on a sunny day?" />
      </label>
      <label className="block text-xs font-bold text-slate-600">Concept tested (the child sees it; report and fix-it plan use it)
        <input className={input} value={f.topic} onChange={set('topic')} placeholder="Evaporation" maxLength={80} />
      </label>
      <div className="text-xs font-bold text-slate-600">Units this question is from (one or more; the fix-it plan offers each)
        <div className="mt-1 grid grid-cols-1 gap-1 rounded-lg border border-slate-300 bg-white p-2 sm:grid-cols-2" data-units>
          {units.map((u) => (
            <label key={u.unitId} className="flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
              <input type="checkbox" checked={f.unitIds.includes(u.unitId)} onChange={() => toggleUnit(u.unitId)} /> {u.title}
            </label>
          ))}
        </div>
      </div>
      <label className="block text-xs font-bold text-slate-600">Model answer (shown to the child after the exam)
        <textarea className={input} rows={3} value={f.modelAnswer} onChange={set('modelAnswer')} />
      </label>
      <label className="block text-xs font-bold text-slate-600">Key points: one per line (each is an equal share of the marks; empty = each sentence of the model answer)
        <textarea className={input} rows={3} value={f.keyPoints} onChange={set('keyPoints')} placeholder={'Sun gives heat\nHeat makes water evaporate faster'} />
      </label>
      <label className="block text-xs font-bold text-slate-600 sm:w-1/2">Marks (1–10, empty = 1 per key point)
        <input className={input} type="number" min={1} max={10} value={f.marks} onChange={set('marks')} />
      </label>
      <label className="flex items-center gap-2 text-sm font-bold text-slate-700">
        <input type="checkbox" checked={f.active} onChange={set('active')} /> Asked in exams
      </label>
      <div className="flex gap-2">
        <button type="button" disabled={saving} onClick={() => onSave(f)} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save'}</button>
        <button type="button" onClick={onCancel} className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-bold text-slate-700">Cancel</button>
      </div>
    </div>
  );
}

function SheetUpload({ chapterId, onDone }) {
  const [file, setFile] = useState(null);
  const [mode, setMode] = useState('add');
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (apply) => {
    if (!file) return;
    setBusy(true); setError('');
    try {
      const out = await examService.adminImport(chapterId, { file: await toBase64(file), name: file.name, mode, apply });
      setCheck(out);
      if (out.applied) { setFile(null); onDone(`Uploaded ${out.rows} question${out.rows === 1 ? '' : 's'} (${mode === 'replace' ? 'bank replaced' : 'added'})`); }
    } catch (e) {
      setCheck(null); setError(msgOf(e, 'Could not read the sheet'));
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <input type="file" accept=".xlsx,.xls,.csv" onChange={(e) => { setFile(e.target.files?.[0] || null); setCheck(null); setError(''); }} className="text-sm" />
        <select value={mode} onChange={(e) => { setMode(e.target.value); setCheck(null); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-sm">
          <option value="add">Add to the questions already here</option>
          <option value="replace">Replace all questions of this chapter</option>
        </select>
        <button type="button" disabled={!file || busy} onClick={() => run(false)} className="rounded-lg bg-slate-700 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-40">{busy && !check ? 'Checking…' : 'Check sheet'}</button>
      </div>
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</div>}
      {check && !check.applied && (
        <div className="space-y-2 text-sm">
          <div className="font-semibold text-slate-700">
            {check.rows} question{check.rows === 1 ? '' : 's'} in the sheet ({check.totalMarks} marks) · this chapter goes from {check.before} to {check.after} questions
          </div>
          {check.errorCount > 0 && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">
              <b>{check.errorCount} problem{check.errorCount === 1 ? '' : 's'}: fix the sheet and check again (nothing was uploaded)</b>
              <ul className="mt-1 list-disc pl-5">{check.errors.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
          {check.warningCount > 0 && (
            <div className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
              <b>{check.warningCount} note{check.warningCount === 1 ? '' : 's'}</b>
              <ul className="mt-1 list-disc pl-5">{check.warnings.map((x, i) => <li key={i}>{x}</li>)}</ul>
            </div>
          )}
          {check.errorCount === 0 && (
            <button type="button" disabled={busy} onClick={() => run(true)} className={`rounded-lg px-4 py-2 font-bold text-white disabled:opacity-50 ${mode === 'replace' ? 'bg-red-600' : 'bg-emerald-600'}`}>
              {busy ? 'Uploading…' : mode === 'replace' ? `Replace with these ${check.rows} questions` : `Add these ${check.rows} questions`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const ExamQuestionsManager = ({ chapterId, chapterTitle }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState(null); // question id, 'new', or null
  const [saving, setSaving] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [open, setOpen] = useState({});

  const load = useCallback(async () => {
    if (!chapterId) return;
    setLoading(true); setError('');
    try { setData(await examService.adminBank(chapterId)); } catch (e) { setError(msgOf(e, 'Could not load the questions')); } finally { setLoading(false); }
  }, [chapterId]);
  useEffect(() => { setEditing(null); setShowUpload(false); setNote(''); load(); }, [load]);

  const flash = (m) => { setNote(m); setTimeout(() => setNote(''), 4000); };
  const unitTitle = (id) => data?.units.find((u) => u.unitId === id)?.title || '';

  const save = async (f) => {
    setSaving(true); setError('');
    const body = { ...f, keyPoints: String(f.keyPoints).split('\n').map((s) => s.trim()).filter(Boolean), marks: f.marks === '' ? '' : Number(f.marks) };
    try {
      if (editing === 'new') await examService.adminCreate(chapterId, body); else await examService.adminUpdate(editing, body);
      setEditing(null); flash('Saved'); await load();
    } catch (e) { setError(msgOf(e, 'Could not save')); } finally { setSaving(false); }
  };
  const toggle = async (q) => {
    try { await examService.adminUpdate(q._id, { active: !q.active }); await load(); } catch (e) { setError(msgOf(e, 'Could not save')); }
  };
  const remove = async (q) => {
    if (!window.confirm(`Delete this question?\n\n${q.text}`)) return;
    try { await examService.adminDelete(q._id); flash('Deleted'); await load(); } catch (e) { setError(msgOf(e, 'Could not delete')); }
  };
  const move = async (i, d) => {
    const ids = data.questions.map((q) => q._id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    setData({ ...data, questions: ids.map((id) => data.questions.find((q) => q._id === id)) });
    try { await examService.adminReorder(chapterId, ids); } catch (e) { setError(msgOf(e, 'Could not save the order')); load(); }
  };
  const download = async () => {
    try {
      const blob = await examService.adminExport(chapterId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `exam-questions-${String(chapterTitle || chapterId).replace(/[^\w]+/g, '-').slice(0, 60)}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { setError('Could not download the sheet'); }
  };

  if (!chapterId) return null;
  const qs = data?.questions || [];
  const active = qs.filter((q) => q.active);
  const perExam = data?.questionsPerExam || 6;
  const fixedMarks = active.length && active.length <= perExam ? active.reduce((s, q) => s + q.marks, 0) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-lg font-black text-slate-800">{data?.chapter?.title || chapterTitle}</div>
          <div className="text-sm font-medium text-slate-500">
            {qs.length} question{qs.length === 1 ? '' : 's'} · {active.length} asked
            {active.length === 0 ? ' · no exam for this chapter yet'
              : fixedMarks != null ? ` · every exam asks all ${active.length} (${fixedMarks} marks)`
                : ` · each exam asks ${perExam} of them (new ones first on a retake)`}
            {data?.chapter && !data.chapter.isPublished ? ' · chapter is a draft: students do not see it' : ''}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setEditing('new'); setShowUpload(false); }} className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-bold text-white">+ Add question</button>
          <button type="button" onClick={() => { setShowUpload((v) => !v); setEditing(null); }} className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-bold text-white">⬆ Upload sheet</button>
          <button type="button" onClick={download} className="rounded-lg bg-slate-200 px-3 py-2 text-sm font-bold text-slate-700">⬇ Download sheet{qs.length ? '' : ' (template)'}</button>
        </div>
      </div>

      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</div>}
      {note && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700">{note}</div>}
      {showUpload && <SheetUpload chapterId={chapterId} onDone={(m) => { setShowUpload(false); flash(m); load(); }} />}
      {editing === 'new' && data && <QuestionForm initial={EMPTY} units={data.units} saving={saving} onSave={save} onCancel={() => setEditing(null)} />}
      {loading && !data && <div className="text-sm text-slate-500">Loading…</div>}

      {qs.map((q, i) => (editing === q._id ? (
        <QuestionForm
          key={q._id}
          initial={{ text: q.text, modelAnswer: q.modelAnswer, keyPoints: q.keyPoints.join('\n'), marks: String(q.marks), topic: q.topic, unitIds: q.unitIds || [], active: q.active }}
          units={data.units}
          saving={saving}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <div key={q._id} className={`rounded-xl border bg-white p-4 ${q.active ? 'border-slate-200' : 'border-dashed border-slate-300 opacity-60'}`}>
          <div className="flex items-start gap-3">
            <div className="flex flex-col items-center gap-1 text-slate-400">
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="disabled:opacity-30" title="Move up">▲</button>
              <span className="text-xs font-black text-slate-500">{i + 1}</span>
              <button type="button" disabled={i === qs.length - 1} onClick={() => move(i, 1)} className="disabled:opacity-30" title="Move down">▼</button>
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-bold text-slate-800">{q.text}</div>
              <div className="mt-1 flex flex-wrap gap-1.5 text-xs font-bold">
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-800">{q.marks} mark{q.marks === 1 ? '' : 's'}</span>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{q.keyPoints.length || 'auto'} key point{q.keyPoints.length === 1 ? '' : 's'}</span>
                {q.topic && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-indigo-700">{q.topic}</span>}
                {q.unitIds?.length ? q.unitIds.map((id) => <span key={id} className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-700">{unitTitle(id) || 'Unit'}</span>) : <span className="rounded-full bg-red-100 px-2 py-0.5 text-red-700">No unit</span>}
                {!q.active && <span className="rounded-full bg-slate-200 px-2 py-0.5 text-slate-600">not asked</span>}
              </div>
              <button type="button" onClick={() => setOpen({ ...open, [q._id]: !open[q._id] })} className="mt-2 text-xs font-bold text-indigo-600">{open[q._id] ? 'Hide answer' : 'Show answer'}</button>
              {open[q._id] && (
                <div className="mt-2 space-y-2 text-sm">
                  <div className="rounded-lg bg-blue-50 px-3 py-2 text-blue-900"><b className="text-xs">Model answer</b><div>{q.modelAnswer}</div></div>
                  {q.keyPoints.length > 0 && (
                    <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700"><b className="text-xs">Key points</b><ul className="list-disc pl-5">{q.keyPoints.map((k, j) => <li key={j}>{k}</li>)}</ul></div>
                  )}
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-col gap-1.5">
              <button type="button" onClick={() => { setEditing(q._id); setShowUpload(false); }} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">Edit</button>
              <button type="button" onClick={() => toggle(q)} className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{q.active ? 'Switch off' : 'Switch on'}</button>
              <button type="button" onClick={() => remove(q)} className="rounded-lg bg-red-50 px-3 py-1 text-xs font-bold text-red-600">Delete</button>
            </div>
          </div>
        </div>
      )))}
      {data && !qs.length && editing !== 'new' && !showUpload && (
        <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
          No exam questions yet. Add them one by one, or download the template, fill it in Excel and upload it.
        </div>
      )}
    </div>
  );
};

export default ExamQuestionsManager;
