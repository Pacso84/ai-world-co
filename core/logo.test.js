// 🌐 A logó (2026-12-27, user: „a honlapon is a profilkép legyen az új logónk, mert a régi nagyon ronda volt!”).
// Őrzi: minden hivatkozott logó-fájl létezik, a build ki is másolja, a méretük jó, és a régi logo.svg sehol nem jön vissza.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), A = join(ROOT, 'website', 'assets');
const B = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8').replace(/\r\n/g, '\n');
const masolt = B.match(/for \(const asset of \[([^\]]+)\]\)/)[1];

for (const [nev, px, maxKB] of [['logo.png', 96, 40], ['logo-512.png', 512, 300], ['apple-touch-icon.png', 180, 100]]) {
  const b = readFileSync(join(A, nev));
  assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [px, px], nev + ': mérete');
  assert.ok(b.length < maxKB * 1024, nev + ': minden oldalon letöltődik, nem lehet nagy (' + b.length + ')');
  assert.ok(B.includes('/assets/' + nev) && masolt.includes(`'${nev}'`), nev + ': hivatkozott ÉS kimásolt');
}
assert.ok(/<link rel="icon" type="image\/png"[^>]*href="\/assets\/logo\.png">/.test(B), 'böngészőfül');
assert.ok(/class="navbar__logo"><img src="\/assets\/logo\.png"/.test(B), 'fejléc');
assert.ok(!B.includes('logo.svg') && !existsSync(join(A, 'logo.svg')), 'a régi logó nem jön vissza');
// Megosztási kép (2026-12-27, user: „cseréld ki a megosztási képet is az új borítóra”): 1200×630, és a sarka az új borító sötétkékje, nem a régi céltáblás kép.
const { default: sharp } = await import("sharp").catch(() => ({}));
const og = readFileSync(join(A, "og-default.jpg"));
assert.ok(og.length < 300 * 1024 && masolt.includes("'og-default.jpg'"), "megosztási kép: mérete és másolása");
if (sharp) {
  const m = await sharp(og).metadata();
  assert.deepEqual([m.width, m.height], [1200, 630], "megosztási kép: mérete");
  const [r, g, b] = await sharp(og).extract({ left: 0, top: 0, width: 60, height: 60 }).resize(1, 1).removeAlpha().raw().toBuffer();
  assert.ok(r < 40 && g < 60 && b < 80, `megosztási kép: nem az új borító (${r},${g},${b})`);
}
console.log('✅ logo.test: az új logó mindenhol, a régi sehol');
