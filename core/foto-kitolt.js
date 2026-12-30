// ===================================================================
// 📷 FOTÓ MÓD — az eltüntetett / elhúzott rész helyének kitöltése, MODELL NÉLKÜL (2026-12-30)
// ===================================================================
// MIÉRT SAJÁT: 12-30-án a MI-GAN rögzített fájlja 404 lett → az eltüntetés és a mozgatás mindenkinél visszapattant (user: „nem
// tölti ki a helyét és vissza rakja!”). Visszatenni nem szabad: a készítők 12-28-i leírása szerint a betanított modellre NEM
// vonatkozik az MIT, csak nem kereskedelmi célra használható, a lapon pedig hirdetés fut. Ez a kitöltő a kép többi részéből
// dolgozik: nincs letöltés, nincs idegen licenc, nincs mi eltűnjön alóla.
//
// MIRE JÓ: sima háttérre (fal, papír, ég, egyszínű alap) szép, azonnal kész, és SOSEM bukik el. Mintás háttéren (fű, deszka) elmaszatol:
// ott magától elindul a szebb kitöltés (LaMa, foto-kitolt-worker.js), és lecseréli az eredményt — user 12-30: „ez ne kérdezzük meg”. Kipróbálva és elvetve 12-30: a darabonként befelé
// másoló változat a mintás képen idegen tárgyakat (arcot, gyertyát) sokszorozott.
//
// HOGYAN: kicsinyített képen a lyuk széléből sima átmenetet húz, majd szintenként finomít: a hiányzó terület minden kis négyzetéhez
// (7×7) a kép ismert részének leghasonlóbb négyzetét keresi (csak a szomszédok találatai körül), és az egymást fedő négyzetek
// súlyozott átlaga adja a képpontot. A világosságkülönbséget kiegyenlíti: a falon végigfutó átmenet nem lesz foltos.
// Tiszta függvény (nincs DOM): ugyanaz fut a Node-tesztben és a böngésző munkásában.
// ===================================================================

const SIMA = 1.6;   // mérve 12-30: sima hátterek 0,35–1,05 · szoba, szék, kávézó, fű 1,71–7,3
const R = 3, LEGKISEBB = 56, ELTERES = 40, ELTERES_AR = .35;

/** Félméretű szint: csak az ismert képpontokat átlagolja; ahol a fele sem ismert, az lyuk marad. */
function felez({ d, l, w, h }) {
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), D = new Float32Array(W * H * 3), L = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0, a = 0, b = 0, c = 0;
    for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
      const p = Math.min(h - 1, 2 * y + j) * w + Math.min(w - 1, 2 * x + i);
      if (!l[p]) { n++; a += d[p * 3]; b += d[p * 3 + 1]; c += d[p * 3 + 2]; }
    }
    const o = y * W + x;
    if (n >= 2) { D[o * 3] = a / n; D[o * 3 + 1] = b / n; D[o * 3 + 2] = c / n; } else L[o] = 1;
  }
  return { d: D, l: L, w: W, h: H };
}

/** Sima kezdet: a lyuk széléről befelé haladva a már ismert szomszédok átlaga, majd elsimítva. */
function simaKezdet({ d, l, w, h }) {
  const ismert = Uint8Array.from(l, (v) => (v ? 0 : 1)), lyuk = [];
  for (let i = 0; i < l.length; i++) if (l[i]) lyuk.push(i);
  const szomszed = (i, f) => { const x = i % w; if (x) f(i - 1); if (x < w - 1) f(i + 1); if (i >= w) f(i - w); if (i < w * (h - 1)) f(i + w); };
  for (let marad = lyuk; marad.length;) {
    const kesz = [], kov = [];
    for (const i of marad) {
      let n = 0, a = 0, b = 0, c = 0;
      szomszed(i, (j) => { if (ismert[j]) { n++; a += d[j * 3]; b += d[j * 3 + 1]; c += d[j * 3 + 2]; } });
      if (n) kesz.push([i, a / n, b / n, c / n]); else kov.push(i);
    }
    if (!kesz.length) return;   // az egész kép lyuk
    for (const [i, a, b, c] of kesz) { d[i * 3] = a; d[i * 3 + 1] = b; d[i * 3 + 2] = c; ismert[i] = 1; }
    marad = kov;
  }
  for (let k = 0; k < 500; k++) for (const i of lyuk) for (let c = 0; c < 3; c++) { let n = 0, s = 0; szomszed(i, (j) => { n++; s += d[j * 3 + c]; }); d[i * 3 + c] = s / n; }
}

