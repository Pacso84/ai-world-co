// ===================================================================
// 📷 FOTÓ MÓD — a szerkesztőlap fotós ablaka (HTML + CSS) (2026-12-25)
// ===================================================================
// Terv: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md, 6.2. User 12-25: „mutassa a rétegeket!”, „ki lehessen
// szedni a hátteret is!” → a „Részek” listája mindig látszik, benne a Háttér külön sorban, saját Kivétel gombbal.
//
// KÜLÖN ABLAK (#fmApp) a videós (#szApp) mellett, ugyanazokkal az sz- osztályokkal; egyszerre egy látszik. A kiválasztott fájl
// dönt: a foto-kapu.js a képet ide, a videót a változatlan szerkeszto.js-nek adja. A viselkedés: website/assets/free/vago/foto-mod.js.
//
// KAPCSOLÓ: FOTO_MOD_BE. KI = a lap bájtra a mai. BE csak a user előnézet utáni „igen”-jére.
import { esc, jsonBe, svg, eszkSvg, IKON, sotetSzinpad } from './szerkeszto-oldal.js';
import { fotoSzoveg } from './foto-szoveg.js';

export const FOTO_MOD_BE = true;   // user 2026-12-26: „igen, csináld meg a két javítást és élesítsd”; kikapcsolni csak user-döntéssel
export const FOTO_VEZERLO = 'foto-kapu.js';
/** Az első használat letöltése, MB: fő téma = U-2-Net kicsi 4,6 + futtató 4,9; tárgyak = RF-DETR-Seg 33,2 + 4,9; kijelölő = SlimSAM 13,8 + futtató 4,9; ember = MODNet 6,3 + 4,9; szebb kitöltés = LaMa 92,6 + 2,8. A gyors kitöltés 0. */
export const FOTO_MB = { tema: 10, targy: 38, kijelolo: 19, szebb: 95, ember: 12 };
export const HATTEREK = ['ki', 'atlatszo', 'szin', 'elmosas', 'kep'];
export const FOTO_ESZKOZOK = [['reszek', 'felirat'], ['hatter', 'kep'], ['feny', 'csend']];   // [azonosító, melyik eszköz színe]
const SZINEK = ['#ffffff', '#17150f', '#e8dfcc', '#bcd4c6', '#c9d8ea', '#f0c9bd'];

const RAJZ = {
  reszek: eszkSvg('<path d="M12 3.2l8.6 4.6L12 12.4 3.4 7.8z"/><path d="M3.8 12.2l8.2 4.4 8.2-4.4M3.8 16.4l8.2 4.4 8.2-4.4"/>'),
  hatter: eszkSvg('<rect x="3" y="3.6" width="18" height="16.8" rx="3"/><circle cx="12" cy="10" r="2.9"/><path d="M6.4 20.2c.5-3.6 2.7-5.4 5.6-5.4s5.1 1.8 5.6 5.4"/><path d="M3.300 9.500l3-3M3.300 14l2.500-2.500M17.800 5.500l1.600-1.600"/>'),
  feny: IKON.kep,
  ember: svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.6-4.4 3.500-6.700 7.500-6.700s6.900 2.300 7.500 6.700"/>'),
  radir: svg('<path d="M8.500 20h11M4.300 14.700l9.400-9.400a2 2 0 0 1 2.800 0l3.200 3.200a2 2 0 0 1 0 2.800L11 20H8.200l-3.900-3.900a1 1 0 0 1 0-1.400zM9 10l6 6"/>'),
  huz: svg('<path d="M12 3v18M3 12h18M12 3L9.500 5.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500"/>'),
  keres: svg('<path d="M12 3.500l1.700 4.800 4.800 1.700-4.800 1.700L12 16.500l-1.700-4.800L5.500 10l4.800-1.700zM18.500 15.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8z"/>'), video: svg('<path d="M15 6l-6 6 6 6"/>')
};

