// 🖼 Szerkesztőablak — a Háttér panel: elmosás, egyszínű vagy saját kép az ember mögött (2026-12-27).
// MIÉRT VAN: a user a videóban is háttércserét kért (12-17); 12-27-én jóváhagyta a tervet.
// Spec: docs/superpowers/specs/2026-12-27-video-hatter-design.md
//
// A felismerő (hatter-maszk.js, 4–19 MB) csak akkor töltődik le, ha a látogató hátteret kér, és addig él, amíg „Ki” vagy új videó nem jön.
// Az előnézet (elo) és a letöltés (kesz) ugyanazt a felismerőt és összerakót kapja. A saját kép a fájlhoz tartozik (mint a dal), a
// történetben csak a beállítások vannak. A panel csak a VIDEO_HATTER_BE kapcsolóval van a lapon; nélküle minden hívás hatástalan.
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import { egyKocka } from './olvaso.js';
import { hatterUres } from './szerkeszto-hatter.js';
import { maszkoloLetrehoz } from './hatter-maszk.js';
import { hatterRajzLetrehoz } from './hatter-rajz.js';

const MINTA_PX = 1280;   // a sebességpróba kockája (az asztali előnézet mérete)
const UJRA_MAX = 2;      // ennyiszer indítjuk újra magunktól a lejátszás közben kiesett felismerőt
const KEP_MAX = 1920;    // a saját kép hosszabbik oldala: a kész videó sem nagyobb
const NEMA = { valaszt() {}, frissit() {}, lezar() {}, elo: () => null, kesz: () => null, kulcs: () => null, kell: () => false, lassu: () => '', eldob() {}, kiesett() {}, ember() {}, torol() {} };

/** Egy kocka a videóból, amin a felismerő sebessége mérhető. */
async function mintaKocka(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const sav = await input.getPrimaryVideoTrack(), w0 = await sav.getDisplayWidth(), h0 = await sav.getDisplayHeight();
    const k = Math.min(1, MINTA_PX / Math.max(w0, h0));
    const kocka = await egyKocka(sav, { width: Math.max(2, Math.round(w0 * k)), height: Math.max(2, Math.round(h0 * k)), fit: 'fill' }, await sav.getFirstTimestamp());
    if (!kocka) throw new Error('NINCS_KOCKA');
    return kocka;
  } finally {
    try { if (typeof input.dispose === 'function') input.dispose(); } catch (e) { /* nem kritikus */ }
  }
}

/** A választott kép, legfeljebb KEP_MAX-ra kicsinyítve (egy 48 megapixeles fotó a videókártyára nem férne). */
async function kepBetolt(file) {
  const b = await createImageBitmap(file);
  const k = Math.min(1, KEP_MAX / Math.max(b.width, b.height));
  if (k === 1) return b;
  const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(b.width * k)), height: Math.max(1, Math.round(b.height * k)) });
  const x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(b, 0, 0, c.width, c.height);
  b.close();
  return createImageBitmap(c);
}

function vanWebgl() {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return false;
    const x = gl.getExtension('WEBGL_lose_context');
    if (x) x.loseContext();
    return true;
  } catch (e) { return false; }
}

/**
 * @param {HTMLElement} app  a szerkesztőablak
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (file, beall)
 * @param {{beallitas(uj:object):void, csuszik():void, alkalmaz():void, hiba(szoveg:string):void,
 *   munkaIndit(nev:string, szoveg:string, leallit:()=>void):void, munkaHalad(nev:string, szazalek:number):void, munkaVege(nev:string):void}} cb
 *   csuszik: húzás közben változott valami · alkalmaz: elkészült a felismerő vagy a kép · hiba: a felismerő nem indult el (a Háttér „Ki”-re áll)
 * @returns kell(): a felismerő még töltődik, a renderelés várjon · elo() / kesz(): { hatter, kep, motor, rajz } vagy null (nincs csere).
 *   A kesz() motor nélkül is szól, hogy csere KELLENE: eredeti hátterű videó sosem készülhet el csendben (kodolo.js NINCS_HATTER)
 */
