// ===================================================================
// 🎬 VIDEÓVÁGÓ — a böngészős könyvtárak (2026-12-04)
// ===================================================================
//
// A terv (Task 2) eredetileg npm-függőséget írt elő, de MÉRVE (2026-12-04):
//   • a @huggingface/transformers npm-csomag behúzza az onnxruntime-node-ot (~288 MB) és az
//     onnxruntime-web-et (~141 MB) → a CI minden futásban (napi 3×) ezt telepítené;
//   • a böngészőnek ebből csak 2 kis fájl kell: mediabunny.min.mjs (~0,8 MB) → VÁLTOZATLANUL a gitben
//     (website/assets/free/vago/lib/, licencfájllal; a build a free/ mappát magától kimásolja), és
//     transformers.min.js (~0,6 MB, az ORT JS-része BELE VAN ÉPÍTVE) → a RÖGZÍTETT jsDelivr-címről
//     (TF_CDN). 12-05: a gitben tartott példányban a GitHub titokkeresője téves „Mistral AI API Key”
//     riasztást adott (a minimalizált kódban egy véletlen karaktersor) és blokkolta a pusht — a
//     riasztás felülbírálása helyett a fájl nem kerül a repóba (a jsDelivr-példány bájtra azonos, mérve);
//   • az ORT motorfájlja (ort-wasm-simd-threaded.asyncify.wasm) 25,6 MiB — NEM fér a Cloudflare
//     Pages fájlonkénti 25 MiB-os korlátjába → a böngésző a RÖGZÍTETT verziójú jsDelivr-címről tölti
//     (a transformers.js alapértelmezése is ez; CORS: `*`, mérve 2026-12-04).
// 12-07 (zajszűrő, GTCRN): a @sapphi-red/web-noise-suppressor 0.4.2 három fájlja VÁLTOZATLANUL a gitben (free/vago/lib/gtcrn/:
// workletProcessor.js 8,9 kB + gtcrn.wasm 197 kB + LICENSE) — npm-függőség NÉLKÜL (kicsi, így nincs build-lépés és hálózat; ledger 12-06).
// A worklet fejléc-megjegyzése (GTCRN-MIT, pffft) benne marad. Frissítés: `npm pack @sapphi-red/web-noise-suppressor@<verzió> --ignore-scripts`
// egy ÜRES mappába, a dist/gtcrn/workletProcessor.js + dist/gtcrn.wasm + LICENSE ide; VERSIONS.txt + a teszt SHA-256 lenyomatai.
// 12-27 (hang-pótló): a böngészőnek ismeretlen hangok dekódolói a lib/ac3/, lib/dts/, lib/truehd/ (@mediabunny/… 1.66.8) és a lib/amr/ (@audio/decode-amr 1.3.1)
// alatt, licencekkel. E három fájlban EGY-EGY sztring van átírva: a csupasz from"mediabunny" a saját példányunkra mutat (böngészőben a csupasz név
// nem töltődne be); a teszt visszaírva az eredeti SHA-256-ot követeli. A hang-potlo.js csak akkor tölti le őket, ha a videó hangjához kellenek.
// Frissítés: mediabunny: npm pack → a dist-fájl + LICENSE ide; transformers: TF_VERZIO + a hozzá tartozó
// ORT_VERZIO (a dist/transformers.min.js-ben keresd); mindkettőnél VERSIONS.txt.
// ===================================================================

import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'fs';
import { createHash } from 'crypto';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

