// 🎬 Videóvágó — beszédfelismerés szóidőzítéssel, Web Workerben (2026-12-04).
// A hangminták a látogató gépén maradnak; a hálózaton csak a MODELL jön le (Hugging Face), a
// transformers.js és az ORT-motorfájl (rögzített jsDelivr-címek, core/videovago-lib.js) — egyszer, utána a böngésző tárolja.
//
// Üzenetek:
//   be:  { tipus: 'indit', pcm: Float32Array, nyelv: 'auto'|'hu'|'en'|'es', modell: 'base'|'tiny', eszkoz?: 'wasm' }
//   ki:  { tipus: 'halad', szazalek, fazis: 'letoltes'|'atiras' }   (átírás: a kész 30 s-os darabok aránya, 0→100)
//        { tipus: 'kesz', szavak: [{ w, start, end }], backend: 'webgpu'|'wasm', ms }
//        { tipus: 'hiba', uzenet }
//
// 12-06 (záró átnézés I4, terv 9/b 5 — SRI): a jsDelivr-kód ebben a workerben fut, ami a látogató hangját kapja →
// a könyvtárat és az ORT-motort (.mjs + .wasm) letöltjük, SHA-384-gyel ellenőrizzük, és CSAK egyezés esetén
// futtatjuk (blob-URL-ről, ill. a wasm-ot bájtként adjuk át: wasmBinary). Eltérésnél 'hiba' üzenet megy →
// a vezérlő a „nincs felirat” ágra áll, a vágás megy tovább. A címek és a lenyomatok a core/videovago-lib.js-ben
// vannak; a teszt (core/videovago-lib.test.js) betűre egyezteti őket ezzel a fájllal.
import { darabSzam } from './mag.js';

const TF_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const TF_SHA384 = 'sha384-xFDNfwR3J/vPYzGjMr1VSM8LHIcA+ii2Ha4x+6WAuISKpT9I0dxgF/mVQW+I0kSd';
const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';
const ORT_SHA384 = {
  'ort-wasm-simd-threaded.asyncify.mjs': 'sha384-ik7L7J2uXfXmGuWHh3yOUDPpUslz/dJjcvZgdX5hcItLjxlkEpUF7mpCcATr3Dg8',
  'ort-wasm-simd-threaded.asyncify.wasm': 'sha384-JuzrCV6BUmTUbsgNhgU94qo0vZ4l3w0VqgQAKPm0La2hXL9kmv8P9pGenfsWJY9c',
  'ort-wasm-simd-threaded.mjs': 'sha384-rwgdUeIyqfd2lxMuhdqXYPnZiluDqSM5liz/q+ulIt4vYtB52NCoTVWBkm1KFOeN',
  'ort-wasm-simd-threaded.wasm': 'sha384-LrOPe1yNsLVzhsriuQfxO06RWx/XakR0S8uiOMx7HVJP6N/IEaR1EAgJMFeTanif'
};

const MINTA_HZ = 16000;

/** Letölti a fájlt (csak GET, süti nélkül), és visszaadja a bájtjait — de CSAK, ha a SHA-384 lenyomat egyezik. */
async function ellenorzottLetoltes(url, vart) {
  if (!vart) throw new Error('INTEGRITAS: nincs lenyomat ehhez: ' + url);
  const valasz = await fetch(url, { credentials: 'omit' });
  if (!valasz.ok) throw new Error('LETOLTES ' + valasz.status + ': ' + url);
  const bajtok = await valasz.arrayBuffer();
  const h = new Uint8Array(await crypto.subtle.digest('SHA-384', bajtok));
  let bin = '';
  for (let i = 0; i < h.length; i++) bin += String.fromCharCode(h[i]);
  if ('sha384-' + btoa(bin) !== vart) throw new Error('INTEGRITAS: eltérő lenyomat: ' + url);
  return bajtok;
}
const jsBlobUrl = (bajtok) => URL.createObjectURL(new Blob([bajtok], { type: 'text/javascript' }));
const fajlNev = (url) => url.slice(url.lastIndexOf('/') + 1);

