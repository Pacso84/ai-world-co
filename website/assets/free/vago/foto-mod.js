// 📷 Fotó mód — a vezérlő (2026-12-25). A lapot a core/foto-oldal.js adja, a kapuőr (foto-kapu.js) nyitja meg egy képpel.
// User 12-25: „mutassa a rétegeket!”, „ki lehessen szedni a hátteret is!”. A kép a látogató gépén marad, semmi nem tárolódik.
//
// A LÁNC: megnyit → (koppintás / keresés → foto-worker.js) → beallitas() → alkalmaz() → rajzol(). Minden változás EGY lépés a
// történetben; az állapot csak azonosítókat tárol, a maszkok a `maszkok` térképben vannak. Kérés nélkül semmi nem töltődik le.
// Az előnézet ≤ 1024 képpontos, a letöltött fájl a teljes méretű (≤ 2048) képből készül, ugyanazzal az összerakóval.
import { unio, kivon, ecset, lyukTomes, foltTisztit, megtartott, alfa, maszkMeret, valaszt, elvesz, koppintas, ugyanaz, bennevan, mozgasHatar, kepFajl, gyengeEszkoz } from './foto-mag.js';
import { alapKeres, egyesit, lefedi } from './foto-kitolt.js';
import { targyLista, sorszamoz, csalad, beilleszt, orokol, retegek, visszajon } from './foto-targy.js';
import { osszerak, szinez, eltol, tagit, vanFeny, attetszo, FENY_ALAP } from './foto-rajz.js';
import { tortenetUj, tortenetLep, tortenetVissza, tortenetElore, tortenetAtir, vanVissza, vanElore } from './szerkeszto-mag.js';
import { ablakNezetLetrehoz, KERESO } from './ablak-nezet.js';
import { mentes } from './mentes.js';
import { szamol } from './szamlalo.js';
import { ebrenTart, ebrenEngedd } from './ebren.js';
import { valasztoBillentyuk, valasztoJelol } from './valaszto.js';

const $ = (id) => document.getElementById(id);
const T = JSON.parse($('fmSz').textContent);
const app = $('fmApp'), panel = $('fmPanel'), vaszon = $('fmVaszon'), jelol = $('fmJelol');
const telefon = matchMedia('(max-width: 1023px)');
const MAX = 2048, ELO = 1024, NAGY_RESZ = .08, KITOLT_MAX = 10, HUZAS_KUSZOB = 8;

const ujBeall = () => ({ reszek: [], feny: FENY_ALAP, hatter: { mod: 'ki', szin: '#ffffff', ero: 50 } });
const st = { gen: 0, file: null, bitmap: null, W: 0, H: 0, w: 0, h: 0, px: null, beall: ujBeall(), tort: null, kij: null, mod: 'uj', panel: 'reszek', sorsz: 0, hatterKep: null, uzenet: '', eredeti: false };
st.tort = tortenetUj(st.beall);
const maszkok = new Map(), alfak = new Map(), belyegek = new Map(), kitoltesek = new Map();   // maszk-azonosító → maszk / alfa / bélyegkép; kulcs → kitöltés
let kapu = null, munka = null;   // a foto-kapu.js visszahívásai; a futó munka { szoveg, szazalek }

// ── segédek ──────────────────────────────────────────────────────────────────
const tolt = (s, o) => Object.entries(o).reduce((a, [k, v]) => a.split('{' + k + '}').join(String(v)), s);
const ujMaszk = (m) => { const id = 'm' + (++st.sorsz); maszkok.set(id, m); return id; };
const resz = (id) => st.beall.reszek.find((r) => r.id === id);
const kijelolt = () => resz(st.kij);
const mozdult = (r) => !!(r.dx || r.dy);
const nev = (r) => (r.ember ? T.reszek.emberNev : r.kulcs ? T.targy[r.kulcs] + (r.sz ? ' ' + r.sz : '') : r.tema ? T.reszek.fo : tolt(T.reszek.resz, { n: r.n }));
const lathato = () => st.beall.reszek.filter((r) => !r.eltunt);
const alfaja = (id) => { if (!alfak.has(id)) alfak.set(id, alfa(maszkok.get(id), st.w, st.h)); return alfak.get(id); };
function vaszonra(px, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0); return c; }
function kepPx(kep, w, h, kitolti) {   // kitolti: a képet a méretre vágja (háttérkép), különben arányosan épp ekkora
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }), k = kitolti ? Math.max(w / kep.width, h / kep.height) : 0;
  g.imageSmoothingQuality = 'high';
  if (kitolti) g.drawImage(kep, (w - kep.width * k) / 2, (h - kep.height * k) / 2, kep.width * k, kep.height * k); else g.drawImage(kep, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}

// ── állapotsor ───────────────────────────────────────────────────────────────
function uzen(szoveg) { st.uzenet = szoveg; allapot(); }
function dolgozik(szoveg, szazalek = null) { munka = szoveg ? { szoveg, szazalek } : null; if (munka) { st.uzenet = ''; ebrenTart(); } else if (!szebbFut) ebrenEngedd(); allapot(); }
function allapot() {
  const sz = munka ? munka.szoveg + (szebbVarok.length ? szebbHalad : '') : st.halad || (szebbFut && szebbKell() ? T.allapot.szebb + szebbHalad : '') || st.uzenet || (vanVissza(st.tort) ? T.allapot.kesz : st.kij ? T.allapot.temaKesz : T.reszek.tipp);
  if ($('fmAllapot').textContent !== sz) $('fmAllapot').textContent = sz;
  $('fmSzazalek').textContent = munka && munka.szazalek !== null ? munka.szazalek + '%' : '';
  const all = !!munka || !st.file;
  ['fmLetolt', 'fmMegoszt', 'fmTema', 'fmTema2', 'fmKeres', 'fmEmber', 'fmHelyere', 'fmHatterKi', 'fmEltuntet', 'fmAthuz', 'fmSzebb'].forEach((id) => { $(id).disabled = all; });
  app.toggleAttribute('data-szepit', !!szebbFut);
  $('fmKeres').disabled = all || st.keresFut || (st.targyVolt && !szetszedheto());
}

// ── a kijelölő modell munkása ────────────────────────────────────────────────
let munkas = null, elokeszites = null, kerdesSzam = 0, betoltve = false;
const varok = new Map();
function munkasLeall(hiba) {
  if (munkas) munkas.terminate();
  munkas = null; elokeszites = null;
  varok.forEach((v) => v.nem(hiba || new Error('LEALLT')));
  varok.clear();
}
function munkasUzenet({ data }) {
  if (data.tipus === 'halad') { if (munka) dolgozik(T.allapot[data.fazis], data.szazalek); else if (st.keresFut) { st.halad = T.allapot.keres + (data.szazalek === null ? '' : ' ' + data.szazalek + '%'); allapot(); } return; }
  if (data.tipus === 'hiba') { munkasLeall(new Error(data.uzenet)); return; }
  const kulcs = data.tipus === 'kepKesz' ? 'kep' : data.id, v = varok.get(kulcs);
  varok.delete(kulcs);
  if (v) v.igen(data);
}
function kuld(kulcs, uzenet, atad) { return new Promise((igen, nem) => { varok.set(kulcs, { igen, nem }); munkas.postMessage(uzenet, atad || []); }); }
function munkasIndit() {
  if (munkas) return;
  munkas = new Worker(new URL('./foto-worker.js', import.meta.url), { type: 'module' });
  munkas.onmessage = munkasUzenet;
  munkas.onerror = (e) => munkasLeall(new Error(e.message || 'WORKER'));
}
/** A kép előkészítése (képenként egyszer), az első alkalommal a modell letöltésével. */
function elokeszit() {
  if (elokeszites) return elokeszites;
  if (gyenge) szebbLeall();   // egyszerre egy nagy modell; a szépítés a keresés után magától folytatódik
  const px = new Uint8ClampedArray(st.px);
  elokeszites = kuld('kep', { tipus: 'kep', W: st.w, H: st.h, px }, [px.buffer]).then(() => { betoltve = true; });
  return elokeszites;
}
// ── gyenge eszköz: a nagy modell előtt egyszer megkérdezi (összeomlásnál a munka elveszne) ──
const gyenge = gyengeEszkoz(navigator);
app.toggleAttribute('data-gyenge', gyenge);
let gyengeMehet = !gyenge, gyengeValasz = null;
function gyengeZar(igen) { const v = gyengeValasz; gyengeValasz = null; $('fmGyenge').hidden = true; if (igen) gyengeMehet = true; if (v) v(igen); }
function gyengeKerdez() {
  if (gyengeValasz) return Promise.resolve(false);   // már ott a kérdés
  $('fmGyenge').hidden = false;
  $('fmGyenge').querySelector('[data-valasz="nem"]').focus();
  return new Promise((r) => { gyengeValasz = r; });
}
$('fmGyenge').addEventListener('click', (e) => { const g = e.target.closest('[data-valasz]'); if (g) gyengeZar(g.dataset.valasz === 'igen'); });

