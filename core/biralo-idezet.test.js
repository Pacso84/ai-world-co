// ===================================================================
// TESZT — a minőségi bíráló NEM LÉTEZŐ IDÉZETRE épülő kifogása (core/biralo-idezet.js)
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
//
// MIÉRT (2026-12-03): a Google Docs feliratos útmutatót (súgó answer/18882431)
// az ellenőrző M2.7-bírálója 7/10-re buktatta ezzel:
//   Duplicate "Table Table" in Step 4 and 5: the official feature name is "Table of Diagrams"
// A cikkben NINCS „Table Table”, és a hivatalos név a súgó szerint „Table of captions”
// (= a cikké). A kitalált hiba az elutasítás okába és az átdolgozó „Fix:”-ébe is bekerült.
// Szabály: ha a kifogás azt állítja, hogy valami BENNE VAN a szövegben (ismétlődés,
// elírás, „a cikk így nevezi”), de EGYIK idézett szövegrésze sincs a cikkben → téves.
// Az adatok a valódi 12-03-i bírálatból és a valódi cikkből (rövidítve).
// ===================================================================

import assert from 'assert/strict';
import { nemLetezoIdezetKifogas, idezetJavitoMegjegyzes, biraloKulcsok } from './biralo-idezet.js';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { idezetVedesLine } from './report-lines.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ✅ ' + name); };

console.log('🧪 bíráló: nem létező idézetre épülő kifogás\n');

// A valódi cikk releváns részei (REJECTED_GUIDE_add-inline-captions-…, 12-03)
const CIKK = `## Step 4 — Create a table of captions

A table of captions is a list of every captioned figure and table in your document, along with where each one appears.

Place your cursor where the list should go, such as near the start of a report. Go to **Insert**, then **Page elements**, and look for **Table of captions**. A side panel should open.

## Step 5 — Update, edit, or remove the table of captions

After you add, remove, or move captions, the list can fall out of date. Click anywhere inside the table of captions to select it.

💬 Example: "The trend continues through the second half of the year, as shown in [table name]."`;

// A valódi 12-03-i bírálat
const VALODI = {
  overall_score: 7,
  clarity_score: 8,
  ' decision': 'CONDITIONAL PASS',
  issues: [
    'Duplicate "Table Table" in Step 4 and 5: the official feature name is "Table of Diagrams"',
    'artly vague instruction in Step 5: location of edit/delete access is not specified, no screenshot context mentioned'
  ]
};

t('a valódi 12-03-i kitalált „Table Table” kifogás téves, a másik (homályos 5. lépés) marad', () => {
  const r = nemLetezoIdezetKifogas(VALODI, CIKK);
  assert.deepEqual(r.teves, [VALODI.issues[0]]);
  assert.deepEqual(r.maradt, [VALODI.issues[1]]);
  assert.deepEqual(r.idezetek, ['Table Table', 'Table of Diagrams']);
});

t('VALÓDI elírás (az idézet benne van a szövegben) MARAD', () => {
  const md = CIKK + '\nOpen teh menu.';
  const r = nemLetezoIdezetKifogas({ issues: ['Typo "teh" in Step 5'] }, md);
  assert.deepEqual(r.teves, []);
  assert.deepEqual(r.maradt, ['Typo "teh" in Step 5']);
});

t('ha az idézetek EGYIKE benne van a szövegben, a kifogás MARAD (pl. rossz név → javasolt név)', () => {
  const issue = 'The article calls it "Table of captions" but the official name is "Table of figures"';
  const r = nemLetezoIdezetKifogas({ issues: [issue] }, CIKK);
  assert.deepEqual(r.maradt, [issue]);
});

t('HIÁNY-kifogás (valami NINCS a szövegben) MARAD, akkor is, ha az idézet nincs benne', () => {
  const issue = 'Step 3 is missing "how to open the side panel"';
  const r = nemLetezoIdezetKifogas({ issues: [issue] }, CIKK);
  assert.deepEqual(r.maradt, [issue]);
});

