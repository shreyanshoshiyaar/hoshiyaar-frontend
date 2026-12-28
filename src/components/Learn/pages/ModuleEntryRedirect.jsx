import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useModuleItems } from '../../../hooks/useModuleItems';
import { useReview } from '../../../context/ReviewContext.jsx';
import { useAuth } from '../../../context/AuthContext.jsx';
import SimpleLoading from '../../ui/SimpleLoading.jsx';
import { getLearningParams } from '../../../utils/analyticsHelpers.js';
import { trackAppError, trackFirstModuleStatus } from '../../../utils/analytics.js';
import paymentService from '../../../services/paymentService.js';
import curriculumService from '../../../services/curriculumService.js';
import PaywallModal from '../../features/Subscription/PaywallModal.jsx';
import LessonLock from '../../features/Subscription/LessonLock.jsx';
import { examLockOn } from '../../../utils/examLock.js';
import { useAccess } from '../../../context/AccessContext.jsx';
import { isNewStyleStory } from '../../../utils/comicStyleHelper.js';
import { unlockMobileAudio, prefetchTts } from '../../../utils/audioPreloadService.js';
import { remindMicIfNeeded } from '../../../utils/micPermission.js';
import { MIC_SETTINGS_EVENT } from '../../common/MicSettingsPrompt.jsx';
import { storyOpeningTtsUrls } from '../../../utils/storyScenes.js';
import { clarityEvent } from '../../../utils/clarity.js';

// New voices take a few seconds to generate, so start the story's opening lines now, while
// the story screen is still loading; it plays the same downloads (first line first)
const preloadStoryOpening = (items, idx) => {
  try {
    storyOpeningTtsUrls(items, idx, 3).forEach((url, i) => prefetchTts(url, { priority: i === 0 }));
  } catch (_) {}
};

