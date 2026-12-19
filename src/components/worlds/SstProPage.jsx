import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useAccess } from '../../context/AccessContext.jsx';
import paymentService from '../../services/paymentService.js';
import { usesPlayBilling } from '../../services/billingService.js';
import PaywallModal from '../features/Subscription/PaywallModal.jsx';
import GuestVerifyModal from '../forms/GuestVerifyModal.jsx';
import BottomNavigation from '../layout/BottomNavigation.jsx';
import { clarityEvent } from '../../utils/clarity.js';
import TrialBanner from '../features/Subscription/TrialBanner.jsx';

// The SST Pass page (route /sst-pro): one pass opens every Social Science lesson for a set time (₹99 for 6 months
// by default, all set in Admin → Payments → SST world). Price, what it includes, questions and SST payments.
// /sst-pro?buy=1 opens the checkout straight away. Teal, where Science Pro is purple and Gita is saffron.

const SST_PLAN = 'sst_pass_6m';

const formatDate = (d, withTime = false) => {
  if (!d) return '';
  const x = new Date(d);
  if (isNaN(x.getTime())) return '';
  return x.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}) });
};
const historySource = (t) => {
  const v = String(t.experimentVariant || '');
  if (v.startsWith('google_play')) return v.endsWith('_test') ? 'Google Play (test)' : 'Google Play';
  if (v === 'mock_sandbox') return 'Sandbox test';
  return 'Razorpay';
};
const monthsOf = (days) => Math.max(1, Math.round((Number(days) || 180) / 30));

