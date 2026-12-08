// core/utmutato-doboz.js — példa-doboz félkövér + útiterv-címke szóhatáron (2026-12-08). Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { peldaFelkover, terkepCimke, csillagSzokoz } from './utmutato-doboz.js';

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
  // magyar összetett szavak (12-08, 7 élő lap): kötőjelnél, ill. a korábbi szóköznél vág — sosem szó közepén
  assert.equal(terkepCimke('Kapcsold be a naptár-értesítéseket az Alexa appban'), 'Kapcsold be a naptár-…');
  assert.equal(terkepCimke('Kérj B-tervet az időjárás-változásokra'), 'Kérj B-tervet az időjárás-…');
  assert.equal(terkepCimke('Add hozzá a referenciadokumentumokat a projekthez'), 'Add hozzá a…');
  // egyetlen hosszú szó: nincs szóhatár → karakteren vág (nem üres)
  assert.equal(terkepCimke('Donaudampfschifffahrtsgesellschaftskapitän'), 'Donaudampfschifffahrtsgesellschaf…');
});
t('csillagSzokoz: a 12-08-i fordítói „** x**” alakok félkövérek lesznek, más nem változik', () => {
  assert.equal(csillagSzokoz('- ** Unos cinco minutos** para el primer intento.'), '- **Unos cinco minutos** para el primer intento.');
  assert.equal(csillagSzokoz('- ** Unos 15 minutos**: suficiente'), '- **Unos 15 minutos**: suficiente');
  assert.equal(csillagSzokoz('egy ** webböngészővel rendelkező számítógép**.'), 'egy **webböngészővel rendelkező számítógép**.');
  assert.equal(csillagSzokoz('a **Beállítások ** gomb'), 'a **Beállítások** gomb');
  // érintetlen: helyes félkövér, matek, kódkerítés, magányos csillag
  for (const s of ['a **Beállítások** gomb', '5 ** 2 ** 3', 'x ** y', 'csak ** egy']) assert.equal(csillagSzokoz(s), s);
  assert.equal(csillagSzokoz('```\n** marad **\n```'), '```\n** marad **\n```');
  // ⚠️ 12-08 REGRESSZIÓ (az első változat a záró jelet a következő nyitóval párosította → „the**"Focus"**”, 30 lap)
  const pomodoro = 'pick **"Timer"** (or **"When a timer ends"**) and select the **"Focus"** timer you just created, set to **"Ends."**';
  assert.equal(csillagSzokoz(pomodoro), pomodoro);
  assert.equal(csillagSzokoz('labeled **"Negative prompt"**, and a **"Generate"** button'), 'labeled **"Negative prompt"**, and a **"Generate"** button');
  // páratlan jelszám / inline kód → érintetlen
  assert.equal(csillagSzokoz('** egy **kettő** három'), '** egy **kettő** három');
  assert.equal(csillagSzokoz('írd: `** x**`'), 'írd: `** x**`');
});
t('⏱️ az útmutató-író promptja: minden időadat a teljes időn belül, az opcionális extra „ADDITIONAL time” (12-08)', () => {
  const src = readFileSync(join(ROOT, 'agents', 'guide', 'agent.js'), 'utf-8');
  assert.match(src, /Every other duration in the guide must fit inside that total time/);
  assert.match(src, /optional ADDITIONAL time/);
});
t('🔌 a build mindkettőt használja (példa-doboz + útiterv)', () => {
  const src = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(src, /terkepCimke\(h\)/);
  assert.ok((src.match(/peldaFelkover\(/g) || []).length >= 1);
  assert.ok(!/label\.slice\(0, 31\)/.test(src), 'a régi szóközepi vágás maradt');
});

if (hiba) { console.log(`\n❌ utmutato-doboz: ${hiba} hiba`); process.exit(1); }
console.log('✅ utmutato-doboz: minden eset zöld');
