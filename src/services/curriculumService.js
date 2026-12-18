import api from './apiClient';

import { withLightImages } from '../utils/lessonImages.js';

const passOpts = (opts) => (opts && typeof opts === 'object' ? opts : {});

// Simple in-memory cache for curriculum data to avoid redundant network calls
const cache = new Map();
const CACHE_TTL = 300000; // 5 minutes for curriculum data
// Requests on their way: a second ask for the same thing waits for the first one instead of asking the server again
// (the lesson map starts its requests early, before the page knows it needs them)
const inflight = new Map();

const cachedGet = async (url, config = {}) => {
  const { bypassCache, staleOk, ...axiosConfig } = config;
  
  if (bypassCache) {
    // Append timestamp to bypass HTTP/CDN cache
    const finalParams = { ...(axiosConfig.params || {}), _t: Date.now() };
    return api.get(url, { ...axiosConfig, params: finalParams });
  }

  // Keyed by account too: admins get draft chapters, so their cached lists must
  // never be served to a guest who logs in on the same device.
  let who = '';
  try {
    who = JSON.parse(localStorage.getItem('user') || 'null')?.token || localStorage.getItem('token') || '';
  } catch (_) { }
  const cacheKey = JSON.stringify({ url, params: axiosConfig.params, who: String(who).slice(-24) });
  const now = Date.now();
  
  if (cache.has(cacheKey)) {
    const entry = cache.get(cacheKey);
    if (now - entry.timestamp < CACHE_TTL) {
      return entry.data;
    }
    // staleOk: an older copy is shown at once (no loading screen mid-lesson) and refreshed quietly for next time
    if (staleOk) {
      api.get(url, axiosConfig).then((r) => cache.set(cacheKey, { data: r, timestamp: Date.now() })).catch(() => {});
      return entry.data;
    }
  }
  
  if (inflight.has(cacheKey)) return inflight.get(cacheKey);
  const req = api.get(url, axiosConfig)
    .then((response) => { cache.set(cacheKey, { data: response, timestamp: Date.now() }); return response; })
    .finally(() => inflight.delete(cacheKey));
  inflight.set(cacheKey, req);
  return req;
};

// Forget every remembered curriculum answer (e.g. a lesson turned out to be gone: the lists are out of date)
export const clearCurriculumCache = () => { cache.clear(); inflight.clear(); };

