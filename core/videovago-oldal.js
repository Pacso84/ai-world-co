// ===================================================================
// 🎬 VIDEÓVÁGÓ — az eszközoldal HTML-je (/video-cutter) (2026-12-05, Task 5)
// ===================================================================
//
// MIÉRT VAN: a user 12-04-én: „csináljunk influenszereknek segítő oldalt MI-vel!” → „Egy hasonló,
// egyszerűbb vágót az oldalra, ami böngészőben fut, mindenkinek, telepítés nélkül: csendvágás +
// felirat.” Ez az oldal HÁZA: fejléc-hős, beállítások, haladás, előnézet + szerkeszthető szólista,
// letöltés. A munkát a website/assets/free/vago/vago.js végzi (ES-modul), amit a lapba ágyazott
// kis ES5-betöltő tölt be — CSAK a képesség-ellenőrzés után (régi iOS-es Facebook-böngészőben
// az `import()` / `=>` szintaxishiba lenne, és az egész szkript leállna).
// Terv: docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md
//
// ÉLESÍTÉS: a `KREATOR_MUHELY_BE` alapból HAMIS — a lapot a build (Task 7) csak akkor írja ki, ha
// a user az előnézet (Task 8) után „igen”-t mondott.
//
// SZABÁLYOK (a terv szerint): COOP/COEP fejléc TILOS (AdSense) · oldalanként EGY hirdetés, az eszköz
// ALATT · egy H1 · AOS nincs · ár, összehasonlítás, „lájkolj/oszd meg” kérés NINCS · az MI-felirat
// jelölése és az ígéret („Your video never leaves your device.”) szó szerint · semmi nem tárolódik.
// ===================================================================

/** 🔒 Kapcsoló: a videóvágó + a Kreátor-műhely látható-e élesben. Csak user-jóváhagyással `true`. */
export const KREATOR_MUHELY_BE = true;   // ✅ ÉLES 2026-12-07 (user az előnézet után: „rád bízom!”) — KI: false

/** Az oldalak útvonalai (a Task 7 buildje és a belső linkek ezt használják). */
export const VAGO_UTAK = { vago: 'video-cutter', muhely: 'creators' };

/**
 * Videó-eszköz útmutatója-e (a hang-/zenegenerátorok — ElevenLabs, Suno — NEM: a videóvágó nem az ő olvasóiknak való; controller 12-06) (a cikk-lábjegyzetbe kerül a /video-cutter linkje, Task 7).
 * Név szerinti lista (kisbetűs egyezés), mert a /more-tools besorolása („more”) ennél tágabb: kép, adat is.
 * Ismeretlen név → hamis (nem tolunk linket olyan cikkre, ahol nem illik).
 */
const VIDEO_ESZKOZOK = new Set(['kling', 'sora', 'runway', 'veo', 'google flow', 'flow', 'heygen', 'synthesia', 'luma', 'pika', 'capcut']);
export function videoUtmutatoE(g) {
  const nev = String((g && (g.tool || g.company)) || '').trim().toLowerCase();
  return nev !== '' && VIDEO_ESZKOZOK.has(nev);
}

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// <script>-be ágyazott JSON: a „</” nem zárhatja le idő előtt a szkriptet
const jsonBe = o => JSON.stringify(o).replace(/</g, '\\u003c');

const VAGO_VEZERLO = '/assets/free/vago/vago.js';
// 🪟 2026-12-17: a szerkesztőablak (core/szerkeszto-oldal.js) is ezeket használja — exportálva, a kimenet változatlan
export const STILUSOK = ['klasszikus', 'doboz', 'nagy'];
const EROK = ['enyhe', 'kozepes', 'eros'];
export const NYELVEK = ['auto', 'en', 'hu', 'es'];
// A nyílt forrású részek és licenceik (a lábjegyzet linkkel)
export const LICENCEK = [
  ['Mediabunny', 'https://mediabunny.dev', 'MPL-2.0'],
  ['transformers.js', 'https://github.com/huggingface/transformers.js', 'Apache-2.0'],
  ['Whisper', 'https://github.com/openai/whisper', 'MIT'],
  ['GTCRN', 'https://github.com/Xiaobin-Rong/gtcrn', 'MIT'],   // a zajszűrő modellje (12-07; a fájl: free/vago/lib/gtcrn/, licenccel)
  // 12-27: a böngészőnek ismeretlen hangok dekódolói (free/vago/lib/ac3/ és amr/, licencekkel)
  ['FFmpeg', 'https://ffmpeg.org', 'LGPL-2.1'],
  ['OpenCORE AMR', 'https://github.com/audiojs/decode', 'Apache-2.0']
];

