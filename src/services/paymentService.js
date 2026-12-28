import { api } from './apiClient.js';
import { metaBrowser } from '../utils/metaBrowser.js';

// The old admin "Student view" switch is gone (Trial test view replaced it), but a device where it was
// once turned on still holds 'student', which makes the server treat that admin as a student with no
// pass (Pro chapters show "This is a Pro chapter") and there is no switch left to turn it off
try { localStorage.removeItem('admin_view_mode'); } catch (_) {}

const previewHeaders = () => {
  const previewMode = localStorage.getItem('admin_view_mode') || 'admin';
  return previewMode === 'student' ? { 'x-admin-preview-mode': 'student' } : {};
};

// Meta's SDK in the Android app (window.NativeFB, app 4.13.70+): a purchase reported from the phone can be credited
// to the ad that brought the learner in; one sent by the server cannot. Never throws.
const nativeMetaPurchase = () => {
  try { return typeof window !== 'undefined' && typeof window.NativeFB?.logPurchase === 'function' && typeof window.NativeFB?.logSubscribe === 'function'; } catch (_) { return false; }
};
const logNativePurchase = (m) => {
  try {
    const value = Number(m.value) || 99;
    const currency = m.currency || 'INR';
    window.NativeFB.logPurchase(value, currency, String(m.contentId || ''));
    window.NativeFB.logSubscribe(value, currency, String(m.orderId || ''));
  } catch (_) { /* reporting must never break a purchase */ }
};

// The trial just started (the server says so once, on the lesson that started it). In the Android app: Meta's SDK
// reports it (the server sent no copy). On the website: the pixel sends it with the server's event id, so Meta
// merges it with the server's copy. Never throws.
// 'android' in the app, 'web' on the website: where this trial started, for Meta
const lessonPlatform = () => { try { return window.Capacitor?.isNativePlatform?.() ? window.Capacitor.getPlatform() : 'web'; } catch (_) { return 'web'; } };
const nativeMetaTrial = () => {
  try { return typeof window !== 'undefined' && typeof window.NativeFB?.logStartTrial === 'function'; } catch (_) { return false; }
};
const logTrialStart = (m, native) => {
  try {
    const value = Number(m.value) || 99;
    const currency = m.currency || 'INR';
    if (native) window.NativeFB.logStartTrial(value, currency);
    else if (typeof window.fbq === 'function') window.fbq('track', 'StartTrial', { value, currency, content_ids: [m.contentId || 'full_course_6_8'], content_type: 'product' }, { eventID: String(m.eventId) });
  } catch (_) { /* reporting must never break a lesson */ }
};

export // Lessons opened with access in this app session (moduleId -> time), for startLessonOnce
const openedLessons = new Map();
const OPENED_FOR_MS = 30 * 60 * 1000;

