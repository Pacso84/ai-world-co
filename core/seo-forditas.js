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
import { keresoFej, SEO_HUES_BE } from './seo-kapuk.js';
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

/**
 * A hu/es lap keresőfeje (build + kimenet-őr UGYANEZT hívja): a szótár érvényes (cím, leírás) párja,
 * különben null (→ a lap a mostani fejet kapja). null, ha a kapcsoló KI, nincs angol keresőfej (a cikk
 * azóta átíródott / nem fedezett), nincs nyelvi cikkfordítás (angol tartalék-lap), vagy a nyelv angol.
 */
export function keresoForditott({ enKereso, enSeo, slug, nyelv, szotar, vanForditas, be = SEO_HUES_BE } = {}) {
  if (!be || !enKereso || !vanForditas || !nyelv || nyelv === 'en') return null;
  return ervenyesBejegyzes(szotar, slug, nyelv, enSeo);
}

// ===================================================================
// 2. FELADAT — jelöltek, csomag-fordítás, mellékkör (az `ask`-ot a hívó adja: nincs importált AI-hívás)
// ===================================================================

/** Futásonként legfeljebb ennyi (cikk, nyelv) pár; csomag = 1 nyelv × CSOMAG cikk; egyszerre PARHUZAM hívás. */
export const MAX_PAR = 150;
export const CSOMAG = 10;
export const PARHUZAM = 3;
/** A mellékkör saját időkerete, és a hívó határidejéből levont tartalék: új csomag csak ha belefér. */
export const KOR_MS = 180000;
export const TARTALEK_MS = 90000;

const NYELV_NEV = { hu: 'Hungarian', es: 'Spanish' };

/**
 * Mely (cikk, nyelv) párokra kell fordítás: él az ANGOL keresőfej (a mostani szövegen), megvan a nyelvi
 * cikkfordítás, nincs érvényes szótár-bejegyzés, és nincs bukás-bejegyzés ugyanarra az ujjlenyomatra.
 * Sorrend: legolvasottabb elöl (forgalom30), egyenlőnél a frissebb; egy cikk nyelvei egymás után.
 */
export function jeloltek({ cikkek = [], forditasok, szotar = {}, bukott = {}, forgalom = new Map(), nyelvek = ['hu', 'es'], be = true } = {}) {
  const ido = c => { const p = Date.parse(c.meta?.published_at || ''); return Number.isFinite(p) ? p : 0; };
  const lat = c => Number(forgalom?.get?.(c.meta?.slug)) || 0;
  const rendezett = [...cikkek].sort((a, b) => lat(b) - lat(a) || ido(b) - ido(a));
  const lattuk = new Set();
  const ki = [];
  for (const c of rendezett) {
    const slug = c.meta?.slug;
    if (!slug || lattuk.has(slug)) continue;
    const fej = keresoFej(c.meta, { lang: 'en', cikkMd: c.cikkMd, be });
    if (!fej) continue;
    lattuk.add(slug);
    const ujj = ujjlenyomat(fej.cim, fej.leiras);
    const tr = (typeof forditasok === 'function' ? forditasok(c.file) : null) || {};
    for (const nyelv of nyelvek) {
      if (typeof tr[nyelv] !== 'string' || !tr[nyelv].trim()) continue;
      if (ervenyesBejegyzes(szotar, slug, nyelv, c.meta.seo)) continue;
      if (bukott?.[`${slug}|${nyelv}`] === ujj) continue;
      ki.push({ slug, nyelv, enCim: fej.cim, enLeiras: fej.leiras, ujj });
    }
  }
  return ki;
}

/** Az AI-nak szóló csomag-utasítás (angol): 1 nyelv, tetszőleges számú tétel, válasz = JSON-tömb. */
export function csomagPrompt(tetelek, nyelv) {
  const nev = NYELV_NEV[nyelv] || NYELV_NEV.es;
  const be = JSON.stringify((tetelek || []).map((t, i) => ({ i: i + 1, title: t.enCim, description: t.enLeiras })));
  const hang = nyelv === 'hu'
    ? 'Address the reader informally and directly (use the informal "te" form, e.g. "találod", "töröld").'
    : 'Address the reader with the informal "tú" form (e.g. "encuentras", "borra").';
  const nevek = nyelv === 'hu'
    ? 'Keep brand and product names (ChatGPT, Gemini, Claude, Google Meet, ...) exactly as written; normal Hungarian suffixes may be attached ("a Geminiben", "Claude-dal", "a Canvával").'
    : 'Keep brand and product names (ChatGPT, Gemini, Claude, Google Meet, ...) exactly as written, with no translation, declension or alteration.';
  return [
    `You write search-result snippets for a website that explains everyday AI tools. Below are English page titles and meta descriptions. For each item write the ${nev} title and meta description that a ${nev}-speaking person would expect to see in a search result for that page.`,
    '',
    'Rules:',
    `- Write natural ${nev}, not a word-for-word translation. The source is American English; adapt the phrasing so it sounds like it was written in ${nev} in the first place. No English sentences may remain.`,
    `- Title: ${HUES_CIM_MIN} to ${HUES_CIM_MAX} characters. Description: ${HUES_LEIRAS_MIN} to ${HUES_LEIRAS_MAX} characters. Count the characters; stay inside both ranges.`,
    `- ${nevek}`,
    '- Never mention a price, a currency amount or a number of credits. Never use comparative or superlative claims (best, better than, vs, alternative, comparison and their equivalents). Never use an exclamation mark ("!") or clickbait wording.',
    `- ${hang}`,
    '- Promise only what the source description promises; do not add facts.',
    '',
    'Answer with ONLY a JSON array, no other text, one object per item, using the same "i" numbers: [{"i":1,"title":"…","description":"…"}]',
    '',
    'Items:',
    be
  ].join('\n');
}

