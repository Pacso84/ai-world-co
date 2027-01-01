// 🧬 DUPLIKÁCIÓ-ŐR + KÖZÖS LEVÉTEL (2027-01-01, user: „csak akkor, ha összevonja az újat a régivel, vagy törli a régit!”).
// A cikkek VALÓDIAK (core/duplikacio-or.adat.json): a kétszer megírt hétvégi útiterv, a két Lumo-útmutató, a két RTX Spark hír.
// Ingyenes, hálózat nélküli: a modell válaszát a teszt adja.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, writeFileSync, mkdirSync, mkdtempSync, existsSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';
import { duplikacioOr, gyanusak, kulonMarad, beilleszt, sor, riportSor, MAX_RESZ } from './duplikacio-or.js';
import { levetel, toroltAdat } from './levetel.js';
import { CSALAS_UTMUTATOK } from './csalas-oldal.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const A = JSON.parse(readFileSync(new URL('./duplikacio-or.adat.json', import.meta.url), 'utf-8'));
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const s = k => sor(A[k].f, A[k]);
const MINTA = Object.keys(A).filter(k => k !== 'ujHetvege');
// háttér: minden 4. élő cikk (a szavak ritkaságát csak sok cikken lehet mérni, néhányon minden szó „gyakori”)
const AD = join(ROOT, 'content', 'articles'), sajat = new Set(Object.values(A).map(x => x._meta.slug));
const HATTER = readdirSync(AD).filter(f => f.endsWith('.json')).filter((_, i) => i % 4 === 0).map(f => [f, readFileSync(join(AD, f), 'utf-8')]).filter(([, x]) => !sajat.has(JSON.parse(x)._meta?.slug));
const hatter = () => HATTER.map(([f, x]) => sor(f, JSON.parse(x)));
const valasz = o => async () => ({ text: JSON.stringify(o), costUsd: 0.01 });
const ujResz = () => A.ujHetvege.article_markdown.split(/\n{2,}/).map(x => x.trim()).find(x => /^[A-Z][a-z]/.test(x) && !/step|guide|earlier|💬/i.test(x) && x.split(/\s+/).length > 15 && x.split(/\s+/).length < 100 && !A.regiHetvege.article_markdown.includes(x));
const fejlec = () => A.regiHetvege.article_markdown.match(/^## Step 2.*$/m)[0].trim();

console.log('\n🧪 duplikacio-or');

await t('🔎 a valódi ismétlések gyanúsak, és a legerősebb a valódi párja (útmutató és hír is)', () => {
  for (const [uj, par] of [['ujHetvege', 'regiHetvege'], ['lumo2', 'lumo1'], ['spark2', 'spark1']]) {
    const g = gyanusak(s(uj), [...MINTA.filter(k => k !== uj).map(s), ...hatter()]);
    assert.equal(g[0]?.x.slug, A[par]._meta.slug, uj + ': ' + JSON.stringify(g.map(x => [x.x.slug, x.szoveg, x.cim])));
  }
});
await t('🙅 külön marad: más eszköz, hír ↔ útmutató, heti összefoglaló, első lépések, csalás-hír, „maradhat” pár', () => {
  const g = (o = {}) => ({ slug: 'a', cim: 'Plan a trip', tool: '', guide: true, csalas: false, ...o });
  assert.ok(kulonMarad(g({ tool: 'Grok' }), g({ slug: 'b', tool: 'Qwen' })));
  assert.ok(!kulonMarad(g({ tool: 'Grok' }), g({ slug: 'b' })), 'általános ↔ eszközös összevonható');
  assert.ok(kulonMarad(g(), g({ slug: 'b', guide: false })));
  assert.ok(kulonMarad(g({ cim: 'This Week in AI: x' }), g({ slug: 'b' })));
  assert.ok(kulonMarad(g({ cim: 'Getting Started with Cohere' }), g({ slug: 'b' })));
  assert.ok(kulonMarad(g({ csalas: true }), g({ slug: 'b' })));
  assert.ok(kulonMarad(g(), g({ slug: 'b' }), [['b', 'a']]));
});
await t('✂️ csak az új cikkben SZÓ SZERINT meglévő rész kerülhet át, legfeljebb ' + MAX_RESZ, () => {
  const regi = A.regiHetvege.article_markdown, uj = A.ujHetvege.article_markdown, jo = ujResz();
  assert.ok(jo, 'nincs próbarész');
  const r = beilleszt(regi, uj, [{ heading: fejlec(), text: jo }]);
  assert.equal(r.betett.length, 1);
  assert.equal(r.md.replace('\n\n' + jo, ''), regi.replace(/\r\n/g, '\n'), 'a régi szövegből semmi nem változhat');
  const szakasz = r.md.slice(r.md.indexOf(fejlec())).split(/\n## /)[0];
  assert.ok(szakasz.includes(jo), 'rossz szakaszba került');
  assert.ok(szakasz.indexOf(jo) < szakasz.indexOf('💬'), 'a lépés példája után áll');
  const z = beilleszt('## Step 1 — A\n\nElső.\n\n💬 Example: x\n\nYou\'ll know it worked when y.\n\n## Common mistakes\n\n- **A.** Egy két három négy.\n\n## Vége\nx', `${jo}\n\n- **B.** One two three four five six.`, [{ heading: '## Step 1 — A', text: jo }, { heading: '## Common mistakes', text: '- **B.** One two three four five six.' }]);
  assert.equal(z.md, `## Step 1 — A\n\nElső.\n\n${jo}\n\n💬 Example: x\n\nYou'll know it worked when y.\n\n## Common mistakes\n\n- **A.** Egy két három négy.\n- **B.** One two three four five six.\n\n## Vége\nx`);
  for (const rossz of [{ heading: fejlec(), text: jo + ' Extra.' }, { heading: fejlec(), text: jo.replace(/ \w+/, ' invented') }, { heading: '## Nincs ilyen', text: jo }, { heading: fejlec(), text: regi.split(/\n{2,}/).at(-1).trim() }, null])
    assert.equal(beilleszt(regi, uj, [rossz]).betett.length, 0, JSON.stringify(rossz)?.slice(0, 90));
});

function mappa() {
  const r = mkdtempSync(join(tmpdir(), 'dup-'));
  for (const d of ['content/articles', 'content/translations', 'content/elakadas', 'guides', 'memory', 'core']) mkdirSync(join(r, d), { recursive: true });
  const ir = (p, o) => writeFileSync(join(r, p), typeof o === 'string' ? o : JSON.stringify(o, null, 2) + '\n');
  for (const k of MINTA) { const c = structuredClone(A[k]); delete c.f; c._meta.published_at = '2026-08-01T00:00:00Z'; c._meta.ellenorizve_at = '2026-12-31'; ir('content/articles/' + A[k].f, c); ir('content/translations/' + A[k].f, { hu: 'x', es: 'y' }); }
  for (const [f, x] of HATTER) ir('content/articles/' + f, x);
  const R = A.regiHetvege._meta;
  ir('content/articles/ARTICLE_link.json', { _meta: { slug: 'link' }, article_markdown: `---\ntitle: "Link"\n---\n[x](/article/${R.slug}) [y](/article/${R.slug}-masik)` });
  ir('content/elakadas/' + R.slug + '.json', {});
  ir('content/slug-history.json', { 'nagyon-regi': R.slug });
  ir('content/seo-forditas.json', { [R.slug]: { hu: {} }, mas: {} });
  ir('guides/guide-topics.json', { topics: [{ id: 'uj-tema', status: 'done' }, { id: R.guide_topic_id, status: 'done' }] });
  ir('core/torolt-cimek-adat.js', `// fej\nexport const TOROLT = {\n "korabbi": {\n  "cim": "Korábbi",\n  "hova": "article/${R.slug}"\n }\n};\n`);
  const olv = p => JSON.parse(readFileSync(join(r, p), 'utf-8'));
  const data = structuredClone(A.ujHetvege); delete data.f; data._meta.guide_topic_id = 'uj-tema';
  return { r, olv, data, fajlnev: A.ujHetvege.f, R, regiF: A.regiHetvege.f };
}
const M = async fn => { const m = mappa(); try { await fn(m); } finally { rmSync(m.r, { recursive: true, force: true }); } };

await t('🧬 ÖSSZEVONÁS: a régi cikk bővül, a címe él tovább, az új nem megy ki külön', () => M(async ({ r, olv, data, fajlnev, regiF }) => {
  const e = await duplikacioOr({ root: r, data, fajlnev, ask: valasz({ same: true, add: [{ heading: fejlec(), text: ujResz() }] }), most: '2027-01-02T05:00:00Z' });
  assert.deepEqual([e.tett, e.kimehet], ['osszevonva', false], e.sor);
  const j = olv('content/articles/' + regiF);
  assert.ok(j.article_markdown.includes(ujResz()));
  assert.equal(j._meta.published_at, '2026-08-01T00:00:00Z');
  assert.equal(j._meta.ellenorizve_at, undefined, 'az „Ellenőrizve” jel a nem ellenőrzött bővítésen maradt');
  assert.ok(!existsSync(join(r, 'content/translations', regiF)), 'a régi fordítás maradt: a magyar lap mást mondana');
  assert.equal(olv('guides/guide-topics.json').topics[0].status, 'removed', 'a téma újra megíródhatna');
  assert.match(riportSor(olv('memory/duplikacio-or.json'), '2027-01-02'), /összevonva/);
  assert.equal(riportSor(olv('memory/duplikacio-or.json'), '2027-01-03'), '');
}));
await t('🗑️ HA NEM VONHATÓ ÖSSZE: az új kimegy, a régi lekerül, minden nyoma rendben', () => M(async ({ r, olv, data, fajlnev, R, regiF }) => {
  const e = await duplikacioOr({ root: r, data, fajlnev, ask: valasz({ same: true, add: [] }) });
  assert.deepEqual([e.tett, e.kimehet], ['regiLe', true]);
  assert.ok(existsSync(join(r, 'content/articles', regiF)), 'a régi az új mentése ELŐTT lekerült');
  data._meta.slug = 'uj-cikk'; writeFileSync(join(r, 'content/articles', fajlnev), JSON.stringify(data));
  e.utana('uj-cikk', fajlnev);
  assert.ok(!existsSync(join(r, 'content/articles', regiF)) && existsSync(join(r, 'content/withdrawn', regiF)) && existsSync(join(r, 'content/withdrawn/translations', regiF)));
  const { lista } = toroltAdat(readFileSync(join(r, 'core/torolt-cimek-adat.js'), 'utf-8'));
  assert.equal(lista[R.slug].hova, 'article/uj-cikk'); assert.equal(lista.korabbi.hova, 'article/uj-cikk', 'egy régebbi bejegyzés törölt cikkre mutat');
  assert.deepEqual(olv('content/slug-history.json'), { 'nagyon-regi': 'uj-cikk' });
  assert.deepEqual(olv('content/seo-forditas.json'), { mas: {} });
  assert.ok(!existsSync(join(r, 'content/elakadas', R.slug + '.json')));
  assert.match(olv('content/articles/ARTICLE_link.json').article_markdown, new RegExp(`/article/uj-cikk\\) \\[y\\]\\(/article/${R.slug}-masik`));
}));
await t('🚪 ha az összevont szöveg szabályt sértene, nem kerül a régi cikkbe', () => M(async ({ r, olv, data, fajlnev, regiF }) => {
  const e = await duplikacioOr({ root: r, data, fajlnev, ask: valasz({ same: true, add: [{ heading: fejlec(), text: ujResz() }] }), hibak: () => ['TESZT: hiba'] });
  assert.equal(e.tett, 'regiLe');
  assert.ok(!olv('content/articles/' + regiF).article_markdown.includes(ujResz()));
}));
await t('🛡️ a /scams válogatott útmutatója nem kerülhet le: bővül, vagy az új nem megy ki', () => M(async ({ r, olv, data, fajlnev, regiF }) => {
  const V = CSALAS_UTMUTATOK[0], p = join(r, 'content/articles', regiF), regi = olv('content/articles/' + regiF);
  regi._meta.slug = V; writeFileSync(p, JSON.stringify(regi));
  const elotte = readFileSync(p, 'utf-8');
  for (const [add, hibak] of [[[], () => []], [[{ heading: fejlec(), text: ujResz() }], () => ['TESZT: hiba']]]) {
    const e = await duplikacioOr({ root: r, data, fajlnev, ask: valasz({ same: true, add }), hibak, most: '2027-01-02T05:00:00Z' });
    assert.deepEqual([e.tett, e.kimehet, e.kesz], ['regiMarad', false, true], e.sor);
    assert.equal(readFileSync(p, 'utf-8'), elotte, 'a védett útmutató változott');
  }
  assert.equal(olv('guides/guide-topics.json').topics[0].status, 'removed', 'a téma újra megíródhatna');
  assert.match(riportSor(olv('memory/duplikacio-or.json'), '2027-01-02'), /nem ment ki/);
  const e = await duplikacioOr({ root: r, data, fajlnev, ask: valasz({ same: true, add: [{ heading: fejlec(), text: ujResz() }] }) });
  assert.deepEqual([e.tett, e.kesz], ['osszevonva', true]);
}));
await t('⏸️ nincs (olvasható) válasz → vár; „nem ugyanaz” → mindkettő marad; kint lévő cikk frissítése nem új cikk', () => M(async ({ r, data, fajlnev }) => {
  for (const ask of [async () => null, async () => ({ text: 'hm' }), async () => { throw new Error('x'); }]) {
    const e = await duplikacioOr({ root: r, data, fajlnev, ask }); assert.deepEqual([e.tett, e.kimehet], ['varj', false]);
  }
  const e = await duplikacioOr({ root: r, data, fajlnev, ask: valasz({ same: false }) }); assert.deepEqual([e.tett, e.kimehet], ['nincs', true]);
  let hivas = 0; const regi = await duplikacioOr({ root: r, data, fajlnev: A.regiHetvege.f, ask: async () => { hivas++; } });
  assert.deepEqual([regi.tett, hivas], ['nincs', 0]);
  assert.equal((await duplikacioOr({ root: r, data, fajlnev, ask: async () => { throw 1; }, be: false })).kimehet, true);
}));
await t('📰 ugyanaz a hír → a régi kerül le, a friss megy ki', () => M(async ({ r, olv }) => {
  const d = structuredClone(A.spark2), f = 'ARTICLE_uj_spark.json'; rmSync(join(r, 'content/articles', A.spark2.f));
  const e = await duplikacioOr({ root: r, data: d, fajlnev: f, ask: valasz({ same: true }) });
  assert.deepEqual([e.tett, e.kimehet], ['regiLe', true]);
  assert.equal(olv('memory/duplikacio-or.json').tortenet.at(-1).regi, A.spark1._meta.slug);
}));
await t('🔌 bekötve MINDKÉT közzétevő úton és a riportban; géppel csak a közös levétel vesz le cikket', () => {
  const be = p => readFileSync(join(ROOT, p), 'utf-8');
  for (const [p, ment] of [['agents/ellenorzo/agent.js', 'const articleName = moveToArticles('], ['agents/ceo/escalate-guides.js', 'const out = publishGuide(']]) {
    const k = be(p), i = k.indexOf('await duplikacioOr({');
    assert.ok(i > k.indexOf('await truthGate('), p + ': a kapuk előtt futna');
    assert.ok(i < k.indexOf(ment), p + ': a mentés után futna');
    assert.ok(/if \(dup\.kesz\) \{ unlinkSync\(/.test(k), p + ': a beolvadt vázlat ott maradna');
    assert.ok(k.indexOf('dup.utana(') > k.indexOf(ment), p + ': a régi nem kerülne le');
  }
  assert.match(be('core/daily-report.js'), /duplikacioSor\(/);
  for (const p of ['core/hir-kettos.js', 'core/utmutato-osszevonas.js']) assert.ok(/levetel\(\{/.test(be(p)) && !/unlinkSync|slug-history/.test(be(p)), p);
  // a valódi címlista olvasható, és újraírva betűre ugyanaz
  const sz = be('core/torolt-cimek-adat.js').replace(/\r\n/g, '\n'), { fej, lista } = toroltAdat(sz);
  assert.equal(fej + JSON.stringify(lista, null, 1) + ';\n', sz);
  assert.throws(() => levetel({ slug: 'nincs-ilyen-cikk-sehol' }), /nincs ilyen élő cikk/);
});

if (hiba) { console.log(`\n❌ duplikacio-or.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ duplikacio-or.test: mind rendben');
