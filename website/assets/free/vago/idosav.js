// 🪟 Szerkesztőablak — az idősáv (2026-12-19, Task 6).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → szerkesztőablak. A régi
// „vágások listája” helyett a kivágott részek itt látszanak csíkosan, és egy koppintással visszatehetők.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (6.1 Idősáv)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 6)
//
// Csak RAJZOL és SZÓL: állapota nincs, minden idő az EREDETI videó ideje (mp). Asztalon 3 sor (Videó / Hang / Felirat) és
// egy vonalzó, telefonon 1 sor (videó-csík, rajta halványan a hullám). Húzásra a lejátszófej megy, koppintásra ugrik.
import { csikCelpontok, idoX, xIdo } from './szerkeszto-mag.js';

export const mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

const CSS = `
.ids { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0 12px; height: 100%; user-select: none; -webkit-user-select: none; }
.ids-cimkek, .ids-ter { display: grid; grid-template-rows: 14px 44px minmax(24px, 1fr) 44px; row-gap: 3px; min-width: 0; }
.ids-cimkek span { align-self: center; font-size: 12.5px; font-weight: 700; color: var(--sz-halvany); }
.ids-ter { position: relative; touch-action: pan-y; cursor: pointer; }
.ids-sor { position: relative; min-width: 0; }
.ids-vonalzo small { position: absolute; top: 0; padding-left: 4px; border-left: 1px solid var(--line-strong); font-size: 11px; line-height: 13px; font-variant-numeric: tabular-nums; color: var(--sz-halvany); }
.ids-alap { position: absolute; inset: 6px 0; border-radius: 8px; background: var(--sz-akc); }
.ids[data-ures] .ids-alap { background: var(--paper-2); }
.ids-vag { position: absolute; top: 0; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
.ids-vag i { position: absolute; top: 6px; bottom: 6px; box-sizing: border-box; min-width: 3px; border: 1px solid var(--line-strong); border-radius: 3px; background: repeating-linear-gradient(135deg, var(--card) 0 4px, var(--line-strong) 4px 7px); }
.ids-vag[data-megtartva] i { border: 2px dashed var(--sz-feher); background: none; }
.ids-vag:hover i { outline: 2px solid var(--ink); }
.ids-hullam { position: absolute; inset: 0; pointer-events: none; }
.ids-hullam svg { display: block; width: 100%; height: 100%; fill: var(--sz-halvany); }
.ids-arny { position: absolute; top: 0; bottom: 0; background: var(--card); opacity: .72; pointer-events: none; }
.ids-sor--felirat { display: flex; align-items: center; overflow: hidden; border-radius: 8px; background: var(--paper-2); }
.ids-nincs { padding: 0 10px; font-size: 13px; color: var(--sz-halvany); }
.ids-szo { position: absolute; top: 8px; bottom: 8px; box-sizing: border-box; padding: 0 3px; overflow: hidden; border: 1px solid var(--line-strong); border-radius: 5px; background: var(--card); color: var(--ink); font-size: 12px; line-height: 26px; white-space: nowrap; pointer-events: none; }
.ids-fej { position: absolute; top: 0; bottom: 0; left: 0; z-index: 2; width: 2px; margin-left: -1px; border-radius: 2px; background: var(--sz-fej); pointer-events: none; }
.ids-fej::before { content: ""; position: absolute; top: 0; left: -4px; width: 10px; height: 10px; border-radius: 50%; background: var(--sz-fej); }
.ids-fej:focus-visible { outline: 3px solid var(--ink); outline-offset: 3px; }
.ids[data-ures] .ids-fej { display: none; }
.sz-idosav:has(.ids[data-mobil]) { padding-block: 2px; }
.ids[data-mobil] { display: block; height: 44px; }
.ids[data-mobil] .ids-cimkek, .ids[data-mobil] .ids-vonalzo, .ids[data-mobil] .ids-sor--felirat { display: none; }
.ids[data-mobil] .ids-ter { display: block; height: 44px; }
.ids[data-mobil] .ids-sor--video { height: 44px; }
.ids[data-mobil] .ids-sor--hang { position: absolute; inset: 9px 0; pointer-events: none; opacity: .45; }
.ids[data-mobil] .ids-hullam svg { fill: var(--sz-feher); }
.ids[data-mobil] .ids-arny { display: none; }
`;

const HUZAS_PX = 6;         // ennyi elmozdulás alatt koppintás, felette húzás
const LEPES_S = 1, NAGY_LEPES_S = 5;

function uj(tag, osztaly, szulo) {
  const e = document.createElement(tag);
  if (osztaly) e.className = osztaly;
  if (szulo) szulo.append(e);
  return e;
}

