import React from 'react';
import { createPortal } from 'react-dom';
import paymentService from '../../../services/paymentService.js';
import PaywallModal from './PaywallModal.jsx';
import { askParentOnWhatsApp } from '../../../utils/askParent.js';
import { getCharacterImage, isNamedCharacter } from '../../../utils/characterImages.js';

// Exam Pass lock screen: shown when a student starts a lesson after the free ones (while an Exam Pass date is set).
// Look follows the design canvas's "lock after lesson 2": the lesson's picture behind, its character's line,
// the price card with "Mummy/Papa se poocho" and Unlock, and back to the map.
const HOSHI = 'https://res.cloudinary.com/imq5966f/image/upload/v1791543786/img-to-link/rtyoddo8fjqspbtngsri.webp';
const dayMonth = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
const FRED = { fontFamily: 'Fredoka, sans-serif' };

export { examLockOn } from '../../../utils/examLock.js';

const WaIcon = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5.1-1.3A10 10 0 1012 2z" fill="#FFFFFF" />
    <path d="M8.4 7.6c.3-.6.6-.6.9-.6h.7c.3 0 .6 0 .8.6l.8 1.9c.1.3 0 .6-.2.8l-.5.5c-.2.2-.3.4-.1.7a7 7 0 003.1 2.7c.3.1.5 0 .7-.2l.5-.6c.2-.2.5-.3.8-.2l1.9.9c.5.2.5.5.5.8v.7c0 .3 0 .7-.6 1-1 .5-2.3.4-4.5-.8a12 12 0 01-4.5-4.4c-1.1-2-1.2-3.4-.7-4.4z" fill="#16A34A" />
  </svg>
);