/** A koppintás-modell (~2 GB) kell-e hozzá? A fő témát és az embert egy-egy kicsi modell adja, a kép előkészítése nélkül. */
const nagyModell = (tipus) => tipus === 'reszek' || tipus === 'pont';
/** Egy kérés a modellnek; null, ha közben új kép jött vagy hiba volt (a hibát kiírja). */
async function kerd(tipus, adat, csendben) {
  if (csendben) return csendesKerd(tipus, adat);
  if (munka || !st.file) return null;
  const gen = st.gen;
  if (nagyModell(tipus) && !gyengeMehet && (!await gyengeKerdez() || munka || gen !== st.gen)) return null;
  const szoveg = T.allapot[tipus === 'reszek' || tipus === 'targy' ? 'keres' : tipus];
  dolgozik(szoveg);
  let v = null, hiba = '';
  try {
    munkasIndit();
    if (nagyModell(tipus)) await elokeszit();
    if (gen !== st.gen) return null;
    dolgozik(szoveg);
    const id = 'k' + (++kerdesSzam);
    v = await kuld(id, Object.assign({ tipus, id }, adat));
  } catch (e) { if (gen !== st.gen) return null; console.warn('[foto] kijelölés:', e); hiba = T.hiba.modell; }
  if (gen !== st.gen) return null;
  dolgozik(null);
  uzen(hiba);
  felulet();
  return v;
}

/** A megnyitás utáni automatikus keresés: közben minden gomb él, a haladás csak az állapotsorban látszik, a hiba nem zavar senkit. */
async function csendesKerd(tipus, adat) {
  const gen = st.gen;
  if (st.keresFut || (nagyModell(tipus) && !gyengeMehet)) return null;
  st.keresFut = true; app.toggleAttribute('data-keres', true);
  try {
    munkasIndit();
    if (nagyModell(tipus)) await elokeszit();
    if (gen !== st.gen) return null;
    const id = 'k' + (++kerdesSzam), v = await kuld(id, Object.assign({ tipus, id }, adat));
    return gen === st.gen ? v : null;
  } catch (e) { console.warn('[foto] automatikus keresés:', e); return null; } finally { if (gen === st.gen) { st.keresFut = false; st.halad = ''; app.toggleAttribute('data-keres', false); felulet(); } }
}

// ── a beállítások és a történet ──────────────────────────────────────────────
function beallitas(uj) { csuszkaLezar(); tortenetre(tortenetLep(st.tort, Object.assign({}, st.beall, uj))); }
const reszValt = (id, uj, kikre = [id]) => beallitas({ reszek: st.beall.reszek.map((r) => (kikre.includes(r.id) ? Object.assign({}, r, uj) : r)) });
/** Mozgatás, eltüntetés: a rész a benne lévő részekkel együtt. */
const egyuttValt = (id, uj) => reszValt(id, uj, csalad(st.beall.reszek, resz(id), (m) => maszkok.get(m)));
function tortenetre(t) { st.tort = t; st.beall = t.most; alkalmaz(); }
function alkalmaz() {
  if (!kijelolt()) { st.kij = null; st.mod = 'uj'; }
  kitoltKer();
  felulet();
  rajzol();
}

/** Új rész a listába (a fő téma és a koppintott rész megmarad a háttér kivételekor). */
const ujResz = (m, n, extra) => Object.assign({ id: 'r' + (++st.sorsz), n, m: ujMaszk(m), tart: true, eltunt: false, dx: 0, dy: 0, feny: FENY_ALAP }, extra);
const kovSzam = () => st.beall.reszek.reduce((a, r) => Math.max(a, r.n), 0) + 1;

/** A megnyitáskor magától talált részek nem számítanak módosításnak: nincs mit visszavonni rajtuk. */
function lepes(magatol, fv) { if (magatol) { csuszkaLezar(); tortenetre(tortenetAtir(st.tort, (b) => Object.assign({}, b, fv(b)))); } else beallitas(fv(st.beall)); }
const temaResz = () => st.beall.reszek.find((r) => r.tema);
/** A fő téma EGÉSZE egy kijelölt részként: a kép megnyitásakor magától (nem számít módosításnak), később gombbal. */
async function tema(magatol) {
  if (temaResz()) return true;
  const v = await kerd('tema', { W: st.w, H: st.h, px: new Uint8ClampedArray(st.px) });
  if (!v) return false;
  st.temaVolt = true;
  if (!v.m) { felulet(); uzen(T.allapot.nincsTema); return false; }
  const r = ujResz(v.m, 0, { tema: true });
  st.kij = r.id;
  st.elsoBokes = !!magatol;   // magától jelölődött ki: az első bökés rá még nem kér kisebb darabot
  lepes(magatol, (b) => ({ reszek: [r].concat(b.reszek) }));
  uzen(T.allapot.temaKesz);
  return true;
}
// ami a látogató saját kijelölése vagy módosítása volt, megmarad az új találatok után
const kezelt = (r) => !!(r.sajat || r.ember || r.eltunt || mozdult(r) || vanFeny(r.feny));
/** Amit a „Szedd szét” gomb darabol: a kijelölt rész (egy darabjánál a gazdája), különben a fő téma. */
const szetszedheto = () => { const r = kijelolt(), g = r && r.darab ? resz(r.szulo) || r : r; const t = temaResz(); return g && !g.eltunt ? g : !r && t && !t.eltunt ? t : null; };
let targyBetoltve = false;
/** A képen lévő egész, megnevezett tárgyak. Ha egyet sem ismer fel (logó, rajz), rögtön a téma darabjait keresi. */
async function targyKeres(magatol) {
  if (!temaResz() && !st.temaVolt) await tema(magatol);
  const v = await kerd('targy', { W: st.w, H: st.h, px: new Uint8ClampedArray(st.px) }, magatol);
  if (!v) return;
  targyBetoltve = true; st.targyVolt = true;
  const t = temaResz(), sajat = st.beall.reszek.filter((r) => r !== t && kezelt(r));
  const k = targyLista(v.targyak, t ? maszkok.get(t.m) : null), lista = k.lista.filter((x) => !sajat.some((r) => ugyanaz(maszkok.get(r.m), x.m)));
  if (!k.temaKulcs && !lista.some((x) => x.kulcs)) { felulet(); if (!magatol || !gyenge) await szetszed(magatol); return; }
  const ujak = sorszamoz(lista, k.temaKulcs).map((x, i) => ujResz(x.m, x.kulcs ? 0 : i + 1, { kulcs: x.kulcs, sz: x.sz, tart: false }));
  const tm = k.temaMaszk && !kezelt(t) ? { m: ujMaszk(k.temaMaszk) } : null;
  lepes(magatol, (b) => { const bt = t && b.reszek.find((r) => r.id === t.id); return { reszek: (bt ? [Object.assign({}, bt, { kulcs: k.temaKulcs }, tm)] : []).concat(orokol(ujak, b.reszek, (m) => maszkok.get(m)), b.reszek.filter((r) => r !== bt && kezelt(r))) }; });
  uzen(T.allapot.reszekKesz);
}
/** Egy rész darabjai a listán alatta; ha nincs mit darabolni, a kép különálló tárgyai. */
async function szetszed(magatol) {
  const g = szetszedheto(), v = await kerd('reszek', { tema: g ? maszkok.get(g.m) : null }, magatol);
  const gm = g && resz(g.id);
  if (!v || (g && (!gm || gm.eltunt))) return;
  const regi = st.beall.reszek.filter((r) => !g || r.szulo !== g.id || kezelt(r)), van = (m) => regi.some((x) => ugyanaz(maszkok.get(x.m), m));
  const uj = v.reszek.filter((r) => !g || g.tema || r.darab).map((r) => ({ m: foltTisztit(r.m), darab: r.darab })).filter((r) => !van(r.m));
  if (!uj.length) { uzen(T.allapot.nincsResz); return; }
  const n = regi.reduce((a, r) => Math.max(a, r.n), 0), reszei = uj.map((r, i) => ujResz(r.m, n + i + 1, { darab: r.darab, szulo: g ? g.id : '', tart: false, dx: gm && r.darab ? gm.dx : 0, dy: gm && r.darab ? gm.dy : 0 }));
  lepes(magatol, (b) => { const l = orokol(reszei, b.reszek, (m) => maszkok.get(m)); return { reszek: g ? beilleszt(b.reszek, g.id, l, kezelt) : b.reszek.concat(l) }; });
  uzen(T.allapot.reszekKesz);
}
const keres = () => (st.targyVolt ? szetszed() : targyKeres());

