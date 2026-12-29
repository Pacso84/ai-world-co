// A 2026-12-29-i VALÓDI esetek: a hibás élő cikkek nyitómondata + a hivatalos „Availability” sorok
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csomagHianyJelzes, korlatozottReszek } from './csomag-hiany.js';
import { forrasHirJelzesek } from './forras-tema.js';
import { isBlocking, lessonFor, leckeNevHu } from './auto-check-codes.js';

let pass = 0; const t = (n, f) => { f(); pass++; console.log('  ✓ ' + n); };
const SLIDES_FORRAS = 'Availability Business: Business Standard and Plus Enterprise: Enterprise Standard and Plus Consumer: Google AI Pro and Ultra Education Add-ons: Google AI Pro for Education Resources Google Slides Help';
const CLASSROOM_FORRAS = 'Availability Education: Education Fundamentals, Standard, and Plus Resources News from Google';
const MEET_FORRAS = 'Availability Available to all Google Workspace customers Resources Google Meet Help: Record a video meeting';
const SLIDES_REGI = 'Google says Gemini in Google Slides can now change several slides, or an entire deck, from a single prompt in the side panel. Every change can be undone, and the feature launches in English only.';

t('🔴 korlátozott funkció, a cikk hallgat róla → PLAN_NOT_NAMED, elutasít', () => {
  const j = csomagHianyJelzes(SLIDES_REGI, SLIDES_FORRAS);
  assert.match(j, /^PLAN_NOT_NAMED: .*Business Standard and Plus/); assert.ok(isBlocking(j));
  assert.ok(csomagHianyJelzes('Teachers can see common themes.', CLASSROOM_FORRAS));
  assert.ok(lessonFor('PLAN_NOT_NAMED: x')); assert.equal(leckeNevHu('PLAN_NOT_NAMED'), 'a cikk nem írja le, melyik csomag kell hozzá');
});
t('🔴 az Ellenőrző forrás-jelzései között is ott van', () => {
  const j = forrasHirJelzesek({ article_markdown: SLIDES_REGI, _meta: { source_link: 'https://workspaceupdates.googleblog.com/x' } }, SLIDES_FORRAS);
  assert.ok(j.some(x => x.startsWith('PLAN_NOT_NAMED')), JSON.stringify(j));
});
t('🟢 csomagnév vagy általános csomag-szó elég', () => {
  assert.equal(csomagHianyJelzes('It is available with Business Standard and Plus.', SLIDES_FORRAS), null);
  assert.equal(csomagHianyJelzes('Your plan must include Gemini.', SLIDES_FORRAS), null);
});
t('🟢 mindenkinek jár / nincs forrás / az „availability” szó a folyó szövegben → csend', () => {
  assert.deepEqual(korlatozottReszek(MEET_FORRAS), []);
  assert.equal(csomagHianyJelzes(SLIDES_REGI, ''), null);
  assert.equal(csomagHianyJelzes(SLIDES_REGI, 'Availability is also subject to regional and age restrictions.'), null);
});
t('📝 az író promptja kéri a csomagot és a „csak weben” korlátot', () => {
  assert.match(readFileSync(new URL('../agents/iro/agent.js', import.meta.url), 'utf8'), /WHO CAN USE IT \(2026-12-29\)[\s\S]{0,400}web only/);
});
console.log(`\n✅ csomag-hiany: ${pass} teszt`);
