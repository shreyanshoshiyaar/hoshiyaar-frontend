import { Capacitor } from '@capacitor/core';

const isApp = () => { try { return Capacitor.isNativePlatform(); } catch (_) { return false; } };

/**
 * "Ask Mumma/Papa": opens WhatsApp (the child picks who to send it to) with a ready message:
 * what they have done so far, the price and how long it lasts (from Admin → Payments).
 * The website adds the Pro page link; the Android app adds none (Play policy: no web payment links).
 */
export const parentMessage = ({ world = 'science', lessonsDone = 0, price = 99, months = 6 }) => {
  const subject = world === 'sst' ? 'SST' : 'Science';
  const pass = world === 'sst' ? 'SST Pass' : 'HoshiYaar Pro';
  const n = Math.max(0, Number(lessonsDone) || 0);
  const lines = [
    n > 0
      ? `Mumma/Papa, maine HoshiYaar pe ${subject} ke ${n} lesson${n === 1 ? '' : 's'} kar liye! 📚`
      : `Mumma/Papa, maine HoshiYaar pe ${subject} padhna shuru kiya hai! 📚`,
    'Unit test aane wala hai, mujhe saare chapters khud revise karne hain.',
    `${pass}: sirf ₹${price} mein ${months} mahine, saare ${subject} chapters khul jayenge.`,
    'Please unlock kar do? 🙏',
  ];
  if (!isApp()) lines.push(world === 'sst' ? 'https://hoshiyaar.info/sst-pro' : 'https://hoshiyaar.info/subscription');
  return lines.join('\n');
};

export const askParentOnWhatsApp = (opts) => {
  const url = `https://wa.me/?text=${encodeURIComponent(parentMessage(opts))}`;
  try { window.open(url, isApp() ? '_system' : '_blank'); } catch (_) { window.location.href = url; }
};
