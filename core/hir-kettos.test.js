// Kettős hírek őre (2026-12-15, user: „valamit csinálj, hogy ne ismétlődjön meg ez a hiba!”). Ingyenes, hálózat nélküli.
// A párok a VALÓDI 12-07-iek (Google–Kaggle, Brave Search): két egymás után futó CI-futás írta meg őket, ugyanabból a forrásból.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, existsSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';
import { kettosTerv, fut, riportSor, MAX_FUTAS } from './hir-kettos.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

const KAGGLE = 'https://blog.google/innovation-and-ai/technology/developers-tools/kaggle-ai-evaluation-intensive-course-january-2027/';
// a második Kaggle-cikk vázlatához az író további 4 (más témájú) hírt is csatolt forrásként — szó szerint az éles adatból
const KAGGLE5 = [KAGGLE, 'https://openai.com/business/customer-stories/sierra-internal-ai-codex', 'https://openai.com/business/customer-stories/pillsbury', 'https://openai.com/business/customer-stories/intuit', 'https://openai.com/index/openai-aws-reinvent-2026'];
const KCIM = 'Join Google and Kaggle’s new AI Evaluation Intensive';
const BRAVE = 'https://brave.com/blog/search-subdomains/';
const h = (slug, link, pub, olv = 0, tobb = {}) => ({ f: `ARTICLE_${pub}_${slug}.json`, slug, cim: slug, linkek: [].concat(link), pub, olv, ...tobb });
const VALODI = () => [
  h('google-and-kaggle-s-free-ai-evaluation-course-what-it-covers-and-who-i', KAGGLE, '2026-12-07T20:12:34.233Z', 14, { eredeti: KCIM }),
  h('what-google-and-kaggle-s-free-ai-evaluation-course-teaches-developers', KAGGLE5, '2026-12-07T21:21:06.367Z', 11, { eredeti: KCIM }),
  h('brave-search-s-new-no-ai-safe-and-school-sites-what-they-are-and-who-t', BRAVE, '2026-12-07T20:12:38.515Z', 13),
  h('brave-search-adds-ai-free-safe-and-school-search-sites', BRAVE, '2026-12-07T20:36:16.450Z', 10),
];
const parok = (terv) => Object.fromEntries(terv.map((x) => [x.from.slug, x.to.slug]));

console.log('\n🧪 hir-kettos');

await t('🔁 a 12-07-i két valódi pár: az olvasottabb marad, a másik rá mutat', () => {
  const r = kettosTerv(VALODI());
  assert.deepEqual(parok(r.terv), {
    'what-google-and-kaggle-s-free-ai-evaluation-course-teaches-developers': 'google-and-kaggle-s-free-ai-evaluation-course-what-it-covers-and-who-i',
    'brave-search-adds-ai-free-safe-and-school-search-sites': 'brave-search-s-new-no-ai-safe-and-school-sites-what-they-are-and-who-t',
  });
  assert.deepEqual(r.kezi, []);
});

await t('🏆 azonos olvasottságnál a KORÁBBI marad; hármas ismétlésnél egy marad, a másik kettő rá mutat', () => {
  assert.deepEqual(parok(kettosTerv([h('kesobbi', BRAVE, '2026-12-07T20:36:00Z'), h('korabbi', BRAVE, '2026-12-07T20:12:00Z')]).terv), { kesobbi: 'korabbi' });
  assert.deepEqual(parok(kettosTerv([h('a', BRAVE, '2026-12-01', 1), h('b', BRAVE, '2026-12-02', 9), h('c', BRAVE, '2026-12-03', 2)]).terv), { a: 'b', c: 'b' });
});

await t('🔗 a forrás-cím jelentéktelen eltérése (www, záró per, ?utm) is ugyanaz a hír', () => {
  assert.equal(kettosTerv([h('a', BRAVE, '2026-12-01', 2), h('b', 'https://www.brave.com/blog/search-subdomains?utm_source=x', '2026-12-02')]).terv.length, 1);
});

await t('🙅 nem kettős: más forrás · heti összefoglalók (saját domain) · összevont hír, amely csak RÉSZBEN közös · forrás nélküli', () => {
  const lista = [
    h('egy', BRAVE, '2026-12-01'), h('ketto', KAGGLE, '2026-12-01'),
    h('this-week-in-ai-1', 'https://aiworldhq.com', '2026-12-06'), h('this-week-in-ai-2', 'https://aiworldhq.com', '2026-12-13'),
    h('osszevont', ['https://openai.com/x', BRAVE], '2026-12-02'),
    h('nincs1', [], '2026-12-02'), h('nincs2', [], '2026-12-02'),
  ];
  assert.deepEqual(kettosTerv(lista), { terv: [], kezi: [] });
});

