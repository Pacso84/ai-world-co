// TESZT — kiegyenlítő-fék (core/kiegyenlito-fek.js). Ingyenes, hálózat nélkül; a valódi témafájlon is fut.
import assert from 'assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { PARKOLT_MAX, horgonyNelkulParkol, kiegyenlitoFekCegek } from './kiegyenlito-fek.js';

let pass = 0, bukott = 0;
const t = (nev, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 Kiegyenlítő-fék\n');

const park = (company, extra = {}) => ({ company, status: 'todo', horgony: { at: '2026-12-05', ok: false, ok_ok: 'nincs illő súgócikk' }, ...extra });

t('horgonyNelkulParkol: csak nyitott + elbukott horgony', () => {
  assert.equal(horgonyNelkulParkol(park('Brave')), true);
  assert.equal(horgonyNelkulParkol(park('Brave', { status: 'done' })), false, 'kész útmutató nem parkol');
  assert.equal(horgonyNelkulParkol({ company: 'Brave', status: 'todo' }), false, 'még nem próbált téma nem parkol');
  assert.equal(horgonyNelkulParkol({ company: 'Brave', status: 'todo', horgony: { ok: true } }), false);
  assert.equal(horgonyNelkulParkol(null), false);
});

t(`kiegyenlitoFekCegek: ${PARKOLT_MAX}+ parkoló téma → a cég fékezve; kevesebb → nem`, () => {
  const s = kiegyenlitoFekCegek([park('Brave'), park('brave '), park('Z.ai'), { company: 'Z.ai', status: 'todo' }, park('OpenAI', { status: 'done' })]);
  assert.deepEqual([...s], ['brave']);
});

t('kiegyenlitoFekCegek: saját normalizálóval (az agent normCompany-ja) is működik', () => {
  const norm = s => String(s).toLowerCase().replace(/\s*\.?ai$/, '').trim();
  const s = kiegyenlitoFekCegek([park('Moonshot AI'), park('Moonshot')], norm);
  assert.ok(s.has('moonshot'));
});

t('VALÓDI témafájl: minden fékezett cégnek tényleg van legalább PARKOLT_MAX horgony nélkül parkoló témája', () => {
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
  const { topics } = JSON.parse(readFileSync(join(ROOT, 'guides', 'guide-topics.json'), 'utf-8'));
  assert.ok(Array.isArray(topics) && topics.length > 100);
  const s = kiegyenlitoFekCegek(topics);
  for (const k of s) {
    const n = topics.filter(x => String(x.company || '').trim().toLowerCase() === k && horgonyNelkulParkol(x)).length;
    assert.ok(n >= PARKOLT_MAX, k);
  }
});

console.log(`\n${bukott ? '❌' : '✅'} ${pass} átment, ${bukott} bukott`);
if (bukott) process.exit(1);
