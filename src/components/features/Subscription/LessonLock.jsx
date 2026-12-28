import React from 'react';
import { createPortal } from 'react-dom';
import paymentService from '../../../services/paymentService.js';
import PaywallModal from './PaywallModal.jsx';
import { askParentOnWhatsApp } from '../../../utils/askParent.js';

// Exam Pass lock screen: shown when a student starts a lesson after the free ones (while an Exam Pass date is set).
// The lesson's own picture behind, its character's line, the price, "Mumma/Papa se poocho", Unlock, back to the map.
const HOSHI = 'https://res.cloudinary.com/imq5966f/image/upload/v1791543786/img-to-link/rtyoddo8fjqspbtngsri.webp';
const dayMonth = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });

export { examLockOn } from '../../../utils/examLock.js';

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
    ? { world: 'sci_sst', price: bothPrice, label: 'Science + SST dono' }
    : sst ? { world: 'sst', price: sstPrice, label: 'SST' } : { world: 'science', price: sciPrice, label: 'Science' };
  const single = main.world === 'sci_sst' ? (sst ? { world: 'sst', price: sstPrice, label: 'SST' } : { world: 'science', price: sciPrice, label: 'Science' }) : null;

  const l = s?.lesson;
  const title = l?.title || lessonTitle;
  const ask = () => askParentOnWhatsApp({ world: main.world, lessonsDone: (sst ? access?.sst?.playedModuleIds : access?.playedModuleIds || [])?.length || 0, price: main.price, until });

  return createPortal(
    <div className="fixed inset-0 z-[9000] bg-[#1E1B4B] text-white overflow-y-auto" role="dialog" aria-modal="true" aria-label="Lesson locked" data-lesson-lock={world} style={{ fontFamily: "'Nunito', sans-serif" }}>
      <div className="relative min-h-full flex flex-col">
        <div className="relative h-[42vh] min-h-[240px] max-h-[380px] shrink-0">
          {l?.image
            ? <img src={l.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            : <div className="absolute inset-0 bg-gradient-to-br from-[#3B0764] to-[#1E1B4B]"><img src={HOSHI} alt="" className="absolute right-6 bottom-4 h-[60%] object-contain" /></div>}
          <div className="absolute inset-0 bg-gradient-to-t from-[#1E1B4B] via-[#1E1B4B]/40 to-black/20" />
          <button type="button" onClick={onBack} data-lock-back className="absolute left-3 top-3 rounded-full bg-black/45 px-3.5 py-2 text-[13px] font-black cursor-pointer" style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}>
            ← Map
          </button>
          <span className="absolute right-3 top-3 rounded-full bg-black/45 px-3 py-1.5 text-[12px] font-black text-[#FDE68A]" style={{ marginTop: 'env(safe-area-inset-top, 0px)' }}>🔒 Locked</span>
        </div>
        <div className="relative -mt-16 px-5 pb-8 w-full max-w-md mx-auto flex-1">
          {l?.line && (
            <p className="text-[17px] font-bold leading-snug" data-lock-line>
              {l.speaker && <span className="text-[#FDE68A]">{l.speaker}: </span>}“{l.line}”
            </p>
          )}
          <p className="mt-2 text-[13px] font-semibold text-indigo-200">
            {title}{l ? ` · Lesson ${l.number} of ${s.chapter?.lessonsTotal}` : ''}
          </p>
          <h2 className="mt-4 text-[22px] font-black leading-tight">Aage kya hua? Free lessons khatam ho gaye.</h2>
          <p className="mt-1 text-[14px] font-semibold text-indigo-100">Exam Pass se {main.label} ke saare lessons khul jayenge{till ? `, ${till} tak` : ''}.</p>

          <div className="mt-4 rounded-[22px] bg-white/10 border border-white/15 p-4">
            <p className="flex items-baseline gap-2">
              <span className="text-[34px] font-black leading-none text-[#FDE68A]">₹{main.price}</span>
              <span className="text-[14px] font-bold text-indigo-100">ek hi baar{till ? ` · ${till} tak` : ''}</span>
            </p>
            <button type="button" onClick={ask} data-ask-parent className="mt-4 w-full rounded-full bg-[#22C55E] py-3.5 text-[16px] font-black text-white shadow-[0_4px_0_0_#15803D] active:translate-y-0.5 active:shadow-none cursor-pointer">
              Mumma/Papa se poocho 💬
            </button>
            <button type="button" onClick={() => setBuying(main.world)} data-lock-unlock className="mt-2.5 w-full rounded-full bg-gradient-to-b from-[#FDE68A] to-[#F59E0B] py-3 text-[15px] font-black text-[#3B0764] shadow-[0_4px_0_0_#B45309] active:translate-y-0.5 active:shadow-none cursor-pointer">
              Unlock ₹{main.price}
            </button>
            {single && (
              <button type="button" onClick={() => setBuying(single.world)} data-lock-single className="mt-3 w-full text-center text-[13.5px] font-black text-indigo-100 underline underline-offset-4 cursor-pointer">
                Sirf {single.label} chahiye? ₹{single.price} mein lo
              </button>
            )}
          </div>
          <button type="button" onClick={onBack} className="mt-4 w-full text-center text-[14px] font-black text-indigo-200 cursor-pointer">
            Map pe wapas jao
          </button>
          <p className="mt-3 text-center text-[12px] font-semibold text-indigo-300">Lessons you played stay open · no auto-renewal</p>
        </div>
      </div>
      {buying && <PaywallModal world={buying} isOpen onClose={() => setBuying('')} onSuccess={() => { setBuying(''); onPaid?.(); }} />}
    </div>,
    document.body
  );
}