await t('👀 azonos FŐ forrás, de más cím és más forráslista: lehet önálló összevont cikk → nem töröl, jelzi', () => {
  const r = kettosTerv([h('a', BRAVE, '2026-12-01', 0, { eredeti: 'Brave Search now offers new sites' }), h('b', [BRAVE, 'https://openai.com/x'], '2026-12-02', 0, { eredeti: 'Two search engines change their defaults' })]);
  assert.deepEqual(r.terv, []); assert.deepEqual(r.kezi.map((c) => c.map((x) => x.slug)), [['a', 'b']]);
});

await t('🛑 csalás-hírhez és gyanúsan sok párhoz nem nyúl magától — kézi átnézésre jelzi', () => {
  const cs = kettosTerv([h('c1', BRAVE, '2026-12-01', 0, { csalas: true }), h('c2', BRAVE, '2026-12-02', 0, { csalas: true })]);
  assert.equal(cs.terv.length, 0); assert.equal(cs.kezi.length, 1);
  const sok = Array.from({ length: MAX_FUTAS + 1 }, (_, i) => [h('a' + i, 'https://x.test/' + i, '2026-12-01'), h('b' + i, 'https://x.test/' + i, '2026-12-02')]).flat();
  const r = kettosTerv(sok);
  assert.equal(r.terv.length, 0, 'tömeges törlés indult volna'); assert.equal(r.kezi.length, MAX_FUTAS + 1);
});

// ── a teljes lépés egy ideiglenes mappában, valódi fájlokkal ──
function mappa() {
  const r = mkdtempSync(join(tmpdir(), 'hir-kettos-'));
  for (const d of ['content/articles', 'content/translations', 'guides', 'memory', 'core']) mkdirSync(join(r, d), { recursive: true });
  const ir = (p, o) => writeFileSync(join(r, p), typeof o === 'string' ? o : JSON.stringify(o, null, 2) + '\n');
  const MARAD = 'ARTICLE_2026-12-07T20-11-26-178Z_brave.json', MEGY = 'ARTICLE_2026-12-07T20-35-15-733Z_brave.json', GUIDE = 'ARTICLE_GUIDE_brave-modes.json';
  const cikk = (slug, pub, tema) => ({ _meta: { slug, source_link: BRAVE, source_links: [BRAVE], published_at: pub, ...(tema ? { related_guide_topic: tema } : {}) }, article_markdown: `---\ntitle: "${slug}"\n---\nx` });
  ir('content/articles/README.md', '﻿# Articles');
  ir('content/articles/' + MARAD, cikk('marad', '2026-12-07T20:12:38Z', 'nem-letezo-tema'));
  ir('content/articles/' + MEGY, cikk('megy', '2026-12-07T20:36:16Z', 'brave-modes'));
  ir('content/articles/' + GUIDE, { _meta: { slug: 'brave-modes-utmutato', type: 'guide', guide_topic_id: 'brave-modes', source_news: { file: MEGY } }, article_markdown: 'Lásd: [hír](/article/megy) és [másik](/article/megy-masik-cikk).' });
  ir('content/translations/' + MEGY, { hu: 'x' });
  ir('guides/guide-topics.json', { topics: [{ id: 'brave-modes', source_news: { file: MEGY } }] });
  ir('content/slug-history.json', { regi: 'megy' });
  ir('core/torolt-cimek-adat.js', 'export const TOROLT = {};\n');
  ir('content/osszevonas-naplo.json', { tortenet: [], utolso: '2026-12-14T02:20:28.819Z' });
  ir('memory/traffic-log.json', { days: { '2026-12-08': [{ path: '/article/marad', visits: 13 }, { path: '/hu/article/megy', visits: 10 }] } });
  const olv = (p) => JSON.parse(readFileSync(join(r, p), 'utf-8'));
  return { r, olv, MARAD, MEGY, GUIDE };
}

