// Every SST chapter can come with its own drawing kit. The first chapter (Landforms) uses scenes.js;
// later chapters ship a file that registers itself on globalThis.HOSHI_SCENES[<kit id>], and the lesson's
// cards name it in input_json ("kit"). A lesson calls loadKit() before it draws, and the helpers below
// then use that kit (one lesson is open at a time).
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
let active = BASE;
let activeId = '';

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

/** Loads a kit (once) and makes it the one used for drawing. Unknown ids fall back to the first kit. */
export const loadKit = async (id) => {
  if (!id || !LOADERS[id]) { active = BASE; activeId = ''; return BASE; }
  const reg = () => globalThis.HOSHI_SCENES?.[id];
  if (!reg()) await LOADERS[id]();
  active = reg() || BASE;
  activeId = reg() ? id : '';
  return active;
};

export const renderScene = (o, t) => active.renderScene(o, t);
export const renderClue = (d, open) => active.renderClue(d, open);
export const applySet = (s, set) => active.applySet(s, set);
export const stepKeys = () => active.STEP_KEYS || [];
/** True when the kit can draw this scene (kits without a scene list are tried, and fall back to the still picture). */
export const hasScene = (scene) => !!scene && (active.SC ? !!active.SC[scene] : true);

/** Id of the kit in use ('' = the first chapter's); faces of a chapter's own characters are looked up with it. */
export const activeKitId = () => activeId;
