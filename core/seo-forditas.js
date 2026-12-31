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
// A kapcsoló (SEO_HUES_BE) a core/seo-kapuk.js-ben van — BE 2026-11-30 óta (user-jóváhagyás).
// ===================================================================

import { createHash } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { eszkozNevek } from './forras-tema.js';
import { keresoFej, SEO_HUES_BE } from './seo-kapuk.js';
import { vanAr } from './ar-tilalom.js';
import { rosszSzopar } from './fordito-szoparok.js';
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
 * HONOSÍTOTT TERMÉKNEVEK (12-30): ahol maga a gyártó fordítja le a nevet, ott a helyi név a helyes — az olvasó is arra keres
 * (support.google.com/photos/answer/6128850 hu/es változata: „Google Fotók”, „Google Fotos”).
 */
const HONOSITOTT = {
  hu: { 'Google Photos': 'Google Fotók' },
  es: { 'Google Photos': 'Google Fotos' }
};

/**
 * MÁRKANÉV-KAPU hu/es-re: az angol címben szereplő eszköznév a fordított címben is maradjon meg.
 * A hosszabb név fedi a benne lévő rövidebbet („GitHub Copilot” ⊃ „Copilot”), mint a markaKapu-ban.
 * @returns {string[]} a hiányzó nevek
 */
export function markaHianyzik(cim, enCim, nyelv, nevek = eszkozNevek()) {
  const c = String(cim || '');
  const angolban = (nevek || []).filter(n => n && n.length >= 3 && szigoru(String(enCim || ''), n));
  const fo = angolban.filter(n => !angolban.some(m => m !== n && m.length > n.length && szigoru(m, n)));
  const megvan = n => (nyelv === 'hu' ? huAlak(c, n) : szigoru(c, n));
  return fo.filter(n => !megvan(n) && !(HONOSITOTT[nyelv]?.[n] && megvan(HONOSITOTT[nyelv][n])));
}

