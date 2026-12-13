// 🎬 Videóvágó — a /video-cutter lap vezérlője (2026-12-05, Task 5).
// A lapba ágyazott ES5-betöltő tölti be (core/videovago-oldal.js), CSAK a képesség-ellenőrzés után.
// A videó a látogató gépén marad: a fájlt a böngésző és a Mediabunny helyben olvassa, a felismerő
// workerbe csak a hangminták mennek, a hálózaton csak a modell (Hugging Face), a transformers.js és az ORT-motor
// (jsDelivr, SHA-384-gyel ellenőrizve a workerben) jön le.
// SEMMI nem tárolódik (se localStorage, se IndexedDB, se szerver) a modell böngésző-gyorsítótárán kívül.
//
// A lánc (a fejleszto.html szerint): hangKinyer → csendek → megtartott → worker → beszedSzavak →
// szavakAt → sorokba → renderel. Üres hang vagy nulla szó = „nincs beszéd” ág: a vágás és a letöltés
// felirat nélkül is működik. A modell a mag `alapModell()` döntése (asztalon WebGPU-val base, telefonon és
// WebGPU nélkül tiny) — egyetlen hely, a telefonos mérés (Task 4 kapu) egy sorban átállíthatja.
// 12-06 (záró átnézés, javító kör): a várható modellméret + Wi-Fi-tipp a Start előtt (I2); kodek-ellenőrzés a
// kiválasztáskor (I6); képernyő ébren tartása munka közben (I7); a futó renderelés/átírás megszakítható, új fájl
// választható munka közben is (I5); a csúszka touch-görgetés után is követi a lejátszást (M1).
// 12-07: 🎧 „Hang tisztítása” kapcsoló (GTCRN zajszűrő, hang.js tisztit). CSAK a KIMENETI hangsáv tisztul: a csendkeresés és az
// átírás az EREDETI hangon fut (a vágások ne változzanak). A kapcsoló állapota nem tárolódik; az Indításkor olvassuk.
// Terv: docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md
import { hangKinyer, tisztit, MINTA_HZ } from './hang.js';
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import {
  rmsAblakok, csendek, megtartott, atszamol, forrasIdo, szavakAt, szavakSzerkesztve, sorokba, srt,
  beszedSzavak, aktivSor, korlatEllenor, alapModell, alapEszkoz, mobilEszkoz, MODELL_MB, RAHAGYAS_S, TISZTITO_HZ
} from './mag.js';
import { feliratRajzol } from './felirat-rajz.js';
import { renderel } from './kodolo.js';
import { mentes } from './mentes.js';

const $ = (id) => document.getElementById(id);
const S = JSON.parse($('vgSz').textContent);   // a lap szövegei (nyelvenként az oldal adja)
const ABLAK_S = 0.02;
const ELO_MAX = 720;                            // az előnézet-vászon hosszabbik oldala (a kész videó felbontásától független)

// az összhaladás sávjai (%): ami nincs bekapcsolva (felirat / hangtisztítás), annak a helyét a renderelés kapja
const SAVOK_ALAP = { hang: [0, 6], csend: [6, 10], modell: [10, 40], felirat: [40, 85], render: [85, 100] };
const SAVOK = {
  'felirat': SAVOK_ALAP,
  'felirat+tisztit': { hang: [0, 5], csend: [5, 8], tisztit: [8, 25], modell: [25, 45], felirat: [45, 85], render: [85, 100] },
  'tisztit': { hang: [0, 6], csend: [6, 10], tisztit: [10, 50], render: [50, 100] },
  '': Object.assign({}, SAVOK_ALAP, { render: [10, 100] })
};
function savokValaszt(felirat, tisztitas) { return SAVOK[(felirat ? 'felirat' : '') + (felirat && tisztitas ? '+' : '') + (tisztitas ? 'tisztit' : '')]; }

