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

const JEL = 'szTeljes';   // a saját history-bejegyzésünk jelölője

/**
 * @param {{app:HTMLElement, vaszon:HTMLElement, teljesKi:HTMLElement, teljesBe:HTMLElement, teljesKep:HTMLElement}} el
 * @param {{telefon:MediaQueryList, escElnyel():boolean}} cb
 *   telefon: a < 1024 px-es töréspont · escElnyel: nyitott kérdés / súgó az Esc-et magának kéri (true = elintézte)
 * @returns {{belep():void, kilep():void}}
 */
export function teljesNezetLetrehoz(el, { telefon, escElnyel }) {
  const html = document.documentElement;
  // a gombos / Esc-es kilépés a saját bejegyzésünket visszalépteti (ne maradjon „üres” Vissza) — az ebből jövő popstate nem kilépés
  let visszaLep = false;
  const sajatBejegyzes = () => !!(history.state && history.state[JEL]);
  const bent = () => el.app.hasAttribute('data-teljes');
  const jelol = () => history.pushState(Object.assign({}, history.state, { [JEL]: true }), '');

  function allit(be) {
    el.app.toggleAttribute('data-teljes', be);
    html.toggleAttribute('data-sz-teljes', be);   // a lap görgetése zárolva, amíg teljes nézetben van
  }

  /** Belépés: csak asztalon, nyitott videóval. Az Előre gombbal visszakapott saját bejegyzésre nem tesz újat. */
  function belep() {
    if (bent() || telefon.matches || el.app.dataset.allapot !== 'kesz') return;
    allit(true);
    if (!sajatBejegyzes()) jelol();
  }

  /** Kilépés a kártya-nézetbe. Ha még a saját bejegyzésünkön állunk (✕, Esc, keskeny ablak), azt visszalépteti — de csak
   *  egyszer: egy még úton lévő visszalépés mellé nem kér újat (két back() már a lapot hagyná el). A böngésző Vissza gombja
   *  után a bejegyzés már nincs ott, ilyenkor nincs mit visszaléptetni. */
  function kilep() {
    if (!bent()) return;
    allit(false);
    if (sajatBejegyzes() && !visszaLep) { visszaLep = true; history.back(); }
    el.app.scrollIntoView({ block: 'nearest' });
    el.teljesBe.focus();   // billentyűzetről a visszalépő gombon folytatja (a ✕ eltűnt)
  }

  el.teljesKi.addEventListener('click', kilep);
  el.teljesBe.addEventListener('click', belep);
  addEventListener('popstate', () => {
    if (visszaLep) {
      visszaLep = false;
      if (bent() && !sajatBejegyzes()) jelol();   // a visszalépés alatt újra belépett: a Vissza gomb továbbra is kiléptessen
      return;
    }
    if (bent() && !sajatBejegyzes()) kilep();
  });
  telefon.addEventListener('change', () => { if (telefon.matches) kilep(); });   // telefon-szélességen a saját elrendezés

  // ── ⛶ teljes képernyő: a színpad (videó + felirat + ▶ és óra) — ahol a böngésző nem engedi, a gomb rejtve ──
  // (iPhone Safariban csak <video> mehet teljes képernyőre, az pedig a vágatlan, felirat nélküli forrás lenne — félrevezető)
  const szinpad = el.vaszon.closest('.sz-szinpad');
  const ker = szinpad.requestFullscreen || szinpad.webkitRequestFullscreen;
  const enged = document.fullscreenEnabled !== undefined ? document.fullscreenEnabled : document.webkitFullscreenEnabled;
  const kepernyon = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  el.teljesKep.hidden = !(ker && enged);
  el.teljesKep.addEventListener('click', () => {
    let p;
    if (kepernyon()) p = (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else p = ker.call(szinpad);
    if (p && p.catch) p.catch(() => { /* a böngésző nem engedte: marad, ahogy volt */ });
  });
  ['fullscreenchange', 'webkitfullscreenchange'].forEach((n) => document.addEventListener(n, () => {
    el.teljesKep.setAttribute('aria-pressed', String(kepernyon() === szinpad));
  }));

  // Esc: előbb a nyitott kérdés / súgó zárul; szövegmezőben, teljes képernyőn (ott a böngészőé) és a mező saját Esc-je után nem lép ki
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing) return;
    if (escElnyel()) { e.preventDefault(); return; }
    const f = document.activeElement;
    const mezo = f && (/^(TEXTAREA|SELECT)$/.test(f.tagName) || (f.tagName === 'INPUT' && f.getAttribute('type') !== 'range'));
    if (!bent() || mezo || kepernyon()) return;
    e.preventDefault();
    kilep();
  });

  return { belep, kilep };
}
