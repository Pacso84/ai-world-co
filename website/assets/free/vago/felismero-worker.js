// 🎬 Videóvágó — beszédfelismerés szóidőzítéssel, Web Workerben (2026-12-04).
// A hangminták a látogató gépén maradnak; a hálózaton csak a MODELL jön le (Hugging Face) és az
// ORT-motorfájl (rögzített jsDelivr-cím, core/videovago-lib.js) — egyszer, utána a böngésző tárolja.
//
// Üzenetek:
//   be:  { tipus: 'indit', pcm: Float32Array, nyelv: 'auto'|'hu'|'en'|'es', modell: 'base'|'tiny', eszkoz?: 'wasm' }
//   ki:  { tipus: 'halad', szazalek, fazis: 'letoltes'|'atiras' }   (átírás: a kész 30 s-os darabok aránya, 0→100)
//        { tipus: 'kesz', szavak: [{ w, start, end }], backend: 'webgpu'|'wasm', ms }
//        { tipus: 'hiba', uzenet }
// A könyvtár a rögzített jsDelivr-címről (core/videovago-lib.js TF_CDN — a teszt betűre egyezteti).
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
import { darabSzam } from './mag.js';

const MINTA_HZ = 16000;
env.allowLocalModels = false;
env.backends.onnx.wasm.numThreads = 1;   // COOP/COEP tilos (AdSense) → nincs SharedArrayBuffer → 1 szál

const NYELV = { hu: 'hungarian', en: 'english', es: 'spanish' };
let cso = null, csoKulcs = '';

async function vanWebGpu() {
  try { return !!(self.navigator && navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; }
}

async function betolt(modell, device) {
  const fajlok = {};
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