const el = {
  fajl: $('vgFajl'), tisztit: $('vgTisztit'), uzenet: $('vgUzenet'), ero: $('vgEro'), nyelv: $('vgNyelv'), felirat: $('vgFelirat'), stilus: $('vgStilus'),
  indit: $('vgIndit'), modellInfo: $('vgModellInfo'), haladDoboz: $('vgHaladDoboz'), haladSzoveg: $('vgHaladSzoveg'), halad: $('vgHalad'),
  eredmeny: $('vgEredmeny'), vaszon: $('vgElonezet'), play: $('vgPlay'), poz: $('vgPoz'), ido: $('vgIdo'), eredmenyUzenet: $('vgEredmenyUzenet'),
  szavakDoboz: $('vgSzavakDoboz'), szavak: $('vgSzavak'), vagasInfo: $('vgVagasInfo'), vagasok: $('vgVagasok'),
  letolt: $('vgLetolt'), srt: $('vgSrt'), megoszt: $('vgMegoszt'), megosztInfo: $('vgMegosztInfo'), allapot: $('vgAllapot')
};

// ── állapot ──────────────────────────────────────────────────────────────────
const st = {
  gen: 0,              // minden új futtatásnál nő — a régi aszinkron lépések ebből tudják, hogy lejártak
  valasztas: 0,        // a fájlválasztás sorszáma (gyors egymás utáni választásnál az utolsó nyer)
  file: null, hosszS: 0, busy: false,
  stilus: 'klasszikus',
  cs: [], visszavont: new Set(), megt: [],    // a csendek, a visszavont vágások indexei, a megtartott szakaszok
  szavak: [], szerk: {},                      // a felismert szavak (id-vel), a látogató javításai { id: szöveg }
  atirLeallit: null,                          // a futó beszédfelismerés leállítója (új fájlnál)
  tiszta: null, tisztitCtrl: null             // a tisztított hang { pcm, sampleRate } (kodolo.js) és a futó tisztítás megszakítója
};
// kesz: { kulcs, blob, fajl }; ctrl: a futó renderelés AbortController-e (új javítás / új fájl leállítja)
const renderAllapot = { fut: false, idozito: null, kesz: null, ctrl: null };

const pad2 = (n) => String(n).padStart(2, '0');
const mmss = (t) => Math.floor(t / 60) + ':' + pad2(Math.floor(t % 60));
const kovKocka = () => new Promise((ok) => requestAnimationFrame(() => ok()));

function uzenet(szoveg, fajta) {
  el.uzenet.textContent = szoveg || '';
  el.uzenet.className = 'vg-uzenet' + (fajta ? ' vg-uzenet--' + fajta : '');
}
function eredmenyUzenet(szoveg, fajta) {
  el.eredmenyUzenet.textContent = szoveg || '';
  el.eredmenyUzenet.className = 'vg-uzenet' + (fajta ? ' vg-uzenet--' + fajta : '');
}
// A fájlválasztó munka közben is használható (I5): az új fájl leállítja a futó munkát (reset → munkaLeallit).
function gombokFrissit() {
  const dolgozik = st.busy || renderAllapot.fut;
  el.indit.disabled = dolgozik || !st.file;
  if (dolgozik) ebrenTart(); else ebrenEngedd();
}

// ── a képernyő ébren tartása munka közben (I7) ─────────────────────────────────────
// Telefonon a feldolgozás percekig tart; ha a képernyő elalszik, a lap rejtett lesz (requestAnimationFrame áll,
// az időzítők lassulnak) → az eszköz „megakadtnak” látszik. Képesség-ellenőrzéssel kérjük, a hibát elnyeljük.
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

// ── a futó munka leállítása (új fájl, új javítás) ─────────────────────────────────
function renderLeallit() {
  if (renderAllapot.ctrl) { renderAllapot.ctrl.abort(); renderAllapot.ctrl = null; }
}
function munkaLeallit() {
  clearTimeout(renderAllapot.idozito);
  renderLeallit();
  if (st.tisztitCtrl) { st.tisztitCtrl.abort(); st.tisztitCtrl = null; }
  if (st.atirLeallit) st.atirLeallit();
}

// ── haladás ──────────────────────────────────────────────────────────────────
let savok = SAVOK_ALAP;
function halad(fazis, arany, kiegeszites) {
  const [a, b] = savok[fazis];
  const szaz = Math.max(0, Math.min(100, Math.round(a + (b - a) * Math.max(0, Math.min(1, arany)))));
  el.halad.setAttribute('aria-valuenow', String(szaz));
  el.halad.firstElementChild.style.width = szaz + '%';
  el.haladSzoveg.textContent = S.fazis[fazis] + (kiegeszites ? ' ' + kiegeszites : '');
}