const CSS = `
#fmApp { grid-template-rows: 60px minmax(0, 1fr); grid-template-areas: "fej fej fej" "oldal szinpad panel"; }
#fmApp .sz-video canvas { touch-action: manipulation; }
#fmApp #fmJelol { cursor: crosshair; }
#fmApp[data-mod="add"] #fmJelol, #fmApp[data-mod="ki"] #fmJelol { touch-action: none; cursor: cell; }
#fmApp[data-mod="mozgat"] #fmJelol { touch-action: none; cursor: move; }
#fmApp #fmJelol:focus-visible { outline: 3px solid var(--sz-szinpad-szoveg); outline-offset: -3px; }
#fmApp[data-kij] #fmJelol { touch-action: none; }
#fmApp .sz-allapotsor { max-width: 640px; }
#fmApp[data-huzas] { outline: 3px dashed var(--sz-akc); outline-offset: -3px; }
.fm-ik { display: grid; place-items: center; flex: none; width: 50px; height: 50px; border-radius: 12px; background: color-mix(in srgb, var(--sz-c) 15%, var(--card)); color: var(--sz-c); position: relative; }
.sz-eszk[data-be] .fm-ik { background: var(--sz-c); color: var(--sz-c-ra); }
[data-van] > #fmTipp { display: none; }
/* a három nagy gomb: ez az egész szerkesztő annak, aki csak egy dolgot akar */
.fm-gyors { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.fm-gyors[hidden] { display: none; }
.fm-gyors .sz-gomb { flex-direction: column; gap: 6px; min-width: 0; min-height: 86px; padding: 10px 4px; border: 2px solid var(--sz-c); border-radius: 16px; background: color-mix(in srgb, var(--sz-c) 12%, var(--card)); color: var(--ink); font-size: 14px; line-height: 1.15; white-space: normal; text-align: center; }
.fm-gyors .sz-gomb svg { width: 28px; height: 28px; color: var(--sz-c-szoveg); }
.fm-gyors .sz-gomb .sz-gomb-l { display: block; }
.fm-gyors .sz-gomb[aria-pressed="true"] { background: var(--sz-c-szoveg); color: var(--sz-c-ra); }
.fm-gyors .sz-gomb[aria-pressed="true"] svg { color: inherit; }
.fm-finom { border: 2px solid var(--line); border-radius: 12px; }
.fm-finom[hidden] { display: none; }
.fm-finom > summary { min-height: 48px; display: flex; align-items: center; padding: 0 14px; font-size: 14.5px; font-weight: 700; cursor: pointer; }
.fm-finom > summary::after { content: "▾"; margin-left: auto; }
.fm-finom[open] > summary::after { content: "▴"; }
.fm-finom > .fm-muv { padding: 4px 12px 12px; }
.fm-lepes { margin: 0; font-size: 16px; font-weight: 800; line-height: 1.25; }
.fm-lepes[hidden] { display: none; }
/* a képen lévő dolgok: képes csempék; telefonon egy oldalra húzható sor, hogy a három nagy gomb mindig látszódjon alatta */
.fm-lista { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; margin: 0; padding: 0; list-style: none; }
.fm-sor { min-width: 0; border: 3px solid var(--line); border-radius: 16px; background: var(--paper); }
.fm-sor[data-kij] { border-color: var(--sz-c); background: color-mix(in srgb, var(--sz-c) 12%, var(--card)); }
.fm-sor[data-darab] { border-style: dashed; }
.fm-nev { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 100%; min-height: 86px; padding: 6px 4px; border: 0; background: none; color: var(--ink); font: inherit; font-size: 13.5px; font-weight: 700; line-height: 1.15; text-align: center; overflow-wrap: anywhere; cursor: pointer; }
.fm-kep { flex: none; width: 100%; max-width: 84px; height: 56px; border-radius: 10px; background: repeating-conic-gradient(#d9d5cb 0 25%, #fff 0 50%) 0 0 / 12px 12px; object-fit: contain; }
.fm-sor[data-eltunt] .fm-kep { opacity: .35; }
.fm-sor[data-eltunt] .fm-nev span { text-decoration: line-through; }
@media (max-width: 1023px) {
  .fm-lista { grid-template-columns: none; grid-auto-flow: column; grid-auto-columns: 92px; overflow-x: auto; padding-bottom: 6px; scroll-snap-type: x proximity; }
  .fm-sor { scroll-snap-align: start; }
}
.fm-muv { display: flex; flex-direction: column; gap: 8px; }
.fm-muv .sz-gomb { white-space: normal; }
.fm-marad { display: flex; flex-wrap: wrap; gap: 8px; }
.fm-marad .fm-kep { width: 56px; height: 44px; }
.fm-marad button { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 3px 12px 3px 4px; border: 2px solid var(--line); border-radius: 12px; background: var(--paper); color: var(--ink); font: inherit; font-size: 13.5px; font-weight: 700; cursor: pointer; }
.fm-marad button[aria-pressed="true"] { border-color: var(--sz-c-szoveg); background: color-mix(in srgb, var(--sz-c) 14%, var(--card)); }
.fm-marad button[aria-pressed="true"]::after { content: "✓"; color: var(--sz-c-szoveg); font-weight: 900; }
.fm-szinek { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.fm-szinek button, .fm-szinek input { width: 44px; height: 44px; padding: 0; border: 2px solid var(--line-strong); border-radius: 50%; cursor: pointer; }
.fm-szinek button[aria-pressed="true"] { outline: 3px solid var(--sz-c-szoveg); outline-offset: 2px; }
.fm-szinek input { border-radius: 12px; background: var(--card); }
${sotetSzinpad('#fmApp .sz-szinpad')}
@media (min-width: 1024px) {
  .fm-ai { display: none; }
  html[data-fm-teljes], html[data-fm-teljes] body { overflow: hidden; }
  #fmApp:not([data-teljes]) #fmTeljesBe, #fmApp[data-teljes] #fmTeljesKi { display: inline-flex; }
  #fmApp[data-teljes] { position: fixed; inset: 0; z-index: 100; width: 100%; height: 100vh; height: 100dvh; min-height: 0; margin: 0; border: 0; border-radius: 0; box-shadow: none; grid-template-columns: 212px minmax(0, 1fr) 330px; }
}
@media (max-width: 1023px) {
  #fmApp { height: 100svh; min-height: 560px; z-index: 95; border-radius: 0; scroll-margin-top: 0; }
  #fmPanel[data-lap="zart"], #fmApp:has(.sz-kerdes:not([hidden])) #fmPanel { display: none; }
  #fmPanel { max-height: 50%; }
  /* a ↶ ↷ ◫ a kép ALATT, az állapotsor jobb szélén: kis telefonon a képen állva a témát takarnák (12-25) */
  #fmApp .sz-sarok { top: auto; bottom: -52px; right: 0; }
  #fmApp .sz-allapotsor { min-height: 44px; padding-right: 152px; box-sizing: border-box; line-height: 1.25; }
}
`;

