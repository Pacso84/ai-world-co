// 🎬 Videóvágó — telefonos sebességpróba (0. kapu, 2026-12-05, Task 4).
// Sorban lemér mindent, amiből a döntés születik (A-út: base modell / tiny / C-út), és egy kimásolható
// szövegdobozba írja. SEMMIT nem küld el: a videó a telefonon marad, csak a modellek töltődnek le.
// Minden lépés maga fogja el a hibáját („hiba_<lépés>: …” sor), így egy bukó lépés mellett is lesznek számok.
import { hangKinyer, MINTA_HZ } from './hang.js';
import { rmsAblakok, csendek, megtartott, szavakAt, sorokba, beszedSzavak, kepessegek, korlatEllenor, RAHAGYAS_S, probaSzoveg, idotullepesSzoveg } from './mag.js';
import { renderel } from './kodolo.js';
import { mentes } from './mentes.js';   // ugyanaz a letöltési út, mint a kész eszközben (vago.js)

const $ = (id) => document.getElementById(id);
const ABLAK_S = 0.02;
const ERO = 'kozepes';
const VERZIO = 'proba-4';

const par = [];                       // [kulcs, érték] — a szövegdoboz forrása
function ir(kulcs, ertek) { par.push([kulcs, ertek]); $('eredmeny').value = probaSzoveg(par); $('masol').disabled = false; }
function allapot(s) { $('allapot').textContent = s; }
const kerek = (x) => Math.round(x);
const mb = (b) => +(b / 1048576).toFixed(2);
const hibaSzoveg = (e) => String((e && e.message) || e);

/** Egy mérési lépés: a saját hibáját a dobozba írja, és a lánc megy tovább. */
async function lepes(nev, fn) {
  try { return await fn(); }
  catch (e) { ir('hiba_' + nev, hibaSzoveg(e)); return undefined; }
}

/** Egy átírás időkorlátai: a CSEND (két jelzés közti idő; minden halad-üzenet újraindítja, így a lassú letöltés nem bukik el) és az abszolút felső korlát. */
const CSEND_KORLAT_MS = 4 * 60 * 1000;
const FELSO_KORLAT_MS = 15 * 60 * 1000;
/** Gépi próbához felülbírálható: window.PROBA_KORLAT = { csendMs, felsoMs } — alapból nincs beállítva. */
function korlatok() {
  const k = globalThis.PROBA_KORLAT || {};
  return { csend: k.csendMs > 0 ? k.csendMs : CSEND_KORLAT_MS, felso: k.felsoMs > 0 ? k.felsoMs : FELSO_KORLAT_MS };
}

/** Átírás külön workerben; visszaadja: az összidőt, a betöltésre (modell + motor) ment időt és a backendet. */
function atir(pcm, modell, eszkoz, kiir) {
  return new Promise((ok, bukik) => {
    const t0 = performance.now();
    const kor = korlatok();
    let elsoAtiras = null;
    let utolsoFazis = null, utolsoSzaz = null;
    let csendIdo = null, felsoIdo = null;
    let w;
    // minden kimenetnél leállítjuk az időzítőket és a workert (a lefagyott worker is megáll)
    const lezar = () => { clearTimeout(csendIdo); clearTimeout(felsoIdo); try { w && w.terminate(); } catch (e) { /* már leállt */ } };
    const idoVege = (ok2) => { lezar(); bukik(new Error(idotullepesSzoveg(utolsoFazis, utolsoSzaz, ok2))); };
    const csendUjra = () => { clearTimeout(csendIdo); csendIdo = setTimeout(() => idoVege('csend'), kor.csend); };
    try { w = new Worker(new URL('./felismero-worker.js', import.meta.url), { type: 'module' }); }
    catch (e) { return bukik(e); }
    csendUjra();
    felsoIdo = setTimeout(() => idoVege('felso'), kor.felso);
    w.onmessage = (e) => {
      const m = e.data;
      if (m.tipus === 'halad') {
        csendUjra();
        utolsoFazis = m.fazis; utolsoSzaz = m.szazalek;
        if (m.fazis === 'atiras' && elsoAtiras === null) elsoAtiras = performance.now();
        kiir(m.fazis === 'letoltes' ? 'modell letöltése/betöltése ' + m.szazalek + '%' : 'átírás ' + m.szazalek + '%');
      } else if (m.tipus === 'kesz') {
        lezar();
        const vege = performance.now();
        ok({ szavak: m.szavak, backend: m.backend, osszesMs: kerek(vege - t0), betoltesMs: kerek((elsoAtiras || vege) - t0), atirasMs: kerek(vege - (elsoAtiras || t0)) });
      } else if (m.tipus === 'hiba') { lezar(); bukik(new Error(m.uzenet)); }
    };
    w.onerror = (e) => { lezar(); bukik(new Error((e && e.message) || 'worker-hiba (a modul vagy a motor nem töltődött be)')); };
    const masolat = pcm.slice();   // az eredetit a többi mérés is használja
    w.postMessage({ tipus: 'indit', pcm: masolat, nyelv: 'auto', modell, eszkoz }, [masolat.buffer]);
  });
}

