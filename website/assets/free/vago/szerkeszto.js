// 🪟 Szerkesztőablak — az új /video-cutter lap vezérlője (2026-12-19, Task 6).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható („úgy működjön, mint egy
// videószerkesztő ablak”) → fájl behúzása után minden magától fut: az előnézet azonnal látszik, a csendek az idősávon
// csíkosak, a kész MP4 a háttérben készül; ↶ ↷, „nézd az eredetit”, egy Letöltés gomb.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (5.1–5.3, 6.1)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 6)
// A lapot a core/szerkeszto-oldal.js adja (SZERKESZTO_BE kapcsoló), a régi lap vezérlője (vago.js) érintetlen.
//
// A videó a látogató gépén marad, SEMMI nem tárolódik. Kérés nélkül semmi nem töltődik le: alapból csak a csendvágás BE.
//
// A LÁNC: fajlBetolt → elemez (hangKinyer) → alkalmaz → renderKer → renderMenet. Minden beállítás a `beallitas()`-on át
// megy: az EGY történet-lépés, utána `alkalmaz()` számol újra mindent. Ha egy aszinkron munka közben új fájl jött, a
// `st.gen` (elemzés), ill. a `render.kor` (renderelés) már más → az eredmény eldobva.
//
// KAMPÓK: felirat.kell() (felirat.js) / zajKell() (hangpanel.js) · munkaIndit / munkaHalad / munkaVege (háttérmunka az állapotsoron, a
// Letöltés gombon és a képernyő-záron) · figyelmeztet(kulcs, szöveg) · renderExtra() (a kódoló bővíthető paraméterei).
import { hangKinyer, MINTA_HZ } from './hang.js';
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import { rmsAblakok, csendek, korlatEllenor } from './mag.js';
import {
  tortenetUj, tortenetLep, tortenetVissza, tortenetElore, tortenetAtir, vanVissza, vanElore, hullam, letoltesGomb, eqErtekek
} from './szerkeszto-mag.js';
import { darabLista, darabIgazit, lejatszasiLista, listaHossz, kockaRacs } from './szerkeszto-idovonal.js';
import { renderel } from './kodolo.js';
import { mentes } from './mentes.js';
import { ebrenTart, ebrenEngedd } from './ebren.js';
import { idosavLetrehoz } from './idosav.js';
import { darabokLetrehoz } from './darabok.js';
import { belyegLetrehoz } from './belyegkep.js';
import { elonezetLetrehoz } from './elonezet.js';
import { feliratLetrehoz } from './felirat.js';
import { hangpanelLetrehoz } from './hangpanel.js';
import { hallgatoLetrehoz } from './hallgato.js';
import { zenePanelLetrehoz } from './zene-panel.js';
import { teljesNezetLetrehoz } from './teljes-nezet.js';
import { valasztoBillentyuk, valasztoJelol } from './valaszto.js';

const $ = (id) => document.getElementById(id);
const S = JSON.parse($('szSz').textContent);   // a lap szövegei (nyelvenként az oldal adja): S.szerk, S.vago, S.lp
const ABLAK_S = 0.02;
const HULLAM_OSZLOP = 400;
const RENDER_KESES_MS = 900;        // ennyi nyugalom után indul a renderelés (gyors egymás utáni kapcsolgatásnál csak az utolsóra)
const LEHUZAS_PX = 50;
const NINCS_SZO = [];                // ugyanaz az üres lista: az idősáv ebből tudja, hogy nem változott

const el = {
  app: $('szApp'), fajl: $('szFajl'), valassz: $('szValassz'), huzd: $('szHuzd'), ujFajl: $('szUjFajl'), kerdes: $('szUjFajlKerdes'), nev: $('szNev'),
  letolt: $('szLetolt'), megoszt: $('szMegoszt'), inApp: $('szInAppLetolt'), sugo: $('szSugo'), sugoPanel: $('szSugoPanel'), rav: $('szRav'),
  vaszon: $('szVaszon'), vissza: $('szVissza'), elore: $('szElore'), elotte: $('szElotte'), play: $('szPlay'), ido: $('szIdo'),
  allapot: $('szAllapot'), szazalek: $('szSzazalek'), allapotSav: $('szAllapotSav'), idosav: $('szIdosav'), eszkozok: $('szEszkozok'), ikonsor: $('szIkonsor'), panel: $('szPanel'),
  teljesKi: $('szTeljesKi'), teljesBe: $('szTeljesBe'), teljesKep: $('szTeljesKep')
};
const allapotsor = el.allapot.closest('.sz-allapotsor');
const letoltFelirat = el.letolt.querySelector('.sz-gomb-l');
const csendInfo = el.panel.querySelector('[data-info="csend"]');
const telefon = matchMedia('(max-width: 1023px)');   // ugyanaz a töréspont, mint a lap CSS-ében

/** A {p}, {n}… helyőrzők kitöltése — nyersen sosem látszhatnak. */
const tolt = (szoveg, ertekek) => Object.entries(ertekek).reduce((s, [k, v]) => s.split('{' + k + '}').join(String(v)), szoveg);