// ── A BEÁGYAZOTT BETÖLTŐ (ES5!) ──────────────────────────────────────────────
// Ugyanazt a képesség-listát ellenőrzi, mint a core/videovago-mag.js `kepessegek()` — kézzel másolva,
// mert a mag.js-t csak a képesség-ellenőrzés UTÁN töltjük. Hiányzó képességnél a #vgHiany látszik és
// az eszköz rejtve; ha a modul betöltése bukik, ugyanez a doboz a „nem töltődött be” üzenettel.
// Nincs benne `=>`, `let`, `const`, `?.`, sablonszöveg (a videovago-oldal.test.js őrzi).
// 12-06 (záró átnézés I1): a Facebook/Instagram app belső böngészőjében (UA: FBAN/FBAV/FB_IAB/Instagram) a
// kész videó letöltése sokszor nem működik → előbb a #vgInApp doboz („nyisd meg a böngésződben”) látszik,
// a „Kipróbálom itt is” gombbal mégis indul (NEM tiltás — a user FB-appos mérése dönt majd).
// 🪟 2026-12-17 (szerkesztő, Task 5): függvénnyé emelve, hogy a szerkesztőablak (core/szerkeszto-oldal.js) a SAJÁT
// vezérlőjét tölthesse ugyanezzel a betöltővel; a régi lap a VAGO_VEZERLO-val bájtra ugyanazt kapja, mint eddig.
// A rejtett eszköz-doboz mindkét lapon a #vgApp (a szerkesztőben a #szApp köré tett burok).
export function betoltoJs(vezerlo) {
  return `(function () {
  var kell = ['VideoDecoder', 'VideoEncoder', 'AudioDecoder', 'AudioEncoder', 'WebAssembly', 'Worker'];
  var doboz = document.getElementById('vgHiany');
  var app = document.getElementById('vgApp');
  function hiany() { if (app) app.hidden = true; if (doboz) doboz.hidden = false; }
  function hiba() {
    if (doboz) { var u = doboz.getAttribute('data-betoltes'); if (u) doboz.textContent = u; }
    hiany();
  }
  for (var i = 0; i < kell.length; i++) {
    if (window[kell[i]] === undefined || window[kell[i]] === null) { hiany(); return; }
  }
  function indit() {
    try {
      new Function('u', 'return import(u)')('${vezerlo}').then(null, hiba);
    } catch (e) { hiba(); }
  }
  var ua = (window.navigator && window.navigator.userAgent) || '';
  var appBelul = document.getElementById('vgInApp');
  if (appBelul && /FBAN|FBAV|FB_IAB|Instagram/.test(ua)) {
    if (app) app.hidden = true;
    appBelul.hidden = false;
    var tovabb = document.getElementById('vgInAppTovabb');
    if (tovabb) tovabb.onclick = function () { appBelul.hidden = true; if (app) app.hidden = false; indit(); };
    return;
  }
  indit();
})();`;
}

