import React, { useEffect, useState } from 'react';
import HeaderBar from '../layout/home/HeaderBar.jsx';
import { trialMsLeft, formatTrialLeft } from '../../context/AccessContext.jsx';
import { sstView } from '../features/Subscription/TrialBanner.jsx';
import { useHomeArt } from '../../hooks/useHomeArt.js';
import squadImage from '../../assets/images/solve_squad_characters.webp';
import gitaArt from '../../assets/images/gita_hero.webp';
import StatusIcon from './StatusIcon.jsx';
import { gitaFreeTotal, gitaFreeLeft } from './GitaOffer.jsx';
import { useNavigate } from 'react-router-dom';
import { useExamMode } from '../../hooks/useExamMode.js';
import { useWorlds } from '../../hooks/useWorlds.js';
import { SstHeroArt } from './SstLanding.jsx';
import { BUILT_IN } from './homeArtBuiltIn.js';

// Home with two big world cards (Science, Gita) on an illustrated page background, per the client's design.
// The three pictures (page background, Science card, Gita card) come from the "home_art" setting, so they can be
// changed without an app update; until set, the pictures built into the app are used.
//
// Picture sizes the design expects (see the design brief):
//   page background: one 1080 x 2340 picture with a plain colour band in the middle (fits every phone height),
//   card pictures 1200 x 750 (16:10). Text and buttons are drawn by the app, never baked into the pictures.

// Re-render every 30 s so the trial time stays current
const useMinuteTick = () => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);
  return now;
};

// Built-in pictures, used until the client's art is set. Each needs its own placement and shading.
const FALLBACK = {
  science: {
    bg: 'radial-gradient(90% 120% at 70% 30%, #3B82F6 0%, #1E3A8A 55%, #0A1633 100%)',
    src: squadImage,
    img: 'left-0 top-[24%] w-full h-auto',
    scrim: 'linear-gradient(to bottom, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 30%), linear-gradient(to top, rgba(0,0,0,0.7) 0%, rgba(0,0,0,0.25) 30%, rgba(0,0,0,0) 50%)',
  },
  gita: {
    bg: 'linear-gradient(140deg, #2A0A03 0%, #7C2D12 55%, #EA580C 100%)',
    src: gitaArt,
    img: 'right-0 top-0 h-full w-[62%] object-cover object-center',
    scrim: 'linear-gradient(to right, #3A0F04 0%, #3A0F04 36%, rgba(58,15,4,0.55) 48%, rgba(58,15,4,0) 64%), linear-gradient(to top, rgba(28,8,2,0.75) 0%, rgba(28,8,2,0.25) 30%, rgba(28,8,2,0) 50%)',
  },
  // SST (Social Science): drawn in the app (sky, mountains, green land) until the client's art is set
  sst: {
    bg: 'linear-gradient(180deg, #58B4F0 0%, #D3EEFB 100%)',
    Art: SstHeroArt,
    scrim: 'linear-gradient(160deg, rgba(14,75,90,0.55) 0%, rgba(14,75,90,0) 45%), linear-gradient(to top, rgba(0,0,0,0.35) 0%, rgba(0,0,0,0) 30%)',
  },
  // Exam mode: the client's picture (a child answering, parent with the report); "exam" in home_art replaces it
  exam: {
    bg: 'linear-gradient(135deg, #3B7BFB 0%, #1550D8 55%, #0A3DAA 100%)',
    src: 'https://res.cloudinary.com/fpifkjbq/image/upload/v1796811136/img-to-link/ylnwupdkim2f6ouhqkqq.webp',
    img: 'inset-0 w-full h-full object-cover',
    scrim: 'linear-gradient(160deg, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 45%), linear-gradient(to top, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 30%)',
  },
};
// With the client's full-card art: a soft shade behind the title (top left) and the button row (bottom)
const ART_SCRIM = 'linear-gradient(160deg, rgba(0,0,0,0.38) 0%, rgba(0,0,0,0) 42%), linear-gradient(to top, rgba(0,0,0,0.3) 0%, rgba(0,0,0,0) 30%)';
const TEXT_SHADOW = '0 2px 10px rgba(0,0,0,0.45), 0 1px 2px rgba(0,0,0,0.4)';

const PlayIcon = () => (
  <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#8B5CF6] to-[#6D28D9] flex items-center justify-center shadow-[0_2px_6px_rgba(109,40,217,0.45)]" aria-hidden="true">
    <svg viewBox="0 0 24 24" className="w-3 h-3 ml-0.5" fill="#fff"><path d="M7 4.5v15l12-7.5z" /></svg>
  </span>
);
const BookIcon = () => (
  <svg viewBox="0 0 24 24" className="w-[14px] h-[14px] shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H11v17H4.5A2.5 2.5 0 0 0 2 22.5zM22 5.5A2.5 2.5 0 0 0 19.5 3H13v17h6.5a2.5 2.5 0 0 1 2.5 2.5z" />
  </svg>
);