/** A gitben tartott, változatlan könyvtárfájlok (a website/assets/ alatt). */
export const VAGO_VENDOR = [
  'free/vago/lib/mediabunny.min.mjs',
  'free/vago/lib/LICENSE-mediabunny.txt',
  'free/vago/lib/gtcrn/workletProcessor.js',   // 🎧 zajszűrő: AudioWorklet-modul (a hang.js addModule-lal tölti)
  'free/vago/lib/gtcrn/gtcrn.wasm',            // a GTCRN modell + futtató (a hang.js fetch-eli, a worklet kapja)
  'free/vago/lib/gtcrn/LICENSE',               // MIT (sapphi-red); a GTCRN és a pffft szövege a worklet fejlécében
  'free/vago/lib/ac3/mediabunny-ac3.min.mjs',  // 🔊 AC-3 / E-AC-3 (MPL-2.0, benne az FFmpeg kódja: LGPL-2.1+)
  'free/vago/lib/ac3/LICENSE',
  'free/vago/lib/ac3/LICENSE-ffmpeg.md',
  'free/vago/lib/ac3/COPYING.LGPLv2.1',
  'free/vago/lib/ac3/NOTICE.txt',              // az átírás, az FFmpeg forrása és újraépítése
  'free/vago/lib/dts/mediabunny-dts.min.mjs',  // 🔊 DTS (MPL-2.0, benne az FFmpeg kódja: LGPL-2.1+)
  'free/vago/lib/dts/LICENSE',
  'free/vago/lib/dts/LICENSE-ffmpeg.md',
  'free/vago/lib/dts/COPYING.LGPLv2.1',
  'free/vago/lib/dts/NOTICE.txt',
  'free/vago/lib/truehd/mediabunny-truehd.min.mjs',  // 🔊 TrueHD / MLP (MPL-2.0, benne az FFmpeg kódja: LGPL-2.1+)
  'free/vago/lib/truehd/LICENSE',
  'free/vago/lib/truehd/LICENSE-ffmpeg.md',
  'free/vago/lib/truehd/COPYING.LGPLv2.1',
  'free/vago/lib/truehd/NOTICE.txt',
  'free/vago/lib/amr/decode-amr.js',           // 📼 AMR-NB / AMR-WB (Apache-2.0)
  'free/vago/lib/amr/src/amr.wasm.js',
  'free/vago/lib/amr/LICENSE'
];

/** 🖼 Videó-háttércsere (2026-12-27): a felismerő fájljai VÁLTOZATLANUL, SHA-256-tal. NEM a free/vago/ alatt: a verziózott mappa minden
 *  kódfrissítésnél új címet kapna, és a látogató újra letöltené a 28 MB-ot. A csomag 0.10.35-nél RÖGZÍTVE: az 1.x használati adatot küld a
 *  gyártónak. A modellek a storage.googleapis.com/mediapipe-models/image_segmenter/ alól (float32 / latest). */
export const HATTER_LIB = {
  'LICENSE': 'cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30',
  'vision_bundle.mjs': '55d7ab624fbb70dcc5adc4ae6d7ea9cfcb569139d3dbfbf2b1deafcb966bc0fe',
  'vision_wasm_internal.js': 'e7fd9858e8e8f221d9b96eddc11f8e077f263e0b7bbd79d3cbe882b134274f8c',
  'vision_wasm_internal.wasm': '6a5c64584c2ab61c763b6e204afbdbc7ce1caf7f5216187322bca8df94f646bc',
  'selfie_segmenter.tflite': '191ac9529ae506ee0beefa6b2c945a172dab9d07d1e802a290a4e4038226658b',
  'selfie_multiclass_256x256.tflite': 'c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0'
};

/** A transformers.js — a felismerő worker innen importálja (a címnek BETŰRE egyeznie kell, teszt). */
export const TF_VERZIO = '4.3.2';
export const TF_CDN = `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TF_VERZIO}/dist/transformers.min.js`;

