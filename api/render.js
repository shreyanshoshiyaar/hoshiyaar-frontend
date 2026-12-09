// The HTML Google (and WhatsApp / social previews) read for public pages: the app's index.html with this page's
// own title, description, canonical link, structured data and a plain-text copy of the content.
// vercel.json sends /blogs, /blogs/* and the public pages here as /api/render?route=<path>.
// The visible app is unchanged: React replaces the plain-text copy as soon as it starts.
import https from 'https';
import { SITE, SITE_NAME, OG_IMAGE, HOME, NAV_LINKS, pageFor, blogMeta, blogPath } from './_seo-pages.js';

const API = 'https://api.hoshiyaar.info/api';

const getJson = (url, ms = 4000) => new Promise((resolve) => {
  const req = https.get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => { try { resolve(JSON.parse(data)); } catch (_) { resolve(null); } });
  });
  req.on('error', () => resolve(null));
  req.setTimeout(ms, () => { req.destroy(); resolve(null); });
});

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// For JSON-LD inside <script>: nothing in the data may close the script tag
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

const setTag = (html, re, tag) => (re.test(html) ? html.replace(re, tag) : html.replace(/<\/head>/i, `    ${tag}\n  </head>`));

const injectMeta = (html, m) => {
  const t = esc(m.title), d = esc(m.description), u = esc(m.canonical), img = esc(m.image || OG_IMAGE);
  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${t}</title>`);
  out = setTag(out, /<meta name="description"[^>]*>/i, `<meta name="description" content="${d}" />`);
  out = setTag(out, /<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${u}" />`);
  out = setTag(out, /<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${t}" />`);
  out = setTag(out, /<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${d}" />`);
  out = setTag(out, /<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${u}" />`);
  out = setTag(out, /<meta property="og:type"[^>]*>/i, `<meta property="og:type" content="${m.ogType || 'website'}" />`);
  out = setTag(out, /<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${img}" />`);
  out = setTag(out, /<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${t}" />`);
  out = setTag(out, /<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${d}" />`);
  if (m.keywords) out = setTag(out, /<meta name="keywords"[^>]*>/i, `<meta name="keywords" content="${esc(m.keywords)}" />`);
  if (m.structuredData?.length) out = out.replace(/<\/head>/i, `    ${m.structuredData.map(jsonLd).join('\n    ')}\n  </head>`);
  // The page's text for crawlers that do not run the app's code: replaces the home text between the SEO markers
  if (m.body != null) {
    const block = `<!--seo--><div id="hy-seo">${m.body}</div><!--/seo-->`;
    out = /<!--seo-->[\s\S]*?<!--\/seo-->/.test(out)
      ? out.replace(/<!--seo-->[\s\S]*?<!--\/seo-->/, () => block)
      : out.replace(/<div id="root">/i, () => `<div id="root">${block}`);
  }
  return out;
};

// Same light copy the app shows (src/utils/lessonImages.js sizedImageUrl): plain Cloudinary links only
const sizedImageUrl = (url, width) => (typeof url === 'string'
  ? url.replace(/^https:\/\/res\.cloudinary\.com\/([A-Za-z0-9_-]+)\/image\/upload\/(v\d+\/[^\s"'?#]+\.(?:png|jpe?g|webp))$/i,
    (_, cloud, rest) => `https://res.cloudinary.com/${cloud}/image/upload/f_auto,q_auto,w_${width},c_limit/${rest}`)
  : url);
const navHtml = () => `<nav><a href="/">${SITE_NAME} home</a> · ${NAV_LINKS.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join(' · ')}</nav>`;

const breadcrumbs = (items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${SITE}${path}` })),
});

const routeOf = (req) => {
  const url = new URL(req.url, SITE);
  let route = url.searchParams.get('route');
  if (!route) {
    // Older rewrite form: /api/render?path=blogs or ?path=<category>/<slug>
    const p = url.searchParams.get('path');
    if (p != null) route = p === 'blogs' || p === '' ? '/blogs' : `/blogs/${p.replace(/^\/+/, '')}`;
  }
  if (!route) route = url.pathname.startsWith('/api/') ? '/' : url.pathname;
  route = `/${String(route).replace(/^\/+/, '')}`;
  return route.length > 1 ? route.replace(/\/+$/, '') : route;
};

const loadShell = async () => {
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`${SITE}/index.html`, { cache: 'no-store' });
      if (r.ok) return await r.text();
    } catch (_) { /* try again */ }
  }
  return null;
};

export default async function handler(req, res) {
  try {
    const html = await loadShell();
    if (!html) return res.status(500).send('Error loading base HTML shell.');

    const route = routeOf(req);
    const page = pageFor(route);
    let status = 200;
    let meta;

    if (page && page.path === '/blogs') {
      const list = await getJson(`${API}/blogs`);
      const blogs = (list?.data || []).filter((b) => b && b.published !== false);
      meta = {
        ...page,
        canonical: `${SITE}/blogs`,
        body: `<h1>${esc(page.h1)}</h1><p>${esc(page.description)}</p><ul>${blogs.map((b) => `<li><a href="${esc(blogPath(b))}">${esc(b.title)}</a>${b.excerpt ? ` – ${esc(String(b.excerpt).slice(0, 160))}` : ''}</li>`).join('')}</ul>${navHtml()}`,
        structuredData: [
          breadcrumbs([[SITE_NAME, '/'], ['Science notes', '/blogs']]),
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: page.title,
            description: page.description,
            url: `${SITE}/blogs`,
            hasPart: blogs.map((b) => ({ '@type': 'Article', headline: b.title, url: `${SITE}${blogPath(b)}` })),
          },
        ],
      };
    } else if (page) {
      meta = {
        ...page,
        canonical: `${SITE}${page.path === '/' ? '/' : page.path}`,
        // Home keeps the fuller text written in index.html
        body: page.path === '/' ? null : `<h1>${esc(page.h1)}</h1><p>${esc(page.description)}</p>${navHtml()}`,
        structuredData: page.path === '/' ? [] : [breadcrumbs([[SITE_NAME, '/'], [page.h1, page.path]])],
      };
    } else if (route.startsWith('/blogs/')) {
      const parts = route.split('/').filter(Boolean);
      const slugOrId = parts[parts.length - 1];
      const r = await getJson(`${API}/blogs/${encodeURIComponent(slugOrId)}`);
      const b = r && r.data ? r.data : r;
      if (b && !b.error && b.title && b.published !== false) {
        const { title, description } = blogMeta(b);
        const path = blogPath(b);
        const category = b.category ? b.category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : null;
        meta = {
          title,
          description,
          canonical: `${SITE}${path}`,
          image: b.image,
          ogType: 'article',
          keywords: Array.isArray(b.tags) ? b.tags.join(', ') : '',
          body: `<article><h1>${esc(b.title)}</h1>${b.image ? `<img src="${esc(sizedImageUrl(b.image, 1200))}" alt="${esc(b.title)}" width="1200" height="675" />` : ''}${b.content || ''}</article>${navHtml()}`,
          structuredData: [
            {
              '@context': 'https://schema.org',
              '@type': 'Article',
              headline: b.title,
              description,
              ...(b.image ? { image: [b.image] } : {}),
              author: !b.author || /^(admin|hoshiyaar)$/i.test(b.author)
                ? { '@type': 'Organization', name: SITE_NAME, url: SITE }
                : { '@type': 'Person', name: b.author },
              publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: OG_IMAGE } },
              datePublished: b.createdAt,
              dateModified: b.updatedAt || b.createdAt,
              mainEntityOfPage: `${SITE}${path}`,
              inLanguage: 'en-IN',
              ...(b.tags?.length ? { keywords: b.tags.join(', ') } : {}),
            },
            breadcrumbs([[SITE_NAME, '/'], ['Science notes', '/blogs'], ...(category ? [[category, '/blogs']] : []), [b.title, path]]),
          ],
        };
      } else {
        // No such post (or not published): tell Google it is gone, but still show the app
        status = r ? 404 : 200;
        meta = {
          title: `Page not found | ${SITE_NAME}`,
          description: HOME.description,
          canonical: `${SITE}/blogs`,
          body: `<h1>Page not found</h1><p><a href="/blogs">See all Science notes</a></p>${navHtml()}`,
        };
        if (status === 404) meta.robots = true;
      }
    } else if (route === '/') {
      meta = { ...HOME, canonical: `${SITE}/`, body: null };
    } else {
      // An address that is not a page of the site (vercel.json sends the app's own screens straight to the app,
      // so only unknown addresses reach here). Google is told it does not exist instead of indexing a copy of the
      // home page under it; a person still gets the app, which opens its home screen.
      status = 404;
      meta = {
        title: `Page not found | ${SITE_NAME}`,
        description: HOME.description,
        canonical: `${SITE}/`,
        robots: true,
        body: `<h1>Page not found</h1><p><a href="/">Go to ${esc(SITE_NAME)}</a> · <a href="/blogs">Science notes</a></p>${navHtml()}`,
      };
    }

    let out = injectMeta(html, meta);
    if (meta.robots) out = setTag(out, /<meta name="robots"[^>]*>/i, '<meta name="robots" content="noindex" />');

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    res.status(status).send(out);
  } catch (error) {
    console.error('Error rendering page:', error);
    res.status(500).send('Internal Server Error');
  }
}
