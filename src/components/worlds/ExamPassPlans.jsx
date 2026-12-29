import React from 'react';
import paymentService from '../../services/paymentService.js';
import PaywallModal from '../features/Subscription/PaywallModal.jsx';
import { askParentOnWhatsApp } from '../../utils/askParent.js';

// Exam Pass on the Plans page (shown while Admin → Payments has a "Valid until" date):
// Science + SST bundle, Science only, SST only, all ending on that date.
// Parent view: where the child stopped, real progress, the three plans. Child view: Hinglish, "Mumma/Papa se poocho".
const HOSHI = 'https://res.cloudinary.com/imq5966f/image/upload/v1791543786/img-to-link/rtyoddo8fjqspbtngsri.webp';
const dayMonth = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });

const Tick = ({ children }) => (
  <li className="flex items-start gap-2 text-[14px] font-semibold text-slate-700">
    <span className="mt-0.5 w-4 h-4 rounded-full bg-green-500 text-white flex items-center justify-center text-[10px] shrink-0" aria-hidden="true">✓</span>{children}
  </li>
);

function Faq({ q, a }) {
  return (
    <details className="group rounded-2xl bg-white border border-slate-200 px-4 py-3">
      <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-[14.5px] font-black text-[#101F33]">
        {q}<span className="text-slate-400 group-open:rotate-45 transition-transform text-lg leading-none" aria-hidden="true">+</span>
      </summary>
      <p className="mt-2 text-[13.5px] font-semibold text-slate-600">{a}</p>
    </details>
  );
}

// "Your child stopped here": the lesson's picture and line, or Hoshi when there is none yet
function StoppedHere({ s, parent }) {
  const l = s?.lesson;
  if (!l) return null;
  return (
    <div className="rounded-[22px] overflow-hidden bg-[#1E1B4B] text-white shadow-lg" data-stopped-here>
      <div className="relative h-[170px] lg:h-[240px] bg-gradient-to-br from-[#3B0764] to-[#1E1B4B]">
        {l.image
          ? <img src={l.image} alt="" className="absolute inset-0 w-full h-full object-cover object-[center_30%] opacity-90" loading="lazy" />
          : <img src={HOSHI} alt="" className="absolute right-3 bottom-0 h-[130px] object-contain" />}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1E1B4B] via-[#1E1B4B]/30 to-transparent" />
        <p className="absolute left-4 top-3 rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[#FDE68A]">
          {parent ? 'Your child stopped here' : 'Tum yahan ruke the'}
        </p>
      </div>
      <div className="px-4 pb-4 -mt-6 relative">
        {l.line && (
          <p className="text-[15px] font-bold leading-snug">
            {l.speaker && <span className="text-[#FDE68A]">{l.speaker}: </span>}“{l.line}”
          </p>
        )}
        <p className="mt-2 text-[12.5px] font-semibold text-indigo-200">
          Lesson {l.number} of {s.chapter?.lessonsTotal} · {s.chapter?.title}{s.classLevel ? ` · Class ${s.classLevel}` : ''}
        </p>
      </div>
    </div>
  );
}

export default function ExamPassPlans({ access, who, sstLive, user, onPaid }) {
  const parent = who === 'parent';
  const until = access?.plan?.passUntil || access?.sst?.passUntil;
  const till = dayMonth(until);
  const sciActive = access?.state === 'pass';
  const sstActive = Boolean(access?.sst?.passExpiresAt && new Date(access.sst.passExpiresAt) > new Date());
  const sciPrice = Number(access?.plan?.amount) || 199;
  const sstPrice = Number(access?.sst?.price) || 149;
  const both = access?.sciSst || {};
  const bothPrice = Number(both.price) || 249;
  const bothWas = Number(both.originalPrice) || sciPrice + sstPrice;

  // Plans still to buy (a subject already bought drops out, and with it the bundle)
  const plans = [
    !sciActive && !sstActive && sstLive && { world: 'sci_sst', title: 'Science + SST', price: bothPrice, was: bothWas, tag: bothWas > bothPrice ? `Best value · save ₹${bothWas - bothPrice}` : 'Best value' },
    !sciActive && { world: 'science', title: 'Science only', price: sciPrice },
    sstLive && !sstActive && { world: 'sst', title: 'SST only', price: sstPrice },
  ].filter(Boolean);
  const [pick, setPick] = React.useState(plans[0]?.world || '');
  const chosen = plans.find((p) => p.world === pick) || plans[0];
  const [buying, setBuying] = React.useState('');

  const [s, setS] = React.useState(null);
  React.useEffect(() => {
    if (!user || user.isGuest) return undefined;
    let live = true;
    paymentService.getProSummary().then((d) => { if (live) setS(d); }).catch(() => {});
    return () => { live = false; };
  }, [user?._id]);

  const name = (s?.name || user?.name || '').split(' ')[0];
  const left = s?.chapter ? Math.max(0, s.chapter.lessonsTotal - s.chapter.lessonsDone) : null;
  const ask = (p = chosen) => askParentOnWhatsApp({ world: p.world, lessonsDone: (access?.playedModuleIds || []).length, price: p.price, until });

  const paywall = buying && (
    <PaywallModal world={buying} isOpen onClose={() => setBuying('')} onSuccess={() => { setBuying(''); onPaid?.(); }} />
  );

  if (!plans.length) {
    return (
      <div className="rounded-[22px] bg-white border-2 border-[#C4B5FD] p-4" data-exam-pass="owned">
        <p className="text-[13px] font-black uppercase tracking-wider text-[#6D28D9]">Exam Pass</p>
        <p className="mt-1 text-[16px] font-black text-[#101F33]">Science{sstLive ? ' and SST are' : ' is'} unlocked till {till}.</p>
      </div>
    );
  }

  if (!parent) {
    // Child view (Hinglish)
    const sstOnly = plans.find((p) => p.world === 'sst');
    return (
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start" data-exam-pass="student">
       <div className="contents lg:flex lg:flex-col lg:gap-4">
        <div className="order-1 lg:order-none flex items-end gap-2">
          <img src={HOSHI} alt="Hoshi" className="w-16 h-16 object-contain shrink-0" />
          <p className="rounded-2xl rounded-bl-sm bg-white border border-violet-200 px-3.5 py-2.5 text-[14.5px] font-bold text-[#101F33] shadow-sm">
            {name ? `${name}, ` : ''}exams aa rahe hain! Mumma/Papa se bolo, ek hi baar mein {chosen.title === 'Science + SST' ? 'Science aur SST dono' : chosen.title.replace(' only', '')} {till} tak khul jayenge. 🚀
          </p>
        </div>
        <div className="order-2 lg:order-none"><StoppedHere s={s} /></div>
        {(s?.nextLessons || []).length > 0 && (
          <div className="order-5 lg:order-none rounded-[22px] bg-white border border-slate-200 p-4">
            <p className="text-[12px] font-black uppercase tracking-wider text-slate-500">Aage ke missions</p>
            <ul className="mt-2 space-y-2">
              {s.nextLessons.map((m) => (
                <li key={m.id} className="flex items-center gap-2 text-[14px] font-bold text-slate-700"><span aria-hidden="true">🔒</span>{m.title}</li>
              ))}
            </ul>
          </div>
        )}
       </div>
       <div className="contents lg:flex lg:flex-col lg:gap-4 lg:sticky lg:top-4">
        <div className="order-3 lg:order-none rounded-[22px] bg-gradient-to-br from-[#3B0764] to-[#5B21B6] p-4 text-white shadow-lg">
          <p className="flex items-baseline gap-2">
            <span className="text-[34px] font-black leading-none text-[#FDE68A]">₹{chosen.price}</span>
            {chosen.was > chosen.price && <span className="text-[15px] font-bold text-indigo-200 line-through">₹{chosen.was}</span>}
            <span className="text-[14px] font-bold text-indigo-100">ek hi baar</span>
          </p>
          <p className="mt-1 text-[13.5px] font-semibold text-indigo-100">{till} tak · {chosen.world === 'sci_sst' ? 'Science + SST dono' : chosen.title}</p>
          <button type="button" onClick={() => ask()} data-ask-parent className="mt-4 w-full rounded-full bg-[#22C55E] py-3.5 text-[16px] font-black text-white shadow-[0_4px_0_0_#15803D] active:translate-y-0.5 active:shadow-none cursor-pointer">
            Mumma/Papa se poocho 💬
          </button>
          <button type="button" onClick={() => setBuying(chosen.world)} data-exam-unlock className="mt-2.5 w-full rounded-full py-2.5 text-[14px] font-black text-indigo-100 underline underline-offset-4 cursor-pointer">
            Unlock ₹{chosen.price}
          </button>
        </div>
        {sstOnly && chosen.world !== 'sst' && (
          <button type="button" onClick={() => setPick('sst')} className="order-4 lg:order-none w-full text-center text-[13.5px] font-black text-[#0E4B5A] underline underline-offset-4 cursor-pointer">
            Sirf SST chahiye? ₹{sstOnly.price} mein lo
          </button>
        )}
        <p className="order-6 lg:order-none text-center text-[12px] font-semibold text-slate-400">Safe payment · no auto-renewal</p>
       </div>
        {paywall}
      </div>
    );
  }

  // Parent view
  return (
    <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start" data-exam-pass="parent">
     <div className="contents lg:flex lg:flex-col lg:gap-5">
      <div className="order-1 lg:order-none"><StoppedHere s={s} parent /></div>
      {s?.chapter && (
        <div className="order-2 lg:order-none grid grid-cols-3 gap-2" data-exam-stats>
          {[
            [s.chapter.lessonsDone, 'lessons done'],
            [s.stars, 'stars earned'],
            [left, 'still locked'],
          ].map(([n, label]) => (
            <div key={label} className="rounded-2xl bg-white border border-slate-200 py-3 text-center">
              <p className="text-[22px] font-black text-[#101F33] leading-none">{n}</p>
              <p className="mt-1 text-[11.5px] font-bold text-slate-500">{label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="order-6 lg:order-none rounded-[22px] bg-[#FEF3C7] border border-[#FDE68A] p-4">
        <p className="text-[12px] font-black uppercase tracking-wider text-[#92400E]">Why buy it today</p>
        <ul className="mt-2 space-y-1.5 text-[13.5px] font-semibold text-[#78350F]">
          <li>📅 Semester 2 exams are coming. Every chapter live now is Semester 2.</li>
          <li>⏳ One price till {till}: the earlier you buy, the more weeks of revision.</li>
          {left > 0 && <li>🔒 {left} more {left === 1 ? 'lesson' : 'lessons'} in {s.chapter.title} are waiting.</li>}
        </ul>
      </div>

      <div className="order-7 lg:order-none space-y-2">
        <Faq q={`What happens on 1 April?`} a="New plans for the next school year start on 1 April. This pass ends on the date shown." />
        <Faq q="Will I be charged again?" a="No. It's a one-time payment with no auto-renewal." />
        <Faq q="How can I pay?" a="UPI, cards and netbanking. In the Android app you can also pay with Google Play." />
      </div>
     </div>
     <div className="contents lg:flex lg:flex-col lg:gap-5 lg:sticky lg:top-4">
      <div className="order-3 lg:order-none">
        <p className="text-[16px] font-black text-[#101F33]">Choose your Exam Pass</p>
        <p className="text-[13px] font-semibold text-slate-500">Valid till {till} · one-time payment</p>
        <div className="mt-3 space-y-2.5" role="radiogroup" aria-label="Exam Pass plans">
          {plans.map((p) => (
            <button
              key={p.world}
              type="button"
              role="radio"
              aria-checked={chosen.world === p.world}
              data-exam-plan={p.world}
              onClick={() => setPick(p.world)}
              className={`w-full flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors cursor-pointer ${chosen.world === p.world ? 'border-[#7C3AED] bg-violet-50' : 'border-slate-200 bg-white'}`}
            >
              <span className={`w-5 h-5 rounded-full border-2 shrink-0 flex items-center justify-center ${chosen.world === p.world ? 'border-[#7C3AED]' : 'border-slate-300'}`}>
                {chosen.world === p.world && <span className="w-2.5 h-2.5 rounded-full bg-[#7C3AED]" />}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-black text-[#101F33]">{p.title}</span>
                {p.tag && <span className="block text-[12px] font-black text-[#B45309]">{p.tag}</span>}
              </span>
              <span className="text-right">
                <span className="block text-[18px] font-black text-[#101F33]">₹{p.price}</span>
                {p.was > p.price && <span className="block text-[12px] font-bold text-slate-400 line-through">₹{p.was}</span>}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="order-4 lg:order-none rounded-[22px] bg-white border border-slate-200 p-4">
        <p className="text-[12px] font-black uppercase tracking-wider text-slate-500">What your child gets</p>
        <ul className="mt-2 space-y-1.5">
          <Tick>Every {chosen.world === 'sci_sst' ? 'Science and SST' : chosen.title.replace(' only', '')} chapter and lesson, every class</Tick>
          <Tick>Written and spoken answers checked</Tick>
          <Tick>A weekly report for you on WhatsApp</Tick>
          <Tick>One payment, no auto-renewal</Tick>
        </ul>
      </div>

      <button type="button" onClick={() => setBuying(chosen.world)} data-exam-unlock className="order-5 lg:order-none w-full rounded-full bg-gradient-to-b from-[#A855F7] to-[#7C3AED] py-3.5 text-[16px] font-black text-white shadow-[0_4px_0_0_#5B21B6] active:translate-y-0.5 active:shadow-none cursor-pointer">
        Unlock for ₹{chosen.price}
      </button>

     </div>
      {paywall}
    </div>
  );
}
