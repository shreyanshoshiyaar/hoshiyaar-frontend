import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { isVibrationEnabled, setVibrationEnabled, vibrateMedium } from '../../utils/vibrationService.js';
import { getMicStatus, requestMic, openAppSettings, micRemindersOff, setMicRemindersOff } from '../../utils/micPermission.js';
import { checkForUpdate, installedAppVersion, openPlayStore } from '../../utils/appUpdate.js';
import { setLessonLang, useLessonLang } from '../../utils/lessonLanguage.js';

// HoshiYaar's WhatsApp support line
export const SUPPORT_WHATSAPP = '918310532323';

const Chevron = () => (
  <svg className="w-4 h-4 text-blue-200 group-hover:text-blue-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </svg>
);

/** "Refund or payment help" row: opens WhatsApp with the learner's account details filled in */
export function RefundRow({ className = '' }) {
  const { user } = useAuth();
  const who = [user?.name || user?.username, user?.phone].filter(Boolean).join(', ');
  const text = `Hi HoshiYaar team, I need help with a refund / payment for my Pro pass.${who ? ` Account: ${who}.` : ''}`;
  return (
    <a
      href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(text)}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`w-full flex items-center justify-between p-4 hover:bg-blue-50/50 transition-all group ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center text-green-600">
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12.04 2c-5.46 0-9.9 4.44-9.9 9.9 0 1.75.46 3.45 1.32 4.95L2 22l5.3-1.39a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.9-4.44 9.9-9.9S17.5 2 12.04 2zm5.78 14.04c-.24.68-1.4 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.37-.14-.19-1.18-1.57-1.18-3s.75-2.13 1.02-2.42c.27-.29.58-.36.78-.36h.56c.18 0 .42-.07.66.5.24.58.82 2.01.89 2.16.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.97 1.09.97 2.01 1.27 2.3 1.41.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.7-.17 1.38z" />
          </svg>
        </div>
        <div className="text-left">
          <span className="block text-sm font-bold text-blue-900">Refund &amp; payment help</span>
          <span className="block text-[11px] font-semibold text-slate-500">Chat with us on WhatsApp</span>
        </div>
      </div>
      <Chevron />
    </a>
  );
}

/** On/off switch for vibration feedback (stored on this device) */
export function VibrationRow({ className = '' }) {
  const [on, setOn] = useState(() => isVibrationEnabled());
  const toggle = () => {
    const next = !on;
    setVibrationEnabled(next);
    setOn(next);
    if (next) vibrateMedium(); // a short buzz so you feel it's back on
  };
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={toggle}
      className={`w-full flex items-center justify-between p-4 hover:bg-blue-50/50 transition-all ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="7" y="3" width="10" height="18" rx="2" strokeWidth={2} />
            <path strokeLinecap="round" strokeWidth={2} d="M3 9v6M21 9v6" />
          </svg>
        </div>
        <div className="text-left">
          <span className="block text-sm font-bold text-blue-900">Vibration</span>
          <span className="block text-[11px] font-semibold text-slate-500">Buzz on answers, taps and wins</span>
        </div>
      </div>
      <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-green-500' : 'bg-slate-300'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </span>
    </button>
  );
}

/**
 * Lesson language (English / Hinglish) for chapters that have a Hinglish version. Same choice as the
 * pop-up and the switch on the chapter map and in lessons; saved to the account.
 */
