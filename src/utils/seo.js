// Keeps the browser tab title, description and canonical link right while moving between pages inside the app.
// The HTML Google reads first comes from api/render.js; both use the same table (api/_seo-pages.js).
import { SITE, HOME, pageFor } from '../../api/_seo-pages.js';

const setMeta = (selector, attr, key, value) => {
  let el = document.head.querySelector(selector);
  if (!el) {
    el = document.createElement(selector.startsWith('link') ? 'link' : 'meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute(selector.startsWith('link') ? 'href' : 'content', value);
};

export const applySeo = ({ title, description, path }) => {
  try {
    if (title) document.title = title;
    if (description) {
      setMeta('meta[name="description"]', 'name', 'description', description);
      setMeta('meta[property="og:description"]', 'property', 'og:description', description);
    }
    if (title) setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    if (path) {
      const url = `${SITE}${path}`;
      setMeta('link[rel="canonical"]', 'rel', 'canonical', url);
      setMeta('meta[property="og:url"]', 'property', 'og:url', url);
    }
  } catch (_) { /* never break the app over a title */ }
};

// For a route change. Blog posts set their own once loaded (BlogView); other app screens use the home values.
export const applySeoForPath = (pathname) => {
  if (/^\/blogs\/.+/.test(pathname)) return;
  const page = pageFor(pathname);
  if (page) applySeo(page);
  else applySeo(HOME);
};
