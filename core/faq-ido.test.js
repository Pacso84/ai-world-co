// TESZT — core/faq-ido.js: a GYIK idő-válasza az előkészület-lista idejéből (2026-12-04)
import assert from 'assert/strict';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { elvegzesiIdo, GYIK_ISMETLO_BE } from './faq-ido.js';
import { utmutatoE } from './guide-kind.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = (nev, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 GYIK idő-válasz\n');

t('🔑 az élő Gemini-képes útmutató alakjai (en/hu/es)', () => {
  assert.equal(elvegzesiIdo('- **A Google account.** Sign in.\n- **About 10 minutes.**'), '10');
  assert.equal(elvegzesiIdo('- **Google-fiók.** Jelentkezz be.\n- **Nagyjából 10 perc.**'), '10');
  assert.equal(elvegzesiIdo('- **Cuenta de Google.**\n- **Unos 10 minutos.**'), '10');
});

t('tartomány és címkés alak', () => {
  assert.equal(elvegzesiIdo('-   **Roughly 10-15 minutes** of your time'), '10–15');
  assert.equal(elvegzesiIdo('- About 10–15 minutes'), '10–15');
  assert.equal(elvegzesiIdo('- **Time:** about 5 to 10 minutes'), '5–10');
  assert.equal(elvegzesiIdo('- Kb. 10–15 perc'), '10–15');
  assert.equal(elvegzesiIdo('- **Becsült teljes idő:** Körülbelül 6 perc az összes lépés elvégzése.'), '6');
  assert.equal(elvegzesiIdo('-   **Tiempo total aproximado:** reserva entre 5 y 10 minutos para tu primer intento.'), '5–10');
  assert.equal(elvegzesiIdo('- **Tiempo:** unos 10 o 15 minutos para probarlo todo una vez.'), '10–15');
});

t('nem időt mondó sor NEM téveszt meg', () => {
  assert.equal(elvegzesiIdo('- Watch the official 5-minute intro video first'), null, 'melléknévi alak (en)');
  assert.equal(elvegzesiIdo('- Nézd meg az 5 perces bemutatóvideót'), null, 'melléknévi alak (hu)');
  assert.equal(elvegzesiIdo('- A 5 minute video from the help center'), null, 'melléknévi alak kötőjel nélkül');
  assert.equal(elvegzesiIdo('- iPhone 15 Pro or newer'), null, 'termékszám nem idő');
  assert.equal(elvegzesiIdo('About 10 minutes'), null, 'nem felsorolás-sor');
  assert.equal(elvegzesiIdo('- A phone with the app installed'), null);
  assert.equal(elvegzesiIdo(''), null);
  assert.equal(elvegzesiIdo(null), null);
  assert.equal(elvegzesiIdo('- 15-10 minutes'), null, 'fordított tartomány');
});

t('🔒 a VALÓDI útmutatókon: ahol az angol előkészület időt mond, a hu/es is UGYANAZT adja (≥95%)', () => {
  const AD = join(ROOT, 'content', 'articles'), TD = join(ROOT, 'content', 'translations');
  const PREP = /^(?:before you start|before we start|prerequisit|miel[őo]tt (?:elkezd|belev[áa]g|belekezd|nekikezd|neki[áa]ll|nekil[áa]t)|kezd[ée]s el[őo]tt|antes de (?:empezar|comenzar))/i;
  const prep = md => (String(md || '').split(/\n## /).find(s => PREP.test(s.replace(/^#*\s*/, ''))) || '').split('\n').slice(1).join('\n');
  let en = 0, egyezik = 0, osszevetve = 0;
  for (const f of readdirSync(AD).filter(x => x.startsWith('ARTICLE_'))) {
    const d = JSON.parse(readFileSync(join(AD, f), 'utf-8'));
    if (!utmutatoE(f, d)) continue;
    const ie = elvegzesiIdo(prep(d.article_markdown));
    if (!ie) continue;
    en++;
    const tr = existsSync(join(TD, f)) ? JSON.parse(readFileSync(join(TD, f), 'utf-8')) : {};
    for (const ny of ['hu', 'es']) {
      if (!tr[ny]) continue;
      osszevetve++;
      if (elvegzesiIdo(prep(tr[ny])) === ie) egyezik++;
    }
  }
  assert.ok(en > 150, 'gyanúsan kevés angol útmutató ad időt: ' + en);
  assert.ok(egyezik / Math.max(1, osszevetve) >= 0.95, `hu/es egyezés csak ${egyezik}/${osszevetve}`);
});

t('a honlap TÉNYLEG használja a GYIK idő-válaszában', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /elvegzesiIdo\(faqPrepBody\)/);
});

t('🔌 a lapot SZÓ SZERINT ismétlő GYIK-kérdések (előkészítés, gyakori hibák) KI — user 12-04: „rádbízom”', () => {
  assert.equal(GYIK_ISMETLO_BE, false);
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /if \(GYIK_ISMETLO_BE && faqPrepBody\) faqs\.push/);
  assert.match(b, /if \(GYIK_ISMETLO_BE && faqMistBody\) faqs\.push/);
  // az idő + eszköz kérdés marad → a blokk (≥2 kérdés) továbbra is megjelenik
  assert.match(b, /faqs\.push\(\{ q: tr\('faqQTime'\)/);
  assert.match(b, /faqs\.push\(\{ q: tr\('faqQTool'\)/);
});

console.log(`\n${bukott ? '❌' : '✅'} ${pass} sikeres, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
