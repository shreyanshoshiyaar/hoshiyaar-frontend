import React, { Suspense, lazy, useEffect } from 'react';
import { saveResumePlace } from './utils/resumePlace.js';
import { onScreenChange } from './utils/newVersion.js';
import { BrowserRouter as Router, Routes, Route, useLocation, useNavigate, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { ReviewProvider } from './context/ReviewContext.jsx';
import { AccessProvider } from './context/AccessContext.jsx';
import { useStars } from './context/StarsContext.jsx';

import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import LoadingPage from './components/ui/LoadingPage.jsx';
import UpdatePrompt from './components/ui/UpdatePrompt.jsx';
import OnboardingVideo from './components/ui/OnboardingVideo.jsx';
import ClarityIdentity from './components/ui/ClarityIdentity.jsx';
import MaintenancePrompt from './components/ui/MaintenancePrompt.jsx';
import NotificationPrompt from './components/ui/NotificationPrompt.jsx';
import ExamModePromo from './components/ui/ExamModePromo.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import AdminProtectedRoute from './components/layout/AdminProtectedRoute.jsx';
import AdminViewSwitcher from './components/admin/AdminViewSwitcher.jsx';
import ErrorBoundary from './components/ui/ErrorBoundary.jsx';
import MicSettingsPrompt from './components/common/MicSettingsPrompt.jsx';
import PaymentReturnNotice from './components/features/Subscription/PaymentReturnNotice.jsx';
import { stopAllAudio } from './utils/audioPreloadService.js';
import { applySeoForPath } from './utils/seo.js';


// Lazy load components
const UnifiedAuth = lazy(() => import('./components/forms/UnifiedAuth.jsx'));
const ForgotPassword = lazy(() => import('./components/forms/ForgotPassword.jsx'));
const WeeklyReportPage = lazy(() => import('./components/features/WeeklyReportPage.jsx'));
const HomePage = lazy(() => import('./components/layout/HomePage.jsx'));
const OnboardingFlow = lazy(() => import('./components/Learn/selectors/OnboardingFlow.jsx'));
const WelcomeScreen = lazy(() => import('./components/Learn/selectors/WelcomeScreen.jsx'));
const Learn = lazy(() => import('./components/Learn/pages/Learn.jsx'));
const ProfilePage = lazy(() => import('./components/features/ProfilePage.jsx'));
const AdminPanel = lazy(() => import('./components/admin/AdminPanel.jsx'));
const ModuleEntryRedirect = lazy(() => import('./components/Learn/pages/ModuleEntryRedirect.jsx'));
const ConceptPage = lazy(() => import('./components/Learn/pages/ConceptPage.jsx'));
const LessonEntryRedirectByTitle = lazy(() => import('./components/Learn/pages/LessonEntryRedirectByTitle.jsx'));
const McqPage = lazy(() => import('./components/Learn/quiz/McqPage.jsx'));
const FillupsPage = lazy(() => import('./components/Learn/quiz/FillupsPage.jsx'));
const RearrangePage = lazy(() => import('./components/Learn/quiz/RearrangePage.jsx'));
const DescriptivePage = lazy(() => import('./components/Learn/quiz/DescriptivePage.jsx'));
const StoryMode = lazy(() => import('./components/Learn/story/StoryMode.jsx'));
const BlackboardMode = lazy(() => import('./components/Learn/blackboard/BlackboardMode.jsx'));
const SstLessonScreen = lazy(() => import('./components/sst/SstLessonScreen.jsx'));
import SstGate from './components/sst/SstGate.jsx';
const EngagementPage = lazy(() => import('./components/Learn/pages/EngagementPage.jsx'));
const PracticeTransitionPage = lazy(() => import('./components/Learn/pages/PracticeTransitionPage.jsx'));
const HotZoneTransitionPage = lazy(() => import('./components/Learn/pages/HotZoneTransitionPage.jsx'));
const ExamTransitionPage = lazy(() => import('./components/Learn/pages/ExamTransitionPage.jsx'));
const DidYouKnowPage = lazy(() => import('./components/Learn/quiz/DidYouKnowPage.jsx'));
const LessonComplete = lazy(() => import('./components/Learn/pages/LessonComplete.jsx'));
const ReviewRound = lazy(() => import('./components/Learn/quiz/ReviewRound.jsx'));
const RevisionList = lazy(() => import('./components/Learn/quiz/RevisionList.jsx'));
const UploadTest = lazy(() => import('./components/features/UploadTest.jsx'));
const PrivacyPolicy = lazy(() => import('./components/Legal/PrivacyPolicy.jsx'));
const TermsConditions = lazy(() => import('./components/Legal/TermsConditions.jsx'));
const RefundPolicy = lazy(() => import('./components/Legal/RefundPolicy.jsx'));
const BlogList = lazy(() => import('./components/Learn/blogs/BlogList.jsx'));
const BlogView = lazy(() => import('./components/Learn/blogs/BlogView.jsx'));
const About = lazy(() => import('./components/layout/About.jsx'));
const Contact = lazy(() => import('./components/layout/Contact.jsx'));
const Disclaimer = lazy(() => import('./components/Legal/Disclaimer.jsx'));
const DeleteAccountPage = lazy(() => import('./components/features/DeleteAccountPage.jsx'));
const AndroidForcedInstall = lazy(() => import('./components/layout/AndroidForcedInstall.jsx'));
const InteractiveStory = lazy(() => import('./components/features/InteractiveStory.jsx'));
const ExamFlow = lazy(() => import('./components/features/ExamMode/ExamFlow.jsx'));
// Exam mode (chapter exams with marks and a report to the parent)
const ExamHome = lazy(() => import('./components/exam/ExamHome.jsx'));
const ExamRun = lazy(() => import('./components/exam/ExamRun.jsx'));
const ExamAttempts = lazy(() => import('./components/exam/ExamAttempts.jsx').then((m) => ({ default: m.ExamAttempts })));
const ExamReview = lazy(() => import('./components/exam/ExamAttempts.jsx').then((m) => ({ default: m.ExamReview })));
const ExamResults = lazy(() => import('./components/exam/ExamAttempts.jsx').then((m) => ({ default: m.ExamResults })));
const MidLessonStreakModal = lazy(() => import('./components/Learn/modals/MidLessonStreakModal.jsx'));
// The streak popup's code is fetched only when a streak is earned, and on its own: pages never wait for it
function StreakPopup() {
  const { midLessonStreakEarned } = useStars();
  if (!midLessonStreakEarned) return null;
  return <Suspense fallback={null}><MidLessonStreakModal /></Suspense>;
}
const SubscriptionPage = lazy(() => import('./components/features/Subscription/SubscriptionPage.jsx'));
const GitaProPage = lazy(() => import('./components/worlds/GitaProPage.jsx'));
const SstProPage = lazy(() => import('./components/worlds/SstProPage.jsx'));
const TeacherDashboard = lazy(() => import('./components/teacher/TeacherDashboard.jsx'));
const ClassroomDetail = lazy(() => import('./components/teacher/ClassroomDetail.jsx'));

import { CapacitorUpdater } from '@capgo/capacitor-updater';
import authService from './services/authService.js';
import { Capacitor } from '@capacitor/core';
import { fetchAndStoreRegion, captureSignupSource } from './utils/analytics.js';

/**
 * Handles App-wide navigation logic:
 * 1. Restores last visited path on startup.
 * 2. Saves current path to localStorage.
 * 3. Manages Hardware Back Button.
 * 4. Notifies Capgo that the app started successfully.
 */
const NavigationController = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const locationRef = React.useRef(location);
  const { user } = useAuth();

  // Update ref on every location change
  useEffect(() => {
    locationRef.current = location;
  }, [location]);

  // Kill any running audio on route changes to prevent overlaps across pages/completion
  useEffect(() => {
    stopAllAudio();
    applySeoForPath(location.pathname); // tab title + description for this page (src/utils/seo.js)
  }, [location.pathname]);

  // Handle Startup (Restore Path & Capgo)
  useEffect(() => {
    try {
      const isNative = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
      
      // Notify Capgo OTA Updater that the app booted successfully
      if (isNative) {
        CapacitorUpdater.notifyAppReady().catch(console.error);
      }
      // Track that the app has opened (for Meta Pixel retargeting)
      window.hyTrack?.('app_open');

      // Opening the app always lands on the home screen (the "/" page sends signed-in learners to /home).
      // The last screen is no longer reopened; an unfinished lesson offers "Resume" when it is opened again.
    } catch (e) {
      console.warn('Could not read from localStorage', e);
    }
  }, []); // Only once on mount

  // Sync Location when user loads
  useEffect(() => {
    fetchAndStoreRegion(user?._id);
  }, [user?._id]);

  // Handle Back Button (Native only)
  useEffect(() => {
    let backListener = null;

    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
      import('@capacitor/app').then(({ App: CapApp }) => {
        CapApp.addListener('backButton', ({ canGoBack }) => {
          const currentPath = locationRef.current.pathname;
          
          // Define base/dashboard routes where back should exit the app
          const dashboardRoutes = ['/', '/login', '/home', '/learn', '/ranks', '/more', '/challenges'];
          
          const currentSearch = new URLSearchParams(locationRef.current.search || '');
          // A Gita chapter's map: back to the Gita landing (not out of the app)
          if (currentPath === '/learn' && ['gita', 'sst'].includes(currentSearch.get('world'))) {
            navigate(`/${currentSearch.get('world')}`, { replace: true });
            return;
          }
          // A world's page (the Learn tab): back to Home, where the worlds are picked
          if (currentPath === '/science' || currentPath === '/gita' || currentPath === '/sst') {
            navigate('/home', { replace: true });
            return;
          }
          if (dashboardRoutes.includes(currentPath) || !canGoBack) {
            // Exit app from dashboard routes with a confirmation
            if (window.confirm('Do you want to exit HoshiYaar?')) {
              CapApp.exitApp();
            }
          } else {
            // Check if user is inside a lesson
            const isLesson = 
              currentPath.includes('/learn/blackboard') ||
              currentPath.includes('/learn/board') ||
              (currentPath.includes('/learn/module/') && (
                currentPath.includes('/concept') || 
                currentPath.includes('/story') ||
                currentPath.includes('/blackboard') ||
                currentPath.includes('/mcq') || 
                currentPath.includes('/fillups') || 
                currentPath.includes('/rearrange') || 
                currentPath.includes('/descriptive') ||
                currentPath.includes('/engagement') ||
                currentPath.includes('/review-round')
              ));

            if (isLesson) {
              if (window.confirm('Are you sure you want to leave this lesson? Your progress is saved.')) {
                // Navigate to the main dashboard rather than relying on history.back
                // which might take them back to another lesson page or intermediate step
                // Note: navigate is available via closure because NavigationController uses useNavigate
                // Back to the lesson's own chapter map (a Gita lesson to the Gita map)
                const keep = new URLSearchParams();
                if (currentSearch.get('chapterId')) keep.set('chapterId', currentSearch.get('chapterId'));
                if (['gita', 'sst'].includes(currentSearch.get('world'))) keep.set('world', currentSearch.get('world'));
                const q = keep.toString();
                navigate(`/learn${q ? '?' + q : ''}`, { replace: true });
              }
            } else {
              // Standard behavior for other pages
              window.history.back();
            }
          }
        }).then(l => {
          backListener = l;
        });
      }).catch(e => console.warn('Failed to load capacitor app plugin', e));
    }

    return () => {
      if (backListener) {
        backListener.remove();
      }
    };
  }, []); // Listener is set once, uses ref for latest path

  // 3. Save current path and track screen view
  useEffect(() => {
    // Analytics: Map route to clean screen name
    let screenName = 'unknown';
    const path = location.pathname;
    if (path === '/') screenName = 'home';
    else if (path.includes('/login') || path.includes('/signup')) screenName = 'signup';
    else if (path.includes('/onboarding')) screenName = 'onboarding';
    else if (path.includes('/learn/module')) screenName = 'module';
    else if (path.includes('/learn') || path.includes('/home')) screenName = 'home';
    else if (path.includes('/profile')) screenName = 'profile';
    else if (path.includes('/result') || path.includes('/lesson-complete')) screenName = 'result';
    
    if (window.hyTrack) {
        window.hyTrack('screen_view', { screen_name: screenName });
    }

    // Capture acquisition source from URL if present
    captureSignupSource();

    // Check for test variant in URL
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.has('variant')) {
        const variant = searchParams.get('variant');
        if (window.clarity) window.clarity('set', 'test_variant', variant);
        if (window.gtag) window.gtag('set', 'user_properties', { test_variant: variant });
    }

    // A new release waiting for the student to leave a lesson loads now
    onScreenChange();
    // The screen the student is on, for Admin → User Analytics
    authService.trackScreen?.(location.pathname + location.search);

    // Don't save transient pages like login or loading
    const skipSave = ['/', '/login', '/signup', '/loading', '/start', '/onboard', '/welcome'].includes(location.pathname);
    if (!skipSave) {
      try {
        saveResumePlace(location.pathname + location.search);
      } catch (e) {
        console.warn('Could not save to localStorage', e);
      }
    }

    // 4. Save lesson module resume path
    const match = location.pathname.match(/^\/learn\/module\/([^/]+)\/(concept|sst|story|blackboard|mcq|fillups|rearrange|descriptive|engagement)\/([0-9]+)\/?$/);
    if (match) {
      try {
        const moduleNumber = match[1];
        const index = parseInt(match[3], 10);
        // Save the progress if we're past the first slide, otherwise remove it
        if (index > 0) {
          localStorage.setItem(`resume_lesson_${moduleNumber}`, location.pathname + location.search);
        } else {
          localStorage.removeItem(`resume_lesson_${moduleNumber}`);
        }
      } catch (e) {
        console.warn('Could not save resume path', e);
      }
    } else if (location.pathname === '/lesson-complete') {
      // Clear progress if lesson is complete.
    }
  }, [location]);

  return null;
};

