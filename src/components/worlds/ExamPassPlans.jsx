import React from 'react';
import paymentService from '../../services/paymentService.js';
import PaywallModal from '../features/Subscription/PaywallModal.jsx';
import { askParentOnWhatsApp } from '../../utils/askParent.js';

// Exam Pass on the Plans page (shown while Admin → Payments has a "Valid until" date):
// Science + SST bundle, Science only, SST only, all ending on that date.
// Look follows the "HoshiYaar Pro" design canvas (parent view and child view), filled with the child's real progress.
const HOSHI = 'https://res.cloudinary.com/imq5966f/image/upload/v1791543786/img-to-link/rtyoddo8fjqspbtngsri.webp';
const dayMonth = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
const FRED = { fontFamily: 'Fredoka, sans-serif' };

const Check = () => (
  <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0 mt-0.5">
    <circle cx="10" cy="10" r="9" fill="#DCFCE7" />
    <path d="M6 10.4l2.6 2.6L14.2 7.4" fill="none" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Star = () => (
  <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" className="shrink-0"><path d="M10 2.6l2.1 4.6 5 .6-3.7 3.4 1 4.9L10 13.7l-4.4 2.4 1-4.9L2.9 7.8l5-.6z" fill="#E8A317" /></svg>
);
const LockIcon = ({ size = 19, color = '#A89FC4' }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true" className="shrink-0">
    <path d="M6 9V6.5a4 4 0 018 0V9" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" /><rect x="4" y="9" width="12" height="8" rx="2" fill={color} />
  </svg>
);
const WaIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2a10 10 0 00-8.6 15.1L2 22l5.1-1.3A10 10 0 1012 2z" fill="#FFFFFF" />
    <path d="M8.4 7.6c.3-.6.6-.6.9-.6h.7c.3 0 .6 0 .8.6l.8 1.9c.1.3 0 .6-.2.8l-.5.5c-.2.2-.3.4-.1.7a7 7 0 003.1 2.7c.3.1.5 0 .7-.2l.5-.6c.2-.2.5-.3.8-.2l1.9.9c.5.2.5.5.5.8v.7c0 .3 0 .7-.6 1-1 .5-2.3.4-4.5-.8a12 12 0 01-4.5-4.4c-1.1-2-1.2-3.4-.7-4.4z" fill="#16A34A" />
  </svg>
);

function TopBar({ children }) {
  return (
    <div className="flex items-center justify-between py-4 border-b border-[#EDE7F6] lg:col-span-2">
      <span className="text-[20px] font-bold text-[#2E1065]" style={FRED}>HoshiYaar</span>
      <div className="flex gap-1.5">{children}</div>
    </div>
  );
}
const Pill = ({ children, tone = 'gold', wide }) => (
  <span className={`text-[11px] font-extrabold rounded-full border ${wide ? 'tracking-[0.08em] px-2.5' : 'px-[9px]'} py-[5px] ${tone === 'gold' ? 'text-[#8A5A00] bg-[#FFF2CC] border-[#FFD98A]' : 'text-[#9A3412] bg-[#FFEDD5] border-[#FDBA74]'}`}>{children}</span>
);

function Picture({ src }) {
  return (
    <div className="w-full aspect-video rounded-xl bg-[#4C1D95] overflow-hidden flex items-center justify-center">
      {src
        ? <img src={src} alt="" className="w-full h-full object-cover object-[center_30%]" loading="lazy" />
        : <img src={HOSHI} alt="" className="h-[80%] object-contain" />}
    </div>
  );
}