const gomb = (id, ikon, felirat, osztaly = 'sz-gomb--mas', extra = '') => `<button type="button" class="sz-gomb ${osztaly}" id="${id}" aria-label="${esc(felirat)}" title="${esc(felirat)}"${extra}>${ikon}<span class="sz-gomb-l">${esc(felirat)}</span></button>`;
const csuszka = (attr, nev, min, max, ertek) => `<label class="sz-zcsuszka"><span>${esc(nev)}</span><b data-ki aria-hidden="true">${ertek}</b><input type="range" min="${min}" max="${max}" step="1" value="${ertek}" ${attr} aria-label="${esc(nev)}"></label>`;
const valaszto = (nev, cimke, opciok, alap) => `<div class="sz-valaszto" role="radiogroup" ${nev} aria-label="${esc(cimke)}">${opciok.map(([k, f]) => `<button type="button" role="radio" data-opc="${k}" aria-checked="${k === alap}" tabindex="${k === alap ? 0 : -1}">${esc(f)}</button>`).join('')}</div>`;

// telefonon az eszközlista (és benne az MI-jelölés) nem látszik → ott a panel alján áll
const ai = T => `<p class="sz-figy fm-ai" data-ai hidden><span aria-hidden="true">⚠️</span> ${esc(T.ai)}</p>`;

