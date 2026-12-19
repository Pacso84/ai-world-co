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
// KAMPÓK a Task 7–8-nak: feliratKell() / zajKell() · munkaIndit / munkaHalad / munkaVege (háttérmunka az állapotsoron, a
// Letöltés gombon és a képernyő-záron) · figyelmeztet(kulcs, szöveg) · renderExtra() (a kódoló bővíthető paraméterei).
import { hangKinyer, MINTA_HZ } from './hang.js';
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import {
  rmsAblakok, csendek, megtartott, atszamol, szavakAt, szavakSzerkesztve, sorokba, aktivSor, korlatEllenor, RAHAGYAS_S
} from './mag.js';
import {
  tortenetUj, tortenetLep, tortenetVissza, tortenetElore, vanVissza, vanElore, hullam, letoltesGomb, eqErtekek
} from './szerkeszto-mag.js';
import { feliratRajzol } from './felirat-rajz.js';
import { renderel } from './kodolo.js';
import { mentes } from './mentes.js';
import { idosavLetrehoz, mmss } from './idosav.js';

const $ = (id) => document.getElementById(id);
const S = JSON.parse($('szSz').textContent);   // a lap szövegei (nyelvenként az oldal adja): S.szerk, S.vago, S.lp
const ABLAK_S = 0.02;
const ELO_MAX = 720;                // az előnézet-vászon hosszabbik oldala (a kész videó felbontásától független)
const HULLAM_OSZLOP = 400;
const RENDER_KESES_MS = 900;        // ennyi nyugalom után indul a renderelés (gyors egymás utáni kapcsolgatásnál csak az utolsóra)
const LEHUZAS_PX = 50;

const el = {
  app: $('szApp'), fajl: $('szFajl'), valassz: $('szValassz'), huzd: $('szHuzd'), ujFajl: $('szUjFajl'), kerdes: $('szUjFajlKerdes'), nev: $('szNev'),
  letolt: $('szLetolt'), megoszt: $('szMegoszt'), inApp: $('szInAppLetolt'), sugo: $('szSugo'), sugoPanel: $('szSugoPanel'), rav: $('szRav'),
  vaszon: $('szVaszon'), vissza: $('szVissza'), elore: $('szElore'), elotte: $('szElotte'), play: $('szPlay'), ido: $('szIdo'),
  allapot: $('szAllapot'), allapotSav: $('szAllapotSav'), idosav: $('szIdosav'), eszkozok: $('szEszkozok'), ikonsor: $('szIkonsor'), panel: $('szPanel')
};
const allapotsor = el.allapot.closest('.sz-allapotsor');
const letoltFelirat = el.letolt.querySelector('.sz-gomb-l');
const csendInfo = el.panel.querySelector('[data-info="csend"]');
const telefon = matchMedia('(max-width: 1023px)');   // ugyanaz a töréspont, mint a lap CSS-ében

/** A {p}, {n}… helyőrzők kitöltése — nyersen sosem látszhatnak. */
const tolt = (szoveg, ertekek) => Object.entries(ertekek).reduce((s, [k, v]) => s.split('{' + k + '}').join(String(v)), szoveg);

// ── állapot ──────────────────────────────────────────────────────────────────
/** A kezdő beállítások (= az ESZKOZOK alapértékei): CSAK a csendvágás BE. */
function ujBeall() {
  return { csend: 'kozepes', felirat: 'ki', stilus: 'klasszikus', hely: 'lent', nyelv: S.vago.nyelvAlap, zaj: 'ki', eq: 'ki', eqSajat: [0, 0, 0, 0, 0], visszavont: [] };
}

const st = {
  gen: 0,                 // minden új fájlnál nő: a régi aszinkron lépések ebből tudják, hogy lejártak
  file: null, hosszS: 0,
  elemzes: '',            // a hang elemzése: '' (nincs fájl) | 'fut' | 'kesz' | 'hiba'
  pcm16: null, rms: null, hullam: [],
  cs: [], megt: [],       // a csendek a mostani erősséggel; a megtartott szakaszok (mp, eredeti idő)
  szavak: null, szerk: {}, sorok: [],   // Task 7: a felismert szavak (null = még nem futott), a javítások; a képre kerülő sorok
  tiszta: null,           // Task 8: a szűrt hang { pcm, sampleRate }
  varni: false,           // a felirat / a zajszűrés még dolgozik: a régi beállítással készült fájl sem tölthető le
  figy: {},               // figyelmeztetések kulcs szerint (figyelmeztet)
  beall: ujBeall(), tort: null
};
st.tort = tortenetUj(st.beall);

