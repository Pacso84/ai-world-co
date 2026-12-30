// 🔐 A böngészős MI-könyvtár (transformers.js + ORT-motor) betöltése ELLENŐRZÖTT bájtokból (12-25: a felismero-worker.js-ből kiemelve,
// mert a fotó mód munkása ugyanezt használja). A jsDelivr-kód a látogató hangját / képét kapja → SHA-384, és CSAK egyezés esetén fut.
// A címek és a lenyomatok a core/videovago-lib.js-ben vannak; a teszt (core/videovago-lib.test.js) betűre egyezteti őket.
const TF_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
const TF_SHA384 = 'sha384-xFDNfwR3J/vPYzGjMr1VSM8LHIcA+ii2Ha4x+6WAuISKpT9I0dxgF/mVQW+I0kSd';
export const ORT_CDN = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';
export const ORT_SHA384 = {
  'ort-wasm-simd-threaded.asyncify.mjs': 'sha384-ik7L7J2uXfXmGuWHh3yOUDPpUslz/dJjcvZgdX5hcItLjxlkEpUF7mpCcATr3Dg8',
  'ort-wasm-simd-threaded.asyncify.wasm': 'sha384-JuzrCV6BUmTUbsgNhgU94qo0vZ4l3w0VqgQAKPm0La2hXL9kmv8P9pGenfsWJY9c',
  'ort-wasm-simd-threaded.mjs': 'sha384-rwgdUeIyqfd2lxMuhdqXYPnZiluDqSM5liz/q+ulIt4vYtB52NCoTVWBkm1KFOeN',
  'ort-wasm-simd-threaded.wasm': 'sha384-LrOPe1yNsLVzhsriuQfxO06RWx/XakR0S8uiOMx7HVJP6N/IEaR1EAgJMFeTanif'
};

/** A válasz bájtjai, közben a haladás jelzésével (0…99). */
async function beolvas(valasz, halad) {
  const ossz = Number(valasz.headers.get('content-length')), olvaso = halad && ossz && valasz.body && valasz.body.getReader();
  if (!olvaso) return valasz.arrayBuffer();
  const darabok = [];
  let kesz = 0;
  for (let r = await olvaso.read(); !r.done; r = await olvaso.read()) { darabok.push(r.value); kesz += r.value.length; halad(Math.min(99, Math.floor(100 * kesz / ossz))); }
  return new Blob(darabok).arrayBuffer();
}
/** Letölti a fájlt (csak GET, süti nélkül), és visszaadja a bájtjait — de CSAK, ha a SHA-384 lenyomat egyezik.
 *  `tar`: a nagy modell a böngésző fájltárában marad, legközelebb nem kell letölteni (onnan is csak egyező lenyomattal fut). */
export async function ellenorzottLetoltes(url, vart, { tar = '', halad = null } = {}) {
  if (!vart) throw new Error('INTEGRITAS: nincs lenyomat ehhez: ' + url);
  const t = tar && self.caches ? await caches.open(tar).catch(() => null) : null, megvan = t && await t.match(url).catch(() => null);
  const valasz = megvan || await fetch(url, { credentials: 'omit' });
  if (!valasz.ok) throw new Error('LETOLTES ' + valasz.status + ': ' + url);
  const bajtok = await beolvas(valasz, megvan ? null : halad);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-384', bajtok));
  let bin = '';
  for (let i = 0; i < h.length; i++) bin += String.fromCharCode(h[i]);
  if ('sha384-' + btoa(bin) !== vart) { if (megvan) await t.delete(url); throw new Error('INTEGRITAS: eltérő lenyomat: ' + url); }
  if (t && !megvan) await t.put(url, new Response(bajtok)).catch(() => { /* nincs hely: legközelebb újra letölti */ });
  return bajtok;
}
export const jsBlobUrl = (bajtok) => URL.createObjectURL(new Blob([bajtok], { type: 'text/javascript' }));
const fajlNev = (url) => url.slice(url.lastIndexOf('/') + 1);

let tf = null;
/** A transformers.js + az ORT-motor, mindkettő ellenőrzött bájtokból. */
export async function konyvtar() {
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

