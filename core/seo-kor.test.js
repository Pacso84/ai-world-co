// TESZT — SEO-író v3 teljes köre (core/seo-kor.js). Ingyenes: az AI és a Google hamis válaszokkal, a cikkek valódiak.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seoKor, magValasz, jeloltPrompt, jeloltValasz, biroValasz, celKapu, felvaltva, magokIs } from './seo-kor.js';
import { seoKapuk } from './seo-kapuk.js';
import { seoBemenet } from './seo-iro.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), D = join(ROOT, 'content', 'articles');
const cikk = slug => { for (const f of readdirSync(D)) if (f.endsWith('.json')) { const a = JSON.parse(readFileSync(join(D, f), 'utf-8')); if (a._meta?.slug === slug) return a.article_markdown; } throw new Error('nincs ' + slug); };
let pass = 0, bukott = 0;
const t = async (nev, fn) => { try { await fn(); pass++; console.log('  ✅ ' + nev); } catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).slice(0, 300)); } };

const MD = readFileSync(join(ROOT, 'core', 'fixtures', 'meet-cikk-2026-12-29.md'), 'utf-8');   // rögzített másolat (12-30: az élő cikket a robot átírta)
const b = seoBemenet(MD);
const LEIRAS = 'Google Meet saves recordings, transcripts and notes in the meeting organizer\'s Google Drive. Check the Meet Recordings folder first, then the calendar event.';
const google = { talalat: ['where to find google meet recordings', 'google meet recordings location', 'google meet recordings folder'].map((kifejezes, hely) => ({ kifejezes, hely, mag: 'google meet recordings' })) };
const V = (titles, x = {}) => JSON.stringify({ target_search: 'where to find google meet recordings', titles, meta_description: LEIRAS, keywords: ['k'], ...x });
const futtat = async (valaszok, opt = {}) => {
  const kerdesek = [], magok = [];
  const r = await seoKor({ b, cikkMd: MD, regiLeiras: 'x', kerdez: async p => { kerdesek.push(p); return { text: valaszok.shift(), costUsd: 0.001 }; }, javaslat: async m => { magok.push(...m); return google; }, ...opt });
  return { r, kerdesek, magok };
};
const MAG = '{"searches":["google meet recordings","find meet transcript","best google meet recorder","meet"]}';