/** A hullámforma tükrözött sávként (0…1 csúcsértékek); a leghangosabb rész tölti ki a magasságot. */
function hullamSvg(h) {
  const max = h.reduce((m, v) => Math.max(m, v), 0);
  if (!(max > 0)) return '';
  const y = (v, jel) => (50 + jel * Math.max(1, v / max * 48)).toFixed(1);
  const d = 'M' + h.map((v, i) => i + ' ' + y(v, -1)).join('L') + 'L' + h.map((v, i) => i + ' ' + y(v, 1)).reverse().join('L') + 'Z';
  return '<svg viewBox="0 0 ' + Math.max(1, h.length - 1) + ' 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="' + d + '"/></svg>';
}

/** A vonalzó beosztása (mp): legfeljebb 8 köz. */
function vonalzoLepes(hosszS) { return [1, 2, 5, 10, 15, 30, 60].find((l) => hosszS / l <= 8) || Math.ceil(hosszS / 8); }

/**
 * @param {HTMLElement} gyoker  az üres tartó (#szIdosav)
 * @param {{ugras(t:number):void, vagasValt(i:number):void, szoKattint(id:number):void}} cb
 * @param {{video:string, hang:string, felirat:string, poz:string, kivagva:string, megtartva:string, ures:string}} szoveg
 *   a lap szövegei (szerk.ido + a felirat neve és az „még nincs felirat” sor)
 * @returns {{frissit(a:{hosszS:number, cs:{start:number,end:number}[], visszavont:Set<number>, hullam:number[],
 *   szavak:{id:number,w:string,start:number,end:number}[], mobil:boolean}):void, fej(t:number):void}}
 */
