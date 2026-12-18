// One list of the lesson characters and their pictures, used by the story, board and engagement
// screens. Pictures can be replaced from Admin → Character Images, which saves the replacements in
// the "character_images" setting as { [key]: imageUrl }; the images below are the defaults.
import { useEffect, useState } from 'react';
import curriculumService from '../services/curriculumService.js';

const ARPIT_SIR_IMG = 'https://res.cloudinary.com/imq5966f/image/upload/c_thumb,g_face,w_400,h_400,z_0.75/v1792746731/img-to-link/qmkyfvxqhrnvo7tyy6ze.jpg';
const placeholder = (seed) => `https://api.dicebear.com/7.x/adventurer/svg?seed=${seed}`;

export const SETTING_KEY = 'character_images';

// Checked in this order against the lower-cased speaker name (first match wins)
export const CHARACTERS = [
  // Social Science Class 6, Chapter 11 (Local Government in Rural Areas)
  { key: 'gauris_dadi', name: "Gauri's dadi", match: ["gauri's dadi", "gauris dadi"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602570/hoshiyaar/sst/characters/Gauris_dadi.png' },
  { key: 'sonus_baba', name: "Sonu's baba", match: ["sonu's baba", "sonus baba"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602572/hoshiyaar/sst/characters/Sonus_baba.png' },
  { key: 'gauri', name: "Gauri", match: ["gauri"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602571/hoshiyaar/sst/characters/Gauri.png' },
  { key: 'sonu', name: "Sonu", match: ["sonu"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602572/hoshiyaar/sst/characters/Sonu.png' },
  { key: 'chhata_chacha', name: "Chhata chacha", match: ["chhata chacha"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602570/hoshiyaar/sst/characters/Chhata_chacha.png' },
  { key: 'sarpanch_ji', name: "Sarpanch ji", match: ["sarpanch ji"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602572/hoshiyaar/sst/characters/Sarpanch_ji.png' },
  { key: 'secretary_ji', name: "Secretary ji", match: ["secretary ji"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602572/hoshiyaar/sst/characters/Secretary_ji.png' },
  { key: 'patwari_ji', name: "Patwari ji", match: ["patwari ji"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602571/hoshiyaar/sst/characters/Patwari_ji.png' },
  { key: 'zila_president', name: "Zila president", match: ["zila president"], exact: true, kit: 'g6-sst-ch11', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602573/hoshiyaar/sst/characters/Zila_president.png' },
  // Social Science Class 6, Chapter 7 (India's Cultural Roots)
  { key: 'aaji', name: 'Aaji', match: ["aaji"], exact: true, kit: 'g6-sst-ch7', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602038/hoshiyaar/sst/characters/Aaji.png' },
  { key: 'gargi', name: 'Gargi', match: ["gargi"], exact: true, kit: 'g6-sst-ch7', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602039/hoshiyaar/sst/characters/Gargi.png' },
  { key: 'raghu', name: 'Raghu', match: ["raghu"], exact: true, kit: 'g6-sst-ch7', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602039/hoshiyaar/sst/characters/Raghu.png' },
  { key: 'shinde_kaka', name: 'Shinde kaka', match: ["shinde kaka"], exact: true, kit: 'g6-sst-ch7', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602039/hoshiyaar/sst/characters/Shinde_kaka.png' },
  { key: 'somi_tai', name: 'Somi tai', match: ["somi tai"], exact: true, kit: 'g6-sst-ch7', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602040/hoshiyaar/sst/characters/Somi_tai.png' },
  // Social Science Class 6, Chapter 12 (Local Government in Urban Areas)
  { key: 'sst12_dolly_aunty', name: "Dolly aunty", match: ["dolly aunty"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602831/hoshiyaar/sst/characters/Dolly_aunty.png' },
  { key: 'sst12_iqbal_uncle', name: "Iqbal uncle", match: ["iqbal uncle"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602831/hoshiyaar/sst/characters/Iqbal_uncle.png' },
  { key: 'sst12_shabana_ji', name: "Shabana ji", match: ["shabana ji"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602833/hoshiyaar/sst/characters/Shabana_ji.png' },
  { key: 'sst12_lata_ji', name: "Lata ji", match: ["lata ji"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602832/hoshiyaar/sst/characters/Lata_ji.png' },
  { key: 'sst12_nani', name: "Nani", match: ["nani"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602832/hoshiyaar/sst/characters/Nani.png' },
  { key: 'sst12_mausaji', name: "Mausaji", match: ["mausaji"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602832/hoshiyaar/sst/characters/Mausaji.png' },
  { key: 'sst12_kamla_ji', name: "Kamla ji", match: ["kamla ji"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602830/hoshiyaar/sst/characters/Kamla_ji.png' },
  { key: 'sst12_karthik', name: "Karthik", match: ["karthik"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602832/hoshiyaar/sst/characters/Karthik.png' },
  { key: 'sst12_anita', name: "Anita", match: ["anita"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602831/hoshiyaar/sst/characters/Anita.png' },
  { key: 'sst12_sameer', name: "Sameer", match: ["sameer"], exact: true, kit: 'g6-sst-ch12', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602833/hoshiyaar/sst/characters/Sameer.png' },
  // Social Science Class 6, Chapter 13 (The Value of Work)
  { key: 'sst13_anu', name: "Anu", match: ["anu"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602981/hoshiyaar/sst/characters/Anu.png' },
  { key: 'sst13_anus_maa', name: "Anu's Maa", match: ["anu's maa", "anus maa"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602981/hoshiyaar/sst/characters/Anus_Maa.png' },
  { key: 'sst13_kabir', name: "Kabir", match: ["kabir"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602983/hoshiyaar/sst/characters/Kabir.png' },
  { key: 'sst13_geeta_aunty', name: "Geeta Aunty", match: ["geeta aunty"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602982/hoshiyaar/sst/characters/Geeta_Aunty.png' },
  { key: 'sst13_dadaji', name: "Dadaji", match: ["dadaji"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602982/hoshiyaar/sst/characters/Dadaji.png' },
  { key: 'sst13_rohan', name: "Rohan", match: ["rohan"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602983/hoshiyaar/sst/characters/Rohan.png' },
  { key: 'sst13_kavya', name: "Kavya", match: ["kavya"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602983/hoshiyaar/sst/characters/Kavya.png' },
  { key: 'sst13_chachi', name: "Chachi", match: ["chachi"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602981/hoshiyaar/sst/characters/Chachi.png' },
  { key: 'sst13_chacha', name: "Chacha", match: ["chacha"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602981/hoshiyaar/sst/characters/Chacha.png' },
  { key: 'sst13_sahil', name: "Sahil", match: ["sahil"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602984/hoshiyaar/sst/characters/Sahil.png' },
  { key: 'sst13_rajesh_uncle', name: "Rajesh uncle", match: ["rajesh uncle"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602983/hoshiyaar/sst/characters/Rajesh_uncle.png' },
  { key: 'sst13_harpreet_ji', name: "Harpreet ji", match: ["harpreet ji"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602982/hoshiyaar/sst/characters/Harpreet_ji.png' },
  { key: 'sst13_farmer', name: "Farmer", match: ["farmer"], exact: true, kit: 'g6-sst-ch13', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797602982/hoshiyaar/sst/characters/Farmer.png' },
  // Social Science Class 6, Chapter 14 (Economic Activities Around Us)
  { key: 'sst14_nanu', name: "Nanu", match: ["nanu"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603422/hoshiyaar/sst/characters/Nanu.webp' },
  { key: 'sst14_kanji_kaka', name: "Kanji kaka", match: ["kanji kaka"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603421/hoshiyaar/sst/characters/Kanji_kaka.webp' },
  { key: 'sst14_rafiq_chacha', name: "Rafiq chacha", match: ["rafiq chacha"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603422/hoshiyaar/sst/characters/Rafiq_chacha.webp' },
  { key: 'sst14_rosy_aunty', name: "Rosy aunty", match: ["rosy aunty"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603422/hoshiyaar/sst/characters/Rosy_aunty.webp' },
  { key: 'sst14_murugan_uncle', name: "Murugan uncle", match: ["murugan uncle"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603422/hoshiyaar/sst/characters/Murugan_uncle.webp' },
  { key: 'sst14_farida_didi', name: "Farida didi", match: ["farida didi"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603421/hoshiyaar/sst/characters/Farida_didi.webp' },
  { key: 'sst14_jasuben', name: "Jasuben", match: ["jasuben"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603421/hoshiyaar/sst/characters/Jasuben.webp' },
  { key: 'sst14_gopal_bhai', name: "Gopal bhai", match: ["gopal bhai"], exact: true, kit: 'g6-sst-ch14', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603420/hoshiyaar/sst/characters/Gopal_bhai.webp' },
  // Social Science Class 6, Chapter 3 (Landforms and Life)
  { key: 'sst3_dadi', name: "Dadi", match: ["dadi"], exact: true, kit: 'g6-sst-ch3-full', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603723/hoshiyaar/sst/characters/Dadi.webp' },
  { key: 'sst3_deepa', name: "Deepa", match: ["deepa"], exact: true, kit: 'g6-sst-ch3-full', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603723/hoshiyaar/sst/characters/Deepa.webp' },
  { key: 'sst3_rukma', name: "Rukma", match: ["rukma"], exact: true, kit: 'g6-sst-ch3-full', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603723/hoshiyaar/sst/characters/Rukma.webp' },
  { key: 'sst3_salma_chachi', name: "Salma chachi", match: ["salma chachi"], exact: true, kit: 'g6-sst-ch3-full', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603723/hoshiyaar/sst/characters/Salma_chachi.webp' },
  // Social Science Class 6, Chapter 8 (Unity in Diversity)
  { key: 'sst8_amma', name: "Amma", match: ["amma"], exact: true, kit: 'g6-sst-ch8-full', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603835/hoshiyaar/sst/characters/Amma.webp' },
  { key: 'sst8_tc_uncle', name: "TC uncle", match: ["tc uncle"], exact: true, kit: 'g6-sst-ch8-full', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603835/hoshiyaar/sst/characters/TC_uncle.webp' },
  { key: 'sst8_montu', name: "Montu", match: ["montu"], exact: true, kit: 'g6-sst-ch8-full', image: 'https://res.cloudinary.com/fpifkjbq/image/upload/f_auto,q_auto,w_300/v1797603835/hoshiyaar/sst/characters/Montu.webp' },
  { key: 'myra', name: 'Myra', match: ['myra'], image: 'https://res.cloudinary.com/imq5966f/image/upload/v1791543787/img-to-link/ayqvapvovlppgkniud7k.webp' },
  { key: 'ruhaan', name: 'Ruhaan', match: ['ruhaa', 'ruhan'], image: 'https://res.cloudinary.com/imq5966f/image/upload/v1791543788/img-to-link/cgel5nvus6jbhxlbghhu.webp' },
  { key: 'babloo', name: 'Babloo', match: ['babloo'], image: 'https://res.cloudinary.com/imq5966f/image/upload/v1791543789/img-to-link/rqwxrpdymyzbhqd74eiy.webp' },
  { key: 'chinki', name: 'Chinki Didi', match: ['chinki', 'didi'], image: 'https://res.cloudinary.com/imq5966f/image/upload/c_crop,x_25,y_135,w_310,h_310/c_scale,w_300,h_300/v1792740022/img-to-link/bhpngalg3micbma3fjqc.webp' },
  { key: 'hoshi', name: 'Hoshi', match: ['hoshi'], image: 'https://res.cloudinary.com/imq5966f/image/upload/v1791543786/img-to-link/rtyoddo8fjqspbtngsri.webp' },
  // The old Dadi picture link (img-to-link/dee69e93.png) no longer exists; upload one from Admin
  { key: 'dadi', name: 'Dadi', match: ['dadi', 'nani', 'grandma', 'grandmother'], image: placeholder('Dadi') },
  { key: 'farmer_lakshmi', name: 'Farmer Lakshmi', match: ['lakshmi', 'farmer'], image: placeholder('Lakshmi') },
  { key: 'captain_anjali', name: 'Captain Anjali', match: ['anjali', 'captain'], image: placeholder('CaptainAnjali') },
  { key: 'narrator', name: 'Narrator', match: ['narrator'], image: placeholder('Narrator') },
  { key: 'dr_kavita', name: 'Dr Kavita', match: ['kavita', 'doctor', 'priya'], image: placeholder('DrKavita') },
  { key: 'kabir', name: 'Kabir', match: ['kabir'], image: placeholder('Kabir') },
  { key: 'arpit_sir', name: 'Arpit Sir (teacher)', match: ['arpit', 'sharma', 'sir', 'teacher', 'board'], image: ARPIT_SIR_IMG },
  { key: 'aarav', name: 'Aarav', match: ['aarav'], image: placeholder('Aarav') },
  { key: 'leo', name: 'Leo', match: ['leo'], image: placeholder('Leo') },
  { key: 'sam', name: 'Sam', match: ['sam'], image: placeholder('Sam') },
  { key: 'ananya', name: 'Ananya', match: ['ananya'], image: placeholder('Ananya') },
  { key: 'sara', name: 'Sara', match: ['sara'], image: placeholder('Sara') },
  { key: 'tara', name: 'Tara', match: ['tara'], image: placeholder('Tara') },
  { key: 'zoe', name: 'Zoe', match: ['zoe'], image: placeholder('Zoe') },
];

const BY_KEY = Object.fromEntries(CHARACTERS.map((c) => [c.key, c]));
const CACHE_KEY = 'hoshiyaar_character_images_v1';

// Admin replacements; the last saved copy is reused so pictures show before the request returns
let overrides = (() => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (_) { return {}; }
})();
let loadPromise = null;
const listeners = new Set();

/**
 * Key for a speaker who gets their own picture from Admin → Character Images (characters added by
 * new chapters). It is checked before the keyword matching below, so e.g. "Sharma Uncle" can have
 * a picture of his own instead of matching Arpit Sir on "sharma".
 */
export const speakerKey = (speaker = '') => {
  const slug = String(speaker || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return slug ? `speaker_${slug}` : '';
};

/**
 * True when a speaker name is covered by one of the characters above by their own name (its first
 * match word), not only by a shared word such as "sir" or "sharma". Other speakers get a card of
 * their own in the admin.
 */
export const isNamedCharacter = (speaker = '') => {
  const s = String(speaker || '').toLowerCase().trim();
  const c = findCharacter(s);
  return Boolean(c && s.includes(c.match[0]));
};

export const findCharacter = (speaker = '', kit = '') => {
  const s = String(speaker || '').toLowerCase().trim();
  if (!s) return null;
  // SST chapter characters belong to one chapter's drawing kit and match only their full name there, so the SST
  // "Dadi" or "Anu" never replaces the Science and Gita Dadi, or catches "Dr Parmanu"
  if (kit) {
    const own = CHARACTERS.find((c) => c.kit === kit && c.match.includes(s));
    if (own) return own;
  }
  return CHARACTERS.find((c) => !c.kit && c.match.some((m) => s.includes(m))) || null;
};

export const getCharacterImageByKey = (key) => overrides[key] || BY_KEY[key]?.image || ARPIT_SIR_IMG;

/** Picture for a speaker name; unknown speakers get the fallback character's picture. */
export const getCharacterImage = (speaker, fallbackKey = 'arpit_sir', kit = '') => {
  const character = findCharacter(speaker, kit);
  // an SST chapter's own character is not replaced by a picture saved for the same name elsewhere
  const own = !character?.kit && overrides[speakerKey(speaker)];
  if (own) return own;
  return getCharacterImageByKey(character ? character.key : fallbackKey);
};

export const getCharacterOverrides = () => ({ ...overrides });

/** Apply new replacements (after an admin save) and redraw every screen using pictures. */
export const setCharacterOverrides = (next) => {
  overrides = { ...(next || {}) };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(overrides)); } catch (_) { }
  listeners.forEach((fn) => fn());
};

// The app can stay open in the background for days, so the admin's pictures are fetched again when a lesson
// screen opens or the app comes back to the front, at most every 2 minutes (they used to load once per session,
// so a picture changed in the admin only showed after the app was fully closed)
const REFRESH_AFTER_MS = 2 * 60 * 1000;
let loadedAt = 0;

export const loadCharacterImages = ({ force = false } = {}) => {
  if (loadPromise && !force && Date.now() - loadedAt < REFRESH_AFTER_MS) return loadPromise;
  loadedAt = Date.now();
  loadPromise = curriculumService.getSetting(SETTING_KEY)
    .then((resp) => {
      const value = resp?.data?.value;
      if (value && typeof value === 'object') setCharacterOverrides(value);
      return getCharacterOverrides();
    })
    .catch(() => {
      loadedAt = 0; // try again next time instead of waiting out the 2 minutes
      return getCharacterOverrides();
    });
  return loadPromise;
};

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && listeners.size > 0) loadCharacterImages();
  });
}

/** Loads the admin's pictures (refreshing stale ones) and re-renders the calling component when they change. */
export const useCharacterImages = () => {
  const [, setVersion] = useState(0);
  useEffect(() => {
    const rerender = () => setVersion((v) => v + 1);
    listeners.add(rerender);
    loadCharacterImages();
    return () => listeners.delete(rerender);
  }, []);
};