/** Mennyire mintás a lyuk környéke: a képpontok átlagos eltérése a négy szomszédjuk átlagától (0…255), a lyuktól `sav` képpontig. */
function mintas({ d, l, w, h }, sav) {
  const kozel = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (l[y * w + x] && !((x && l[y * w + x - 1]) && (x < w - 1 && l[y * w + x + 1]) && (y && l[y * w + x - w]) && (y < h - 1 && l[y * w + x + w]))) for (let j = Math.max(0, y - sav); j <= Math.min(h - 1, y + sav); j++) kozel.fill(1, j * w + Math.max(0, x - sav), j * w + Math.min(w - 1, x + sav) + 1);
  let s = 0, n = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!kozel[i] || l[i] || l[i - 1] || l[i + 1] || l[i - w] || l[i + w]) continue;
    for (let c = 0; c < 3; c++) s += Math.abs(d[i * 3 + c] - (d[(i - 1) * 3 + c] + d[(i + 1) * 3 + c] + d[(i - w) * 3 + c] + d[(i + w) * 3 + c]) / 4);
    n += 3;
  }
  return n ? s / n : 0;
}
/** Sima átmenet finomítása egy szinten (a durvább szint eredményéből indul). */
function simit({ d, l, w, h }, kor) {
  const lyuk = []; for (let i = 0; i < l.length; i++) if (l[i]) lyuk.push(i);
  for (let k = 0; k < kor; k++) for (const i of lyuk) {
    const x = i % w, b = x ? i - 1 : i, j = x < w - 1 ? i + 1 : i, f = i >= w ? i - w : i, a = i < w * (h - 1) ? i + w : i;
    for (let c = 0; c < 3; c++) d[i * 3 + c] = (d[b * 3 + c] + d[j * 3 + c] + d[f * 3 + c] + d[a * 3 + c]) / 4;
  }
}

/** A (2R+1)-es négyzetek átlagszíne minden képpontra (a széleken 0: ott nincs teljes négyzet). */
function atlagok(d, w, h) {
  const ki = new Float32Array(w * h * 3), S = new Float64Array((w + 1) * (h + 1)), n = (2 * R + 1) ** 2;
  for (let c = 0; c < 3; c++) {
    for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += d[(y * w + x) * 3 + c]; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + s; } }
    for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) {
      const a = (y - R) * (w + 1), b = (y + R + 1) * (w + 1);
      ki[(y * w + x) * 3 + c] = (S[b + x + R + 1] - S[b + x - R] - S[a + x + R + 1] + S[a + x - R]) / n;
    }
  }
  return ki;
}

const vag = (v) => (v > ELTERES ? ELTERES : v < -ELTERES ? -ELTERES : v);
/** Két négyzet távolsága a világosságkülönbség levonása után (a levonás is kerül valamibe); `eddig` fölött feladja. */
function tav(d, m, w, a, b, eddig) {
  let le = 0, s = 0;
  for (let c = 0; c < 3; c++) { const t = m[a * 3 + c] - m[b * 3 + c], e = vag(t); le += (2 * R + 1) ** 2 * (e * (2 * t - e) - ELTERES_AR * e * e); }
  const hatar = eddig + le;
  for (let j = -R; j <= R; j++) {
    let p = (a + j * w - R) * 3, q = (b + j * w - R) * 3;
    for (let i = 0; i < (2 * R + 1) * 3; i++, p++, q++) { const e = d[p] - d[q]; s += e * e; }
    if (s >= hatar) return Infinity;
  }
  return s - le;
}

