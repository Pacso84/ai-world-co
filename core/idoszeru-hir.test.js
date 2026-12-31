// A 2026-12-29-én talált VALÓDI elavult hírek (Alexa: csak meghívóval; Samsung-szemüveg: december 10-ig nem kapható)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ujraNezendo, lejartDatumok, muloMondatok, idoszeruUtasitas } from './idoszeru-hir.js';
import { ellenorzesiSor } from './friss-tenyellenorzes.js';

let pass = 0; const t = (n, f) => { f(); pass++; console.log('  ✓ ' + n); };
const MOST = Date.parse('2026-12-29T12:00:00Z');
const hir = (md, published_at, m = {}) => ({ article_markdown: md, _meta: { slug: 's', published_at, fact_verified_at: published_at, ...m } });
const ALEXA = hir('Texting started rolling out to a small group of U.S. customers by invitation only.', '2026-11-06T18:00:00Z');
const SAMSUNG = hir('Pre-orders are open now, but the glasses are not available until December 10.', '2026-11-13T04:00:00Z');

t('🔴 a két valódi eset újra sorra kerül', () => {
  assert.equal(ujraNezendo(ALEXA, MOST), 'mulo');
  assert.equal(ujraNezendo(SAMSUNG, MOST), 'lejart');
  assert.equal(lejartDatumok(SAMSUNG.article_markdown, SAMSUNG._meta.published_at, Date.parse('2026-12-01')).length, 0, 'a dátum előtt még igaz');
});
t('🔴 12-31: a CÍMBEN álló „is coming to” 4 nap után újranézendő (Kling 4.5: a forrás szerint már elérhető volt)', () => {
  const K = m => hir(`---\ntitle: "${m}"\n---\n\n# ${m}\n\nPicsart has not given a launch date yet.`, '2026-12-22T00:00:00Z');
  assert.equal(ujraNezendo(K('Kling 4.5 Preview Is Coming to Picsart: What Its 45-Second Videos Mean for You'), MOST), 'mulo');
  assert.equal(ujraNezendo(K('Kling 4.5 Preview in Picsart'), MOST), null, 'csak a törzsben: marad a 21 nap');
  assert.equal(muloMondatok('Picsart has not given a launch date yet. It works once the model opens.').length, 2);
});
t('🔴 12-31: a rövidített hónapnév is dátum (Meet: „iOS from Nov 2, 2026”)', () => {
  const p = '2026-10-24T00:00:00Z';
  assert.equal(lejartDatumok('Tile pairing is coming to phones too, with Android first and iOS from Nov 2, 2026.', p, MOST).length, 1);
  assert.equal(lejartDatumok('On iOS, the gradual rollout starts on November 2, 2026.', p, MOST).length, 1);
  assert.equal(lejartDatumok('On iOS, the gradual rollout started on November 2, 2026.', p, MOST).length, 0);
  assert.equal(lejartDatumok('It may start. In 2026 the mayor of 12 towns agreed.', p, MOST).length, 0);
});
t('🟢 friss hír, múlt idejű dátum, állandó tény, útmutató → csend', () => {
  assert.equal(ujraNezendo(hir('A Windows version is coming soon.', '2026-12-20T00:00:00Z'), MOST), null);
  assert.equal(ujraNezendo(hir('OpenAI announced it on December 14, 2026.', '2026-11-16T00:00:00Z'), MOST), null);
  assert.equal(ujraNezendo({ ...ALEXA, _meta: { ...ALEXA._meta, type: 'guide' } }, MOST), null);
  assert.deepEqual(muloMondatok('You can start today.'), []);
});
t('🔁 sikeres vagy kihagyott próba után nem ragad a sor elején', () => {
  for (const k of ['fact_verified_at', 'fact_check_skip_at']) assert.equal(ujraNezendo({ ...ALEXA, _meta: { ...ALEXA._meta, [k]: '2026-12-28T00:00:00Z' } }, MOST), null, k);
  assert.equal(ujraNezendo({ ...SAMSUNG, _meta: { ...SAMSUNG._meta, idoszeru_at: '2026-12-20T00:00:00Z' } }, MOST), null);
});
t('📋 a sor ELEJÉN, futásonként egy, a lejárt dátumú előbb; kettőzés nincs', () => {
  const friss = { file: 'f', data: hir('x', '2026-12-28T00:00:00Z', { slug: 'f', fact_verified_at: undefined }) };
  const s = ellenorzesiSor([friss, { file: 'a', data: ALEXA }, { file: 'b', data: SAMSUNG }], MOST);
  assert.deepEqual(s.map(x => x.file), ['b', 'f']);
  const nemNezett = { file: 'c', data: { ...ALEXA, _meta: { ...ALEXA._meta, slug: 'c', fact_verified_at: undefined } } };
  assert.deepEqual(ellenorzesiSor([nemNezett, friss], MOST, { latogatas: new Map([['c', 9]]) }).map(x => x.file), ['c', 'f']);
});
t('🧾 az ellenőrző megkapja a mai napot és a kérdéses mondatot, a forrást frissen tölti', () => {
  const u = idoszeruUtasitas(SAMSUNG, MOST);
  assert.ok(u.includes('TODAY IS 2026-12-29') && u.includes('until December 10') && u.includes('Never claim it launched'));
  assert.equal(idoszeruUtasitas(hir('Plain text.', '2026-11-13T00:00:00Z'), MOST), '');
  const a = readFileSync(new URL('../agents/fact-check/agent.js', import.meta.url), 'utf8');
  assert.ok(a.includes("mulo ? { cacheOlvaso: () => '' } : {}") && a.includes('idoszeruUtasitas(item.data)'));
});
console.log(`\n${pass} teszt rendben`);
