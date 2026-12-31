// core/forras-nyom.js — a VALÓDI élő mondatokkal (12-28). Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { forrasNyomTisztit, forrasNyom } from './forras-nyom.js';
import { normalizeArticleMarkdown } from './markdown-normalize.js';
import { hozzatoldottSajat } from './translation-guard.js';
import { lapSzovegHibak } from './szoveg-or.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 forras-nyom');

const SZEMCSE = '- **Grainy dark areas.** This is low light. Light grain improves, but heavy grain needs its own pass. A separate guide on removing grain from video covers that.';
const VOXTRAL = 'The announcement does not include pricing or a release schedule in the text we have, so check Mistral\'s official site before planning around them.';
const ADA = 'The source does not say which GitHub plan the app requires, so check your account access before you begin.';
const KEPERNYO = 'The help page doesn\'t name the exact control for selecting a workspace, and I can\'t see your screen, so look near the message box.';

t('a négy élő mondat javul', () => {
  assert.equal(forrasNyomTisztit(SZEMCSE).text, '- **Grainy dark areas.** This is low light. Light grain improves, but heavy grain needs its own pass.');
  assert.equal(forrasNyomTisztit(VOXTRAL).text, 'The announcement does not include pricing or a release schedule, so check Mistral\'s official site before planning around them.');
  assert.match(forrasNyomTisztit(ADA).text, /^The company does not say which GitHub plan/);
  assert.match(forrasNyomTisztit(KEPERNYO).text, /workspace, so look near/);
});
t('12-31: a people\'s name', () => assert.equal(forrasNyomTisztit("such as a product name, a people's name, or jargon. Two people's names stay.").text, "such as a product name, a person's name, or jargon. Two people's names stay."));
// "a people's name"
t('jogos mondat, link, prompt és kód érintetlen', () => {
  for (const s of [
    'The announcement does not say when it reaches Europe.',
    'Another tutorial shows how to take a still portrait and make it move like a short video clip. The source describes two approaches.',
    'Ask Gemini to point out claims the source does not support.',
    'A separate guide on [removing grain](https://aiworldhq.com/x) covers that.',
    '> The source does not say which plan I need.', '💬 The source does not say which plan I need.',
    '```\nThe source does not say x\n```',
  ]) assert.deepEqual(forrasNyomTisztit(s), { text: s, fixed: [] });
});
t('az író kimenetén lefut (a fordítás előtt)', () => {
  // 12-31: záró vonal — a Dubbing v2.5-hír végén
  const zv = normalizeArticleMarkdown('---\ntitle: "X"\n---\n\n# X\n\nCheck what is available to you.\n\n---');
  assert.equal(zv, '---\ntitle: "X"\n---\n\n# X\n\nCheck what is available to you.\n');
  assert.ok(normalizeArticleMarkdown('---\ntitle: "X"\n---\n\n# X\n\nA\n\n---\n\nB').includes('\n---\n\nB'), 'a cikk közbeni vonal marad');
  const md = normalizeArticleMarkdown(`---\ntitle: "X"\n---\n\n# X\n\n${SZEMCSE}\n`);
  assert.ok(!/separate guide/.test(md)); assert.match(md, /needs its own pass\./);
});
t('a kész lapon a kimenet-őr is jelez, en/hu/es', () => {
  const lap = s => `<article class="article"><p>${s}</p></article>`;
  for (const s of [SZEMCSE, VOXTRAL, ADA, KEPERNYO,
    'Egy külön útmutatónk a videók szemcsézettségének eltávolításával foglalkozik.', 'Az általunk látott szöveg nem tartalmaz árakat.',
    'A forrás nem írja, melyik GitHub-csomag szükséges.', 'La fuente no indica qué plan de GitHub requiere la aplicación.']) assert.ok(lapSzovegHibak(lap(s)).forras, s);
  assert.equal(lapSzovegHibak(lap('The announcement does not say when it reaches Europe.')).forras, undefined);
});
t('🔴 12-28: a címből írt cikk bevalló mondatai → a kimenet-őr jelez', () => {
  for (const s of ["The specific numbers aren't in the page's title or summary, so check the page itself.",
    'This article cannot name the advanced models from the material we have.', 'The official material we worked from asks which models are included.',
    "The exact feature set lives in the technical docs, so I can't walk you through specific buttons."]) assert.ok(forrasNyom(s), s);
  assert.equal(forrasNyom('Choose the material we recommend for your class.'), '');
});
t('a fordító nem csinálhat „a guide”-ból „útmutatónk”-at', () => {
  const HU = 'Egy külön útmutatónk a videók szemcsézettségének eltávolításával foglalkozik.';
  assert.equal(hozzatoldottSajat(SZEMCSE, HU), 'útmutatónk');
  assert.ok(hozzatoldottSajat(SZEMCSE, 'Nuestra guía explica cómo eliminar el grano.'));
  assert.equal(hozzatoldottSajat('Read our guide on grain.', HU), '');
  assert.equal(hozzatoldottSajat(SZEMCSE, 'Egy külön útmutató foglalkozik a szemcsézettséggel.'), '');
});
t('mindhárom író-agent utasításában benne van a szabály, és a fordító kapuja be van kötve', () => {
  const o = f => readFileSync(join(ROOT, 'agents', f, 'agent.js'), 'utf-8');
  for (const f of ['iro', 'guide']) { assert.match(o(f), /The reader never sees your source/); assert.match(o(f), /another guide or tutorial\s+unless you link to it/); }
  assert.match(o('translator'), /ADD NOTHING/); assert.match(o('translator'), /if \(hozzatoldottSajat\(parts\.body, body\)\) return/);
});
// Csak FIGYELMEZTET: egy friss fordítás szóválasztása ne állítsa meg a CI-t; az élő lapot a kimenet-őr (FORRAS_NYOM) jelzi.
t('a mostani cikkek és fordítások átnézve', () => {
  const rossz = [];
  for (const d of ['articles', 'translations']) for (const f of readdirSync(join(ROOT, 'content', d)).filter(x => x.endsWith('.json'))) {
    const j = JSON.parse(readFileSync(join(ROOT, 'content', d, f), 'utf-8'));
    for (const s of d === 'articles' ? [j.article_markdown] : [j.hu, j.es]) {
      const szov = typeof s === 'string' ? s : s?.article_markdown || s?.markdown || '';
      const n = forrasNyom(szov.split('\n').filter(x => !/^\s*(?:>|💬)/u.test(x)).join('\n'));
      if (n) rossz.push(`${d}/${f}: ${n}`);
    }
  }
  if (rossz.length) console.log('  ⚠️ forrás-nyom a tartalomban:\n     ' + rossz.join('\n     '));
});
if (hiba) { console.log(`\n❌ forras-nyom: ${hiba} hiba`); process.exit(1); }
console.log('✅ forras-nyom: minden eset zöld');