// kor: minden új kérésnél / leállításnál nő; sor: az egymás után futó renderelések lánca; kesz: { kulcs, blob, fajl }
const render = { kor: 0, idozito: 0, sor: Promise.resolve(), ctrl: null, kulcs: '', fuggo: false, szazalek: 0, kesz: null, hiba: false };

/** A beállítások EGYETLEN írási útja: egy hívás = egy lépés a történetben. Fájl nélkül nincs mit visszavonni. */
function beallitas(uj) {
  const b = Object.assign({}, st.beall, uj);
  // a visszatett csíkok sorszáma csak az adott erősség csend-listájára igaz
  if (b.csend !== st.beall.csend && !uj.visszavont) b.visszavont = [];
  tortenetre(st.file ? tortenetLep(st.tort, b) : tortenetUj(b));
}

function tortenetre(t) {
  if (t !== st.tort) {
    st.tort = t;
    st.beall = t.most;
    st.figy.fajl = '';    // a „nem videó” jelzés a következő lépésnél okafogyott
    alkalmaz();
  }
  ujraProba();
}

/** „Próbáld újra”: hiba után a Letöltés gomb vagy bármelyik opció (az is, ami már be van állítva) újraindítja, ami elakadt. */
function ujraProba() {
  if (st.elemzes === 'hiba') elemzesIndit();
  else if (render.hiba) { renderKer(); allapotFrissit(); }
}

/** A beállításokból mindent újraszámol: vágások, felület, háttérmunkák, renderelés. */
function alkalmaz() {
  const b = st.beall;
  st.cs = st.rms && b.csend !== 'ki' ? csendek(st.rms, ABLAK_S, b.csend) : [];
  st.megt = megtartottSzakaszok();
  st.sorok = kepreSorok();
  feluletFrissit();
  eloPoziciora();
  // mindkét kampó lefut; amíg bármelyik dolgozik, a renderelés vár (a munka végén újra alkalmaz() jön)
  st.varni = [feliratKell(), zajKell()].includes(true);
  if (st.varni) renderLeallit(); else renderKer();
  allapotFrissit();
}

// Task 7: ha a Felirat be van kapcsolva és még nincs st.szavak, elindítja a felismerést. true = dolgozik, a renderelés várjon.
// (Csak st.elemzes === 'kesz' után indulhat; a felismerő worker KIZÁRÓLAG innen.)
function feliratKell() {
  return false;
}

// Task 8: ha a Zajszűrés be van kapcsolva és még nincs st.tiszta, elindítja a szűrést. true = dolgozik, a renderelés várjon.
function zajKell() {
  return false;
}

/** A megtartott szakaszok a csendekből (a visszatett csíkok nélkül); fájlnál soha nem üres. */
function megtartottSzakaszok() {
  const m = megtartott(st.cs.filter((_, i) => !st.beall.visszavont.includes(i)), st.hosszS, RAHAGYAS_S);
  return m.length ? m : [{ start: 0, end: st.hosszS }];
}

/** A képre kerülő feliratsorok a VÁGOTT idővonalon ([] = nincs beégetett felirat). */
function kepreSorok() {
  if (st.beall.felirat !== 'beegetve' || !st.szavak) return [];
  return sorokba(szavakAt(szavakSzerkesztve(st.szavak, st.szerk), st.megt));
}

function vagottHossz() { return st.megt.reduce((s, d) => s + d.end - d.start, 0); }

function vagasValt(i) {
  const v = st.beall.visszavont;
  beallitas({ visszavont: v.includes(i) ? v.filter((x) => x !== i) : v.concat([i]).sort((a, b) => a - b) });
}

// ── a felület frissítése ───────────────────────────────────────────────────────
function feluletFrissit() {
  const b = st.beall;
  document.querySelectorAll('button[data-eszk]').forEach((g) => {
    const id = g.dataset.eszk;
    g.toggleAttribute('data-be', b[id] !== 'ki');
    g.querySelector('.sz-allapot').textContent = S.szerk.eszk[id].opc[b[id]];
  });
  el.panel.querySelectorAll('[data-panel]').forEach((p) => {
    p.querySelectorAll('[data-opc]').forEach((g) => g.setAttribute('aria-checked', String(g.dataset.opc === b[p.dataset.panel])));
  });
  csendInfo.textContent = csendInfoSzoveg();
  el.vissza.disabled = !vanVissza(st.tort);
  el.elore.disabled = !vanElore(st.tort);
  idosav.frissit({ hosszS: st.hosszS, cs: st.cs, visszavont: new Set(b.visszavont), hullam: st.hullam, szavak: st.szavak || [], mobil: telefon.matches });
  idoKiir(0);
}