/** Egy szövegből az összes beolvasható JSON-tömb (kódblokkon / körítő szövegen át is). */
function tombJeloltek(text) {
  const s = String(text ?? '');
  const jel = [];
  const proba = txt => {
    try { const v = JSON.parse(txt); if (Array.isArray(v)) jel.push(v); } catch { /* nem JSON */ }
  };
  proba(s.trim());
  for (const m of s.matchAll(/```[a-zA-Z]*\s*([\s\S]*?)```/g)) proba(m[1].trim());
  // zárójel-párosítás, a JSON-szövegeken belüli [ ] figyelmen kívül hagyásával
  for (let kezd = s.indexOf('['); kezd !== -1; kezd = s.indexOf('[', kezd + 1)) {
    let mely = 0, szovegben = false;
    for (let j = kezd; j < s.length; j++) {
      const ch = s[j];
      if (szovegben) { if (ch === '\\') j++; else if (ch === '"') szovegben = false; continue; }
      if (ch === '"') szovegben = true;
      else if (ch === '[') mely++;
      else if (ch === ']' && --mely === 0) { proba(s.slice(kezd, j + 1)); break; }
    }
    if (jel.length) break;
  }
  return jel;
}

/**
 * A csomag-válasz: n hosszú tömb, a helyén { cim, leiras } vagy null (hiányzó / ismeretlen / duplikált `i`,
 * hiányzó vagy üres mező). null = egyáltalán nincs értelmezhető JSON-tömb.
 */
export function csomagValasz(text, n) {
  const tombok = tombJeloltek(text);
  const tomb = tombok.find(a => a.some(x => x && typeof x === 'object')) || tombok[0];
  if (!tomb) return null;
  const sorszam = x => {
    const i = typeof x?.i === 'string' && /^\s*\d+\s*$/.test(x.i) ? Number(x.i) : x?.i;
    return Number.isInteger(i) && i >= 1 && i <= n ? i : null;
  };
  const db = new Map();
  for (const x of tomb) { const i = sorszam(x); if (i) db.set(i, (db.get(i) || 0) + 1); }
  const ki = Array(n).fill(null);
  for (const x of tomb) {
    const i = sorszam(x);
    if (!i || db.get(i) !== 1) continue;   // duplikált i: nem tudni, melyik a jó → kimarad
    if (typeof x.title !== 'string' || typeof x.description !== 'string') continue;
    const cim = x.title.trim(), leiras = x.description.trim();
    if (cim && leiras) ki[i - 1] = { cim, leiras };
  }
  return ki;
}

const tokenKeret = db => 1500 + 250 * db;
const biztonsagos = (fn, szoveg) => { try { const r = fn(szoveg); return typeof r === 'string' ? r : szoveg; } catch { return szoveg; } };

/**
 * A mellékkör: a jelöltekből csomagonként hu/es keresőcímet fordít az injektált `ask`-kal.
 * Soha nem dob egy rossz csomag miatt: kivétel / olvashatatlan válasz → hiba++ (az elemek NEM bukottak).
 * @returns {{ szotar: object, orszem: object, koltseg: number }} szotar = új másolat; koltseg = EZ a futás költsége
 */