let emberVolt = false;
/** „Ember kijelölése”: a képen lévő ember(ek) egy részként; a háttér kivételekor ő marad (a látogató saját kijelöléseivel). */
async function ember() {
  const px = new Uint8ClampedArray(st.px), v = await kerd('ember', { W: st.w, H: st.h, px });
  if (!v) return;
  emberVolt = true;
  if (!v.m) { felulet(); uzen(T.allapot.nincsEmber); return; }
  const m = foltTisztit(v.m), regi = st.beall.reszek.find((r) => !r.eltunt && !mozdult(r) && (r.ember || ugyanaz(maszkok.get(r.m), m)));
  // ami eddig is ő volt (egy korábbi találat), annak a helyére lép a pontosabb kijelölés
  const uj = regi ? Object.assign({}, regi, { m: ujMaszk(m), ember: true, tema: false, tart: true }) : ujResz(m, kovSzam(), { ember: true });
  const tobbi = st.beall.reszek.filter((r) => r !== regi).map((r) => (r.sajat || !r.tart ? r : Object.assign({}, r, { tart: false })));
  st.kij = uj.id;
  beallitas({ reszek: [uj].concat(tobbi) });
}

const benne = (r, a, b) => { const x = a - r.dx, y = b - r.dy, m = maszkok.get(r.m); return x >= 0 && y >= 0 && x < 1 && y < 1 && m.d[Math.min(m.h - 1, y * m.h | 0) * m.w + Math.min(m.w - 1, x * m.w | 0)] > 0; };
async function koppint(x, y) {
  const mod = st.mod, akt = kijelolt();
  if (mod === 'uj') {
    // a legkisebb látható rész, ami ott van; ha már az a kijelölt, egy kisebb darabját keressük
    const ott = lathato().filter((r) => benne(r, x, y)).sort((a, b) => maszkMeret(maszkok.get(a.m)).px - maszkMeret(maszkok.get(b.m)).px)[0];
    if (ott && ott !== akt) { st.kij = ott.id; st.elsoBokes = false; felulet(); rajzol(); return; }
    if (ott && st.elsoBokes) { st.elsoBokes = false; return; }
    const ax = ott ? ott.dx : 0, ay = ott ? ott.dy : 0;   // az elmozgatott részt az eredeti helyén ismeri a modell
    const v = await kerd('pont', { x: x - ax, y: y - ay });
    if (!v) return;
    const t = temaResz(), m = ott ? valaszt(v.jeloltek, maszkok.get(ott.m)) : koppintas(v.jeloltek, t && !t.eltunt && !mozdult(t) ? maszkok.get(t.m) : null, x, y);
    if (!m) { if (!ott) uzen(T.allapot.semmi); return; }
    const r = ujResz(foltTisztit(m), kovSzam(), { sajat: true, darab: !!ott, szulo: ott ? ott.id : '', dx: ax, dy: ay, tart: !ott });
    st.kij = r.id;
    beallitas({ reszek: st.beall.reszek.concat(r) });
    return;
  }
  if (mod === 'mozgat') return;
  if (!akt) { uzen(T.allapot.elobb); return; }
  // az elmozgatott részt az eredeti helyén ismeri a modell
  const v = await kerd('pont', { x: Math.max(0, Math.min(.999, x - akt.dx)), y: Math.max(0, Math.min(.999, y - akt.dy)) }), regi = resz(akt.id);
  if (!v || !regi) return;
  const alap = maszkok.get(regi.m), m = mod === 'add' ? valaszt(v.jeloltek) : elvesz(v.jeloltek, alap);
  if (!m) { uzen(T.allapot.semmi); return; }
  reszValt(regi.id, { m: ujMaszk(mod === 'add' ? lyukTomes(unio([alap, m]), .01) : kivon(alap, m)), sajat: true });
}

