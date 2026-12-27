// 🖼 Szerkesztőablak — az ember az új háttér előtt (2026-12-27). Az előnézet és a letöltés UGYANEZT hívja.
// A 256×256-os maszkot az eredeti kocka színei szerint nagyítja fel (haj, ujjak széle), és alá teszi az elmosott / egyszínű / saját hátteret.
// Az elmosás az ember NÉLKÜLI háttérből készül, így nem látszik körülötte a saját elkent színe.
import { MASZK_OLDAL, kitoltes } from './szerkeszto-hatter.js';

const KIS_OLDAL = 192;   // az elmosott háttér hosszabbik oldala
const UJRA_MS = 500;
const CSUCS = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const ELMOS = `precision highp float;varying vec2 uv;uniform sampler2D kep;uniform vec2 lepes;uniform float szigma;
void main(){vec4 o=vec4(0.);float s=0.;for(int i=-24;i<=24;i++){float x=float(i),w=exp(-x*x/(2.*szigma*szigma));o+=texture2D(kep,uv+lepes*x)*w;s+=w;}gl_FragColor=o/s;}`;
const OSSZE = `precision highp float;varying vec2 uv;uniform sampler2D elol,kis,maszk,hatul;uniform float fajta;uniform vec3 szin;const float N=${MASZK_OLDAL}.;
void main(){vec4 e=texture2D(elol,uv);if(e.a==0.){gl_FragColor=vec4(0.);return;}
vec2 a=(floor(uv*N)+.5)/N;float s=0.,o=0.;
for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=a+vec2(float(x),float(y))/N,d=(q-uv)*N;vec3 k=texture2D(kis,q).rgb-e.rgb;
float w=exp(-dot(d,d)/2.5-dot(k,k)*30.)+1e-5;s+=w*texture2D(maszk,q).r;o+=w;}
float m=smoothstep(.35,.85,s/o);vec4 h=texture2D(hatul,uv);vec3 b=fajta>.5&&fajta<1.5?szin:h.rgb;
gl_FragColor=vec4(mix(b,e.rgb,m),1.);}`;

const ujVaszon = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
export const szinRgb = (s) => [1, 3, 5].map((i) => (parseInt(String(s).slice(i, i + 2), 16) || 0) / 255);

function epit(w, h) {
  const vaszon = ujVaszon(w, h), gl = vaszon.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const elenged = () => { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); vaszon.width = vaszon.height = 1; };
  const program = (forras) => {
    const p = gl.createProgram();
    for (const [t, f] of [[gl.VERTEX_SHADER, CSUCS], [gl.FRAGMENT_SHADER, forras]]) { const a = gl.createShader(t); if (!a) return null; gl.shaderSource(a, f); gl.compileShader(a); gl.attachShader(p, a); }
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
  };
  const elmos = program(ELMOS), ossze = program(OSSZE);
  if (!elmos || !ossze || Math.max(w, h) > gl.getParameter(gl.MAX_TEXTURE_SIZE) || gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h) { elenged(); return null; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const k = KIS_OLDAL / Math.max(w, h), kw = Math.max(1, Math.round(w * k)), kh = Math.max(1, Math.round(h * k));
  const szovet = (sz, m) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, gl.CLAMP_TO_EDGE);
    for (const n of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, n, gl.LINEAR);
    if (sz) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, sz, m, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    return t;
  };
  const T = { elol: szovet(), kis: szovet(), maszk: szovet(), hatul: szovet(), a: szovet(kw, kh), b: szovet(kw, kh) };
  const cel = (t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
  const F = { a: cel(T.a), b: cel(T.b) };
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const hely = (p, l) => Object.fromEntries(l.map((n) => [n, gl.getUniformLocation(p, n)]));
  return { vaszon, gl, elenged, elmos, ossze, kw, kh, T, F, hE: hely(elmos, ['kep', 'lepes', 'szigma']), hO: hely(ossze, ['elol', 'kis', 'maszk', 'hatul', 'fajta', 'szin']) };
}

/**
 * @returns {{rajzol(forras:HTMLCanvasElement|OffscreenCanvas, maszk:{m:Uint8ClampedArray}, hatter:{mod:'elmosas'|'szin'|'kep', ero:number, szin:string}, kep?:ImageBitmap|null):HTMLCanvasElement|null, lezar():void}|null}
 *   null: nincs WebGL. rajzol: a kész kocka a KÖVETKEZŐ hívásig érvényes; null = a videókártya épp kiesett (a hívó próbálja újra).
 *   forras: a (már képjavított) kocka w×h méretben; a maszk az EREDETI kockából készüljön.
 */