const paymentService = {
  /**
   * Get public payment configuration & active plans
   */
  async getPublicConfig() {
    const res = await api.get('/api/payments/config');
    return res.data;
  },

  /**
   * Trial countdown, lessons left and pass status (all computed from server time)
   */
  async getAccess({ reconcile = false } = {}) {
    const res = await api.get('/api/payments/access', {
      headers: previewHeaders(),
      params: reconcile ? { reconcile: 1 } : undefined
    });
    return res.data;
  },

  /**
   * Opens a lesson. Counts it against the trial; resolves { hasAccess:false, reason, access }
   * when the trial is over (the server answers 402).
   */
  async startLesson(moduleId) {
    try {
      const nativeTrial = nativeMetaTrial();
      const res = await api.post('/api/payments/start-lesson', { moduleId, platform: lessonPlatform(), ...(nativeTrial ? { nativeMeta: true } : { meta: metaBrowser() }) }, { headers: previewHeaders() });
      if (res.data?.trialMeta) logTrialStart(res.data.trialMeta, nativeTrial);
      if (res.data?.hasAccess !== false) openedLessons.set(String(moduleId), Date.now());
      return res.data;
    } catch (err) {
      if (err.response?.status === 402) { if (err.response.data?.trialMeta) logTrialStart(err.response.data.trialMeta, nativeMetaTrial()); return err.response.data; }
      throw err;
    }
  },

  /**
   * Same as startLesson, but skips the server when this lesson was opened (with access) in the last
   * 30 minutes on this phone: the story screen opens mid-lesson, after the lesson entry already checked,
   * and asking again only added a loading screen. The lesson content endpoint still enforces access.
   */
  async startLessonOnce(moduleId) {
    const at = openedLessons.get(String(moduleId));
    if (at && Date.now() - at < OPENED_FOR_MS) return { hasAccess: true, cached: true };
    return this.startLesson(moduleId);
  },

  /**
   * Sends a Google Play purchase token for the server to verify with Google
   */
  async verifyGooglePurchase({ purchaseToken, productId, chapterId }) {
    try {
      const nativeMeta = nativeMetaPurchase();
      const res = await api.post('/api/payments/google/verify', { purchaseToken, productId, ...(chapterId ? { chapterId } : {}), ...(nativeMeta ? { nativeMeta: true } : {}) });
      // The server leaves this purchase to the phone: report it through Meta's SDK (once, only when newly granted)
      if (nativeMeta && res.data?.meta) logNativePurchase(res.data.meta);
      return { ...res.data, httpStatus: res.status };
    } catch (err) {
      if (err.response?.data) return { success: false, httpStatus: err.response.status, ...err.response.data };
      throw err;
    }
  },

  /**
   * Central gatekeeper check: verifies if current user can access a specific module or exam chapter
   */
  async checkAccess(arg) {
    try {
      const payload = typeof arg === 'string' ? { moduleId: arg } : (arg || {});
      const previewMode = localStorage.getItem('admin_view_mode') || 'admin';
      const headers = previewMode === 'student' ? { 'x-admin-preview-mode': 'student' } : {};
      const res = await api.post('/api/payments/check-access', { ...payload, previewMode }, { headers });
      return res.data;
    } catch (err) {
      // If error or unauthenticated, fallback safely
      return {
        hasAccess: true, // Fail open to avoid blocking students if network error
        reason: 'network_fallback',
        error: err.message
      };
    }
  },

  /**
   * Fetches current student's subscription and trial status
   */
  async getUserStatus() {
    const previewMode = localStorage.getItem('admin_view_mode') || 'admin';
    const headers = previewMode === 'student' ? { 'x-admin-preview-mode': 'student' } : {};
    const res = await api.get('/api/payments/user-status', { headers });
    return res.data;
  },

  /**
   * Initiates Razorpay order creation
   */
  // Gita: unlock a chapter with one already paid for (a chapter credit)
  async useGitaCredit(chapterId) {
    const res = await api.post('/api/payments/gita/use-credit', { chapterId });
    return res.data;
  },

  async createOrder(params) {
    const res = await api.post('/api/payments/create-order', params);
    return res.data;
  },

  /** Tell the server why the in-app Razorpay screen closed without paying. Never throws. */
  /** Pro page: where the learner stopped, lessons done, stars, next locked lessons */
  async getProSummary(lessonId) {
    const res = await api.get('/api/payments/pro-summary', { params: lessonId ? { lesson: lessonId } : {} });
    return res.data;
  },

  reportAppCheckoutError(detail) {
    try { api.post('/api/payments/app-checkout-error', detail).catch(() => {}); } catch (_) { /* ignore */ }
  },

  /**
   * Verifies Razorpay payment signature
   */
  async verifyPayment(params) {
    const orderId = params.orderId || params.order_id || params.razorpay_order_id;
    const paymentId = params.paymentId || params.payment_id || params.razorpay_payment_id;
    const signature = params.signature || params.razorpay_signature;

    const res = await api.post('/api/payments/verify-payment', {
      orderId,
      order_id: orderId,
      razorpay_order_id: orderId,
      paymentId,
      payment_id: paymentId,
      razorpay_payment_id: paymentId,
      signature,
      razorpay_signature: signature,
      planCode: params.planCode,
      chapterId: params.chapterId,
      moduleId: params.moduleId,
      moduleIds: params.moduleIds
    });
    return res.data;
  },

  /**
   * Dynamically loads Razorpay checkout script if not already in window
   */
  loadRazorpayScript() {
    return new Promise((resolve) => {
      if (typeof window !== 'undefined' && window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  },

  /**
   * 1-Click Sandbox Test payment for local testing
   */
  async mockSuccessPayment({ planCode, moduleId, moduleIds, chapterId, world, meta }) {
    const res = await api.post('/api/payments/mock-success', { planCode, moduleId, moduleIds, chapterId, world, meta });
    return res.data;
  },

  /**
   * Cancel subscription pass
   */
  async cancelSubscription(reason = '') {
    const res = await api.post('/api/payments/cancel-subscription', { reason });
    return res.data;
  },

  /**
   * Reactivate a canceled subscription pass before period ends
   */
  async reactivateSubscription() {
    const res = await api.post('/api/payments/reactivate-subscription');
    return res.data;
  },

  /**
   * Admin: Get payment rules, A/B testing splits, and financial analytics
   */
  async getAdminSettings() {
    const res = await api.get('/api/payments/admin/settings');
    return res.data;
  },

  /**
   * Admin: Update payment rules, trial days, and A/B test splits
   */
  async updateAdminSettings(data) {
    const res = await api.put('/api/payments/admin/settings', data);
    return res.data;
  },

  /**
   * Admin: Save or update subscription plan
   */
  async savePlan(planData) {
    const res = await api.post('/api/payments/admin/plans', planData);
    return res.data;
  },

  /**
   * Admin: Fetch transactions list with pagination and search
   */
  async getAdminTransactions(params = {}) {
    const res = await api.get('/api/payments/admin/transactions', { params });
    return res.data;
  },

  /** Admin: everyone with an active pass, keyed by user id ({ count, users }) */
  async getProUsers() {
    const res = await api.get('/api/payments/admin/pro-users');
    return res.data;
  },

  /** Admin: one learner's pass, trial and payment history */
  async getUserPayments(userId) {
    const res = await api.get(`/api/payments/admin/users/${userId}/payments`);
    return res.data;
  },

  /** Admin: give a learner Pro for `days` days, on top of any time left */
  async grantPro(userId, days, world = 'science') {
    const res = await api.post(`/api/payments/admin/users/${userId}/grant-pro`, { days, world });
    return res.data;
  },

  /** Admin: take Pro back. kind: 'google_play' | 'razorpay' (with the purchase/payment id) | 'end_now' */
  // Admin: change a student's free trial. action 'add_hours' {hours} | 'extra_lessons' {lessons} | 'restart'
  async adminTrial(userId, action, extra = {}) {
    const res = await api.post(`/api/payments/admin/users/${userId}/trial`, { action, ...extra });
    return res.data;
  },

  async revokePro(userId, kind, id) {
    const res = await api.post(`/api/payments/admin/users/${userId}/revoke-pro`, { kind, id });
    return res.data;
  },

  /** Admin: sign a learner out of one device ({ deviceId }) or all of them ({ all: true }) */
  async signOutDevices(userId, body) {
    const res = await api.post(`/api/payments/admin/users/${userId}/devices/sign-out`, body);
    return res.data;
  },

  /** Admin: free trial students by group: 'ended' (no Pro), 'running', 'pro' or 'all' */
  async getTrialStudents(state = 'ended') {
    const res = await api.get('/api/payments/admin/trial-students', { params: { state } });
    return res.data;
  },

  /** Admin: every chapter and who may play it */
  async getChapterAccess() {
    const res = await api.get('/api/payments/admin/chapter-access');
    return res.data;
  },

  /** Admin: set a chapter's access { accessMode: 'trial' | 'free' | 'pro' | 'pro_free_start', proFreeLessons } */
  async setChapterAccess(chapterId, body) {
    const res = await api.put(`/api/payments/admin/chapter-access/${chapterId}`, body);
    return res.data;
  },

  /** Admin: every refunded purchase and whether the account is still Pro */
  async getRefunds() {
    const res = await api.get('/api/payments/admin/refunds');
    return res.data;
  },

  /** Admin: ask Google Play for refunds now (the nightly check) */
  async checkGoogleRefunds() {
    const res = await api.post('/api/payments/admin/refunds/check-google', {}, { timeout: 120000 });
    return res.data;
  },

  /** Admin: download every transaction as CSV, signed in like any other admin request */
  async downloadTransactionsCSV() {
    const res = await api.get('/api/payments/admin/transactions/export-csv', { responseType: 'blob', timeout: 300000 });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hoshiyaar-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },

  /**
   * Admin: Fetch subscriptions
   */
  async getAdminSubscriptions(params = {}) {
    const res = await api.get('/api/payments/admin/subscriptions', { params });
    return res.data;
  },

  /**
   * Admin: Fetch chapter payment settings (free levels & prices)
   */
  async getChapterSettings() {
    const res = await api.get('/api/payments/admin/chapter-settings');
    return res.data;
  },

  /**
   * Admin: Update chapter payment settings (free levels & prices)
   */
  async updateChapterSetting(chapterId, data) {
    const res = await api.put(`/api/payments/admin/chapter-settings/${chapterId}`, data);
    return res.data;
  }
};

export default paymentService;