// ── eltüntetés: a helyét a kitöltő pótolja ───────────────────────────────────
// A gyors kitöltés mindig elkészül (saját számítás, letöltés nélkül): az elhúzott rész SOSEM pattan vissza. Mintás háttérnél (fű, deszka)
// foltos lenne, ezért ott a szebb kitöltés MAGÁTÓL elindul a háttérben, és lecseréli (user 12-30: „ez ne kérdezzük meg, legyen automatikus”).
// Közben minden gomb él; ha nem sikerül, a gyors marad, és a gomb újra kérheti. Minden új kitöltés a már KÉSZ képre épít.
const eltuntek = () => st.beall.reszek.filter((r) => r.eltunt || mozdult(r));   // ezek eredeti helyét kell kitölteni
const kitoltKulcs = () => [...new Set(eltuntek().map((r) => r.m))].sort().join('+');
let kitolto = null, kitoltFut = '';
let szebbito = null, szebbFut = '', szebbHalad = '', szebbPihen = 0, szebbVarok = [];
// adattakarékos mód, vagy a gyenge eszközön az előző próba alatt újratöltődött a lap (elfogyott a memória) → csak gombnyomásra
let szebbTilt = !!(navigator.connection || {}).saveData || !!(history.state && history.state.fmSzebb);
const szebbJel = (be) => { if (gyenge) history.replaceState(Object.assign({}, history.state, { fmSzebb: be }), ''); };
function kitoltLeall() { if (kitolto) kitolto.terminate(); kitolto = null; kitoltFut = ''; }
function szebbLeall() {
  clearTimeout(szebbPihen);
  if (szebbito) szebbito.terminate();
  if (szebbFut) szebbJel(false);
  szebbito = null; szebbFut = szebbHalad = '';
  szebbVarok.splice(0).forEach((f) => f());
}
/** A kitöltendő terület: a rész egy kicsit kövérítve, lefelé bővebben (ott van többnyire a vetett árnyék). */
function kitoltMaszk(idk) {
  const { w, h } = st, m = lyukTomes(unio(idk.map((id) => foltTisztit(maszkok.get(id)))), .05), nagy = maszkMeret(m).ter > NAGY_RESZ, M = Math.max(w, h);
  return tagit(alfa(m, w, h), w, h, Math.round(M * .014), Math.round(M * (nagy ? .012 : .04)));
}
/** A kitöltés bemenete: a legbővebb kész kép, és ami abban még nincs kitöltve. `alfa`: a teljes kitöltött terület. */
function kitoltBe(kulcs) {
  const idk = kulcs.split('+'), a = alapKeres(idk, kitoltesek);
  if (!a) { const maszk = kitoltMaszk(idk); return { px: st.px, maszk, alfa: maszk, megvan: false }; }
  const maszk = kitoltMaszk(idk.filter((x) => !a.idk.includes(x)));
  return { px: a.k.px, maszk, alfa: egyesit(a.k.alfa, maszk), megvan: lefedi(a.k.alfa, maszk) };
}
/** A helyén álló többi rész: az árnyék keresése nem nyúlhat hozzájuk. */
const vedettAlfa = () => { const l = lathato().filter((r) => !mozdult(r)); return l.length ? alfa(unio(l.map((r) => maszkok.get(r.m))), st.w, st.h) : null; };
function kitoltesbe(kulcs, k) {
  kitoltesek.delete(kulcs);
  if (kitoltesek.size >= KITOLT_MAX) kitoltesek.delete(kitoltesek.keys().next().value);
  kitoltesek.set(kulcs, k);
}
function kitoltKer() {
  const kulcs = kitoltKulcs();
  if (kitoltFut && kitoltFut !== kulcs) { kitoltLeall(); dolgozik(null); }
  if (!kulcs || kitoltFut === kulcs) return;
  if (kitoltesek.has(kulcs)) { szebbKer(); return; }
  const be = kitoltBe(kulcs);
  if (be.megvan) { kitoltesbe(kulcs, { px: be.px, alfa: be.alfa, kesz: true }); return; }
  kitoltFut = kulcs;
  dolgozik(T.allapot.kitolt);
  kitolto = new Worker(new URL('./foto-kitolt-worker.js', import.meta.url), { type: 'module' });
  const vege = (k) => { if (k) kitoltesbe(kulcs, k); kitoltLeall(); dolgozik(null); szebbKer(); felulet(); rajzol(); };
  const bukott = (e) => { console.warn('[foto] kitöltés:', e); vege(null); uzen(T.hiba.kitolt); };
  kitolto.onerror = (e) => bukott(e.message);
  kitolto.onmessage = ({ data }) => {
    if (data.tipus === 'halad') dolgozik(T.allapot[data.fazis], data.szazalek);
    else if (data.tipus === 'hiba') bukott(data.uzenet);
    else vege({ px: data.px, alfa: egyesit(be.alfa, data.maszk), kesz: data.sik });
  };
  kitolto.postMessage({ W: st.w, H: st.h, px: be.px, maszk: be.maszk, vedett: vedettAlfa() });
}
/** A mintás háttér szebb kitöltése a háttérben. Egyszerre egy fut; ha közben más is eltűnt, utána azzal folytatja. */
function szebbKer() {
  const kulcs = kitoltKulcs(), k = kitoltesek.get(kulcs);
  if (!k || k.kesz || szebbFut || szebbTilt) return;
  if (gyenge) { if (munka || st.keresFut) return; munkasLeall(); }   // két modell együtt sok memória; a következő koppintás újra előkészíti a képet
  const be = kitoltBe(kulcs);
  clearTimeout(szebbPihen);
  szebbFut = kulcs; szebbJel(true); ebrenTart();
  if (!szebbito) szebbito = new Worker(new URL('./foto-kitolt-worker.js', import.meta.url), { type: 'module' });
  const vege = (px) => {
    if (px) { kitoltesbe(kulcs, { px, alfa: be.alfa, kesz: true }); szebbFut = szebbHalad = ''; szebbJel(false); szebbPihen = setTimeout(szebbLeall, gyenge ? 5e3 : 9e4); szebbVarok.splice(0).forEach((f) => f()); } else { szebbTilt = true; szebbLeall(); }
    if (!munka) ebrenEngedd();
    kitoltKer(); felulet(); rajzol();
  };
  const bukott = (e) => { console.warn('[foto] szebb kitöltés:', e); vege(null); uzen(T.hiba.szebb); };
  szebbito.onerror = (e) => bukott(e.message);
  szebbito.onmessage = ({ data }) => {
    if (data.tipus === 'halad') { szebbHalad = data.szazalek === null ? '' : ' ' + data.szazalek + '%'; allapot(); } else if (data.tipus === 'hiba') bukott(data.uzenet); else vege(data.px);
  };
  szebbito.postMessage({ W: st.w, H: st.h, px: be.px, maszk: be.maszk, szebb: true });
  allapot();
}
/** A most látható kitöltés vár-e a szebb változatra? (visszavonás után már nem, hiába fut még) */
const szebbKell = () => { const k = kitoltesek.get(kitoltKulcs()); return !!k && !k.kesz; };
/** Mentés előtt: a most látható kitöltés szebb változatára vár. Igaz, ha várni kellett. */
async function szebbreVar() {
  let vart = false;
  for (const gen = st.gen; gen === st.gen;) {
    const k = kitoltesek.get(kitoltKulcs());
    if (!k || k.kesz) break;
    szebbKer();
    if (!szebbFut) break;
    vart = true;
    dolgozik(T.allapot.szebb);
    await new Promise((r) => szebbVarok.push(r));
    if (gen === st.gen) dolgozik(null);
  }
  return vart;
}

// ── rajzolás ─────────────────────────────────────────────────────────────────
let rejtve = [];   // a húzás alatt álló rész és a benne lévők azonosítói: a képről hiányzik, a jelölő vászon mutatja az ujj alatt
let huzott = null;   // húzás közbeni, még nem mentett beállítás (csúszka)
/** Az összerakó bemenete az előnézethez vagy a teljes mérethez. */
function kepLeiras(W, H, px, alf) {
  const b = huzott || st.beall, lat = b.reszek.filter((r) => !r.eltunt), all = lat.filter((r) => !mozdult(r)), tart = megtartott(all.filter((r) => r.tart).map((r) => maszkok.get(r.m)));
  const kivagva = (r, lyuk) => { if (!lyuk.length) return alf(r.m); const a = new Uint8ClampedArray(alf(r.m)); lyuk.forEach((id) => { const l = alf(b.reszek.find((x) => x.id === id).m); for (let i = 0; i < a.length; i++) a[i] = Math.min(a[i], 255 - l[i]); }); return a; };
  const mozgok = retegek(b.reszek, (m) => maszkok.get(m)).filter((x) => !rejtve.includes(x.id)).map((x) => [b.reszek.find((r) => r.id === x.id), x.lyuk]).map(([r, lyuk]) => ({ alfa: kivagva(r, lyuk), dx: Math.round(r.dx * W), dy: Math.round(r.dy * H), feny: r.feny, tart: r.tart }));
  // ami a képen marad: a helyben lévő megtartott részek és az elmozgatottak az ÚJ helyükön
  const ujHely = b.hatter.mod === 'ki' ? [] : mozgok.filter((r) => r.tart && (r.dx || r.dy)).map((r) => eltol(r.alfa, W, H, r.dx, r.dy));
  let marad = b.hatter.mod === 'ki' ? null : tart ? alfa(tart, W, H) : ujHely.length ? new Uint8ClampedArray(W * H) : null;
  ujHely.forEach((a) => { for (let i = 0; i < a.length; i++) if (a[i] > marad[i]) marad[i] = a[i]; });
  const k = kitoltesek.get(kitoltKulcs()), teljes = W !== st.w;
  let kitolt = k || null;
  if (k && teljes) {
    const m = { w: st.w, h: st.h, d: Float32Array.from(k.alfa, (v) => (v > 127 ? 1 : -1)) };
    kitolt = { px: kepPx(vaszonra(k.px, st.w, st.h), W, H), alfa: alfa(m, W, H) };
  }
  const hatter = Object.assign({}, b.hatter, b.hatter.mod === 'kep' && st.hatterKep ? { px: kepPx(st.hatterKep, W, H, true) } : null);
  return { px, W, H, kitolt, hatter, tart: marad, egesz: b.feny, mozgok, fenyek: all.map((r) => ({ alfa: vanFeny(r.feny) ? alf(r.m) : null, feny: r.feny })) };
}
let keret = 0;
function rajzol() { if (!keret) keret = requestAnimationFrame(() => { keret = 0; if (st.file) kirajzol(); }); }
function kirajzol() {
  const { w, h } = st, g = vaszon.getContext('2d');
  const px = st.eredeti ? st.px : osszerak(kepLeiras(w, h, st.px, alfaja));
  g.clearRect(0, 0, w, h);
  if (st.lyukas || (st.beall.hatter.mod === 'atlatszo' && !st.eredeti)) {   // kockás alap: itt átlátszó lesz a kép
    const k = Math.max(8, Math.round(w / 50));
    for (let y = 0; y < h; y += k) for (let x = 0; x < w; x += k) { g.fillStyle = (x / k + y / k) % 2 ? '#d9d5cb' : '#ffffff'; g.fillRect(x, y, k, k); }
  }
  g.drawImage(vaszonra(new Uint8ClampedArray(px), w, h), 0, 0);
  jelolRajzol();
}
/** A kijelölt rész körvonala és halvány színezése — csak a Részek és a Fény eszköznél. */
function jelolRajzol(maszk) {
  const { w, h } = st, g = jelol.getContext('2d'), r = kijelolt();
  g.clearRect(0, 0, w, h);
  if (!r || r.eltunt || st.eredeti || st.panel === 'hatter') return;
  let a = maszk ? alfa(maszk, w, h) : alfaja(r.m);
  if (mozdult(r)) a = eltol(a, w, h, Math.round(r.dx * w), Math.round(r.dy * h));
  const v = Math.max(1, Math.round(w / 420)), d = g.createImageData(w, h), o = d.data;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (a[i] < 128) continue;
    const szel = x < v || y < v || x >= w - v || y >= h - v || a[i - v] < 128 || a[i + v] < 128 || a[i - v * w] < 128 || a[i + v * w] < 128;
    const c = szel ? [255, 212, 0, 255] : [255, 212, 0, st.panel === 'reszek' ? 46 : 0];
    o.set(c, i * 4);
  }
  g.putImageData(d, 0, 0);
}
/** Egy rész kivágott képe a listához. */
function belyeg(r) {
  if (!belyegek.has(r.m)) {
    const { w, h } = st, m = maszkok.get(r.m), b = maszkMeret(m).doboz || [0, 0, m.w, m.h], a = alfaja(r.m), px = new Uint8ClampedArray(st.px);
    for (let i = 0; i < a.length; i++) px[i * 4 + 3] = a[i];
    const x = b[0] / m.w * w, y = b[1] / m.h * h, sw = (b[2] - b[0]) / m.w * w, sh = (b[3] - b[1]) / m.h * h, k = Math.min(112 / sw, 88 / sh), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k));
    c.getContext('2d').drawImage(vaszonra(px, w, h), x, y, sw, sh, 0, 0, c.width, c.height);
    belyegek.set(r.m, c.toDataURL());
  }
  return belyegek.get(r.m);
}

