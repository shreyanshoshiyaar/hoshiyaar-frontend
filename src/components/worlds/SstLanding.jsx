import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWorlds } from '../../hooks/useWorlds.js';
import { setLastWorld, getLastLesson } from '../../utils/world.js';
import { contentClass } from '../../utils/classLevel.js';
import { useAccess } from '../../context/AccessContext.jsx';
import PaywallModal from '../features/Subscription/PaywallModal.jsx';
import TrialBanner from '../features/Subscription/TrialBanner.jsx';
import { useHomeArt } from '../../hooks/useHomeArt.js';
import { BUILT_IN } from './homeArtBuiltIn.js';

// "Class 6" / "6" -> "6"; class 1-5 students see class 6 content.
const classNumber = (v) => String(contentClass(String(v ?? '').trim()) ?? '').replace(/\D/g, '');

// The SST (Social Science) world's landing: a hero in the SST look (sky, mountains, green land), then the chapters
// of the learner's class. Admins see every class's chapters, drafts included (marked), so they can try them first.
const FONT = "-apple-system, BlinkMacSystemFont, 'SF Pro Display', 'Inter', 'Segoe UI', sans-serif";
const SHADOW = '0 2px 10px rgba(14,75,90,0.55), 0 1px 2px rgba(0,0,0,0.35)';
const shortTitle = (t) => String(t || '').replace(/^\s*chapter\s*\d+\s*[:.\-–]\s*/i, '').trim();
const numberOf = (t, i) => (String(t || '').match(/chapter\s*(\d+)/i) || [])[1] || String(i + 1);

// Sky to green land, with two mountains (drawn, so no picture is needed)
export const SstHeroArt = ({ className = '' }) => (
  <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="sstSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#58B4F0" /><stop offset="1" stopColor="#D3EEFB" /></linearGradient>
    </defs>
    <rect width="400" height="250" fill="url(#sstSky)" />
    <circle cx="335" cy="52" r="22" fill="#FFD84D" stroke="#2E1F0A" strokeWidth="2.5" />
    <path d="M150 200 L245 62 L340 200 Z" fill="#8D97AE" stroke="#2E1F0A" strokeWidth="3" strokeLinejoin="round" />
    <path d="M245 62 L340 200 L262 200 Z" fill="#6D7791" />
    <path d="M222 96 L245 62 L268 96 L256 90 L245 100 L234 90 Z" fill="#fff" stroke="#2E1F0A" strokeWidth="2" strokeLinejoin="round" />
    <path d="M250 200 L318 104 L396 200 Z" fill="#8D97AE" stroke="#2E1F0A" strokeWidth="3" strokeLinejoin="round" />
    <path d="M0 196 C80 180 160 210 240 194 C300 182 360 196 400 188 L400 250 L0 250 Z" fill="#7BB25A" stroke="#2E1F0A" strokeWidth="3" />
    <path d="M0 222 C90 210 190 236 280 222 C330 214 370 224 400 218 L400 250 L0 250 Z" fill="#9CC978" />
    <path d="M300 250 C296 236 312 226 306 212 C302 204 312 198 318 194" fill="none" stroke="#3A9BE6" strokeWidth="7" strokeLinecap="round" />
  </svg>
);

