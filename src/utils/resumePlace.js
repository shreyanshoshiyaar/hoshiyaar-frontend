// Where the student left off, so opening the app again goes back there and not always to Home.
// App.jsx saves the current screen on every page change; the start page ("/") reads it once per app session.
const LAST = 'hoshiyaar_last_path';
const LAST_MAP = 'hoshiyaar_last_map';
const DONE = 'hy_resumed_once';

// Screens worth going back to (no login, onboarding, report links or policy pages)
const OK = /^\/(home|science|gita|sst|plans|learn|ranks|more|challenges|exam|homework|home-work|classroom|profile|subscription|sst-pro|gita-pro|pricing|admin|teacher|revision)(\/|\?|$)/;
// Inside a lesson: these need the lesson's own state, so go back in through the lesson's start
const LESSON = /^\/learn\/module\/([^/?]+)\/[^?]+/;
const LESSONISH = /^\/(learn\/(story|blackboard|board)\/|lesson-complete|review-round)/;

export const saveResumePlace = (path) => {
  try {
    localStorage.setItem(LAST, path);
    if (OK.test(path) && !LESSON.test(path) && !LESSONISH.test(path) && !/^\/learn\/module\//.test(path)) localStorage.setItem(LAST_MAP, path);
  } catch { /* storage full or blocked */ }
};

/** The screen to open on app start, or null for Home. Only the first call in an app session answers. */
export const takeResumePlace = () => {
  try {
    if (sessionStorage.getItem(DONE)) return null;
    sessionStorage.setItem(DONE, '1');
    const p = localStorage.getItem(LAST) || '';
    const m = p.match(LESSON);
    if (m) return `/learn/module/${m[1]}${p.includes('?') ? p.slice(p.indexOf('?')) : ''}`;
    if (LESSONISH.test(p)) { const map = localStorage.getItem(LAST_MAP) || ''; return OK.test(map) && !/^\/home(\?|$)/.test(map) ? map : null; }
    if (!OK.test(p) || /^\/home(\?|$)/.test(p)) return null;
    return p;
  } catch { return null; }
};