// ── állapot ──────────────────────────────────────────────────────────────────
/** A kezdő beállítások (= az ESZKOZOK alapértékei): CSAK a csendvágás BE. `darabok`: null, amíg nem vágtak (szerkeszto-idovonal.js). */
function ujBeall() {
  return { csend: 'kozepes', felirat: 'ki', stilus: 'klasszikus', hely: 'lent', nyelv: S.vago.nyelvAlap, javitas: {}, zaj: 'ki', eq: 'ki', eqSajat: [0, 0, 0, 0, 0], visszavont: [], darabok: null,
    zene: { mod: 'ki', kezdS: 0, hangero: 40, videoHangero: 100, csakZene: false, ismetles: false, eq: 'ki', eqSajat: [0, 0, 0, 0, 0] } };
}

const st = {
  gen: 0,                 // minden új fájlnál nő: a régi aszinkron lépések ebből tudják, hogy lejártak
  file: null, hosszS: 0,
  elemzes: '',            // a hang elemzése: '' (nincs fájl) | 'fut' | 'kesz' | 'hiba'
  pcm16: null, rms: null, hullam: [],
  cs: [], lista: [],      // a csendek a mostani erősséggel; a lejátszási lista: { start, end, k } sorban (mp, eredeti idő; k = a darab indexe)
  szavak: null, sorok: [],   // a felismert, javított szavak (eredeti idő; null = nincs); a képre kerülő sorok
  tiszta: null,           // a zajszűrt hang { pcm, sampleRate }: a FÁJLHOZ tartozik, Ki → Be nem számol újra
  zeneDal: null,          // a dal { nev, buffer, hullam }: a fájlhoz tartozik, a történetben csak a beállításai vannak
  varni: false,           // a felirat / a zajszűrés még dolgozik: a régi beállítással készült fájl sem tölthető le
  figy: {},               // figyelmeztetések kulcs szerint (figyelmeztet)
  beall: ujBeall(), tort: null
};
st.tort = tortenetUj(st.beall);

// kor: minden új kérésnél / leállításnál nő; sor: az egymás után futó renderelések lánca; kesz: { kulcs, blob, fajl, eqHiba }
const render = { kor: 0, idozito: 0, sor: Promise.resolve(), ctrl: null, kulcs: '', fuggo: false, szazalek: 0, kesz: null, hiba: false };

/** A félbehagyott szerkesztés (nyitott felirat-mező, húzott csúszka) mentése, külön lépésként. MINDEN művelet ezzel kezd. */
function lezar() { felirat.lezar(); hang.lezar(); zene.lezar(); }

/** A beállítások EGYETLEN írási útja: egy hívás = egy lépés a történetben. Fájl nélkül nincs mit visszavonni. */
function beallitas(uj) {
  lezar();
  const b = Object.assign({}, st.beall, uj);
  // a visszatett csíkok sorszáma csak az adott erősség csend-listájára igaz
  if (b.csend !== st.beall.csend && !uj.visszavont) {
    b.visszavont = [];
    b.darabok = b.darabok && b.darabok.map((d) => Object.assign({}, d, { visszavont: [] }));
  }
  tortenetre(st.file ? tortenetLep(st.tort, b) : tortenetUj(b));
}

/** A TELJES történet átírása (nem új lépés): ami megszűnt (hibás szűrés, lecserélt dal), azt a ↶ ↷ sem hozza vissza. */
function atir(fv) {
  st.tort = tortenetAtir(st.tort, (b) => Object.assign({}, b, fv(b)));
  st.beall = st.tort.most;
  alkalmaz();
}

function tortenetre(t) {
  const csakVagtak = t !== st.tort && Object.keys(t.most).every((k) => k === 'darabok' || t.most[k] === st.beall[k]);
  if (t !== st.tort) {
    st.tort = t;
    st.beall = t.most;
    st.figy.fajl = st.figy.zaj = '';    // a „nem videó” és a „nem sikerült a zajszűrés” jelzés a következő lépésnél okafogyott
    alkalmaz();
  }
  if (!(csakVagtak && st.elemzes === 'hiba')) ujraProba();   // elemzési hibánál a vágás ne indítsa újra az elemzést: közben a csík tiltva lenne
}

/** „Próbáld újra”: hiba után a Letöltés gomb vagy bármelyik opció (az is, ami már be van állítva) újraindítja, ami elakadt. */
function ujraProba() {
  if (st.elemzes === 'hiba') { elemzesIndit(); vago.frissit(); idosavFrissit(); }
  else if (felirat.elbukott()) { felirat.ujra(); alkalmaz(); }
  else if (render.hiba) { renderKer(); allapotFrissit(); }
}