// Összehasonlítás tilos — a lap saját nyelvén is (spec 0.3).
const OSSZEHASONLITAS = {
  hu: /(?<![\p{L}\p{N}])(legjobb\p{L}*|jobb,? mint|vs(?!\s+code(?![\p{L}\p{N}]))\.?(?![\p{L}\p{N}])|versus(?![\p{L}\p{N}])|kontra(?![\p{L}\p{N}])|top \d+|összehasonlít\p{L}*|alternatív\p{L}*)|#\s?1(?!\d)/iu,
  // A „compara/comparar” ige szabad (feladat: „hasonlítsd össze a két változatot” — az angol kapu is csak a compared/comparison-t tiltja).
  // A „frente a” csak két NÉV között összehasonlítás („Gemini frente a ChatGPT”); „frente a tu currículum” = „a CV-ddel szemben”, nem az.
  // (A névfeltétel kis/nagybetű-érzékeny, ezért külön regex — a többi szó i-flaggel.)
  es: (() => {
    const szavak = /(?<![\p{L}\p{N}])(mejor(es)?(?![\p{L}\p{N}])|vs(?!\s+code(?![\p{L}\p{N}]))\.?(?![\p{L}\p{N}])|versus(?![\p{L}\p{N}])|top \d+|comparad\p{L}*|comparaci(?:ón|ones)(?![\p{L}\p{N}])|alternativ\p{L}*)|#\s?1(?!\d)/iu;
    const nevekKozott = /\p{Lu}[\p{L}\p{N}.-]*\s+frente a\s+\p{Lu}/u;
    return { test: s => szavak.test(s) || nevekKozott.test(s) };
  })()
};
// KARAKTER-KAPU: a cím/leírás sima szöveg — sortörés, tab, HTML/markdown-jel és HTML-entitás nem mehet a <title>-be.
// A névvel írt entitás legalább 2 betűs (&lt; &gt; &amp; …): az „R&D;” / „AT&T;” sima szöveg, nem entitás (parkolt review, 12-07).
const TILTOTT_KARAKTER = /[\r\n\t<>`*#|]|&(?:[a-z][a-z0-9]+|#\d+|#x[0-9a-f]+);/i;
const KREDIT = /\d+\s*(credits?|kredit\w*|créditos?)/i;
// A vanAr() az angol árformákat ismeri (a magyar „20 dollárért” átcsúszik) — a „nincs ár” szabály a lap nyelvén is él.
// A pénznem-szó után szóhatár kell, és csak valódi ragok jöhetnek („10 európai”, „5 europeos” NEM ár).
const AR_HELYI = /(?<![\p{L}\p{N}])\d[\d.,\s]*\s*(?:(?:dollár|dollar|euró|euro|forint|dólar)(?:t|ért|ba|ra|nak|os|ok|ral|s|es)?|USD|Ft|dólares|\$|€)(?![\p{L}\p{N}])|[$€]\s*\d/iu;

/** „up to 24 hours” → „24 órán át bírja”: a felső határból ígéret lett. A szám megvan, az „akár / hasta” kimaradt. */
export function legfeljebbKimarad(en, forditas, nyelv) {
  const szo = nyelv === 'hu' ? /akár|legfeljebb|maxim|legtöbb/i : /hasta|máxim/i;
  return [...String(en || '').matchAll(/\bup to (\d+)/gi)].map(m => m[1]).filter(n => new RegExp('(?<!\\d)' + n + '(?!\\d)').test(String(forditas || '')) && !szo.test(String(forditas || '')));
}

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
  if (TILTOTT_KARAKTER.test(String(cim ?? '')) || TILTOTT_KARAKTER.test(String(leiras ?? ''))) hibak.push('KARAKTER: sortörés, tabulátor, <, >, `, *, #, | vagy HTML-entitás van a szövegben — csak sima szöveg lehet');
  const szo = rosszSzopar(`${enCim} ${enLeiras}`, mindketto, nyelv);   // 12-31: „referenciális fájlok” a keresőleírásban is kint volt
  if (szo) hibak.push('FELREFORDITAS: ' + szo);
  const hatar = legfeljebbKimarad(enLeiras, l, nyelv);   // 12-31, Muse Charm: „up to 24 hours” → „24 órán át bírja”
  if (hatar.length) hibak.push(`LEGFELJEBB: az angolban „up to ${hatar[0]}” áll — ${nyelv === 'hu' ? 'írd elé: akár / legfeljebb' : 'írd elé: hasta'}`);
  if (mindketto.includes('!')) hibak.push('KATTINTASVADASZ: felkiáltójel — nem használunk');
  const hiany = markaHianyzik(c, enCim, nyelv, nevek);
  if (hiany.length) hibak.push(`MARKANEV: az angol címben szereplő név kimaradt (${hiany.join(', ')}) — az olvasók erre keresnek, maradjon a címben`);
  if (looksLikePromptLeak(mindketto)) hibak.push('SZIVARGAS: a szöveg a feladat-utasítás szivárgására hasonlít');
  return hibak;
}

/**
 * DUPLIKÁLT CÍM (parkolt M8, 12-02 élő eset: két kézírás-útmutató es címe azonos lett): két lap azonos keresőcíme
 * a keresőben egymással versenyez. Kis/nagybetű és többes szóköz nem számít; a lap saját régi bejegyzése nem ütközés.
 * @returns {string|null} az ütköző MÁSIK lap slugja
 */
export function duplikaltCim(szotar, slug, nyelv, cim) {
  const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const c = norm(cim);
  if (!c) return null;
  for (const [s, o] of Object.entries(szotar || {})) if (s !== slug && norm(o?.[nyelv]?.cim) === c) return s;
  return null;
}