function panel(id, T) {
  const mb = (s, n) => s.replace('{mb}', n);
  if (id === 'reszek') return `<p class="sz-mag" id="fmTipp">${esc(T.reszek.tipp)}</p>
        <button type="button" class="sz-gomb sz-gomb--fo" id="fmTema">${RAJZ.keres}<span class="sz-gomb-l">${esc(T.reszek.tema)}</span></button>
        <p class="sz-meret" id="fmTemaMeret">${esc(mb(T.reszek.meret, FOTO_MB.tema))}</p>
        <p class="fm-lepes">${esc(T.reszek.lepes1)}</p>
        <ul class="fm-lista" id="fmLista" aria-label="${esc(T.reszek.lista)}"></ul>
        <p class="fm-lepes" id="fmLepes2" hidden>${esc(T.reszek.lepes2)}</p>
        <div class="fm-gyors" id="fmGyors" hidden>
          ${gomb('fmHatterKi', RAJZ.hatter, T.gyors.hatterKi)}
          ${gomb('fmEltuntet', RAJZ.radir, T.gyors.eltuntet)}
          ${gomb('fmAthuz', RAJZ.huz, T.gyors.athuz)}
        </div>
        <button type="button" class="sz-gomb sz-gomb--mas" id="fmSzebb" hidden><span class="sz-gomb-l">${esc(T.gyors.szebb)}</span></button>
        <p class="sz-meret" id="fmSzebbMeret" hidden>${esc(mb(T.gyors.szebbMeret, FOTO_MB.szebb))}</p>
        <button type="button" class="sz-gomb sz-gomb--mas" id="fmKeres" hidden>${RAJZ.keres}<span class="sz-gomb-l">${esc(T.reszek.keres)}</span></button>
        <p class="sz-meret" id="fmMeret" hidden>${esc(mb(T.reszek.meret, FOTO_MB.targy))}</p>
        <details class="fm-finom" id="fmFinom" hidden><summary>${esc(T.reszek.finom)}</summary><div class="fm-muv">
          ${valaszto('id="fmMod"', T.reszek.modCim, ['uj', 'add', 'ki'].map(k => [k, T.reszek.mod[k]]), 'uj')}
          <p class="sz-mag" id="fmModTipp">${esc(T.reszek.modTipp.uj)}</p>
          <div id="fmEcsetSor" hidden>${csuszka('id="fmEcset"', T.reszek.ecset, 1, 15, 4)}</div>
          <button type="button" class="sz-gomb sz-gomb--mas" id="fmHelyere" hidden>${esc(T.reszek.helyere)}</button>
          ${gomb('fmEmber', RAJZ.ember, T.reszek.ember)}
          <p class="sz-meret" id="fmEmberMeret">${esc(mb(T.reszek.emberMeret, FOTO_MB.ember))}</p>
          <button type="button" class="sz-gomb sz-gomb--mas" id="fmTorol">${esc(T.reszek.torol)}</button>
          <p class="sz-mag">${esc(T.reszek.arnyek)}</p>
          <p class="sz-mag">${esc(T.reszek.vizjel)}</p>
        </div></details>
        ${ai(T)}`;
  if (id === 'hatter') return `${valaszto('id="fmHatter"', T.eszk.hatter.nev, HATTEREK.map(k => [k, T.hatter.opc[k]]), 'ki')}
        <p class="sz-mag">${esc(T.hatter.tipp)}</p>
        <p class="sz-figy" id="fmNincsTart" hidden>${esc(T.hatter.nincs)}</p>
        <div data-hatter="szin" hidden><p class="sz-cimke">${esc(T.hatter.szin)}</p><div class="fm-szinek" id="fmSzinek">${SZINEK.map(s => `<button type="button" data-szin="${s}" style="background:${s}" aria-label="${s}" aria-pressed="false"></button>`).join('')}<input type="color" id="fmSzin" value="#ffffff" aria-label="${esc(T.hatter.szin)}"></div></div>
        <div data-hatter="elmosas" hidden>${csuszka('id="fmEro"', T.hatter.ero, 5, 100, 50)}</div>
        <div data-hatter="kep" hidden><button type="button" class="sz-gomb sz-gomb--mas" id="fmHatterKep">${esc(T.hatter.valassz)}</button><input type="file" id="fmHatterFajl" class="sz-rejtett" accept="image/*" tabindex="-1" aria-label="${esc(T.hatter.valassz)}"></div>
        <div id="fmMaradDoboz" hidden><p class="sz-cimke" id="fmMaradC">${esc(T.hatter.marad)}</p><div class="fm-marad" id="fmMarad" role="group" aria-labelledby="fmMaradC"></div></div>
        <button type="button" class="sz-gomb sz-gomb--fo" id="fmTema2">${RAJZ.keres}<span class="sz-gomb-l">${esc(T.reszek.tema)}</span></button>
        ${ai(T)}`;
  return `<p class="sz-info" id="fmFenyCel"></p>
        <button type="button" class="sz-gomb sz-gomb--mas" id="fmEgesz" hidden>${esc(T.feny.egeszGomb)}</button>
        <div id="fmFeny">${['fenyero', 'kontraszt', 'szinek'].map(k => csuszka(`data-feny="${k}"`, T.feny[k], -100, 100, 0)).join('')}</div>
        <button type="button" class="sz-gomb sz-gomb--mas" id="fmFenyAlap">${esc(T.feny.alap)}</button>`;
}

