import { useEffect, useState } from 'react';
import curriculumService from '../services/curriculumService.js';
import { useAuth } from '../context/AuthContext.jsx';

// Whether the Gita and SST worlds are live for this learner, and their chapters. A world is live once at least one
// of its chapters is published (admins also see draft chapters, so they can preview it before launch). Until then
// the app looks exactly as before.
const WORLD_LIST = ['gita', 'sst'];
const cache = new Map(); // `${world}|${account}` -> { at, chapters }
const TTL = 5 * 60 * 1000;
const listeners = new Set();
// The bottom bar, side menu and dashboard all ask at the same moment: they share one request
const inflight = new Map();

const load = (world, who) => {
  const key = `${world}|${who}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return Promise.resolve(hit.chapters);
  if (!inflight.has(key)) inflight.set(key, fetchChapters(world, key).finally(() => inflight.delete(key)));
  return inflight.get(key);
};

const fetchChapters = async (world, key) => {
  const hit = cache.get(key);
  try {
    const res = await curriculumService.listWorldChapters(world);
    const chapters = Array.isArray(res?.data) ? res.data : [];
    cache.set(key, { at: Date.now(), chapters });
    listeners.forEach((fn) => fn());
    return chapters;
  } catch (_) {
    return hit?.chapters || [];
  }
};

export function useWorlds() {
  const { user } = useAuth();
  const who = user?._id ? `${user._id}:${user.role || ''}` : 'visitor';
  const read = () => Object.fromEntries(WORLD_LIST.map((w) => [w, cache.get(`${w}|${who}`)?.chapters || null]));
  const [chapters, setChapters] = useState(read);

  useEffect(() => {
    let alive = true;
    const sync = () => { if (alive) setChapters(read()); };
    listeners.add(sync);
    Promise.all(WORLD_LIST.map((w) => load(w, who))).then(sync);
    return () => { alive = false; listeners.delete(sync); };
  }, [who]); // eslint-disable-line react-hooks/exhaustive-deps

  const gita = chapters.gita || [];
  const sst = chapters.sst || [];
  return {
    gitaChapters: gita,
    gitaLive: Boolean(user?._id) && gita.length > 0,
    sstChapters: sst,
    sstLive: Boolean(user?._id) && sst.length > 0,
    loading: chapters.gita === null,
  };
}
