// 🎬 Videóvágó — a /video-cutter lap vezérlője (2026-12-05, Task 5).
// A lapba ágyazott ES5-betöltő tölti be (core/videovago-oldal.js), CSAK a képesség-ellenőrzés után.
// A videó a látogató gépén marad: a fájlt a böngésző és a Mediabunny helyben olvassa, a felismerő
// workerbe csak a hangminták mennek, a hálózaton csak a modell (Hugging Face) és az ORT-motor jön le.
// SEMMI nem tárolódik (se localStorage, se IndexedDB, se szerver) a modell böngésző-gyorsítótárán kívül.
//
// A lánc (a fejleszto.html szerint): hangKinyer → csendek → megtartott → worker → beszedSzavak →
// szavakAt → sorokba → renderel. Üres hang vagy nulla szó = „nincs beszéd” ág: a vágás és a letöltés
// felirat nélkül is működik. A modell a mag `alapModell()` döntése (WebGPU: base, egyébként tiny) —
// egyetlen hely, a telefonos mérés (Task 4 kapu) egy sorban átállíthatja.
// Terv: docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md
import { hangKinyer, MINTA_HZ } from './hang.js';
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import {
  rmsAblakok, csendek, megtartott, atszamol, forrasIdo, szavakAt, szavakSzerkesztve, sorokba, srt,
  beszedSzavak, aktivSor, korlatEllenor, alapModell, RAHAGYAS_S
} from './mag.js';
import { feliratRajzol } from './felirat-rajz.js';
import { renderel } from './kodolo.js';

const $ = (id) => document.getElementById(id);
const S = JSON.parse($('vgSz').textContent);   // a lap szövegei (nyelvenként az oldal adja)
const ABLAK_S = 0.02;
const ELO_MAX = 720;                            // az előnézet-vászon hosszabbik oldala (a kész videó felbontásától független)

// az összhaladás sávjai (%): a felirat nélküli futásnál a renderelés kapja a felirat helyét
const SAVOK = { hang: [0, 6], csend: [6, 10], modell: [10, 40], felirat: [40, 85], render: [85, 100] };
const SAVOK_FELIRAT_NELKUL = Object.assign({}, SAVOK, { render: [10, 100] });

const el = {
  fajl: $('vgFajl'), uzenet: $('vgUzenet'), ero: $('vgEro'), nyelv: $('vgNyelv'), felirat: $('vgFelirat'), stilus: $('vgStilus'),
  indit: $('vgIndit'), haladDoboz: $('vgHaladDoboz'), haladSzoveg: $('vgHaladSzoveg'), halad: $('vgHalad'),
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
  szavak: [], szerk: {}                       // a felismert szavak (id-vel), a látogató javításai { id: szöveg }
};
const renderAllapot = { fut: false, idozito: null, kesz: null };   // kesz: { kulcs, blob, fajl }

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
function gombokFrissit() {
  const dolgozik = st.busy || renderAllapot.fut;
  el.fajl.disabled = dolgozik;
  el.indit.disabled = dolgozik || !st.file;
}

// ── haladás ──────────────────────────────────────────────────────────────────
let savok = SAVOK;
function halad(fazis, arany, kiegeszites) {
  const [a, b] = savok[fazis];
  const szaz = Math.max(0, Math.min(100, Math.round(a + (b - a) * Math.max(0, Math.min(1, arany)))));
  el.halad.setAttribute('aria-valuenow', String(szaz));
  el.halad.firstElementChild.style.width = szaz + '%';
  el.haladSzoveg.textContent = S.fazis[fazis] + (kiegeszites ? ' ' + kiegeszites : '');
}

// ── képesség-ellenőrzés a fájl kiválasztásakor (a modell-letöltés ELŐTT) ─────────────────
async function fajlHossz(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const video = await input.getPrimaryVideoTrack();
  if (!video) throw new Error('NINCS_VIDEO');
  return input.computeDuration();
}

