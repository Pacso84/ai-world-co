// 🖼 Szerkesztőablak — hol van az ember a kockán (2026-12-27). A felismerő a látogató gépén fut, a fájljai a saját oldalunkról jönnek.
// A csomag a 0.10.35-ösnél RÖGZÍTVE: az 1.x használati adatot küld a gyártónak (core/videovago-lib.test.js őrzi).
// Mindig a kicsi indul (0,25 MB); a nagyot (16 MB) csak gyors videókártyás gép tölti le (szerkeszto-hatter.js nagyKell).
import { MASZK_OLDAL, foltSzur, belsoKitolt, emberDoboz, kovetoLetrehoz, beilleszt, maszkSimit, nagyKell, nagyMarad, jellemzoMs } from './szerkeszto-hatter.js';

const LIB = '/assets/free/hatter-lib/';   // nem a verziózott mappa: egy kódfrissítés miatt ne töltődjön le újra 16 MB
const KICSI = LIB + 'selfie_segmenter.tflite', NAGY = LIB + 'selfie_multiclass_256x256.tflite';
const BEMELEGIT = 2, PROBA = 8;           // az első kockák az árnyalók fordítása miatt lassúak, nem számítanak
const SZOFTVERES = /swiftshader|llvmpipe|basic render|software/i;

let elbukott = 0;    // a sikertelen modul-betöltést a böngésző megjegyzi: az újrapróba új címről kéri
let dontes = null;   // { gpu, nagy }: a mérés eredménye a lap bezárásáig érvényes

function megallt(jel) { if (jel && jel.aborted) { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; throw e; } }

async function letolt(url, jel, halad) {
  const v = await fetch(url, { signal: jel });
  if (!v.ok) throw new Error('LETOLTES ' + v.status);
  const ossz = Number(v.headers.get('content-length')) || 0, darab = [];
  let n = 0;
  for (const o = v.body.getReader(); ;) {
    const { done, value } = await o.read();
    if (done) break;
    darab.push(value); n += value.length;
    if (halad && ossz) halad(Math.min(1, n / ossz));   // tömörített átvitelnél a hossz kisebb a kibontottnál
  }
  const ki = new Uint8Array(n);
  let i = 0;
  for (const d of darab) { ki.set(d, i); i += d.length; }
  return ki;
}

function vanGyorsitas() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const d = gl.getExtension('WEBGL_debug_renderer_info'), nev = String(gl.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const x = gl.getExtension('WEBGL_lose_context');
    if (x) x.loseContext();
    return !SZOFTVERES.test(nev);
  } catch (e) { return false; }
}

/**
 * @param {{minta: CanvasImageSource, jel?: AbortSignal, halad?: (arany:number)=>void}} opt  minta: a videó egy kockája a sebességpróbához
 * @returns {Promise<{modell:'kicsi'|'nagy', koveto(koz:number):{maszk(forras:HTMLCanvasElement|OffscreenCanvas, ugras?:boolean):{m:Uint8ClampedArray, arany:number}}, lezar():void}>}
 *   koveto: az előnézetnek és a letöltésnek külön kell (saját kivágás és simítás), a felismerő közös. koz: ennyi kockánként néz körül új emberért. maszk() hibát dob, ha a
 *     videókártya kiesett. ugras: vágás, tekerés, első kocka.
 *   maszk: 256×256, 0…255 (255 = ember); a következő hívásig érvényes. arany: a kép mekkora része ember (0 = nincs ember).
 */
