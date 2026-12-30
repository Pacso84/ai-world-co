// 📷 Fotó mód — az eltüntetett / elhúzott rész helyének kitöltése Web Workerben (2026-12-30).
//
// be: { W, H, px, maszk }                 gyors kitöltés a kép többi részéből (core/foto-kitolt.js): nincs letöltés, nem tud elbukni a hálózaton
//     { …, vedett }                       a többi látszó rész: az árnyék keresése nem nyúlhat hozzájuk
//     { W, H, px, maszk, szebb: true }    mintás háttérnél: LaMa (Apache-2.0, az OpenCV kiadása, ~93 MB), rögzített változat + SHA-384; a betöltött modell a következő kérésre is megmarad
// ki: { tipus: 'halad', fazis: 'letoltes'|'kitolt'|'szebb', szazalek } · { tipus: 'kesz', px, sik, maszk } (sik: sima háttér, a gyors a végleges; maszk: a kitöltött terület az árnyékkal) · { tipus: 'hiba', uzenet }
//
// ⚠️ WebGPU-n NE: ezzel a modellel hibás (fehér) képet ad (12-30, mérve). 4 bitre tömörítve szintén tönkremegy.
// 🔒 A MI-GAN NEM jöhet vissza: a betanított modellje nem kereskedelmi licencű (a készítők 12-28-i leírása), a lapon hirdetés fut.
import { kitolt, kivagas, modellBe, modellKi, arnyekkal } from './foto-kitolt.js';
import { ellenorzottLetoltes, jsBlobUrl, ORT_CDN, ORT_SHA384 } from './tf-konyvtar.js';

const ORT_JS_SHA384 = 'sha384-cGvg0xZYs7A7hfVxOxrhV5gLw/fiYc3/gl/eU3jyPVsDX71fVmMxORUdtY3+azL/';   // ort.wasm.min.mjs
const LAMA = 'https://huggingface.co/opencv/inpainting_lama/resolve/aee6d22f0a13e5e35af1c9a1c3afd62841fc6f3f/inpainting_lama_2025jan.onnx';
const LAMA_SHA384 = 'sha384-vG+fqs0KgqmheBAkE0S0TLXUTjwIvAvakrrBZIR7b0JjNlZ6SQZzJlugzNgZwH1c';
const MOTOR = 'ort-wasm-simd-threaded', N = 512;

let motor = null;
async function betolt() {
  if (motor) return motor;
  postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek: null });
  const [js, mjs, wasm, modell] = await Promise.all([
    ellenorzottLetoltes(ORT_CDN + 'ort.wasm.min.mjs', ORT_JS_SHA384), ellenorzottLetoltes(ORT_CDN + MOTOR + '.mjs', ORT_SHA384[MOTOR + '.mjs']),
    ellenorzottLetoltes(ORT_CDN + MOTOR + '.wasm', ORT_SHA384[MOTOR + '.wasm']), ellenorzottLetoltes(LAMA, LAMA_SHA384, { tar: 'foto-modell', halad: (szazalek) => postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek }) })
  ]);
  const url = jsBlobUrl(js), ort = await import(url);
  Object.assign(ort.env.wasm, { numThreads: 1, wasmBinary: wasm, wasmPaths: { mjs: jsBlobUrl(mjs) } });
  motor = { ort, ses: await ort.InferenceSession.create(modell, { executionProviders: ['wasm'] }) };
  return motor;
}

async function szebb({ W, H, px, maszk }) {
  const { ort, ses } = await betolt();
  postMessage({ tipus: 'halad', fazis: 'szebb', szazalek: null });
  const k = kivagas(maszk, W, H), { kep, m } = modellBe(px, W, H, maszk, k, N);
  const ki = await ses.run({ image: new ort.Tensor('float32', kep, [1, 3, N, N]), mask: new ort.Tensor('float32', m, [1, 1, N, N]) });
  return modellKi(px, W, H, maszk, k, N, ki[ses.outputNames[0]].data);
}

addEventListener('message', async ({ data }) => {
  try {
    if (data.szebb) { const px = await szebb(data); postMessage({ tipus: 'kesz', px }, [px.buffer]); return; }
    const { W, H } = data, arnyekos = arnyekkal(data.px, W, H, data.maszk, data.vedett), maszk = arnyekos || data.maszk;
    const px = kitolt(data.px, W, H, maszk, (szazalek) => postMessage({ tipus: 'halad', fazis: 'kitolt', szazalek }), !!arnyekos);
    postMessage({ tipus: 'kesz', px, sik: !!arnyekos, maszk }, [px.buffer]);
  } catch (e) { postMessage({ tipus: 'hiba', uzenet: String((e && e.message) || e) }); }
});