// App-wide safety net: a crash on one screen shows a recovery message instead of a white
// screen, and moving to another screen clears it
const RouteErrorBoundary = ({ children }) => {
  const location = useLocation();
  return <ErrorBoundary key={location.pathname}>{children}</ErrorBoundary>;
};

const MainLayout = ({ children }) => {
  const location = useLocation();
  const isHomePage = location.pathname === '/';
  
  return (
    <div className="font-sans flex flex-col min-h-screen overflow-x-clip">
      <Header isHomePage={isHomePage} />
      <main className="flex-grow">{children}</main>
      {/* Footer hidden on mobile home page as per user request */}
      <div className={isHomePage ? "hidden md:block" : "block"}>
        <Footer />
      </div>
    </div>
  );
};

import { getApiBase } from './utils/apiBase.js';

// Setup Hoshiyaar Analytics Interceptor
const setupAnalytics = () => {
  if (window._hyTrackSetupDone) return;
  window._hyTrackSetupDone = true;
  
  const originalTrack = window.hyTrack;
  window.hyTrack = function(eventName, params = {}) {
    // 1. Fire original tracking (Meta Pixel / GA)
    if (typeof originalTrack === 'function') {
      originalTrack(eventName, params);
    }
    
    // 2. Sync funnel stage to our backend database for the Admin Panel
    const funnelEvents = [
      'view_welcome_screen', 'click_story_demo', 'skip_story_demo',
      'onboarding_step_completed', 'story_demo_completed', 
      'view_dashboard', 'click_chapter', 'click_module'
    ];
    
    if (funnelEvents.includes(eventName)) {
      try {
        const userObj = JSON.parse(localStorage.getItem('user'));
        if (userObj?._id) {
          fetch(`${getApiBase()}/api/auth/funnel-stage`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: userObj._id, stage: eventName })
          }).catch(() => {}); // silent fail for analytics
        }
      } catch(e) {}
    }

    // 3. Sync to Microsoft Clarity (Strictly allowed tags only, no PII)
    if (typeof window.clarity === 'function') {
      const allowedClarityTags = [
        'user_type', 'signup_source', 'class', 'onboarding_status',
        'first_module_status', 'screen_name', 'module_id', 'module_status',
        'error_code', 'notification_id', 'test_variant'
      ];

      // Infer statuses from specific GA4 event names
      if (eventName === 'home_viewed') window.clarity('set', 'screen_name', 'dashboard');
      if (eventName === 'view_welcome_screen') window.clarity('set', 'screen_name', 'welcome_screen');
      if (eventName === 'onboarding_step_completed') window.clarity('set', 'onboarding_status', 'in_progress');
      if (eventName === 'first_module_completed') window.clarity('set', 'first_module_status', 'completed');
      if (eventName === 'level_start') window.clarity('set', 'module_status', 'active');
      if (eventName === 'level_end') window.clarity('set', 'module_status', 'completed');

      // Forward allowed parameters automatically from the event payload
      for (const [key, value] of Object.entries(params)) {
        if (allowedClarityTags.includes(key) && value !== undefined && value !== null) {
           window.clarity("set", key, String(value));
        }
      }
    }
  };
};

