// TESZT — a GYIK nem mond elvégzési időt, mert senki nem mérte (2027-01-02, user: „igen”); core/faq-ido.js
import assert from 'assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { GYIK_ISMETLO_BE } from './faq-ido.js';
import { utmutatoE } from './guide-kind.js';
import { idoigeretek, idoigeretTorzs, UTMUTATO_SZABALYOK } from './utmutato-allitas.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = (nev, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 GYIK: lépésszám, nem idő\n');
const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');

t('🔑 a GYIK-blokk nem mond elvégzési időt (a régi kód az OLVASÁSI időt is kiírta annak)', () => {
  const i = b.indexOf('const UI_FAQ = {'), faq = b.slice(i, b.indexOf('for (const l of SITE_LANGS)', i));
  assert.ok(i > 0 && faq.length > 500, 'nincs meg a GYIK-szöveg');
  assert.doesNotMatch(faq, /\{min\}|How long|Mennyi id|Cuánto tiempo/);
  assert.doesNotMatch(b, /faqQTime|faqATime|faqPerc/);
});

t('a két kérdés: lépések száma + eszköz (≥2 kérdéssel jelenik meg a blokk)', () => {
  assert.match(b, /faqs\.push\(\{ q: tr\('faqQSteps'\)/);
  assert.match(b, /faqs\.push\(\{ q: tr\('faqQTool'\)/);
  assert.equal((b.match(/faqQSteps: '/g) || []).length, 3, 'mindhárom nyelven kell');
});

t('🔌 a lapot SZÓ SZERINT ismétlő GYIK-kérdések (előkészítés, gyakori hibák) KI — user 12-04: „rádbízom”', () => {
  assert.equal(GYIK_ISMETLO_BE, false);
  assert.match(b, /if \(GYIK_ISMETLO_BE && faqPrepBody\) faqs\.push/);
  assert.match(b, /if \(GYIK_ISMETLO_BE && faqMistBody\) faqs\.push/);
});

t('🔒 a VALÓDI útmutatókban nincs mérés nélküli időígéret (01-02: 320-nál több helyen állt)', () => {
  const AD = join(ROOT, 'content', 'articles'); const rossz = []; let db = 0;
  for (const f of readdirSync(AD).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
    const d = JSON.parse(readFileSync(join(AD, f), 'utf-8'));
    if (!utmutatoE(f, d)) continue;
    db++;
    for (const x of [...idoigeretek(d.article_markdown), ...idoigeretTorzs(d.article_markdown), ...UTMUTATO_SZABALYOK.find(x => x.id === 'idoigeret-cim').fn(d.article_markdown)]) rossz.push(`${d._meta?.slug}: ${x.slice(0, 120)}`);
  }
  assert.ok(db > 200, 'gyanúsan kevés útmutató: ' + db);
  assert.deepEqual(rossz, []);
});

console.log(`\n${bukott ? '❌' : '✅'} ${pass} sikeres, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