export function hatterRajzLetrehoz(w, h) {
  let g = epit(w, h), ujra = 0, lezarva = false, feltoltott = null;
  if (!g) return null;
  // kis: a kapott (talán már javított) kocka 256-osban. Az élkövetés ehhez hasonlít: az eredetihez mérve a kivilágosított haj széle kilyukadt
  const kis = ujVaszon(MASZK_OLDAL, MASZK_OLDAL).getContext('2d'), kicsi = ujVaszon(g.kw, g.kh).getContext('2d'), folt = ujVaszon(6, 6).getContext('2d'), maszkV = ujVaszon(MASZK_OLDAL, MASZK_OLDAL).getContext('2d');
  const maszkKep = maszkV.createImageData(MASZK_OLDAL, MASZK_OLDAL);

  function elo() {
    if (!g.gl.isContextLost()) return g;
    if (Date.now() < ujra) return null;
    const uj = epit(w, h);
    feltoltott = null;
    if (!uj) { ujra = Date.now() + UJRA_MS; return null; }
    g.elenged(); g = uj;
    return g;
  }

  /** A háttér kicsiben, az ember helye kivágva (a maszk kicsit kihizlalva, hogy a széle se színezzen) és a környező háttér színével
   *  kitöltve: üresen hagyva az elmosás ott fekete-színes pöttyöket adott, ahol a maszk az ember közepén lyukas volt (12-27). */
  function hatterKicsi(forras, m) {
    for (let i = 0; i < m.length; i++) maszkKep.data[i * 4 + 3] = m[i];
    maszkV.putImageData(maszkKep, 0, 0);
    kicsi.globalCompositeOperation = 'copy';
    kicsi.drawImage(forras, 0, 0, g.kw, g.kh);
    kicsi.globalCompositeOperation = 'destination-out';
    for (const [x, y] of [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2]]) kicsi.drawImage(maszkV.canvas, x, y, g.kw, g.kh);
    folt.globalCompositeOperation = 'copy'; folt.imageSmoothingQuality = 'high';
    folt.drawImage(kicsi.canvas, 0, 0, 6, 6);
    folt.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 8; i++) folt.drawImage(folt.canvas, 0, 0);   // félig átlátszóból teli, ugyanazzal a színnel
    folt.globalCompositeOperation = 'destination-over';
    folt.drawImage(forras, 0, 0, 6, 6);   // ha az ember az egész képet kitölti
    kicsi.globalCompositeOperation = 'destination-over';
    kicsi.drawImage(folt.canvas, 0, 0, g.kw, g.kh);
    return kicsi.canvas;
  }

  function rajzol(forras, maszk, hatter, kep) {
    if (lezarva || !elo()) return null;
    const { gl, T, F, hE, hO } = g;
    const fel = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
    const kepFel = (i, t, f) => { fel(i, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, f); };
    let hatul = T.hatul;
    try {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      if (hatter.mod === 'elmosas') {
        kepFel(0, T.hatul, hatterKicsi(forras, maszk.m));
        feltoltott = null;
        gl.useProgram(g.elmos); gl.viewport(0, 0, g.kw, g.kh);
        gl.uniform1i(hE.kep, 0); gl.uniform1f(hE.szigma, 1.5 + 9 * Math.max(0, Math.min(100, hatter.ero)) / 100);
        gl.bindFramebuffer(gl.FRAMEBUFFER, F.a); gl.uniform2f(hE.lepes, 1 / g.kw, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, F.b); fel(0, T.a); gl.uniform2f(hE.lepes, 0, 1 / g.kh); gl.drawArrays(gl.TRIANGLES, 0, 3);
        hatul = T.b;
      } else if (hatter.mod === 'kep' && kep && feltoltott !== kep) {
        const c = ujVaszon(w, h), r = kitoltes(kep.width, kep.height, w, h), x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);   // átlátszó PNG alá
        x.drawImage(kep, r.x, r.y, r.w, r.h);
        kepFel(3, T.hatul, c);
        c.width = c.height = 1; feltoltott = kep;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.useProgram(g.ossze);
      kis.drawImage(forras, 0, 0, MASZK_OLDAL, MASZK_OLDAL);
      kepFel(0, T.elol, forras); kepFel(1, T.kis, kis.canvas); fel(3, hatul);
      fel(2, T.maszk);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, MASZK_OLDAL, MASZK_OLDAL, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(maszk.m.buffer, maszk.m.byteOffset, maszk.m.length));
    } catch (e) { return null; }
    ['elol', 'kis', 'maszk', 'hatul'].forEach((n, i) => gl.uniform1i(hO[n], i));
    gl.uniform1f(hO.fajta, hatter.mod === 'elmosas' ? 0 : hatter.mod === 'kep' && kep ? 2 : 1);
    gl.uniform3fv(hO.szin, szinRgb(hatter.szin));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // a kiesés jelzése késik, a forrás is kiürülhet: a középső képpont dönt (kepjavito.js, 12-24)
    const kozep = new Uint8Array(4);
    gl.readPixels(w >> 1, h >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, kozep);
    return kozep[3] && !gl.isContextLost() ? g.vaszon : null;
  }

  return {
    rajzol,
    lezar() { if (lezarva) return; lezarva = true; g.elenged(); for (const c of [kis, kicsi, folt, maszkV]) c.canvas.width = c.canvas.height = 1; }
  };
}
