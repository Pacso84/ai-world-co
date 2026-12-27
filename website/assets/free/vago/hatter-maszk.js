// 🖼 Szerkesztőablak — hol van az ember a kockán (2026-12-27). A felismerő a látogató gépén fut, a fájljai a saját oldalunkról jönnek.
// A csomag a 0.10.35-ösnél RÖGZÍTVE: az 1.x használati adatot küld a gyártónak (core/videovago-lib.test.js őrzi).
// Mindig a kicsi indul (0,25 MB); a nagyot (16 MB) csak gyors videókártyás gép tölti le (szerkeszto-hatter.js nagyKell).
import { MASZK_OLDAL, foltSzur, belsoKitolt, emberDoboz, burok, kivagas, beilleszt, maszkSimit, nagyKell, nagyMarad } from './szerkeszto-hatter.js';

const LIB = '/assets/free/hatter-lib/';   // nem a verziózott mappa: egy kódfrissítés miatt ne töltődjön le újra 16 MB
const KICSI = LIB + 'selfie_segmenter.tflite', NAGY = LIB + 'selfie_multiclass_256x256.tflite';
const KERES = 10;                         // ennyi kockánként a teljes képet is átnézi: nem lépett-e be új ember a kivágáson kívül
const BEMELEGIT = 2, PROBA = 8;           // az első kockák az árnyalók fordítása miatt lassúak, nem számítanak
const SZOFTVERES = /swiftshader|llvmpipe|basic render|software/i;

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

const kozepso = (l) => l.sort((a, b) => a - b)[l.length >> 1];

/**
 * @param {{minta: CanvasImageSource, jel?: AbortSignal, halad?: (arany:number)=>void}} opt  minta: a videó egy kockája a sebességpróbához
 * @returns {Promise<{modell:'kicsi'|'nagy', koveto():{maszk(forras:HTMLCanvasElement|OffscreenCanvas, ugras?:boolean):{m:Uint8ClampedArray, kis:HTMLCanvasElement, arany:number}}, lezar():void}>}
 *   koveto: az előnézetnek és a letöltésnek külön kell (saját kivágás és simítás), a felismerő közös. ugras: vágás, tekerés, első kocka.
 *   maszk: 256×256, 0…255 (255 = ember); a következő hívásig érvényes. arany: a kép mekkora része ember (0 = nincs ember).
 */
export async function maszkoloLetrehoz({ minta, jel, halad }) {
  const { ImageSegmenter } = await import(LIB + 'vision_bundle.mjs');
  megallt(jel);
  const motor = { wasmLoaderPath: LIB + 'vision_wasm_internal.js', wasmBinaryPath: LIB + 'vision_wasm_internal.wasm' };
  const N = MASZK_OLDAL, vaszon = () => Object.assign(document.createElement('canvas'), { width: N, height: N });
  const be = vaszon(), bx = be.getContext('2d');   // amit a felismerő kap
  const nyers = new Uint8ClampedArray(N * N), test = new Uint8ClampedArray(N * N);
  let ora = 0;

  async function epit(bajtok, delegate) {
    const s = await ImageSegmenter.createFromOptions(motor, { baseOptions: { modelAssetBuffer: bajtok, delegate }, runningMode: 'VIDEO', outputConfidenceMasks: true, outputCategoryMask: false });
    if (jel && jel.aborted) { s.close(); megallt(jel); }
    return s;
  }
  /** Egy kocka nyers maszkja. A nagy felismerő 0. osztálya a HÁTTÉR, 1–3. a haj és a bőr (4. ruha, 5. tárgy); a kicsi egyetlen maszkja az EMBER. */
  function futtat(s, forras, t) {
    bx.drawImage(forras, t.x, t.y, t.w, t.h, 0, 0, N, N);
    s.segmentForVideo(be, ora += 33, (r) => {
      const l = r.confidenceMasks, f = l[0].getAsFloat32Array(), [haj, bor, arc] = l.length > 3 ? [1, 2, 3].map((i) => l[i].getAsFloat32Array()) : [];
      for (let i = 0; i < nyers.length; i++) { nyers[i] = 255 * (haj ? 1 - f[i] : f[i]); test[i] = haj ? 255 * (haj[i] + bor[i] + arc[i]) : nyers[i]; }
    });
  }
  function merd(s) {
    const ido = [];
    for (let i = 0; i < BEMELEGIT + PROBA; i++) {
      const t = performance.now();
      futtat(s, minta, { x: 0, y: 0, w: minta.width, h: minta.height });
      if (i >= BEMELEGIT) ido.push(performance.now() - t);
    }
    return kozepso(ido);
  }

  function koveto() {
    const kis = vaszon(), kx = kis.getContext('2d'), egesz = new Uint8ClampedArray(N * N);   // kis: a teljes kocka (az összerakónak)
    let simitott = null, ter = null, szam = 0;
    return {
      maszk(forras, ugras) {
        const W = forras.width, H = forras.height, teljes = { x: 0, y: 0, w: W, h: H }, egeszE = (t) => t.w === W && t.h === H;
        const nez = (t) => { futtat(s, forras, t); foltSzur(nyers, N, N, test); return emberDoboz(nyers, N, N, t); };
        const keres = ugras || !ter || ++szam % KERES === 0;
        if (ugras || !ter) { ter = teljes; szam = 0; }
        let hol = ter, doboz = nez(ter);
        ter = kivagas(doboz, ter, W, H);
        if (keres && !egeszE(hol)) ter = kivagas(burok(doboz, nez(teljes)), ter, W, H);   // új ember a kivágáson kívül?
        // vágás után a kivágás 1-2 lépésben áll be; máskor csak akkor nézi újra, ha az átnézés közben a maszk elveszett vagy az ember kiért belőle
        for (let i = 0; i < 3 && (ter !== hol || keres && !egeszE(hol) && i === 0); i++) { hol = ter; doboz = nez(ter); ter = kivagas(doboz, ter, W, H); }
        belsoKitolt(nyers, N, N);
        const arany = beilleszt(egesz, nyers, N, hol, W, H);
        kx.drawImage(forras, 0, 0, N, N);
        simitott = maszkSimit(simitott, egesz, ugras);
        return { m: simitott, kis, arany };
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