// Initialize the interceptor
setupAnalytics();

function App() {
  const isAndroidWebAndNotBot = () => {
    if (import.meta.env.DEV) return false; // Bypass forced install during local development testing
    
    const userAgent = navigator.userAgent || navigator.vendor || window.opera;
    const isAndroid = /android/i.test(userAgent);
    const isBot = /bot|googlebot|crawler|spider|robot|crawling/i.test(userAgent);
    const isNative = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    // Reading pages (Science notes, About, Contact, policies) open straight to what was clicked, e.g. from a Google
    // result: covering them with the install screen is a mobile ranking penalty (an "intrusive interstitial"), and
    // Google's own crawler (a bot, let through above) would see different content from the visitor.
    const isReadingPage = /^\/(blogs(\/|$)|about$|contact$|disclaimer$|privacy|terms|refund|r\/)/.test(window.location.pathname || '');

    return isAndroid && !isBot && !isNative && !isReadingPage;
  };

  // Android phone browsers first see "Download the app"; "Continue on website" lets them play in the browser, and the
  // choice is remembered on the phone so they go straight in next time
  const [webChosen, setWebChosen] = React.useState(() => { try { return localStorage.getItem('hy_android_web_ok') === '1'; } catch (_) { return false; } });
  if (isAndroidWebAndNotBot() && !webChosen) {
    return (
      <Suspense fallback={<LoadingPage />}>
        <AndroidForcedInstall onContinue={() => { try { localStorage.setItem('hy_android_web_ok', '1'); } catch (_) {} setWebChosen(true); }} />
      </Suspense>
    );
  }

  return (
    <AuthProvider>
      <AccessProvider>
      <ReviewProvider>
          <Router>
            <MaintenancePrompt />
            <UpdatePrompt />
            <OnboardingVideo />
            <ClarityIdentity />
            <NotificationPrompt />
            <MicSettingsPrompt />
            <PaymentReturnNotice />
            {/* Exam Mode Promo hidden per user request */}
            {/* <ExamModePromo /> */}
            <NavigationController />
            <StreakPopup />
            <Suspense fallback={<LoadingPage />}>
              <RouteErrorBoundary>
              <Routes>
                {/* Public Routes */}
                <Route path="/login" element={<UnifiedAuth />} />
                <Route path="/signup" element={<UnifiedAuth />} />
                <Route path="/start" element={<UnifiedAuth />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                {/* Weekly parent report: no login, opened from WhatsApp */}
                <Route path="/r/:token" element={<WeeklyReportPage />} />
                <Route path="/loading" element={<LoadingPage />} />
                <Route path="/story-demo" element={<InteractiveStory />} />
                <Route path="/exam/flow" element={<Navigate to="/learn" replace />} />
                {/* Home Page Route */}
                <Route path="/" element={
                  <MainLayout>
                    <HomePage />
                  </MainLayout>
                } />

                {/* Onboarding route */}
                <Route 
                  path="/onboard" 
                  element={
                    <ProtectedRoute>
                      <OnboardingFlow />
                    </ProtectedRoute>
                  } 
                />

                {/* Welcome Screen route */}
                <Route 
                  path="/welcome" 
                  element={
                    <ProtectedRoute>
                      <WelcomeScreen />
                    </ProtectedRoute>
                  } 
                />

                {/* Protected Learning Routes (each tab is a separate URL) */}
                <Route 
                  path="/home" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                {/* The two worlds' landings and the plans page (Gita world) */}
                <Route 
                  path="/science" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/gita" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/sst" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/plans" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/ranks" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/more" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/challenges" 
                  element={
                    <ProtectedRoute>
                      <Learn />
                    </ProtectedRoute>
                  } 
                />
                <Route path="/exam" element={<ProtectedRoute><ErrorBoundary><ExamHome /></ErrorBoundary></ProtectedRoute>} />
                <Route path="/exam/results" element={<ProtectedRoute><ErrorBoundary><ExamResults /></ErrorBoundary></ProtectedRoute>} />
                <Route path="/exam/attempt/:attemptId" element={<ProtectedRoute><ErrorBoundary><ExamReview /></ErrorBoundary></ProtectedRoute>} />
                <Route path="/exam/:chapterId/attempts" element={<ProtectedRoute><ErrorBoundary><ExamAttempts /></ErrorBoundary></ProtectedRoute>} />
                <Route path="/exam/:chapterId" element={<ProtectedRoute><ErrorBoundary><ExamRun /></ErrorBoundary></ProtectedRoute>} />
                <Route 
                  path="/homework" 
                  element={<Navigate to="/learn" replace />} 
                />
                <Route 
                  path="/home-work" 
                  element={<Navigate to="/learn" replace />} 
                />
                <Route 
                  path="/classroom" 
                  element={<Navigate to="/learn" replace />} 
                />
                <Route 
                  path="/profile" 
                  element={
                    <ProtectedRoute>
                      <ProfilePage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/admin/*" 
                  element={
                    <AdminProtectedRoute>
                      <AdminPanel />
                    </AdminProtectedRoute>
                  } 
                />
                <Route 
                  path="/subscription" 
                  element={
                    <ProtectedRoute>
                      <ErrorBoundary>
                        <SubscriptionPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  } 
                />
                {/* SST Pass: the Social Science world's own pass */}
                <Route 
                  path="/sst-pro" 
                  element={
                    <ProtectedRoute>
                      <ErrorBoundary>
                        <SstProPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  } 
                />
                {/* Gita Pro: the Gita world's own pass */}
                <Route 
                  path="/gita-pro" 
                  element={
                    <ProtectedRoute>
                      <ErrorBoundary>
                        <GitaProPage />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/pricing" 
                  element={
                    <ProtectedRoute>
                      <Navigate to="/subscription" replace />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber" 
                  element={
                    <ProtectedRoute>
                      <ModuleEntryRedirect />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/redirect" 
                  element={
                    <ProtectedRoute>
                      <ModuleEntryRedirect />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/concept/:index" 
                  element={
                    <ProtectedRoute>
                      <SstGate>
                      <ConceptPage />
                      </SstGate>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/sst/:index" 
                  element={
                    <ProtectedRoute>
                      <SstLessonScreen />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/engagement/:index" 
                  element={
                    <ProtectedRoute>
                      <EngagementPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/story/:moduleId" 
                  element={
                    <ProtectedRoute>
                      <StoryMode />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/story" 
                  element={
                    <ProtectedRoute>
                      <SstGate>
                      <StoryMode />
                      </SstGate>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/story/:index" 
                  element={
                    <ProtectedRoute>
                      <SstGate>
                      <StoryMode />
                      </SstGate>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/blackboard/:moduleId" 
                  element={
                    <ProtectedRoute>
                      <ErrorBoundary>
                        <BlackboardMode />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/blackboard" 
                  element={
                    <ProtectedRoute>
                      <SstGate>
                      <ErrorBoundary>
                        <BlackboardMode />
                      </ErrorBoundary>
                      </SstGate>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/blackboard/:index" 
                  element={
                    <ProtectedRoute>
                      <SstGate>
                      <ErrorBoundary>
                        <BlackboardMode />
                      </ErrorBoundary>
                      </SstGate>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/board/:moduleId" 
                  element={
                    <ProtectedRoute>
                      <ErrorBoundary>
                        <BlackboardMode />
                      </ErrorBoundary>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/lesson/:title" 
                  element={
                    <ProtectedRoute>
                      <LessonEntryRedirectByTitle />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/mcq/:index" 
                  element={
                    <ProtectedRoute>
                      <SstGate>
                      <McqPage />
                      </SstGate>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/fillups/:index" 
                  element={
                    <ProtectedRoute>
                      <FillupsPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/rearrange/:index" 
                  element={
                    <ProtectedRoute>
                      <RearrangePage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/descriptive/:index" 
                  element={
                    <ProtectedRoute>
                      <SstGate>
                      <DescriptivePage />
                      </SstGate>
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/didyouknow/:index" 
                  element={
                    <ProtectedRoute>
                      <DidYouKnowPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/practice-intro" 
                  element={
                    <ProtectedRoute>
                      <PracticeTransitionPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/hotzone-intro" 
                  element={
                    <ProtectedRoute>
                      <HotZoneTransitionPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/module/:moduleNumber/exam-intro" 
                  element={
                    <ProtectedRoute>
                      <ExamTransitionPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/learn/practice-demo" 
                  element={
                    <ProtectedRoute>
                      <PracticeTransitionPage />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/lesson-complete" 
                  element={
                    <ProtectedRoute>
                      <LessonComplete />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/review-round" 
                  element={
                    <ProtectedRoute>
                      <ReviewRound />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/revision" 
                  element={
                    <ProtectedRoute>
                      <RevisionList />
                    </ProtectedRoute>
                  } 
                />
                  
                <Route 
                  path="/admin/upload-test" 
                  element={
                    <AdminProtectedRoute>
                      <UploadTest />
                    </AdminProtectedRoute>
                  } 
                />
                
                {/* Teacher Mode B2B Offering Routes */}
                <Route 
                  path="/teacher" 
                  element={
                    <ProtectedRoute>
                      <TeacherDashboard />
                    </ProtectedRoute>
                  } 
                />
                <Route 
                  path="/teacher/classrooms/:id" 
                  element={
                    <ProtectedRoute>
                      <ClassroomDetail />
                    </ProtectedRoute>
                  } 
                />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsConditions />} />
                <Route path="/terms-conditions" element={<TermsConditions />} />
                <Route path="/terms-of-service" element={<TermsConditions />} />
                <Route path="/terms-and-conditions" element={<TermsConditions />} />
                <Route path="/refund" element={<RefundPolicy />} />
                <Route path="/refund-policy" element={<RefundPolicy />} />
                <Route path="/refunds" element={<RefundPolicy />} />
                <Route path="/blogs" element={<BlogList />} />
                <Route path="/blogs/:category/:slug" element={<BlogView />} />
                <Route path="/blogs/:id" element={<BlogView />} />
                <Route path="/about" element={<About />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/disclaimer" element={<Disclaimer />} />
                {/* Hidden account management route — not linked anywhere in UI */}
                <Route path="/account/remove" element={<DeleteAccountPage />} />
                
                {/* Catch-all redirect for broken links like /refund-policy */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              </RouteErrorBoundary>
            </Suspense>
          </Router>
        </ReviewProvider>
      </AccessProvider>
    </AuthProvider>
  );
}

export default App;

