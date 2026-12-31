// Zárókapu: gépi javítás után újra minden szabály (2026-12-31) — valódi hibás mondatokkal. node core/javitas-kapu.test.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { kapuHibak, ujKapuHibak } from './javitas-kapu.js';
import { kitalalasVago } from './iro-minoseg.js';
import { ellentmondasJavito } from './ellentmondas.js';

const JO = '---\ntitle: "Two new video models in Picsart"\n---\n\n# Two new video models in Picsart\n\nPicsart added two more models.\n';
const adat = { _meta: { type: 'news', source_link: 'https://picsart.com/blog/x' } };
const kod = h => h.map(x => x.split(':')[0]);

// a javító által BEHOZOTT hiba: ár, hallgatás-állítás, idegen írásjel
assert.deepEqual(kapuHibak(JO, adat), []);
const AR = JO + '\nThe Pro plan costs $20 per month.\n';
assert.deepEqual(kod(ujKapuHibak(JO, AR, adat)), ['PRICE_IN_ARTICLE']);
assert.deepEqual(kod(ujKapuHibak(JO, JO + '\nGitHub does not say which GitHub plan the app requires, so check your account access before you begin.\n', adat)), ['SILENCE_OVERCLAIM']);
assert.equal(ujKapuHibak(JO, JO + '\nIt should feel less like机器 (machine-made).\n', adat).length, 1);
// ami a régiben is benne volt, azért a javítás nem bukik; jó javítás átmegy
assert.deepEqual(ujKapuHibak(AR, AR + '\nIt works on the web.\n', adat), []);
assert.deepEqual(ujKapuHibak(AR, JO, adat), []);

// a meg nem történt vizsgálat NEM „minden rendben”
for (const ask of [async () => { throw new Error('x'); }, async () => null, async () => ({ text: 'nem JSON' })]) {
  assert.equal((await kitalalasVago({ md: JO, ask })).hiba, true);
  assert.equal((await ellentmondasJavito({ md: JO, forras: 'x'.repeat(400), ask })).hiba, true);
}
assert.ok(!(await kitalalasVago({ md: JO, ask: async () => ({ text: '{"invented":[]}' }) })).hiba);
assert.ok(!(await ellentmondasJavito({ md: JO, forras: 'x'.repeat(400), ask: async () => ({ text: '{"wrong":[]}' }) })).hiba);

// bekötés
const olvas = p => readFileSync(new URL('../' + p, import.meta.url), 'utf-8');
const e = olvas('agents/ellenorzo/agent.js');
assert.ok(e.indexOf('zaroHibak(markdown)') > e.indexOf('await ellentmondasJavito(') && e.indexOf('zaroHibak(markdown)') < e.indexOf('let aiReviewResult = await aiReview('), 'a zárókapu a javítók után, a bíráló előtt fut');
assert.ok(e.includes("if (vago.hiba) { visszatart(") && e.includes("if (em.hiba) { visszatart(") && e.includes('zaroHibak(proba.md)'));
assert.ok(olvas('agents/fact-check/agent.js').includes('ujKapuHibak(guide.data.article_markdown, decision.fixed_markdown'));
assert.equal(olvas('agents/iro/upgrade-howtos.js').split('why = (ujKapuHibak(').length, 3, 'mindkét felújító ág');
const iro = olvas('agents/iro/agent.js');
assert.ok(iro.includes('retell the official announcement in our own plain') && iro.includes('go through your draft sentence by sentence'));
console.log('✅ zárókapu: rendben');
