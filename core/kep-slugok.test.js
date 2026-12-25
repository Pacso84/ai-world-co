// A Házmester árvakép-törlője (core/kep-slugok.js, 2026-12-12) — VALÓDI adaton.
// A hiba: a csalás-archív 7 borítóját minden CI-futásban „árvának” nézte és törölte
// (CI-napló 12-12 15:11: „árva borítókép törölve: 7 db — pl. crypto-atm-scams-are-rising…”),
// a csalás-képek lépés pedig utána újrarajzolta („7 új kép”).
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { kepetHasznaloSlugok, arvaKepek, szovegKepek } from './kep-slugok.js';
import { csalasArchivBetolt } from './csalas-archiv.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

// Az élő cikkek slugjai — ugyanúgy, ahogy a housekeeping.js liveArticles() olvassa.
const CIKK = join(ROOT, 'content', 'articles');
const cikkSlugok = new Set();
for (const f of readdirSync(CIKK).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
  try { const d = JSON.parse(readFileSync(join(CIKK, f), 'utf-8')); if (d._meta?.slug) cikkSlugok.add(d._meta.slug); } catch { /* */ }
}
const KEPEK = join(ROOT, 'website', 'assets', 'images');
const kepFajlok = existsSync(KEPEK) ? readdirSync(KEPEK) : [];
const archivSlugok = csalasArchivBetolt(ROOT).map(x => x.data?._meta?.slug).filter(Boolean);
const archivKepek = archivSlugok.map(s => `${s}.jpg`).filter(f => kepFajlok.includes(f));
const VEDETT = new Set(['mascot-weekly.jpg', 'og-default.jpg']);

console.log('🖼️ kep-slugok — a Házmester árvakép-listája');

t('van csalás-archív borítókép a repóban (különben a teszt semmit nem bizonyít)', () => {
  assert.ok(archivKepek.length >= 1, `archív slug: ${archivSlugok.length}, ebből kép: ${archivKepek.length}`);
});

t('minden csalás-archív slug a borítót használók között van', () => {
  const s = kepetHasznaloSlugok(ROOT, cikkSlugok);
  for (const slug of archivSlugok) assert.ok(s.has(slug), slug);
  for (const slug of cikkSlugok) assert.ok(s.has(slug), slug);
});

t('VALÓDI képmappán: egyetlen csalás-archív borító sem árva', () => {
  const arvak = arvaKepek(kepFajlok, kepetHasznaloSlugok(ROOT, cikkSlugok), VEDETT);
  const rossz = arvak.filter(f => archivKepek.includes(f));
  assert.deepEqual(rossz, [], 'törölné: ' + rossz.join(', '));
});

t('BIZONYÍTÁS: a régi logika (csak content/articles) mind a csalás-borítókat törölte volna', () => {
  const regi = arvaKepek(kepFajlok, cikkSlugok, VEDETT);
  for (const f of archivKepek) assert.ok(regi.includes(f), 'a régi kód is megtartotta volna: ' + f);
});

t('tiszta függvény: mappa, nem-kép és védett fájl kimarad; slug nélküli kép árva', () => {
  const ki = arvaKepek(['csalas', 'README.md', 'og-default.jpg', 'el-o.jpg', 'arva.webp', 'NAGY.JPG'], new Set(['el-o']), VEDETT);
  assert.deepEqual(ki, ['arva.webp', 'NAGY.JPG']);
});

t('12-25: a cikk szövegében hivatkozott kép nem árva, és minden hivatkozott kép létezik (valódi korpusz)', () => {
  const kepek = szovegKepek(ROOT), van = new Set(readdirSync(join(ROOT, 'website', 'assets', 'images')));
  assert.ok(kepek.size > 3, 'nem talált hivatkozott képet');
  assert.deepEqual(arvaKepek([...kepek], new Set(), kepek), []);
  assert.deepEqual([...kepek].filter(k => !van.has(k)), [], 'törött kép a cikk szövegében');
  assert.ok(/\.\.\.szovegKepek\(ROOT\)/.test(readFileSync(join(ROOT, 'core', 'housekeeping.js'), 'utf-8')), 'a Házmester nem védi őket');
});


if (hiba) { console.log(`❌ ${hiba} hiba`); process.exit(1); }
console.log('✅ kep-slugok: minden rendben');