// ── A LAP SAJÁT KINEZETE ─────────────────────────────────────────────────────
// A közös `fx-` osztályok (fejléc, gomb, jelvény, papírlap, számozott sáv) a style.css-ből jönnek;
// itt csak az, ami a videóvágóra jellemző. Mobilon (390 px) nagy koppintási felület (≥ 48 px), asztalon
// a tartalom 920 px-nél nem szélesebb. A színek a lap változóiból jönnek (sötét módban is jók).
const MUHELY_CSS = `/* — a Kreátor-műhely (/creators) csempéi (12-28, user: „inkább csempékbe… és ugyanezen az oldalon” a szerkesztő) — */
.mh-fej { padding-bottom: 0; }
.mh-fej .fx-h1 { font-size: clamp(28px, 3.8vw, 44px); }
.mh-fej .fx-lead { max-width: 62ch; margin-bottom: 16px; }
.mh-fej .fx-btn { min-height: 48px; text-decoration: none; }
.mh-cim { margin: 34px 0 16px; font-family: 'Schibsted Grotesk', sans-serif; font-size: clamp(24px, 3vw, 32px); font-weight: 800; letter-spacing: -0.015em; color: var(--ink, #1c1c1c); }
.mh-lepesek { display: grid; grid-template-columns: repeat(20, minmax(0, 1fr)); grid-auto-flow: dense; gap: 20px 14px; margin: 0 0 22px; padding: 0; list-style: none; }
.mh-lepes { grid-column: span 4; margin: 0; }
.mh-lepes:nth-child(n+6) { grid-column: span 5; }
.mh-lepes.mh-lepes:has(details[open]) { grid-column: 1 / -1; }
.mh-lepes summary { display: grid; grid-template-columns: minmax(0, 1fr); row-gap: 9px; cursor: pointer; list-style: none; border-radius: 14px; }
.mh-lepes summary::-webkit-details-marker { display: none; }
.mh-lepes summary:focus-visible { outline: 3px solid var(--accent, #5f8a76); outline-offset: 4px; }
.mh-kocka { position: relative; display: block; overflow: hidden; height: 122px; border-radius: 14px; background: var(--mh-c); }
.mh-kocka img { display: block; width: 100%; height: 100%; object-fit: cover; }
.mh-jel { margin: -8px 0 0; font-size: 13.5px; color: var(--muted, #666); }
.mh-kocka::after { content: '+'; position: absolute; z-index: 2; top: 7px; right: 7px; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: rgba(0, 0, 0, .3); color: #fff; font: 700 16px/1 system-ui, sans-serif; }
.mh-lepes summary:hover .mh-kocka::after { background: rgba(0, 0, 0, .55); }
.mh-lepes details[open] .mh-kocka::after { content: '–'; }
.mh-lepes h3 { margin: 0; font-family: 'Schibsted Grotesk', sans-serif; font-size: 16.5px; font-weight: 700; line-height: 1.25; letter-spacing: -0.01em; color: var(--ink, #1c1c1c); }
.mh-lepes details:not([open]) .mh-elso { display: none; }
.mh-lepes details[open] { padding: 14px; border-radius: 18px; background: var(--card, #fff); }
.mh-lepes details[open] summary { grid-template-columns: 148px minmax(0, 1fr); grid-template-rows: auto 1fr; column-gap: 18px; row-gap: 5px; }
.mh-lepes details[open] .mh-kocka { grid-row: 1 / span 2; height: 84px; }
.mh-lepes details[open] h3 { font-size: 21px; }
.mh-elso { font-size: 16px; line-height: 1.5; color: var(--ink, #1c1c1c); }
.mh-tobbi { padding-left: 166px; }
.mh-tobbi p { max-width: 72ch; margin: 0; font-size: 16px; line-height: 1.55; color: var(--ink, #1c1c1c); }
.mh-tobbi .fx-btn { margin-top: 12px; min-height: 46px; padding-inline: 18px; font-size: 15px; text-decoration: none; }
.mh-halado { margin: 24px 0 8px; padding: 18px 20px; border: 2px dashed var(--line-strong, #bbb); border-radius: 16px; background: var(--paper-2, #f6f6f3); }
.mh-halado h2 { margin: 0 0 8px; font-family: 'Schibsted Grotesk', sans-serif; font-size: 19px; font-weight: 800; color: var(--ink, #1c1c1c); }
.mh-halado p { margin: 0; font-size: 16.5px; line-height: 1.6; color: var(--ink, #1c1c1c); }
@media (max-width: 1023px) { .mh-lepesek { grid-template-columns: repeat(3, minmax(0, 1fr)); } .mh-lepes.mh-lepes { grid-column: span 1; } }
@media (max-width: 640px) {
  .mh-lepesek { gap: 14px 9px; } .mh-cim { margin: 24px 0 12px; }
  .mh-kocka { height: 76px; border-radius: 12px; }
  .mh-kocka::after { top: 4px; right: 4px; width: 18px; height: 18px; font-size: 13px; }
  .mh-lepes summary { row-gap: 6px; }
  .mh-lepes details:not([open]) h3 { font-size: 14px; line-height: 1.2; overflow-wrap: break-word; }
  .mh-lepes details[open] summary { grid-template-columns: 104px minmax(0, 1fr); column-gap: 12px; }
  .mh-lepes details[open] .mh-kocka { grid-row: 1; } .mh-lepes details[open] h3 { align-self: center; font-size: 18px; }
  .mh-elso { grid-column: 1 / -1; margin-top: 5px; } .mh-tobbi { padding: 5px 0 0; }
}
`;
const CSS = `
.vg-page { max-width: 920px; margin-inline: auto; }
.vg-page [hidden] { display: none !important; }
.vg-hiany { margin: 18px 0; padding: 16px 18px; border: 2px solid var(--c-creative, #b7791f); border-radius: 16px; background: color-mix(in srgb, var(--c-creative, #b7791f) 14%, var(--card, #fff)); color: var(--ink, #1c1c1c); font-size: 17px; font-weight: 700; line-height: 1.45; }
.vg-inapp p { margin: 0 0 12px; }
.vg-inapp .fx-btn { min-height: 48px; }
.vg-lap { margin: 18px 0; }
.vg-hint { margin: 10px 0 0; font-size: 14.5px; line-height: 1.5; color: var(--muted, #666); }
.vg-fajl { box-sizing: border-box; display: block; width: 100%; max-width: 100%; padding: 10px; border: 2px dashed var(--line-strong, #bbb); border-radius: 14px; background: var(--paper, #fff); color: var(--ink, #1c1c1c); font: inherit; font-size: 15px; cursor: pointer; }
.vg-fajl::file-selector-button { margin-right: 12px; min-height: 46px; padding: 10px 20px; border: 1px solid var(--accent, #5f8a76); border-radius: 999px; background: var(--accent, #5f8a76); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
.vg-uzenet { margin: 12px 0 0; padding: 0; font-size: 16px; line-height: 1.5; font-weight: 600; color: var(--ink, #1c1c1c); }
.vg-uzenet:empty { display: none; }
.vg-uzenet--hiba { padding: 12px 14px; border-left: 5px solid #c0392b; border-radius: 8px; background: color-mix(in srgb, #c0392b 10%, var(--card, #fff)); }
.vg-uzenet--info { padding: 12px 14px; border-left: 5px solid var(--accent, #5f8a76); border-radius: 8px; background: color-mix(in srgb, var(--accent, #5f8a76) 12%, var(--card, #fff)); }
.vg-racs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 20px; }
.vg-racs .fx-select { min-height: 48px; width: 100%; font-size: 16px; }
.vg-felirat-sor { grid-column: 1 / -1; }
.vg-felirat-sor .fx-check { min-height: 48px; display: flex; align-items: center; gap: 10px; font-size: 16.5px; font-weight: 700; }
.vg-felirat-sor input { width: 22px; height: 22px; }
.vg-stilus { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.vg-csempe { display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 8px; min-height: 92px; padding: 10px 6px; border: 2px solid var(--line, #ddd); border-radius: 14px; background: #1b1b1b; color: #fff; font: inherit; cursor: pointer; }
.vg-csempe[aria-pressed="true"] { border-color: var(--accent, #5f8a76); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #5f8a76) 35%, transparent); }
.vg-csempe:focus-visible { outline: 2px solid var(--ink, #1c1c1c); outline-offset: 2px; }
.vg-csempe-minta { font-weight: 800; font-size: 17px; line-height: 1.1; text-align: center; }
.vg-csempe--klasszikus .vg-csempe-minta { color: #fff; text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 0 4px #000; }
.vg-csempe--doboz .vg-csempe-minta { padding: 2px 6px; background: rgba(0, 0, 0, .75); color: #fff; box-shadow: 0 0 0 1px #444; }
.vg-csempe--nagy .vg-csempe-minta { font-size: 22px; color: #ffd400; text-shadow: -1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000; }
.vg-csempe-nev { font-size: 13.5px; font-weight: 700; color: #fff; }
.vg-inditsor { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 20px; margin: 20px 0 6px; }
.vg-inditsor .fx-btn { min-height: 52px; padding-inline: 32px; font-size: 17px; }
.vg-halad { margin: 18px 0; padding: 16px 18px; border: 1px solid var(--line, #ddd); border-radius: 16px; background: var(--card, #fff); }
.vg-halad-szoveg { margin: 0 0 10px; font-size: 16px; font-weight: 700; color: var(--ink, #1c1c1c); }
.vg-halad-sav { height: 14px; border-radius: 999px; background: var(--paper-2, #eee); overflow: hidden; }
.vg-halad-sav > i { display: block; height: 100%; width: 0; border-radius: 999px; background: var(--accent, #5f8a76); transition: width .25s ease; }
.vg-elo { position: relative; margin: 6px 0 14px; }
.vg-elo canvas { display: block; width: 100%; height: auto; max-height: 68vh; border-radius: 14px; background: #000; object-fit: contain; touch-action: manipulation; }
.vg-lejatszo { display: flex; align-items: center; gap: 12px; margin: 10px 0 0; }
.vg-lejatszo .fx-btn { min-width: 52px; justify-content: center; padding-inline: 18px; }
.vg-lejatszo input[type="range"] { flex: 1; min-width: 0; height: 36px; accent-color: var(--accent, #5f8a76); }
.vg-ido { min-width: 5.5em; font-size: 14px; font-variant-numeric: tabular-nums; color: var(--muted, #666); text-align: right; }
.vg-oszlopok { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 22px; align-items: start; margin-top: 22px; }
.vg-alcim { margin: 0 0 6px; font-family: 'Schibsted Grotesk', sans-serif; font-size: 17px; font-weight: 800; color: var(--ink, #1c1c1c); }
.vg-szavak { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 0; padding: 0; max-height: 340px; overflow: auto; }
.vg-szo { min-height: 44px; padding: 8px 14px; border: 1px solid var(--line-strong, #bbb); border-radius: 999px; background: var(--card, #fff); color: var(--ink, #1c1c1c); font: inherit; font-size: 16px; cursor: pointer; }
.vg-szo:focus-visible, .vg-vagas-gomb:focus-visible { outline: 2px solid var(--ink, #1c1c1c); outline-offset: 2px; }
.vg-szo--torolt { text-decoration: line-through; opacity: .55; }
.vg-szo-be { min-height: 44px; width: 9em; max-width: 100%; padding: 8px 12px; border: 2px solid var(--accent, #5f8a76); border-radius: 999px; background: var(--card, #fff); color: var(--ink, #1c1c1c); font: inherit; font-size: 16px; }
.vg-vagasok { display: grid; gap: 6px; margin: 10px 0 0; padding: 0; list-style: none; max-height: 340px; overflow: auto; }
.vg-vagas { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; padding: 4px 6px 4px 14px; border: 1px solid var(--line, #ddd); border-radius: 12px; background: var(--card, #fff); font-size: 15px; font-variant-numeric: tabular-nums; }
.vg-vagas--megtartva { opacity: .6; text-decoration: line-through; }
.vg-vagas-gomb { min-width: 48px; min-height: 48px; border: 0; border-radius: 10px; background: transparent; font-size: 20px; cursor: pointer; }
.vg-letoltes { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; margin: 22px 0 6px; }
.vg-letoltes .fx-btn { min-height: 52px; font-size: 16.5px; }
.vg-allapot { margin: 8px 0 0; font-size: 15px; font-weight: 600; color: var(--muted, #666); }
.vg-lab { margin: 26px 0 8px; font-size: 14px; line-height: 1.6; color: var(--muted, #666); }
.vg-lab a { color: inherit; }
.vg-minta { padding-bottom: 26px; }
.vg-sav { display: grid; grid-template-columns: 4.2em minmax(0, 1fr); align-items: center; gap: 8px; margin: 8px 0; font-size: 12.5px; font-weight: 700; color: var(--muted, #666); }
.vg-csik { display: flex; gap: 3px; height: 14px; }
.vg-csik i { display: block; border-radius: 4px; background: var(--accent, #5f8a76); }
.vg-csik i.cs { background: repeating-linear-gradient(135deg, var(--line-strong, #bbb) 0 4px, transparent 4px 8px); }
.vg-pelda { margin: 16px 0 0; padding: 8px 10px; border-radius: 8px; background: #1b1b1b; color: #fff; font-weight: 800; font-size: 17px; text-align: center; }
.vg-pelda b { color: #ffd400; }
@media (max-width: 640px) {
  .vg-racs { grid-template-columns: 1fr; }
  .vg-oszlopok { grid-template-columns: 1fr; gap: 6px; }
  .vg-letoltes .fx-btn { flex: 1 1 100%; justify-content: center; }
  .vg-inditsor .fx-btn { flex: 1 1 100%; justify-content: center; }
  .vg-szavak, .vg-vagasok { max-height: 260px; }
  .vg-csempe { min-height: 84px; }
}
@media (prefers-reduced-motion: reduce) { .vg-halad-sav > i { transition: none; } }
${MUHELY_CSS}`;

