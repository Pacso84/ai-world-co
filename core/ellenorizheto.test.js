// TESZT — visszaellenőrzés-kapu (core/ellenorizheto.js). Ingyenes, hálózat nélküli.
import assert from 'assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { ellenorizheto, ellenorizhetoTema, megjelenhet, NINCS_FORRAS_JELZES, VISSZAELLENORZES_BE } from './ellenorizheto.js';
import { horgonyozottValasztas } from './horgony-valasztas.js';
import { isBlocking, lessonFor } from './auto-check-codes.js';

let pass = 0, hiba = 0;
const t = async (n, f) => { try { await f(); pass++; console.log('  ✅ ' + n); } catch (e) { hiba++; console.log('  ❌ ' + n + '\n     ' + String(e.message).split('\n')[0]); } };
const olvas = p => readFileSync(new URL(p, import.meta.url), 'utf-8');
console.log('🔒 visszaellenőrzés-kapu\n');

const SUGOS = { type: 'guide', tool: 'Claude', company: 'Anthropic', sugo_alapu: true, official_sources: [{ url: 'https://support.claude.com/en/articles/9517075-what-are-projects', title: 'What are projects?' }] };
// VALÓDI ESET: így állt élőben az a 63 útmutató, amelyikhez a gép nem rögzített forrást (2027-01-01-i mérés)
const ALTALANOS = { type: 'guide', tool: '', company: '', title: 'How to Write a Calm, Fair Billing Complaint With AI' };

await t('a kapu be van kapcsolva (kikapcsolni csak user-döntéssel)', () => assert.equal(VISSZAELLENORZES_BE, true));
await t('forrás nélküli általános útmutató nem jelenhet meg', () => {
  assert.equal(ellenorizheto(ALTALANOS), false);
  assert.equal(megjelenhet(ALTALANOS, 0).kod, 'NINCS_FORRAS');
  assert.equal(megjelenhet(ALTALANOS, 3).kimehet, false, 'a letöltött szövegek száma nem pótolja a rögzített forrást');
});
await t('kézzel beírt, nem jóváhagyott oldal nem számít forrásnak', () =>
  assert.equal(megjelenhet({ ...SUGOS, official_sources: [{ url: 'https://example.com/help', title: 'x' }] }, 1).kimehet, false));
await t('súgócikkes útmutató: olvasható súgóval kimehet, olvashatatlannal vár', () => {
  assert.deepEqual(megjelenhet(SUGOS, 1), { kimehet: true, kod: null, ok: '' });
  assert.equal(megjelenhet(SUGOS, 0).kod, 'VAR');
});
await t('a hírre nem vonatkozik', () => assert.equal(megjelenhet({ type: 'news' }, 0).kimehet, true));
await t('ötlet: súgóval rendelkező eszköz igen, cégfüggetlen és megszűnt nem', () => {
  assert.equal(ellenorizhetoTema({ tool: 'ChatGPT', company: 'OpenAI', title: 'How to use ChatGPT Projects' }), true);
  assert.equal(ellenorizhetoTema({ tool: '', company: '', title: 'How to write a good prompt' }), false);
  assert.equal(ellenorizhetoTema(null), false);
});
await t('témaválasztás: az általános téma nem kerül írásra, és erről naplósor szól', async () => {
  const sorok = [];
  const r = await horgonyozottValasztas([{ id: 'a', ...ALTALANOS }, { id: 's', ...SUGOS, title: 'Projects' }], 2, { keres: async () => { throw new Error('nem hívható'); }, naplo: s => sorok.push(s) });
  assert.deepEqual(r.iras.map(x => x.id), ['s']);
  assert.ok(sorok.some(s => s.includes('🔒 nem írjuk meg')));
});
await t('a kód elutasít, és van hozzá lecke', () => {
  assert.equal(isBlocking(NINCS_FORRAS_JELZES), true);
  assert.ok(lessonFor(NINCS_FORRAS_JELZES).length > 60);
});

// ── BEKÖTÉS (forrásszöveg-próba: az agenteket SOSEM importáljuk) ──
await t('mindkét megjelentető út a kapun át vezet, a fizetős lépés ELŐTT', () => {
  const ell = olvas('../agents/ellenorzo/agent.js');
  const kapu = ell.indexOf("megjelenhet(writerData._meta, 1, writerFilename).kod === 'NINCS_FORRAS'");
  const var_ = ell.indexOf('megjelenhet(writerData._meta, szovegek.length, writerFilename)');
  const ki = ell.indexOf('= moveToArticles(');
  assert.ok(kapu > 0 && kapu < ell.indexOf('const autoCheckResult = runAutoCheck(markdown'), 'forrás-kapu az auto check előtt');
  assert.ok(var_ > kapu && var_ < ki, 'olvashatóság-kapu a megjelenés előtt');
  assert.equal(ell.split('= moveToArticles(').length, 2, 'egyetlen megjelentető hívás van');
  const ceo = olvas('../agents/ceo/escalate-guides.js');
  const c = ceo.indexOf('megjelenhet(data._meta, sugok.length, filename)');
  assert.ok(c > 0 && c < ceo.indexOf('await bossDecide(data') && c < ceo.indexOf('= publishGuide('), 'CEO-kapu');
});
await t('nincs harmadik út: más agent nem állít elő megjelent cikket', () => {
  const mas = [];
  for (const d of readdirSync(new URL('../agents/', import.meta.url), { withFileTypes: true }).filter(x => x.isDirectory())) {
    for (const f of readdirSync(new URL(`../agents/${d.name}/`, import.meta.url)).filter(x => x.endsWith('.js') && !x.endsWith('.test.js'))) {
      if (/status: 'published'/.test(olvas(`../agents/${d.name}/${f}`))) mas.push(`${d.name}/${f}`);
    }
  }
  assert.deepEqual(mas.sort(), ['ceo/escalate-guides.js', 'ellenorzo/agent.js']);
});
await t('az ötletelő nem kér cégmentes témát', () => {
  const g = olvas('../agents/guide/agent.js');
  assert.match(g, /generalSlots = VISSZAELLENORZES_BE \? 0/);
  assert.ok(!/Mix GENERAL topics/.test(g));
  assert.equal(g.split('ellenorizhetoTema({').length - 1, 3, 'mindhárom téma-gyártó szűr');
});

console.log(`\n${pass} sikeres, ${hiba} hibás`);
if (hiba) process.exit(1);
