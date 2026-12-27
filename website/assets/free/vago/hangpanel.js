// 🪟 Szerkesztőablak — a hang: zajszűrés, meghallgatás (eredeti / szűrt) és a Hangszín csúszkái (2026-12-20, Task 8).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → a Zaj egy választó, a szűrés bekapcsoláskor
// magától lefut, és a két gombbal össze lehet hasonlítani. Külön fájl, hogy a vezérlő (szerkeszto.js) áttekinthető maradjon.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (5.3, 6.1)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 8)
//
// A szerkesztő állapotát (`st`) csak olvassa: a szűrt hangot a vezérlő teszi el (cb.zajKesz), a beállítás a cb.beallitas()-on át megy.
// Az élő hangszín és a szűrt hang lejátszás közben az elonezet.js-ben szól; itt csak az 5 mp-es összehasonlító részlet.
import { hangKinyer, tisztit, MINTA_HZ } from './hang.js';
import { TISZTITO_HZ } from './mag.js';

const RESZLET_S = 5;

/** Az 5 hangszín-csúszka `doboz`-ában a dB-értékek kiírása (látható szám + a felolvasónak). A Zene panel hangszíne is ezt használja. */
export function dbKiir(doboz, ertekek) {
  const kiirasok = doboz.querySelectorAll('.sz-eq-db'), csuszkak = doboz.querySelectorAll('[data-sav]');
  ertekek.forEach((x, i) => {
    const szoveg = (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x) + ' dB';
    kiirasok[i].textContent = szoveg;
    csuszkak[i].setAttribute('aria-valuetext', szoveg);
  });
}

/**
 * @param {{eredeti:HTMLButtonElement, szurt:HTMLButtonElement, sajat:HTMLElement}} el  a meghallgató gombok és a „Saját” csúszkák doboza
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (file, elemzes, pcm16, potHang, tiszta, beall)
 * @param {{beallitas(uj:object):void, munkaIndit(nev:string, szoveg:string, leallit:()=>void):void, munkaHalad(nev:string, szazalek:number):void,
 *   munkaVege(nev:string):void, zajKesz(tiszta:{pcm:Float32Array, sampleRate:number}):void, zajHiba():void,
 *   hallgato:{indit:Function, stop():void}, csuszik():void, fej():number, videoAll():void}} cb
 *   hallgato: a közös részlet-lejátszó (hallgato.js) · csuszik: egy csúszka húzás közben mozdult
 *   fej: a lejátszófej (eredeti idő) · videoAll: a videó álljon meg
 */
