// 🪟 Az egész ablakot kitöltő munka-nézet közös része: a videós (teljes-nezet.js) és a fotós (foto-mod.js) szerkesztőé (2026-12-27).
// MIÉRT KÖZÖS: a fotó mód saját, rövid változatából kimaradt a böngésző Vissza gombja (elhagyta a lapot, a munka veszélyben) és a
// takart lap kizárása (a Tab láthatatlan linkekre vitt). Belépés, kilépés, takarás és history-bejegyzés CSAK itt legyen.

const JEL = 'szTeljes';   // a saját history-bejegyzésünk jelölője
// 12-21 (átnézés, Important 1): a jelölő ÉRTÉKE ennek a lap-példánynak a tokenje. A history.state túléli az újratöltést és a
// Vissza/Előre gombbal visszakapott bejegyzést (új dokumentumban) — egy puszta `true` jelölőt a ✕ a sajátjának hitt volna, és a
// back() a lapot hagyta volna el (a munka elveszett volna). Idegen (régi) jelölőnél a belépés friss, saját bejegyzést tesz.
const PELDANY = Date.now().toString(36) + Math.random().toString(36).slice(2);
export const KERESO = 'searchOverlay';   // az oldal Ctrl/Cmd+K keresője: a szerkesztő FÖLÖTT nyílik (style.css), teljes nézetből is használható
const RETEG = 100;                // a teljes nézet rétege (z-index, core/szerkeszto-oldal.js)
const UJ_ELEM_MS = 300;           // a később a lapra kerülő elem ennyi idő alatt kapja meg a stílusát és a tartalmát

const sajatBejegyzes = () => !!(history.state && history.state[JEL] === PELDANY);
const jelol = () => history.pushState(Object.assign({}, history.state, { [JEL]: PELDANY }), '');

/** A lap ablakainak közös állapota. visszaLep: a gombos / Esc-es kilépés a saját bejegyzésünket visszalépteti (ne maradjon „üres”
 *  Vissza), és az ebből jövő popstate nem kilépés — akkor sem, ha közben már a MÁSIK ablak nyílt meg (videóról fotóra váltás). */
const lapok = new WeakMap();
function kozos() {
  if (lapok.has(document)) return lapok.get(document);
  const k = { visszaLep: false, ablakok: [] };
  lapok.set(document, k);
  addEventListener('popstate', () => {
    const bent = k.ablakok.find((a) => a.bent()), mienk = k.visszaLep;
    k.visszaLep = false;
    if (!bent || sajatBejegyzes()) return;
    if (mienk) jelol(); else bent.kilep();   // a visszalépés alatt újra belépett: a Vissza gomb továbbra is kiléptessen
  });
  return k;
}

/**
 * @param {{app:HTMLElement, ki:HTMLElement, be:HTMLElement, htmlJel:string, lehet():boolean}} o
 *   ki / be: a kilépő és a visszalépő gomb · htmlJel: a <html> attribútuma, ami a lap görgetését zárolja · lehet: van mit mutatni
 * @returns {{belep():void, kilep(fokusz?:boolean):void, bent():boolean}}
 */
export function ablakNezetLetrehoz({ app, ki, be, htmlJel, lehet }) {
  // 12-21 (átnézés, Minor 3): UGYANAZ a feltétel, mint a CSS teljes nézet-blokkjáé (min-width: 1024px) — a telefonos
  // (max-width: 1023px) komplementere tört szélességnél (zoom, 1023,5 px) egyik sem lenne, és zárolt lap maradna ✕ nélkül
  const asztal = matchMedia('(min-width: 1024px)'), k = kozos();
  let takart = [];   // amit a belépéskor inert-té tettünk (kilépéskor csak ezeket oldjuk fel)
  const bent = () => app.hasAttribute('data-teljes');

  /** 12-21 (átnézés, Important 2): a teljes nézet alatti lap (menüsor, H1, hirdetés, lábléc, csevegő) Tabbal és felolvasóval
   *  se legyen elérhető: az ablak minden ŐSÉNEK minden testvére inert, amíg bent vagyunk. A DOM-sorrend nem változik. */
  function elszigetel(igen) {
    if (ujak) ujak.disconnect();
    if (!igen) { takart.forEach((x) => x.removeAttribute('inert')); takart = []; return; }
    for (let e = app; e.parentElement && e !== document.body; e = e.parentElement) {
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

  function allit(igen) {
    app.toggleAttribute('data-teljes', igen);
    document.documentElement.toggleAttribute(htmlJel, igen);   // a lap görgetése zárolva, amíg teljes nézetben van
    elszigetel(igen);
  }

  /** Belépés: csak asztalon, nyitott fájllal; a fókusz a nézetbe (a ✕-re) kerül. Az Előre gombbal visszakapott saját
   *  bejegyzésre nem tesz újat. */
  function belep() {
    if (bent() || !asztal.matches || !lehet()) return;
    allit(true);
    if (!sajatBejegyzes()) jelol();
    ki.focus();
  }

  /** Kilépés a kártya-nézetbe. Ha még a saját bejegyzésünkön állunk (✕, Esc, keskeny ablak), azt visszalépteti — de csak
   *  egyszer: egy még úton lévő visszalépés mellé nem kér újat (két back() már a lapot hagyná el). A böngésző Vissza gombja
   *  után a bejegyzés már nincs ott, ilyenkor nincs mit visszaléptetni. `fokusz`: keskeny ablakba váltva a ⤢ rejtett → nem. */
  function kilep(fokusz = true) {
    if (!bent()) return;
    allit(false);
    if (sajatBejegyzes() && !k.visszaLep) { k.visszaLep = true; history.back(); }
    app.scrollIntoView({ block: 'nearest' });
    if (fokusz) be.focus();   // billentyűzetről a visszalépő gombon folytatja (a ✕ eltűnt)
  }

  ki.addEventListener('click', () => kilep());
  be.addEventListener('click', belep);
  asztal.addEventListener('change', () => { if (!asztal.matches) kilep(false); });   // keskeny ablakban a saját elrendezés

  const ablak = { belep, kilep, bent };
  k.ablakok.push(ablak);
  return ablak;
}
