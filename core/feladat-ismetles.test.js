// Futtatás: node core/feladat-ismetles.test.js — offline, $0. A valódi, 12-28-án összevont címekkel.
import { strict as assert } from 'assert';
import { readFileSync } from 'fs';
import { azonosFeladat, eloUtmutatoCimek, feladatSzuro, visszakuldottIsmetles } from './feladat-ismetles.js';
import { isNearDuplicateTitle } from './topic-dedup.js';

const PAROK = [
  ['Practice Job Interview Questions with DeepSeek', 'Practice job interview questions with Qwen before the real interview'],
  ['Plan a Weekend Getaway Itinerary with Grok in 10 Minutes', 'How to Plan a Weekend Getaway Itinerary with Any AI Assistant'],
  // 2027-01-01: a valódi eset, ami kiment
  ['How to Plan a Weekend Trip Itinerary You Can Actually Follow', 'How to Plan a Weekend Getaway Itinerary with Any AI Assistant'],
  ['How to plan a full week of family dinners and one smart shopping list', 'Plan a Week of Family Dinners and a Matching Grocery List with Qwen'],
  ['How to upload a long PDF and get a plain-English summary from Claude', 'How to turn a long PDF contract into a plain-English summary in 5 minutes'],
];
for (const [uj, regi] of PAROK) {
  const r = azonosFeladat(uj, ['Create a birthday card with Canva', regi]);
  assert.equal(r?.title, regi, 'nem fogta meg: ' + uj);
  assert.equal(r.by, 'feladat');
}
// Bizonyíték, hogy a régi őr ezt átengedte: feladat nélkül nem ismétlés, feladattal igen.
const vissza = { article_markdown: '---\ntitle: "' + PAROK[2][0] + '"\n---\n', _meta: { type: 'guide', guide_topic_id: 'x' } };
assert.equal(visszakuldottIsmetles(vissza, [PAROK[2][1]]), PAROK[2][1], 'a visszaküldött ismétlést átengedi');
assert.equal(visszakuldottIsmetles(vissza, [PAROK[2][1]], [{ id: 'x', priority: 'requested' }]), null, 'a kért téma mehet');
assert.equal(visszakuldottIsmetles(vissza, ['Label your moving boxes with AI']), null);
const [u, m] = PAROK[1];
assert.equal((await isNearDuplicateTitle(u, [m], { embedFn: null })).duplicate, false);
assert.equal((await isNearDuplicateTitle(u, [m], { embedFn: null, feladat: true })).duplicate, true);
// Ami MÁS feladat, átmegy — és az „első lépések” eszközönként külön cikk.
assert.equal(azonosFeladat('Write a cover letter with Claude', ['Practice job interview questions with Qwen before the real interview']), null);
assert.equal(azonosFeladat('Getting started with Lumo: a beginner\'s guide', ['Getting started with Kimi: a beginner\'s guide']), null);
assert.equal(azonosFeladat(u, [m], { be: false }), null, 'a kapcsoló nem kapcsol ki');
// Várólista: a kért téma és a kész téma marad.
const { mehet, kihagyva } = feladatSzuro([
  { title: u, status: 'todo' }, { title: u, status: 'todo', priority: 'requested' }, { title: u, status: 'done' }, { title: 'Label your moving boxes with AI', status: 'todo' },
], [m]);
assert.equal(mehet.length, 3); assert.equal(kihagyva.length, 1);
// Nem túl szigorú: az élő útmutatók legfeljebb 10%-ának van azonos feladatú párja.
const cimek = eloUtmutatoCimek();
assert.ok(cimek.length > 200, 'csak ' + cimek.length + ' élő útmutatót látott');
const db = cimek.filter((c, i) => azonosFeladat(c, cimek.filter((_, k) => k !== i))).length;
assert.ok(db / cimek.length < 0.1, `${db}/${cimek.length} élő útmutatót jelölne ismétlésnek — túl szigorú`);
// Bekötés: mindhárom témajavasló hely és a várólista is használja (agentet importálni tilos → forrásszinten).
const src = f => readFileSync(new URL(f, import.meta.url), 'utf-8');
const g = src('../agents/guide/agent.js'), p = src('../agents/pairing/agent.js');
assert.equal((g.match(/isNearDuplicateTitle\([^)]*feladat: true/g) || []).length, 2);
assert.equal((p.match(/isNearDuplicateTitle\(.*feladat: true/g) || []).length, 1);
assert.match(g, /feladatSzuro\(store\.topics/);
assert.match(g, /visszakuldottIsmetles\(d, eloCimek/);
console.log(`✅ feladat-ismetles.test: rendben (élő útmutató: ${cimek.length}, azonos feladatú párral: ${db})`);
