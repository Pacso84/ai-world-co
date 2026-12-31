// ===================================================================
// ELAVULT „HAMAROSAN” (2026-12-29, user: „kellenek szabályok is, hogy ne forduljanak elő még egyszer!”)
//
// MI TÖRTÉNT: a Skydive-cikk szerint „a Windows-változat hamarosan jön” (12-18 óta kint van), az Alexa-hír szerint az
// üzenetküldés „csak meghívóval” megy (11-13 óta mindenkinek), a Samsung-szemüveg „december 10-ig nem kapható” (12-29-én).
// Megjelenéskor mind igaz volt, és a tényellenőrző a hírt EGYSZER nézi át → a múló állítás örökre kint maradt.
// Most: az ilyen hír UJRA_NAP naponta (lejárt dátumnál azonnal) visszakerül az ellenőrző sor ELEJÉRE, futásonként
// legfeljebb EGY, és a forrást FRISSEN tölti le, nem a megíráskori tárolt szöveget kapja.
// ===================================================================
import { utmutatoE } from './guide-kind.js';

export const UJRA_NAP = 21;
export const UJRA_NAP_CIM = 4;       // 12-31: ha a CÍM mondja, hogy „jön” (Kling 4.5: 12-15-én írtuk, közben megjelent), az az egész hírt elavulttá teszi
export const UJRA_MAX_KOR = 200;      // ennél régebbi hírt már nem forgatunk
const NAP = 86400e3;
const HONAP = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DATUM = String.raw`(${HONAP.join('|')}|(?:jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\b\.?)\s+(\d{1,2})(?!\d)(?:st|nd|rd|th)?(?:,?\s+(20\d\d))?`;
const JOVO = /\b(?:will|goes on sale|go on sale|set for release|until|is coming|are coming|arrives?|launch(?:es)?|releases? (?:is )?set|scheduled|starts?|from (?=[a-z]{3,9}\.? \d)|pre-?orders? (?:are|is) open)\b/i;
const HAMAROSAN = /\b(?:coming soon|coming weeks|coming months|by invitation only|invitation-only|not (?:yet )?available|not available yet|will (?:arrive|launch|roll out|be available|be released)|is coming (?:to|later)|pre-?orders? (?:are|is) open|later this (?:month|year)|(?:has not|hasn['’]t) (?:given|announced|shared|set) an? (?:\w+ )?(?:launch|release) date|once the (?:model|tool|app|feature) (?:opens|launches|goes live))\b/i;

const mondatok = md => String(md || '').replace(/^﻿?---[\s\S]*?\n---/, '').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);

/** Jövő időben emlegetett, de már elmúlt dátumú mondatok. Az évszám nélküli dátum a megjelenéshez legközelebbi jövő. */
export function lejartDatumok(markdown, megjelent, now = Date.now()) {
  const p = Date.parse(megjelent || '');
  if (!Number.isFinite(p)) return [];
  return mondatok(markdown).filter(s => {
    if (!JOVO.test(s)) return false;
    return [...s.matchAll(new RegExp(DATUM, 'gi'))].some(m => {
      const ev = Number(m[3]) || new Date(p).getUTCFullYear(), h = HONAP.findIndex(x => x.startsWith(m[1].toLowerCase().slice(0, 3)));   // 12-31: „Nov 2, 2026” is
      let d = Date.UTC(ev, h, Number(m[2]));
      if (!m[3] && d < p - 60 * NAP) d = Date.UTC(ev + 1, h, Number(m[2]));
      return d > p && d < now - NAP;   // a megjelenéskor még jövő volt, mára elmúlt
    });
  });
}

/** A múló („hamarosan”, „csak meghívóval”) állítások. */
export const muloMondatok = markdown => mondatok(markdown).filter(s => HAMAROSAN.test(s));

/** Újra kell-e nézni? → 'lejart' | 'mulo' | null. Az utolsó próbától (siker VAGY kihagyás) számol, ezért nem ragad be a sor elejére. */
export function ujraNezendo(cikk, now = Date.now()) {
  const m = cikk?._meta || {}, p = Date.parse(m.published_at || '');
  if (utmutatoE('', cikk) || !Number.isFinite(p) || now - p > UJRA_MAX_KOR * NAP) return null;
  const proba = Math.max(...[m.fact_verified_at, m.fact_checked_at, m.fact_check_skip_at, m.idoszeru_at].map(x => Date.parse(x || '') || 0), p);
  const md = cikk.article_markdown;
  if (now - proba > 2 * NAP && lejartDatumok(md, m.published_at, now).length
    && now - (Date.parse(m.idoszeru_at || '') || 0) > UJRA_NAP * NAP) return 'lejart';
  const cim = (String(md || '').match(/^title:\s*(.*)$/m) || [])[1] || '';
  return now - proba > (muloMondatok(cim).length ? UJRA_NAP_CIM : UJRA_NAP) * NAP && muloMondatok(md).length ? 'mulo' : null;
}

/** Az ellenőrzőnek szóló kiegészítés: a mai dátum és a kérdéses mondatok. */
export function idoszeruUtasitas(cikk, now = Date.now()) {
  const s = [...new Set([...lejartDatumok(cikk?.article_markdown, cikk?._meta?.published_at, now), ...muloMondatok(cikk?.article_markdown)])].slice(0, 6);
  if (!s.length) return '';
  return `\n\nTODAY IS ${new Date(now).toISOString().slice(0, 10)}. The source text above was downloaded just now and may have been updated since the article was written. `
    + `These sentences were true for a limited time:\n${s.map(x => '- ' + x.slice(0, 240)).join('\n')}\n`
    + 'If the source now says the thing is available (or gives newer terms), correct the sentence to match the source, everywhere it appears (title, subtitle, summary, steps, wrap-up). If a stated date has passed and the source gives nothing newer, '
    + 'rewrite the sentence in the past tense with that same date ("Samsung set December 10 as the release date"). Never claim it launched unless the source says so.';
}
