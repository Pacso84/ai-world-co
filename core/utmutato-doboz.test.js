// core/utmutato-doboz.js — példa-doboz félkövér + útiterv-címke szóhatáron (2026-12-08). Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { peldaFelkover, terkepCimke } from './utmutato-doboz.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 utmutato-doboz (példa-doboz félkövér, útiterv-címke)');

t('**…** → <strong>, a valódi élő példával (ai-made-simple, 12-08)', () => {
  assert.equal(peldaFelkover("Type **chatgpt.com** or **gemini.google.com** into your browser's address bar."),
    "Type <strong>chatgpt.com</strong> or <strong>gemini.google.com</strong> into your browser's address bar.");
  assert.equal(peldaFelkover('Kattints a **Beállítások** gombra.'), 'Kattints a <strong>Beállítások</strong> gombra.');
});
t('magányos vagy szóközös csillag marad; HTML-t nem nyel', () => {
  assert.equal(peldaFelkover('5 ** 2 = 25'), '5 ** 2 = 25');
  assert.equal(peldaFelkover('csak **egy nyitó'), 'csak **egy nyitó');
  assert.equal(peldaFelkover('**a <span class="g-fill">x</span> b**'), '**a <span class="g-fill">x</span> b**');
  assert.equal(peldaFelkover(''), ''); assert.equal(peldaFelkover(null), '');
});
t('útiterv-címke: rövid változatlan, hosszú szóhatáron + …', () => {
  assert.equal(terkepCimke('Open the Zap'), 'Open the Zap');
  assert.equal(terkepCimke('Add the AI by Zapier action between steps'), 'Add the AI by Zapier action…');
  assert.equal(terkepCimke('Write the prompt the AI will receive each time'), 'Write the prompt the AI will…');
  assert.equal(terkepCimke('Válaszd ki a fókuszt vagy az alvást, és mondd ki'), 'Válaszd ki a fókuszt vagy az…');
  for (const c of ['Add the AI by Zapier action between steps', 'Tell the AI which tools it\'s allowed to use']) assert.ok(terkepCimke(c).length <= 34);
  // egyetlen hosszú szó: nincs szóhatár → karakteren vág (nem üres)
  assert.equal(terkepCimke('Donaudampfschifffahrtsgesellschaftskapitän'), 'Donaudampfschifffahrtsgesellschaf…');
});
t('🔌 a build mindkettőt használja (példa-doboz + útiterv)', () => {
  const src = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(src, /terkepCimke\(h\)/);
  assert.ok((src.match(/peldaFelkover\(/g) || []).length >= 1);
  assert.ok(!/label\.slice\(0, 31\)/.test(src), 'a régi szóközepi vágás maradt');
});

if (hiba) { console.log(`\n❌ utmutato-doboz: ${hiba} hiba`); process.exit(1); }
console.log('✅ utmutato-doboz: minden eset zöld');
