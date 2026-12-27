// 🖥️ Szerkesztőablak — teljes ablakos munka-nézet és teljes képernyő (2026-12-21).
// MIÉRT VAN: a user 12-21-én az új dizájn előnézetére: „jó lenne ha látná a videóját is ne csak telefon nézetbe hanem teljes
// képen is! mint egy rendes szerkesztőben!” (+ a Google Flow szerkesztője, ami az egész ablakot kitölti) → asztalon (≥ 1024 px)
// a fájl betöltésekor a szerkesztő kitölti az ablakot. Kilépés: „✕ Vissza az oldalra”, Esc, vagy a böngésző Vissza gombja —
// utána a lapon a kártya-nézetben folytatódik (a munka NEM vész el), a „⤢ Teljes nézet” visszavisz. A ⛶ a színpadot (videó +
// felirat-előnézet + lejátszó) teszi teljes képernyőre, asztalon és telefonon is.
// Brief: .superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/teljes-nezet-brief.md
//
// CSAK ÁLLAPOT: a #szApp data-teljes, a <html> data-sz-teljes (görgetés-zár) attribútuma; a kinézet a core/szerkeszto-oldal.js
// CSS-ében. A DOM-sorrend (H1 → #szApp → hirdetés) nem változik. Semmit nem tárol.

import { ablakNezetLetrehoz, KERESO } from './ablak-nezet.js';

/**
 * @param {{app:HTMLElement, vaszon:HTMLElement, teljesKi:HTMLElement, teljesBe:HTMLElement, teljesKep:HTMLElement, play:HTMLElement}} el
 * @param {{escElnyel():boolean}} cb   escElnyel: nyitott kérdés / súgó az Esc-et magának kéri (true = elintézte)
 * @param {{teljesKep:string, teljesKepKi:string}} T   a ⛶ gomb két felirata
 * @returns {{belep():void, kilep():void}}
 */
export function teljesNezetLetrehoz(el, { escElnyel }, T) {
  const html = document.documentElement;
  // a videó csak betöltve töltheti ki az ablakot; a be- és kilépés közös a fotó móddal
  const { belep, kilep, bent } = ablakNezetLetrehoz({ app: el.app, ki: el.teljesKi, be: el.teljesBe, htmlJel: 'data-sz-teljes', lehet: () => el.app.dataset.allapot === 'kesz' });

  // ── ⛶ teljes képernyő: a színpad (videó + felirat + ▶, óra, tekerősáv) ──
  // iPhone Safariban csak <video> mehet teljes képernyőre, az pedig a vágatlan, felirat nélküli forrás lenne. Ott (és ahol a böngésző
  // tiltja) 12-25 óta a színpad tölti ki az ablakot (data-kepernyo); addig a gomb rejtve volt.
  const szinpad = el.vaszon.closest('.sz-szinpad');
  const ker = szinpad.requestFullscreen || szinpad.webkitRequestFullscreen;
  const enged = document.fullscreenEnabled !== undefined ? document.fullscreenEnabled : document.webkitFullscreenEnabled;
  const kepernyon = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const potol = !(ker && enged);
  const potban = () => szinpad.hasAttribute('data-kepernyo');
  let potTakart = [];
  function pot(be) {
    szinpad.toggleAttribute('data-kepernyo', be);
    html.toggleAttribute('data-sz-kepernyo', be);
    potTakart.forEach((x) => x.removeAttribute('inert'));
    potTakart = [];
    for (let e = szinpad; be && e.parentElement && e !== document.body; e = e.parentElement) {
      for (const x of Array.from(e.parentElement.children)) if (x !== e && x.id !== KERESO && !x.hasAttribute('inert')) { x.setAttribute('inert', ''); potTakart.push(x); }
    }
    kepernyoRajz();
  }
  function kepernyoRajz() {
    const nev = kepernyon() === szinpad || potban() ? T.teljesKepKi : T.teljesKep;
    el.teljesKep.setAttribute('aria-label', nev);
    el.teljesKep.title = nev;
    el.teljesKep.querySelector('.sz-gomb-l').textContent = nev;
  }
  function kepernyoValt() {
    if (potban()) { pot(false); return; }
    if (potol) { pot(true); return; }
    const be = !kepernyon();
    let p;
    if (kepernyon()) p = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else p = ker.call(szinpad);
    if (p && p.catch) p.catch(() => { if (be && !kepernyon()) pot(true); });   // a böngésző elutasította: ne legyen néma a gomb
  }
  el.teljesKep.addEventListener('click', kepernyoValt);
  el.vaszon.addEventListener('dblclick', kepernyoValt);   // a videólejátszókban megszokott mozdulat
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((n) => document.addEventListener(n, () => {
    kepernyoRajz();
    if (kepernyon() === szinpad) el.play.focus();   // a szóköz lejátsszon, ne kilépjen
  }));

  // A nyitott kereső Esc-je a keresőé. Az oldal figyelője (app.js) ugyanerre a billentyűre már becsukja, mire a miénk sorra kerül
  // → a befogó szakaszban nézzük meg, nyitva volt-e.
  let keresoben = false;
  document.addEventListener('keydown', () => { const k = document.getElementById(KERESO); keresoben = !!k && !k.hidden; }, true);

  // Esc: előbb a nyitott kérdés / súgó zárul; szövegmezőben, teljes képernyőn (ott a böngészőé) és a mező saját Esc-je után nem lép ki
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    if (keresoben) return;
    if (potban()) { e.preventDefault(); pot(false); return; }
    const f = document.activeElement;
    // a lap más részén nyomott Esc nem a szerkesztőé (fókusz nélkül igen: Safariban a gombra kattintás nem ad fókuszt)
    if (!bent() && f && f !== document.body && !el.app.contains(f)) return;
    if (escElnyel()) { e.preventDefault(); return; }
    const mezo = f && (/^(TEXTAREA|SELECT)$/.test(f.tagName) || (f.tagName === 'INPUT' && f.getAttribute('type') !== 'range'));
    if (!bent() || mezo || kepernyon()) return;
    e.preventDefault();
    kilep();
  });

  return { belep, kilep: () => kilep() };
}
