import { clarityEvent } from './clarity.js';

// One funnel event to Clarity and Meta. Meta: the phone SDK in the app (NativeFB.logCustom, app 4.13.77+),
// else the website pixel. Never throws; never sends anything about the learner.
export const funnelEvent = (name) => {
  clarityEvent(name);
  try {
    if (typeof window === 'undefined') return;
    if (typeof window.NativeFB?.logCustom === 'function') window.NativeFB.logCustom(String(name));
    else if (typeof window.fbq === 'function') window.fbq('trackCustom', String(name));
  } catch (_) { /* analytics must never break the app */ }
};