export default function LessonLock({ access, world = 'science', lessonId, lessonTitle = '', onBack, onPaid }) {
  const [s, setS] = React.useState(null);
  const [buying, setBuying] = React.useState('');
  React.useEffect(() => {
    let live = true;
    paymentService.getProSummary(lessonId).then((d) => { if (live) setS(d); }).catch(() => {});
    return () => { live = false; };
  }, [lessonId]);

  const sst = world === 'sst';
  const until = access?.plan?.passUntil || access?.sst?.passUntil;
  const till = until ? dayMonth(until) : '';
  const sciActive = access?.state === 'pass';
  const sstActive = Boolean(access?.sst?.passExpiresAt && new Date(access.sst.passExpiresAt) > new Date());
  const sciPrice = Number(access?.plan?.amount) || 199;
  const sstPrice = Number(access?.sst?.price) || 149;
  const bothPrice = Number(access?.sciSst?.price) || 249;
  // Main offer: both subjects (when neither is bought), else just this lesson's subject
  const main = !sciActive && !sstActive
    ? { world: 'sci_sst', price: bothPrice, label: 'Sem 2 Science + SST' }
    : sst ? { world: 'sst', price: sstPrice, label: 'Sem 2 SST' } : { world: 'science', price: sciPrice, label: 'Sem 2 Science' };
  const single = main.world === 'sci_sst' ? (sst ? { world: 'sst', price: sstPrice, label: 'SST' } : { world: 'science', price: sciPrice, label: 'Science' }) : null;

  const l = s?.lesson;
  const title = l?.title || lessonTitle;
  const played = ((sst ? access?.sst?.playedModuleIds : access?.playedModuleIds) || []).length;
  const stars = s?.stars;
  const speaker = l?.line ? (l.speaker || '') : 'Hoshi';
  const face = l?.line && l.speaker && isNamedCharacter(l.speaker) ? getCharacterImage(l.speaker) : HOSHI;
  const ask = () => askParentOnWhatsApp({ world: main.world, lessonsDone: played, price: main.price, until });
  const top = { paddingTop: 'calc(16px + env(safe-area-inset-top, 0px))' };

  return createPortal(
    <div className="fixed inset-0 z-[9000] bg-[#1A0B3D] overflow-y-auto" role="dialog" aria-modal="true" aria-label="Lesson locked" data-lesson-lock={world} style={{ fontFamily: "'Nunito', sans-serif" }}>
      <div className="relative min-h-full flex flex-col">
        {/* the lesson scene, visible behind */}
        <div className="absolute inset-x-0 top-0 h-[62vh] bg-[#2E1065]">
          {l?.image && <img src={l.image} alt="" className="w-full h-full object-cover object-[center_30%]" />}
        </div>
        <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgba(26,11,61,0.45) 0%, rgba(26,11,61,0.86) 46%, #1A0B3D 70%)' }} />

        <div className="relative flex items-center justify-between gap-3 px-[18px] pb-4" style={top}>
          <span className="text-[11px] font-extrabold tracking-[0.1em] text-[#C4B5FD] uppercase truncate" data-lock-title>
            {l ? `Mission ${l.number} of ${s.chapter?.lessonsTotal} · ` : ''}{title}
          </span>
          {stars != null && <span className="shrink-0 text-[11px] font-extrabold text-[#FFD98A] bg-[rgba(255,200,61,0.16)] rounded-full px-2.5 py-[5px]">★ {stars}</span>}
        </div>

        <div className="relative mt-auto w-full max-w-[440px] mx-auto px-[18px] pb-6 pt-[28vh] flex flex-col gap-4">
          <div className="flex gap-[11px] items-start">
            <div className="w-[46px] h-[46px] shrink-0 rounded-[13px] bg-[#4C1D95] overflow-hidden flex items-center justify-center">
              <img src={face} alt={speaker} className="w-full h-full object-cover object-top" />
            </div>
            <div className="flex flex-col gap-1 min-w-0">
              <span className="text-[11.5px] font-extrabold text-[#A78BFA] uppercase">{speaker}</span>
              <p className="m-0 text-[24px] font-semibold leading-[1.28] text-white" style={FRED} data-lock-line>
                {l?.line ? `“${l.line}”` : 'Aage kya hua? Kahani abhi baaki hai!'}
              </p>
            </div>
          </div>

          <p className="m-0 text-[15px] leading-[1.5] text-[#CFC4F0]">Iska jawaab isi mission mein hai. Free lessons khatam ho gaye.</p>

          <div className="bg-[rgba(255,255,255,0.07)] border border-[rgba(255,200,61,0.45)] rounded-[18px] px-[17px] pt-[17px] pb-[18px] flex flex-col gap-[13px]">
            <div className="flex items-baseline gap-[9px] flex-wrap">
              <span className="text-[34px] font-bold leading-none text-white" style={FRED}>₹{main.price}</span>
              <span className="text-[13px] font-bold text-[#CFC4F0]">{till ? `${till} tak · ` : ''}{main.label}</span>
            </div>
            <button type="button" onClick={ask} data-ask-parent className="flex items-center justify-center gap-[9px] bg-[#16A34A] rounded-[13px] px-3.5 py-4 text-[18px] font-bold text-white cursor-pointer active:scale-[0.99]" style={FRED}>
              <WaIcon />Mummy/Papa se poocho
            </button>
            <button type="button" onClick={() => setBuying(main.world)} data-lock-unlock className="bg-transparent border-[1.5px] border-[rgba(255,200,61,0.75)] rounded-[13px] p-[13px] text-center text-[15.5px] font-semibold text-[#FFD98A] cursor-pointer" style={FRED}>
              ₹{main.price} mein abhi unlock karo
            </button>
            <p className="m-0 text-center text-[12px] leading-[1.45] text-[#B9ADE0]">Ek hi baar. Auto-renew nahi.</p>
            {single && (
              <button type="button" onClick={() => setBuying(single.world)} data-lock-single className="text-center text-[12.5px] font-bold text-[#CFC4F0] cursor-pointer hover:underline">
                Sirf {single.label} chahiye? ₹{single.price} mein lo
              </button>
            )}
          </div>

          <p className="m-0 text-center text-[13px] text-[#B9ADE0]">
            {played > 0 ? `Tumhare ${played} missions safe hain · ` : ''}
            <button type="button" onClick={onBack} data-lock-back className="font-bold text-[#FFD98A] underline underline-offset-2 cursor-pointer">Map pe wapas jao</button>
          </p>
        </div>
      </div>
      {buying && <PaywallModal world={buying} isOpen onClose={() => setBuying('')} onSuccess={() => { setBuying(''); onPaid?.(); }} />}
    </div>,
    document.body
  );
}
