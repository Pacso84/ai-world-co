// 🧹 A VÉGLEG TÖRÖLT CIKKEK (2026-12-28): a régi cím jó helyre visz, és egyik sem él / íródik újra.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { regiCimLap, UJ_CIM_HELY, toroltCimek, elerhetetlenCikkek } from './torolt-cimek.js';
import { TOROLT } from './torolt-cimek-adat.js';
import { allExistingGuideTitles, isRemovedTopic } from './topic-dedup.js';
import { onRequest } from '../functions/_middleware.js';

const G = new URL('../', import.meta.url);
const olv = p => JSON.parse(readFileSync(new URL(p, G), 'utf-8'));
let ok = 0, hiba = 0;
const t = async (nev, f) => { try { await f(); ok++; console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const elo = new Set(readdirSync(new URL('content/articles/', G)).filter(f => f.endsWith('.json')).map(f => olv('content/articles/' + f)._meta?.slug));
const HIR = 'what-we-actually-know-about-gpt-6-sorting-fact-from-rumor';

const UTODOS = Object.keys(TOROLT).find(s => TOROLT[s].hova.startsWith('article/'));
await t('régi cím → 410-es lap, mindhárom nyelven, .html-lel és perjellel is; élő pár → a gomb célja', () => {
  assert.deepEqual(regiCimLap(`/article/${HIR}`), { lap: '/gone', uj: null });
  assert.deepEqual(regiCimLap(`/hu/article/${HIR}.html`), { lap: '/hu/gone', uj: null });
  assert.deepEqual(regiCimLap(`/es/article/${HIR}/`), { lap: '/es/gone', uj: null });
  assert.deepEqual(regiCimLap('/hu/moved'), { lap: '/hu/gone', uj: null });
  assert.deepEqual(regiCimLap(`/hu/article/${UTODOS}`), { lap: '/hu/moved', uj: '/hu/' + TOROLT[UTODOS].hova });
  assert.deepEqual(regiCimLap('/es/article/regi.html', {}, { regi: 'mostani' }), { lap: '/es/moved', uj: '/es/article/mostani' });
});
await t('élő és ismeretlen cím érintetlen (a beépített objektum-nevek is)', () => {
  for (const p of ['/', '/hu/', '/archive', '/article/constructor', '/article/nincs-ilyen', `/article/${[...elo][0]}`]) assert.equal(regiCimLap(p, TOROLT, { regi: 'uj' }), null, p);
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
await t('a Cloudflare-oldali kód: régi címről SOHA nincs átirányítás, 410 + a saját nyelvű lap, a gomb a rendes címre visz', async () => {
  const LISTA = { regi: 'mostani' };
  const ker = (u, { sajat = 200, lap = 200, lista = 200 } = {}) => onRequest({ request: new Request(u), waitUntil() {}, next: async k => {
    if (!k) return new Response('sajat', { status: sajat });
    const p = new URL(k.url).pathname;
    return p.endsWith('.json') ? new Response(JSON.stringify(LISTA), { status: lista }) : new Response(`${p} <a href="${UJ_CIM_HELY}">`, { status: lap });
  } });
  const H = 'https://aiworldhq.com';
  const nez = async (r, st, szoveg) => { assert.equal(r.status, st); assert.equal(r.headers.get('location'), null); assert.equal(await r.text(), szoveg); };
  await nez(await ker(`${H}/hu/article/${HIR}?src=x`), 410, '/hu/gone <a href="#uj-cim">');
  await nez(await ker(`${H}/hu/article/${UTODOS}`), 410, `/hu/moved <a href="/hu/${TOROLT[UTODOS].hova}">`);
  await nez(await ker(`${H}/es/article/regi.html`, { sajat: 404 }), 410, '/es/moved <a href="/es/article/mostani">');
  await nez(await ker(`${H}/article/nincs-ilyen`, { sajat: 404 }), 404, 'sajat');
  await nez(await ker(`${H}/article/regi`, { sajat: 404, lista: 500 }), 404, 'sajat');
  assert.equal((await ker(`${H}/hu/article/${HIR}`, { lap: 404 })).status, 404);   // hiányzó lap: rendes 404, nem 200
  assert.equal((await ker('https://aiworldhq.com/hu/')).status, 200);
});
await t('🔎 12-31: a _redirects-be SEMMILYEN cikk-szabály nem kerül (user: „az összes átirányítást tüntessük el”)', () => {
  const b = readFileSync(new URL('website/build.js', G), 'utf-8'), iras = b.match(/join\(OUT_DIR, '_redirects'\), `([^`]*)`/)[1];
  assert.deepEqual([...iras.matchAll(/\$\{(\w+)\}/g)].map(m => m[1]), ['verifyRule', 'retiredLangRules', 'kiRules', 'startRules']);
  assert.ok(!/\/article\/[^\n]* 301/.test(b), 'cikk-átirányítás a buildben');
  assert.ok(Object.values(olv('content/slug-history.json')).every(c => !Object.hasOwn(TOROLT, c)), 'átnevezés törölt cikkre mutat');
});
console.log(`\n${ok} ok, ${hiba} hiba`);
if (hiba) process.exit(1);