function reset() {
  st.gen++;
  st.busy = false;
  st.file = null; st.hosszS = 0; st.cs = []; st.visszavont = new Set(); st.megt = []; st.szavak = []; st.szerk = {};
  renderAllapot.kesz = null;
  clearTimeout(renderAllapot.idozito);
  eloLeallit();
  el.eredmeny.hidden = true; el.haladDoboz.hidden = true;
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
  let hossz;
  try { hossz = await fajlHossz(file); } catch (e) { hossz = 0; }
  if (sorszam !== st.valasztas) return;
  if (!(hossz > 0)) { uzenet(S.hibak.nemVideo, 'hiba'); return; }
  const k = korlatEllenor(hossz, file.size);
  if (!k.ok) { uzenet(k.kod === 'HOSSZ' ? S.hibak.hosszu : S.hibak.nagy, 'hiba'); return; }
  st.file = file; st.hosszS = hossz;
  uzenet(file.name + ' · ' + mmss(hossz), 'info');
  gombokFrissit();
}

// ── beszédfelismerés külön workerben (4 perc csend / 15 perc felső korlát, mint a próbalapon) ─────
const CSEND_KORLAT_MS = 4 * 60 * 1000;
const FELSO_KORLAT_MS = 15 * 60 * 1000;

function atir(pcm, nyelv, modell, jelez) {
  return new Promise((ok, bukik) => {
    let w, csendIdo = null, felsoIdo = null;
    const lezar = () => { clearTimeout(csendIdo); clearTimeout(felsoIdo); try { w && w.terminate(); } catch (e) { /* már leállt */ } };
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
    w.postMessage({ tipus: 'indit', pcm: masolat, nyelv, modell }, [masolat.buffer]);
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
  renderAllapot.kesz = null;
  st.visszavont = new Set(); st.szerk = {}; st.szavak = []; st.cs = [];
  const felirat = el.felirat.checked;
  savok = felirat ? SAVOK : SAVOK_FELIRAT_NELKUL;
  el.haladDoboz.hidden = false;
  uzenet(file.name + ' · ' + mmss(st.hosszS), 'info');
  let figyelmeztetes = '';
  try {
    halad('hang', 0);
    await kovKocka();
    const h = await hangKinyer(file);
    if (gen !== st.gen) return;
    st.hosszS = h.hosszS || st.hosszS;
    st.megt = [{ start: 0, end: st.hosszS }];
    if (h.pcm.length) {
      halad('csend', 0);
      await kovKocka();
      st.cs = csendek(rmsAblakok(h.pcm, MINTA_HZ, ABLAK_S), ABLAK_S, el.ero.value);
      st.megt = megtartottSzakaszok();
      if (felirat) {
        try {
          const modell = alapModell({ webgpu: await vanWebGpu() });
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
    eredmenyMutat(file, figyelmeztetes);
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
el.poz.addEventListener('pointerup', () => { elo.huz = false; });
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
  el.allapot.textContent = S.frissit;
  renderAllapot.idozito = setTimeout(() => { renderMenet(false, st.gen); }, azonnal ? 0 : 900);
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
      const megt = st.megt, sorok = aktSorok(), stilus = st.stilus, file = st.file;
      const blob = await renderel(file, megt, sorok, stilus, (x) => {
        if (gen !== st.gen) return;
        if (elso) halad('render', x, Math.round(x * 100) + '%');
        else el.allapot.textContent = S.frissit + ' ' + Math.round(x * 100) + '%';
      });
      if (gen !== st.gen) return;
      renderAllapot.kesz = { kulcs, blob, fajl: new File([blob], 'video.mp4', { type: 'video/mp4' }) };
      elso = false;
    }
  } catch (e) {
    if (gen === st.gen) { eredmenyUzenet(S.hibak.hiba, 'hiba'); el.allapot.textContent = ''; }
  } finally {
    renderAllapot.fut = false;
    if (gen === st.gen) letoltAllapot(); else gombokFrissit();
  }
}

// ── letöltés, SRT, megosztás ─────────────────────────────────────────────────────
function alapNev() { return (st.file ? st.file.name : 'video').replace(/\.[^.]+$/, '') || 'video'; }

function mentes(blob, nev) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nev;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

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
el.felirat.addEventListener('change', () => { if (!el.eredmeny.hidden) { listakRajzol(); valtozas(); } });
el.fajl.addEventListener('change', fajlValasztva);
el.indit.addEventListener('click', feldolgoz);

gombokFrissit();
if (el.fajl.files && el.fajl.files[0]) fajlValasztva();   // a böngésző visszatöltötte az előző választást