export async function maszkoloLetrehoz({ minta, jel, halad }) {
  let lib;
  try { lib = await import(LIB + 'vision_bundle.mjs' + (elbukott ? '?ujra=' + elbukott : '')); } catch (e) { elbukott++; throw e; }
  const { ImageSegmenter } = lib;
  megallt(jel);
  const motor = { wasmLoaderPath: LIB + 'vision_wasm_internal.js', wasmBinaryPath: LIB + 'vision_wasm_internal.wasm' };
  const N = MASZK_OLDAL, vaszon = () => Object.assign(document.createElement('canvas'), { width: N, height: N });
  const be = vaszon(), bx = be.getContext('2d');   // amit a felismerő kap
  const nyers = new Uint8ClampedArray(N * N), test = new Uint8ClampedArray(N * N);
  let ora = 0;

  async function epit(bajtok, delegate) {
    // saját vászon: így észrevehető, ha a videókártya kiesett (a könyvtár ilyenkor csupa 0-t ad, hiba nélkül), és el is engedhető
    const canvas = document.createElement('canvas');
    const s = await ImageSegmenter.createFromOptions(motor, { canvas, baseOptions: { modelAssetBuffer: bajtok, delegate }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
    const gl = canvas.getContext('webgl2');
    const ki = { s, elveszett: () => !!gl && gl.isContextLost(), close() { s.close(); const x = gl && gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
    if (jel && jel.aborted) { ki.close(); megallt(jel); }
    return ki;
  }
  /** Egy kocka nyers maszkja. A nagy felismerő 0. osztálya a HÁTTÉR, 1–3. a haj és a bőr (4. ruha, 5. tárgy); a kicsi egyetlen maszkja az EMBER. */
  function futtat(s, forras, t) {
    bx.drawImage(forras, t.x, t.y, t.w, t.h, 0, 0, N, N);
    s.s.segmentForVideo(be, ora += 33, (r) => {
      const l = r.confidenceMasks, f = l[0].getAsFloat32Array(), [haj, bor, arc] = l.length > 3 ? [1, 2, 3].map((i) => l[i].getAsFloat32Array()) : [];
      for (let i = 0; i < nyers.length; i++) { nyers[i] = 255 * (haj ? 1 - f[i] : f[i]); test[i] = haj ? 255 * (haj[i] + bor[i] + arc[i]) : nyers[i]; }
    });
    if (s.elveszett()) throw new Error('VIDEOKARTYA_KIESETT');
  }
  function merd(s) {
    const ido = [];
    for (let i = 0; i < BEMELEGIT + PROBA; i++) {
      const t = performance.now();
      futtat(s, minta, { x: 0, y: 0, w: minta.width, h: minta.height });
      if (i >= BEMELEGIT) ido.push(performance.now() - t);
    }
    return jellemzoMs(ido);
  }

  function koveto(koz) {
    const egesz = new Uint8ClampedArray(N * N);
    let simitott = null, forras = null;
    const lep = kovetoLetrehoz((ter) => { futtat(s, forras, ter); foltSzur(nyers, N, N, test); return emberDoboz(nyers, N, N, ter); }, koz);
    return {
      maszk(f, ugras) {
        if (!s) throw new Error('LEZARVA');
        forras = f;
        const hol = lep(f.width, f.height, ugras);
        belsoKitolt(nyers, N, N);
        const arany = beilleszt(egesz, nyers, N, hol, f.width, f.height);
        simitott = maszkSimit(simitott, egesz, ugras);
        forras = null;
        return { m: simitott, arany };
      }
    };
  }

  const kicsiBajt = await letolt(KICSI, jel);
  let gpu = dontes ? dontes.gpu : vanGyorsitas(), s = null, modell = 'kicsi', kicsiMs = 0;
  if (gpu) try { s = await epit(kicsiBajt, 'GPU'); if (!dontes) kicsiMs = merd(s); } catch (e) { megallt(jel); gpu = false; if (s) s.close(); s = null; }
  if (!s) s = await epit(kicsiBajt, 'CPU');
  if (gpu && (dontes ? dontes.nagy : nagyKell({ gpu, kicsiMs }))) {
    let n = null;
    try {
      n = await epit(await letolt(NAGY, jel, halad), 'GPU');
      if (dontes || nagyMarad(merd(n))) { s.close(); s = n; n = null; modell = 'nagy'; }
    } catch (e) { if (jel && jel.aborted) { s.close(); megallt(jel); } console.warn('[hatter] a nagy felismerő nem indult:', e); }
    if (n) n.close();
  }
  dontes = { gpu, nagy: modell === 'nagy' };

  return {
    modell,
    koveto,
    lezar() { if (s) s.close(); s = null; be.width = be.height = 1; }
  };
}