await t('🧹 a teljes lépés: levétel + törölt címek listája + minden hivatkozás átkötve + IndexNow-napló + Telegram + őrszem-fájl', async () => {
  const { r, olv, MARAD, MEGY, GUIDE } = mappa(); const uzenetek = [];
  try {
    await fut({ root: r, kuld: async (s) => { uzenetek.push(s); } });
    assert.ok(existsSync(join(r, 'content/articles', MARAD)) && !existsSync(join(r, 'content/articles', MEGY)), 'nem a megfelelő cikk maradt');
    assert.ok(!existsSync(join(r, 'content/translations', MEGY)), 'árva fordítás maradt');
    assert.match(readFileSync(join(r, 'core/torolt-cimek-adat.js'), 'utf-8'), /"megy"[\s\S]*article\/marad/, 'a régi cím nincs a törölt címek között');
    assert.deepEqual(olv('content/slug-history.json'), { regi: 'marad' });
    assert.ok(existsSync(join(r, 'content/withdrawn', MEGY)), 'nem hozható vissza');
    const n = olv('content/osszevonas-naplo.json');
    assert.equal(n.tortenet[0].from + '→' + n.tortenet[0].to, 'megy→marad');
    assert.equal(n.utolso, '2026-12-14T02:20:28.819Z', 'a heti ÚTMUTATÓ-összevonás ütemezését elállította');
    assert.equal(olv('guides/guide-topics.json').topics[0].source_news.file, MARAD);
    const g = olv('content/articles/' + GUIDE);
    assert.equal(g._meta.source_news.file, MARAD, 'az útmutató elvesztette a forrás-hírét');
    assert.equal(g.article_markdown, 'Lásd: [hír](/article/marad) és [másik](/article/megy-masik-cikk).');
    assert.equal(olv('content/articles/' + MARAD)._meta.related_guide_topic, 'brave-modes', 'a hír nem létező útmutatóra mutat');
    assert.equal(uzenetek.length, 1); assert.match(uzenetek[0], /megy → marad/);
    const o = olv('memory/hir-kettos-guard.json');
    assert.ok(Date.parse(o.at)); assert.equal(o.osszevonva.length, 1); assert.deepEqual(o.problems, []);
    // a második futás: nincs dolga, nem üzen, de az őrszem friss
    await fut({ root: r, kuld: async (s) => { uzenetek.push(s); } });
    assert.equal(uzenetek.length, 1); assert.equal(olv('memory/hir-kettos-guard.json').osszevonva.length, 0);
  } finally { rmSync(r, { recursive: true, force: true }); }
});

await t('🧪 --dry semmit nem ír', async () => {
  const { r, MEGY } = mappa();
  try {
    await fut({ root: r, dry: true, kuld: async () => { throw new Error('üzent'); } });
    assert.ok(existsSync(join(r, 'content/articles', MEGY))); assert.ok(!existsSync(join(r, 'memory/hir-kettos-guard.json')));
  } finally { rmSync(r, { recursive: true, force: true }); }
});

await t('📨 riport-sor: csendes, ha rendben; szól, ha kézi átnézés kell', () => {
  assert.equal(riportSor({ at: 'x', osszevonva: [], problems: [] }), '');
  assert.equal(riportSor(null), '');
  assert.match(riportSor({ problems: [{ code: 'KETTOS_HIR', slugok: ['a', 'b'] }] }), /^⚠️ KETTŐS HÍR.*a = b/);
});

await t('🔌 bekötve: az auto.yml MINDEN futásban, a build ELŐTT futtatja; a napi riport olvassa', () => {
  const yml = readFileSync(join(ROOT, '.github', 'workflows', 'auto.yml'), 'utf-8');
  const i = yml.indexOf('node core/hir-kettos.js --auto');
  assert.ok(i > 0, 'nincs CI-lépés');
  assert.ok(i > yml.indexOf('node agents/ceo/agent.js'), 'a hírírás előtt futna');
  assert.ok(i < yml.indexOf('run: node website/build.js'), 'a build után futna — a kettős hír kimenne');
  const lepes = yml.slice(yml.lastIndexOf('- name:', i), i);
  assert.match(lepes, /if: always\(\)/); assert.match(lepes, /TELEGRAM_BOT_TOKEN/);
  const riport = readFileSync(join(ROOT, 'core', 'daily-report.js'), 'utf-8');
  assert.match(riport, /hir-kettos-guard\.json': 'kettős hír'/, 'nincs a frissesség-térképben');
  assert.match(riport, /kettosHirSor\(/, 'a riport nem olvassa');
});

if (hiba) { console.log(`\n❌ hir-kettos.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ hir-kettos.test: mind rendben');