// ── képesség-ellenőrzés a fájl kiválasztásakor (a modell-letöltés ELŐTT) ─────────────────
// a hossz + hogy a böngésző dekódolni tudja-e a kép- (és ha van, a hang-) sávot — MIELŐTT bármi nehéz indulna (I6)
async function fajlVizsgal(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error('NINCS_VIDEO');
    const hossz = await input.computeDuration();
    const hang = await input.getPrimaryAudioTrack();
    const dekodolhato = (await video.canDecode()) && (!hang || await hang.canDecode());
    return { hossz, dekodolhato };
  } finally {
    try { if (typeof input.dispose === 'function') input.dispose(); } catch (e) { /* nem kritikus */ }
  }
}

// ── a modell és a várható letöltési méret (I2): telefonon mindig tiny; a méret a Start előtt látszik ──────
let modellIgeret = null;
function modellValaszt() {
  if (!modellIgeret) {
    const g = { mobil: navigator.userAgentData ? navigator.userAgentData.mobile : undefined, ua: navigator.userAgent };
    modellIgeret = (mobilEszkoz(g) ? Promise.resolve(false) : vanWebGpu())
      .then((webgpu) => alapModell({ webgpu, mobil: g.mobil, ua: g.ua }));
  }
  return modellIgeret;
}
async function modellInfoFrissit() {
  if (!st.file || !el.felirat.checked) { el.modellInfo.hidden = true; return; }
  const modell = await modellValaszt();
  if (!st.file || !el.felirat.checked) return;
  el.modellInfo.textContent = S.modellInfo.replace('{mb}', String(MODELL_MB[modell]));
  el.modellInfo.hidden = false;
}

function reset() {
  munkaLeallit();
  st.gen++;
  st.busy = false;
  st.file = null; st.hosszS = 0; st.cs = []; st.visszavont = new Set(); st.megt = []; st.szavak = []; st.szerk = {}; st.tiszta = null;
  renderAllapot.kesz = null;
  clearTimeout(renderAllapot.idozito);
  eloLeallit();
  el.eredmeny.hidden = true; el.haladDoboz.hidden = true; el.modellInfo.hidden = true;
  eredmenyUzenet('');
  uzenet('');
  gombokFrissit();
}

async function fajlValasztva() {
  reset();
  const file = el.fajl.files && el.fajl.files[0];
  if (!file) return;
  const sorszam = ++st.valasztas;
  const meret = korlatEllenor(0, file.size);
  if (!meret.ok) { uzenet(S.hibak.nagy, 'hiba'); return; }
  let v;
  try { v = await fajlVizsgal(file); } catch (e) { v = { hossz: 0, dekodolhato: false }; }
  if (sorszam !== st.valasztas) return;
  const hossz = v.hossz;
  if (!(hossz > 0)) { uzenet(S.hibak.nemVideo, 'hiba'); return; }
  const k = korlatEllenor(hossz, file.size);
  if (!k.ok) { uzenet(k.kod === 'HOSSZ' ? S.hibak.hosszu : S.hibak.nagy, 'hiba'); return; }
  if (!v.dekodolhato) { uzenet(S.hibak.kodek, 'hiba'); return; }   // pl. HEVC hardveres dekóder nélkül
  st.file = file; st.hosszS = hossz;
  uzenet(file.name + ' · ' + mmss(hossz), 'info');
  gombokFrissit();
  modellInfoFrissit();
}

// ── beszédfelismerés külön workerben (4 perc csend / 15 perc felső korlát, mint a próbalapon) ─────
const CSEND_KORLAT_MS = 4 * 60 * 1000;
const FELSO_KORLAT_MS = 15 * 60 * 1000;

