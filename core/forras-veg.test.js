// A két VALÓDI eset: a korlát az oldal legalján állt, a vágás levitte (Gemini Live, Siri AI — 12-31)
import assert from 'node:assert/strict';
import { vagasVeggel, VEG_CIMKE } from './forras-veg.js';
import { forrasSzoveg } from './friss-tenyellenorzes.js';
import { cikkForrasai } from './iro-forras.js';

const toltelek = 'Gemini keeps working on the list while you talk about something else. '.repeat(400);
const GEMINI = toltelek + 'Posted in: 1 Excludes the U.K. and EEA at this time. 2 Google Pay capabilities only available in the U.S. Read more from Josh Woodward Related stories AI';
const SIRI = toltelek + 'Siri AI is currently unavailable in the EU in iOS, iPadOS, watchOS, and tvOS. Apple is working with the EU. Siri AI is available in beta in iOS 27.3.';

for (const [sz, kell] of [[GEMINI, 'Excludes the U.K. and EEA'], [SIRI, 'unavailable in the EU in iOS']]) {
  assert.ok(!sz.slice(0, 9000).includes(kell), 'a régi vágásban nem volt benne');
  const v = vagasVeggel(sz, 9000);
  assert.ok(v.includes(kell) && v.length <= 9000, kell);
  assert.ok(vagasVeggel(vagasVeggel(sz, 12000), 9000).includes(kell), 'a második vágást is túléli');
  assert.ok(forrasSzoveg(`<p>${sz}</p>`, 9000).includes(kell), 'a közös szövegkinyerőbe nincs bekötve');
}
// nincs mit hozni / nem kell vágni → pontosan a régi viselkedés
assert.equal(vagasVeggel(toltelek, 9000), toltelek.slice(0, 9000));
assert.equal(vagasVeggel('Rövid. Not available in the EU.', 9000), 'Rövid. Not available in the EU.');
assert.equal(vagasVeggel(null, 100), '');
// a leghosszabb korlátlista sem szorítja ki a cikket
const sok = vagasVeggel(toltelek + 'It is not available in France on older phones. '.repeat(1) + Array.from({ length: 200 }, (_, i) => `Feature ${i} is not available in region ${i}.`).join(' '), 9000);
assert.ok(sok.length <= 9000 && sok.indexOf(VEG_CIMKE) >= 9000 * 0.84);

// az író kerete (összevont hír, forrásonként kisebb darab) is megtartja
const r = await cikkForrasai([1, 2, 3].map(i => ({ title: 't', link: 'https://blog.google/x' + i })), {
  letolto: async url => ({ ok: true, url, status: 200, via: 'html', text: vagasVeggel(GEMINI, 12000), hiba: null }), opciok: {} });
assert.ok(r.reszek.every(x => x.text.includes('Excludes the U.K. and EEA')), 'az író hírenkénti vágása elvitte');
console.log('✅ forras-veg.test: minden átment');
