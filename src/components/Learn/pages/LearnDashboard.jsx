import LessonLanguageSwitch from '../LessonLanguageSwitch.jsx';
import AllChaptersButton from '../../ui/AllChaptersButton.jsx';
import { chapterName } from '../../../utils/chapterName.js';
import React, { useEffect, useState, useMemo, useLayoutEffect, useCallback, useRef } from "react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { useAccess } from "../../../context/AccessContext.jsx";
import { useShowPro } from "../../../hooks/useShowPro.js";
import { useNavigate, useLocation } from "react-router-dom";
import heroChar from "../../../assets/images/heroChar.webp";
import RevisionStar from "../quiz/RevisionStar.jsx";
import { ReviewProvider } from "../../../context/ReviewContext.jsx";
import { useStars } from '../../../context/StarsContext.jsx';

import authService from "../../../services/authService.js";
import { progressKey } from "../../../utils/progressKey.js";
// The animation library is fetched after the home screen is up, not before it

// Screens the dashboard switches to (tabs, popups) are loaded when first shown, not with the dashboard, so the
// first screen appears sooner. The common ones are fetched quietly once the dashboard is up (preloadTabs), so
// tapping a tab is still instant.
const lazyScreen = (load, fallback = null) => {
  const Inner = React.lazy(load);
  const Screen = (props) => <React.Suspense fallback={fallback}><Inner {...props} /></React.Suspense>;
  Screen.preload = () => load().catch(() => {});
  return Screen;
};
const TAB_FALLBACK = <div className="min-h-[60vh]" />;
const ExamDashboard = lazyScreen(() => import('../../features/ExamMode/ExamDashboard.jsx'), TAB_FALLBACK);
const MobileLeaderboard = lazyScreen(() => import("../../layout/MobileLeaderboard.jsx"), TAB_FALLBACK);
const DesktopLeaderboard = lazyScreen(() => import("../../layout/DesktopLeaderboard.jsx"), TAB_FALLBACK);
const DesktopMore = lazyScreen(() => import("../../layout/DesktopMore.jsx"), TAB_FALLBACK);
const MobileMore = lazyScreen(() => import("../../layout/MobileMore.jsx"), TAB_FALLBACK);
const HomeworkHub = lazyScreen(() => import("../../homework/HomeworkHub.jsx"), TAB_FALLBACK);
const ChallengesPage = lazyScreen(() => import("./ChallengesPage.jsx"), TAB_FALLBACK);
const PaywallModal = lazyScreen(() => import('../../features/Subscription/PaywallModal.jsx'));
const LessonLock = lazyScreen(() => import('../../features/Subscription/LessonLock.jsx'));
import { examLockOn } from '../../../utils/examLock.js';
const AllChaptersModal = lazyScreen(() => import('../modals/AllChaptersModal.jsx'));
const GitaLanding = lazyScreen(() => import('../../worlds/GitaLanding.jsx'), TAB_FALLBACK);
const SstLanding = lazyScreen(() => import('../../worlds/SstLanding.jsx'), TAB_FALLBACK);
const PlansPage = lazyScreen(() => import('../../worlds/PlansPage.jsx'), TAB_FALLBACK);
import NetworkError from "../../ui/NetworkError.jsx";
import SimpleLoading from '../../ui/SimpleLoading.jsx';
import HyLoader from '../../ui/HyLoader.jsx';
// The lesson map's loading lines (the cube loader, inside the page)
import { useExamMode } from '../../../hooks/useExamMode.js';
import MobileHome from "../../layout/MobileHome.jsx";
import BottomNavigation from "../../layout/BottomNavigation.jsx";
import DesktopHomeDashboard from "../../layout/DesktopHomeDashboard.jsx";
import DuolingoChapterView from "./DuolingoChapterView.jsx";
import TrialTimerBar from "../../features/Subscription/TrialTimerBar.jsx";
import { ProOfferHost } from "../../features/Subscription/ProOfferModal.jsx";
import OfferTag from "../../features/Subscription/OfferTag.jsx";
import paymentService from '../../../services/paymentService.js';
import { isUserAdmin } from '../../../utils/adminCheck.js';
import { vibrateLight, vibrateError } from '../../../utils/vibrationService.js';
import { clarityEventOnce } from '../../../utils/clarity.js';
import { useWorlds } from '../../../hooks/useWorlds.js';
import { GitaFreeBar } from '../../worlds/GitaOffer.jsx';
import { setLastWorld, getLastWorld, getLastGitaChapter, setLastGitaChapter, getLastSstChapter, setLastSstChapter, getLastLesson, setLastLesson } from '../../../utils/world.js';
const DASHBOARD_VERSION = "V5.1-FREQ-3";

// --- SVG Icons for the Dashboard ---
const LearnIcon = React.memo(() => (
  <svg
    className="w-7 h-7 md:w-8 md:h-8"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-3 2v5l-1-.75L15 9V4h2zm-3 0v5l-1-.75L12 9V4h2zm-3 0v5l-1-.75L9 9V4h2z"></path>
  </svg>
));
const ReviseIcon = React.memo(() => (
  <svg
    className="w-7 h-7 md:w-8 md:h-8"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5C21.27 7.61 17 4.5 12 4.5zm0 10c-2.48 0-4.5-2.02-4.5-4.5S9.52 5.5 12 5.5 16.5 7.52 16.5 10 14.48 14.5 12 14.5z"></path>
  </svg>
));
const ProfileIcon = React.memo(() => (
  <svg
    className="w-7 h-7 md:w-8 md:h-8"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"></path>
  </svg>
));
const LogoutIcon = () => (
  <svg
    className="w-7 h-7 md:w-8 md:h-8"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);
const StarIcon = React.memo(() => (
  <svg
    className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 lg:w-8 lg:h-8"
    viewBox="0 0 24 24"
    fill="currentColor"
  >
    <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z"></path>
  </svg>
));
const BookIcon = React.memo(() => (
  <svg className="w-10 h-10" viewBox="0 0 24 24" fill="currentColor">
    <path d="M18 2H6c-1.1 0-2 .9-2 2v16c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zM6 4h5v8l-2.5-1.5L6 12V4z"></path>
  </svg>
));
const HamburgerIcon = React.memo(() => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
    <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"></path>
  </svg>
));

const CloseIcon = React.memo(() => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"></path>
  </svg>
));

const FireIcon = React.memo(() => (
  <svg viewBox="0 0 16 16" className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10" fill="currentColor">
    <path d="M8 16c3.314 0 6-2 6-5.5 0-1.5-.5-4-2.5-6 .25 1.5-1.25 2-1.25 2C11 4 9 .5 6 0c.357 2 .5 4-2 6-1.25 1-2 2.729-2 4.5C2 14 4.686 16 8 16m0-1c-1.657 0-3-1-3-2.75 0-.75.25-2 1.25-3C6.125 10 7 10.5 7 10.5c-.375-1.25.5-3.25 2-3.5-.179 1-.25 2 1 3 .625.5 1 1.364 1 2.25C11 14 9.657 15 8 15" />
  </svg>
));

const PencilIcon = React.memo(() => (
  <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10" fill="currentColor">
    <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
  </svg>
));

const ComicDocIcon = React.memo(() => (
  <svg viewBox="0 0 24 24" className="w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10" fill="currentColor">
    <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 14H7v-2h10v2zm0-4H7v-2h10v2zm0-4H7V7h10v2z" />
  </svg>
));

const ChapterNavIcon = React.memo(() => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
    <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"></path>
  </svg>
));

const LockIcon = React.memo(() => (
  <svg className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7" viewBox="0 0 24 24" fill="currentColor">
    <path fillRule="evenodd" d="M12 1.5a5.25 5.25 0 00-5.25 5.25v3a3 3 0 00-3 3v6.75a3 3 0 003 3h10.5a3 3 0 003-3v-6.75a3 3 0 00-3-3v-3c0-2.9-2.35-5.25-5.25-5.25zm3.75 8.25v-3a3.75 3.75 0 00-7.5 0v3h7.5z" clipRule="evenodd" />
  </svg>
));

const NavHomeIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <polyline points="9 22 9 12 15 12 15 22" />
  </svg>
));

const NavExamIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <path d="M9 15l2 2 4-4" />
  </svg>
));

const NavPracticeIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
));

const NavRanksIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <rect x="6" y="4" width="12" height="10" rx="2" />
  </svg>
));

const NavChallengesIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
));

const NavProIcon = React.memo(({ active }) => (
  <svg className={`w-6 h-6 ${active ? 'text-white' : 'text-amber-500'}`} viewBox="0 0 24 24" fill="currentColor">
    <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
  </svg>
));

const NavMoreIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="3" y1="12" x2="21" y2="12" />
    <line x1="3" y1="6" x2="21" y2="6" />
    <line x1="3" y1="18" x2="21" y2="18" />
  </svg>
));

const NavHomeworkIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </svg>
));

const NavClassroomIcon = React.memo(({ active }) => (
  <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 21h18" />
    <path d="M5 21V7l7-4 7 4v14" />
    <path d="M9 10h1" />
    <path d="M14 10h1" />
    <path d="M9 14h1" />
    <path d="M14 14h1" />
  </svg>
));

// Cute bouncing "START" badge used above the active node
export const StartBadge = React.memo(({ color = "#2C6DEF" }) => (
  <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 z-[100] select-none pointer-events-none flex flex-col items-center animate-bounce">
    {/* DuoLingo Style Speech Bubble - White Background */}
    <div
      className="px-3 md:px-4 py-1.5 rounded-xl font-black tracking-widest bg-white shadow-[0_4px_0_0_rgba(0,0,0,0.1)] flex items-center justify-center border-2 border-gray-100 whitespace-nowrap text-xs md:text-sm"
      style={{ color: color }}
    >
      TAP TO PLAY
    </div>
    {/* Triangle pointer */}
    <div
      className="w-0 h-0 border-l-[8px] border-r-[8px] border-t-[8px] border-l-transparent border-r-transparent border-t-white -mt-0.5"
    />
  </div>
));

// PurchasedBadge — removed visible badge to keep the path clean.
// The green node color already indicates a purchased/unlocked lesson.
export const PurchasedBadge = React.memo(() => null);


export const PathNode = React.memo(({ status, onClick, disabled, color = "#2C6DEF", lightenFn, darkenFn, isDifficult = false, isDescriptive = false, isStory = false, offset = 0, isPaywallLocked = false, isPurchased = false, children }) => {
  const isCompleted = status === "completed";
  const isActive = status === "active";
  const isLocked = status === "locked";

  // Specialty modules use a red color theme
  const baseColor = (isDifficult || isDescriptive) ? "#FF4B4B" : color;

  // 3D Colors
  let topColor, bottomColor;

  if (isCompleted) {
    topColor = "#FACC15"; // Bright Yellow
    bottomColor = "#CA8A04"; // Darker Yellow/Gold
  } else if (isActive) {
    topColor = "#2563EB"; // Blue for next module to start
    bottomColor = "#1D4ED8"; // Darker Blue
  } else if (isPaywallLocked) {
    topColor = "#E5E7EB"; // same grey as a locked lesson; the lock icon shows it needs the pass
    bottomColor = "#9CA3AF";
  } else {
    topColor = "#E5E7EB"; // Light Gray (locked)
    bottomColor = "#9CA3AF"; // Darker Gray (locked)
  }

  const iconColor = isPaywallLocked || isLocked ? "text-gray-400" : "text-white";

  const sizeBase = "w-16 h-16 sm:w-18 sm:h-18 md:w-20 md:h-20 lg:w-22 lg:h-22";

  // Depth in pixels
  const depth = "6px";

  return (
    <div
      className="inline-flex items-center justify-center transition-transform duration-500 ease-in-out relative group"
      style={{ transform: `translateX(${offset}px)` }}
    >
      <div className={`relative ${sizeBase} transition-transform duration-100 active:translate-y-[4px]`}>
        {/* BOTTOM LAYER (DEPTH) */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            backgroundColor: bottomColor,
            transform: `translateY(${depth})`
          }}
        />

        {/* TOP LAYER (BUTTON FACE) */}
        <div
          onClick={onClick}
          className={`absolute inset-0 rounded-full flex items-center justify-center transform transition-all duration-75 shadow-[inset_0_2px_4px_rgba(255,255,255,0.3)] ${disabled ? "cursor-not-allowed" : "cursor-pointer hover:-translate-y-[2px]"
            } active:translate-y-[3px]`}
          style={{
            backgroundColor: topColor,
          }}
        >
          <div className={`${iconColor} drop-shadow-md transform transition-transform group-hover:scale-110 w-full h-full flex items-center justify-center`}>
            {isPaywallLocked ? (
              <LockIcon />
            ) : isDifficult ? (
              <FireIcon />
            ) : isDescriptive ? (
              <PencilIcon />
            ) : isStory ? (
              <ComicDocIcon />
            ) : (
              <StarIcon />
            )}
          </div>
        </div>
      </div>

      {/* RENDER BADGE ON TOP */}
      {children}
    </div>
  );
});

// Helper to calculate wave offset for each node (NOW STRAIGHT)
export const getWaveOffset = (index, isMobile) => {
  // User requested centered nodes (straight vertical line)
  return 0;
};

export const OrganicPathSvg = ({ nodesCount, color, rowSpacing, isMobile }) => {
  const svgW = isMobile ? 300 : 500;
  const center = svgW / 2;
  const count = Math.max(2, nodesCount);

  // Calculate points for the wave
  const points = [];
  for (let i = 0; i < count; i++) {
    points.push({
      x: center + getWaveOffset(i, isMobile),
      y: i * rowSpacing + 60
    });
  }

  // Draw smooth Bezier curve
  let pathData = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];

    // Control points for organic feel
    const cp1y = p0.y + rowSpacing * 0.5;
    const cp2y = p1.y - rowSpacing * 0.5;

    pathData += ` C ${p0.x} ${cp1y}, ${p1.x} ${cp2y}, ${p1.x} ${p1.y}`;
  }

  return null; // Dotted lines removed per request
};

// Looks up a chapter (by id or title) in the board's other classes, for chapters opened from
// "Explore other classes" in the All Chapters panel. Uses the same cached curriculum calls.
async function findChapterInOtherClasses(cur, board, subject, ownClass, wanted) {
  const own = String(ownClass ?? '').replace(/\D/g, '');
  const classes = (await cur.listClasses(board))?.data || [];
  for (const cls of classes) {
    if (!cls?.name || String(cls.name).replace(/\D/g, '') === own) continue;
    const list = (await cur.listChapters(board, subject, { classTitle: cls.name }))?.data || [];
    const hit = list.find((c) => c && (String(c._id) === String(wanted) || String(c.title) === String(wanted)));
    if (hit) return { ...hit, _id: String(hit._id), classLevel: String(cls.name) };
  }
  return null;
}

// Duolingo-style path layout. The admin panel can force it on or off per chapter; on 'auto' it's
// Chapter 9, Chapter 11, and modern multi-unit chapters
const isPathChapter = (mapStyle, chapterId, chapterTitle, visibleUnits) => {
  const title = String(chapterTitle || '').toLowerCase();
  return mapStyle === 'path' || (mapStyle !== 'classic' && (
    String(chapterId) === '6ad8be61e323d9a75e28c0d5' || // Chapter 9: Life Processes
    String(chapterId) === '6ab0db4316293cf7bf7f88bb' || // Chapter 11: Light
    title.includes('light') ||
    title.includes('life processes') ||
    title.includes('v12 test') ||
    (visibleUnits && visibleUnits.length >= 5)));
};