function atir(pcm, nyelv, modell, jelez) {
  return new Promise((ok, bukik) => {
    let w, csendIdo = null, felsoIdo = null;
    const lezar = () => {
      clearTimeout(csendIdo); clearTimeout(felsoIdo);
      try { w && w.terminate(); } catch (e) { /* már leállt */ }
      if (st.atirLeallit === leallit) st.atirLeallit = null;
    };
    const leallit = () => { lezar(); bukik(new Error('MEGSZAKITVA')); };   // új fájl választásakor
    st.atirLeallit = leallit;
    const idoVege = () => { lezar(); bukik(new Error('IDOTULLEPES')); };
    const csendUjra = () => { clearTimeout(csendIdo); csendIdo = setTimeout(idoVege, CSEND_KORLAT_MS); };
    try { w = new Worker(new URL('./felismero-worker.js', import.meta.url), { type: 'module' }); }
    catch (e) { bukik(e); return; }
    csendUjra();
    felsoIdo = setTimeout(idoVege, FELSO_KORLAT_MS);
    w.onmessage = (e) => {
      const m = e.data;
      if (m.tipus === 'halad') { csendUjra(); jelez(m.fazis, m.szazalek); }
      else if (m.tipus === 'kesz') { lezar(); ok(m); }
      else if (m.tipus === 'hiba') { lezar(); bukik(new Error(m.uzenet)); }
    };
    w.onerror = (e) => { lezar(); bukik(new Error((e && e.message) || 'worker-hiba')); };
    const masolat = pcm.slice();   // az eredetit a csendkeresés már használta
    // 12-13 valódi telefonos mérés (tiszta beszéd): telefonon a CPU (wasm) gyorsabb és pontosabb, mint a WebGPU → ott mindig wasm
    const eszkoz = alapEszkoz({ mobil: navigator.userAgentData ? navigator.userAgentData.mobile : undefined, ua: navigator.userAgent });
    w.postMessage({ tipus: 'indit', pcm: masolat, nyelv, modell, eszkoz }, [masolat.buffer]);
  });
}

async function vanWebGpu() {
  try { return !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; }
}

// ── a teljes feldolgozás ─────────────────────────────────────────────────────────
async function feldolgoz() {
  if (st.busy || renderAllapot.fut || !st.file) return;
  const gen = ++st.gen;
  const file = st.file;
  st.busy = true;
  gombokFrissit();
  el.eredmeny.hidden = true; eredmenyUzenet('');
  eloLeallit();
  clearTimeout(renderAllapot.idozito);
  renderAllapot.kesz = null;
  st.visszavont = new Set(); st.szerk = {}; st.szavak = []; st.cs = []; st.tiszta = null;
  const felirat = el.felirat.checked;
  const tisztitas = el.tisztit.checked;
  savok = savokValaszt(felirat, tisztitas);
  el.haladDoboz.hidden = false;
  uzenet(file.name + ' · ' + mmss(st.hosszS), 'info');
  let figyelmeztetes = '', tisztitFigy = '';
  try {
    halad('hang', 0);
    await kovKocka();
    const h = await hangKinyer(file, { teljes: tisztitas });
    if (gen !== st.gen) return;
    st.hosszS = h.hosszS || st.hosszS;
    st.megt = [{ start: 0, end: st.hosszS }];
    if (h.pcm.length) {
      halad('csend', 0);
      await kovKocka();
      st.cs = csendek(rmsAblakok(h.pcm, MINTA_HZ, ABLAK_S), ABLAK_S, el.ero.value);
      st.megt = megtartottSzakaszok();
      // 🎧 a hang tisztítása: a KIMENETI hangsávhoz; a csend- és átírás-lépés az eredetin fut (fent, lent). Hibánál / néma
      // kimenetnél az eredeti hang marad + figyelmeztető állapotsor (a tisztit() nem dob, csak megszakításkor).
      if (tisztitas && !(h.teljes && h.teljes.length)) tisztitFigy = S.hibak.tisztitHiba;   // a 48 kHz-es másolat nem készült el
      else if (tisztitas) {
        halad('tisztit', 0);
        const ctrl = new AbortController();
        st.tisztitCtrl = ctrl;
        try {
          const r = await tisztit(h.teljes, TISZTITO_HZ, ctrl.signal, (arany) => {
            if (gen === st.gen) halad('tisztit', arany, Math.round(arany * 100) + '%');
          });
          if (gen !== st.gen) return;
          if (r.ok) st.tiszta = { pcm: r.pcm, sampleRate: TISZTITO_HZ }; else tisztitFigy = S.hibak.tisztitHiba;
        } catch (e) {
          if (gen !== st.gen) return;       // új fájl / újraindítás: a megszakítás nem hiba
          tisztitFigy = S.hibak.tisztitHiba;
        } finally {
          if (st.tisztitCtrl === ctrl) st.tisztitCtrl = null;
        }
      }
      h.teljes = null;   // a ~35 MB-os 48 kHz-es másolat csak a tisztításhoz kellett — a renderelés előtt szabadulhat (a későbbi lépések h.pcm-et használják)
      if (felirat) {
        try {
          const modell = await modellValaszt();
          const nyelv = el.nyelv.value;
          const a = await atir(h.pcm, nyelv, modell, (fazis, szaz) => {
            if (gen !== st.gen) return;
            if (fazis === 'letoltes') halad('modell', szaz / 100, szaz + '%');
            else halad('felirat', szaz / 100, szaz + '%');
          });
          if (gen !== st.gen) return;
          st.szavak = beszedSzavak(a.szavak).map((s, i) => Object.assign({ id: i }, s));
          if (!st.szavak.length) figyelmeztetes = S.hibak.nincsBeszed;
        } catch (e) {
          if (gen !== st.gen) return;
          st.szavak = [];
          figyelmeztetes = S.hibak.nincsFelirat;   // a modell/motor nem jött le — a vágás felirat nélkül megy
        }
      }
    } else if (felirat) figyelmeztetes = S.hibak.nincsHang;
    eredmenyMutat(file, [figyelmeztetes, tisztitFigy].filter(Boolean).join(' '));
    await elsoRender(gen);
  } catch (e) {
    if (gen === st.gen) { uzenet(S.hibak.hiba, 'hiba'); el.haladDoboz.hidden = true; }
  } finally {
    if (gen === st.gen) { st.busy = false; gombokFrissit(); }
  }
}