/** A transformers.js 4.3.2-be épített onnxruntime-web verzió — a motorfájl innen jön. */
export const ORT_VERZIO = '1.31.0-dev.20260914-8d85527a0';
export const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERZIO}/dist/`;

/** A rögzített fájlok SHA-384 lenyomata (SRI-alak) — kiszámolva 2026-12-06 a jsDelivr-példányból.
 *  ORT: a transformers.js a böngésző szerint választ (asyncify, ill. Safari 26 alatt WebGPU nélkül a sima) — mind a 4 kell. */
export const TF_SHA384 = 'sha384-xFDNfwR3J/vPYzGjMr1VSM8LHIcA+ii2Ha4x+6WAuISKpT9I0dxgF/mVQW+I0kSd';
export const ORT_SHA384 = {
  'ort-wasm-simd-threaded.asyncify.mjs': 'sha384-ik7L7J2uXfXmGuWHh3yOUDPpUslz/dJjcvZgdX5hcItLjxlkEpUF7mpCcATr3Dg8',
  'ort-wasm-simd-threaded.asyncify.wasm': 'sha384-JuzrCV6BUmTUbsgNhgU94qo0vZ4l3w0VqgQAKPm0La2hXL9kmv8P9pGenfsWJY9c',
  'ort-wasm-simd-threaded.mjs': 'sha384-rwgdUeIyqfd2lxMuhdqXYPnZiluDqSM5liz/q+ulIt4vYtB52NCoTVWBkm1KFOeN',
  'ort-wasm-simd-threaded.wasm': 'sha384-LrOPe1yNsLVzhsriuQfxO06RWx/XakR0S8uiOMx7HVJP6N/IEaR1EAgJMFeTanif'
};

/** A build által kimásolt fájlok (a repó gyökeréhez → az assets/ alá). */
export const VAGO_LIB = [
  { from: 'core/foto-mag.js', to: 'free/vago/foto-mag.js' },   // 📷 fotó mód (2026-12-25): maszkok, részek, háttérkivétel
  { from: 'core/foto-targy.js', to: 'free/vago/foto-targy.js' },   // 🏷 megnevezett tárgyak (2026-12-30)
  { from: 'core/foto-rajz.js', to: 'free/vago/foto-rajz.js' },
  { from: 'core/foto-kitolt.js', to: 'free/vago/foto-kitolt.js' },   // 🩹 saját, modell nélküli kitöltő (2026-12-30)
  { from: 'core/videovago-mag.js', to: 'free/vago/mag.js' },   // ugyanaz a kód fut a Node-tesztben és a böngészőben
  { from: 'core/szerkeszto-mag.js', to: 'free/vago/szerkeszto-mag.js' },   // 🪟 szerkesztőablak (2026-12-17): történet, EQ, idősáv — ugyanígy
  { from: 'core/szerkeszto-hatter.js', to: 'free/vago/szerkeszto-hatter.js' },   // 🖼 videó-háttércsere (2026-12-27): mikor melyik felismerő, maszk-javítás
  { from: 'core/hang-atalakit.js', to: 'free/vago/hang-atalakit.js' },   // 🔊 a hang átalakítása (2026-12-27), ha a böngésző az eredeti alakját nem tudja kódolni
  { from: 'core/h264-vagas.js', to: 'free/vago/h264-vagas.js' },   // 🎬 a kép szélének kiegészítése (2026-12-27): nincs zöld csík
  { from: 'core/szerkeszto-idovonal.js', to: 'free/vago/szerkeszto-idovonal.js' }   // ✂ 2. kör (2026-12-23): darabok, lejátszási lista, tengely
];

const VAGO_SRC = join(ROOT, 'website/assets/free/vago');

/** 12-25: a szerkesztő moduljainak közös verziója (a tartalmuk lenyomata). A modulok verzió nélkül, a saját mappájukhoz képest importálják
 *  egymást, és a böngésző 4 óráig őrzi őket: változatlan címen egy visszatérő látogatónál régi és új fájl keveredne, és a szerkesztő
 *  el sem indulna. Saját, verziózott mappából ez nem fordulhat elő. */
export function vagoVerzio() {
  const h = createHash('sha256');
  const fajlok = readdirSync(VAGO_SRC, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => join(d.parentPath || d.path, d.name));
  for (const f of [...fajlok, ...VAGO_LIB.map(l => join(ROOT, l.from))].sort()) h.update(f.slice(ROOT.length).replace(/\\/g, '/')).update(readFileSync(f));
  return h.digest('hex').slice(0, 10);
}

/** A kész free/vago mappa másolata a verziózott címen (a vagoLibMasol UTÁN); a szerkesztő vezérlőjének útvonalát adja. */
export function vagoVerzioMasol(outAssetsDir) {
  const nev = 'free/vago-' + vagoVerzio();
  cpSync(join(outAssetsDir, 'free/vago'), join(outAssetsDir, nev), { recursive: true });
  return `/assets/${nev}/szerkeszto.js`;
}

/** Kimásolja a VAGO_LIB fájljait; hiányzó forrásnál HIBÁT dob (ne menjen ki félkész eszköz). */
export function vagoLibMasol(outAssetsDir, lista = VAGO_LIB) {
  const kesz = [];
  for (const l of lista) {
    const src = join(ROOT, l.from);
    if (!existsSync(src)) throw new Error('🎬 videóvágó: hiányzó forrásfájl: ' + l.from);
    const cel = join(outAssetsDir, l.to);
    mkdirSync(dirname(cel), { recursive: true });
    copyFileSync(src, cel);
    kesz.push(l.to);
  }
  return kesz;
}
