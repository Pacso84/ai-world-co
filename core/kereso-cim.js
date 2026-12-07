// ===================================================================
// KERESŐ-CÍM — HETI BING-MÉRT CSISZOLÁS (SEO 4. rész, 2026-12-02)
// spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md (1–8.) · terv: docs/superpowers/plans/2026-12-02-kereso-cim-heti.md
// ===================================================================
// MIÉRT: néhány angol cikkoldal a Bing első oldalán ül, sokszor megjelenik, de az átlagnál jóval
// ritkábban kattintanak rá (12-02: Google Meet 1,8%, Hugging Face Spaces 1,3%, Copilot Teams 0,9%;
// átlag 3,9%). Hetente legfeljebb 3 ilyen oldal új <title> + meta-leírást kap a VALÓDI Bing-
// keresőszavakból; 3 teljes hét után visszamérjük, és ha rosszabb, magától visszaáll.
//
// Ez a modul TISZTA (hálózat, AI, fájlírás nincs) — a futtató: agents/kereso-cim/agent.js.
// A körök a cikk `_meta.kereso.korok` tömbjében élnek (időrendben); az ÉLŐ kör az utolsó
// 'meres' / 'marad' / 'meres_nelkul' státuszú. A cikk szövege, H1, og:*, hu/es NEM változik.
// ===================================================================

import { createHash } from 'crypto';
import { CIKK, datum } from './seo-vedett.js';
import { igeretKapuk, keresoFej } from './seo-kapuk.js';
import { hasznosKeresesek } from './seo-iro.js';

/** A KAPCSOLÓ — false: a heti futás semmit nem csinál, és a build sem használja a `_meta.kereso`-t. */
// ÉLES 2026-12-02 (user: „oké kapcsold be”). Vissza: false — a build azonnal a 2. rész fejére áll, a heti futás leáll.
export const KERESO_CIM_BE = true;

const NAP = 86400000;
const HET = 7 * NAP;
export const ABLAK_HETEK = 4;
export const MIN_MEGJ = 100;
export const MAX_POZ = 10;
export const HETI_MAX = 3;
export const MERES_HETEK = 3;          // a csere után ennyi TELJES Bing-hét kell az értékeléshez
export const MERES_MAX_HET = 6;        // ennyi hét után a kevés adatból is dönt
export const VISSZA_TILT_HET = 12;     // visszaállított oldal ennyi hétig nem jelölt
export const MARAD_TILT_HET = 8;       // „marad” oldal ennyi hétig nem jelölt
export const POZ_JELZES = 1.5;

export const ELO = ['meres', 'marad', 'meres_nelkul'];
const isoNap = ms => new Date(ms).toISOString().slice(0, 10);

/** Az utolsó `hetek` Bing-hét (a sor Date mezője a hét UTOLSÓ napja; a hét = Date−6 nap … Date). */
export function ablak(rows, hetek = ABLAK_HETEK) {
  const vegek = [...new Set((Array.isArray(rows) ? rows : []).map(r => datum(r?.Date)).filter(Number.isFinite))].sort((a, b) => a - b);
  const hetVegek = vegek.slice(-hetek);
  if (!hetVegek.length) return { tol: NaN, ig: NaN, hetVegek };
  return { tol: hetVegek[0] - 6 * NAP, ig: hetVegek[hetVegek.length - 1], hetVegek };
}

/** Angol cikkoldalankénti összeg a megadott hetekre. `poz` = megjelenéssel súlyozott átl. pozíció (csak ≥1 értékekből). */
export function oldalStat(rows, { hetVegek = [] } = {}) {
  const hetek = new Set(hetVegek);
  const gy = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    const m = CIKK.exec(String(r?.Query || ''));
    if (!m || !hetek.has(datum(r?.Date))) continue;
    const x = gy.get(m[1]) || { megj: 0, katt: 0, pozSuly: 0, pozOssz: 0 };
    const megj = Number(r.Impressions) || 0, poz = Number(r.AvgImpressionPosition);
    x.megj += megj; x.katt += Number(r.Clicks) || 0;
    if (poz >= 1 && megj > 0) { x.pozOssz += poz * megj; x.pozSuly += megj; }
    gy.set(m[1], x);
  }
  const ki = new Map();
  for (const [s, x] of gy) ki.set(s, { megj: x.megj, katt: x.katt, poz: x.pozSuly ? Math.round(10 * x.pozOssz / x.pozSuly) / 10 : null });
  return ki;
}

