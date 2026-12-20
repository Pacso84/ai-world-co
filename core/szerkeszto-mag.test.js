// 🪟 Szerkesztőablak — a tiszta mag tesztjei (2026-12-17). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 1)
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  TORTENET_MAX, tortenetUj, tortenetLep, tortenetVissza, tortenetElore, tortenetAtir, vanVissza, vanElore,
  EQ_SAVOK, EQ_KESZ, EQ_MAX_DB, eqErtekek, eqParameterek,
  idoX, xIdo, csikCelpontok, hullam, letoltesGomb, kontraszt,
  sorSzerkesztes, szavakJavitva
} from './szerkeszto-mag.js';
import * as MAG from './szerkeszto-mag.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const kozel = (a, b, eps, uz) => assert.ok(Math.abs(a - b) <= eps, `${uz || ''} várt ≈${b}, kaptam ${a}`);

t('↶ történet: lép, vissza, előre; új lépés törli a jövőt; 50 a plafon', () => {
  let h = tortenetUj({ a: 0 });
  h = tortenetLep(h, { a: 1 }); h = tortenetLep(h, { a: 2 });
  h = tortenetVissza(h); assert.deepEqual(h.most, { a: 1 }); assert.ok(vanElore(h));
  h = tortenetLep(h, { a: 9 }); assert.equal(vanElore(h), false);
  assert.equal(tortenetLep(h, { a: 9 }), h, 'azonos állapot nem lép');
  for (let i = 0; i < 80; i++) h = tortenetLep(h, { a: 100 + i });
  assert.equal(h.mult.length, 50);
  assert.equal(TORTENET_MAX, 50);
  assert.equal(tortenetVissza(tortenetUj({ a: 0 })).most.a, 0, 'üres történetből a vissza nem dob');
});
t('↶ történet átírása (tortenetAtir): minden állapotban, az egymás mellé került azonosak összeolvadnak, a bemenet érintetlen', () => {
  const ki = x => Object.assign({}, x, { zaj: 'ki' });
  let h = tortenetUj({ zaj: 'ki', b: 1 });
  h = tortenetLep(h, { zaj: 'be', b: 1 }); h = tortenetLep(h, { zaj: 'be', b: 2 }); h = tortenetLep(h, { zaj: 'ki', b: 2 }); h = tortenetLep(h, { zaj: 'ki', b: 3 });
  h = tortenetVissza(tortenetVissza(h));   // most: { be, 2 }, jövő: { ki, 2 }, { ki, 3 }
  const elotte = JSON.stringify(h);
  assert.deepEqual(tortenetAtir(h, ki), { mult: [{ zaj: 'ki', b: 1 }], most: { zaj: 'ki', b: 2 }, jovo: [{ zaj: 'ki', b: 3 }] });
  assert.equal(JSON.stringify(h), elotte);
  assert.deepEqual(tortenetAtir(tortenetLep(tortenetUj({ zaj: 'ki' }), { zaj: 'be' }), ki), tortenetUj({ zaj: 'ki' }), 'nem marad hatástalan ↶');
});
t('↶ történet: előre-vissza oda-vissza, a vanVissza/vanElore jelez, nem módosít a bemeneten', () => {
  const h0 = tortenetUj({ a: 0 });
  assert.equal(vanVissza(h0), false); assert.equal(vanElore(h0), false);
  const h1 = tortenetLep(h0, { a: 1 });
  assert.equal(vanVissza(h1), true);
  assert.deepEqual(h0.mult, [], 'a régi történet érintetlen');
  const v = tortenetVissza(h1);
  assert.deepEqual(v.most, { a: 0 }); assert.equal(vanVissza(v), false);
  const e = tortenetElore(v);
  assert.deepEqual(e.most, { a: 1 }); assert.equal(vanElore(e), false);
  assert.equal(tortenetElore(e).most.a, 1, 'jövő nélkül az előre nem dob');
});
t('↶ történet: a legrégebbi esik ki, nem a legújabb', () => {
  let h = tortenetUj({ a: 0 });
  for (let i = 1; i <= 60; i++) h = tortenetLep(h, { a: i });
  assert.equal(h.most.a, 60);
  assert.equal(h.mult[0].a, 10, 'a 0…9 kiesett');
  assert.equal(h.mult[h.mult.length - 1].a, 59);
});
t('🎚️ EQ: kész beállítás, saját vágva ±12, ki = null, paraméterek', () => {
  assert.equal(eqErtekek('ki', []), null);
  assert.deepEqual(eqErtekek('tiszta'), [-4, -1, 0, 3, 2]);
  assert.deepEqual(eqErtekek('sajat', [20, -30, NaN, 1, 2]), [12, -12, 0, 1, 2]);
  const p = eqParameterek([-4, -1, 0, 3, 2]);
  assert.equal(p.length, 5); assert.equal(p[0].type, 'lowshelf'); assert.equal(p[4].frequency, 9000); assert.equal(p[3].gain, 3);
  assert.deepEqual(eqParameterek(null), []);
});
t('🎚️ EQ: állandók a tervből; mely kész; sáv-Q csak a peaking-nél', () => {
  assert.equal(EQ_SAVOK.length, 5); assert.equal(EQ_MAX_DB, 12);
  assert.deepEqual(EQ_KESZ.mely, [4, 2, 0, -1, -2]);
  assert.deepEqual(eqErtekek('mely'), [4, 2, 0, -1, -2]);
  const p = eqParameterek([1, 2, 3, 4, 5]);
  assert.equal(p[0].Q, undefined); assert.equal(p[1].Q, 1); assert.equal(p[2].frequency, 1200); assert.equal(p[4].Q, undefined);
  assert.deepEqual(eqErtekek('sajat', [1, 2]), [1, 2, 0, 0, 0], 'rövid saját lista nullával töltve');
  assert.deepEqual(eqErtekek('sajat'), [0, 0, 0, 0, 0]);
});
t('⏱️ idoX/xIdo oda-vissza és szélvágás', () => {
  kozel(idoX(30, 60, 400), 200, 1e-9);
  kozel(xIdo(200, 60, 400), 30, 1e-9);
  kozel(xIdo(idoX(12.3, 60, 390), 60, 390), 12.3, 1e-9);
  assert.equal(idoX(-5, 60, 400), 0); assert.equal(idoX(99, 60, 400), 400);
  assert.equal(xIdo(-10, 60, 400), 0); assert.equal(xIdo(999, 60, 400), 60);
  assert.equal(idoX(5, 0, 400), 0, 'nulla hossznál nem NaN');
  assert.equal(xIdo(5, 0, 400), 0);
});
t('📏 vékony csík célterülete ≥ 44 px, szomszédok nem fednek át', () => {
  const c = csikCelpontok([{ start: 10, end: 10.2 }, { start: 10.5, end: 10.7 }], 60, 390);
  assert.ok(c[0].x1 - c[0].x0 >= 20 && c[0].x1 <= c[1].x0);
  const egy = csikCelpontok([{ start: 30, end: 30.1 }], 60, 390);
  assert.ok(egy[0].x1 - egy[0].x0 >= 44);
  assert.deepEqual(egy.map(k => k.i), [0]);
});
t('📏 csík-célpont: a szélen nem lóg ki, széles csík marad, szűk idővonalon sem negatív', () => {
  const szel = csikCelpontok([{ start: 0, end: 0.05 }, { start: 59.95, end: 60 }], 60, 390);
  assert.ok(szel[0].x0 >= 0 && szel[1].x1 <= 390);
  assert.ok(szel[0].x1 <= szel[1].x0);
  const sz = csikCelpontok([{ start: 10, end: 40 }], 60, 390);
  kozel(sz[0].x0, idoX(10, 60, 390), 1e-9); kozel(sz[0].x1, idoX(40, 60, 390), 1e-9);
  const szuk = csikCelpontok([{ start: 0, end: 0.1 }, { start: 0.2, end: 0.3 }], 60, 30);
  for (const k of szuk) assert.ok(k.x0 >= 0 && k.x1 <= 30 && k.x1 >= k.x0, JSON.stringify(k));
  assert.ok(szuk[0].x1 <= szuk[1].x0);
  assert.deepEqual(csikCelpontok([], 60, 390), []);
});
t('〰️ hullám: üres pcm csupa 0; ismert pcm csúcsértéke', () => {
  assert.deepEqual(hullam(new Float32Array(0), 4), [0, 0, 0, 0]);
  assert.deepEqual(hullam(new Float32Array([0, 0.5, -1, 0.2]), 2), [0.5, 1]);
  const h = hullam(new Float32Array([0.1, -0.3, 0.2, 0.9, 0, 0]), 3);
  assert.equal(h.length, 3); kozel(h[0], 0.3, 1e-6); kozel(h[1], 0.9, 1e-6); assert.equal(h[2], 0);
  assert.ok(hullam(new Float32Array([5, -7]), 1)[0] <= 1, '1 fölé nem megy');
});
t('⬇ letöltés-gomb: futó felismerés/zaj = var; render = keszul; kész = kesz', () => {
  assert.equal(letoltesGomb({ felismeres: 40, zaj: null, render: null, kesz: true }).kulcs, 'var');
  assert.equal(letoltesGomb({ felismeres: null, zaj: null, render: 30, kesz: false }).szazalek, 30);
  assert.equal(letoltesGomb({ felismeres: null, zaj: null, render: null, kesz: true }).kulcs, 'kesz');
});
t('⬇ letöltés-gomb: zaj is vár; semmi nem fut és nincs kész → keszul 0; a var a futó %-át adja', () => {
  const z = letoltesGomb({ felismeres: null, zaj: 15, render: 80, kesz: false });
  assert.equal(z.kulcs, 'var'); assert.equal(z.szazalek, 15);
  assert.deepEqual(letoltesGomb({ felismeres: null, zaj: null, render: null, kesz: false }), { kulcs: 'keszul', szazalek: 0 });
  assert.equal(letoltesGomb({ felismeres: null, zaj: null, render: 55, kesz: true }).kulcs, 'keszul', 'a render a kész előtt');
  assert.equal(letoltesGomb({ felismeres: 0, zaj: null, render: null, kesz: true }).kulcs, 'var', '0% is futó munka');
  assert.equal(letoltesGomb({ felismeres: null, zaj: null, render: null, kesz: true }).szazalek, null);
});
t('🎨 kontraszt: a szerkesztő színei AA', () => {
  assert.ok(kontraszt('#ffffff', '#43705d') >= 4.5);
  assert.ok(kontraszt('#6b6454', '#eae3d6') >= 4.5);
  assert.ok(kontraszt('#9a9388', '#201d16') >= 4.5);
  assert.ok(kontraszt('#5f8a76', '#ffffff') < 4.5, 'a régi akcentus TÉNYLEG nem éri el — a mérce fog');
});
t('🎨 kontraszt: ismert végértékek (WCAG 2.1) és szimmetria', () => {
  kozel(kontraszt('#000000', '#ffffff'), 21, 1e-9);
  kozel(kontraszt('#ffffff', '#ffffff'), 1, 1e-9);
  kozel(kontraszt('#777777', '#ffffff'), 4.478, 0.01);
  kozel(kontraszt('#123456', '#fedcba'), kontraszt('#fedcba', '#123456'), 1e-12);
});
// ===== 💬 a felirat javítása (2026-12-20, Task 7) =====
const ket = [{ id: 1, w: 'helo', start: 0, end: 1 }, { id: 2, w: 'world', start: 1, end: 2 }];
t('💬 sorSzerkesztes: több szó → az első kettő id-je megmarad, a harmadik a 2. idejéből osztozik', () => {
  assert.deepEqual(sorSzerkesztes(ket, 'hello there world'), [
    { id: 1, w: 'hello', start: 0, end: 1 }, { id: 2, w: 'there', start: 1, end: 1.5 }, { id: 2, w: 'world', start: 1.5, end: 2 }]);
});
t('💬 sorSzerkesztes: üres (vagy csak szóköz) szöveg → minden szó \'\'', () => {
  for (const u of ['', '  \n ']) assert.deepEqual(sorSzerkesztes(ket, u).map(x => [x.id, x.w]), [[1, ''], [2, '']]);
});
t('💬 sorSzerkesztes: azonos szószámnál minden szó a saját idejét tartja; a fölös szóköz és sortörés nem számít', () => {
  assert.deepEqual(sorSzerkesztes(ket, ' Hello \n  világ! '), [{ id: 1, w: 'Hello', start: 0, end: 1 }, { id: 2, w: 'világ!', start: 1, end: 2 }]);
});
const het = 'a b c d e f g'.split(' ').map((w, i) => ({ id: i + 10, w, start: i, end: i + 0.8 }));
t('💬 sorSzerkesztes: kevesebb szó → a javítás ELŐTTI szavak a helyükön, a többi arányosan osztozik; a kimaradó id \'\'', () => {
  const r = sorSzerkesztes(het, 'a b c efg');   // d e f g → egy szó
  assert.deepEqual(r.filter(x => x.w), [...het.slice(0, 3), { id: 13, w: 'efg', start: 3, end: 6.8 }]);
  assert.deepEqual(r.filter(x => !x.w).map(x => x.id), [14, 15, 16]);
});
t('💬 sorSzerkesztes: bármilyen szószámnál minden új szó megvan sorrendben, a sor eredeti idején belül, minden régi id szerepel', () => {
  for (let n = 1; n <= 7; n++) for (let m = 1; m <= 16; m++) {
    const regi = het.slice(0, n), szoveg = Array.from({ length: m }, (_, i) => 'x' + i).join(' ');
    const r = sorSzerkesztes(regi, szoveg), el = r.filter(x => x.w);
    const hol = n + '→' + m;
    assert.equal(el.map(x => x.w).join(' '), szoveg, hol);
    assert.deepEqual([...new Set(r.map(x => x.id))].sort(), regi.map(x => x.id), hol);
    kozel(el[0].start, regi[0].start, 1e-9, hol); kozel(el.at(-1).end, regi.at(-1).end, 1e-9, hol);
    el.forEach((x, i) => assert.ok(x.end > x.start && (!i || x.start >= el[i - 1].end - 1e-9), hol + ': átfedő vagy üres idő'));
  }
});
t('💬 szavakJavitva: a javított id helyére a javított szavak (egyedi kulccsal), üres lista = kimarad, a többi változatlan', () => {
  const szavak = ket.concat({ id: 3, w: 'vége', start: 2, end: 3 });
  const r = szavakJavitva(szavak, { 2: [{ w: 'there', start: 1, end: 1.5 }, { w: 'world', start: 1.5, end: 2 }], 3: [] });
  assert.deepEqual(r, [{ id: 1, w: 'helo', start: 0, end: 1, kulcs: '1.0' },
    { id: 2, w: 'there', start: 1, end: 1.5, kulcs: '2.0', javitott: true }, { id: 2, w: 'world', start: 1.5, end: 2, kulcs: '2.1', javitott: true }]);
  assert.equal(szavakJavitva(szavak, undefined).length, 3, 'javítás nélkül is megy');
  assert.equal('kulcs' in szavak[0], false, 'a felismerés eredménye érintetlen');
});

