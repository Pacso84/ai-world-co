// TESZT — az RSS-tartalék lekérés (core/rss-tartalek.js). Ingyenes, hálózat nélkül.
// A valódi hiba (12-20…12-22): a Microsoft-csatorna a CI-ből a robot-azonosítóra körbe-átirányított
// („Too many redirects”), böngésző-fejléccel 200 — az ál-fetch pontosan így viselkedik.
import assert from 'assert/strict';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { tartalekFejlec, tartalekLetoltes, entitasJavit, hibaSzoveg, ROBOT_UA } from './rss-tartalek.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// ⚠️ Böngésző-fejlécet CSAK user-jóváhagyással kaphat csatorna („blokkot nem kerülünk meg”).
// Új elem ide CSAK akkor kerülhet, ha a user kifejezetten engedte — dátummal és idézettel a core/rss-tartalek.js fejében.
const ENGEDELYEZETT = ['microsoft-ai'];   // user 12-22: „igen mehet így!”

let pass = 0, bukott = 0;
const t = async (nev, fn) => {
  try { await fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 RSS-tartalék lekérés\n');

const MS_URL = 'https://news.microsoft.com/source/topics/ai/feed/';
const RSS = '<?xml version="1.0"?><rss version="2.0"><channel><title>AI - Source</title><item><title>A & B</title></item></channel></rss>';
// A Microsoft szervere a CI-ből: robot-azonosítóra átirányítás-hurok, böngészőre 200.
const msSzerver = async (url, opt) => {
  const ua = (opt && opt.headers && opt.headers['User-Agent']) || '';
  if (/compatible;/i.test(ua)) { const e = new TypeError('fetch failed'); e.message = 'redirect count exceeded'; throw e; }
  return { ok: true, status: 200, text: async () => RSS };
};

const feeds = JSON.parse(readFileSync(join(ROOT, 'sources/rss-feeds.json'), 'utf8'));
const lista = Array.isArray(feeds) ? feeds : (feeds.feeds || feeds.sources || []);
const ms = lista.find((f) => f.id === 'microsoft-ai');

await t('🔁 a valódi hiba: a régi robot-azonosítóval a Microsoft-csatorna bukik (a teszt ezt fogja)', async () => {
  await assert.rejects(() => msSzerver(MS_URL, { headers: { 'User-Agent': ROBOT_UA } }), /redirect/);
});

await t('✅ a Microsoft-csatorna (engedéllyel) böngésző-fejléccel letölthető', async () => {
  assert.ok(ms, 'microsoft-ai nincs a sources/rss-feeds.json-ban');
  assert.equal(ms.bongeszoFejlec, true, 'a microsoft-ai-nál hiányzik a "bongeszoFejlec": true');
  const xml = await tartalekLetoltes(ms, msSzerver);
  assert.match(xml, /AI - Source/);
});

await t('🛡️ engedély nélkül a robot-azonosító marad (nem kerülünk meg blokkot)', async () => {
  assert.deepEqual(tartalekFejlec({ url: 'https://x.example.com/feed' }), { 'User-Agent': ROBOT_UA });
  assert.deepEqual(tartalekFejlec({ url: 'https://x.example.com/feed', bongeszoFejlec: 'true' }), { 'User-Agent': ROBOT_UA });
  await assert.rejects(() => tartalekLetoltes({ url: MS_URL }, msSzerver), /redirect/);
});

await t('🔒 böngésző-fejlécet CSAK a user által engedélyezett csatornák kapnak (sources/rss-feeds.json)', async () => {
  const jelolt = lista.filter((f) => f.bongeszoFejlec !== undefined).map((f) => f.id).sort();
  assert.deepEqual(jelolt, [...ENGEDELYEZETT].sort(), 'új "bongeszoFejlec" csak user-jóváhagyással (ENGEDELYEZETT lista)');
});

await t('🧩 az escape-eletlen & javítva, a meglévő entitás marad', async () => {
  assert.equal(entitasJavit('A & B &amp; C &#38; D &lt;'), 'A &amp; B &amp; C &#38; D &lt;');
});

await t('📝 a hibasor a tartalék hibáját is mutatja', async () => {
  assert.equal(hibaSzoveg(new Error('Too many redirects'), new Error('HTTP 403')), 'Too many redirects · tartalék: HTTP 403');
  assert.equal(hibaSzoveg(new Error('HTTP 404'), new Error('HTTP 404')), 'HTTP 404');
  assert.equal(hibaSzoveg(new Error('Status code 500'), null), 'Status code 500');
});

await t('🔌 a hírgyűjtő a közös tartalékot használja (nem a régi, beégetett robot-fejlécet)', async () => {
  const src = readFileSync(join(ROOT, 'agents/rss-scraper/agent.js'), 'utf8');
  assert.match(src, /tartalekLetoltes\(feedConfig\)/);
  assert.doesNotMatch(src, /fetch\(feedConfig\.url,\s*\{\s*headers:\s*\{\s*'User-Agent'/);
  assert.match(src, /hibaSzoveg\(error,\s*e2\)/);
});

console.log(`\n${bukott ? '❌' : '✅'} ${pass} rendben, ${bukott} bukott`);
if (bukott) process.exit(1);
