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
const INDUL_MS = 1000;   // ennyi idő alatt a hangkimenetnek el kell indulnia, különben jelezzük

/**
 * @param {{eredeti:HTMLButtonElement, szurt:HTMLButtonElement, sajat:HTMLElement}} el  a meghallgató gombok és a „Saját” csúszkák doboza
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (file, elemzes, pcm16, tiszta, beall)
 * @param {{beallitas(uj:object):void, munkaIndit(nev:string, szoveg:string, leallit:()=>void):void, munkaHalad(nev:string, szazalek:number):void,
 *   munkaVege(nev:string):void, zajKesz(tiszta:{pcm:Float32Array, sampleRate:number}):void, zajHiba():void,
 *   hallgatHiba(szoveg:string):void, csuszik():void, fej():number, videoAll():void}} cb
 *   hallgatHiba: a részlet nem játszható le (üres = a jelzés okafogyott) · csuszik: egy csúszka húzás közben mozdult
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
  let ctx = null;    // az első koppintáskor jön létre (a böngésző csak gesztusra enged hangot)
  let szol = null;   // { node, gomb }: a most szóló részlet
  let hibas = false; // a „nem sikerült lejátszani” jelzés kint van

  function hallgatStop() {
    if (hibas) { hibas = false; cb.hallgatHiba(''); }
    const volt = szol;
    szol = null;
    if (!volt) return;
    volt.node.stop();
    volt.node.disconnect();
    volt.gomb.setAttribute('aria-pressed', 'false');
    altat();
  }

  /** Csendben ne fogyasszon (telefon). */
  function altat() { if (ctx) ctx.suspend().catch(() => { /* marad ébren */ }); }

  function hallgatHiba(e) {
    console.warn('[szerkeszto] részlet:', e);
    hibas = true;
    cb.hallgatHiba(S.szerk.eszk.zaj.hallgatHiba);
  }

  function hallgat(gomb, pcm, hz) {
    const ujra = !!szol && szol.gomb === gomb;
    hallgatStop();
    if (ujra) return;   // újra koppintva leáll
    cb.videoAll();
    try { indul(gomb, pcm, hz); }
    catch (e) { altat(); hallgatHiba(e); }   // nincs hangkimenet, vagy a részlet nem fért a memóriába (a kimenet addigra már ébred)
  }

  function indul(gomb, pcm, hz) {
    if (!ctx) ctx = new AudioContext();
    // feltétel nélkül: egy még úton lévő elaltatás alatt a state 'running'
    ctx.resume().catch(() => { /* a lenti őr jelzi, a következő koppintás újra próbálja */ });
    const kezd = Math.round(Math.max(0, Math.min(cb.fej(), pcm.length / hz - RESZLET_S)) * hz);   // a videó végén is legyen mit hallgatni
    const resz = pcm.slice(kezd, kezd + RESZLET_S * hz);
    const puffer = new AudioBuffer({ length: resz.length, numberOfChannels: 1, sampleRate: hz });
    puffer.copyToChannel(resz, 0);
    const node = ctx.createBufferSource();
    node.buffer = puffer;
    node.connect(ctx.destination);
    node.onended = () => { if (szol && szol.node === node) hallgatStop(); };
    node.start();
    const ez = szol = { node, gomb };
    gomb.setAttribute('aria-pressed', 'true');
    setTimeout(() => {
      if (szol !== ez || ctx.state === 'running') return;
      hallgatStop();
      hallgatHiba('a hangkimenet nem indult el');
    }, INDUL_MS);
  }

  [el.eredeti, el.szurt].forEach((g) => g.setAttribute('aria-pressed', 'false'));
  el.eredeti.addEventListener('click', () => hallgat(el.eredeti, st.pcm16, MINTA_HZ));
  el.szurt.addEventListener('click', () => hallgat(el.szurt, st.tiszta.pcm, st.tiszta.sampleRate));

  // ── Hangszín: a „Saját” csúszkák ──────────────────────────────────────────────────
  const csuszkak = [...el.sajat.querySelectorAll('[data-sav]')];
  const kiirasok = [...el.sajat.querySelectorAll('.sz-eq-db')];
  let huzott = null;   // a húzás közbeni értékek: élőben szólnak, de még nincsenek a történetben

  function dbKiir(ertekek) {
    ertekek.forEach((x, i) => {
      const szoveg = (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x) + ' dB';
      kiirasok[i].textContent = szoveg;
      csuszkak[i].setAttribute('aria-valuetext', szoveg);
    });
  }

  /** A félbehagyott húzás → egy lépés. Minden más művelet ezzel kezd (mint a felirat.lezar); húzás nélkül semmi. */
  function lezar() {
    const ertekek = huzott;
    huzott = null;
    if (ertekek) cb.beallitas({ eqSajat: ertekek });
  }

  el.sajat.addEventListener('input', () => {
    huzott = csuszkak.map((c) => Number(c.value));
    dbKiir(huzott);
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
    dbKiir(st.beall.eqSajat);
  }

  return {
    kell, zajHianyzik, frissit, lezar, hallgatStop,
    dolgozik: () => !!fut,
    /** A csúszkák húzás közbeni értékei; null = nincs húzás. */
    huzott: () => huzott,
    /** Új fájl: a szűrés és a részlet leáll, a félbehagyott húzás eldobva. */
    torol() { leallit(); hallgatStop(); huzott = null; }
  };
}
