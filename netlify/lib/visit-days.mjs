// Per-day visit tallies for the morning digest (netlify/functions/visits-digest.mjs), in Netlify Blobs.
// Only the referring site, the country code and mobile/computer are kept: no IP, no city, no full URL.
import { getStore } from '@netlify/blobs';

export const daysStore = () => getStore({ name: 'visit-days', consistency: 'strong' });

const PARIS_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
export const parisDay = (date = new Date()) => PARIS_DAY.format(date); // YYYY-MM-DD

const BOTS = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|curl|wget|python|node-fetch|axios|go-http|java\//i;
const SOURCES = [
  [/linkedin|^lnkd\.in$/, 'LinkedIn'],
  [/(^|\.)google\.|^com\.google\./, 'Google'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)github\.com$/, 'GitHub'],
  [/(^|\.)(x|twitter)\.com$|^t\.co$/, 'X'],
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)facebook\.com$/, 'Facebook']
];
const MAX_KEYS = 30; // the referrer comes from the browser: bounds what forged ones can add to a day
const MAX_TRIES = 8;

export function source(ref) {
  const host = typeof ref === 'string' ? ref.trim().toLowerCase().replace(/^www\./, '') : '';
  if (!host || !/^[a-z0-9.-]{1,60}$/.test(host) || /(^|\.)ryazid\.fr$/.test(host)) return 'accès direct';
  return SOURCES.find(([re]) => re.test(host))?.[1] ?? host;
}

function bump(map, key) {
  const k = Object.hasOwn(map, key) || Object.keys(map).length < MAX_KEYS ? key : 'autres';
  map[k] = (Object.hasOwn(map, k) ? map[k] : 0) + 1;
}

// Same conditional write as the counter (visits.mjs): two visits at once never overwrite each other.
export async function recordVisit({ ref, userAgent = '', country }) {
  if (BOTS.test(userAgent)) return;
  const store = daysStore();
  const key = parisDay();
  for (let i = 0; i < MAX_TRIES; i++) {
    const entry = await store.getWithMetadata(key, { type: 'json', consistency: 'strong' });
    const day = entry?.data ?? { total: 0, sources: {}, countries: {}, devices: {} };
    day.total += 1;
    bump(day.sources, source(ref));
    bump(day.countries, /^[A-Z]{2}$/.test(country ?? '') ? country : '??');
    bump(day.devices, /Mobi|Android|iPhone|iPad/i.test(userAgent) ? 'mobile' : 'ordinateur');
    const opts = entry?.etag ? { onlyIfMatch: entry.etag } : entry ? {} : { onlyIfNew: true };
    const res = await store.setJSON(key, day, opts);
    if (res?.modified !== false) return;
    await new Promise(r => setTimeout(r, 20 + Math.random() * 60));
  }
}
