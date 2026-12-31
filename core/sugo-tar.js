// ===================================================================
// A SÚGÓCIKKEK SZÖVEGE A PRIVÁT TÁRBAN — GIT-EN KÍVÜL (tényközpont 1b, 2026-11-14)
//
// MIÉRT: a súgóból író, bíráló, átdolgozó és tényellenőrző lépések eddig mind külön letöltötték a súgócikket
// (core/elakadas-gen.js cikkSzoveg), ezért nem biztos, hogy ugyanazt a szöveget látták — és egy későbbi futás
// sem tudta, mit látott az előző. Most az első letöltés után a szöveg a PRIVÁT FORRÁS-TÁRBA kerül
// (`_forrasok/sugo/`, .gitignore; a CI-ban a privát repó kicsekkolva, a futás végén visszatolva — ugyanúgy,
// mint a core/forras-cache.js-nél), a szöveg lenyomatával (hash) együtt. Így (1) minden lépés ugyanazt olvassa,
// (2) a 3. fázis a lenyomatból észreveszi, ha a kiadó átírta a súgócikket (`valtozott` dátum a .json-ban).
//
// 🔒 A kiadói szöveg CSAK ide, a privát tárba mehet — a repó NYILVÁNOS, ezért a content/ alá soha. Csak a
// jóváhagyott súgókat (core/sugo-index.js ENGEDELY) tároljuk; más címről a szöveg csak továbbmegy, tárolás nélkül.
//
// A tár hiánya vagy írási hibája SOHA nem állít meg semmit: `false` / `null`, kivétel nincs. Ha a friss tár
// és az élő letöltés is hiányzik, a régi tárolt szöveg is jobb a semminél (`regi-tar`).
//
// KAPCSOLÓ: SUGO_TAR_BE = false → a sugoSzoveg tiszta továbbítás (régi viselkedés), a tárhoz nem nyúl.
// ===================================================================

import { createHash } from 'crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import { FORRAS_TAR_DIR } from './forras-cache.js';
import { engedelyezett, UA } from './sugo-index.js';
import { felfedezettEngedelyezett } from './sugo-felfedezo.js';
import { cikkSzoveg } from './elakadas-gen.js';
import { SUGO_MAX_KAR } from './sugo-torzs.js';

/** Kill-switch: false → nincs tár, a súgószöveg mindig élőben jön (a config `enabled` mező NEM kapcsol ki semmit). */
export const SUGO_TAR_BE = true;
/** Ennyi napig számít frissnek a tárolt szöveg — addig nem töltjük le újra. */
export const SUGO_FRISS_NAP = 7;
/**
 * A kinyerő verziója (a .json `kinyero` mezője). 2 = csak a cikk törzse (12-15, core/sugo-torzs.js). Ha a kinyerés vagy a
 * hosszkorlát változik, EMELD: a régi verzióval tárolt szöveg nem számít frissnek (tartaléknak megmarad), és az emiatt
 * eltérő lenyomat nem jelez kiadói változást (`valtozott`). 3 = a levágott vég korlát-mondatai is (12-31, core/forras-veg.js).
 */
export const KINYERO = 3;
/**
 * Ennél rövidebb élő lap NEM súgócikk (JS-héj, süti- vagy ellenőrző lap, hibalap 200-as kóddal): nem írjuk a tárba,
 * mert felülírná a jó tárolt szöveget, hamis `valtozott`-at jelezne, és 7 napig „frissnek” számítana.
 * Ugyanennyi a core/sugo-proba.js MIN_HOSSZ-a (olvasható súgó alsó határa).
 */
export const MIN_TAR_HOSSZ = 300;

const NAP_MS = 86400000;

// A tár gyökere ugyanúgy, mint a core/forras-cache.js-ben (FORRAS_TAR_DIR vagy <repó>/_forrasok), alatta `sugo/`.
// Teszt / más hely: SUGO_TAR_DIR.
const tarGyoker = () => process.env.FORRAS_TAR_DIR || FORRAS_TAR_DIR;
const mappa = dir => dir || process.env.SUGO_TAR_DIR || join(tarGyoker(), 'sugo');

const sha16 = s => createHash('sha256').update(String(s)).digest('hex').slice(0, 16);