const curriculumService = {
  clearCache: clearCurriculumCache,
  listBoards(opts) {
    const passedOpts = passOpts(opts);
    return cachedGet(`/api/curriculum/boards`, passedOpts);
  },
  listClasses(board = 'CBSE', opts) {
    return cachedGet(`/api/curriculum/classes`, { params: { board }, ...passOpts(opts) });
  },
  listSubjects(board = 'CBSE', opts) {
    const passedOpts = passOpts(opts);
    const params = { board, ...(passedOpts.params || {}) };
    return cachedGet(`/api/curriculum/subjects`, { ...passedOpts, params });
  },
  listChapters(board = 'CBSE', subject = 'Science', extraParams = {}, opts) {
    const passedOpts = passOpts(opts);
    return cachedGet(`/api/curriculum/chapters`, {
      ...passedOpts,
      params: { board, subject, ...extraParams, ...(passedOpts.params || {}) }
    });
  },
  getExamAvailableChapters(opts) {
    const passedOpts = passOpts(opts);
    return cachedGet(`/api/curriculum/exam-chapters`, { bypassCache: true, ...passedOpts });
  },
  toggleChapterPublishStatus(id, isPublished) {
    cache.clear();
    return api.patch(`/api/curriculum/chapters/${id}/publish`, { isPublished });
  },
  // Announced but not ready: listed with a "Coming soon" tag, closed for students
  toggleChapterComingSoon(id, comingSoon) {
    cache.clear();
    return api.patch(`/api/curriculum/chapters/${id}/coming-soon`, { comingSoon });
  },
  // Chapters an admin picked for the All Chapters "Young Explorers" space (any class)
  listYoungExplorers(board, subject, opts) {
    const passedOpts = passOpts(opts);
    return api.get('/api/curriculum/young-explorers', { params: { board, subject }, ...passedOpts });
  },
  // A class-free world's chapters (Gita): published ones, plus drafts for admins
  listWorldChapters(world, opts) {
    return api.get(`/api/curriculum/worlds/${world}/chapters`, passOpts(opts));
  },
  // One chapter by id, from any class or world
  getChapterById(id, opts) {
    return cachedGet(`/api/curriculum/chapters/by-id/${id}`, passOpts(opts));
  },
  // Chapters pinned to a home screen spot for every class, with this student's progress
  listHomePins(opts) {
    return api.get('/api/curriculum/home-pins', passOpts(opts));
  },
  updateChapterDisplay(id, data) {
    cache.clear();
    return api.patch(`/api/curriculum/chapters/${id}/display`, data);
  },
  listUnits(chapterId, opts) {
    const passedOpts = passOpts(opts);
    return cachedGet(`/api/curriculum/units`, { 
      ...passedOpts, 
      params: { chapterId, ...(passedOpts.params || {}) } 
    });
  },
  listModules(chapterId, opts) {
    const passedOpts = passOpts(opts);
    return cachedGet(`/api/curriculum/modules`, { 
      ...passedOpts, 
      params: { chapterId, ...(passedOpts.params || {}) } 
    });
  },
  // Several chapters' lesson ids in one request ({ chapterId: [lessonId, ...] }), for the Home cards' counts
  listChapterLessonIds(chapterIds, opts) {
    const ids = [...new Set((chapterIds || []).map(String))].sort();
    return cachedGet(`/api/curriculum/chapter-lessons`, { ...passOpts(opts), params: { chapterIds: ids.join(',') } });
  },
  listModulesByUnit(unitId, opts) {
    return cachedGet(`/api/curriculum/modules`, { params: { unitId }, ...passOpts(opts) });
  },
  // Students get light copies of PNG lesson pictures; the admin Content Editor passes { originalImages: true }
  async listItems(moduleId, opts) {
    const { originalImages = false, ...o } = passOpts(opts);
    const res = await cachedGet(`/api/curriculum/items`, { ...o, params: { moduleId, ...(o.params || {}) } });
    if (res?.data && Array.isArray(res.data)) {
      // Lessons with a board: fetch all the drawings it uses now, in one request, so each board draws straight away
      if (res.data.some((it) => it?.inputJson && JSON.stringify(it.inputJson).includes('"glyph"'))) {
        import('../components/Learn/blackboard/glyphEngine.js')
          .then((m) => m.ensureGlyphs(m.glyphNamesIn(res.data.map((it) => it.inputJson))))
          .catch(() => {});
      }
      return {
        ...res,
        data: (originalImages ? res.data : withLightImages(res.data)).filter(it => {
          const id = String(it.itemId || '');
          const txt = String(it.text || it.question || '');
          if (id.includes('.JM') || id.endsWith('.JM1') || txt.startsWith('You are here:')) return false;
          return true;
        })
      };
    }
    return res;
  },
  listCurriculumItems(moduleId, opts) {
    return this.listItems(moduleId, opts);
  },
  getModule(moduleId, opts) {
    return cachedGet(`/api/curriculum/module`, { params: { moduleId }, ...passOpts(opts) }).catch(() => {
      return { data: null };
    });
  },
  getRevisionCounts(chapterId, opts) {
    return cachedGet(`/api/curriculum/revision-counts`, { params: { chapterId }, ...passOpts(opts) });
  },
  updateUnit(unitId, data, opts) {
    // Clear cache when updating
    cache.clear();
    return api.put(`/api/curriculum/units/${unitId}`, data, passOpts(opts));
  },
  
  clearCache() {
    cache.clear();
  },
  
  // Settings API
  getSetting(key, opts) {
    return api.get(`/api/settings/${key}`, passOpts(opts));
  },
  updateSetting(data, opts) {
    return api.post(`/api/settings`, data, passOpts(opts));
  }
};

export default curriculumService;