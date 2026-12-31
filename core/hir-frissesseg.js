// 🕰️ RÉGI BEJEGYZÉS AZ RSS-BEN (2026-10-29, Telegram-riport: „ELAVULT forrásból írunk: Sony AI —
// a feed 120 napja néma, mégis 1 »friss« cikket írtunk belőle”). Az rss-scraper eddig csak azt nézte,
// LÁTTUK-E már a linket, azt nem, hogy MIKORI a bejegyzés: a Sony júniusi összefoglalója új linkként
// bukkant fel, és 10-21-én hírként ment ki. A sitemap-forrásoknak már volt korhatára
// (core/sitemap-feed.js, `max_age_days`, alapból 21 nap) — most az RSS is ugyanazt a szabályt kapja.
// Dátum nélküli vagy értelmezhetetlen dátumú bejegyzést NEM dobunk el (arról nem tudjuk, hogy régi).

export const ALAP_MAX_NAP = 21;   // egyezik a sitemap-forrásokéval

/** A bejegyzés dátuma ms-ban (pubDate / isoDate), vagy NaN, ha nincs vagy értelmezhetetlen. */
export function tetelDatum(item) {
  const nyers = item?.isoDate || item?.pubDate || item?.published || null;
  return nyers ? Date.parse(nyers) : NaN;
}

/** Túl régi-e a bejegyzés? `forras.max_age_days` felülírja az alapot. */
export function tulRegiTetel(item, { forras = {}, most = Date.now() } = {}) {
  const t = tetelDatum(item);
  if (!Number.isFinite(t)) return false;
  const maxNap = Number(forras.max_age_days) > 0 ? Number(forras.max_age_days) : ALAP_MAX_NAP;
  return most - t > maxNap * 864e5;
}

// 🕰️ RÉGI FORRÁSSZÖVEG (2026-12-31, átnézés): „Kimi's New AI Models” — a kimi.com/blog listaoldalán nincs dátum, így a
// 2025-ös k1.5 / Kimi-VL / Kimi-Researcher bejegyzés ÚJ hírként ment ki. A dátum a letöltött szövegben ott volt
// (2025.06.21 · June 20, 2025 · arXiv:2501.12599). Ha a szöveg LEGFRISSEBB dátuma is egy évnél régebbi → nem hír.
// Mérve a november óta megjelent híreken: egyedül a Kimi-cikk akadt fenn. Dátum nélküli szöveget nem dobunk el.
export const SZOVEG_MAX_NAP = 365;
const HO = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const HO_RE = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]{0,6}\\.?';

/** A szövegben szereplő legfrissebb teljes dátum ms-ban, vagy NaN. */
export function szovegLegfrissebb(szoveg) {
  const s = String(szoveg || ''), t = [];
  const be = (ev, ho, nap) => { if (ho >= 1 && ho <= 12 && nap >= 1 && nap <= 31) t.push(Date.UTC(ev, ho - 1, nap)); };
  const honap = x => HO.indexOf(x.slice(0, 3).toLowerCase()) + 1;
  for (const m of s.matchAll(new RegExp('\\b' + HO_RE + ' (\\d{1,2})(?:st|nd|rd|th)?,? (20\\d\\d)\\b', 'g'))) be(+m[3], honap(m[1]), +m[2]);
  for (const m of s.matchAll(new RegExp('\\b(\\d{1,2}) ' + HO_RE + ',? (20\\d\\d)\\b', 'g'))) be(+m[3], honap(m[2]), +m[1]);
  for (const m of s.matchAll(/\b(20\d\d)([-./])(\d{1,2})\2(\d{1,2})\b/g)) be(+m[1], +m[3], +m[4]);
  for (const m of s.matchAll(/\barXiv:(\d\d)(\d\d)\.\d{4,5}/gi)) be(2000 + +m[1], +m[2], 28);
  return t.length ? Math.max(...t) : NaN;
}

/** Régi-e a forrás a saját szövege szerint? */
export function regiForrasSzoveg(szoveg, { most = Date.now(), maxNap = SZOVEG_MAX_NAP } = {}) {
  const t = szovegLegfrissebb(szoveg);
  return Number.isFinite(t) && most - t > maxNap * 864e5;
}
