import api from './apiClient';
import axios from 'axios'; // Still needed for some external/direct calls
import { getApiBase } from '../utils/apiBase.js';
import { logDev } from '../utils/logger.js';
import { metaBrowser, installReferrer } from '../utils/metaBrowser.js';

const BASE = getApiBase();

const getPlatform = () => {
  if (window.Capacitor) {
    return window.Capacitor.getPlatform();
  }
  return 'web';
};

// Register user (username-based)
const register = (userData, opts) => {
  return api.post('/api/auth/register', { ...userData, platform: getPlatform(), installReferrer: installReferrer(), meta: metaBrowser(), nativeMetaSignup: nativeMetaSignup() }, opts);
};

// Register guest (Get Started: name, classLevel, phone are optional)
// The Android app (with the Facebook SDK bridge) logs the registration on the phone itself (index.html hyTrack ->
// NativeFB.logSignup). Telling the server stops it sending a second copy that Meta could not merge.
const nativeMetaSignup = () => { try { return typeof window !== 'undefined' && typeof window.NativeFB?.logSignup === 'function'; } catch (_) { return false; } };

const registerGuest = (details = {}, opts) => {
  return api.post('/api/auth/register-guest', { ...details, platform: getPlatform(), installReferrer: installReferrer(), nativeMetaSignup: nativeMetaSignup() }, opts);
};

// Guest -> full account once the phone is OTP-verified (keeps the guest's progress)
const upgradeGuest = ({ phone, otp, password, whatsappOptIn }, opts) => {
  return api.post('/api/auth/upgrade-guest', { phone, otp, password, whatsappOptIn, platform: getPlatform(), installReferrer: installReferrer(), meta: metaBrowser() }, opts);
};

// Check if user exists by phone
const checkUser = (phone, opts) => {
  return api.post('/api/auth/check-user', { phone }, opts);
};

// Login user with username
const login = (userData, opts) => {
  return api.post('/api/auth/login', { ...userData, platform: getPlatform() }, opts);
};

// Admin Login
const adminLogin = (userData, opts) => {
  return api.post('/api/admin/login', userData, opts);
};

// WhatsApp OTP
const sendOtp = (phone, type, opts) => {
  return api.post('/api/auth/send-otp', { phone, type, platform: getPlatform() }, opts);
};

const verifyOtp = (phone, otp, opts) => {
  return api.post('/api/auth/verify-otp', { phone, otp, platform: getPlatform() }, opts);
};

const resetPassword = (phone, otp, newPassword, opts) => {
  return api.post('/api/auth/reset-password', { phone, otp, newPassword }, opts);
};

// Frees this device's place in the 3-device limit (token passed in, since logout clears it)
const logoutDevice = (token) => api.post('/api/auth/logout', {}, { headers: { Authorization: `Bearer ${token}` } });
// A fresh 30-day login (works even if this one has just run out)
const renewToken = (token) => api.post('/api/auth/renew-token', {}, { headers: { Authorization: `Bearer ${token}` } });
// The world (science / gita) the learner opened last, shown first on Home
const setLastWorld = (world) => api.put('/api/auth/last-world', { world });
const setLessonLanguage = (lang) => api.put("/api/auth/lesson-language", { lang });
// Ask the server to make all of a lesson's audio now (lang hi or en) (it carries on in the background)
const warmHinglishLesson = (moduleId, lang = "hi") => api.post("/api/ai/tts-hi/warm", { moduleId, lang });

// Blocked by the 3-device limit: sign one of the other devices out and finish signing in here
const signOutOtherDeviceAndLogin = ({ ticket, deviceSessionId, guestUserId }, opts) =>
  api.post('/api/auth/devices/sign-out-and-continue', { ticket, deviceSessionId, guestUserId, platform: getPlatform() }, opts);

const loginWithOtp = ({ phone, otp, newPassword, guestUserId }, opts) => {
  return api.post('/api/auth/login-with-otp', { phone, otp, newPassword, guestUserId, platform: getPlatform() }, opts);
};

// Update onboarding selections
const updateOnboarding = (data, opts) => {
  return api.put('/api/auth/onboarding', { ...data, platform: getPlatform() }, opts);
};