// ── a felület frissítése ─────────────────────────────────────────────────────
function elem(nevE, osztaly, adat, szoveg) { const e = document.createElement(nevE); if (osztaly) e.className = osztaly; Object.entries(adat || {}).forEach(([k, v]) => e.setAttribute(k, v)); if (szoveg) e.textContent = szoveg; return e; }
const kepElem = (src) => elem('img', 'fm-kep', { src, alt: '' });
let hatterBelyeg = '', mutatott = null;
function lista() {
  const fokusz = document.activeElement && document.activeElement.closest('#fmLista') ? document.activeElement.dataset.f : '';
  const gorgetve = $('fmLista').scrollLeft, sorok = st.beall.reszek.map((r) => {
    const li = elem('li', 'fm-sor', Object.assign({}, r.darab ? { 'data-darab': '' } : null, r.id === st.kij ? { 'data-kij': '' } : null, r.eltunt ? { 'data-eltunt': '' } : null));
    const g = elem('button', 'fm-nev', { type: 'button', 'data-resz': r.id, 'data-f': r.id, 'aria-pressed': String(r.id === st.kij), 'aria-label': nev(r) + (r.eltunt ? ': ' + T.reszek.rejtve : '') });
    g.append(kepElem(belyeg(r)), elem('span', '', null, nev(r)));
    li.append(g);
    return li;
  });
  // a háttér mindig külön csempe: a Háttér eszközt nyitja (kivenni a „Háttér ki” gombbal lehet — egy dolog egy helyen, user 12-30)
  const h = elem('li', 'fm-sor'), hg = elem('button', 'fm-nev', { type: 'button', 'data-hatter': 'nyit', 'data-f': 'hatter' });
  hg.append(kepElem(hatterBelyeg), elem('span', '', null, T.reszek.hatter));
  h.append(hg);
  $('fmLista').replaceChildren(...sorok, h);
  $('fmLista').scrollLeft = gorgetve;
  const kl = $('fmLista').querySelector('[data-kij]');
  if (kl && st.kij !== mutatott && telefon.matches) $('fmLista').scrollLeft += Math.min(0, kl.offsetLeft - $('fmLista').offsetLeft - $('fmLista').scrollLeft) + Math.max(0, kl.offsetLeft - $('fmLista').offsetLeft + kl.offsetWidth - $('fmLista').scrollLeft - $('fmLista').clientWidth);
  mutatott = st.kij;
  if (fokusz) { const f = $('fmLista').querySelector(`[data-f="${fokusz}"]`); if (f) f.focus({ preventScroll: true }); }
}
function felulet() {
  const b = st.beall, r = kijelolt(), n = b.reszek.length, van = n > 0;
  if (st.mod === 'mozgat' && (!r || r.eltunt)) st.mod = 'uj';   // nincs mit mozgatni: a koppintás megint kijelöl
  lista();
  app.dataset.mod = st.mod;
  app.toggleAttribute('data-kij', !!r && !r.eltunt);
  $('fmGyors').hidden = $('fmFinom').hidden = $('fmLepes2').hidden = !r;
  $('fmTema').hidden = $('fmTema2').hidden = van || st.temaVolt;
  $('fmKeres').hidden = !van && !st.temaVolt;
  valasztoJelol($('fmMod').querySelectorAll('[data-opc]'), st.mod);
  $('fmModTipp').textContent = T.reszek.modTipp[st.mod];
  $('fmEcsetSor').hidden = st.mod !== 'add' && st.mod !== 'ki';
  // mozgatásnál a kép billentyűzettel is elérhető (nyilak)
  if (st.mod === 'mozgat' && r) { jelol.tabIndex = 0; jelol.removeAttribute('aria-hidden'); } else { jelol.removeAttribute('tabindex'); jelol.setAttribute('aria-hidden', 'true'); }
  $('fmEmberMeret').hidden = emberVolt;
  if (r) {
    $('fmHelyere').hidden = !mozdult(r) || r.eltunt;
    gombra('fmEltuntet', r.eltunt ? T.gyors.visszahoz : T.gyors.eltuntet, r.eltunt);
    gombra('fmHatterKi', b.hatter.mod === 'atlatszo' ? T.gyors.hatterVissza : T.gyors.hatterKi, b.hatter.mod === 'atlatszo');
    gombra('fmAthuz', T.gyors.athuz, st.mod === 'mozgat');
    $('fmAthuz').disabled = $('fmAthuz').disabled || r.eltunt;
  }
  const k = kitoltesek.get(kitoltKulcs());
  $('fmSzebb').hidden = $('fmSzebbMeret').hidden = !k || k.kesz || !szebbTilt;   // csak ha magától nem indulhatott vagy nem sikerült
  szebbKer();
  $('fmKeres').querySelector('.sz-gomb-l').textContent = st.targyVolt ? tolt(T.reszek.szed, { x: nev(szetszedheto() || { tema: true }) }) : T.reszek.keres;
  $('fmMeret').hidden = $('fmKeres').hidden || (st.targyVolt ? betoltve : targyBetoltve);
  $('fmMeret').textContent = tolt(st.targyVolt ? T.reszek.meretSzed : T.reszek.meret, { mb: T.mb[st.targyVolt ? 'kijelolo' : 'targy'] });
  $('fmTemaMeret').hidden = $('fmTema').hidden;
  $('fmLista').parentElement.toggleAttribute('data-van', van);   // vannak részek → a lista kerül felülre, a kereső alá
  app.querySelectorAll('[data-ai]').forEach((x) => { x.hidden = !vanVissza(st.tort); });
  // háttér
  valasztoJelol($('fmHatter').querySelectorAll('[data-opc]'), b.hatter.mod);
  panel.querySelectorAll('[data-hatter]').forEach((x) => { if (x.tagName === 'DIV') x.hidden = x.dataset.hatter !== b.hatter.mod; });
  $('fmSzinek').querySelectorAll('[data-szin]').forEach((g) => g.setAttribute('aria-pressed', String(g.dataset.szin === b.hatter.szin)));
  const lat = lathato();
  $('fmMaradDoboz').hidden = !lat.length;
  const tf = document.activeElement && document.activeElement.dataset.tart;
  $('fmMarad').replaceChildren(...lat.map((x) => { const g = elem('button', '', { type: 'button', 'data-tart': x.id, 'aria-pressed': String(x.tart) }); g.append(kepElem(belyeg(x)), elem('span', '', null, nev(x))); return g; }));
  if (tf) { const g = $('fmMarad').querySelector(`[data-tart="${tf}"]`); if (g) g.focus({ preventScroll: true }); }
  $('fmNincsTart').hidden = b.hatter.mod === 'ki' || lat.some((x) => x.tart);
  // fény: a kijelölt részé, különben az egész képé
  const cel = r && !r.eltunt ? r : null, f = cel ? cel.feny : b.feny;
  $('fmFenyCel').textContent = tolt(T.feny.tipp, { x: cel ? nev(cel) : T.feny.egesz });
  $('fmEgesz').hidden = !cel;
  if (!huzott) { panel.querySelectorAll('[data-feny]').forEach((i) => csuszkara(i, f[i.dataset.feny])); csuszkara($('fmEro'), b.hatter.ero); $('fmSzin').value = b.hatter.szin; }
  // az eszközök állapota
  const all = { reszek: [van, van ? tolt(T.db, { n }) : T.nulla], hatter: [b.hatter.mod !== 'ki', T.hatter.opc[b.hatter.mod]], feny: [vanFeny(b.feny) || b.reszek.some((x) => vanFeny(x.feny)), ''] };
  all.feny[1] = all.feny[0] ? T.be : T.ki;
  app.querySelectorAll('[data-feszk]').forEach((g) => { const [be, sz] = all[g.dataset.feszk]; g.toggleAttribute('data-be', be); g.querySelector('.sz-allapot').textContent = sz; });
  $('fmVissza').disabled = !vanVissza(st.tort);
  $('fmElore').disabled = !vanElore(st.tort);
  $('fmVideohoz').hidden = !kapu.vanVideo();
  allapot();
}
function gombra(id, felirat, be) { const g = $(id); g.querySelector('.sz-gomb-l').textContent = felirat; g.title = felirat; g.setAttribute('aria-label', felirat); g.setAttribute('aria-pressed', String(!!be)); }
function csuszkara(i, v) { i.value = v; i.parentElement.querySelector('[data-ki]').textContent = v; }

