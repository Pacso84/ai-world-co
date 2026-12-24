// 🌗 Szerkesztő, 2. kör: a képjavítás tiszta része + a kepjavito.js szöveges őrei (2026-12-24). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-22-szerkeszto-2-kor.md (Task 6). A WebGL-részt böngészős próba mérte (képpontokkal).
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { kepUres, kepAuto } from './szerkeszto-mag.js';
import { kepjavitoLetrehoz, statAtlag, statSzamol } from '../website/assets/free/vago/kepjavito.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const NULLA = { fenyero: 0, kontraszt: 0, szinek: 0, elesseg: 0 };
const auto = (atlag, szoras, telitettseg) => kepAuto({ atlag, szoras, telitettseg });

t('kepUres: csak akkor igaz, ha mind a négy érték 0 (a hiányzó is 0)', () => {
  assert.equal(kepUres(NULLA), true);
  assert.equal(kepUres({ mod: 'sajat', ...NULLA }), true, 'a mod nem számít');
  for (const n of Object.keys(NULLA)) for (const v of [1, -1]) assert.equal(kepUres({ ...NULLA, [n]: v }), false, n);
  for (const x of [null, undefined, {}, { fenyero: NaN }]) assert.equal(kepUres(x), true);
});

t('kepAuto: sötét → világosabb, fakó → élénkebb és kontrasztosabb', () => {
  const k = auto(0.2, 0.1, 0.1);
  assert.ok(k.fenyero >= 25 && k.szinek > 0 && k.kontraszt > 0, JSON.stringify(k));
  const f = auto(0.5, 0.08, 0.1);
  assert.equal(f.fenyero, 0); assert.ok(f.kontraszt >= 20 && f.szinek >= 20, JSON.stringify(f));
  assert.ok(auto(0.85, 0.1, 0.1).fenyero < 0, 'túlvilágos → sötétebb');
});

t('kepAuto: jó képen minden |érték| ≤ 10', () => {
  for (const a of [0.42, 0.5, 0.58]) for (const s of [0.18, 0.22, 0.3]) for (const c of [0.25, 0.35, 0.55])
    for (const [n, v] of Object.entries(auto(a, s, c))) assert.ok(Math.abs(v) <= 10, `${a}/${s}/${c} ${n}=${v}`);
});

t('kepAuto: fekete, egyszínű és fekete-fehér kép; éjszakai kép mértékkel', () => {
  assert.deepEqual(auto(0, 0, 0), NULLA, 'fekete');
  assert.equal(auto(0.5, 0, 0).kontraszt, 0, 'egyszínű szürke: nincs mit széthúzni');
  assert.equal(auto(0.5, 0.2, 0).szinek, 0, 'a fekete-fehér videó fekete-fehér marad');
  const ej = auto(0.06, 0.08, 0.4);
  assert.ok(ej.fenyero > 0 && ej.fenyero < auto(0.2, 0.1, 0.4).fenyero, 'az éjszaka éjszaka marad: ' + JSON.stringify(ej));
  assert.ok(ej.elesseg <= 3, 'a sötét kép zaját nem élesíti');
});

t('kepAuto: a teljes bemeneti rácson egész, tartományban van, és nem ugrik', () => {
  const HATAR = { fenyero: [-100, 100], kontraszt: [-100, 100], szinek: [-100, 100], elesseg: [0, 20] };
  for (let s = 0; s <= 0.5; s += 0.05) for (let c = 0; c <= 1; c += 0.1) {
    for (const csucs of [undefined, 0.4, 0.75, 1]) for (let i = 0, elozo = null; i <= 200; i++) {
      const k = kepAuto({ atlag: i / 200, szoras: s, telitettseg: c, csucs });
      assert.deepEqual(Object.keys(k), Object.keys(HATAR));
      for (const [n, [a, b]] of Object.entries(HATAR)) {
        assert.ok(Number.isInteger(k[n]) && !Object.is(k[n], -0) && k[n] >= a && k[n] <= b, `${n}=${k[n]}`);
        if (elozo) assert.ok(Math.abs(k[n] - elozo[n]) <= 6, `${n} ugrik @${i / 200}: ${elozo[n]}→${k[n]}`);
      }
      elozo = k;
    }
  }
  for (const x of [null, {}, { atlag: NaN, szoras: 1, telitettseg: 1 }]) assert.deepEqual(kepAuto(x), NULLA);
  for (const v of Object.values(auto(9, -3, 7))) assert.ok(Math.abs(v) <= 100, 'tartományon kívüli bemenet');
});

