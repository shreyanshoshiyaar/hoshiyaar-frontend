// Google title + description for every public page. Used by api/render.js (the HTML Google reads) and by the
// app itself (src/utils/seo.js keeps the browser tab title right while moving between pages).
// Files in api/ that start with "_" are not deployed as their own functions.
// Keep titles under ~60 characters and descriptions under ~155, or Google cuts them off.

export const SITE = 'https://hoshiyaar.info';
export const SITE_NAME = 'Hoshiyaar Science';
export const OG_IMAGE = 'https://res.cloudinary.com/imq5966f/image/upload/v1791543890/img-to-link/wslwzocccttlxjc6ixjo.png';
export const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.hoshiyaarlearning.app';

export const HOME = {
  path: '/',
  title: 'Hoshiyaar Science: Learn CBSE Science Through Stories',
  description: 'Hoshiyaar Science turns every NCERT Science chapter into story lessons and mysteries, with quick practice after each one. Plus Bhagavad Gita for kids. Try free.',
  h1: 'Hoshiyaar Science: Learn CBSE Science Through Stories',
};

// path → page. `alias` paths show the same page; Google is told the main path is the real one (canonical).
export const PAGES = {
  '/': HOME,
  '/blogs': {
    path: '/blogs',
    title: 'CBSE Science Notes & Important Questions | Hoshiyaar Science',
    description: 'Free CBSE Science notes, important questions and easy explanations: Temperature, Acids, Bases and Salts and more, by Hoshiyaar Science.',
    h1: 'CBSE Science Notes and Important Questions',
  },
  '/about': {
    path: '/about',
    title: 'About Hoshiyaar Science | Learn Science Through Stories',
    description: 'Hoshiyaar Science turns CBSE Science chapters into stories, mysteries and games so students understand, remember and enjoy every chapter.',
    h1: 'About Hoshiyaar Science',
  },
  '/contact': {
    path: '/contact',
    title: 'Contact Hoshiyaar Science | Help for Parents & Students',
    description: 'Questions about Hoshiyaar Science, plans or payments? Message us on WhatsApp or email cg.hoshiyaar@gmail.com, Monday to Friday, 9 AM to 6 PM IST.',
    h1: 'Contact Hoshiyaar Science',
  },
  '/start': {
    path: '/start',
    title: 'Get Started Free | Hoshiyaar Science',
    description: 'Start learning CBSE Science the fun way with story lessons and quick practice. Try free, no payment needed to begin.',
    h1: 'Get started with Hoshiyaar Science',
  },
  '/login': {
    path: '/login',
    title: 'Log In | Hoshiyaar Science',
    description: 'Log in to Hoshiyaar Science to continue your lessons, streaks and progress, on the website or the Android app.',
    h1: 'Log in to Hoshiyaar Science',
  },
  '/privacy-policy': {
    path: '/privacy-policy',
    title: 'Privacy Policy | Hoshiyaar Science',
    description: 'How Hoshiyaar Science collects, uses and protects the information of students and parents who use our learning app and website.',
    h1: 'Privacy Policy',
  },
  '/terms-conditions': {
    path: '/terms-conditions',
    title: 'Terms and Conditions | Hoshiyaar Science',
    description: 'The terms for using the Hoshiyaar Science learning app and website: accounts, the free trial, purchases and fair use.',
    h1: 'Terms and Conditions',
  },
  '/refund-policy': {
    path: '/refund-policy',
    title: 'Cancellation & Refund Policy | Hoshiyaar Science',
    description: 'How the free trial, one-time payments, cancellations and refunds work for Hoshiyaar Science Pro and Gita chapters.',
    h1: 'Cancellation & Refund Policy',
  },
  '/disclaimer': {
    path: '/disclaimer',
    title: 'Disclaimer | Hoshiyaar Science',
    description: 'Important information about the educational content on Hoshiyaar Science and how it is meant to be used alongside the CBSE and NCERT syllabus.',
    h1: 'Disclaimer',
  },
};

const ALIASES = {
  '/signup': '/start',
  '/privacy': '/privacy-policy',
  '/terms': '/terms-conditions',
  '/terms-of-service': '/terms-conditions',
  '/terms-and-conditions': '/terms-conditions',
  '/refund': '/refund-policy',
  '/refunds': '/refund-policy',
};

// The page for a path (trailing slash and letter case ignored), or null.
export const pageFor = (rawPath) => {
  let p = String(rawPath || '/').split('?')[0].split('#')[0].toLowerCase();
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return PAGES[ALIASES[p] || p] || null;
};

// Links every page shows to Google (also helps Google pick the links under the result).
export const NAV_LINKS = [
  ['/start', 'Get started free'],
  ['/blogs', 'Science notes & questions'],
  ['/about', 'About Hoshiyaar Science'],
  ['/contact', 'Contact'],
  ['/refund-policy', 'Refund policy'],
  ['/privacy-policy', 'Privacy policy'],
];

// Blog post: a good title and description even when the post has none of its own.
export const blogMeta = (b) => {
  const title = (b.metaTitle || b.seoTitle || b.title || '').trim();
  const plain = String(b.excerpt || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  let description = (b.metaDescription || b.seoDescription || '').trim();
  if (!description) {
    description = plain.length > 155 ? `${plain.slice(0, 152).replace(/\s+\S*$/, '')}…` : plain;
  }
  if (!description) description = `${b.title}: simple CBSE Science notes with practice questions, by Hoshiyaar Science.`;
  return { title: title || SITE_NAME, description };
};

export const blogPath = (b) => (b.slug ? `/blogs/${b.category || 'general'}/${b.slug}` : `/blogs/${b._id}`);