export default function SstLanding({ isMobile = true }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { sstChapters, loading } = useWorlds();
  const isAdmin = user?.role === 'admin';
  const myClass = classNumber(user?.classLevel || '');
  const { access, refresh } = useAccess();
  const [buying, setBuying] = useState(false);
  const homeArt = useHomeArt();
  // The SST picture (the Home card's; Admin → Home Pictures can replace it), the drawing if it fails to load
  const heroSrc = homeArt?.sst || BUILT_IN.sst;
  const [heroBroken, setHeroBroken] = useState(false);
  const sst = access?.sst || null;
  // Bought (admins and a switched-off paywall see everything open, but have not bought it)
  const passEnd = sst?.passExpiresAt && new Date(sst.passExpiresAt) > new Date() ? new Date(sst.passExpiresAt) : null;
  const showPass = Boolean(sst) && !isAdmin && access?.state !== 'open';

  useEffect(() => { setLastWorld('sst', user); }, [user?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Class menu (like Science): every class that has SST chapters, plus the learner's own; their class first picked
  const [pickedClass, setPickedClass] = useState(null);
  const classes = [...new Set([...(sstChapters || []).map((c) => classNumber(c.classLevel || '')).filter(Boolean), ...(myClass ? [myClass] : [])])]
    .sort((a, b) => Number(a) - Number(b));
  const shownClass = pickedClass || myClass || classes[0] || null;
  const chapters = (sstChapters || []).filter((c) => !shownClass || classNumber(c.classLevel || '') === shownClass);
  const open = (ch) => navigate(`/learn?chapterId=${encodeURIComponent(ch._id)}&world=sst`);
  const last = getLastLesson(user);
  const resume = last?.world === 'sst' ? last : null;
  // Announced but not ready: listed with a Coming soon tag; only admins can open it
  const soon = (ch) => Boolean(ch?.comingSoon) || !(Number(ch?.lessons) > 0);
  // Chapters ready to play come first, then the coming-soon ones (each group keeps chapter order)
  const ordered = [...chapters.filter((c) => !soon(c)), ...chapters.filter((c) => soon(c))];
  const heroAction = () => {
    const first = chapters.find((c) => !soon(c));
    if (resume) navigate(resume.url);
    else if (first) open(first);
  };

  return (
    <div
      data-sst-landing
      className={`w-full select-none ${isMobile ? 'flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain no-scrollbar' : 'h-full overflow-y-auto px-6 py-4'}`}
      style={{ fontFamily: FONT, background: 'linear-gradient(180deg, #6FB9E6 0%, #BFE6F7 30%, #FFE9B8 70%, #CBE3A0 100%)', ...(isMobile ? { paddingBottom: 'calc(96px + env(safe-area-inset-bottom, 0px))' } : {}) }}
    >
      <div className={isMobile ? 'px-4 pt-3' : 'max-w-4xl mx-auto pb-10'}>
        <button type="button" onClick={() => navigate('/home')} className="inline-flex items-center gap-0.5 py-1 text-[15px] font-semibold text-[#0E4B5A] cursor-pointer active:opacity-60">
          <span aria-hidden="true" className="text-[22px] leading-none -mt-0.5">‹</span> Home
        </button>

        {/* Hero */}
        <div className={`relative mt-2 overflow-hidden rounded-[20px] ring-[3px] ring-[#2E1F0A] shadow-[0_18px_40px_-14px_rgba(14,75,90,0.55)] ${isMobile ? 'aspect-[1.586/1]' : 'aspect-[2.6/1]'}`}>
          {heroSrc && !heroBroken ? (
            <>
              <img src={heroSrc} alt="" onError={() => setHeroBroken(true)} className="absolute inset-0 w-full h-full object-cover" data-sst-hero-img />
              <span className="absolute inset-0" aria-hidden="true" style={{ background: 'linear-gradient(160deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 46%), linear-gradient(to top, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0) 32%)' }} />
            </>
          ) : <SstHeroArt className="absolute inset-0 w-full h-full" />}
          <div className={`absolute text-white ${isMobile ? 'left-5 top-4 max-w-[58%]' : 'left-8 top-7 max-w-[50%]'}`}>
            <p className={`${isMobile ? 'text-[10.5px]' : 'text-[12px]'} font-bold uppercase tracking-[0.22em] text-white`} style={{ textShadow: SHADOW }}>SST world</p>
            <h1 className={`mt-1 ${isMobile ? 'text-[25px]' : 'text-[38px]'} font-black uppercase leading-[0.95] tracking-[0.02em]`} style={{ textShadow: SHADOW, fontFamily: "var(--f-display, 'Fredoka', sans-serif)" }}>Social<br />Science</h1>
            {!isMobile && <p className="mt-3 text-[15px] font-semibold text-white leading-snug" style={{ textShadow: SHADOW }}>Mountains, rivers, maps and people: the world around you, as stories.</p>}
          </div>
          {chapters.length > 0 && (
            <button
              type="button"
              onClick={heroAction}
              className={`absolute ${isMobile ? 'left-4 bottom-4' : 'left-8 bottom-7'} inline-flex items-center gap-2 rounded-[14px] bg-[#E8552D] pl-4 pr-3 py-2 text-[15px] font-bold text-white shadow-[0_4px_0_0_#A93413] active:translate-y-[2px] active:shadow-[0_2px_0_0_#A93413] cursor-pointer`}
            >
              {resume ? 'Continue' : 'Start'} <span aria-hidden="true">›</span>
            </button>
          )}
        </div>

        {/* SST Pass: the first lessons are free, one pass opens every SST chapter */}
        {/* SST free trial or SST Pass: the same countdown card as Science (Admin → Payments → SST world) */}
        {chapters.length > 0 && (!sst || sst.trialState !== 'off' || passEnd || isAdmin) && (
          <div className="mt-4"><TrialBanner world="sst" /></div>
        )}
        {showPass && chapters.length > 0 && sst?.trialState === 'off' && (
          passEnd ? (
            <div data-sst-pass="active" className="mt-4 flex items-center gap-3 rounded-[18px] bg-[#E9FBEF] px-4 py-3 ring-2 ring-[#2DBE5C]">
              <span className="w-10 h-10 shrink-0 rounded-full bg-[#2DBE5C] text-white flex items-center justify-center text-[20px] font-black" aria-hidden="true">✓</span>
              <span className="min-w-0">
                <span className="block text-[15px] font-black text-[#14532D]">SST Pass active</span>
                <span className="block text-[13px] font-semibold text-[#166534]">Every SST lesson is open till {passEnd.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </span>
            </div>
          ) : (
            <div data-sst-pass="offer" className="mt-4 rounded-[18px] bg-gradient-to-br from-[#06303A] via-[#0E4B5A] to-[#13697D] px-4 py-4 ring-2 ring-[#2E1F0A] shadow-[0_4px_0_0_rgba(46,31,10,0.8)]">
              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#F6CB1C]">SST Pass</p>
              <p className="mt-1 text-[17px] font-black text-white leading-snug">
                {Number(sst.freeLessons) > 0 ? `Your first ${sst.freeLessons} lessons are free. ` : ''}Unlock every SST chapter for 6 months.
              </p>
              <button
                type="button"
                data-sst-pass-buy
                onClick={() => setBuying(true)}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 rounded-[14px] bg-[#FFE14D] py-3 text-[16px] font-black text-[#2E1F0A] ring-2 ring-[#2E1F0A] shadow-[0_4px_0_0_#2E1F0A] active:translate-y-[2px] active:shadow-[0_2px_0_0_#2E1F0A] cursor-pointer"
              >
                Unlock SST Pass{Number(sst.originalPrice) > Number(sst.price) && <s className="font-bold opacity-60">₹{sst.originalPrice}</s>} ₹{sst.price ?? 99}
              </button>
            </div>
          )
        )}

        {/* Chapters */}
        <h2 className="mt-6 mb-2 px-1 text-[20px] font-black text-[#0E4B5A]" style={{ fontFamily: "var(--f-display, 'Fredoka', sans-serif)" }}>
          {shownClass ? `Class ${shownClass} chapters` : 'Chapters'}
        </h2>
        {classes.length > 0 && (
          <div className="mb-3 -mx-1 px-1 flex gap-2 overflow-x-auto no-scrollbar" role="tablist" aria-label="Class" data-sst-classes>
            {classes.map((k) => {
              const on = k === shownClass;
              return (
                <button key={k} type="button" role="tab" aria-selected={on} data-sst-class={k} onClick={() => setPickedClass(k)}
                  className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-[14.5px] font-black ring-2 cursor-pointer transition-colors ${on
                    ? 'bg-[#0E4B5A] text-white ring-[#0E4B5A]'
                    : 'bg-white/90 text-[#0E4B5A] ring-[#0E4B5A]/25 active:bg-white'}`}>
                  Class {k}
                  {k === myClass && <span className={`rounded-full px-1.5 py-px text-[10px] font-black uppercase tracking-wide ${on ? 'bg-[#F6CB1C] text-[#2b2200]' : 'bg-[#E2F1F5] text-[#0E4B5A]'}`}>Yours</span>}
                </button>
              );
            })}
          </div>
        )}
        {loading && !chapters.length ? (
          <p className="px-1 text-[14px] text-[#14213D]/70">Loading…</p>
        ) : !chapters.length ? (
          <div className="rounded-[18px] bg-white/90 px-4 py-5 text-[15px] font-semibold text-[#14213D]">
            {shownClass && shownClass !== myClass ? `Social Science for Class ${shownClass} is coming soon.` : 'Social Science for your class is coming soon.'}
          </div>
        ) : (
          <div className={isMobile ? 'flex flex-col gap-3' : 'grid grid-cols-2 gap-4'}>
            {ordered.map((ch, i) => {
              const later = soon(ch);
              const closed = later && !isAdmin;
              return (
              <button
                key={ch._id}
                type="button"
                data-sst-chapter={ch._id}
                data-sst-coming-soon={later ? 'true' : undefined}
                disabled={closed}
                aria-disabled={closed || undefined}
                onClick={() => { if (!closed) open(ch); }}
                className={`w-full flex items-center gap-3.5 rounded-[18px] px-4 py-3.5 text-left ${closed
                  ? 'bg-white/60 cursor-default border-2 border-dashed border-[#2E1F0A]/30'
                  : 'bg-white cursor-pointer ring-2 ring-[#2E1F0A]/80 shadow-[0_4px_0_0_rgba(46,31,10,0.8)] active:translate-y-[2px] active:shadow-[0_2px_0_0_rgba(46,31,10,0.8)]'}`}
              >
                <span className={`w-12 h-12 shrink-0 rounded-[14px] flex items-center justify-center text-[20px] font-black ${later ? 'bg-[#0E4B5A]/25 text-white' : 'bg-[#0E4B5A] text-[#F6CB1C]'}`} aria-hidden="true">{numberOf(ch.title, i)}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-[16px] font-bold leading-snug ${later ? 'text-[#14213D]/50' : 'text-[#14213D]'}`}>{shortTitle(ch.title)}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px] font-semibold text-[#51606E]">
                    {later
                      ? <span className="rounded-md bg-[#FFE9B8] px-1.5 py-0.5 text-[10.5px] font-black uppercase tracking-wide text-[#9A5B00]">Coming soon</span>
                      : <span>{ch.lessons || 0} levels</span>}
                    {isAdmin && ch.isPublished === false && <span className="rounded-md bg-[#FFE14D] px-1.5 py-0.5 text-[10.5px] font-black text-[#5D4A12]">DRAFT</span>}
                  </span>
                </span>
                {!closed && <span className="shrink-0 text-[22px] text-[#0E4B5A]" aria-hidden="true">›</span>}
              </button>
              );
            })}
          </div>
        )}
      </div>
      <PaywallModal isOpen={buying} world="sst" onClose={() => setBuying(false)} onSuccess={() => { setBuying(false); refresh(); }} />
    </div>
  );
}