/** A beállításokból mindent újraszámol: vágások, felület, háttérmunkák, renderelés. */
function alkalmaz() {
  const b = st.beall;
  st.cs = st.rms && b.csend !== 'ki' ? csendek(st.rms, ABLAK_S, b.csend) : [];
  st.lista = lejatszas();
  st.szavak = felirat.szavak();
  st.sorok = b.felirat === 'beegetve' ? felirat.sorok() : [];
  feluletFrissit();
  elonezet.poziciora();
  elonezet.hangIgazit();
  // mindkét kampó lefut; amíg bármelyik dolgozik, a renderelés vár (a munka végén újra alkalmaz() jön). Egyszerre EGY nehéz munka fut:
  // ha mindkettő kell, a rövidebb zajszűrés az első; a már futó felismerést viszont nem szakítja meg
  st.varni = [felirat.kell(hang.zajHianyzik()), zajKell()].includes(true);
  st.figy.felirat = felirat.uzenet();
  if (st.varni) renderLeallit(); else renderKer();
  allapotFrissit();
}

/** Ha a Zajszűrés be van kapcsolva és még nincs st.tiszta, elindítja a szűrést. true = dolgozik vagy sorra vár, a renderelés várjon. */
function zajKell() {
  return hang.kell(felirat.dolgozik());
}

function darabok() { return darabLista(st.beall, st.hosszS); }
/** Amit sorban le kell játszani és kódolni: a darabok a csendek nélkül. Soha nem üres: ha minden csend, a teljes darabok maradnak. */
function lejatszas() {
  const l = lejatszasiLista(darabok(), st.cs);
  return l.length ? l : darabok().map((d, k) => ({ start: d.start, end: d.end, k }));
}

function vagottHossz() { return listaHossz(st.lista); }

// ── a felület frissítése ───────────────────────────────────────────────────────
const allas = (id) => (id === 'zene' ? st.beall.zene.mod : st.beall[id]);
function feluletFrissit() {
  document.querySelectorAll('button[data-eszk]').forEach((g) => {
    const id = g.dataset.eszk, all = allas(id);
    g.toggleAttribute('data-be', all !== 'ki');
    g.querySelector('.sz-allapot').textContent = S.szerk.eszk[id].opc[all];
  });
  el.panel.querySelectorAll('[data-panel]').forEach((p) => valasztoJelol(p.querySelector('.sz-valaszto').querySelectorAll('[data-opc]'), allas(p.dataset.panel)));
  csendInfo.textContent = vago.csendInfo();
  el.vissza.disabled = !vanVissza(st.tort);
  el.elore.disabled = !vanElore(st.tort);
  vago.frissit();
  idosavFrissit();
  felirat.frissit();
  hang.frissit();
  zene.frissit();
  elonezet.idoKiir(0);
}

function idosavFrissit() {
  const d = darabok();
  idosav.frissit({ hosszS: st.hosszS, darabok: d, kijelolt: vago.kijelolt(), huzhato: vago.szabad(), cs: st.cs, hullam: st.hullam,
    szavak: st.szavak || NINCS_SZO, mobil: telefon.matches, kepek: belyeg.kepek(d, idosav.szel(d)), zene: zene.sav(d) });
}

// ── háttérmunkák, állapotsor, letöltés gomb ────────────────────────────────────────
// Név → { szoveg, szazalek (null = nem mérhető), leallit }; a 'felirat' és a 'zaj' a Letöltés gombon is „Várj…”-t jelent.
const munka = new Map();
function munkaIndit(nev, szoveg, leallit) { munka.set(nev, { szoveg, szazalek: null, leallit }); allapotFrissit(); }
function munkaHalad(nev, szazalek, szoveg) {
  const m = munka.get(nev);
  if (!m) return;
  m.szazalek = szazalek;
  if (szoveg) m.szoveg = szoveg;
  allapotFrissit();
}
function munkaVege(nev) { munka.delete(nev); allapotFrissit(); }

/** Figyelmeztetés az állapotsorba (kulcsonként egy; üres szöveg = törlés). Amíg van, az látszik a munka neve helyett. */
function figyelmeztet(kulcs, szoveg) { st.figy[kulcs] = szoveg; allapotFrissit(); }

function allapotFrissit() {
  st.figy.eq = letoltheto() ? render.kesz.eqHiba : '';   // a kész fájlból kimaradt a hangszín: amíg ez a fájl tölthető le, látszik
  let fut = null;
  if (vizsgal) fut = { szoveg: S.vago.fazis.hang, szazalek: null };
  else if (munka.size) fut = munka.values().next().value;
  else if (render.fuggo) fut = { szoveg: S.vago.fazis.render, szazalek: render.szazalek };
  // az új fájl vizsgálata és hibája elsőbb a nyitott videó régi jelzéseinél (azok a következő lépésnél visszajönnek)
  let szoveg = vizsgal || st.figy.fajl ? st.figy.fajl : Object.entries(st.figy)
    .filter(([k, x]) => x && !(k === 'eloHang' && st.figy.eq)).map((x) => x[1]).join(' ');   // ha a fájlból is kimaradt a hangszín, azt nem ígérjük
  const halad = !szoveg && fut;
  if (halad) szoveg = fut.szoveg;
  if (!szoveg && st.file) szoveg = letoltheto() ? S.szerk.allapotKesz : S.szerk.mitKersz;
  if (el.allapot.textContent !== szoveg) el.allapot.textContent = szoveg;   // élő szöveg: csak a változást olvassák fel
  el.szazalek.textContent = halad && fut.szazalek !== null ? fut.szazalek + '%' : '';
  allapotsor.toggleAttribute('data-uzenet', szoveg !== '');   // üres állapotban csak üzenettel látszik (nincs magányos pont)
  const szaz = fut && fut.szazalek !== null ? fut.szazalek : null;
  el.allapotSav.hidden = szaz === null;
  el.allapotSav.setAttribute('aria-valuenow', String(szaz || 0));
  el.allapotSav.firstElementChild.style.width = (szaz || 0) + '%';
  letoltesFrissit();
  if (fut) ebrenTart(); else ebrenEngedd();
}