console.log('🧪 SEO-író v3\n');
await t('A HIBA (12-27): a Google-mag az AI kulcsszavaiból jön, nem a cikkcím első 4 szavából', async () => {
  const { magok, r } = await futtat([MAG, V(['Where to Find Google Meet Recordings']), '{"best":1,"description_ok":true,"problems":[]}']);
  assert.deepEqual(magok, ['google meet recordings', 'find meet transcript'], 'tiltott („best”) és egyszavas mag kimarad');
  assert.equal(r.ok, true); assert.equal(r.v.seo_title, 'Where to Find Google Meet Recordings');
  assert.equal(r.v.cel, 'where to find google meet recordings'); assert.ok(Math.abs(r.koltseg - 0.003) < 1e-9);
});
await t('a mag maga is keresés, ha a Google legalább 3 folytatást ad rá; a magok felváltva jönnek', () => {
  assert.equal(magokIs(google.talalat)[0].kifejezes, 'google meet recordings');
  assert.equal(magokIs(google.talalat.slice(0, 1)).length, 1);
  assert.deepEqual(felvaltva([{ mag: 'a', kifejezes: '1' }, { mag: 'a', kifejezes: '2' }, { mag: 'b', kifejezes: '3' }]).map(x => x.kifejezes), ['1', '3', '2']);
});
await t('a bíró visszadobja → a gondja visszamegy, a második kör jó címe nyer', async () => {
  const { r, kerdesek } = await futtat([MAG, V(['Where to Find Google Meet Recordings']), '{"best":0,"problems":["bad grammar"]}', V(['How to Find Google Meet Recordings in Drive']), '{"best":1}']);
  assert.match(kerdesek[3], /SZERKESZTO: bad grammar/); assert.equal(r.v.seo_title, 'How to Find Google Meet Recordings in Drive');
});
await t('kétszer visszadobva → ok=false (a lapon a cikk saját címe marad)', async () => {
  const { r } = await futtat([MAG, V(['Where to Find Google Meet Recordings']), '{"best":0}', V(['Where to Find Google Meet Recordings']), '{"best":0}']);
  assert.equal(r.ok, false); assert.match(r.hibak[0], /^SZERKESZTO/);
});
await t('érvénytelen bírálat sem engedi ki ellenőrizetlenül; válasz nélkül ok=null', async () => {
  assert.equal((await futtat([MAG, V(['Where to Find Google Meet Recordings']), 'sorry', V(['Where to Find Google Meet Recordings']), '{"best":9}'])).r.ok, false);
  assert.equal((await futtat([MAG, '', ''])).r.ok, null);
});
await t('a most élő keresőcím is versenyez az újakkal', async () => {
  const { r } = await futtat([MAG, V(['Where to Find Google Meet Recordings']), '{"best":2}'], { b: { ...b, cim: 'x' }, regiCim: b.cim, elozoCim: 'Find Google Meet Recordings and Transcripts' });
  assert.equal(r.v.seo_title, 'Find Google Meet Recordings and Transcripts');
  const a = readFileSync(join(ROOT, 'agents', 'seo', 'agent.js'), 'utf-8');
  assert.match(a, /!r\.ok && regiSeo\.v === 2 && regiSeo\.eles\) ir\(c, \{ \.\.\.regiSeo, iro: IRO_VERZIO \}\)/, 'bukott újraírás nem veheti le az élő címet');
});
await t('heti Bing-kör: a Bing-keresések elöl, a cikk saját címe nem versenyez', async () => {
  const { kerdesek } = await futtat([MAG, V(['Where to Find Google Meet Recordings']), '{"best":1}'], { elsoKeresesek: ['meet recordings - google drive'], sajatCim: false });
  assert.match(kerdesek[1], /REAL SEARCHES[^\n]*\n- meet recordings - google drive\n/);
  assert.match(kerdesek[2], /TITLES\n1\. Where to Find Google Meet Recordings\nDESCRIPTION/);
});
await t('a megadott listán kívüli „keresés” nem számít valódinak', () => {
  assert.equal(jeloltValasz(V(['A title here']), ['valami mas']).cel, '');
  assert.equal(jeloltValasz('{"titles":[]}'), null); assert.equal(biroValasz('{"best":4}', 3), null); assert.deepEqual(magValasz('nem json'), []);
});
await t('celKapu: ragozás-tűrő, de a hiányzó fő szót jelzi', () => {
  assert.deepEqual(celKapu('How to Summarize a PDF with Grok', 'can grok summarize pdf'), []);
  assert.deepEqual(celKapu('Reusable Video Prompt Templates', 'video prompt template free'), []);
  assert.match(celKapu('Make a Restaurant App', 'design a restaurant menu')[0], /design, menu/);
});
await t('új kapuk: „Learn how” leírás, „Official Guide” cím; a heti „AI News” cím viszont átmegy', () => {
  const kod = o => seoKapuk({ cim: 'Where to Find Google Meet Recordings', leiras: LEIRAS, cikkMd: MD, ...o }).map(h => h.split(':')[0]);
  assert.deepEqual(kod({}), []);
  assert.deepEqual(kod({ leiras: 'Learn how to find ' + LEIRAS.slice(0, 135) }), ['LEIRAS_NYITO']);
  assert.ok(kod({ cim: 'Google Meet Recordings: Official Guide' }).includes('HIVATALOS'));
  const heti = cikk('this-week-in-ai-the-5-stories-that-matter-december-27-2026');
  assert.deepEqual(seoKapuk({ cim: 'This Week in AI News: TVs, OpenAI and Your Prompts', leiras: LEIRAS, cikkMd: heti }), []);
});
await t('a prompt a szabályokat és a határokat viszi', () => {
  const p = jeloltPrompt(b, { keresesek: ['x y'], hibak: ['CIM_HOSSZ: 64'] });
  for (const r of [/25-60 characters/, /120-158/, /no prices/, /no comparisons/, /only facts stated in the article/, /American English/, /never write "official"/, /- x y/, /CIM_HOSSZ: 64/]) assert.match(p, r);
  assert.doesNotMatch(jeloltPrompt(b), /REAL SEARCHES/);
});
console.log(`\n${bukott ? '❌' : '✅'} ${pass} rendben, ${bukott} bukott`);
if (bukott) process.exit(1);