t('statAtlag: a kockák közepe; a fekete kocka (elsötétülés) nem számít, ha van másik', () => {
  const A = { atlag: 0.2, szoras: 0.1, telitettseg: 0.3, csucs: 0.5, alap: 0 }, B = { atlag: 0.4, szoras: 0.2, telitettseg: 0.5, csucs: 0.9, alap: 0 }, F = { atlag: 0, szoras: 0, telitettseg: 0, csucs: 0, alap: 0 };
  const m = statAtlag([A, F, B]);
  assert.ok(Math.abs(m.atlag - 0.3) < 1e-9 && Math.abs(m.szoras - 0.15) < 1e-9 && Math.abs(m.telitettseg - 0.4) < 1e-9);
  assert.deepEqual(statAtlag([F, F]), F); assert.deepEqual(statAtlag([]), F); assert.deepEqual(statAtlag([null, A]), A);
});

t('statAtlag: az áttűnéssel induló és elsötétülő jó videó jó marad', () => {
  const k = (atlag) => ({ atlag, szoras: 0.22, telitettseg: 0.35, csucs: 0.4 });
  for (const l of [[0.05, 0.5, 0.5], [0.05, 0.5, 0.06], [0.5, 0.52, 0.02]]) assert.ok(Math.abs(kepAuto(statAtlag(l.map(k))).fenyero) <= 3, l.join());
  assert.ok(kepAuto(statAtlag([0.2, 0.18, 0.5].map((a) => ({ ...k(a), szoras: 0.1 })))).fenyero >= 25, 'a többségében sötét videó világosodik');
});

t('statAtlag: egyetlen kiugró kocka se felfelé, se lefelé nem viszi el; a többség dönt', () => {
  const k = (atlag) => ({ atlag, szoras: 0.1, telitettseg: 0.35, csucs: 0.5 }), feny = (...l) => kepAuto(statAtlag(l.map(k))).fenyero;
  for (const [kiugro, a] of [[0.9, 0.28], [0.96, 0.3], [0.5, 0.15], [0.05, 0.3], [0, 0.3]])
    for (const l of [[kiugro, a, a], [a, kiugro, a], [a, a, kiugro]]) assert.equal(feny(...l), feny(a, a, a), l.join());
  assert.ok(feny(0.9, 0.28, 0.28) > 0);
  // a két valódi kocka sem egyforma: bármilyen harmadik mellett kettejük közé esik az eredmény (nincs küszöb, ami az egyiket kidobná)
  for (const a of [0.09, 0.11, 0.119, 0.121, 0.13, 0.2, 0.3]) for (const b of [0.11, 0.13, 0.2, 0.3]) for (let i = 0; i <= 50; i++) {
    const m = statAtlag([a, i / 50, b].map(k)).atlag, [x, y] = [Math.min(a, b), Math.max(a, b)];
    if (a >= 0.11) assert.ok(m >= x - 1e-9 && m <= y + 1e-9, [a, i / 50, b, m].join());
  }
  assert.ok(feny(0.11, 0.13, 0.9) >= 25 && feny(0.11, 0.3, 0.96) > 0);
  for (const fix of [[0.13, 0.9], [0.3, 0.96], [0.5, 0.5], [0.05, 0.5]]) for (let i = 1, e = null; i <= 1000; i++) {   // a harmadik kocka lassú változása nem ugraszt
    const f = feny(i / 1000 + 0.01, ...fix); if (e !== null) assert.ok(Math.abs(f - e) <= 5, fix + ' @' + i / 1000 + ': ' + e + '→' + f); e = f;
  }
  // nincs többség (két nagyon sötét + egy világos: éjszaka címkártyával VAGY két áttűnés): inkább nem nyúl hozzá
  assert.deepEqual([feny(0.04, 0.96, 0.04), feny(0.05, 0.5, 0.06)], [0, 0]);
});