const Icon = ({ d, className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONS = {
  map: <><path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z" /><path d="M9 4v14M15 6v14" /></>,
  board: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></>,
  clue: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></>,
  cards: <><rect x="3" y="6" width="13" height="15" rx="2" /><path d="M8 3h11a2 2 0 0 1 2 2v13" /></>,
  lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  chevron: <path d="M6 9l6 6 6-6" />,
  back: <path d="M15 18l-6-6 6-6" />,
  book: <><path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" /></>,
};

const FEATURES = [
  { icon: 'map', title: 'Every SST chapter', text: 'History, geography, civics, economics' },
  { icon: 'board', title: 'Live map boards', text: 'Touch, tap and slide to learn' },
  { icon: 'clue', title: 'Story mysteries', text: 'Find clues, fill the clue bag' },
  { icon: 'cards', title: 'Yaad Hai? recaps', text: 'Flash cards and practice' },
];

export default function SstProPage() {
  useEffect(() => { clarityEvent('sst_paywall_seen'); }, []);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { access, refresh } = useAccess();
  const s = access?.sst || {};

  const [userStatus, setUserStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [buying, setBuying] = useState(false);
  const [showGuestVerify, setShowGuestVerify] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  const loadData = () => {
    refresh();
    paymentService.getUserStatus().then(setUserStatus).catch(() => {}).finally(() => setLoading(false));
  };
  useEffect(() => { loadData(); }, [user?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleBack = () => {
    if (window.history.state && typeof window.history.state.idx === 'number' && window.history.state.idx > 0) navigate(-1);
    else navigate('/sst', { replace: true });
  };

  const passEnd = s.passExpiresAt && new Date(s.passExpiresAt) > new Date() ? s.passExpiresAt : null;
  const allOpen = access?.state === 'open' || (s.hasPass && !passEnd);
  const price = Number(s.price) || 99;
  const was = Number(s.originalPrice) || 0;
  const saving = was > price ? Math.round((1 - price / was) * 100) : 0;
  const months = monthsOf(s.durationDays);
  const free = Number(s.freeLessons) || 0;
  const trialOn = s.trialState && s.trialState !== 'off';

  const unlock = () => {
    if (user?.isGuest || access?.isGuest) { setShowGuestVerify(true); return; }
    setBuying(true);
  };

  // Straight to the checkout when asked (?buy=1)
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get('buy') !== '1' || !access) return;
    const next = new URLSearchParams(params);
    next.delete('buy');
    setParams(next, { replace: true });
    if (!passEnd && !allOpen) unlock();
  }, [params, access?.state]); // eslint-disable-line react-hooks/exhaustive-deps

  const history = (userStatus?.paymentHistory || []).filter((t) => t.planCode === SST_PLAN);
  const statusPill = passEnd
    ? `SST Pass active till ${formatDate(passEnd)}`
    : allOpen ? 'Every SST lesson is open for you'
      : free ? `First ${free} lessons of each class free` : 'Unlock every SST lesson';

  const faq = [
    ['How does it work?', `${free ? `The first ${free} SST lessons of each class are free. ` : ''}${trialOn ? `Then the SST free trial: ${s.trialHours} hours and up to ${s.trialLessonLimit} lessons, from your first locked lesson. ` : ''}After that, one SST Pass opens every Social Science lesson for ${months} months, for ₹${price}.`],
    ['Does it renew?', `No. It is a one-time payment. After ${months} months it simply ends, and nothing is charged again. Lessons you already played stay open.`],
    ['Is it separate from Science Pro?', 'Yes. The SST Pass opens the Social Science world, Science Pro opens the Science world, and Gita chapters are bought on their own.'],
    ['Can I buy it again?', `Yes. Buying again while it is still running adds another ${months} months on top.`],
    ['How can I pay?', 'In the Android app, through Google Play. On the website, through Razorpay with UPI, cards or netbanking.'],
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#E6F4F7] to-[#F5FBFC] font-sans pb-28" data-sst-pro-page>
      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#06303A] via-[#0E4B5A] to-[#13697D] rounded-b-[32px] px-5 pt-4 pb-16">
        <span className="pointer-events-none absolute -top-16 -right-10 w-56 h-56 rounded-full bg-[#5EEAD4]/20 blur-3xl" aria-hidden="true" />
        <span className="pointer-events-none absolute top-24 -left-16 w-48 h-48 rounded-full bg-[#FCD34D]/20 blur-3xl" aria-hidden="true" />
        <div className="relative max-w-xl mx-auto">
          <button onClick={handleBack} aria-label="Back" className="w-9 h-9 rounded-full bg-white/10 border border-white/15 text-white flex items-center justify-center cursor-pointer">
            <Icon d={ICONS.back} />
          </button>
          <div className="mt-3 flex flex-col items-center text-center">
            <span className="w-20 h-20 rounded-[24px] bg-white/10 border border-white/20 text-[#FDE68A] flex items-center justify-center">
              <Icon d={ICONS.map} className="w-11 h-11" />
            </span>
            <h1 className="mt-3 text-[28px] font-black text-white tracking-tight leading-none">
              SST <span className="bg-gradient-to-b from-[#FEF3C7] to-[#F59E0B] bg-clip-text text-transparent">Pass</span>
            </h1>
            <p className="mt-2 text-[15px] font-semibold text-teal-100">
              {allOpen ? 'Every chapter. Every lesson.' : <>₹{price}{saving > 0 && <span className="ml-1.5 text-white/55 line-through">₹{was}</span>} · {months} months · one-time</>}
            </p>
            <p className="mt-4 text-[17px] font-black text-[#FDE68A]" data-sst-pro-status>{statusPill}</p>
          </div>
        </div>
      </div>

      <div className="relative max-w-xl mx-auto px-4 -mt-10 space-y-5">
        {successMessage && (
          <div className="bg-green-50 border border-green-200 text-green-800 text-[15px] font-bold rounded-2xl px-4 py-3">{successMessage}</div>
        )}

        {/* The SST free trial countdown, as on the SST page */}
        {trialOn && !passEnd && !allOpen && <TrialBanner world="sst" />}

        {/* The SST free trial, as on the Science Pro page: lessons used and its dates */}
        {trialOn && !passEnd && !allOpen && (
          <section className="rounded-[24px] bg-white shadow-[0_12px_30px_rgba(14,75,90,0.14)] border border-white px-4 py-4" data-sst-trial-used>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-[17px] font-black text-slate-900">Your free trial</h2>
              <span className={`text-[12px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full ${s.trialState === 'trial_ended' ? 'bg-rose-50 text-rose-600' : 'bg-[#E6F4F7] text-[#0E4B5A]'}`}>
                {s.trialState === 'trial_ended' ? 'Ended' : s.trialState === 'trial_active' ? 'Running' : 'Not started'}
              </span>
            </div>
            <div className="flex justify-between text-[13px] font-bold text-slate-500 mb-1.5">
              <span>Free lessons used</span>
              <span className="font-black text-slate-900">{Number(s.trialLessonsUsed) || 0} of {Number(s.trialLessonLimit) || 0}</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-[#13697D]" style={{ width: `${Math.min(100, ((Number(s.trialLessonsUsed) || 0) / Math.max(1, Number(s.trialLessonLimit) || 1)) * 100)}%` }} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
              <div className="rounded-xl bg-[#F5FBFC] px-3 py-2"><p className="font-bold text-slate-500">Trial started</p><p className="font-black text-slate-900">{s.trialStartedAt ? formatDate(s.trialStartedAt) : 'With your first lesson'}</p></div>
              <div className="rounded-xl bg-[#F5FBFC] px-3 py-2"><p className="font-bold text-slate-500">{s.trialState === 'trial_ended' ? 'Played lessons' : 'Trial ends'}</p><p className="font-black text-slate-900">{s.trialState === 'trial_ended' ? 'Still open' : s.trialStartedAt && s.trialEndsAt ? formatDate(s.trialEndsAt) : `${s.trialHours} hours later`}</p></div>
            </div>
          </section>
        )}

        {/* Buy / status */}
        <section className="rounded-[24px] bg-white shadow-[0_12px_30px_rgba(14,75,90,0.14)] border border-white px-4 py-4">
          {passEnd || allOpen ? (
            <div className="flex items-center gap-3">
              <span className="w-11 h-11 rounded-2xl bg-green-50 text-green-600 flex items-center justify-center shrink-0"><Icon d={ICONS.check} /></span>
              <div className="flex-1 min-w-0">
                <p className="text-[16px] font-black text-slate-900">{passEnd ? 'Your SST Pass is active' : 'Every SST lesson is open'}</p>
                <p className="text-[13px] font-semibold text-slate-500">{passEnd ? `Every Social Science lesson is open till ${formatDate(passEnd)}` : 'Nothing to buy right now'}</p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-between">
                <p className="text-[13px] font-black uppercase tracking-wider text-[#0E4B5A]">SST Pass · {months} months</p>
                {saving > 0 && <span className="text-[12px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#92400E]">Save {saving}%</span>}
              </div>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-[34px] font-black text-[#101F33] leading-none">₹{price}</span>
                {was > price && <span className="text-[16px] font-bold text-slate-400 line-through">₹{was}</span>}
              </p>
              <button
                type="button"
                onClick={unlock}
                data-sst-pro-buy
                className="mt-4 w-full rounded-full bg-gradient-to-b from-[#FEF3C7] via-[#FCD34D] to-[#F59E0B] py-3.5 text-[16px] font-black text-[#06303A] shadow-[0_4px_0_0_#B45309] active:translate-y-0.5 active:shadow-none cursor-pointer"
              >
                Unlock SST Pass ₹{price}
              </button>
              <p className="pt-3 flex items-center justify-center gap-1.5 text-[13px] font-semibold text-slate-400">
                <Icon d={ICONS.lock} className="w-3.5 h-3.5" />
                {usesPlayBilling() ? 'Secure payment through Google Play' : 'Secure payment via Razorpay'} · No auto-renewal
              </p>
            </>
          )}
        </section>

        {/* What it includes */}
        <section>
          <h2 className="text-[17px] font-black text-slate-900 mb-3 px-1">Your SST Pass includes</h2>
          <div className="grid grid-cols-2 gap-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-[20px] bg-white border border-teal-100 shadow-sm p-3.5">
                <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#CCF0F2] to-[#FEF3C7] text-[#0E4B5A] flex items-center justify-center">
                  <Icon d={ICONS[f.icon]} />
                </span>
                <p className="mt-2.5 text-[15px] font-black text-slate-900">{f.title}</p>
                <p className="text-[13px] font-semibold text-slate-500 leading-snug">{f.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Science Pro is separate */}
        <button
          type="button"
          onClick={() => navigate('/subscription')}
          className="w-full rounded-[20px] bg-white border border-blue-100 shadow-sm p-3.5 flex items-center gap-3 text-left cursor-pointer active:scale-[0.99] transition-transform"
        >
          <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0" aria-hidden="true"><Icon d={ICONS.book} /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-[15px] font-black text-slate-900">Looking for Science Pro?</span>
            <span className="block text-[13px] font-semibold text-slate-500">It's a separate pass for the Science world</span>
          </span>
          <span className="text-slate-400 text-lg" aria-hidden="true">›</span>
        </button>

        {/* Payment help on WhatsApp */}
        <section className="rounded-[24px] bg-white border border-slate-100 shadow-sm p-4 flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0">
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor" aria-hidden="true">
              <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
            </svg>
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[15px] font-black text-slate-900">Need help with a payment?</p>
            <p className="text-[13px] font-semibold text-slate-500">Chat with us on WhatsApp</p>
          </div>
          <a
            href={`https://wa.me/918310532323?text=${encodeURIComponent(`Hi! I need help with my SST Pass payment.${user?.phone ? ` My number is ${user.phone}.` : ''}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-[#22C55E] hover:bg-[#16A34A] px-4 py-2 text-[15px] font-black text-white shadow-[0_3px_0_0_#15803D] active:translate-y-px active:shadow-none"
          >
            Chat now
          </a>
        </section>

        {/* Questions */}
        <section>
          <h2 className="text-[17px] font-black text-slate-900 mb-3 px-1">Questions</h2>
          <div className="rounded-[24px] bg-white border border-slate-100 shadow-sm divide-y divide-slate-100">
            {faq.map(([q, a], i) => (
              <div key={q}>
                <button onClick={() => setOpenFaq(openFaq === i ? -1 : i)} className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-left cursor-pointer">
                  <span className="text-[15px] font-black text-slate-800">{q}</span>
                  <Icon d={ICONS.chevron} className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === i && <p className="px-4 pb-4 -mt-1 text-[14px] font-semibold text-slate-500 leading-relaxed">{a}</p>}
              </div>
            ))}
          </div>
        </section>

        {/* SST payments */}
        <section>
          <h2 className="text-[17px] font-black text-slate-900 mb-3 px-1">SST payments</h2>
          <div className="rounded-[24px] bg-white border border-slate-100 shadow-sm px-4">
            {loading && history.length === 0 ? (
              <p className="py-4 text-[15px] font-semibold text-slate-400">Loading…</p>
            ) : history.length === 0 ? (
              <p className="py-4 text-[15px] font-semibold text-slate-400">No SST payments yet.</p>
            ) : history.map((t) => (
              <div key={t._id} className="flex items-center gap-3 py-3 border-b border-slate-100 last:border-0">
                <span className="w-9 h-9 rounded-xl bg-[#CCF0F2] text-[#0E4B5A] flex items-center justify-center shrink-0" aria-hidden="true"><Icon d={ICONS.map} className="w-4 h-4" /></span>
                <div className="flex-1 min-w-0">
                  <p className="text-[15px] font-black text-slate-900 truncate">SST Pass · {months} months</p>
                  <p className="text-[13px] font-semibold text-slate-400">{formatDate(t.createdAt, true)} · {historySource(t)}</p>
                </div>
                <span className="text-[16px] font-black text-slate-900">₹{t.amount}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <BottomNavigation />

      {showGuestVerify && (
        <GuestVerifyModal onClose={() => { setShowGuestVerify(false); loadData(); }} />
      )}
      {buying && (
        <PaywallModal
          world="sst"
          isOpen
          onClose={() => setBuying(false)}
          onSuccess={() => {
            setBuying(false);
            setSuccessMessage('Your SST Pass is active. Every Social Science lesson is open!');
            loadData();
          }}
        />
      )}
    </div>
  );
}