// Update profile (alias to onboarding update for now)
const updateProfile = (data, opts) => api.put('/api/auth/onboarding', { ...data, platform: getPlatform() }, opts);

// Update user activity and FCM token
// The installed Android build (versionCode, e.g. 467), so the server can tell learners on old builds to update
let appBuildPromise = null;
const getAppBuild = () => {
  if (!appBuildPromise) {
    appBuildPromise = (window.Capacitor?.isNativePlatform?.()
      ? import('@capacitor/app').then(({ App }) => App.getInfo()).then((i) => parseInt(i.build, 10) || null)
      : Promise.resolve(null)
    ).catch(() => null);
  }
  return appBuildPromise;
};

// The screen the student is on, for Admin → User Analytics ("Opened: Home"). Sent when the screen changes, at most
// once a minute for the same screen; signed-in students only; never waits or shows an error.
let lastScreenSent = { path: '', at: 0 };
const trackScreen = (path) => {
  try {
    if (!path || path.startsWith('/admin') || !localStorage.getItem('token')) return;
    const now = Date.now();
    if (path === lastScreenSent.path && now - lastScreenSent.at < 60000) return;
    if (now - lastScreenSent.at < 3000 && path !== lastScreenSent.path) {
      // quick hops (redirects): send the screen they settle on
      clearTimeout(trackScreen.t);
      trackScreen.t = setTimeout(() => trackScreen(path), 3000);
      return;
    }
    lastScreenSent = { path, at: now };
    api.post('/api/auth/screen', { path }, { timeout: 10000 }).catch(() => {});
  } catch (_) {}
};

// While the app is open and in front of the student, the current screen is sent again every minute, so a long
// lesson on one screen still counts as one session (Admin → User Analytics "Last Session" minutes).
if (typeof window !== 'undefined' && !window.__hyHeartbeat) {
  window.__hyHeartbeat = setInterval(() => {
    try {
      if (document.visibilityState !== 'visible' || !lastScreenSent.path) return;
      if (Date.now() - lastScreenSent.at < 55000) return;
      if (!localStorage.getItem('token')) return;
      lastScreenSent = { path: lastScreenSent.path, at: Date.now() };
      api.post('/api/auth/screen', { path: lastScreenSent.path }, { timeout: 10000 }).catch(() => {});
    } catch (_) {}
  }, 60000);
}

const updateActivity = async (userId, fcmToken, opts) => {
  const appBuild = await getAppBuild();
  return api.post('/api/auth/update-activity', { userId, fcmToken, platform: getPlatform(), ...(appBuild ? { appBuild } : {}) }, opts);
};

// Update user location
const updateLocation = (userId, locationData, opts) => {
  return api.post('/api/auth/update-location', { userId, ...locationData }, opts);
};

// Simple in-memory cache for GET requests to reduce redundant network calls
const cache = new Map();
const CACHE_TTL = 30000; // 30 seconds

const cachedGet = async (url, config = {}) => {
  const cacheKey = JSON.stringify({ url, params: config.params });
  const now = Date.now();
  
  if (cache.has(cacheKey)) {
    const entry = cache.get(cacheKey);
    if (now - entry.timestamp < CACHE_TTL) {
      logDev(`[Cache Hit] ${url}`);
      return entry.data;
    }
  }
  
  return shared(url, config, (cfg) => api.get(url, cfg).then((response) => {
    cache.set(cacheKey, { data: response, timestamp: Date.now() });
    return response;
  }));
};

// Several parts of the home screen ask for the same thing at the same moment (progress, account details,
// leaderboard): identical requests already on their way share one answer instead of each going to the server.
// Nothing is kept afterwards, so a later ask always gets fresh data. A caller that cancels (its signal) stops
// waiting without cancelling the request for the others.
const inflight = new Map();
const shared = (url, config = {}, run = (cfg) => api.get(url, cfg)) => {
  const { signal, ...rest } = config || {};
  const key = JSON.stringify({ url, params: rest.params });
  if (!inflight.has(key)) {
    const req = run(rest);
    inflight.set(key, req);
    req.finally(() => { if (inflight.get(key) === req) inflight.delete(key); }).catch(() => {});
  }
  const p = inflight.get(key);
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(new axios.CanceledError());
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new axios.CanceledError());
    signal.addEventListener('abort', onAbort, { once: true });
    p.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
};