async function tarhely() {
  try { const b = await navigator.storage.estimate(); return b && b.usage; } catch (e) { return undefined; }
}

/** A teljes próba egy fájlra. Visszaadja a kulcs→érték párokat (a window.probaEredmeny-be is kerül). */
async function futtat(file) {
  par.length = 0;
  $('eredmeny').value = '';
  $('ki').hidden = true;
  const T0 = performance.now();
  let csucsMem = 0;
  const memFigy = setInterval(() => {
    const m = performance.memory;
    if (m && m.usedJSHeapSize > csucsMem) csucsMem = m.usedJSHeapSize;
  }, 300);
  let wake = null;
  try { if (navigator.wakeLock) wake = await navigator.wakeLock.request('screen'); } catch (e) { wake = null; }

  ir('verzio', VERZIO);
  ir('datum', new Date().toISOString());
  ir('oldal', location.href.split('?')[0]);

  // 1) képességek
  await lepes('kepessegek', async () => {
    ir('hianyzo_kepessegek', kepessegek(globalThis).join(', ') || '(nincs)');
    ir('navigator.gpu', navigator.gpu ? 'van' : 'nincs');
    let adapter = 'nincs';
    if (navigator.gpu) { try { adapter = (await navigator.gpu.requestAdapter()) ? 'van' : 'nincs (null)'; } catch (e) { adapter = 'hiba: ' + hibaSzoveg(e); } }
    ir('webgpu_adapter', adapter);
    ir('crossOriginIsolated', globalThis.crossOriginIsolated);
    ir('hardwareConcurrency', navigator.hardwareConcurrency);
    ir('deviceMemory_GB', navigator.deviceMemory);
    ir('kepernyo_ebren_tartva', wake ? 'igen' : 'nem');
    ir('canShare_fuggveny', typeof navigator.canShare === 'function' ? 'van' : 'nincs');
    ir('navigator_share', typeof navigator.share === 'function' ? 'van' : 'nincs');
    // a megosztás kis fájllal (a futás végén a kész videóval is: canShare_fajl)
    let kicsi = 'nem (nincs navigator.canShare)';
    if (typeof navigator.canShare === 'function') {
      try { kicsi = navigator.canShare({ files: [new File(['proba'], 'proba.mp4', { type: 'video/mp4' })] }) ? 'igen' : 'nem'; }
      catch (e) { kicsi = 'hiba: ' + hibaSzoveg(e); }
    }
    ir('canShare_kis_fajl', kicsi);
    ir('userAgent', navigator.userAgent);
  });

  ir('video_fajl', file.name);
  ir('video_MB', mb(file.size));
  const tarhelyElotte = await tarhely();

  // 2) hang kinyerése
  allapot('1/5 hangkinyerés…');
  let h;
  const hangMs = await lepes('hang', async () => {
    const t = performance.now();
    h = await hangKinyer(file);
    return kerek(performance.now() - t);
  });
  let megt = null;
  if (h) {
    ir('video_hossz_s', +h.hosszS.toFixed(2));
    ir('korlat_180s_300MB', korlatEllenor(h.hosszS, file.size).ok ? 'belefér' : korlatEllenor(h.hosszS, file.size).kod);
    ir('hang_ms', hangMs);
    ir('hang_minta_db', h.pcm.length + ' (' + MINTA_HZ + ' Hz)');
    await lepes('csendkeres', async () => {
      const cs = csendek(rmsAblakok(h.pcm, MINTA_HZ, ABLAK_S), ABLAK_S, ERO);
      megt = megtartott(cs, h.hosszS, RAHAGYAS_S);
      ir('csendek_db', cs.length);
      ir('megtartott_szakasz_db', megt.length);
      ir('vagott_hossz_s', +megt.reduce((s, d) => s + d.end - d.start, 0).toFixed(2));
    });
    if (!megt) megt = [{ start: 0, end: h.hosszS }];
  }

  // 3) átírások: tiny, base, tiny CPU-n kényszerítve (a Facebook-app böngészőjében valószínűleg nincs WebGPU)
  const sorok = {};
  let baseNet = null, baseOssz = null;
  if (h && h.pcm.length) {
    const kor = [['tiny', 'tiny', undefined, 2], ['base', 'base', undefined, 3], ['tiny_cpu', 'tiny', 'wasm', 4]];
    for (const [elo, modell, eszkoz, n] of kor) {
      allapot(n + '/5 átírás (' + elo + ')…');
      const r = await lepes('atiras_' + elo, () => atir(h.pcm, modell, eszkoz, (s) => allapot(n + '/5 átírás (' + elo + '): ' + s)));
      if (!r) continue;
      ir(elo + '_backend', r.backend);
      ir(elo + '_osszes_ms', r.osszesMs);
      ir(elo + '_betoltes_ms', r.betoltesMs);
      ir(elo + '_atiras_ms', r.atirasMs);
      const sz = beszedSzavak(r.szavak);
      ir(elo + '_szavak_db', sz.length);
      ir(elo + '_szoveg_eleje', sz.map((s) => s.w).join(' ').slice(0, 120));
      if (elo === 'base') { baseNet = r.atirasMs; baseOssz = r.osszesMs; sorok.base = sorokba(szavakAt(sz, megt)); }
      if (elo === 'tiny' && !sorok.tiny) sorok.tiny = sorokba(szavakAt(sz, megt));
    }
  }
  const tarhelyUtana = await tarhely();
  if (tarhelyElotte !== undefined && tarhelyUtana !== undefined) ir('tarhely_nott_MB', mb(tarhelyUtana - tarhelyElotte));

  // 4) renderelés (felirattal: a base átírás sorai, ha nincs, a tiny-é)
  allapot('5/5 renderelés…');
  let kiBlob = null, renderMs = null;
  await lepes('render', async () => {
    if (!megt) throw new Error('nincs megtartott szakasz-lista (a hangkinyerés nem sikerült)');
    const t = performance.now();
    let utolso = -1;
    kiBlob = await renderel(file, megt, sorok.base || sorok.tiny || [], 'klasszikus', (x) => {
      const sz = Math.floor(x * 10) * 10;
      if (sz !== utolso) { utolso = sz; allapot('5/5 renderelés ' + sz + '%'); }
    });
    renderMs = kerek(performance.now() - t);
    ir('render_ms', renderMs);
    ir('kimenet_MB', mb(kiBlob.size));
    ir('kimenet_tipus', kiBlob.type || 'n/a');
    $('ki').src = URL.createObjectURL(kiBlob);
    $('ki').hidden = false;
    await new Promise((ok) => { $('ki').onloadedmetadata = ok; $('ki').onerror = ok; setTimeout(ok, 5000); });
    ir('kimenet_hossz_s', +($('ki').duration || 0).toFixed(2));
    ir('kimenet_meret', $('ki').videoWidth + 'x' + $('ki').videoHeight);
  });

  // 5) megosztás-képesség a kész fájllal
  await lepes('canShare', async () => {
    if (!kiBlob) { ir('canShare_fajl', 'n/a (nincs kimenet)'); return; }
    if (typeof navigator.canShare !== 'function') { ir('canShare_fajl', 'nem (nincs navigator.canShare)'); return; }
    const f = new File([kiBlob], 'proba.mp4', { type: kiBlob.type || 'video/mp4' });
    ir('canShare_fajl', navigator.canShare({ files: [f] }) ? 'igen' : 'nem');
  });

  // 6) összegzés — a döntési mérce: hang + base átírás + renderelés ≤ ~180 s egy 60 s-os videóra
  if (hangMs !== undefined && baseOssz !== null && renderMs !== null) {
    ir('osszes_ms_hang_base_render', hangMs + baseOssz + renderMs);
    ir('osszes_ms_modellbetoltes_nelkul', hangMs + baseNet + renderMs);
  }
  clearInterval(memFigy);
  const pm = performance.memory;
  ir('csucs_js_memoria_MB', pm ? mb(Math.max(csucsMem, pm.usedJSHeapSize)) : 'n/a (nincs performance.memory; a workerek memóriája amúgy sem látszik)');
  ir('teljes_futas_ms', kerek(performance.now() - T0));
  try { if (wake) await wake.release(); } catch (e) { /* a képernyő-zár elengedése nem kritikus */ }
  $('letoltesProba').hidden = false;
  allapot('Kész. Próbáld ki lent a letöltést is, aztán másold ki az eredményt, és küldd vissza.');
  window.probaEredmeny = par.slice();
  return par.slice();
}
window.probaFuttat = futtat;   // automatikus próbához (nincs fájlválasztó)

