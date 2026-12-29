// 🧹 A VÉGLEG TÖRÖLT CIKKEK (2026-12-28): a régi cím jó helyre visz, és egyik sem él / íródik újra.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { toroltCel, toroltCimek, elerhetetlenCikkek } from './torolt-cimek.js';
import { TOROLT } from './torolt-cimek-adat.js';
import { allExistingGuideTitles, isRemovedTopic } from './topic-dedup.js';
import { onRequest } from '../functions/_middleware.js';

const G = new URL('../', import.meta.url);
const olv = p => JSON.parse(readFileSync(new URL(p, G), 'utf-8'));
let ok = 0, hiba = 0;
const t = async (nev, f) => { try { await f(); ok++; console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const elo = new Set(readdirSync(new URL('content/articles/', G)).filter(f => f.endsWith('.json')).map(f => olv('content/articles/' + f)._meta?.slug));
const HIR = 'what-we-actually-know-about-gpt-6-sorting-fact-from-rumor';

await t('hír → archívum, mindhárom nyelven, .html-lel és perjellel is', () => {
  assert.equal(toroltCel(`/article/${HIR}`), '/archive');
  assert.equal(toroltCel(`/hu/article/${HIR}.html`), '/hu/archive');
  assert.equal(toroltCel(`/es/article/${HIR}/`), '/es/archive');
});
await t('élő és ismeretlen cím érintetlen (a beépített objektum-nevek is)', () => {
  for (const p of ['/', '/hu/', '/archive', '/article/constructor', '/article/nincs-ilyen', `/article/${[...elo][0]}`]) assert.equal(toroltCel(p), null, p);
});
await t('egyik törölt cikk sem él, és minden utód él', () => {
  for (const [s, x] of Object.entries(TOROLT)) {
    assert.ok(!elo.has(s), 'újra él: ' + s);
    if (x.hova.startsWith('article/')) assert.ok(!Object.hasOwn(TOROLT, x.hova.slice(8)), 'lánc: ' + s);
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
  assert.deepEqual(elerhetetlenCikkek([...elo].filter(Boolean), [TOROLT, olv('content/slug-history.json'), olv('content/levett-cimek.json')]), []);
});
await t('a Cloudflare-oldali kód tényleg 301-et ad, élő címnél továbbenged', async () => {
  const ker = u => onRequest({ request: new Request(u), next: async () => new Response('él', { status: 200 }), waitUntil() {} });
  const r = await ker(`https://aiworldhq.com/hu/article/${HIR}?src=x`);
  assert.equal(r.status, 301); assert.equal(r.headers.get('location'), 'https://aiworldhq.com/hu/archive');
  assert.equal((await ker('https://aiworldhq.com/hu/')).status, 200);
});
console.log(`\n${ok} ok, ${hiba} hiba`);
if (hiba) process.exit(1);
