import React, { useState, useEffect, useMemo } from 'react';
import { chapterName } from '../../utils/chapterName.js';
import { ChapterArt, HomeTag } from './home/ChaptersGrid.jsx';
import TrialBanner from '../features/Subscription/TrialBanner.jsx';
import OfferTag from '../features/Subscription/OfferTag.jsx';
import { useAccess } from '../../context/AccessContext.jsx';
import MobileHomeView from './MobileHomeView.jsx';
import { useNavigate } from 'react-router-dom';
import curriculumService from '../../services/curriculumService';
import { useStars } from '../../context/StarsContext.jsx';
import WorldHome from '../worlds/WorldHome.jsx';
import { getLastWorld, setLastWorld } from '../../utils/world.js';

const HexagonRankIcon = () => (
  <div className="relative w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center shrink-0">
    <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-sm">
      <polygon points="50 3, 93 25, 93 75, 50 97, 7 75, 7 25" fill="url(#hexGradientHome)" />
      <defs>
        <linearGradient id="hexGradientHome" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#A855F7" />
          <stop offset="100%" stopColor="#7E22CE" />
        </linearGradient>
      </defs>
    </svg>
    <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
      <svg className="w-4 h-4 sm:w-5 sm:h-5" viewBox="0 0 24 24" fill="currentColor">
        <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
      </svg>
    </div>
  </div>
);