$('indit').onclick = async () => {
  const f = $('fajl').files[0];
  if (!f) { allapot('Előbb válassz egy videót.'); return; }
  $('indit').disabled = true; $('masol').disabled = true;
  try { await futtat(f); }
  catch (e) { ir('hiba_futas', hibaSzoveg(e)); allapot('A mérés hibával megállt — az eddigi eredmény lent látszik.'); }
  $('indit').disabled = false; $('masol').disabled = false;
};

$('masol').onclick = async () => {
  const t = $('eredmeny');
  try { await navigator.clipboard.writeText(t.value); allapot('Kimásolva a vágólapra.'); return; } catch (e) { /* tartalék: kijelölés + másolás */ }
  try {
    t.removeAttribute('readonly'); t.focus(); t.select(); t.setSelectionRange(0, t.value.length);
    const ok = document.execCommand('copy');
    t.setAttribute('readonly', '');
    allapot(ok ? 'Kimásolva a vágólapra.' : 'A doboz ki van jelölve — nyomd hosszan, és válaszd a Másolás-t.');
  } catch (e2) { allapot('A doboz ki van jelölve — nyomd hosszan, és válaszd a Másolás-t.'); }
};

// 12-06 (záró átnézés I1): blob-letöltés próba — a Facebook-app belső böngészője a blob-letöltést gyakran elnyeli.
$('letoltBtn').onclick = () => {
  try {
    mentes(new Blob(['AI World videóvágó — letöltés-próba ' + new Date().toISOString()], { type: 'text/plain' }), 'aiworld-letoltes-proba.txt');
    ir('blob_letoltes_inditva', 'igen');
  } catch (e) { ir('blob_letoltes_inditva', 'hiba: ' + hibaSzoveg(e)); }
  $('letoltKerdes').hidden = false;
};
$('letoltIgen').onclick = () => { ir('blob_letoltes_megjelent', 'igen (a user szerint)'); $('letoltKerdes').hidden = true; };
$('letoltNem').onclick = () => { ir('blob_letoltes_megjelent', 'nem (a user szerint)'); $('letoltKerdes').hidden = true; };

$('indit').disabled = false;
allapot('Válassz egy videót, majd indítsd a mérést.');
