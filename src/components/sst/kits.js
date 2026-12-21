// Every SST chapter can come with its own drawing kit. The first chapter (Landforms) uses scenes.js;
// later chapters ship a file that registers itself on globalThis.HOSHI_SCENES[<kit id>], and the lesson's
// cards name it in input_json ("kit"). A lesson calls loadKit() before it draws, and the helpers below
// then use that kit (one lesson is open at a time).
//
// The Class 6 kits below are part of the app. Every other kit comes from our storage, <KITS_URL>/<kit id>.js: the
// client's file plus the chapter's own people (faces and name colours), so a new chapter needs no app or website
// release. Upload one with _tests/sst_upload/publish-kit.mjs.
import * as base from './scenes.js';

const BASE = { renderScene: base.renderScene, renderClue: base.renderClue, applySet: base.applySet, STEP_KEYS: base.STEP_KEYS, SC: base.SC };
const LOADERS = {
  'g6-sst-ch3-full': () => import('./kits/g6-sst-ch3-full.js'),
  'g6-sst-ch7': () => import('./kits/g6-sst-ch7.js'),
  'g6-sst-ch8-full': () => import('./kits/g6-sst-ch8-full.js'),
  'g6-sst-ch11': () => import('./kits/g6-sst-ch11.js'),
  'g6-sst-ch12': () => import('./kits/g6-sst-ch12.js'),
  'g6-sst-ch13': () => import('./kits/g6-sst-ch13.js'),
  'g6-sst-ch14': () => import('./kits/g6-sst-ch14.js'),
};
const KITS_URL = String(import.meta.env.VITE_SST_KITS_URL || 'https://media.hoshiyaar.info/sst/kits').replace(/\/+$/, '');
// A kit that could not be loaded: draw nothing, so every picture falls back to its still image. (The first chapter's
// kit must not stand in: a scene of the same name there would show the wrong drawing.)
const NONE = { renderScene: () => '', renderClue: () => '', applySet: base.applySet, STEP_KEYS: [], SC: {} };
let active = BASE;
let activeId = '';

const loadScript = (src) => new Promise((resolve, reject) => {
  const el = document.createElement('script');
  const end = (fn, arg) => { clearTimeout(timer); el.onload = null; el.onerror = null; fn(arg); };
  const timer = setTimeout(() => { end(reject, new Error('timeout')); el.remove(); }, 15000);
  el.async = true;
  el.onload = () => end(resolve);
  el.onerror = () => { end(reject, new Error('not loaded')); el.remove(); };
  el.src = src;
  document.head.appendChild(el);
});

/** Fetches a kit from our storage, trying twice (a slow or dropped connection is common on phones). */
const loadRemote = async (id) => {
  if (!/^[a-z0-9-]{1,60}$/.test(id)) throw new Error('bad kit id');
  const src = `${KITS_URL}/${id}.js`;
  try { await loadScript(src); } catch { await loadScript(`${src}?retry=1`); }
};

/** Kit id used by a lesson's cards ('' = the first chapter's kit). */
export const kitOfItems = (items = []) => {
  for (const it of items) {
    try {
      const j = typeof it?.inputJson === 'string' ? JSON.parse(it.inputJson) : it?.inputJson;
      if (j && j.kit) return String(j.kit);
    } catch { /* not JSON */ }
  }
  return '';
};

/** Loads a kit (once) and makes it the one used for drawing. If it can't be loaded, the lesson plays with still pictures. */
export const loadKit = async (id) => {
  if (!id) { active = BASE; activeId = ''; return BASE; }
  const reg = () => globalThis.HOSHI_SCENES?.[id];
  if (!reg()) {
    try { await (LOADERS[id] ? LOADERS[id]() : loadRemote(id)); } catch (e) { console.warn('[SST] drawings not loaded:', id, e?.message); }
  }
  active = reg() || NONE;
  activeId = id;
  return active;
};

export const renderScene = (o, t) => active.renderScene(o, t);
export const renderClue = (d, open) => active.renderClue(d, open);
export const applySet = (s, set) => active.applySet(s, set);
export const stepKeys = () => active.STEP_KEYS || [];
/** True when the kit can draw this scene (kits without a scene list are tried, and fall back to the still picture). */
export const hasScene = (scene) => !!scene && (active.SC ? !!active.SC[scene] : true);

/** One of the chapter's own people, as sent with its kit: { image, color } or null. */
export const personOf = (name) => active.people?.[String(name || '').trim().toLowerCase().replace(/\u2019/g, "'")] || null;

/** Id of the kit in use ('' = the first chapter's); faces of a chapter's own characters are looked up with it. */
export const activeKitId = () => activeId;