// Generált RGBA-kocka: f(x, y) → szürke (0…255) vagy [r, g, b]
const kocka = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const c = f(i % w, Math.floor(i / w)), v = Array.isArray(c) ? c : [c, c, c]; d.set([...v, 255], i * 4); } return statSzamol(d, w, h); };

t('statSzamol: csak a szélső fekete sávok maradnak ki, a képen belüli fekete számít', () => {
  const kep = (x, y) => (x + y) % 2 ? 0 : 200;
  const teljes = kocka(54, 30, kep), savos = kocka(54, 96, (x, y) => y >= 33 && y < 63 ? kep(x, y - 33) : 3), oldalt = kocka(90, 30, (x, y) => x >= 18 && x < 72 ? kep(x - 18, y) : 0);
  assert.ok(Math.abs(teljes.atlag - 100 / 255) < 1e-6, 'a fekete fele is beleszámít');
  for (const s of [savos, oldalt]) for (const n of ['atlag', 'szoras', 'telitettseg', 'csucs']) assert.ok(Math.abs(s[n] - teljes[n]) < 1e-9, n);
  assert.deepEqual(kocka(20, 20, () => 2), { atlag: 0, szoras: 0, telitettseg: 0, csucs: 0, alap: 0 });
  assert.ok(Math.abs(kocka(50, 50, (x) => x === 25 ? 255 : 30).csucs - 1) < 1e-9, 'a 2 %-nyi fehér a csúcs');
  assert.ok(kocka(50, 50, (x, y) => x === 25 && y < 20 ? 255 : 30).csucs < 0.13, 'a 0,8 %-nyi nem');
});

t('kepAuto valódi hibával: fekete hátterű fehér szöveg — se sötétebb, se sokkal világosabb', () => {
  for (const suru of [3, 6, 12, 25]) {   // a szöveg aránya kb. 1/suru
    const st = kocka(54, 96, (x, y) => x > 8 && x < 46 && y > 20 && y < 76 && (x * 7 + y * 3) % suru === 0 ? 245 : 0), k = kepAuto(st);
    assert.ok(k.fenyero >= 0 && k.fenyero <= 12 && k.kontraszt >= -5 && k.kontraszt <= 10, suru + ' ' + JSON.stringify([st, k]));
  }
  assert.ok(auto(0.95, 0.05, 0).fenyero > -12, 'a világos, kontrasztos kép sem szürkül el');
});