/** A fejléc-hős papírlapja: a vágás képe (előtte csíkos szünetekkel, utána tömören) + egy minta-felirat. */
function mintaLap(v) {
  const m = v.minta;
  const csik = lista => `<span class="vg-csik">${lista.map(([s, n]) => `<i${n ? ' class="cs"' : ''} style="flex:${s}"></i>`).join('')}</span>`;
  return `<div class="fx-akta vg-minta" aria-hidden="true">
      <span class="fx-akta-fej"><span class="fx-akta-ai">AI</span>${esc(v.name)}</span>
      <div class="vg-sav"><span>${esc(m.elotte)}</span>${csik([[3, 0], [2, 1], [4, 0], [2, 1], [3, 0], [1, 1], [3, 0]])}</div>
      <div class="vg-sav"><span>${esc(m.utana)}</span>${csik([[3, 0], [4, 0], [3, 0], [3, 0]])}</div>
      <p class="vg-pelda">${esc(m.pelda).replace(/^(\S+)/, '<b>$1</b>')}</p>
    </div>`;
}

/**
 * A /video-cutter lap törzse (a pageShell <main>-jébe).
 * @param {object} sz  vagoSzoveg(lang)
 * @param {{lp?: string, hirdetes?: string}} [opts]  lp: nyelvi előtag (pl. '/hu'); hirdetes: a kész hirdetés-blokk (core/ads.js hirdetesBlokk)
 */
