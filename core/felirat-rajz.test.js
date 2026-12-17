// 🎬 Videóvágó — a felirat-rajz.js valódi hívási útja (2026-12-17, szerkesztőablak 2/9, javító kör).
// MIÉRT: a Task 2 első változata a `hely` paramétert egy már létező `const hely`-lel ütköztette → SyntaxError, az egész
// modul (és vele a RÉGI lap felirata is) betölthetetlen lett, a tesztek mégsem szóltak, mert a mag-tesztek a
// felirat-rajz.js-t nem töltik be. Ez a teszt BETÖLTI a modult, és állókép-ctx-szel pontosan méri a sorok y-ját.
// Terv: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md
// A felirat-rajz.js a './mag.js'-t importálja, amit a build másol a core/videovago-mag.js-ből → itt is így állítjuk elő.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => Promise.resolve().then(fn).then(() => console.log('  ✅ ' + nev), (e) => { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); });

// A böngészős modul betöltése Node-ban: ideiglenes mappába a build által adott elrendezésben (mag.js + felirat-rajz.js).
const tmp = mkdtempSync(join(tmpdir(), 'felirat-rajz-'));
writeFileSync(join(tmp, 'mag.js'), readFileSync(join(ROOT, 'core/videovago-mag.js')));
writeFileSync(join(tmp, 'felirat-rajz.js'), readFileSync(join(ROOT, 'website/assets/free/vago/felirat-rajz.js')));

// Állókép-ctx: minden karakter 10 px széles (a betűmérettől függetlenül), a fillText y-ját rögzíti.
function ctxFelvevo() {
  const ys = [];
  const ctx = {
    save() {}, restore() {}, fillRect() {}, strokeText() {},
    measureText(s) { return { width: String(s).length * 10 }; },
    fillText(szo, x, y) { ys.push(y); },
  };
  return { ctx, ys };
}
const sor = (szavak) => ({ start: 0, end: 10, szavak: szavak.map((w, i) => ({ w, start: i, end: i + 1 })) });
const egy = sor(['szia']);                                  // 1 sor
const ketto = sor(['a'.repeat(50), 'b'.repeat(50)]);        // 500 + 10 + 500 > 860 → 2 sor

let rajz;
try {
  rajz = await import(pathToFileURL(join(tmp, 'felirat-rajz.js')).href);
} catch (e) {
  hiba++;
  console.log('  ❌ a felirat-rajz.js nem tölthető be (szintaxis/import hiba)\n     ' + e.message);
}

if (rajz) {
  // w=h=1000 → betűméret 60 px (klasszikus/doboz) → sormagasság 75 px; a „nagy” 75 px → 93,75 px.
  const ys = (stilus, s, hely) => { const f = ctxFelvevo(); rajz.feliratRajzol(f.ctx, s, 0.5, stilus, 1000, 1000, hely); return [...new Set(f.ys)]; };

  await t('🎬 hely nélkül a RÉGI kinézet: klasszikus/doboz lent (860), nagy középen (500)', () => {
    assert.deepEqual(ys('klasszikus', egy), [860]);
    assert.deepEqual(ys('doboz', egy), [860]);
    assert.deepEqual(ys('nagy', egy), [500]);
    assert.deepEqual(ys('klasszikus', ketto), [785, 860], 'két sor: az alsó 860, a felső egy sormagassággal följebb');
  });

  await t('🎬 hely megadva: fent / közép / lent a feliratAlja szerint (1 és 2 sorban)', () => {
    assert.deepEqual(ys('klasszikus', egy, 'fent'), [140]);
    assert.deepEqual(ys('klasszikus', egy, 'kozep'), [500]);
    assert.deepEqual(ys('klasszikus', egy, 'lent'), [860]);
    assert.deepEqual(ys('klasszikus', ketto, 'fent'), [140, 215], 'fent: a felső sor 140-en kezdődik');
    assert.deepEqual(ys('doboz', ketto, 'kozep'), [462.5, 537.5], 'közép: a két sor a 500 körül szimmetrikus');
    assert.deepEqual(ys('nagy', egy, 'lent'), [860], 'a kifejezett „lent” a nagy stílusnál is lent');
  });
}

rmSync(tmp, { recursive: true, force: true });
if (hiba) { console.log(`\n❌ felirat-rajz.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ felirat-rajz.test: mind rendben');