// 🐛 12-20 (átnézés): a kivágott szünetre eső beírt szót a szavakAt nyom nélkül eldobta
t('💬 javitottakPotlasa: a kivágás miatt kiesett JAVÍTOTT szó visszakerül a sorrendi helyére, látható idővel; a nem javított kiesett marad', () => {
  const megt = [{ start: 0, end: 2 }, { start: 5, end: 8 }];   // 2–5 kivágva, a vágott videó 5 mp
  const sz = (kulcs, start, end, javitott) => Object.assign({ id: 1, kulcs, w: kulcs, start, end }, javitott ? { javitott } : {});
  const rend = (mind, vagott) => {
    const r = MAG.javitottakPotlasa(mind, vagott, megt);
    r.forEach((x, i) => assert.ok(x.end - x.start > 0.01 && x.start >= 0 && x.end <= 5 + 1e-9 && (!i || x.start >= r[i - 1].end - 1e-9), x.kulcs + ': ' + x.start + '–' + x.end));
    return r.map(x => x.kulcs).join(' ');
  };
  const a = sz('a', 0, 1), b = sz('b', 2.5, 3, true), c = sz('c', 3, 4, true), d = sz('d', 4, 4.5), e = sz('e', 5, 6);
  const va = sz('a', 0, 1), ve = sz('e', 2, 3);
  assert.equal(rend([a, b, c, d, e], [va, ve]), 'a b c e', 'van szabad hely: oda');
  assert.equal(rend([sz('a', 0, 2), b, c, e], [sz('a', 0, 2), ve]), 'a b c e', 'nincs hely: az előzővel osztozik');
  assert.equal(rend([b, e], [sz('e', 0, 3)]), 'b e', 'elöl nincs hely: a következővel osztozik');
  assert.equal(rend([b, c], []), 'b c', 'minden szó kiesett');
  assert.equal(rend([sz('a', 7, 8), sz('z', 8, 9, true)], [sz('a', 4, 5)]), 'a z', 'a videó legvégén');
  const v = [va, ve]; assert.equal(MAG.javitottakPotlasa([a, d, e], v, megt), v, 'nincs mit pótolni → ugyanaz a lista');
});

t('🧱 a mag nem hivatkozik böngészőre/Node-ra (a böngészőben is fut)', () => {
  const src = readFileSync(join(ROOT, 'core', 'szerkeszto-mag.js'), 'utf-8');
  for (const sz of ['import ', 'require(', 'document.', 'window.', 'process.', 'localStorage', 'indexedDB'])
    assert.equal(src.includes(sz), false, 'tiltott: ' + sz);
});

if (hiba) { console.log(`\n❌ szerkeszto-mag.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-mag.test: mind rendben');