function csendInfoSzoveg() {
  if (!st.rms || st.beall.csend === 'ki') return '';
  if (!st.cs.length) return S.vago.nincsVagas;
  return tolt(S.szerk.csendInfo, { n: st.cs.length - st.beall.visszavont.length, a: mmss(st.hosszS), b: mmss(vagottHossz()) });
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
  let fut = null;
  if (vizsgal) fut = { szoveg: S.vago.fazis.hang, szazalek: null };
  else if (munka.size) fut = munka.values().next().value;
  else if (render.fuggo) fut = { szoveg: S.vago.fazis.render, szazalek: render.szazalek };
  // az új fájl vizsgálata és hibája elsőbb a nyitott videó régi jelzéseinél (azok a következő lépésnél visszajönnek)
  let szoveg = vizsgal || st.figy.fajl ? st.figy.fajl : Object.values(st.figy).filter(Boolean).join(' ');
  if (!szoveg && fut) szoveg = fut.szoveg + (fut.szazalek === null ? '' : ' ' + fut.szazalek + '%');
  if (!szoveg && st.file) szoveg = letoltheto() ? S.szerk.allapotKesz : S.szerk.mitKersz;
  if (el.allapot.textContent !== szoveg) el.allapot.textContent = szoveg;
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
  const g = letoltesGomb({ felismeres: szaz('felirat'), zaj: szaz('zaj'), render: render.fuggo ? render.szazalek : null, kesz: letoltheto() });
  const ujra = st.elemzes === 'hiba' || render.hiba;   // hiba után a gomb az újrapróba
  const all = !st.file || ujra;                         // nincs mi készüljön → nem „Készül… 0%”
  let felirat = S.szerk.letolt;
  if (!all && g.kulcs === 'var') felirat = tolt(S.szerk.varj, { p: g.szazalek });
  if (!all && g.kulcs === 'keszul') felirat = tolt(S.szerk.keszul, { p: g.szazalek });
  letoltFelirat.textContent = felirat;
  el.letolt.disabled = g.kulcs !== 'kesz' && !ujra;
  el.megoszt.hidden = g.kulcs !== 'kesz' || !(navigator.canShare && navigator.canShare({ files: [render.kesz.fajl] }));
}

// ── a képernyő ébren tartása munka közben (a vago.js mintája) ───────────────────────────
// Telefonon a renderelés percekig tarthat; ha a képernyő elalszik, a lap „megakad”. A hibát elnyeljük: csak kényelem.
const ebren = { kell: false, zar: null, keres: false };
async function ebrenTart() {
  ebren.kell = true;
  if (ebren.zar || ebren.keres || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  ebren.keres = true;
  try {
    const zar = await navigator.wakeLock.request('screen');
    if (!ebren.kell) zar.release().catch(() => { /* már elengedve */ });
    else {
      ebren.zar = zar;
      zar.addEventListener('release', () => { if (ebren.zar === zar) ebren.zar = null; });
    }
  } catch (e) { /* nem kritikus (pl. energiatakarékos mód) */ }
  finally { ebren.keres = false; }
}

function ebrenEngedd() {
  ebren.kell = false;
  const zar = ebren.zar;
  ebren.zar = null;
  if (zar) zar.release().catch(() => { /* már elengedve */ });
}
// a böngésző a lap elrejtésekor magától elengedi — ha közben még dolgozunk, visszatéréskor újra kérjük
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ebren.kell) ebrenTart(); });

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
  renderLeallit();
  render.kesz = null;
  eloLeallit();
  Object.assign(st, { file: null, hosszS: 0, elemzes: '', pcm16: null, rms: null, hullam: [], szavak: null, szerk: {}, tiszta: null, figy: {}, beall, tort: tortenetUj(beall) });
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
  eloKeszit(file);
  elemzesIndit();
  alkalmaz();
  if (telefon.matches) el.app.scrollIntoView({ block: 'start' });
}