function letoltesFrissit() {
  const szaz = (nev) => (munka.has(nev) ? munka.get(nev).szazalek || 0 : null);
  // „Csak .srt” módban a felismerés nem tartja fel az MP4-et (kivéve, ha a zajszűrés épp rá vár)
  const g = letoltesGomb({ felismeres: st.beall.felirat === 'beegetve' || st.varni ? szaz('felirat') : null, zaj: szaz('zaj'), render: render.fuggo ? render.szazalek : null, kesz: letoltheto() });
  const ujra = st.elemzes === 'hiba' || render.hiba || feliratHianyzik();   // hiba után a gomb az újrapróba
  const all = !st.file || ujra;                         // nincs mi készüljön → nem „Készül… 0%”
  let gombSzoveg = S.szerk.letolt;
  if (!all && g.kulcs === 'var') gombSzoveg = tolt(S.szerk.varj, { p: g.szazalek });
  if (!all && g.kulcs === 'keszul') gombSzoveg = tolt(S.szerk.keszul, { p: g.szazalek });
  letoltFelirat.textContent = gombSzoveg;
  el.letolt.disabled = g.kulcs !== 'kesz' && !ujra;
  el.megoszt.hidden = g.kulcs !== 'kesz' || !(navigator.canShare && navigator.canShare({ files: [render.kesz.fajl] }));
}

// ── fájl: ellenőrzés, betöltés, hangelemzés ────────────────────────────────────────
/** A hossz, és hogy a böngésző dekódolni tudja-e a kép- (és ha van, a hang-) sávot — mielőtt bármi nehéz indulna. */
async function fajlVizsgal(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error('NINCS_VIDEO');
    const hossz = await input.computeDuration();
    const hang = await input.getPrimaryAudioTrack();
    return { hossz, dekodolhato: (await video.canDecode()) && (!hang || await hang.canDecode()) };
  } finally {
    try { if (typeof input.dispose === 'function') input.dispose(); } catch (e) { /* nem kritikus */ }
  }
}

/** A fájl hibája szövegként; üres = rendben (ilyenkor `hossz` a videó hossza). */
async function fajlHiba(file) {
  if (!korlatEllenor(0, file.size).ok) return { hiba: S.vago.hibak.nagy };
  let v;
  try { v = await fajlVizsgal(file); } catch (e) { return { hiba: S.vago.hibak.nemVideo }; }
  if (!(v.hossz > 0)) return { hiba: S.vago.hibak.nemVideo };
  if (!korlatEllenor(v.hossz, file.size).ok) return { hiba: S.vago.hibak.hosszu };
  if (!v.dekodolhato) return { hiba: S.vago.hibak.kodek };   // pl. HEVC hardveres dekóder nélkül
  return { hiba: '', hossz: v.hossz };
}

let valasztas = 0;     // a legutóbbi fájlválasztás sorszáma: több gyors választásból a legutolsó győz
let vizsgal = false;   // épp egy új fájlt vizsgálunk (a nyitott videó addig érintetlen)

/** Minden a kezdő állapotba: futó munkák leállítva, a régi videó minden nyoma felszabadítva. */
function reset(beall = ujBeall()) {
  st.gen++;
  valasztas++;
  vizsgal = false;
  munka.forEach((m) => { if (m.leallit) m.leallit(); });
  munka.clear();
  felirat.torol();
  hang.torol();
  hallgato.stop();
  if (st.file) zene.torol();   // az első videó előtt választott zene megmarad (mint a többi beállítás)
  renderLeallit();
  render.kesz = null;
  elonezet.leallit();
  belyeg.torol();
  vago.uj();
  Object.assign(st, { file: null, hosszS: 0, elemzes: '', pcm16: null, rms: null, hullam: [], tiszta: null, figy: {}, beall, tort: tortenetUj(beall) });
  el.app.dataset.allapot = 'ures';
  el.nev.textContent = '';
  el.kerdes.hidden = true;
  el.rav.hidden = true;
  fuggoFajl = null;
  alkalmaz();
}