/** A szótár-bejegyzés, ha az ANGOL pár ujjlenyomata még egyezik; különben null (a build a mostanit használja). */
export function ervenyesBejegyzes(szotar, slug, nyelv, enSeo) {
  const b = szotar?.[slug]?.[nyelv];
  if (!b || !enSeo) return null;
  // Kézzel szerkesztett / sérült szótár ellen: csak szöveg, a kapuk hossz-határain belül (különben a lap a régi fejet kapja).
  if (typeof b.cim !== 'string' || typeof b.leiras !== 'string') return null;
  if (b.cim.length < HUES_CIM_MIN || b.cim.length > HUES_CIM_MAX || b.leiras.length < HUES_LEIRAS_MIN || b.leiras.length > HUES_LEIRAS_MAX) return null;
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
/** Új csomag (és újrapróba) csak ha a hívó határidejéig legalább ennyi marad: egy `ask` akár 8 percig + újrapróbákig tarthat, a szótár pedig a kör végén íródik. */
export const CSOMAG_MIN_MS = 600000;

const NYELV_NEV = { hu: 'Hungarian', es: 'Spanish' };

/**
 * Egy frontmatter-mező a lefordított cikk-markdownból (a fordító agent fmValue-jával azonos viselkedés: a körítő
 * idézőjel lemarad). Nincs frontmatter / nincs mező → ''. Az agent nem importálható (feltétel nélküli main()).
 */
function fmErtek(md, kulcs) {
  const m = String(md || '').trimStart().match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!m) return '';
  const sor = m[1].match(new RegExp('^' + kulcs + ':\\s*(.*)$', 'm'));
  return sor ? sor[1].trim().replace(/^["']|["']$/g, '') : '';
}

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
      // oldalCim/oldalAlcim: a lap MEGLÉVŐ, már lefordított címe + alcíme — kontextus a félreérthető angol leíráshoz
      ki.push({ slug, nyelv, enCim: fej.cim, enLeiras: fej.leiras, ujj, oldalCim: fmErtek(tr[nyelv], 'title'), oldalAlcim: fmErtek(tr[nyelv], 'subtitle') });
    }
  }
  return ki;
}

/** Az AI-nak szóló csomag-utasítás (angol): 1 nyelv, tetszőleges számú tétel, válasz = JSON-tömb. */
export function csomagPrompt(tetelek, nyelv) {
  const nev = NYELV_NEV[nyelv] || NYELV_NEV.es;
  const be = JSON.stringify((tetelek || []).map((t, i) => ({
    i: i + 1, title: t.enCim, description: t.enLeiras,
    ...(t.oldalCim ? { page_title: t.oldalCim } : {}),
    ...(t.oldalAlcim ? { page_subtitle: t.oldalAlcim } : {})
  })));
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
    `- page_title and page_subtitle are this page's existing ${nev} title and subtitle. Keep their meaning and terminology; when the English wording is ambiguous, follow the meaning shown there. Do not copy them verbatim if they break the length rules.`,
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
  const reszletek = [];   // minta-módhoz: minden DÖNTÖTT elem (kész vagy visszatartott) a hibáival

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
  // M8 (12-02): a kapuk mellé a DUPLIKÁLT CÍM — a `ki` a kör közben bekerült párokat is látja (csomagon belüli ütközés).
  const kapuk = (p, nyelv, tetel) => {
    const h = seoForditasKapuk({ cim: p.cim, leiras: p.leiras, enCim: tetel.enCim, enLeiras: tetel.enLeiras, nyelv, nevek });
    const masik = duplikaltCim(ki, tetel.slug, nyelv, p.cim);
    if (masik) h.push(`DUPLIKALT_CIM: another page already uses this exact title (${masik}) — write a different, more specific title`);
    return h;
  };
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
    reszletek.push({ slug: tetel.slug, nyelv, cim: p.cim, leiras: p.leiras, hibak, kesz: !hibak.length });
  }

  async function csomagFeldolgoz(cs) {
    const text = await hivas(csomagPrompt(cs.tetelek, cs.nyelv), cs.tetelek.length);
    const valasz = csomagValasz(text, cs.tetelek.length);
    if (!valasz || valasz.every(v => v === null)) { hiba++; return; }   // olvashatatlan → hiba, nem bukás
    for (let i = 0; i < valasz.length; i++) if (valasz[i]) await elem(cs.tetelek[i], cs.nyelv, valasz[i]);
  }

  const lehet = () => most() < Math.min(hatarido - TARTALEK_MS, start + KOR_MS) && hatarido - most() >= CSOMAG_MIN_MS;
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
    bukott: { ...(elozo.bukott || {}), ...ujBukott },
    // M1 (parkolt review): az utolsó nap, amikor elem elkészült — a riport ebből látja, ha napokig nem jut idő a körre
    utolsoHaladas: kesz > 0 ? nap : utolsoHaladasa(elozo)
  };
  if (!orszem.utolsoHaladas) delete orszem.utolsoHaladas;
  return { szotar: ki, orszem, koltseg: kerek(koltseg), reszletek };
}

// ===================================================================
// 4. FELADAT — őrszem (memory/seo-forditas.json), riport-sor, IndexNow-nyelvek, minta-mód
// A fordító agent (agents/translator/agent.js) feltétel nélkül futtatja a main()-t, ezért NEM importálható tesztből:
// minden tesztelhető döntés ITT, tiszta függvényként él.
// ===================================================================

