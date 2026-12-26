// 💬 „>” jel a példa-dobozban (2026-12-26) — a VALÓDI hibás szövegekkel. Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { idezetDobozba, SORTORES } from './idezet-doboz.js';
import { lapSzovegHibak } from './szoveg-or.js';
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

t('a valódi Qwen-alak: a „>” eltűnik, az utána jövő szöveg érintetlen', () => {
  assert.equal(idezetDobozba('Click it.\n\n💬 **Example:**\n> "Hello Qwen! I am learning how to use your chatbot."\n\n**If it looks different:** look for Send'),
    'Click it.\n\n💬 **Example:** "Hello Qwen! I am learning how to use your chatbot."\n\n**If it looks different:** look for Send');
});
t('üres sor a címke után, és az egész idézetben álló alak is', () => {
  assert.equal(idezetDobozba('💬 **Példa:**\n\n> „Írj egy levelet.”'), '💬 **Példa:** „Írj egy levelet.”\n');
  assert.equal(idezetDobozba('> 💬 **Example:**\n> Give me three ideas.\n'), '> 💬 **Example:** Give me three ideas.\n');
});
t('többsoros idézet: minden sora a dobozba kerül; a következő elem (✅, You\'ll know) nem', () => {
  assert.equal(idezetDobozba('💬 Example:\n> First line\n> Second line\n'), `💬 Example: First line${SORTORES}Second line\n`);
  assert.equal(idezetDobozba("💬 Example:\n> First line\n> **You'll know it worked when** x\n"), "💬 Example: First line\n\n> **You'll know it worked when** x\n");
});
t('amihez nem nyúl: kódkerítés, sorközi példa, sima idézet, 💬 nélküli blokk', () => {
  for (const s of ['💬 Example:\n```\n> a\n```', '💬 Example: "x"\n\n> idézet', '> sima idézet\n> még egy', '💬 Example:\nsima sor', '💬 Example:\n> ```\n> kód\n> ```']) assert.equal(idezetDobozba(s), s);
});
t('🧹 az őr jelzi a valódi hibás HTML-t, a jót nem (a „->” és a „5 > 3” sem hiba)', () => {
  const l = b => `<article><div class="g-prompt"><span class="g-prompt__lbl">💬 Example</span><span class="g-prompt__box">${b}</span></div></article>`;
  assert.ok(lapSzovegHibak(l('&gt; &quot;Hello Qwen! I am learning how to use your chatbot.&quot;')).idezojel);
  for (const b of ['&quot;Hello Qwen!&quot;', 'File -&gt; Save', 'if 5 &gt; 3, say yes']) assert.equal(lapSzovegHibak(l(b)).idezojel, '');
});
t('a lapépítő a példa-doboz szabályai ELŐTT használja', () => {
  const b = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'website', 'build.js'), 'utf-8'), fv = b.slice(b.indexOf('function guideSectionHtml'), b.indexOf('function buildGuidePage'));
  assert.ok(fv.indexOf('idezetDobozba(') > 0 && fv.indexOf('idezetDobozba(') < fv.indexOf('// (1) csak-címke'));
  assert.ok(fv.includes("split(SORTORES).join('<br>')"));
});
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ idézet-doboz rendben');