/** Egy szint: a lyukat érő négyzetek legjobb párja (nnf), majd a szavazás; `kor`-ször. */
function szint(sz, nnf, kor) {
  const { d, l, w, h } = sz, cel = [], jo = new Uint8Array(w * h), forras = [];
  // a négyzet ér-e lyukat: a lyuk R-rel kövérítve
  const er = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (l[y * w + x]) for (let j = Math.max(0, y - R); j <= Math.min(h - 1, y + R); j++) er.fill(1, j * w + Math.max(0, x - R), j * w + Math.min(w - 1, x + R) + 1);
  for (let y = R; y < h - R; y++) for (let x = R; x < w - R; x++) { const i = y * w + x; if (er[i]) cel.push(i); else { jo[i] = 1; forras.push(i); } }
  if (!forras.length || !cel.length) return null;
  const T = new Float32Array(w * h).fill(Infinity);
  for (let k = 0; k < kor; k++) {
    const m = atlagok(d, w, h);
    let ossz = 0;
    for (const irany of [1, -1]) for (let n = 0; n < cel.length; n++) {
      const a = cel[irany > 0 ? n : cel.length - 1 - n];
      let b = nnf[a], t = b >= 0 && jo[b] ? tav(d, m, w, a, b, Infinity) : Infinity;
      if (t === Infinity) b = -1;
      const proba = (q) => { if (q >= 0 && q < jo.length && jo[q] && q !== b) { const u = tav(d, m, w, a, q, t); if (u < t) { t = u; b = q; } } };
      for (const e of [1, -1, w, -w]) { const v = nnf[a + e]; if (v >= 0) proba(v - e); }
      if (b >= 0) { const kozep = b; for (const e of [1, -1, w, -w]) proba(kozep + e); }
      if (b < 0) { b = forras[(n * 7919) % forras.length]; t = tav(d, m, w, a, b, Infinity); }
      nnf[a] = b; T[a] = t;
    }
    for (const a of cel) ossz += T[a];
    const sz2 = Math.max(40, .25 * ossz / cel.length), uj = new Float32Array(w * h * 3), suly = new Float32Array(w * h);
    for (const a of cel) {
      const b = nnf[a], g = Math.exp(-Math.min(30, T[a] / sz2)) + 1e-9, e0 = vag(m[a * 3] - m[b * 3]), e1 = vag(m[a * 3 + 1] - m[b * 3 + 1]), e2 = vag(m[a * 3 + 2] - m[b * 3 + 2]);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const p = a + j * w + i;
        if (!l[p]) continue;
        const q = (b + j * w + i) * 3, s = g / (1 + i * i + j * j);
        uj[p * 3] += s * (d[q] + e0); uj[p * 3 + 1] += s * (d[q + 1] + e1); uj[p * 3 + 2] += s * (d[q + 2] + e2); suly[p] += s;
      }
    }
    for (let p = 0; p < suly.length; p++) if (suly[p]) for (let c = 0; c < 3; c++) d[p * 3 + c] = Math.max(0, Math.min(255, uj[p * 3 + c] / suly[p]));
  }
  return nnf;
}