let ravZarva = false;   // a rávezető sáv az első videótól a bezárásáig látszik (nem tárolódik)
async function fajlBetolt(file) {
  const ez = ++valasztas;
  vizsgal = true;
  figyelmeztet('fajl', '');
  const v = await fajlHiba(file);
  if (ez !== valasztas) return;             // közben másik fájlt választott
  vizsgal = false;
  if (v.hiba) { figyelmeztet('fajl', v.hiba); return; }   // a nyitott videó és a szerkesztés megmarad
  reset(st.file ? ujBeall() : st.beall);    // amit a látogató fájl ELŐTT állított be, az megmarad
  Object.assign(st, { file, hosszS: v.hossz });
  el.app.dataset.allapot = 'kesz';
  el.nev.textContent = file.name;
  el.nev.title = file.name;
  el.rav.hidden = ravZarva;
  elonezet.keszit(file);
  belyeg.keszit(file);
  elemzesIndit();
  alkalmaz();
  if (telefon.matches) el.app.scrollIntoView({ block: 'start' });
  else teljes.belep();   // asztalon a videó az egész ablakot kapja (teljes-nezet.js; a ✕ / Esc / Vissza a lapra visz)
}

function elemzesIndit() {
  st.elemzes = 'fut';
  st.figy.hang = '';
  munkaIndit('hang', S.vago.fazis.hang);
  elemez(st.file, st.gen);
}

/** A videó pontosított hossza: a már elvágott darabok vége is igazodik, a TELJES történetben (nem új lépés) → a ↶ ↷ sem hoz vissza régi véget. */
function hosszIgazit(hosszS) {
  const regi = st.hosszS;
  st.tort = tortenetAtir(st.tort, (b) => Object.assign({}, b, { darabok: darabIgazit(b.darabok, regi, hosszS) }));
  Object.assign(st, { hosszS, beall: st.tort.most });
}

async function elemez(file, gen) {
  let h = null;
  try { h = await hangKinyer(file); } catch (e) { console.warn('[szerkeszto] hang:', e); }
  if (gen !== st.gen) return;
  if (h) {
    if (h.hosszS) hosszIgazit(h.hosszS);
    st.pcm16 = h.pcm;
    if (h.pcm.length) {
      st.rms = rmsAblakok(h.pcm, MINTA_HZ, ABLAK_S);
      st.hullam = hullam(h.pcm, HULLAM_OSZLOP);
    } else st.figy.hang = S.vago.hibak.nincsHang;
  } else st.figy.hang = S.vago.hibak.hiba;
  st.elemzes = h ? 'kesz' : 'hiba';
  munka.delete('hang');
  alkalmaz();
}

// ── az előnézet (elonezet.js): a `st`-t csak olvassa ─────────────────────────────────────
const elonezet = elonezetLetrehoz(el, S, st, {
  fej(k, forras) { idosav.fej(k, forras); vago.gombok(); }, vagottHossz, hiba: () => figyelmeztet('elonezet', S.vago.hibak.nincsElonezet),
  indul: () => hallgato.stop(), zene: () => zene.elo(), eq: () => eqDb(hang.huzott() || st.beall.eqSajat), tiszta: kimenetiHang,
  hangKell: () => st.beall.zaj !== 'ki' || st.beall.eq !== 'ki' || zene.hangKell(),
  hangElter: (igen) => figyelmeztet('eloHang', igen ? S.szerk.eloHang : '')
});

// ── a darabok (darabok.js: ✂ ⧉ 🗑 ◀ ▶, kijelölés; belyegkep.js: a képek rajtuk); a húzás az idősávon ──────────────────
const vago = darabokLetrehoz({ vag: $('szVag'), duplaz: $('szDuplaz'), torol: $('szTorol'), balra: $('szBalra'), jobbra: $('szJobbra'), tipp: $('szCsikTipp'), keszHossz: $('szKeszHossz'), csendTipp: $('szCsendTipp') },
  S, st, { beallitas, frissit: idosavFrissit, hely: () => elonezet.hely(), vagottHossz, mobil: () => telefon.matches, lattat: (k, fokusz) => idosav.lattat(k, fokusz) });
const belyeg = belyegLetrehoz(idosavFrissit);

// ── a felirat (felirat.js): a felismerő worker és a mondatlista ott él; a javítás is történet-lépés ──────────
const felirat = feliratLetrehoz(
  { meret: $('szMeret'), fulek: el.panel.querySelector('.sz-fulek'), mondatok: $('szMondatok'), stilus: $('szStilus'), hely: $('szHely'), nyelv: $('szNyelv'), srt: $('szSrt') },
  S, st, { beallitas, munkaIndit, munkaHalad, munkaVege, kesz: alkalmaz, nev: alapNev });