// High-contrast, vibrant, catchy ed-tech palettes for the 4 square tiles
export const CATCHY_PALETTES = [
  {
    id: 'emerald',
    cardBg: 'bg-gradient-to-b from-emerald-50 to-white',
    name: 'Emerald Green',
    dotColor: 'bg-emerald-500',
    cardBorder: 'border-emerald-300 hover:border-emerald-400',
    cardShadow: 'shadow-[0_8px_20px_-4px_rgba(16,185,129,0.18),0_4px_0_0_#A7F3D0]',
    iconBg: 'bg-emerald-50 text-emerald-600 border border-emerald-200/80',
    activeBadge: 'bg-[#10B981] text-white',
    inProgressBadge: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    completedBadge: 'bg-emerald-50 text-emerald-700 border border-emerald-300',
    progressTrack: 'bg-emerald-100/70 border border-emerald-200/60',
    progressFill: 'bg-gradient-to-r from-emerald-400 to-teal-500',
    pctText: 'text-emerald-600',
    btn: 'bg-[#10B981] hover:bg-[#059669] text-white shadow-[0_3px_0_0_#047857]',
    icon: '🌱',
  },
  {
    id: 'blue',
    cardBg: 'bg-gradient-to-b from-sky-50 to-white',
    name: 'Electric Blue',
    dotColor: 'bg-blue-600',
    cardBorder: 'border-blue-300 hover:border-blue-400',
    cardShadow: 'shadow-[0_8px_20px_-4px_rgba(37,99,235,0.18),0_4px_0_0_#BFDBFE]',
    iconBg: 'bg-blue-50 text-blue-600 border border-blue-200/80',
    activeBadge: 'bg-[#2563EB] text-white',
    inProgressBadge: 'bg-blue-50 text-blue-700 border border-blue-200',
    completedBadge: 'bg-emerald-50 text-emerald-700 border border-emerald-300',
    progressTrack: 'bg-blue-100/70 border border-blue-200/60',
    progressFill: 'bg-gradient-to-r from-blue-500 to-indigo-600',
    pctText: 'text-blue-600',
    btn: 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-[0_3px_0_0_#1E40AF]',
    icon: '⚡',
  },
  {
    id: 'purple',
    cardBg: 'bg-gradient-to-b from-purple-50 to-white',
    name: 'Cosmic Violet',
    dotColor: 'bg-purple-600',
    cardBorder: 'border-purple-300 hover:border-purple-400',
    cardShadow: 'shadow-[0_8px_20px_-4px_rgba(139,92,246,0.18),0_4px_0_0_#DDD6FE]',
    iconBg: 'bg-purple-50 text-purple-600 border border-purple-200/80',
    activeBadge: 'bg-[#8B5CF6] text-white',
    inProgressBadge: 'bg-purple-50 text-purple-700 border border-purple-200',
    completedBadge: 'bg-emerald-50 text-emerald-700 border border-emerald-300',
    progressTrack: 'bg-purple-100/70 border border-purple-200/60',
    progressFill: 'bg-gradient-to-r from-purple-500 to-indigo-500',
    pctText: 'text-purple-600',
    btn: 'bg-[#8B5CF6] hover:bg-[#7C3AED] text-white shadow-[0_3px_0_0_#6D28D9]',
    icon: '🔬',
  },
  {
    id: 'coral',
    cardBg: 'bg-gradient-to-b from-rose-50 to-white',
    name: 'Sunset Coral',
    dotColor: 'bg-rose-500',
    cardBorder: 'border-rose-300 hover:border-rose-400',
    cardShadow: 'shadow-[0_8px_20px_-4px_rgba(244,63,94,0.18),0_4px_0_0_#FECDD3]',
    iconBg: 'bg-rose-50 text-rose-600 border border-rose-200/80',
    activeBadge: 'bg-[#F43F5E] text-white',
    inProgressBadge: 'bg-rose-50 text-rose-700 border border-rose-200',
    completedBadge: 'bg-emerald-50 text-emerald-700 border border-emerald-300',
    progressTrack: 'bg-rose-100/70 border border-rose-200/60',
    progressFill: 'bg-gradient-to-r from-rose-400 to-orange-400',
    pctText: 'text-rose-600',
    btn: 'bg-[#F43F5E] hover:bg-[#E11D48] text-white shadow-[0_3px_0_0_#BE123C]',
    icon: '🔥',
  },
  {
    id: 'amber',
    cardBg: 'bg-gradient-to-b from-amber-50 to-white',
    name: 'Warm Amber',
    dotColor: 'bg-amber-500',
    cardBorder: 'border-amber-300 hover:border-amber-400',
    cardShadow: 'shadow-[0_8px_20px_-4px_rgba(245,158,11,0.18),0_4px_0_0_#FDE68A]',
    iconBg: 'bg-amber-50 text-amber-600 border border-amber-200/80',
    activeBadge: 'bg-[#F59E0B] text-white',
    inProgressBadge: 'bg-amber-50 text-amber-700 border border-amber-200',
    completedBadge: 'bg-emerald-50 text-emerald-700 border border-emerald-300',
    progressTrack: 'bg-amber-100/70 border border-amber-200/60',
    progressFill: 'bg-gradient-to-r from-amber-400 to-orange-500',
    pctText: 'text-amber-600',
    btn: 'bg-[#F59E0B] hover:bg-[#D97706] text-white shadow-[0_3px_0_0_#B45309]',
    icon: '⭐',
  },
];

const ICONS_LIST = ['🧪', '⚡', '🔬', '🌱', '🪐', '🧬', '🔭', '💡'];

// A chapter with a home tag (Admin → Content) gets the tile colour of its tag, e.g. "Pro only" (amber) is orange
const TAG_PALETTE = { amber: 'amber', green: 'emerald', blue: 'blue', purple: 'purple', pink: 'coral', red: 'coral' };
const paletteForTag = (tag) => {
  const id = tag?.text ? TAG_PALETTE[tag.color || 'amber'] : null;
  return id ? CATCHY_PALETTES.find((p) => p.id === id) : null;
};

export default function HomeProgressCards({
  user,
  leaderboardData = [],
  chaptersList: initialChapters = [],
  chapterStats: initialStats = {},
  currentChapterId,
  onSelectChapter,
  onNavigateToPractice,
  isMobile = false,
  // 'worlds': Home with the Science and Gita doors. 'home' (default): the Science home (also the Science landing)
  variant = 'home',
  // On the Science landing: a way back to the two doors
  onBackHome,
  // Home with doors: the last lesson opened and not finished yet
  continueLesson = null,
}) {
  const navigate = useNavigate();
  const { stars, refresh } = useStars();
  const [chapters, setChapters] = useState(initialChapters);
  const [stats, setStats] = useState(initialStats);
  const [loading, setLoading] = useState(initialChapters.length === 0);

  // Active theme index for rotating or picking base theme
  const { access } = useAccess();

  const [activePaletteIndex, setActivePaletteIndex] = useState(() => {
    const saved = localStorage.getItem('hoshiyaar_home_color_theme');
    const parsed = parseInt(saved, 10);
    return !isNaN(parsed) && parsed >= 0 && parsed < CATCHY_PALETTES.length ? parsed : 0;
  });

  const handleSelectPalette = (idx, e) => {
    e?.stopPropagation?.();
    setActivePaletteIndex(idx);
    try {
      localStorage.setItem('hoshiyaar_home_color_theme', String(idx));
    } catch (_) {}
  };

  // Sync stars on mount
  useEffect(() => {
    refresh?.();
  }, []);

  useEffect(() => {
    if (initialChapters && initialChapters.length > 0) {
      setChapters(initialChapters);
      setLoading(false);
    }
  }, [initialChapters]);

  useEffect(() => {
    if (initialStats && Object.keys(initialStats).length > 0) {
      setStats(initialStats);
    }
  }, [initialStats]);

  // Compute Rank & Streak
  const userIndex = leaderboardData?.findIndex(
    (d) => d.username === user?.username || d.userId === user?._id
  );
  const myRank = userIndex !== -1 && userIndex != null ? userIndex + 1 : user?.rank || '-';
  const myStreak = user?.streak || 0;

  // Fallback: fetch chapters only if the dashboard still hasn't passed any after a few seconds (it normally does
  // straight away; asking at once sent a second, needless request on every home open)
  useEffect(() => {
    let cancelled = false;
    if (chapters.length > 0) return;

    const fetchFallback = async () => {
      try {
        setLoading(true);
        const board = user?.board || 'CBSE';
        const classLevel = String(user?.classLevel || user?.class || user?.classTitle || '6').replace(/^class\s*/i, '');
        const subject = user?.subject || 'Science';

        const res = await curriculumService.listChapters(board, subject, { classTitle: classLevel });
        const list = res?.data || [];
        if (!cancelled && Array.isArray(list) && list.length > 0) {
          setChapters(list);

          const nextStats = {};
          for (const ch of list) {
            try {
              const mods = await curriculumService.listModules(ch._id);
              const total = mods?.data?.length || 0;
              nextStats[ch._id] = { total, completed: 0 };
            } catch (_) {
              nextStats[ch._id] = { total: 0, completed: 0 };
            }
          }
          if (!cancelled) setStats(nextStats);
        }
      } catch (e) {
        console.error('HomeProgressCards: Failed to fetch chapters fallback', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    const timer = setTimeout(fetchFallback, 4000);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [chapters.length, user?.board, user?.subject, user?.classLevel]);

  // Chapters pinned to a spot for every class (Admin → Content → "For every class"), e.g. an AI chapter
  const [globalPins, setGlobalPins] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('hy_home_pins') || '[]'); } catch (_) { return []; }
  });
  useEffect(() => {
    let cancelled = false;
    curriculumService.listHomePins()
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        if (cancelled) return;
        setGlobalPins(list);
        try { sessionStorage.setItem('hy_home_pins', JSON.stringify(list)); } catch (_) {}
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?._id]);

  // Filter to show EXACTLY 4 CHAPTERS: 2 in-progress and 2 not-started
  const fourChapters = useMemo(() => {
    if (!chapters || chapters.length === 0) return [];

    // Deduplicate chapters that share the same Chapter number (e.g. two Chapter 9s), preferring the active/in-progress one
    const uniqueMap = new Map();
    chapters.forEach(ch => {
      const match = (ch.title || '').match(/Chapter\s+(\d+)/i);
      const chNum = match ? `ch_${match[1]}` : ch._id;
      const existing = uniqueMap.get(chNum);
      if (!existing) {
        uniqueMap.set(chNum, ch);
      } else {
        const stNew = stats[ch._id] || { completed: 0, total: 0 };
        const stOld = stats[existing._id] || { completed: 0, total: 0 };
        if (existing.homePin && !ch.homePin) return; // a chapter pinned from the admin always wins its number
        if ((ch.homePin && !existing.homePin) || ch._id === currentChapterId || stNew.completed > stOld.completed || stNew.total > stOld.total) {
          uniqueMap.set(chNum, ch);
        }
      }
    });
    const dedupedChapters = Array.from(uniqueMap.values());

    const list = dedupedChapters
      .map((ch, idx) => {
        const st = stats[ch._id] || { total: 0, completed: 0 };
        const pct = st.total > 0 ? Math.min(100, Math.round((st.completed / st.total) * 100)) : 0;
        const isCompleted = pct === 100;
        const isCurrent = ch._id === currentChapterId;
        const isInProgress = (st.completed > 0 && !isCompleted) || isCurrent;
        const isComingSoon = Boolean(ch.title && ch.title.toLowerCase().includes('coming soon'));

        return {
          ...ch,
          chapterIndex: idx,
          st,
          pct,
          isCompleted,
          isInProgress,
          isCurrent,
          isComingSoon,
        };
      })
      .filter((c) => !c.isComingSoon);

    // Every-class pins: shown in their spot whatever the student's class (progress comes with them)
    const globals = (globalPins || [])
      .filter((g) => g?._id && Number.isInteger(g.homePin) && !(g.title || '').toLowerCase().includes('coming soon'))
      .map((g) => {
        const st = stats[g._id] || g.stats || { total: 0, completed: 0 };
        const pct = st.total > 0 ? Math.min(100, Math.round((st.completed / st.total) * 100)) : 0;
        const isCurrent = g._id === currentChapterId;
        return { ...g, st, pct, isCompleted: pct === 100, isInProgress: (st.completed > 0 && pct < 100) || isCurrent, isCurrent, isComingSoon: false };
      });
    const globalIds = new Set(globals.map((g) => g._id));
    if (globalIds.size > 0) {
      for (let i = list.length - 1; i >= 0; i--) if (globalIds.has(list[i]._id)) list.splice(i, 1);
    }

    // 1. In-progress chapters (prioritizing currentChapterId first)
    const inProgressList = [];
    const current = list.find((c) => c.isCurrent);
    if (current) inProgressList.push(current);

    list.forEach((c) => {
      if (c.isInProgress && !inProgressList.some((x) => x._id === c._id)) {
        inProgressList.push(c);
      }
    });

    // 2. Not-started chapters (0 completed and not already in in-progress list)
    const notStartedList = list.filter(
      (c) => c.st.completed === 0 && !inProgressList.some((x) => x._id === c._id)
    );

    // Select up to 2 in-progress
    let selectedInProgress = inProgressList.slice(0, 2);

    // Select up to 2 not-started
    let selectedNotStarted = notStartedList.slice(0, 2);

    // If we have fewer than 2 in-progress, borrow from not-started
    if (selectedInProgress.length < 2) {
      const needed = 2 - selectedInProgress.length;
      const extra = notStartedList.filter((c) => !selectedNotStarted.some((x) => x._id === c._id));
      selectedNotStarted = [...selectedNotStarted, ...extra.slice(0, needed)];
    }

    // If we have fewer than 2 not-started, borrow from remaining in-progress
    if (selectedNotStarted.length < 2) {
      const needed = 2 - selectedNotStarted.length;
      const extra = inProgressList.filter((c) => !selectedInProgress.some((x) => x._id === c._id));
      selectedInProgress = [...selectedInProgress, ...extra.slice(0, needed)];
    }

    // Combine: 2 in-progress first, then 2 not-started
    const combined = [...selectedInProgress, ...selectedNotStarted];

    // If still less than 4 (rare small curriculum), fill from remaining
    if (combined.length < 4) {
      const remaining = list.filter((c) => !combined.some((x) => x._id === c._id));
      combined.push(...remaining.slice(0, 4 - combined.length));
    }

    // Chapters pinned from Admin → Content take their spot (1-4); the automatic picks fill the other spots in order
    // Every-class pins come first, so they win a spot a class's own pin also wants
    const pinned = [
      ...globals.filter((c) => c.homePin >= 1 && c.homePin <= 4).sort((a, b) => a.homePin - b.homePin),
      ...list.filter((c) => Number.isInteger(c.homePin) && c.homePin >= 1 && c.homePin <= 4).sort((a, b) => a.homePin - b.homePin),
    ];
    if (pinned.length === 0) return combined.slice(0, 4);

    const pinnedIds = new Set(pinned.map((c) => c._id));
    const autoPicks = [...combined, ...list].filter((c, i, arr) =>
      !pinnedIds.has(c._id) && arr.findIndex((x) => x._id === c._id) === i);
    const slots = [null, null, null, null];
    const bumped = [];
    pinned.forEach((c) => { if (!slots[c.homePin - 1]) slots[c.homePin - 1] = c; else bumped.push(c); });
    autoPicks.unshift(...bumped); // a class pin that lost its spot still shows, in the next free one
    for (let i = 0; i < 4; i++) {
      if (!slots[i] && autoPicks.length) slots[i] = autoPicks.shift();
    }
    return slots.filter(Boolean);
  }, [chapters, stats, currentChapterId, globalPins]);

  const handleContinue = (ch) => {
    if (onSelectChapter) {
      onSelectChapter(ch);
    } else {
      navigate(`/learn?chapterId=${encodeURIComponent(ch._id)}`);
    }
  };

  const handleShareWhatsApp = (e) => {
    e?.stopPropagation?.();
    const playStoreUrl = 'https://play.google.com/store/apps/details?id=com.hoshiyaarlearning.app';
    const sender = user?.name || user?.username;
    const intro = sender ? `Hey! 👋 ${sender} invited you to study on HoshiYaar!` : `Hey! 👋 Come study with me on HoshiYaar!`;
    const message = `${intro} 🚀✨\n\nLearn Science in a super fun way with comics & interactive challenges, earn stars ⭐, and let's see who studies more this week! 🏆🔥\n\n📲 Download HoshiYaar on Google Play Store:\n${playStoreUrl}`;

    const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  };

  const renderStudyWithFriends = (className) => (
    <button
      onClick={handleShareWhatsApp}
      className={`relative w-full shrink-0 mt-4 lg:mt-0 mb-1.5 lg:mb-0 overflow-hidden rounded-[18px] bg-gradient-to-br from-[#8B3FE8] via-[#7C2FE0] to-[#6A1FD0] border border-[#A78BFA]/40 shadow-[0_4px_0_#4C1D95,0_8px_18px_rgba(109,40,217,0.3)] active:translate-y-0.5 active:shadow-[0_2px_0_#4C1D95] transition-all text-left ${className}`}
    >
      {/* Faint person silhouette and bubbles, as in the mobile design */}
      <svg className="absolute right-6 -bottom-3 h-[115%] text-white/[0.12] pointer-events-none" viewBox="0 0 100 110" fill="currentColor" aria-hidden="true">
        <circle cx="50" cy="34" r="26" />
        <path d="M0 112c0-30 22-48 50-48s50 18 50 48z" />
      </svg>
      <span className="absolute -top-6 right-16 w-16 h-16 rounded-full bg-white/[0.08] pointer-events-none" aria-hidden="true" />
      <span className="absolute -top-3 -right-3 w-12 h-12 rounded-full bg-white/[0.08] pointer-events-none" aria-hidden="true" />

      <div className="relative flex items-center gap-3.5 py-3.5 pl-3.5 pr-10">
        <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-sm">
          <svg viewBox="0 0 24 24" className="w-8 h-8 text-[#6D28D9]" fill="currentColor" aria-hidden="true">
            <circle cx="12" cy="8.5" r="3.2" />
            <path d="M5.8 18.5c0-3.2 2.8-5.4 6.2-5.4s6.2 2.2 6.2 5.4v.7H5.8z" />
            <circle cx="5.6" cy="9.8" r="2.3" opacity="0.75" />
            <path d="M1.5 18.2c0-2.3 1.8-3.9 4.2-3.9.6 0 1.1.1 1.6.3-1.2 1-1.9 2.4-2 3.9v.6H1.5z" opacity="0.75" />
            <circle cx="18.4" cy="9.8" r="2.3" opacity="0.75" />
            <path d="M22.5 18.2c0-2.3-1.8-3.9-4.2-3.9-.6 0-1.1.1-1.6.3 1.2 1 1.9 2.4 2 3.9v.6h3.8z" opacity="0.75" />
          </svg>
        </div>
        <div className="min-w-0">
          <div
            className="text-white text-[1.55rem] lg:text-[1.35rem] leading-none tracking-wide uppercase"
            style={{ fontFamily: "'Bangers', 'Barlow Condensed', Impact, sans-serif" }}
          >
            Play with Friends
          </div>
          <div className="font-dialogue text-[15px] lg:text-[13.5px] text-white/90 leading-snug mt-1">
            Share with friends and see who plays more this week
          </div>
        </div>
      </div>

      <svg className="absolute right-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-white/80" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 5l7 7-7 7" />
      </svg>
    </button>
  );

  // Home with the two world doors (when the Gita world is live)
  if (variant === 'worlds') {
    const current = (chapters || []).find((c) => String(c._id) === String(currentChapterId));
    const st = current ? (stats[current._id] || { total: 0, completed: 0 }) : null;
    const pct = st && st.total > 0 ? Math.round((st.completed / st.total) * 100) : 0;
    return (
      <WorldHome
        stars={stars}
        myRank={myRank}
        myStreak={myStreak}
        isMobile={isMobile}
        firstName={String(user?.name || '').trim().split(/\s+/)[0] || ''}
        lastWorld={getLastWorld(user)}
        science={current ? { title: chapterName(current.title), pct } : null}
        gita={access?.gita}
        access={access}
        onScience={() => { setLastWorld('science', user); navigate('/science'); }}
        onGita={() => { setLastWorld('gita', user); navigate('/gita'); }}
        onSst={() => { setLastWorld('sst', user); navigate('/sst'); }}
        onShare={handleShareWhatsApp}
      />
    );
  }

  // Phones get the client's home design; desktop keeps the dashboard layout below
  if (isMobile) {
    return (
      <>
        <MobileHomeView
          stars={stars}
          myRank={myRank}
          myStreak={myStreak}
          chapters={fourChapters}
          loading={loading}
          onContinue={handleContinue}
          onAllLessons={() => (onNavigateToPractice ? onNavigateToPractice() : navigate('/learn'))}
          onShare={handleShareWhatsApp}
          onBackHome={onBackHome}
        />
      </>
    );
  }

  // shrink-0 on the root and every section: inside the h-screen dashboard, flex would otherwise
  // squash and crop the banners instead of letting the page scroll
  return (
    <div className="w-full max-w-full flex flex-col shrink-0 [&>*]:shrink-0 font-sans select-none pb-28 lg:pb-1 pt-2 lg:pt-0 px-2.5 sm:px-6 max-w-5xl lg:max-w-[1400px] lg:flex-1 lg:gap-3 lg:[container-type:inline-size] mx-auto overflow-x-hidden box-border">
      {onBackHome && (
        <button type="button" onClick={onBackHome} className="self-start mb-3 inline-flex items-center gap-1.5 rounded-full bg-white border border-blue-200 px-3 py-1.5 text-[13px] font-black text-[#1D4ED8] shadow-sm cursor-pointer">
          <span aria-hidden="true">←</span> Home
        </button>
      )}
      {/* 1. TOP HEADER (Logo) - hidden on desktop, where the sidebar already shows it */}
      <div className="flex items-center justify-between gap-2 w-full mb-3 lg:hidden">
        <img
          src="https://res.cloudinary.com/imq5966f/image/upload/f_auto,q_auto,w_400,c_limit/v1791543780/img-to-link/bihseec7aigbmau4amnd.png"
          alt="HoshiYaar Logo"
          className="h-9 sm:h-12 w-auto drop-shadow-xs shrink-0"
        />
        {/* Streak, stars and rank as chips, as in the client's home design */}
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          <span className="flex items-center gap-1 bg-white/95 border border-orange-200 rounded-full pl-1.5 pr-2 py-1 shadow-xs">
            <span className="text-sm leading-none">🔥</span>
            <span className="flex flex-col leading-none">
              <span className="text-[11px] font-black text-gray-800">{myStreak} {myStreak === 1 ? 'Day' : 'Days'}</span>
              <span className="text-[8px] font-bold text-gray-400 uppercase">Streak</span>
            </span>
          </span>
          <span className="flex items-center gap-1 bg-white/95 border border-yellow-200 rounded-full pl-1.5 pr-2 py-1 shadow-xs">
            <span className="text-sm leading-none">⭐</span>
            <span className="flex flex-col leading-none">
              <span className="text-[11px] font-black text-gray-800">{stars === null ? '…' : Number(stars).toLocaleString('en-IN')}</span>
              <span className="text-[8px] font-bold text-gray-400 uppercase">Stars</span>
            </span>
          </span>
          <span className="flex items-center gap-1 bg-white/95 border border-purple-200 rounded-full pl-1.5 pr-2 py-1 shadow-xs">
            <span className="text-sm leading-none">👑</span>
            <span className="flex flex-col leading-none">
              <span className="text-[11px] font-black text-gray-800">{myRank === '-' ? '-' : `#${myRank}`}</span>
              <span className="text-[8px] font-bold text-gray-400 uppercase">Rank</span>
            </span>
          </span>
        </div>
      </div>

      {/* Free trial countdown / pass status, kept at the top so the deadline is always visible */}
      <OfferTag rounded className="shrink-0 mb-3" />
      <TrialBanner />

      {/* Desktop: banner on the left, stats + Study with Friends stacked on the right */}
      <div className="contents lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-3">
      {/* 2. HERO BANNER - desktop height follows the window, cropping at most a sliver of the sides */}
      <div className="relative w-full shrink-0 mb-4 lg:mb-0 lg:h-[clamp(calc((100cqw_-_332px)/2.6),calc(100dvh_-_300px),calc((100cqw_-_332px)/1.8))] overflow-hidden rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200/60 bg-[#8ECEFD]">
        <img
          src="https://res.cloudinary.com/imq5966f/image/upload/v1791543783/img-to-link/rqhpzqnjvb7lwofkj3v7.webp"
          alt="Solve Squad"
          className="w-full h-auto aspect-[1080/502] lg:h-full lg:aspect-auto object-cover block"
        />
      </div>

      <div className="contents lg:flex lg:flex-col lg:gap-3 lg:min-h-0">
      {/* 3. STRIP OF RANKS, STARS, STREAKS (a column on desktop) */}
      <div className="w-full shrink-0 bg-white/95 rounded-[22px] px-3 py-2.5 sm:px-5 sm:py-3 lg:px-6 lg:py-2 shadow-[0_4px_12px_rgba(0,0,0,0.04)] hidden lg:flex lg:flex-col lg:flex-1 lg:min-h-0 justify-between lg:justify-evenly items-center lg:items-stretch border border-white/80 backdrop-blur-md mb-6 lg:mb-0">
        {/* Rank */}
        <div className="flex items-center gap-2 lg:gap-4 w-1/3 lg:w-full justify-center lg:justify-start">
          <HexagonRankIcon />
          <div className="flex flex-col">
            <span className="text-[10px] lg:text-xs font-bold text-gray-400 uppercase tracking-wider">Rank</span>
            <span className="text-[16px] sm:text-[18px] lg:text-[26px] lgshort:text-[20px] font-black text-gray-800 leading-none">{myRank}</span>
            <div className="w-5 h-0.5 rounded-full bg-purple-500 mt-0.5" />
          </div>
        </div>

        <div className="w-px h-8 lg:w-full lg:h-px bg-gray-100" />

        {/* Stars */}
        <div className="flex items-center gap-2 lg:gap-4 w-1/3 lg:w-full justify-center lg:justify-start">
          <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-11 lg:h-11 bg-yellow-100 rounded-full flex items-center justify-center text-[15px] drop-shadow-sm">
            ⭐
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] lg:text-xs font-bold text-gray-400 uppercase tracking-wider">Stars</span>
            <span className="text-[16px] sm:text-[18px] lg:text-[26px] lgshort:text-[20px] font-black text-gray-800 leading-none">
              {stars === null ? <span className="animate-pulse">...</span> : stars}
            </span>
          </div>
        </div>

        <div className="w-px h-8 lg:w-full lg:h-px bg-gray-100" />

        {/* Streak */}
        <div className="flex items-center gap-2 lg:gap-4 w-1/3 lg:w-full justify-center lg:justify-start">
          <div className="w-8 h-8 sm:w-9 sm:h-9 lg:w-11 lg:h-11 bg-orange-100 rounded-full flex items-center justify-center text-[15px] drop-shadow-sm">
            🔥
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] lg:text-xs font-bold text-gray-400 uppercase tracking-wider">Streak</span>
            <div className="flex items-baseline gap-1">
              <span className="text-[16px] sm:text-[18px] lg:text-[26px] lgshort:text-[20px] font-black text-gray-800 leading-none">{myStreak}</span>
              <span className="text-[10px] font-bold text-gray-500">Days</span>
            </div>
          </div>
        </div>
      </div>
      {!onBackHome && renderStudyWithFriends('hidden lg:block')}
      </div>
      </div>

      {/* 4. SECTION TITLE + PALETTE PICKER */}
      <div className="flex items-center justify-between mb-3.5 lg:mb-0 px-1">
        <div className="flex items-center gap-3">
          <h2 className="text-lg sm:text-xl font-black text-[#3B0764] tracking-tight flex items-center gap-2 bg-gradient-to-r from-[#FEF3C7] to-[#FDE68A] border-2 border-[#FCD34D] rounded-full pl-2 pr-4 py-1 shadow-[0_2px_0_0_#F59E0B]">
            <span className="text-xl">📖</span> Chapters
          </h2>

          {/* Quick Color Picker Dots */}
          <div className="hidden lg:flex items-center gap-1.5 bg-white/80 backdrop-blur-sm border border-slate-200/80 rounded-full px-2 py-1 shadow-2xs">
            {CATCHY_PALETTES.map((pal, pIdx) => {
              const isSelected = pIdx === activePaletteIndex;
              return (
                <button
                  key={pal.id}
                  onClick={(e) => handleSelectPalette(pIdx, e)}
                  title={`Theme: ${pal.name}`}
                  className={`w-3.5 h-3.5 rounded-full ${pal.dotColor} transition-transform ${
                    isSelected ? 'scale-125 ring-2 ring-slate-900 ring-offset-1' : 'opacity-70 hover:opacity-100 hover:scale-110'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <button
          onClick={() => (onNavigateToPractice ? onNavigateToPractice() : navigate('/learn'))}
          className="text-xs sm:text-sm font-black text-[#5B21B6] bg-white border-2 border-purple-200 hover:border-purple-300 rounded-full px-3 py-1.5 flex items-center gap-1 shadow-xs transition-colors"
        >
          <span>All Lessons</span>
          <span>→</span>
        </button>
      </div>

      {/* 5. 4 SQUARE TILES: 2 IN PROGRESS + 2 NOT STARTED */}
      {/* Mobile: 2x2 grid (grid-cols-2), Desktop: 4 in a row (md:grid-cols-4) */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-3 w-full lg:flex-1">
          {[0, 1, 2, 3].map((n) => (
            <div
              key={n}
              className="bg-white border border-slate-100 rounded-2xl sm:rounded-3xl w-full min-w-0 min-h-[170px] sm:min-h-[200px] lg:min-h-[150px] animate-pulse"
            />
          ))}
        </div>
      ) : fourChapters.length === 0 ? (
        <div className="bg-white rounded-3xl p-6 text-center border border-slate-100 shadow-sm">
          <span className="text-3xl mb-2 block">📚</span>
          <h3 className="text-base font-black text-slate-800">Ready to learn?</h3>
          <p className="text-xs font-bold text-slate-500 mt-1 mb-4">
            Jump into your first science lesson and start earning stars!
          </p>
          <button
            onClick={() => (onNavigateToPractice ? onNavigateToPractice() : navigate('/learn'))}
            className="bg-[#10B981] hover:bg-emerald-600 text-white font-black text-xs px-6 py-2.5 rounded-2xl shadow-[0_4px_0_0_#059669]"
          >
            Start Learning
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-4 lg:gap-3 w-full lg:flex-1">
          {fourChapters.map((ch, idx) => {
            const palette = paletteForTag(ch.homeTag) || CATCHY_PALETTES[(activePaletteIndex + idx) % CATCHY_PALETTES.length];
            const icon = ICONS_LIST[idx % ICONS_LIST.length];

            return (
              <div
                key={ch._id || idx}
                onClick={() => handleContinue(ch)}
                className={`relative rounded-2xl sm:rounded-3xl p-2.5 sm:p-4 lg:p-3 lgshort:p-2 border-2 transition-all flex flex-col justify-between cursor-pointer active:translate-y-[2px] ${palette.cardBg} w-full min-w-0 min-h-[170px] sm:min-h-[200px] lg:min-h-[150px] box-border ${palette.cardBorder} ${palette.cardShadow}`}
              >
                {/* Top Row: Icon + Status Badge */}
                <div className="flex items-center justify-between gap-1 w-full">
                  <div
                    className={`w-11 h-11 sm:w-12 sm:h-12 lg:w-11 lg:h-11 lg:text-2xl lgshort:w-7 lgshort:h-7 lgshort:text-base rounded-2xl flex items-center justify-center text-2xl sm:text-3xl shadow-xs shrink-0 transition-colors overflow-hidden ${palette.iconBg}`}
                  >
                    {(ch.iconEmoji || ch.iconUrl) ? <ChapterArt chapter={ch} imgClassName="w-8 h-8 sm:w-9 sm:h-9 lgshort:w-5 lgshort:h-5" /> : icon}
                  </div>

                  {/* Status Badge (a tag set from the admin takes this spot) */}
                  {ch.homeTag?.text ? (
                    <HomeTag tag={ch.homeTag} className="shrink-0 max-w-[65%] overflow-hidden text-ellipsis" />
                  ) : ch.isCompleted ? (
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-300 shrink-0">
                      ✓ Done
                    </span>
                  ) : ch.isCurrent ? (
                    <span className={`text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 lgshort:px-1.5 py-0.5 rounded-full shadow-xs flex items-center gap-1 shrink-0 ${palette.activeBadge}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse lgshort:hidden" /> Current
                    </span>
                  ) : ch.isInProgress ? (
                    <span className={`text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full shadow-2xs shrink-0 ${palette.inProgressBadge}`}>
                      {ch.pct}%
                    </span>
                  ) : (
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200/80 shrink-0">
                      New
                    </span>
                  )}
                </div>

                {/* Middle: Chapter Title */}
                <div className="my-auto py-1">
                  <h3
                    className="text-xs sm:text-sm md:text-[14px] lg:text-lg lgshort:text-sm font-black text-slate-900 leading-snug line-clamp-2 sm:line-clamp-3 break-words"
                    title={chapterName(ch.title)}
                  >
                    {chapterName(ch.title)}
                  </h3>
                </div>

                {/* Bottom: Progress Bar + Action Button */}
                <div className="mt-auto w-full flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] font-black text-slate-600">
                    <span className="truncate mr-1">
                      {ch.st.total > 0
                        ? (ch.isInProgress ? `${ch.st.completed} of ${ch.st.total} done` : `${ch.st.total} lessons`)
                        : (ch.isInProgress ? 'In Progress' : 'Start learning')}
                    </span>
                    {ch.isInProgress && (
                      <span className={`font-black shrink-0 ${palette.pctText}`}>
                        {ch.pct}%
                      </span>
                    )}
                  </div>

                  {/* Progress Track */}
                  <div
                    className={`w-full h-1.5 sm:h-2 rounded-full overflow-hidden ${
                      ch.isInProgress ? palette.progressTrack : 'bg-slate-100 border border-slate-200/60'
                    }`}
                  >
                    {ch.isInProgress ? (
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${palette.progressFill}`}
                        style={{ width: `${Math.max(ch.pct, 6)}%` }}
                      />
                    ) : (
                      <div className="h-full w-0" />
                    )}
                  </div>

                  {/* Action Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleContinue(ch);
                    }}
                    className={`w-full py-1.5 sm:py-2 rounded-xl font-black text-xs sm:text-[13px] lgshort:text-xs tracking-wide transition-all active:translate-y-[1px] active:shadow-none flex items-center justify-center gap-1 ${
                      ch.isCompleted
                        ? 'bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-[0_3px_0_0_#115E59]'
                        : palette.btn
                    }`}
                  >
                    <span>
                      {ch.isCompleted
                        ? 'Review'
                        : ch.isInProgress
                          ? 'Continue'
                          : 'Start'}
                    </span>
                    <span className="text-xs font-bold">→</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. STUDY WITH FRIENDS - phones keep it at the bottom; desktop shows it beside the banner */}
      {!onBackHome && renderStudyWithFriends('lg:hidden')}
    </div>
  );
}
