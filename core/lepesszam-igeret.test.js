// ŐR (2027-01-01): a megígért lépésszám egyezik a valódival. A minták az élő, hibás útmutatókból valók. INGYENES.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { cikkekLemezrol, lepesszamElteres, lepesszamEllenorzes } from './lepesszam-igeret.js';

const lep = (l, db) => Array.from({ length: db }, (_, i) => ({ en: `## Step ${i + 1} — x`, hu: `## ${i + 1}. lépés — x`, es: `## Paso ${i + 1} — x` })[l]).join('\n');
const MINTA = [
  ['en', 'In this guide you will learn a simple four-step routine to clean up a photo before you share it.', 5],
  ['en', 'These have few private details, so you can practice the four steps safely.', 5],
  ['hu', 'Ebben az útmutatóban egy egyszerű, négylépéses rutint tanulhatsz meg.', 5],
  ['hu', 'Ezeken kevés személyes részlet található, így biztonságosan gyakorolhatod a négy lépést.', 5],
  ['en', '- **As a beginner:** four steps, one button.', 6],
  ['hu', '- **Kezdőként:** négy lépés, egy gomb.', 6],
  ['es', '- **Si empiezas desde cero:** cuatro pasos, un botón.', 6]
];
test('a régi hibás mondatokat jelzi; négy lépésnél ugyanaz a mondat rendben van', () => {
  for (const [l, m, db] of MINTA) {
    assert.equal(lepesszamElteres(`${m}\n${lep(l, db)}`, l).length, 1, m);
    assert.equal(lepesszamElteres(`${m}\n${lep(l, 4)}`, l).length, 0, m);
  }
  assert.equal(lepesszamEllenorzes([{ slug: 'a', en: `${MINTA[0][1]}\n${lep('en', 5)}` }]).code, 'STEP_COUNT_WRONG');
});
test('más dolog lépései nem hibák', () => {
  for (const [l, m] of [['en', 'How to Build a Three-Step Prompt Chain'], ['hu', 'kapcsold be a kétlépéses azonosítást'], ['es', 'activa la verificación en dos pasos'], ['en', '💬 Example: "This guide shows [task] in three quick steps."']])
    assert.deepEqual(lepesszamElteres(`${m}\n${lep(l, 5)}`, l), [], m);
});
test('KORPUSZ: egyetlen élő útmutató sem ígér más lépésszámot', () => {
  const c = cikkekLemezrol(fileURLToPath(new URL('..', import.meta.url)));
  assert.ok(c.length > 300);
  assert.equal(lepesszamEllenorzes(c), null);
});