export function LessonLanguageRow({ className = '', compact = false }) {
  const { user } = useAuth();
  const lang = useLessonLang();
  return (
    <div className={`w-full flex items-center justify-between gap-3 ${compact ? 'px-4 py-2.5' : 'p-4'} ${className}`}>
      <div className="flex items-center gap-3 min-w-0">
        {!compact && (
          <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.05 9.5A18 18 0 016.4 9m6.1 9h7M11 21l5-10 5 10M12.75 5C11.8 10.8 8.1 15.6 3 18.13" />
            </svg>
          </div>
        )}
        <div className="text-left min-w-0">
          <span className={`block font-bold ${compact ? 'text-xs text-gray-700' : 'text-sm text-blue-900'}`}>Lesson language</span>
          <span className="block text-[11px] font-semibold text-slate-500">For chapters ready in Hinglish</span>
        </div>
      </div>
      <div role="group" aria-label="Lesson language" className="flex items-center rounded-full p-0.5 bg-slate-100 border border-slate-200 shrink-0">
        {[['en', 'English'], ['hi', 'Hinglish']].map(([l, label]) => (
          <button
            key={l}
            type="button"
            aria-pressed={lang === l}
            onClick={() => setLessonLang(l, user)}
            className={`rounded-full px-3 h-8 text-xs font-black transition-all active:scale-95 ${lang === l ? 'bg-[#2C6DEF] text-white shadow-sm' : 'text-slate-500'}`}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

const Switch = ({ on }) => (
  <span className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors ${on ? 'bg-green-500' : 'bg-slate-300'}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-5' : 'translate-x-0.5'}`} />
  </span>
);

/**
 * Microphone permission for "say the word" questions. The switch shows the real permission:
 * turning it on asks (or opens phone Settings once Android has stopped asking); turning it off
 * opens Settings, since an app can't take back its own permission, and stops the reminders.
 */
export function MicrophoneRow({ className = '' }) {
  const [status, setStatus] = useState('prompt');
  const [hint, setHint] = useState('');

  useEffect(() => {
    const refresh = () => getMicStatus().then(setStatus);
    refresh();
    const onVisible = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  if (status === 'unsupported') return null;
  const on = status === 'granted';

  const toggle = async () => {
    setHint('');
    if (on) {
      setMicRemindersOff(true);
      if (!openAppSettings()) setHint('To turn the microphone off, change it in your browser or phone settings.');
      return;
    }
    setMicRemindersOff(false);
    if (status === 'blocked') {
      if (!openAppSettings()) setHint('Allow it in phone Settings → Apps → HoshiYaar → Permissions → Microphone.');
      return;
    }
    const next = await requestMic();
    setStatus(next);
    if (next === 'blocked') setHint("Android won't ask again. Tap once more to open Settings and allow the microphone.");
  };

  const subtitle = on
    ? 'On: Hoshi can hear your spoken answers'
    : status === 'blocked'
      ? 'Off: tap to allow it in phone Settings'
      : micRemindersOff() ? 'Off: tap to allow' : "Off: tap to allow (we'll remind you in lessons)";

  return (
    <div className={className}>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        onClick={toggle}
        className="w-full flex items-center justify-between p-4 hover:bg-blue-50/50 transition-all"
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-indigo-50 flex items-center justify-center text-indigo-600">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" strokeWidth={2} />
              <path strokeLinecap="round" strokeWidth={2} d="M5 11a7 7 0 0014 0M12 18v3" />
            </svg>
          </div>
          <div className="text-left">
            <span className="block text-sm font-bold text-blue-900">Microphone</span>
            <span className="block text-[11px] font-semibold text-slate-500">{subtitle}</span>
          </div>
        </div>
        <Switch on={on} />
      </button>
      {hint && <p className="px-4 pb-3 -mt-1 text-[11px] font-semibold text-amber-700">{hint}</p>}
    </div>
  );
}

/** The update check behind the "Check for updates" row (mobile) and link (desktop) */
function useUpdateCheck() {
  const [state, setState] = useState({ busy: false, msg: '', tone: '' });
  const [installed, setInstalled] = useState(null);
  useEffect(() => { installedAppVersion().then(setInstalled).catch(() => {}); }, []);
  const run = async () => {
    if (state.busy) return;
    setState({ busy: true, msg: 'Checking…', tone: '' });
    try {
      const r = await checkForUpdate();
      if (r.platform === 'android') {
        setState({
          busy: false,
          tone: r.mustUpdate ? 'new' : '',
          msg: r.mustUpdate ? 'A new version is ready. Opening Play Store…' : 'Opening Play Store. Tap Update there if you see it.',
        });
        setTimeout(openPlayStore, 600);
      } else if (r.newer) {
        setState({ busy: true, tone: 'new', msg: 'New version found. Updating…' });
        setTimeout(() => window.location.reload(), 800);
      } else {
        setState({ busy: false, tone: 'ok', msg: "You're on the latest version ✓" });
      }
    } catch (_) {
      setState({ busy: false, tone: 'error', msg: "Couldn't check. Check your internet and try again." });
    }
  };
  return { ...state, installed, run };
}

const toneClass = { ok: 'text-green-600', new: 'text-orange-600', error: 'text-red-500', '': 'text-slate-500' };

/** "Check for updates" row for the mobile More page: shows the installed app version */
export function UpdateRow({ className = '' }) {
  const u = useUpdateCheck();
  const sub = u.msg || (u.installed ? `You have version ${u.installed.version}` : 'Get the newest HoshiYaar');
  return (
    <button
      type="button"
      onClick={u.run}
      disabled={u.busy}
      className={`w-full flex items-center justify-between p-4 hover:bg-blue-50/50 transition-all group disabled:opacity-80 ${className}`}
    >
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-green-50 flex items-center justify-center text-green-600">
          <svg className={`w-4 h-4 ${u.busy ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
        </div>
        <div className="text-left">
          <span className="block text-sm font-bold text-blue-900">Check for updates</span>
          <span className={`block text-[11px] font-semibold ${toneClass[u.tone] || toneClass['']}`} aria-live="polite">{sub}</span>
        </div>
      </div>
      <Chevron />
    </button>
  );
}

/** "Check for updates" link for the desktop More page */
export function UpdateLink() {
  const u = useUpdateCheck();
  return (
    <button
      type="button"
      onClick={u.run}
      disabled={u.busy}
      className="px-4 py-2 text-left font-bold text-gray-600 hover:bg-gray-50 rounded-lg transition-colors text-xs block w-full"
    >
      Check for updates
      {u.msg && <span className={`block text-[11px] font-semibold ${toneClass[u.tone] || toneClass['']}`} aria-live="polite">{u.msg}</span>}
    </button>
  );
}