/** Az élő kör (utolsó ELO státuszú) vagy null. */
export function eloKor(kereso) {
  const k = Array.isArray(kereso?.korok) ? kereso.korok : [];
  for (let i = k.length - 1; i >= 0; i--) if (ELO.includes(k[i]?.statusz)) return k[i];
  return null;
}

/** Mióta él az oldal MOSTANI keresőfeje: a 2. rész (seo.optimised_at) és az élő heti kör közül a későbbi. */
export function eloFejKezdete(meta) {
  return Math.max(Date.parse(meta?.seo?.optimised_at) || 0, Date.parse(eloKor(meta?.kereso)?.at) || 0);
}

const hetekOta = (iso, most) => (most - (Date.parse(iso) || 0)) / HET;

/** Kizárja-e a körtörténet az oldalt (mérés alatt / nemrég visszaállítva / nemrég „marad”)? */
function korKizar(korok, most) {
  for (const k of Array.isArray(korok) ? korok : []) {
    if (k?.statusz === 'meres') return true;
    const ota = hetekOta(k?.ertekeles?.at || k?.at, most);
    if (k?.statusz === 'visszaallitva' && ota < VISSZA_TILT_HET) return true;
    if (k?.statusz === 'marad' && ota < MARAD_TILT_HET) return true;
  }
  return false;
}

/**
 * A hét jelöltjei, elveszett kattintás szerint csökkenő sorrendben (NEM vágva 3-ra: kapu-bukásnál a futtató a következőre lép).
 * @param cikkek [{ slug, meta }] — az élő angol cikkek
 * @returns [{ slug, megj, katt, arany, poz, elveszett }]
 */
export function jeloltek(rows, cikkek, { most = Date.now(), fiatalFejIs = false } = {}) {
  const a = ablak(rows);
  if (!a.hetVegek.length) return [];
  const stat = oldalStat(rows, a);
  let M = 0, K = 0;
  for (const x of stat.values()) { M += x.megj; K += x.katt; }
  const atlag = M ? K / M : 0;
  const elo = new Map((Array.isArray(cikkek) ? cikkek : []).map(c => [c.slug, c.meta || {}]));
  const ki = [];
  for (const [slug, x] of stat) {
    const meta = elo.get(slug);
    if (!meta || x.megj < MIN_MEGJ || x.poz == null || x.poz > MAX_POZ) continue;
    const arany = x.katt / x.megj;
    if (arany >= atlag) continue;
    if (!fiatalFejIs && eloFejKezdete(meta) > a.tol) continue;   // a mostani fej még nem élt végig az ablakban → nincs mért alap (fiatalFejIs: CSAK helyi előnézet)
    if (korKizar(meta.kereso?.korok, most)) continue;
    ki.push({ slug, megj: x.megj, katt: x.katt, arany, poz: x.poz, elveszett: x.megj * (atlag - arany) });
  }
  return ki.sort((p, q) => q.elveszett - p.elveszett);
}

/**
 * Egy 'meres' kör visszamérése: a csere UTÁNI teljes Bing-hetek (hét-kezdet > csere ideje).
 * @returns {{ dontes: 'var'|'marad'|'visszaallitva', ertekeles?: object }}
 */
