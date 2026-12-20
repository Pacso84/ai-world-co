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
// vago.promise) · semmit nem tárolunk · alapból CSAK a csendvágás BE (semmi nem töltődik le kérés nélkül) · minden
// érintési cél ≥ 44 px · színek: akcentus #43705d (fehér betűvel 5,65:1), halvány szöveg #6b6454; sötét módban
// halvány #9a9388, akcentus-szöveg #7fb39b — a lap --accent-je (#5f8a76, fehérrel 3,9:1) a szerkesztőben NEM.
// ===================================================================

import { betoltoJs, VAGO_UTAK, STILUSOK, NYELVEK, LICENCEK } from './videovago-oldal.js';
import { EQ_SAVOK, EQ_MAX_DB } from './szerkeszto-mag.js';

/** 🔒 Kapcsoló: az új szerkesztőablak élesben. KI = a régi lap változatlanul. Csak user-jóváhagyással `true` (Task 9). */
export const SZERKESZTO_BE = false;

/** A szerkesztő vezérlője (ES-modul; a beágyazott ES5-betöltő tölti, a képesség-ellenőrzés után). */
export const SZERK_VEZERLO = '/assets/free/vago/szerkeszto.js';

/**
 * Az 1. rész eszközei (sorrend = a lista és az ikonsor sorrendje). `alap`: a kezdő állapot — CSAK a csendvágás BE,
 * a Felirat (41–77 MB-os modell), a Zajszűrés és a Hangszín KI. `opc`: a panel első sora (az első mindig a „Ki”).
 * Új eszköz = új bejegyzés itt + ikon (IKON) + szöveg (szerk.eszk.<id>) + panel-tartalom (panelTorzs).
 */
export const ESZKOZOK = [
  { id: 'csend', alap: 'kozepes', opc: ['ki', 'enyhe', 'kozepes', 'eros'] },
  { id: 'felirat', alap: 'ki', opc: ['ki', 'beegetve', 'srt'] },
  { id: 'zaj', alap: 'ki', opc: ['ki', 'be'] },
  { id: 'eq', alap: 'ki', opc: ['ki', 'tiszta', 'mely', 'sajat'] }
];

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// <script>-be ágyazott JSON: a „</” nem zárhatja le idő előtt a szkriptet
const jsonBe = o => JSON.stringify(o).replace(/</g, '\\u003c');

// ── Ikonok: saját vonalas SVG (currentColor), a vázlat rajzai szerint; mindig felirat mellett, aria-hidden ──
const svg = (d, extra = '') => `<svg class="sz-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true" focusable="false"${extra}>${d}</svg>`;
const IKON = {
  csend: svg('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>'),
  felirat: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 10.5a2 2 0 100 3M17 10.5a2 2 0 100 3"/>'),
  zaj: svg('<path d="M3 12h2l2-5 3 10 3-8 2 6 2-3h4"/><path d="M4 4l16 16"/>'),
  eq: svg('<path d="M6 4v6M6 14v6M12 4v2M12 10v10M18 4v10M18 18v2"/><circle cx="6" cy="12" r="2"/><circle cx="12" cy="8" r="2"/><circle cx="18" cy="16" r="2"/>'),
  uj: svg('<path d="M12 5v14M5 12h14"/>'),
  sugo: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 .5c0 1.7-2.5 2-2.5 3.5M12 17h.01"/>'),
  letolt: svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
  megoszt: svg('<path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6"/>'),
  valassz: svg('<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M16 10l5-3v10l-5-3"/>'),
  vissza: svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
  elore: svg('<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 000 12h3"/>'),
  elotte: svg('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>'),
  play: svg('<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>'),
  hely: y => svg(`<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 ${y}h8"/>`)
};
const HELYEK = [['lent', 16], ['kozep', 12], ['fent', 8]];   // a felirat helye (core/videovago-mag.js feliratAlja) + a jel magassága