let tf = null;
/** A transformers.js + az ORT-motor, mindkettő ellenőrzött bájtokból. */
async function konyvtar() {
  if (tf) return tf;
  const tfUrl = jsBlobUrl(await ellenorzottLetoltes(TF_CDN, TF_SHA384));
  let mod;
  try { mod = await import(tfUrl); } finally { URL.revokeObjectURL(tfUrl); }
  const env = mod.env;
  env.allowLocalModels = false;
  env.useWasmCache = false;          // a könyvtár saját (ellenőrizetlen) wasm-előtöltése helyett a miénk
  const wasm = env.backends.onnx.wasm;
  wasm.numThreads = 1;               // COOP/COEP tilos (AdSense) → nincs SharedArrayBuffer → 1 szál
  // a könyvtár a böngésző szerint választ motorfájlt (asyncify / sima) — a rögzített ORT_CDN-ről, ismert névvel
  const utak = wasm.wasmPaths || {};
  const mjsUrl = String((utak.mjs && utak.mjs.href) || utak.mjs || '');
  const wasmUrl = String((utak.wasm && utak.wasm.href) || utak.wasm || '');
  if (mjsUrl.indexOf(ORT_CDN) !== 0 || wasmUrl.indexOf(ORT_CDN) !== 0) throw new Error('INTEGRITAS: ismeretlen motor-cím');
  const [mjs, bin] = await Promise.all([
    ellenorzottLetoltes(mjsUrl, ORT_SHA384[fajlNev(mjsUrl)]),
    ellenorzottLetoltes(wasmUrl, ORT_SHA384[fajlNev(wasmUrl)])
  ]);
  wasm.wasmBinary = bin;                       // a motor ezekből a bájtokból indul (nem tölti le újra)
  wasm.wasmPaths = { mjs: jsBlobUrl(mjs) };    // nem vonjuk vissza: az ORT később, lustán importálja
  tf = mod;
  return tf;
}

const NYELV = { hu: 'hungarian', en: 'english', es: 'spanish' };
let cso = null, csoKulcs = '';

async function vanWebGpu() {
  try { return !!(self.navigator && navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; }
}

async function betolt(modell, device) {
  const fajlok = {};
  const { pipeline } = await konyvtar();   // ellenőrzött bájtokból (lásd fent)
  return pipeline('automatic-speech-recognition', 'onnx-community/whisper-' + modell + '_timestamped', {
    device,
    // WebGPU-n a kódoló fp32 + a dekódoló q4 a javasolt; WASM-on mindkettő 8 bites
    dtype: device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
    progress_callback: function (p) {
      if (p.status !== 'progress' || !p.file) return;
      fajlok[p.file] = { kesz: p.loaded || 0, ossz: p.total || 0 };
      let k = 0, o = 0;
      for (const f in fajlok) { k += fajlok[f].kesz; o += fajlok[f].ossz; }
      if (o) self.postMessage({ tipus: 'halad', szazalek: Math.round(k / o * 100), fazis: 'letoltes' });
    }
  });
}

// Egy teljes átírási kísérlet adott eszközön: betöltés (ha kell) + az átírás darabonkénti haladás-jelzéssel.
async function atirEszkozon(m, device) {
  const kulcs = m.modell + '|' + device;
  if (!cso || csoKulcs !== kulcs) {
    cso = await betolt(m.modell, device);
    csoKulcs = kulcs;
  }
  const CHUNK_S = 30, STRIDE_S = 5;
  const osszes = darabSzam(m.pcm.length, MINTA_HZ, CHUNK_S, STRIDE_S);
  let kesz = 0;
  const jelez = function () { self.postMessage({ tipus: 'halad', szazalek: Math.min(100, Math.round(kesz / osszes * 100)), fazis: 'atiras' }); };
  jelez();
  // A csővezeték minden 30 s-os darab generálása végén meghívja a streamer end()-jét → ebből a haladás
  // (a transformers.js 4.3.2-ben nincs chunk_callback; ellenőrizve a könyvtárfájlban).
  const streamer = { put: function () {}, end: function () { kesz++; jelez(); } };
  const opts = { return_timestamps: 'word', chunk_length_s: CHUNK_S, stride_length_s: STRIDE_S, streamer };
  if (NYELV[m.nyelv]) { opts.language = NYELV[m.nyelv]; opts.task = 'transcribe'; }
  return cso(m.pcm, opts);
}

self.onmessage = async function (e) {
  const m = e.data || {};
  if (m.tipus !== 'indit') return;
  const t0 = performance.now();
  try {
    // m.eszkoz === 'wasm' → kényszerített CPU-ág (a telefonos kapu és a próbák ezt használják)
    let device = m.eszkoz === 'wasm' ? 'wasm' : ((await vanWebGpu()) ? 'webgpu' : 'wasm');
    let ki;
    for (;;) {
      try { ki = await atirEszkozon(m, device); break; }
      catch (err) {
        // 12-05 (átnézés): a WebGPU futásidejű hibája is (shader-fordítás, device lost, OOM az első hívásnál)
        // a CPU-ágra visz — a hibás csővezetéket eldobjuk, WASM-ra töltünk újra és újrapróbáljuk.
        if (device !== 'webgpu') throw err;
        try { if (cso && cso.dispose) await cso.dispose(); } catch (e2) { /* a hibás csővezeték eldobása nem kritikus */ }
        cso = null; csoKulcs = '';
        device = 'wasm';
      }
    }
    const szavak = (ki.chunks || []).map(function (c) {
      const s = c.timestamp[0], v = c.timestamp[1];
      return { w: String(c.text || '').trim(), start: s, end: v === null || v === undefined ? s + 0.3 : v };
    }).filter(function (s) { return s.w && s.start !== null && s.start !== undefined; });
    self.postMessage({ tipus: 'kesz', szavak, backend: device, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    self.postMessage({ tipus: 'hiba', uzenet: String((err && err.message) || err) });
  }
};
