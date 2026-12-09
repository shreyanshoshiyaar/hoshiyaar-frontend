import axios from 'axios';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { getApiBase } from './apiBase';

// "Check for updates" (More page).
// Android app: the code ships inside the app, so an update comes from the Play Store. We read the installed version and
// the server's minimum version (min_android_version); the Play Store page then shows the Update button if there is one.
// Website: a new release changes the main script's file name (/assets/index-<hash>.js), so the page that is open is
// compared with the one on the server now; a different one means a newer version is out.

export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.hoshiyaarlearning.app';

export const isAndroidApp = () => Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';

/** The installed Android app's version ({ version: '4.13.70', build: 470 }), or null on the website */
export const installedAppVersion = async () => {
  if (!isAndroidApp()) return null;
  const info = await App.getInfo();
  return { version: info.version, build: parseInt(info.build, 10) || 0 };
};

const mainScriptOf = (html) => {
  const m = String(html).match(/<script[^>]*\bsrc="([^"]*\/assets\/[^"]+\.js)"/);
  return m ? m[1] : '';
};

const loadedMainScript = () => {
  const s = [...document.querySelectorAll('script[src]')].map((x) => x.getAttribute('src') || '').find((src) => /\/assets\/[^/]+\.js$/.test(src));
  return s || '';
};

/**
 * Android: { platform: 'android', installed, mustUpdate } (mustUpdate: older than the minimum the server asks for).
 * Website: { platform: 'web', newer } (newer: a newer release is on the server than the page that is open).
 * Throws when it cannot reach the server.
 */
export const checkForUpdate = async () => {
  if (isAndroidApp()) {
    const installed = await installedAppVersion();
    const r = await axios.get(`${getApiBase()}/api/settings/min_android_version`, { timeout: 10000 });
    const min = parseInt(r.data?.value, 10) || 0;
    return { platform: 'android', installed, mustUpdate: Boolean(min && installed.build < min) };
  }
  const now = loadedMainScript();
  const res = await fetch(`/?update-check=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const latest = mainScriptOf(await res.text());
  // In development there is no /assets/ script: nothing to compare, so it counts as up to date
  return { platform: 'web', newer: Boolean(now && latest && latest !== now) };
};

export const openPlayStore = () => {
  window.open(PLAY_STORE_URL, '_blank', 'noopener');
};
