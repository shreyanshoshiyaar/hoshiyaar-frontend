/**
 * A message safe to show a child or parent: drops "undefined", "null", "[object Object]",
 * JSON blobs, stack traces and empty text, and uses the fallback instead.
 */
const JUNK = /^(undefined|null|nan|\[object object\]|error|\{\}|false)$/i;
export const cleanMsg = (msg, fallback = 'Something went wrong. Please try again.') => {
  let t = typeof msg === 'string' ? msg : (msg && typeof msg.message === 'string' ? msg.message : '');
  t = t.trim();
  // a request that never reached the server (axios: "Network Error", fetch: "Failed to fetch", timeouts)
  if (/^(network error|failed to fetch|load failed|networkerror when attempting to fetch resource\.?)$|^timeout of \d+ms exceeded$/i.test(t)) return 'No internet connection. Please check your internet and try again.';
  if (!t || JUNK.test(t) || /undefined|\[object |^\s*[{[]|\bat \w+ \(|TypeError|ReferenceError|Cannot read prop/i.test(t)) return fallback;
  return t.length > 220 ? fallback : t;
};