export function idosavLetrehoz(gyoker, cb, szoveg) {
  if (!document.getElementById('idsCss')) {
    const stilus = uj('style', '', document.head);
    stilus.id = 'idsCss';
    stilus.textContent = CSS;
  }
  const doboz = uj('div', 'ids', gyoker);
  const cimkek = uj('div', 'ids-cimkek', doboz);
  ['', szoveg.video, szoveg.hang, szoveg.felirat].forEach((c) => { uj('span', '', cimkek).textContent = c; });
  const ter = uj('div', 'ids-ter', doboz);
  const vonalzo = uj('div', 'ids-sor ids-vonalzo', ter);
  vonalzo.setAttribute('aria-hidden', 'true');
  const video = uj('div', 'ids-sor ids-sor--video', ter);
  uj('div', 'ids-alap', video);
  const hang = uj('div', 'ids-sor ids-sor--hang', ter);
  const hullamTarto = uj('div', 'ids-hullam', hang);
  const felirat = uj('div', 'ids-sor ids-sor--felirat', ter);
  const fejE = uj('div', 'ids-fej', ter);
  fejE.setAttribute('role', 'slider');
  fejE.setAttribute('tabindex', '0');
  fejE.setAttribute('aria-label', szoveg.poz);
  fejE.setAttribute('aria-valuemin', '0');

  let a = { hosszS: 0, cs: [], visszavont: new Set(), hullam: [], szavak: [], mobil: false };
  let most = 0;                 // a lejátszófej ideje
  let arnyak = [], csikok = [];  // a kivágott részek halványítása a hangsávon; a csík-gombok (újrahasznosítva)
  let rajzolt = { hullam: null, szavak: null, hosszS: -1 };   // amit nem kell újrarajzolni, ha nem változott

  const szazalek = (t) => idoX(t, a.hosszS, 100) + '%';

  function csikRajz() {
    const cel = csikCelpontok(a.cs, a.hosszS, ter.clientWidth);
    // a meglévő gombokat használjuk újra: koppintás után a billentyűzet-fókusz a csíkon marad
    while (csikok.length > cel.length) csikok.pop().remove();
    while (csikok.length < cel.length) {
      const i = csikok.length;
      const g = uj('button', 'ids-vag', video);
      g.setAttribute('type', 'button');
      uj('i', '', g);
      g.addEventListener('click', (e) => { e.stopPropagation(); if (!elnyel(e)) cb.vagasValt(i); });
      csikok.push(g);
    }
    cel.forEach(({ i, x0, x1 }) => {
      const c = a.cs[i], g = csikok[i], megtartva = a.visszavont.has(i);
      const r0 = idoX(c.start, a.hosszS, ter.clientWidth), r1 = idoX(c.end, a.hosszS, ter.clientWidth);
      g.style.left = x0 + 'px';
      g.style.width = (x1 - x0) + 'px';
      g.firstElementChild.style.left = (r0 - x0) + 'px';
      g.firstElementChild.style.width = (r1 - r0) + 'px';
      g.toggleAttribute('data-megtartva', megtartva);
      const felirata = (megtartva ? szoveg.megtartva : szoveg.kivagva).replace('{a}', mmss(c.start)).replace('{b}', mmss(Math.ceil(c.end)));
      g.setAttribute('aria-label', felirata);
      g.setAttribute('title', felirata);
    });
  }

  function arnyRajz() {
    arnyak.forEach((e) => e.remove());
    arnyak = a.cs.filter((_, i) => !a.visszavont.has(i)).map((c) => {
      const e = uj('div', 'ids-arny', hang);
      e.style.left = szazalek(c.start);
      e.style.width = idoX(c.end - c.start, a.hosszS, 100) + '%';
      return e;
    });
  }

  function vonalzoRajz() {
    vonalzo.replaceChildren();
    if (!(a.hosszS > 0)) return;
    const l = vonalzoLepes(a.hosszS);
    for (let t = 0; t < a.hosszS * 0.96; t += l) {
      const e = uj('small', '', vonalzo);
      e.textContent = mmss(t);
      e.style.left = szazalek(t);
    }
  }

  function szavakRajz() {
    felirat.replaceChildren();
    if (!a.szavak.length) {
      uj('span', 'ids-nincs', felirat).textContent = a.hosszS > 0 ? szoveg.ures : '';
      return;
    }
    // a szavak egy percnyi videónál pár képpont szélesek → nem külön gombok: a SOR koppintható, a legközelebbi szó nyílik
    // (a billentyűzetes út a Felirat panel mondatlistája)
    a.szavak.forEach((sz) => {
      const e = uj('span', 'ids-szo', felirat);
      e.textContent = sz.w;
      e.style.left = szazalek(sz.start);
      e.style.width = idoX(sz.end - sz.start, a.hosszS, 100) + '%';
    });
  }

  function fej(t) {
    most = t;
    fejE.style.left = szazalek(t);
    fejE.setAttribute('aria-valuenow', String(Math.round(t)));
    fejE.setAttribute('aria-valuetext', mmss(t));
  }

  function frissit(adat) {
    a = adat;
    doboz.toggleAttribute('data-mobil', a.mobil);
    doboz.toggleAttribute('data-ures', !(a.hosszS > 0));
    fejE.setAttribute('aria-valuemax', String(Math.round(a.hosszS)));
    if (rajzolt.hosszS !== a.hosszS) vonalzoRajz();
    if (rajzolt.hullam !== a.hullam) hullamTarto.innerHTML = hullamSvg(a.hullam);
    if (rajzolt.szavak !== a.szavak || rajzolt.hosszS !== a.hosszS) szavakRajz();
    rajzolt = { hullam: a.hullam, szavak: a.szavak, hosszS: a.hosszS };
    csikRajz();
    arnyRajz();
    fej(Math.min(most, a.hosszS));
  }

  // ── húzás és koppintás: bárhol megfogható (a csíkokon is); ami húzás volt, az nem koppintás ──
  let huzas = null, huzasVolt = false;
  const elnyel = (e) => huzasVolt && e.detail > 0;   // a húzást követő egér-kattintás (a billentyűs kattintás detail-je 0)
  const ido = (clientX) => { const d = ter.getBoundingClientRect(); return xIdo(clientX - d.left, a.hosszS, d.width); };
  ter.addEventListener('pointerdown', (e) => {
    huzasVolt = false;
    if (a.hosszS > 0 && !e.button) huzas = { id: e.pointerId, x: e.clientX };
  });
  ter.addEventListener('pointermove', (e) => {
    if (e.buttons === 0) { huzas = null; return; }   // a sávon kívül engedték el: oda a pointerup nem jön meg
    if (!huzas || e.pointerId !== huzas.id) return;
    if (!huzasVolt) {
      if (Math.abs(e.clientX - huzas.x) < HUZAS_PX) return;
      huzasVolt = true;
      ter.setPointerCapture(e.pointerId);
    }
    cb.ugras(ido(e.clientX));
  });
  ['pointerup', 'pointercancel'].forEach((n) => ter.addEventListener(n, () => { huzas = null; }));
  felirat.addEventListener('click', (e) => {
    if (!a.szavak.length) return;
    e.stopPropagation();
    if (elnyel(e)) return;
    const t = ido(e.clientX);
    const tav = (sz) => Math.max(sz.start - t, t - sz.end, 0);
    cb.szoKattint(a.szavak.reduce((m, sz) => (tav(sz) < tav(m) ? sz : m)).id);
  });
  ter.addEventListener('click', (e) => { if (a.hosszS > 0 && !elnyel(e)) cb.ugras(ido(e.clientX)); });
  fejE.addEventListener('keydown', (e) => {
    const cel = { ArrowLeft: most - LEPES_S, ArrowDown: most - LEPES_S, ArrowRight: most + LEPES_S, ArrowUp: most + LEPES_S,
      PageDown: most - NAGY_LEPES_S, PageUp: most + NAGY_LEPES_S, Home: 0, End: a.hosszS }[e.key];
    if (cel === undefined) return;
    e.preventDefault();
    cb.ugras(Math.max(0, Math.min(a.hosszS, cel)));
  });
  // a csíkok célterülete képpontban számolódik → átméretezéskor (és amikor a rejtett sáv megjelenik) újra kell rajzolni
  if (typeof ResizeObserver === 'function') new ResizeObserver(csikRajz).observe(ter);

  return { frissit, fej };
}