function elemzesIndit() {
  st.elemzes = 'fut';
  st.figy.hang = '';
  munkaIndit('hang', S.vago.fazis.hang);
  elemez(st.file, st.gen);
}

async function elemez(file, gen) {
  let h = null;
  try { h = await hangKinyer(file); } catch (e) { console.warn('[szerkeszto] hang:', e); }
  if (gen !== st.gen) return;
  if (h) {
    st.hosszS = h.hosszS || st.hosszS;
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

// ── az előnézet: a forrásvideó + a felirat a vásznon, a kivágott részek átugrásával ─────────────
// eredeti: amíg a ◫ nyomva van: { t, allt } (hol tartott, állt-e) — ilyenkor nincs átugrás és felirat
const elo = { video: null, url: '', ctx: null, w: 0, h: 0, raf: 0, hiba: false, eredeti: null };
const PLAY_IKON = el.play.innerHTML;
const PAUSE_IKON = '<svg class="sz-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/></svg>';

function eloKeszit(file) {
  const video = document.createElement('video');
  const enyem = () => elo.video === video;   // a leváltott videó késői eseményei már nem számítanak
  video.playsInline = true; video.preload = 'auto';
  video.setAttribute('playsinline', '');
  video.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
  Object.assign(elo, { video, url: URL.createObjectURL(file), hiba: false });
  video.src = elo.url;
  video.addEventListener('loadedmetadata', () => {
    if (!enyem()) return;
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
    const k = Math.min(1, ELO_MAX / Math.max(vw, vh));
    elo.w = Math.max(2, Math.round(vw * k)); elo.h = Math.max(2, Math.round(vh * k));
    el.vaszon.width = elo.w; el.vaszon.height = elo.h;
    elo.ctx = el.vaszon.getContext('2d');
    eloPoziciora();
  });
  ['loadeddata', 'seeked'].forEach((n) => video.addEventListener(n, () => { if (enyem()) eloRajzol(); }));
  video.addEventListener('ended', () => { if (enyem()) eloMegall(); });
  // a böngésző maga is megállíthatja vagy folytathatja (hívás, fülhallgató-gomb, másik hang) — a gomb kövesse;
  // a `paused` a most érvényes állapot: egy későn érkező esemény így nem zavar bele
  video.addEventListener('pause', () => { if (enyem() && video.paused) eloMegall(); });
  video.addEventListener('play', () => { if (enyem() && !video.paused) eloFut(); });
  video.addEventListener('error', () => {
    if (!enyem()) return;
    elo.hiba = true;
    el.vaszon.hidden = true; el.play.disabled = true; el.elotte.disabled = true;
    figyelmeztet('elonezet', S.vago.hibak.nincsElonezet);
  });
  document.body.appendChild(video);
}

function eloLeallit() {
  const v = elo.video;
  eloMegall();
  Object.assign(elo, { video: null, ctx: null, hiba: false, eredeti: null });
  el.elotte.setAttribute('aria-pressed', 'false');
  if (v) { v.removeAttribute('src'); v.load(); v.remove(); }
  if (elo.url) URL.revokeObjectURL(elo.url);
  elo.url = '';
  el.vaszon.width = 640; el.vaszon.height = 360;   // az átméretezés a régi kockát is letörli
  el.vaszon.hidden = false; el.play.disabled = false; el.elotte.disabled = false;
}

const megtartottban = (t) => st.megt.some((d) => t >= d.start && t < d.end);

/** Ha a fej kivágott részen áll, a következő megtartott elejére megy (a végén túl: az elejére). */
function eloPoziciora() {
  const v = elo.video;
  if (!v || elo.hiba) return;
  if (!elo.eredeti && !megtartottban(v.currentTime)) v.currentTime = (st.megt.find((d) => d.start >= v.currentTime) || st.megt[0]).start;
  eloRajzol();
}

/** Ugrás az idősávról (eredeti idő). Kivágott részre esve a mozgás irányába eső megtartott rész a cél — különben
 *  a balra lépegetés sosem jutna át egy vágáson. */
function ugras(t) {
  const v = elo.video;
  if (!v || elo.hiba) return;
  let cel = t;
  if (!megtartottban(t)) {
    const elozo = st.megt.filter((d) => d.end <= t).pop(), kov = st.megt.find((d) => d.start > t);
    if (elozo && (t < v.currentTime || !kov)) cel = Math.max(elozo.start, elozo.end - 0.05);
    else if (kov) cel = kov.start;
  }
  v.currentTime = cel;
  idosav.fej(cel);
}

function eloRajzol() {
  const v = elo.video;
  if (!v || !elo.ctx || elo.hiba || !v.videoWidth) return;
  const c = elo.ctx;
  c.fillStyle = '#000'; c.fillRect(0, 0, elo.w, elo.h);
  try { c.drawImage(v, 0, 0, elo.w, elo.h); } catch (e) { /* a kocka még nem kész */ }
  const t = atszamol(v.currentTime, st.megt);
  if (!elo.eredeti && t !== null && st.sorok.length) feliratRajzol(c, aktivSor(st.sorok, t), t, st.beall.stilus, elo.w, elo.h, st.beall.hely);
  idosav.fej(v.currentTime);
  idoKiir(t === null ? 0 : t);
}

/** Az óra: a vágott videó ideje; amíg az eredeti fut, az eredetié. */
function idoKiir(t) {
  el.ido.textContent = elo.eredeti ? mmss(elo.video.currentTime) + ' / ' + mmss(st.hosszS) : mmss(t) + ' / ' + mmss(vagottHossz());
}

function eloLep() {
  const v = elo.video;
  if (!v || v.paused) return;
  if (!elo.eredeti && !megtartottban(v.currentTime)) {
    const kov = st.megt.find((d) => d.start >= v.currentTime);
    if (kov) v.currentTime = kov.start;       // a kivágott részt átugorjuk
    else { eloMegall(); v.currentTime = st.megt[0].start; eloRajzol(); return; }
  }
  eloRajzol();
  elo.raf = requestAnimationFrame(eloLep);
}

function playGomb(fut) {
  el.play.innerHTML = fut ? PAUSE_IKON : PLAY_IKON;
  const nev = fut ? S.szerk.pause : S.szerk.play;
  el.play.setAttribute('aria-label', nev);
  el.play.title = nev;
}

function eloIndit() {
  const v = elo.video;
  const p = v.play();
  // a böngésző nem engedte (vagy közben megállították) — a gomb visszaáll, a következő koppintás újra próbálja
  if (p && p.catch) p.catch(() => { if (elo.video === v && v.paused) eloMegall(); });
  eloFut();
}

function eloFut() {
  playGomb(true);
  cancelAnimationFrame(elo.raf);
  elo.raf = requestAnimationFrame(eloLep);
}

function eloMegall() {
  cancelAnimationFrame(elo.raf);
  if (elo.video) elo.video.pause();
  playGomb(false);
}

el.play.addEventListener('click', () => {
  if (!elo.video || elo.hiba) return;
  if (!elo.video.paused) { eloMegall(); return; }
  eloPoziciora();
  eloIndit();
});

// ◫ nyomva tartva: az eredeti (vágás-átugrás és felirat nélkül) fut; elengedve minden visszaáll. (Task 8: az EQ-t is itt kell megkerülni.)
function eredetiBe() {
  const v = elo.video;
  if (!v || elo.hiba || elo.eredeti) return;
  elo.eredeti = { t: v.currentTime, allt: v.paused };
  el.elotte.setAttribute('aria-pressed', 'true');
  if (elo.eredeti.allt) eloIndit();
  eloRajzol();
}

function eredetiKi() {
  const volt = elo.eredeti;
  if (!volt) return;
  elo.eredeti = null;
  el.elotte.setAttribute('aria-pressed', 'false');
  if (volt.allt) { eloMegall(); elo.video.currentTime = volt.t; }
  eloPoziciora();
}

el.elotte.style.touchAction = 'none';   // hosszú nyomásnál a böngésző ne vegye görgetésnek
el.elotte.addEventListener('pointerdown', (e) => {
  if (e.button) return;
  el.elotte.setPointerCapture(e.pointerId);   // az elengedés akkor is ide jön, ha az ujj lecsúszott a gombról
  eredetiBe();
});
['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'keyup'].forEach((n) => el.elotte.addEventListener(n, eredetiKi));
el.elotte.addEventListener('contextmenu', (e) => e.preventDefault());   // Androidon a hosszú nyomás menüje
el.elotte.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); eredetiBe(); } });
addEventListener('blur', eredetiKi);

