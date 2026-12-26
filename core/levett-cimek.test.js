// 🪦 Levett cikkek átirányítása (2026-12-26). Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { levettCimek, levettSzabalyok, LEVETT_CELOK } from './levett-cimek.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), cimek = levettCimek(ROOT), ALI = 'how-to-add-an-alibaba-cloud-ai-chatbot-to-your-wordpress-site';
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
t('3 nyelv × 2 alak, mindig a saját nyelvű gyűjtőoldalra', () => {
  const s = levettSzabalyok('', ['en', 'hu', 'es'], { a: 'guides' }).trim().split('\n');
  assert.deepEqual(s, ['/article/a /guides 301', '/article/a.html /guides 301', '/hu/article/a /hu/guides 301', '/hu/article/a.html /hu/guides 301', '/es/article/a /es/guides 301', '/es/article/a.html /es/guides 301']);
  assert.equal(levettSzabalyok('', ['en'], { a: 'nincs-ilyen', 'B c': 'guides' }), '');
});
t('az adatfájl ép; a levett cikk nincs az élők között, és nincs rá másik szabály', () => {
  assert.equal(cimek[ALI], 'guides');
  const elo = new Set(readdirSync(join(ROOT, 'content/articles')).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(join(ROOT, 'content/articles', f), 'utf-8'))._meta?.slug)), hist = JSON.parse(readFileSync(join(ROOT, 'content/slug-history.json'), 'utf-8'));
  for (const [s, c] of Object.entries(cimek)) { assert.ok(LEVETT_CELOK.includes(c), s); assert.ok(!elo.has(s), s + ' él'); assert.ok(!hist[s] && !Object.values(hist).includes(s), s + ' a slug-historyban is szerepel'); }
});
t('a build az átnevezési szabályok ELŐTT írja ki (a plafon-vágás ne érje)', () => assert.ok(readFileSync(join(ROOT, 'website/build.js'), 'utf-8').includes('${verifyRule}${levettSzabalyok(PROJECT_ROOT, SITE_LANGS)}${renameRules}')));
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ levett címek rendben');
