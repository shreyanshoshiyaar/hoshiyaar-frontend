import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clarityEvent } from '../../../utils/clarity.js';
import { funnelEvent } from '../../../utils/funnel.js';
import { askParentOnWhatsApp } from '../../../utils/askParent.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { getIntroVideoUrl, hasSeenIntro, isIntroOpen, INTRO_CLOSED_EVENT } from '../../../utils/onboardingVideo.js';
import { GitaOfferModal, gitaFreeLeft } from '../../worlds/GitaOffer.jsx';

// The offer runs while Admin → Payments has an end time in the future
export const offerEndsAtMs = (access) => {
  const t = access?.plan?.offerEndsAt ? new Date(access.plan.offerEndsAt).getTime() : 0;
  return Number.isFinite(t) ? t : 0;
};

export const offerRunning = (access, now = Date.now()) => {
  if (!access || access.state === 'pass' || access.state === 'open') return false;
  const ends = offerEndsAtMs(access);
  return Boolean(ends && ends > now);
};

// How often: Science and SST once a day; Gita every 15 minutes, counted from when the student last closed it.
// Each world keeps its own clock, so the pop-ups never stack.
const LAST_KEY = { science: 'hy_pro_offer_last', gita: 'hy_gita_offer_last', sst: 'hy_sst_offer_last' };
const GITA_EVERY_MS = 15 * 60 * 1000;
const lastShown = (world) => { try { return Number(localStorage.getItem(LAST_KEY[world])) || 0; } catch (_) { return 0; } };
const markNow = (world) => { try { localStorage.setItem(LAST_KEY[world], String(Date.now())); } catch (_) {} };
const unmark = (world, prev) => { try { if (prev) localStorage.setItem(LAST_KEY[world], String(prev)); else localStorage.removeItem(LAST_KEY[world]); } catch (_) {} };
// Another pop-up is open (language choice, sign-up...): the offer waits, so two never stack
const otherDialogOpen = () => {
  try { return Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"]')).some((el) => !el.closest('[data-offer-popup]') && el.getClientRects().length > 0); } catch (_) { return false; }
};
const dayOf = (ms) => new Date(ms).toDateString();
const due = (world) => {
  const last = lastShown(world);
  if (world === 'gita') return Date.now() - last >= GITA_EVERY_MS;
  return !last || dayOf(last) !== dayOf(Date.now());
};

// Science: any learner without Pro (the offer end date no longer matters). SST: no SST Pass yet.
const scienceDue = (access) => Boolean(access && access.state !== 'pass' && access.state !== 'open' && !access.hasPass);
const sstDue = (access) => Boolean(access?.sst && !access.sst.hasPass);

/**
 * The pop-up of the world the learner is in (Home follows the world picked last):
 *   science  Science Pro, once a day, for learners without Pro
 *   sst      the SST Pass, once a day, for learners without it
 *   gita     Gita, every 15 minutes, while the learner has free Gita lessons
 * Never shown over the onboarding video.
 */
export function ProOfferHost({ active, access, world = 'science' }) {
  const [open, setOpen] = useState(false);
  const prevMark = useRef(0);
  const gita = world === 'gita';
  const running = gita ? Boolean(access?.gita && gitaFreeLeft(access.gita)) : world === 'sst' ? sstDue(access) : scienceDue(access);
  const { user } = useAuth();
  const userId = user?._id ? String(user._id) : '';

  useEffect(() => {
    if (!active || !running || open) return;
    let timer = null;
    let stopped = false;
    // The onboarding video comes first: wait while it plays, or while it is still due to open
    const videoFirst = async () => {
      if (isIntroOpen()) return true;
      if (!userId || hasSeenIntro(userId)) return false;
      const url = await getIntroVideoUrl().catch(() => '');
      return Boolean(url) && !hasSeenIntro(userId);
    };
    const check = async () => {
      if (timer || stopped || document.visibilityState === 'hidden') return;
      if (!due(world)) return;
      if (await videoFirst()) return;
      if (timer || stopped || otherDialogOpen()) return;
      // A short wait, so a pop-up the page opens on arrival (language choice) comes first
      timer = setTimeout(() => {
        timer = null;
        if (stopped || isIntroOpen() || otherDialogOpen()) return;
        prevMark.current = lastShown(world);
        markNow(world);
        setOpen(true);
      }, 2500);
    };
    const afterVideo = () => setTimeout(check, 1500);
    check();
    const id = setInterval(check, 20 * 1000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener(INTRO_CLOSED_EVENT, afterVideo);
    return () => {
      stopped = true;
      clearInterval(id);
      if (timer) clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener(INTRO_CLOSED_EVENT, afterVideo);
    };
  }, [active, running, open, userId, world]);

  // Moving to another world closes the pop-up of the one left behind
  useEffect(() => { setOpen(false); }, [world]);

  // Another pop-up opened on top: step aside, and come back once it is closed (not counted as shown)
  useEffect(() => {
    if (!open) return;
    const id = setInterval(() => {
      if (otherDialogOpen()) { unmark(world, prevMark.current); setOpen(false); }
    }, 400);
    return () => clearInterval(id);
  }, [open, world]);

  const close = () => { markNow(world); setOpen(false); };
  if (gita) return <GitaOfferModal isOpen={open && active} onClose={close} access={access} />;
  if (world === 'sst') return <SstOfferModal isOpen={open && active} onClose={close} access={access} />;
  return <ProOfferModal isOpen={open && active} onClose={close} access={access} />;
}

// Drawn crown (no emoji)
const Crown = ({ className = '' }) => (
  <svg viewBox="0 0 64 48" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="hyCrownG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#FEF3C7" />
        <stop offset="45%" stopColor="#FCD34D" />
        <stop offset="100%" stopColor="#D97706" />
      </linearGradient>
    </defs>
    <path d="M6 16 L19 27 L32 6 L45 27 L58 16 L53 40 H11 Z" fill="url(#hyCrownG)" stroke="#B45309" strokeWidth="2" strokeLinejoin="round" />
    <rect x="10" y="39" width="44" height="6" rx="2" fill="#D97706" />
    <circle cx="32" cy="6" r="3.5" fill="#FEF3C7" /><circle cx="6" cy="16" r="3" fill="#FEF3C7" /><circle cx="58" cy="16" r="3" fill="#FEF3C7" />
    <circle cx="32" cy="29" r="4" fill="#A855F7" stroke="#FEF3C7" strokeWidth="1.5" />
    <circle cx="20" cy="33" r="2.6" fill="#F43F5E" /><circle cx="44" cy="33" r="2.6" fill="#22C55E" />
  </svg>
);

const Tick = () => (
  <span className="w-[18px] h-[18px] shrink-0 rounded-full bg-[#22C55E] flex items-center justify-center" aria-hidden="true">
    <svg viewBox="0 0 12 12" className="w-2.5 h-2.5"><path d="M2.5 6.2 5 8.5 9.5 3.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </span>
);

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" aria-hidden="true">
    <path fill="#fff" d="M12 2.2a9.8 9.8 0 0 0-8.4 14.8L2.3 21.7l4.8-1.3A9.8 9.8 0 1 0 12 2.2Zm0 17.8a8 8 0 0 1-4.1-1.1l-.3-.2-2.9.8.8-2.8-.2-.3A8 8 0 1 1 12 20Zm4.4-6c-.2-.1-1.4-.7-1.7-.8-.2-.1-.4-.1-.5.1l-.8.9c-.1.2-.3.2-.5.1a6.6 6.6 0 0 1-3.3-2.9c-.2-.4.3-.4.8-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.5-.4h-.5a.9.9 0 0 0-.6.3 2.7 2.7 0 0 0-.9 2c0 1.2.9 2.4 1 2.5.1.2 1.8 2.7 4.3 3.8 1.6.7 2.2.7 3 .6.5-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1l-.7-.5Z"/>
  </svg>
);

const THEME = {
  science: {
    frame: 'from-[#FDE68A] via-[#F59E0B] to-[#B45309]', glow: 'shadow-[0_24px_70px_rgba(245,158,11,0.35)]',
    body: 'from-[#3B0764] via-[#4C1D95] to-[#1E1B4B]', soft: 'text-indigo-200', blobA: 'bg-[#F59E0B]/25', blobB: 'bg-[#A855F7]/30',
    product: 'HoshiYaar Pro', what: 'every Science chapter', subject: 'Science', path: '/subscription?offer=1',
    seen: 'paywall_seen_v2', ask: 'ask_parent_tap',
  },
  sst: {
    frame: 'from-[#A5F3FC] via-[#22D3EE] to-[#0E7490]', glow: 'shadow-[0_24px_70px_rgba(34,211,238,0.3)]',
    body: 'from-[#06303A] via-[#0E4B5A] to-[#13697D]', soft: 'text-cyan-100', blobA: 'bg-[#FCD34D]/20', blobB: 'bg-[#22D3EE]/25',
    product: 'SST Pass', what: 'every SST chapter', subject: 'SST', path: '/sst-pro',
    seen: 'sst_paywall_seen_v2', ask: 'sst_ask_parent_tap',
  },
};

/**
 * The once-a-day pop-up for Science Pro or the SST Pass, written for the parent: why it helps (the unit test),
 * the price and how long it lasts (Admin → Payments), a way to unlock, and "Ask Mumma/Papa" on WhatsApp.
 */
function ParentOffer({ world, isOpen, onClose, access }) {
  const navigate = useNavigate();
  const [leaving, setLeaving] = useState(false);
  const T = THEME[world];
  const sst = world === 'sst';

  useEffect(() => {
    if (!isOpen) return;
    setLeaving(false);
    clarityEvent('paywall_seen');
    funnelEvent(T.seen);
  }, [isOpen]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isOpen) return null;

  const price = Number(sst ? access?.sst?.price : access?.plan?.amount) || 99;
  const was = Number(sst ? access?.sst?.originalPrice : access?.plan?.discountedFrom) || 0;
  const days = Number(sst ? access?.sst?.durationDays : access?.plan?.durationDays) || 180;
  const months = Math.max(1, Math.round(days / 30));
  // Exam Pass: the pass ends on a set date (Admin → Payments), so say "till 31 Mar" and not "N months"
  const until = (sst ? access?.sst?.passUntil : access?.plan?.passUntil) || null;
  const untilText = until ? `till ${new Date(until).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}` : '';
  const lessonsDone = sst
    ? (Number(access?.sst?.trialLessonsUsed) || (access?.sst?.playedModuleIds || []).length || 0)
    : (Number(access?.lessonsUsed) || 0);

  const close = () => {
    if (leaving) return;
    setLeaving(true);
    setTimeout(() => onClose?.(), 260);
  };
  const unlock = () => { onClose?.(); navigate(T.path); };
  const ask = () => {
    funnelEvent(T.ask);
    askParentOnWhatsApp({ world, lessonsDone, price, months, until: until || '' });
  };

  return (
    <div
      onClick={close}
      className={`fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 select-none transition-opacity duration-300 ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      <style>{`@keyframes offerPop{0%{transform:scale(.8) translateY(20px);opacity:0}60%{transform:scale(1.03)}100%{transform:scale(1) translateY(0);opacity:1}}`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={`${T.product} for your unit test`}
        data-offer-popup={world}
        className={`relative w-full max-w-[340px] rounded-[30px] p-[2.5px] bg-gradient-to-br ${T.frame} ${T.glow} transition-all duration-300 ${leaving ? 'scale-90 opacity-0' : 'animate-[offerPop_0.5s_ease-out]'}`}
      >
        <div className={`relative overflow-hidden rounded-[28px] bg-gradient-to-b ${T.body} px-5 pt-6 pb-4 text-center text-white`}>
          <span className={`pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full ${T.blobA} blur-3xl`} aria-hidden="true" />
          <span className={`pointer-events-none absolute -bottom-12 -left-10 w-44 h-44 rounded-full ${T.blobB} blur-3xl`} aria-hidden="true" />

          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 flex items-center justify-center text-sm font-bold cursor-pointer"
          >
            ✕
          </button>

          <div className="relative">
            <Crown className="mx-auto w-12 h-9 drop-shadow-[0_4px_10px_rgba(245,158,11,0.5)]" />
            <h3 className="mt-2 text-[23px] font-black leading-[1.15]">
              Unit test coming?
              <span className="block bg-gradient-to-r from-[#FDE68A] to-[#F59E0B] bg-clip-text text-transparent">Revise the chapter yourself.</span>
            </h3>

            {/* Price and how long it lasts, from Admin → Payments */}
            <div className="mt-3 flex items-end justify-center gap-2.5">
              <span className="text-[44px] font-black leading-none bg-gradient-to-b from-[#FEF3C7] to-[#FBBF24] bg-clip-text text-transparent">₹{price}</span>
              {was > price && <span className="mb-1.5 text-[18px] font-bold leading-none text-white/55 line-through decoration-[#F87171] decoration-[2.5px]">₹{was}</span>}
            </div>
            <p className={`mt-1 text-[13px] font-bold ${T.soft}`}>{T.product} · {untilText || `${months} months`} · all {T.subject} chapters</p>

            <div className="mt-3 mx-auto w-fit flex flex-col gap-1.5 text-left">
              <span className="flex items-center gap-2 text-[13px] font-bold text-white/90"><Tick />Every lesson, as many times as you like</span>
              <span className="flex items-center gap-2 text-[13px] font-bold text-white/90"><Tick />Story, board and practice questions</span>
              <span className="flex items-center gap-2 text-[13px] font-bold text-white/90"><Tick />One-time payment, no auto-renewal</span>
            </div>

            <button
              type="button"
              onClick={ask}
              data-ask-parent
              className="mt-4 w-full h-[52px] rounded-full bg-[#22C55E] text-white text-[17px] font-black shadow-[0_5px_0_0_#15803D,0_12px_24px_rgba(34,197,94,0.35)] active:translate-y-[3px] active:shadow-[0_2px_0_0_#15803D] transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <WhatsAppIcon />Ask Mumma/Papa
            </button>
            <button
              type="button"
              onClick={unlock}
              className="mt-2.5 w-full h-[48px] rounded-full bg-gradient-to-b from-[#FCD34D] to-[#F59E0B] text-[#3B0764] text-[16px] font-black shadow-[0_4px_0_0_#B45309] active:translate-y-[3px] active:shadow-[0_1px_0_0_#B45309] transition-all cursor-pointer"
            >
              Unlock {T.subject} for ₹{price}
            </button>
            <button type="button" onClick={close} className={`mt-2.5 text-[13px] font-semibold ${T.soft} opacity-80 cursor-pointer`}>
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProOfferModal(props) { return <ParentOffer world="science" {...props} />; }
export function SstOfferModal(props) { return <ParentOffer world="sst" {...props} />; }