// Get user data
const getUser = (userId, opts) => shared('/api/auth/user/' + userId, opts);

// Progress APIs
const getProgress = (userId, opts) => shared('/api/auth/progress/' + userId, opts);
// After a save, the next progress ask goes to the server (not to a request that started before the save)
const updateProgress = (data, opts) => {
  for (const k of inflight.keys()) if (k.includes('/api/auth/progress/') || k.includes('/api/auth/completed-modules/')) inflight.delete(k);
  return api.put('/api/auth/progress', data, opts);
};
const getCompletedModuleIds = (userId, { subject } = {}, opts) => shared('/api/auth/completed-modules/' + userId, { params: { subject }, ...(opts || {}) });

// Username availability
const checkUsername = (username, opts) => api.get('/api/auth/check-username', { params: { username }, ...(opts || {}) });

// Leaderboard API
const getLeaderboard = (school, timeframe = 'total', metric = 'points', opts) => {
  const params = school ? { school, timeframe, metric } : { timeframe, metric };
  return cachedGet('/api/points/leaderboard', { params, ...(opts || {}) });
};

// Sync streak to backend
const syncStreak = (userId, opts) => {
  return api.post('/api/points/sync-streak', { userId, localDate: new Date().toISOString() }, opts);
};

// Get points summary
const getSummary = (params, opts) => {
  return cachedGet('/api/points/summary', { params, ...(opts || {}) });
};

// Get list of unique school names for autocomplete
const getSchoolNames = (query, opts) => {
  return cachedGet('/api/points/schools', { params: { q: query }, ...(opts || {}) });
};

// Helper to check if a place prediction is an educational institution/school
const isSchoolPrediction = (prediction) => {
  if (!prediction) return false;
  
  // 1. Check types if available from Ola/Places API
  const types = Array.isArray(prediction.types) ? prediction.types.map(t => String(t).toLowerCase()) : [];
  if (types.some(t => ['school', 'primary_school', 'secondary_school', 'kindergarten', 'preschool', 'university'].includes(t))) {
    return true;
  }

  const text = `${prediction.description || ''} ${prediction.structured_formatting?.main_text || ''}`.toLowerCase();

  const hasSchoolKeyword = [
    'school', 'vidyalaya', 'vidhyalaya', 'academy', 'convent', 'international', 
    'gurukul', 'pathshala', 'montessori', 'preschool', 'pre-school', 'kindergarten',
    'bal bhavan', 'bal mandir', 'bal vatika', 'shikshan', 'shiksha', 'vidya',
    'college', 'institution', 'institute', 'matriculation', 'day boarding',
    'dps', 'dav', 'kv', 'kendriya'
  ].some(kw => text.includes(kw));

  if (!hasSchoolKeyword) return false;

  // Exclude non-educational transport/commercial landmarks
  if (text.includes('bus stop') || text.includes('bus stand') || text.includes('railway station') || text.includes('metro station')) {
    return false;
  }

  return true;
};

// Get school suggestions from Ola Maps API (strictly filtered to schools)
const getOlaSchoolSuggestions = async (query) => {
  const apiKey = import.meta.env.VITE_OLA_MAPS_API_KEY;
  if (!apiKey) {
    console.warn('Ola Maps API Key not found in .env');
    return { data: { predictions: [] } };
  }
  
  const trimmed = (query || '').trim();
  if (trimmed.length < 2) {
    return { data: { predictions: [] } };
  }

  const url = 'https://api.olamaps.io/places/v1/autocomplete';

  // Check if user already typed a school indicator
  const hasSchoolIndicator = /\b(school|vidyalaya|vidhyalaya|academy|convent|gurukul|pathshala|montessori|preschool|college|institute|institu|dps|dav|kv|kendriya)\b/i.test(trimmed);

  // If user only typed locality/city or general name (e.g. "Dundlod"), augment with "school" so Ola searches schools
  const primaryQuery = hasSchoolIndicator ? trimmed : `${trimmed} school`;
  const params = { input: primaryQuery, api_key: apiKey };

  try {
    const cacheKey = JSON.stringify({ url, params });
    const now = Date.now();
    let rawResponse = null;

    if (cache.has(cacheKey)) {
      const entry = cache.get(cacheKey);
      if (now - entry.timestamp < CACHE_TTL) rawResponse = entry.data;
    }

    if (!rawResponse) {
      rawResponse = await axios.get(url, { params });
      cache.set(cacheKey, { data: rawResponse, timestamp: now });
    }

    const predictions = rawResponse?.data?.predictions || [];
    const filtered = predictions.filter(isSchoolPrediction);

    // Fallback: If augmented query returns 0, try searching raw query and filter
    if (filtered.length === 0 && !hasSchoolIndicator) {
      const rawParams = { input: trimmed, api_key: apiKey };
      const rawRes = await axios.get(url, { params: rawParams });
      const rawList = rawRes?.data?.predictions || [];
      const filteredRaw = rawList.filter(isSchoolPrediction);
      return { data: { predictions: filteredRaw } };
    }

    return { data: { predictions: filtered } };
  } catch (error) {
    console.error('Ola Maps Autocomplete Error:', error);
    return { data: { predictions: [] } };
  }
};

