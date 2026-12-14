// ===================================================================
// TESZT — a repóba író workflow a LEGFRISSEBB main-t töltse le, ne az indításkorit
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
//
// MI TÖRTÉNT (2026-12-07, élő hiba, 12-14-én a Bing jelzéséből derült ki): két futás
// ugyanabban a várakozási csoportban (`concurrency: aiworld-auto`):
//   #47907634053  őrkutya-pótfutás  20:07 → 20:31  — megírta a Google–Kaggle és a Brave Search hírt
//   #47908348682  kézi indítás      20:10-kor kérve, de csak 20:31:19-kor INDULT (várt az elsőre)
// A második a sima `actions/checkout@v4`-gyel az INDÍTÁSKORI commitot (`github.sha`, 20:10)
// töltötte le, nem az első futás 20:31-es mentését → nem látta a két kész cikket, újraírta
// őket más címmel, a záró `git pull --rebase` pedig mindkettőt megtartotta.
// Eredmény: 2 hír kétszer kint (két URL, ugyanaz a forrás) — az egyiket a Bing
// „hiányzó fontos lap”-ként jelezte.
//
// A SZABÁLY: amelyik workflow `git push`-sal visszaír a repóba, az első (saját repós)
// checkoutja `ref: main` legyen — így a sorban várakozó futás is a friss állapotot kapja.
// ===================================================================

import assert from 'assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIR = join(__dirname, '..', '.github', 'workflows');

/**
 * Az első saját-repós checkout `with:` blokkja tartalmaz-e `ref: main`-t.
 * Tiszta függvény: a YAML szövegét kapja (sorvég-normalizálva).
 * @returns {'nem-ir'|'jo'|'regi'}
 */
export function checkoutAllapot(yml) {
  const s = yml.replace(/\r\n/g, '\n');
  if (!/\bgit push\b/.test(s)) return 'nem-ir';
  const sorok = s.split('\n');
  for (let i = 0; i < sorok.length; i++) {
    if (!/uses:\s*actions\/checkout@/.test(sorok[i])) continue;
    const behuz = sorok[i].search(/\S/);
    const blokk = [];
    for (let j = i + 1; j < sorok.length; j++) {
      const b = sorok[j].search(/\S/);
      if (sorok[j].trim() && (b <= behuz || /^\s*-\s/.test(sorok[j]) && b <= behuz + 2)) break;
      blokk.push(sorok[j]);
    }
    const t = blokk.join('\n');
    if (/repository:/.test(t)) continue;           // más repó (pl. a privát forrás-tár) — nem ez a kérdés
    return /^\s*ref:\s*['"]?main['"]?\s*(#.*)?$/m.test(t) ? 'jo' : 'regi';
  }
  return 'nem-ir';   // saját repós checkout nincs → a push más repóba megy (pl. forras-tar-proba.yml)
}

let pass = 0, bukott = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + name); }
  catch (e) { bukott++; console.log('  ❌ ' + name + '\n     ' + String(e.message).split('\n')[0]); }
};

console.log('🧪 CI-checkout — friss main a repóba író futásokban\n');

// A 12-07-i hibás alak (a valódi auto.yml akkori sorai)
const REGI = `jobs:
  run:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Forrás-tár letöltése
        uses: actions/checkout@v4
        with:
          repository: Pacso84/ai-world-co-forrasok
          path: _forrasok
      - run: git push
`;
const JAVITOTT = REGI.replace('      - uses: actions/checkout@v4\n\n', '      - uses: actions/checkout@v4\n        with:\n          ref: main\n\n');

t('a 12-07-i alak (sima checkout + git push) → bukik', () => {
  assert.equal(checkoutAllapot(REGI), 'regi');
});
t('`ref: main`-nel → rendben; a privát forrás-tár checkoutja nem számít', () => {
  assert.equal(checkoutAllapot(JAVITOTT), 'jo');
});
t('a forrás-tár `ref` nélkül sem „menti meg” a saját checkoutot', () => {
  const csakTar = REGI.replace('          repository:', '          ref: main\n          repository:');
  assert.equal(checkoutAllapot(csakTar), 'regi');
});
t('push nélküli (próba) workflow → nem érintett', () => {
  assert.equal(checkoutAllapot('steps:\n  - uses: actions/checkout@v4\n  - run: echo hi\n'), 'nem-ir');
});

t('🔒 VALÓDI workflow-k: minden repóba író a friss main-t tölti le', () => {
  const rossz = [];
  for (const f of readdirSync(DIR).filter(x => /\.ya?ml$/.test(x))) {
    if (checkoutAllapot(readFileSync(join(DIR, f), 'utf-8')) === 'regi') rossz.push(f);
  }
  assert.deepEqual(rossz, [], 'ezek a workflow-k az INDÍTÁSKORI commitot töltik le (12-07: kettős cikkek) → `with: ref: main`: ' + rossz.join(', '));
});

console.log(`\n${bukott === 0 ? '✅' : '❌'} ci-checkout-friss.test: ${pass} rendben, ${bukott} bukott`);
process.exit(bukott === 0 ? 0 : 1);