/** Egy eszköz gombja (asztalon lista-sor, telefonon ikon). Az ikon/sor CSAK a panelt nyitja, állapotot nem vált (spec 5.3). */
function eszkozGomb(e, sz, fajta) {
  const s = sz.eszk[e.id];
  const be = e.alap !== 'ki';
  const nyitva = fajta === 'lista' && e.id === 'csend';   // asztalon a Csend panelje látszik induláskor
  const allId = (fajta === 'lista' ? 'szL-' : 'szI-') + e.id;
  const osztaly = fajta === 'lista' ? 'sz-eszk' : 'sz-ib';
  return `<button type="button" class="${osztaly}" data-eszk="${e.id}"${be ? ' data-be' : ''} aria-expanded="${nyitva}" aria-controls="szPanel" aria-label="${esc(s.nev)}" aria-describedby="${allId}" title="${esc(s.nev)}">`
    + `<span class="sz-ik">${IKON[e.id]}<span class="sz-pipa" aria-hidden="true">✓</span></span>`
    + `<span class="sz-eszk-sz"><b>${esc(s.nev)}</b><small class="sz-allapot" id="${allId}">${esc(s.opc[e.alap])}</small></span></button>`;
}

/** A panel első sora: „Ki · …” választó (role=radiogroup), az alap kijelölve. */
function valaszto(e, sz, cimId) {
  const s = sz.eszk[e.id];
  return `<div class="sz-valaszto" role="radiogroup" aria-labelledby="${cimId}">${e.opc.map(o =>
    `<button type="button" role="radio" data-opc="${o}" aria-checked="${o === e.alap}">${esc(s.opc[o])}</button>`).join('')}</div>`;
}

/** Az eszközök panel-tartalma a választósor alatt. */
function panelTorzs(id, sz, v) {
  const s = sz.eszk[id];
  if (id === 'csend') {
    return `<p class="sz-mag">${esc(s.magyaraz)}</p>
        <p class="sz-info" data-info="csend"></p>`;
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
    return `<p class="sz-mag">${esc(s.magyaraz)}</p>
        <div class="sz-hallgat">
          <button type="button" class="sz-gomb sz-gomb--mas" id="szZajEredeti">${esc(s.eredeti)}</button>
          <button type="button" class="sz-gomb sz-gomb--mas" id="szZajSzurt" disabled>${esc(s.szurve)}</button>
        </div>`;
  }
  // eq — „Saját”: 5 csúszka (±EQ_MAX_DB, 1 dB-es lépés), a sávok a core/szerkeszto-mag.js EQ_SAVOK-ja szerint
  const hz = f => f >= 1000 ? (f / 1000) + ' kHz' : f + ' Hz';
  return `<p class="sz-mag">${esc(s.magyaraz)}</p>
        <div class="sz-eq" id="szEqSajat" hidden>
          <p class="sz-mag">${esc(s.sajatTipp)}</p>
          <div class="sz-eq-savok">${EQ_SAVOK.map((sav, i) =>
            `<label class="sz-eq-sav"><input type="range" min="-${EQ_MAX_DB}" max="${EQ_MAX_DB}" step="1" value="0" data-sav="${i}" aria-label="${esc(s.savNev[i])}"><span>${esc(s.savNev[i])}</span><small>${hz(sav.f)}</small><b class="sz-eq-db" aria-hidden="true">0 dB</b></label>`).join('')}</div>
        </div>`;
}