// Phone: four small boxes in a 2 x 2 grid, so every world fits on one screen without scrolling
// small === 'row': the same tall box on a wide screen (four boxes in one row), with larger text
const SmallDoor = ({ world, art: wideArt, artSmall, title, tag = 'World', cta, status, badge, onClick, small }) => {
  const big = small === 'row';
  const f = FALLBACK[world];
  const art = artSmall || wideArt;
  return (
    <button
      type="button"
      onClick={onClick}
      data-door={world}
      className={`group relative w-full aspect-[4/5] ${big ? 'rounded-[24px] hover:-translate-y-1' : '[@media(max-height:720px)]:aspect-square rounded-[20px]'} overflow-hidden text-left text-white cursor-pointer transition-transform duration-300 ease-out active:scale-[0.97] ring-2 ring-white/80 shadow-[0_10px_22px_-10px_rgba(15,27,61,0.45)]`}
      style={{ background: f.bg }}
    >
      {art
        ? <img src={art} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full object-cover" decoding="async" />
        : f.Art ? <f.Art className="pointer-events-none absolute inset-0 w-full h-full" />
        : <img src={f.src} alt="" aria-hidden="true" className={`pointer-events-none absolute ${f.img} max-w-none`} decoding="async" />}
      <span className="pointer-events-none absolute inset-0" style={{ background: art ? ART_SCRIM : f.scrim }} aria-hidden="true" />
      {badge && <span className={`absolute ${big ? 'right-3 top-3 px-2 py-1 text-[12px]' : 'right-2 top-2 px-1.5 py-0.5 text-[10px]'} rounded-md bg-[#FFD84D] font-black text-[#3D2A00] shadow-[0_2px_6px_rgba(0,0,0,0.2)]`}>{badge}</span>}
      <div className={`absolute ${big ? 'left-5 top-4' : 'left-3 top-2.5'}`} style={{ textShadow: TEXT_SHADOW }}>
        <p className={`${big ? 'text-[40px]' : 'text-[24px]'} font-black uppercase leading-[0.95] tracking-[0.02em]`} style={{ fontFamily: "var(--f-display, 'Fredoka', sans-serif)" }}>{title}</p>
        <span className={`mt-0.5 block ${big ? 'text-[12px]' : 'text-[9.5px]'} font-bold uppercase tracking-[0.3em]`} aria-hidden="true">{tag}</span>
      </div>
      <div className={`absolute ${big ? 'left-2.5 right-2.5 bottom-2.5 p-2.5 rounded-[16px]' : 'left-1.5 right-1.5 bottom-1.5 p-1.5 rounded-[14px]'} bg-[#0B1023]/50 backdrop-blur-md ring-1 ring-white/15 shadow-[0_6px_18px_rgba(0,0,0,0.25)]`}>
        {status?.text && (
          status.tone === 'warn' ? (
            <span className="mb-1 flex max-w-full items-center gap-1 rounded-full bg-[#FDE68A] px-1.5 py-0.5 text-[10px] font-bold text-[#78350F]">
              {status.icon && <StatusIcon name={status.icon} className="w-[10px] h-[10px]" />}<span className="truncate">{status.text}</span>
            </span>
          ) : (
            <span className={`mb-1 flex items-center gap-1 px-0.5 ${big ? 'text-[14px]' : 'text-[11px]'} font-bold text-white`}>
              {status.icon && <StatusIcon name={status.icon} className="w-[11px] h-[11px]" />}<span className="truncate">{status.text}</span>
            </span>
          )
        )}
        <span className={`flex w-full items-center justify-between gap-1 rounded-[11px] bg-white ${big ? 'pl-3.5 pr-1.5 py-1.5 text-[16px]' : 'pl-2.5 pr-1 py-1 text-[13px]'} font-bold text-[#1E1B4B] shadow-[0_2px_8px_rgba(0,0,0,0.2)]`}>
          <span className="truncate">{cta}</span> <PlayIcon />
        </span>
      </div>
    </button>
  );
};

