// Social Science V2 lessons: which cards the SST lesson screen plays, and where the others go.
// Story lines, story pictures, boards (with their quick questions), clues and the Yaad Hai? pages are
// played by SstLessonScreen; questions, break and Well done use the app's usual pages.

export const parseIJ = (it) => {
  const v = it?.inputJson;
  if (!v) return {};
  if (typeof v === 'object') return v;
  try { return JSON.parse(v) || {}; } catch { return {}; }
};

const t = (it) => String(it?.type || '').toLowerCase();
const id = (it) => String(it?.itemId || '');

const NEW_TYPES = new Set(['clue', 'recap-page', 'logic-line', 'flash-card', 'answer-part']);

/** A lesson is SST V2 when any card carries a drawing or one of the new card types. */
export const isSstLesson = (items) =>
  Array.isArray(items) && items.some((it) => NEW_TYPES.has(t(it)) || !!parseIJ(it).scene);

/** A quick question that sits on a board (C1.BQ1). */
export const isBoardQuestion = (it) => t(it) === 'multiple-choice' && /\.BQ\d/i.test(id(it));

/** Cards this screen plays. Everything else goes to the usual pages. */
export const isSstCard = (it) => {
  const ty = t(it);
  if (NEW_TYPES.has(ty) && ty !== 'answer-part') return true;
  if (ty === 'comic' || ty === 'story' || ty === 'blackboard' || ty === 'board' || ty === 'blackboard-step') return true;
  if (isBoardQuestion(it)) return true;
  return false;
};

/** A long answer built in parts: the descriptive card and its answer-part rows. */
export const isBuilderAnswer = (items, idx) => {
  const it = items?.[idx];
  if (t(it) !== 'descriptive') return false;
  return t(items?.[idx + 1]) === 'answer-part' || !!parseIJ(it).builder;
};

/** First card of the run of SST cards around idx, and the index after it. */
export const segmentOf = (items, idx) => {
  let start = idx;
  while (start > 0 && isSstCard(items[start - 1])) start -= 1;
  let end = idx;
  while (end < items.length && isSstCard(items[end])) end += 1;
  return { start, end };
};

/** The usual page for a card (the same table the lesson pages use). */
export const routeForCard = (moduleNumber, items, idx) => {
  const base = `/learn/module/${moduleNumber}`;
  const it = items?.[idx];
  if (isSstCard(it) || isBuilderAnswer(items, idx)) return `${base}/sst/${idx}`;
  const ty = t(it);
  if (ty === 'answer-part') return `${base}/sst/${idx}`;
  if (ty.startsWith('engagement')) return `${base}/engagement/${idx}`;
  switch (ty) {
    case 'multiple-choice': return `${base}/mcq/${idx}`;
    case 'fill-in-the-blank': return `${base}/fillups/${idx}`;
    case 'rearrange': return `${base}/rearrange/${idx}`;
    case 'descriptive': return `${base}/descriptive/${idx}`;
    default: return `${base}/concept/${idx}`;
  }
};

/**
 * Used by the usual lesson pages: when an SST lesson lands them on a card this screen plays,
 * the path to go to instead (or null).
 */
export const sstRedirectFor = (moduleNumber, items, idx) => {
  if (!Array.isArray(items) || !items.length || !isSstLesson(items)) return null;
  const it = items[idx];
  if (!it) return null;
  if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('sstWrite') === '1' && t(it) === 'descriptive') return null;
  if (isSstCard(it) || isBuilderAnswer(items, idx) || t(it) === 'answer-part') return `/learn/module/${moduleNumber}/sst/${idx}`;
  return null;
};

// Speech helpers: what the voice reads for a card.
export const cardText = (it) => String(it?.concept || it?.text || it?.question || '').trim();
export const speakable = (s) => String(s || '')
  .replace(/°C/g, ' degrees')
  .replace(/_{2,}/g, ' blank ')
  .replace(/(^|\s)-(\d)/g, '$1minus $2')
  .replace(/\s+/g, ' ')
  .trim();

/** Reading time when there is no sound: 0.7 s + 0.06 s a letter (from the developer guide). */
export const readingMs = (s) => 700 + 60 * String(s || '').length;
