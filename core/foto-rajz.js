// ===================================================================
// 📷 FOTÓ MÓD — a képpontok: fény, kitöltés, háttér, összerakás (2026-12-25)
// ===================================================================
// Tiszta függvények (nincs DOM): ugyanaz fut a Node-tesztben és a böngészőben. A canvas `filter`-t szándékosan NEM
// használjuk: az iPhone böngészője nem ismeri, ott a fény és az elmosás némán kimaradna.
// px = Uint8ClampedArray (RGBA, W*H*4); alfa = Uint8ClampedArray (W*H), a core/foto-mag.js alfa()-jából.
// ===================================================================

export const FENY_ALAP = Object.freeze({ fenyero: 0, kontraszt: 0, szinek: 0 });
export const vanFeny = f => !!f && !!(f.fenyero || f.kontraszt || f.szinek);

/** Fényerő, kontraszt, színek (−100…100) a px-en, helyben; alfa = csak ott és annyira (null = az egész kép). */
export function szinez(px, alfa, f) {
  if (!vanFeny(f)) return px;
  const b = f.fenyero * .9, k = f.kontraszt >= 0 ? 1 + f.kontraszt / 80 : 1 + f.kontraszt / 130, s = 1 + f.szinek / 100;
  for (let i = 0, o = 0; o < px.length; i++, o += 4) {
    const a = alfa ? alfa[i] / 255 : 1;
    if (!a) continue;
    const r = (px[o] - 128) * k + 128 + b, g = (px[o + 1] - 128) * k + 128 + b, c = (px[o + 2] - 128) * k + 128 + b, y = .299 * r + .587 * g + .114 * c;
    px[o] += (y + (r - y) * s - px[o]) * a; px[o + 1] += (y + (g - y) * s - px[o + 1]) * a; px[o + 2] += (y + (c - y) * s - px[o + 2]) * a;
  }
  return px;
}

/** `felso` rákeverése a px-re az alfa szerint, helyben (az eltüntetett rész kitöltése). */
export function rakever(px, felso, alfa) {
  for (let i = 0, o = 0; o < px.length; i++, o += 4) {
    const a = alfa[i] / 255;
    if (a) for (let c = 0; c < 3; c++) px[o + c] += (felso[o + c] - px[o + c]) * a;
  }
  return px;
}

/** A maszk (0/255) kövérítése: minden irányba r, lefelé még `le` képponttal (a tárgy vetett árnyéka többnyire alatta van). */
export function tagit(m, W, H, r, le = 0) {
  const seged = new Uint8ClampedArray(W * H), ki = new Uint8ClampedArray(W * H);
  // egy irány egyszerre: az utolsó teli képpont távolságával, egyetlen végigfutással
  const sor = (be, ide, n, kezd, lep, elore, hatra) => {
    let u = -Infinity;
    for (let i = 0, p = kezd; i < n; i++, p += lep) { if (be[p] > 127) u = i; if (i - u <= elore) ide[p] = 255; }
    u = Infinity;
    for (let i = n - 1, p = kezd + (n - 1) * lep; i >= 0; i--, p -= lep) { if (be[p] > 127) u = i; if (u - i <= hatra) ide[p] = 255; }
  };
  for (let y = 0; y < H; y++) sor(m, seged, W, y * W, 1, r, r);
  for (let x = 0; x < W; x++) sor(seged, ki, H, x, W, r + le, r);
  return ki;
}

/** Az elmosott háttér. A megtartott részeket (tart) KIHAGYJA az átlagból, különben a téma körül a saját színe derengene.
 *  Kicsiben számol (a hosszabb oldal ≤ 360), utána simán nagyít: telefonon is gyors. ero: 1…100. */
export function elmos(px, W, H, tart, ero) {
  const k = Math.min(1, 360 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), n = w * h;
  let t = new Float32Array(n * 4), u = new Float32Array(n * 4);   // r, g, b súlyozva + a súly
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
    const s = tart ? 1 - tart[i] / 255 : 1;
    if (s <= 0) continue;
    const q = (Math.min(h - 1, y * h / H | 0) * w + Math.min(w - 1, x * w / W | 0)) * 4;
    t[q] += px[i * 4] * s; t[q + 1] += px[i * 4 + 1] * s; t[q + 2] += px[i * 4 + 2] * s; t[q + 3] += s;
  }
  const R = Math.max(1, Math.round(ero / 100 * 14));
  const fut = (be, ki, db, hossz, sorLep, lep) => {
    for (let a = 0; a < db; a++) for (let c = 0; c < 4; c++) {
      const o = a * sorLep * 4 + c, L = lep * 4;
      let s = 0;
      for (let i = -R; i <= R; i++) s += be[o + Math.max(0, Math.min(hossz - 1, i)) * L];
      for (let i = 0; i < hossz; i++) { ki[o + i * L] = s; s += be[o + Math.min(hossz - 1, i + R + 1) * L] - be[o + Math.max(0, i - R) * L]; }
    }
  };
  const O = 1 / (2 * R + 1) ** 2;
  for (let m = 0; m < 3; m++) { fut(t, u, h, w, w, 1); fut(u, t, w, h, 1, w); for (let i = 0; i < t.length; i++) t[i] *= O; }
  // ahová a téma belsejében semmi nem jutott, ott a kép átlaga áll (úgyis a téma takarja)
  const atl = [0, 0, 0, 0]; for (let i = 0; i < t.length; i++) atl[i % 4] += t[i];
  for (let i = 0; i < n; i++) { const s = t[i * 4 + 3], j = s > 1e-3 ? [t[i * 4] / s, t[i * 4 + 1] / s, t[i * 4 + 2] / s] : atl[3] ? [atl[0] / atl[3], atl[1] / atl[3], atl[2] / atl[3]] : [0, 0, 0]; t[i * 4] = j[0]; t[i * 4 + 1] = j[1]; t[i * 4 + 2] = j[2]; }
  const ki = new Uint8ClampedArray(W * H * 4);
  for (let Y = 0, o = 0; Y < H; Y++) {
    const fy = Math.max(0, Math.min(h - 1, (Y + .5) * h / H - .5)), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), b = fy - y0;
    for (let X = 0; X < W; X++, o += 4) {
      const fx = Math.max(0, Math.min(w - 1, (X + .5) * w / W - .5)), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1), a = fx - x0;
      for (let c = 0; c < 3; c++) ki[o + c] = (t[(y0 * w + x0) * 4 + c] * (1 - a) + t[(y0 * w + x1) * 4 + c] * a) * (1 - b) + (t[(y1 * w + x0) * 4 + c] * (1 - a) + t[(y1 * w + x1) * 4 + c] * a) * b;
      ki[o + 3] = 255;
    }
  }
  return ki;
}