const Door = (props) => {
  if (props.small) return <SmallDoor {...props} />;
  const { world, art, title, tag = 'World', line, sub, cta, status, badge, onClick } = props;
  const f = FALLBACK[world];
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative w-full aspect-[16/10] overflow-hidden rounded-[22px] text-left text-white cursor-pointer transition-transform duration-300 ease-out active:scale-[0.98] ring-2 ring-white/80 shadow-[0_14px_30px_-12px_rgba(15,27,61,0.45)]"
      style={{ background: f.bg }}
    >
      {art
        ? <img src={art} alt="" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]" decoding="async" />
        : f.Art ? <f.Art className="pointer-events-none absolute inset-0 w-full h-full" />
        : <img src={f.src} alt="" aria-hidden="true" className={`pointer-events-none absolute ${f.img} max-w-none`} decoding="async" />}
      <span className="pointer-events-none absolute inset-0" style={{ background: art ? ART_SCRIM : f.scrim }} aria-hidden="true" />

      {badge && <span className="absolute right-3 top-3 rounded-lg bg-[#FFD84D] px-2 py-0.5 text-[11px] font-black text-[#3D2A00] shadow-[0_2px_6px_rgba(0,0,0,0.2)]">{badge}</span>}
      {/* Title: top left */}
      <div className="absolute left-5 top-4" style={{ textShadow: TEXT_SHADOW }}>
        <p className="text-[36px] font-black uppercase leading-[0.95] tracking-[0.03em]" style={{ fontFamily: "var(--f-display, 'Fredoka', sans-serif)" }}>{title}</p>
        <div className="mt-1 flex items-center gap-2" aria-hidden="true">
          <span className="h-[2px] w-6 rounded-full bg-white/90" />
          <span className="text-[11px] font-bold uppercase tracking-[0.35em]">{tag}</span>
          <span className="h-[2px] w-6 rounded-full bg-white/90" />
        </div>
      </div>

      {/* Bottom bar: frosted glass so the text reads on any picture. Button, then free access and the tagline */}
      <div className="absolute left-2.5 right-2.5 bottom-2.5 flex items-center gap-3 rounded-[18px] bg-[#0B1023]/45 backdrop-blur-md ring-1 ring-white/15 p-1.5 pr-3 shadow-[0_6px_18px_rgba(0,0,0,0.25)]">
        <span className="shrink-0 whitespace-nowrap inline-flex items-center gap-2 rounded-[14px] bg-white pl-3.5 pr-1.5 py-1.5 text-[14.5px] font-bold text-[#1E1B4B] shadow-[0_2px_8px_rgba(0,0,0,0.2)]">
          {cta} <PlayIcon />
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          {status?.tone === 'warn' ? (
            <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-[#FDE68A] px-2 py-0.5 text-[11.5px] font-bold text-[#78350F]">
              {status.icon && <StatusIcon name={status.icon} className="w-[12px] h-[12px]" />}<span className="truncate">{status.text}</span>
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[13.5px] font-bold text-white">
              {status?.icon ? <StatusIcon name={status.icon} className="w-[13px] h-[13px]" /> : <BookIcon />}<span className="truncate">{status?.text || 'Free lessons'}</span>
            </span>
          )}
          <span className="mt-0.5 block truncate text-[12px] font-medium text-white/80">{sub || line}</span>
        </span>
      </div>
    </button>
  );
};

// Exam mode: its own card under the two worlds (not part of Science), drawn like them. Shows the last exam once
// there is one.
const chapterShort = (t) => String(t || '').replace(/^Chapter\s*\d+\s*[:.\-]\s*/i, '').trim() || String(t || '');
const ExamCard = ({ art, artSmall, last, onClick, small }) => (
  <Door
    small={small}
    world="exam"
    art={art}
    artSmall={artSmall}
    title="Exam"
    tag="Mode"
    badge="NEW"
    status={last ? { icon: 'star', text: `Last ${last.score}/${last.maxScore} · ${chapterShort(last.chapterTitle)}` } : { text: 'Chapter exams with marks' }}
    line="Your report goes to Mummy or Papa"
    sub={last ? `${last.left} left this month` : ''}
    cta={last ? 'Retake' : 'Start'}
    onClick={onClick}
  />
);

// The one extra on Home: share HoshiYaar with friends (WhatsApp)
const ShareRow = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="mt-4 w-full flex items-center gap-3.5 rounded-[20px] bg-white/95 backdrop-blur px-4 py-3.5 text-left cursor-pointer transition-transform active:scale-[0.99] shadow-[0_1px_2px_rgba(0,0,0,0.04),0_10px_24px_-12px_rgba(15,27,61,0.3)]"
  >
    <span className="w-11 h-11 shrink-0 rounded-full bg-[#E8F8EE] flex items-center justify-center" aria-hidden="true">
      <svg viewBox="0 0 24 24" className="w-[21px] h-[21px]" fill="none" stroke="#16A34A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    </span>
    <span className="min-w-0 flex-1">
      <span className="block text-[16px] font-bold text-[#0F1B3D]">Share with friends</span>
      <span className="block text-[13px] font-medium text-[#5B6B85] truncate">Learn together on HoshiYaar</span>
    </span>
    <span className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#1E293B] px-3.5 py-2 text-[13.5px] font-semibold text-white">
      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor" aria-hidden="true"><path d="M14 5v4C7 10 4 15 3 20c2.5-3.5 6-5.1 11-5.1V19l7-7z" /></svg>
      Share
    </span>
  </button>
);

