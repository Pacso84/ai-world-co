// ===================================================================
// SEO 3. RÉSZ — magyar és spanyol keresőcím + meta-leírás (2026-11-29)
// Spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md (0.3)
// Terv: docs/superpowers/plans/2026-11-29-seo-hu-es.md (1. feladat)
// ===================================================================
// MIÉRT: az angol lapok keresőcíme (2. rész) él, de a hu/es lapok <title>-je és
// meta-leírása még a régi. Ez a modul az EGY igazság arról, hogy egy lefordított
// (cím, leírás) pár kimehet-e, és hogy a szótár-bejegyzés még érvényes-e:
//   - ujjlenyomat(): az ANGOL páron alapul — ha az angol cím/leírás megváltozik,
//     a régi fordítás magától érvénytelen (a build nem használja, a cikk újra jelölt);
//   - seoForditasKapuk(): hossz, angolul maradás, ár, összehasonlítás (a lap NYELVÉN),
//     kattintásvadászat, márkanév, prompt-szivárgás;
//   - markaHianyzik(): a magyar ragozott névalak elfogadva (Geminiben, Claude-dal),
//     a spanyol szigorú szóhatáron áll;
//   - ervenyesBejegyzes() / szotarBetolt(): a content/seo-forditas.json olvasása.
// A kapcsoló (SEO_HUES_BE) a core/seo-kapuk.js-ben van, alapból KI.
// ===================================================================

import { createHash } from 'crypto';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { eszkozNevek } from './forras-tema.js';
import { vanAr } from './ar-tilalom.js';
import { titleLooksUntranslated, looksLikePromptLeak } from './translation-guard.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export const HUES_CIM_MIN = 25;
export const HUES_CIM_MAX = 60;
export const HUES_LEIRAS_MIN = 110;
export const HUES_LEIRAS_MAX = 160;

/** A szótár: { "<slug>": { hu: { cim, leiras, ujj, at }, es: {…} } } */
export const SZOTAR_UT = join(ROOT, 'content', 'seo-forditas.json');

/** Az angol (cím, leírás) pár ujjlenyomata: változik az angol → a fordítás érvénytelen. */
export function ujjlenyomat(enCim, enLeiras) {
  return createHash('sha1').update(`${enCim}\n${enLeiras}`).digest('hex').slice(0, 12);
}

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const BETU = 'a-záéíóöőúüű';

/** Szigorú szóhatár (kis-nagybetű érzéketlen, ékezetes betűkkel is). */
const szigoru = (szoveg, nev) => new RegExp('(^|[^\\p{L}\\p{N}])' + esc(nev) + '(?![\\p{L}\\p{N}])', 'iu').test(szoveg);

/** Magyar: ragozott alak is jó (Geminiben, Claude-dal, Canvával: Canva → Canvá-). */
function huAlak(cim, nev) {
  const m = nev.match(/^(.*)([aAeE])$/su);
  let minta;
  if (m) {
    const ekezetes = { a: 'á', e: 'é' }[m[2].toLowerCase()];
    minta = `${esc(m[1])}(?:${m[2]}-?[${BETU}]*|${ekezetes}-?[${BETU}]+)`;
  } else {
    minta = `${esc(nev)}-?[${BETU}]*`;
  }
  return new RegExp('(^|[^\\p{L}\\p{N}])' + minta + '(?![\\p{L}\\p{N}])', 'iu').test(cim);
}

/**
 * MÁRKANÉV-KAPU hu/es-re: az angol címben szereplő eszköznév a fordított címben is maradjon meg.
 * A hosszabb név fedi a benne lévő rövidebbet („GitHub Copilot” ⊃ „Copilot”), mint a markaKapu-ban.
 * @returns {string[]} a hiányzó nevek
 */
export function markaHianyzik(cim, enCim, nyelv, nevek = eszkozNevek()) {
  const c = String(cim || '');
  const angolban = (nevek || []).filter(n => n && n.length >= 3 && szigoru(String(enCim || ''), n));
  const fo = angolban.filter(n => !angolban.some(m => m !== n && m.length > n.length && szigoru(m, n)));
  return fo.filter(n => !(nyelv === 'hu' ? huAlak(c, n) : szigoru(c, n)));
}