export async function seoForditasKor({ jeloltLista = [], szotar = {}, orszemElozo = {}, ask, huJavito = s => s, most = () => Date.now(), hatarido = Infinity, max = MAX_PAR } = {}) {
  const start = most();
  const lista = jeloltLista.slice(0, max);
  const nevek = eszkozNevek();
  const ki = { ...szotar };
  const ujBukott = {};
  let kesz = 0, visszatartva = 0, hiba = 0, koltseg = 0;

  const csomagok = [];
  for (const nyelv of [...new Set(lista.map(x => x.nyelv))]) {
    const sajat = lista.map((tetel, hely) => ({ tetel, hely })).filter(x => x.tetel.nyelv === nyelv);
    for (let i = 0; i < sajat.length; i += CSOMAG) {
      const resz = sajat.slice(i, i + CSOMAG);
      csomagok.push({ nyelv, hely: resz[0].hely, tetelek: resz.map(x => x.tetel) });
    }
  }
  csomagok.sort((a, b) => a.hely - b.hely);   // a forgalmi sorrend a csomagoknál is érvényes

  const hivas = async (prompt, db) => {
    const r = await ask(prompt, { maxTokens: tokenKeret(db) });
    koltseg += Number(r?.costUsd) || 0;
    return r?.text;
  };
  const kapuk = (p, nyelv, tetel) => seoForditasKapuk({ cim: p.cim, leiras: p.leiras, enCim: tetel.enCim, enLeiras: tetel.enLeiras, nyelv, nevek });
  const javit = (p, nyelv) => nyelv === 'hu' ? { cim: biztonsagos(huJavito, p.cim), leiras: biztonsagos(huJavito, p.leiras) } : p;

  async function elem(tetel, nyelv, pare) {
    let p = javit(pare, nyelv);
    let hibak = kapuk(p, nyelv, tetel);
    if (hibak.length) {
      // 1 egyedi újrapróba: egy elemű csomag + a kapuk szövege.
      // Minden újrapróba ELŐTT idő-ellenőrzés: lejárt keretnél nincs új hívás, az elem se bukott, se hiba
      // (a következő futásban újra sorra kerül, most a `maradt`-ban marad).
      if (!lehet()) return;
      try {
        const text = await hivas(`${csomagPrompt([tetel], nyelv)}\n\nPrevious attempt was rejected: ${hibak.join('; ')}`, 1);
        const v = csomagValasz(text, 1);
        if (!v || !v[0]) { hiba++; return; }
        p = javit(v[0], nyelv);
        hibak = kapuk(p, nyelv, tetel);
      } catch { hiba++; return; }
    }
    if (!hibak.length) {
      ki[tetel.slug] = { ...ki[tetel.slug], [nyelv]: { cim: p.cim, leiras: p.leiras, ujj: tetel.ujj, at: new Date(most()).toISOString() } };
      kesz++;
    } else {
      ujBukott[`${tetel.slug}|${nyelv}`] = tetel.ujj;
      visszatartva++;
    }
  }

  async function csomagFeldolgoz(cs) {
    const text = await hivas(csomagPrompt(cs.tetelek, cs.nyelv), cs.tetelek.length);
    const valasz = csomagValasz(text, cs.tetelek.length);
    if (!valasz || valasz.every(v => v === null)) { hiba++; return; }   // olvashatatlan → hiba, nem bukás
    for (let i = 0; i < valasz.length; i++) if (valasz[i]) await elem(cs.tetelek[i], cs.nyelv, valasz[i]);
  }

  const lehet = () => most() < Math.min(hatarido - TARTALEK_MS, start + KOR_MS);
  let kov = 0;
  const dolgozo = async () => {
    while (kov < csomagok.length && lehet()) {
      const cs = csomagok[kov++];
      try { await csomagFeldolgoz(cs); } catch { hiba++; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARHUZAM, csomagok.length) }, dolgozo));

  const mostMs = most();
  const nap = new Date(mostMs).toISOString().slice(0, 10);
  const { kikapcsolva, kimaradt, ...elozo } = orszemElozo || {};   // a régi „kikapcsolva/kimaradt” jelzés nem öröklődik
  const osszeg = (kulcs, uj) => (elozo.nap === nap ? Number(elozo[kulcs]) || 0 : 0) + uj;
  const kerek = x => Math.round(x * 1e6) / 1e6;
  const orszem = {
    ...elozo,
    at: new Date(mostMs).toISOString(),
    nap,
    kesz: osszeg('kesz', kesz),
    visszatartva: osszeg('visszatartva', visszatartva),
    hiba: osszeg('hiba', hiba),
    maradt: jeloltLista.length - kesz - visszatartva,
    koltseg: kerek(osszeg('koltseg', koltseg)),
    bukott: { ...(elozo.bukott || {}), ...ujBukott }
  };
  return { szotar: ki, orszem, koltseg: kerek(koltseg) };
}

export default { HUES_CIM_MIN, HUES_CIM_MAX, HUES_LEIRAS_MIN, HUES_LEIRAS_MAX, SZOTAR_UT, ujjlenyomat, markaHianyzik, seoForditasKapuk, ervenyesBejegyzes, szotarBetolt, keresoForditott,
  MAX_PAR, CSOMAG, PARHUZAM, KOR_MS, TARTALEK_MS, jeloltek, csomagPrompt, csomagValasz, seoForditasKor };
