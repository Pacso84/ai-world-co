// 📷 Fotó mód — a tiszta mag tesztjei (2026-12-25). Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { maszkMeret, unio, kivon, ecset, lyukTomes, racs, pontKell, foltTisztit, jelolt, reszek, foTema, rajtaVan, ugyanaz, mattMaszk, vanEmber, mozgasHatar, megtartott, alfa } from './foto-mag.js';

let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const W = 80, H = 60;
const rajz = (fn, w = W, h = H) => ({ w, h, d: Float32Array.from({ length: w * h }, (_, i) => (fn(i % w, i / w | 0) ? 5 : -5)) });
const doboz = (x0, y0, x1, y1) => rajz((x, y) => x >= x0 && x < x1 && y >= y0 && y < y1);
const be = (m, x, y) => m.d[y * m.w + x] > 0;
const j = (m, iou = .95) => jelolt(m, iou);

t('méret: terület, közép, doboz, a szélhez tapadás aránya', () => {
  const s = maszkMeret(doboz(20, 15, 60, 45));
  assert.equal(s.px, 1200); assert.equal(s.szel, 0); assert.deepEqual(s.doboz, [20, 15, 60, 45]); assert.equal(s.stabil, 1);
  assert.ok(maszkMeret(doboz(0, 40, 80, 60)).szel > .5, 'padlósáv: a körvonala nagy része a kép szélén');
  assert.equal(maszkMeret(doboz(0, 0, 0, 0)).doboz, null);
});
t('hozzáad / elvesz / ecset; az eredeti maszk nem változik', () => {
  const a = doboz(10, 10, 30, 30), b = doboz(25, 10, 50, 30), u = unio([a, b]), k = kivon(a, b);
  assert.ok(be(u, 12, 12) && be(u, 45, 12)); assert.ok(be(k, 12, 12) && !be(k, 27, 12) && !be(k, 45, 12));
  const e = ecset(a, [[.75, .5]], .05); assert.ok(be(e, 60, 30) && !be(a, 60, 30));
  assert.ok(!be(ecset(a, [[.25, .33]], .05, false), 20, 20));
  assert.equal(unio([]), null);
  // 12-25: az emberkijelölő maszkja finomabb rácsú → közös rácson számol, nem hasal el
  const finom = rajz((x, y) => x >= 100 && x < 140 && y >= 40, 160, 120), v = unio([a, finom]); assert.deepEqual([v.w, v.h], [160, 120]); assert.ok(be(v, 40, 40) && be(v, 120, 100) && !be(v, 5, 5));
  assert.ok(!be(kivon(a, rajz(x => x < 40, 160, 120)), 24, 24) && ugyanaz(a, rajz((x, y) => x >= 20 && x < 60 && y >= 20 && y < 60, 160, 120)) && !ugyanaz(a, finom));
});
t('lyuktömés: a belső lyuk betömve, a kép széléig érő rés marad, a nagy lyuk a korlát fölött marad', () => {
  const m = rajz((x, y) => x >= 10 && x < 70 && y >= 10 && y < 50 && !(x >= 30 && x < 36 && y >= 20 && y < 26));
  assert.ok(be(lyukTomes(m), 32, 22)); assert.ok(!be(lyukTomes(m), 2, 2)); assert.ok(!be(lyukTomes(m, .001), 32, 22));
  assert.ok(!be(m, 32, 22), 'az eredeti nem változik');
});
t('rács középről kifelé; lefedett pontot nem kérdez újra', () => {
  const r = racs(6); assert.equal(r.length, 36);
  assert.ok(Math.hypot(r[0][0] - .5, r[0][1] - .5) < Math.hypot(r[35][0] - .5, r[35][1] - .5));
  const l = [j(doboz(20, 15, 60, 45))]; assert.equal(pontKell([.5, .5], l), false); assert.equal(pontKell([.05, .05], l), true);
  assert.equal(pontKell([1, 1], l), true, 'a kép sarka sem lóg túl');
});
t('megbízhatatlan, túl kicsi és egész képes találat kiesik', () => {
  assert.equal(j(doboz(20, 15, 60, 45), .5), null); assert.equal(j(doboz(20, 15, 22, 17)), null); assert.equal(j(doboz(0, 0, 80, 60)), null);
  const bizonytalan = doboz(20, 15, 60, 45); bizonytalan.d = bizonytalan.d.map(v => v / 10); assert.equal(j(bizonytalan), null);
});
t('🐛 12-25 macskás kép: a padló és a fal nem fő téma, a háttérkivétel nem tartja meg', () => {
  const macska = doboz(28, 8, 52, 52), padloB = doboz(0, 42, 24, 60), padloJ = doboz(58, 42, 80, 60), fal = doboz(0, 0, 80, 7);
  const l = reszek([padloB, macska, padloJ, fal].map(m => j(m)));
  assert.equal(foTema(l), 0); assert.equal(l[0].m, macska); assert.deepEqual(l.slice(1).map(r => r.hatter), [true, true, true]);
  const m = megtartott([l[foTema(l)].m]); assert.ok(be(m, 40, 30) && !be(m, 5, 55) && !be(m, 75, 55) && !be(m, 40, 2));
});
t('🐛 12-25 telefonos kép: a kijelző és a perem a telefon darabja, nem külön rész; a szív külön marad', () => {
  const telefon = doboz(25, 5, 50, 55), kijelzo = doboz(27, 9, 48, 48), perem = doboz(25, 50, 50, 55), sziv = doboz(48, 38, 64, 52);
  const l = reszek([kijelzo, perem, sziv, telefon].map(m => j(m)));
  assert.equal(l.length, 2); assert.equal(l[0].m, telefon); assert.equal(l[0].darab.length, 2); assert.equal(l[1].m, sziv);
});
t('ugyanaz kétszer = egy rész; csak hátteres kép → nincs fő téma; legfeljebb 8 rész', () => {
  assert.equal(reszek([j(doboz(20, 15, 60, 45)), j(doboz(20, 15, 60, 44))]).length, 1);
  assert.equal(foTema(reszek([j(doboz(0, 40, 80, 60))])), -1); assert.equal(foTema([]), -1);
  const sok = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) sok.push(j(doboz(5 + x * 14, 5 + y * 17, 13 + x * 14, 15 + y * 17)));
  assert.equal(reszek(sok).length, 8);
});
t('🐛 12-25 a toll a papíron megmarad a papírral; a tárgy mellett álló rész nem', () => {
  const papir = kivon(doboz(10, 10, 70, 50), doboz(25, 20, 55, 28));
  assert.equal(rajtaVan(doboz(25, 20, 55, 28), papir), true); assert.equal(rajtaVan(doboz(71, 15, 79, 40), papir), false); assert.equal(rajtaVan(doboz(20, 51, 60, 58), papir), false);
});
t('👤 az ember áttetszősége változatlanul jön vissza (hajszálak); 🖐 mozgatásnál a rész fele a képen marad', () => {
  const a = alfa(mattMaszk([0, .25, .5, 1], 2, 2), 2, 2); [0, 64, 128, 255].forEach((v, i) => assert.ok(Math.abs(a[i] - v) <= 1, i + ': ' + a[i]));
  assert.ok(!(mattMaszk([.5], 1, 1).d[0] > 0));
  const m = doboz(20, 15, 40, 45); assert.deepEqual(mozgasHatar(m, .1, -.1), [.1, -.1]); assert.deepEqual(mozgasHatar(m, 9, -9), [.625, -.5]);
});
t('👤 tárgyfotón a foszlányok nem számítanak embernek (12-25: egy papírgombócos képre „Ember” részt adott)', () => {
  const matt = (biz, puha) => Array.from({ length: 1000 }, (_, i) => (i < biz ? 1 : i < biz + puha ? .6 : 0));
  assert.ok(vanEmber(matt(87, 13)) && vanEmber(matt(446, 54)));   // a mért legrosszabb emberes arány is átmegy
  for (const m of [matt(60, 40), matt(73, 27), matt(80, 20), matt(3, 0), matt(0, 0)]) assert.ok(!vanEmber(m));
});
t('választás nélkül nincs háttérkivétel (nem lesz üres kép)', () => assert.equal(megtartott([]), null));
t('🐛 12-25 szellemkép: az elszórt folt eltűnik, a bizonytalan háttér teljesen átlátszó; a kis KIVÁLASZTOTT tárgy marad', () => {
  const nagy = doboz(20, 10, 50, 50), foltos = unio([nagy, doboz(60, 50, 64, 53)]), gomboc = doboz(66, 10, 72, 16);
  assert.ok(be(foltTisztit(foltos), 30, 30) && !be(foltTisztit(foltos), 61, 51));
  const m = megtartott([foltos, gomboc]); assert.ok(be(m, 30, 30) && be(m, 68, 12) && !be(m, 61, 51));
  assert.ok(alfa({ w: 4, h: 4, d: new Float32Array(16).fill(-.8) }, 8, 8).every(v => v === 0));
});
t('átlátszóság: belül teli, kívül üres, a szélen átmenet (nem recés)', () => {
  const a = alfa(doboz(20, 15, 60, 45), 800, 600, 2); assert.equal(a[300 * 800 + 400], 255); assert.equal(a[5 * 800 + 5], 0);
  const sor = [...a.subarray(300 * 800 + 180, 300 * 800 + 220)]; assert.ok(sor.filter(v => v > 0 && v < 255).length >= 3);
  assert.ok(sor.every((v, i) => !i || v >= sor[i - 1]), 'egyenletesen nő');
});
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ fotó-mag rendben');
