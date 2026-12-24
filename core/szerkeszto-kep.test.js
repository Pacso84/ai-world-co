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
  const A = { atlag: 0.2, szoras: 0.1, telitettseg: 0.3, csucs: 0.5 }, B = { atlag: 0.4, szoras: 0.2, telitettseg: 0.5, csucs: 0.9 }, F = { atlag: 0, szoras: 0, telitettseg: 0, csucs: 0 };
  const m = statAtlag([A, F, B]);
  assert.ok(Math.abs(m.atlag - 0.3) < 1e-9 && Math.abs(m.szoras - 0.15) < 1e-9 && Math.abs(m.telitettseg - 0.4) < 1e-9);
  assert.deepEqual(statAtlag([F, F]), F); assert.deepEqual(statAtlag([]), F); assert.deepEqual(statAtlag([null, A]), A);
});

t('statAtlag: az áttűnéssel induló és elsötétülő jó videó jó marad', () => {
  const k = (atlag) => ({ atlag, szoras: 0.22, telitettseg: 0.35, csucs: 0.4 });
  for (const l of [[0.05, 0.5, 0.5], [0.05, 0.5, 0.06], [0.5, 0.52, 0.02]]) assert.ok(Math.abs(kepAuto(statAtlag(l.map(k))).fenyero) <= 3, l.join());
  assert.ok(kepAuto(statAtlag([0.2, 0.18, 0.5].map((a) => ({ ...k(a), szoras: 0.1 })))).fenyero >= 25, 'a többségében sötét videó világosodik');
});

// Generált RGBA-kocka: f(x, y) → szürke (0…255) vagy [r, g, b]
const kocka = (w, h, f) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const c = f(i % w, Math.floor(i / w)), v = Array.isArray(c) ? c : [c, c, c]; d.set([...v, 255], i * 4); } return statSzamol(d, w, h); };

t('statSzamol: csak a szélső fekete sávok maradnak ki, a képen belüli fekete számít', () => {
  const kep = (x, y) => (x + y) % 2 ? 0 : 200;
  const teljes = kocka(54, 30, kep), savos = kocka(54, 96, (x, y) => y >= 33 && y < 63 ? kep(x, y - 33) : 3), oldalt = kocka(90, 30, (x, y) => x >= 18 && x < 72 ? kep(x - 18, y) : 0);
  assert.ok(Math.abs(teljes.atlag - 100 / 255) < 1e-6, 'a fekete fele is beleszámít');
  for (const s of [savos, oldalt]) for (const n of Object.keys(teljes)) assert.ok(Math.abs(s[n] - teljes[n]) < 1e-9, n);
  assert.deepEqual(kocka(20, 20, () => 2), { atlag: 0, szoras: 0, telitettseg: 0, csucs: 0 });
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
  assert.ok(src.includes('readPixels('), 'a valódi kártyakiesést csak a visszaolvasás jelzi (e nélkül ~200 fekete kocka ment ki)');
});

t('az élesítés lépésköze az előnézet méretéhez igazodik (különben az előnézet és a letöltés eltérne)', () => {
  const szam = (f, n) => Number(readFileSync(join(ROOT, 'website/assets/free/vago', f), 'utf-8').match(new RegExp('const ' + n + ' = (\\d+)'))[1]);
  assert.equal(szam('kepjavito.js', 'ALAP_OLDAL'), szam('elonezet.js', 'ELO_MAX'));
});

if (hiba) { console.log(`\n❌ szerkeszto-kep.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-kep.test: mind rendben');