t('fekete alapon álló világos forma nem sötétedik; a sávos sötét videó világosodik', () => {
  const teglalap = (w, h, x0, x1, y0, y1, f) => kepAuto(kocka(w, h, (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1 ? f(x, y) : 0)).fenyero;
  const feher = () => 245, sotet = (x, y) => 20 + (x * 7 + y * 5) % 50;
  for (const [nev, ...t4] of [['négyzet', 40, 95, 90, 150], ['nagy', 10, 125, 20, 220], ['csík', 0, 135, 100, 140], ['oszlop', 50, 85, 0, 240]]) {
    const f = teglalap(135, 240, ...t4, feher); assert.ok(f >= 0 && f <= 15, nev + ' ' + f);
  }
  assert.ok(teglalap(135, 240, 1, 134, 1, 239, () => 225) < -10, 'hajszálnyi fekete szegély: a túlvilágos videó sötétedik');
  for (const [nev, ...t4] of [['felül-alul', 0, 135, 82, 158], ['oldalt', 30, 105, 0, 240], ['körben', 20, 115, 60, 180]]) assert.ok(teglalap(135, 240, ...t4, sotet) >= 25, nev);
});

t('fekete sávos világos videó: nem világosodik, és a határnál semmi nem ugrik', () => {
  let e = null;
  for (let v = 90; v <= 235; v++) {
    const k = kepAuto(kocka(135, 240, (x, y) => y >= 82 && y < 158 ? v - 20 + (x * 7 + y * 5) % 41 : 0));
    assert.ok(v < 110 || k.fenyero === 0, v + ' ' + JSON.stringify(k));
    assert.ok(v < 190 || k.kontraszt <= 20, 'a kontraszt sem tolja a világosat a fehér felé: ' + k.kontraszt);
    if (e) for (const n of Object.keys(k)) assert.ok(Math.abs(k[n] - e[n]) <= 4, `${n} ugrik @${v}: ${e[n]}→${k[n]}`);
    e = k;
  }
});

t('kepAuto: éjszakai utca és sötét képernyő mérsékelten, a valóban alulexponált jobban', () => {
  const lampas = kepAuto(kocka(54, 96, (x, y) => (x % 18 - 9) ** 2 + (y - 30) ** 2 < 12 ? [255, 220, 150] : (x * y) % 3 ? 3 : 14));
  assert.ok(lampas.fenyero >= 0 && lampas.fenyero <= 15, JSON.stringify(lampas));
  const kepernyo = kepAuto(kocka(96, 54, (x, y) => y % 4 === 1 && (x * 5 + y) % 3 ? 215 : 30));
  assert.ok(kepernyo.fenyero >= 0 && kepernyo.fenyero <= 20, JSON.stringify(kepernyo));
  // sötét képernyőfelvétel mért adata: a szórása egy alulexponált képével azonos, csak a fehér betűk árulják el
  const mert = kepAuto({ atlag: 0.137, szoras: 0.083, telitettseg: 0.085, csucs: 0.8 }); assert.ok(mert.fenyero <= 20, JSON.stringify(mert));
  assert.ok(kepAuto({ atlag: 0.163, szoras: 0.097, telitettseg: 0.5, csucs: 0.45 }).fenyero >= 25, 'alulexponált');
  for (const [a, s] of [[0.2, 0.1], [0.15, 0.09], [0.25, 0.15]]) assert.ok(auto(a, s, 0.4).fenyero >= 25, a + '/' + s);
});

t('🧱 kepjavito.js: WebGL nélkül null; nincs import, hálózat, tárolás', () => {
  assert.equal(kepjavitoLetrehoz(100, 100), null, 'Node-ban nincs vászon');
  const src = readFileSync(join(ROOT, 'website/assets/free/vago/kepjavito.js'), 'utf-8').replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const sz of ['import ', 'import(', 'fetch(', 'XMLHttpRequest', 'localStorage', 'indexedDB', 'webgl2']) assert.equal(src.includes(sz), false, 'tiltott: ' + sz);
  assert.ok(src.includes("getContext('webgl'"));
});

t('rajzol: ha a visszaolvasott képpont átlátszó (valódi kártyakiesés), null — különben fekete kocka menne ki', () => {
  let alfa = 255;
  const sajat = { drawingBufferWidth: 8, drawingBufferHeight: 8, isContextLost: () => false, getParameter: () => 4096, getExtension: () => null,
    readPixels: (...a) => { a.at(-1).set([0, 0, 0, alfa]); } };
  const gl = new Proxy(sajat, { get: (o, n) => n in o ? o[n] : () => ({}) }), ketD = { fillRect() {}, drawImage() {} };
  globalThis.document = { createElement: () => ({ getContext: (n) => n === 'webgl' ? gl : ketD }) };
  try {
    const k = kepjavitoLetrehoz(8, 8), b = { ...NULLA, fenyero: 20 };
    assert.ok(k.rajzol({}, b)); alfa = 0; assert.equal(k.rajzol({}, b), null); alfa = 255; assert.ok(k.rajzol({}, b), 'utána újra működik');
  } finally { delete globalThis.document; }
});

t('az élesítés lépésköze az előnézet méretéhez igazodik (különben az előnézet és a letöltés eltérne)', () => {
  const szam = (f, n) => Number(readFileSync(join(ROOT, 'website/assets/free/vago', f), 'utf-8').match(new RegExp('const ' + n + ' = (\\d+)'))[1]);
  assert.equal(szam('kepjavito.js', 'ALAP_OLDAL'), szam('elonezet.js', 'ELO_MAX'));
});

if (hiba) { console.log(`\n❌ szerkeszto-kep.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-kep.test: mind rendben');