// Science: time left in the free trial (or Pro / trial over)
const scienceStatus = (access, now) => {
  if (!access || access.state === 'open') return null;
  if (access.hasPass || access.state === 'pass') return { icon: 'star', text: 'Science Pro' };
  if (access.locked || access.state === 'trial_ended') return { icon: 'lock', text: 'Free trial over', tone: 'warn' };
  const ms = trialMsLeft(access, now);
  if (ms == null) return { icon: 'clock', text: `${Number(access.trialHours) || 48}h free trial` };
  return { icon: 'clock', text: `Free trial: ${formatTrialLeft(ms)} left`, tone: ms < 6 * 3600e3 ? 'warn' : '' };
};

// SST: its own free trial, counted like Science's (or the SST Pass)
const sstStatus = (access, now) => {
  const sx = access?.sst;
  if (!access || !sx || access.state === 'open') return { text: 'Social Science' };
  if (sx.passExpiresAt && new Date(sx.passExpiresAt) > new Date(now)) return { icon: 'star', text: 'SST Pass' };
  if (sx.hasPass) return { text: 'Social Science' };
  if (sx.trialState === 'trial_ended') return { icon: 'lock', text: 'Free trial over', tone: 'warn' };
  // The same countdown as Science: it runs from the first visit, before the first SST lesson too
  if (sx.trialState === 'trial_active' || sx.trialState === 'trial_not_started') {
    const ms = trialMsLeft(sstView(access), now);
    if (ms == null) return { icon: 'clock', text: `${Number(sx.trialHours) || 24}h free trial` };
    return { icon: 'clock', text: `Free trial: ${formatTrialLeft(ms)} left`, tone: ms < 6 * 3600e3 ? 'warn' : '' };
  }
  return { text: 'Social Science' };
};

// Gita: free lessons left (no timer)
const gitaStatus = (gita) => {
  if (!gita) return { text: 'Start free' };
  if (gita.hasPass) return { icon: 'star', text: 'All chapters open' };
  const owned = (gita.ownedChapters || []).length;
  if (owned) return { icon: 'star', text: `${owned} ${owned === 1 ? 'chapter' : 'chapters'} unlocked` };
  const total = gitaFreeTotal(gita);
  const left = gita.freeLeft ?? total;
  if (total === 0) return { icon: 'lock', text: `₹${Number(gita.price) || 99} a chapter` };
  if (left <= 0) return { icon: 'lock', text: `Free lessons done · ₹${Number(gita.price) || 99} a chapter`, tone: 'warn' };
  return { text: left === total ? `${total} free lessons` : `${left} of ${total} free lessons left` };
};