const LearnDashboard = ({ onboardingData }) => {
  const { logout, user, loading: authLoading, updateUser } = useAuth();
  // Once the trial is over, lessons the learner has not played yet are locked behind the pass
  const { access, refresh: refreshAccess } = useAccess();
  // The Gita world is live (for this user) once a Gita chapter is published; admins see it with drafts
  const { gitaLive, sstLive, sstChapters } = useWorlds();
  const examMode = useExamMode();
  const showPro = useShowPro();
  const playedModuleSet = useMemo(() => new Set(access?.playedModuleIds || []), [access?.playedModuleIds]);
  const { resetModuleLedger, stars, syncFromServer, setTotal } = useStars();
  const navigate = useNavigate();
  const location = useLocation();

  const [progress, setProgress] = useState([]);
  // Derive active tab from URL path — no useState needed
  const activeTab = (() => {
    const p = location.pathname;
    if (p === '/learn') return 'learn';
    if (p === '/homework' || p === '/home-work' || p === '/classroom' || p === '/classrooms') return 'homework';
    if (p === '/ranks') return 'ranks';
    if (p === '/challenges') return 'challenges';
    if (p === '/more') return 'more';
    if (p === '/exam') return 'exam';
    if (p === '/subscription' || p === '/pricing') return 'subscription';
    if (p === '/gita') return 'gita';
    if (p === '/sst') return 'sst';
    if (p === '/science') return 'science';
    if (p === '/plans') return 'plans';
    return 'home'; // /home or anything else
  })();
  // Home picks a world; Learn is that world's page (Science or Gita) and its chapter maps
  const sideHome = activeTab === 'home';
  const sideLearn = activeTab === 'learn' || activeTab === 'sst' || (gitaLive && (activeTab === 'science' || activeTab === 'gita'));
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [chaptersList, setChaptersList] = useState([]);
  // A chapter opened from another class via "Explore other classes" (not in chaptersList)
  const [otherClassChapter, setOtherClassChapter] = useState(null);
  const findActiveChapter = () =>
    chaptersList.find((c) => String(c._id) === String(chapterId)) ||
    (otherClassChapter && String(otherClassChapter._id) === String(chapterId) ? otherClassChapter : null) ||
    chaptersList[0];
  const [moduleTitle, setModuleTitle] = useState("");
  const [modulesList, setModulesList] = useState([]); // fetched modules for this chapter
  const [unitTitle, setUnitTitle] = useState("");
  const [unitsList, setUnitsList] = useState([]);
  const [unitModulesMap, setUnitModulesMap] = useState({}); // { unitId: Module[] }
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [hoveredUnitModule, setHoveredUnitModule] = useState(null);

  // Leaderboard states
  const [leaderboardSchool, setLeaderboardSchool] = useState("");
  const [leaderboardData, setLeaderboardData] = useState([]);
  const [homeRankBoard, setHomeRankBoard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState(false);
  const [leaderboardSearched, setLeaderboardSearched] = useState(false);
  const [schoolSuggestions, setSchoolSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isManualSchoolInput, setIsManualSchoolInput] = useState(false);
  const [isChangingSchool, setIsChangingSchool] = useState(false);
  const [weeklyStars, setWeeklyStars] = useState(0);
  const [leaderboardTimeframe, setLeaderboardTimeframe] = useState("weekly"); // "weekly" or "total"
  const [leaderboardMetric, setLeaderboardMetric] = useState("points"); // "points" or "streak"
  const [leaderboardScope, setLeaderboardScope] = useState("school"); // "school" or "global"
  const [showMobileLeaderboard, setShowMobileLeaderboard] = useState(false);

  // Paywall & Subscription State
  const [userSubStatus, setUserSubStatus] = useState(null);
  const [showPaywallModal, setShowPaywallModal] = useState(false);
  // Which pass the pop-up sells: 'science' (Pro) or 'sst' (the SST Pass)
  const [paywallWorld, setPaywallWorld] = useState('science');
  const [selectedPaywallModule, setSelectedPaywallModule] = useState(null);
  const [showPurchasedModal, setShowPurchasedModal] = useState(false);
  const [showProgressionWarning, setShowProgressionWarning] = useState(false);

  const fetchUserSubStatus = useCallback(async () => {
    try {
      const status = await paymentService.getUserStatus();
      setUserSubStatus(status);
    } catch (e) {
      console.warn('Failed to load user subscription status:', e);
    }
  }, []);

  useEffect(() => {
    fetchUserSubStatus();
  }, [fetchUserSubStatus, user?._id]);

  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'admin_view_mode') fetchUserSubStatus();
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [fetchUserSubStatus]);

  const isSubscribed = useMemo(() => {
    const adminMode = localStorage.getItem('admin_view_mode') || 'admin';
    const isAdminView = user?.role === 'admin' && adminMode !== 'student';
    if (isAdminView) return true;
    return Boolean(
      userSubStatus &&
      (userSubStatus.status === 'active_subscription' || userSubStatus.status === 'canceled') &&
      userSubStatus.currentPeriodEnd &&
      new Date(userSubStatus.currentPeriodEnd) > new Date()
    );
  }, [user?.role, userSubStatus]);

  const hasActivePlan = useMemo(() => {
    return Boolean(
      userSubStatus &&
      (userSubStatus.status === 'active_subscription' || userSubStatus.status === 'canceled') &&
      userSubStatus.currentPeriodEnd &&
      new Date(userSubStatus.currentPeriodEnd) > new Date()
    );
  }, [userSubStatus]);

  const purchasedModuleSet = useMemo(() => {
    const set = new Set();
    if (userSubStatus?.purchasedModules?.length) {
      userSubStatus.purchasedModules.forEach(m => {
        if (m.moduleId) set.add(String(m.moduleId));
        else if (typeof m === 'string') set.add(String(m));
      });
    }
    return set;
  }, [userSubStatus]);

  const purchasedChapterSet = useMemo(() => {
    const set = new Set();
    if (userSubStatus?.purchasedChapters?.length) {
      userSubStatus.purchasedChapters.forEach(c => {
        const id = c.chapterId || (typeof c === 'string' ? c : null);
        const isValid = !c.expiresAt || new Date(c.expiresAt) > new Date();
        if (id && isValid) set.add(String(id));
      });
    }
    if (userSubStatus?.homeworkFreeChapters?.length) {
      userSubStatus.homeworkFreeChapters.forEach(ch => {
        const id = ch?.chapterId || (typeof ch === 'string' ? ch : null);
        if (id) set.add(String(id));
      });
    }
    return set;
  }, [userSubStatus]);

  const rowSpacing = 110;
  const [isMobileLayout, setIsMobileLayout] = useState(window.innerWidth < 768);
  const [progressUpdateTrigger, setProgressUpdateTrigger] = useState(0);
  
  // Refs for stable identity in callbacks
  const starsRef = React.useRef(stars);
  const weeklyStarsRef = React.useRef(weeklyStars);
  
  useEffect(() => {
    starsRef.current = stars;
  }, [stars]);
  
  useEffect(() => {
    weeklyStarsRef.current = weeklyStars;
  }, [weeklyStars]);
  useEffect(() => {
    const handleResize = () => setIsMobileLayout(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Track dashboard view
  useEffect(() => {
    window.hyTrack?.('home_viewed', { "class": user?.classLevel || "unknown_class" });
  }, [user]);

  const [showChapters, setShowChapters] = useState(false);
  // The chapters popup is loaded the first time it opens, then kept (so it can animate closed and reopen fast)
  const chaptersOpenedRef = useRef(false);
  if (showChapters) chaptersOpenedRef.current = true;
  // Once the dashboard is up, quietly fetch the screens students open most, so tapping them is instant
  useEffect(() => {
    const go = () => {
      const narrow = window.innerWidth < 768;
      [narrow ? MobileLeaderboard : DesktopLeaderboard, narrow ? MobileMore : DesktopMore, PlansPage, AllChaptersModal, PaywallModal]
        .forEach((screen) => screen.preload());
    };
    const t = setTimeout(() => (window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 4000 }) : go()), 2500);
    return () => clearTimeout(t);
  }, []);
  const [chapterStats, setChapterStats] = useState({}); // { [chapterId]: { total, completed } }
  const [showSchoolPrompt, setShowSchoolPrompt] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const [adminViewMode, setAdminViewMode] = useState(() => {
    try {
      return localStorage.getItem('admin_view_mode') || 'admin';
    } catch {
      return 'admin';
    }
  });

  // Whether a lesson shows the Pro lock: the free trial is over and the lesson was never played. Lessons the
  // server marks accessFree (Admin → Payments → Chapter Access) stay open for everyone after the trial too;
  // lessons it marks accessPro ("Pro only") are locked for anyone without Pro, also during the trial.
  const lessonPaywall = (mod, isCompleted) => {
    if (!mod?._id || isCompleted || mod.accessFree) return false;
    if (playedModuleSet.has(String(mod._id))) return false;
    if (user?.role === 'admin' && adminViewMode !== 'student' && !access?.testView) return false;
    // Gita: each chapter is bought on its own
    if (mod.accessGita) return Boolean(access) && access.state !== 'open' && !access?.gita?.hasPass &&
      !(access?.gita?.ownedChapters || []).includes(String(mod.chapterId?._id || mod.chapterId || ''));
    // SST: one SST Pass opens every SST chapter; while the SST free trial runs (or before it starts) lessons are
    // open, and lessons played in it stay open
    if (mod.accessSst) {
      const sx = access?.sst || {};
      if (!access || access.state === 'open' || sx.hasPass) return false;
      if ((sx.playedModuleIds || []).includes(String(mod._id))) return false;
      return !(sx.trialState === 'trial_not_started' || sx.trialState === 'trial_active');
    }
    if (mod.accessPro) return Boolean(access) && access.state !== 'pass' && access.state !== 'open';
    return Boolean(access?.locked);
  };

  useEffect(() => {
    const handleViewModeChange = () => {
      const mode = localStorage.getItem('admin_view_mode') || 'admin';
      setAdminViewMode(mode);
    };
    window.addEventListener('adminViewModeChanged', handleViewModeChange);
    return () => window.removeEventListener('adminViewModeChanged', handleViewModeChange);
  }, []);

  // 3-Day School Prompt Logic
  useEffect(() => {
    if (!user || user.school) return;

    try {
      const today = new Date().toDateString();
      const lastDate = localStorage.getItem('hoshi_school_prompt_last_date');
      let visits = parseInt(localStorage.getItem('hoshi_school_prompt_visits') || '0', 10);

      if (lastDate !== today) {
        visits += 1;
        localStorage.setItem('hoshi_school_prompt_visits', visits.toString());
        localStorage.setItem('hoshi_school_prompt_last_date', today);
      }

      if (visits > 0 && visits % 3 === 0) {
        const promptedToday = localStorage.getItem('hoshi_school_prompt_shown_today') === today;
        if (!promptedToday) {
          setShowSchoolPrompt(true);
          localStorage.setItem('hoshi_school_prompt_shown_today', today);
        }
      }
    } catch (e) {
      console.warn('Could not read school prompt state', e);
    }
  }, [user]);

  // Simple scroll position preservation using sessionStorage
  const saveScrollPosition = () => {
    try {
      const scrollContainer = document.getElementById("tree-scroll-container");
      if (scrollContainer) {
        const scrollTop = scrollContainer.scrollTop;
        sessionStorage.setItem('dashboardScrollPos', scrollTop.toString());
        console.log('[Scroll Preservation] Saved scroll position:', scrollTop);
      }
    } catch (error) {
      console.warn('[Scroll Preservation] Failed to save scroll position:', error);
    }
  };
  const tips = [
    "Short lessons win! Finish one star, then take a mini break.",
    "Try to explain the concept to a friend or toy. Teaching helps!",
    "Stuck? Rewatch once and try again. Practice makes progress!",
    "Earn more stars to unlock revision power-ups.",
  ];
  const [tipIndex, setTipIndex] = useState(0);
  const [tipHidden, setTipHidden] = useState(false);
  const [streak, setStreak] = useState(1);
  const [showConfetti, setShowConfetti] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  // Clarity funnel: the home / lesson data has loaded and is showing (once per session)
  useEffect(() => { if (!isLoading && !fetchError && chaptersList.length > 0) clarityEventOnce('content_loaded'); }, [isLoading, fetchError, chaptersList.length]);
  const [statsLoading, setStatsLoading] = useState(false);
  // Track when the first fetch completes to avoid false "No units" while fetching
  const [hasFetched, setHasFetched] = useState(false);

  // Subject change functionality
  const [showSubjectModal, setShowSubjectModal] = useState(false);
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [subjectChanging, setSubjectChanging] = useState(false);

  // Stars sync is handled by StarsContext and AuthContext.

  // Fetch weekly stars periodically (initial fetch is handled in main loadDashboardData Promise.all)
  useEffect(() => {
    if (!user?._id) return;
    const fetchWeekly = async () => {
      try {
        const response = await authService.getSummary({ userId: user._id, days: 7 });
        if (response?.data?.totalPoints !== undefined) {
          const timeSeries = response.data.timeSeries || [];
          const weeklySum = timeSeries.reduce((acc, curr) => acc + (curr.points || 0), 0);
          setWeeklyStars(weeklySum);
        }
      } catch (error) {
        console.warn('Failed to fetch weekly stars:', error);
      }
    };
    // Only while the app is on screen: no requests while it sits in the background. Coming back after a
    // minute or more refreshes once straight away.
    let last = Date.now();
    const tick = () => {
      if (document.hidden) return;
      last = Date.now();
      fetchWeekly();
    };
    const onVisible = () => { if (!document.hidden && Date.now() - last >= 60000) tick(); };
    const interval = setInterval(tick, 60000);
    document.addEventListener('visibilitychange', onVisible);
    return () => { clearInterval(interval); document.removeEventListener('visibilitychange', onVisible); };
  }, [user?._id, stars]);

  // Palette for per-unit theming
  const unitPalette = ["#2C6DEF", "#58CC02", "#CE82FF", "#00CD9C"];
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const hexToRgb = (hex) => {
    const h = hex.replace('#', '');
    const bigint = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
    return { r: (bigint >> 16) & 255, g: (bigint >> 8) & 255, b: bigint & 255 };
  };
  const rgbToHex = ({ r, g, b }) => {
    const toHex = (v) => v.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  };
  const lighten = (hex, amount = 0.25) => {
    const { r, g, b } = hexToRgb(hex);
    const rr = clamp(Math.round(r + (255 - r) * amount), 0, 255);
    const gg = clamp(Math.round(g + (255 - g) * amount), 0, 255);
    const bb = clamp(Math.round(b + (255 - b) * amount), 0, 255);
    return rgbToHex({ r: rr, g: gg, b: bb });
  };
  const darken = (hex, amount = 0.15) => {
    const { r, g, b } = hexToRgb(hex);
    const rr = clamp(Math.round(r * (1 - amount)), 0, 255);
    const gg = clamp(Math.round(g * (1 - amount)), 0, 255);
    const bb = clamp(Math.round(b * (1 - amount)), 0, 255);
    return rgbToHex({ r: rr, g: gg, b: bb });
  };
  const withAlpha = (hex, alpha = 0.6) => {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  // Session cache for per-chapter unit modules to reduce re-fetch latency
  const cacheKeyForChapter = (chapterId) => `unit_modules_cache_v1__${chapterId}`;
  const loadUnitModulesCache = (chapterId) => {
    try {
      return JSON.parse(sessionStorage.getItem(cacheKeyForChapter(chapterId)) || "{}") || {};
    } catch (_) {
      return {};
    }
  };
  const saveUnitModulesCache = (chapterId, map) => {
    try {
      sessionStorage.setItem(cacheKeyForChapter(chapterId), JSON.stringify(map || {}));
    } catch (_) { }
  };

  // Cache units list per chapter to hydrate UI immediately
  const unitsKeyForChapter = (chapterId) => `unit_list_cache_v1__${chapterId}`;
  const loadUnitsCache = (chapterId) => {
    try {
      return JSON.parse(sessionStorage.getItem(unitsKeyForChapter(chapterId)) || "[]") || [];
    } catch (_) {
      return [];
    }
  };
  const saveUnitsCache = (chapterId, units) => {
    try {
      sessionStorage.setItem(unitsKeyForChapter(chapterId), JSON.stringify(units || []));
    } catch (_) { }
  };

  // Pull subject/board from user or onboardingData - MOVED UP TO FIX INITIALIZATION ORDER
  const selectedBoard = onboardingData?.board || user?.board || "CBSE";
  const subjectName = onboardingData?.subject || user?.subject || "Science";
  // Get preferred chapter ID from URL, localStorage, onboardingData, or user
  const getPreferredChapterId = () => {
    const params = new URLSearchParams(location.search);
    const urlChapterId = params.get("chapterId");
    if (urlChapterId) return urlChapterId;
    // The map after a lesson (a bare /learn): the Gita chapter when Gita is the world the learner is in
    if (location.pathname === '/learn' && gitaLive && getLastWorld(user) === 'gita' && getLastGitaChapter(user)) return getLastGitaChapter(user);
    if (location.pathname === '/learn' && sstLive && getLastWorld(user) === 'sst' && getLastSstChapter(user)) return getLastSstChapter(user);

    // Check localStorage for last selected chapter ID
    try {
      const stored = localStorage.getItem(`last_selected_chapter_${user?._id || 'anon'}_${subjectName}`);
      if (stored) return stored;
    } catch (_) { }

    // Fall back to user chapter (title) or onboardingData chapter
    return onboardingData?.chapter || user?.chapter || null;
  };
  const preferredChapterId = getPreferredChapterId();

  // Opens a lesson from a map and remembers it, so Home can offer "Continue" straight into it
  const openLesson = (url, mod) => {
    const ch = findActiveChapter();
    setLastLesson(user, {
      id: String(mod?._id || ''),
      title: String(mod?.title || '').trim(),
      url,
      chapterId: String(ch?._id || chapterId || ''),
      chapterTitle: chapterName(ch?.title || chapterTitle || ''),
      world: ['gita', 'sst'].includes(ch?.world) ? ch.world : 'science',
    });
    navigate(url);
  };

  const handleChapterSelect = useCallback(async (ch) => {
    if (!ch || (ch.title && ch.title.includes('(Coming Soon)'))) return;
    setShowChapters(false);
    // SST chapters open on their own map; the Science chapter saved on the profile stays as it is
    if (ch?._id && ch.world === 'sst') {
      window.hyTrack?.('click_chapter', { chapter_title: ch.title, world: 'sst' });
      navigate(`/learn?chapterId=${encodeURIComponent(ch._id)}&world=sst`, { replace: false });
      setChapterId(ch._id);
      setChapterTitle(ch.title);
      return;
    }
    if (ch?._id) {
      window.hyTrack?.('click_chapter', { chapter_title: ch.title });
      navigate(`/learn?chapterId=${encodeURIComponent(ch._id)}`, { replace: false });
      setChapterId(ch._id);
      setChapterTitle(ch.title);

      if (user?._id) {
        try {
          const response = await authService.updateProfile({
            userId: user._id,
            chapter: ch.title,
          });
          const updatedUser = response?.data ? { ...user, ...response.data } : { ...user, chapter: ch.title, chapterId: ch._id };
          try {
            localStorage.setItem(`last_selected_chapter_${user._id}_${subjectName}`, ch._id);
            if (updateUser) updateUser(updatedUser);
            else localStorage.setItem('user', JSON.stringify(updatedUser));
          } catch (e) { console.warn('Failed to update user state:', e); }
        } catch (error) {
          console.error('Failed to save chapter to database:', error);
          try { localStorage.setItem(`last_selected_chapter_${user._id}_${subjectName}`, ch._id); } catch (_) { }
        }
      } else {
        try { localStorage.setItem(`last_selected_chapter_anon_${subjectName}`, ch._id); } catch (_) { }
      }
    }
  }, [user, subjectName, navigate, updateUser]);

  // Helpers: local persistence for lesson completion - NOW USING COMPOSITE KEYS
  const userScopedKey = (base) => `${base}__${user?._id || 'anon'}__${subjectName || 'unknown'}`;
  const chapterScopedKey = (base, chapterId) => chapterId ? `${base}__${user?._id || 'anon'}__${subjectName || 'unknown'}__${chapterId}` : userScopedKey(base);
  const LS_KEY_BASE_V1 = "lesson_progress_v1"; // Old format (backward compatibility)
  const LS_KEY_BASE_V2 = "lesson_progress_v2"; // New format with composite keys
  const LS_IDS_KEY_BASE = "lesson_completed_ids_v1";
  const USE_LOCAL_PROGRESS = true; // enable client-side caching so stars shift immediately
  // When progress / finished lessons last came from the server. The catch-up refreshes below skip asking again
  // within 10 s of the main load (they used to repeat both requests half a second after every Home open).
  const lastServerSyncRef = useRef({ progress: 0, completed: 0 });
  const FRESH_MS = 10000;

  // Load completed composite keys (new format) - recalculate key each time to ensure user is available
  const loadCompletedCompositeKeys = () => {
    if (!USE_LOCAL_PROGRESS) return new Set();
    try {
      const LS_KEY_V2 = userScopedKey(LS_KEY_BASE_V2);
      const raw = localStorage.getItem(LS_KEY_V2);
      if (raw) {
        const store = JSON.parse(raw);
        return new Set(store.completedKeys || []);
      }
      return new Set();
    } catch (_) {
      return new Set();
    }
  };

  // Legacy loadLocalProgress for backward compatibility
  const loadLocalProgress = (chapterId = null) => {
    if (!USE_LOCAL_PROGRESS) return {};
    try {
      // Try chapter-specific key first if chapterId is provided
      if (chapterId) {
        const chapterKey = chapterScopedKey(LS_KEY_BASE_V1, chapterId);
        let raw = localStorage.getItem(chapterKey);
        if (raw) {
          return JSON.parse(raw);
        }
      }
      // Try user-scoped key (v1)
      const LS_KEY_V1 = userScopedKey(LS_KEY_BASE_V1);
      let raw = localStorage.getItem(LS_KEY_V1);
      if (raw) {
        return JSON.parse(raw);
      }
      // Fallback to non-scoped key for backward compatibility
      raw = localStorage.getItem(LS_KEY_BASE_V1);
      if (raw) {
        return JSON.parse(raw);
      }
      return {};
    } catch (_) {
      return {};
    }
  };
  const saveLocalProgress = (data, chapterId = null) => {
    if (!USE_LOCAL_PROGRESS) return;
    try {
      if (chapterId) {
        // Save to chapter-specific key
        const chapterKey = chapterScopedKey(LS_KEY_BASE_V2, chapterId);
        localStorage.setItem(chapterKey, JSON.stringify(data));
      }
      // Also save to user-scoped key for backward compatibility
      const LS_KEY = userScopedKey(LS_KEY_BASE_V2);
      localStorage.setItem(LS_KEY, JSON.stringify(data));
    } catch (_) { }
  };
  const markIndexCompletedLocal = (unitId, index, chapterId = null) => {
    if (!USE_LOCAL_PROGRESS) return;
    const store = loadLocalProgress(chapterId);
    // Use chapter-specific key if available, otherwise use unitId or default
    const key = chapterId ? `chapter_${chapterId}` : (unitId || "default");
    const set = new Set(store[key] || []);
    set.add(index);
    store[key] = Array.from(set);
    saveLocalProgress(store, chapterId);
    // Optimistically advance current progress state so UI updates immediately
    try {
      setProgress((prev) => {
        // clone to avoid mutation
        const next = Array.isArray(prev) ? [...prev] : [];
        const chapterIdx = typeof index === 'number' ? index + 1 : null;
        if (chapterIdx != null) {
          const exists = next.find((p) => p?.chapter === chapterIdx && p?.subject === subjectName);
          if (exists) {
            exists.conceptCompleted = true;
          } else {
            next.push({ chapter: chapterIdx, subject: subjectName, conceptCompleted: true });
          }
        }
        return next;
      });
    } catch (_) { }
  };
  // Track completion by moduleId as well for robustness across ordering - Module IDs are globally unique, so no chapter scoping needed
  const LS_IDS_KEY = userScopedKey(LS_IDS_KEY_BASE);
  const loadCompletedIds = () => {
    if (!USE_LOCAL_PROGRESS) return new Set();
    try {
      // Try user-scoped key first
      let raw = localStorage.getItem(LS_IDS_KEY);
      if (raw) {
        const arr = JSON.parse(raw);
        return new Set(arr);
      }
      // Fallback to non-scoped key for backward compatibility
      raw = localStorage.getItem(LS_IDS_KEY_BASE);
      if (raw) {
        const arr = JSON.parse(raw);
        return new Set(arr);
      }
      return new Set();
    } catch (_) {
      return new Set();
    }
  };
  const addCompletedId = (moduleId) => {
    if (!USE_LOCAL_PROGRESS) return;
    try {
      const set = loadCompletedIds();
      if (moduleId) set.add(String(moduleId));
      localStorage.setItem(LS_IDS_KEY, JSON.stringify(Array.from(set)));
    } catch (_) { }
  };

  // Function to clear false completions and reset progress
  const clearFalseCompletions = () => {
    if (!USE_LOCAL_PROGRESS) return;
    try {
      console.log('[Progress Reset] Clearing false completions...');

      // Clear all local storage progress
      const LS_KEY_V2 = userScopedKey(LS_KEY_BASE_V2);
      localStorage.removeItem(LS_KEY_V2);
      localStorage.removeItem(LS_IDS_KEY);
      localStorage.removeItem(LS_KEY_BASE_V1);
      localStorage.removeItem(LS_IDS_KEY_BASE);

      // Reset progress state to only database data
      if (user?._id) {
        // Keep only database progress, clear local additions
        const serverCompletedSet = new Set(
          (progress || [])
            .filter((p) => p?.conceptCompleted)
            .map((p) => (p?.chapter ? p.chapter - 1 : -1))
            .filter((i) => i >= 0)
        );

        // Only keep server-verified completions in local storage
        const store = { default: Array.from(serverCompletedSet) };
        saveLocalProgress(store);

        // Only keep server-verified completed IDs
        const newCompletedIds = new Set();
        modulesList.forEach((mod, index) => {
          if (serverCompletedSet.has(index) && mod?._id) {
            newCompletedIds.add(String(mod._id));
          }
        });
        localStorage.setItem(LS_IDS_KEY, JSON.stringify(Array.from(newCompletedIds)));

        console.log('[Progress Reset] Reset to database-only progress:', {
          serverCompleted: Array.from(serverCompletedSet),
          completedIds: Array.from(newCompletedIds)
        });
      }

      // Force UI update
      setProgressUpdateTrigger(prev => prev + 1);
    } catch (error) {
      console.error('[Progress Reset] Error:', error);
    }
  };

  // Function to sync and fix progress discrepancies - Database is primary source
  const syncProgress = async () => {
    if (!USE_LOCAL_PROGRESS) return;
    try {
      // First, try to refresh progress from database
      if (user?._id && Date.now() - lastServerSyncRef.current.progress >= FRESH_MS) {
        try {
          const response = await authService.getProgress(user._id);
          lastServerSyncRef.current.progress = Date.now();
          if (response?.data) {
            // CRITICAL FIX: Filter progress by current subject to prevent collision
            const subjectProgress = response.data.filter(p => p.subject === subjectName);
            setProgress(subjectProgress);
            console.log('[Progress Sync] Refreshed from database for subject:', subjectName, subjectProgress);
          }
        } catch (error) {
          console.warn('[Progress Sync] Failed to refresh from database:', error);
        }
      }

      const serverCompletedSet = new Set(
        (progress || [])
          .filter((p) => p?.conceptCompleted && p?.subject === subjectName)
          .map((p) => (p?.chapter ? p.chapter - 1 : -1))
          .filter((i) => i >= 0)
      );

      const localProgress = loadLocalProgress();
      const completedIdSet = loadCompletedIds();

      // Sync local progress with server progress (database is source of truth)
      const store = { ...localProgress };
      const key = "default";
      const localSet = new Set(store[key] || []);

      // Add server-completed items to local storage
      serverCompletedSet.forEach(index => {
        localSet.add(index);
      });

      store[key] = Array.from(localSet);
      saveLocalProgress(store);

      // CRITICAL FIX: Use completedModules from backend instead of chapter-level completion
      // This prevents marking ALL modules in a chapter as completed when only some are done
      const newCompletedIds = new Set(completedIdSet);
      if (progress && Array.isArray(progress)) {
        progress.forEach((p) => {
          if (p?.subject === subjectName && Array.isArray(p?.completedModules)) {
            p.completedModules.forEach((moduleId) => {
              if (moduleId) newCompletedIds.add(String(moduleId));
            });
          }
        });
      }
      localStorage.setItem(LS_IDS_KEY, JSON.stringify(Array.from(newCompletedIds)));

      // Force UI update
      setProgressUpdateTrigger(prev => prev + 1);

      console.log('[Progress Sync] Synced progress:', {
        serverCompleted: Array.from(serverCompletedSet),
        localCompleted: Array.from(localSet),
        completedIds: Array.from(newCompletedIds)
      });
    } catch (error) {
      console.error('[Progress Sync] Error:', error);
    }
  };


  // State to track available boards/subjects for fallback
  const [availableBoards, setAvailableBoards] = useState([]);
  const [availableSubjects, setAvailableSubjects] = useState([]);

  // Immediate fallback for new users to prevent black page
  const isNewUser = !user?.board && !user?.subject && !onboardingData?.board && !onboardingData?.subject;
  const [showImmediateFallback, setShowImmediateFallback] = useState(false);

  // Immediate fallback for new users to prevent black page
  useEffect(() => {
    if (!authLoading && isNewUser && unitsList.length === 0 && modulesList.length === 0) {
      console.log('Dashboard: Showing immediate fallback for new user');
      setShowImmediateFallback(true);
      // Set immediate dummy content
      const dummyChapter = {
        _id: 'immediate-dummy-chapter',
        title: 'Welcome to Learning!',
        subjectId: null,
        order: 1
      };
      setChaptersList([dummyChapter]);
      setUnitsList([
        { _id: 'dummy-unit-1', title: 'Getting Started', order: 1 }
      ]);
      setModulesList([
        { _id: 'dummy-mod-1', title: 'Explore the App', unitId: 'dummy-unit-1', order: 1, type: 'concept' }
      ]);
      setItemsMap({
        'dummy-mod-1': [
          { _id: 'dummy-item-1', title: 'Welcome Module', type: 'concept' }
        ]
      });
    }
  }, [authLoading, isNewUser, unitsList.length, modulesList.length]);



  useEffect(() => {
    // Defer data loading until auth state resolves to avoid fetching with wrong defaults
    if (authLoading) return;
    const load = async () => {
      try {
        setFetchError(false);
        setIsLoading(true);
        console.log('Dashboard: Starting load...', {
          user: user?._id,
          selectedBoard,
          subjectName,
          authLoading,
          onboardingData
        });
        // Import curriculumService concurrently (authService is statically imported at top)
        const curMod = await import("../../../services/curriculumService.js");
        const svc = authService;
        const cur = curMod.default;

        // For new users without preferences, fetch available boards and subjects first
        let finalBoard = selectedBoard;
        let finalSubject = subjectName;

        // Check if user has no preferences (new user)
        const isNewUser = !user?.board && !user?.subject && !onboardingData?.board && !onboardingData?.subject;
        console.log('Dashboard: User preference check', {
          isNewUser,
          userBoard: user?.board,
          userSubject: user?.subject,
          onboardingBoard: onboardingData?.board,
          onboardingSubject: onboardingData?.subject
        });

        if (isNewUser) {
          console.log('Dashboard: New user detected, fetching available options...');
          try {
            const ac = new AbortController();
            const [boardsResp, subjectsResp] = await Promise.all([
              cur.listBoards({ signal: ac.signal }),
              cur.listSubjects(selectedBoard, { signal: ac.signal })
            ]);
            const boards = boardsResp?.data || [];
            const rawSubjects = subjectsResp?.data || [];
            const subjects = rawSubjects.filter((s, i, arr) => arr.findIndex(t => t.name === s.name) === i);
            console.log('Dashboard: Available options fetched', { boards: boards.length, subjects: subjects.length });
            setAvailableBoards(boards);
            setAvailableSubjects(subjects);

            // Default to CBSE for new users
            const cbseBoard = boards.find(b => (b.name || b.title || '').toUpperCase() === 'CBSE');
            if (cbseBoard) {
              finalBoard = cbseBoard.name || cbseBoard.title || 'CBSE';
            } else if (boards.length > 0) {
              finalBoard = boards[0].name;
            } else {
              finalBoard = 'CBSE';
            }

            const scienceSubj = subjects.find(s => (s.name || s.title || '').toLowerCase().includes('science'));
            if (scienceSubj) {
              finalSubject = scienceSubj.name || scienceSubj.title || 'Science';
            } else if (subjects.length > 0) {
              finalSubject = subjects[0].name;
            } else {
              finalSubject = 'Science';
            }
            console.log('Dashboard: Assigned default options for user', { finalBoard, finalSubject });
          } catch (e) {
            console.warn('Dashboard: Failed to fetch available options, using defaults', e);
          }
        }

        const ac2 = new AbortController();
        const validUserId = typeof user?._id === 'string' && user._id.length >= 8 && user._id !== 'undefined' ? user._id : null;
        const extraChapterParams = user?._id
          ? { userId: user._id, classTitle: user?.classLevel || user?.classTitle || undefined }
          : {};
        // The map the learner will most likely see (the chapter in the link, else their last one): its units and
        // lessons are asked for now, alongside progress and chapters, instead of one after another afterwards.
        // The requests below get the same answers from the shared cache (or wait for these).
        try {
          const earlyParams = new URLSearchParams(location.search);
          const earlyId = earlyParams.get('chapterId') || preferredChapterId;
          if (/^[0-9a-fA-F]{24}$/.test(String(earlyId || ''))) {
            if (earlyParams.get('world') === 'gita' || String(earlyId) === getLastGitaChapter(user)) cur.getChapterById(earlyId).catch(() => {});
            cur.listUnits(earlyId).catch(() => {});
            cur.listModules(earlyId).catch(() => {});
          }
        } catch (_) { }
        const [progressResp, chaptersResp, summaryResp, completedModsResp] = await Promise.all([
          validUserId ? svc.getProgress(validUserId, { signal: ac2.signal }) : Promise.resolve({ data: [] }),
          cur.listChapters(finalBoard, finalSubject, extraChapterParams, { signal: ac2.signal }),
          validUserId ? svc.getSummary({ userId: validUserId, days: 7 }) : Promise.resolve({ data: {} }),
          validUserId ? svc.getCompletedModuleIds(validUserId, { subject: finalSubject }) : Promise.resolve({ data: { completedModuleIds: [] } }),
        ]);
        if (validUserId) lastServerSyncRef.current = { progress: Date.now(), completed: Date.now() };
        console.log('Dashboard: API responses', { progressResp: progressResp?.data, chaptersResp: chaptersResp?.data });
        
        // Hydrate weekly stars instantly from parallel fetch
        if (summaryResp?.data?.timeSeries) {
          const weeklySum = summaryResp.data.timeSeries.reduce((acc, curr) => acc + (curr.points || 0), 0);
          setWeeklyStars(weeklySum);
        }

        // Hydrate completed modules instantly from parallel fetch
        if (completedModsResp?.data?.completedModuleIds) {
          const ids = Array.isArray(completedModsResp.data.completedModuleIds) ? completedModsResp.data.completedModuleIds : [];
          const current = loadCompletedIds();
          ids.forEach((id) => current.add(String(id)));
          localStorage.setItem(LS_IDS_KEY, JSON.stringify(Array.from(current)));
        }
        const progressData = progressResp?.data || [];
        setProgress(progressData);
        if (USE_LOCAL_PROGRESS) {
          try {
            const params = new URLSearchParams(location.search);
            // Load progress for current chapter if available
            const currentChapterId = params.get("chapterId") || preferredChapterId;
            const local = loadLocalProgress(currentChapterId);
            const completedIdx = (progressData || [])
              .filter((p) => p?.conceptCompleted && p?.subject === subjectName)
              .map((p) => (p?.chapter ? p.chapter - 1 : null))
              .filter((n) => Number.isInteger(n));
            const key = currentChapterId ? `chapter_${currentChapterId}` : "default";
            const set = new Set([...(local[key] || []), ...completedIdx]);
            local[key] = Array.from(set);
            saveLocalProgress(local, currentChapterId);
          } catch (_) { }
        }
        // Load chapter & module titles

        let listCh = chaptersResp?.data || [];
        console.log('Dashboard: Chapters found', listCh);

        // If no chapters found, try other available options (fetch them if not present)
        if (listCh.length === 0) {
          console.log('Dashboard: No chapters found, trying other available options...');
          let boardsToTry = availableBoards;
          let subjectsToTry = availableSubjects;
          try {
            if (!boardsToTry || boardsToTry.length === 0) {
              const br = await cur.listBoards();
              boardsToTry = br?.data || [];
              setAvailableBoards(boardsToTry);
            }
          } catch (_) { }
          try {
            if (!subjectsToTry || subjectsToTry.length === 0) {
              const sr = await cur.listSubjects(finalBoard);
              const rawSubjects = sr?.data || [];
              subjectsToTry = rawSubjects.filter((s, i, arr) => arr.findIndex(t => t.name === s.name) === i);
              setAvailableSubjects(subjectsToTry);
            }
          } catch (_) { }
          for (const board of boardsToTry) {
            for (const subject of subjectsToTry) {
              try {
                const altChaptersResp = await cur.listChapters(board.name, subject.name);
                const altChapters = altChaptersResp?.data || [];
                if (altChapters.length > 0) {
                  console.log('Dashboard: Found chapters with alternative options', { board: board.name, subject: subject.name, count: altChapters.length });
                  listCh = altChapters;
                  finalBoard = board.name;
                  finalSubject = subject.name;
                  break;
                }
              } catch (e) {
                console.warn('Dashboard: Failed to fetch chapters for', board.name, subject.name, e);
              }
            }
            if (listCh.length > 0) break;
          }
          // Absolute fallback: fetch any known default pairing
          if (listCh.length === 0) {
            console.log('Dashboard: Still no chapters, trying default CBSE/Science as a last resort...');
            try {
              const allChaptersResp = await cur.listChapters('CBSE', 'Science', {}, { signal: (new AbortController()).signal });
              const allChapters = allChaptersResp?.data || [];
              if (allChapters.length > 0) {
                listCh = allChapters;
                finalBoard = 'CBSE';
                finalSubject = 'Science';
              }
            } catch (e) {
              console.warn('Dashboard: Fallback chapter fetch failed', e);
            }
          }
        }

        // If still no chapters, stop here without creating dummies
        if (listCh.length === 0) {
          console.warn('Dashboard: No chapters available after all attempts');
          setChaptersList([]);
          setUnitsList([]);
          setModulesList([]);
          setIsLoading(false);
          setHasFetched(true);
          return;
        }

        setChaptersList(listCh);
        const params = new URLSearchParams(location.search);
        // Prioritize URL chapterId over preferredChapterId to persist user selection
        const preferId = params.get("chapterId") || preferredChapterId;
        // Normalize chapter objects from API (support variants like id, _id, chapterId or even strings)
        const toChapter = (raw, index = 0) => {
          if (!raw) return null;
          if (typeof raw === 'string') {
            return { _id: `str-${index}`, title: String(raw), order: index + 1, isPublished: true };
          }
          const id = raw._id || raw.id || raw.chapterId;
          const title = raw.title || raw.name || `Chapter ${index + 1}`;
          // Keep the admin's map settings (layout + page background) and home screen spot
          return id ? {
            _id: String(id),
            title,
            order: raw.order ?? index + 1,
            isPublished: raw.isPublished !== false,
            mapStyle: raw.mapStyle || 'auto',
            backgroundImage: raw.backgroundImage || null,
            homePin: raw.homePin ?? null,
            iconUrl: raw.iconUrl || null,
            iconEmoji: raw.iconEmoji || null,
            homeTag: raw.homeTag?.text ? raw.homeTag : null,
            hinglish: raw.hinglish === true
          } : null;
        };
        const normalizedChapters = (listCh || [])
          .filter(c => c && c.isPublished !== false)
          .map((c, i) => toChapter(c, i))
          .filter(Boolean);
        normalizedChapters.sort((a, b) => {
          const aSoon = a.title && a.title.includes('(Coming Soon)');
          const bSoon = b.title && b.title.includes('(Coming Soon)');
          if (aSoon && !bSoon) return 1;
          if (!aSoon && bSoon) return -1;
          return 0;
        });
        listCh = normalizedChapters;
        setChaptersList(listCh);
        let ch;
        let crossClassChapter = null;
        if (preferId) {
          ch = listCh.find((c) => c && (c._id === preferId || String(c.title) === String(preferId)));
          // Gita and SST chapters are not in the Science list: fetch them directly
          const wantsGita = ['gita', 'sst'].includes(params.get('world')) || String(preferId) === getLastGitaChapter(user) || String(preferId) === getLastSstChapter(user);
          const byId = async () => {
            if (!/^[0-9a-fA-F]{24}$/.test(String(preferId))) return null;
            try {
              const raw = (await cur.getChapterById(preferId))?.data;
              const c = raw ? toChapter(raw, 0) : null;
              return c ? { ...c, world: raw.world || 'science', classLevel: ['gita', 'sst'].includes(raw.world) ? '' : undefined } : null;
            } catch (_) { return null; }
          };
          // A Gita chapter belongs to no class: fetch it directly
          if (!ch && wantsGita) crossClassChapter = await byId();
          // Not in the student's own class: it may be a chapter they opened from another class
          if (!ch && !crossClassChapter) {
            try {
              crossClassChapter = await findChapterInOtherClasses(cur, finalBoard, finalSubject, user?.classLevel || user?.classTitle, preferId);
            } catch (_) { }
          }
          // Last try (e.g. an old link to a Gita chapter without world=gita)
          if (!ch && !crossClassChapter && !wantsGita) crossClassChapter = await byId();
          if (crossClassChapter) ch = crossClassChapter;
        }
        setOtherClassChapter(crossClassChapter);
        if (!ch) ch = listCh[0];
        if (!ch || !ch._id) {
          console.warn('Dashboard: No valid chapter found after normalization');
          setIsLoading(false);
          setHasFetched(true);
          return;
        }
        console.log('Dashboard: Selected chapter', ch);
        // Track final units/map to avoid referencing out-of-scope variables later
        let finalUnitsArr = [];
        let finalModulesMapVar = {};
        if (ch) {
          setChapterTitle(ch.title);
          setChapterId(ch._id);
          // The map a learner opens decides their world (Home only loads the Science chapter, so it never does)
          if (location.pathname === '/learn') {
            if (ch.world === 'gita') setLastGitaChapter(ch._id, user);
            if (ch.world === 'sst') setLastSstChapter(ch._id, user);
            if (params.get('chapterId')) setLastWorld(['gita', 'sst'].includes(ch.world) ? ch.world : 'science', user);
          }
          // Resolve unit title (prefer last opened unit for this chapter)
          try {
            // Hydrate units from cache immediately to render skeleton rails
            let units = loadUnitsCache(ch._id);
            if (Array.isArray(units) && units.length > 0) {
              setUnitsList(units);
            }
            // Fetch units for the real chapter id
            const ac = new AbortController();
            const unitsPromise = cur.listUnits(ch._id, { signal: ac.signal }).catch(() => ({ data: units || [] }));
            const unitsResp = await unitsPromise;
            units = unitsResp?.data || [];
            setUnitsList(units);
            if (units.length > 0) saveUnitsCache(ch._id, units);
            finalUnitsArr = units;
            console.log('Dashboard: Units found', units);
            // If chapter has no explicit units but has modules, create a virtual unit to display modules
            if (!units || units.length === 0) {
              console.log('Dashboard: No units found, checking for chapter modules...');
              const list = ((await cur.listModules(ch._id))?.data || []);
              console.log('Dashboard: Chapter modules found', list.length);
              if (list.length > 0) {
                const virtualUnit = { _id: `virtual-${ch._id}`, title: 'Unit 1 (Auto)', virtual: true };
                units = [virtualUnit];
                console.log('Dashboard: Created virtual unit', virtualUnit);
                setUnitModulesMap({ [virtualUnit._id]: list });
                console.log('Dashboard: Set unit modules map for virtual unit', { [virtualUnit._id]: list });
              }
            }
            setUnitsList(units);
            // Use session cache immediately for modules map
            const cachedMap = loadUnitModulesCache(ch._id);
            const nextMap = { ...cachedMap };
            finalModulesMapVar = nextMap;
            setUnitModulesMap((prev) => ({ ...nextMap }));

            // All the chapter's lessons in one request (each comes with its unit, in the same order as asking unit
            // by unit), sorted into units here. A unit not in that answer is still asked for on its own.
            let byUnit = null;
            if (units.some((u) => !u.virtual)) {
              try {
                const all = (await cur.listModules(ch._id))?.data;
                if (Array.isArray(all)) {
                  byUnit = {};
                  for (const m of all) {
                    const uid = String(m?.unitId?._id || m?.unitId || '');
                    if (uid) (byUnit[uid] ||= []).push(m);
                  }
                }
              } catch (_) { }
            }
            const fetchPerUnit = async (u) => {
              if (u.virtual) return; // already set when virtual
              try {
                const list = byUnit?.[String(u._id)]
                  || (await cur.listModulesByUnit(u._id, { signal: (new AbortController()).signal }))?.data || [];
                nextMap[u._id] = list;
                setUnitModulesMap((prev) => {
                  const updated = { ...(prev || {}), [u._id]: list };
                  saveUnitModulesCache(ch._id, updated);
                  return updated;
                });
              } catch (_) {
                // Keep cached value on error
              }
            };
            // Fire and forget; don't await all to allow progressive paint
            try {
              await Promise.allSettled(units.map(fetchPerUnit));
            } catch (_) { }
            // Ensure virtual unit modules are included in the final map
            units.forEach(u => {
              if (u.virtual && !nextMap[u._id]) {
                nextMap[u._id] = cachedMap[u._id] || [];
              }
            });
            console.log('Dashboard: Modules map', nextMap);
            finalModulesMapVar = { ...(finalModulesMapVar || {}), ...nextMap };
            setUnitModulesMap((prev) => ({ ...(prev || {}), ...nextMap }));
            let lastMap = {};
            try {
              lastMap = JSON.parse(
                localStorage.getItem("last_unit_by_chapter") || "{}"
              );
            } catch (_) {
              lastMap = {};
            }
            const preferredUnitId =
              new URLSearchParams(location.search).get("unitId") ||
              lastMap?.[ch._id];
            const preferredUnit = units.find((u) => u?._id === preferredUnitId);
            const chosenUnit = preferredUnit || units[0];
            console.log('Dashboard: Chosen unit', chosenUnit);
            if (chosenUnit?.title) setUnitTitle(chosenUnit.title);
            // Use cached modules for chosen unit when available; otherwise fallback to chapter modules
            const cachedChosen = chosenUnit ? nextMap[chosenUnit._id] || [] : [];
            console.log('Dashboard: Chosen unit modules', cachedChosen);
            if (cachedChosen.length > 0) {
              setModulesList(cachedChosen);
              if (cachedChosen[0]) setModuleTitle(cachedChosen[0].title);
              // Reset per-module ledger when opening a new module list
              try { const mid = cachedChosen[0]?._id; if (mid) resetModuleLedger(String(mid)); } catch (_) { }
            } else {
              const modules = await cur.listModules(ch._id, { signal: (new AbortController()).signal });
              const list = modules?.data || [];
              console.log('Dashboard: Fallback chapter modules', list);
              setModulesList(list);
              if (list[0]) setModuleTitle(list[0].title);
              try { const mid = list[0]?._id; if (mid) resetModuleLedger(String(mid)); } catch (_) { }
            }
            // Safety: if units exist but chosenList is empty and chapter modules are also empty, avoid blank state by picking any first non-empty unit list
            // CRITICAL FIX: Use the local variables (finalUnitsArr, nextMap) instead of state (unitsList, modulesList)
            // which are not yet updated during this async execution.
            if (finalUnitsArr && finalUnitsArr.length > 0 && (!cachedChosen || cachedChosen.length === 0)) {
              const firstNonEmpty = finalUnitsArr.map((u) => nextMap[u._id] || []).find((arr) => arr.length > 0) || [];
              console.log('Dashboard: Safety check - firstNonEmpty', firstNonEmpty);
              if (firstNonEmpty.length > 0) {
                setModulesList(firstNonEmpty);
                setModuleTitle(firstNonEmpty[0]?.title || "");
                console.log('Dashboard: Set modules list from safety check', firstNonEmpty);
              }
            }

            // Final safety: If we still have no chosen modules but have units, try to get modules from the first unit
            if (finalUnitsArr && finalUnitsArr.length > 0 && (!cachedChosen || cachedChosen.length === 0)) {
              const firstUnit = finalUnitsArr[0];
              const firstUnitModules = nextMap[firstUnit._id] || [];
              console.log('Dashboard: Final safety check - firstUnitModules', firstUnitModules);
              if (firstUnitModules.length > 0) {
                setModulesList(firstUnitModules);
                setModuleTitle(firstUnitModules[0]?.title || "");
                console.log('Dashboard: Set modules list from final safety check', firstUnitModules);
              }
            }
          } catch (_) {
            setUnitTitle("");
            const modules = await cur.listModules(ch._id);
            const list = modules?.data || [];
            setModulesList(list);
            if (list[0]) setModuleTitle(list[0].title);
          }
        }
        console.log('Dashboard: Load complete', {
          unitsList: unitsList.length,
          modulesList: modulesList.length,
          finalUnits: finalUnitsArr,
          finalModulesMap: finalModulesMapVar
        });

        setIsLoading(false);
        setHasFetched(true);
      } catch (e) {
        console.error("Error loading dashboard data:", e);
        setFetchError(true);
        setIsLoading(false);
        setHasFetched(true);
      }
    };
    load();
  }, [user, selectedBoard, subjectName, preferredChapterId, authLoading, onboardingData, location.search]);

  // Restore scroll position when returning to dashboard (using useLayoutEffect for instant restoration)
  useLayoutEffect(() => {
    // Check if we have a saved position
    const savedPosition = sessionStorage.getItem('dashboardScrollPos');

    if (savedPosition && !isLoading && unitsList.length > 0) {
      const scrollContainer = document.getElementById("tree-scroll-container");
      if (scrollContainer) {
        // Restore the scroll position instantly (before paint to prevent flicker)
        scrollContainer.scrollTop = parseInt(savedPosition, 10);
        console.log('[Scroll Preservation] Restored scroll position:', savedPosition);

        // Clear it so it doesn't stick forever (optional - remove if you want it to persist)
        // sessionStorage.removeItem('dashboardScrollPos');
      }
    }
  }, [isLoading, unitsList]);

  // Scroll to Active Unit (fallback if no saved position)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const targetUnitId = params.get("unitId");
    const savedPosition = sessionStorage.getItem('dashboardScrollPos');

    // Only scroll to active unit if there's no saved position
    if (savedPosition) return;

    if (targetUnitId && !isLoading && unitsList.length > 0) {
      const attemptScroll = () => {
        const element = document.querySelector(`[data-unit-id="${targetUnitId}"]`);
        const scrollContainer = document.getElementById("tree-scroll-container");

        if (element && scrollContainer) {
          // Calculate scroll position to center the element within the container
          const containerRect = scrollContainer.getBoundingClientRect();
          const elementRect = element.getBoundingClientRect();
          const scrollTop = scrollContainer.scrollTop;
          const elementTop = elementRect.top - containerRect.top + scrollTop;
          const containerHeight = scrollContainer.clientHeight;
          const elementHeight = elementRect.height;

          // Calculate scroll position to center the element
          const targetScroll = elementTop - (containerHeight / 2) + (elementHeight / 2);

          scrollContainer.scrollTo({
            top: targetScroll,
            behavior: 'smooth'
          });

          return true;
        }
        return false;
      };

      // Immediate attempt
      let interval = null;
      let timeout = null;

      if (!attemptScroll()) {
        // Retry logic for image/layout delays
        interval = setInterval(() => {
          if (attemptScroll()) {
            clearInterval(interval);
            interval = null;
          }
        }, 100);

        timeout = setTimeout(() => {
          if (interval) {
            clearInterval(interval);
            interval = null;
          }
        }, 2000);
      }

      // Cleanup function
      return () => {
        if (interval) clearInterval(interval);
        if (timeout) clearTimeout(timeout);
      };
    }
  }, [location.search, isLoading, unitsList]);

  // When opening chapters grid OR when on Home tab, load per-chapter module counts and compute simple completion
  // Debounced and not tied to rapid progress changes to avoid flicker
  useEffect(() => {
    if ((!showChapters && activeTab !== 'home' && activeTab !== 'science') || chaptersList.length === 0) return;
    let cancelled = false;
    setStatsLoading(true);
    const timer = setTimeout(async () => {
      try {
        const cur = (await import("../../../services/curriculumService.js"))
          .default;
        const completedIds = loadCompletedIds();
        const nextStats = {};
        const count = (ids) => ({ total: ids.length, completed: ids.reduce((acc, id) => acc + (completedIds.has(String(id)) ? 1 : 0), 0) });
        // Every chapter's lesson ids in one request; a server without it (older one) is asked chapter by chapter,
        // all at once rather than one after another
        let byChapter = null;
        try {
          const res = await cur.listChapterLessonIds(chaptersList.map((ch) => ch._id));
          if (res?.data && typeof res.data === 'object' && !Array.isArray(res.data)) byChapter = res.data;
        } catch (_) { }
        if (cancelled) return;
        if (byChapter) {
          for (const ch of chaptersList) nextStats[ch._id] = count(byChapter[ch._id] || []);
        } else {
          await Promise.all(chaptersList.map(async (ch) => {
            try {
              const mods = await cur.listModules(ch._id);
              nextStats[ch._id] = count((mods?.data || []).map((m) => m?._id));
            } catch (_) {
              nextStats[ch._id] = { total: 0, completed: 0 };
            }
          }));
        }
        if (!cancelled) setChapterStats(nextStats);
      } catch (_) { }
      if (!cancelled) setStatsLoading(false);
    }, 300);
    return () => {
      cancelled = true;
      setStatsLoading(false);
      clearTimeout(timer);
    };
  }, [showChapters, activeTab, chaptersList, progressUpdateTrigger]);

  // Rotate tips every 5 seconds
  useEffect(() => {
    if (tipHidden) return;
    const id = setInterval(
      () => setTipIndex((i) => (i + 1) % tips.length),
      5000
    );
    return () => clearInterval(id);
  }, [tipHidden]);

  // Daily streak: Read the current streak state for display
  useEffect(() => {
    try {
      setStreak(user?.streak || 0);
    } catch (_) { }
  }, [user]);

  // Refresh progress when window gains focus (user returns from lesson)
  useEffect(() => {
    const handleFocus = () => {
      // Force a re-render by updating a dummy state
      setHoveredIndex(prev => prev === null ? -1 : null);
    };

    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, []);

  // Handle direct navigation to specific tabs/views from URL params (e.g. from LessonComplete)
  // No longer needed — tab is derived directly from the URL pathname now.

  // Subject change functions
  const handleOpenSubjectModal = async () => {
    try {
      setSubjectChanging(true);
      const cur = (await import("../../../services/curriculumService.js")).default;
      const res = await cur.listSubjects(selectedBoard);
      const subjects = Array.from(new Set((res?.data || []).map(s => s.name)));
      setSubjectOptions(subjects);
      setShowSubjectModal(true);
    } catch (error) {
      console.error('Failed to load subjects:', error);
      alert('Failed to load subjects. Please try again.');
    } finally {
      setSubjectChanging(false);
    }
  };

  const handleSubjectChange = async (newSubject) => {
    try {
      setSubjectChanging(true);
      setShowSubjectModal(false);

      console.log('Changing subject to:', newSubject);
      console.log('User ID:', user._id);

      // Validate user ID
      if (!user._id) {
        throw new Error('User ID not found. Please log in again.');
      }

      // Check if user ID is a valid MongoDB ObjectId format
      const objectIdRegex = /^[0-9a-fA-F]{24}$/;
      if (!objectIdRegex.test(user._id)) {
        throw new Error('Invalid user ID format. Please log in again.');
      }

      // Update user profile with new subject
      const response = await authService.updateProfile({
        userId: user._id,
        subject: newSubject
      });

      console.log('Update profile response:', response);

      // Update local user state to show correct subject name immediately
      const updatedUser = { ...user, subject: newSubject };
      localStorage.setItem('user', JSON.stringify(updatedUser));

      // Immediately reload the page to show the new subject content
      window.location.reload();

    } catch (error) {
      console.error('Failed to change subject:', error);
      console.error('Error details:', error.response?.data || error.message);
      alert(`Failed to change subject: ${error.response?.data?.message || error.message}. Please try again.`);
      setSubjectChanging(false);
    }
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem("learnOnboarded");
      // Clear ALL progress-related localStorage on logout
      if (USE_LOCAL_PROGRESS) {
        try {
          // Clear user-scoped keys
          localStorage.removeItem(userScopedKey(LS_KEY_BASE));
          localStorage.removeItem(userScopedKey(LS_IDS_KEY_BASE));

          // Clear non-scoped keys (backward compatibility)
          localStorage.removeItem(LS_KEY_BASE);
          localStorage.removeItem(LS_IDS_KEY_BASE);

          // Clear any other progress-related keys
          localStorage.removeItem("daily_streak_day");
          localStorage.removeItem("daily_streak_count");

          console.log('[Logout] Cleared all progress localStorage');
        } catch (_) { }
      }
    } catch (_) { }
    logout?.();
    try {
      window.location.href = "/";
    } catch (_) { }
  };

  // Home-screen rank: the all-time points board for the learner's school (overall when no
  // school is set), built exactly like the Leaderboard tab so the two show the same number
  const fetchHomeRankBoard = useCallback(async (schoolName) => {
    try {
      const response = await authService.getLeaderboard(schoolName?.trim() ? schoolName : null, 'total', 'points');
      let data = response?.data?.leaderboard || [];

      if (user && !data.find(u => u.username === user.username)) {
        data.push({
          username: user.username,
          name: user.name || user.username,
          school: user.school || schoolName,
          totalPoints: starsRef.current || 0
        });
      }
      data.sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));
      setHomeRankBoard(data);
    } catch (error) {
      console.error('Home rank leaderboard fetch failed:', error);
    }
  }, [user?._id, user?.username, user?.school]);

  const fetchLeaderboard = useCallback(async (schoolName, timeframe, scope, metric) => {
    const targetScope = scope || leaderboardScope;
    // Explicitly nullify school for global scope, otherwise use provided name or user's current school
    const targetSchool = targetScope === 'global' ? null : (schoolName || user?.school);
    
    const targetTimeframe = timeframe || leaderboardTimeframe;
    const targetMetric = metric || leaderboardMetric;
    let data = [];
    
    try {
      setLeaderboardError(false);
      setLeaderboardLoading(true);
      const response = await authService.getLeaderboard(targetSchool, targetTimeframe, targetMetric);
      data = response?.data?.leaderboard || [];
    } catch (error) {
      console.error('Leaderboard fetch failed:', error);
      setLeaderboardError(true);
      data = []; // Use empty list on failure to allow user-only display
    } finally {
      // Ensure current user is always visible in the list
      if (user && !data.find(u => u.username === user.username)) {
        if (targetMetric === 'streak') {
           data.push({
             username: user.username,
             name: user.name || user.username,
             school: user.school || schoolName,
             currentStreak: streak || 0
           });
        } else {
           data.push({
             username: user.username,
             name: user.name || user.username,
             school: user.school || schoolName,
             totalPoints: targetTimeframe === 'weekly' ? weeklyStarsRef.current : (starsRef.current || 0)
           });
        }
      }
      
      // Always sort to ensure correct order after potential local push
      if (targetMetric === 'streak') {
         data.sort((a, b) => (b.currentStreak || 0) - (a.currentStreak || 0));
      } else {
         data.sort((a, b) => (b.totalPoints || 0) - (a.totalPoints || 0));
      }
      
      setLeaderboardData(data);
      setLeaderboardSearched(true);
      setLeaderboardLoading(false);
    }
  }, [user?._id, user?.username, user?.school, leaderboardTimeframe, leaderboardScope, leaderboardMetric, streak]);

  const handleLeaderboardSearch = async (e, directSchool = null) => {
    if (e) e.preventDefault();
    const targetSchool = directSchool || leaderboardSchool;
    if (!targetSchool.trim()) return;

    if (directSchool) setLeaderboardSchool(directSchool);
    setShowSuggestions(false);
    
    // If user is logged in and school is different, update profile
    if (user?._id && targetSchool !== user.school) {
      try {
        const updateResponse = await authService.updateProfile({
          userId: user._id,
          school: targetSchool
        });
        if (updateResponse?.data && updateUser) {
          updateUser({ ...user, school: targetSchool });
        }
        setIsChangingSchool(false);
      } catch (updateErr) {
        console.error('Failed to update user school:', updateErr);
      }
    }

    setLeaderboardScope('school');
    fetchLeaderboard(targetSchool, null, 'school');
  };

  // Fetch school suggestions for autocomplete
  useEffect(() => {
    const fetchSuggestions = async () => {
      if (leaderboardSchool.trim().length < 2) {
        setSchoolSuggestions([]);
        return;
      }

      try {
        const response = await authService.getOlaSchoolSuggestions(leaderboardSchool);
        // Ola Maps returns predictions array
        const predictions = response?.data?.predictions || [];
        const suggestions = predictions.map(p => p.description);
        setSchoolSuggestions(suggestions);
      } catch (error) {
        console.error('Failed to fetch school suggestions:', error);
      }
    };

    const timer = setTimeout(fetchSuggestions, 300);
    return () => clearTimeout(timer);
  }, [leaderboardSchool]);

  // Auto-load or refresh leaderboard when school or timeframe changes
  useEffect(() => {
    const activeSchool = user?.school || leaderboardSchool;
    if (!isChangingSchool) {
      const fetchSchool = leaderboardScope === 'global' ? null : activeSchool;
      // Also pass the metric to the fetch call so it correctly respects state changes
      fetchLeaderboard(fetchSchool, leaderboardTimeframe, leaderboardScope, leaderboardMetric);
      // The home rank always uses the learner's own school, whatever the Ranks tab is set to
      fetchHomeRankBoard(activeSchool);
    }
  }, [user?.school, isChangingSchool, leaderboardTimeframe, leaderboardScope, leaderboardMetric, fetchLeaderboard, fetchHomeRankBoard]);

  // Reset to points as default when navigating to ranks
  useEffect(() => {
    if (activeTab === 'ranks') {
      setLeaderboardMetric('points');
    }
  }, [activeTab]);

  // Home's "Continue": the last lesson opened, until it is finished (then the doors lead on)
  const continueLesson = useMemo(() => {
    const last = getLastLesson(user);
    if (!last) return null;
    const done = new Set(Array.from(loadCompletedIds()).map(String));
    (progress || []).forEach((p) => (p?.completedModules || []).forEach((id) => id && done.add(String(id))));
    if (done.has(String(last.id))) return null;
    // A Gita lesson only while the Gita world is open to this learner
    if (last.world === 'gita' && !gitaLive) return null;
    return last;
  }, [user?._id, progress, gitaLive, location.key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-calculate progress state when trigger changes
  const progressState = useMemo(() => {
    const serverCompletedSet = new Set(
      (progress || [])
        .filter((p) => p?.conceptCompleted && p?.subject === subjectName)
        .map((p) => (p?.chapter ? p.chapter - 1 : -1))
        .filter((i) => i >= 0)
    );
    // Load local progress for current chapter to ensure chapter-specific tracking
    const localProgress = loadLocalProgress(chapterId);
    const allCompletedIds = loadCompletedIds();

    // CRITICAL FIX: Load completed composite keys (new format) - PRIMARY SOURCE
    const completedCompositeKeys = loadCompletedCompositeKeys();

    // CRITICAL FIX: Get completedModules from backend progress (more accurate than chapter-level)
    const backendCompletedModuleIds = new Set();
    if (progress && Array.isArray(progress)) {
      progress.forEach((p) => {
        if (p?.subject === subjectName && Array.isArray(p?.completedModules)) {
          p.completedModules.forEach((moduleId) => {
            if (moduleId) backendCompletedModuleIds.add(String(moduleId));
          });
        }
      });
    }

    // CRITICAL FIX: Filter completed IDs to only include modules from the CURRENT chapter
    // This prevents modules from other chapters being marked as completed
    // IMPORTANT: Include modules from both modulesList AND unitModulesMap (for units)
    const chapterModuleIds = new Set(
      (modulesList || []).map(m => m?._id ? String(m._id) : null).filter(Boolean)
    );

    // Also include all modules from unitModulesMap for this chapter
    if (unitModulesMap && typeof unitModulesMap === 'object') {
      Object.values(unitModulesMap).forEach((unitModules) => {
        if (Array.isArray(unitModules)) {
          unitModules.forEach((m) => {
            if (m?._id) {
              chapterModuleIds.add(String(m._id));
            }
          });
        }
      });
    }

    const currentChapterModuleIds = chapterModuleIds;

    // Merge backend completedModules with local completedIds, but only for current chapter
    // CRITICAL FIX: Don't filter if currentChapterModuleIds is empty (modules not loaded yet)
    // This prevents stars from disappearing on refresh before modules are loaded
    const completedIdSet = currentChapterModuleIds.size > 0
      ? new Set(
        Array.from(allCompletedIds)
          .filter(id => currentChapterModuleIds.has(id))
          .concat(Array.from(backendCompletedModuleIds).filter(id => currentChapterModuleIds.has(id)))
      )
      : new Set(
        // If modules not loaded yet, include all IDs to prevent flicker
        // They will be filtered properly once modules are loaded
        Array.from(allCompletedIds).concat(Array.from(backendCompletedModuleIds))
      );

    // Debug logging to help identify sync issues
    console.log('[Dashboard Progress Debug]', {
      serverProgress: progress || [],
      serverCompletedSet: Array.from(serverCompletedSet),
      localProgress,
      allCompletedIds: Array.from(allCompletedIds),
      currentChapterModuleIds: Array.from(currentChapterModuleIds),
      filteredCompletedIdSet: Array.from(completedIdSet),
      completedCompositeKeys: Array.from(completedCompositeKeys),
      chapterId,
      modulesList: modulesList?.map((m, i) => ({ index: i, id: m?._id, title: m?.title }))
    });

    return {
      serverCompletedSet,
      localProgress,
      completedIdSet,
      completedCompositeKeys // NEW: Include composite keys for checking completion
    };
  }, [progress, progressUpdateTrigger, modulesList, unitModulesMap, chapterId, subjectName, user?._id, user?.subject]);

  const { serverCompletedSet, localProgress, completedIdSet, completedCompositeKeys } = progressState;

  // Listen for storage events to update progress when other tabs/pages update localStorage
  useEffect(() => {
    const handleStorageChange = (e) => {
      const changedKey = e?.key || e?.detail?.key || '';
      if (!e?.key || changedKey.includes('lesson_progress_v2') || changedKey.includes('lesson_completed_ids_v1')) {
        console.log('[Dashboard] Progress updated, refreshing progress:', changedKey || 'custom-event');
        setProgressUpdateTrigger(prev => prev + 1);
      }
    };

    window.addEventListener('storage', handleStorageChange);
    // Also listen for custom events from same-tab updates
    window.addEventListener('progressUpdated', handleStorageChange);
    window.addEventListener('moduleCompleted', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('progressUpdated', handleStorageChange);
      window.removeEventListener('moduleCompleted', handleStorageChange);
    };
  }, []);

  // Trigger progress update when returning to dashboard
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        setProgressUpdateTrigger(prev => prev + 1);
        // Also sync progress when returning to dashboard
        setTimeout(syncProgress, 100);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [progress, modulesList]);

  // Auto-sync progress when component loads. 
  // Dependency on 'progress' removed to break infinite loop. 
  useEffect(() => {
    if (modulesList && modulesList.length > 0) {
      // Small delay to ensure all data is loaded
      const timeoutId = setTimeout(syncProgress, 500);
      return () => clearTimeout(timeoutId);
    }
  }, [modulesList.length]);

  // Clear localStorage when user changes (account switching)
  useEffect(() => {
    if (user?._id) {
      // Clear any existing localStorage from previous accounts
      const clearPreviousAccountData = () => {
        try {
          // Clear non-scoped keys that might contain previous account data
          localStorage.removeItem(LS_KEY_BASE_V1);
          localStorage.removeItem(LS_IDS_KEY_BASE);
          console.log('[Account Switch] Cleared previous account localStorage');
        } catch (_) { }
      };

      clearPreviousAccountData();
    }
  }, [user?._id]);

  // Fetch completed module IDs; apply monotonic union (never remove) and debounce to avoid flicker
  const skipInitialCompletedFetch = useRef(true);
  useEffect(() => {
    if (!user?._id) return;
    if (skipInitialCompletedFetch.current) {
      skipInitialCompletedFetch.current = false;
      return;
    }
    const debounce = setTimeout(async () => {
      if (Date.now() - lastServerSyncRef.current.completed < FRESH_MS) return;
      try {
        const resp = await authService.getCompletedModuleIds(user._id, { subject: subjectName });
        lastServerSyncRef.current.completed = Date.now();
        const ids = Array.isArray(resp?.data?.completedModuleIds) ? resp.data.completedModuleIds : [];
        const current = loadCompletedIds();
        ids.forEach((id) => current.add(String(id)));
        localStorage.setItem(LS_IDS_KEY, JSON.stringify(Array.from(current)));
        setProgressUpdateTrigger((prev) => prev + 1);
        console.log('[Progress Sync] Completed IDs from server:', ids);
      } catch (e) {
        console.warn('[Progress Sync] Failed to fetch completed IDs:', e);
      }
    }, 500);
    return () => clearTimeout(debounce);
  }, [user?._id, subjectName, modulesList.length]);

  // Refresh progress; do not clear local completions to avoid flicker
  const skipInitialProgressFetch = useRef(true);
  useEffect(() => {
    if (!user?._id) return;
    if (skipInitialProgressFetch.current) {
      skipInitialProgressFetch.current = false;
      return;
    }
    const timeoutId = setTimeout(async () => {
      try {
        console.log('[Dashboard] Refreshing progress from database for user:', user._id);
        const response = await authService.getProgress(user._id);
        if (response?.data) {
          const subjectProgress = response.data.filter(p => p.subject === subjectName);
          setProgress(subjectProgress);
          console.log('[Dashboard] Progress refreshed for subject:', subjectName, subjectProgress);
        }
      } catch (error) {
        console.error('[Dashboard] Failed to refresh progress from database:', error);
      }
    }, 800);
    return () => clearTimeout(timeoutId);
  }, [user?._id]);

  const firstIncompleteIndex = useMemo(() => {
    return modulesList.findIndex((m) => {
      const id = m?._id;
      if (!id) return true;
      const key = progressKey(chapterId, null, id);
      return !completedCompositeKeys.has(key) && !completedIdSet.has(String(id));
    });
  }, [modulesList, chapterId, completedCompositeKeys, completedIdSet]);

  // Desktop: one slim bar flush at the top of the lesson map: the offer and the free trial side by side on wide
  // screens (one under the other on narrower ones), the same bars phones show
  // In a Gita chapter: the Gita free lessons bar instead (the Science trial never shows in the Gita world)
  const inGitaChapter = activeTab === 'learn' && findActiveChapter()?.world === 'gita';
  // In an SST chapter: the SST trial bar (never the Science offer or trial)
  const inSstChapter = activeTab === 'learn' && findActiveChapter()?.world === 'sst';
  // Each world has its own pop-up; on a map, wait until the chapter (so its world) is known,
  // or the Science pop-up could open over an SST map while it loads
  const popupWorld = activeTab === 'gita' || inGitaChapter ? 'gita' : (activeTab === 'sst' || inSstChapter) ? 'sst' : 'science';
  const popupWorldKnown = activeTab !== 'learn' || Boolean(findActiveChapter());
  const desktopBars = !isMobileLayout ? (
    inSstChapter ? (
    <div className="grid grid-cols-1 xl:grid-cols-2 xl:[&:has(>:only-child)]:grid-cols-1 empty:hidden">
      <OfferTag world="sst" className="h-full" />
      <TrialTimerBar world="sst" className="h-full flex flex-col justify-center" />
    </div>
    ) : inGitaChapter ? (
    <div className="grid grid-cols-1 xl:grid-cols-2 xl:[&:has(>:only-child)]:grid-cols-1 empty:hidden">
      <OfferTag world="gita" className="h-full" />
      <GitaFreeBar className="h-full flex flex-col justify-center" />
    </div>
    ) : (
    <div className="grid grid-cols-1 xl:grid-cols-2 xl:[&:has(>:only-child)]:grid-cols-1 empty:hidden">
      <OfferTag className="h-full" />
      <TrialTimerBar className="h-full flex flex-col justify-center" />
    </div>
    )
  ) : null;
  const [barsH, setBarsH] = useState(0);
  const barsObserver = useRef(null);
  const barsRef = useCallback((el) => {
    barsObserver.current?.disconnect();
    if (!el || typeof ResizeObserver === 'undefined') { setBarsH(el ? el.offsetHeight : 0); return; }
    barsObserver.current = new ResizeObserver(() => setBarsH(el.offsetHeight));
    barsObserver.current.observe(el);
  }, []);

  return (
    <ReviewProvider>
      {/* The app's one pop-up: the limited time offer, on Home and Learn, every 15 minutes */}
      {/* The pop-up follows the world the learner is in: Science Pro offer in Science, Gita Pro in Gita.
          Not on the two-world Home (no world picked yet); the old single-world Home keeps the Science offer. */}
      <ProOfferHost active={popupWorldKnown && (['learn', 'science', 'gita', 'sst'].includes(activeTab) || (activeTab === 'home' && !gitaLive))} world={popupWorld} access={access} />
      <div className="bg-gradient-to-b from-[#E6F2FF] to-[#F7FBFF] h-screen flex flex-col md:flex-row overflow-hidden" style={{ height: '100dvh' }}>
        {/* Mobile Header */}
        {/* Mobile Header Removed Per Request */}


        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div
            className="md:hidden fixed inset-0 z-[1002] bg-black bg-opacity-50"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Mobile Menu Sidebar */}
        <nav className={`md:hidden fixed top-0 left-0 h-full w-64 bg-white shadow-xl z-[1003] transform transition-transform duration-300 ease-in-out ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
          }`}>
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between mb-6">
              <img 
                src="https://res.cloudinary.com/imq5966f/image/upload/f_auto,q_auto,w_400,c_limit/v1791543780/img-to-link/bihseec7aigbmau4amnd.png" 
                alt="HoshiYaar Logo" 
                className="h-8 w-auto" 
              />
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="p-2 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <CloseIcon />
              </button>
            </div>
            <a
              href="#"
              onClick={() => setIsMobileMenuOpen(false)}
              className={`flex items-center gap-4 py-3 px-4 rounded-xl text-lg font-bold transition-colors bg-blue-500 text-white shadow-md`}
            >
              <LearnIcon />
              <span>Learn</span>
            </a>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setIsMobileMenuOpen(false);
                navigate("/revision");
              }}
              className={`flex items-center gap-4 py-3 px-4 rounded-xl text-lg font-bold transition-colors text-gray-600 hover:bg-blue-50`}
            >
              <ReviseIcon />
              <span>Revision</span>
            </a>
            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setIsMobileMenuOpen(false);
                navigate("/profile");
              }}
              className={`flex items-center gap-4 py-3 px-4 rounded-xl text-lg font-bold transition-colors text-gray-600 hover:bg-blue-50`}
            >
              <ProfileIcon />
              <span>Profile</span>
            </a>
            <a
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  setIsMobileMenuOpen(false);
                  navigate(gitaLive ? "/plans" : "/subscription");
                }}
                className={showPro ? "flex items-center gap-4 py-3 px-4 rounded-xl text-lg font-bold transition-colors text-gray-600 hover:bg-blue-50" : "hidden"}
              >
                <NavProIcon active={false} />
                <div className="flex items-center justify-between flex-1">
                  {/* With the Gita world this is Plans (Science Pro and Gita) */}
                  <span>{gitaLive ? 'Plans' : 'Pro'}</span>
                  {hasActivePlan && !gitaLive && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-400 to-yellow-500 text-white px-2 py-0.5 rounded-full shadow-xs">
                      VIP
                    </span>
                  )}
                </div>
              </a>

            <a
              href="#"
              onClick={(e) => {
                e.preventDefault();
                setIsMobileMenuOpen(false);
                handleLogout();
              }}
              className={`flex items-center gap-4 py-3 px-4 rounded-xl text-lg font-bold transition-colors text-red-600 hover:bg-red-50 mt-auto`}
            >
              <LogoutIcon />
              <span>Logout</span>
            </a>
            <a
              href="/account/remove"
              onClick={(e) => {
                e.preventDefault();
                setIsMobileMenuOpen(false);
                navigate('/account/remove');
              }}
              className="py-2 px-4 text-[11px] font-black uppercase tracking-widest text-red-400/50 hover:text-red-500 transition-colors text-center"
            >
              Delete Account
            </a>
          </div>
        </nav>

        {/* Desktop Sidebar */}
        <nav className="hidden md:flex md:w-60 p-4 space-y-1.5 border-r border-blue-200 flex-col justify-start shrink-0 bg-white shadow-lg z-10 overflow-y-auto">
          <div className="mb-3 px-1">
            <img 
              src="https://res.cloudinary.com/imq5966f/image/upload/f_auto,q_auto,w_400,c_limit/v1791543780/img-to-link/bihseec7aigbmau4amnd.png" 
              alt="HoshiYaar Logo" 
              className="h-10 w-auto" 
            />
          </div>
          <a
            href="#"
            onClick={(e) => { e.preventDefault(); navigate('/home'); }}
            className={`flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors ${sideHome ? 'bg-[#2563EB] text-white shadow-md' : 'text-gray-600 hover:bg-blue-50'}`}
          >
            <NavHomeIcon active={sideHome} />
            <span>Home</span>
          </a>
          <a
            href="#"
            onClick={(e) => { e.preventDefault(); navigate(gitaLive ? (getLastWorld(user) === 'gita' ? '/gita' : '/science') : '/learn'); }}
            className={`flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors ${sideLearn ? 'bg-[#2563EB] text-white shadow-md' : 'text-gray-600 hover:bg-blue-50'}`}
          >
            <NavPracticeIcon active={sideLearn} />
            <span>Learn</span>
          </a>
          {examMode.visible && !['gita', 'sst'].includes(getLastWorld(user)) && (
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); navigate('/exam'); }}
              className="flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors text-gray-600 hover:bg-blue-50"
            >
              <NavExamIcon />
              <span>Exam</span>
            </a>
          )}
          <a
            href="#"
            onClick={(e) => { e.preventDefault(); navigate('/ranks'); }}
            className={`flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors ${activeTab === 'ranks' ? 'bg-[#2563EB] text-white shadow-md' : 'text-gray-600 hover:bg-blue-50'}`}
          >
            <NavRanksIcon active={activeTab === 'ranks'} />
            <span>Ranks</span>
          </a>
          {gitaLive && (
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); navigate('/plans'); }}
              className={`flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors ${activeTab === 'plans' || activeTab === 'subscription' ? 'bg-[#2563EB] text-white shadow-md' : 'text-gray-600 hover:bg-blue-50'}`}
            >
              <NavProIcon active={activeTab === 'plans' || activeTab === 'subscription'} />
              <span>Plans</span>
            </a>
          )}
          <a
              href="#"
              onClick={(e) => { e.preventDefault(); navigate('/subscription'); }}
              // With the Gita world, Plans (above) covers Science Pro and Gita, so no separate Pro item
              className={showPro && !gitaLive ? `flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors ${activeTab === 'subscription' ? 'bg-[#2563EB] text-white shadow-md' : 'text-gray-600 hover:bg-blue-50'}` : 'hidden'}
            >
              <NavProIcon active={activeTab === 'subscription'} />
              <div className="flex items-center justify-between flex-1">
                <span>Pro</span>
                {hasActivePlan && (
                  <span className={`text-[9.5px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${activeTab === 'subscription' ? 'bg-amber-400 text-blue-900' : 'bg-gradient-to-r from-amber-400 to-yellow-500 text-white shadow-xs'}`}>
                    VIP
                  </span>
                )}
              </div>
            </a>

          <a
            href="#"
            onClick={(e) => { e.preventDefault(); navigate('/more'); }}
            className={`flex items-center gap-3 py-2 px-3.5 rounded-xl text-base font-bold transition-colors ${activeTab === 'more' ? 'bg-[#2563EB] text-white shadow-md' : 'text-gray-600 hover:bg-blue-50'}`}
          >
            <NavMoreIcon active={activeTab === 'more'} />
            <span>More</span>
          </a>

          {/* Welcome + CTA at bottom of sidebar */}
          <div className="mt-auto pt-3 border-t border-blue-100">
            <p className="text-xs font-bold text-gray-500 leading-tight mb-2 px-1">
              Welcome back,<br />
              <span className="text-blue-700 font-black text-sm">{user?.name?.split(' ')[0] || user?.username || 'Student'}! 👋</span>
            </p>
            <button
              onClick={() => navigate('/learn')}
              className="w-full py-2.5 px-3 bg-[#FFC107] hover:bg-[#FFD54F] text-gray-900 rounded-xl font-black text-xs md:text-sm shadow-[0_3px_0_0_#F57F17] active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-2 transition-all group"
            >
              <div className="w-4 h-4 bg-white rounded-full flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                <span className="text-[#2563EB] text-[8px] ml-0.5">▶</span>
              </div>
              Continue Learning
            </button>
          </div>
        </nav>

        {activeTab === 'gita' ? (
          <GitaLanding isMobile={isMobileLayout} />
        ) : activeTab === 'sst' ? (
          <SstLanding isMobile={isMobileLayout} />
        ) : activeTab === 'plans' ? (
          <PlansPage isMobile={isMobileLayout} />
        ) : (activeTab === 'home' || activeTab === 'science') ? (
          isMobileLayout ? (
            <MobileHome
              variant={activeTab === 'home' && gitaLive ? 'worlds' : 'home'}
              continueLesson={continueLesson}
              onBackHome={activeTab === 'science' && gitaLive ? () => navigate('/home') : undefined}
              user={user} 
              stars={stars} 
              weeklyStars={weeklyStars} 
              leaderboardData={homeRankBoard} 
              chaptersList={chaptersList} 
              chapterStats={chapterStats} 
              currentChapterId={chapterId} 
              onSelectChapter={(ch) => { 
                setChapterId(ch._id); 
                setChapterTitle(ch.title); 
                navigate(`/learn?chapterId=${encodeURIComponent(ch._id)}`); 
              }} 
              onNavigateToPractice={() => navigate('/learn')} 
              onNavigateToRanks={() => navigate('/ranks')} 
            />
          ) : (
            <DesktopHomeDashboard
              variant={activeTab === 'home' && gitaLive ? 'worlds' : 'home'}
              continueLesson={continueLesson}
              onBackHome={activeTab === 'science' && gitaLive ? () => navigate('/home') : undefined}
              user={user} 
              stars={stars} 
              weeklyStars={weeklyStars} 
              leaderboardData={homeRankBoard} 
              chaptersList={chaptersList} 
              chapterStats={chapterStats} 
              currentChapterId={chapterId} 
              onSelectChapter={(ch) => { 
                setChapterId(ch._id); 
                setChapterTitle(ch.title); 
                navigate(`/learn?chapterId=${encodeURIComponent(ch._id)}`); 
              }} 
              onNavigateToPractice={() => navigate('/learn')} 
              onNavigateToRanks={() => navigate('/ranks')} 
            />
          )
        ) : activeTab === 'homework' ? (
          <HomeworkHub isMobileLayout={isMobileLayout} />
        ) : activeTab === 'ranks' ? (
          isMobileLayout ? (
            <MobileLeaderboard 
              user={user}
              leaderboardData={leaderboardData}
              leaderboardLoading={leaderboardLoading}
              leaderboardError={leaderboardError}
              leaderboardTimeframe={leaderboardTimeframe}
              setLeaderboardTimeframe={setLeaderboardTimeframe}
              leaderboardMetric={leaderboardMetric}
              setLeaderboardMetric={setLeaderboardMetric}
              leaderboardScope={leaderboardScope}
              setLeaderboardScope={setLeaderboardScope}
              isChangingSchool={isChangingSchool}
              setIsChangingSchool={setIsChangingSchool}
              leaderboardSchool={leaderboardSchool}
              setLeaderboardSchool={setLeaderboardSchool}
              handleLeaderboardSearch={handleLeaderboardSearch}
              schoolSuggestions={schoolSuggestions}
              showSuggestions={showSuggestions}
              setShowSuggestions={setShowSuggestions}
              isManualSchoolInput={isManualSchoolInput}
              setIsManualSchoolInput={setIsManualSchoolInput}
              fetchLeaderboard={fetchLeaderboard}
              stars={stars}
              weeklyStars={weeklyStars}
              streak={streak}
              onNavigateToPractice={() => navigate('/learn')}
            />
          ) : (
            <DesktopLeaderboard 
              user={user}
              leaderboardData={leaderboardData}
              leaderboardLoading={leaderboardLoading}
              leaderboardError={leaderboardError}
              leaderboardTimeframe={leaderboardTimeframe}
              setLeaderboardTimeframe={setLeaderboardTimeframe}
              leaderboardMetric={leaderboardMetric}
              setLeaderboardMetric={setLeaderboardMetric}
              leaderboardScope={leaderboardScope}
              setLeaderboardScope={setLeaderboardScope}
              isChangingSchool={isChangingSchool}
              setIsChangingSchool={setIsChangingSchool}
              leaderboardSchool={leaderboardSchool}
              setLeaderboardSchool={setLeaderboardSchool}
              handleLeaderboardSearch={handleLeaderboardSearch}
              schoolSuggestions={schoolSuggestions}
              showSuggestions={showSuggestions}
              setShowSuggestions={setShowSuggestions}
              isManualSchoolInput={isManualSchoolInput}
              setIsManualSchoolInput={setIsManualSchoolInput}
              fetchLeaderboard={fetchLeaderboard}
              stars={stars}
              weeklyStars={weeklyStars}
              streak={streak}
              onNavigateToPractice={() => navigate('/learn')}
            />
          )
        ) : activeTab === 'challenges' ? (
          <ChallengesPage />
        ) : activeTab === 'more' ? (
          isMobileLayout ? (
            <MobileMore stars={stars} weeklyStars={weeklyStars} />
          ) : (
            <DesktopMore stars={stars} weeklyStars={weeklyStars} />
          )
        ) : activeTab === 'exam' ? (
          <ExamDashboard 
            chapterId={chapterId} 
            chapterTitle={chapterTitle} 
            subjectName={subjectName}
            chaptersList={chaptersList}
            userClass={user?.classLevel || user?.class || user?.classTitle}
            onChangeChapter={(id, title) => {
              setChapterId(id);
              setChapterTitle(title);
              try {
                const url = new URL(window.location.href);
                url.searchParams.set('chapterId', id);
                window.history.replaceState({}, '', url.pathname + url.search);
              } catch (e) {}
            }} 
          />
        ) : (
          <>
            {/* Phones: trial countdown pinned above the scrolling map (the map's own unit headers are sticky inside it) */}
            {isMobileLayout && inGitaChapter && <OfferTag world="gita" className="shrink-0 z-[121]" />}
            {isMobileLayout && inGitaChapter && <GitaFreeBar className="relative shrink-0 z-[120]" />}
            {isMobileLayout && !inGitaChapter && !inSstChapter && <OfferTag className="shrink-0 z-[121]" />}
            {isMobileLayout && !inGitaChapter && !inSstChapter && <TrialTimerBar className="relative shrink-0 z-[120]" />}
            {isMobileLayout && inSstChapter && <OfferTag world="sst" className="shrink-0 z-[121]" />}
            {isMobileLayout && inSstChapter && <TrialTimerBar world="sst" className="relative shrink-0 z-[120]" />}
            <main style={{ '--hy-top-offset': `${desktopBars ? barsH : 0}px` }} className={`flex-grow p-0 overflow-y-auto no-scrollbar bg-transparent ${isMobileLayout ? 'mt-0 overflow-x-hidden pb-10' : 'mt-16 md:mt-0 overflow-x-visible'}`}>
            {/* Mobile Score Display removed per request */}
            {/* Desktop: offer and free trial in one slim bar, pinned flush at the top while the map scrolls */}
            {desktopBars && (
              <div ref={barsRef} className="sticky top-0 z-[150]">
                {desktopBars}
              </div>
            )}

          {/* Section Header (hide when viewing chapters list). If units exist, headers are shown per unit below, so hide this top one. */}


          {/* Loading screen removed per request */}

          {/* Vertical timelines - stacked per unit (scroll to view more) */}
          {fetchError ? (
            <NetworkError />
          ) : isLoading ? (
              <HyLoader inline text="Loading your path" />
            ) : (unitsList.length > 0 || modulesList.length > 0 || true) && (
              <div
                id="tree-scroll-container"
                className="relative w-full mx-auto bg-transparent"
              >

                  <>
                    {/* Center line (dynamic height) */}
                    {/* Render each unit block one after another */}
                    {(() => {
                      if (unitsList.length === 0 && modulesList.length === 0) {
                        return (
                          <div className="flex flex-col items-center justify-center h-[60vh] px-6 text-center animate-in fade-in zoom-in duration-300">
                            <div className="w-24 h-24 mb-6 text-slate-300">
                              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                              </svg>
                            </div>
                            <h3 className="text-2xl font-black text-slate-700 mb-2">No Lessons Found</h3>
                            <p className="text-slate-500 mb-8 max-w-md">
                              We couldn't find any lessons here right now. Please check back later or explore another chapter!
                            </p>
                            <button
                              onClick={() => setShowChapters(true)}
                              className="bg-[#2563EB] hover:bg-blue-600 text-white px-8 py-3.5 rounded-2xl font-bold shadow-[0_4px_0_0_#1D4ED8] hover:shadow-[0_2px_0_0_#1D4ED8] hover:translate-y-[2px] transition-all flex items-center gap-2"
                            >
                              <span className="inline-flex items-center justify-center w-6 h-6">
                                <ChapterNavIcon />
                              </span>
                              View Chapters
                            </button>
                          </div>
                        );
                      } else if (unitsList.length === 0 && modulesList.length > 0) {
                        return (
                          <div
                            className={`relative ${isMobileLayout ? 'pt-0' : 'pt-12'} pb-10`}
                            data-chapter-id={chapterId}
                          >
                            {/* Unit header card for direct modules */}
                            {isMobileLayout ? (
                              <div className="sticky top-[var(--hy-top-offset,0px)] z-[100] text-white px-5 py-3.5 rounded-[24px] mb-6 shadow-xl w-full border border-white/20 relative overflow-hidden flex flex-col md:flex-row justify-between backdrop-blur-md bg-black/40">
                                
                                {/* Sparkling Stars background effect */}
                                <div className="absolute inset-0 opacity-15 pointer-events-none overflow-hidden select-none">
                                  <div className="absolute top-2 left-1/4 animate-pulse">✨</div>
                                  <div className="absolute bottom-4 left-1/2">⭐</div>
                                  <div className="absolute top-8 right-1/4 animate-pulse">✨</div>
                                </div>

                                <div className="relative z-10 flex flex-col gap-3">
                                  <h2 className="text-[20px] font-extrabold leading-tight text-white drop-shadow-md">
                                    {chapterName(chapterTitle) || 'Learning Modules'}
                                  </h2>
                                  
                                  <div className="w-full h-[1px] bg-white/20 border-t border-dashed border-white/20 my-1" />

                                  <div className="flex items-center justify-between gap-2 mt-2">
                                    {availableSubjects.length > 1 ? (
                                      <button
                                        onClick={handleOpenSubjectModal}
                                        disabled={isLoading || subjectChanging}
                                        className={`flex items-center gap-2 h-11 bg-white/10 backdrop-blur-md px-4 rounded-2xl border-2 border-white/25 text-sm font-black shadow-inner active:scale-95 transition-all hover:bg-white/20 ${(isLoading || subjectChanging) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                      >
                                        <span className="text-white uppercase tracking-wider">{subjectName} <span className="text-[11px] ml-1 opacity-70">▼</span></span>
                                      </button>
                                    ) : (
                                      <div className="flex items-center gap-2 h-11 bg-white/5 backdrop-blur-md px-4 rounded-2xl border-2 border-white/15 text-sm font-black shadow-inner opacity-90">
                                        <span className="text-white uppercase tracking-wider">{subjectName}</span>
                                      </div>
                                    )}
                                    
                                    <div className="flex items-center gap-2">
                                      <AllChaptersButton onClick={() => setShowChapters(true)} />
                                    </div>
                                  </div>
                                  {/* Lesson language on its own line, full words, so students understand it */}
                                  <LessonLanguageSwitch variant="map" wide show={!!findActiveChapter()?.hinglish} chapterId={findActiveChapter()?._id} />
                                </div>
                              </div>
                            ) : (
                              <div className="sticky top-[var(--hy-top-offset,0px)] z-[100] text-white px-6 py-5 rounded-3xl flex justify-between items-center mb-8 shadow-[0_10px_0_0_rgba(0,0,0,0.15)] w-full border-4"
                                style={{ background: `linear-gradient(90deg, #2C6DEF, #1E4A8C)`, borderColor: 'rgba(44, 109, 239, 0.25)' }}>
                                <div>
                                  <p className="font-extrabold text-xl md:text-2xl">
                                    {chapterName(chapterTitle) || 'Learning Modules'}
                                  </p>
                                  <div className="flex items-center gap-2 mt-1">
                                    <p className="opacity-95 text-base md:text-lg">
                                      {subjectName}
                                    </p>
                                    {availableSubjects.length > 1 && (
                                      <button
                                        onClick={handleOpenSubjectModal}
                                        disabled={isLoading || subjectChanging}
                                        className={`flex items-center gap-2 py-2 px-4 rounded-2xl bg-white/15 hover:bg-white/25 transition-colors ring-2 ring-white/40 text-sm font-extrabold ${(isLoading || subjectChanging) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                        title={subjectChanging ? "Switching Subject..." : "Change Subject"}
                                      >
                                        {subjectChanging ? "Switching..." : "Change"}
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <LessonLanguageSwitch variant="map" show={!!findActiveChapter()?.hinglish} chapterId={findActiveChapter()?._id} />
                                  <AllChaptersButton size="md" hideLabelOnMobile onClick={() => setShowChapters(true)} />
                                  {/* Debug button to clear false completions */}
                                  <button
                                    onClick={clearFalseCompletions}
                                    className="flex items-center gap-2 py-2 px-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 transition-colors ring-1 ring-red-400/40 text-sm text-red-100"
                                    title="Clear false completions (Debug)"
                                  >
                                    <span className="text-xs">🔄</span>
                                    <span className="font-medium hidden sm:inline">Reset Progress</span>
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Render modules directly along the wavy path */}
                            <div className="relative w-full mx-auto pb-32 pt-20 mt-24 overflow-visible" style={{ minHeight: Math.max(modulesList.length * rowSpacing + 120, 400) }}>
                              <OrganicPathSvg
                                nodesCount={modulesList.length}
                                color={lighten("#2C6DEF", 0.3)}
                                rowSpacing={rowSpacing}
                                isMobile={isMobileLayout}
                              />

                              {modulesList.map((mod, index) => {
                                const moduleIdHere = mod?._id;
                                const chapterIdHere = chapterId;
                                const compositeKey = progressKey(chapterIdHere, null, moduleIdHere);
                                const isCompletedByCompositeKey = completedCompositeKeys.has(compositeKey);
                                const isCompletedById = moduleIdHere && !isCompletedByCompositeKey
                                  ? completedIdSet.has(String(moduleIdHere))
                                  : false;
                                const isCompleted = isCompletedByCompositeKey || isCompletedById;

                                const firstIncompleteGlobal = modulesList.findIndex((m) => {
                                  const id = m?._id;
                                  if (!id) return true;
                                  const key = progressKey(chapterIdHere, null, id);
                                  return !completedCompositeKeys.has(key) && !completedIdSet.has(String(id));
                                });

                                const isAdmin = user?.role === 'admin' && adminViewMode !== 'student';
                                const activeChapterObj = findActiveChapter();
                                const chapterFreeLessons = activeChapterObj?.freeLessonsCount != null ? Number(activeChapterObj.freeLessonsCount) : (userSubStatus?.defaultFreeLessonsCount ?? 1);
                                const chapterPrice = activeChapterObj?.chapterPrice != null ? Number(activeChapterObj.chapterPrice) : (activeChapterObj?.lessonPrice != null ? Number(activeChapterObj.lessonPrice) : (userSubStatus?.defaultChapterPrice ?? userSubStatus?.defaultLessonPrice ?? 50));

                                const isFreeLesson = index < chapterFreeLessons;
                                const isChapterPurchased = chapterId && purchasedChapterSet.has(String(chapterId));
                                const isPurchased = (mod?._id && purchasedModuleSet.has(String(mod._id))) || Boolean(isChapterPurchased);
                                const isPaywallLocked = Boolean(lessonPaywall(mod, isCompleted));

                                let status = "locked";
                                if (isPaywallLocked) {
                                  status = "locked";
                                } else if (isCompleted) {
                                  status = "completed";
                                } else if (index === firstIncompleteGlobal) {
                                  status = "active";
                                }
                                const canClick = (status === 'active' || status === 'completed' || isAdmin || isPaywallLocked || isPurchased);
                                const offset = getWaveOffset(index, isMobileLayout);

                                return (
                                  <div
                                    key={index}
                                    className="absolute w-full flex justify-center items-center px-4"
                                    onMouseEnter={() => setHoveredIndex(index)}
                                    onMouseLeave={() => setHoveredIndex(null)}
                                    style={{
                                      top: index * rowSpacing + 120,
                                      zIndex: status === "active" ? 50 : 10 + (modulesList.length - index),
                                      height: 0
                                    }}
                                  >
                                    <div className="relative">
                                      <PathNode
                                        status={status}
                                        disabled={!canClick}
                                        color="#2C6DEF"
                                        lightenFn={lighten}
                                        darkenFn={darken}
                                        isDifficult={mod?.isDifficult || mod?.title?.toLowerCase()?.includes('hot module') || mod?.title?.toLowerCase()?.includes('difficult module')}
                                        isDescriptive={mod?.isDescriptive}
                                          isStory={mod?.isStory || mod?.type === "story" || mod?.title?.toLowerCase()?.includes("comic") || mod?.title?.toLowerCase()?.includes("story")}
                                        isPaywallLocked={isPaywallLocked}
                                        isPurchased={Boolean(isPurchased)}
                                        offset={offset}
                                        onClick={() => {
                                          if (isPaywallLocked) {
                                            setSelectedPaywallModule({
                                              id: mod._id,
                                              title: mod.title || `Lesson ${index + 1}`,
                                              chapterId: activeChapterObj?._id || chapterId,
                                              chapterTitle: activeChapterObj?.title || '',
                                              price: chapterPrice
                                            });
                                            setShowPaywallModal(true);
                                              return;
                                            }
                                            if (status === 'locked' && !isAdmin) {
                                              setShowProgressionWarning(true);
                                              return;
                                            }
                                            if (!canClick) return;
                                          saveScrollPosition();
                                          const params = new URLSearchParams();
                                          if (chapterId) params.set('chapterId', chapterId);
                                          const query = params.toString();
                                          window.hyTrack?.('module_selected', { 
                                            module_title: mod.title,
                                            module_id: mod._id,
                                            chapter_id: chapterId,
                                            "class": user?.classLevel || "unknown_class"
                                          });
                                          // Older chapters maintain classic comic style via ModuleEntryRedirect

                                          openLesson(`/learn/module/${mod._id}${query ? '?' + query : ''}`, mod);
                                        }}
                                      >
                                        {status === "active" && isPurchased && !isCompleted && <PurchasedBadge />}
                                        {status === "active" && !isPurchased && index === firstIncompleteGlobal && <StartBadge color="#2C6DEF" />}
                                      </PathNode>
                                      {/* Always-Visible Label (3D Box Styling) */}
                                      <div 
                                        onClick={() => {
                                          if (isPaywallLocked) {
                                            setSelectedPaywallModule({
                                              id: mod._id,
                                              title: mod.title || `Lesson ${index + 1}`,
                                              chapterId: activeChapterObj?._id || chapterId,
                                              chapterTitle: activeChapterObj?.title || '',
                                              price: chapterPrice
                                            });
                                            setShowPaywallModal(true);
                                              return;
                                            }
                                            if (status === 'locked' && !isAdmin) {
                                              setShowProgressionWarning(true);
                                              return;
                                            }
                                            if (!canClick) return;
                                          saveScrollPosition();
                                          const params = new URLSearchParams();
                                          if (chapterId) params.set('chapterId', chapterId);
                                          const query = params.toString();
                                          window.hyTrack?.('module_selected', { 
                                            module_title: mod.title,
                                            module_id: mod._id,
                                            chapter_id: chapterId,
                                            "class": user?.classLevel || "unknown_class"
                                          });
                                          // Older chapters maintain classic comic style via ModuleEntryRedirect

                                          openLesson(`/learn/module/${mod._id}${query ? '?' + query : ''}`, mod);
                                        }}
                                        className={`absolute top-1/2 -translate-y-1/2 left-full flex items-center ml-[6px] md:ml-[24px] cursor-pointer group/label ${!canClick ? 'opacity-50 grayscale' : ''}`}
                                      >
                                        <div className="relative w-[120px] md:w-[150px] h-auto">
                                          {/* Bottom Layer (Depth) */}
                                          <div className={`absolute inset-0 translate-y-[4px] rounded-2xl ${
                                            status === "completed" ? "bg-[#CA8A04]" : isPurchased ? "bg-[#047857]" : status === "active" ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                                          }`} />
                                          {/* Top Layer (Surface) */}
                                          <div className={`relative h-full rounded-2xl flex items-center justify-between pl-4 pr-3 py-2.5 border shadow-sm transition-transform active:translate-y-[2px] group-hover/label:-translate-y-[1px] ${
                                            status === "completed" ? "bg-[#FACC15] border-[#EAB308]" : status === "active" ? "bg-[#2C6DEF] border-[#1E40AF]" : "bg-white border-slate-200"
                                          }`}>
                                            <div className={`text-[11px] md:text-xs font-black leading-tight text-left flex-1 pr-2 break-words flex flex-wrap items-center gap-1.5 ${
                                              status === "completed"
                                                ? "text-yellow-950"
                                                : status === "active"
                                                  ? "text-white"
                                                  : "text-slate-700"
                                            }`}>
                                              <span>{mod?.title || "—"}</span>



                                              {!isAdmin && (



                                                <span className="text-[9.5px] md:text-[10.5px] font-extrabold tracking-wider uppercase opacity-90 border border-current rounded px-1.5 py-[1px] ml-1 flex-shrink-0 shadow-[0_0_8px_currentColor]">



                                                  {/* Hidden for play store */}



                                                </span>



                                              )}



                                            </div>
                                            <svg className={`w-[14px] h-[14px] flex-shrink-0 ${
                                              status === "completed"
                                                ? "text-yellow-950/70"
                                                : status === "active"
                                                  ? "text-white/80"
                                                  : "text-slate-400"
                                            }`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                            </svg>
                                          </div>
                                        </div>
                                      </div>
                                    </div>

                                    {/* Inject Lottie every 3 modules (Left Placement) */}
                                    {/*
                                    {(index + 1) % 3 === 0 && index < modulesList.length - 1 && (
                                      <PathAnimation
                                        data={pathAnimationData}
                                        offset={(isMobileLayout ? -80 : -160)}
                                        top={rowSpacing * 0.5}
                                        isMobileLayout={isMobileLayout}
                                      />
                                    )}
                                    */}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      }
                      if (unitsList.length > 0) {
                        const visibleUnits = unitsList.filter(u => {
                          const mods = unitModulesMap[u._id] || (u.virtual ? modulesList : []);
                          return mods.length > 0;
                        });

                        if (visibleUnits.length === 0) {
                          return (
                            <div className="flex flex-col items-center justify-center h-[60vh] px-6 text-center animate-in fade-in zoom-in duration-300">
                              <div className="w-24 h-24 mb-6 text-slate-300">
                                <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                                </svg>
                              </div>
                              <h3 className="text-2xl font-black text-slate-700 mb-2">No Lessons Available Yet</h3>
                              <p className="text-slate-500 mb-8 max-w-md">
                                This chapter doesn't have any lessons right now. Check back later or switch to another chapter!
                              </p>
                              <button
                                onClick={() => setShowChapters(true)}
                                className="bg-[#2563EB] hover:bg-blue-600 text-white px-8 py-3.5 rounded-2xl font-bold shadow-[0_4px_0_0_#1D4ED8] hover:shadow-[0_2px_0_0_#1D4ED8] hover:translate-y-[2px] transition-all flex items-center gap-2"
                              >
                                <span className="inline-flex items-center justify-center w-6 h-6">
                                  <ChapterNavIcon />
                                </span>
                                Switch Chapter
                              </button>
                            </div>
                          );
                        }

                        // Duolingo-style path layout. The admin panel can force it on or off per
                        // chapter; on 'auto' it's Chapter 9, Chapter 11, and modern multi-unit chapters
                        const mapStyle = findActiveChapter()?.mapStyle || 'auto';
                        const isGitaChapter = findActiveChapter()?.world === 'gita';
                        const isSstChapter = findActiveChapter()?.world === 'sst';
                        const isDuolingoChapter = isGitaChapter || isSstChapter || isPathChapter(mapStyle, chapterId, chapterTitle, visibleUnits);

                        if (isDuolingoChapter) {
                          const activeChapterObj = findActiveChapter();

                          return (
                            <DuolingoChapterView
                              chapterId={chapterId}
                              chapterTitle={chapterTitle}
                              hinglish={!!activeChapterObj?.hinglish}
                              chapterBg={activeChapterObj?.backgroundImage || activeChapterObj?.bgImage || null}
                              subjectName={isGitaChapter ? 'Gita' : isSstChapter ? 'Geography' : subjectName}
                              theme={isSstChapter ? 'sst' : undefined}
                              visibleUnits={visibleUnits}
                              unitModulesMap={unitModulesMap}
                              completedCompositeKeys={completedCompositeKeys}
                              completedIdSet={completedIdSet}
                              isAdmin={user?.role === 'admin' && adminViewMode !== 'student'}
                              isMobileLayout={isMobileLayout}
                              // Same rule as the classic map: once the trial is over, lessons not played need the pass
                              isPaywallLocked={(mod, isCompleted) => Boolean(lessonPaywall(mod, isCompleted))}
                              onModuleClick={(mod, u, status) => {
                                if (status === 'paywall' || status === 'locked') vibrateError(); else vibrateLight();
                                if (status === 'paywall') {
                                  // A Gita lesson needs its chapter bought: that chapter's checkout
                                  if (mod?.accessGita) {
                                    const cid = String(mod.chapterId?._id || mod.chapterId || '');
                                    navigate(cid ? `/gita-pro?chapter=${encodeURIComponent(cid)}&buy=1` : '/gita-pro');
                                    return;
                                  }
                                  setPaywallWorld(mod?.accessSst ? 'sst' : 'science');
                                  setSelectedPaywallModule({ id: mod?._id, title: mod?.title || '' });
                                  setShowPaywallModal(true);
                                  return;
                                }
                                if (status === 'locked' && !(user?.role === 'admin' && adminViewMode !== 'student')) {
                                  setShowProgressionWarning(true);
                                  return;
                                }
                                saveScrollPosition();
                                const params = new URLSearchParams();
                                if (chapterId) params.set('chapterId', chapterId);
                                if (u?._id) params.set('unitId', u._id);
                                if (isGitaChapter) params.set('world', 'gita');
                                if (isSstChapter) params.set('world', 'sst');
                                const query = params.toString();
                                if (mod?.isStory || mod?.type === 'story' || mod?.title?.toLowerCase()?.includes('comic') || mod?.title?.toLowerCase()?.includes('story')) {
                                  openLesson(`/learn/story/${mod._id}${query ? '?' + query : ''}`, mod);
                                } else {
                                  openLesson(`/learn/module/${mod._id}${query ? '?' + query : ''}`, mod);
                                }
                              }}
                              onOpenSubjectModal={handleOpenSubjectModal}
                              onOpenChapters={() => (isGitaChapter ? navigate('/gita') : setShowChapters(true))}
                              availableSubjects={availableSubjects}
                              isLoading={isLoading}
                              subjectChanging={subjectChanging}
                            />
                          );
                        }

                        return (
                          <>
                            {visibleUnits.map((u, unitIdx) => {
                                const unitMods = unitModulesMap[u._id] || modulesList;
                                const localLevels = unitMods;
                                const localLineHeight = Math.max(
                                      160,
                                  (localLevels.length) * rowSpacing + 120
                                );
                              return (
                                <div
                                  key={u._id || unitIdx}
                                  className={`relative ${isMobileLayout ? 'pb-10' : 'pb-28'} ${ u.timelineBgUrl ? 'pt-8 -mx-1 md:-mx-3 px-4 md:px-6 -mb-1 md:-mb-3' : (isMobileLayout ? 'pt-0' : 'pt-12')}`}
                                  style={u.timelineBgUrl ? {
                                    background: `url(${u.timelineBgUrl}) center/cover no-repeat`
                                  } : {}}
                                  data-chapter-id={chapterId}
                                  data-unit-id={String(u._id)}
                                >
                                  {/* Unit header card - sticky until next unit */}
                                  {(() => {
                                    const color = unitPalette[unitIdx % unitPalette.length]; const gradFrom = color; const gradTo = darken(color, 0.15); return (
                                      isMobileLayout ? (
                                        <div className="sticky top-[var(--hy-top-offset,0px)] z-[100] text-white px-5 py-5 rounded-[24px] mb-8 shadow-2xl w-full border border-white/20 relative overflow-hidden flex flex-col md:flex-row justify-between backdrop-blur-md bg-black/40">
                                          
                                          {/* Sparkling Stars background effect */}
                                          {!u.headerBgUrl && (
                                            <div className="absolute inset-0 opacity-15 pointer-events-none overflow-hidden select-none">
                                              <div className="absolute top-2 left-1/4 animate-pulse">✨</div>
                                              <div className="absolute bottom-4 left-1/2">⭐</div>
                                              <div className="absolute top-8 right-1/4 animate-pulse">✨</div>
                                            </div>
                                          )}

                                          <div className="relative z-10 flex flex-col gap-3">
                                            <h2 className="text-[22px] font-extrabold leading-tight text-white drop-shadow-md flex items-center flex-wrap gap-2">
  <span>
                                              {(u.title && u.title.toLowerCase() !== 'unit') ? u.title : `Unit ${unitIdx + 1}`}
                                            </span>
  {chapterId && purchasedChapterSet.has(String(chapterId)) && (
    <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-md bg-[#10B981] text-white shadow-sm border border-[#059669] flex items-center gap-1">
      <span>💎</span> UNLOCKED
    </span>
  )}
</h2>
                                            
                                            <div className="w-full h-[1px] bg-white/20 border-t border-dashed border-white/20 my-1" />

                                            {chapterTitle && (
                                              <p className="opacity-90 font-bold text-sm text-blue-50">
                                                {chapterName(chapterTitle)}
                                              </p>
                                            )}

                                            <div className="flex items-center justify-between gap-2 mt-3">
                                              {availableSubjects.length > 1 ? (
                                                <button
                                                  onClick={handleOpenSubjectModal}
                                                  disabled={isLoading || subjectChanging}
                                                  className={`flex items-center gap-2 h-11 bg-white/10 backdrop-blur-md px-4 rounded-2xl border-2 border-white/25 text-sm font-black shadow-inner active:scale-95 transition-all hover:bg-white/20 ${(isLoading || subjectChanging) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                                >
                                                  <span className="text-white uppercase tracking-wider">{subjectName} <span className="text-[11px] ml-1 opacity-70">▼</span></span>
                                                </button>
                                              ) : (
                                                <div className="flex items-center gap-2 h-11 bg-white/5 backdrop-blur-md px-4 rounded-2xl border-2 border-white/15 text-sm font-black shadow-inner opacity-90">
                                                  <span className="text-white uppercase tracking-wider">{subjectName}</span>
                                                </div>
                                              )}
                                              
                                              <div className="flex items-center gap-2">
                                                <AllChaptersButton onClick={() => setShowChapters(true)} />
                                              </div>
                                            </div>
                                            {/* Lesson language on its own line, full words, so students understand it */}
                                            <LessonLanguageSwitch variant="map" wide show={!!findActiveChapter()?.hinglish} chapterId={findActiveChapter()?._id} />
                                          </div>
                                        </div>
                                      ) : (
                                        <div className="sticky top-[var(--hy-top-offset,0px)] z-[100] text-white px-6 py-5 rounded-3xl flex justify-between items-center mb-8 shadow-[0_10px_0_0_rgba(0,0,0,0.15)] w-full border-4 backdrop-blur-md relative overflow-hidden"
                                          style={{ 
                                            background: u.headerBgUrl ? `url(${u.headerBgUrl}) center/cover no-repeat` : (u.timelineBgUrl ? `rgba(0, 0, 0, 0.4)` : `linear-gradient(90deg, ${gradFrom}, ${gradTo})`), 
                                            borderColor: withAlpha(color, 0.25) 
                                          }}>
                                          {u.headerBgUrl && <div className="absolute inset-0 bg-black/40 pointer-events-none" />}
                                          <div className="relative z-10">
                                            <div className="flex items-center gap-2 flex-wrap">
  <p className="font-extrabold text-base md:text-lg">
    
                                              {(u.title && u.title.toLowerCase() !== 'unit') ? u.title : `Unit ${unitIdx + 1}`}
                                            
  </p>
  {chapterId && purchasedChapterSet.has(String(chapterId)) && (
    <span className="text-[10px] uppercase font-black px-2 py-0.5 rounded-md bg-[#10B981] text-white shadow-sm border border-[#059669] flex items-center gap-1">
      <span>💎</span> UNLOCKED
    </span>
  )}
</div>
                                            {chapterTitle && (
                                              <p className="opacity-95 text-base md:text-lg">
                                                {chapterName(chapterTitle)}
                                              </p>
                                            )}
                                            <div className="flex items-center gap-2 mt-1">
                                              <p className="opacity-90 text-sm md:text-base">
                                                {subjectName}
                                              </p>
                                              <button
                                                onClick={handleOpenSubjectModal}
                                                disabled={isLoading || subjectChanging}
                                                className={`flex items-center gap-2 py-2 px-3 rounded-2xl bg-white/15 hover:bg-white/25 transition-colors ring-2 ring-white/40 text-xs font-extrabold ${(isLoading || subjectChanging) ? 'opacity-50 cursor-not-allowed' : ''}`}
                                                title={subjectChanging ? "Switching Subject..." : "Change Subject"}
                                              >
                                                {subjectChanging ? "Switching..." : "Change"}
                                              </button>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-2 relative z-10">
                                            <LessonLanguageSwitch variant="map" show={!!findActiveChapter()?.hinglish} chapterId={findActiveChapter()?._id} />
                                            <AllChaptersButton size="md" hideLabelOnMobile onClick={() => setShowChapters(true)} />
                                          </div>
                                        </div>
                                      )
                                    );
                                  })()}
                                  <div className={`relative w-full mx-auto pb-40 pt-20 mt-28 rounded-3xl overflow-visible`} style={{
                                    minHeight: Math.max((localLevels.length + 1) * rowSpacing + 120, 400)
                                  }}>
                                    <OrganicPathSvg
                                      nodesCount={localLevels.length + 1}
                                      color={lighten(unitPalette[unitIdx % unitPalette.length], 0.25)}
                                      rowSpacing={rowSpacing}
                                      isMobile={isMobileLayout}
                                    />

                                    {localLevels.map((mod, index) => {
                                      const moduleIdHere = mod?._id;
                                      const unitIdHere = u?._id;
                                      const chapterIdHere = chapterId;
                                      const compositeKey = progressKey(chapterIdHere, unitIdHere, moduleIdHere);
                                      const isCompletedByCompositeKey = completedCompositeKeys.has(compositeKey);
                                      const isCompletedById = moduleIdHere && !isCompletedByCompositeKey
                                        ? completedIdSet.has(String(moduleIdHere))
                                        : false;
                                      const isCompleted = isCompletedByCompositeKey || isCompletedById;

                                      const firstIncompleteForUnit = localLevels.findIndex((m) => {
                                        const id = m?._id;
                                        if (!id) return true;
                                        const key = progressKey(chapterIdHere, unitIdHere, id);
                                        return !completedCompositeKeys.has(key) && !completedIdSet.has(String(id));
                                      });

                                       const isAdmin = user?.role === 'admin' && adminViewMode !== 'student';
                                       const activeChapterObj = findActiveChapter();
                                       const chapterFreeLessons = activeChapterObj?.freeLessonsCount != null ? Number(activeChapterObj.freeLessonsCount) : (userSubStatus?.defaultFreeLessonsCount ?? 1);
                                       const chapterPrice = activeChapterObj?.chapterPrice != null ? Number(activeChapterObj.chapterPrice) : (activeChapterObj?.lessonPrice != null ? Number(activeChapterObj.lessonPrice) : (userSubStatus?.defaultChapterPrice ?? userSubStatus?.defaultLessonPrice ?? 50));

                                       const isFreeLesson = index < chapterFreeLessons;
                                       const isChapterPurchased = chapterId && purchasedChapterSet.has(String(chapterId));
                                       const isPurchased = (mod?._id && purchasedModuleSet.has(String(mod._id))) || Boolean(isChapterPurchased);
                                       const isPaywallLocked = Boolean(lessonPaywall(mod, isCompleted));

                                       let status = "locked";
                                       if (isPaywallLocked) {
                                         status = "locked";
                                       } else if (isCompleted) {
                                         status = "completed";
                                       } else if (index === firstIncompleteForUnit) {
                                         status = "active";
                                       }
                                       const canClick = (status === 'active' || status === 'completed' || isAdmin || isPaywallLocked || isPurchased);
                                       const offset = getWaveOffset(index, isMobileLayout);

                                      return (
                                        <div
                                          key={index}
                                          id={`chapter-${mod._id}`}
                                          className="absolute w-full flex justify-center items-center px-4"
                                          onMouseEnter={() => {
                                            setHoveredIndex(index);
                                            setHoveredUnitModule(u._id);
                                          }}
                                          onMouseLeave={() => {
                                            setHoveredIndex(null);
                                            setHoveredUnitModule(null);
                                          }}
                                          style={{
                                            top: index * rowSpacing + 120,
                                            zIndex: status === "active" ? 50 : 10 + (localLevels.length - index),
                                            height: 0
                                          }}
                                        >
                                          <div className="relative">
                                            <PathNode
                                              status={status}
                                              disabled={!canClick}
                                              color={unitPalette[unitIdx % unitPalette.length]}
                                              lightenFn={lighten}
                                              darkenFn={darken}
                                              isDifficult={mod?.isDifficult || mod?.title?.toLowerCase()?.includes('hot module') || mod?.title?.toLowerCase()?.includes('difficult module')}
                                              isDescriptive={mod?.isDescriptive}
                                          isStory={mod?.isStory || mod?.type === "story" || mod?.title?.toLowerCase()?.includes("comic") || mod?.title?.toLowerCase()?.includes("story")}
                                              isPaywallLocked={isPaywallLocked}
                                              isPurchased={Boolean(isPurchased)}
                                              offset={offset}
                                              onClick={() => {
                                                if (isPaywallLocked) {
                                                  setSelectedPaywallModule({
                                                    id: mod._id,
                                                    title: mod.title || `Lesson ${index + 1}`,
                                                    chapterId: activeChapterObj?._id || chapterId,
                                                    chapterTitle: activeChapterObj?.title || '',
                                                    price: chapterPrice
                                                  });
                                                  setShowPaywallModal(true);
                                              return;
                                            }
                                            if (status === 'locked' && !isAdmin) {
                                              setShowProgressionWarning(true);
                                              return;
                                            }
                                            if (!canClick) return;
                                                saveScrollPosition();
                                                const params = new URLSearchParams();
                                                if (chapterId) params.set('chapterId', chapterId);
                                                if (u?._id) params.set('unitId', u._id);
                                                const query = params.toString();
                                                // Older chapters maintain classic comic style via ModuleEntryRedirect

                                                openLesson(`/learn/module/${mod._id}${query ? '?' + query : ''}`, mod);
                                              }}
                                            >
                                               {status === "active" && isPurchased && !isCompleted && <PurchasedBadge />}
                                               {status === "active" && !isPurchased && index === firstIncompleteForUnit && <StartBadge color={unitPalette[unitIdx % unitPalette.length]} />}
                                              </PathNode>
                                                                         {/* Always-Visible Label (3D Box Styling - Alternating) */}
                                             <div 
                                               onClick={() => {
                                                 if (isPaywallLocked) {
                                                   setSelectedPaywallModule({
                                                     id: mod._id,
                                                     title: mod.title || `Lesson ${index + 1}`,
                                                     chapterId: activeChapterObj?._id || chapterId,
                                                     chapterTitle: activeChapterObj?.title || '',
                                                     price: chapterPrice
                                                   });
                                                   setShowPaywallModal(true);
                                              return;
                                            }
                                            if (status === 'locked' && !isAdmin) {
                                              setShowProgressionWarning(true);
                                              return;
                                            }
                                            if (!canClick) return;
                                                 saveScrollPosition();
                                                 const params = new URLSearchParams();
                                                 if (chapterId) params.set('chapterId', chapterId);
                                                 if (u?._id) params.set('unitId', u._id);
                                                 const query = params.toString();
                                                 // Older chapters maintain classic comic style via ModuleEntryRedirect

                                                 openLesson(`/learn/module/${mod._id}${query ? '?' + query : ''}`, mod);
                                               }}
                                               className={`absolute top-1/2 -translate-y-1/2 flex items-center cursor-pointer group/label ${
                                               unitIdx % 2 === 0 ? "left-full ml-[6px] md:ml-[24px]" : "right-full mr-[6px] md:mr-[24px]"
                                             } ${!canClick ? 'opacity-50 grayscale' : ''}`}>
                                               <div className="relative w-[120px] md:w-[150px] h-auto">
                                                 {/* Bottom Layer (Depth) */}
                                                 <div className={`absolute inset-0 translate-y-[4px] rounded-2xl ${
                                                   status === "completed" ? "bg-[#CA8A04]" : isPurchased ? "bg-[#047857]" : status === "active" ? "bg-[#1D4ED8]" : "bg-[#CBD5E1]"
                                                 }`} />
                                                 {/* Top Layer (Surface) */}
                                                 <div className={`relative h-full rounded-2xl flex items-center justify-between pl-4 pr-3 py-2.5 border shadow-sm transition-transform active:translate-y-[2px] group-hover/label:-translate-y-[1px] ${
                                                   unitIdx % 2 !== 0 ? "flex-row-reverse pl-3 pr-4" : ""
                                                 } ${
                                                   status === "completed" ? "bg-[#FACC15] border-[#EAB308]" : status === "active" ? "bg-[#2C6DEF] border-[#1E40AF]" : "bg-white border-slate-200"
                                                 }`}>
                                                   <div className={`text-[11px] md:text-xs font-black leading-tight flex-1 break-words flex flex-wrap items-center gap-1.5 ${
                                                     unitIdx % 2 === 0 ? "text-left pr-2" : "text-right pl-2"
                                                   } ${
                                                     status === "completed"
                                                       ? "text-yellow-950"
                                                       : status === "active"
                                                         ? "text-white"
                                                         : "text-slate-700"
                                                   }`}>
                                                     <span>{mod?.title || "—"}</span>

                                                     
                                                     {!isAdmin && (

                                                     
                                                       <span className="text-[9.5px] md:text-[10.5px] font-extrabold tracking-wider uppercase opacity-90 border border-current rounded px-1.5 py-[1px] ml-1 flex-shrink-0 shadow-[0_0_8px_currentColor]">

                                                     
                                                         {/* Hidden for play store */}

                                                     
                                                       </span>

                                                     
                                                     )}

                                                     
                                                   </div>
                                                   <svg className={`w-[14px] h-[14px] flex-shrink-0 ${
                                                     unitIdx % 2 !== 0 ? "rotate-180" : ""
                                                   } ${
                                                     status === "completed"
                                                       ? "text-yellow-950/70"
                                                       : status === "active"
                                                         ? "text-white/80"
                                                         : "text-slate-400"
                                                   }`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                                     <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                                                   </svg>
                                                 </div>
                                               </div>
                                             </div>
                                           </div>
 
                                           {/* Inject Lottie every 3 modules (Alternating sides) */}
                                           {/*
                                           {(index + 1) % 3 === 0 && index < localLevels.length - 1 && (
                                             <PathAnimation
                                               data={pathAnimationData}
                                               offset={unitIdx % 2 === 0 ? (isMobileLayout ? -80 : -180) : (isMobileLayout ? 110 : 180)}
                                               top={rowSpacing * 0.5}
                                               isMobileLayout={isMobileLayout}
                                             />
                                           )}
                                           */}
                                        </div>
                                      );
                                    })}

                                    {/* Revision star at the end of the wavy path */}
                                    <div
                                      className="absolute w-full flex justify-center items-center px-4"
                                      style={{ top: localLevels.length * rowSpacing + 120, zIndex: 10, height: 0 }}
                                    >
                                      <div className="relative group" style={{ transform: `translateX(${getWaveOffset(localLevels.length, isMobileLayout)}px)` }}>
                                        <RevisionStar
                                          align="center"
                                          chapterId={chapterId}
                                          unitId={u?._id}
                                        />
                                        {/* Optional tooltip for revision star */}
                                        <div className="absolute left-full ml-10 top-1/2 -translate-y-1/2 bg-white/95 backdrop-blur-sm border-2 border-yellow-200 rounded-2xl shadow-xl px-5 py-4 w-56 hidden lg:block opacity-0 group-hover:opacity-100 transition-all duration-300 pointer-events-none">
                                          <div className="text-[10px] uppercase tracking-wider font-black text-yellow-500 mb-1">Final Challenge</div>
                                          <div className="text-base font-extrabold text-gray-800">Unit Revision</div>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </>
                        );
                      }
                      // Skeleton unit tree while nothing has loaded
                      return (
                        <div className="relative pt-12 pb-28">
                          <div className="sticky top-[var(--hy-top-offset,0px)] z-30 text-white px-6 py-5 rounded-3xl flex justify-between items-center mb-8 shadow-[0_10px_0_0_rgba(0,0,0,0.15)] max-w-3xl mx-auto border-4 animate-pulse"
                            style={{ background: `linear-gradient(90deg, #93C5FD, #60A5FA)`, borderColor: 'rgba(147, 197, 253, 0.35)' }}>
                            <div>
                              <p className="font-extrabold text-xl md:text-2xl">Loading unit…</p>
                              <p className="opacity-90 text-sm md:text-base">Please wait</p>
                            </div>
                          </div>
                          <div className="relative flex flex-col items-center gap-20 pt-24 pb-6 px-12">
                            {[0, 1, 2, 3, 4].map((idx) => (
                              <div key={idx} className="relative w-full flex items-center justify-center px-8">
                                {idx % 2 === 1 ? (
                                  <div className="absolute left-1/2 top-1/2 -translate-y-1/2 w-1/2">
                                    <div className="flex items-center">
                                      <div className="h-2 w-32 rounded-full bg-blue-100" />
                                      <div className="w-16 h-16 rounded-full bg-yellow-200 border-4 border-yellow-300 shadow ml-3" />
                                    </div>
                                  </div>
                                ) : (
                                  <div className="absolute right-1/2 top-1/2 -translate-y-1/2 w-1/2">
                                    <div className="flex items-center justify-end">
                                      <div className="w-16 h-16 rounded-full bg-yellow-200 border-4 border-yellow-300 shadow mr-3" />
                                      <div className="h-2 w-32 rounded-full bg-blue-100" />
                                    </div>
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })()}
                  </>
              </div>
            )}
          </main>

        {/* Right Panel - Leaderboard and Stats */}
        <aside className="hidden md:flex w-80 p-6 flex-col justify-start shrink-0 bg-white border-l border-blue-200 shadow-lg h-full overflow-y-auto no-scrollbar gap-6 relative">
          {/* Confetti burst when streak increases */}
          {showConfetti && (
            <div className="pointer-events-none absolute top-0 right-0 w-36 h-36">
              <div
                className="absolute text-2xl animate-bounce"
                style={{ top: 8, right: 8 }}
              >
                🎉
              </div>
              <div
                className="absolute text-2xl animate-bounce"
                style={{ top: 30, right: 48, animationDelay: "0.15s" }}
              >
                ✨
              </div>
              <div
                className="absolute text-2xl animate-bounce"
                style={{ top: 12, right: 72, animationDelay: "0.3s" }}
              >
                🎊
              </div>
              <div
                className="absolute text-2xl animate-bounce"
                style={{ top: 52, right: 20, animationDelay: "0.45s" }}
              >
                ⭐
              </div>
            </div>
          )}

          {/* Stars counters cards - Single Row */}
          <div className="flex flex-row gap-2">
            <div className="flex-1 bg-gradient-to-br from-yellow-50 to-orange-50 border-4 border-yellow-400 rounded-2xl px-3 py-2 shadow-[0_6px_0_0_rgba(0,0,0,0.10)]">
              <div className="flex items-center gap-2">
                <span className="text-xl animate-pulse">⭐</span>
                <div className="flex flex-col">
                  <div className="text-[10px] font-black text-yellow-700 uppercase leading-none mb-0.5">Total</div>
                  <div className="text-sm font-black text-yellow-600 leading-none">
                    {stars === null ? <span className="animate-pulse">...</span> : stars}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 bg-gradient-to-br from-blue-50 to-indigo-50 border-4 border-blue-400 rounded-2xl px-3 py-2 shadow-[0_6px_0_0_rgba(0,0,0,0.10)]">
              <div className="flex items-center gap-2">
                <span className="text-xl animate-bounce">⭐</span>
                <div className="flex flex-col">
                  <div className="text-[10px] font-black text-blue-700 uppercase leading-none mb-0.5">Weekly</div>
                  <div className="text-sm font-black text-blue-600 leading-none">
                    {weeklyStars}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Streak + Continue card */}
          <div className="w-full bg-white border-4 border-blue-300 rounded-2xl px-4 py-3 shadow-[0_8px_0_0_rgba(0,0,0,0.10)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xl">🔥</span>
                <div>
                  <div className="text-xs font-extrabold text-blue-700">
                    Daily streak
                  </div>
                  <div className="text-lg font-extrabold text-blue-600">
                    {streak} days
                  </div>
                </div>
              </div>
              <button
                onClick={() => {
                  const nextIndex = Math.max(0, firstIncompleteIndex);
                  const nextId =
                    modulesList?.[nextIndex]?._id || modulesList?.[0]?._id;
                  if (nextId) {
                    // Save scroll position before navigating
                    saveScrollPosition();
                    // Preserve chapterId in URL for navigation back
                    const params = new URLSearchParams();
                    if (chapterId) params.set('chapterId', chapterId);
                    const query = params.toString();
                    navigate(`/learn/module/${nextId}${query ? '?' + query : ''}`);
                  }
                }}
                className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-[0_6px_0_0_rgba(0,0,0,0.10)]"
              >
                Continue
              </button>
            </div>
          </div>

          <div className="w-full bg-white border-4 border-indigo-300 rounded-3xl px-4 py-4 shadow-[0_8px_0_0_rgba(0,0,0,0.10)] flex flex-col gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 overflow-hidden">
                  <span className="text-xl">🏆</span>
                  <div className="flex flex-col overflow-hidden">
                    <span className="text-[10px] font-black text-indigo-400 uppercase tracking-widest leading-none mb-1">Your School</span>
                    <div className="flex items-center gap-2 overflow-hidden">
                      <span className="text-xs font-black text-white bg-indigo-500 px-2 py-0.5 rounded-lg truncate">
                        {user?.school || "Not Set"}
                      </span>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => setIsChangingSchool(true)}
                  className="shrink-0 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 rounded-xl text-[10px] font-black transition-all active:scale-90 border border-indigo-100"
                >
                  CHANGE
                </button>
              </div>
              
              {/* Leaderboard Toggle */}
              <div className="flex bg-indigo-50/50 p-1 rounded-xl border border-indigo-100">
                <button 
                  onClick={() => setLeaderboardTimeframe("weekly")}
                  className={`flex-1 py-2 text-[10px] font-black rounded-lg transition-all ${leaderboardTimeframe === "weekly" ? "bg-white text-indigo-600 shadow-sm" : "text-indigo-400 hover:text-indigo-500"}`}
                >
                  WEEKLY
                </button>
                <button 
                  onClick={() => setLeaderboardTimeframe("total")}
                  className={`flex-1 py-2 text-[10px] font-black rounded-lg transition-all ${leaderboardTimeframe === "total" ? "bg-white text-indigo-600 shadow-sm" : "text-indigo-400 hover:text-indigo-500"}`}
                >
                  LIFETIME
                </button>
              </div>
            </div>

            <div className="relative">
              {(!user?.school || isChangingSchool) ? (
                <div className="flex flex-col gap-2">
                  <div className="flex gap-2">
                    <div className="relative flex-grow">
                      <input
                        type="text"
                        placeholder="Search school name..."
                        className="w-full px-3 py-1.5 rounded-xl border-2 border-indigo-100 text-sm focus:outline-none focus:border-indigo-400 font-bold"
                        value={leaderboardSchool}
                        onChange={(e) => {
                          setLeaderboardSchool(e.target.value);
                          setShowSuggestions(true);
                        }}
                        onFocus={() => { setShowSuggestions(true); }}
                      />
                      {showSuggestions && leaderboardSchool.length >= 2 && (
                        <div className="absolute left-0 right-0 top-full mt-2 bg-white border-2 border-indigo-100 rounded-2xl shadow-[0_12px_24px_-8px_rgba(79,70,229,0.2)] z-[1000] overflow-hidden max-h-64 overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200 no-scrollbar">
                          {schoolSuggestions.length > 0 ? (
                            schoolSuggestions.map((school, i) => (
                              <div
                                key={i}
                                className="px-4 py-3 hover:bg-indigo-50 cursor-pointer text-[11px] font-bold text-gray-700 transition-all border-b border-indigo-50 last:border-0 flex items-center gap-3 group"
                                onClick={async () => {
                                  handleLeaderboardSearch(null, school);
                                }}
                              >
                                <div className="w-6 h-6 rounded-lg bg-indigo-100 flex items-center justify-center text-indigo-500 group-hover:bg-indigo-200 transition-colors shrink-0">
                                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                                  </svg>
                                </div>
                                <span className="line-clamp-2 leading-snug">{school}</span>
                              </div>
                            ))
                          ) : (
                            <div className="px-4 py-6 text-center">
                              {leaderboardLoading ? (
                                <div className="animate-spin w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full mx-auto" />
                              ) : (
                                <div className="text-[11px] font-bold text-gray-400">
                                  No schools found.
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-col gap-2 max-h-[350px] overflow-y-auto pr-1 no-scrollbar">
              {leaderboardLoading ? (
                <div className="flex flex-col items-center py-6 gap-2">
                  <div className="animate-spin rounded-full h-6 w-6 border-2 border-indigo-300 border-t-indigo-600"></div>
                  <span className="text-xs font-bold text-indigo-400">Fetching leaderboard...</span>
                </div>
              ) : leaderboardData.length > 0 ? (
                <div className="space-y-2">
                  {leaderboardData.map((entry, i) => (
                    <div key={i} className={`flex items-center justify-between p-2 rounded-xl border ${entry.username === user.username ? 'bg-indigo-100 border-indigo-300' : 'bg-indigo-50/30 border-indigo-100'}`}>
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className={`w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-black shrink-0 ${i === 0 ? 'bg-yellow-400 text-white shadow-sm' : i === 1 ? 'bg-gray-300 text-white shadow-sm' : i === 2 ? 'bg-amber-600 text-white shadow-sm' : 'bg-indigo-100 text-indigo-500'}`}>
                          {i + 1}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-black text-gray-800 truncate">{entry.name || entry.username}</span>
                          <span className="text-[10px] font-bold text-gray-400 truncate uppercase tracking-tighter">{entry.school || "No School Listed"}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 bg-white/60 px-1.5 py-0.5 rounded-lg border border-indigo-50 shadow-sm">
                        <span className="text-[10px] font-black text-indigo-600">{entry.totalPoints}</span>
                        <span className="text-[10px]">⭐</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : leaderboardSearched ? (
                <div className="flex flex-col items-center py-8 opacity-60">
                  <span className="text-2xl mb-1">🔍</span>
                  <span className="text-xs font-bold text-gray-400">No students found</span>
                </div>
              ) : (
                <div className="flex flex-col items-center py-8 opacity-40">
                  <span className="text-2xl mb-1">🏫</span>
                  <span className="text-xs font-bold text-gray-500 text-center px-4">See where you stand in your school!</span>
                </div>
              )}
            </div>
          </div>

        {/* Mobile Sticky Leaderboard Button removed - now in header */}

        </aside>

        {/* Subject Change Modal */}
        {showSubjectModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full max-h-[80vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xl font-bold text-gray-800">Change Subject</h3>
                <button
                  onClick={() => setShowSubjectModal(false)}
                  className="text-gray-500 hover:text-gray-700 text-2xl"
                >
                  ✕
                </button>
              </div>
              <div className="space-y-2">
                {subjectOptions.map((subject) => (
                  <button
                    key={subject}
                    onClick={() => handleSubjectChange(subject)}
                    className={`w-full p-3 text-left rounded-lg border-2 transition-colors ${subject === subjectName
                      ? 'bg-blue-100 border-blue-500 text-blue-700'
                      : 'bg-white border-gray-300 hover:border-gray-400 text-gray-700'
                      }`}
                  >
                    <span className="font-medium">{subject}</span>
                    {subject === subjectName && (
                      <span className="ml-2 text-sm text-blue-600">(Current)</span>
                    )}
                  </button>
                ))}
              </div>
              {subjectOptions.length === 0 && (
                <p className="text-gray-500 text-center py-4">No subjects available</p>
              )}
            </div>
          </div>
        )}
        {/* Mobile Leaderboard Popup - Premium Redesign */}
        {showMobileLeaderboard && (
          <div className="fixed inset-0 z-[2000] bg-blue-900/40 backdrop-blur-md flex items-end justify-center sm:items-center p-0 sm:p-4 animate-in fade-in duration-300">
            <div 
              className="w-full sm:max-w-md bg-white rounded-t-[40px] sm:rounded-[32px] shadow-[0_-12px_40px_-12px_rgba(0,0,0,0.3)] flex flex-col max-h-[92vh] overflow-hidden animate-in slide-in-from-bottom duration-500 cubic-bezier(0.34, 1.56, 0.64, 1)"
            >
              {/* Handle Bar for Mobile Swipe Feel */}
              <div className="w-12 h-1.5 bg-gray-200 rounded-full mx-auto mt-3 mb-1 shrink-0" />
              
              {/* Premium Header */}
              <div className="px-6 py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-2xl flex items-center justify-center shadow-lg transform -rotate-6">
                    <span className="text-2xl">🏆</span>
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-blue-900 uppercase tracking-tight leading-none mb-1">Rankings</h3>
                    <p className="text-[10px] font-bold text-blue-500/60 uppercase tracking-widest truncate max-w-[200px]">
                      {user?.school || "Hoshiyaar Global"}
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowMobileLeaderboard(false)}
                  className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-400 hover:bg-blue-100 transition-colors active:scale-90"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Stats & Toggle Section */}
              <div className="px-6 py-2 flex flex-col gap-4">
                <div className="flex bg-blue-50/50 p-1.5 rounded-2xl border border-blue-100">
                  <button 
                    onClick={() => setLeaderboardTimeframe("weekly")}
                    className={`flex-1 py-3 text-[11px] font-black rounded-xl transition-all duration-300 ${leaderboardTimeframe === "weekly" ? "bg-white text-blue-600 shadow-sm scale-[1.02]" : "text-blue-300 hover:text-blue-400"}`}
                  >
                    WEEKLY
                  </button>
                  <button 
                    onClick={() => setLeaderboardTimeframe("total")}
                    className={`flex-1 py-3 text-[11px] font-black rounded-xl transition-all duration-300 ${leaderboardTimeframe === "total" ? "bg-white text-blue-600 shadow-sm scale-[1.02]" : "text-blue-300 hover:text-blue-400"}`}
                  >
                    LIFETIME
                  </button>
                </div>
              </div>

              {/* Leaderboard List */}
              <div className="flex-grow overflow-y-auto px-6 py-4 no-scrollbar">
                {leaderboardLoading ? (
                  <div className="flex flex-col items-center py-20 gap-4">
                    <div className="relative w-16 h-16">
                      <div className="absolute inset-0 rounded-full border-4 border-blue-100"></div>
                      <div className="absolute inset-0 rounded-full border-4 border-blue-500 border-t-transparent animate-spin"></div>
                    </div>
                    <span className="text-sm font-black text-blue-400 uppercase tracking-widest">Updating Stats...</span>
                  </div>
                ) : leaderboardData.length > 0 ? (
                  <div className="space-y-3 pb-8">
                    {leaderboardData.map((entry, i) => {
                      const isMe = entry.username === user.username;
                      const isTop3 = i < 3;
                      const rankColor = i === 0 ? "text-yellow-500" : i === 1 ? "text-slate-400" : i === 2 ? "text-orange-600" : "text-blue-300";
                      const rankBg = i === 0 ? "bg-yellow-100" : i === 1 ? "bg-slate-100" : i === 2 ? "bg-orange-100" : "bg-blue-50";
                      const rankIconBg = isMe ? "bg-white/20" : rankBg;
                      const bgColor = isMe ? "bg-blue-600 shadow-blue-200" : "bg-white border-blue-50";
                      
                      return (
                        <div 
                          key={i} 
                          className={`flex items-center justify-between p-4 rounded-[24px] border-2 transition-all duration-300 ${bgColor} ${isMe ? "border-blue-500 shadow-xl" : "border-gray-50 hover:border-blue-100 shadow-sm"}`}
                        >
                          <div className="flex items-center gap-4 overflow-hidden">
                            <div className={`w-10 h-10 flex items-center justify-center rounded-2xl text-sm font-black shrink-0 ${rankIconBg} ${rankColor}`}>
                              {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : i + 1}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className={`text-sm font-black truncate ${isMe ? "text-white" : "text-blue-900"}`}>
                                {entry.name || entry.username}
                                {isMe && <span className="ml-2 text-[8px] bg-white/20 px-1.5 py-0.5 rounded-full">YOU</span>}
                              </span>
                              <span className={`text-[9px] font-bold uppercase tracking-tight truncate ${isMe ? "text-blue-100" : "text-blue-300"}`}>
                                {entry.school || "Anonymous Student"}
                              </span>
                            </div>
                          </div>
                          <div className={`flex items-center gap-1.5 shrink-0 px-3 py-1.5 rounded-2xl border ${isMe ? "bg-white/10 border-white/20" : "bg-blue-50/50 border-blue-100"}`}>
                            <span className={`text-sm font-black ${isMe ? "text-white" : "text-blue-600"}`}>{entry.totalPoints}</span>
                            <span className="text-xs">⭐</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center py-20 text-center opacity-40">
                    <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                      <span className="text-4xl">🔎</span>
                    </div>
                    <span className="text-sm font-black text-gray-500 uppercase tracking-widest px-8">No rankings yet for your school!</span>
                  </div>
                )}
              </div>
              
              {/* Bottom Decoration/Branding */}
              <div className="p-6 bg-gradient-to-t from-blue-50/50 to-transparent shrink-0">
                <div className="flex items-center justify-center gap-2 opacity-30">
                  <span className="text-[10px] font-black text-blue-900 uppercase tracking-[0.2em]">Hoshiyaar Academy</span>
                </div>
              </div>
            </div>
          </div>
        )}
        </>
        )}

        {isMobileLayout && (
          <BottomNavigation />
        )}
        
        {/* School Prompt Modal */}
        {showSchoolPrompt && (
          <div className="fixed inset-0 z-[1000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full text-center shadow-2xl relative">
              <button 
                onClick={() => setShowSchoolPrompt(false)}
                className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-6 h-6">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm border-4 border-white ring-4 ring-yellow-50">
                <span className="text-4xl">🏆</span>
              </div>
              
              <h2 className="text-2xl font-black text-gray-900 mb-2">
                Where do you rank in your school?
              </h2>
              
              <p className="text-gray-600 font-medium mb-6">
                Add your school to see how you rank against students in your school
              </p>

              <button
                onClick={() => {
                  setShowSchoolPrompt(false);
                  navigate('/ranks');
                }}
                className="w-full bg-[#2563EB] hover:bg-blue-700 text-white font-bold text-lg py-3 rounded-xl transition-colors shadow-md"
              >
                Add My School
              </button>
            </div>
          </div>
        )}

        {/* Modern All Chapters Modal Dialog */}
        {chaptersOpenedRef.current && (
        <AllChaptersModal
          isOpen={showChapters}
          onClose={() => setShowChapters(false)}
          chaptersList={chaptersList}
          currentChapterId={chapterId}
          chapterStats={chapterStats}
          statsLoading={statsLoading}
          classLevel={user?.classLevel}
          board={selectedBoard}
          user={user}
          adminViewMode={adminViewMode}
          onSelectChapter={handleChapterSelect}
          subjectName={inSstChapter ? 'Social Science' : subjectName}
          worldChapters={inSstChapter ? (sstChapters || []).map((c) => ({ ...c, world: 'sst' })) : null}
        />
        )}

        {/* My Unlocked Lessons (Pay As You Go) Modal */}
        {showPurchasedModal && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in font-sans">
            <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl relative border border-gray-100 max-h-[85vh] flex flex-col">
              <button
                onClick={() => setShowPurchasedModal(false)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center font-bold text-sm transition-colors"
              >
                ✕
              </button>

              <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-100">
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center text-2xl shrink-0 shadow-inner">
                  💎
                </div>
                <div>
                  <h3 className="text-xl font-extrabold text-gray-900">
                    My Unlocked Lessons
                  </h3>
                  <p className="text-xs text-emerald-700 font-semibold">
                    {userSubStatus?.purchasedModules?.length || purchasedModuleSet.size} lesson{(userSubStatus?.purchasedModules?.length || purchasedModuleSet.size) === 1 ? '' : 's'} unlocked with lifetime access
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1">
                {(userSubStatus?.purchasedModules || []).map((m, idx) => (
                  <div
                    key={m.moduleId || idx}
                    className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50/50 to-white border border-emerald-200 flex items-center justify-between gap-3 shadow-xs hover:border-emerald-300 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0"></span>
                        <h4 className="font-bold text-sm text-gray-900 truncate">
                          {m.title || `Lesson ${m.moduleId}`}
                        </h4>
                      </div>
                      <div className="text-[11px] text-gray-500 mt-1 flex items-center gap-2">
                        {m.chapterTitle && <span>{m.chapterTitle}</span>}
                        {m.chapterTitle && <span>•</span>}
                        <span className="text-emerald-700 font-bold">Lifetime Access</span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setShowPurchasedModal(false);
                        const params = new URLSearchParams();
                        if (m.chapterId) params.set('chapterId', m.chapterId);
                        const q = params.toString();
                        navigate(`/learn/module/${m.moduleId}${q ? '?' + q : ''}`);
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-black text-xs shrink-0 shadow-sm active:scale-95 transition-all flex items-center gap-1.5"
                    >
                      <span>Play</span>
                      <span>🚀</span>
                    </button>
                  </div>
                ))}

                {(!userSubStatus?.purchasedModules || userSubStatus.purchasedModules.length === 0) && (
                  <div className="text-center py-8 text-gray-500">
                    <p className="text-sm">You haven't unlocked any single lessons yet.</p>
                  </div>
                )}
              </div>

              <div className="pt-4 mt-3 border-t border-gray-100 flex items-center justify-between gap-3">
                <button
                  onClick={() => {
                    setShowPurchasedModal(false);
                    navigate('/subscription');
                  }}
                  className="w-full py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-800 font-bold text-xs transition-colors text-center"
                >
                  Manage Subscription &amp; Plans →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Progression Warning Modal */}
      {showProgressionWarning && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in font-sans">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl relative border border-gray-100">
            <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <span className="text-2xl">🔒</span>
            </div>
            <h3 className="text-xl font-black text-gray-800 mb-2">Lesson Locked</h3>
            <p className="text-gray-600 font-semibold mb-6">Please complete the previous lesson to continue.</p>
            <button 
              onClick={() => setShowProgressionWarning(false)}
              className="w-full py-3 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-xl font-bold transition-all active:scale-95 shadow-md"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Paywall Subscription Modal */}
        {showPaywallModal && paywallWorld !== 'gita' && examLockOn(access, user) && (
          <LessonLock
            access={access}
            world={paywallWorld}
            lessonId={selectedPaywallModule?.id}
            lessonTitle={selectedPaywallModule?.title || ''}
            onBack={() => { setShowPaywallModal(false); setPaywallWorld('science'); }}
            onPaid={() => { setShowPaywallModal(false); fetchUserSubStatus(); refreshAccess(); }}
          />
        )}
        {showPaywallModal && !(paywallWorld !== 'gita' && examLockOn(access, user)) && (
          <PaywallModal
            isOpen={showPaywallModal}
            world={paywallWorld}
            onClose={() => { setShowPaywallModal(false); setPaywallWorld('science'); }}
            onSuccess={() => {
              setShowPaywallModal(false);
              fetchUserSubStatus();
              refreshAccess();
            }}
          />
        )}
      </div>
    </ReviewProvider>
  );
};

export default LearnDashboard;
