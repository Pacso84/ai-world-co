// 🇭🇺 A 2026-12-31-i átnézés valódi hibái. Ingyenes.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { huAllandoJavit } from './hu-allando-hibak.js';
const j = s => huAllandoJavit(s).text;
assert.equal(j('elrejthetsz jogosítványtáblát, képernyőt'), 'elrejthetsz rendszámtáblát, képernyőt');
assert.equal(j('## Jogosítványtábla, képernyő'), '## Rendszámtábla, képernyő');
assert.equal(j('kerülhetnek, az tárgyak pedig'), 'kerülhetnek, a tárgyak pedig');
assert.equal(j('emlékeztetőket, mint a „itt tarts szünetet”'), 'emlékeztetőket, mint az „itt tarts szünetet”');
assert.equal(j('A ElevenLabs Voice Design v4 bemutatása, a AI kihagyott, a **Android**'), 'Az ElevenLabs Voice Design v4 bemutatása, az AI kihagyott, az **Android**');
assert.equal(j('Az ElevenLabs, a Google és a AIR'), 'Az ElevenLabs, a Google és az AIR');
assert.equal(j('reklám- és film\u00ADsablonokról'), 'reklám- és filmsablonokról');
assert.equal(j('A referencia-képeidet és Referencia-kép, referencia képekből'), 'A referenciaképeidet és Referenciakép, referenciaképekből');
assert.equal(j('benne a brief-fel, a végleges'), 'benne a brieffel, a végleges');
assert.equal(j('Példa: Adj az uploaded fájlnak egy egyértelmű nevet'), 'Példa: Adj a feltöltött fájlnak egy egyértelmű nevet');
assert.equal(j('A útmutató végére a **Eszközök** szekció, a „ugyanazon” szó és a üres lap'), 'Az útmutató végére az **Eszközök** szekció, az „ugyanazon” szó és az üres lap');
assert.equal(j('a „Allow” gomb és a UI, a USB'), 'az „Allow” gomb és a UI, a USB');
assert.equal(j('Válaszd az „Megnyitás új lapon” lehetőséget, itt az **Fájlok hozzáadása** kell'), 'Válaszd a „Megnyitás új lapon” lehetőséget, itt a **Fájlok hozzáadása** kell');
assert.equal(j('egy videóban szereplőetlen rossz dátum'), 'egy videóban szereplő egyetlen rossz dátum');
assert.equal(j('egy rövid videó lépésről lépésre végigvezetheted őket a folyamaton'), 'egy rövid videó lépésről lépésre végigvezetheti őket a folyamaton');
assert.equal(j('Kérdőjelezd meg erősen.”* Küld el. Nézd meg'), 'Kérdőjelezd meg erősen.”* Küldd el. Nézd meg');
assert.equal(j('leírásodat a szövegdobozba, és küld el. Az AI ekkor'), 'leírásodat a szövegdobozba, és küldd el. Az AI ekkor');
assert.equal(j('78 000 dollár-t keresek. 78 000 dollár-ről 88 000 dollár-re szeretnék'), '78 000 dollárt keresek. 78 000 dollárról 88 000 dollárra szeretnék');
assert.equal(j('egy mesterséges intelligens asszisztenssel'), 'egy MI-asszisztenssel');
assert.equal(j('a levelet a program küld el neki'), 'a levelet a program küld el neki');
for (const jo of ['egy videóval végigvezetheted őket', 'időtlen, erőtlen, egyetlen', 'legyen az „Cheers” vagy más', 'az „MI-asszisztens” szó', 'az **Xbox** gomb', 'a kérések 48%-a erre vonatkozott', 'a OneDrive és a **Use** gomb', 'az A opció, az A és B', 'az történt, hogy', 'az a tárgy', 'mutasd meg a jogosítványodat', 'a „tedd ezt” kérés', 'a „use” szó'])
  assert.equal(j(jo), jo, 'jogos szöveg: ' + jo);
assert.match(readFileSync(new URL('../agents/translator/agent.js', import.meta.url), 'utf-8').replace(/^\s*\/\/.*$/gm, ''), /huAllandoJavit\(/, 'nincs bekötve a fordítóba');
const dir = new URL('../content/translations/', import.meta.url), rossz = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const { hu } = JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), 'utf-8'));
  if (typeof hu === 'string' && huAllandoJavit(hu).db) rossz.push(f);
}
assert.deepEqual(rossz, [], 'élő magyar szövegben állandó hiba');
console.log('✅ hu-allando-hibak.test: mind rendben');