// ── a kész videó: a háttérben készül, minden változás után újra ──────────────────────────
/** Minden, ami a kész fájlt megváltoztatja — a Letöltés CSAK az ezzel egyező fájlra aktív. */
function renderKulcs() {
  const b = st.beall;
  const sorok = st.sorok.map((s) => [s.start, s.end, s.szavak.map((x) => x.w)]);
  const tiszta = !!kimenetiHang();
  return JSON.stringify([st.megt, sorok, b.stilus, b.hely, b.felirat, eqErtekek(b.eq, b.eqSajat), tiszta]);
}

/** A szűrt hang, ha a Zajszűrés be van kapcsolva és elkészült (Task 8); null = az eredeti hang. */
function kimenetiHang() { return st.beall.zaj === 'be' ? st.tiszta : null; }

/** A kódoló bővíthető paraméterei. (Task 8: + eq, eqHiba) */
function renderExtra() { return { hely: st.beall.hely }; }

function keszFriss() { return !!render.kesz && render.kesz.kulcs === renderKulcs(); }
/** A kész fájl a mostani beállításokkal készült, ÉS semmi nincs folyamatban, ami megváltoztatná. */
function letoltheto() { return !st.varni && keszFriss(); }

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
  try {
    const blob = await renderel(st.file, st.megt, st.sorok, st.beall.stilus, (x) => {
      const szaz = Math.min(99, Math.floor(x * 100));
      if (kor !== render.kor || szaz === render.szazalek) return;
      render.szazalek = szaz;
      allapotFrissit();
    }, ctrl.signal, kimenetiHang(), renderExtra());
    if (kor !== render.kor) return;   // közben más beállítás vagy új fájl jött: ez az eredmény már nem kell
    render.kesz = { kulcs, blob, fajl: new File([blob], letoltesNev(), { type: 'video/mp4' }) };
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
function letoltesNev() { return (st.file.name.replace(/\.[^.]+$/, '') || 'video') + '-cut.mp4'; }

el.letolt.addEventListener('click', () => { if (letoltheto()) mentes(render.kesz.blob, letoltesNev()); else ujraProba(); });
el.megoszt.addEventListener('click', () => {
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
  if (g.dataset.valasz === 'nem') return;
  if (file) fajlBetolt(file); else { reset(); valasztoNyit(); }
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
  const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith('video/'));
  if (file) ujFajlKer(file); else figyelmeztet('fajl', S.vago.hibak.nemVideo);
});