/**
 * Normalizált URL: https, kisbetűs host, query és # nélkül, záró perjel nélkül. Nem https / hibás → null.
 * A query (pl. ?hl=en) eldobása MOST helyes, mert csak angol súgót tárolunk; ha egyszer nyelvenként tároljuk
 * (spec 8.2), a nyelvnek bele kell kerülnie a kulcsba, különben a nyelvi változatok felülírnák egymást.
 */
function normalizalt(url) {
  try {
    const p = new URL(String(url || '').trim());
    if (p.protocol !== 'https:') return null;
    return { host: p.hostname.toLowerCase(), ut: p.pathname.replace(/\/+$/, '') };
  } catch { return null; }
}

/** A súgócikk tár-kulcsa: a normalizált URL sha256-jának első 16 hexa jegye. Nem https URL → null. */
export function sugoTarKulcs(url) {
  const n = normalizalt(url);
  return n ? sha16(n.host + n.ut) : null;
}

// A host a `new URL`-ból jön (csak betű, szám, pont, kötőjel), de a fájlnévbe kerülés előtt még egyszer szűrjük.
const JO_HOST = /^[a-z0-9.-]+$/;
function utak(url, dir) {
  const n = normalizalt(url);
  if (!n || !JO_HOST.test(n.host)) return null;
  const kulcs = sha16(n.host + n.ut);
  const d = join(mappa(dir), n.host);
  return { d, txt: join(d, `${kulcs}.txt`), json: join(d, `${kulcs}.json`) };
}

/**
 * Tárolható-e a cím: jóváhagyott súgó, VAGY (felfedezett forrás) a megadott eszköz saját hostján álló, súgó-jellegű
 * cím. A felfedezett engedély MINDEN híváskor újra fut — a téma jelölése önmagában nem elég.
 */
const tarolhato = (url, felfedezettEszkoz) =>
  engedelyezett(url) || (!!felfedezettEszkoz && felfedezettEngedelyezett(url, felfedezettEszkoz));

/**
 * A súgócikk a privát tárba. Csak jóváhagyott súgó URL-re ír (vagy `felfedezettEszkoz`-zel az eszköz saját hostjára). Ha a korábbi tárolt szöveg lenyomata eltér az újétól,
 * a `valtozott` mezőbe a mostani idő kerül (azonos újraletöltés a régi `valtozott`-at megtartja).
 * @returns {boolean} sikerült-e (hiba esetén false, kivétel soha)
 */
export function sugoTarIr(url, adat, opciok) {
  try {
    // a destrukturálás a try-on BELÜL: null / hibás argumentum sem dobhat (a tár hibája nem állíthat meg futást)
    const { cim, szoveg } = adat || {};
    const { dir, most = Date.now(), felfedezettEszkoz } = opciok || {};
    if (!tarolhato(url, felfedezettEszkoz) || !String(szoveg || '').trim()) return false;
    const u = utak(url, dir);
    if (!u) return false;
    const ido = new Date(most).toISOString();
    const hash = sha16(szoveg);
    let regi = null;
    try { regi = JSON.parse(readFileSync(u.json, 'utf-8')); } catch { /* nincs / sérült → nincs mihez hasonlítani */ }
    const meta = { url: String(url), cim: String(cim || ''), letoltve: ido, hash, hossz: String(szoveg).length, kinyero: KINYERO };
    if (regi?.hash && regi.hash !== hash && regi.kinyero === KINYERO) meta.valtozott = ido;
    else if (regi?.valtozott) meta.valtozott = regi.valtozott;
    mkdirSync(u.d, { recursive: true });
    writeFileSync(u.txt, String(szoveg), 'utf-8');
    writeFileSync(u.json, JSON.stringify(meta, null, 2), 'utf-8');
    return true;
  } catch { return false; }
}

/**
 * A tárolt súgócikk. Nincs / sérült meta / hiányzó vagy a lenyomatnak nem megfelelő szöveg → null.
 * @returns {{szoveg: string, cim: string, letoltve: string, hash: string, kinyero: number} | null}
 */