// ── A LAP SAJÁT KINÉZETE ─────────────────────────────────────────────────────
// A közös fx- osztályok (fejléc, jelvény, papírlap) a style.css-ből jönnek; minden más itt. A színek a lap változóiból
// (--paper, --card, --paper-2, --ink, --line…, sötét módban maguktól sötétek) + a szerkesztő saját változói (--sz-…).
// Asztal (≥ 1024 px): rács; telefon (< 1024 px): oszlop, a kész állapot 100svh magas, a panel alulról felcsúszó lap.
const CSS = `
.sz-page { --sz-akc: #43705d; --sz-akc-szoveg: #43705d; --sz-halvany: #6b6454; --sz-feher: #fff; --sz-vaszon: #000; --sz-csempe: #1b1b1b; --sz-kiemel: #ffd400; --sz-fej: #c0392b; --sz-arany: #b08a3e; }
[data-theme="dark"] .sz-page { --sz-akc-szoveg: #7fb39b; --sz-halvany: #9a9388; }
.sz-page [hidden] { display: none !important; }
.sz-top { padding-bottom: 4px; }
.sz-top .fx-h1 { font-size: clamp(28px, 3.8vw, 44px); }
.sz-top .fx-lead { margin-bottom: 6px; font-size: 17px; }
.sz-akta-sor { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.sz-akta-sor li { display: flex; flex-direction: column; align-items: center; gap: 5px; min-width: 0; font-size: 12.5px; font-weight: 700; line-height: 1.2; text-align: center; color: var(--ink); }
.sz-hiany { margin: 18px 0; padding: 16px 18px; border: 2px solid var(--c-creative, #b7791f); border-radius: 16px; background: color-mix(in srgb, var(--c-creative, #b7791f) 14%, var(--card)); color: var(--ink); font-size: 17px; font-weight: 700; line-height: 1.45; }
.sz-hiany p { margin: 0 0 12px; }
.sz-rejtett { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); clip-path: inset(50%); white-space: nowrap; border: 0; }
svg.sz-i { width: 22px; height: 22px; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linecap: round; stroke-linejoin: round; flex: none; }

/* gombok — a saját akcentussal (fehér betűvel 5,65:1) */
.sz-gomb { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; min-width: 44px; padding: 0 16px; border: 0; border-radius: 999px; font: inherit; font-size: 15px; font-weight: 700; line-height: 1.2; cursor: pointer; white-space: nowrap; }
.sz-gomb--fo { background: var(--sz-akc); color: var(--sz-feher); }
.sz-gomb--mas { background: var(--paper-2); color: var(--ink); }
.sz-gomb:disabled { cursor: default; opacity: .6; }
.sz-page button:focus-visible, .sz-page select:focus-visible, .sz-page input:focus-visible, .sz-page textarea:focus-visible { outline: 3px solid var(--ink); outline-offset: 2px; }

/* ── a szerkesztőablak (asztal) ── */
.sz-app { position: relative; display: grid; grid-template-columns: 240px 1fr 320px; grid-template-rows: 60px 1fr 168px;
  grid-template-areas: "fej fej fej" "oldal szinpad panel" "oldal ido ido"; height: min(78vh, 760px); min-height: 520px; margin: 18px 0 14px;
  border: 1px solid var(--line-strong); border-radius: 14px; overflow: hidden; background: var(--paper); color: var(--ink); box-shadow: 0 10px 34px rgba(0, 0, 0, .10);
  scroll-margin-top: 72px; }   /* görgetéskor a ragadós menüsor ne takarja a felső sávot */
.sz-fej { grid-area: fej; display: flex; align-items: center; gap: 10px; min-width: 0; padding: 0 14px; background: var(--card); border-bottom: 1px solid var(--line); }
.sz-nev { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 15.5px; font-weight: 700; }
.sz-inapp { max-width: 230px; margin: 0; font-size: 13px; line-height: 1.3; color: var(--sz-halvany); }
.sz-kerdes, .sz-sugo { grid-area: szinpad; align-self: start; justify-self: center; z-index: 3; width: min(440px, calc(100% - 24px)); margin-top: 12px; padding: 14px 16px;
  border: 1px solid var(--line-strong); border-radius: 14px; background: var(--card); box-shadow: 0 8px 28px rgba(0, 0, 0, .18); font-size: 15px; line-height: 1.5; }
.sz-kerdes p, .sz-sugo p { margin: 0 0 10px; }
.sz-kerdes-gombok { display: flex; flex-wrap: wrap; gap: 8px; }

/* eszközlista (bal) */
.sz-oldal { grid-area: oldal; display: flex; flex-direction: column; gap: 4px; min-height: 0; padding: 14px 10px; overflow: auto; background: var(--card); border-right: 1px solid var(--line); }
.sz-oldal-fej { margin: 2px 8px 8px; font-size: 13px; font-weight: 700; line-height: 1.35; color: var(--sz-halvany); }
.sz-eszk { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; padding: 8px 10px; border: 2px solid transparent; border-radius: 12px; background: transparent; color: var(--ink); font: inherit; text-align: left; cursor: pointer; }
.sz-eszk:hover { background: var(--paper-2); }
.sz-eszk[aria-expanded="true"] { background: color-mix(in srgb, var(--sz-akc) 10%, var(--card)); border-color: color-mix(in srgb, var(--sz-akc) 45%, transparent); }
.sz-ik { position: relative; display: grid; place-items: center; flex: none; width: 40px; height: 40px; border-radius: 10px; background: var(--paper-2); color: var(--ink); }
[data-be] > .sz-ik { background: var(--sz-akc); color: var(--sz-feher); }
.sz-pipa { position: absolute; right: -5px; top: -5px; display: none; place-items: center; width: 18px; height: 18px; border: 2px solid var(--card); border-radius: 50%; background: var(--sz-akc); color: var(--sz-feher); font-size: 11px; font-weight: 900; line-height: 1; }
[data-be] .sz-pipa { display: grid; }
.sz-eszk-sz { display: flex; flex-direction: column; min-width: 0; line-height: 1.25; }
.sz-eszk-sz b { font-size: 15px; }
.sz-allapot { font-size: 13px; font-weight: 600; color: var(--sz-halvany); }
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
.sz-video { position: relative; flex: 1; align-self: stretch; min-height: 0; }
.sz-video canvas { position: absolute; inset: 0; display: block; width: auto; height: auto; max-width: 100%; max-height: 100%; margin: auto; object-fit: contain; border-radius: 12px; background: var(--sz-vaszon); touch-action: manipulation; }
.sz-sarok { position: absolute; top: 8px; right: 8px; z-index: 1; display: flex; gap: 6px; }
.sz-sarok button { display: grid; place-items: center; width: 44px; height: 44px; border: 0; border-radius: 12px; background: color-mix(in srgb, var(--card) 92%, transparent); color: var(--ink); box-shadow: 0 1px 4px rgba(0, 0, 0, .2); cursor: pointer; }
.sz-sarok button:disabled { opacity: .45; cursor: default; }
.sz-allapotsor { display: flex; align-items: center; gap: 10px; width: 100%; max-width: 480px; min-height: 24px; font-size: 14px; font-weight: 700; }
.sz-allapotsor:has(#szAllapot:empty) .sz-pont { display: none; }
.sz-pont { flex: none; width: 10px; height: 10px; border-radius: 50%; background: var(--sz-arany); }
.sz-sav { flex: 1; min-width: 60px; height: 8px; border-radius: 99px; background: var(--paper-2); overflow: hidden; }
.sz-sav > i { display: block; width: 0; height: 100%; border-radius: 99px; background: var(--sz-akc); transition: width .25s ease; }
.sz-lejatszo { display: flex; align-items: center; gap: 12px; font-size: 14px; font-variant-numeric: tabular-nums; }
.sz-play { display: grid; place-items: center; flex: none; width: 44px; height: 44px; border: 0; border-radius: 50%; background: var(--sz-akc); color: var(--sz-feher); cursor: pointer; }
.sz-play svg.sz-i { width: 18px; height: 18px; }
#szApp[data-allapot="ures"] .sz-video, #szApp[data-allapot="ures"] .sz-lejatszo, #szApp[data-allapot="ures"] .sz-allapotsor:not([data-uzenet]) { display: none; }   /* üzenettel (rossz fájl) üres állapotban is látszik */
#szApp[data-allapot="kesz"] .sz-huzd { display: none; }

/* panel (jobb) */
.sz-panel { grid-area: panel; display: flex; flex-direction: column; gap: 14px; min-height: 0; padding: 16px; overflow: auto; background: var(--card); border-left: 1px solid var(--line); }
.sz-fogo { display: none; }
.sz-p { display: flex; flex-direction: column; gap: 12px; }
.sz-p-fej { display: flex; align-items: center; gap: 10px; margin: 0; font-family: 'Schibsted Grotesk', sans-serif; font-size: 17px; font-weight: 800; color: var(--ink); }
.sz-p-ik { display: grid; place-items: center; flex: none; width: 36px; height: 36px; border-radius: 10px; background: var(--sz-akc); color: var(--sz-feher); }
.sz-valaszto { display: flex; flex-wrap: wrap; gap: 4px; padding: 4px; border-radius: 12px; background: var(--paper-2); }
.sz-valaszto button { flex: 1 1 auto; min-width: 44px; min-height: 44px; padding: 4px 8px; border: 0; border-radius: 9px; background: transparent; color: var(--ink); font: inherit; font-size: 14px; font-weight: 700; line-height: 1.15; cursor: pointer; }
.sz-valaszto button[aria-checked="true"] { background: var(--card); color: var(--sz-akc-szoveg); box-shadow: 0 1px 3px rgba(0, 0, 0, .14); }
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

/* idősáv (alul) — a tartalmát a vezérlő rajzolja (Task 6, idosav.js) */
.sz-idosav { grid-area: ido; position: relative; min-width: 0; min-height: 0; padding: 10px 16px 12px; overflow: hidden; background: var(--card); border-top: 1px solid var(--line); }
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
  .sz-kerdes, .sz-sugo { position: absolute; top: 57px; left: 8px; right: 8px; width: auto; margin: 0; }
  .sz-oldal { display: none; }
  /* a színpad NEM mehet a tartalma alá (különben az idősáv a ▶ gombra fest): helyszűkében csak a .sz-panel zsugorodik, az görget */
  .sz-szinpad { order: 3; flex: 1 1 auto; min-height: min-content; gap: 8px; padding: 8px; }
  .sz-rav { order: -1; }
  .sz-video { min-height: 120px; }
  .sz-allapotsor { order: 1; max-width: none; padding: 0 4px; }
  .sz-lejatszo { order: 2; align-self: stretch; }
  .sz-idosav { order: 4; flex: none; min-height: 48px; padding: 6px 12px; }
  .sz-panel { order: 5; flex: 0 1 auto; max-height: 45%; gap: 10px; padding: 8px 14px 12px; border-left: 0; border-radius: 20px 20px 0 0; box-shadow: 0 -6px 24px rgba(0, 0, 0, .14); }
  #szPanel[data-lap="zart"] { display: none; }
  .sz-fogo { display: block; flex: none; width: 40px; height: 5px; margin: 0 auto; border-radius: 99px; background: var(--line-strong); }
  .sz-p-fej { font-size: 16px; }
  .sz-ikonsor { order: 6; display: flex; flex: none; gap: 4px; padding: 6px 6px 8px; background: var(--card); border-top: 1px solid var(--line); }
  .sz-ib { display: flex; flex: 1 1 0; flex-direction: column; align-items: center; gap: 3px; min-width: 0; min-height: 44px; padding: 2px; border: 0; background: none; color: var(--ink); font: inherit; font-size: 12.5px; font-weight: 700; line-height: 1.15; text-align: center; cursor: pointer; }
  .sz-ib .sz-ik { width: 46px; height: 46px; border-radius: 13px; }
  .sz-ib .sz-eszk-sz { align-items: center; }
  .sz-ib .sz-eszk-sz b { font-size: 12.5px; }
  .sz-ib .sz-allapot { font-size: 12px; }
  .sz-ib[aria-expanded="true"] .sz-ik { outline: 3px solid color-mix(in srgb, var(--sz-akc) 45%, transparent); outline-offset: 2px; }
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
/* alacsony telefonon nyitott lapnál a rávezető sáv enged: a ▶, a videó és az ikonsor marad, a lapnak is jut hely (csukva visszajön) */
@media (max-width: 1023px) and (max-height: 760px) {
  #szApp:has(#szPanel[data-lap="nyitott"]) .sz-rav { display: none; }
}
@media (prefers-reduced-motion: reduce) { .sz-sav > i { transition: none; } }
`;