export const mintassag = (px, W, H, maszk) => { const d = new Float32Array(W * H * 3), l = Uint8Array.from(maszk, (v) => (v > 127 ? 1 : 0)); for (let i = 0; i < l.length; i++) for (let c = 0; c < 3; c++) d[i * 3 + c] = px[i * 4 + c]; return mintas({ d, l, w: W, h: H }, 12); };
// ── sima háttér és árnyék ────────────────────────────────────────────────────
const SIK = .7, FOLT = 28;   // mérve 12-30, 15 képen: sima háttér .86–.99 · összetett (fű, szék, kávézó, asztalél) .07–.45
const alapfv = (x, y) => [1, x, y, x * x, x * y, y * y];
/** A maszkon kívüli képre másodfokú színfelületet illeszt (a kiugró képpontok kiesnek). `illik`: a képpontok mekkora részét írja le. */
export function sikHatter(px, W, H, maszk) {
  const s = Math.max(1, Math.round(Math.max(W, H) / 160)), P = [];
  for (let y = s >> 1; y < H; y += s) for (let x = s >> 1; x < W; x += s) { const i = y * W + x; if (maszk[i] <= 127 && px[i * 4 + 3] > 127) P.push([alapfv(x / W * 2 - 1, y / H * 2 - 1), px[i * 4], px[i * 4 + 1], px[i * 4 + 2]]); }
  const suly = new Float64Array(P.length).fill(1);
  let K = null;
  if (P.length < 60) return { illik: 0, K };
  for (let kor = 1; kor <= 12; kor++) {
    const A = Array.from({ length: 6 }, () => new Float64Array(9));
    P.forEach(([v, ...szin], q) => { for (let i = 0; i < 6; i++) { const u = suly[q] * v[i]; for (let j = 0; j < 6; j++) A[i][j] += u * v[j]; for (let c = 0; c < 3; c++) A[i][6 + c] += u * szin[c]; } });
    for (let i = 0; i < 6; i++) { A[i][i] += 1e-3; for (let r = 0; r < 6; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let j = i; j < 9; j++) A[r][j] -= f * A[i][j]; } }
    K = [0, 1, 2].map((c) => A.map((a, i) => a[6 + c] / a[i]));
    const hatar = Math.max(10, 60 / kor);
    P.forEach(([v, ...szin], q) => { const e = Math.max(...szin.map((z, c) => Math.abs(K[c].reduce((a, k, i) => a + k * v[i], 0) - z))); suly[q] = e < hatar ? (1 - (e / hatar) ** 2) ** 2 : 0; });
  }
  return { illik: suly.filter((v) => v > 0).length / P.length, K };
}
/** Sima háttéren a maszk a tárgy árnyékával, fényudvarával és apró maradékával; null, ha a háttér nem sima (ott a szebb kitöltés dolgozik).
 *  A `vedett` területhez (a listában lévő többi, látszó rész) és a nagyobb szomszédos tárgyakhoz nem nyúl. */
export function arnyekkal(px, W, H, maszk, vedett = null) {
  const { illik, K } = sikHatter(px, W, H, maszk);
  if (illik < SIK) return null;
  const n = W * H, tip = new Uint8Array(n), be = new Uint8Array(n), sor = [];   // tip: 1 = árnyék vagy fényudvar, 2 = más tárgy
  let ter = 0;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    if (maszk[i] > 127) { be[i] = 1; ter++; sor.push(i); continue; }
    if (vedett && vedett[i] > 127) continue;
    const v = alapfv(x / W * 2 - 1, y / H * 2 - 1);
    let kis = 9, nagy = 0, elt = 0, sotet = 0;
    for (let c = 0; c < 3; c++) { const h = Math.max(8, K[c].reduce((a, k, j) => a + k * v[j], 0)), p = px[i * 4 + c], r = p / h; kis = Math.min(kis, r); nagy = Math.max(nagy, r); elt = Math.max(elt, Math.abs(h - p)); sotet += (h - p) / 3; }
    if (elt >= 6) tip[i] = elt <= FOLT || (sotet > 4 && kis > .3 && nagy < 1.03 && nagy - kis < .12 + .55 * (1 - nagy)) ? 1 : 2;
  }
  const szomszed = (i, f) => { const x = i % W; if (x) f(i - 1); if (x < W - 1) f(i + 1); if (i >= W) f(i - W); if (i < n - W) f(i + W); };
  for (let i = 0; i < n; i++) if (tip[i] === 2) {   // az apró idegen folt a tárgy maradéka (a tányér pereme), a nagy egy másik tárgy
    const folt = [i]; tip[i] = 3;
    for (let a = 0; a < folt.length; a++) szomszed(folt[a], (j) => { if (tip[j] === 2) { tip[j] = 3; folt.push(j); } });
    if (folt.length <= .05 * ter) for (const j of folt) tip[j] = 1;
  }
  for (let a = 0; a < sor.length; a++) szomszed(sor[a], (j) => { if (!be[j] && tip[j] === 1) { be[j] = 1; sor.push(j); } });
  // egy kicsit kövérítve: az árnyék széle fokozatosan tűnik el
  const R = Math.max(2, Math.round(Math.max(W, H) * .008)), ki = new Uint8ClampedArray(maszk);
  for (const i of sor) { if (maszk[i] > 127) continue; const x = i % W, y = i / W | 0; for (let j = Math.max(0, y - R); j <= Math.min(H - 1, y + R); j++) for (let k = Math.max(0, x - R); k <= Math.min(W - 1, x + R); k++) { const p = j * W + k; if (tip[p] < 2 && !(vedett && vedett[p] > 127)) ki[p] = 255; } }
  return ki;
}

