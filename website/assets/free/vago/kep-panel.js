// 🌗 Szerkesztőablak — a Kép panel: fényerő, élesség, kontraszt, színek, automatikus javítás (2026-12-25, 2. kör, Task 6b).
// MIÉRT VAN: a user 12-21-én: „még lehessen javítani a videón ha esetleg nem sikerült valamiért túl jól! élesíthessen rajta,
// világosabbá tehesse vagy sötétebbé!” Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.3, 6.4)
//
// A képet a kepjavito.js számolja (az előnézetben és a letöltésben ugyanaz); ez a panel a `beall.kep`-et írja, és megmondja a többieknek,
// mi érvényes most (elo) és mi kerül a fájlba (kesz). „Ki” módban a csúszkák értéke megmarad, de null megy tovább: a kép érintetlen.
import { Input, BlobSource, ALL_FORMATS, CanvasSink } from './lib/mediabunny.min.mjs';
import { kepAuto, kepUres } from './szerkeszto-mag.js';
import { kepjavitoLetrehoz, statAtlag, statSzamol } from './kepjavito.js';

const NEVEK = ['fenyero', 'elesseg', 'kontraszt', 'szinek'];
const HELYEK = [0.1, 0.5, 0.9];   // innen veszi a mintát a kész videóból: a legelső és legutolsó kocka gyakran áttűnés vagy fekete
const MINTA_PX = 240;             // a minta hosszabbik oldala (mint a kepjavito.js statisztikájáé)

/** A kész videó 10 / 50 / 90 %-án lévő kockák ideje a forrásban. */
export function mintaIdok(lista) {
  const ossz = lista.reduce((s, x) => s + x.end - x.start, 0);
  return HELYEK.map((h) => {
    let t = h * ossz;
    for (const x of lista) { if (t < x.end - x.start) return x.start + t; t -= x.end - x.start; }
    return lista[lista.length - 1].start;
  });
}

/** Néhány kocka statisztikája (a kepAuto bemenete). */
async function mintak(file, idok) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const sav = await input.getPrimaryVideoTrack(), w0 = await sav.getDisplayWidth(), h0 = await sav.getDisplayHeight();
    const k = Math.min(1, MINTA_PX / Math.max(w0, h0)), w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const elso = await sav.getFirstTimestamp(), sink = new CanvasSink(sav, { width: w, height: h, fit: 'fill' }), ki = [];
    for (const t of idok) {
      const kocka = await sink.getCanvas(Math.max(t, elso));
      if (kocka) ki.push(statSzamol(kocka.canvas.getContext('2d').getImageData(0, 0, w, h).data, w, h));
    }
    if (!ki.length) throw new Error('NINCS_KOCKA');
    return statAtlag(ki);
  } finally {
    try { if (typeof input.dispose === 'function') input.dispose(); } catch (e) { /* nem kritikus */ }
  }
}

function vanWebgl() {
  try {
    const p = kepjavitoLetrehoz(16, 16);
    if (p) p.lezar();
    return !!p;
  } catch (e) { return false; }
}

/**
 * @param {HTMLElement} app  a szerkesztőablak (a panel elemei a data-k nevükön: szerkeszto-oldal.js kepTorzs)
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (file, lista, beall)
 * @param {{beallitas(uj:object):void, atir(fv:(b:object)=>object):void, csuszik():void}} cb
 *   atir: a teljes történet átírása, új lépés nélkül · csuszik: egy csúszka húzás közben mozdult
 */
