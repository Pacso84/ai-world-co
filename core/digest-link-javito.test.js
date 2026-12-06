// TESZT — a heti összefoglaló belső linkjeinek javítója (core/digest-link-javito.js)
// MIÉRT VAN (2026-12-06): a „This Week in AI … (December 6, 2026)” cikkben a kaliforniai OpenAI-hír linkje 404 volt.
// A digest agent a HELYES, 70 karakternél levágott slugot adta át („…state-and-local-public-se”), de az AI-író
// „kiegészítette” („…public-servants”). A hírlevél is ezzel a halott linkkel ment ki. Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { digestLinkJavit } from './digest-link-javito.js';

let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

const S = 'https://aiworldhq.com';
const JO = 'what-openai-s-california-agreement-means-for-state-and-local-public-se';
const ROSSZ = 'what-openai-s-california-agreement-means-for-state-and-local-public-servants';
const items = [{ url: `${S}/article/${JO}` }, { url: `${S}/article/a-one` }, { url: `${S}/article/b-two-long-title` }];

t('a valódi 12-06-i eset: a kiegészített slug visszaáll a levágottra', () => {
  const r = digestLinkJavit(`x\n\n[Read the full story](${S}/article/${ROSSZ})\n`, items);
  assert.equal(r.md, `x\n\n[Read the full story](${S}/article/${JO})\n`);
  assert.deepEqual(r.javitott, [{ rossz: ROSSZ, jo: JO }]);
});

t('a .html végű és a perjeles alak is javul', () => {
  assert.equal(digestLinkJavit(`[a](${S}/article/${ROSSZ}.html)`, items).md, `[a](${S}/article/${JO})`);
  assert.equal(digestLinkJavit(`[a](/article/${ROSSZ})`, items).md, `[a](/article/${JO})`);
});

t('a pontos, átadott link érintetlen marad', () => {
  const md = `[a](${S}/article/a-one) [b](${S}/article/b-two-long-title)`;
  const r = digestLinkJavit(md, items);
  assert.equal(r.md, md);
  assert.equal(r.javitott.length, 0);
});

t('a megkurtított slug (az átadott előtagja) is visszaáll', () => {
  assert.equal(digestLinkJavit(`[b](${S}/article/b-two-long)`, items).md, `[b](${S}/article/b-two-long-title)`);
});

t('szóhatár: az „a-one” NEM nyeli el az „a-onex” linket (csak kötőjelnél illeszt)', () => {
  const r = digestLinkJavit(`[c](${S}/article/a-onex)`, items);
  assert.equal(r.md, `[c](${S}/article/a-onex)`);
  assert.deepEqual(r.ismeretlen, ['a-onex']);
});

t('ismeretlen, nem illeszthető link: nem nyúl hozzá, de jelzi', () => {
  const r = digestLinkJavit(`[z](${S}/article/teljesen-mas-cikk)`, items);
  assert.equal(r.md, `[z](${S}/article/teljesen-mas-cikk)`);
  assert.deepEqual(r.ismeretlen, ['teljesen-mas-cikk']);
});

t('kétértelmű előtag (két átadott cikkre is illik): nem talál ki semmit', () => {
  const it2 = [{ url: `${S}/article/ai-news-one` }, { url: `${S}/article/ai-news-two` }];
  const r = digestLinkJavit(`[z](${S}/article/ai-news)`, it2);
  assert.equal(r.md, `[z](${S}/article/ai-news)`);
  assert.deepEqual(r.ismeretlen, ['ai-news']);
});

t('a kép-link (borítókép-útvonal) nem cikk-link — érintetlen', () => {
  const md = `[![k](/assets/images/${ROSSZ}.jpg)](${S}/article/${JO})`;
  assert.equal(digestLinkJavit(md, items).md, md);
});

t('üres / hibás bemenet nem dob', () => {
  assert.deepEqual(digestLinkJavit('', items), { md: '', javitott: [], ismeretlen: [] });
  assert.equal(digestLinkJavit(null, null).md, null);
});

console.log(`\n${hiba === 0 ? '✅' : '❌'} digest-link-javito.test: ${hiba} bukott`);
if (hiba) process.exit(1);
