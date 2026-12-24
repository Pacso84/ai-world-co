// 🌗 Szerkesztőablak — a képjavító: fényerő, kontraszt, színek, élesség (2026-12-24, 2. kör, Task 6a).
// MIÉRT VAN: a user 12-22-én képjavítást kért a szerkesztőbe. Az előnézet és a letöltés UGYANEZT a modult hívja, hogy a kész videó úgy
// nézzen ki, ahogy az előnézetben látszott. Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.3, 6.4)
//
// MIT CSINÁL: a kapott kockát w×h-ra rajzolja, és egy WebGL 1 árnyalóval javítja. Minden a látogató gépén, semmi nem tárolódik.
//
// A HÍVÓNAK: kepUres(k) esetén hagyd ki. Különben ELŐBB rajzold ki az eredeti kockát, utána RÁ a rajzol() vásznát: ha a videókártya a
// kettő között esik ki, a vászon átlátszó, és alatta az eredeti kocka marad (nem fekete). A null = most nem tudott dolgozni: újrapróbálásnál
// a kockát is rajzold ki újra, mert valódi kiesésnél a 2D-vászon is kiürülhet. A kocka közepe legyen átlátszatlan (a videóé az).

const ALAP_OLDAL = 720;    // az élesítés lépésköze ehhez a hosszabbik oldalhoz igazodik (= az előnézet ELO_MAX-a, elonezet.js)
const STAT_OLDAL = 240;    // a statisztika ekkora kicsinyített képből készül
const FEKETE = 5;          // eddig (0…255) fekete egy képpont; a kép szélén végig fekete sor vagy oszlop sáv, nem a kép része
const VILAGOS = 0.58;      // e fölötti átlagnál sötétítene a kepAuto (szerkeszto-mag.js)
const UJRA_MS = 500;       // sikertelen újraépítés után ennyit vár a következő próbáig

