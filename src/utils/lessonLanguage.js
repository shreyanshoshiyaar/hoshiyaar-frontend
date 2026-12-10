// Lesson language for chapters with a Hinglish version: 'en' (English) or 'hi' (Hinglish).
// Asked once, at the first lesson that has Hinglish; kept on the phone for an instant answer and saved to the
// account, so a new phone starts from it too. Keys are per account (siblings can share a phone).
import { useEffect, useState } from 'react';
import authService from '../services/authService.js';

const LANGS = ['en', 'hi'];
const EVENT = 'hy-lesson-lang';
const keyOf = (user) => `hy_lesson_lang_${user?._id || 'anon'}`;
const read = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* storage blocked */ } };

const currentUser = () => { try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch (_) { return null; } };

/** The chosen language, or '' when the student hasn't been asked yet */
export const getChosenLessonLang = (user = currentUser()) => {
  const local = read(keyOf(user));
  if (LANGS.includes(local)) return local;
  return LANGS.includes(user?.lessonLanguage) ? user.lessonLanguage : '';
};
export const getLessonLang = (user) => getChosenLessonLang(user) || 'en';

export const setLessonLang = (lang, user = currentUser()) => {
  if (!LANGS.includes(lang)) return;
  const prev = getChosenLessonLang(user);
  write(keyOf(user), lang);
  if (prev !== lang && user?._id && authService.setLessonLanguage) authService.setLessonLanguage(lang).catch(() => {});
  try { window.dispatchEvent(new CustomEvent(EVENT, { detail: lang })); } catch (_) {}
};

export const useLessonLang = () => {
  const [lang, setLang] = useState(() => getLessonLang());
  useEffect(() => {
    const on = () => setLang(getLessonLang());
    window.addEventListener(EVENT, on);
    window.addEventListener('storage', on);
    return () => { window.removeEventListener(EVENT, on); window.removeEventListener('storage', on); };
  }, []);
  return lang;
};