// ── eszközök, panel, felcsúszó lap ────────────────────────────────────────────────
let nyitottPanel = 'csend';
function panelMutat(id, lapNyitva) {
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
  if (g) beallitas({ [g.closest('[data-panel]').dataset.panel]: g.dataset.opc });
});

// telefonon a lap lehúzással is zárható — csak a tetejére görgetve, és a csúszkákon nem
let lehuzas = null;
el.panel.addEventListener('touchstart', (e) => {
  const kezd = telefon.matches && el.panel.scrollTop <= 0 && !e.target.closest('input,select');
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
el.vissza.addEventListener('click', () => tortenetre(tortenetVissza(st.tort)));
el.elore.addEventListener('click', () => tortenetre(tortenetElore(st.tort)));

function sugoNyit(nyitva) {
  el.sugoPanel.hidden = !nyitva;
  el.sugo.setAttribute('aria-expanded', String(nyitva));
}
el.sugo.addEventListener('click', () => { el.kerdes.hidden = true; sugoNyit(el.sugoPanel.hidden); });
el.sugoPanel.querySelector('[data-bezar]').addEventListener('click', () => { sugoNyit(false); el.sugo.focus(); });
el.rav.querySelector('[data-bezar]').addEventListener('click', () => { ravZarva = true; el.rav.hidden = true; });

addEventListener('beforeunload', (e) => {
  if (vanVissza(st.tort)) { e.preventDefault(); e.returnValue = ''; }
});

// ── indulás ──────────────────────────────────────────────────────────────────────
const idosav = idosavLetrehoz(el.idosav, { ugras, vagasValt, szoKattint() { /* Task 7: a szó mondatának szerkesztője */ } },
  Object.assign({ felirat: S.szerk.eszk.felirat.nev, ures: S.szerk.eszk.felirat.uresMondat }, S.szerk.ido));
el.inApp.hidden = !/FBAN|FBAV|FB_IAB|Instagram/.test(navigator.userAgent);
telefon.addEventListener('change', () => { feluletFrissit(); eloRajzol(); });   // elforgatás / ablakméret: 3 sor ↔ 1 sor; az óra marad
alkalmaz();
fajlValasztva();   // a böngésző visszatöltötte az előző választást
