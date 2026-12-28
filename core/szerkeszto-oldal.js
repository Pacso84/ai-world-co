// ===================================================================
// 🪟 SZERKESZTŐABLAK — az új /video-cutter lap HTML + CSS-e (2026-12-17, Task 5)
// ===================================================================
//
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható („úgy működjön, mint egy
// videószerkesztő ablak”, „a lehetőségek ikonok legyenek!”, „ne a szín vigyen el, hanem a felépítése!”) → a hosszú
// űrlap helyett EGY szerkesztőablak: felül sáv (Új fájl · név · Súgó · Letöltés), balra az eszközlista, középen a
// videó, jobbra az eszköz panelje, alul az idősáv; telefonon (< 1024 px) oszlop: videó, állapotsor, idősáv, felcsúszó
// lap, alul 4 ikon. A felépítés a jóváhagyott vázlatból: .superpowers/brainstorm/1182-1797529670/content/vago-felepites-v2.html
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (5.1–5.3, 6.1)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 5)
//
// EZ CSAK A LAP: statikus HTML + CSS; a viselkedést a website/assets/free/vago/szerkeszto.js adja (Task 6–8), amit a
// régi lap ES5-betöltője (videovago-oldal.js betoltoJs) tölt be a képesség-ellenőrzés után. A vezérlő a DOM-szerződésre
// épül (az azonosítók mind pontosan egyszer — core/szerkeszto-oldal.test.js őrzi).
//
// ÉLESÍTÉS: SZERKESZTO_BE alapból HAMIS → a build a régi lapot írja ki (bájtra változatlanul). BE csak a user
// előnézet utáni „igen”-jére (Task 9).
//
// SZABÁLYOK: COOP/COEP TILOS · oldalanként EGY H1 és EGY hirdetés, a hirdetés a szerkesztőablak UTÁN · hu/es lapon nincs
// angol mondat · ár, összehasonlítás, „lájkolj/oszd meg” kérés NINCS · az MI-jelölés és az ígéret szó szerint (vago.ai,
// vago.promise) · semmit nem tárolunk · alapból MINDEN KI, a csendvágás is (12-25, user: a pipa csak ott legyen, ahol a látogató kapcsolt be valamit; semmi nem töltődik le kérés nélkül) · minden
// érintési cél ≥ 44 px · színek: akcentus #43705d (fehér betűvel 5,65:1), halvány szöveg #6b6454; sötét módban
// halvány #9a9388, akcentus-szöveg #7fb39b — a lap --accent-je (#5f8a76, fehérrel 3,9:1) a szerkesztőben NEM.
//
// DIZÁJN-KÖR 1 (2026-12-21): a user az előnézetre: „az ikonok pl zajszűrő, felirat stb… nagyon gagyi! kéne jobb dizájn!”
// → a jóváhagyott „D” irány (.superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/dizajn-D-minta.html, „Mind a három
// együtt”): új vonalas eszköz-ikonok (24-es rács, vonal 1,75), eszközönként saját szín (ESZK_SZIN: okker, palakék,
// szilva, agyag), asztalon a listában 80×50-es mini-előkép, a panel fején telt színes csempe. Az akcentus (#43705d:
// Letöltés, ▶, idősáv) marad; az eszközszín csak az eszköz saját elemein jelenik meg.
//
// TELJES NÉZET (2026-12-21): a user: „jó lenne ha látná a videóját is ne csak telefon nézetbe hanem teljes képen is! mint egy
// rendes szerkesztőben!” (a Google Flow-ra hivatkozva) → asztalon (≥ 1024 px) a fájl betöltésekor a szerkesztő kitölti az
// ablakot: felső sáv | eszközlista | sötét vászon a lehető legnagyobb videóval | panel | teljes szélességű idősáv; „✕ Vissza
// az oldalra” / Esc / a böngésző Vissza gombja a kártya-nézetbe visz (a munka marad), „⤢ Teljes nézet” vissza; a ⛶ a színpadot
// teljes képernyőre teszi (telefonon is). Csak CSS + állapot (data-teljes): a DOM-sorrend NEM változik. Vezérlő:
// website/assets/free/vago/teljes-nezet.js · brief: .superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/teljes-nezet-brief.md
//
// DARABOS CSÍK (2026-12-24, 2. kör): a user: „a sorrendbe rakás úgy nézzen ki, hogy egy hosszú egyenes és ezt lehessen feldarabolni és
// egérrel helyezgetni” → az idősáv fölött ✂ ⧉ 🗑 (telefonon ◀ ▶ is) + „Kész hossz”; a csík az idosav.js-ben, a műveletek a
// darabok.js-ben. Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.1, 5.4)
//
// DIZÁJN-KÖR 2 (2026-12-27): a user a mintarajzra: „kezdheted az új kinézetet a mintarajz szerint” → telefonon nyitott panelnél majdnem
// kétszer akkora előnézet (a vágógombok ilyenkor elbújnak, a ↶ ↷ ◫ ⛶ a ▶ sorában, a panel feje egysoros, bezáró nyíllal); asztalon
// nagyítható idősáv (szNagy…), rajta egész mondatok. Mintarajz: memoria/reports/szerkeszto-dizajn/.
//
// ZENE (2026-12-24, 2. kör, Task 4): a user 12-21-én: saját zene a videó alá, „elindítja a zenét ott ahol akarja és azt a részt tudja
// berakni” → 5. eszköz; a panel elemei data-z nevűek, a vezérlőjük a zene-panel.js (spec 5.2). A telefonos ikonsor hat eszközre készült.
// ===================================================================

import { betoltoJs, VAGO_UTAK, STILUSOK, NYELVEK, LICENCEK } from './videovago-oldal.js';
import { EQ_SAVOK, EQ_MAX_DB } from './szerkeszto-mag.js';

/** 🔒 Kapcsoló: az új szerkesztőablak élesben. KI = a régi lap változatlanul. Csak user-jóváhagyással `true` (Task 9). */
export const SZERKESZTO_BE = true;   // ✅ 2026-12-25, a user az előnézet után: „igen, élesítsd!”

/** 🖼 Kapcsoló: háttércsere a videón (2026-12-27; spec: docs/superpowers/specs/2026-12-27-video-hatter-design.md). KI = a lap bájtra a régi.
 *  BE: user, 2026-12-27 (előnézet után: „igen, kapcsold be”). Kikapcsolni csak user-döntéssel. A szöveg a videovago-szoveg.js `videoHatter` ágában: KI-nél a kliens sem kapja meg. */
export const VIDEO_HATTER_BE = true;

/** A szerkesztő vezérlője (ES-modul; a beágyazott ES5-betöltő tölti, a képesség-ellenőrzés után). */
export const SZERK_VEZERLO = '/assets/free/vago/szerkeszto.js';

/**
 * Az 1. rész eszközei (sorrend = a lista és az ikonsor sorrendje). `alap`: a kezdő állapot — 12-25 óta mind KI (a Csendek is),
 * a Felirat (41–77 MB-os modell), a Zajszűrés és a Hangszín KI. `opc`: a panel első sora (az első mindig a „Ki”).
 * Új eszköz = új bejegyzés itt + ikon (IKON) + szín (ESZK_SZIN) + mini-előkép (ELOKEP) + szöveg (szerk.eszk.<id>)
 * + panel-tartalom (panelTorzs).
 */
export const ESZKOZOK = [
  { id: 'csend', alap: 'ki', opc: ['ki', 'enyhe', 'kozepes', 'eros'] },
  { id: 'felirat', alap: 'ki', opc: ['ki', 'beegetve', 'srt'] },
  { id: 'zaj', alap: 'ki', opc: ['ki', 'be'] },
  { id: 'eq', alap: 'ki', opc: ['ki', 'tiszta', 'mely', 'sajat'] },
  { id: 'zene', alap: 'ki', opc: ['ki', 'be'] },
  { id: 'kep', alap: 'ki', opc: ['ki', 'auto', 'sajat'] }
];

/** 🖼 A hetedik eszköz, csak a VIDEO_HATTER_BE mögött. A szöveg opc-ját a szerkSzoveg rakja össze. */
export const HATTER_ESZKOZ = { id: 'hatter', alap: 'ki', opc: ['ki', 'elmosas', 'szin', 'kep'] };
const eszkozok = hatter => (hatter ? [...ESZKOZOK, HATTER_ESZKOZ] : ESZKOZOK);

/**
 * 🎨 Eszközszínek (dizájn-kör 1, a jóváhagyott „D” minta értékei). `vil`/`sot`: a felület-szín (ikon, csempe, előkép)
 * világos / sötét módban — ez nem szöveg, maradhat a minta színe. `vilSz`/`sotSz`: ha a szín SZÖVEG (a BE eszköz
 * állapota, a választó kijelölt gombja, a telefonos kijelölt felirat): a minta színe az ink felé keverve, amíg MINDEN
 * háttéren (kártya, paper-2, papír, 9 és 16 %-os eszköz-árnyalat) ≥ 4,5:1 — számolva, nem becsülve (a teszt újraszámolja).
 * Sötét módban a minta színe magában is átmegy (≥ 5,0:1), ott nincs külön szöveg-változat.
 */
export const ESZK_SZIN = {
  csend: { vil: '#a07a2c', vilSz: '#7c6026', sot: '#d2ad62', sotSz: '#d2ad62' },   // okker
  felirat: { vil: '#4f6f93', vilSz: '#496685', sot: '#8fb0d4', sotSz: '#8fb0d4' }, // palakék
  zaj: { vil: '#7d5d87', vilSz: '#76587f', sot: '#bb9bc4', sotSz: '#bb9bc4' },     // szilva
  eq: { vil: '#a85c3e', vilSz: '#935238', sot: '#dc8f6f', sotSz: '#dc8f6f' },      // agyag
  zene: { vil: '#a24e76', vilSz: '#8f4568', sot: '#dc93b4', sotSz: '#dc93b4' },    // mályva
  kep: { vil: '#2f7d86', vilSz: '#296c74', sot: '#74bcc4', sotSz: '#74bcc4' }      // türkiz
};
export const HATTER_SZIN = { vil: '#6c7a2b', vilSz: '#596523', sot: '#b4c46a', sotSz: '#b4c46a' };   // moha (a teszt ugyanúgy számolja)
/** Az egyszínű háttér kész színei; a nevük nyelvenként a videoHatter.szinek-ben, ugyanebben a sorrendben. */
export const HATTER_SZINEK = ['#ffffff', '#1c1c1e', '#2f7d86', '#e8dcc8', '#f2c14e', '#c9ddf2'];
/** Telt eszköz-csempén (panel-fej, BE ikon telefonon, ✓) az ikon/jel színe: világosban fehér, sötétben a sötét papír. */
export const ESZK_RA = { vil: '#ffffff', sot: '#17150f' };
/**
 * 🖥️ Teljes nézet (12-21): a színpad sötét „vászna” — a videó a Flow-hoz hasonlóan sötét háttéren ül. Világos módban a lap
 * --ink-je (#1c1a16), sötét módban egy fokkal a sötét papír (#17150f) alatt. `szoveg`: a vásznon álló szöveg (állapotsor, óra)
 * és a fókuszkeret színe — mindkét vásznon ≥ 4,5:1, az akcentusú ▶ ≥ 3:1 (a teszt számolja).
 * `csik` / `csikAlap`: a haladás-csík kitöltése és sávja a vásznon (12-21, átnézés Minor 4: a #43705d kitöltés a világosított
 * sávon csak ~1,7:1 volt) — a kitöltés a sávon ÉS a vásznon is ≥ 3:1 (nem-szöveges elem).
 */
export const SZINPAD = { vil: '#1c1a16', sot: '#0f0d09', szoveg: '#f0e9d8', csik: '#7fb39b', csikAlap: { vil: '#3b3830', sot: '#2b2822' } };

/** ✂️ A darabos csík jelei (12-24): a kijelölt darab kerete (az akcentus) és a beszúrásjelző — nem szöveg, ≥ 3:1 (a teszt számolja). */
export const CSIK_SZIN = { kijelol: { vil: '#43705d', sot: '#7fb39b' }, beszur: { vil: '#1c1a16', sot: '#f0e9d8' } };

const HATTER_LICENCEK = [['MediaPipe', 'https://github.com/google-ai-edge/mediapipe', 'Apache-2.0']];   // a felismerő és a modelljei (free/hatter-lib/, licenccel)

export const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// <script>-be ágyazott JSON: a „</” nem zárhatja le idő előtt a szkriptet
export const jsonBe = o => JSON.stringify(o).replace(/</g, '\\u003c');

