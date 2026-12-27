// TESZT — a heti összefoglaló VALÓDI forrása (core/heti-forras.js)
// MIÉRT VAN (2026-12-20, user: „mehet a heti cikk javítása”): a heti cikk source_link-je a saját főoldalunk, ezért a
// hitelesség-bíró forrásszöveg nélkül ítélt: a „GPT-Live-1.2”-t, a Google Vids 186 hangját és a Snowflake 3 védelmét
// kitaláltnak mondta, pedig mind a belinkelt, már átengedett cikkeinkben áll. Az átdolgozó (szintén forrás nélkül)
// „GPT Realtime”-ra cserélte a nevet → 2. blokk → sem heti cikk, sem híradó, sem hírlevél. 11-15-én ugyanez történt.
// A tesztadat a 12-20-i valódi vázlat és az 5 valódi cikk. Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hetiForras, hetiIroLista } from './heti-forras.js';
import { truthGate } from './truth-gate.js';
import { biraloForrasInfo, tevesNevKifogas } from './biralo-forrasinfo.js';

const ITT = dirname(fileURLToPath(import.meta.url));
const { vazlat, cikkek } = JSON.parse(readFileSync(join(ITT, 'fixtures', 'heti-2026-12-20.json'), 'utf-8'));
const hetiCikkek = () => cikkek;
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

console.log('\n🧪 heti-forras.test');

await t('a belinkelt saját cikkek szövege a forrás: benne a 12-20-án „kitaláltnak” mondott három tény', () => {
  const f = hetiForras(vazlat, { hetiCikkek });
  assert.equal(f.db, 5, 'nem mind az 5 belinkelt cikket találta meg');
  for (const teny of ['GPT-Live-1.2', '186', '216', 'Snowflake']) assert.ok(f.sourceText.includes(teny), 'hiányzik a forrásból: ' + teny);
  assert.ok(/three (?:built-in )?(?:safeguards|controls)/i.test(f.sourceText), 'a Snowflake 3 védelme nincs a forrásban');
  assert.ok(f.originalTitle.includes('Introducing GPT-Live-1.2 with full-duplex video'), 'a hivatalos eredeti cím hiányzik');
  assert.ok(/^https:\/\/aiworldhq\.com/.test(f.sourceUrl));
});

await t('a cikkek VÉGE is benne van (a heti hír a cikk bármely részéből meríthet)', () => {
  const f = hetiForras(vazlat, { hetiCikkek });
  for (const c of cikkek) {
    const vege = c.article_markdown.trim().slice(-60).replace(/\s+/g, ' ');
    assert.ok(f.sourceText.replace(/\s+/g, ' ').includes(vege), 'levágva: ' + c._meta.slug);
  }
});

await t('nem heti cikk / nincs meglévő belinkelt cikk → null (a régi viselkedés marad), és sosem dob', () => {
  assert.equal(hetiForras({ ...vazlat, original_title: 'Compare: ChatGPT and Claude' }, { hetiCikkek }), null);
  assert.equal(hetiForras({ ...vazlat, _meta: { source_id: 'openai-blog' } }, { hetiCikkek }), null);
  assert.equal(hetiForras(vazlat, { hetiCikkek: () => [] }), null);
  assert.equal(hetiForras(vazlat, { hetiCikkek: () => { throw new Error('lemez'); } }), null);
  assert.equal(hetiForras(null), null);
});

await t('a hitelesség-bíró megkapja a belinkelt cikkeket forrásként', async () => {
  let prompt = '';
  const ask = async p => { prompt = p; return { text: '{"credible":true,"problems":[],"confidence":9}', costUsd: 0 }; };
  const g = await truthGate(vazlat, { ask, fetcher: async () => ({ status: 200 }), hetiCikkek });
  assert.equal(g.pass, true);
  const forras = prompt.slice(prompt.indexOf('=== SOURCE'), prompt.indexOf('=== ARTICLE MARKDOWN'));
  assert.ok(prompt.includes('=== SOURCE'), 'nincs forrás-blokk');
  assert.ok(/weekly roundup/i.test(forras), 'a bíró nem tudja, hogy ez heti összefoglaló');
  assert.ok(forras.includes('GPT-Live-1.2') && forras.includes('216'), 'a belinkelt cikkek szövege nincs a bíró promptjában');
});