export default function WorldHome({
  stars, myRank, myStreak, isMobile, firstName, lastWorld, science, gita, access, onScience, onGita, onSst, onShare,
}) {
  const { sstLive } = useWorlds();
  const now = useMinuteTick();
  const art = useHomeArt();
  const navigate = useNavigate();
  const exam = useExamMode();
  const gitaFreeDone = Boolean(gita && gitaFreeLeft(gita) && gitaFreeLeft(gita).left <= 0);

  const scienceDoor = (
    <Door
      key="science"
      world="science"
      art={art.science}
      artSmall={art.scienceMobile || BUILT_IN.scienceMobile}
      title="Science"
      line="Science fun and mini-experiments"
      sub={science?.title || ''}
      status={scienceStatus(access, now)}
      cta={science?.title ? 'Continue' : 'Start now'}
      onClick={onScience}
    />
  );
  const gitaDoor = (
    <Door
      key="gita"
      world="gita"
      art={art.gita}
      artSmall={art.gitaMobile || BUILT_IN.gitaMobile}
      title="Gita"
      line="Answers to life's big questions"
      status={gitaStatus(gita)}
      cta={gitaFreeDone ? 'Open' : lastWorld === 'gita' ? 'Continue' : 'Start free'}
      onClick={onGita}
    />
  );
  // SST (Social Science): its own world, shown once a chapter is live (admins see it with drafts)
  const sstDoor = sstLive && (
    <Door
      key="sst"
      world="sst"
      art={art.sst || BUILT_IN.sst}
      artSmall={art.sstMobile || BUILT_IN.sstMobile}
      title="SST"
      line="Maps, mountains and the world around you"
      status={sstStatus(access, now)}
      cta={lastWorld === 'sst' ? 'Continue' : 'Start'}
      onClick={onSst}
    />
  );
  // The world opened last comes first
  const all = { science: scienceDoor, gita: gitaDoor, sst: sstDoor };
  const doors = [lastWorld, ...['science', 'sst', 'gita'].filter((w) => w !== lastWorld)].map((w) => all[w]).filter(Boolean);
  const boxes = doors.length + (exam.visible ? 1 : 0);
  const [wideScreen, setWideScreen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 1100);
  useEffect(() => {
    const on = () => setWideScreen(window.innerWidth >= 1100);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  // Phone with 3 or more boxes: small 2 x 2 boxes so all of them fit on one screen
  const rowDoors = !isMobile && boxes === 4 && wideScreen; // computer with four boxes: one row of four tall boxes
  const smallDoors = isMobile && boxes === 4; // phone with four boxes: a 2 x 2 grid so all four fit on one screen

  // Page background: ONE picture (1080 x 2340) with a plain band in the middle. Its top part (rows 0-1170) is pinned
  // to the top of the page and its bottom part (rows 1638-2340) to the bottom; the plain colour fills the space
  // between, so short and tall phones both fit. Both parts scale with the phone's width.
  const mid = art.bgColor || '#E8F3FF';
  const split = isMobile && art.background;
  const pageBg = !isMobile && art.backgroundDesktop
    ? { backgroundImage: `url("${art.backgroundDesktop}")`, backgroundSize: 'cover', backgroundPosition: 'center top', backgroundColor: mid }
    : split
      ? { backgroundColor: mid }
      : { background: 'linear-gradient(180deg, #BFE3FF 0%, #E3F1FF 28%, #F4F9FF 60%, #E6F5E1 100%)' };
  const part = (pos, rows) => ({
    backgroundImage: `url("${art.background}")`,
    backgroundSize: '100% auto',
    backgroundPosition: `center ${pos}`,
    backgroundRepeat: 'no-repeat',
    aspectRatio: `1080 / ${rows}`,
  });

  return (
    <div
      className={`relative w-full font-sans select-none ${isMobile ? 'min-h-[100dvh]' : 'rounded-3xl overflow-hidden pb-6'}`}
      style={{ ...pageBg, ...(isMobile ? { paddingBottom: 'calc(88px + env(safe-area-inset-bottom, 0px))' } : {}) }}
    >
      {split && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0" style={part('top', 1170)} aria-hidden="true" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0" style={part('bottom', 702)} aria-hidden="true" />
        </>
      )}
      <div className="relative">
      <HeaderBar stars={stars} myRank={myRank} myStreak={myStreak} centered />
      {/* Desktop: Science, Gita and Exam side by side in one row (wider page so each card keeps its phone size) */}
      <div className={isMobile ? 'px-4' : `${rowDoors ? 'max-w-7xl' : boxes === 3 ? 'max-w-6xl' : 'max-w-4xl'} mx-auto px-4`}>
        <div className="mt-4 mb-4 px-1 flex items-start gap-1">
          <div>
            {firstName && <p className="text-[17px] font-semibold text-[#1E2A4A]">Hi {firstName},</p>}
            <p className="text-[28px] font-black leading-tight text-[#0F1B3D]" style={{ fontFamily: "var(--f-display, 'Fredoka', sans-serif)" }}>Where to today?</p>
          </div>
        </div>
        {/* Desktop: three boxes in a row, or four as a 2 x 2 grid */}
        <div className={isMobile ? (smallDoors ? 'grid grid-cols-2 gap-3' : 'flex flex-col gap-4') : (rowDoors ? 'grid grid-cols-4 gap-5' : `grid grid-cols-2 ${boxes === 3 ? 'lg:grid-cols-3' : ''} gap-5`)}>
          {doors.map((d, i) => React.cloneElement(d, { small: rowDoors ? 'row' : smallDoors, key: d.key ?? d.props.world ?? i }))}
          {exam.visible && <ExamCard small={rowDoors ? 'row' : smallDoors} art={art.exam} artSmall={art.examMobile || BUILT_IN.examMobile} last={exam.last} onClick={() => navigate('/exam')} />}
        </div>
        <ShareRow onClick={onShare} />
      </div>
      </div>
    </div>
  );
}
