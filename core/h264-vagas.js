// 🎬 Videó: a 16-ra kiegészített kép vágásának beírása a H.264 leírásba (2026-12-27). Tiszta függvények, ugyanaz fut a Node-tesztben és a böngészőben.
// A böngésző kódolójának nem lehet megmondani, mi legyen a képen kívüli kitöltésben: a videókártyáé nulla (zöld), és a lejátszáskor 1 képpontnyi
// a kép szélére szivárog. Ezért a kódoló kiegészített képet kap (kodolo.js), a látható méretet pedig itt írjuk az SPS-be (frame_cropping).
export const tizenhatra = (n) => Math.ceil(n / 16) * 16;

const MAGAS = [100, 110, 122, 244, 44, 83, 86, 118, 128, 138, 139, 134, 135];   // ezeknél színformátum és skálázás is van a leírásban
const ue = (n) => { const x = (n + 1).toString(2); return '0'.repeat(x.length - 1) + x; };

/** SPS bájtok → bitsor (a vészjel-bájtok nélkül) és a méret mezőinek helye benne. */
function olvas(sps) {
  let bit = '', nulla = 0, i = 0;
  for (const x of sps) {
    if (nulla >= 2 && x === 3) { nulla = 0; continue; }
    bit += x.toString(2).padStart(8, '0'); nulla = x ? 0 : nulla + 1;
  }
  const u = (n) => { if (i + n > bit.length) throw new Error('SPS_CSONKA'); i += n; return parseInt(bit.slice(i - n, i), 2); };
  const g = () => { let n = 0; while (!u(1)) if (++n > 31) throw new Error('SPS_HIBAS'); return n ? 2 ** n - 1 + u(n) : 0; };
  if ((u(8) & 31) !== 7) throw new Error('NEM_SPS');
  const profil = u(8); u(16); g();
  if (MAGAS.includes(profil)) {
    if (g() !== 1) throw new Error('SPS_SZINFORMATUM');   // csak 4:2:0
    g(); g(); u(1);
    if (u(1)) throw new Error('SPS_SKALA');
  }
  g();
  const poc = g();
  if (poc === 0) g();
  else if (poc === 1) { u(1); g(); g(); for (let n = g(); n > 0; n--) g(); }
  g(); u(1);
  const cw = (g() + 1) * 16, sor = g() + 1, kocka = u(1), ch = sor * 16 * (2 - kocka);
  if (!kocka) u(1);
  u(1);
  const tol = i, van = u(1), [bal, jobb, fent, lent] = van ? [g(), g(), g(), g()] : [0, 0, 0, 0], ey = 2 * (2 - kocka);
  return { bit, tol, ig: i, cw, ch, ey, w: cw - 2 * (bal + jobb), h: ch - ey * (fent + lent) };
}

/** Az SPS szerinti tárolt (cw × ch) és látható (w × h) méret. */
export function spsMeret(sps) { const { cw, ch, w, h } = olvas(sps); return { cw, ch, w, h }; }

function spsVag(sps, w, h) {
  const s = olvas(sps), x = (s.cw - w) / 2, y = (s.ch - h) / s.ey;
  if (![x, y].every(Number.isInteger) || x < 0 || y < 0 || s.cw - w >= 16 || s.ch - h >= 32) throw new Error('SPS_MERET');
  let bit = s.bit.slice(0, s.tol) + (x || y ? '1' + ue(0) + ue(x) + ue(0) + ue(y) : '0') + s.bit.slice(s.ig, s.bit.lastIndexOf('1') + 1);
  bit = bit.padEnd(Math.ceil(bit.length / 8) * 8, '0');
  const ki = [];
  let nulla = 0;
  for (let i = 0; i < bit.length; i += 8) {
    const b = parseInt(bit.slice(i, i + 8), 2);
    if (nulla >= 2 && b <= 3) { ki.push(3); nulla = 0; }
    ki.push(b); nulla = b ? 0 : nulla + 1;
  }
  const e = spsMeret(ki);
  if (e.w !== w || e.h !== h || e.cw !== s.cw || e.ch !== s.ch) throw new Error('SPS_ELLENORZES');
  return ki;
}

/** Van-e leírás (SPS) a képkocka csomagjában is? Némelyik kódoló (Windowsos Firefox) minden kulcskockába beleteszi, és az a fájl leírását lejátszáskor felülírja. */
export function belsoSps(q) {
  for (let i = 0; i + 4 < q.length; i += 4 + ((q[i] << 24 | q[i + 1] << 16 | q[i + 2] << 8 | q[i + 3]) >>> 0)) if ((q[i + 4] & 31) === 7) return true;
  return false;
}

/** A fájlba kerülő leírás (avcC) új másolata, amelyben a látható méret w × h. Hibát dob, ha a leírás ismeretlen vagy a méret nem illik hozzá. */
export function avccVag(leiras, w, h) {
  const a = ArrayBuffer.isView(leiras) ? new Uint8Array(leiras.buffer, leiras.byteOffset, leiras.byteLength) : new Uint8Array(leiras);
  const db = a[5] & 31, ki = [...a.subarray(0, 6)];
  if (a.length < 8 || a[0] !== 1 || (a[4] & 3) !== 3 || !db) throw new Error('NEM_AVCC');   // csak 4 bájtos hosszjelzés (belsoSps)
  let i = 6;
  for (let k = 0; k < db; k++) {
    const n = a[i] << 8 | a[i + 1];
    if (i + 2 + n > a.length) throw new Error('AVCC_CSONKA');
    const s = spsVag(a.subarray(i + 2, i + 2 + n), w, h);
    ki.push(s.length >> 8, s.length & 255, ...s); i += 2 + n;
  }
  ki.push(...a.subarray(i));
  return Uint8Array.from(ki);
}