/** Az őrszem-fájl: { at, nap, kikapcsolva?, kimaradt?, kesz, visszatartva, hiba, maradt, koltseg, bukott } — MINDEN fordító-futásban íródik. */
export const ORSZEM_UT = join(ROOT, 'memory', 'seo-forditas.json');

/** Az őrszem betöltése; hiányzó vagy rossz fájl → {}. */
export function orszemBetolt(ut = ORSZEM_UT) {
  try {
    const o = JSON.parse(readFileSync(ut, 'utf-8'));
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  } catch { return {}; }
}

/** Az őrszem írása (a fordító MINDEN futásban hívja). Hiba esetén nem dob: az őrszem hibája nem állíthatja meg a fordítót. @returns {boolean} sikerült-e */
export function orszemIr(o, ut = ORSZEM_UT) {
  try { writeFileSync(ut, JSON.stringify(o, null, 2) + '\n', 'utf-8'); return true; } catch { return false; }
}

/** Kapcsoló KI: nincs AI-hívás, csak őrszem (a megálló `at` = a lépés kimaradt). A régi bukások megmaradnak. */
export function orszemKikapcsolva(regi, most = Date.now()) {
  const { kimaradt, ...r } = regi || {};
  return { ...r, at: new Date(most).toISOString(), nap: new Date(most).toISOString().slice(0, 10), kikapcsolva: true };
}

/** A fordító időkerete lejárt (stopReason === 'time') → a mellékkör kimarad; a számok és a bukások maradnak. */
export function orszemKimaradt(regi, most = Date.now(), ok = 'idő') {
  const { kikapcsolva, ...r } = regi || {};
  return { ...r, at: new Date(most).toISOString(), kimaradt: ok };
}

/**
 * A KEMÉNY költségkeret (havi / napi hard cap) betelt → a fordító ugyanúgy szünetel, mint a router paid-only agentjei
 * (core/ai-router.js: `mb.blocked && mb.hard`). A bemenet a core/budget.js meteredBlocked() eredménye. Tervezett szünet, nem hiba.
 */
export function keretSzunet(mb) {
  return !!(mb && mb.blocked && mb.hard);
}

/** A mellékkör kivétellel állt meg: hiba +1 (aznapi számlálóra), a fordító nem bukik el miatta. */
export function orszemHiba(regi, most = Date.now()) {
  const nap = new Date(most).toISOString().slice(0, 10);
  const { kikapcsolva, kimaradt, ...r } = regi || {};
  const aznap = r.nap === nap;
  const n = k => (aznap ? Number(r[k]) || 0 : 0);
  return { ...r, at: new Date(most).toISOString(), nap, kesz: n('kesz'), visszatartva: n('visszatartva'), hiba: n('hiba') + 1, koltseg: n('koltseg'), maradt: Number(r.maradt) || 0, bukott: r.bukott || {} };
}

/** Ennyi nap haladás nélkül (maradt > 0) a riport ⚠️-et ad (M1). */
export const ALLAS_NAP = 3;

/** Az utolsó haladás napja: az `utolsoHaladas` mező, régi (mező nélküli) őrszemnél a `nap`, ha aznap volt kész elem. */
export function utolsoHaladasa(o) {
  if (o?.utolsoHaladas) return o.utolsoHaladas;
  return Number(o?.kesz) > 0 && o?.nap ? o.nap : undefined;
}

/**
 * A napi riport 🔎 sora a hu/es keresőcímekről. Info-esetben NINCS „elbukott” és ⚠️ (core/report-lines.js HIBA_JEL);
 * ⚠️ csak ha csomag maradt válasz nélkül ÉS aznap semmi nem készült el.
 * Régebbi nap adata sosem „ma”: a nagy fordítás időhiánya miatt egy nap kimaradhat — nem hiba.
 */