// ── megnyitás ────────────────────────────────────────────────────────────────
let nyitas = 0;
/** A kapuőr hívja: egy új kép. Hibás képnél a nyitott munka megmarad. */
export async function megnyit(file, visszahivasok) {
  kapu = visszahivasok;
  let bitmap = null;
  const kerdes = ++nyitas;   // két gyors megnyitásnál a később választott kép nyer, nem a lassabban betöltődő
  try { bitmap = await createImageBitmap(file); } catch (e) { console.warn('[foto] kép:', e); }
  if (kerdes !== nyitas) { if (bitmap) bitmap.close(); return; }
  if (!bitmap || !bitmap.width) {
    if (!st.file) felulet();
    uzen(T.hiba.kep);
    return;
  }
  const gen = ++st.gen;
  munkasLeall(); kitoltLeall(); szebbLeall(); munka = null; ebrenEngedd();
  [maszkok, alfak, belyegek, kitoltesek].forEach((m) => m.clear());
  if (st.bitmap) st.bitmap.close();
  const N = Math.max(bitmap.width, bitmap.height), k = Math.min(1, MAX / N), e = Math.min(1, ELO / N);
  const meret = (x, a) => Math.max(1, Math.round(x * a));
  Object.assign(st, { file, bitmap, W: meret(bitmap.width, k), H: meret(bitmap.height, k), w: meret(bitmap.width, e), h: meret(bitmap.height, e), beall: ujBeall(), kij: null, mod: 'uj', temaVolt: false, targyVolt: false, keresFut: false, halad: '', elsoBokes: false, uzenet: k < 1 ? tolt(T.allapot.kicsinyit, { n: MAX }) : '', eredeti: false });
  st.tort = tortenetUj(st.beall);
  st.px = kepPx(bitmap, st.w, st.h); st.lyukas = attetszo(st.px);
  [vaszon, jelol].forEach((c) => { c.width = st.w; c.height = st.h; });
  const c = document.createElement('canvas'); c.width = 112; c.height = Math.max(1, Math.round(112 * st.h / st.w)); c.getContext('2d').drawImage(bitmap, 0, 0, c.width, c.height);
  hatterBelyeg = c.toDataURL('image/jpeg', .8);
  $('fmNev').textContent = $('fmNev').title = file.name;
  $('fmKerdes').hidden = true;
  gyengeZar(false);
  panelMutat('reszek', true);
  alkalmaz();
  folytat();
  szamol('foto:nyit');
  // user 12-30: „egy 5 éves is tudja kezelni”, telefonon is „legyen automatikus” → a fő téma, majd a kép összes tárgya magától megvan.
  // Csak a bekapcsolt adattakarékos mód állítja meg: ott semmi nem töltődik le kérés nélkül.
  const net = navigator.connection || {};
  if (!net.saveData) tema(true).then(() => { if (st.gen === gen) targyKeres(true); });
}
/** A videóról visszatérve a megnyitott fotó. */
export function folytat() { if (telefon.matches) app.scrollIntoView({ block: 'start' }); else ablak.belep(); }
/** Új fotó a videós felületről: a szerkesztett régit kérdés nélkül nem dobja el. */
export function kinal(file, visszahivasok) {
  kapu = visszahivasok;
  if (!st.file || !vanVissza(st.tort)) { megnyit(file, kapu); return; }
  felulet(); folytat(); ujFajl(file);
}

// ── letöltés, megosztás ──────────────────────────────────────────────────────
let mentesVart = false;
async function keszFajl() {
  csuszkaLezar();
  const gen = st.gen;
  mentesVart = await szebbreVar();
  if (gen !== st.gen) return null;
  dolgozik(T.allapot.ment);
  await new Promise((r) => setTimeout(r, 30));   // a felirat előbb kirajzolódik: a teljes méret összerakása megakasztja a lapot
  try {
    const { W, H } = st, px = osszerak(kepLeiras(W, H, kepPx(st.bitmap, W, H), (id) => alfa(maszkok.get(id), W, H))), png = attetszo(px), c = vaszonra(px, W, H), tipus = png ? 'image/png' : 'image/jpeg';
    const blob = await new Promise((r) => c.toBlob(r, tipus, .93));
    if (!blob) throw new Error('NINCS_BLOB');
    dolgozik(null);
    return new File([blob], (st.file.name.replace(/\.[^.]+$/, '') || 'photo') + '-edit' + (png ? '.png' : '.jpg'), { type: tipus });
  } catch (e) { console.warn('[foto] mentés:', e); dolgozik(null); uzen(T.hiba.ment); return null; }
}
$('fmLetolt').addEventListener('click', async () => { const f = await keszFajl(); if (f) { mentes(f, f.name); szamol('foto:kesz'); } });
$('fmMegoszt').addEventListener('click', async () => { const f = await keszFajl(); if (f) navigator.share({ files: [f] }).then(() => szamol('foto:kesz')).catch((e) => { if (mentesVart && e.name === 'NotAllowedError') uzen(T.allapot.megosztUjra); }); });   // hosszú várás után a böngésző új koppintást kér
try { $('fmMegoszt').hidden = !(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] })); } catch (e) { /* nincs megosztás */ }
$('fmInApp').hidden = !/FBAN|FBAV|FB_IAB|Instagram/.test(navigator.userAgent);