// Blog APIs
const getBlogs = (opts) => cachedGet('/api/blogs', opts);
const getBlogById = (id, opts) => api.get(`/api/blogs/${id}`, opts);

// Admin Blog APIs
const getAllBlogsAdmin = (opts) => api.get('/api/blogs/admin/all', opts);
const createBlog = (data, opts) => api.post('/api/blogs', data, opts);
const updateBlog = (id, data, opts) => api.put(`/api/blogs/${id}`, data, opts);
const deleteBlog = (id, opts) => api.delete(`/api/blogs/${id}`, opts);

// Admin User Analytics (5 minutes timeout for large datasets)
const getUsersAnalytics = (opts) => api.get('/api/admin/users-analytics', { timeout: 300000, ...(opts || {}) });
// One student's progress, for the expanded row in User Analytics
const getUserProgressDetail = (userId) => api.get(`/api/admin/users/${userId}/progress`, { timeout: 60000 });
const getTeachersAnalytics = (opts) => api.get('/api/admin/teachers-analytics', { timeout: 300000, ...(opts || {}) });
const getSessionsAnalytics = (opts) => api.get('/api/admin/sessions', { timeout: 300000, ...(opts || {}) });
const downloadSessionsCSV = (opts) => api.get('/api/admin/sessions/export-csv', { responseType: 'blob', timeout: 300000, ...(opts || {}) });
const downloadUsersCSV = (opts) => api.get('/api/admin/users/export-csv', { responseType: 'blob', timeout: 300000, ...(opts || {}) });
const updateUserSchool = (id, school, opts) => api.put(`/api/admin/users/${id}/school`, { school }, opts);
const updateUserRole = (id, role, opts) => api.put(`/api/admin/users/${id}/role`, { role }, opts);

const claimWeeklyGoal = (userId, opts) => api.post(`/api/auth/user/${userId}/claim-weekly-goal`, {}, opts);

// Export the functions
const authService = {
  register,
  registerGuest,
  upgradeGuest,
  login,
  adminLogin,
  verifyOtp,
  resetPassword,
  loginWithOtp,
  signOutOtherDeviceAndLogin,
  logoutDevice,
  renewToken,
  setLastWorld,
  setLessonLanguage,
  warmHinglishLesson,
  updateOnboarding,
  updateProfile,
  updateActivity,
  trackScreen,
  updateLocation,
  getUser,
  getProgress,
  updateProgress,
  getCompletedModuleIds,
  checkUsername,
  checkUser,
  getLeaderboard,
  syncStreak,
  getSchoolNames,
  getSummary,
  getOlaSchoolSuggestions,
  getBlogs,
  getBlogById,
  getAllBlogsAdmin,
  createBlog,
  updateBlog,
  deleteBlog,
  getUsersAnalytics,
  getUserProgressDetail,
  getTeachersAnalytics,
  getSessionsAnalytics,
  downloadSessionsCSV,
  downloadUsersCSV,
  updateUserSchool,
  updateUserRole,
  sendOtp,
  verifyOtp,
  resetPassword,
  claimWeeklyGoal,
  deleteAccount: (userId, data = {}, opts = {}) => api.delete(`/api/auth/user/${userId}`, { data, ...opts }),
};

export default authService;