t('idézet nélküli kifogás MARAD (nincs mit ellenőrizni)', () => {
  const issue = 'Duplicate step numbering in Step 4 and 5';
  const r = nemLetezoIdezetKifogas({ issues: [issue] }, CIKK);
  assert.deepEqual(r.maradt, [issue]);
});

t('a markdown-jelölés (**félkövér**) és a kis-nagybetű nem számít: a félkövér menüpont benne van', () => {
  const issue = 'The article uses "page elements, and look for table of captions" which is a duplicate path';
  const r = nemLetezoIdezetKifogas({ issues: [issue] }, CIKK);
  assert.deepEqual(r.maradt, [issue]);
});

t('ugyanez „kerek” (“ ”) és ‘ ’ idézőjellel is működik', () => {
  const r = nemLetezoIdezetKifogas({ issues: ['Repeated “Table Table” in Step 4'] }, CIKK);
  assert.deepEqual(r.teves, ['Repeated “Table Table” in Step 4']);
});

t('a verdikt téves állítását is jelzi', () => {
  const r = nemLetezoIdezetKifogas({ issues: [], verdict: 'Good guide, but the duplicated "Table Table" heading must be fixed.' }, CIKK);
  assert.equal(r.verdictTeves, true);
});

t('üres / hiányos bírálat nem dob', () => {
  assert.deepEqual(nemLetezoIdezetKifogas(null, CIKK).teves, []);
  assert.deepEqual(nemLetezoIdezetKifogas({ issues: 'nem tömb' }, CIKK).teves, []);
  assert.deepEqual(nemLetezoIdezetKifogas({ issues: ['Typo "x"'] }, '').maradt, ['Typo "x"']);
});

t('a javító megjegyzés megnevezi a nem létező idézeteket', () => {
  const m = idezetJavitoMegjegyzes(['Table Table']);
  assert.match(m, /"Table Table"/);
  assert.match(m, /does not appear/i);
});

t('a bíráló JSON-kulcsai szóköz nélkül (" decision" → "decision")', () => {
  const r = biraloKulcsok({ ' decision': 'PASS', 'overall_score ': 8, issues: [] });
  assert.equal(r.decision, 'PASS');
  assert.equal(r.overall_score, 8);
  assert.equal(' decision' in r, false);
  assert.equal(biraloKulcsok(null), null);
});

t('riport-sor: csak 24 órán belüli esetnél szól, megnevezi az idézetet és a döntést', () => {
  const most = Date.parse('2026-12-04T10:00:00Z');
  assert.equal(idezetVedesLine([], most), '');
  assert.equal(idezetVedesLine([{ started_at: '2026-12-02T04:00:00Z', idezet_felulbiralva: [{ idezetek: ['X'], cim: 'régi', dontes: 'PASS' }] }], most), '');
  const s = idezetVedesLine([{ started_at: '2026-12-04T01:00:00Z', idezet_felulbiralva: [{ idezetek: ['Table Table'], cim: 'How to Number Figures and Tables Automatically with Captions in Google Docs', dontes: 'PASS' }] }], most);
  assert.match(s, /^🛟/);
  assert.match(s, /Table Table/);
  assert.match(s, /átment/);
  assert.doesNotMatch(s, /⚠️|elbukott/);   // info-sor: nem hibajel (user-szabály 11-28)
});

t('bekötés: az ellenőrző hívja a szűrőt, írja a naplót, a napi riport kiírja', () => {
  const ag = readFileSync(join(ROOT, 'agents', 'ellenorzo', 'agent.js'), 'utf-8');
  assert.match(ag, /nemLetezoIdezetKifogas\(/);
  assert.match(ag, /idezetJavitoMegjegyzes\(/);
  assert.match(ag, /stats\.idezet_felulbiralva/);
  assert.match(ag, /biraloKulcsok\(/);
  const dr = readFileSync(join(ROOT, 'core', 'daily-report.js'), 'utf-8');
  assert.match(dr, /idezetVedesLine\(/);
});

console.log(`\n✅ ${pass} teszt rendben`);