// ── koppintás és ecset a képen ───────────────────────────────────────────────
/** Az egér / ujj helye a képen (0..1); a kép a vásznon középre van illesztve. */
function hely(e) {
  const b = jelol.getBoundingClientRect(), k = Math.min(b.width / st.w, b.height / st.h);
  return [(e.clientX - b.left - (b.width - st.w * k) / 2) / (st.w * k), (e.clientY - b.top - (b.height - st.h * k) / 2) / (st.h * k)];
}
const kepen = ([x, y]) => x >= 0 && y >= 0 && x < 1 && y < 1;
/** A kijelölt rész képe a húzáshoz (a saját fényével): csak ezt toljuk, a teljes képet nem számoljuk újra minden mozdulatnál. */
function kivagott(r) {
  const px = szinez(szinez(new Uint8ClampedArray(st.px), null, st.beall.feny), null, r.feny), a = new Uint8ClampedArray(alfaja(r.m));
  // ami már nincs rajta (eltüntetett vagy külön elhúzott darab), húzás közben se látszódjon rajta
  st.beall.reszek.filter((x) => x !== r && (x.eltunt || x.dx !== r.dx || x.dy !== r.dy) && bennevan(maszkok.get(x.m), maszkok.get(r.m))).forEach((x) => { const l = alfaja(x.m); for (let i = 0; i < a.length; i++) a[i] = Math.min(a[i], 255 - l[i]); });
  for (let i = 0; i < a.length; i++) px[i * 4 + 3] = a[i];
  return vaszonra(px, st.w, st.h);
}
function mozgatas(e, v) {
  const r = resz(v.resz), p = hely(e);
  if (!r || munka) return;
  if (!v.fest) { if (Math.hypot(e.clientX - v.x, e.clientY - v.y) < (st.mod === 'mozgat' ? 4 : HUZAS_KUSZOB)) return; v.fest = true; v.kep = kivagott(r); rejtve = csalad(st.beall.reszek, r, (m) => maszkok.get(m)); rajzol(); }
  v.hova = mozgasHatar(maszkok.get(r.m), r.dx + p[0] - v.utolso[0], r.dy + p[1] - v.utolso[1]);
  const g = jelol.getContext('2d');
  g.clearRect(0, 0, st.w, st.h);
  g.drawImage(v.kep, Math.round(v.hova[0] * st.w), Math.round(v.hova[1] * st.h));
}
jelol.addEventListener('keydown', (e) => {
  const l = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], r = kijelolt();
  if (!l || st.mod !== 'mozgat' || !r || munka) return;
  e.preventDefault();
  const n = e.shiftKey ? .05 : .01, [dx, dy] = mozgasHatar(maszkok.get(r.m), r.dx + l[0] * n, r.dy + l[1] * n);
  egyuttValt(r.id, { dx, dy });
});

let vonas = null;   // { id, x, y, utolso, fest, maszk }
jelol.addEventListener('pointerdown', (e) => {
  if (!st.file || !e.isPrimary || e.button) return;
  vonas = { id: e.pointerId, x: e.clientX, y: e.clientY, utolso: hely(e), fest: false, maszk: null, resz: st.kij };
  if (st.mod === 'mozgat') {   // egy másik részt megfogva azt viszi
    const p = vonas.utolso, akt = kijelolt(), masik = !(akt && benne(akt, p[0], p[1])) && lathato().find((r) => benne(r, p[0], p[1]));
    if (masik) { st.kij = vonas.resz = masik.id; felulet(); rajzol(); }
  }
  // a kijelölt részt külön mód nélkül is el lehet húzni
  const k = kijelolt();
  vonas.huzhat = st.mod === 'mozgat' || (st.mod === 'uj' && !!k && !k.eltunt && benne(k, vonas.utolso[0], vonas.utolso[1]));
  if (st.mod !== 'uj' || vonas.huzhat) jelol.setPointerCapture(e.pointerId);
});
jelol.addEventListener('pointermove', (e) => {
  const v = vonas, r = kijelolt();
  if (v && v.id === e.pointerId && v.huzhat) { mozgatas(e, v); return; }
  if (!v || v.id !== e.pointerId || st.mod === 'uj' || !r || r.eltunt || munka) return;
  if (!v.fest && Math.hypot(e.clientX - v.x, e.clientY - v.y) < 6) return;
  v.fest = true;
  const [x0, y0] = v.utolso, p = hely(e), R = $('fmEcset').value / 200, n = Math.max(1, Math.ceil(Math.hypot(p[0] - x0, p[1] - y0) / (R / 2)));
  v.maszk = ecset(v.maszk || maszkok.get(r.m), Array.from({ length: n + 1 }, (_, i) => [x0 + (p[0] - x0) * i / n - r.dx, y0 + (p[1] - y0) * i / n - r.dy]), R, st.mod === 'add');
  v.utolso = p;
  jelolRajzol(v.maszk);
});
jelol.addEventListener('pointerup', (e) => {
  const v = vonas;
  vonas = null;
  if (!v || v.id !== e.pointerId) return;
  if (v.hova) {
    rejtve = [];
    const [dx, dy] = v.hova;
    if (resz(v.resz)) egyuttValt(v.resz, Math.hypot(dx, dy) < .004 ? { dx: 0, dy: 0 } : { dx, dy }); else rajzol();   // majdnem a helyén: pontosan a helyére
    return;
  }
  if (v.fest) { if (v.maszk && resz(v.resz)) reszValt(v.resz, { m: ujMaszk(v.maszk), sajat: true }); return; }
  const p = hely(e);
  if (Math.hypot(e.clientX - v.x, e.clientY - v.y) < 10 && kepen(p)) koppint(p[0], p[1]);
});
jelol.addEventListener('pointercancel', () => { vonas = null; rejtve = []; rajzol(); });