/** Az alfa eltolva (egész képponttal); ami kilóg a képről, elvész. */
export function eltol(alfa, W, H, dx, dy) {
  const ki = new Uint8ClampedArray(W * H), x0 = Math.max(0, dx), x1 = Math.min(W, W + dx);
  if (x1 > x0) for (let y = Math.max(0, dy); y < Math.min(H, H + dy); y++) ki.set(alfa.subarray((y - dy) * W + x0 - dx, (y - dy) * W + x1 - dx), y * W + x0);
  return ki;
}

/** Az elmozgatott rész rárajzolása az új helyére: a forrás az EREDETI kép (a ki-ből a kitöltés már eltüntette). */
function athelyez(ki, px, W, H, { alfa, dx, dy, feny }, egesz) {
  const f = new Uint8ClampedArray(px);
  szinez(f, alfa, egesz); szinez(f, alfa, feny);
  for (let y = Math.max(0, dy); y < Math.min(H, H + dy); y++) for (let x = Math.max(0, dx); x < Math.min(W, W + dx); x++) {
    const i = (y - dy) * W + x - dx, a = alfa[i] / 255, o = (y * W + x) * 4;
    if (a) { for (let c = 0; c < 3; c++) ki[o + c] += (f[i * 4 + c] - ki[o + c]) * a; ki[o + 3] = Math.max(ki[o + 3], px[i * 4 + 3] * a); }   // átlátszó helyre húzva is látszik
  }
}

/** Van-e a képen átlátszó képpont (a kész fájl ilyenkor PNG: a JPG-ben fekete lenne a helye). */
export const attetszo = (px) => { for (let i = 3; i < px.length; i += 4) if (px[i] < 250) return true; return false; };

/** '#rrggbb' → [r, g, b]; hibásra fehér. */
export const szinRgb = s => { const m = /^#([0-9a-f]{6})$/i.exec(s || ''); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [255, 255, 255]; };

/**
 * A kész kép: eredeti → kitöltés az eltüntetett és elmozgatott részek helyén → fény → az elmozgatott részek → háttér. A bemenetet nem módosítja.
 * @param {{ px, W, H, kitolt?: {px, alfa}, fenyek?: [{alfa, feny}], egesz?: feny, mozgok?: [{alfa, dx, dy, feny}], hatter?: {mod: 'ki'|'atlatszo'|'szin'|'elmosas'|'kep', szin?, ero?, px?}, tart?: alfa }} k
 *   tart nélkül (nincs kiválasztott rész) a háttér érintetlen marad: sosem lesz üres a kép.
 */
export function osszerak({ px, W, H, kitolt = null, egesz = null, fenyek = [], mozgok = [], hatter = { mod: 'ki' }, tart = null }) {
  const ki = new Uint8ClampedArray(px);
  if (kitolt) rakever(ki, kitolt.px, kitolt.alfa);
  szinez(ki, null, egesz);
  for (const f of fenyek) szinez(ki, f.alfa, f.feny);
  for (const m of mozgok) athelyez(ki, px, W, H, m, egesz);
  if (!tart || hatter.mod === 'ki') return ki;
  if (hatter.mod === 'atlatszo') { for (let i = 0; i < tart.length; i++) ki[i * 4 + 3] = tart[i] * ki[i * 4 + 3] / 255; return ki; }
  const [r, g, b] = szinRgb(hatter.szin), mogotte = hatter.mod === 'elmosas' ? elmos(ki, W, H, tart, hatter.ero || 50) : hatter.mod === 'kep' ? hatter.px : null;
  if (hatter.mod === 'kep' && !mogotte) return ki;
  const kitolto = hatter.mod !== 'elmosas';
  for (let i = 0, o = 0; i < tart.length; i++, o += 4) {
    const a = 1 - tart[i] / 255 * (kitolto ? ki[o + 3] / 255 : 1);   // az átlátszó forrásnál a lyukakon is az új háttér látszik
    if (!a) continue;
    ki[o] += ((mogotte ? mogotte[o] : r) - ki[o]) * a; ki[o + 1] += ((mogotte ? mogotte[o + 1] : g) - ki[o + 1]) * a; ki[o + 2] += ((mogotte ? mogotte[o + 2] : b) - ki[o + 2]) * a;
    if (kitolto) ki[o + 3] = 255;
  }
  return ki;
}
