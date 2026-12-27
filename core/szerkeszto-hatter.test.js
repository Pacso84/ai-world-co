// 🖼 Videó-háttércsere — a döntések tesztjei (2026-12-27). Ingyenes, hálózat nélküli. Terv: docs/superpowers/plans/2026-12-27-video-hatter.md
import assert from 'node:assert/strict';
import { hatterUres, nagyKell, nagyMarad, jellemzoMs, foltSzur, belsoKitolt, emberDoboz, burok, kivagas, kovetoLetrehoz, beilleszt, maszkSimit, kitoltes, mp4Megjegyzes, HATTER_ALAP } from './szerkeszto-hatter.js';

let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const kozel = (a, b, eps) => assert.ok(Math.abs(a - b) <= eps, `várt ≈${b}, kaptam ${a}`);
/** w×h maszk teli téglalapokkal: [x, y, szél, mag, érték] */
const maszk = (w, h, l) => { const m = new Uint8ClampedArray(w * h); for (const [x, y, s, g, v = 255] of l) for (let j = y; j < y + g; j++) m.fill(v, j * w + x, j * w + x + s); return m; };

t('Ki = nincs mit cserélni; az alapállapot Ki', () => {
  for (const h of [null, undefined, {}, HATTER_ALAP, { mod: 'ki', ero: 90 }]) assert.equal(hatterUres(h), true);
  assert.equal(hatterUres({ mod: 'elmosas' }), false);
});

t('nagy felismerő: csak videókártyával, ha a kicsi ≤ 15 ms; 60 ms felett vagy hibás mérésnél marad a kicsi (a Redmi 26 ms-a nem kap 16 MB-ot)', () => {
  assert.equal(nagyKell({ gpu: true, kicsiMs: 15 }), true);
  assert.equal(nagyKell({ gpu: true, kicsiMs: 15.1 }), false);
  assert.equal(nagyKell({ gpu: true, kicsiMs: 26 }), false);
  assert.equal(nagyKell({ gpu: false, kicsiMs: 5 }), false);
  for (const x of [0, NaN, undefined]) assert.equal(nagyKell({ gpu: true, kicsiMs: x }), false);
  assert.equal(nagyKell(), false);
  assert.equal(nagyMarad(60), true); assert.equal(nagyMarad(60.1), false); assert.equal(nagyMarad(NaN), false);
  const terhelt = [68, 31, 75, 30, 66, 32, 70, 61];   // 12-27: a középérték (66) elvetette volna a nagyot egy 30 ms-os gépen
  assert.equal(jellemzoMs(terhelt), 32); assert.equal(terhelt[0], 68, 'a bemenetet nem rendezi át');
  assert.equal(nagyMarad(jellemzoMs(terhelt)), true); assert.equal(nagyMarad(jellemzoMs([90, 95, 88, 91, 99, 93, 90, 97])), false);
  assert.equal(jellemzoMs([5]), 5); assert.equal(nagyMarad(jellemzoMs([])), false);
});

t('foltszűrés: a kis különálló folt eltűnik, a második (kisebb) ember és a haj halvány pereme marad', () => {
  const m = maszk(100, 100, [[10, 20, 30, 70], [8, 20, 2, 70, 60], [70, 50, 10, 40], [90, 2, 4, 4]]);
  const arany = foltSzur(m, 100, 100);
  assert.equal(m[4 * 100 + 91], 0, 'lámpa-folt törölve');
  assert.equal(m[60 * 100 + 75], 255, 'második ember megvan');
  assert.equal(m[60 * 100 + 8], 60, 'halvány perem megvan');
  assert.equal(arany, (30 * 70 + 10 * 40) / 10000);
});

t('foltszűrés: a magában álló tárgy eltűnik, a kézben tartott marad', () => {
  const m = maszk(100, 100, [[10, 20, 30, 70], [40, 40, 10, 10], [70, 50, 20, 40]]), test = maszk(100, 100, [[10, 20, 30, 70]]);
  foltSzur(m, 100, 100, test);
  assert.equal(m[45 * 100 + 45], 255, 'kézben'); assert.equal(m[60 * 100 + 80], 0, 'bicikli');
  const hattal = maszk(100, 100, [[10, 20, 30, 70], [70, 50, 5, 5]]);
  foltSzur(hattal, 100, 100, new Uint8ClampedArray(10000));
  assert.equal(hattal[50 * 100 + 20], 255, 'háttal álló ember marad'); assert.equal(hattal[52 * 100 + 72], 0);
});