export function vagoHtml(sz, { lp = '', hirdetes = '' } = {}) {
  const v = sz.vago;
  // a vezérlő minden szövegét az oldalból kapja (nem tölt le semmit), JSON-ként
  const adat = {
    lp, nyelvAlap: v.nyelvAlap, fazis: v.fazis, hibak: v.hibak, vagasInfo: v.vagasInfo, nincsVagas: v.nincsVagas,
    play: v.play, pause: v.pause, tartsd: v.tartsd, vagdKi: v.vagdKi, szoSzerk: v.szoSzerk, frissit: v.frissit, kesz: v.kesz,
    nincsMegoszt: v.nincsMegoszt, letolt: v.letolt, srt: v.srt, ujra: v.ujra, modellInfo: v.modellInfo
  };
  return `<style id="vgCss">${CSS}</style>
<div class="fx-page vg-page">
  <a class="fx-vissza-link" href="${lp}/${VAGO_UTAK.muhely}">← ${esc(v.back)}</a>
  <section class="fx-top">
    <div class="fx-top-t">
      <p class="fx-badges"><span class="fx-badge"><span aria-hidden="true">🔒</span> ${esc(v.badge)}</span><span class="fx-beta">🧪 ${esc(sz.beta)}</span></p>
      <h1 class="fx-h1">${esc(v.h1)}</h1>
      <p class="fx-lead">${esc(v.lead)}</p>
    </div>
    ${mintaLap(v)}
  </section>
  <p class="vg-hiany" id="vgHiany" role="alert" hidden data-betoltes="${esc(v.betoltesHiba)}">${esc(v.hiany)}</p>
  <div class="vg-hiany vg-inapp" id="vgInApp" role="alert" hidden>
    <p>${esc(v.inApp)}</p>
    <button type="button" class="fx-btn fx-btn--masod" id="vgInAppTovabb"><span class="fx-btn-l">${esc(v.inAppTovabb)}</span></button>
  </div>
  <div id="vgApp">
    <section class="fx-lap vg-lap" aria-labelledby="vgS1">
      <div class="fx-lap-fej"><h2 class="fx-lap-h" id="vgS1"><span class="fx-num">1</span>${esc(v.s1)}</h2></div>
      <input type="file" id="vgFajl" class="vg-fajl" accept="video/*" aria-label="${esc(v.pick)}">
      <p class="vg-hint">${esc(v.limits)}</p>
      <p class="vg-uzenet" id="vgUzenet" role="status" aria-live="polite"></p>
    </section>
    <section class="fx-lap vg-lap" aria-labelledby="vgS2">
      <div class="fx-lap-fej"><h2 class="fx-lap-h" id="vgS2"><span class="fx-num">2</span>${esc(v.s2)}</h2></div>
      <div class="vg-racs">
        <div><label class="fx-label" for="vgEro">${esc(v.ero)}</label>
          <select id="vgEro" class="fx-select">${EROK.map(k => `<option value="${k}"${k === 'kozepes' ? ' selected' : ''}>${esc(v.eroOpt[k])}</option>`).join('')}</select></div>
        <div><label class="fx-label" for="vgNyelv">${esc(v.nyelv)}</label>
          <select id="vgNyelv" class="fx-select">${NYELVEK.map(k => `<option value="${k}"${k === v.nyelvAlap ? ' selected' : ''}>${esc(v.nyelvOpt[k])}</option>`).join('')}</select></div>
        <div class="vg-felirat-sor"><label class="fx-check"><input type="checkbox" id="vgFelirat" checked> ${esc(v.felirat)}</label></div>
        <div class="vg-felirat-sor" id="vgTisztitSor"><label class="fx-check"><input type="checkbox" id="vgTisztit" aria-describedby="vgTisztitInfo"> ${esc(v.tisztit)}</label>
          <p class="vg-hint" id="vgTisztitInfo">${esc(v.tisztitInfo)}</p></div>
        <div class="vg-felirat-sor"><span class="fx-label" id="vgStilusC">${esc(v.stilus)}</span>
          <div class="vg-stilus" id="vgStilus" role="group" aria-labelledby="vgStilusC">${STILUSOK.map((k, i) => `<button type="button" class="vg-csempe vg-csempe--${k}" data-stilus="${k}" aria-pressed="${i === 0}"><span class="vg-csempe-minta">${esc(v.stilusPelda)}</span><span class="vg-csempe-nev">${esc(v.stilusOpt[k])}</span></button>`).join('')}</div></div>
      </div>
      <div class="vg-inditsor"><button type="button" class="fx-btn" id="vgIndit" disabled><span class="fx-btn-l">${esc(v.start)}</span></button></div>
      <p class="vg-hint" id="vgModellInfo" hidden></p>
      <p class="fx-priv"><span aria-hidden="true">🔒</span> ${esc(v.promise)} ${esc(v.promiseTail)}</p>
    </section>
    <section class="vg-halad" id="vgHaladDoboz" aria-label="${esc(v.haladCim)}" hidden>
      <p class="vg-halad-szoveg" id="vgHaladSzoveg" aria-live="polite"></p>
      <div class="vg-halad-sav" id="vgHalad" role="progressbar" aria-labelledby="vgHaladSzoveg" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
    </section>
    <section class="fx-lap vg-lap" id="vgEredmeny" aria-labelledby="vgS3" hidden>
      <div class="fx-lap-fej"><h2 class="fx-lap-h" id="vgS3"><span class="fx-num">3</span>${esc(v.s3)}</h2></div>
      <div class="vg-elo"><canvas id="vgElonezet" width="640" height="360" aria-label="${esc(v.elonezet)}"></canvas></div>
      <div class="vg-lejatszo">
        <button type="button" class="fx-btn" id="vgPlay" aria-label="${esc(v.play)}"><span class="fx-btn-l">▶</span></button>
        <input type="range" id="vgPoz" min="0" max="1000" value="0" aria-label="${esc(v.pozicio)}">
        <span class="vg-ido" id="vgIdo">0:00 / 0:00</span>
      </div>
      <p class="vg-uzenet" id="vgEredmenyUzenet" role="status" aria-live="polite"></p>
      <div class="vg-oszlopok">
        <div id="vgSzavakDoboz">
          <h3 class="vg-alcim">${esc(v.szavakH)}</h3>
          <p class="vg-hint">${esc(v.szavakTip)}</p>
          <div class="vg-szavak" id="vgSzavak"></div>
        </div>
        <div>
          <h3 class="vg-alcim">${esc(v.vagasokH)}</h3>
          <p class="vg-hint" id="vgVagasInfo"></p>
          <ul class="vg-vagasok" id="vgVagasok"></ul>
        </div>
      </div>
      <div class="vg-letoltes">
        <button type="button" class="fx-btn" id="vgLetolt" disabled><span class="fx-btn-l">⬇️ ${esc(v.letolt)}</span></button>
        <button type="button" class="fx-btn fx-btn--masod" id="vgSrt" disabled><span class="fx-btn-l">⬇️ ${esc(v.srt)}</span></button>
        <button type="button" class="fx-btn fx-btn--masod" id="vgMegoszt" hidden><span class="fx-btn-l">📤 ${esc(v.megoszt)}</span></button>
      </div>
      <p class="vg-allapot" id="vgAllapot" role="status" aria-live="polite"></p>
      <p class="vg-hint" id="vgMegosztInfo" hidden>${esc(v.nincsMegoszt)}</p>
      <p class="fx-warn"><span aria-hidden="true">⚠️</span> ${esc(v.ai)}</p>
    </section>
  </div>
  ${hirdetes}
  <p class="vg-lab">${esc(v.lic)} ${LICENCEK.map(([n, u, l]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a> (${l})`).join(' · ')}</p>
