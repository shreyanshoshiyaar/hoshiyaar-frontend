// Shuffled answer options: the same learner always sees a question's options in the same order
// (seeded by learner + question), different learners see different orders.
// Questions whose options only make sense in their written order keep it:
// "All of these", "None of the above", "Only A / Both", "A and B", Assertion-Reason, True/False.
const KEEP = [
  /\b(all|none)\s+of\s+(the\s+)?(above|these|them)\b/i,
  /\(?\b[a-dr]\)?\s+(and|&)\s+\(?[a-dr]\)?(\s|$|,)/i,
  /^\s*\(?[a-dr]\)?\s+is\s+(true|false|correct|wrong)\b/i,
  /\bonly\s+\(?[a-d]\)?\s*$/i,
];
const isTrueFalse = (opts) => opts.length === 2 && opts.every((o) => /^(true|false|yes|no)$/i.test(String(o).trim()));

export const keepsOrder = (options) => {
  const opts = (options || []).map((o) => (typeof o === 'string' ? o : String(o?.text ?? o ?? '')));
  return isTrueFalse(opts) || opts.some((o) => KEEP.some((r) => r.test(o)));
};

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const learnerId = () => {
  try { return JSON.parse(localStorage.getItem('user') || 'null')?._id || ''; } catch (_) { return ''; }
};

/** Display order of the options as a list of their original indices */
export const optionOrder = (options, questionKey) => {
  const n = Array.isArray(options) ? options.length : 0;
  const idx = Array.from({ length: n }, (_, i) => i);
  if (n < 2 || keepsOrder(options)) return idx;
  const next = rng(hash(`${learnerId()}|${questionKey || ''}|${options.map(String).join('|')}`));
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  // Never leave the order exactly as written (else the right answer would still sit where the sheet put it)
  if (idx.every((v, i) => v === i)) idx.push(idx.shift());
  return idx;
};

/** The options themselves in display order */
export const shuffledOptions = (options, questionKey) => optionOrder(options, questionKey).map((i) => options[i]);
