// ===================================================================
// 🔒 VISSZAELLENŐRZÉS-KAPU (2027-01-01, user: „ne kerüljön ki, ha nem lehet visszaellenőrizni, mert attól félek,
// hogy az kitaláció vagy torz cikk vagy útmutató!”)
// ===================================================================
// MIÉRT: az élő útmutatók átnézésekor 63 olyan volt, amelyhez a gép SEMMILYEN hivatalos forrást nem rögzített —
// mind általános („bármelyik MI-asszisztenssel”) téma, ezeket a horgony-kapu (core/horgony-valasztas.js) átengedte.
// Forrás nélkül egy állítás igazsága utólag sem dönthető el.
//
// SZABÁLY: útmutató csak akkor íródhat meg ÉS csak akkor jelenhet meg, ha jóváhagyott hivatalos súgócikkre épül
// (sugoForrasok), és a megjelenés pillanatában a súgó szövege olvasható is.
//   • nincs súgócikk        → NINCS_FORRAS: elutasítva, átdolgozásra sem megy (az átírás nem pótol forrást)
//   • van, de most nem jön le → VAR: a vázlat a helyén marad, a következő futás újrapróbálja
// A HÍR nem ide tartozik: az mindig a hivatalos hírforrásból készül, saját kapui vannak (core/forras-tema.js).
// MÁR ÉLŐ cikkhez ez a modul nem nyúl.
//
// HÍVJA: core/horgony-valasztas.js (témaválasztás), agents/ellenorzo (megjelenés), agents/ceo/escalate-guides.js
// (felülbírálás), agents/guide (ötletelés, átdolgozás, felújítás). Teszt: core/ellenorizheto.test.js
// KIKAPCSOLÁS: VISSZAELLENORZES_BE = false — csak user-döntéssel.
// ===================================================================
import { utmutatoE } from './guide-kind.js';
import { adatlap } from './termek-adatlap.js';
import { sugoForrasok } from './sugo-parositas.js';

export const VISSZAELLENORZES_BE = true;

/** Van-e a témának / cikknek (_meta) jóváhagyott hivatalos súgócikke? */
export function ellenorizheto(x) {
  return !VISSZAELLENORZES_BE || sugoForrasok(x).length > 0;
}

/** Ötletnél (még nincs súgócikke): van-e egyáltalán olyan hivatalos súgó, amelyikben kereshetünk hozzá? */
export function ellenorizhetoTema(t) {
  return ellenorizheto(t) || adatlap(t).horgonyKell;
}

/**
 * Megjelenhet-e az útmutató? @param meta a cikk _meta-ja · @param sugoDb hány súgószöveg jött le most · @param fajlnev a fájlnév is jelölheti az útmutatót
 * @returns {{kimehet:boolean, kod:null|'NINCS_FORRAS'|'VAR', ok:string}}
 */
export function megjelenhet(meta, sugoDb = 0, fajlnev = '') {
  if (!VISSZAELLENORZES_BE || !utmutatoE(fajlnev, { _meta: meta })) return { kimehet: true, kod: null, ok: '' };
  if (!ellenorizheto(meta)) return { kimehet: false, kod: 'NINCS_FORRAS', ok: 'nincs hozzá hivatalos súgócikk, ezért nem ellenőrizhető vissza' };
  if (!(Number(sugoDb) > 0)) return { kimehet: false, kod: 'VAR', ok: 'a hivatalos súgócikke most nem olvasható' };
  return { kimehet: true, kod: null, ok: '' };
}

/** Az elutasítás jelzése (core/auto-check-codes.js). */
export const NINCS_FORRAS_JELZES = 'GUIDE_NO_OFFICIAL_SOURCE: the guide is not based on an official help article, so its claims cannot be checked';

export default { VISSZAELLENORZES_BE, ellenorizheto, ellenorizhetoTema, megjelenhet, NINCS_FORRAS_JELZES };
