// A 2026-12-29-i VALÓDI hibás cikkek mondatai (Skydive-útmutató, címből írt Perplexity- és xAI-hírek)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hianyMondatok, hianyJelzes, cimbolIrt, hianyOr, MAX_HIANY } from './hiany-halmozas.js';
import { forrasHirJelzesek } from './forras-tema.js';
import { isBlocking, lessonFor, leckeNevHu } from './auto-check-codes.js';
import { cikkForrasai } from './iro-forras.js';

let pass = 0; const t = async (n, f) => { await f(); pass++; console.log('  ✓ ' + n); };
const SKYDIVE = `# How to Use OpenAI's Skydive on Your Mac, Step by Step

- **Your Mac's permissions.** The announcement does not describe the permission prompts, so we cannot tell you exactly what you will see.

The announcement does not describe what the icon looks like, so we cannot tell you its color, shape, or label.

Click the Skydive icon once. The announcement does not describe what screen or panel opens next, so we cannot tell you what you will see on that first screen.

The announcement does not list the keys for the shortcut.`;

await t('🔴 a régi Skydive-szöveg → MANY_UNKNOWNS, és ez elutasít', () => {
  assert.equal(hianyMondatok(SKYDIVE).length, 4);
  assert.match(hianyJelzes(SKYDIVE), /^MANY_UNKNOWNS: 4 /);
  assert.ok(isBlocking(hianyJelzes(SKYDIVE)));
  assert.ok(lessonFor('MANY_UNKNOWNS: x')); assert.equal(leckeNevHu('MANY_UNKNOWNS'), 'túl sok „nem közölték” mondat');
});
await t('🔴 az Ellenőrző jelzései között ott van, forrásszöveg nélkül is', () => {
  const j = forrasHirJelzesek({ article_markdown: SKYDIVE, _meta: { source_link: 'https://openai.com/index/meet-skydive' } }, '');
  assert.ok(j.some(x => x.startsWith('MANY_UNKNOWNS')), JSON.stringify(j));
});
await t('🟢 egy-két őszinte korlát, feltétel és termék-korlát nem hiba', () => {
  assert.equal(hianyJelzes('Google does not say when it reaches Europe. The company has not announced a date for phones.'), null);
  assert.deepEqual(hianyMondatok("If the page doesn't list your plan, ask your admin. The app doesn't include a Windows version. It doesn't say whether the text is true."), []);
});
await t('🔴 csak a címből írt hír → jelez; teljes forrásból, régi cikknél, útmutatónál csend', () => {
  for (const n of [19, 41, 57, 68]) assert.equal(cimbolIrt({ source_text_len: n }), true, String(n));
  assert.equal(cimbolIrt({ source_text_len: 3468 }), false);
  assert.equal(cimbolIrt({}), false); assert.equal(cimbolIrt({ type: 'guide', source_text_len: 40 }), false);
  const p = hianyOr([{ meta: { slug: 'a', source_text_len: 41 }, md: 'x' }, { meta: { slug: 'b', source_text_len: 5999 }, md: SKYDIVE }]);
  assert.deepEqual(p.map(x => x.code), ['CIMBOL_IRT_HIR', 'HIANY_HALMOZAS']);
});
await t('✂️ a levágott forrásról az író is tud', async () => {
  const f = async h => (await cikkForrasai([{ link: 'https://openai.com/x', content_full: 'word '.repeat(h) }], { letoltesBe: false })).reszek[0].vagva;
  assert.equal(await f(400), false); assert.equal(await f(6000), true);
});
await t('📝 az író utasítása nem biztat a hiány felsorolására, és a kimenet-őr be van kötve', () => {
  const iro = readFileSync(new URL('../agents/iro/agent.js', import.meta.url), 'utf8');
  assert.ok(!/or say it is not confirmed yet/.test(iro)); assert.ok(iro.includes('MISSING DETAILS')); assert.ok(/\]\?\.vagva/.test(iro));
  assert.ok(iro.includes(MAX_HIANY === 2 ? 'At most TWO' : '???'));
  assert.ok(readFileSync(new URL('./output-guard.js', import.meta.url), 'utf8').includes('hianyOr(cikkek)'));
});
console.log(`\n${pass} teszt rendben`);