</div>
<script type="application/json" id="vgSz">${jsonBe(adat)}</script>
<script>${betoltoJs(VAGO_VEZERLO)}</script>`;
}

/** Melyik lépés gombja melyik eszközt nyissa meg a lapon ülő szerkesztőben (asztalon; telefonon csak odagördül). */
const LEPES_ESZKOZ = { 2: 'zaj', 3: 'csend', 4: 'felirat' };

/**
 * A /creators (Kreátor-műhely) részei: a fejléc és a kilenc lépés CSEMPÉKBEN. A szerkesztő a csempék ALÁ kerül, ugyanarra a lapra
 * (12-28, user: „nem kéne külön oldalon megjeleníteni a szerkesztőt, hanem ugyanezen az oldalon”; „a 9 lépést szeretném felülre … vagy nem fogják elolvasni”) — szerkeszto-oldal.js szerkesztoHtml
 * `beagyazva`. TÖMÖR csempe (user 12-28: „telefonon ez nagyon hosszú … az ikonokat kisebbre”): gépen két sor (5 + 4), telefonon 3 × 3, csukva egy rajzfilmes képkocka (core/muhely-kepek.js) + cím; a szöveg és a gomb JS nélkül, teljes szélességben nyílik, egyszerre egy. A lépések csak általános, platformfüggetlen tippek (terv 9/b 2.).
 * @param {{pbHref: string, vagoHref?: string, cimkeHref?: string}} opts  vagoHref: a szerkesztő helye ('#szApp' a lapon); cimkeHref nélkül a 8. lépésnek nincs gombja
 */
export function muhelyReszek(sz, { vagoHref = '#szApp', pbHref, cimkeHref = '' } = {}) {
  const m = sz.muhely;
  const href = { vago: vagoHref, pb: pbHref, tisztit: vagoHref, cimke: cimkeHref };
  const gomb = { vago: m.vagoBtn, pb: m.pbBtn, tisztit: m.tisztitBtn, cimke: m.cimkeBtn };
  const lepes = (l, i) => {
    const [, elso, tobbi] = /^([\s\S]*?[.!?])\s+([\s\S]+)$/.exec(l.szoveg) || [null, l.szoveg, ''];
    const eszk = vagoHref.startsWith('#') && LEPES_ESZKOZ[i] ? ` data-mh-eszk="${LEPES_ESZKOZ[i]}"` : '';
    return `<li class="mh-lepes" style="--mh-c:${LEPES_KOCKA[i].szin};--mh-i:${i}"><details name="mh-lepes">
      <summary><span class="mh-kocka">${LEPES_KOCKA[i].html(esc(l.cim))}</span><h3>${i + 1}. ${esc(l.cim)}</h3><span class="mh-elso">${esc(elso)}</span></summary>
      <div class="mh-tobbi">${tobbi ? `<p>${esc(tobbi)}</p>` : ''}${l.link && href[l.link] ? `<a class="fx-btn" href="${esc(href[l.link])}"${eszk}><span class="fx-btn-l">${esc(gomb[l.link])}</span></a>` : ''}</div>
    </details></li>`;
  };
  return {
    css: MUHELY_CSS + LEPES_MOZGAS_CSS,
    fejlec: `<section class="mh-fej">
      <p class="fx-badges"><span class="fx-beta">🧪 ${esc(sz.beta)}</span></p>
      <h1 class="fx-h1">${esc(m.h1)}</h1>
      <p class="fx-lead">${esc(m.lead)}</p>
      <a class="fx-btn" href="${esc(vagoHref)}"><span class="fx-btn-l">${esc(m.vagoBtn)}</span></a>
  </section>`,
    csempek: `<section aria-labelledby="mhLepesek">
  <h2 class="mh-cim" id="mhLepesek">${esc(m.lepesCim)}</h2>
  <ol class="mh-lepesek">
    ${m.lepesek.map(lepes).join('\n    ')}
  </ol>
  <p class="mh-jel">${esc(m.kepJel)}</p>
  </section>`,
    halado: `<section class="mh-halado" aria-labelledby="mhHalado">
    <h2 id="mhHalado">${esc(m.haladok.cim)}</h2>
    <p>${esc(m.haladok.szoveg)}</p>
  </section>`
  };
}

/** A lépések gombja a lapon ülő szerkesztő megfelelő eszközét is kiválasztja (csak asztalon, ahol az eszközlista látszik); és a képkockák lejátszása, amikor a képernyőre érnek. */
const MUHELY_JS = "document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-mh-eszk]');if(!a||!window.matchMedia('(min-width: 1024px)').matches)return;var g=document.querySelector('#szEszkozok [data-eszk=\"'+a.getAttribute('data-mh-eszk')+'\"]');if(g&&g.getAttribute('aria-expanded')!=='true')g.click();});(function(l){if(l&&window.IntersectionObserver)new IntersectionObserver(function(e){var x=e[e.length-1];if(x.intersectionRatio>=.35)l.classList.add('mh-lejatszik');else if(!x.isIntersecting)l.classList.remove('mh-lejatszik');},{threshold:[0,.35]}).observe(l);})(document.querySelector('.mh-lepesek'));";

/** A szerkesztőbe ágyazáshoz (szerkesztoHtml `beagyazva`): fölé a fejléc + a kilenc csempe, alá a haladó tipp. */
export function muhelyBeagyazva(sz, opts) {
  const r = muhelyReszek(sz, opts);
  return { fejlec: `<style id="mhCss">${r.css}</style>\n  ` + r.fejlec + '\n  ' + r.csempek + `\n  <h2 class="mh-cim">${esc(sz.muhely.szerkCim)}</h2>`, utana: r.halado + `\n  <script>${MUHELY_JS}</script>` };
}

/** A /creators lap a szerkesztőablak NÉLKÜL (SZERKESZTO_BE = false): a lépések a külön eszközoldalra visznek; szkriptet nem tölt. */
export function muhelyHtml(sz, { hirdetes = '', ...opts } = {}) {
  const r = muhelyReszek(sz, opts);
  return `<style id="vgCss">${CSS}</style>
<div class="fx-page vg-page">
  ${r.fejlec}
  ${r.csempek}
  ${r.halado}
  ${hirdetes}
</div>`;
}
import { LEPES_KOCKA, LEPES_MOZGAS_CSS } from './muhely-kepek.js';