const eszkoz = (T, [id, szin], fajta) => `<button type="button" class="${fajta === 'lista' ? 'sz-eszk' : 'sz-ib'} sz-t-${szin}" data-feszk="${id}" aria-expanded="${fajta === 'lista' && id === 'reszek'}" aria-controls="fmPanel" title="${esc(T.eszk[id].nev)}">`
  + `<span class="${fajta === 'lista' ? 'fm-ik' : 'sz-ik'}">${RAJZ[id]}<span class="sz-pipa" aria-hidden="true">✓</span></span><span class="sz-eszk-sz"><b>${esc(fajta === 'lista' ? T.eszk[id].nev : T.eszk[id].rovid)}</b><small class="sz-allapot"></small></span></button>`;

function fotoHtml(T) {
  return `<div class="sz-app" id="fmApp" role="region" aria-label="${esc(T.ablak)}" data-mod="uj" hidden>
      <div class="sz-fej">
        ${gomb('fmTeljesKi', IKON.bezar, T.teljesKi, 'sz-gomb--mas sz-teljes-gomb')}
        ${gomb('fmUjFajl', IKON.uj, T.ujFajl, 'sz-gomb--mas sz-gomb--tel-ikon')}
        ${gomb('fmVideohoz', RAJZ.video, T.videohoz, 'sz-gomb--mas sz-gomb--tel-ikon', ' hidden')}
        <span class="sz-nev" id="fmNev"></span>
        ${gomb('fmTeljesBe', IKON.teljes, T.teljesBe, 'sz-gomb--mas sz-teljes-gomb')}
        ${gomb('fmMegoszt', IKON.megoszt, T.megoszt, 'sz-gomb--mas sz-gomb--tel-ikon', ' hidden')}
        ${gomb('fmLetolt', IKON.letolt, T.letolt, 'sz-gomb--fo')}
        <p class="sz-inapp" id="fmInApp" hidden>${esc(T.inApp)}</p>
      </div>
      <div class="sz-lebego"><div class="sz-kerdes" id="fmKerdes" role="group" aria-labelledby="fmKerdesSz" hidden>
        <p id="fmKerdesSz">${esc(T.kerdes)}</p>
        <div class="sz-kerdes-gombok"><button type="button" class="sz-gomb sz-gomb--fo" data-valasz="igen">${esc(T.igen)}</button><button type="button" class="sz-gomb sz-gomb--mas" data-valasz="nem">${esc(T.nem)}</button></div>
      </div><div class="sz-kerdes" id="fmGyenge" role="group" aria-labelledby="fmGyengeSz" hidden>
        <p id="fmGyengeSz">${esc(T.gyenge.kerdes)}</p>
        <div class="sz-kerdes-gombok"><button type="button" class="sz-gomb sz-gomb--fo" data-valasz="igen">${esc(T.gyenge.igen)}</button><button type="button" class="sz-gomb sz-gomb--mas" data-valasz="nem">${esc(T.gyenge.nem)}</button></div>
      </div></div>
      <div class="sz-oldal" id="fmEszkozok" role="group" aria-label="${esc(T.mitKersz)}">
        <p class="sz-oldal-fej">${esc(T.mitKersz)}</p>
        ${FOTO_ESZKOZOK.map(e => eszkoz(T, e, 'lista')).join('\n        ')}
        <div class="sz-also" data-ai hidden><p><span aria-hidden="true">⚠️</span> ${esc(T.ai)}</p></div>
      </div>
      <div class="sz-szinpad">
        <input type="file" id="fmFajl" class="sz-rejtett" accept="image/*,video/*" tabindex="-1" aria-label="${esc(T.ujFajl)}">
        <div class="sz-video">
          <canvas id="fmVaszon" width="640" height="480" role="img" aria-label="${esc(T.kep)}"></canvas><canvas id="fmJelol" width="640" height="480" role="img" aria-label="${esc(T.reszek.mozgatNyil)}" aria-hidden="true"></canvas>
          <div class="sz-sarok">
            <button type="button" id="fmVissza" aria-label="${esc(T.vissza)}" title="${esc(T.vissza)}" disabled>${IKON.vissza}</button>
            <button type="button" id="fmElore" aria-label="${esc(T.elore)}" title="${esc(T.elore)}" disabled>${IKON.elore}</button>
            <button type="button" id="fmElotte" aria-label="${esc(T.elotte)}" title="${esc(T.elotte)}">${IKON.elotte}</button>
          </div>
        </div>
        <div class="sz-allapotsor"><span class="sz-pont" aria-hidden="true"></span><span id="fmAllapot" role="status" aria-live="polite"></span><span class="sz-szazalek" id="fmSzazalek" aria-hidden="true"></span></div>
      </div>
      <aside class="sz-panel" id="fmPanel" data-lap="zart" aria-label="${esc(T.ablak)}">
        <div class="sz-fogo" aria-hidden="true"></div>
      ${FOTO_ESZKOZOK.map(([id, szin]) => `<section class="sz-p sz-t-${szin}" data-panel="${id}" aria-labelledby="fmP-${id}"${id === 'reszek' ? '' : ' hidden'}>
        <h2 class="sz-p-fej" id="fmP-${id}"><span class="sz-p-ik">${RAJZ[id]}</span>${esc(T.eszk[id].nev)}</h2>
        ${panel(id, T)}
      </section>`).join('\n      ')}
      </aside>
      <div class="sz-ikonsor" id="fmIkonsor" role="group" aria-label="${esc(T.mitKersz)}">
        ${FOTO_ESZKOZOK.map(e => eszkoz(T, e, 'ikon')).join('\n        ')}
      </div>
    </div>
<script type="application/json" id="fmSz">${jsonBe({ ...T, mb: FOTO_MB })}</script>`;
}

/** Amit a szerkesztőlap (core/szerkeszto-oldal.js szerkesztoHtml) `foto` néven kap; kikapcsolva null → a lap bájtra a mai. */
export function fotoResz(lang, { be = FOTO_MOD_BE } = {}) {
  if (!be) return null;
  const T = fotoSzoveg(lang), { szerk, igeret, ...lap } = T;
  return { szerk, igeret, css: CSS, html: fotoHtml(lap), accept: 'video/*,image/*' };
}