export function ertekel(kor, rows, { most = Date.now(), slug } = {}) {
  const csere = Date.parse(kor?.at);
  const sajat = (Array.isArray(rows) ? rows : []).filter(r => CIKK.exec(String(r?.Query || ''))?.[1] === slug);
  const hetVegek = [...new Set(sajat.map(r => datum(r.Date)).filter(v => Number.isFinite(v) && v - 6 * NAP > csere))].sort((a, b) => a - b);
  if (hetVegek.length < MERES_HETEK) return { dontes: 'var' };
  const x = oldalStat(sajat, { hetVegek }).get(slug) || { megj: 0, katt: 0, poz: null };
  if (x.megj < MIN_MEGJ && (most - csere) < MERES_MAX_HET * HET) return { dontes: 'var' };
  const arany = x.megj ? x.katt / x.megj : 0;
  const alap = kor?.alap || {};
  const okok = [];
  if (x.poz != null && alap.poz != null && Math.abs(x.poz - alap.poz) > POZ_JELZES) {
    okok.push(`a helyezés is változott (${alap.poz} → ${x.poz}), az eredmény bizonytalan`);
  }
  return {
    dontes: arany >= (Number(alap.arany) || 0) ? 'marad' : 'visszaallitva',
    ertekeles: { tol: isoNap(hetVegek[0] - 6 * NAP), ig: isoNap(hetVegek[hetVegek.length - 1]), megj: x.megj, katt: x.katt, arany, poz: x.poz, at: new Date(most).toISOString(), ok: okok.join('; ') },
  };
}