/**
 * A szerkesztőablakos /video-cutter lap törzse (a pageShell <main>-jébe).
 * @param {object} sz  vagoSzoveg(lang)
 * @param {{lp?: string, hirdetes?: string}} [opts]  lp: nyelvi előtag (pl. '/hu'); hirdetes: a kész hirdetés-blokk (core/ads.js)
 */
export function szerkesztoHtml(sz, { lp = '', hirdetes = '' } = {}) {
  const v = sz.vago, s = sz.szerk;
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
  const panel = e => `<section class="sz-p" data-panel="${e.id}" aria-labelledby="szP-${e.id}"${e.id === 'csend' ? '' : ' hidden'}>
        <h2 class="sz-p-fej" id="szP-${e.id}"><span class="sz-p-ik">${IKON[e.id]}</span>${esc(s.eszk[e.id].nev)}</h2>
        ${valaszto(e, s, 'szP-' + e.id)}
        ${panelTorzs(e.id, s, v)}
      </section>`;
  return `<style id="szCss">${CSS}</style>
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
      <ul class="sz-akta-sor">${ESZKOZOK.map(e => `<li><span class="sz-ik"${e.alap !== 'ki' ? ' data-be' : ''}>${IKON[e.id]}</span>${esc(s.eszk[e.id].nev)}</li>`).join('')}</ul>
    </div>
  </section>
  <p class="sz-hiany" id="vgHiany" role="alert" hidden data-betoltes="${esc(v.betoltesHiba)}">${esc(v.hiany)}</p>
  <div class="sz-hiany" id="vgInApp" role="alert" hidden>
    <p>${esc(v.inApp)}</p>
    <button type="button" class="sz-gomb sz-gomb--mas" id="vgInAppTovabb">${esc(v.inAppTovabb)}</button>
  </div>
  <div id="vgApp">
    <div class="sz-app" id="szApp" data-allapot="ures">
      <div class="sz-fej">
        <button type="button" class="sz-gomb sz-gomb--mas sz-gomb--tel-ikon" id="szUjFajl" aria-label="${esc(s.ujFajl)}" title="${esc(s.ujFajl)}">${IKON.uj}<span class="sz-gomb-l">${esc(s.ujFajl)}</span></button>
        <span class="sz-nev" id="szNev"></span>
        <button type="button" class="sz-gomb sz-gomb--mas sz-gomb--tel-ikon" id="szSugo" aria-expanded="false" aria-controls="szSugoPanel" aria-label="${esc(s.sugo)}" title="${esc(s.sugo)}">${IKON.sugo}<span class="sz-gomb-l">${esc(s.sugo)}</span></button>
        <button type="button" class="sz-gomb sz-gomb--mas sz-gomb--tel-ikon" id="szMegoszt" aria-label="${esc(s.megoszt)}" title="${esc(s.megoszt)}" hidden>${IKON.megoszt}<span class="sz-gomb-l">${esc(s.megoszt)}</span></button>
        <button type="button" class="sz-gomb sz-gomb--fo" id="szLetolt" disabled>${IKON.letolt}<span class="sz-gomb-l">${esc(s.letolt)}</span></button>
        <p class="sz-inapp" id="szInAppLetolt" hidden>${esc(s.inAppLetolt)}</p>
      </div>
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
      <div class="sz-oldal" id="szEszkozok" role="group" aria-labelledby="szEszkFej">
        <p class="sz-oldal-fej" id="szEszkFej">${esc(s.mitKersz)}</p>
        ${ESZKOZOK.map(e => eszkozGomb(e, s, 'lista')).join('\n        ')}
        <div class="sz-also">
          <p><span aria-hidden="true">🔒</span> ${esc(v.promise)}</p>
          <p><span aria-hidden="true">⚠️</span> ${esc(v.ai)}</p>
        </div>
      </div>
      <div class="sz-szinpad">
        <div class="sz-huzd" id="szHuzd">
          <input type="file" id="szFajl" class="sz-rejtett" accept="video/*" tabindex="-1" aria-label="${esc(s.valassz)}">
          <button type="button" class="sz-gomb sz-gomb--fo sz-valassz" id="szValassz">${IKON.valassz}<span class="sz-gomb-l">${esc(s.valassz)}</span></button>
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
          <span class="sz-sav" id="szAllapotSav" role="progressbar" aria-labelledby="szAllapot" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></span>
        </div>
        <div class="sz-lejatszo">
          <button type="button" class="sz-play" id="szPlay" aria-label="${esc(s.play)}" title="${esc(s.play)}">${IKON.play}</button>
          <span id="szIdo">0:00 / 0:00</span>
        </div>
      </div>
      <aside class="sz-panel" id="szPanel" data-lap="zart" aria-labelledby="szEszkFej">
        <div class="sz-fogo" aria-hidden="true"></div>
      ${ESZKOZOK.map(panel).join('\n      ')}
      </aside>
      <div class="sz-idosav" id="szIdosav"></div>
      <div class="sz-ikonsor" id="szIkonsor" role="group" aria-labelledby="szEszkFej">
        ${ESZKOZOK.map(e => eszkozGomb(e, s, 'ikon')).join('\n        ')}
      </div>
    </div>
  </div>
  <p class="fx-priv"><span aria-hidden="true">🔒</span> ${esc(v.promise)} ${esc(v.promiseTail)}</p>
  ${hirdetes}
  <p class="sz-lab">${esc(v.lic)} ${LICENCEK.map(([n, u, l]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a> (${l})`).join(' · ')}</p>
</div>
<script type="application/json" id="szSz">${jsonBe(adat)}</script>
<script>${betoltoJs(SZERK_VEZERLO)}</script>`;
}