export default function ModuleEntryRedirect() {
  const navigate = useNavigate();
  const { moduleNumber } = useParams();
  const location = useLocation();
  const { reset } = useReview();
  const { user } = useAuth();
  const searchSuffix = location.search || '';

  const [showPrompt, setShowPrompt] = useState(false);
  const [resumePathState, setResumePathState] = useState(null);
  const [unsupportedType, setUnsupportedType] = useState(false);

  // Trial / pass gatekeeper: the server counts this lesson against the trial or refuses it
  const [accessChecking, setAccessChecking] = useState(true);
  const [showPaywall, setShowPaywall] = useState(false);
  // The lesson belongs to a "Pro only" chapter (closed without Pro, also during the trial)
  const [proOnly, setProOnly] = useState(false);
  // A Gita lesson after the free ones: its chapter must be bought (not the Science trial or pass)
  const [gitaPro, setGitaPro] = useState(false);
  const [gitaChapterId, setGitaChapterId] = useState('');
  // An SST lesson after the free ones: the SST Pass (not the Science trial or pass)
  const [sstPro, setSstPro] = useState(false);
  const [accessAttempt, setAccessAttempt] = useState(0);
  const { access, setAccess } = useAccess();
  // Fetched at the same time as the access check (the server refuses the content of a closed lesson anyway),
  // so the lesson opens one round trip sooner
  const { items, loading, error, errorInfo, retry } = useModuleItems(moduleNumber);

  // The content was refused while the access check was still deciding (e.g. a lesson just bought or
  // a guest who just signed up): load it again once access is confirmed
  const retriedAfterAccess = React.useRef('');
  useEffect(() => {
    if (accessChecking || showPaywall || !error) return;
    const key = `${moduleNumber}:${accessAttempt}`;
    if (retriedAfterAccess.current === key) return;
    retriedAfterAccess.current = key;
    retry();
  }, [accessChecking, showPaywall, error, moduleNumber, accessAttempt]);

  useEffect(() => {
    // Unlock audio early, and ask for the microphone again if the pop-up was missed or refused
    unlockMobileAudio();
    remindMicIfNeeded()
      .then((next) => { if (next === 'show-settings-card') window.dispatchEvent(new CustomEvent(MIC_SETTINGS_EVENT)); })
      .catch(() => {});
  }, [moduleNumber]);

  useEffect(() => {
    let isMounted = true;
    const verifyModuleAccess = async () => {
      if (!moduleNumber) return;
      try {
        setAccessChecking(true);
        const res = await paymentService.startLesson(moduleNumber);
        if (!isMounted) return;
        if (res?.access) setAccess(res.access);
        setProOnly(res?.hasAccess === false && (res?.proOnly === true || res?.reason === 'pro_only'));
        setGitaPro(res?.hasAccess === false && (res?.gitaPro === true || res?.reason === 'gita_pro'));
        setGitaChapterId(String(res?.gitaChapterId || ''));
        setSstPro(res?.hasAccess === false && (res?.sstPro === true || res?.reason === 'sst_pro'));
        setShowPaywall(res?.hasAccess === false);
      } catch (err) {
        // Network trouble: carry on; the lesson content endpoint still enforces access
        console.warn('[ModuleEntryRedirect] start-lesson failed:', err);
        if (isMounted) setShowPaywall(false);
      } finally {
        if (isMounted) setAccessChecking(false);
      }
    };

    verifyModuleAccess();
    return () => { isMounted = false; };
  }, [moduleNumber, accessAttempt, setAccess]);

  // Clarity funnel: the "This is a Pro chapter" screen (the ₹99 offer) showed
  useEffect(() => { if (showPaywall && proOnly) clarityEvent('paywall_seen'); }, [showPaywall, proOnly]);

  useEffect(() => {
    // GA4 Tracking: Level Start
    if (moduleNumber) {
      const key = `level_start_${moduleNumber}`;
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, "true");
        sessionStorage.setItem(`module_start_time_${moduleNumber}`, Date.now().toString());

        const searchParams = new URLSearchParams(window.location.search);
        const title = searchParams.get('title') || `Module ${moduleNumber}`;
        const chapterIdParam = searchParams.get('chapterId');
        const unitIdParam = searchParams.get('unitId');

        window.hyTrack?.("level_start", {
          ...getLearningParams({
            user,
            module: { id: moduleNumber, levelName: title, moduleName: title, chapter: chapterIdParam, unit: unitIdParam },
            source: searchParams.get('source') || "module_start"
          }),
          class: user?.classLevel || "unknown_class",
          module_id: moduleNumber,
          module_status: 'started',
          chapter_id: chapterIdParam
        });

        window.hyTrack?.("module_opened", {
          class: user?.classLevel || "unknown_class",
          module_id: moduleNumber,
          module_status: 'opened',
          chapter_id: chapterIdParam
        });
        
        trackFirstModuleStatus('started');
      }
    }
  }, [moduleNumber, user]);

  useEffect(() => {
    // If paywall is blocking or still verifying access, do not navigate
    if (accessChecking || showPaywall) return;

    // Fresh review queue per lesson
    try { reset(); } catch (_) {}
    if (loading) return;
    if (error) {
      console.error('[ModuleEntryRedirect] Error loading items:', error);
      trackAppError('ERR_MODULE_LOAD_FAILED', { module_id: moduleNumber, error_message: error.message || 'Network error' });
      return;
    }
    
    if (!items || items.length === 0) {
      console.warn('[ModuleEntryRedirect] No items found for module:', moduleNumber);
      return;
    }
    
    // Resume functionality
    const isReviewMode = searchSuffix.includes('review=true') || searchSuffix.includes('revision=true');
    if (!isReviewMode && !showPrompt) {
      try {
        const resumePath = localStorage.getItem(`resume_lesson_${moduleNumber}`);
        if (resumePath && !resumePathState) {
          setResumePathState(resumePath);
          setShowPrompt(true);
          return; // Pause navigation, wait for user input
        }
      } catch (e) {
        console.warn('Error reading resume state:', e);
      }
    }
    
    if (!showPrompt) {
      const idx = 0;
      const first = items[idx];
      
      switch (first?.type) {
        case 'engagement':
        case 'engagement-audio':
        case 'engagement-mcq':
        case 'engagement-rearrange':
          navigate(`/learn/module/${moduleNumber}/engagement/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'multiple-choice':
          navigate(`/learn/module/${moduleNumber}/mcq/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'fill-in-the-blank':
          navigate(`/learn/module/${moduleNumber}/fillups/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'rearrange':
          navigate(`/learn/module/${moduleNumber}/rearrange/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'descriptive':
          navigate(`/learn/module/${moduleNumber}/descriptive/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'didyouknow':
        case 'did_you_know':
        case 'did-you-know':
        case 'remember':
          navigate(`/learn/module/${moduleNumber}/didyouknow/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'comic': {
          const searchParams = new URLSearchParams(window.location.search);
          const isNew = isNewStyleStory({
            item: first,
            items,
            chapterId: searchParams.get('chapterId'),
            chapterTitle: searchParams.get('title')
          });
          if (isNew) {
            preloadStoryOpening(items, idx);
            navigate(`/learn/module/${moduleNumber}/story/${idx}${searchSuffix}`, { replace: true });
          } else {
            navigate(`/learn/module/${moduleNumber}/concept/${idx}${searchSuffix}`, { replace: true });
          }
          break;
        }
        case 'story':
          preloadStoryOpening(items, idx);
          navigate(`/learn/module/${moduleNumber}/story/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'blackboard':
        case 'blackboard-step':
        case 'board':
          navigate(`/learn/module/${moduleNumber}/blackboard/${idx}${searchSuffix}`, { replace: true });
          break;
        case 'concept':
        case 'statement':
        case 'video':
        default:
          navigate(`/learn/module/${moduleNumber}/concept/${idx}${searchSuffix}`, { replace: true });
          break;
      }
    }
  }, [items, loading, error, moduleNumber, navigate, searchSuffix, showPrompt, resumePathState, accessChecking, showPaywall]);

  const handleResume = () => {
    navigate(resumePathState, { replace: true });
  };

  const handleStartOver = () => {
    localStorage.removeItem(`resume_lesson_${moduleNumber}`);
    setShowPrompt(false);
    setResumePathState(null);
  };

  if (accessChecking) return <SimpleLoading text="Checking access..." />;

  if (showPaywall && gitaPro) {
    const sp = new URLSearchParams(window.location.search);
    const chapterIdParam = sp.get('chapterId');
    const backTo = chapterIdParam ? `/learn?chapterId=${encodeURIComponent(chapterIdParam)}&world=gita` : '/gita';
    const g = access?.gita || {};
    const buyChapter = gitaChapterId || chapterIdParam || '';
    return (
      <div className="min-h-screen bg-[#FFF8F1] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#FB923C] to-[#C2410C] flex items-center justify-center text-4xl mb-5 shadow-[0_8px_24px_rgba(234,88,12,0.35)]" aria-hidden="true">
          🪷
        </div>
        <h2 className="text-2xl font-black text-slate-900 mb-2">Unlock this chapter</h2>
        <p className="text-sm font-semibold text-slate-500 max-w-xs mb-7">
          {Number(g.freeLessons) > 0 ? `You've played the ${g.freeLessons} free Gita lessons. ` : ''}Unlock this chapter once for ₹{g.price ?? 99} and every lesson in it stays open for good.
        </p>
        <button
          onClick={() => navigate(buyChapter ? `/gita-pro?chapter=${encodeURIComponent(buyChapter)}&buy=1` : '/gita-pro')}
          className="w-full max-w-xs px-6 py-3.5 rounded-2xl bg-gradient-to-b from-[#FB923C] to-[#EA580C] text-white font-black text-base shadow-[0_4px_0_0_#9A3412] active:translate-y-[2px] active:shadow-[0_2px_0_0_#9A3412] transition-all"
        >
          Unlock chapter ₹{g.price ?? 99}
        </button>
        <button
          onClick={() => navigate(backTo, { replace: true })}
          className="mt-3 w-full max-w-xs px-6 py-3 rounded-2xl border-2 border-slate-200 bg-white text-slate-700 font-black text-sm active:scale-95 transition-all"
        >
          Back to the Gita
        </button>
      </div>
    );
  }

  // Exam Pass on: the lock screen with this lesson's scene (Science and SST lessons after the free ones)
  if (showPaywall && !proOnly && !gitaPro && examLockOn(access, user)) {
    const sp = new URLSearchParams(window.location.search);
    const cid = sp.get('chapterId');
    const sstLesson = sstPro || sp.get('world') === 'sst';
    const back = cid ? `/learn?chapterId=${encodeURIComponent(cid)}${sstLesson ? '&world=sst' : ''}` : (sstLesson ? '/sst' : '/learn');
    return (
      <div className="fixed inset-0 bg-[#1E1B4B]">
        <LessonLock
          access={access}
          world={sstLesson ? 'sst' : 'science'}
          lessonId={moduleNumber}
          lessonTitle={sp.get('title') || ''}
          onBack={() => navigate(back, { replace: true })}
          onPaid={() => { setShowPaywall(false); setSstPro(false); setAccessAttempt((n) => n + 1); }}
        />
      </div>
    );
  }

  if (showPaywall && sstPro) {
    const chapterIdParam = new URLSearchParams(window.location.search).get('chapterId');
    const backTo = chapterIdParam ? `/learn?chapterId=${encodeURIComponent(chapterIdParam)}&world=sst` : '/sst';
    return (
      <div className="fixed inset-0 bg-[#DDF0F5]">
        <PaywallModal
          isOpen={true}
          world="sst"
          onClose={() => navigate(backTo, { replace: true })}
          onSuccess={() => { setShowPaywall(false); setSstPro(false); setAccessAttempt((n) => n + 1); }}
        />
      </div>
    );
  }

  if (showPaywall && proOnly) {
    const chapterIdParam = new URLSearchParams(window.location.search).get('chapterId');
    const backTo = chapterIdParam ? `/learn?chapterId=${encodeURIComponent(chapterIdParam)}` : '/learn';
    return (
      <div className="min-h-screen bg-[#F0F6FF] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-20 h-20 rounded-full bg-gradient-to-br from-amber-300 to-orange-400 flex items-center justify-center text-4xl mb-5 shadow-[0_8px_24px_rgba(251,146,60,0.35)]">
          👑
        </div>
        <h2 className="text-2xl font-black text-slate-900 mb-2">This is a Pro chapter</h2>
        <p className="text-sm font-semibold text-slate-500 max-w-xs mb-7">
          Unlock HoshiYaar Pro to play every lesson in this chapter, and all the other chapters too.
        </p>
        <button
          onClick={() => navigate('/subscription')}
          className="w-full max-w-xs px-6 py-3.5 rounded-2xl bg-gradient-to-b from-amber-400 to-orange-500 text-[#3B2600] font-black text-base shadow-[0_4px_0_0_#C2410C] active:translate-y-[2px] active:shadow-[0_2px_0_0_#C2410C] transition-all"
        >
          Unlock Pro
        </button>
        <button
          onClick={() => navigate(backTo, { replace: true })}
          className="mt-3 w-full max-w-xs px-6 py-3 rounded-2xl border-2 border-slate-200 bg-white text-slate-700 font-black text-sm active:scale-95 transition-all"
        >
          Back to chapters
        </button>
      </div>
    );
  }

  if (showPaywall) {
    const searchParams = new URLSearchParams(window.location.search);
    const lessonTitle = searchParams.get('title') || 'Lesson';

    const chapterIdParam = searchParams.get('chapterId');
    // an SST lesson (a guest asked to create an account) goes back to its SST map
    const sstWorld = searchParams.get('world') === 'sst';
    const backTo = chapterIdParam ? `/learn?chapterId=${encodeURIComponent(chapterIdParam)}${sstWorld ? '&world=sst' : ''}` : (sstWorld ? '/sst' : '/learn');
    return (
      <div className="fixed inset-0 bg-[#F0F6FF]">
        <PaywallModal
          isOpen={true}
          onClose={() => {
            // A guest who just created an account gets their remaining trial lessons; try again.
            // login() has already stored the new account, but `user` here is from before it.
            let nowRegistered = false;
            try { nowRegistered = JSON.parse(localStorage.getItem('user') || 'null')?.isGuest === false; } catch (_) {}
            if (user?.isGuest && nowRegistered) {
              setShowPaywall(false);
              setAccessAttempt(n => n + 1);
              return;
            }
            navigate(backTo, { replace: true });
          }}
          onSuccess={() => {
            setShowPaywall(false);
            setAccessAttempt(n => n + 1);
          }}
          moduleTitle={lessonTitle}
        />
      </div>
    );
  }

  if (loading) return <SimpleLoading text="Loading Module Content..." />;
  if (error) {
    // The server says this lesson is not there any more (removed, or its chapter taken down): say so, forget it as
    // the "continue here" lesson, and go back to the chapters; trying again would only fail again
    if (errorInfo?.status === 404) {
      const chapterIdParam = new URLSearchParams(window.location.search).get('chapterId');
      const backTo = chapterIdParam ? `/learn?chapterId=${encodeURIComponent(chapterIdParam)}` : '/learn';
      const forgetLesson = () => {
        try {
          localStorage.removeItem(`resume_lesson_${moduleNumber}`);
          localStorage.removeItem('hoshiyaar_last_path');
          Object.keys(localStorage).filter((k) => k.startsWith('hy_last_lesson')).forEach((k) => {
            try { if (String(localStorage.getItem(k) || '').includes(String(moduleNumber))) localStorage.removeItem(k); } catch (_) {}
          });
        } catch (_) {}
        // The lesson lists this phone remembered are out of date: drop them so the chapter map loads fresh ones
        try { curriculumService.clearCache?.(); } catch (_) {}
        try {
          Object.keys(sessionStorage).filter((k) => k.startsWith('unit_list_cache') || k.startsWith('unit_modules_cache') || k.startsWith('unitModules')).forEach((k) => sessionStorage.removeItem(k));
        } catch (_) {}
      };
      return (
        <div className="p-10 text-center flex flex-col items-center justify-center min-h-[60vh]">
          <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mb-4 text-3xl" aria-hidden="true">📚</div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">This lesson isn't available</h2>
          <p className="text-gray-500 mb-6 max-w-md">It has been moved or updated. Pick a lesson from your chapter to keep going.</p>
          <button
            onClick={() => { forgetLesson(); navigate(backTo, { replace: true }); }}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-colors shadow-sm active:scale-95"
          >
            Go to my chapter
          </button>
        </div>
      );
    }
    return (
      <div className="p-10 text-center flex flex-col items-center justify-center min-h-[50vh]">
        <div className="w-16 h-16 bg-red-100 text-red-600 rounded-full flex items-center justify-center mb-4">
          <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Oops! Something went wrong</h2>
        <p className="text-gray-500 mb-6 max-w-md">We couldn't load this module right now. It might be unavailable or under maintenance.</p>
        <div className="flex flex-col sm:flex-row gap-3">
          <button 
            onClick={retry}
            className="px-6 py-3 bg-white border-2 border-blue-600 text-blue-600 hover:bg-blue-50 rounded-xl font-bold transition-colors shadow-sm active:scale-95"
          >
            Try Again
          </button>
          <button 
            onClick={() => navigate('/learn')}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-colors shadow-sm active:scale-95"
          >
            Go Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  if (showPrompt) {
    return (
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-sm w-full shadow-2xl transform transition-all animate-fade-in text-center">
          <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl">
            ⏳
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 mb-2">Resume Lesson?</h2>
          <p className="text-gray-600 font-medium mb-6">
            You left this lesson unfinished. Do you want to resume where you left off or start over?
          </p>
          <div className="flex flex-col gap-3">
            <button 
              onClick={handleResume}
              className="w-full py-3 px-4 bg-blue-600 text-white rounded-2xl font-bold text-lg hover:bg-blue-700 shadow-md hover:shadow-lg transition-all active:scale-95"
            >
              Resume
            </button>
            <button 
              onClick={handleStartOver}
              className="w-full py-3 px-4 bg-gray-100 text-gray-700 rounded-2xl font-bold text-lg hover:bg-gray-200 transition-all active:scale-95"
            >
              Start Over
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (unsupportedType) {
    return (
      <div className="p-10 text-center">
        <h2 className="text-2xl font-bold text-blue-900 mb-4">This lesson isn't ready yet.</h2>
        <p className="text-blue-700/60 mb-6">Our team is still working on this content type. Please check back later!</p>
        <button 
          onClick={() => navigate('/learn')}
          className="px-6 py-2 bg-blue-600 text-white rounded-full font-bold"
        >
          Go Back to Dashboard
        </button>
      </div>
    );
  }

  const searchParams = new URLSearchParams(location.search || '');
  const chapterIdParam = searchParams.get('chapterId');
  const unitIdParam = searchParams.get('unitId');
  const backUrl = chapterIdParam 
    ? `/learn?chapterId=${encodeURIComponent(chapterIdParam)}${unitIdParam ? `&unitId=${encodeURIComponent(unitIdParam)}` : ''}`
    : '/learn';

  if (!items || items.length === 0) {
    return (
      <div className="min-h-screen bg-[#F0F6FF] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center text-3xl mb-4 shadow-sm">
          ⚠️
        </div>
        <h2 className="text-xl font-black text-slate-800 mb-2">Lesson Not Found</h2>
        <p className="text-sm font-semibold text-slate-500 max-w-sm mb-6">
          This lesson ID is outdated or was updated during a recent curriculum upload. Please return to the chapter map to open the latest lesson.
        </p>
        <button 
          onClick={() => navigate(backUrl)}
          className="px-6 py-3 rounded-2xl bg-[#2563EB] hover:bg-blue-700 text-white font-black text-sm uppercase tracking-wider shadow-md transition-all active:scale-95 cursor-pointer"
        >
          Back to Chapter Lessons
        </button>
      </div>
    );
  }

  return <SimpleLoading text="Starting lesson..." />;
}


