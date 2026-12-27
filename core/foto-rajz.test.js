// 📷 Fotó mód — a képpontok tesztjei (2026-12-25). Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { attetszo, szinez, rakever, tagit, elmos, osszerak, eltol, szinRgb } from './foto-rajz.js';
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const W = 40, H = 30, kep = fn => { const p = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < W * H; i++) p.set([...fn(i % W, i / W | 0), 255], i * 4); return p; };
const maszk = fn => Uint8ClampedArray.from({ length: W * H }, (_, i) => (fn(i % W, i / W | 0) ? 255 : 0)), pont = (p, x, y) => [...p.subarray((y * W + x) * 4, (y * W + x) * 4 + 4)];
const bal = maszk(x => x < 20), szurke = () => kep(() => [100, 120, 140]);

t('fény: csak a rész világosodik; 0-nál bájtra azonos; −100 színek = szürke', () => {
  const p = szinez(szurke(), bal, { fenyero: 40, kontraszt: 0, szinek: 0 }); assert.ok(pont(p, 5, 5)[0] > 130); assert.deepEqual(pont(p, 30, 5), [100, 120, 140, 255]);
  assert.deepEqual(szinez(szurke(), null, { fenyero: 0, kontraszt: 0, szinek: 0 }), szurke());
  const s = pont(szinez(szurke(), null, { fenyero: 0, kontraszt: 0, szinek: -100 }), 5, 5); assert.ok(Math.max(...s.slice(0, 3)) - Math.min(...s.slice(0, 3)) <= 1);
});
t('kövérítés: minden irányba r, lefelé r + le (árnyék), a kép szélén nem ír túl', () => {
  const m = tagit(maszk((x, y) => x === 20 && y === 10), W, H, 3, 5), be = (x, y) => m[y * W + x] === 255;
  assert.ok(be(17, 10) && be(23, 10) && !be(24, 10) && be(20, 7) && !be(20, 6) && be(20, 18) && !be(20, 19));
  assert.ok(tagit(maszk(() => 0), W, H, 3).every(v => v === 0)); assert.equal(tagit(maszk((x, y) => x === 39 && y === 29), W, H, 3)[W * H - 1], 255);
});
t('elmosás: egyszínű háttér ugyanaz marad; a téma színe NEM dereng át a háttérre', () => {
  const p = pont(elmos(szurke(), W, H, null, 60), 20, 15); assert.ok(p.every((v, i) => Math.abs(v - [100, 120, 140, 255][i]) <= 1));
  const e = elmos(kep(x => (x < 20 ? [255, 0, 0] : [0, 0, 255])), W, H, bal, 60); assert.ok(pont(e, 21, 15)[0] <= 1, 'vörös derengés: ' + pont(e, 21, 15));
  const cs = elmos(kep(x => (x % 2 ? [0, 0, 0] : [200, 200, 200])), W, H, null, 80); assert.ok(Math.abs(pont(cs, 20, 15)[0] - 100) < 12);
  assert.equal(elmos(szurke(), W, H, maszk(() => 1), 60).length, W * H * 4, 'ha minden téma, akkor sem hasal el');
});
t('összerakás: átlátszó, szín, saját kép; a bemenet nem változik; választott rész nélkül a kép ép marad', () => {
  const px = szurke(), k = (hatter, tart = bal) => osszerak({ px, W, H, hatter, tart });
  assert.deepEqual([pont(k({ mod: 'atlatszo' }), 5, 5)[3], pont(k({ mod: 'atlatszo' }), 30, 5)[3]], [255, 0]);
  assert.deepEqual(pont(k({ mod: 'szin', szin: '#ff0010' }), 30, 5), [255, 0, 16, 255]); assert.deepEqual(pont(k({ mod: 'szin', szin: '#ff0010' }), 5, 5), [100, 120, 140, 255]);
  assert.deepEqual(pont(k({ mod: 'kep', px: kep(() => [1, 2, 3]) }), 30, 5), [1, 2, 3, 255]);
  assert.deepEqual(k({ mod: 'atlatszo' }, null), px); assert.deepEqual(k({ mod: 'kep' }), px, 'amíg nincs háttérkép'); assert.deepEqual(px, szurke());
});
t('átlátszó forrás (12-27: fekete hátterű JPG lett belőle): az átlátszóság megmarad és felismerhető; Szín / Saját kép kitölti; átlátszó helyre húzott rész látszik', () => {
  const px = kep((x) => (x < 10 ? [100, 120, 140] : [0, 0, 0])); for (let i = 0; i < W * H; i++) if (i % W >= 10) px[i * 4 + 3] = 0;
  const k = (o) => osszerak({ px, W, H, ...o });
  assert.equal(attetszo(szurke()), false); assert.equal(attetszo(k({})), true); assert.deepEqual(pont(k({}), 30, 5), [0, 0, 0, 0]);
  const sz = k({ hatter: { mod: 'szin', szin: '#ff0010' }, tart: bal }); assert.equal(attetszo(sz), false); assert.deepEqual([pont(sz, 15, 5), pont(sz, 5, 5)], [[255, 0, 16, 255], [100, 120, 140, 255]], 'a megtartott rész lyukain is a szín');
  assert.equal(pont(k({ hatter: { mod: 'atlatszo' }, tart: bal }), 15, 5)[3], 0);
  assert.deepEqual(pont(k({ mozgok: [{ alfa: maszk((x, y) => x < 5 && y < 5), dx: 20, dy: 0, feny: null }] }), 22, 2), [100, 120, 140, 255]);
});
t('összerakás: a kitöltés csak az eltüntetett helyre kerül, és a háttérkivétel előtt', () => {
  const ki = osszerak({ px: szurke(), W, H, kitolt: { px: kep(() => [9, 9, 9]), alfa: maszk((x, y) => x < 5 && y < 5) }, hatter: { mod: 'atlatszo' }, tart: bal });
  assert.deepEqual([pont(ki, 2, 2), pont(ki, 10, 10), pont(ki, 30, 5)[3]], [[9, 9, 9, 255], [100, 120, 140, 255], 0]);
  assert.deepEqual(rakever(szurke(), kep(() => [0, 0, 0]), maszk(() => 0)), szurke());
});
t('🖐 mozgatás: a rész az új helyén, a régi helyén a kitöltés; a képről kilógó része elvész; a fénye vele megy', () => {
  const px = kep((x, y) => (x < 5 && y < 5 ? [200, 0, 0] : [10, 10, 10])), a = maszk((x, y) => x < 5 && y < 5), k = { px, W, H, kitolt: { px: kep(() => [10, 10, 10]), alfa: a } };
  const ki = osszerak({ ...k, mozgok: [{ alfa: a, dx: 20, dy: 10, feny: null }] }); assert.deepEqual([pont(ki, 2, 2), pont(ki, 22, 12), pont(ki, 26, 12)], [[10, 10, 10, 255], [200, 0, 0, 255], [10, 10, 10, 255]]);
  const sz = osszerak({ ...k, mozgok: [{ alfa: a, dx: 37, dy: -3, feny: null }] }); assert.deepEqual(pont(sz, 38, 1), [200, 0, 0, 255]); assert.deepEqual(pont(sz, 1, 1), [10, 10, 10, 255]);
  assert.ok(pont(osszerak({ ...k, mozgok: [{ alfa: a, dx: 20, dy: 10, feny: { fenyero: 50, kontraszt: 0, szinek: 0 } }] }), 22, 12)[1] > 30);
  const e = eltol(a, W, H, 20, 10); assert.deepEqual([e[12 * W + 22], e[2 * W + 2], e.reduce((s, v) => s + (v > 0), 0)], [255, 0, 25]); assert.equal(eltol(a, W, H, -3, 28).reduce((s, v) => s + (v > 0), 0), 4); assert.ok(eltol(a, W, H, 90, 90).every(v => !v));
});
t('szín: hibás értékre fehér', () => { assert.deepEqual(szinRgb('#010203'), [1, 2, 3]); assert.deepEqual(szinRgb('piros'), [255, 255, 255]); });
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ fotó-rajz rendben');
