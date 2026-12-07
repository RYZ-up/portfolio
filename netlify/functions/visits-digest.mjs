// Morning digest: e-mails yesterday's visit tally (netlify/lib/visit-days.mjs) to Rayane through Resend.
// Runs at 07:00 UTC (8 h in Paris in winter, 9 h in summer); after a day without visits it sends nothing.
import { daysStore, parisDay } from '../lib/visit-days.mjs';

const TO = 'rayane.yazid.pro@gmail.com';
const COUNTRY = new Intl.DisplayNames(['fr'], { type: 'region' });
const DATE = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

const country = code => {
  try {
    return COUNTRY.of(code);
  } catch {
    return 'pays inconnu';
  }
};

const line = (map, label = k => k) => {
  const sorted = Object.entries(map).sort((a, b) => b[1] - a[1]);
  const rest = sorted.slice(6).reduce((sum, [, n]) => sum + n, 0);
  return [...sorted.slice(0, 6).map(([k, n]) => `${label(k)} ${n}`), ...(rest ? [`autres ${rest}`] : [])].join(' · ');
};

export function digest(day, dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const n = day.total;
  const s = n > 1 ? 's' : '';
  return {
    subject: `Portfolio · ${n} visite${s} hier`,
    text:
      `Hier (${DATE.format(Date.UTC(y, m - 1, d))}) : ${n} visite${s}, robots exclus.\n\n` +
      `Sources : ${line(day.sources)}\nPays : ${line(day.countries, country)}\nAppareils : ${line(day.devices)}\n`
  };
}

export const yesterday = (now = new Date()) => {
  const t = new Date(`${parisDay(now)}T12:00:00Z`);
  t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
};

export default async () => {
  const key = yesterday();
  const day = await daysStore().get(key, { type: 'json' });
  if (!day?.total) return;
  const apiKey = process.env.RESEND_API_KEY || process.env.resend_api_key;
  if (!apiKey) return console.error('visits-digest: no Resend key');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: 'Portfolio <onboarding@resend.dev>', to: TO, ...digest(day, key) })
  });
  if (!res.ok) console.error('visits-digest: send failed', res.status);
};

export const config = { schedule: '0 7 * * *' };
