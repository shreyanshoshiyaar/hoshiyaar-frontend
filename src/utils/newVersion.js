// Website only: after a new release, an open tab reloads onto it instead of showing old screens.
// It checks /version.json (never cached) when the tab comes back into view and every 5 minutes. When the id differs
// from this build's, it reloads at once on a safe screen, or waits until the student leaves a lesson / payment.
import { Capacitor } from '@capacitor/core';

/* global __BUILD_ID__ */
const BUILD = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';
const BUSY = /^\/(learn\/module\/|learn\/(story|blackboard|board)\/|lesson-complete|review-round|revision|exam\/flow|exam\/[^/]+$)/;
let pending = false;

const busyNow = () => BUSY.test(window.location.pathname) || Boolean(document.querySelector('[data-hy-busy], .razorpay-container, iframe[src*="razorpay"]'));
const reload = () => { try { sessionStorage.setItem('hy_new_version_reload', String(Date.now())); } catch { /* ignore */ } window.location.reload(); };

const check = async () => {
  if (pending) return;
  try {
    const r = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return;
    const { id } = await r.json();
    if (!id || String(id) === String(BUILD)) return;
    // Never twice in a minute (in case a CDN still serves the old page for a moment)
    const last = Number(sessionStorage.getItem('hy_new_version_reload') || 0);
    if (Date.now() - last < 60000) return;
    if (busyNow()) pending = true; else reload();
  } catch { /* offline: try later */ }
};

/** Call on every screen change: a release waiting for the student to leave a lesson is loaded now */
export const onScreenChange = () => { if (pending && !busyNow()) reload(); };

export const startNewVersionWatch = () => {
  if (BUILD === 'dev' || Capacitor.isNativePlatform()) return; // the app's screens come with the APK
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  setInterval(check, 5 * 60 * 1000);
  setTimeout(check, 15000);
};