await t('a „GPT-Live-1.2 kitalált” kifogást a kód is elveti (a név a hivatalos címben van)', async () => {
  const ask = async () => ({ text: JSON.stringify({ credible: false, problems: ["'GPT-Live-1.2' is an invented model name/version"], confidence: 8 }), costUsd: 0 });
  const g = await truthGate(vazlat, { ask, fetcher: async () => ({ status: 200 }), hetiCikkek });
  assert.equal(g.pass, true, 'téves blokk: ' + g.blockers.join('; '));
});

await t('a valóban kitalált állítás a heti cikkben is BLOKK marad', async () => {
  const ask = async () => ({ text: JSON.stringify({ credible: false, problems: ["'GPT Realtime' is not the product name the source uses — invented"], confidence: 8 }), costUsd: 0 });
  const g = await truthGate(vazlat, { ask, fetcher: async () => ({ status: 200 }), hetiCikkek });
  assert.equal(g.pass, false);
});

await t('a minőségi bíráló is látja a forrást, és a név-kifogás szűrője is ebből igazol', () => {
  const info = biraloForrasInfo(vazlat, { hetiCikkek });
  assert.ok(info.includes('GPT-Live-1.2') && info.includes('216'), 'a bíráló promptjában nincs ott a belinkelt cikkek szövege');
  const r = tevesNevKifogas({ issues: ["'GPT-Live-1.2' is not a verified model name"], verdict: '' }, hetiForras(vazlat, { hetiCikkek }));
  assert.deepEqual(r.maradt, []);
});

await t('bekötés: az átdolgozó és az ellenőrző is a heti forrást használja', () => {
  const iro = readFileSync(join(ITT, '..', 'agents', 'iro', 'agent.js'), 'utf-8');
  const ell = readFileSync(join(ITT, '..', 'agents', 'ellenorzo', 'agent.js'), 'utf-8');
  const rework = iro.slice(iro.indexOf('async function reworkArticle'), iro.indexOf('function isReviewerSideFailure'));
  assert.ok(/hetiForras\(rejectedData\)/.test(rework), 'az átdolgozó a heti cikket forrás nélkül javítja');
  assert.ok(/hetiForras\(writerData\)/.test(ell.slice(ell.indexOf('const nevForras'), ell.indexOf('const nevOpt'))), 'az ellenőrző név-szűrője nem kapja meg a heti forrást');
});

// 2026-12-27: a heti cikk ÍRÓJA csak címet + alcímet kapott (1794 token 12 cikkhez) → kitalálta a részleteket.
await t('a heti cikk írója a cikkek teljes szövegét kapja, nem csak a címet és az alcímet', () => {
  const lista = hetiIroLista(cikkek.map(c => ({ title: c.original_title, subtitle: '', source: 'x', url: 'https://aiworldhq.com/article/' + c._meta.slug, markdown: c.article_markdown })));
  const sima = lista.replace(/\s+/g, ' ');
  for (const c of cikkek) {
    assert.ok(lista.includes('/article/' + c._meta.slug), 'hiányzó link: ' + c._meta.slug);
    assert.ok(sima.includes(c.article_markdown.trim().slice(-60).replace(/\s+/g, ' ')), 'levágva: ' + c._meta.slug);
  }
  assert.ok(!/^title:/m.test(lista), 'a frontmatter bent maradt');
});

await t('bekötés: a digest agent a teljes szöveget adja az írónak', () => {
  const d = readFileSync(join(ITT, '..', 'agents', 'digest', 'agent.js'), 'utf-8');
  assert.ok(/markdown: md,/.test(d.slice(d.indexOf('items.push'), d.indexOf('items.sort'))), 'a gyűjtő nem adja tovább a cikk szövegét');
  assert.ok(/const list = hetiIroLista\(items\)/.test(d), 'a prompt nem a teljes szövegű listát kapja');
});

if (hiba) { console.log(`\n❌ heti-forras.test: ${hiba} bukott`); process.exit(1); }
console.log('✅ heti-forras.test: minden átment');