// ── a hang (hangpanel.js): zajszűrés, meghallgatás, a Hangszín csúszkái; a zene (zene-panel.js) ────────────────────
const hallgato = hallgatoLetrehoz((igen) => figyelmeztet('hallgat', igen ? S.szerk.eszk.zaj.hallgatHiba : ''));
const hang = hangpanelLetrehoz({ eredeti: $('szZajEredeti'), szurt: $('szZajSzurt'), sajat: $('szEqSajat') }, S, st, {
  beallitas, munkaIndit, munkaHalad, munkaVege, zajHiba, hallgato,
  zajKesz(tiszta) { st.tiszta = tiszta; alkalmaz(); },
  csuszik: elonezet.hangIgazit, fej: elonezet.most, videoAll: elonezet.megall
});
const zene = zenePanelLetrehoz(el.app, S, st, { beallitas, atir, hallgato, csuszik: elonezet.hangIgazit, videoAll: elonezet.megall, vagottHossz });
/** A zajszűrés elbukott: a Zaj „Ki”-re áll. */
function zajHiba() {
  st.figy.zaj = S.vago.hibak.tisztitHiba;
  atir(() => ({ zaj: 'ki' }));
}
/** A beleégetendő felirat elbukott: ilyenkor a Letöltés az újrapróba, nem a felirat nélküli videó. */
function feliratHianyzik() { return st.beall.felirat === 'beegetve' && felirat.elbukott(); }

// ── a kész videó: a háttérben készül, minden változás után újra ──────────────────────────
/** Minden, ami a kész fájlt megváltoztatja — a Letöltés CSAK az ezzel egyező fájlra aktív. */
function renderKulcs() {
  const b = st.beall;
  // a felirat kinézete csak akkor számít, ha van mit a képre írni — különben fölöslegesen kódolna újra
  const sorok = st.sorok.map((s) => [s.start, s.end, s.szavak.map((x) => [x.w, x.start, x.end])]);
  const tiszta = !!kimenetiHang();
  return JSON.stringify([st.lista.map((x) => [x.start, x.end]), sorok.length ? [sorok, b.stilus, b.hely] : null, eqDb(b.eqSajat), tiszta, zene.kulcs()]);
}

/** A hangszín dB-értékei a megadott „Saját” csúszkákkal; null = változatlan hang (a csupa 0 dB is, ezért nem kódol újra). */
function eqDb(sajat) {
  const e = eqErtekek(st.beall.eq, sajat);
  return e && e.some(Boolean) ? e : null;
}

/** A szűrt hang, ha a Zajszűrés be van kapcsolva és elkészült; null = az eredeti hang. */
function kimenetiHang() { return st.beall.zaj === 'be' ? st.tiszta : null; }

/** A kódoló bővíthető paraméterei. eqHiba('hiba'): a hangszín kimaradt a fájlból. racs: a kész videó kockái (szerkeszto-idovonal.js). */
function renderExtra(eqHiba) {
  const lista = st.lista;
  return { hely: st.beall.hely, eq: eqDb(st.beall.eqSajat), eqHiba, racs: (fps) => kockaRacs(lista, fps) };
}

function keszFriss() { return !!render.kesz && render.kesz.kulcs === renderKulcs(); }
/** A kész fájl a mostani beállításokkal készült, ÉS semmi nincs folyamatban, ami megváltoztatná. */
function letoltheto() { return !st.varni && !feliratHianyzik() && keszFriss(); }

function renderLeallit() {
  render.kor++;
  clearTimeout(render.idozito);
  if (render.ctrl) render.ctrl.abort();
  Object.assign(render, { ctrl: null, kulcs: '', fuggo: false, szazalek: 0, hiba: false });
  st.figy.render = '';   // egy korábbi hiba az új kérésnél (és a Task 7–8 munkái alatt) már nem érvényes
}

function renderKer() {
  const kulcs = renderKulcs();
  if (render.fuggo && render.kulcs === kulcs) return;   // pont ez készül már
  renderLeallit();                                     // a futó, elavult renderelés leáll
  if (st.elemzes !== 'kesz' || keszFriss()) return;
  Object.assign(render, { fuggo: true, kulcs });
  const kor = render.kor;
  // a leállított renderelés még kiléphet → láncban, egyszerre egy fut (telefonon kettő nem férne a memóriába)
  render.idozito = setTimeout(() => { render.sor = render.sor.then(() => renderMenet(kor)).catch(lancHiba); }, RENDER_KESES_MS);
}

/** Egy váratlan kivétel ne szakítsa meg a láncot — különben soha többé nem indulna renderelés. */
function lancHiba(e) { console.warn('[szerkeszto] renderelés-lánc:', e); }