export function seoForditasRiportSor(orszem, ma) {
  const o = orszem || {};
  if (o.kikapcsolva) return '🔎 Keresőcím hu/es: kikapcsolva (core/seo-kapuk.js SEO_HUES_BE=false)';
  // Tervezett szünet (a user költségkerete): sima info-sor — se ⚠️, se „elbukott”; a MAI szünetről szól (at), a régi nap sosem „ma”.
  if (o.kimaradt === 'keret') return String(o.at || '').slice(0, 10) === ma ? '🔎 Keresőcím hu/es: szünet — a költségkeret elérve, a fordítás a keret felengedése után folytatódik (nincs teendő)' : '';
  // M1: a kör csak ≥10 perc maradék időnél indít csomagot → hosszú cikkfordítás-napokon NÉMÁN kimarad. 1–2 nap belefér, 3+ napnyi állás jelzés.
  const utolso = utolsoHaladasa(o);
  const allNap = utolso ? Math.round((Date.parse(ma) - Date.parse(utolso)) / 864e5) : 0;
  if ((Number(o.maradt) || 0) > 0 && allNap >= ALLAS_NAP && !(o.nap === ma && Number(o.kesz) > 0)) {
    return `⚠️ 🔎 Keresőcím hu/es: ${allNap} napja nem haladt (utoljára ${utolso.slice(5)}) — a cikkfordítás elviszi a fordító időkeretét · hátra ${Number(o.maradt) || 0}`;
  }
  if (o.nap !== ma) return '';
  const kesz = Number(o.kesz) || 0, vissza = Number(o.visszatartva) || 0, hiba = Number(o.hiba) || 0;
  if (!kesz && !vissza && !hiba) return '';
  return (hiba && !kesz ? '⚠️ ' : '') + `🔎 Keresőcím hu/es: ma ${kesz} lefordítva`
    + (vissza ? ` · ${vissza}-et a minőségkapu visszatartott (a régi marad, nincs teendő)` : '')
    + (hiba ? ` · ${hiba} kérés válasz nélkül` : '')
    + ` · hátra ${Number(o.maradt) || 0}`;
}

/** Az IndexNow-nak: egy cikk szótár-bejegyzéséből azok a nyelvek, ahol a fordítás a `freshMs` ablakon belül készült. */
export function frissNyelvek(szotarBejegyzes, now, freshMs) {
  const ki = [];
  for (const ny of ['hu', 'es']) {
    const at = Date.parse(szotarBejegyzes?.[ny]?.at || '');
    if (Number.isFinite(at) && now - at <= freshMs) ki.push(ny);
  }
  return ki;
}

/** Minta-mód: a (forgalom szerint rendezett) jelölt-listából az első N KÜLÖNBÖZŐ cikk összes (cikk, nyelv) párja. */
export function elsoCikkek(lista, n) {
  const slugok = [];
  for (const x of lista || []) if (!slugok.includes(x.slug) && slugok.length < n) slugok.push(x.slug);
  return (lista || []).filter(x => slugok.includes(x.slug));
}

/**
 * Minta-mód kimenete: soronként a MOSTANI (régi) és az ÚJ pár. uj = a modell jelöltje (a kapu-bukottnál is, a `hibak`
 * mutatja, hogy visszatartották), null = nem jött használható válasz. A költség a pároknak egyenlően elosztva.
 */
export function mintaSorok({ lista = [], reszletek = [], regi, forgalom = new Map(), koltseg = 0 } = {}) {
  const egy = lista.length ? Math.round((koltseg / lista.length) * 1e6) / 1e6 : 0;
  return lista.map(x => {
    const r = reszletek.find(y => y.slug === x.slug && y.nyelv === x.nyelv);
    return {
      slug: x.slug,
      latogatas30: Number(forgalom?.get?.(x.slug)) || 0,
      nyelv: x.nyelv,
      regi: regi(x.slug, x.nyelv),
      uj: r ? { cim: r.cim, leiras: r.leiras } : null,
      hibak: r ? r.hibak : ['nincs használható válasz'],
      koltseg: egy
    };
  });
}

export default { HUES_CIM_MIN, HUES_CIM_MAX, HUES_LEIRAS_MIN, HUES_LEIRAS_MAX, SZOTAR_UT, ujjlenyomat, markaHianyzik, seoForditasKapuk, ervenyesBejegyzes, szotarBetolt, keresoForditott,
  MAX_PAR, CSOMAG, PARHUZAM, KOR_MS, TARTALEK_MS, CSOMAG_MIN_MS, keretSzunet, jeloltek, csomagPrompt, csomagValasz, seoForditasKor,
  ORSZEM_UT, orszemBetolt, orszemIr, orszemKikapcsolva, orszemKimaradt, orszemHiba, seoForditasRiportSor, frissNyelvek, elsoCikkek, mintaSorok };