/** A megtartott szakaszok a csendekből (a visszavont vágások nélkül); soha nem üres. */
function megtartottSzakaszok() {
  const aktiv = st.cs.filter((_, i) => !st.visszavont.has(i));
  const m = megtartott(aktiv, st.hosszS, RAHAGYAS_S);
  return m.length ? m : [{ start: 0, end: st.hosszS }];
}

// ── az eredmény-rész ─────────────────────────────────────────────────────────────
function eredmenyMutat(file, figyelmeztetes) {
  el.eredmeny.hidden = false;
  eredmenyUzenet(figyelmeztetes, figyelmeztetes ? 'info' : '');
  el.letolt.disabled = true; el.srt.disabled = true; el.megoszt.hidden = true; el.megosztInfo.hidden = true;
  eloKeszit(file);
  listakRajzol();
  el.allapot.textContent = '';
  try { el.eredmeny.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { /* nem kritikus */ }
}

/** A látogató javításaival és a vágásokkal számolt feliratsorok a VÁGOTT idővonalon. */
function aktSorok() {
  if (!el.felirat.checked || !st.szavak.length) return [];
  return sorokba(szavakAt(szavakSzerkesztve(st.szavak, st.szerk), st.megt));
}

function vagottHossz() { return st.megt.reduce((s, d) => s + d.end - d.start, 0); }

function listakRajzol() { szavakRajz(); vagasokRajz(); }

function szoSzoveg(sz) { return Object.prototype.hasOwnProperty.call(st.szerk, sz.id) ? st.szerk[sz.id] : sz.w; }

function szavakRajz() {
  el.szavak.textContent = '';
  const lathato = szavakAt(st.szavak, st.megt);   // csak azok a szavak, amelyek a vágás után is megvannak
  el.szavakDoboz.hidden = !lathato.length;
  lathato.forEach((sz) => {
    const gomb = document.createElement('button');
    gomb.type = 'button';
    const torolt = String(szoSzoveg(sz)).trim() === '';
    gomb.className = 'vg-szo' + (torolt ? ' vg-szo--torolt' : '');
    gomb.textContent = torolt ? sz.w : szoSzoveg(sz);
    gomb.addEventListener('click', () => szoSzerkeszt(gomb, sz));
    el.szavak.appendChild(gomb);
  });
}

function szoSzerkeszt(gomb, sz) {
  const be = document.createElement('input');
  be.type = 'text'; be.className = 'vg-szo-be';
  be.value = String(szoSzoveg(sz)).trim() === '' ? sz.w : szoSzoveg(sz);
  be.setAttribute('aria-label', S.szoSzerk);
  be.setAttribute('autocomplete', 'off'); be.setAttribute('autocapitalize', 'off'); be.setAttribute('spellcheck', 'false');
  gomb.replaceWith(be);
  be.focus(); be.select();
  let kesz = false;
  const vege = (ment) => {
    if (kesz) return;
    kesz = true;
    if (ment) {
      if (be.value === sz.w) delete st.szerk[sz.id]; else st.szerk[sz.id] = be.value;
    }
    szavakRajz();
    valtozas();
  };
  be.addEventListener('keydown', (e) => { if (e.key === 'Enter') vege(true); else if (e.key === 'Escape') vege(false); });
  be.addEventListener('blur', () => vege(true));
}

function vagasokRajz() {
  el.vagasok.textContent = '';
  const db = st.cs.length - st.visszavont.size;
  el.vagasInfo.textContent = st.cs.length
    ? S.vagasInfo.replace('{n}', String(db)).replace('{a}', mmss(st.hosszS)).replace('{b}', mmss(vagottHossz()))
    : S.nincsVagas;
  st.cs.forEach((c, i) => {
    const megtartva = st.visszavont.has(i);
    const li = document.createElement('li');
    li.className = 'vg-vagas' + (megtartva ? ' vg-vagas--megtartva' : '');
    const szoveg = document.createElement('span');
    szoveg.textContent = mmss(c.start) + '–' + mmss(c.end) + ' · ' + (c.end - c.start).toFixed(1) + ' s';
    const gomb = document.createElement('button');
    gomb.type = 'button'; gomb.className = 'vg-vagas-gomb';
    gomb.textContent = megtartva ? '✂️' : '🗑️';
    gomb.setAttribute('aria-label', megtartva ? S.vagdKi : S.tartsd);
    gomb.addEventListener('click', () => {
      if (st.visszavont.has(i)) st.visszavont.delete(i); else st.visszavont.add(i);
      st.megt = megtartottSzakaszok();
      listakRajzol();
      eloPoziciora();
      valtozas();
    });
    li.appendChild(szoveg); li.appendChild(gomb);
    el.vagasok.appendChild(li);
  });
}

/** Bármilyen változás (szó, vágás, stílus, felirat be/ki): előnézet újra, SRT frissül, a videó újrakészül. */
function valtozas() {
  el.srt.disabled = aktSorok().length === 0;
  el.letolt.disabled = true;
  el.megoszt.hidden = true;
  eloRajzol();
  renderKer(false);
}

// ── az előnézet: a forrásvideó + a felirat a vásznon, a kivágott részek átugrásával ─────────────
const elo = { video: null, url: '', ctx: null, w: 0, h: 0, raf: 0, huz: false, hiba: false };

function eloKeszit(file) {
  eloLeallit();
  elo.hiba = false;
  el.vaszon.parentNode.hidden = false; el.play.parentNode.hidden = false;
  const video = document.createElement('video');
  video.playsInline = true; video.preload = 'auto';
  video.setAttribute('playsinline', '');
  video.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';
  elo.url = URL.createObjectURL(file);
  video.src = elo.url;
  video.addEventListener('loadedmetadata', () => {
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
    const k = Math.min(1, ELO_MAX / Math.max(vw, vh));
    elo.w = Math.max(2, Math.round(vw * k)); elo.h = Math.max(2, Math.round(vh * k));
    el.vaszon.width = elo.w; el.vaszon.height = elo.h;
    elo.ctx = el.vaszon.getContext('2d');
    eloPoziciora();
  });
  video.addEventListener('seeked', eloRajzol);
  video.addEventListener('loadeddata', eloRajzol);
  video.addEventListener('ended', () => { eloMegall(); });
  video.addEventListener('error', () => {
    elo.hiba = true;
    el.vaszon.parentNode.hidden = true; el.play.parentNode.hidden = true;
    eredmenyUzenet((el.eredmenyUzenet.textContent ? el.eredmenyUzenet.textContent + ' ' : '') + S.hibak.nincsElonezet, 'info');
  });
  elo.video = video;
  document.body.appendChild(video);
}

function eloLeallit() {
  cancelAnimationFrame(elo.raf);
  if (elo.video) { try { elo.video.pause(); } catch (e) { /* nem kritikus */ } elo.video.removeAttribute('src'); elo.video.load(); elo.video.remove(); }
  if (elo.url) URL.revokeObjectURL(elo.url);
  elo.video = null; elo.url = ''; elo.ctx = null;
  el.play.firstElementChild.textContent = '▶';
}

function eloPoziciora() {
  if (!elo.video || elo.hiba) return;
  const t = elo.video.currentTime;
  if (!st.megt.some((d) => t >= d.start && t < d.end)) elo.video.currentTime = (st.megt.find((d) => d.start >= t) || st.megt[0]).start;
  eloRajzol();
}

function eloRajzol() {
  const v = elo.video;
  if (!v || !elo.ctx || elo.hiba || !v.videoWidth) return;
  const c = elo.ctx;
  c.fillStyle = '#000'; c.fillRect(0, 0, elo.w, elo.h);
  try { c.drawImage(v, 0, 0, elo.w, elo.h); } catch (e) { /* a kocka még nem kész */ }
  const t = atszamol(v.currentTime, st.megt);
  const ossz = vagottHossz();
  const sorok = aktSorok();
  if (t !== null && sorok.length) feliratRajzol(c, aktivSor(sorok, t), t, st.stilus, elo.w, elo.h);
  const tt = t === null ? 0 : t;
  el.ido.textContent = mmss(tt) + ' / ' + mmss(ossz);
  if (!elo.huz) el.poz.value = String(ossz > 0 ? Math.round(tt / ossz * 1000) : 0);
}

function eloLep() {
  const v = elo.video;
  if (!v || v.paused) return;
  const t = v.currentTime;
  if (!st.megt.some((d) => t >= d.start && t < d.end)) {
    const kov = st.megt.find((d) => d.start >= t);
    if (kov) v.currentTime = kov.start;       // a kivágott részt átugorjuk
    else { eloMegall(); v.currentTime = st.megt[0].start; eloRajzol(); return; }
  }
  eloRajzol();
  elo.raf = requestAnimationFrame(eloLep);
}

function eloMegall() {
  cancelAnimationFrame(elo.raf);
  if (elo.video) elo.video.pause();
  el.play.firstElementChild.textContent = '▶';
  el.play.setAttribute('aria-label', S.play);
}

el.play.addEventListener('click', () => {
  const v = elo.video;
  if (!v || elo.hiba) return;
  if (!v.paused) { eloMegall(); return; }
  eloPoziciora();
  const p = v.play();
  if (p && p.catch) p.catch(() => { eloMegall(); /* a böngésző nem engedte — a gomb visszaáll, a következő koppintás újra próbálja */ });
  el.play.firstElementChild.textContent = '⏸';
  el.play.setAttribute('aria-label', S.pause);
  cancelAnimationFrame(elo.raf);
  elo.raf = requestAnimationFrame(eloLep);
});
el.poz.addEventListener('pointerdown', () => { elo.huz = true; });
// M1: touch-görgetésnél pointerup helyett pointercancel jön — e nélkül a csúszka „befagyott”
['pointerup', 'pointercancel', 'change', 'blur'].forEach((ev) => el.poz.addEventListener(ev, () => { elo.huz = false; }));
el.poz.addEventListener('input', () => {
  if (!elo.video || elo.hiba) return;
  elo.video.currentTime = forrasIdo(Number(el.poz.value) / 1000 * vagottHossz(), st.megt);
});

// ── a kész videó: az első renderelés a fő haladás-sávon, a későbbiek (javítás után) a háttérben ──────
function renderKulcs() { return JSON.stringify([st.megt, aktSorok().map((s) => [s.start, s.end, s.szavak.map((x) => x.w)]), st.stilus]); }

function letoltAllapot() {
  const k = renderAllapot.kesz;
  const friss = !!k && k.kulcs === renderKulcs() && !renderAllapot.fut;
  el.letolt.disabled = !friss;
  if (friss) {
    el.allapot.textContent = S.kesz;
    const tud = typeof navigator.canShare === 'function' && navigator.canShare({ files: [k.fajl] });
    el.megoszt.hidden = !tud; el.megosztInfo.hidden = !!tud;
  }
  el.srt.disabled = aktSorok().length === 0;
  gombokFrissit();
}

function renderKer(azonnal) {
  clearTimeout(renderAllapot.idozito);
  renderLeallit();                          // a futó, már elavult renderelés leáll (I5)
  el.allapot.textContent = S.frissit;
  const gen = st.gen;
  const indit = () => {
    if (gen !== st.gen) return;
    // a leállított renderelés még kiléphet — megvárjuk, különben ez a kérés elveszne
    if (renderAllapot.fut) { renderAllapot.idozito = setTimeout(indit, 150); return; }
    renderMenet(false, gen);
  };
  renderAllapot.idozito = setTimeout(indit, azonnal ? 0 : 900);
}

async function elsoRender(gen) {
  halad('render', 0);
  await renderMenet(true, gen);
  if (gen === st.gen) el.haladDoboz.hidden = true;
}

async function renderMenet(elso, gen) {
  if (renderAllapot.fut) return;
  renderAllapot.fut = true;
  gombokFrissit();
  try {
    for (;;) {
      if (gen !== st.gen) return;
      const kulcs = renderKulcs();
      if (renderAllapot.kesz && renderAllapot.kesz.kulcs === kulcs) break;
      const megt = st.megt, sorok = aktSorok(), stilus = st.stilus, file = st.file, tiszta = st.tiszta;
      // I5: az elavult kész videót a renderelés ELŐTT eldobjuk (telefonon különben ~3× a kimenet mérete a csúcs)
      renderAllapot.kesz = null;
      const ctrl = new AbortController();
      renderAllapot.ctrl = ctrl;
      const blob = await renderel(file, megt, sorok, stilus, (x) => {
        if (gen !== st.gen || ctrl.signal.aborted) return;
        if (elso) halad('render', x, Math.round(x * 100) + '%');
        else el.allapot.textContent = S.frissit + ' ' + Math.round(x * 100) + '%';
      }, ctrl.signal, tiszta);
      if (renderAllapot.ctrl === ctrl) renderAllapot.ctrl = null;
      if (gen !== st.gen || ctrl.signal.aborted) return;
      renderAllapot.kesz = { kulcs, blob, fajl: new File([blob], 'video.mp4', { type: 'video/mp4' }) };
      elso = false;
    }
  } catch (e) {
    // a leállított (elavult) renderelés nem hiba: az új kérés (renderKer) indítja a következőt
    if (e && e.name === 'AbortError') { /* megszakítva */ }
    else if (gen === st.gen) { eredmenyUzenet(S.hibak.hiba, 'hiba'); el.allapot.textContent = ''; }
  } finally {
    renderAllapot.fut = false;
    if (gen === st.gen) letoltAllapot(); else gombokFrissit();
  }
}

// ── letöltés, SRT, megosztás ─────────────────────────────────────────────────────
function alapNev() { return (st.file ? st.file.name : 'video').replace(/\.[^.]+$/, '') || 'video'; }

el.letolt.addEventListener('click', () => {
  const k = renderAllapot.kesz;
  if (k && k.kulcs === renderKulcs()) mentes(k.blob, alapNev() + '-cut.mp4');
});
el.srt.addEventListener('click', () => {
  const sorok = aktSorok();
  if (sorok.length) mentes(new Blob([srt(sorok)], { type: 'application/x-subrip;charset=utf-8' }), alapNev() + '.srt');
});
el.megoszt.addEventListener('click', () => {
  const k = renderAllapot.kesz;
  if (!k || !navigator.share) return;
  navigator.share({ files: [k.fajl] }).catch(() => { /* a látogató megszakította vagy a böngésző nem engedte */ });
});

// ── a beállítások és az indítás ──────────────────────────────────────────────────
el.stilus.addEventListener('click', (e) => {
  const gomb = e.target.closest ? e.target.closest('[data-stilus]') : null;
  if (!gomb) return;
  st.stilus = gomb.getAttribute('data-stilus');
  Array.prototype.forEach.call(el.stilus.querySelectorAll('[data-stilus]'), (g) => g.setAttribute('aria-pressed', g === gomb ? 'true' : 'false'));
  if (!el.eredmeny.hidden) valtozas();
});
el.felirat.addEventListener('change', () => { modellInfoFrissit(); if (!el.eredmeny.hidden) { listakRajzol(); valtozas(); } });
el.fajl.addEventListener('change', fajlValasztva);
el.indit.addEventListener('click', feldolgoz);

gombokFrissit();
if (el.fajl.files && el.fajl.files[0]) fajlValasztva();   // a böngésző visszatöltötte az előző választást