/** A legbővebb KÉSZ kitöltés, amire építeni lehet: csak a most is hiányzó részek (`idk`) helye van benne kitöltve. { idk, k } vagy null. */
export function alapKeres(idk, kitoltesek) {
  let jo = null;
  for (const [kulcs, k] of kitoltesek) { const a = kulcs.split('+'); if (k.kesz && a.every((x) => idk.includes(x)) && (!jo || a.length > jo.idk.length)) jo = { idk: a, k }; }
  return jo;
}
export const egyesit = (a, b) => a.map((v, i) => Math.max(v, b[i]));
/** Az `a` kitöltött terület lefedi-e a `b` egészét? */
export const lefedi = (a, b) => b.every((v, i) => v <= 127 || a[i] > 127);

/**
 * A maszk (0/255) alatti terület kitöltése a kép többi részéből.
 * @param {Uint8ClampedArray} px RGBA  @param {Uint8ClampedArray|Uint8Array} maszk W*H, >127 = kitöltendő
 * @param {(szazalek:number)=>void} [halad]
 * @returns {Uint8ClampedArray} új RGBA; a maszkon kívül a bemenet
 */
export function kitolt(px, W, H, maszk, halad = () => {}, sik = false) {
  const ki = new Uint8ClampedArray(px);
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (maszk[i] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return ki;
  // a lyuk és a környéke elég: a messzi részletek csak lassítanának és oda nem illő mintát hoznának
  const m = Math.max(48, Math.round(.75 * Math.max(x1 - x0, y1 - y0)));
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W, x1 + m + 1); y1 = Math.min(H, y1 + m + 1);
  const w = x1 - x0, h = y1 - y0, alap = { d: new Float32Array(w * h * 3), l: new Uint8Array(w * h), w, h };
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const p = (y + y0) * W + x + x0;
    if (maszk[p] > 127 || px[p * 4 + 3] < 128) alap.l[i] = 1; else for (let c = 0; c < 3; c++) alap.d[i * 3 + c] = px[p * 4 + c];
  }
  const szintek = [alap];
  while (Math.max(szintek[0].w, szintek[0].h) > LEGKISEBB && Math.min(szintek[0].w, szintek[0].h) > 4 * R + 4) szintek.unshift(felez(szintek[0]));
  const sima = sik || mintas(alap, 12) < SIMA;   // egyszínű vagy átmenetes háttér: a másolt négyzetek éles törést hagytak benne (12-30, földgömb)
  let nnf = null, elozo = null;
  szintek.forEach((sz, k) => {
    const n = sz.w * sz.h, uj = new Int32Array(n).fill(-1);
    if (!elozo) simaKezdet(sz);
    else {
      for (let y = 0, i = 0; y < sz.h; y++) for (let x = 0; x < sz.w; x++, i++) {
        const a = Math.min(elozo.h - 1, y >> 1), b = Math.min(elozo.w - 1, x >> 1), p = a * elozo.w + b, q = nnf[p];
        if (sz.l[i]) for (let c = 0; c < 3; c++) sz.d[i * 3 + c] = elozo.d[p * 3 + c];
        if (q >= 0) uj[i] = Math.min(sz.h - 1, 2 * (q / elozo.w | 0) + (y & 1)) * sz.w + Math.min(sz.w - 1, 2 * (q % elozo.w) + (x & 1));
      }
    }
    if (sima) { simit(sz, 30); nnf = uj; } else nnf = szint(sz, uj, !elozo ? 6 : k === szintek.length - 1 ? 1 : 3) || uj;
    elozo = sz;
    halad(Math.min(99, Math.round(100 * 4 ** (k + 1 - szintek.length))));
  });
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const p = (y + y0) * W + x + x0;
    if (maszk[p] > 127) { for (let c = 0; c < 3; c++) ki[p * 4 + c] = alap.d[i * 3 + c]; ki[p * 4 + 3] = 255; }
  }
  return ki;
}

