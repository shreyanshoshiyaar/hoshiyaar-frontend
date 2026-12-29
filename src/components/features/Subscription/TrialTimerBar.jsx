import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccess, freeLessonsLeft } from '../../../context/AccessContext.jsx';
import { sstView } from './TrialBanner.jsx';

const TIMER_STATES = ['trial_not_started', 'trial_active', 'guest_limit', 'trial_ended'];

// Slim trial countdown with a "Go Pro" pill: a bar pinned above the Learn map, or a card
// above the NEXT button on the lesson complete page. Hidden for Pro holders and when the
// trial doesn't apply.
// world="sst": the SST world's own trial, and its button opens the SST Pass page
export default function TrialTimerBar({ variant = 'bar', className = '', world = 'science' }) {
  const navigate = useNavigate();
  const { access: liveAccess } = useAccess();
  const sst = world === 'sst';
  const access = sst ? sstView(liveAccess) : liveAccess;
  if (!access || !TIMER_STATES.includes(access.state)) return null;

  const ended = access.state === 'trial_ended';
  // No clock: the free trial is a number of free lessons (set in Admin → Payments)
  const leftN = freeLessonsLeft(access);
  const limitN = Math.max(1, Number(access.trialLessonLimit ?? access.lessonLimit) || 1);
  const urgent = !ended && leftN <= 1;
  const price = access?.plan?.amount ?? 99;
  const card = variant === 'card';
  // Share of the free lessons still left, drawn as a gold line along the bottom
  const share = Math.max(0.02, Math.min(1, leftN / limitN));

  return (
    <div
      className={`relative overflow-hidden ${card ? 'rounded-2xl border border-[#FCD34D]/50 shadow-[0_6px_16px_rgba(76,29,149,0.25)]' : 'border-b border-[#FCD34D]/40 shadow-[0_2px_10px_rgba(30,27,75,0.25)]'} bg-gradient-to-r from-[#3B0764] via-[#4C1D95] to-[#1E1B4B] ${urgent ? 'hy-bar-urgent' : ''} ${className}`}
      data-free-lessons-left={ended ? 0 : leftN}
      aria-label={ended ? 'Free trial ended' : `Free trial: ${leftN} free lessons left`}
    >
      <style>{`
        @keyframes hyBarTick{0%{transform:translateY(-40%);opacity:.25}100%{transform:none;opacity:1}}
        @keyframes hyHourglass{0%,70%{transform:rotate(0)}85%,100%{transform:rotate(180deg)}}
        @keyframes hyShine{0%,55%{transform:translateX(-120%) skewX(-20deg)}100%{transform:translateX(260%) skewX(-20deg)}}
        @keyframes hyGlow{0%,100%{box-shadow:inset 0 0 0 rgba(251,113,133,0)}50%{box-shadow:inset 0 0 18px rgba(251,113,133,.45)}}
        @keyframes hyBreathe{0%,100%{opacity:.25}50%{opacity:.55}}
        .hy-bar-tick{animation:hyBarTick .35s ease-out}
        .hy-hourglass{display:inline-block;animation:hyHourglass 2.4s ease-in-out infinite}
        .hy-shine{animation:hyShine 2.6s ease-in-out infinite}
        .hy-bar-urgent{animation:hyGlow 1.6s ease-in-out infinite}
        .hy-breathe{animation:hyBreathe 3s ease-in-out infinite}
        @media (prefers-reduced-motion:reduce){.hy-bar-tick,.hy-hourglass,.hy-shine,.hy-bar-urgent,.hy-breathe{animation:none}}
      `}</style>
      {/* soft gold glow behind the clock */}
      <span className="hy-breathe pointer-events-none absolute -left-6 top-1/2 -translate-y-1/2 w-28 h-16 rounded-full bg-[radial-gradient(closest-side,rgba(252,211,77,0.35),rgba(252,211,77,0))]" aria-hidden="true" />
      <div className={`relative flex items-center justify-between gap-2 ${card ? 'px-3 min-[380px]:px-3.5 py-3' : 'px-2.5 min-[380px]:px-3.5 py-2.5'}`}>
        <div className="flex items-center gap-1.5 min-[380px]:gap-2 min-w-0 overflow-hidden">
          <span className={`${card ? 'text-xl' : 'text-xl min-[380px]:text-2xl'} shrink-0`} aria-hidden="true">{ended ? '🔒' : '🎁'}</span>
          {ended ? (
            <p className="min-w-0 text-[14px] min-[380px]:text-[15px] font-black text-white leading-tight truncate">
              {sst ? 'SST free trial ended' : 'Free trial ended'} <span className="font-bold text-indigo-200">· played lessons stay open</span>
            </p>
          ) : (
            <p className="min-w-0 flex items-baseline gap-1.5 whitespace-nowrap">
              <span className={`${card ? 'hidden min-[380px]:inline' : ''} text-[11px] min-[380px]:text-[12px] font-black uppercase tracking-wider text-[#FCD34D]`}>{sst ? 'SST trial' : 'Free trial'}</span>
              <span className={`${card ? 'text-[15px] min-[380px]:text-[16px]' : 'text-[16px] min-[380px]:text-[17px]'} font-black tabular-nums ${urgent ? 'text-[#FDA4AF]' : 'text-white'}`}>
                {leftN} <span className="text-[0.8em] font-black text-indigo-200">{leftN === 1 ? 'free lesson left' : 'free lessons left'}</span>
              </span>
            </p>
          )}
        </div>
        <button
          onClick={() => navigate(sst ? '/sst-pro' : '/subscription')}
          className="relative overflow-hidden shrink-0 rounded-full bg-gradient-to-b from-[#FEF3C7] via-[#FCD34D] to-[#F59E0B] py-1.5 text-[12px] min-[380px]:text-[14px] font-black text-[#3B0764] shadow-[0_2px_0_0_#B45309,0_0_12px_rgba(252,211,77,0.45)] px-2.5 min-[380px]:px-3 active:translate-y-px active:shadow-none whitespace-nowrap cursor-pointer"
        >
          <span className="hy-shine pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/80 to-transparent" aria-hidden="true" />
          <span className="relative">{!card && <span className="hidden min-[380px]:inline">👑 </span>}{ended ? `Unlock ₹${price}` : sst ? `SST Pass ₹${price}` : `Go Pro ₹${price}`}</span>
        </button>
      </div>
      {/* how much of the trial is left */}
      {!ended && (
        <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10" aria-hidden="true">
          <div
            className={`h-full rounded-r-full transition-[width] duration-1000 ${urgent ? 'bg-gradient-to-r from-[#FB7185] to-[#FDA4AF]' : 'bg-gradient-to-r from-[#F59E0B] to-[#FDE68A]'}`}
            style={{ width: `${share * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
