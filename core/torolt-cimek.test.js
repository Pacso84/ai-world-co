// 🧹 A VÉGLEG TÖRÖLT CIKKEK (2026-12-28): a régi cím jó helyre visz, és egyik sem él / íródik újra.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { toroltCim, toroltCimek, elerhetetlenCikkek } from './torolt-cimek.js';
import { TOROLT } from './torolt-cimek-adat.js';
import { allExistingGuideTitles, isRemovedTopic } from './topic-dedup.js';
import { onRequest } from '../functions/_middleware.js';

const G = new URL('../', import.meta.url);
const olv = p => JSON.parse(readFileSync(new URL(p, G), 'utf-8'));
let ok = 0, hiba = 0;
const t = async (nev, f) => { try { await f(); ok++; console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const elo = new Set(readdirSync(new URL('content/articles/', G)).filter(f => f.endsWith('.json')).map(f => olv('content/articles/' + f)._meta?.slug));
const HIR = 'what-we-actually-know-about-gpt-6-sorting-fact-from-rumor';

await t('törölt cím felismerve mindhárom nyelven, .html-lel és perjellel is; élő és ismeretlen cím nem', () => {
  for (const p of [`/article/${HIR}`, `/hu/article/${HIR}.html`, `/es/article/${HIR}/`]) assert.equal(toroltCim(p), true, p);
  for (const p of ['/', '/hu/', '/archive', '/article/constructor', '/article/nincs-ilyen', `/article/${[...elo][0]}`]) assert.equal(toroltCim(p), false, p);
});
await t('egyik törölt cikk sem él, és minden utód él', () => {
  for (const [s, x] of Object.entries(TOROLT)) {
    assert.ok(!elo.has(s), 'újra él: ' + s);
    if (x.hova.startsWith('article/')) assert.ok(elo.has(x.hova.slice(8)), 'az utód nem él (vagy két ugrás): ' + s);
    else assert.ok(['archive', 'guides'].includes(x.hova), x.hova);
  }
});
await t('a törölt útmutatók címe az ismétlés-őr listáján van; a heti összefoglalóké nincs', () => {
  const c = new Set(allExistingGuideTitles());
  assert.ok(toroltCimek().every(x => c.has(x)));
  assert.ok(!toroltCimek().some(x => /^this week in ai/i.test(x)));
  assert.ok(readFileSync(new URL('agents/iro/agent.js', G), 'utf-8').includes('toroltCimek()'), 'a hír-író nem nézi');
});
await t('🚪 törölt cím nem jelenhet meg újra: az ellenőrző eldobja, a cím foglalt, a kimenet-őr jelez', async () => {
  const S = 'how-to-turn-a-bank-statement-export-into-a-monthly-spending-summary-wi';   // 12-29 élő eset
  assert.equal(isRemovedTopic({ guide_topic_id: 'nincs' }, TOROLT[S].cim), true);
  const { foglaltSlugok, publikalasMeta } = await import('./publish-meta.js');
  const foglalt = foglaltSlugok('nincs-mappa', { readdirSync: () => [], readFileSync, join: (...x) => x.join('/') });
  const uj = publikalasMeta({ uj: { _meta: {}, article_markdown: `title: "${TOROLT[S].cim}"\n` }, fajlnev: 'ARTICLE_GUIDE_x.json', foglalt });
  assert.ok(!Object.hasOwn(TOROLT, uj.slug), uj.slug);
  assert.deepEqual(elerhetetlenCikkek([S, 'elo-cikk']), [S]);
  assert.deepEqual(elerhetetlenCikkek(['regi', 'uj'], [{ regi: 'uj' }]), ['regi']);
  assert.ok(readFileSync(new URL('core/output-guard.js', G), 'utf-8').includes('CIKK_ELERHETETLEN'));
  // a mostani valódi tartalom: egyetlen élő cikk címéről sem visz el átirányítás
  assert.deepEqual(elerhetetlenCikkek([...elo].filter(Boolean), [TOROLT, olv('content/slug-history.json')]), []);
});
await t('a Cloudflare-oldali kód: nincs átirányítás, nincs külön lap — a rendes „nem található” lap megy ki, törölt cikknél 410-zel', async () => {
  const ker = (u, sajat) => onRequest({ request: new Request(u), waitUntil() {}, next: async k => { assert.equal(k, undefined, 'külön lapot kér le'); return new Response('sajat', { status: sajat }); } });
  const H = 'https://aiworldhq.com';
  for (const [ut, sajat, var_] of [[`/hu/article/${HIR}?src=x`, 404, 410], ['/article/nincs-ilyen', 404, 404], ['/hu/', 200, 200]]) {
    const r = await ker(H + ut, sajat);
    assert.deepEqual([r.status, r.headers.get('location'), await r.text()], [var_, null, 'sajat'], ut);
  }
  // 🧟 01-01 élő eset: a tárhely gyorsítótára a törölt cikk régi másolatát adja (200; visszatérő böngészőnek 304)
  for (const regi of [200, 304]) for (const [ut, le] of [[`/article/${HIR}`, '/article/nincs-ilyen-cikk'], [`/hu/article/${HIR}?src=x`, '/hu/article/nincs-ilyen-cikk']]) {
    const r = await onRequest({ request: new Request(H + ut), waitUntil() {}, next: async k => k === undefined ? new Response(regi === 200 ? 'régi cikk' : null, { status: regi })
      : (assert.equal(k, le), new Response('nem található', { status: 404, headers: { 'Cache-Control': 'no-store' } })) });
    assert.deepEqual([r.status, await r.text(), r.headers.get('cache-control')], [410, 'nem található', 'no-store'], ut + ' ' + regi);
  }
  assert.ok(!elo.has('nincs-ilyen-cikk'));
  const b = readFileSync(new URL('website/build.js', G), 'utf-8');
  assert.ok(!/buildGonePage|UI_GONE|regi-cimek\.json/.test(b), 'visszakerült a figyelmeztető lap');
});
await t('🔎 12-31: a _redirects-be SEMMILYEN cikk-szabály nem kerül (user: „az összes átirányítást tüntessük el”)', () => {
  const b = readFileSync(new URL('website/build.js', G), 'utf-8'), iras = b.match(/join\(OUT_DIR, '_redirects'\), `([^`]*)`/)[1];
  assert.deepEqual([...iras.matchAll(/\$\{(\w+)\}/g)].map(m => m[1]), ['verifyRule', 'retiredLangRules', 'kiRules', 'startRules']);
  assert.ok(!/\/article\/[^\n]* 301/.test(b), 'cikk-átirányítás a buildben');
  assert.ok(Object.values(olv('content/slug-history.json')).every(c => !Object.hasOwn(TOROLT, c)), 'átnevezés törölt cikkre mutat');
});
console.log(`\n${ok} ok, ${hiba} hiba`);
if (hiba) process.exit(1);
