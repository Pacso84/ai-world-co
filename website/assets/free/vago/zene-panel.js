// 🎵 Szerkesztőablak — a Zene panel: a dal kiválasztása és ablaka, a hangerők, az ismétlés, a hangszín (2026-12-24, 2. kör, Task 4).
// MIÉRT VAN: a user 12-21-én saját zenét kért a videó alá, a dal általa választott részével („elindítja a zenét ott ahol akarja és azt a
// részt tudja berakni”) és külön hangerőkkel; 12-22-én: „az ismétlés lehetőségét fel kell ajánlani”.
// Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.2, 6.3)
//
// A hangot a zene.js keveri; ez a panel a `beall.zene`-t írja (egy művelet = egy cb.beallitas), és megmondja a többieknek, mi szóljon
// (elo), mi a kész fájl kulcsa (kulcs), és mi látszik az idősávon (sav). A dal EGY van, a videóhoz tartozik (st.zeneDal), nincs a
// történetben: lecserélve vagy eltávolítva a TELJES történet az új dalhoz igazodik, így a ↶ sem ad egy másik dalhoz tartozó kezdőpontot.
import { keveresGain, zeneAblak, zeneBurkolo, zeneIsmetelheto, zeneSzakaszok } from './szerkeszto-mag.js';
import { darabLista, listaEltolas, tengelyre } from './szerkeszto-idovonal.js';
import { zeneBetolt, zeneEqErtekek, zeneLeiras, ZENE_MAX_BAJT, ZENE_MAX_S } from './zene.js';
import { dbKiir } from './hangpanel.js';
import { hullamUt, mmss } from './idosav.js';
import { valasztoJelol } from './valaszto.js';

const MIN_DAL_S = 1;    // az ablak kezdete után legalább ennyi maradjon a dalból
const LEPES_S = 1, NAGY_LEPES_S = 10;

/**
 * @param {HTMLElement} app  a szerkesztőablak (a panel elemei a data-z nevükön: szerkeszto-oldal.js zeneTorzs)
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (beall, lista, elemzes, pcm16); a `zeneDal`-t ez a panel írja
 * @param {{beallitas(uj:object):void, atir(fv:(b:object)=>object):void, hallgato:object, csuszik():void, videoAll():void, vagottHossz():number}} cb
 *   atir: a teljes történet átírása, új lépés nélkül · hallgato: a közös részlet-lejátszó · csuszik: egy csúszka húzás közben mozdult
 */
