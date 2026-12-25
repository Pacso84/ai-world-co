// 📷 Fotó mód — az eltüntetett rész helyének kitöltése (MI-GAN, MIT) Web Workerben (2026-12-25). Használat után a vezérlő leállítja,
// hogy a memória felszabaduljon. A modell a szerzők saját tárából jön (andraniksargsyan/migan), rögzített változat + SHA-384.
//
// be: { W, H, px, maszkok: [Uint8 0/255, …] }   (≤ 1024 px; maszkonként egy kör, az előző eredményén)
// ki: { tipus: 'halad', fazis: 'letoltes'|'kitolt', szazalek } · { tipus: 'kesz', px } · { tipus: 'hiba', uzenet }
import { ellenorzottLetoltes, jsBlobUrl, ORT_CDN, ORT_SHA384 } from './tf-konyvtar.js';

const ORT_JS_SHA384 = 'sha384-cGvg0xZYs7A7hfVxOxrhV5gLw/fiYc3/gl/eU3jyPVsDX71fVmMxORUdtY3+azL/';   // ort.wasm.min.mjs
const MIGAN = 'https://huggingface.co/andraniksargsyan/migan/resolve/406830d0fa60666da0071c342ad2fbc8f30c5c64/migan_pipeline_v2.onnx';
const MIGAN_SHA384 = 'sha384-ULRzIKaY88cLliZ9PcWjNu3S/qNmh5dtSg+Z+TG0r7VLlint/MIg1YroD+pcbgEd';
const MOTOR = 'ort-wasm-simd-threaded';

let munkas = null;
async function betolt() {
  postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek: null });
  const [js, mjs, wasm, modell] = await Promise.all([
    ellenorzottLetoltes(ORT_CDN + 'ort.wasm.min.mjs', ORT_JS_SHA384), ellenorzottLetoltes(ORT_CDN + MOTOR + '.mjs', ORT_SHA384[MOTOR + '.mjs']),
    ellenorzottLetoltes(ORT_CDN + MOTOR + '.wasm', ORT_SHA384[MOTOR + '.wasm']), ellenorzottLetoltes(MIGAN, MIGAN_SHA384)
  ]);
  const url = jsBlobUrl(js), ort = await import(url);
  Object.assign(ort.env.wasm, { numThreads: 1, wasmBinary: wasm, wasmPaths: { mjs: jsBlobUrl(mjs) } });
  return { ort, ses: await ort.InferenceSession.create(modell, { executionProviders: ['wasm'] }) };
}

addEventListener('message', async ({ data: { W, H, px, maszkok } }) => {
  try {
    const { ort, ses } = await (munkas = munkas || betolt()), n = W * H, kep = new Uint8Array(3 * n);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) kep[c * n + i] = px[i * 4 + c];
    for (const m of maszkok) {
      postMessage({ tipus: 'halad', fazis: 'kitolt', szazalek: null });
      const maszk = Uint8Array.from(m, (v) => (v > 127 ? 0 : 255));   // a modellnél 0 = kitöltendő
      const ki = await ses.run({ [ses.inputNames[0]]: new ort.Tensor('uint8', kep, [1, 3, H, W]), [ses.inputNames[1]]: new ort.Tensor('uint8', maszk, [1, 1, H, W]) });
      kep.set(ki[ses.outputNames[0]].data);
    }
    const kesz = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) kesz[i * 4 + c] = kep[c * n + i]; kesz[i * 4 + 3] = 255; }
    postMessage({ tipus: 'kesz', px: kesz }, [kesz.buffer]);
  } catch (e) { munkas = null; postMessage({ tipus: 'hiba', uzenet: String((e && e.message) || e) }); }
});
