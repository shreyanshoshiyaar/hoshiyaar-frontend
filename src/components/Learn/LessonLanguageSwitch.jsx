import React from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getChosenLessonLang, setLessonLang, useLessonHasHinglish, useLessonLang } from '../../utils/lessonLanguage.js';

// The lesson id in a lesson address (/learn/module/<id>/..., /learn/story/<id>, /learn/blackboard/<id>)
const lessonIdIn = (path) => (String(path || '').match(/\/learn\/(?:module|story|blackboard)\/([0-9a-f]{24})/i) || [])[1] || '';

const OPTIONS = [
  { lang: 'en', short: 'EN', label: 'English', sample: 'Ice is a SOLID.' },
  { lang: 'hi', short: 'HI', label: 'Hinglish', sample: 'Ice ek SOLID hai.' },
];

/**
 * English / Hinglish switch for chapters that have a Hinglish version.
 * - variant "lesson" (in the lesson header): shows only in a lesson with Hinglish lines, and asks once
 *   (a pop-up) when the student hasn't picked a language yet.
 * - variant "map" (chapter map header): shows when `show` is true, and asks every time the student opens
 *   a Hinglish chapter (once per chapter per visit, so coming back from a lesson doesn't ask again).
 * The choice can also be changed on the More page (LessonLanguageRow).
 */
// Chapters already asked about in this visit (kept for the browser tab's session)
const askedKey = (id) => `hy_lang_asked_${id}`;
const askedThisVisit = (id) => { try { return !!id && sessionStorage.getItem(askedKey(id)) === '1'; } catch { return false; } };
const markAsked = (id) => { try { if (id) sessionStorage.setItem(askedKey(id), '1'); } catch { /* storage blocked */ } };
// The "How should Hoshi teach you?" question
function DIALOG(pick, chosen) {
  return (
        <div className="fixed inset-0 z-[10050] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="Choose your lesson language">
          <div className="w-full max-w-md bg-white rounded-[28px] p-5 sm:p-6 shadow-2xl" style={{ fontFamily: "'Nunito', sans-serif" }}>
            <p className="text-[11px] font-black uppercase tracking-wider text-[#2C6DEF]">{chosen ? 'Before you start' : 'New'}</p>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 leading-tight mt-1">How should Hoshi teach you?</h2>
            <p className="text-sm text-slate-500 mt-1">This chapter is ready in Hinglish too.</p>
            <div className="grid grid-cols-2 gap-3 mt-4">
              {OPTIONS.map((o) => (
                <button
                  key={o.lang}
                  type="button"
                  onClick={() => pick(o.lang)}
                  aria-pressed={chosen === o.lang}
                  className={`text-left rounded-2xl border-2 hover:border-[#2C6DEF] active:scale-[0.98] transition-all p-3.5 ${chosen === o.lang ? 'border-[#2C6DEF] bg-blue-50' : 'border-slate-200 bg-slate-50'}`}
                >
                  <span className="flex items-center justify-between gap-1 text-base font-black text-slate-900">{o.label}{chosen === o.lang && <span className="text-[10px] font-black text-[#2C6DEF] uppercase">Last time</span>}</span>
                  <span className="block text-xs text-slate-500 mt-1">“{o.sample}”</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-400 mt-4 text-center">You can change it any time at the top of the lesson, or in More.</p>
          </div>
        </div>
  );
}

// Only one switch on a page opens the question (the chapter map can show the switch in more than one place)
let openOwner = null;

export default function LessonLanguageSwitch({ variant = 'lesson', show, dark = false, chapterId = '', wide = false }) {
  const { user } = useAuth() || {};
  const location = useLocation();
  const lessonHas = useLessonHasHinglish(variant === 'lesson' ? lessonIdIn(location.pathname) : '');
  const lang = useLessonLang();
  const visible = variant === 'lesson' ? lessonHas : !!show;
  const [asked, setAsked] = React.useState(false);
  const me = React.useRef({});
  const chosen = getChosenLessonLang(user);
  // Map: every new visit to a Hinglish chapter. Lesson: only if no language has ever been picked.
  const wantsToAsk = visible && !asked && (variant === 'map' ? !askedThisVisit(String(chapterId)) || !chosen : !chosen);
  if (wantsToAsk && (!openOwner || openOwner === me.current)) openOwner = me.current;
  React.useEffect(() => () => { if (openOwner === me.current) openOwner = null; }, []);
  React.useEffect(() => { setAsked(false); }, [chapterId]);
  if (!visible) return null;

  const pick = (l) => {
    setLessonLang(l, user);
    if (variant === 'map') markAsked(String(chapterId));
    setAsked(true);
    if (openOwner === me.current) openOwner = null;
  };
  const needsAsking = wantsToAsk && openOwner === me.current;

  const big = variant === 'map';
  const dialog = needsAsking && createPortal(DIALOG(pick, chosen), document.body);
  // Wide (phone chapter card): its own full-width line with the words written out
  if (wide) {
    // Chapter card: just the two buttons, words written out
    return (
      <>
        <div role="group" aria-label="Lesson language" className="flex w-full items-center rounded-full bg-black/30 border border-white/15 p-1 backdrop-blur-md">
          {OPTIONS.map((o) => {
            const on = lang === o.lang;
            return (
              <button
                key={o.lang}
                type="button"
                aria-pressed={on}
                onClick={() => pick(o.lang)}
                className={`h-9 flex-1 min-w-0 px-2 whitespace-nowrap rounded-full text-[13px] font-extrabold transition-all duration-200 active:scale-95 ${on ? 'bg-white text-[#1D4ED8] shadow-[0_2px_8px_rgba(0,0,0,0.25)]' : 'text-white/75 hover:text-white'}`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
        {dialog}
      </>
    );
  }
  return (
    <>
      <div
        role="group"
        aria-label="Lesson language"
        className={`flex items-center rounded-full p-0.5 flex-shrink-0 border ${dark || big ? 'bg-white/10 border-white/25' : 'bg-white/90 border-slate-200'} ${big ? 'h-11 px-1' : 'h-8'}`}
      >
        {OPTIONS.map((o) => {
          const on = lang === o.lang;
          return (
            <button
              key={o.lang}
              type="button"
              aria-pressed={on}
              title={o.label}
              onClick={() => pick(o.lang)}
              className={`rounded-full font-black transition-all active:scale-95 ${big ? 'px-3 h-9 text-xs' : 'px-2 h-7 text-[10px] sm:text-[11px]'} ${
                on ? 'bg-[#2C6DEF] text-white shadow-sm' : dark || big ? 'text-white/80' : 'text-slate-500'
              }`}
            >
              {big ? o.label : o.short}
            </button>
          );
        })}
      </div>

      {dialog}
    </>
  );
}
