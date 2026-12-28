import { Capacitor } from '@capacitor/core';

const isApp = () => { try { return Capacitor.isNativePlatform(); } catch (_) { return false; } };

/**
 * "Ask Mumma/Papa": opens WhatsApp (the child picks who to send it to) with a ready message:
 * what they have done so far, the price and how long it lasts (from Admin → Payments).
 * The website adds the Pro page link; the Android app adds none (Play policy: no web payment links).
 */
export const parentMessage = ({ world = 'science', lessonsDone = 0, price = 99, months = 6, until = '' }) => {
  const gita = world === 'gita';
  const both = world === 'sci_sst';
  const subject = world === 'sst' ? 'SST' : gita ? 'Gita' : both ? 'Science aur SST' : 'Science';
  const pass = both ? 'Exam Pass (Science + SST)' : world === 'sst' ? 'SST Pass' : 'HoshiYaar Pro';
  // Exam Pass: "31 March tak" instead of "6 mahine"
  const term = until ? `${new Date(until).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })} tak` : `${months} mahine`;
  const n = Math.max(0, Number(lessonsDone) || 0);
  const lines = [
    n > 0
      ? `Mumma/Papa, maine HoshiYaar pe ${subject} ke ${n} lesson${n === 1 ? '' : 's'} kar liye! 📚`
      : `Mumma/Papa, maine HoshiYaar pe ${subject} padhna shuru kiya hai! 📚`,
    ...(gita
      ? [`Gita ka har chapter sirf ₹${price} mein, hamesha ke liye khul jayega.`]
      : ['Unit test aane wala hai, mujhe saare chapters khud revise karne hain.',
        `${pass}: sirf ₹${price} mein ${term}, saare ${subject} chapters khul jayenge.`]),
    'Please unlock kar do? 🙏',
  ];
  // App: where to pay (no web link, Play policy). Website: the Pro page link.
  if (isApp()) lines.push('Mere phone pe HoshiYaar kholo aur "Unlock" dabao. 📱');
  else lines.push(both ? 'https://hoshiyaar.info/plans' : world === 'sst' ? 'https://hoshiyaar.info/sst-pro' : gita ? 'https://hoshiyaar.info/gita-pro' : 'https://hoshiyaar.info/subscription');
  return lines.join('\n');
};

export const askParentOnWhatsApp = (opts) => {
  const url = `https://wa.me/?text=${encodeURIComponent(parentMessage(opts))}`;
  try { window.open(url, isApp() ? '_system' : '_blank'); } catch (_) { window.location.href = url; }
};
