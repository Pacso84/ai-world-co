// 🖥️ A CI Node 22-n fut, a fejlesztői gép Node 24-en. 2026-12-31: a hu-allando-hibak.js `(?-i:…)` mintája helyben jó volt,
// a CI-ban „Invalid group” hibával leállította a TELJES fordítást. A Node 22 nem ismeri a mintán belüli kapcsolót. Ingyenes.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
const KAPCSOLO = /\(\?(?:[ims]+(?:-[ims]*)?|-[ims]+):/;
export const ujMinta = kod => String(kod).split('\n').filter(s => !/^\s*(?:\/\/|\*)/.test(s) && KAPCSOLO.test(s));
assert.equal(ujMinta(String.raw`  [/util|(?-i:[uU]\p{Lu}))[aá]\p{L})/giu, '$1z '],`).length, 1, 'a valódi hibás sort nem veszi észre');
assert.equal(ujMinta(String.raw`  [/(?:és|is)(?=a)(?!b)(?<!c)(?<nev>d)/giu, ''],`).length, 0, 'jogos mintára jelez');
const gyoker = new URL('../', import.meta.url), rossz = [];
let db = 0;
for (const m of ['core', 'agents', 'functions', 'shared', 'website', 'telegram-worker', 'scripts']) {
  let lista = [];
  try { lista = readdirSync(new URL(m + '/', gyoker), { recursive: true }); } catch { continue; }
  for (const f of lista.map(String)) {
    if (!/\.m?js$/.test(f) || /node_modules|regi-node\.test/.test(f)) continue;
    db++;
    for (const s of ujMinta(readFileSync(new URL(m + '/' + f.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/'), gyoker), 'utf-8'))) rossz.push(`${m}/${f}: ${s.trim().slice(0, 90)}`);
  }
}
assert.ok(db > 100, 'alig talált fájlt: ' + db);
assert.deepEqual(rossz, [], 'a CI Node 22-je nem ismeri a mintán belüli (?i:) / (?-i:) kapcsolót');
console.log(`✅ regi-node.test: ${db} fájl, egyik sem használ a CI-ban ismeretlen mintát`);