async function renderMenet(kor) {
  if (kor !== render.kor) return;
  const ctrl = new AbortController(), kulcs = render.kulcs;
  render.ctrl = ctrl;
  render.kesz = null;   // az elavult kész videót a renderelés ELŐTT eldobjuk (memória)
  let eqHiba = '';      // a fájllal együtt tároljuk: az elavult kódolás jelzése így nem ragad át
  try {
    const blob = await renderel(st.file, st.lista, st.sorok, st.beall.stilus, (x) => {
      const szaz = Math.min(99, Math.floor(x * 100));
      if (kor !== render.kor || szaz === render.szazalek) return;
      render.szazalek = szaz;
      allapotFrissit();
    }, ctrl.signal, kimenetiHang(), renderExtra(() => { eqHiba = S.szerk.eszk.eq.hibaHiba; }));
    if (kor !== render.kor) return;   // közben más beállítás vagy új fájl jött: ez az eredmény már nem kell
    render.kesz = { kulcs, blob, eqHiba, fajl: new File([blob], letoltesNev(), { type: 'video/mp4' }) };
  } catch (e) {
    if (kor !== render.kor) return;
    console.warn('[szerkeszto] renderelés:', e);
    render.hiba = true;
    st.figy.render = S.vago.hibak.hiba;
  }
  Object.assign(render, { ctrl: null, kulcs: '', fuggo: false, szazalek: 0 });
  allapotFrissit();
}

// ── letöltés, megosztás ─────────────────────────────────────────────────────────
function alapNev() { return st.file.name.replace(/\.[^.]+$/, '') || 'video'; }
function letoltesNev() { return alapNev() + '-cut.mp4'; }

el.letolt.addEventListener('click', () => { lezar(); if (letoltheto()) mentes(render.kesz.blob, letoltesNev()); else ujraProba(); });
el.megoszt.addEventListener('click', () => {
  lezar();
  if (letoltheto()) navigator.share({ files: [render.kesz.fajl] }).catch(() => { /* a látogató megszakította vagy a böngésző nem engedte */ });
});

// ── fájlválasztás, új fájl, behúzás ─────────────────────────────────────────────────
function valasztoNyit() {
  el.fajl.value = '';   // ugyanaz a fájl újra választva is szóljon
  el.fajl.click();
}
function fajlValasztva() { if (el.fajl.files && el.fajl.files[0]) fajlBetolt(el.fajl.files[0]); }

let fuggoFajl = null;   // a behúzott fájl, amíg a látogató az „új fájl?” kérdésre válaszol
function ujFajlKer(file) {
  lezar();   // a beírt szöveg is szerkesztés: e nélkül kérdés nélkül cserélődne a videó
  if (!vanVissza(st.tort)) { if (file) fajlBetolt(file); else valasztoNyit(); return; }
  fuggoFajl = file;
  sugoNyit(false);
  el.kerdes.hidden = false;
  el.kerdes.querySelector('[data-valasz="nem"]').focus();
}

el.valassz.addEventListener('click', valasztoNyit);
el.fajl.addEventListener('change', fajlValasztva);
el.ujFajl.addEventListener('click', () => ujFajlKer(null));
el.kerdes.addEventListener('click', (e) => {
  const g = e.target.closest('[data-valasz]');
  if (!g) return;
  const file = fuggoFajl;
  el.kerdes.hidden = true;
  fuggoFajl = null;
  if (g.dataset.valasz === 'nem') { el.ujFajl.focus(); return; }
  // 12-21 (végső átnézés, M1): nem törlünk előre — a választó Mégséje után a munka maradjon; a fajlBetolt a kiválasztott
  // új fájlnál maga indít tisztán (reset(ujBeall())), rossz fájlnál pedig szándékosan megtartja a régit.
  // A régi munka hangja (videó, meghallgatott részlet) a választó alatt nem szól tovább.
  if (file) fajlBetolt(file); else { hallgato.stop(); elonezet.megall(); valasztoNyit(); }
});

const huzasJel = (be) => [el.huzd, el.app].forEach((x) => x.toggleAttribute('data-huzas', be));   // nyitott videónál az egész ablakon
const fajlHuzas = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files');
el.app.addEventListener('dragover', (e) => {
  if (!fajlHuzas(e)) return;
  e.preventDefault();
  huzasJel(true);
});
el.app.addEventListener('dragleave', (e) => { if (!el.app.contains(e.relatedTarget)) huzasJel(false); });
el.app.addEventListener('drop', (e) => {
  if (!fajlHuzas(e)) return;
  e.preventDefault();
  huzasJel(false);
  const fajlok = Array.from(e.dataTransfer.files), fajta = (x) => fajlok.find((f) => f.type.startsWith(x)), file = fajta('video/');
  const dal = fajta('audio/') || (e.target.closest('[data-panel="zene"]') && fajlok[0]);   // a Zene panelre ejtve az ismeretlen típus is zene
  if (file) ujFajlKer(file);
  else if (dal) { panelMutat('zene', telefon.matches); zene.betolt(dal); }
  else figyelmeztet('fajl', S.vago.hibak.nemVideo);
});