t('foltszűrés: nincs ember → üres maszk és 0 (nem hiba); a bizonytalan szürke folt sem ember', () => {
  assert.equal(foltSzur(new Uint8ClampedArray(400), 20, 20), 0);
  const m = maszk(20, 20, [[5, 5, 6, 6, 90]]);
  assert.equal(foltSzur(m, 20, 20), 0);
  assert.ok(m.every((v) => v === 0));
});

t('foltszűrés: a kép két széle nem ér össze (sorhatár)', () => {
  const m = maszk(50, 50, [[0, 11, 1, 1], [30, 0, 20, 50]]);   // a 11. sor eleje a memóriában a 10. sor vége mellett van
  foltSzur(m, 50, 50);
  assert.equal(m[11 * 50], 0);
});

t('belső kitöltés: a karon belüli bizonytalan rész ember lesz, a valódi rés, a perem és a háttér nem változik; a kép szélénél is jó', () => {
  const m = maszk(60, 60, [[10, 10, 40, 50], [8, 10, 2, 50, 60], [20, 20, 8, 8, 70], [35, 20, 4, 20, 5], [12, 57, 4, 3, 80]]);
  belsoKitolt(m, 60, 60);
  assert.equal(m[24 * 60 + 24], 255, 'lyuk betömve');
  assert.equal(m[30 * 60 + 36], 5, 'valódi rés nyitva');
  assert.equal(m[30 * 60 + 8], 60, 'halvány perem marad');
  assert.equal(m[59 * 60 + 14], 255, 'a kép alján is betömve');
  assert.equal(m[5 * 60 + 5], 0);
  assert.ok(belsoKitolt(new Uint8ClampedArray(400), 20, 20).every((v) => v === 0));
});

t('kivágás: a távoli ember köré vág, a közeli marad teljes kép; kis mozgásra nem ugrál, kilépésre követi; a képből nem lóg ki', () => {
  const W = 1280, H = 720, tavol = { x: 600, y: 200, w: 60, h: 300 };
  const a = kivagas(tavol, null, W, H);
  assert.deepEqual([a.w, a.h], [375, 375]);
  assert.equal(kivagas({ ...tavol, x: 620 }, a, W, H), a, 'kis mozgás: ugyanaz');
  const b = kivagas({ ...tavol, x: 760 }, a, W, H);
  assert.notEqual(b, a); assert.ok(b.x < 760 && b.x + b.w > 820);
  assert.notEqual(kivagas({ x: 620, y: 300, w: 25, h: 120 }, a, W, H), a, 'ha az ember összement (távolodik), szűkül');
  assert.deepEqual(kivagas({ x: 100, y: 0, w: 1000, h: 720 }, null, W, H), { x: 0, y: 0, w: W, h: H });
  const s = kivagas({ x: 0, y: 420, w: 60, h: 300 }, null, W, H);
  assert.ok(s.x === 0 && s.y + s.h <= H, 'sarokban');
  assert.equal(kivagas({ x: 0, y: 420, w: 60, h: 300 }, s, W, H), s, 'a kép szélén álló ember nem kényszerít új kivágást');
  assert.deepEqual(kivagas(null, a, W, H), { x: 0, y: 0, w: W, h: H }, 'eltűnt ember → újra a teljes képen keres');
});

t('kivágás: két távoli ember közös burka mindkettőt tartalmazza', () => {
  const p = { x: 100, y: 300, w: 50, h: 200 }, q = { x: 900, y: 320, w: 50, h: 200 };
  const k = kivagas(burok(p, q), null, 1280, 720);
  assert.ok(k.x <= 100 && k.x + k.w >= 950);
  assert.equal(burok(null, p), p); assert.equal(burok(p, null), p); assert.equal(burok(null, null), null);
});

