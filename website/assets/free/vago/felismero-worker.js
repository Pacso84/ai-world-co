// 🎬 Videóvágó — beszédfelismerés szóidőzítéssel, Web Workerben (2026-12-04).
// A hangminták a látogató gépén maradnak; a hálózaton csak a MODELL jön le (Hugging Face) és az
// ORT-motorfájl (rögzített jsDelivr-cím, core/videovago-lib.js) — egyszer, utána a böngésző tárolja.
//
// Üzenetek:
//   be:  { tipus: 'indit', pcm: Float32Array, nyelv: 'auto'|'hu'|'en'|'es', modell: 'base'|'tiny' }
//   ki:  { tipus: 'halad', szazalek, fazis: 'letoltes'|'atiras' }
//        { tipus: 'kesz', szavak: [{ w, start, end }], backend: 'webgpu'|'wasm', ms }
//        { tipus: 'hiba', uzenet }
// A könyvtár a rögzített jsDelivr-címről (core/videovago-lib.js TF_CDN — a teszt betűre egyezteti).
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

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

self.onmessage = async function (e) {
  const m = e.data || {};
  if (m.tipus !== 'indit') return;
  const t0 = performance.now();
  try {
    let device = (await vanWebGpu()) ? 'webgpu' : 'wasm';
    const kulcs = m.modell + '|' + device;
    if (!cso || csoKulcs !== kulcs) {
      try { cso = await betolt(m.modell, device); }
      catch (err) {
        if (device !== 'webgpu') throw err;
        device = 'wasm';                       // a WebGPU-s indulás elbukott → CPU-n próbáljuk
        cso = await betolt(m.modell, device);
      }
      csoKulcs = m.modell + '|' + device;
    }
    self.postMessage({ tipus: 'halad', szazalek: 0, fazis: 'atiras' });
    const opts = { return_timestamps: 'word', chunk_length_s: 30, stride_length_s: 5 };
    if (NYELV[m.nyelv]) { opts.language = NYELV[m.nyelv]; opts.task = 'transcribe'; }
    const ki = await cso(m.pcm, opts);
    const szavak = (ki.chunks || []).map(function (c) {
      const s = c.timestamp[0], v = c.timestamp[1];
      return { w: String(c.text || '').trim(), start: s, end: v === null || v === undefined ? s + 0.3 : v };
    }).filter(function (s) { return s.w && s.start !== null && s.start !== undefined; });
    self.postMessage({ tipus: 'kesz', szavak, backend: device, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    self.postMessage({ tipus: 'hiba', uzenet: String((err && err.message) || err) });
  }
};