export function sugoTarOlvas(url, opciok) {
  try {
    const { dir } = opciok || {};
    const u = utak(url, dir);
    if (!u) return null;
    const meta = JSON.parse(readFileSync(u.json, 'utf-8'));
    const szoveg = readFileSync(u.txt, 'utf-8');
    if (!szoveg.trim() || !meta?.hash || sha16(szoveg) !== meta.hash) return null;
    return { szoveg, cim: String(meta.cim || ''), letoltve: String(meta.letoltve || ''), hash: meta.hash, kinyero: Number(meta.kinyero) || 1 };
  } catch { return null; }
}

/**
 * Két host ugyanahhoz a regisztrált doménhez tartozik-e (a cég saját átirányítása: agent.minimax.io → code.minimax.io).
 * Egyszerű: az utolsó 2 címke (ország-kódos „co.uk”-féle végződésnél 3). Nem https / hibás cím → false.
 */
function azonosCeg(hostA, hostB) {
  const reg = h => {
    const c = String(h || '').toLowerCase().split('.').filter(Boolean);
    const harom = c.length >= 3 && c[c.length - 1].length === 2 && ['co', 'com', 'org', 'net', 'gov', 'edu', 'ac'].includes(c[c.length - 2]);
    return c.slice(harom ? -3 : -2).join('.');
  };
  return !!hostA && !!hostB && reg(hostA) === reg(hostB);
}

/**
 * MARKDOWN-TARTALÉK (súgókereső 2. javítókör, 2026-11-19): egyes dokumentációs oldalak (Next.js-héj, pl. a MiniMax Code
 * `agent.minimax.io/docs/code/...`) a HTML-ben csak „page scaffolding”-ot / az olvasható szöveg után konfig-JSON-t adnak; a tiszta szöveg a `<url>.md` címen van
 * (301 → code.minimax.io/.../welcome.md, 200 text/markdown). Csak akkor hívjuk, ha az URL már tárolható (jóváhagyott vagy
 * felfedezett, az eszköz saját hostján álló súgó) ÉS a HTML-ből kinyert szöveg túl rövid (MIN_TAR_HOSSZ alatt) VAGY JSON-szennyezett
 * (jsonSzennyezett) — a jól működő lapokon semmi nem változik. Elfogadás: 200, `text/markdown` vagy `text/plain` content-type (a HTML-t nem), https és a
 * végcím a kért oldal cégének SAJÁT domainjén (az átirányítás követve is), és a kinyert szöveg legalább MIN_TAR_HOSSZ hosszú.
 * A forrás-URL (amit az engedély ellenőriz és a tár kulcsol) változatlanul az eredeti, tool-hostú cím marad.
 * Hiba / bármi nem stimmel → null (a hívó a régi eredménnyel megy tovább). Soha nem dob.
 */
