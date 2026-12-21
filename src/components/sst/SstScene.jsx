import React, { useEffect, useRef } from 'react';
import { renderScene, stepKeys, hasScene } from './kits.js';

// One live drawing from the drawing kit. It redraws about 15 times a second so water and clouds move,
// and slides numbers from the old state to the new one over durationMs (STEP_KEYS and nested keys jump).
// With "reduce motion" on it draws once per change. If the drawing fails, the still picture is shown.

const FRAME_MS = 66;
const reduceMotion = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

const mix = (from, to, u) => {
  const out = { ...to };
  for (const k of Object.keys(to)) {
    // A value that wasn't set yet counts as 0 (as in the pack's prototype), so it slides in instead of jumping
    const a = from?.[k] == null ? 0 : from[k];
    const b = to[k];
    if (typeof a === 'number' && typeof b === 'number' && !stepKeys().includes(k)) out[k] = a + (b - a) * u;
  }
  return out;
};

export default function SstScene({ scene, state, view, cast, durationMs = 700, fallback = '', className = '', style, onError }) {
  const box = useRef(null);
  const shown = useRef(state || {});
  const tween = useRef(null);
  const t0 = useRef(performance.now());
  const failed = useRef(false);

  const ok = hasScene(scene);

  useEffect(() => {
    const to = state || {};
    tween.current = { from: shown.current, to, at: performance.now(), ms: Math.max(0, durationMs || 0) };
  }, [state, durationMs]);

  useEffect(() => {
    if (!ok) return undefined;
    failed.current = false;
    let timer = 0;
    let stopped = false;
    const still = reduceMotion();
    const draw = () => {
      if (stopped || !box.current) return;
      const tw = tween.current;
      let st = shown.current;
      let moving = false;
      if (tw) {
        const u = tw.ms ? Math.min(1, (performance.now() - tw.at) / tw.ms) : 1;
        const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
        st = u >= 1 ? tw.to : mix(tw.from, tw.to, eased);
        moving = u < 1;
        if (u >= 1) tween.current = null;
      }
      shown.current = st;
      const paint = () => { box.current.innerHTML = renderScene({ scene, state: shown.current, view, cast }, still ? 0 : (performance.now() - t0.current) / 1000); };
      try {
        try { paint(); } catch (e) {
          // Halfway between two values the drawing may have nothing to show (item 1 -> 2 passes "item 1.5"):
          // go straight to the new picture instead of freezing on the old one
          if (!moving) throw e;
          shown.current = tw.to; tween.current = null; moving = false;
          paint();
        }
      } catch (e) {
        if (!failed.current) { failed.current = true; onError?.(e); }
        stopped = true;
        return;
      }
      if (!still || moving || tween.current) timer = window.setTimeout(draw, FRAME_MS);
    };
    const onVis = () => {
      if (document.hidden) { window.clearTimeout(timer); } else { window.clearTimeout(timer); draw(); }
    };
    draw();
    document.addEventListener('visibilitychange', onVis);
    return () => { stopped = true; window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ok, scene, view, JSON.stringify(cast || []), state]);

  if (!ok) {
    return fallback ? <img src={fallback} alt="" className={`w-full h-full object-contain ${className}`} style={style} /> : null;
  }
  return <div ref={box} className={`sst-scene w-full h-full [&>svg]:w-full [&>svg]:h-full [&>svg]:block ${className}`} style={style} aria-hidden="true" />;
}

/** "x y w h" -> w / h, for the frame shape (never crop). */
export const viewRatio = (view) => {
  const p = String(view || '0 0 360 270').trim().split(/[\s,]+/).map(Number);
  return p[2] > 0 && p[3] > 0 ? p[2] / p[3] : 360 / 270;
};