const CSUCS = `
attribute vec2 p;
varying vec2 uv;
void main() { uv = vec2(p.x + 1.0, 1.0 - p.y) * 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

// Sorrend: élesítés (csak a világosságon, így nincs színes szegély) → fényerő → kontraszt → színek. Minden képlet 0-nál azonosság.
const ARNYALO = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 uv;
uniform sampler2D kep;
uniform vec2 lepes;
uniform float fenyero, kontraszt, szinek, elesseg;
const vec3 VIL = vec3(0.2126, 0.7152, 0.0722);
float v(float x, float y) { return dot(texture2D(kep, uv + vec2(x, y) * lepes).rgb, VIL); }
void main() {
  vec4 be = texture2D(kep, uv);
  if (be.a == 0.0) { gl_FragColor = vec4(0.0); return; }   // kiürült forrás: átlátszó marad, nem fekete
  vec3 c = be.rgb;
  if (elesseg > 0.0) {
    float y = dot(c, VIL);
    float homalyos = y * 0.25 + (v(-1.0, 0.0) + v(1.0, 0.0) + v(0.0, -1.0) + v(0.0, 1.0)) * 0.125
      + (v(-1.0, -1.0) + v(1.0, -1.0) + v(-1.0, 1.0) + v(1.0, 1.0)) * 0.0625;
    c = clamp(c + clamp((y - homalyos) * elesseg, -0.15, 0.15), 0.0, 1.0);
  }
  if (fenyero != 1.0) c = pow(max(c, 0.00001), vec3(fenyero));
  if (kontraszt > 0.0) {
    vec3 d = pow(max(1.0 - abs(2.0 * c - 1.0), 0.00001), vec3(1.0 + kontraszt)) * 0.5;
    c = mix(d, 1.0 - d, step(0.5, c));
  } else c = 0.5 + (c - 0.5) * (1.0 + kontraszt * 0.7);
  float s = szinek > 0.0 ? 1.0 + szinek * (1.0 - 0.6 * (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)))) : 1.0 + szinek;
  c = mix(vec3(dot(c, VIL)), c, s);
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

const NULLA = () => ({ atlag: 0, szoras: 0, telitettseg: 0, csucs: 0 });

function ujVaszon(w, h) {
  if (typeof document !== 'undefined') return Object.assign(document.createElement('canvas'), { width: w, height: h });
  return typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : null;
}

/** Egy kész WebGL-vászon az árnyalóval; null, ha a böngésző nem tudja (vagy a méret nem fér bele). */
function glEpit(w, h) {
  const vaszon = ujVaszon(w, h);
  if (!vaszon) return null;
  // preserveDrawingBuffer: a vászon a következő rajzol()-ig érvényes, akármikor másolja át a hívó
  const gl = vaszon.getContext('webgl', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const elenged = () => { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); vaszon.width = vaszon.height = 1; };
  const program = gl.createProgram();
  for (const [tipus, forras] of [[gl.VERTEX_SHADER, CSUCS], [gl.FRAGMENT_SHADER, ARNYALO]]) {
    const a = gl.createShader(tipus);
    if (!a) { elenged(); return null; }   // a kontextus már el is veszett
    gl.shaderSource(a, forras); gl.compileShader(a); gl.attachShader(program, a);
  }
  gl.linkProgram(program);
  if (Math.max(w, h) > gl.getParameter(gl.MAX_TEXTURE_SIZE) || gl.drawingBufferWidth !== w || gl.drawingBufferHeight !== h
    || !gl.getProgramParameter(program, gl.LINK_STATUS)) { elenged(); return null; }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);   // egy, a képet lefedő háromszög
  const p = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  // CLAMP_TO_EDGE: az élesítés a kép szélén a szélső képpontot ismétli (nincs fekete szegély); páratlan méretnél kötelező is
  for (const n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, gl.CLAMP_TO_EDGE);
  for (const n of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, n, gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);   // átlátszó rész = fekete alap, mint az előnézetben
  gl.viewport(0, 0, w, h);
  const hely = {};
  for (const n of ['lepes', 'fenyero', 'kontraszt', 'szinek', 'elesseg']) hely[n] = gl.getUniformLocation(program, n);
  const l = Math.max(1, Math.max(w, h) / ALAP_OLDAL);
  gl.uniform2f(hely.lepes, l / w, l / h);
  return { vaszon, gl, hely, elenged };
}

const ertek = (x, min) => Math.max(min, Math.min(100, Number(x) || 0)) / 100;

/**
 * @param {number} w  a kimenet (és a kocka) mérete képpontban
 * @param {number} h
 * @returns {{rajzol(forras: CanvasImageSource, k: {fenyero:number, kontraszt:number, szinek:number, elesseg:number}): HTMLCanvasElement|OffscreenCanvas|null,
 *   stat(forras: CanvasImageSource): {atlag:number, szoras:number, telitettseg:number, csucs:number}, lezar(): void} | null}
 *   null: ezen a böngészőn nincs WebGL (vagy a méret nagyobb, mint amit a videókártya tud) → a képjavítás nem érhető el.
 *   rajzol: a javított kocka vászna, a KÖVETKEZŐ rajzol() vagy lezar() hívásig érvényes; mindig a visszakapottat használd (a videókártya
 *   kiesése után másik vászon jön). null = ez a kocka nem készült el (a kártya épp kiesett, vagy a kockának még nincs képe).
 */
export function kepjavitoLetrehoz(w, h) {
  w = Math.round(w); h = Math.round(h);
  if (!(w > 0 && h > 0)) return null;
  let g = glEpit(w, h);
  if (!g) return null;
  let koztes = null, kicsi = null, ujra = 0, lezarva = false;

  /** Az élő kontextus. Kiesés után nem vár a böngészőre: új vásznat épít; ha még nem lehet, UJRA_MS múlva próbálja újra. */
  function elo() {
    if (g && !g.gl.isContextLost()) return g;
    if (Date.now() < ujra) return null;
    if (g) g.elenged();
    g = glEpit(w, h);
    if (!g) ujra = Date.now() + UJRA_MS;
    return g;
  }

  /** A kocka w×h-s vásznon. A 2D-rajzolás intézi a forgatást, a méretet és a színteret — ugyanúgy, ahogy javítás nélkül. */
  function kocka(forras) {
    const vaszon = (typeof HTMLCanvasElement !== 'undefined' && forras instanceof HTMLCanvasElement)
      || (typeof OffscreenCanvas !== 'undefined' && forras instanceof OffscreenCanvas);
    if (vaszon && forras.width === w && forras.height === h) return forras;
    if (!koztes) koztes = ujVaszon(w, h).getContext('2d');   // átlátszó alap: ebből látszik, ha a tartalma elveszett
    koztes.fillStyle = '#000'; koztes.fillRect(0, 0, w, h);
    koztes.drawImage(forras, 0, 0, w, h);
    return koztes.canvas;
  }

  function rajzol(forras, k) {
    if (lezarva || !forras || forras.readyState < 2) return null;   // a videónak még nincs kockája: üres (fekete) kép lenne
    const e = elo();
    if (!e) return null;
    const { gl, hely } = e, b = k || {};
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kocka(forras));
    } catch (hibas) { return null; }   // a kocka nem rajzolható (lezárt vagy üres forrás)
    gl.uniform1f(hely.fenyero, Math.pow(2, -1.2 * ertek(b.fenyero, -100)));
    gl.uniform1f(hely.kontraszt, ertek(b.kontraszt, -100));
    gl.uniform1f(hely.szinek, ertek(b.szinek, -100));
    gl.uniform1f(hely.elesseg, 2 * ertek(b.elesseg, 0));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // Valódi kártyakiesésnél az isContextLost() késik, és a forrás 2D-vászna is kiürül (12-24, mérve: ~200 fekete kocka jelzés nélkül).
    // A középső képpont visszaolvasása megvárja a kártyát: ha átlátszó, a forrás vagy ez a kontextus elveszett.
    const kozep = new Uint8Array(4);
    gl.readPixels(w >> 1, h >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, kozep);
    return kozep[3] && !gl.isContextLost() ? e.vaszon : null;
  }

  /** Egy kocka statisztikája kis képből, videókártya nélkül: a világosság átlaga és szórása, a színek telítettsége és a csúcsfény
   *  (0…1; ennél a képnek csak 1 %-a világosabb).
   *  Nem olvasható vagy csupa fekete kocka: mind 0. */
  function stat(forras) {
    if (lezarva || !forras) return NULLA();
    let d;
    try {
      if (!kicsi) {
        const k = Math.min(1, STAT_OLDAL / Math.max(w, h));
        kicsi = ujVaszon(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))).getContext('2d', { willReadFrequently: true });
      }
      const { width, height } = kicsi.canvas;
      kicsi.fillStyle = '#000'; kicsi.fillRect(0, 0, width, height);
      kicsi.drawImage(forras, 0, 0, width, height);
      d = kicsi.getImageData(0, 0, width, height).data;
    } catch (e) { return NULLA(); }
    return statSzamol(d, kicsi.canvas.width, kicsi.canvas.height);
  }

  function lezar() {
    if (lezarva) return;
    lezarva = true;
    if (g) g.elenged();
    for (const c of [koztes, kicsi]) if (c) c.canvas.width = c.canvas.height = 1;
    g = koztes = kicsi = null;
  }

  return { rajzol, stat, lezar };
}

/** Egy RGBA-kép statisztikája (tiszta függvény, Node-teszttel). A kép szélén lévő fekete sávok kimaradnak, a képen BELÜLI fekete számít:
 *  12-24-ig minden fekete képpont kimaradt, ezért a fekete hátterű fehér szöveg túlvilágosnak látszott, és a ✨ elszürkítette.
 *  Ha a sávok közötti rész világos, az lehet fekete alapon álló forma vagy felirat is → ilyenkor az egész kép számít, hogy ne sötétedjen
 *  (ára: a fekete sávos, túlvilágos videót a ✨ nem sötétíti). */
export function statSzamol(d, w, h) {
  const fenyes = (x, y) => { const i = (y * w + x) * 4; return Math.max(d[i], d[i + 1], d[i + 2]) > FEKETE; };
  let bal = w, jobb = -1, fent = h, lent = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (fenyes(x, y)) {
    bal = Math.min(bal, x); jobb = Math.max(jobb, x); fent = Math.min(fent, y); lent = y;
  }
  if (lent < 0) return NULLA();
  const resz = teglalapStat(d, w, bal, jobb, fent, lent);
  if (resz.atlag <= VILAGOS || (jobb - bal + 1) * (lent - fent + 1) > 0.97 * w * h) return resz;   // a hajszálnyi fekete szegély nem alap
  const egesz = teglalapStat(d, w, 0, w - 1, 0, h - 1);
  return { ...egesz, atlag: Math.min(egesz.atlag, VILAGOS) };
}

function teglalapStat(d, w, bal, jobb, fent, lent) {
  const n = (jobb - bal + 1) * (lent - fent + 1);
  const db = new Array(256).fill(0);
  let ossz = 0, negyzet = 0, szin = 0, legnagyobb = 0;
  for (let y = fent; y <= lent; y++) for (let x = bal; x <= jobb; x++) {
    const i = (y * w + x) * 4, max = Math.max(d[i], d[i + 1], d[i + 2]);
    const v = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
    ossz += v; negyzet += v * v; db[Math.round(v * 255)]++;
    szin += max - Math.min(d[i], d[i + 1], d[i + 2]); legnagyobb += max;
  }
  let csucs = 255;
  for (let felette = db[255]; csucs > 0 && felette <= n / 100; felette += db[csucs]) csucs--;
  const atlag = ossz / n;
  return { atlag, szoras: Math.sqrt(Math.max(0, negyzet / n - atlag * atlag)), telitettseg: szin / legnagyobb, csucs: csucs / 255 };
}

/** Több kocka (eleje, közepe, vége) `stat`-jából egy, a kepAuto-hoz: értékenként a középső, így egy kiugró kocka (fehér címkártya, villanás)
 *  nem számít. A fekete kocka kimarad, és a jóval világosabbak mellett a nagyon sötét is (áttűnés). Ha így a kockák többsége kiesne, nem
 *  tudni, melyik az igazi (éjszakai videó címkártyával vagy két áttűnés): mind 0, vagyis a kepAuto nem nyúl a képhez. */
export function statAtlag(lista) {
  const l = lista.filter((s) => s && s.atlag > 0.01), kuszob = Math.min(0.12, Math.max(0, ...l.map((s) => s.atlag)) / 3), ki = NULLA();
  const jo = l.filter((s) => s.atlag >= kuszob), f = jo.length >> 1;
  if (jo.length * 2 <= l.length) return ki;
  for (const n of Object.keys(ki)) { const r = jo.map((s) => s[n]).sort((a, b) => a - b); ki[n] = jo.length % 2 ? r[f] : (r[f - 1] + r[f]) / 2; }
  return ki;
}