// Összehasonlítás tilos — a lap saját nyelvén is (spec 0.3).
const OSSZEHASONLITAS = {
  hu: /(?<![\p{L}\p{N}])(legjobb\p{L}*|jobb,? mint|vs\.?(?![\p{L}\p{N}])|összehasonlít\p{L}*|alternatív\p{L}*)/iu,
  es: /(?<![\p{L}\p{N}])(mejor(es)?(?![\p{L}\p{N}])|vs\.?(?![\p{L}\p{N}])|comparad\p{L}*|comparaci(?:ón|ones)(?![\p{L}\p{N}])|alternativ\p{L}*)/iu
};
const KREDIT = /\d+\s*(credits?|kredit\w*|créditos?)/i;
// A vanAr() az angol árformákat ismeri (a magyar „20 dollárért” átcsúszik) — a „nincs ár” szabály a lap nyelvén is él.
// A pénznem-szó után szóhatár kell, és csak valódi ragok jöhetnek („10 európai”, „5 europeos” NEM ár).
const AR_HELYI = /(?<![\p{L}\p{N}])\d[\d.,\s]*\s*(?:(?:dollár|dollar|euró|euro|forint|dólar)(?:t|ért|ba|ra|nak|os|ok|ral|s|es)?|USD|Ft|dólares|\$|€)(?![\p{L}\p{N}])|[$€]\s*\d/iu;

/**
 * A lefordított keresőcím + -leírás kapui.
 * @returns {string[]} „KÓD: magyarázat” sorok; üres = mehet
 */
export function seoForditasKapuk({ cim, leiras, enCim, enLeiras, nyelv, nevek } = {}) {
  const hibak = [];
  const c = String(cim || '').trim(), l = String(leiras || '').trim();
  if (c.length < HUES_CIM_MIN || c.length > HUES_CIM_MAX) hibak.push(`CIM_HOSSZ: a cím ${c.length} karakter (${HUES_CIM_MIN}–${HUES_CIM_MAX} kell)`);
  if (l.length < HUES_LEIRAS_MIN || l.length > HUES_LEIRAS_MAX) hibak.push(`LEIRAS_HOSSZ: a leírás ${l.length} karakter (${HUES_LEIRAS_MIN}–${HUES_LEIRAS_MAX} kell)`);
  if (titleLooksUntranslated(enCim, c) || titleLooksUntranslated(enLeiras, l)) hibak.push('ANGOL: a cím vagy a leírás angolul maradt — fordítsd le');
  const mindketto = `${c}\n${l}`;
  if (vanAr(`title: ${c}\ndescription: ${l}`) || KREDIT.test(mindketto) || AR_HELYI.test(mindketto)) hibak.push('AR: árat vagy kreditszámot tartalmaz — árat nem közlünk');
  if ((OSSZEHASONLITAS[nyelv] || OSSZEHASONLITAS.es).test(mindketto)) hibak.push('OSSZEHASONLITAS: összehasonlító vagy felsőfokú szó — tilos');
  if (mindketto.includes('!')) hibak.push('KATTINTASVADASZ: felkiáltójel — nem használunk');
  const hiany = markaHianyzik(c, enCim, nyelv, nevek);
  if (hiany.length) hibak.push(`MARKANEV: az angol címben szereplő név kimaradt (${hiany.join(', ')}) — az olvasók erre keresnek, maradjon a címben`);
  if (looksLikePromptLeak(mindketto)) hibak.push('SZIVARGAS: a szöveg a feladat-utasítás szivárgására hasonlít');
  return hibak;
}

/** A szótár-bejegyzés, ha az ANGOL pár ujjlenyomata még egyezik; különben null (a build a mostanit használja). */
export function ervenyesBejegyzes(szotar, slug, nyelv, enSeo) {
  const b = szotar?.[slug]?.[nyelv];
  if (!b || !b.cim || !b.leiras || !enSeo) return null;
  if (b.ujj !== ujjlenyomat(enSeo.seo_title, enSeo.meta_description)) return null;
  return { cim: b.cim, leiras: b.leiras };
}

/** A szótár betöltése; hiányzó vagy rossz fájl → {}. */
export function szotarBetolt(ut = SZOTAR_UT) {
  try {
    const o = JSON.parse(readFileSync(ut, 'utf-8'));
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  } catch { return {}; }
}

export default { HUES_CIM_MIN, HUES_CIM_MAX, HUES_LEIRAS_MIN, HUES_LEIRAS_MAX, SZOTAR_UT, ujjlenyomat, markaHianyzik, seoForditasKapuk, ervenyesBejegyzes, szotarBetolt };