export function kepPanelLetrehoz(app, S, st, cb) {
  const T = S.szerk.eszk.kep;
  const panel = app.querySelector('[data-panel="kep"]');
  const el = {};
  panel.querySelectorAll('[data-k]').forEach((e) => { el[e.dataset.k] = e; });
  const elerheto = vanWebgl();
  let huz = null;     // a félbehagyott húzás értékei: élőben látszanak, de még nincsenek a történetben
  let lepMer = 0;     // a futó mérés sorszáma, ha az eredménye új lépés lenne
  let sorszam = 0;    // minden új mérésnél és minden más választásnál nő: a lejárt mérés eredménye már nem számít

  const most = () => Object.assign({}, st.beall.kep, huz);
  const ervenyes = (k) => (elerheto && k.mod !== 'ki' && !kepUres(k) ? { fenyero: k.fenyero, kontraszt: k.kontraszt, szinek: k.szinek, elesseg: k.elesseg } : null);

  function beallit(uj) {
    lezar();
    sorszam++;
    el.uzenet.textContent = '';
    cb.beallitas({ kep: Object.assign({}, st.beall.kep, uj) });
  }

  /** A félbehagyott húzás → egy lépés. Minden más művelet ezzel kezd. */
  function lezar() {
    const ertekek = huz;
    huz = null;
    if (ertekek) cb.beallitas({ kep: Object.assign({}, st.beall.kep, ertekek, { mod: 'sajat' }) });
  }

  /** ✨ A videó néhány kockájából állítja a csúszkákat. `lep`: új lépés a történetben; nem = a fájl előtt kért beállítás kitöltése. */
  async function automata(lep) {
    const ez = ++sorszam;
    lepMer = lep ? ez : 0;
    el.uzenet.textContent = T.meri;
    let ertekek = null;
    try { ertekek = kepAuto(await mintak(st.file, mintaIdok(st.lista))); } catch (e) { console.warn('[szerkeszto] kép:', e); }
    if (ez !== sorszam) return;   // közben mást választott, vagy új videó jött
    el.uzenet.textContent = !ertekek ? T.hibaAuto : kepUres(ertekek) ? T.nincsMit : '';
    if (!ertekek) { if (!lep) cb.atir((b) => ({ kep: Object.assign({}, b.kep, { mod: 'ki' }) })); return; }
    const uj = Object.assign({ mod: 'auto' }, ertekek);
    if (lep) { lezar(); cb.beallitas({ kep: uj }); } else cb.atir((b) => ({ kep: b.kep.mod === 'auto' ? uj : b.kep }));
  }

  /** A „Ki · Automatikus · Saját” választó. Az „Automatikus” újra koppintva újra mér. */
  function valaszt(gomb) {
    const mod = gomb.dataset.opc;
    if (mod === 'auto' && st.file) automata(true);
    else beallit({ mod });
  }

  NEVEK.forEach((nev) => {
    el[nev].addEventListener('input', () => {
      if (!huz) { sorszam++; el.uzenet.textContent = ''; }   // kézzel állít: a még futó mérés ne írja felül
      huz = Object.assign({}, huz, { [nev]: Number(el[nev].value) });
      rajzol();
      cb.csuszik();
    });
    el[nev].addEventListener('change', lezar);
  });
  el.alap.addEventListener('click', () => {
    huz = null;
    beallit({ mod: 'sajat', fenyero: 0, kontraszt: 0, szinek: 0, elesseg: 0 });
  });

  function rajzol() {
    const k = most();
    NEVEK.forEach((nev) => {
      const szoveg = (k[nev] > 0 && nev !== 'elesseg' ? '+' : k[nev] < 0 ? '−' : '') + Math.abs(k[nev]);
      el[nev].value = String(k[nev]);
      el[nev].setAttribute('aria-valuetext', szoveg);
      el[nev + 'Ki'].textContent = szoveg;
    });
    el.alap.disabled = kepUres(k);
  }

  function frissit() {
    el.be.hidden = !elerheto || st.beall.kep.mod === 'ki';
    rajzol();
  }

  if (!elerheto) {
    el.nincs.hidden = false;
    [...app.querySelectorAll('button[data-eszk="kep"]'), ...panel.querySelectorAll('.sz-valaszto,[data-opc]')].forEach((e) => e.setAttribute('aria-disabled', 'true'));
  }

  return {
    valaszt, frissit, lezar,
    /** Az előnézetnek (a húzott csúszkákkal); null = a kép érintetlen. */
    elo: () => ervenyes(most()),
    /** A kész fájlnak és a kulcsának; null = a kép érintetlen. */
    kesz: () => ervenyes(st.beall.kep),
    /** Új videó nyílt meg: ha az „Automatikus” már előtte be volt kapcsolva, most van miből mérni. */
    ujVideo() { if (elerheto && st.beall.kep.mod === 'auto') automata(false); },
    /** ↶ ↷: a közben futó mérés eredménye ne kerüljön a visszalépés fölé új lépésként. */
    megse() { if (lepMer && lepMer === sorszam) { sorszam++; el.uzenet.textContent = ''; } lepMer = 0; },
    /** Új fájl vagy kilépés: a húzás és a futó mérés eldobva. */
    torol() { sorszam++; huz = null; el.uzenet.textContent = ''; }
  };
}