// ---- Lines: what's shown -> what Sarvam reads (Hindi words in Devanagari)
// Same tidy-up as the server's normLine, so a shown line finds its voice line however a screen cleans it
const norm = (t) => String(t || '').replace(/["*_]/g, '').replace(/\s+/g, ' ').trim();
const voiceOf = new Map();
const lessonOf = new Map(); // voice line -> its lesson id, so the saved audio goes in that lesson's folder

const spokenOf = (j) => {
  const out = [];
  if (!j || typeof j !== 'object') return out;
  (Array.isArray(j.say) ? j.say : []).forEach((s, i) => out.push([`say${i}`, Array.isArray(s) ? s[1] : s?.text]));
  Object.entries(j.react || {}).forEach(([k, v]) => out.push([`react:${k}`, v]));
  return out;
};
const learnVoices = (shown, voice, lesson) => {
  if (typeof shown === 'string' && typeof voice === 'string' && shown.trim() && voice.trim()) {
    voiceOf.set(norm(shown), voice);
    if (lesson) lessonOf.set(norm(voice), String(lesson));
  }
};

// Once per lesson and language per visit: the server makes the rest of the lesson's audio while the student
// starts (it does nothing when Sarvam is switched off for that language)
const warmed = new Set();
const warmLesson = (items, lang = 'hi') => {
  const id = items.find((it) => it?.moduleId)?.moduleId;
  const job = `${id}:${lang}`;
  if (!id || warmed.has(job)) return;
  warmed.add(job);
  // Asked once per visit, even if it fails: each line is still made when it is first played
  Promise.resolve().then(() => authService.warmHinglishLesson?.(String(id), lang)).catch(() => {});
};

// English lines -> their lesson, so English audio made by Sarvam is saved in that lesson's folder
const englishLessonOf = new Map();
const noteEnglish = (items) => {
  for (const it of items) {
    if (!it?.moduleId) continue;
    const j = it.inputJson && typeof it.inputJson === 'object' ? it.inputJson : {};
    const lines = [it.question, it.text, it.explanation, it.targetWord, it.answer, it.statement,
      ...(Array.isArray(j.say) ? j.say.map((x) => (Array.isArray(x) ? x[1] : x?.text)) : []), ...Object.values(j.react || {})];
    for (const t of lines) if (typeof t === 'string' && t.trim()) englishLessonOf.set(norm(t), String(it.moduleId));
  }
};

export const hasHinglish = (items) => Array.isArray(items) && items.some((it) => it?.hi);

// Lessons seen in this session that have Hinglish lines, so the lesson header knows to show the switch
const hinglishLessons = new Set();
const SEEN_EVENT = 'hy-hinglish-lesson';
export const lessonHasHinglish = (moduleId) => !!moduleId && hinglishLessons.has(String(moduleId));
export const useLessonHasHinglish = (moduleId) => {
  const [has, setHas] = useState(() => lessonHasHinglish(moduleId));
  useEffect(() => {
    setHas(lessonHasHinglish(moduleId));
    const on = () => setHas(lessonHasHinglish(moduleId));
    window.addEventListener(SEEN_EVENT, on);
    return () => window.removeEventListener(SEEN_EVENT, on);
  }, [moduleId]);
  return has;
};
const noteLesson = (items) => {
  const id = items.find((it) => it?.hi)?.moduleId;
  if (!id || hinglishLessons.has(String(id))) return;
  hinglishLessons.add(String(id));
  setTimeout(() => { try { window.dispatchEvent(new CustomEvent(SEEN_EVENT)); } catch (_) {} }, 0);
};

/** The lesson's items in the chosen language: Hinglish lines swapped in where there is one, English otherwise */
export const localizeItems = (items, lang) => {
  if (Array.isArray(items) && items.length) {
    noteEnglish(items);
    if (!hasHinglish(items) || lang !== 'hi') warmLesson(items, 'en');
  }
  if (!hasHinglish(items)) return items;
  noteLesson(items);
  if (lang !== 'hi') return items;
  warmLesson(items, 'hi');
  return items.map((it) => {
    const hi = it?.hi;
    if (!hi) return it;
    const out = { ...it, lang: 'hi' };
    if (hi.question) {
      // Story and concept lines keep the same words in `text` and `question`
      if (!it.text || it.text === it.question) out.text = hi.question;
      out.question = hi.question;
      learnVoices(hi.question, hi.voice?.question, it.moduleId);
    }
    if (hi.explanation) {
      out.explanation = hi.explanation;
      learnVoices(hi.explanation, hi.voice?.explanation, it.moduleId);
    }
    if (hi.inputJson) {
      out.inputJson = hi.inputJson;
      const voices = new Map(spokenOf(hi.voice?.inputJson));
      for (const [k, shown] of spokenOf(hi.inputJson)) learnVoices(shown, voices.get(k), it.moduleId);
    }
    return out;
  });
};

/**
 * Query for a line's audio: Hinglish lines ask for their Devanagari voice line from Sarvam (lang=hi),
 * everything else exactly as before. `cleanText` is the line as the screen already cleaned it.
 */
export const ttsQuery = (cleanText, speaker) => {
  const voice = voiceOf.get(norm(cleanText));
  if (voice) {
    const lesson = lessonOf.get(norm(voice));
    return `text=${encodeURIComponent(norm(voice))}&speaker=${encodeURIComponent(speaker)}&lang=hi&v=16${lesson ? `&lesson=${lesson}` : ''}`;
  }
  // v=16: new links for the Sarvam release, so week-old copies of the earlier voices aren't reused
  const lesson = englishLessonOf.get(norm(cleanText));
  return `text=${encodeURIComponent(cleanText)}&speaker=${encodeURIComponent(speaker)}&v=16${lesson ? `&lesson=${lesson}` : ''}`;
};

export const _test = { voiceOf, norm, lessonOf, warmed, englishLessonOf };
