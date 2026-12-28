import React from 'react';
import { api } from '../../services/apiClient.js';

// Admin → Payments: the Sunday WhatsApp weekly report (switch and template are saved with the payment settings)
export default function WeeklyReportPanel({ config, setConfig }) {
  const [sum, setSum] = React.useState(null);
  const [student, setStudent] = React.useState('');
  const [to, setTo] = React.useState('');
  const [msg, setMsg] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  React.useEffect(() => { api.get('/api/weekly-report/admin/summary').then((r) => setSum(r.data)).catch(() => setSum(null)); }, []);
  const test = async () => {
    setBusy(true); setMsg('');
    try {
      const { data } = await api.post('/api/weekly-report/admin/test', { student, to });
      setMsg(`Sent. Values: ${data.params.join(' | ')}`);
    } catch (e) { setMsg(e.response?.data?.message || e.message); }
    setBusy(false);
  };
  const on = Boolean(config.weeklyReportOn);
  return (
    <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-lime-50 border border-emerald-200" data-weekly-report-settings>
      <p className="text-xs font-black text-emerald-900 uppercase tracking-wider mb-3">📲 Weekly report on WhatsApp (Sundays, 10 am)</p>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">Sending</label>
          <button type="button" data-weekly-setting="on" onClick={() => setConfig({ ...config, weeklyReportOn: !on })}
            className={`h-11 w-full rounded-xl font-black text-sm cursor-pointer border ${on ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-slate-600 border-emerald-200'}`}>
            {on ? '● On' : 'Off'}
          </button>
          <p className="text-[11px] text-gray-500 mt-1.5 leading-snug">Save settings to apply. Goes to students with an active Science or SST pass: the parent's WhatsApp number, else the student's. A "STOP" reply stops it for that number.</p>
        </div>
        <div>
          <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">Template name</label>
          <input value={config.weeklyReportTemplate || 'weekly_report_v1'} data-weekly-setting="template"
            onChange={(e) => setConfig({ ...config, weeklyReportTemplate: e.target.value.trim() })}
            className="w-full h-11 px-3.5 rounded-xl border border-emerald-200 bg-white font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-600" />
          <p className="text-[11px] text-gray-500 mt-1.5 leading-snug">As approved in WhatsApp Manager (English).</p>
        </div>
        <div data-weekly-summary>
          <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">This Sunday</label>
          {sum ? (
            <p className="text-[13px] font-bold text-slate-700 leading-snug">
              {sum.audience} Pro students · {sum.toParent} to a parent's number · {sum.noNumber} no number · {sum.stopped} said STOP
            </p>
          ) : <p className="text-[12px] text-gray-500">…</p>}
          {sum?.runs?.length > 0 && (
            <ul className="mt-1.5 text-[11.5px] text-gray-600 space-y-0.5">
              {sum.runs.map((r) => <li key={r.name}>{r.name.replace('Weekly report ', '')}: {(r.accepted || 0) + (r.sent || 0) + (r.delivered || 0) + (r.read || 0)} sent · {r.delivered || 0} delivered · {r.read || 0} read · {r.failed || 0} failed</li>)}
            </ul>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-col sm:flex-row gap-2 sm:items-end">
        <div className="flex-1">
          <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">Test: student's phone</label>
          <input value={student} onChange={(e) => setStudent(e.target.value)} placeholder="Whose report" data-weekly-test="student"
            className="w-full h-11 px-3.5 rounded-xl border border-emerald-200 bg-white font-bold text-gray-900" />
        </div>
        <div className="flex-1">
          <label className="block text-[11px] font-black text-slate-700 uppercase tracking-wider mb-1">Send to WhatsApp number</label>
          <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="10-digit number" data-weekly-test="to"
            className="w-full h-11 px-3.5 rounded-xl border border-emerald-200 bg-white font-bold text-gray-900" />
        </div>
        <button type="button" onClick={test} disabled={busy || !student || !to} data-weekly-test="send"
          className="h-11 px-5 rounded-xl bg-emerald-600 text-white font-black text-sm disabled:opacity-50 cursor-pointer">{busy ? 'Sending…' : 'Send test'}</button>
      </div>
      {msg && <p className="mt-2 text-[12px] font-bold text-emerald-900 break-words" data-weekly-test="msg">{msg}</p>}
    </div>
  );
}