// Gita chapters, in the same look as the Exam Pass (sold per chapter, not part of the pass)
function GitaCard({ gita, child, className = '' }) {
  if (!gita) return null;
  return (
    <div className={`mt-5 bg-white border border-[#E3DCF2] rounded-[20px] p-5 flex flex-col gap-3.5 ${className}`} data-gita-card>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-extrabold tracking-[0.1em] text-[#C2410C]">{child ? 'GITA CHAPTERS · ALAG SE' : 'GITA CHAPTERS · SOLD SEPARATELY'}</span>
          <span className="text-[17px] font-semibold text-[#1B1340]" style={FRED}>{child ? 'Krishna ki kahaniyan, school life ke liye' : 'Bhagavad Gita, for school life'}</span>
        </div>
        {gita.status && <span className="shrink-0 text-[11px] font-extrabold text-[#9A3412] bg-[#FFEDD5] border border-[#FDBA74] rounded-full px-[9px] py-[5px]">{gita.status}</span>}
      </div>
      {!gita.hasPass && (
        <div className="flex items-baseline gap-2">
          <span className="text-[25px] font-bold text-[#1B1340]" style={FRED}>₹{gita.price}</span>
          {gita.was > gita.price && <span className="text-[13px] font-bold text-[#A89FC4] line-through">₹{gita.was}</span>}
          <span className="text-[13px] text-[#6B6382]">{child ? 'har chapter · ek baar, hamesha ke liye' : 'per chapter · pay once, yours for good'}</span>
        </div>
      )}
      <div className="flex flex-col gap-[9px]">
        {(child ? ['Har lesson aur shloka', 'Har line ki recorded audio', 'Har class ke liye'] : ['Every lesson and shloka in the chapter', 'Recorded audio for every line', 'For every class']).map((t) => (
          <div key={t} className="flex gap-[9px] items-start"><Check /><span className="text-[14px] leading-[1.4] text-[#1B1340]">{t}</span></div>
        ))}
      </div>
      {gita.ask && (
        <button type="button" onClick={gita.ask} className="flex items-center justify-center gap-[9px] bg-[#16A34A] rounded-[14px] py-3.5 text-[16px] font-bold text-white cursor-pointer" style={FRED}>
          <WaIcon />Mummy/Papa se poocho
        </button>
      )}
      <button type="button" onClick={gita.open} data-gita-open className="bg-white border-2 border-[#FFC83D] rounded-[14px] p-3 text-center text-[16px] font-semibold text-[#1B1340] cursor-pointer" style={FRED}>
        {gita.hasPass ? 'See Gita chapters' : child ? `Chapters dekho · ₹${gita.price} each` : `Unlock chapters ₹${gita.price} each`}
      </button>
    </div>
  );
}

export default function ExamPassPlans({ access, who, sstLive, user, onPaid, gita }) {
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
  const save = bothWas - bothPrice;

  const [s, setS] = React.useState(null);
  React.useEffect(() => {
    if (!user || user.isGuest) return undefined;
    let live = true;
    paymentService.getProSummary().then((d) => { if (live) setS(d); }).catch(() => {});
    return () => { live = false; };
  }, [user?._id]);
  const cls = s?.classLevel || user?.classLevel || '';

  // Plans still to buy (a subject already bought drops out, and with it the bundle)
  const plans = [
    !sciActive && !sstActive && sstLive && { world: 'sci_sst', title: 'Science + SST', short: 'Science + SST', price: bothPrice, special: true },
    !sciActive && { world: 'science', title: 'Science only', short: 'Science', price: sciPrice, sub: 'All of Semester 2 Science' },
    sstLive && !sstActive && { world: 'sst', title: 'SST only', short: 'SST', price: sstPrice, sub: `${cls ? `Class ${cls} ` : ''}Social Science` },
  ].filter(Boolean);
  const [pick, setPick] = React.useState(plans[0]?.world || '');
  const chosen = plans.find((p) => p.world === pick) || plans[0];
  const [buying, setBuying] = React.useState('');

  const name = (s?.name || user?.name || '').split(' ')[0];
  const done = s?.chapter?.lessonsDone ?? (access?.playedModuleIds || []).length;
  const left = s?.chapter ? Math.max(0, s.chapter.lessonsTotal - s.chapter.lessonsDone) : null;
  const stars = s?.stars ?? 0;
  const subj = s?.world === 'sst' ? 'Social Science' : 'Science';
  const ask = (p = chosen) => askParentOnWhatsApp({ world: p.world, lessonsDone: (access?.playedModuleIds || []).length, price: p.price, until });

  const paywall = buying && (
    <PaywallModal world={buying} isOpen onClose={() => setBuying('')} onSuccess={() => { setBuying(''); onPaid?.(); }} />
  );

  if (!plans.length) {
    return (
      <div className="pb-4" data-exam-pass="owned">
        <TopBar><Pill wide>SEM 2 EXAM PASS</Pill></TopBar>
        <div className="mt-5 rounded-[20px] bg-white border-2 border-[#FFC83D] p-5">
          <p className="text-[16px] font-semibold text-[#15803D]" style={FRED}>Exam Pass active</p>
          <p className="mt-1 text-[15px] font-bold text-[#1B1340]">Science{sstLive ? ' and SST are' : ' is'} unlocked till {till}.</p>
        </div>
        <GitaCard gita={gita} child={!parent} />
      </div>
    );
  }

  if (!parent) {
    // Child view (Hinglish), as in the canvas's "child view"
    const sstOnly = plans.find((p) => p.world === 'sst');
    const l = s?.lesson;
    const chosenLabel = chosen.world === 'sci_sst' ? 'Sem 2 Science + SST dono' : `Sem 2 ${chosen.short}`;
    return (
      <div className="text-[#1B1340] pb-2 flex flex-col lg:grid lg:grid-cols-2 lg:gap-x-8 lg:items-start" data-exam-pass="student">
        <TopBar>
          <Pill>★ {stars}</Pill>
          <Pill tone="orange">{done} {done === 1 ? 'mission' : 'missions'}</Pill>
        </TopBar>

        <div className="contents lg:flex lg:flex-col">
          <div className="order-1 lg:order-none mt-5 rounded-[20px] bg-[#2E1065] p-5 flex flex-col gap-[13px]" data-stopped-here>
            <div className="flex gap-[11px] items-start">
              <div className="w-[52px] h-[52px] shrink-0 rounded-[14px] bg-[#4C1D95] overflow-hidden flex items-center justify-center">
                <img src={HOSHI} alt="Hoshi" className="w-full h-full object-contain" />
              </div>
              <div className="flex flex-col gap-[3px]">
                <span className="text-[12px] font-extrabold text-[#A78BFA]">HOSHI</span>
                <p className="m-0 text-[22px] font-semibold leading-[1.3] text-white" style={FRED}>
                  {done > 0 ? `Shabaash${name ? ` ${name}` : ''}! ${done} mission ho gaye.` : `${name ? `${name}, ` : ''}chalo shuru karein!`}
                </p>
              </div>
            </div>
            <p className="m-0 text-[15px] leading-[1.5] text-[#DDD6FE]">
              Exams aa rahe hain! {l?.line ? <>Kahani abhi baaki hai: “{l.line}” Aage kya hua, woh agle mission mein hai, aur woh abhi lock hai.</> : 'Kahani abhi baaki hai. Aage kya hua, woh agle mission mein hai, aur woh abhi lock hai.'}
            </p>
            {l && <Picture src={l.image} />}
          </div>

          <div className="order-5 lg:order-none mt-5 rounded-2xl bg-[#F3EFFF] p-[18px] flex flex-col gap-[7px]">
            <span className="text-[17px] font-semibold text-[#2E1065]" style={FRED}>Aage kya khulega</span>
            <p className="m-0 text-[14px] leading-[1.55] text-[#3F3A5C]">
              Sem 2 ke saare chapters{left > 0 ? ` — ${left} aur missions isi chapter mein` : ''}{chosen.world === 'sci_sst' ? ', aur poora SST bhi' : ''}. Har mission ke baad practice, aur exam mein likhne wale answers.
            </p>
          </div>

          {(s?.nextLessons || []).length > 0 && (
            <div className="order-6 lg:order-none mt-[22px]">
              <span className="text-[17px] font-semibold text-[#1B1340]" style={FRED}>Jo abhi lock hai</span>
              <div className="mt-[11px] flex flex-col gap-[9px]">
                {s.nextLessons.map((m) => (
                  <div key={m.id} className="flex items-center gap-[11px] bg-white border border-[#EDE7F6] rounded-[14px] p-[13px]">
                    <LockIcon />
                    <div className="text-[14px] font-extrabold text-[#1B1340]">{m.title}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="contents lg:flex lg:flex-col lg:sticky lg:top-4">
          <div className="order-2 lg:order-none mt-[18px] lg:mt-5 rounded-[20px] bg-white border-2 border-[#FFC83D] p-5 flex flex-col gap-[15px]">
            <div className="flex flex-col gap-[3px]">
              <span className="text-[11px] font-extrabold tracking-[0.1em] text-[#8A5A00]">EXAM PASS · SPECIAL PRICE</span>
              <div className="flex items-baseline gap-[9px]">
                <span className="text-[42px] font-bold leading-none text-[#1B1340]" style={FRED}>₹{chosen.price}</span>
                <span className="text-[13.5px] font-bold text-[#6B6382]">ek hi baar</span>
              </div>
              <span className="text-[16px] font-semibold text-[#15803D]" style={FRED}>{till} tak · {chosenLabel}</span>
            </div>
            <button type="button" onClick={() => ask()} data-ask-parent className="flex items-center justify-center gap-[9px] bg-[#16A34A] rounded-[14px] py-[17px] px-3.5 text-[19px] font-bold text-white cursor-pointer active:scale-[0.99]" style={FRED}>
              <WaIcon />Mummy/Papa se poocho
            </button>
            <button type="button" onClick={() => setBuying(chosen.world)} data-exam-unlock className="bg-white border-2 border-[#FFC83D] rounded-[14px] p-3.5 text-center text-[16px] font-semibold text-[#1B1340] cursor-pointer" style={FRED}>
              ₹{chosen.price} mein abhi unlock karo
            </button>
            <p className="m-0 text-center text-[12.5px] text-[#6B6382]">Tumhare {done} missions aur {stars} stars safe hain. Kahin nahi ja rahe.</p>
          </div>

          <div className="order-3 lg:order-none">
            {sstOnly && chosen.world !== 'sst' && (
              <p className="mt-3.5 text-center text-[13.5px] text-[#6B6382]">
                Sirf SST chahiye? <button type="button" onClick={() => setPick('sst')} className="font-bold text-[#5B21B6] hover:underline cursor-pointer">₹{sstOnly.price} mein lo</button>
              </p>
            )}
            {chosen.world === 'sst' && plans[0].world !== 'sst' && (
              <p className="mt-3.5 text-center text-[13.5px] text-[#6B6382]">
                <button type="button" onClick={() => setPick(plans[0].world)} className="font-bold text-[#5B21B6] cursor-pointer">← {plans[0].short} ₹{plans[0].price} wala plan</button>
              </p>
            )}
          </div>

          <GitaCard gita={gita} child className="order-7 lg:order-none" />
          <div className="order-7 lg:order-none mt-5 rounded-2xl bg-[#FFF9E8] border border-[#FFE4A1] px-[18px] py-4">
            <p className="m-0 text-[13.5px] leading-[1.5] text-[#6B4A00]">Mummy/Papa ko WhatsApp pe message jayega. Woh tumhare phone pe HoshiYaar kholke "Unlock" daba sakte hain. Koi form nahi.</p>
          </div>
          <div className="order-8 lg:order-none mt-5 py-[18px] border-t border-[#EDE7F6] text-center">
            <span className="text-[12px] text-[#6B6382]">Safe payment · auto-renew kabhi nahi</span>
          </div>
        </div>
        {paywall}
      </div>
    );
  }

  // Parent view, as in the canvas's "parent view"
  const l = s?.lesson;
  const subjLine = chosen.world === 'sci_sst' ? 'Science + SST' : chosen.short;
  return (
    <div className="text-[#1B1340] flex flex-col lg:grid lg:grid-cols-2 lg:gap-x-8 lg:items-start" data-exam-pass="parent">
      <TopBar><Pill wide>SEM 2 EXAM PASS</Pill></TopBar>

      <div className="contents lg:flex lg:flex-col">
        {l && (
          <div className="order-1 lg:order-none mt-5 rounded-[20px] bg-[#2E1065] px-5 py-[22px] flex flex-col gap-3.5" data-stopped-here>
            <span className="text-[11px] font-extrabold tracking-[0.1em] text-[#C4B5FD]">YOUR CHILD STOPPED HERE</span>
            {l.line && <p className="m-0 text-[25px] font-semibold leading-[1.25] text-white" style={FRED}>“{l.line}”</p>}
            <Picture src={l.image} />
            <p className="m-0 text-[14px] leading-[1.5] text-[#DDD6FE]">
              Mission {l.number} of {s.chapter?.lessonsTotal} · {cls ? `Class ${cls} ` : ''}{subj} · Semester 2. The answer is behind the next mission.
            </p>
          </div>
        )}

        {s?.chapter && (
          <div className="order-2 lg:order-none mt-3.5 flex gap-2" data-exam-stats>
            {[[done, 'missions done'], [stars, 'stars earned'], [left, 'still locked']].map(([n, label]) => (
              <div key={label} className="flex-1 bg-white border border-[#EDE7F6] rounded-xl px-2 py-2.5 text-center">
                <div className="text-[19px] font-bold text-[#2E1065]" style={FRED}>{n}</div>
                <div className="text-[11px] font-bold text-[#6B6382]">{label}</div>
              </div>
            ))}
          </div>
        )}

        <div className="order-6 lg:order-none mt-5 rounded-2xl bg-[#F3EFFF] p-[18px] flex flex-col gap-[7px]">
          <span className="text-[17px] font-semibold text-[#2E1065]" style={FRED}>Why buy it today</span>
          <p className="m-0 text-[14px] leading-[1.55] text-[#3F3A5C]">Annual exams fall in February and March. The pass runs to {till} whenever you buy it — so today buys the whole run-up.</p>
        </div>

        <div className="order-7 lg:order-none mt-[22px]">
          <span className="text-[17px] font-semibold text-[#1B1340]" style={FRED}>What your child gets</span>
          <div className="grid grid-cols-2 gap-2.5 mt-[11px]">
            {[['Story missions', 'Voiced comics, not lectures'], ['Blackboards', 'The concept, drawn out'], ['Practice', 'Right after each mission'], ['Exam answers', 'Written the way marks come']].map(([t, d]) => (
              <div key={t} className="bg-white border border-[#EDE7F6] rounded-[14px] p-[13px]">
                <div className="text-[13.5px] font-extrabold text-[#1B1340]">{t}</div>
                <div className="text-[12.5px] leading-[1.4] text-[#6B6382] mt-[3px]">{d}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="order-8 lg:order-none mt-[22px] flex flex-col gap-[13px]">
          {[
            ['Does it renew on its own?', `No. One payment of ₹${chosen.price}. Nothing is saved, nothing is charged again.`],
            ['What happens on 1 April?', `New plans start on 1 April. This pass ends on ${till}.`],
            ['Which chapters are included?', `Every Semester 2 chapter live in the app${cls ? ` for Class ${cls}` : ''}: ${chosen.world === 'sci_sst' ? 'Science, plus Social Science' : chosen.world === 'sst' ? 'Social Science' : 'Science'}.`],
          ].map(([q, a]) => (
            <div key={q}>
              <div className="text-[14px] font-extrabold text-[#1B1340]">{q}</div>
              <div className="text-[13.5px] leading-[1.45] text-[#6B6382] mt-0.5">{a}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="contents lg:flex lg:flex-col lg:sticky lg:top-4">
        <div className="order-3 lg:order-none mt-5">
          <span className="text-[18px] font-semibold text-[#1B1340]" style={FRED}>Choose your Exam Pass</span>
          <p className="mt-[5px] mb-0 text-[13.5px] text-[#6B6382]">Every pass runs till {till}. One payment, no auto-renewal.</p>
          <div className="mt-3 flex items-center gap-[9px] bg-[#FFF2CC] border border-[#FFD98A] rounded-xl px-[13px] py-[11px]">
            <Star /><span className="text-[13px] font-extrabold leading-[1.35] text-[#6B4A00]">Exam term special price — on till {till}</span>
          </div>
          <p className="mt-2.5 mb-0 text-[13px] leading-[1.5] text-[#6B6382]">Less than one tuition class, for the whole exam term.</p>

          <div className="mt-3 flex flex-col gap-2.5" role="radiogroup" aria-label="Exam Pass plans">
            {plans.map((p) => {
              const on = chosen.world === p.world;
              return (
                <button
                  key={p.world}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  data-exam-plan={p.world}
                  onClick={() => setPick(p.world)}
                  className={`w-full flex items-center gap-3 rounded-2xl text-left cursor-pointer ${on ? 'bg-[#FFFBEF] border-2 border-[#FFC83D] p-[14px]' : 'bg-white border border-[#E3DCF2] p-[15px]'}`}
                >
                  <span className={`w-5 h-5 rounded-full shrink-0 flex items-center justify-center border-2 ${on ? 'border-[#E8A317]' : 'border-[#B8B0CC]'}`}>
                    {on && <span className="w-2.5 h-2.5 rounded-full bg-[#E8A317]" />}
                  </span>
                  <span className="flex-grow min-w-0 flex flex-col gap-0.5">
                    <span className="flex items-center gap-[7px] flex-wrap">
                      <span className="text-[15px] font-extrabold text-[#1B1340]">{p.title}</span>
                      {p.special && <span className="text-[10px] font-extrabold tracking-[0.06em] text-[#8A5A00] bg-[#FFE9AE] rounded-full px-2 py-[3px]">SPECIAL PRICE</span>}
                    </span>
                    <span className="text-[12.5px] text-[#6B6382]">
                      {p.special ? <>Both subjects, all of Semester 2{save > 0 && <> — <span className="text-[#15803D] font-extrabold">save ₹{save}</span></>}</> : p.sub}
                    </span>
                  </span>
                  <span className="text-[25px] font-bold text-[#1B1340] whitespace-nowrap" style={FRED}>₹{p.price}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="order-4 lg:order-none mt-4 bg-white border-2 border-[#FFC83D] rounded-[20px] p-5 flex flex-col gap-4">
          <span className="text-[16px] font-semibold text-[#15803D]" style={FRED}>Semester 2 {subjLine}, valid till {till}</span>
          <div className="flex flex-col gap-[9px]">
            {[
              chosen.world !== 'sst' && 'Every Semester 2 Science chapter',
              chosen.world === 'sci_sst' && 'Social Science included',
              chosen.world === 'sst' && 'Every Semester 2 Social Science chapter',
              'Written and spoken answers checked',
              'Replay any mission as many times as needed',
            ].filter(Boolean).map((t) => (
              <div key={t} className="flex gap-[9px] items-start"><Check /><span className="text-[14.5px] leading-[1.4] text-[#1B1340]">{t}</span></div>
            ))}
          </div>
          <button type="button" onClick={() => setBuying(chosen.world)} data-exam-unlock className="block w-full bg-[#FFC83D] border border-[#E8A317] rounded-[14px] px-4 py-[17px] text-center text-[19px] font-bold text-[#1B1340] cursor-pointer active:scale-[0.99]" style={FRED}>
            Unlock for ₹{chosen.price}
          </button>
          <p className="m-0 text-center text-[12.5px] leading-[1.45] text-[#6B6382]">One-time payment. No auto-renewal, ever.<br />UPI, cards, netbanking and wallets.</p>
        </div>

        <GitaCard gita={gita} className="order-8 lg:order-none" />
        <div className="order-9 lg:order-none mt-5 py-[18px] border-t border-[#EDE7F6] flex items-center justify-center gap-[7px]">
          <LockIcon size={13} color="#6B6382" /><span className="text-[12px] text-[#6B6382]">Secure payment via Razorpay</span>
        </div>
      </div>
      {paywall}
    </div>
  );
}
