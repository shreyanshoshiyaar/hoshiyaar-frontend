import { useEffect, useState } from 'react';
import examService from '../services/examService.js';
import { useAuth } from '../context/AuthContext.jsx';

// Whether Exam mode shows for this learner (Home card, Exam tab) and their last exam (for the Home card).
// While Exam mode is being tested only admins see it (server setting exam_mode.audience).
const cache = new Map(); // account -> { at, data }
const TTL = 2 * 60 * 1000;
const listeners = new Set();

// The bottom bar, side menu and dashboard all ask at the same moment: they share one request
const inflight = new Map();

const load = (who, force = false) => {
  const hit = cache.get(who);
  if (!force && hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.data);
  if (force || !inflight.has(who)) inflight.set(who, fetchStatus(who).finally(() => inflight.delete(who)));
  return inflight.get(who);
};

const fetchStatus = async (who) => {
  const hit = cache.get(who);
  try {
    const data = await examService.status();
    cache.set(who, { at: Date.now(), data });
    listeners.forEach((fn) => fn());
    return data;
  } catch (_) {
    return hit?.data || { visible: false };
  }
};

// After an exam: the Home card shows the new score
export const refreshExamStatus = () => { cache.clear(); listeners.forEach((fn) => fn(true)); };

export function useExamMode() {
  const { user } = useAuth();
  const who = user?._id ? `${user._id}:${user.role || ''}` : '';
  const [data, setData] = useState(() => (who && cache.get(who)?.data) || { visible: false });

  useEffect(() => {
    if (!who) { setData({ visible: false }); return undefined; }
    let alive = true;
    const sync = (force) => {
      if (!alive) return;
      if (force) load(who, true).then((d) => { if (alive) setData(d); });
      else setData(cache.get(who)?.data || { visible: false });
    };
    listeners.add(sync);
    load(who).then((d) => { if (alive) setData(d); });
    return () => { alive = false; listeners.delete(sync); };
  }, [who]);

  return { visible: Boolean(data?.visible), tabSubjects: data?.tabSubjects || ['Science'], last: data?.last || null };
}