// ── Ikonok: saját vonalas SVG (currentColor), a vázlat rajzai szerint; mindig felirat mellett, aria-hidden ──
export const svg = (d, extra = '') => `<svg class="sz-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" focusable="false"${extra}>${d}</svg>`;
// az eszköz-ikonok (dizájn-kör 1): a „D” minta i-csend / i-felirat / i-zaj / i-eq rajza — 24-es rács, vonal 1,75 (.sz-i--e)
export const eszkSvg = d => `<svg class="sz-i sz-i--e" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" focusable="false">${d}</svg>`;
export const IKON = {
  csend: eszkSvg('<path d="M3 9.5v5M6 7v10M9 10v4"/><path d="M15 8v8M18 10.5v3M21 9v6"/><path d="M12 4v2.2M12 10.9v2.2M12 17.8V20"/>'),
  felirat: eszkSvg('<rect x="2.8" y="4.5" width="18.4" height="15" rx="3.2"/><path d="M7 12.5h6.5M15.8 12.5H17M7 16h3M12.3 16H17"/>'),
  zaj: eszkSvg('<path d="M3 10.5v3M6.5 8v8M10 5.5v13M13.5 9v6"/><path d="M18.5 3.8l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z"/><path d="M18 14.5v4"/>'),
  eq: eszkSvg('<path d="M6 3.5v6M6 14.5v6M12 3.5v1.5M12 9.5v11M18 3.5v8.5M18 16.5v4"/><circle cx="6" cy="12" r="2.4"/><circle cx="12" cy="7.2" r="2.4"/><circle cx="18" cy="14.2" r="2.4"/>'),
  zene: eszkSvg('<path d="M9 17.6V6l10.5-2.4v11.7M9 9.9l10.5-2.4"/><circle cx="6.4" cy="17.6" r="2.6"/><circle cx="16.9" cy="15.3" r="2.6"/>'),
  // nap, félig telt koronggal: világosítás és kontraszt
  kep: eszkSvg('<circle cx="12" cy="12" r="4.4"/><path d="M12 7.6a4.4 4.4 0 010 8.8z" fill="currentColor"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>'),
  // ember a keretben, mögötte a cserélhető háttér
  hatter: eszkSvg('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="12" cy="10.6" r="2.7"/><path d="M6.8 20c.3-3.3 2.4-5.2 5.2-5.2s4.9 1.9 5.2 5.2M3.2 10.5L8 4.3M16 4.3l4.8 6.2"/>'),
  // a Zene panel gombjai: a meghallgatás ▶ / ■ (egyszerre egy látszik), és a gombostű
  hallgat: svg('<path class="sz-z-play" d="M8 5l11 7-11 7z" fill="currentColor"/><path class="sz-z-stop" d="M7 7h10v10H7z" fill="currentColor"/>'),
  innen: svg('<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0113 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>'),
  uj: svg('<path d="M12 5v14M5 12h14"/>'),
  sugo: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 .5c0 1.7-2.5 2-2.5 3.5M12 17h.01"/>'),
  letolt: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  megoszt: svg('<path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/>'),
  valassz: svg('<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M16 10l5-3v10l-5-3"/>'),
  vissza: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
  elore: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>'),
  elotte: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>'),
  play: svg('<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>'),
  // teljes nézet (12-21): ✕ vissza az oldalra · ⤢ teljes nézet · ⛶ teljes képernyő (a négy sarok)
  bezar: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  teljes: svg('<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'),
  kepernyo: svg('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  // a darabos csík gombjai (12-24): olló · két lap · kuka · ◀ ▶
  serult: eszkSvg('<path d="M12 4.2L21 19.5H3z"/><path d="M12 10v4.2M12 16.9v.2"/>'),   // ⚠️ sérült rész (12-27)
  vag: eszkSvg('<circle cx="7" cy="18" r="2.7"/><circle cx="17" cy="18" r="2.7"/><path d="M8.5 15.7L16.2 3.8M15.5 15.7L7.8 3.8"/>'),
  duplaz: eszkSvg('<rect x="8.5" y="8.5" width="12" height="12" rx="2.6"/><path d="M15.5 5.2A2.2 2.2 0 0013.3 3.5H5.8a2.3 2.3 0 00-2.3 2.3v7.5a2.2 2.2 0 001.7 2.2"/>'),
  torol: eszkSvg('<path d="M4 6.8h16M9.2 6.8V4.6a1.1 1.1 0 011.1-1.1h3.4a1.1 1.1 0 011.1 1.1v2.2M6.2 6.8l.9 12a1.8 1.8 0 001.8 1.7h6.2a1.8 1.8 0 001.8-1.7l.9-12M10.2 11v5.5M13.8 11v5.5"/>'),
  balra: eszkSvg('<path d="M14.5 5.5L8 12l6.5 6.5"/>'),
  jobbra: eszkSvg('<path d="M9.5 5.5L16 12l-6.5 6.5"/>'),
  // idősáv-nagyítás (nagyító − / +) és a telefonos panel bezáró nyila (12-27)
  kicsinyit: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6"/>'),
  nagyit: svg('<circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21M7.5 10.5h6M10.5 7.5v6"/>'),
  le: svg('<path d="M6 9.5l6 6 6-6"/>'),
  hely: y => svg(`<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 ${y}h8"/>`)
};
const HELYEK = [['lent', 16], ['kozep', 12], ['fent', 8]];   // a felirat helye (core/videovago-mag.js feliratAlja) + a jel magassága

// ── Mini-előképek (dizájn-kör 1, a „D” minta rajzai): asztalon a lista-sorban az ikon helyett egy kis kép arról, mit csinál
// az eszköz a videóddal. A Csendek néma része NEM SVG-minta, hanem egy <i class="sz-kep-vag">, ami UGYANAZT a csíkozást kapja,
// mint az idősáv kivágott része (idosav.js .ids-vag i) — a teszt a két deklarációt összeveti.
const kepSvg = d => `<svg class="sz-kep-svg" viewBox="0 0 74 46" aria-hidden="true" focusable="false">${d}</svg>`;
const ELOKEP = {
  csend: '<i class="sz-kep-vag"></i>' + kepSvg('<g stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M8 20v6M13 15v16M18 18v10M23 21v4"/><path d="M51 17v12M56 13v20M61 19v8M66 21v4"/></g>'),
  felirat: kepSvg('<rect x="9" y="6" width="56" height="34" rx="4" fill="currentColor" opacity=".16"/><rect x="19" y="26" width="23" height="5" rx="2.5" fill="currentColor"/><rect x="45" y="26" width="10" height="5" rx="2.5" fill="currentColor" opacity=".55"/><rect x="25" y="33" width="24" height="3.6" rx="1.8" fill="currentColor" opacity=".55"/>'),
  zaj: kepSvg('<g stroke="currentColor" stroke-linecap="round" fill="none"><path stroke-width="1.4" opacity=".55" d="M6 21v4M9 18v9M12 20v6M15 16v13M18 19v7M21 17v11M24 20v5M27 18v9M30 21v4"/><path stroke-width="2.6" d="M42 21v4M48 14v18M54 18v10M60 12v22M66 20v6"/></g><path d="M33.5 23h4.5m-2-2.2 2.2 2.2-2.2 2.2" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'),
  eq: kepSvg('<g fill="currentColor"><rect x="11" y="24" width="7" height="14" rx="2" opacity=".35"/><rect x="22" y="16" width="7" height="22" rx="2" opacity=".35"/><rect x="33" y="12" width="7" height="26" rx="2" opacity=".35"/><rect x="44" y="18" width="7" height="20" rx="2" opacity=".35"/><rect x="55" y="26" width="7" height="12" rx="2" opacity=".35"/></g><path d="M14.5 24C21 14 28 12 36.5 12S50 15 58.5 26" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round"/>'),
  // fent a videó hangja, alatta végig a zene sávja, a szélein elhalkulva
  zene: kepSvg('<path d="M9 14v4M15 10v12M21 13v6M27 8v16M33 12v8M39 14v4M45 9v14M51 12v8M57 14v4M63 11v10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".5"/><path d="M7 40l10-9h40l10 9z" fill="currentColor"/>'),
  // ugyanaz a táj kétszer: balra fakón, jobbra erősen
  kep: kepSvg('<g fill="currentColor"><g opacity=".35"><circle cx="16" cy="14" r="4"/><path d="M6 38l11-14 7 8 5-5 5 5v6z"/></g><circle cx="50" cy="14" r="4"/><path d="M40 38l11-14 7 8 5-5 5 5v6z"/></g><path d="M37 7v32" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3" stroke-linecap="round"/>'),
  // az ember erős, mögötte a háttér halvány
  hatter: kepSvg('<g fill="currentColor"><g opacity=".3"><rect x="9" y="5" width="56" height="36" rx="4"/><circle cx="54" cy="13" r="4"/></g><circle cx="33" cy="18" r="6"/><path d="M20 41c1-9 6-13.5 13-13.5S45 32 46 41z"/></g>')
};

/** A darabos csík gombjai; `tel`: csak telefonon látszik (asztalon a húzás a rendezés). Mind tiltva indul, a vezérlő engedi. */
const CSIK_GOMBOK = [['szVag', 'vag'], ['szDuplaz', 'duplaz'], ['szTorol', 'torol'], ['szBalra', 'balra', 'tel'], ['szJobbra', 'jobbra', 'tel']];
const csikGomb = (T, [id, k, tel]) =>
  `<button type="button" class="sz-csikg${tel ? ' sz-csikg--tel' : ''}" id="${id}" aria-label="${esc(T[k])}" title="${esc(T[k])}" disabled>${IKON[k]}<span>${esc(T[k])}</span></button>`;

/** Egy eszköz gombja (asztalon lista-sor, telefonon ikon). Az ikon/sor CSAK a panelt nyitja, állapotot nem vált (spec 5.3). */
function eszkozGomb(e, sz, fajta) {
  const s = sz.eszk[e.id];
  const be = e.alap !== 'ki';
  const nyitva = fajta === 'lista' && e.id === 'csend';   // asztalon a Csend panelje látszik induláskor
  const allId = (fajta === 'lista' ? 'szL-' : 'szI-') + e.id;
  const osztaly = fajta === 'lista' ? 'sz-eszk' : 'sz-ib';
  const pipa = '<span class="sz-pipa" aria-hidden="true">✓</span>';   // a BE állapot jele (a [data-be] mutatja)
  // asztalon a mini-előkép, telefonon (ott nem fér el) az ikon-csempe
  const kep = fajta === 'lista' ? `<span class="sz-kep">${ELOKEP[e.id]}${pipa}</span>` : `<span class="sz-ik">${IKON[e.id]}${pipa}</span>`;
  // telefonon hat eszköz fér egymás mellé: a hosszú név rövid alakja látszik (a felolvasott név a teljes)
  const nev = fajta === 'ikon' && s.rovid ? `<b class="sz-teljesnev">${esc(s.nev)}</b><b class="sz-rovid" aria-hidden="true">${esc(s.rovid)}</b>` : `<b>${esc(s.nev)}</b>`;
  return `<button type="button" class="${osztaly} sz-t-${e.id}" data-eszk="${e.id}"${be ? ' data-be' : ''} aria-expanded="${nyitva}" aria-controls="szPanel" aria-label="${esc(s.nev)}" aria-describedby="${allId}" title="${esc(s.nev)}">`
    + kep
    + `<span class="sz-eszk-sz">${nev}<small class="sz-allapot" id="${allId}">${esc(s.opc[e.alap])}</small></span></button>`;
}

/** A panel első sora: „Ki · …” választó (role=radiogroup), az alap kijelölve. */
function valaszto(e, sz, cimId) {
  const s = sz.eszk[e.id];
  return `<div class="sz-valaszto" role="radiogroup" aria-labelledby="${cimId}">${e.opc.map(o =>
    `<button type="button" role="radio" data-opc="${o}" aria-checked="${o === e.alap}" tabindex="${o === e.alap ? 0 : -1}">${esc(s.opc[o])}</button>`).join('')}</div>`;
}

/** Az 5 hangszín-csúszka (±EQ_MAX_DB, 1 dB-es lépés), a sávok a core/szerkeszto-mag.js EQ_SAVOK-ja szerint — a videóé és a zenéé. */
const hz = f => f >= 1000 ? (f / 1000) + ' kHz' : f + ' Hz';
const eqCsuszkak = s => `<p class="sz-mag">${esc(s.sajatTipp)}</p>
          <div class="sz-eq-savok">${EQ_SAVOK.map((sav, i) =>
            `<label class="sz-eq-sav"><input type="range" min="-${EQ_MAX_DB}" max="${EQ_MAX_DB}" step="1" value="0" data-sav="${i}" aria-label="${esc(s.savNev[i])}"><span>${esc(s.savNev[i])}</span><small>${hz(sav.f)}</small><b class="sz-eq-db" aria-hidden="true">0 dB</b></label>`).join('')}</div>`;

/** „Csak a zene” alatt a Zajszűrés és a Hangszín panelen ez a mondat mondja meg, miért halvány. */
const hatastalan = sz => `<p class="sz-info sz-hatastalan" hidden>${esc(sz.eszk.zene.hatastalan)}</p>`;

/** A Zene panel (spec 5.2). Az elemeket a zene-panel.js a data-z nevükön éri el. */
function zeneTorzs(sz) {
  const s = sz.eszk.zene;
  const gomb = (z, ikon, szoveg, osztaly = 'mas') => `<button type="button" class="sz-gomb sz-gomb--${osztaly}" data-z="${z}">${ikon}<span class="sz-gomb-l">${esc(szoveg)}</span></button>`;
  const csuszka = (z, sor, nev, ertek) => `<label class="sz-zcsuszka" data-z="${sor}"><span>${esc(nev)}</span><b data-z="${z}Ki" aria-hidden="true">${ertek}%</b><input type="range" min="0" max="100" step="1" value="${ertek}" data-z="${z}" aria-label="${esc(nev)}"></label>`;
  const kapcsolo = (z, nev) => `<button type="button" class="sz-zkapcs" role="switch" aria-checked="false" data-z="${z}"><span>${esc(nev)}</span><i aria-hidden="true"></i></button>`;
  return `<input type="file" class="sz-rejtett" data-z="fajl" accept="audio/*" tabindex="-1" aria-label="${esc(s.valassz)}">
        <p class="sz-info" data-z="uzenet" role="status"></p>
        <div class="sz-zures" data-z="ures">
          <p class="sz-mag">${esc(s.magyaraz)}</p>
          ${gomb('valassz', IKON.zene, s.valassz, 'fo')}
          <p class="sz-mag"><span class="sz-zhuzd">${esc(s.huzd)} </span><span data-z="korlat"></span></p>
        </div>
        <div class="sz-zdal" data-z="dal" hidden>
          <p class="sz-znev"><b data-z="nev"></b> <span data-z="hossz"></span></p>
          ${gomb('csere', '', s.csere)}${gomb('torol', '', s.torol)}
        </div>
        <div class="sz-zbe" data-z="be" hidden>
          <div class="sz-zresz">
            <div class="sz-zhullam" data-z="hullam"><svg viewBox="0 0 399 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path data-z="ut" d=""/></svg><div class="sz-zablak" data-z="ablak" role="slider" tabindex="0" aria-label="${esc(s.ablak)}" aria-valuemin="0"></div><i class="sz-zfej" data-z="fej" hidden></i></div>
            <p class="sz-info" data-z="resz"></p>
            <div class="sz-zketto">${gomb('hallgat', IKON.hallgat, s.hallgat)}${gomb('innen', IKON.innen, s.innen)}</div>
            <p class="sz-mag">${esc(s.tipp)}</p>
          </div>
          <div class="sz-zresz" data-z="ismetlesDoboz" hidden>${kapcsolo('ismetles', s.ismetles)}<p class="sz-mag">${esc(s.ismetlesTipp)}</p></div>
          <div class="sz-zresz">${csuszka('hangero', 'zeneSor', s.hangero, 40)}${csuszka('videoHangero', 'videoSor', s.videoHangero, 100)}${kapcsolo('csakZene', s.csakZene)}</div>
          <div class="sz-zresz">
            <p class="sz-cimke" id="szZeneEqC">${esc(s.eqCim)}</p>
            <div class="sz-valaszto" data-z="eq" role="radiogroup" aria-labelledby="szZeneEqC">${['ki', 'halk', 'elenk', 'sajat'].map((o, i) =>
              `<button type="button" role="radio" data-opc="${o}" aria-checked="${i === 0}" tabindex="${i ? -1 : 0}">${esc(s.eqOpc[o])}</button>`).join('')}</div>
            <div class="sz-eq" data-z="eqSajat" hidden>${eqCsuszkak(sz.eszk.eq)}</div>
          </div>
        </div>
        <p class="sz-figy"><span aria-hidden="true">⚠️</span> ${esc(s.jog)}</p>`;
}

/** A Kép panel (spec 5.3). Az elemeket a kep-panel.js a data-k nevükön éri el. */
function kepTorzs(sz) {
  const s = sz.eszk.kep;
  const csuszka = (k, min) => `<label class="sz-zcsuszka"><span>${esc(s[k])}</span><b data-k="${k}Ki" aria-hidden="true">0</b><input type="range" min="${min}" max="100" step="1" value="0" data-k="${k}" aria-label="${esc(s[k])}"></label>`;
  return `<p class="sz-info" data-k="nincs" hidden>${esc(s.nincs)}</p>
        <p class="sz-mag">${esc(s.magyaraz)}</p>
        <p class="sz-info" data-k="uzenet" role="status"></p>
        <div class="sz-zresz" data-k="be" hidden>
          ${csuszka('fenyero', -100)}${csuszka('elesseg', 0)}${csuszka('kontraszt', -100)}${csuszka('szinek', -100)}
          <button type="button" class="sz-gomb sz-gomb--mas" data-k="alap" disabled><span class="sz-gomb-l">${esc(s.alap)}</span></button>
          <p class="sz-mag">${esc(s.tipp)}</p>
        </div>`;
}

/** 🖼 A Háttér panel. Az elemeket a hatter-panel.js a data-k / data-hatter-* nevükön éri el; a sorokból egyszerre egy látszik. */
function hatterTorzs(sz) {
  const s = sz.eszk.hatter;
  return `<p class="sz-info" data-k="hatter-nincs" hidden>${esc(s.nincsGpu)}</p>
        <p class="sz-mag">${esc(s.leiras)}</p>
        <p class="sz-info" data-k="hatter-allapot" role="status" aria-live="polite"></p>
        <div class="sz-zresz" data-hatter-sor="elmosas" hidden>
          <label class="sz-zcsuszka"><span>${esc(s.ero)}</span><b data-k="hatter-ero-ki" aria-hidden="true">50</b><input type="range" min="0" max="100" step="1" value="50" data-k="hatter-ero" aria-label="${esc(s.ero)}"></label>
        </div>
        <div class="sz-zresz" data-hatter-sor="szin" hidden>
          <div class="sz-hszinek">${HATTER_SZINEK.map((c, i) => `<button type="button" data-hatter-szin="${c}" aria-label="${esc(s.szinek[i])}" title="${esc(s.szinek[i])}" aria-pressed="false" style="background:${c}"></button>`).join('')}</div>
          <label class="sz-hsajat"><span>${esc(s.sajatSzin)}</span><input type="color" value="#2f7d86" data-k="hatter-szin"></label>
        </div>
        <div class="sz-zresz" data-hatter-sor="kep" hidden>
          <input type="file" class="sz-rejtett" data-k="hatter-fajl" accept="image/*" tabindex="-1" aria-label="${esc(s.valassz)}">
          <button type="button" class="sz-gomb sz-gomb--mas" data-k="hatter-kepgomb">${IKON.hatter}<span class="sz-gomb-l">${esc(s.valassz)}</span></button>
        </div>
        <p class="sz-meret">${esc(s.letolt)}</p>
        <p class="sz-figy" data-k="hatter-jeloles" hidden><span aria-hidden="true">⚠️</span> ${esc(s.jeloles)}</p>`;
}

/** Az eszközök panel-tartalma a választósor alatt. */
function panelTorzs(id, sz, v) {
  const s = sz.eszk[id];
  if (id === 'csend') {
    return `<p class="sz-mag">${esc(s.magyaraz)}</p>
        <p class="sz-info" data-info="csend"></p>
        <p class="sz-mag" id="szCsendTipp" hidden>${esc(sz.csik.csendTipp)}</p>`;
  }
  if (id === 'felirat') {
    const ful = (k, i) => `<button type="button" role="tab" data-ful="${k}" id="szFulG-${k}" aria-controls="szFul-${k}" aria-selected="${i === 0}">${esc(s.ful[k])}</button>`;
    return `<p class="sz-meret" id="szMeret"></p>
        <p class="sz-mag">${esc(s.magyaraz)}</p>
        <div class="sz-fulek" role="tablist">${['szoveg', 'kinezet', 'nyelv'].map(ful).join('')}</div>
        <div class="sz-fulpanel" role="tabpanel" id="szFul-szoveg" data-fulpanel="szoveg" aria-labelledby="szFulG-szoveg">
          <div class="sz-mondatok" id="szMondatok"><p class="sz-ures">${esc(s.uresMondat)}</p></div>
        </div>
        <div class="sz-fulpanel" role="tabpanel" id="szFul-kinezet" data-fulpanel="kinezet" aria-labelledby="szFulG-kinezet" hidden>
          <p class="sz-cimke" id="szStilusC">${esc(v.stilus)}</p>
          <div class="sz-stilus" id="szStilus" role="group" aria-labelledby="szStilusC">${STILUSOK.map((k, i) =>
            `<button type="button" class="sz-csempe sz-csempe--${k}" data-stilus="${k}" aria-pressed="${i === 0}"><span class="sz-csempe-minta">${esc(v.stilusPelda)}</span><span class="sz-csempe-nev">${esc(v.stilusOpt[k])}</span></button>`).join('')}</div>
          <div class="sz-hely" id="szHely" role="group" aria-labelledby="szFulG-kinezet">${HELYEK.map(([k, y], i) =>
            `<button type="button" data-hely="${k}" aria-pressed="${i === 0}">${IKON.hely(y)}<span>${esc(s.hely[k])}</span></button>`).join('')}</div>
        </div>
        <div class="sz-fulpanel" role="tabpanel" id="szFul-nyelv" data-fulpanel="nyelv" aria-labelledby="szFulG-nyelv" hidden>
          <label class="sz-cimke" for="szNyelv">${esc(v.nyelv)}</label>
          <select class="sz-select" id="szNyelv">${NYELVEK.map(k => `<option value="${k}"${k === v.nyelvAlap ? ' selected' : ''}>${esc(v.nyelvOpt[k])}</option>`).join('')}</select>
        </div>
        <button type="button" class="sz-gomb sz-gomb--mas" id="szSrt" hidden>${IKON.letolt}<span class="sz-gomb-l">${esc(sz.srtLetolt)}</span></button>
        <p class="sz-figy"><span aria-hidden="true">⚠️</span> ${esc(v.ai)}</p>`;
  }
  if (id === 'zaj') {
    return `${hatastalan(sz)}<p class="sz-mag">${esc(s.magyaraz)}</p>
        <div class="sz-hallgat" data-nemul>
          <button type="button" class="sz-gomb sz-gomb--mas" id="szZajEredeti">${esc(s.eredeti)}</button>
          <button type="button" class="sz-gomb sz-gomb--mas" id="szZajSzurt" disabled>${esc(s.szurve)}</button>
        </div>`;
  }
  if (id === 'zene') return zeneTorzs(sz);
  if (id === 'kep') return kepTorzs(sz);
  if (id === 'hatter') return hatterTorzs(sz);
  return `${hatastalan(sz)}<p class="sz-mag">${esc(s.magyaraz)}</p>
        <div class="sz-eq" id="szEqSajat" data-nemul hidden>${eqCsuszkak(s)}
        </div>`;
}

// ── A LAP SAJÁT KINÉZETE ─────────────────────────────────────────────────────
// A közös fx- osztályok (fejléc, jelvény, papírlap) a style.css-ből jönnek; minden más itt. A színek a lap változóiból
// (--paper, --card, --paper-2, --ink, --line…, sötét módban maguktól sötétek) + a szerkesztő saját változói (--sz-…).
// Asztal (≥ 1024 px): rács; telefon (< 1024 px): oszlop, a kész állapot 100svh magas, a panel alulról felcsúszó lap.
// Eszközszín (dizájn-kör 1): az eszköz elemein (lista-sor, ikon, panel, bemutató-kártya) a .sz-t-<id> osztály adja a
// --sz-c (felület), --sz-c-szoveg (szöveg, ≥ 4,5:1) és --sz-c-ra (telt csempén az ikon) változót — az ESZK_SZIN-ből.
const szinSzabaly = (sel, c, sz, ra) => `${sel} { --sz-c: ${c}; --sz-c-szoveg: ${sz}; --sz-c-ra: ${ra}; }`;
const szinCss = szinek => Object.entries(szinek).map(([id, c]) => szinSzabaly('.sz-t-' + id, c.vil, c.vilSz, ESZK_RA.vil) + '\n'
  + szinSzabaly('[data-theme="dark"] .sz-t-' + id, c.sot, c.sotSz, ESZK_RA.sot)).join('\n');
const SZIN_CSS = szinCss(ESZK_SZIN);
// A sötét vászon (teljes nézet + ⛶ teljes képernyő): ugyanaz a szabálykészlet három helyre — asztali teljes nézetben a
// színpadra, és a teljes képernyős színpadra (:fullscreen + a régebbi Safari -webkit- alakja; külön szabályként, mert egy
// ismeretlen álosztály a vesszős listában az egész szabályt érvénytelenítené). A vásznon a szöveg és a fókuszkeret világos.
export const sotetSzinpad = sel => `${sel} { background: var(--sz-szinpad); color: var(--sz-szinpad-szoveg); }
${sel} .sz-rav { color: var(--ink); }
${sel} .sz-sav { background: var(--sz-szinpad-csik-alap); }
${sel} .sz-sav > i { background: var(--sz-szinpad-csik); }
${sel} .sz-video canvas { border-radius: 8px; }
${sel} .sz-sarok button { box-shadow: 0 0 0 1px rgba(255, 255, 255, .16), 0 1px 4px rgba(0, 0, 0, .4); }
${sel} button:focus-visible { outline-color: var(--sz-szinpad-szoveg); }`;
const SOTET_SZINPAD = [
  '@media (min-width: 1024px) {\n' + sotetSzinpad('#szApp[data-teljes] .sz-szinpad') + '\n}',
  sotetSzinpad('.sz-szinpad:fullscreen'),
  sotetSzinpad('.sz-szinpad:-webkit-full-screen'),
  sotetSzinpad('.sz-szinpad[data-kepernyo]')
].join('\n');
// ⛶ Teljes képernyő (12-25, user: „legyen teljes képernyős mód is”): a videó az egész képernyőn, alatta ▶ + óra + tekerősáv + kilépés.
// Harmadik alakja a data-kepernyo: ahol a böngésző nem enged teljes képernyőt (iPhone), a színpad tölti ki az ablakot (teljes-nezet.js).
const kepernyos = sel => `#szApp ${sel} { display: flex; padding: max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left)); }
#szApp ${sel} .sz-rav { display: none; }
#szApp ${sel} .sz-lejatszo { align-self: stretch; margin: 0; }
#szApp ${sel} .sz-tekero { display: block; flex: 1; min-width: 60px; height: 44px; margin: 0; accent-color: var(--sz-szinpad-csik); }`;
const KEPERNYO = ['.sz-szinpad:fullscreen', '.sz-szinpad:-webkit-full-screen', '.sz-szinpad[data-kepernyo]'].map(kepernyos).join('\n')
  + `\n#szApp .sz-szinpad[data-kepernyo] { position: fixed; inset: 0; z-index: 130; }\nhtml[data-sz-kepernyo], html[data-sz-kepernyo] body { overflow: hidden; }`;
const CSS = `
.sz-page { --sz-akc: #43705d; --sz-akc-szoveg: #43705d; --sz-halvany: #6b6454; --sz-feher: #fff; --sz-csempe: #1b1b1b; --sz-kiemel: #ffd400; --sz-fej: #c0392b; --sz-arany: #b08a3e;
  --sz-c: var(--sz-akc); --sz-c-szoveg: var(--sz-akc-szoveg); --sz-c-ra: var(--sz-feher); --sz-szinpad: ${SZINPAD.vil}; --sz-szinpad-szoveg: ${SZINPAD.szoveg};
  --sz-szinpad-csik: ${SZINPAD.csik}; --sz-szinpad-csik-alap: ${SZINPAD.csikAlap.vil}; --sz-kijelol: ${CSIK_SZIN.kijelol.vil}; --sz-beszur: ${CSIK_SZIN.beszur.vil}; --sz-serult: #c2410c; --sz-serult-szoveg: #b23a0a; }
[data-theme="dark"] .sz-page { --sz-akc-szoveg: #7fb39b; --sz-halvany: #9a9388; --sz-szinpad: ${SZINPAD.sot}; --sz-szinpad-csik-alap: ${SZINPAD.csikAlap.sot}; --sz-kijelol: ${CSIK_SZIN.kijelol.sot}; --sz-beszur: ${CSIK_SZIN.beszur.sot}; --sz-serult-szoveg: #ff9a5c; }
${SZIN_CSS}
.sz-page [hidden] { display: none !important; }
.sz-top { padding-bottom: 4px; }
.sz-top .fx-h1 { font-size: clamp(28px, 3.8vw, 44px); }
.sz-top .fx-lead { margin-bottom: 6px; font-size: 17px; }
.sz-akta-sor { display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.sz-akta-sor li { display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0; font-size: 12.5px; font-weight: 700; line-height: 1.2; text-align: center; color: var(--ink); }
.sz-hiany { margin: 18px 0; padding: 16px 18px; border: 2px solid var(--c-creative, #b7791f); border-radius: 16px; background: color-mix(in srgb, var(--c-creative, #b7791f) 14%, var(--card)); color: var(--ink); font-size: 17px; font-weight: 700; line-height: 1.45; }
.sz-hiany p { margin: 0 0 12px; }
.sz-rejtett { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0; }
svg.sz-i { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; flex: none; }
svg.sz-i--e { width: 25px; height: 25px; stroke-width: 1.75; }   /* az eszköz-ikonok a „D” minta szerint */

/* gombok — a saját akcentussal (fehér betűvel 5,65:1) */
.sz-gomb { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; min-width: 44px; padding: 0 16px; border: 0; border-radius: 999px; font: inherit; font-size: 15px; font-weight: 700; line-height: 1.2; cursor: pointer; white-space: nowrap; }
.sz-gomb--fo { background: var(--sz-akc); color: var(--sz-feher); }
.sz-gomb--mas { background: var(--paper-2); color: var(--ink); }
.sz-gomb:disabled { cursor: default; opacity: .6; }
/* a teljes nézet gombjai (✕ Vissza az oldalra, ⤢ Teljes nézet) CSAK asztalon látszanak — lásd a min-width: 1024px blokkot */
.sz-teljes-gomb { display: none; }
.sz-page button:focus-visible, .sz-page select:focus-visible, .sz-page input:focus-visible, .sz-page textarea:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; }

/* ── a szerkesztőablak (asztal) ── */
.sz-app { position: relative; display: grid; grid-template-columns: 240px 1fr 320px; grid-template-rows: 60px 1fr 214px;
  grid-template-areas: "fej fej fej" "oldal szinpad panel" "oldal ido ido"; height: min(78vh, 760px); min-height: 560px; margin: 18px 0 14px;
  border: 1px solid var(--line-strong); border-radius: 14px; overflow: hidden; background: var(--paper); color: var(--ink); box-shadow: 0 10px 34px rgba(0, 0, 0, .10);
  scroll-margin-top: 72px; }   /* görgetéskor a ragadós menüsor ne takarja a felső sávot */
.sz-fej { grid-area: fej; display: flex; align-items: center; gap: 10px; min-width: 0; padding: 0 14px; background: var(--card); border-bottom: 1px solid var(--line); }
.sz-nev { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15.5px; font-weight: 700; }
.sz-inapp { max-width: 230px; margin: 0; font-size: 13px; line-height: 1.3; color: var(--sz-halvany); }
.sz-lebego { display: contents; }   /* asztalon a kérdés és a súgó a rács színpad-cellájában áll */
.sz-kerdes, .sz-sugo { grid-area: szinpad; align-self: start; justify-self: center; z-index: 3; width: min(440px, calc(100% - 24px)); margin-top: 12px; padding: 14px 16px;
  border: 1px solid var(--line-strong); border-radius: 14px; background: var(--card); box-shadow: 0 8px 28px rgba(0, 0, 0, .18); font-size: 15px; line-height: 1.5; }
.sz-kerdes p, .sz-sugo p { margin: 0 0 10px; }
.sz-kerdes-gombok { display: flex; flex-wrap: wrap; gap: 8px; }

/* eszközlista (bal) */
.sz-oldal { grid-area: oldal; display: flex; flex-direction: column; gap: 4px; min-height: 0; padding: 14px 10px; overflow: hidden auto; scrollbar-width: thin; background: var(--card); border-right: 1px solid var(--line); }
.sz-oldal-fej { margin: 2px 8px 8px; font-size: 13px; font-weight: 700; line-height: 1.35; color: var(--sz-halvany); }
.sz-eszk { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 56px; padding: 8px; border: 2px solid transparent; border-radius: 12px; background: transparent; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.sz-eszk:hover { background: var(--paper-2); }
.sz-eszk[aria-expanded="true"] { background: color-mix(in srgb, var(--sz-c) 9%, var(--card)); border-color: color-mix(in srgb, var(--sz-c) 38%, transparent); }
/* mini-előkép (asztal): halvány az eszköz színében; kijelölve vagy BE kapcsolva telt */
.sz-kep { position: relative; display: grid; place-items: center; flex: none; width: 80px; height: 50px; border: 1px solid color-mix(in srgb, var(--sz-c) 18%, var(--line)); border-radius: 10px;
  background: color-mix(in srgb, var(--sz-c) 9%, var(--card)); color: color-mix(in srgb, var(--sz-c) 70%, var(--ink-soft)); }
.sz-eszk[aria-expanded="true"] .sz-kep, .sz-eszk[data-be] .sz-kep { background: color-mix(in srgb, var(--sz-c) 16%, var(--card)); border-color: color-mix(in srgb, var(--sz-c) 40%, transparent); color: var(--sz-c); }
svg.sz-kep-svg { display: block; width: 78px; height: 48px; }   /* a 80×50-es keret belseje (1 px szegély, border-box) */
/* a Csendek néma része: UGYANAZ a csíkozás, mint az idősáv kivágott része (idosav.js .ids-vag i) */
.sz-kep-vag { position: absolute; left: 50%; top: 50%; width: 17px; height: 31px; transform: translate(-50%, -50%); box-sizing: border-box; border: 1px solid var(--line-strong); border-radius: 3px; background: repeating-linear-gradient(135deg, var(--card) 0 4px, var(--line-strong) 4px 7px); }
/* ikon-csempe (bemutató-kártya, telefonos ikonsor): halvány az eszköz színében; BE kapcsolva telt, rajta fehér (sötétben sötét) ikon */
.sz-ik { position: relative; display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 10px; background: color-mix(in srgb, var(--sz-c) 15%, var(--card)); color: var(--sz-c); }
[data-be] > .sz-ik { background: var(--sz-c); color: var(--sz-c-ra); }
.sz-pipa { position: absolute; right: -7px; top: -7px; display: none; place-items: center; width: 22px; height: 22px; border: 2px solid var(--card); border-radius: 50%; background: var(--sz-c-szoveg); color: var(--sz-c-ra); font-size: 13px; font-weight: 900; line-height: 1; }
[data-be] .sz-pipa { display: grid; }
.sz-eszk-sz { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
.sz-eszk-sz b { font-size: 15px; }
.sz-allapot { font-size: 13px; font-weight: 600; color: var(--sz-halvany); }
/* a BE eszköz állapota („Közepes”) telt címke az eszköz színében: a megnyitott, de kikapcsolt eszköztől ránézésre elválik (12-25, user) */
[data-be] .sz-allapot { padding: 0 8px; border-radius: 10px; background: var(--sz-c-szoveg); color: var(--sz-c-ra); }
.sz-eszk[data-be] .sz-allapot { align-self: flex-start; max-width: 100%; box-sizing: border-box; padding: 0 6px; overflow-wrap: anywhere; }
.sz-allas { display: flex; align-items: center; gap: 8px; margin: 0; padding: 8px 12px; border-radius: 10px; background: var(--paper-2); color: var(--ink); font-size: 14px; font-weight: 700; line-height: 1.35; }
.sz-allas::before { content: ''; flex: none; width: 12px; height: 12px; box-sizing: border-box; border: 2px solid var(--sz-halvany); border-radius: 50%; }
.sz-allas[data-be] { background: color-mix(in srgb, var(--sz-c) 14%, var(--card)); }
.sz-allas[data-be]::before { content: '✓'; color: var(--sz-c-szoveg); width: auto; height: auto; border: 0; font-weight: 900; }
.sz-also { margin-top: auto; padding: 10px 8px 0; border-top: 1px solid var(--line); font-size: 12.5px; line-height: 1.45; color: var(--sz-halvany); }
.sz-also p { margin: 0 0 6px; }

/* színpad (közép) */
.sz-szinpad { grid-area: szinpad; position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; min-width: 0; min-height: 0; padding: 14px 16px; }
.sz-huzd { flex: 1; align-self: stretch; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; border: 2px dashed var(--line-strong); border-radius: 16px; text-align: center; }
.sz-huzd[data-huzas] { border-color: var(--sz-akc); background: color-mix(in srgb, var(--sz-akc) 8%, var(--paper)); }
#szApp[data-allapot="kesz"][data-huzas] { outline: 3px dashed var(--sz-akc); outline-offset: -3px; }   /* nyitott videónál a húzómező nem látszik */
.sz-valassz { min-height: 56px; padding: 0 28px; font-size: 17px; }
.sz-huzd-sz { margin: 0; font-size: 14.5px; color: var(--sz-halvany); }
.sz-sorok { display: flex; flex-direction: column; gap: 4px; margin: 6px 0 0; padding: 0; list-style: none; font-size: 13.5px; color: var(--sz-halvany); }
.sz-rav { align-self: stretch; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 6px 8px 6px 14px; border: 1px solid var(--line); border-radius: 12px; background: var(--card); font-size: 14px; font-weight: 700; }
.sz-rav ol { display: flex; flex: 1; flex-wrap: wrap; gap: 4px 18px; margin: 0; padding: 0; list-style: none; }
/* 12-25 (user: „a videó ablak lehetne nagyobb”): a vászon a saját képpontméreténél nagyobbra is nő, kitölti a helyet.
   NEM cqw/cqh egységgel: telefonon, magas panel mellett a böngésző 0-nak vette, és a videó eltűnt (12-25, élesben) */
.sz-video { position: relative; flex: 1; align-self: stretch; min-height: 0; }
.sz-video canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: contain; border-radius: 12px; touch-action: manipulation; }
.sz-sarok { position: absolute; top: 8px; right: 8px; z-index: 1; display: flex; gap: 6px; }
.sz-sarok button { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 12px; background: color-mix(in srgb, var(--card) 92%, transparent); color: var(--ink); box-shadow: 0 1px 4px rgba(0, 0, 0, .2); cursor: pointer; }
.sz-sarok button:disabled { opacity: .45; cursor: default; }
.sz-allapotsor { display: flex; align-items: center; gap: 10px; width: 100%; max-width: 480px; min-height: 24px; font-size: 14px; font-weight: 700; }
.sz-allapotsor:has(#szAllapot:empty) .sz-pont { display: none; }
.sz-szazalek { flex: none; font-variant-numeric: tabular-nums; }   /* külön elem: a felolvasó ne mondja be minden százaléknál (a haladás-csíktól kérdezhető) */
.sz-szazalek:empty { display: none; }
.sz-pont { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--sz-arany); }
.sz-sav { flex: 1; min-width: 60px; height: 8px; border-radius: 99px; background: var(--paper-2); overflow: hidden; }
.sz-sav > i { display: block; width: 0; height: 100%; border-radius: 99px; background: var(--sz-akc); transition: width .25s ease; }
.sz-lejatszo { display: flex; align-items: center; gap: 12px; font-size: 14px; font-variant-numeric: tabular-nums; }
.sz-play { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--sz-akc); color: var(--sz-feher); cursor: pointer; }
.sz-play svg.sz-i { width: 18px; height: 18px; }
.sz-tekero { display: none; }   /* csak teljes képernyőn: máshol az idősáv teker */
.sz-kepgomb { margin-left: auto; padding: 0 14px; font-size: 14px; }
#szApp[data-allapot="ures"] .sz-video, #szApp[data-allapot="ures"] .sz-lejatszo, #szApp[data-allapot="ures"] .sz-allapotsor:not([data-uzenet]) { display: none; }   /* üzenettel (rossz fájl) üres állapotban is látszik */
#szApp[data-allapot="kesz"] .sz-huzd { display: none; }

/* panel (jobb) */
.sz-panel { grid-area: panel; display: flex; flex-direction: column; gap: 14px; min-height: 0; padding: 16px; overflow: auto; background: var(--card); border-left: 1px solid var(--line); }
.sz-fogo { display: none; }
.sz-p { display: flex; flex-direction: column; gap: 12px; }
/* a panel feje a „D” minta .panelfej-e: telt csempe az eszköz színében + vonalas ikon + név */
.sz-p-fej { display: flex; align-items: center; gap: 12px; margin: 0; font-family: 'Schibsted Grotesk', sans-serif; font-size: 19px; font-weight: 700; color: var(--ink); }
.sz-p-ik { display: grid; place-items: center; flex: none; width: 42px; height: 42px; border-radius: 12px; background: var(--sz-c); color: var(--sz-c-ra); }
.sz-p-zar { display: none; }   /* csak telefonon: ott a panel felcsúszó lap */
.sz-valaszto { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 12px; background: var(--paper-2); }
.sz-valaszto button { flex: 1 1 auto; min-width: 44px; min-height: 44px; padding: 4px 8px; border: 0; border-radius: 9px; background: transparent; color: var(--ink); font: inherit; font-size: 14px; font-weight: 700; line-height: 1.15; cursor: pointer; }
.sz-valaszto button[aria-checked="true"] { background: var(--card); color: var(--sz-c-szoveg); box-shadow: 0 1px 3px rgba(0, 0, 0, .14); }
.sz-valaszto button[data-opc="ki"][aria-checked="true"] { color: var(--ink); }
.sz-mag { margin: 0; font-size: 14px; line-height: 1.5; color: var(--sz-halvany); }
.sz-info { margin: 0; font-size: 14px; font-weight: 700; color: var(--ink); }
.sz-meret { margin: 0; padding: 8px 10px; border-radius: 10px; background: var(--paper-2); font-size: 13px; line-height: 1.45; color: var(--sz-halvany); }
.sz-info:empty, .sz-meret:empty { display: none; }
.sz-fulek { display: flex; gap: 18px; border-bottom: 2px solid var(--line); }
.sz-fulek button { min-width: 44px; min-height: 44px; padding: 0; border: 0; background: none; color: var(--sz-halvany); font: inherit; font-size: 14.5px; font-weight: 700; cursor: pointer; }
.sz-fulek button[aria-selected="true"] { color: var(--ink); box-shadow: inset 0 -3px 0 var(--sz-akc); }
.sz-fulpanel { display: flex; flex-direction: column; gap: 10px; }
.sz-mondatok { display: flex; flex-direction: column; gap: 6px; }
.sz-ures { margin: 0; font-size: 14px; color: var(--sz-halvany); }
.sz-mondat { display: block; width: 100%; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 10px; background: var(--paper); color: var(--ink); font: inherit; font-size: 14.5px; line-height: 1.4; text-align: left; cursor: pointer; }
.sz-mondat small { display: block; font-size: 12px; font-variant-numeric: tabular-nums; color: var(--sz-halvany); }
/* 16 px: kisebb betűnél az iPhone a mezőbe koppintva ránagyít a lapra */
.sz-mondat-be { display: block; box-sizing: border-box; width: 100%; min-height: 64px; margin: 0; padding: 8px 12px; border: 2px solid var(--sz-akc); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: 16px; line-height: 1.4; resize: none; }
.sz-cimke { display: block; margin: 0; font-size: 13.5px; font-weight: 700; color: var(--ink); }
.sz-stilus, .sz-hely { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.sz-csempe { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 6px; min-height: 76px; padding: 8px 4px; border: 2px solid var(--line); border-radius: 12px; background: var(--sz-csempe); color: var(--sz-feher); font: inherit; cursor: pointer; }
.sz-csempe[aria-pressed="true"] { border-color: var(--sz-akc); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sz-akc) 35%, transparent); }
.sz-csempe-minta { font-size: 15px; font-weight: 800; line-height: 1.1; text-align: center; }
.sz-csempe--klasszikus .sz-csempe-minta { color: var(--sz-feher); text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000; }
.sz-csempe--doboz .sz-csempe-minta { padding: 2px 5px; background: rgba(0, 0, 0, .75); color: var(--sz-feher); box-shadow: 0 0 0 1px #444; }
.sz-csempe--nagy .sz-csempe-minta { font-size: 19px; color: var(--sz-kiemel); text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000; }
.sz-csempe-nev { font-size: 12.5px; font-weight: 700; color: var(--sz-feher); }
.sz-hely button { display: flex; flex-direction: column; align-items: center; gap: 4px; min-height: 44px; padding: 6px 4px; border: 2px solid var(--line); border-radius: 12px; background: var(--card); color: var(--ink); font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }
.sz-hely button[aria-pressed="true"] { border-color: var(--sz-akc); color: var(--sz-akc-szoveg); }
.sz-select { width: 100%; min-height: 44px; padding: 8px 12px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); color: var(--ink); font: inherit; font-size: 15px; }
.sz-figy { margin: 0; padding: 8px 10px; border-radius: 10px; background: color-mix(in srgb, var(--c-creative, #b7791f) 13%, var(--card)); font-size: 13px; line-height: 1.45; color: var(--ink); }
.sz-hallgat { display: flex; flex-wrap: wrap; gap: 8px; }
.sz-hallgat button[aria-pressed="true"] { border-color: var(--sz-akc); box-shadow: 0 0 0 3px color-mix(in srgb, var(--sz-akc) 35%, transparent); }
.sz-eq { display: flex; flex-direction: column; gap: 10px; }
.sz-eq-savok { display: flex; justify-content: space-between; gap: 4px; padding: 10px 4px 8px; border: 1px solid var(--line); border-radius: 12px; background: var(--paper); }
.sz-eq-sav { display: flex; flex: 1; flex-direction: column; align-items: center; gap: 4px; min-width: 0; font-size: 11.5px; font-weight: 700; line-height: 1.2; text-align: center; color: var(--ink); overflow-wrap: anywhere; }
.sz-eq-sav input { width: 44px; height: 130px; margin: 0; writing-mode: vertical-lr; direction: rtl; accent-color: var(--sz-akc); }
.sz-eq-sav small { font-weight: 600; font-variant-numeric: tabular-nums; color: var(--sz-halvany); }
.sz-eq-db { font-size: 12.5px; font-variant-numeric: tabular-nums; white-space: nowrap; }

/* „Csak a zene” alatt nincs mire hatniuk: halványak (a mondat, ami megmondja, miért, nem) */
.sz-eszk[aria-disabled="true"], .sz-ib[aria-disabled="true"], .sz-valaszto[aria-disabled="true"], .sz-p [inert] { opacity: .45; }
.sz-valaszto[aria-disabled="true"] button { cursor: default; }
.sz-hatastalan { line-height: 1.45; }

/* Zene panel (12-24) */
.sz-zures { display: flex; flex-direction: column; align-items: stretch; gap: 10px; }
.sz-zdal { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.sz-znev { flex: 1 0 100%; display: flex; gap: 8px; min-width: 0; margin: 0; font-size: 14.5px; color: var(--ink); }
.sz-znev b { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sz-znev span { flex: none; font-variant-numeric: tabular-nums; color: var(--sz-halvany); }
.sz-zdal .sz-gomb { flex: 1; font-size: 14px; }
.sz-zbe { display: flex; flex-direction: column; gap: 14px; }
.sz-zresz { display: flex; flex-direction: column; gap: 8px; }
.sz-zresz + .sz-zresz { padding-top: 14px; border-top: 1px solid var(--line); }
/* az egész dal; a keretes rész szól a videó alatt */
.sz-zhullam { position: relative; height: 56px; overflow: hidden; border-radius: 10px; background: var(--paper-2); cursor: pointer; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.sz-zhullam svg { display: block; width: 100%; height: 100%; fill: var(--sz-halvany); }
.sz-zablak { position: absolute; top: 0; bottom: 0; box-sizing: border-box; min-width: 8px; border: 2px solid var(--sz-c); border-radius: 8px; background: color-mix(in srgb, var(--sz-c) 26%, transparent); cursor: grab; }
.sz-zablak:active { cursor: grabbing; }
.sz-zablak:focus-visible { outline: 3px solid var(--ink); outline-offset: -5px; }
.sz-zfej { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--ink); box-shadow: 0 0 0 1px var(--card); pointer-events: none; }
.sz-zketto { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.sz-zketto .sz-gomb { min-width: 0; padding: 4px 8px; font-size: 14px; white-space: normal; }
.sz-zketto svg.sz-i { width: 18px; height: 18px; }
.sz-zketto [data-z="hallgat"]:not([data-szol]) .sz-z-stop, .sz-zketto [data-szol] .sz-z-play { display: none; }
.sz-zcsuszka { display: grid; grid-template-columns: minmax(0, 1fr) auto; font-size: 14px; font-weight: 700; color: var(--ink); }
.sz-zcsuszka b { font-variant-numeric: tabular-nums; }
.sz-zcsuszka input { grid-column: 1 / -1; width: 100%; height: 44px; margin: 0; accent-color: var(--sz-akc); }
.sz-zcsuszka:has(input:disabled) { opacity: .45; }
.sz-zkapcs { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 44px; padding: 0; border: 0; background: none; color: var(--ink); font: inherit; font-size: 14px; font-weight: 700; text-align: left; cursor: pointer; }
.sz-zkapcs i { position: relative; flex: none; width: 44px; height: 26px; border-radius: 99px; background: var(--sz-halvany); transition: background .15s; }
.sz-zkapcs i::before { content: ""; position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: var(--card); transition: transform .15s; }
.sz-zkapcs[aria-checked="true"] i { background: var(--sz-c); }
.sz-zkapcs[aria-checked="true"] i::before { transform: translateX(18px); }

/* idősáv (alul) — a tartalmát a vezérlő rajzolja (Task 6, idosav.js) */
.sz-idosav { grid-area: ido; position: relative; display: flex; flex-direction: column; gap: 6px; min-width: 0; min-height: 0; padding: 8px 16px 10px; overflow: hidden; background: var(--card); border-top: 1px solid var(--line); }
.sz-idosav-t { flex: 1; min-width: 0; min-height: 0; }
/* a darabos csík gombsora (12-24): ✂ ⧉ 🗑 balra, a súgósor középen, a kész hossz jobbra */
.sz-csiksor { display: flex; flex: none; align-items: center; gap: 6px; min-width: 0; }
.sz-csikg { display: flex; flex: none; align-items: center; justify-content: center; gap: 7px; min-width: 44px; min-height: 44px; padding: 0 14px 0 10px; border: 0; border-radius: 12px; background: var(--paper-2); color: var(--ink); font: inherit; font-size: 14px; font-weight: 700; line-height: 1.15; white-space: nowrap; cursor: pointer; }
.sz-csikg svg.sz-i { width: 22px; height: 22px; color: var(--sz-akc-szoveg); }
.sz-csikg:hover:not(:disabled) { background: color-mix(in srgb, var(--sz-akc) 16%, var(--card)); }
.sz-csikg:disabled { cursor: default; opacity: .45; }
.sz-csikg--tel, .sz-csikg[hidden] { display: none; }
/* ⚠️ csak sérült videónál látszik; a súgósor addig enged */
.sz-csikg--serult { background: color-mix(in srgb, var(--sz-serult) 14%, var(--card)); box-shadow: inset 0 0 0 1.5px var(--sz-serult); }
.sz-csikg.sz-csikg--serult svg.sz-i { color: var(--sz-serult-szoveg); }
.sz-csikg--serult:hover:not(:disabled) { background: color-mix(in srgb, var(--sz-serult) 24%, var(--card)); }
.sz-csikg--serult:not([hidden]) ~ .sz-csiktipp { display: none; }
.sz-csiktipp { flex: 0 1 auto; min-width: 0; padding: 0 10px; font-size: 13px; line-height: 1.3; color: var(--sz-halvany); }
/* az idősáv nagyítása (csak asztalon; a teker és a vág gombokhoz képest halkabb) */
.sz-nagyito { display: flex; flex: none; align-items: center; margin-left: auto; }
.sz-nagyito button { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: none; color: var(--ink); cursor: pointer; }
.sz-nagyito button:hover:not(:disabled) { background: var(--paper-2); }
.sz-nagyito button:disabled { cursor: default; opacity: .4; }
.sz-nagyito input { width: 110px; height: 44px; margin: 0; accent-color: var(--sz-akc); cursor: pointer; }
.sz-keszhossz { flex: 0 1 auto; min-width: 0; margin-left: 12px; font-size: 13.5px; line-height: 1.3; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; color: var(--ink); }
.sz-ikonsor { display: none; }
.sz-lab { margin: 18px 0 8px; font-size: 14px; line-height: 1.6; color: var(--ink-soft); }
.sz-lab a { color: inherit; }

/* ── telefon (< 1024 px; mérce 390 px) ── */
@media (max-width: 1023px) {
  .sz-app { display: flex; flex-direction: column; height: auto; min-height: 0; margin: 14px 0; }
  /* kész állapot: a teljes képernyő; a ragadós menüsor (z 90) és a csevegő-gomb (z 60) fölé, hogy semmi ne takarja */
  /* (min-height: fekvő telefonon a lap görög, különben az ikonsor vágódna le alul) */
  #szApp[data-allapot="kesz"] { height: 100svh; min-height: 560px; position: relative; z-index: 95; border-radius: 0; scroll-margin-top: 0; }
  /* …de a NYITOTT menü (app.js: .navbar--open) a szerkesztő fölé kerül, különben kilátszó fejlécnél eltakarná */
  .navbar.navbar--open { z-index: 96; }
  .sz-fej { order: 1; flex: none; flex-wrap: wrap; gap: 6px; min-height: 56px; padding: 6px 8px; }
  .sz-gomb--tel-ikon { width: 44px; padding: 0; }
  .sz-gomb--tel-ikon .sz-gomb-l { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; }
  .sz-fej .sz-gomb--fo { min-width: 0; max-width: 62%; padding: 0 12px; font-size: 14px; }
  .sz-fej .sz-gomb--fo .sz-gomb-l { overflow: hidden; text-overflow: ellipsis; }
  .sz-inapp { flex-basis: 100%; max-width: none; }
  /* a kérdés és a súgó a színpad FÖLÖTT lebeg (mint asztalon): a sorban állva kitolná alul az ikonsort */
  /* a fejléc után álló, nulla magas burkolóhoz mérve: a fejléc lehet kétsoros is (app böngészőjében a letöltés-tipp) */
  .sz-lebego { display: block; order: 2; position: relative; z-index: 3; flex: none; height: 0; }
  .sz-kerdes, .sz-sugo { position: absolute; top: 1px; left: 8px; right: 8px; width: auto; margin: 0; }
  .sz-oldal { display: none; }
  /* a színpad NEM mehet a tartalma alá (különben az idősáv a ▶ gombra fest): helyszűkében csak a .sz-panel zsugorodik, az görget */
  .sz-szinpad { order: 3; flex: 1 1 auto; min-height: min-content; gap: 8px; padding: 8px; }
  .sz-rav { order: -1; }
  .sz-video { min-height: 120px; }
  .sz-lejatszo { order: 1; align-self: stretch; }
  .sz-allapotsor { order: 2; max-width: none; padding: 0 4px; }
  /* a ↶ ↷ ◫ a ▶ sorában, a ⛶ mellett (a fotó módban is a kép alatt): kis előnézetnél a képet takarnák. Teljes képernyőn maradnak a sarokban */
  #szApp .sz-allapotsor { min-height: 18px; font-size: 12.5px; gap: 8px; }
  #szApp .sz-allapotsor .sz-sav { height: 5px; }
  #szApp .sz-szinpad:not([data-kepernyo]):not(:fullscreen) .sz-sarok { top: auto; bottom: -52px; right: 50px; }
  #szApp .sz-szinpad:not([data-kepernyo]):not(:fullscreen) .sz-sarok button { border-radius: 50%; background: var(--paper-2); box-shadow: none; }
  #szApp .sz-szinpad:not([data-kepernyo]):not(:fullscreen) .sz-kepgomb { width: 44px; padding: 0; }
  #szApp .sz-szinpad:not([data-kepernyo]):not(:fullscreen) .sz-kepgomb .sz-gomb-l { display: none; }
  .sz-idosav { order: 4; flex: none; min-height: 48px; padding: 6px 12px; }
  .sz-idosav-t { flex: none; min-height: 48px; }
  /* a gombok ikon + kis felirat, egyenlő szélesen; alattuk a kész hossz, és amíg új, a súgósor */
  .sz-csiksor { flex-wrap: wrap; gap: 4px; }
  .sz-csikg { flex: 1 1 0; flex-direction: column; gap: 2px; min-width: 44px; min-height: 48px; padding: 4px 2px; font-size: 12px; }
  .sz-csikg svg.sz-i { width: 20px; height: 20px; }
  .sz-csikg--tel { display: flex; }
  .sz-csikg--serult { flex: 1 0 100%; order: 1; flex-direction: row; gap: 7px; min-height: 44px; font-size: 13.5px; }
  .sz-nagyito { display: none; }
  .sz-csiktipp, .sz-keszhossz { order: 2; }
  .sz-csiktipp, .sz-keszhossz { flex: 1 0 100%; margin: 0; padding: 0; font-size: 12.5px; line-height: 1.3; text-align: center; }
  .sz-panel { order: 5; flex: 0 1 auto; max-height: 38%; gap: 8px; padding: 10px 14px 12px; border-left: 0; border-radius: 20px 20px 0 0; box-shadow: 0 -6px 24px rgba(0, 0, 0, .14); }
  #szPanel[data-lap="zart"] { display: none; }
  /* a kérdés idejére a lap enged: kis kijelzőn (360×620) különben a kérdés a ▶ gombra érne */
  #szApp:has(#szUjFajlKerdes:not([hidden])) #szPanel { display: none; }
  .sz-fogo { display: block; flex: none; width: 40px; height: 5px; margin: 0 auto; border-radius: 99px; background: var(--line-strong); }
  .sz-p-fej { gap: 10px; font-size: 16px; }
  .sz-p-ik { width: 36px; height: 36px; border-radius: 10px; }   /* a felcsúszó lapban a csempe kisebb: a lapnak minden pixel kell */
  /* a lap feje EGY sor: csempe + név | „Be van kapcsolva” | bezáró nyíl; a kikapcsolt eszköz hosszabb mondata a választó alatt marad */
  #szApp .sz-fogo { display: none; }
  #szApp .sz-p { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; }
  #szApp .sz-p > * { grid-column: 1 / -1; min-width: 0; }
  #szApp .sz-p > .sz-p-fej { grid-area: 1 / 1; min-height: 32px; gap: 8px; line-height: 1.15; }
  #szApp .sz-p > .sz-allas[data-be] { grid-area: 1 / 2; align-self: center; padding: 4px 11px 4px 9px; border-radius: 99px; font-size: 12.5px; gap: 6px; }
  #szApp .sz-p > .sz-p-zar { grid-area: 1 / 3; display: grid; place-items: center; width: 44px; height: 44px; margin: -6px -8px -6px -6px; padding: 0; border: 0; background: none; color: var(--ink); cursor: pointer; }
  .sz-p-zar svg.sz-i { box-sizing: border-box; width: 32px; height: 32px; padding: 7px; border-radius: 50%; background: var(--paper-2); stroke-width: 2.6; }
  #szApp .sz-p-ik { width: 30px; height: 30px; border-radius: 9px; }
  #szApp .sz-p-ik svg.sz-i { width: 18px; height: 18px; }
  /* nyitott lapnál a vágógombok, a kész hossz és a rávezető helye a videóé; a „Sérült rész kivágása” ilyenkor is kell */
  #szApp:has(#szPanel[data-lap="nyitott"]) .sz-rav, #szApp:has(#szPanel[data-lap="nyitott"]) .sz-csiksor:not(:has(.sz-csikg--serult:not([hidden]))),
  #szApp:has(#szPanel[data-lap="nyitott"]) .sz-csiksor > :not(.sz-csikg--serult) { display: none; }
  /* címsoros böngészőben (~390×660) a 120 px-es alsó határ maradna: a lap adjon helyet, az görgethető */
  #szApp:has(#szPanel[data-lap="nyitott"]) .sz-video { min-height: max(120px, 26svh); }
  .sz-ikonsor { order: 6; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); flex: none; gap: 2px; padding: 6px 4px 8px; background: var(--card); border-top: 1px solid var(--line); }
  .sz-ib { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; min-height: 44px; padding: 2px; border: 0; background: none; color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 700; line-height: 1.15; text-align: center; cursor: pointer; }
  .sz-ib .sz-ik { width: 46px; height: 46px; border-radius: 13px; }
  .sz-ib .sz-eszk-sz { align-items: center; }
  .sz-ib .sz-eszk-sz b { font-size: 12.5px; }
  .sz-ib .sz-allapot { font-size: 12px; }
  .sz-zhuzd { display: none; }   /* telefonon nincs mit behúzni */
  /* a kijelölt (nyitott lapú) ikon + felirata az eszköz színében */
  .sz-ib[aria-expanded="true"] .sz-ik { outline: 3px solid color-mix(in srgb, var(--sz-c) 55%, transparent); outline-offset: 2px; }
  .sz-ib[aria-expanded="true"] .sz-eszk-sz b, .sz-ib[aria-expanded="true"]:not([data-be]) .sz-allapot { color: var(--sz-c-szoveg); }
  /* EQ telefonon: vízszintes csúszkák soronként (görgethető lapban a függőleges csúszka a görgetéssel ütközne) */
  .sz-eq-savok { flex-direction: column; gap: 2px; padding: 6px 10px; }
  .sz-eq-sav { flex-direction: row; gap: 8px; text-align: left; font-size: 12.5px; }
  .sz-eq-sav span { order: -1; flex: none; width: 7.5em; }
  .sz-eq-sav small { display: none; }   /* a Hz helyett a csúszka kap helyet */
  .sz-eq-db { flex: none; width: 3.8em; text-align: right; }
  .sz-eq-sav input { flex: 1; min-width: 0; width: auto; height: 44px; writing-mode: horizontal-tb; direction: ltr; }
  /* üres állapot telefonon: csak a nagy választó gomb (a fejsor, idősáv, lap és ikonsor fájl nélkül nem kell) */
  #szApp[data-allapot="ures"] .sz-fej, #szApp[data-allapot="ures"] .sz-idosav, #szApp[data-allapot="ures"] .sz-panel,
  #szApp[data-allapot="ures"] .sz-ikonsor, #szApp[data-allapot="ures"] .sz-huzd-sz { display: none; }
  .sz-huzd { min-height: 260px; }
}
/* telefonon egymás mellett hat eszközig: rövid név, az állapot szövege helyett a ✓ jel (a felolvasónak a szöveg is megmarad) */
.sz-rovid { display: none; }
@media (max-width: 480px) {
  .sz-ib .sz-teljesnev { display: none; }
  .sz-ib .sz-rovid { display: inline; }
  .sz-ib .sz-allapot { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
}
/* 360 px körül a leghosszabb nevek („Silencios” | „Subtítulos”) is elférjenek egymás mellett */
@media (max-width: 380px) {
  .sz-ib .sz-eszk-sz b { font-size: 11px; letter-spacing: -.01em; }
  #szApp .sz-lejatszo { gap: 7px; font-size: 13px; }   /* az óra ne érjen a gombokhoz */
  #szApp .sz-szinpad:not([data-kepernyo]):not(:fullscreen) .sz-sarok { gap: 3px; right: 47px; }
}
/* alacsony telefonon nyitott lapnál a rávezető sáv enged: a ▶, a videó és az ikonsor marad, a lapnak is jut hely (csukva visszajön) */
@media (max-width: 1023px) and (max-height: 760px) {
  #szApp:has(#szPanel[data-lap="nyitott"]) .sz-rav { display: none; }
}
@media (max-width: 1023px) and (max-height: 760px) {
  #szApp:has(#szPanel[data-lap="nyitott"]) .sz-csiksor { display: none; }
}

/* ── teljes nézet (12-21, user: „látná a videóját … teljes képen is, mint egy rendes szerkesztőben”, a Google Flow mintájára) ──
   Asztalon a fájl betöltésekor a vezérlő (teljes-nezet.js) a #szApp-ra data-teljes-t tesz: a szerkesztő kitölti az ablakot
   (a ragadós menüsor z 90 fölött, a kereső-réteg z 200 alatt), a lap nem görög (html[data-sz-teljes]). A DOM-sorrend nem változik. */
${SOTET_SZINPAD}
@media (min-width: 1024px) {
  /* a görgetés-zár CSAK itt (átnézés, Minor 3): a JS is ezt a feltételt nézi (teljes-nezet.js) — sosem zárolt a lap ✕ nélkül */
  html[data-sz-teljes], html[data-sz-teljes] body { overflow: hidden; }
  #szApp[data-allapot="kesz"]:not([data-teljes]) #szTeljesBe, #szApp[data-teljes] #szTeljesKi { display: inline-flex; }
  #szApp[data-teljes] { position: fixed; inset: 0; z-index: 100; width: 100%; height: 100vh; height: 100dvh; min-height: 0; margin: 0;
    border: 0; border-radius: 0; box-shadow: none; grid-template-columns: 232px minmax(0, 1fr) 296px; grid-template-rows: 60px minmax(0, 1fr) 214px;
    grid-template-areas: "fej fej fej" "oldal szinpad panel" "ido ido ido"; animation: sz-teljes-be .16s ease-out; }
  /* a színpad rácsa: felül a rávezető, középen a videó (minden maradék hely), alul EGY sorban a ▶ + óra és az állapotsor */
  #szApp[data-teljes] .sz-szinpad { display: grid; grid-template-columns: auto minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr) auto;
    grid-template-areas: "rav rav" "video video" "lej all"; gap: 0 18px; padding: 8px 10px; }
  #szApp[data-teljes] .sz-video { grid-area: video; width: 100%; height: 100%; }
  #szApp[data-teljes] .sz-lejatszo { grid-area: lej; margin-top: 8px; }
  #szApp[data-teljes] .sz-allapotsor { grid-area: all; justify-self: end; justify-content: flex-end; margin-top: 10px; }   /* a „Kész” a jobb szélen, a haladás-csík kitölti */
  /* a rávezető sáv kompakt „pirula” a vászon tetején: nem veszi el a videó helyét (keskeny ablakban a lépések tördelődnek, az Értem marad) */
  #szApp[data-teljes] .sz-rav { grid-area: rav; justify-self: center; flex-wrap: nowrap; max-width: 100%; margin-bottom: 12px; gap: 4px 12px; padding: 3px 3px 3px 16px;
    border-color: transparent; border-radius: 24px; font-size: 12.5px; }
  #szApp[data-teljes] .sz-rav ol { flex: 0 1 auto; gap: 0 14px; }
  #szApp[data-teljes] .sz-rav .sz-gomb { flex: none; }
}
/* keskeny asztali ablakban a hosszú állapotszöveg („Creando tu vídeo…”) három sorba tört: a ⛶ gombnak ott csak az ikonja marad */
@media (min-width: 1024px) and (max-width: 1199px) {
  #szApp[data-teljes] .sz-kepgomb { width: 44px; padding: 0; }
  #szApp[data-teljes] .sz-kepgomb .sz-gomb-l { display: none; }
}
${KEPERNYO}
@media (max-width: 480px) {
  /* teljes képernyőn keskeny telefonon a gombnak csak az ikonja marad: a hely a tekerősávé */
  .sz-szinpad[data-kepernyo] .sz-kepgomb .sz-gomb-l { display: none; }
}
@media (max-width: 480px) {
  .sz-szinpad:fullscreen .sz-kepgomb .sz-gomb-l { display: none; }
}
@keyframes sz-teljes-be { from { opacity: 0; } }
@media (prefers-reduced-motion: reduce) { .sz-sav > i, .sz-zkapcs i, .sz-zkapcs i::before { transition: none; } #szApp[data-teljes] { animation: none; } }
`;

/** 🖼 Csak bekapcsolt háttércserével megy a lapra. A telefonos ikonsor hat eszközre készült: a hetedikkel kisebb csempe és betű kell. */
const HATTER_CSS = szinCss({ hatter: HATTER_SZIN }) + `
@media (min-width: 1024px) { [data-panel="hatter"] .sz-valaszto { display: grid; grid-template-columns: 1fr 1fr; } }   /* a keskeny oldalsávban 3+1-be tört */
.sz-hszinek { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
@media (min-width: 390px) and (max-width: 1023px) { .sz-hszinek { grid-template-columns: repeat(6, 1fr); } }
.sz-hszinek button { min-width: 44px; height: 44px; padding: 0; border: 1px solid var(--muted, var(--line-strong)); border-radius: 10px; cursor: pointer; }
.sz-hszinek button[aria-pressed="true"] { outline: 3px solid var(--sz-c-szoveg); outline-offset: 2px; }
.sz-hsajat { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 44px; font-size: 14px; font-weight: 700; color: var(--ink); cursor: pointer; }
.sz-hsajat input { width: 64px; height: 44px; padding: 3px; border: 1px solid var(--line-strong); border-radius: 10px; background: var(--card); cursor: pointer; }
@media (max-width: 480px) {
  .sz-ikonsor { grid-auto-columns: auto; gap: 0; padding-left: 2px; padding-right: 2px; }   /* a hosszabb név („Subtítulos”) szélesebb oszlopot kap */
  .sz-ib { padding: 2px 0; }
  .sz-ib .sz-ik { width: 42px; height: 42px; }
  .sz-ib .sz-eszk-sz b { font-size: 11px; letter-spacing: -.02em; }
}
@media (max-width: 380px) { .sz-ib .sz-eszk-sz b { font-size: 10px; letter-spacing: -.03em; } }
`;

/**
 * A szerkesztőablakos /video-cutter lap törzse (a pageShell <main>-jébe).
 * @param {object} sz  vagoSzoveg(lang)
 * @param {{lp?: string, hirdetes?: string, vezerlo?: string}} [opts]  vezerlo: a vezérlő címe (élesben a verziózott mappából, core/videovago-lib.js); lp: nyelvi előtag (pl. '/hu'); hirdetes: a kész hirdetés-blokk (core/ads.js)
 */
/** A lap szövegei; a fotó móddal (core/foto-oldal.js fotoResz) a cím, a gomb és az adatvédelem a fotót is említi; `hatter`: a videó-háttércsere szövegeivel. */
export const szerkSzoveg = (sz, foto, hatter = VIDEO_HATTER_BE) => {
  const s = foto ? { ...sz.szerk, ...foto.szerk } : sz.szerk;
  if (!hatter) return s;
  const { priv, igeret, ...h } = sz.videoHatter;
  return { ...s, priv: s.priv + ' ' + priv, eszk: { ...s.eszk, hatter: { ...h, opc: { ki: h.ki, elmosas: h.elmosas, szin: h.szin, kep: h.kep } } } };
};

/** 🎬 A Kreátor-műhely szerkesztő-kártyájának stílusa (12-28). */
const MUHELY_CSS = `
.mhs { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); gap: 22px 30px; align-items: center; margin: 22px 0 6px; padding: 26px; border: 2px solid var(--ink); border-radius: 22px; background: var(--card); color: var(--ink); box-shadow: 7px 7px 0 var(--accent); }
.mhs h2 { margin: 0 0 10px; font-family: 'Schibsted Grotesk', sans-serif; font-size: clamp(23px, 3vw, 29px); font-weight: 800; line-height: 1.15; letter-spacing: -0.015em; }
.mhs p { margin: 0; font-size: 16.5px; line-height: 1.55; }
.mhs .fx-btn { margin-top: 18px; min-height: 52px; padding-inline: 28px; font-size: 17px; text-decoration: none; }
.mhs ul { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px 8px; margin: 0; padding: 0; list-style: none; }
.mhs li { display: flex; flex-direction: column; align-items: center; gap: 7px; min-width: 0; font-size: 13.5px; font-weight: 700; line-height: 1.2; text-align: center; overflow-wrap: anywhere; }
.mhs-ik { display: grid; place-items: center; width: 54px; height: 54px; border-radius: 15px; background: var(--sz-c); color: var(--sz-c-ra); }
.mhs-ik .sz-i { width: 28px; height: 28px; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
.mhs .mhs-foto { margin-top: 18px; padding-top: 14px; border-top: 1px solid var(--line-strong); font-size: 15px; font-weight: 600; }
@media (max-width: 760px) { .mhs { grid-template-columns: minmax(0, 1fr); padding: 20px 18px; box-shadow: 5px 5px 0 var(--accent); margin-right: 5px; } .mhs .fx-btn { display: flex; justify-content: center; } }
@media (max-width: 359px) { .mhs ul { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
`;

/**
 * 🎬 A szerkesztő kártyája a Kreátor-műhely (/creators) tetején. Az eszközök neve, ikonja és színe a SZERKESZTŐ saját listájából
 * jön (ESZKOZOK + háttér), ezért új eszköznél magától bővül. MIÉRT: 12-28-án a user vette észre, hogy a műhely még a régi
 * „Videóvágót” és három eszközt ígért, miközben a szerkesztő már hét eszközzel és fotó móddal élt.
 */
export function muhelySzerkKartya(sz, foto, { href, hatter = VIDEO_HATTER_BE } = {}) {
  const s = szerkSzoveg(sz, foto, hatter), m = sz.muhely;
  return `<style id="mhsCss">${szinCss({ ...ESZK_SZIN, ...(hatter ? { hatter: HATTER_SZIN } : {}) })}${MUHELY_CSS}</style>
  <section class="mhs" aria-labelledby="mhsCim">
    <div>
      <h2 id="mhsCim">${esc(m.szerk.cim)}</h2>
      <p>${esc(m.szerk.szoveg)}</p>
      <a class="fx-btn" href="${esc(href)}"><span class="fx-btn-l">${esc(m.vagoBtn)}</span></a>
    </div>
    <div>
      <ul>${eszkozok(hatter).map(e => `<li class="sz-t-${e.id}" data-eszk="${e.id}"><span class="mhs-ik">${IKON[e.id]}</span>${esc(s.eszk[e.id].nev)}</li>`).join('')}</ul>${foto ? `
      <p class="mhs-foto"><span aria-hidden="true">🖼️</span> ${esc(m.szerk.foto)}</p>` : ''}
    </div>
  </section>`;
}

export function szerkesztoHtml(sz, { lp = '', hirdetes = '', vezerlo = SZERK_VEZERLO, foto = null, videoHatter } = {}) {
  const hatter = videoHatter ?? VIDEO_HATTER_BE, ESZK = eszkozok(hatter);
  const v = foto ? { ...sz.vago, ...foto.igeret } : sz.vago, s = szerkSzoveg(sz, foto, hatter);
  // a vezérlő minden szövegét az oldalból kapja (nem tölt le semmit), JSON-ként: a teljes `szerk` + a régi `vago`
  // részek, amiket a szerkesztő újrahasznosít (haladás-fázisok, hibák, modell-méret, nyelvek, stílusnevek, megosztás)
  const adat = {
    lp, szerk: s,
    vago: {
      nyelvAlap: v.nyelvAlap, nyelvOpt: v.nyelvOpt, stilusOpt: v.stilusOpt, stilusPelda: v.stilusPelda, fazis: v.fazis, hibak: v.hibak,
      modellInfo: v.modellInfo, nincsMegoszt: v.nincsMegoszt, srt: v.srt, kesz: v.kesz, frissit: v.frissit, tartsd: v.tartsd, vagdKi: v.vagdKi,
      szoSzerk: v.szoSzerk, vagasInfo: v.vagasInfo, nincsVagas: v.nincsVagas, ai: v.ai, elonezet: v.elonezet
    }
  };
  const cimNev = s.title.split(':')[0];
  const panel = e => `<section class="sz-p sz-t-${e.id}" data-panel="${e.id}" aria-labelledby="szP-${e.id}"${e.id === 'csend' ? '' : ' hidden'}>
        <h2 class="sz-p-fej" id="szP-${e.id}"><span class="sz-p-ik">${IKON[e.id]}</span>${esc(s.eszk[e.id].nev)}</h2>
        <button type="button" class="sz-p-zar" data-lapzar aria-label="${esc(s.panelZar)}" title="${esc(s.panelZar)}">${IKON.le}</button>
        ${valaszto(e, s, 'szP-' + e.id)}
        <p class="sz-allas" data-allas>${esc(e.id === 'zene' ? s.allas.zene : s.allas.ki)}</p>
        ${panelTorzs(e.id, s, v)}
      </section>`;
  return `<style id="szCss">${CSS}${foto ? foto.css : ''}${hatter ? HATTER_CSS : ''}</style>
<div class="fx-page sz-page">
  <a class="fx-vissza-link" href="${lp}/${VAGO_UTAK.muhely}">← ${esc(v.back)}</a>
  <section class="fx-top sz-top">
    <div class="fx-top-t">
      <p class="fx-badges"><span class="fx-badge"><span aria-hidden="true">🔒</span> ${esc(v.badge)}</span><span class="fx-beta">🧪 ${esc(sz.beta)}</span></p>
      <h1 class="fx-h1">${esc(s.h1)}</h1>
      <p class="fx-lead">${esc(s.lead)}</p>
    </div>
    <div class="fx-akta" aria-hidden="true">
      <span class="fx-akta-fej"><span class="fx-akta-ai">AI</span>${esc(cimNev)}</span>
      <ul class="sz-akta-sor">${ESZK.map(e => `<li class="sz-t-${e.id}"${e.alap !== 'ki' ? ' data-be' : ''}><span class="sz-ik">${IKON[e.id]}</span>${esc(s.eszk[e.id].nev)}</li>`).join('')}</ul>
    </div>
  </section>
  <p class="sz-hiany" id="vgHiany" role="alert" hidden data-betoltes="${esc(v.betoltesHiba)}">${esc(v.hiany)}</p>
  <div class="sz-hiany" id="vgInApp" role="alert" hidden>
    <p>${esc(v.inApp)}</p>
    <button type="button" class="sz-gomb sz-gomb--mas" id="vgInAppTovabb">${esc(v.inAppTovabb)}</button>
  </div>
  <div id="vgApp">
    <div class="sz-app" id="szApp" data-allapot="ures"${hatter ? ' data-video-hatter="1"' : ''}>
      <div class="sz-fej">
        <button type="button" class="sz-gomb sz-gomb--mas sz-teljes-gomb" id="szTeljesKi" aria-label="${esc(s.teljesKi)}" title="${esc(s.teljesKi)}">${IKON.bezar}<span class="sz-gomb-l">${esc(s.teljesKi)}</span></button>
        <button type="button" class="sz-gomb sz-gomb--mas sz-gomb--tel-ikon" id="szUjFajl" aria-label="${esc(s.ujFajl)}" title="${esc(s.ujFajl)}">${IKON.uj}<span class="sz-gomb-l">${esc(s.ujFajl)}</span></button>${foto ? `<button type="button" class="sz-gomb sz-gomb--mas sz-gomb--tel-ikon" data-fotohoz aria-label="${esc(s.fotohoz)}" title="${esc(s.fotohoz)}" hidden>${svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M4 17l5-4 3 2 4-4 4 4"/>')}<span class="sz-gomb-l">${esc(s.fotohoz)}</span></button>` : ''}
        <span class="sz-nev" id="szNev"></span>
        <button type="button" class="sz-gomb sz-gomb--mas sz-teljes-gomb" id="szTeljesBe" aria-label="${esc(s.teljesBe)}" title="${esc(s.teljesBe)}">${IKON.teljes}<span class="sz-gomb-l">${esc(s.teljesBe)}</span></button>
        <button type="button" class="sz-gomb sz-gomb--mas sz-gomb--tel-ikon" id="szSugo" aria-expanded="false" aria-controls="szSugoPanel" aria-label="${esc(s.sugo)}" title="${esc(s.sugo)}">${IKON.sugo}<span class="sz-gomb-l">${esc(s.sugo)}</span></button>
        <button type="button" class="sz-gomb sz-gomb--mas sz-gomb--tel-ikon" id="szMegoszt" aria-label="${esc(s.megoszt)}" title="${esc(s.megoszt)}" hidden>${IKON.megoszt}<span class="sz-gomb-l">${esc(s.megoszt)}</span></button>
        <button type="button" class="sz-gomb sz-gomb--fo" id="szLetolt" disabled>${IKON.letolt}<span class="sz-gomb-l">${esc(s.letolt)}</span></button>
        <p class="sz-inapp" id="szInAppLetolt" hidden>${esc(s.inAppLetolt)}</p>
      </div>
      <div class="sz-lebego">
      <div class="sz-kerdes" id="szUjFajlKerdes" role="group" aria-labelledby="szUjFajlKerdesSz" hidden>
        <p id="szUjFajlKerdesSz">${esc(s.ujFajlKerdes)}</p>
        <div class="sz-kerdes-gombok">
          <button type="button" class="sz-gomb sz-gomb--fo" data-valasz="igen">${esc(s.ujFajlIgen)}</button>
          <button type="button" class="sz-gomb sz-gomb--mas" data-valasz="nem">${esc(s.ujFajlNem)}</button>
        </div>
      </div>
      <div class="sz-sugo" id="szSugoPanel" hidden>
        <p>${esc(s.sugoSzoveg)}</p>
        <button type="button" class="sz-gomb sz-gomb--mas" data-bezar>${esc(s.ravBezar)}</button>
      </div>
      </div>
      <div class="sz-oldal" id="szEszkozok" role="group" aria-labelledby="szEszkFej">
        <p class="sz-oldal-fej" id="szEszkFej">${esc(s.mitKersz)}</p>
        ${ESZK.map(e => eszkozGomb(e, s, 'lista')).join('\n        ')}
        <div class="sz-also">
          <p><span aria-hidden="true">🔒</span> ${esc(v.promise)}</p>
          <p><span aria-hidden="true">⚠️</span> ${esc(v.ai)}</p>
        </div>
      </div>
      <div class="sz-szinpad">
        <div class="sz-huzd" id="szHuzd">
          <input type="file" id="szFajl" class="sz-rejtett" accept="${foto ? foto.accept : 'video/*'}" tabindex="-1" aria-label="${esc(s.valassz)}">
          <button type="button" class="sz-gomb sz-gomb--fo sz-valassz" id="szValassz">${IKON.valassz}<span class="sz-gomb-l">${esc(s.valassz)}</span></button>${foto ? `<button type="button" class="sz-gomb sz-gomb--mas" data-fotohoz aria-label="${esc(s.fotohoz)}" title="${esc(s.fotohoz)}" hidden>${svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M4 17l5-4 3 2 4-4 4 4"/>')}<span class="sz-gomb-l">${esc(s.fotohoz)}</span></button>` : ''}
          <p class="sz-huzd-sz">${esc(s.huzd)}</p>
          <ul class="sz-sorok"><li>${esc(s.sor1)}</li><li>${esc(s.sor2)}</li><li>${esc(s.sor3)}</li></ul>
        </div>
        <div class="sz-rav" id="szRav" hidden>
          <ol><li>${esc(s.rav1)}</li><li>${esc(s.rav2)}</li><li>${esc(s.rav3)}</li></ol>
          <button type="button" class="sz-gomb sz-gomb--mas" data-bezar>${esc(s.ravBezar)}</button>
        </div>
        <div class="sz-video">
          <canvas id="szVaszon" width="640" height="360" role="img" aria-label="${esc(v.elonezet)}"></canvas>
          <div class="sz-sarok">
            <button type="button" id="szVissza" aria-label="${esc(s.vissza)}" title="${esc(s.vissza)}" disabled>${IKON.vissza}</button>
            <button type="button" id="szElore" aria-label="${esc(s.elore)}" title="${esc(s.elore)}" disabled>${IKON.elore}</button>
            <button type="button" id="szElotte" aria-label="${esc(s.elotte)}" title="${esc(s.elotte)}">${IKON.elotte}</button>
          </div>
        </div>
        <div class="sz-allapotsor">
          <span class="sz-pont" aria-hidden="true"></span>
          <span id="szAllapot" role="status" aria-live="polite"></span>
          <span class="sz-szazalek" id="szSzazalek" aria-hidden="true"></span>
          <span class="sz-sav" id="szAllapotSav" role="progressbar" aria-labelledby="szAllapot" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></span>
        </div>
        <div class="sz-lejatszo">
          <button type="button" class="sz-play" id="szPlay" aria-label="${esc(s.play)}" title="${esc(s.play)}">${IKON.play}</button>
          <span id="szIdo">0:00 / 0:00</span>
          <input type="range" class="sz-tekero" id="szTekero" min="0" max="0" step="0.05" value="0" aria-label="${esc(s.tekero)}">
          <button type="button" class="sz-gomb sz-gomb--mas sz-kepgomb" id="szTeljesKep" aria-label="${esc(s.teljesKep)}" title="${esc(s.teljesKep)}">${IKON.kepernyo}<span class="sz-gomb-l">${esc(s.teljesKep)}</span></button>
        </div>
      </div>
      <aside class="sz-panel" id="szPanel" data-lap="zart" aria-labelledby="szEszkFej">
        <div class="sz-fogo" aria-hidden="true"></div>
      ${ESZK.map(panel).join('\n      ')}
      </aside>
      <div class="sz-idosav">
        <div class="sz-csiksor" role="group" aria-label="${esc(s.csik.csoport)}">
          ${CSIK_GOMBOK.map(g => csikGomb(s.csik, g)).join('\n          ')}
          <button type="button" class="sz-csikg sz-csikg--serult" id="szSerultVag" title="${esc(s.serult.tipp)}" hidden>${IKON.serult}<span></span></button>
          <span class="sz-csiktipp" id="szCsikTipp" hidden></span>
          <div class="sz-nagyito" role="group" aria-label="${esc(s.csik.nagyitas)}"><button type="button" id="szNagyKi" aria-label="${esc(s.csik.kicsinyit)}" title="${esc(s.csik.kicsinyit)}" disabled>${IKON.kicsinyit}</button><input type="range" id="szNagy" min="0" max="100" step="1" value="0" aria-label="${esc(s.csik.nagyitas)}"><button type="button" id="szNagyBe" aria-label="${esc(s.csik.nagyit)}" title="${esc(s.csik.nagyit)}">${IKON.nagyit}</button></div>
          <span class="sz-keszhossz" id="szKeszHossz"></span>
        </div>
        <div class="sz-idosav-t" id="szIdosav"></div>
      </div>
      <div class="sz-ikonsor" id="szIkonsor" role="group" aria-labelledby="szEszkFej">
        ${ESZK.map(e => eszkozGomb(e, s, 'ikon')).join('\n        ')}
      </div>
    </div>${foto ? '\n    ' + foto.html : ''}
  </div>
  <p class="fx-priv"><span aria-hidden="true">🔒</span> ${esc(v.promise)} ${esc(v.promiseTail)}${hatter ? ' ' + esc(sz.videoHatter.igeret) : ''}</p>
  ${hirdetes}
  <p class="sz-lab">${esc(v.lic)} ${[...LICENCEK, ...(foto ? foto.licencek : []), ...(hatter ? HATTER_LICENCEK : [])].map(([n, u, l]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a> (${l})`).join(' · ')}</p>
</div>
<script type="application/json" id="szSz">${jsonBe(adat)}</script>
<script>${betoltoJs(vezerlo)}</script>`;
}