/** A cikk angol markdownjának ujjlenyomata (sha1 első 12 jele, sorvég-független). */
export function szovegUjj(md) {
  return createHash('sha1').update(String(md || '').replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
}


/**
 * Az ANGOL cikkoldal keresőfeje — a build ÉS a kimenet-őr ezt hívja (egy igazság).
 * BE + angol: a legutolsó élő heti kör, amely a MOSTANI szövegen is átmegy az ígéret-kapun
 * (ha a cikket közben átírták, visszafelé a korábbi élő kör); ha nincs ilyen → a 2. rész keresoFej-e.
 * A hu/es fej NEM ebből jön (az a 2. rész angol párjához kötött fordítás — spec: hu/es változatlan).
 */
export function keresoFejOsszes(meta, { lang, cikkMd, be = KERESO_CIM_BE } = {}) {
  if (be && lang === 'en') {
    const korok = Array.isArray(meta?.kereso?.korok) ? meta.kereso.korok : [];
    for (let i = korok.length - 1; i >= 0; i--) {
      const k = korok[i];
      if (!ELO.includes(k?.statusz) || !k.cim || !k.leiras) continue;
      if (!igeretKapuk(k.cim, cikkMd).length) return { cim: k.cim, leiras: k.leiras };
    }
  }
  return keresoFej(meta, { lang, cikkMd });
}

// ── KÖRKEZELÉS (spec 6.6b) ───────────────────────────────────────────

/**
 * A MOSTANI szövegen ellenőrzi az élő kört (HELYBEN módosítja a `kereso`-t):
 * - a cím már nem fedezett (a cikket átírták) → 'ervenytelen' (a build az előző kört / a 2. rész fejét mutatja);
 * - 'meres' alatt a szöveg változott, de a cím fedezett → 'meres_nelkul' (a cím él, értékelés nem lesz).
 */
export function korEllenorzes(kereso, cikkMd, { most = Date.now() } = {}) {
  const k = eloKor(kereso);
  if (!k) return { valtozott: false };
  const at = new Date(most).toISOString();
  if (igeretKapuk(k.cim, cikkMd).length) {
    k.statusz = 'ervenytelen';
    k.ertekeles = { ...(k.ertekeles || {}), at, ok: 'a cikk változott, a cím már nem fedezett' };
    return { valtozott: true };
  }
  if (k.statusz === 'meres' && k.szoveg_ujjlenyomat && k.szoveg_ujjlenyomat !== szovegUjj(cikkMd)) {
    k.statusz = 'meres_nelkul';
    k.ertekeles = { ...(k.ertekeles || {}), at, ok: 'a tartalom is változott, a mérés nem tiszta' };
    return { valtozott: true };
  }
  return { valtozott: false };
}

/** Új mérési kör (a cikk `_meta.kereso.korok` végére kerül). */
export function ujKor({ cim, leiras, alap, cikkMd, at }) {
  return { cim, leiras, at, szoveg_ujjlenyomat: szovegUjj(cikkMd), alap, statusz: 'meres' };
}

/**
 * Az oldal valódi Bing-keresőszavai az ablakban (GetPageQueryStats sorai), megjelenés szerint csökkenőn,
 * a Google-javaslatokkal AZONOS szűrőn át (core/seo-iro.js hasznosKeresesek: ár, összehasonlítás,
 * navigáció, és amit a cikk nem fed le — kimarad).
 */
export function bingKeresesek(queryRows, { hetVegek = [] } = {}, cikkSzoveg = '', max = KERESES_BING_MAX) {
  const hetek = new Set(hetVegek), gy = new Map();
  for (const r of Array.isArray(queryRows) ? queryRows : []) {
    const q = String(r?.Query || '').trim().toLowerCase();
    if (!q || !hetek.has(datum(r?.Date))) continue;
    gy.set(q, (gy.get(q) || 0) + (Number(r.Impressions) || 0));
  }
  const sor = [...gy].sort((a, b) => b[1] - a[1]).map(([kifejezes]) => ({ kifejezes }));
  return hasznosKeresesek(sor, cikkSzoveg, max);
}
export const KERESES_BING_MAX = 15;
/** A promptban a keresések címkéje (core/seo-iro.js seoPrompt keresesCimke): előbb a Bing, utána a Google-javaslatok. */
export const BING_CIMKE = 'What people actually search for: first the real searches people typed into Bing before this page appeared in the results (most frequent first), then real Google autocomplete searches on the same topic. Put the most common intent words at the start of the title, but use a word only if the article covers it; never add a topic the article does not explain';

/**
 * A prompt keresőszó-listája (user 12-02: „de a google trend is benne van?”): a Bing-keresések elöl
 * (ezeken mérünk), utána a Google-keresőjavaslatok (ingyenes, core/trend-kutato.js googleJavaslatok —
 * mindkettő már átment a hasznosKeresesek szűrőn), kisbetűs ismétlés nélkül, legfeljebb `max`.
 */
export function kevertKeresesek(bing, google, max = KERESES_BING_MAX) {
  const lat = new Set(), ki = [];
  for (const k of [...(bing || []), ...(google || [])]) {
    const n = String(k || '').trim().toLowerCase();
    if (!n || lat.has(n)) continue;
    lat.add(n); ki.push(n);
    if (ki.length >= max) break;
  }
  return ki;
}

/** ISO-hét („2026-W49”) — a heti futás egyszeriségéhez. */
export function isoHet(most = Date.now()) {
  const d = new Date(most);
  const n = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  n.setUTCDate(n.getUTCDate() + 4 - (n.getUTCDay() || 7));            // a hét csütörtöke dönti el az évet
  const ev = n.getUTCFullYear();
  const het = Math.ceil(((n - Date.UTC(ev, 0, 1)) / NAP + 1) / 7);
  return `${ev}-W${String(het).padStart(2, '0')}`;
}

// ── ŐRSZEM + RIPORT (memory/kereso-cim.json; a lépés MINDEN futásban ír — megálló `at` = a lépés kimaradt) ──

const HIBA_EREDMENY = new Set(['Bing-hiba', 'Bing-kulcs hiányzik', 'futási hiba', 'AI-hiba']);

/**
 * A heti kör eredménye a jelölt-ciklus után. Ha volt jelölt, de az AI EGYIKRE SEM válaszolt (kiesés, keret-szünet),
 * az nem ítélet, hanem kimaradás: a hét NEM számít lefutottnak → a következő futás újrapróbálja (parkolt pont, 12-07;
 * előtte egy AI-kiesés egy egész hetet elvitt, riport-sor nélkül). Kapu-bukás vagy csere = valódi lefutás.
 */
export function hetEredmeny({ probalt = 0, valaszNelkul = 0, csere = 0 } = {}) {
  if (probalt > 0 && valaszNelkul >= probalt && !csere) return { eredmeny: 'AI-hiba', lefutott: false };
  return { eredmeny: 'lefutott', lefutott: true };
}

/** Az őrszem új állapota. f = { nap, het, eredmeny, lefutott?, csere?, ertekeles? } */
export function orszem(regi, f, at = new Date().toISOString()) {
  const aznap = regi?.nap === f.nap;
  const hiba = HIBA_EREDMENY.has(f.eredmeny);
  return {
    at, nap: f.nap, eredmeny: f.eredmeny,
    utolso_het: f.lefutott ? f.het : (regi?.utolso_het || null),
    csere: f.csere?.length ? f.csere : (aznap ? regi.csere || [] : []),
    ertekeles: f.ertekeles || (aznap ? regi.ertekeles || null : null),
    hiba_het: hiba ? f.het : (regi?.hiba_het || null),
    hiba_uj: (hiba && regi?.hiba_het !== f.het) || Boolean(aznap && regi?.hiba_uj),
  };
}

const szazalek = x => (100 * (Number(x) || 0)).toFixed(1).replace('.', ',') + '%';

/** A napi Telegram-riport sora(i) — null, ha ma nem történt semmi. */
export function riportSor(o, ma) {
  if (!o || o.nap !== ma) return null;
  const sorok = [];
  if (o.hiba_uj && o.eredmeny === 'Bing-kulcs hiányzik') sorok.push('⚠️ Kereső-cím: a Bing-kulcs (BING_WM_API_KEY) hiányzik — a héten kimaradt.');
  else if (o.hiba_uj && o.eredmeny === 'AI-hiba') sorok.push('⚠️ Kereső-cím: az AI egyik jelöltre sem válaszolt — a következő futás újrapróbálja.');
  else if (o.hiba_uj && o.eredmeny === 'futási hiba') sorok.push('⚠️ Kereső-cím: a heti futás hibával leállt — a héten kimaradt (a napló: „Kereső-cím” CI-lépés).');
  else if (o.hiba_uj) sorok.push('⚠️ Kereső-cím: a Bing-adat nem jött le — a héten kimaradt.');
  const cs = Array.isArray(o.csere) ? o.csere : [];
  if (cs.length) sorok.push(`🔎 Kereső-cím: ${cs.length} oldal új címet kapott a Bing-keresések alapján (pl. „${cs[0].cim}”) — 3 hét múlva visszamérem.`);
  const e = o.ertekeles;
  const marad = Array.isArray(e?.marad) ? e.marad : [], vissza = Number(e?.vissza) || 0;
  if (marad.length || vissza) {
    const r = [];
    if (marad.length) r.push(`✅ ${marad.length} marad (${szazalek(marad[0].regi)} → ${szazalek(marad[0].uj)})`);
    if (vissza) r.push(`↩️ ${vissza} visszaállítva (a régi cím jobban teljesített)`);
    if (e.bizonytalan) r.push(`${e.bizonytalan} oldalnál a helyezés is változott, az eredmény bizonytalan`);
    sorok.push(`🔎 Kereső-cím visszamérve: ${r.join(' · ')}.`);
  }
  return sorok.length ? sorok.join('\n') : null;
}


/**
 * IndexNow (core/indexnow.js): változott-e az ANGOL lap keresőfeje az ablakon belül? Új kör (at) vagy
 * visszaállítás / érvénytelenítés (ertekeles.at) mozdítja a <title>-t; a „marad” nem. A „Frissítve” nem mozdul.
 */
export function keresoFriss(meta, { most = Date.now(), ablakMs, be = KERESO_CIM_BE } = {}) {
  if (!be) return false;
  let utolso = 0;
  for (const k of Array.isArray(meta?.kereso?.korok) ? meta.kereso.korok : []) {
    utolso = Math.max(utolso, Date.parse(k?.at) || 0);
    if (k?.statusz === 'visszaallitva' || k?.statusz === 'ervenytelen') utolso = Math.max(utolso, Date.parse(k?.ertekeles?.at) || 0);
  }
  return utolso > 0 && most - utolso <= ablakMs;
}

export default { KERESO_CIM_BE, ablak, oldalStat, eloKor, eloFejKezdete, jeloltek, ertekel, szovegUjj, keresoFejOsszes,
  korEllenorzes, ujKor, bingKeresesek, isoHet, orszem, riportSor, keresoFriss };