async function markdownTartalek(url, fetchFn) {
  try {
    const n = new URL(url);
    if (n.protocol !== 'https:') return null;
    const ut = n.pathname.replace(/\/+$/, '');
    if (!ut || /\.(md|markdown|txt)$/i.test(ut)) return null;
    const mdUrl = `${n.origin}${ut}.md`;
    const r = await fetchFn(mdUrl, { headers: { 'User-Agent': UA, 'Accept': 'text/markdown, text/plain;q=0.9', 'Accept-Language': 'en-US,en;q=0.9' }, signal: AbortSignal.timeout(30000) });
    if (!r?.ok) return null;
    const ct = String(r.headers?.get?.('content-type') || '').toLowerCase();
    if (!/^(text\/markdown|text\/plain)\b/.test(ct)) return null;
    const veg = new URL(r.url || mdUrl);
    if (veg.protocol !== 'https:' || !azonosCeg(veg.hostname, n.hostname)) return null;
    const nyers = String(await r.text());
    if (/^\s*<(!doctype|html|head|body)\b/i.test(nyers)) return null;   // HTML, csak rossz fejléccel
    const szoveg = nyers.replace(/\s+/g, ' ').trim().slice(0, SUGO_MAX_KAR);
    if (szoveg.length < MIN_TAR_HOSSZ) return null;
    const cim = (nyers.match(/^#\s+(.+)$/m) || [])[1]?.replace(/\s+/g, ' ').trim();
    return { szoveg, cim };
  } catch { return null; }
}

/**
 * A kinyert szöveg JSON-szennyezett-e: legalább 3 `{"kulcs":` kezdet. Mért eset (11-19): a Mintlify-oldalak (MiniMax Code docs) HTML-je
 * az olvasható szöveg után egy `<template data-mint="manifest">` JSON-blobot tartalmaz, amit a HTML→szöveg átalakítás nem hagy el —
 * így a szöveg NEM rövid (kitölti a keretet), mégis csak töredéke valódi szöveg, a többi konfig-JSON.
 */
const JSON_KULCS = /\{"[A-Za-z$_][\w$]*":/g;
export const jsonSzennyezett = szoveg => (String(szoveg || '').match(JSON_KULCS) || []).length >= 3;

/**
 * Élő letöltés tárolható URL-re: HTML-ből; ha az 200-as, de rövid (JS-héj) VAGY JSON-szennyezett (Mintlify/Next.js manifest),
 * a `.md` változat (markdownTartalek). A `.md` hibája / elutasítása esetén a HTML-eredmény marad (régi viselkedés).
 */
async function eloLetoltes(url, fetchFn) {
  const r = await cikkSzoveg(url, fetchFn);
  if (!r) return r;
  const szoveg = String(r.szoveg || '').trim();
  if (szoveg.length >= MIN_TAR_HOSSZ && !jsonSzennyezett(szoveg)) return r;
  const md = await markdownTartalek(url, fetchFn);
  return md ? { szoveg: md.szoveg, cim: md.cim || r.cim } : r;
}

/**
 * A súgócikk szövege, sorrendben: friss tár (≤ frissNap) → élő letöltés (siker: tárba ír) → régi tár → null.
 * Nem tárolható URL (nem jóváhagyott és nincs érvényes `felfedezettEszkoz`, vagy kikapcsolt tár): csak élő letöltés, tárolás nélkül.
 * @returns {Promise<{szoveg: string, cim: string, honnan: 'tar'|'elo'|'regi-tar'} | null>}
 */
export async function sugoSzoveg(url, opciok) {
  // SOHA nem dob: bármilyen váratlan hiba esetén a legjobb elérhető tartalék jön (olvasható régi tár, különben null),
  // a hívó pedig a meglévő módon „nincs súgó”-ként kezeli. A destrukturálás is a try-on belül van (null opció sem dob).
  let tarolt = null;
  try {
    const { fetchFn = fetch, dir, most = Date.now(), frissNap = SUGO_FRISS_NAP, felfedezettEszkoz } = opciok || {};
    if (!SUGO_TAR_BE || !tarolhato(url, felfedezettEszkoz)) {
      const r = await cikkSzoveg(url, fetchFn);
      return r ? { szoveg: r.szoveg, cim: r.cim, honnan: 'elo' } : null;
    }
    tarolt = sugoTarOlvas(url, { dir });
    const kor = tarolt ? most - Date.parse(tarolt.letoltve) : NaN;
    // kor >= 0: a jövőbeli `letoltve` (rossz óra, kézzel írt meta) nem lehet „örökké friss”
    if (tarolt && tarolt.kinyero === KINYERO && kor >= 0 && kor <= frissNap * NAP_MS) return { szoveg: tarolt.szoveg, cim: tarolt.cim, honnan: 'tar' };
    const r = await eloLetoltes(url, fetchFn);
    if (r && String(r.szoveg || '').trim().length >= MIN_TAR_HOSSZ) {
      sugoTarIr(url, r, { dir, most, felfedezettEszkoz });
      return { szoveg: r.szoveg, cim: r.cim, honnan: 'elo' };
    }
    // rövid élő lap (nem súgócikk): a tárat NEM írjuk felül — a jó régi szöveg jön, ha nincs, az élő eredmény tárolás nélkül
    if (tarolt) return { szoveg: tarolt.szoveg, cim: tarolt.cim, honnan: 'regi-tar' };
    if (r && String(r.szoveg || '').trim()) return { szoveg: r.szoveg, cim: r.cim, honnan: 'elo' };
    return null;
  } catch {
    return tarolt ? { szoveg: tarolt.szoveg, cim: tarolt.cim, honnan: 'regi-tar' } : null;
  }
}