export function hangpanelLetrehoz(el, S, st, cb) {
  // ── zajszűrés ───────────────────────────────────────────────────────────────
  let fut = null;        // AbortController: a futó szűrés; az AZONOSSÁGA az őr a késői eredmények ellen
  let kinyeres = null;   // { file, igeret }: a hangKinyer nem szakítható meg → Ki → Be alatt ugyanazt várjuk meg, nem indul második

  function teljesHang(file) {
    if (!kinyeres || kinyeres.file !== file) {
      const ez = kinyeres = { file, igeret: hangKinyer(file, { teljes: true }) };
      const kesz = () => { if (kinyeres === ez) kinyeres = null; };   // a nagy puffer ne maradjon a memóriában
      ez.igeret.then(kesz, kesz);
    }
    return kinyeres.igeret;
  }

  function leallit() {
    const volt = fut;
    fut = null;
    if (!volt) return;
    volt.abort();
    cb.munkaVege('zaj');
  }

  async function indit() {
    const ez = fut = new AbortController();
    cb.munkaIndit('zaj', S.vago.fazis.tisztit, leallit);
    let pcm = null;
    try {
      const h = await teljesHang(st.file);
      if (fut !== ez) return;
      if (!h.teljes || !h.teljes.length) throw new Error('NINCS_TELJES_HANG');   // pl. nem fért a memóriába
      const r = await tisztit(h.teljes, TISZTITO_HZ, ez.signal, (arany) => { if (fut === ez) cb.munkaHalad('zaj', Math.round(arany * 100)); });
      if (fut !== ez) return;
      if (!r.ok) throw new Error(r.miert);
      pcm = r.pcm;
    } catch (e) {
      if (fut !== ez) return;
      console.warn('[szerkeszto] zajszűrés:', e);
    }
    fut = null;
    cb.munkaVege('zaj');
    if (pcm) cb.zajKesz({ pcm, sampleRate: TISZTITO_HZ }); else cb.zajHiba();
  }

  /** Be van kapcsolva, van mit szűrni, és még nincs kész. (Hiba után a vezérlő „Ki”-re állítja, ezért magától nem próbálja újra.) */
  const zajHianyzik = () => st.beall.zaj === 'be' && st.elemzes === 'kesz' && st.pcm16.length > 0 && !st.tiszta;

  /** A vezérlő minden változásnál hívja: elindítja vagy leállítja a szűrést. `foglalt`: a felismerés fut, utána jön. true = a renderelés várjon. */
  function kell(foglalt) {
    const induljon = zajHianyzik();
    if (!induljon) leallit();
    else if (!fut && !foglalt) indit();
    return induljon;
  }

  // ── meghallgatás: 5 mp a lejátszófejtől ───────────────────────────────────────────
  function reszlet(csatornak, hz) {
    const kezd = Math.round(Math.max(0, Math.min(cb.fej(), csatornak[0].length / hz - RESZLET_S)) * hz);   // a videó végén is legyen mit hallgatni
    const resz = csatornak.map((x) => x.slice(kezd, kezd + RESZLET_S * hz));
    const puffer = new AudioBuffer({ length: resz[0].length, numberOfChannels: resz.length, sampleRate: hz });
    resz.forEach((x, c) => puffer.copyToChannel(x, c));
    return { puffer, tol: 0 };
  }

  function hallgat(gomb, csatornak, hz) {
    const ujra = gomb.getAttribute('aria-pressed') === 'true';
    cb.hallgato.stop();
    if (ujra) return;   // újra koppintva leáll
    cb.videoAll();
    const szol = cb.hallgato.indit(() => reszlet(csatornak, hz), () => gomb.setAttribute('aria-pressed', 'false'));
    gomb.setAttribute('aria-pressed', String(szol));
  }

  [el.eredeti, el.szurt].forEach((g) => g.setAttribute('aria-pressed', 'false'));
  el.eredeti.addEventListener('click', () => { if (st.potHang) hallgat(el.eredeti, st.potHang.csatornak, st.potHang.sampleRate); else hallgat(el.eredeti, [st.pcm16], MINTA_HZ); });
  el.szurt.addEventListener('click', () => hallgat(el.szurt, [st.tiszta.pcm], st.tiszta.sampleRate));

  // ── Hangszín: a „Saját” csúszkák ──────────────────────────────────────────────────
  const csuszkak = [...el.sajat.querySelectorAll('[data-sav]')];
  let huzott = null;   // a húzás közbeni értékek: élőben szólnak, de még nincsenek a történetben

  /** A félbehagyott húzás → egy lépés. Minden más művelet ezzel kezd (mint a felirat.lezar); húzás nélkül semmi. */
  function lezar() {
    const ertekek = huzott;
    huzott = null;
    if (ertekek) cb.beallitas({ eqSajat: ertekek });
  }

  el.sajat.addEventListener('input', () => {
    huzott = csuszkak.map((c) => Number(c.value));
    dbKiir(el.sajat, huzott);
    cb.csuszik();
  });
  el.sajat.addEventListener('change', lezar);

  /** A panel a mostani állapothoz igazítva; egy épp húzott csúszkát nem ugraszt vissza. */
  function frissit() {
    el.eredeti.disabled = !(st.pcm16 && st.pcm16.length);
    el.szurt.disabled = !st.tiszta;
    el.sajat.hidden = st.beall.eq !== 'sajat';
    if (huzott) return;
    csuszkak.forEach((c, i) => { c.value = String(st.beall.eqSajat[i]); });
    dbKiir(el.sajat, st.beall.eqSajat);
  }

  return {
    kell, zajHianyzik, frissit, lezar,
    dolgozik: () => !!fut,
    /** A csúszkák húzás közbeni értékei; null = nincs húzás. */
    huzott: () => huzott,
    /** Új fájl: a szűrés leáll, a félbehagyott húzás eldobva. */
    torol() { leallit(); huzott = null; }
  };
}
