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
// 12-21 (átnézés, Important 1): a jelölő ÉRTÉKE ennek a lap-példánynak a tokenje. A history.state túléli az újratöltést és a
// Vissza/Előre gombbal visszakapott bejegyzést (új dokumentumban) — egy puszta `true` jelölőt a ✕ a sajátjának hitt volna, és a
// back() a lapot hagyta volna el (a munka elveszett volna). Idegen (régi) jelölőnél a belépés friss, saját bejegyzést tesz.
const KERESO = 'searchOverlay';   // az oldal Ctrl/Cmd+K keresője: a szerkesztő FÖLÖTT nyílik (style.css), teljes nézetből is használható
const RETEG = 100;                // a teljes nézet rétege (z-index, core/szerkeszto-oldal.js)
const UJ_ELEM_MS = 300;           // a később a lapra kerülő elem ennyi idő alatt kapja meg a stílusát és a tartalmát
const PELDANY = Date.now().toString(36) + Math.random().toString(36).slice(2);

/**
 * @param {{app:HTMLElement, vaszon:HTMLElement, teljesKi:HTMLElement, teljesBe:HTMLElement, teljesKep:HTMLElement, play:HTMLElement}} el
 * @param {{escElnyel():boolean}} cb   escElnyel: nyitott kérdés / súgó az Esc-et magának kéri (true = elintézte)
 * @param {{teljesKep:string, teljesKepKi:string}} T   a ⛶ gomb két felirata
 * @returns {{belep():void, kilep():void}}
 */
export function teljesNezetLetrehoz(el, { escElnyel }, T) {
  const html = document.documentElement;
  // 12-21 (átnézés, Minor 3): UGYANAZ a feltétel, mint a CSS teljes nézet-blokkjáé (min-width: 1024px) — a telefonos
  // (max-width: 1023px) komplementere tört szélességnél (zoom, 1023,5 px) egyik sem lenne, és zárolt lap maradna ✕ nélkül
  const asztal = matchMedia('(min-width: 1024px)');
  // a gombos / Esc-es kilépés a saját bejegyzésünket visszalépteti (ne maradjon „üres” Vissza) — az ebből jövő popstate nem kilépés
  let visszaLep = false;
  let takart = [];   // amit a belépéskor inert-té tettünk (kilépéskor csak ezeket oldjuk fel)
  const sajatBejegyzes = () => !!(history.state && history.state[JEL] === PELDANY);
  const bent = () => el.app.hasAttribute('data-teljes');
  const jelol = () => history.pushState(Object.assign({}, history.state, { [JEL]: PELDANY }), '');

  /** 12-21 (átnézés, Important 2): a teljes nézet alatti lap (menüsor, H1, hirdetés, lábléc, csevegő) Tabbal és felolvasóval
   *  se legyen elérhető: a #szApp minden ŐSÉNEK minden testvére inert, amíg bent vagyunk. A DOM-sorrend nem változik. */
  function elszigetel(be) {
    if (ujak) ujak.disconnect();
    if (!be) { takart.forEach((x) => x.removeAttribute('inert')); takart = []; return; }
    for (let e = el.app; e.parentElement && e !== document.body; e = e.parentElement) {
      for (const x of Array.from(e.parentElement.children)) {
        if (x !== e) takar(x);
      }
      if (ujak) ujak.observe(e.parentElement, { childList: true });
    }
  }
  function takar(x) {
    if (x.id === KERESO || x.hasAttribute('inert')) return;
    x.setAttribute('inert', '');
    takart.push(x);
  }
  // 12-24: ami közben kerül a lapra (csevegő-panel, süti-sáv), az is takart — kivéve, ami a szerkesztő FÖLÉ rajzolódik
  // (pl. a hirdetések hozzájárulás-ablaka): az inert-ként kattinthatatlanul ott maradna.
  const felette = (x) => [x, ...x.querySelectorAll('*')].some((e) => { const s = getComputedStyle(e); return s.position === 'fixed' && Number(s.zIndex) > RETEG; });
  const ujak = typeof MutationObserver === 'function' ? new MutationObserver((valtozasok) => {
    const jott = valtozasok.flatMap((m) => Array.from(m.addedNodes)).filter((x) => x.nodeType === 1);
    if (jott.length) setTimeout(() => { if (bent()) jott.forEach((x) => { if (x.parentElement && !felette(x)) takar(x); }); }, UJ_ELEM_MS);
  }) : null;

  function allit(be) {
    el.app.toggleAttribute('data-teljes', be);
    html.toggleAttribute('data-sz-teljes', be);   // a lap görgetése zárolva, amíg teljes nézetben van
    elszigetel(be);
  }

  /** Belépés: csak asztalon, nyitott videóval; a fókusz a nézetbe (a ✕-re) kerül. Az Előre gombbal visszakapott saját
   *  bejegyzésre nem tesz újat. */
  function belep() {
    if (bent() || !asztal.matches || el.app.dataset.allapot !== 'kesz') return;
    allit(true);
    if (!sajatBejegyzes()) jelol();
    el.teljesKi.focus();
  }

  /** Kilépés a kártya-nézetbe. Ha még a saját bejegyzésünkön állunk (✕, Esc, keskeny ablak), azt visszalépteti — de csak
   *  egyszer: egy még úton lévő visszalépés mellé nem kér újat (két back() már a lapot hagyná el). A böngésző Vissza gombja
   *  után a bejegyzés már nincs ott, ilyenkor nincs mit visszaléptetni. `fokusz`: keskeny ablakba váltva a ⤢ rejtett → nem. */
  function kilep(fokusz = true) {
    if (!bent()) return;
    allit(false);
    if (sajatBejegyzes() && !visszaLep) { visszaLep = true; history.back(); }
    el.app.scrollIntoView({ block: 'nearest' });
    if (fokusz) el.teljesBe.focus();   // billentyűzetről a visszalépő gombon folytatja (a ✕ eltűnt)
  }

  el.teljesKi.addEventListener('click', () => kilep());
  el.teljesBe.addEventListener('click', belep);
  addEventListener('popstate', () => {
    if (visszaLep) {
      visszaLep = false;
      if (bent() && !sajatBejegyzes()) jelol();   // a visszalépés alatt újra belépett: a Vissza gomb továbbra is kiléptessen
      return;
    }
    if (bent() && !sajatBejegyzes()) kilep();
  });
  asztal.addEventListener('change', () => { if (!asztal.matches) kilep(false); });   // keskeny ablakban a saját elrendezés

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