export function zenePanelLetrehoz(app, S, st, cb) {
  const T = S.szerk.eszk.zene;
  const panel = app.querySelector('[data-panel="zene"]');
  const el = {};
  panel.querySelectorAll('[data-z]').forEach((e) => { el[e.dataset.z] = e; });
  const eqSavok = [...el.eqSajat.querySelectorAll('[data-sav]')];
  const korlattal = (szoveg) => szoveg.replace('{perc}', String(ZENE_MAX_S / 60)).replace('{mb}', String(ZENE_MAX_BAJT / 1048576));

  let sorszam = 0;        // minden választásnál nő: a lassabban megnyíló korábbi dal eredménye már nem számít; a betöltött dalé az azonosítója is
  let dalId = 0;
  let elokeszit = false;  // a választó megnyílt: a játszó videó hanglánca már ezen a koppintáson készüljön el (a dal megérkezése nem gesztus)
  let huz = null;         // a félbehagyott húzás értékei: élőben szólnak, de még nincsenek a történetben
  let fogas = null;       // { id, tol }: a dal ablakát húzó mutató, és hol fogta meg (mp az ablak elejétől)
  let hallgatja = false;  // most a dal szól magában

  const most = () => Object.assign({}, st.beall.zene, huz);
  const be = () => st.beall.zene.mod === 'be' && !!st.zeneDal;
  const dalHossz = () => st.zeneDal.buffer.duration;
  /** Amíg az elemzés fut (vagy elbukott), feltesszük, hogy a videónak van hangja. */
  const vanVideoHang = () => !(st.elemzes === 'kesz' && !st.pcm16.length);

  function beallit(uj) {
    lezar();
    cb.beallitas({ zene: Object.assign({}, st.beall.zene, uj) });
  }

  /** A félbehagyott húzás → egy lépés. Minden más művelet ezzel kezd. */
  function lezar() {
    const ertekek = huz;
    huz = fogas = null;
    if (ertekek) cb.beallitas({ zene: Object.assign({}, st.beall.zene, ertekek) });
  }

  function huzas(uj) {
    huz = Object.assign({}, huz, uj);
    rajzol();
    cb.csuszik();
  }

  // ── a dal ───────────────────────────────────────────────────────────────────
  function valasztoNyit() {
    elokeszit = true;
    el.fajl.value = '';   // ugyanaz a fájl újra választva is szóljon
    el.fajl.click();
  }

  async function betolt(file) {
    const ez = ++sorszam;
    let dal = null, hiba = '';
    el.uzenet.textContent = T.tolt;
    try { dal = await zeneBetolt(file); } catch (e) { hiba = korlattal(e.message === 'ZENE_KORLAT' ? T.hibaKorlat : T.hibaDekod); }
    if (ez !== sorszam) return;   // közben másik dalt választott, vagy új videó jött
    el.uzenet.textContent = hiba;
    if (dal) { dalra(dal); beallit({ mod: 'be' }); }
  }

  function dalra(dal) {
    if (hallgatja) cb.hallgato.stop();
    lezar();
    const itt = panel.contains(document.activeElement);
    st.zeneDal = dal;
    dalId = sorszam;
    el.ut.setAttribute('d', dal ? hullamUt(dal.hullam) : '');
    cb.atir((b) => ({ zene: Object.assign({}, b.zene, { kezdS: 0, mod: dal ? b.zene.mod : 'ki' }) }));
    if (itt) (dal ? el.csere : el.valassz).focus();   // a gomb, amin állt, eltűnt
  }

  // ── a dal ablaka ──────────────────────────────────────────────────────────────
  function ablakra(t) {
    // előbb tizedre kerekít, aztán határol (lefelé): fölfelé kerekítve 1 mp-nél kevesebb maradna a dalból, és az Ismétlés némán kikapcsolna
    const max = Math.floor((dalHossz() - MIN_DAL_S) * 10) / 10;
    huz = Object.assign({}, huz, { kezdS: Math.max(0, Math.min(max, Math.round(t * 10) / 10)) });
    rajzol();   // élőben csak elengedve hallatszik: húzás közben másodpercenként hatvanszor kezdődne újra a zene
  }

  /** Az ablak új helye egy lépés; ha épp a dalt hallgatja, onnan folytatja. */
  function ablakKesz(folytat) {
    const volt = st.beall.zene.kezdS;
    lezar();
    if (folytat && hallgatja && st.beall.zene.kezdS !== volt) hallgat();
  }

  const ido = (clientX) => { const d = el.hullam.getBoundingClientRect(); return (clientX - d.left) / d.width * dalHossz(); };
  el.hullam.addEventListener('pointerdown', (e) => {
    if (e.button || e.isPrimary === false || !st.zeneDal) return;
    lezar();
    const t = ido(e.clientX), a = zeneAblak(dalHossz(), cb.vagottHossz(), most().kezdS), benne = t >= a.kezd && t <= a.veg;
    fogas = { id: e.pointerId, tol: benne ? t - a.kezd : 0 };
    el.hullam.setPointerCapture(e.pointerId);
    if (!benne) ablakra(t);
  });
  const enyem = (e) => fogas && e.pointerId === fogas.id;
  el.hullam.addEventListener('pointermove', (e) => { if (enyem(e)) ablakra(ido(e.clientX) - fogas.tol); });
  el.hullam.addEventListener('pointerup', (e) => { if (enyem(e)) ablakKesz(true); });
  el.hullam.addEventListener('pointercancel', (e) => { if (enyem(e)) { huz = fogas = null; rajzol(); } });   // a lap görgetése lett belőle
  el.ablak.addEventListener('keydown', (e) => {
    const k = most().kezdS;
    const cel = { ArrowLeft: k - LEPES_S, ArrowDown: k - LEPES_S, ArrowRight: k + LEPES_S, ArrowUp: k + LEPES_S,
      PageDown: k - NAGY_LEPES_S, PageUp: k + NAGY_LEPES_S, Home: 0, End: dalHossz() }[e.key];
    if (cel === undefined) return;
    e.preventDefault();
    ablakra(cel);
    ablakKesz(true);
  });

  // ── meghallgatás ─────────────────────────────────────────────────────────────
  function hallgat() {
    cb.videoAll();
    hallgatja = cb.hallgato.indit(() => ({ puffer: st.zeneDal.buffer, tol: st.beall.zene.kezdS }), () => { hallgatja = false; hallgatRajz(); });
    hallgatRajz();
    if (hallgatja) fejLep();
  }

  function hallgatRajz() {
    el.hallgat.toggleAttribute('data-szol', hallgatja);
    el.hallgat.querySelector('.sz-gomb-l').textContent = hallgatja ? T.leall : T.hallgat;
    el.innen.disabled = !hallgatja;
    el.fej.hidden = !hallgatja;
  }

  function fejLep() {
    if (!hallgatja) return;
    el.fej.style.left = cb.hallgato.ido() / dalHossz() * 100 + '%';
    requestAnimationFrame(fejLep);
  }

  el.hallgat.addEventListener('click', () => { if (hallgatja) cb.hallgato.stop(); else { lezar(); hallgat(); } });
  el.innen.addEventListener('click', () => { if (hallgatja) { ablakra(cb.hallgato.ido()); ablakKesz(false); } });

  // ── gombok, csúszkák ───────────────────────────────────────────────────────────
  [el.valassz, el.csere].forEach((g) => g.addEventListener('click', valasztoNyit));
  el.torol.addEventListener('click', () => { sorszam++; el.uzenet.textContent = ''; dalra(null); });
  el.fajl.addEventListener('change', () => { if (el.fajl.files && el.fajl.files[0]) betolt(el.fajl.files[0]); });
  el.csakZene.addEventListener('click', () => beallit({ csakZene: !st.beall.zene.csakZene }));
  el.ismetles.addEventListener('click', () => beallit({ ismetles: !st.beall.zene.ismetles }));
  ['hangero', 'videoHangero'].forEach((nev) => {
    el[nev].addEventListener('input', () => huzas({ [nev]: Number(el[nev].value) }));
    el[nev].addEventListener('change', lezar);
  });
  el.eqSajat.addEventListener('input', () => huzas({ eqSajat: eqSavok.map((c) => Number(c.value)) }));
  el.eqSajat.addEventListener('change', lezar);
  el.korlat.textContent = korlattal(T.korlat);

  /** A panel egyik választójának gombja: a fő „Ki · Be”, vagy a zene hangszíne. Dal nélkül a „Be” a választót nyitja. */
  function valaszt(gomb) {
    const uj = gomb.dataset.opc;
    if (el.eq.contains(gomb)) beallit({ eq: uj });
    else if (uj === 'be' && !st.zeneDal) valasztoNyit();
    else {
      if (uj === 'ki') { sorszam++; el.uzenet.textContent = ''; }   // egy még töltődő dal ne kapcsolja vissza
      beallit({ mod: uj });
    }
  }

  // ── rajz ────────────────────────────────────────────────────────────────────
  /** Ami húzás közben is változik. */
  function rajzol() {
    const z = most();
    if (!st.zeneDal) return;
    const hossz = dalHossz(), a = zeneAblak(hossz, cb.vagottHossz(), z.kezdS), resz = T.resz.replace('{a}', mmss(a.kezd)).replace('{b}', mmss(a.veg));
    el.ablak.style.left = a.kezd / hossz * 100 + '%';
    el.ablak.style.width = a.hossz / hossz * 100 + '%';
    el.ablak.setAttribute('aria-valuemax', String(Math.floor(hossz)));
    el.ablak.setAttribute('aria-valuenow', String(Math.round(a.kezd)));
    el.ablak.setAttribute('aria-valuetext', mmss(a.kezd) + '–' + mmss(a.veg));
    el.resz.textContent = st.file ? resz : '';   // videó előtt még nincs mihez mérni: „0:00–0:00” úgy hangzana, mintha nem szólna
    ['hangero', 'videoHangero'].forEach((nev) => {
      el[nev].value = String(z[nev]);
      el[nev].setAttribute('aria-valuetext', z[nev] + '%');
      el[nev + 'Ki'].textContent = z[nev] + '%';
    });
    eqSavok.forEach((c, i) => { c.value = String(z.eqSajat[i]); });
    dbKiir(el.eqSajat, z.eqSajat);
  }

  function frissit() {
    const z = st.beall.zene, dal = st.zeneDal, hang = vanVideoHang(), nema = be() && z.csakZene && hang;
    el.ures.hidden = !!dal;
    el.dal.hidden = !dal;
    el.be.hidden = !be();
    el.nev.textContent = dal ? dal.nev : '';
    el.nev.title = el.nev.textContent;
    el.hossz.textContent = dal ? mmss(dalHossz()) : '';
    el.videoSor.hidden = el.csakZene.hidden = !hang;
    el.videoHangero.disabled = z.csakZene;
    el.csakZene.setAttribute('aria-checked', String(z.csakZene));
    el.ismetles.setAttribute('aria-checked', String(z.ismetles));
    el.ismetlesDoboz.hidden = !dal || !zeneIsmetelheto(dalHossz(), cb.vagottHossz(), z.kezdS);
    valasztoJelol(el.eq.querySelectorAll('[data-opc]'), z.eq);
    el.eqSajat.hidden = z.eq !== 'sajat';
    rajzol();
    hallgatRajz();
    ['zaj', 'eq'].forEach((id) => hatastalan(id, nema));
  }

  /** „Csak a zene” alatt a Zajszűrésnek és a Hangszínnek nincs mire hatnia: halvány, nem kapcsolható; a panel nyitható, ott áll, miért. */
  function hatastalan(id, igen) {
    const p = app.querySelector('[data-panel="' + id + '"]');
    [...app.querySelectorAll('button[data-eszk="' + id + '"]'), p.querySelector('.sz-valaszto'), ...p.querySelectorAll('[data-opc]')]
      .forEach((e) => { if (igen) e.setAttribute('aria-disabled', 'true'); else e.removeAttribute('aria-disabled'); });
    p.querySelectorAll('[data-nemul]').forEach((e) => e.toggleAttribute('inert', igen));
    p.querySelector('.sz-hatastalan').hidden = !igen;
  }

  // ── amit a többiek kérdeznek ──────────────────────────────────────────────────────
  /** A kész idő helye az idősáv tengelyén (ott a kivágott csendek is helyet foglalnak); a videó a szakasz végén is még a szakaszé. */
  function tengelyen(t, darabok, kezdetek) {
    let i = kezdetek.length - 1;
    while (i > 0 && kezdetek[i] >= t - 1e-6) i--;
    return tengelyre(st.lista[i].k, st.lista[i].start + t - kezdetek[i], darabok);
  }

  /** A zene szakaszai az idősávnak: { a, b, pontok: [{ t, ero }] } a tengely idejében; üres = nem szól zene. */
  function sav(darabok = darabLista(st.beall, st.hosszS)) {
    if (!be() || !st.lista.length) return [];
    const z = st.beall.zene, sz = zeneSzakaszok(dalHossz(), cb.vagottHossz(), z.kezdS, z.ismetles);
    const kezdetek = st.lista.map((_, i) => listaEltolas(st.lista, i));
    return sz.map((_, i) => {
      const pontok = zeneBurkolo(sz, i).map((p) => ({ t: tengelyen(p.t, darabok, kezdetek), ero: p.ero }));
      return { a: pontok[0].t, b: pontok[pontok.length - 1].t, pontok };
    });
  }

  /** Minden, ami a zenéből a kész fájlt megváltoztatja; null = nincs zene. Az ismétlés csak akkor, ha van hatása. */
  function kulcs() {
    if (!be()) return null;
    const z = st.beall.zene;
    return [st.zeneDal.nev, dalHossz(), dalId, z.kezdS, z.ismetles && zeneIsmetelheto(dalHossz(), cb.vagottHossz(), z.kezdS),
      keveresGain({ videoHangero: z.videoHangero, zeneHangero: z.hangero, csakZene: z.csakZene, vanVideoHang: vanVideoHang() }), zeneEqErtekek(z.eq, z.eqSajat)];
  }

  return {
    betolt, valaszt, frissit, lezar, sav, kulcs,
    /** Az előnézet keverőjének: [beállítás (a húzott csúszkákkal), dal, a kész videó hossza]. */
    elo: () => [Object.assign(most(), { kezdS: st.beall.zene.kezdS }), st.zeneDal, cb.vagottHossz()],
    /** A letöltésnek (a kódoló `extra.zene`-je); null = nincs zene. */
    leiras: () => zeneLeiras(st.beall.zene, st.zeneDal, cb.vagottHossz(), vanVideoHang()),
    /** Kell-e hanglánc a videóhoz. */
    hangKell: () => be() || elokeszit,
    /** Új videó: a dal, a félbehagyott húzás és a még nyíló fájl is eldobva (a beállításokat a vezérlő állítja alapra). */
    torol() {
      sorszam++;
      huz = fogas = null;
      elokeszit = false;
      st.zeneDal = null;
      el.uzenet.textContent = '';
      el.ut.setAttribute('d', '');
    }
  };
}