// ── panelek ──────────────────────────────────────────────────────────────────
function panelMutat(id, nyitva) {
  csuszkaLezar();
  st.panel = id;
  panel.dataset.lap = nyitva ? 'nyitott' : 'zart';
  panel.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
  $('fmEszkozok').querySelectorAll('[data-feszk]').forEach((g) => g.setAttribute('aria-expanded', String(g.dataset.feszk === id)));
  $('fmIkonsor').querySelectorAll('[data-feszk]').forEach((g) => g.setAttribute('aria-expanded', String(nyitva && g.dataset.feszk === id)));
  if (id !== 'reszek') st.mod = 'uj';
  if (st.file) { felulet(); rajzol(); }
}
$('fmEszkozok').addEventListener('click', (e) => { const g = e.target.closest('[data-feszk]'); if (g) panelMutat(g.dataset.feszk, true); });
$('fmIkonsor').addEventListener('click', (e) => { const g = e.target.closest('[data-feszk]'); if (g) panelMutat(g.dataset.feszk, !(panel.dataset.lap === 'nyitott' && st.panel === g.dataset.feszk)); });
valasztoBillentyuk(panel);
// telefonon a lap lehúzással is zárható, a tetejére görgetve (mint a videónál)
let lehuzas = null;
panel.addEventListener('touchstart', (e) => { lehuzas = telefon.matches && panel.scrollTop <= 0 && !e.target.closest('input') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
panel.addEventListener('touchend', (e) => {
  if (!lehuzas) return;
  const dx = Math.abs(e.changedTouches[0].clientX - lehuzas[0]), dy = e.changedTouches[0].clientY - lehuzas[1];
  if (dy > 50 && dy > dx) panelMutat(st.panel, false);
  lehuzas = null;
});

/** Eltüntetés / visszahozás; a munka alatt a gomb nem él. */
function eltuntetValt(id) { const r = resz(id); if (r && !munka) { st.kij = id; if (r.eltunt) reszValt(id, { eltunt: false, vele: '' }, visszajon(st.beall.reszek, id)); else egyuttValt(id, { eltunt: true, vele: id }); } }
async function hatterMod(mod) {
  if (mod === 'kep' && !st.hatterKep) { $('fmHatterFajl').value = ''; $('fmHatterFajl').click(); return; }
  beallitas({ hatter: Object.assign({}, st.beall.hatter, { mod }) });
  if (mod !== 'ki' && !st.beall.reszek.length) await tema(false);   // van mit megtartani? különben a kép változatlan maradna
}
/** „Háttér ki”: pontosan az marad meg, ami ki van jelölve (kijelölés nélkül a bejelöltek, végül a fő téma); újra nyomva visszajön. */
function hatterKi() {
  const r = kijelolt(), ki = st.beall.hatter.mod === 'atlatszo';
  if (ki || !r || r.eltunt) { hatterMod(ki ? 'ki' : 'atlatszo'); return; }
  beallitas({ reszek: st.beall.reszek.map((x) => (x.tart === (x === r) ? x : Object.assign({}, x, { tart: x === r }))), hatter: Object.assign({}, st.beall.hatter, { mod: 'atlatszo' }) });
}
$('fmLista').addEventListener('click', (e) => {
  const g = e.target.closest('button');
  if (!g) return;
  if (g.dataset.hatter === 'nyit') panelMutat('hatter', true);
  else { st.kij = g.dataset.resz; felulet(); rajzol(); }   // újra rábökve sem tűnnek el a gombok (user 12-30: „5 éves is tudja”)
});
$('fmMod').addEventListener('click', (e) => { const g = e.target.closest('[data-opc]'); if (g) { st.mod = g.dataset.opc; felulet(); } });
$('fmKeres').addEventListener('click', keres);
['fmTema', 'fmTema2'].forEach((id) => $(id).addEventListener('click', () => tema(false)));
$('fmEmber').addEventListener('click', ember);
$('fmHatterKi').addEventListener('click', hatterKi);
$('fmAthuz').addEventListener('click', () => { st.mod = st.mod === 'mozgat' ? 'uj' : 'mozgat'; felulet(); uzen(st.mod === 'mozgat' ? T.reszek.modTipp.mozgat : ''); });
$('fmSzebb').addEventListener('click', () => { st.uzenet = ''; szebbTilt = false; szebbKer(); felulet(); });
$('fmHelyere').addEventListener('click', () => egyuttValt(st.kij, { dx: 0, dy: 0 }));
$('fmEltuntet').addEventListener('click', () => eltuntetValt(st.kij));
$('fmTorol').addEventListener('click', () => beallitas({ reszek: st.beall.reszek.filter((r) => r.id !== st.kij) }));
$('fmHatter').addEventListener('click', (e) => { const g = e.target.closest('[data-opc]'); if (g) hatterMod(g.dataset.opc); });
$('fmMarad').addEventListener('click', (e) => { const g = e.target.closest('[data-tart]'); if (g) reszValt(g.dataset.tart, { tart: !resz(g.dataset.tart).tart }); });
$('fmSzinek').addEventListener('click', (e) => { const g = e.target.closest('[data-szin]'); if (g) beallitas({ hatter: Object.assign({}, st.beall.hatter, { szin: g.dataset.szin }) }); });
$('fmHatterKep').addEventListener('click', () => { $('fmHatterFajl').value = ''; $('fmHatterFajl').click(); });
$('fmHatterFajl').addEventListener('change', async () => {
  const f = $('fmHatterFajl').files[0];
  if (!f) return;
  try { st.hatterKep = await createImageBitmap(f); } catch (e) { uzen(T.hiba.kep); return; }
  await hatterMod('kep');
  rajzol();
});
$('fmEgesz').addEventListener('click', () => { st.kij = null; felulet(); rajzol(); });
$('fmFenyAlap').addEventListener('click', () => fenyre(FENY_ALAP, false));

// ── csúszkák: húzás közben élő kép, elengedve EGY történet-lépés ──────────────
function fenyBeall(f) { const r = kijelolt(); return r && !r.eltunt ? { reszek: st.beall.reszek.map((x) => (x === r ? Object.assign({}, x, { feny: f }) : x)) } : { feny: f }; }
function fenyre(f, huzas) { if (huzas) { huzott = Object.assign({}, st.beall, fenyBeall(f)); rajzol(); } else { huzott = null; beallitas(fenyBeall(f)); } }
function csuszkaLezar() { if (!huzott) return; const b = huzott; huzott = null; st.tort = tortenetLep(st.tort, b); st.beall = st.tort.most; }
const fenyErtek = () => Object.fromEntries(Array.from(panel.querySelectorAll('[data-feny]')).map((i) => [i.dataset.feny, Number(i.value)]));
$('fmFeny').addEventListener('input', (e) => { csuszkara(e.target, e.target.value); fenyre(fenyErtek(), true); });
$('fmFeny').addEventListener('change', () => fenyre(fenyErtek(), false));
const eroBeall = () => ({ hatter: Object.assign({}, st.beall.hatter, { ero: Number($('fmEro').value) }) });
$('fmEro').addEventListener('input', () => { csuszkara($('fmEro'), $('fmEro').value); huzott = Object.assign({}, st.beall, eroBeall()); rajzol(); });
$('fmEro').addEventListener('change', () => { huzott = null; beallitas(eroBeall()); });
$('fmEcset').addEventListener('input', () => csuszkara($('fmEcset'), $('fmEcset').value));
const szinBeall = () => ({ hatter: Object.assign({}, st.beall.hatter, { szin: $('fmSzin').value }) });
$('fmSzin').addEventListener('input', () => { huzott = Object.assign({}, st.beall, szinBeall()); rajzol(); });
$('fmSzin').addEventListener('change', () => { huzott = null; beallitas(szinBeall()); });

// ── történet, eredeti, új fájl, teljes nézet ─────────────────────────────────
$('fmVissza').addEventListener('click', () => { csuszkaLezar(); tortenetre(tortenetVissza(st.tort)); });
$('fmElore').addEventListener('click', () => { csuszkaLezar(); tortenetre(tortenetElore(st.tort)); });
const eredetit = (igen) => { if (st.eredeti !== igen) { st.eredeti = igen; rajzol(); } };
$('fmElotte').addEventListener('pointerdown', () => eredetit(true));
['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach((x) => $('fmElotte').addEventListener(x, () => eredetit(false)));
$('fmElotte').addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); eredetit(true); } });
$('fmElotte').addEventListener('keyup', () => eredetit(false));
$('fmElotte').addEventListener('contextmenu', (e) => e.preventDefault());

let fuggo = null;   // a kiválasztott új fájl, amíg a látogató a kérdésre válaszol
const nyit = (f) => { if (kepFajl(f)) megnyit(f, kapu); else { ablak.kilep(false); kapu.videoNyit(f); } };   // a videó megnyitása a fotót nem érinti: a „Vissza a fotóhoz” visszahozza
function ujFajl(f) {
  csuszkaLezar();
  gyengeZar(false);
  if (kepFajl(f) && vanVissza(st.tort)) { fuggo = f; $('fmKerdes').hidden = false; $('fmKerdes').querySelector('[data-valasz="nem"]').focus(); } else nyit(f);
}
$('fmUjFajl').addEventListener('click', () => { $('fmFajl').value = ''; $('fmFajl').click(); });
$('fmFajl').addEventListener('change', () => { if ($('fmFajl').files[0]) ujFajl($('fmFajl').files[0]); });
$('fmKerdes').addEventListener('click', (e) => {
  const g = e.target.closest('[data-valasz]'), f = fuggo;
  if (!g) return;
  $('fmKerdes').hidden = true;
  fuggo = null;
  if (g.dataset.valasz === 'igen' && f) nyit(f); else $('fmUjFajl').focus();
});
$('fmVideohoz').addEventListener('click', () => { ablak.kilep(false); kapu.vissza(); });
const fajlos = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
app.addEventListener('dragover', (e) => { if (fajlos(e)) { e.preventDefault(); app.setAttribute('data-huzas', ''); } });
app.addEventListener('dragleave', (e) => { if (!app.contains(e.relatedTarget)) app.removeAttribute('data-huzas'); });
app.addEventListener('drop', (e) => {
  if (!fajlos(e)) return;
  e.preventDefault();
  app.removeAttribute('data-huzas');
  const f = Array.from(e.dataTransfer.files).find((x) => kepFajl(x) || x.type.startsWith('video/'));
  if (f) ujFajl(f); else uzen(T.hiba.kep);
});

const ablak = ablakNezetLetrehoz({ app, ki: $('fmTeljesKi'), be: $('fmTeljesBe'), htmlJel: 'data-fm-teljes', lehet: () => !!st.file });
let keresoben = false;   // a nyitott kereső Esc-je a keresőé (ld. teljes-nezet.js)
document.addEventListener('keydown', () => { const k = $(KERESO); keresoben = !!k && !k.hidden; }, true);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || app.hidden || keresoben) return;
  if (gyengeValasz) gyengeZar(false); else if (!$('fmKerdes').hidden) $('fmKerdes').querySelector('[data-valasz="nem"]').click(); else ablak.kilep();
});
addEventListener('beforeunload', (e) => { if (vanVissza(st.tort)) { e.preventDefault(); e.returnValue = ''; } });
