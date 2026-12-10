import { useEffect, useMemo, useState } from 'react';
import { localizeItems, useLessonLang } from '../utils/lessonLanguage.js';
import curriculumService from '../services/curriculumService.js';
import api from '../services/apiClient.js';

// Items of lessons already opened in this session. Every question type is its own screen, so moving to the
// next question mounts a new page; starting from the items we already have keeps the "Loading adventure"
// screen from flashing between questions (they are still refreshed in the background).
const lastItems = new Map();
const MAX_REMEMBERED = 30;
const remember = (id, data) => {
  lastItems.delete(id);
  lastItems.set(id, data);
  if (lastItems.size > MAX_REMEMBERED) lastItems.delete(lastItems.keys().next().value);
};

// A load that fails on the phone (no network, timeout, server trouble) is retried by itself before the error
// screen shows; a lesson the server says is gone or locked is not retried.
const RETRY_DELAYS = [1500, 4000];
const retryable = (e) => {
  const status = e?.response?.status;
  return !status || status >= 500 || status === 408 || status === 429;
};
// Tells our server about a lesson that could not be loaded, so the reason can be found. Never fails.
const report = (moduleId, e, attempts) => {
  try {
    api.post('/api/auth/lesson-error', {
      moduleId: String(moduleId || ''),
      status: e?.response?.status || 0,
      code: e?.response?.data?.reason || e?.code || '',
      message: String(e?.message || e || '').slice(0, 300),
      attempts,
      path: window.location.pathname,
    }, { timeout: 10000 }).catch(() => {});
  } catch (_) {}
};

// `enabled: false` holds the fetch back, e.g. until the trial has let the lesson start
export function useModuleItems(moduleNumber, { enabled = true } = {}) {
  const key = String(moduleNumber || '');
  const [items, setItems] = useState(() => lastItems.get(key) || []);
  const [loading, setLoading] = useState(() => !lastItems.has(key));
  const [error, setError] = useState('');
  // Why it failed: { status, reason } (404 lesson_deleted / draft_chapter = the lesson is not there any more)
  const [errorInfo, setErrorInfo] = useState(null);

  const [refreshCount, setRefreshCount] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    let isMounted = true;
    const known = lastItems.get(key);
    if (known) {
      setItems(known);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(''); // Clear previous error
    setErrorInfo(null);
    const load = async () => {
      let lastErr = null;
      for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
        if (!isMounted) return;
        try {
          // A retry (or "Try Again") always asks the server again, never a remembered answer
          const res = await curriculumService.listItems(moduleNumber, attempt > 0 || refreshCount > 0 ? { bypassCache: true } : undefined);
          const data = res?.data || [];
          // Same content as what is already on screen: keep the same list so the page doesn't restart
          if (known && JSON.stringify(known) === JSON.stringify(data)) return;
          if (Array.isArray(data) && data.length) remember(key, data);
          if (isMounted) setItems(data);
          return;
        } catch (e) {
          lastErr = e;
          if (!retryable(e) || attempt === RETRY_DELAYS.length) break;
          await new Promise((r) => setTimeout(r, RETRY_DELAYS[attempt]));
        }
      }
      if (lastErr) {
        report(moduleNumber, lastErr, RETRY_DELAYS.length + 1);
        if (isMounted && !known) {
          setError(lastErr.message || 'Network error');
          setErrorInfo({ status: lastErr?.response?.status || 0, reason: lastErr?.response?.data?.reason || '' });
        }
      }
    };
    load().finally(() => { if (isMounted) setLoading(false); });
    return () => { isMounted = false; };
  }, [moduleNumber, key, refreshCount, enabled]);

  const retry = () => setRefreshCount(c => c + 1);

  // Chapters with a Hinglish version: the student's language picks the lines (English where a line has none)
  const lang = useLessonLang();
  const shown = useMemo(() => localizeItems(items, lang), [items, lang]);

  return { items: shown, loading, error, errorInfo, retry };
}