t('követő: vágás után beáll, kis embernél a kivágáson fut, a belépő embert legfeljebb `koz` kocka múlva látja, és azt a részt adja vissza, amin utoljára futott', () => {
  const W = 1280, H = 720; let emberek = [{ x: 200, y: 200, w: 60, h: 300 }], utolso = null, db = 0;
  const nez = (t) => { db++; utolso = t; return emberek.filter((e) => e.x + e.w / 2 > t.x && e.x + e.w / 2 < t.x + t.w).reduce((a, b) => burok(a, b), null); };
  const lep = kovetoLetrehoz(nez, 3), fut = (u) => { const h = lep(W, H, u); assert.equal(h, utolso); return h; };
  assert.ok(fut(true).w < 500); db = 0; fut(false); assert.equal(db, 1, 'egy kocka = egy futtatás');
  emberek.push({ x: 1000, y: 200, w: 60, h: 300 }); let k = 0; while (fut(false).w < 850) k++; assert.ok(k < 3, 'belépő ember: ' + k);
  emberek = []; fut(false); const h = fut(false); assert.equal(h.w, W, 'üres kép: teljes'); db = 0; fut(false); assert.equal(db, 1);
});

t('követő: ha az ember csak a teljes képen ismerhető fel, a teljes kép maszkja marad, és nem fut kockánként négyszer', () => {
  let db = 0, utolso = null; const nez = (t) => { db++; utolso = t; return t.w === 1280 ? { x: 200, y: 200, w: 60, h: 300 } : null; }, lep = kovetoLetrehoz(nez, 3);
  assert.equal(lep(1280, 720, true).w, 1280); assert.equal(utolso.w, 1280); db = 0; for (let i = 0; i < 25; i++) assert.equal(lep(1280, 720, false).w, 1280); assert.equal(db, 25);
});

t('beillesztés és doboz: a kivágás maszkja oda kerül vissza, ahonnan jött; kívül 0', () => {
  const n = 64, W = 640, H = 640, ter = { x: 320, y: 0, w: 320, h: 320 }, cel = new Uint8ClampedArray(n * n).fill(9);
  const m = maszk(n, n, [[16, 16, 32, 32]]);
  assert.deepEqual(emberDoboz(m, n, n, ter), { x: 400, y: 80, w: 160, h: 160 });
  const arany = beilleszt(cel, m, n, ter, W, H);
  assert.equal(cel[16 * n + 48], 255, 'a közepe'); assert.equal(cel[16 * n + 10], 0); assert.equal(cel[50 * n + 48], 0);
  kozel(arany, 0.0625, 0.01);
  assert.equal(emberDoboz(new Uint8ClampedArray(n * n), n, n, ter), null);
  const teljes = new Uint8ClampedArray(n * n); beilleszt(teljes, m, n, { x: 0, y: 0, w: W, h: H }, W, H);
  assert.deepEqual([...teljes], [...m], 'teljes képnél változatlan');
});

t('simítás: a villogás csillapodik, a nagy mozgást azonnal követi, vágásnál tiszta lappal indul', () => {
  const e = maszkSimit(null, new Uint8ClampedArray([100, 0, 200, 200]), false);
  assert.deepEqual([...e], [100, 0, 200, 200], 'az első kocka változatlan');
  const s = maszkSimit(e, new Uint8ClampedArray([120, 255, 200, 199]), false);
  assert.equal(s, e, 'helyben ír');
  assert.ok(s[0] > 105 && s[0] < 118, 'kis eltérés lassan: ' + s[0]);
  assert.deepEqual([s[1], s[2], s[3]], [255, 200, 199]);
  assert.deepEqual([...maszkSimit(s, new Uint8ClampedArray([90, 240, 0, 10]), true)], [90, 240, 0, 10], 'vágásnál nincs árnyék');
  const u = new Uint8ClampedArray([1, 2]);
  const v = maszkSimit(s, u, false);
  assert.deepEqual([...v], [1, 2]); assert.notEqual(v, u, 'más méretnél új másolat');
});

t('saját kép: kitölti a kockát, középről vág', () => {
  assert.deepEqual(kitoltes(200, 100, 100, 100), { x: -50, y: 0, w: 200, h: 100 });
  assert.deepEqual(kitoltes(100, 100, 1080, 1920), { x: -420, y: 0, w: 1920, h: 1920 });
});

t('MP4-megjegyzés: felirat, háttér, mindkettő, egyik sem', () => {
  assert.equal(mp4Megjegyzes(false, false), '');
  assert.equal(mp4Megjegyzes(true, false), 'Captions generated with AI · aiworldhq.com');
  assert.equal(mp4Megjegyzes(false, true), 'Background edited with AI · aiworldhq.com');
  assert.equal(mp4Megjegyzes(true, true), 'Captions generated with AI · Background edited with AI · aiworldhq.com');
});

if (hiba) { console.log(`\n❌ szerkeszto-hatter.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-hatter.test: mind rendben');