export function hatterPanelLetrehoz(app, S, st, cb) {
  const panel = app.querySelector('[data-panel="hatter"]');
  if (!panel) return NEMA;
  const T = S.szerk.eszk.hatter, el = (k) => panel.querySelector('[data-k="hatter-' + k + '"]');
  const ero = el('ero'), eroKi = el('ero-ki'), szin = el('szin'), fajl = el('fajl'), kepgomb = el('kepgomb'), uzenet = el('allapot'), jeloles = el('jeloles');
  const szinek = [...panel.querySelectorAll('[data-hatter-szin]')], sorok = [...panel.querySelectorAll('[data-hatter-sor]')];
  const elerheto = vanWebgl();
  let huz = null;       // a félbehagyott húzás értékei: élőben látszanak, de még nincsenek a történetben
  let motor = null, kieses = 0, tolt = null;   // a betöltött felismerő; tolt: a futó betöltés AbortControllere
  let sajat = null, kepSor = 0;   // { kep, id }: a választott háttérkép

  const most = () => Object.assign({}, st.beall.hatter, huz);
  const ervenyes = (h) => (!hatterUres(h)
    ? { hatter: { mod: h.mod, ero: h.ero, szin: h.szin }, kep: h.mod === 'kep' ? sajat.kep : null, motor, ujMotor, rajz: hatterRajzLetrehoz } : null);

  function beallit(uj) {
    lezar();
    kieses = 0;
    uzenet.textContent = '';
    cb.beallitas({ hatter: Object.assign({}, st.beall.hatter, uj) });
  }

  /** A félbehagyott húzás → egy lépés. Minden más művelet ezzel kezd. */
  function lezar() {
    const ertekek = huz;
    huz = null;
    if (ertekek) cb.beallitas({ hatter: Object.assign({}, st.beall.hatter, ertekek) });
  }

  function leallit() {
    if (tolt) { tolt.abort(); tolt = null; cb.munkaVege('hatter'); uzenet.textContent = ''; }
    if (motor) motor.lezar();
    motor = null;
  }

  async function indit() {
    const ez = tolt = new AbortController();
    cb.munkaIndit('hatter', T.indul, leallit);
    uzenet.textContent = T.indul;
    try {
      const minta = await mintaKocka(st.file);
      if (tolt !== ez) return;
      const m = await maszkoloLetrehoz({ minta, jel: ez.signal, halad(x) {
        if (tolt !== ez) return;
        cb.munkaHalad('hatter', Math.floor(x * 100));
        uzenet.textContent = T.toltes.split('{x}').join(String(Math.floor(x * 100)));
      } });
      if (tolt !== ez) { m.lezar(); return; }   // közben „Ki” vagy új videó
      motor = m;
    } catch (e) {
      if (tolt !== ez) return;
      console.warn('[szerkeszto] háttér:', e);
      tolt = null;
      cb.munkaVege('hatter');
      uzenet.textContent = T.hiba;
      cb.hiba(T.hiba);
      return;
    }
    tolt = null;
    uzenet.textContent = '';
    cb.munkaVege('hatter');
    cb.alkalmaz();
  }

  /** A letöltés közben kiesett felismerő helyett új, hogy a készítés onnan folytatódjon, ahol tartott; null = nem megy. */
  async function ujMotor(jel) {
    const regi = motor;
    try {
      const m = await maszkoloLetrehoz({ minta: await mintaKocka(st.file), jel });
      if (motor !== regi || (jel && jel.aborted)) { m.lezar(); return null; }   // közben „Ki”, új videó, vagy az előnézet már cserélte
      if (regi) regi.lezar();
      motor = m;
      return m;
    } catch (e) { console.warn('[szerkeszto] háttér:', e); return null; }
  }

  function kell() {
    const h = st.beall.hatter;
    if (!elerheto || !st.file || hatterUres(h)) { leallit(); return false; }
    if (motor) return false;
    if (!tolt) indit();
    return true;
  }

  /** A „Saját kép” csak a kép betöltése után kapcsol be: a bezárt fájlválasztó vagy a hibás kép után ne tűnjön cseréltnek a háttér. */
  function valaszt(gomb) {
    if (!elerheto) return;
    if (gomb.dataset.opc === 'kep' && !sajat) { lezar(); fajl.click(); return; }
    beallit({ mod: gomb.dataset.opc });
  }

  ero.addEventListener('input', () => { huz = Object.assign({}, huz, { ero: Number(ero.value) }); rajzol(); cb.csuszik(); });
  szin.addEventListener('input', () => { huz = Object.assign({}, huz, { szin: szin.value }); rajzol(); cb.csuszik(); });
  [ero, szin].forEach((e) => e.addEventListener('change', lezar));
  szinek.forEach((g) => g.addEventListener('click', () => { huz = null; beallit({ szin: g.dataset.hatterSzin }); }));
  kepgomb.addEventListener('click', () => fajl.click());
  fajl.addEventListener('change', () => {
    const f = fajl.files[0];
    fajl.value = '';   // ugyanaz a kép újra választva is szóljon
    if (f) betolt(f);
  });
  /** A választott vagy a panelre ejtett saját háttérkép. */
  async function betolt(f) {
    if (!elerheto) return;
    const ez = ++kepSor;
    uzenet.textContent = '';
    try {
      const kep = await kepBetolt(f);
      if (ez !== kepSor) return;   // közben másik képet választott, vagy új videó jött
      sajat = { kep, id: ez };
    } catch (e) {
      console.warn('[szerkeszto] háttérkép:', e);
      if (ez === kepSor) uzenet.textContent = T.rosszKep;
      return;
    }
    if (st.beall.hatter.mod !== 'kep') beallit({ mod: 'kep' }); else cb.alkalmaz();
  }

  function rajzol() {
    const h = most();
    ero.value = String(h.ero);
    eroKi.textContent = String(h.ero);
    szin.value = h.szin;
    szinek.forEach((g) => g.setAttribute('aria-pressed', String(g.dataset.hatterSzin === h.szin)));
  }

  function frissit() {
    const mod = elerheto ? st.beall.hatter.mod : 'ki';
    sorok.forEach((s) => { s.hidden = s.dataset.hatterSor !== mod; });
    jeloles.hidden = mod === 'ki';
    kepgomb.querySelector('.sz-gomb-l').textContent = sajat ? T.mas : T.valassz;
    rajzol();
  }

  if (!elerheto) {
    el('nincs').hidden = false;
    [...app.querySelectorAll('button[data-eszk="hatter"]'), ...panel.querySelectorAll('.sz-valaszto,[data-opc]')].forEach((e) => e.setAttribute('aria-disabled', 'true'));
  }

  return {
    valaszt, betolt, frissit, lezar, kell,
    elo: () => (motor ? ervenyes(most()) : null),
    kesz: () => ervenyes(st.beall.hatter),
    /** Ami a kész fájlon múlik; null = az eredeti háttér. */
    kulcs() {
      const h = st.beall.hatter;
      return ervenyes(h) ? [h.mod, h.mod === 'elmosas' ? h.ero : h.mod === 'szin' ? h.szin : sajat.id] : null;
    },
    /** Telefonon a kódolás percekig tarthat: az 1 percnél hosszabb hátralévő időt megmondjuk, hogy ne zárja be a lapot. */
    lassu({ kezd, szazalek }) {
      const eltelt = performance.now() - kezd, perc = eltelt * (100 - szazalek) / szazalek / 60000;
      return kezd && eltelt > 3000 && szazalek > 1 && perc > 1 && ervenyes(st.beall.hatter) ? T.lassu.split('{n}').join(String(Math.ceil(perc))) : '';
    },
    /** A kódolás közben kiesett a felismerő: a „Próbáld újra” újat töltsön, ne a hibásat használja. */
    eldob: leallit,
    /** Az előnézetben kiesett: párszor magunk indítjuk újra, utána „Ki”. */
    kiesett(m) {
      if (motor !== m) return;
      leallit();
      if (++kieses > UJRA_MAX) { uzenet.textContent = T.hiba; setTimeout(() => cb.hiba(T.hiba), 0); } else setTimeout(cb.alkalmaz, 0);
    },
    /** Az álló előnézeten van-e ember. */
    ember(van) { if (motor) uzenet.textContent = van ? '' : T.nincsEmber; },
    /** Új videó vagy kilépés. A videó ELŐTT választott kép megmarad (mint a dal). */
    torol() { huz = null; leallit(); uzenet.textContent = ''; if (st.file) { sajat = null; kepSor++; } }
  };
}