// ── eszközök, panel, felcsúszó lap ────────────────────────────────────────────────
let nyitottPanel = 'csend';
function panelMutat(id, lapNyitva) {
  lezar();
  hallgato.stop();
  nyitottPanel = id;
  el.panel.dataset.lap = lapNyitva ? 'nyitott' : 'zart';
  el.panel.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
  el.eszkozok.querySelectorAll('[data-eszk]').forEach((g) => g.setAttribute('aria-expanded', String(g.dataset.eszk === id)));
  el.ikonsor.querySelectorAll('[data-eszk]').forEach((g) => g.setAttribute('aria-expanded', String(lapNyitva && g.dataset.eszk === id)));
}
el.eszkozok.addEventListener('click', (e) => {
  const g = e.target.closest('[data-eszk]');
  if (g) panelMutat(g.dataset.eszk, false);
});
el.ikonsor.addEventListener('click', (e) => {
  const g = e.target.closest('[data-eszk]');
  if (g) panelMutat(g.dataset.eszk, !(el.panel.dataset.lap === 'nyitott' && nyitottPanel === g.dataset.eszk));   // újra koppintva zár
});
el.panel.addEventListener('click', (e) => {
  const g = e.target.closest('[data-opc]');
  if (!g || g.getAttribute('aria-disabled') === 'true') return;   // „Csak a zene” alatt a Zaj és a Hangszín hatástalan
  const id = g.closest('[data-panel]').dataset.panel;
  if (id === 'zene') zene.valaszt(g); else beallitas({ [id]: g.dataset.opc });
});

valasztoBillentyuk(el.panel);

// telefonon a lap lehúzással is zárható — csak a tetejére görgetve, és a csúszkákon, szövegmezőn nem
let lehuzas = null;
el.panel.addEventListener('touchstart', (e) => {
  const kezd = telefon.matches && el.panel.scrollTop <= 0 && !e.target.closest('input,select,textarea,.sz-zhullam');
  lehuzas = kezd ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dy: 0 } : null;
}, { passive: true });
el.panel.addEventListener('touchmove', (e) => {
  if (!lehuzas) return;
  const dy = e.touches[0].clientY - lehuzas.y;
  if (dy < Math.abs(e.touches[0].clientX - lehuzas.x)) { lehuzas = null; return; }   // felfelé vagy oldalra: nem lehúzás
  lehuzas.dy = dy;
  if (e.cancelable) e.preventDefault();   // ne az oldal görögjön a lap alatt
}, { passive: false });
el.panel.addEventListener('touchend', () => {
  if (lehuzas && lehuzas.dy > LEHUZAS_PX) panelMutat(nyitottPanel, false);
  lehuzas = null;
});
el.panel.addEventListener('touchcancel', () => { lehuzas = null; });

// ── történet, súgó, rávezető, kilépés ──────────────────────────────────────────────
el.vissza.addEventListener('click', () => { lezar(); tortenetre(tortenetVissza(st.tort)); });
el.elore.addEventListener('click', () => { lezar(); tortenetre(tortenetElore(st.tort)); });

function sugoNyit(nyitva) {
  el.sugoPanel.hidden = !nyitva;
  el.sugo.setAttribute('aria-expanded', String(nyitva));
}
el.sugo.addEventListener('click', () => { el.kerdes.hidden = true; sugoNyit(el.sugoPanel.hidden); });
el.sugoPanel.querySelector('[data-bezar]').addEventListener('click', () => { sugoNyit(false); el.sugo.focus(); });
el.rav.querySelector('[data-bezar]').addEventListener('click', () => { ravZarva = true; el.rav.hidden = true; });
/** Esc: a nyitott „Új fájl?” kérdés (= Nem) vagy súgó zárul — a teljes nézetből csak akkor lép ki, ha egyik sincs nyitva. */
function escElnyel() {
  if (!el.kerdes.hidden) { el.kerdes.querySelector('[data-valasz="nem"]').click(); return true; }
  if (!el.sugoPanel.hidden) { sugoNyit(false); el.sugo.focus(); return true; }
  return false;
}
const teljes = teljesNezetLetrehoz(el, { escElnyel });

document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') hallgato.stop(); });
addEventListener('beforeunload', (e) => {
  lezar();
  if (vanVissza(st.tort)) { e.preventDefault(); e.returnValue = ''; }
});

// ── indulás ──────────────────────────────────────────────────────────────────────
const idosav = idosavLetrehoz(el.idosav, {
  ugras: elonezet.ugras, vagasValt: vago.vagasValt, kijelol: vago.kijelol, mozgat: vago.mozgat, torol: vago.torol, meretezve: idosavFrissit,
  szoKattint(id) { panelMutat('felirat', false); felirat.szoNyit(id); }
}, Object.assign({ felirat: S.szerk.eszk.felirat.nev, zene: S.szerk.eszk.zene.nev, ures: S.szerk.eszk.felirat.uresMondat }, S.szerk.csik, S.szerk.ido));
el.inApp.hidden = !/FBAN|FBAV|FB_IAB|Instagram/.test(navigator.userAgent);
telefon.addEventListener('change', () => { feluletFrissit(); elonezet.rajzol(); });   // elforgatás / ablakméret: 3 sor ↔ 1 sor; az óra marad
alkalmaz();
fajlValasztva();   // a böngésző visszatöltötte az előző választást