// ── a szebb kitöltés be- és kimenete (a modell 512×512-es) ───────────────────
const KORNYEK = 2.6;   // mérve 12-30, 6 képen: 1,8-szorosnál a nagy lyuk szürke köd lett; 2,6-nál a kerítés, a fatörzs, a pult összeáll; 3,2-nél életlen
const tukor = (v, n) => { v = Math.abs(v) % (2 * n); return v < n ? v : 2 * n - 1 - v; };
/** A lyuk négyzetes környéke: a lyuk 2,6-szorosa, legalább 256 képpont. Kilóghat a képből: ott a kép tükörképe folytatódik. */
export function kivagas(maszk, W, H) {
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (maszk[i] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { x: 0, y: 0, s: Math.max(W, H) };
  const s = Math.max(256, Math.round(KORNYEK * Math.max(x1 - x0 + 1, y1 - y0 + 1)));
  return { x: Math.round((x0 + x1 + 1 - s) / 2), y: Math.round((y0 + y1 + 1 - s) / 2), s };
}
/** A környék N×N-ben, átlagolva: kép (RGB-síkok, 0…1; a lyukban 0) és maszk (0/1). Amiben akár egy lyukas képpont is van, az lyuk. */
export function modellBe(px, W, H, maszk, { x, y, s }, N) {
  const n = N * N, kep = new Float32Array(3 * n), m = new Float32Array(n), k = s / N;
  for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o++) {
    const a = Math.floor(x + i * k), b = Math.floor(y + j * k), c = Math.max(a + 1, Math.ceil(x + (i + 1) * k)), d = Math.max(b + 1, Math.ceil(y + (j + 1) * k));
    let db = 0, r = 0, g = 0, l = 0;
    for (let Y = b; Y < d; Y++) for (let X = a; X < c; X++) { const p = tukor(Y, H) * W + tukor(X, W); if (maszk[p] > 127) m[o] = 1; r += px[p * 4]; g += px[p * 4 + 1]; l += px[p * 4 + 2]; db++; }
    if (!m[o]) { kep[o] = r / db / 255; kep[n + o] = g / db / 255; kep[2 * n + o] = l / db / 255; }
  }
  return { kep, m };
}
/** A modell válasza (RGB-síkok, 0…255) vissza a képre: csak a maszk alatti képpontok változnak. */
export function modellKi(px, W, H, maszk, { x, y, s }, N, ki) {
  const uj = new Uint8ClampedArray(px), n = N * N;
  for (let p = 0; p < W * H; p++) if (maszk[p] > 127) {
    const X = Math.max(0, Math.min(N - 1, ((p % W) + .5 - x) * N / s - .5)), Y = Math.max(0, Math.min(N - 1, ((p / W | 0) + .5 - y) * N / s - .5));
    const a = Math.min(N - 2, X | 0), b = Math.min(N - 2, Y | 0), u = X - a, v = Y - b;
    for (let c = 0; c < 3; c++) { const q = c * n + b * N + a; uj[p * 4 + c] = (ki[q] * (1 - u) + ki[q + 1] * u) * (1 - v) + (ki[q + N] * (1 - u) + ki[q + N + 1] * u) * v; }
    uj[p * 4 + 3] = 255;
  }
  return uj;
}
