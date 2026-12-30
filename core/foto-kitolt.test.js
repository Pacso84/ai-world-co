// 🩹 A saját kitöltő tesztjei (2026-12-30). Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { kitolt, kivagas, modellBe, modellKi, mintassag, sikHatter, arnyekkal, alapKeres, egyesit, lefedi } from './foto-kitolt.js';
import { modellCimek, osszesModellCim } from './modell-cimek.js';
import { eloOrszemLine } from './report-lines.js';
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const W = 160, H = 120, kep = f => { const p = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) { const [r, g, b] = f(i % W, i / W | 0); p.set([r, g, b, 255], i * 4); } return p; };
const lyuk = (x0, y0, x1, y1) => Uint8ClampedArray.from({ length: W * H }, (_, i) => (i % W >= x0 && i % W < x1 && (i / W | 0) >= y0 && (i / W | 0) < y1 ? 255 : 0));
const elteres = (a, b, m) => { let s = 0, n = 0; for (let i = 0; i < m.length; i++) if (m[i]) { for (let c = 0; c < 3; c++) s += Math.abs(a[i * 4 + c] - b[i * 4 + c]); n += 3; } return s / n; };

t('átmenetes háttér: a tárgy helye beleolvad, a lyukon kívül egyetlen képpont sem változik', () => {
  const alap = kep((x, y) => [40 + x / 2, 60 + y / 2, 120]), m = lyuk(50, 35, 110, 85), be = new Uint8ClampedArray(alap); for (let i = 0; i < m.length; i++) if (m[i]) be.set([255, 0, 0, 255], i * 4);
  const ki = kitolt(be, W, H, m); assert.ok(elteres(ki, alap, m) < 6, 'eltérés: ' + elteres(ki, alap, m)); for (let i = 0; i < m.length; i++) if (!m[i]) assert.equal(ki[i * 4], be[i * 4]);
});
t('mintás háttér: nem marad ott a tárgy színe, és jobb, mint egy egyszínű folt', () => {
  const alap = kep((x) => (x % 16 < 8 ? [200, 180, 150] : [90, 70, 50])), m = lyuk(60, 40, 100, 80), be = new Uint8ClampedArray(alap); for (let i = 0; i < m.length; i++) if (m[i]) be.set([0, 0, 255, 255], i * 4);
  assert.ok(mintassag(be, W, H, m) > 2); const folt = kep(() => [145, 125, 100]), ki = kitolt(be, W, H, m); assert.ok(elteres(ki, alap, m) < elteres(folt, alap, m), elteres(ki, alap, m) + ' / ' + elteres(folt, alap, m));
});
t('SOSEM bukik el: üres maszk, széltől szélig érő, a teljes képet fedő, egy képpontos kép', () => {
  const alap = kep((x, y) => [x, y, 9]); assert.deepEqual(kitolt(alap, W, H, new Uint8ClampedArray(W * H)), alap);
  for (const m of [lyuk(0, 0, W, 60), lyuk(0, 0, 155, H), lyuk(0, 0, W, H)]) assert.equal(kitolt(alap, W, H, m).length, alap.length);
  assert.equal(kitolt(new Uint8ClampedArray([1, 2, 3, 255]), 1, 1, new Uint8ClampedArray([255])).length, 4);
});
t('🐛 12-30 (user: „ez ne kérdezzük meg, legyen automatikus”): a sima hátteret felismeri; fűnél és a macska mögötti széknél (éles szélek, apró minta nélkül) a szebb kitöltés kell', () => {
  const m = lyuk(60, 40, 100, 80), fal = (x, y) => [120 + x / 4, 140 + y / 5, 150];
  assert.ok(sikHatter(kep(fal), W, H, m).illik > .9); assert.ok(sikHatter(kep((x, y) => ((x >> 1) + (y >> 1)) % 2 ? [60, 110, 40] : [110, 160, 70]), W, H, m).illik < .7);
  assert.ok(sikHatter(kep((x, y) => (x > 8 && x < 152 && (y >> 4) % 2 ? [120, 70, 30] : [225, 220, 210])), W, H, m).illik < .7, 'szék a fal előtt'); assert.equal(arnyekkal(kep((x, y) => ((x >> 1) + (y >> 1)) % 2 ? [60, 110, 40] : [110, 160, 70]), W, H, m), null);
});
t('🐛 12-30 az eltüntetett tárgy ÁRNYÉKA nem marad ott a sima háttéren; a mellette álló másik tárgyhoz és a védett részhez nem nyúl', () => {
  const m = lyuk(60, 40, 90, 70), be = (x, y, a, b, c, d) => x >= a && x < c && y >= b && y < d;
  const px = kep((x, y) => (be(x, y, 60, 40, 90, 70) ? [200, 40, 40] : be(x, y, 90, 45, 104, 74) ? [140, 119, 98] : be(x, y, 104, 40, 134, 70) ? [30, 60, 160] : [200, 170, 140])), r = arnyekkal(px, W, H, m);
  assert.ok(r[60 * W + 95] > 127 && r[60 * W + 75] > 127, 'az árnyék benne van'); assert.ok(r[55 * W + 120] <= 127, 'a kék tárgy marad'); assert.ok(r[20 * W + 20] <= 127);
  assert.ok(arnyekkal(px, W, H, m, lyuk(90, 45, 104, 74))[60 * W + 97] <= 127, 'a listában lévő, látszó rész védett');
  const egy = kep((x, y) => (be(x, y, 60, 40, 90, 70) ? [200, 40, 40] : be(x, y, 90, 45, 104, 74) ? [140, 119, 98] : [200, 170, 140])), ki = kitolt(egy, W, H, arnyekkal(egy, W, H, m), undefined, true); assert.ok(Math.abs(ki[(60 * W + 80) * 4] - 200) < 6 && Math.abs(ki[(60 * W + 97) * 4] - 200) < 6, 'nyom nélkül eltűnt');
});
t('🐛 12-30 a második eltüntetés a KÉSZ képre épít: csak az új helyet tölti ki, az első szép folt nem romlik vissza', () => {
  const k = new Map([['m1', { kesz: true, n: 1 }], ['m2', { kesz: false }], ['m1+m3', { kesz: true, n: 13 }], ['m9', { kesz: true }]]);
  assert.equal(alapKeres(['m1', 'm2'], k).k.n, 1); assert.deepEqual(alapKeres(['m1', 'm2', 'm3'], k).idk, ['m1', 'm3']); assert.equal(alapKeres(['m2', 'm4'], k), null, 'félkészre vagy idegenre nem épít');
  const a = Uint8ClampedArray.from([255, 0, 200]), b = Uint8ClampedArray.from([0, 255, 90]); assert.deepEqual([...egyesit(a, b)], [255, 255, 200]); assert.ok(lefedi(a, Uint8ClampedArray.from([255, 0, 255])) && !lefedi(a, b));
});
t('🐛 12-30 a szebb kitöltés elég környezetet lát (különben szürke köd lett a nagy lyukból), és a lyukon kívül semmit nem változtat', () => {
  for (const [a, b, c, d] of [[60, 30, 110, 90], [0, 0, 20, 20], [140, 100, W, H]]) {
    const m = lyuk(a, b, c, d), k = kivagas(m, W, H), N = 64, px = kep((x, y) => [x, y, 77]); assert.ok(k.s >= 256 && k.x <= a && k.y <= b && k.x + k.s >= c && k.y + k.s >= d);
    const { kep: be, m: ma } = modellBe(px, W, H, m, k, N); assert.ok(be.every((v) => v >= 0 && v <= 1) && ma.some(Boolean) && ma.some((v) => !v)); for (let i = 0; i < N * N; i++) if (ma[i]) assert.equal(be[i], 0, 'az eltüntetett tárgyból semmi nem jut a modellhez');
    const ki = modellKi(px, W, H, m, k, N, new Float32Array(3 * N * N).fill(200)); for (let i = 0; i < W * H; i++) assert.equal(ki[i * 4 + 2], m[i] ? 200 : 77);
  }
  assert.ok(kivagas(lyuk(5, 5, 155, 115), W, H).s >= 2.5 * 150);
});
t('📦 a napi őr minden külső modellt ismer, és az eltűnt modell 🔴 a riportban (12-30: a kitöltő 404-e a usertől derült ki)', () => {
  const l = osszesModellCim(); for (const x of ['slimsam-77-uniform/resolve/5850ab45', 'U-2-Netp/resolve/7112208d', 'modnet/resolve/fa2fa546', 'inpainting_lama_2025jan.onnx', 'whisper-', '@huggingface/transformers@']) assert.ok(l.some(u => u.includes(x)), x);
  assert.deepEqual(modellCimek("const A = 'https://huggingface.co/a/b/resolve/1/x.onnx';"), ['https://huggingface.co/a/b/resolve/1/x.onnx']);
  assert.ok(/^🔴.*modellje nem tölthető le/.test(eloOrszemLine({ problems: [{ code: 'MODELL_ELTUNT' }] })));
});
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ kitöltő rendben');
