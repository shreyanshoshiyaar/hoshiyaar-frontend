import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../services/apiClient.js';

// Admin → Audio & Voice: Sarvam voices for Hinglish lessons. Main characters keep their fixed voices;
// every other character in the Hinglish chapters can be given one of the extra voices (or left automatic).
const MAIN_LABEL = {
  narrator: 'Narrator', hoshi: 'Hoshi', ruhaan: 'Ruhaan', myra: 'Myra', arpit_sir: 'Arpit Sir', chinki: 'Chinki Didi', babloo: 'Babloo',
};
const voiceName = (id) => (id ? id.split('_')[0].replace(/^./, (c) => c.toUpperCase()) : '');

export default function HinglishVoiceManager() {
  const [data, setData] = useState(null);
  const [picks, setPicks] = useState({});
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState('');
  const [playing, setPlaying] = useState('');
  const [switching, setSwitching] = useState('');
  const audio = useRef(null);
  const sampleUrls = useRef({});

  const load = async () => {
    try {
      const res = await api.get('/api/ai/tts-hinglish-config');
      setData(res.data);
      setPicks(Object.fromEntries((res.data.characters || []).map((c) => [c.key, c.voice || ''])));
    } catch (e) {
      setNote('Could not load Hinglish voices');
    }
  };
  useEffect(() => { load(); return () => { try { audio.current?.pause(); } catch { /* stopped */ } }; }, []);

  const play = async (id) => {
    try { audio.current?.pause(); } catch { /* stopped */ }
    if (playing === id) { setPlaying(''); return; }
    setPlaying(id);
    try {
      if (!sampleUrls.current[id]) {
        const res = await api.get('/api/ai/tts-hinglish-sample', { params: { voice: id }, responseType: 'blob' });
        sampleUrls.current[id] = URL.createObjectURL(res.data);
      }
      const a = new Audio(sampleUrls.current[id]);
      audio.current = a;
      a.onended = () => setPlaying('');
      await a.play();
    } catch {
      setPlaying('');
      setNote('Sample not available right now');
    }
  };

  // Sarvam on/off per language
  const flip = async (k) => {
    const next = !data?.switches?.[k];
    const what = k === 'english' ? 'English' : 'Hinglish';
    if (next && k === 'english' && !window.confirm('Turn on Sarvam voices for English lessons for all students? New lines are paid for as students play them (about ₹2 per 1,000 characters).')) return;
    setSwitching(k); setNote('');
    try {
      const res = await api.post('/api/ai/tts-hinglish-config', { switches: { [k]: next } });
      setData((d) => ({ ...d, switches: res.data.switches }));
      setNote(`${what} lessons: Sarvam voices ${next ? 'on' : 'off'}. Takes effect within a minute.`);
    } catch (e) {
      setNote(e?.response?.data?.message || 'Could not change it');
    } finally {
      setSwitching('');
    }
  };

  const changed = data ? (data.characters || []).filter((c) => (c.voice || '') !== (picks[c.key] || '')) : [];
  const save = async () => {
    if (!changed.length) return;
    setSaving(true); setNote('');
    try {
      await api.post('/api/ai/tts-hinglish-config', { assign: Object.fromEntries(changed.map((c) => [c.key, picks[c.key] || null])) });
      setNote('Saved. New lines use these voices within a minute.');
      await load();
    } catch (e) {
      setNote(e?.response?.data?.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return <div className="bg-white rounded-3xl border border-slate-200 p-5 text-sm text-slate-500">{note || 'Loading Hinglish voices…'}</div>;
  }
  const pool = data.pool || [];
  const playBtn = (id) => (
    <button
      type="button"
      onClick={() => play(id)}
      aria-label={`Play ${voiceName(id)}`}
      className={`shrink-0 w-8 h-8 rounded-full text-xs font-black flex items-center justify-center ${playing === id ? 'bg-indigo-600 text-white' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'}`}
    >
      {playing === id ? '■' : '▶'}
    </button>
  );

  return (
    <section className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-5" aria-label="Sarvam voices">
      <div>
        <h3 className="text-lg font-black text-slate-900">Sarvam voices</h3>
        <p className="text-sm text-slate-500 mt-1">Each character has one Sarvam voice, used for both English and Hinglish lessons. Main characters always keep theirs. Give the other characters any of the extra voices below.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {[['hinglish', 'Hinglish lessons'], ['english', 'English lessons']].map(([k, label]) => {
          const on = !!data.switches?.[k];
          return (
            <button
              key={k}
              type="button"
              role="switch"
              aria-checked={on}
              aria-label={`Sarvam voices for ${label}`}
              disabled={switching === k}
              onClick={() => flip(k)}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-3 text-left transition-colors ${on ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-slate-50'}`}
            >
              <span>
                <span className="block text-sm font-black text-slate-800">{label}</span>
                <span className="block text-[11px] text-slate-500">{on ? 'Sarvam voices on' : 'Off: the earlier voices are used'}</span>
              </span>
              <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}>
                <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </span>
            </button>
          );
        })}
      </div>

      <div>
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">Main characters (fixed)</p>
        <div className="flex flex-wrap gap-2">
          {(data.main || []).map((m) => (
            <span key={m.key} className="inline-flex items-center gap-2 rounded-full bg-slate-50 border border-slate-200 pl-1 pr-3 py-1 text-xs">
              {playBtn(m.voice)}
              <b className="text-slate-800">{MAIN_LABEL[m.key] || m.key}</b>
              <span className="text-slate-500">{voiceName(m.voice)}</span>
            </span>
          ))}
        </div>
      </div>

      <div>
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">Extra voices</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {pool.map((v) => (
            <div key={v.id} className="flex items-center gap-2 rounded-2xl border border-slate-200 p-2">
              {playBtn(v.id)}
              <div className="min-w-0">
                <p className="text-xs font-black text-slate-800 truncate">{v.label}</p>
                <p className="text-[11px] text-slate-400">{v.gender}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">Other characters</p>
        {(data.characters || []).length === 0 && <p className="text-sm text-slate-500">None yet.</p>}
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
          {(data.characters || []).map((c) => (
            <div key={c.key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3">
              <div>
                <p className="text-sm font-black text-slate-800">{c.name}</p>
                <p className="text-[11px] text-slate-400">{c.count} lines</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Voice for ${c.name}`}
                  value={picks[c.key] || ''}
                  onChange={(e) => setPicks((p) => ({ ...p, [c.key]: e.target.value }))}
                  className="text-sm border border-slate-300 rounded-xl px-3 py-2 bg-white min-w-[230px]"
                >
                  <option value="">Automatic ({voiceName(c.automatic)})</option>
                  {['Male', 'Female'].map((g) => (
                    <optgroup key={g} label={g}>
                      {pool.filter((v) => v.gender === g).map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                    </optgroup>
                  ))}
                </select>
                {playBtn(picks[c.key] || c.automatic)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-500">{note || 'A character whose voice changes gets their lines made again the next time they play (about ₹2 per 1,000 characters).'}</p>
        <button
          type="button"
          onClick={save}
          disabled={!changed.length || saving}
          className="shrink-0 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-black disabled:opacity-40"
        >
          {saving ? 'Saving…' : changed.length ? `Save ${changed.length} change${changed.length > 1 ? 's' : ''}` : 'Saved'}
        </button>
      </div>
    </section>
  );
}
