// 2027-01-01: a hétvégi útiterv-cikk Reelje 16:41-kor kiment a Facebookra, este a cikk lekerült → a friss poszt linkje 410.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { frissPoszt } from './friss-poszt.js';
import { dontes, sor } from './duplikacio-or.js';
import { kettosTerv } from './hir-kettos.js';
import { osszevonasiTerv } from './utmutato-osszevonas.js';

const A = JSON.parse(readFileSync(new URL('./duplikacio-or.adat.json', import.meta.url), 'utf-8'));
const REEL = '2027-01-01T16:41:13.868Z', MOST = '2027-01-01T20:48:00Z', KESOBB = '2027-01-20T05:00:00Z';   // a valódi időpontok
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

await t('friss a poszt 14 napig; poszt nélkül vagy hibás dátummal nem', () => {
  for (const k of ['reel_at', 'fb_reel_at', 'social_at']) assert.ok(frissPoszt({ [k]: REEL }, MOST), k);
  assert.ok(!frissPoszt({ reel_at: REEL }, KESOBB));
  for (const m of [{}, null, { reel_at: 'x' }, { reel_at: null }]) assert.ok(!frissPoszt(m, MOST));
});
await t('duplikáció-őr: a frissen kiposztolt útmutató marad, 14 nap után lekerülhet', async () => {
  const r = structuredClone(A.regiHetvege); r._meta.reel_at = REEL;
  const ask = async () => ({ text: JSON.stringify({ same: true, add: [] }) });
  const o = { uj: sor(A.ujHetvege.f, A.ujHetvege), regiek: Object.keys(A).filter(k => !/Hetvege/.test(k)).map(k => sor(A[k].f, A[k])).concat(sor(r.f, r)), ask };
  const d = await dontes({ ...o, most: MOST });
  assert.equal(d.regi?.slug, r._meta.slug, 'a próba nem a hétvégi cikket találta meg');
  assert.equal(d.tett, 'regiMarad');
  assert.equal((await dontes({ ...o, most: KESOBB })).tett, 'regiLe');
});
await t('kettős hír: a kiposztolt marad akkor is, ha a másik olvasottabb; ha mindkettő friss, egyik sem kerül le', () => {
  const h = (slug, o) => ({ f: slug, slug, cim: slug, eredeti: 'Introducing a very specific new feature', linkek: ['https://example.com/a'], pub: '2027-01-01', olv: 0, ...o });
  const p = kettosTerv([h('posztolt', { friss: true }), h('olvasott', { olv: 50 })]).terv;
  assert.deepEqual(p.map(x => [x.from.slug, x.to.slug]), [['olvasott', 'posztolt']]);
  assert.equal(kettosTerv([h('a', { friss: true }), h('b', { friss: true })]).terv.length, 0);
  assert.equal(kettosTerv([h('a'), h('b', { olv: 5 })]).terv.length, 1);
});
await t('heti útmutató-összevonás: a kiposztolt útmutató nem kerül le', () => {
  const g = (slug, o) => ({ slug, cim: 'Plan a weekend trip itinerary', torzs: 'plan weekend trip itinerary budget hotel museum', tool: '', olv: 0, ...o });
  assert.equal(osszevonasiTerv([g('a', { olv: 9 }), g('b')]).length, 1);
  assert.equal(osszevonasiTerv([g('a', { olv: 9 }), g('b', { friss: true })]).length, 0);
});
await t('bekötve: mindkét összevonó a cikk valódi adatából számolja, a kézi levétel figyelmeztet', () => {
  for (const f of ['hir-kettos.js', 'utmutato-osszevonas.js']) assert.match(readFileSync(new URL('./' + f, import.meta.url), 'utf-8'), /friss: frissPoszt\(m\)/, f);
  assert.match(readFileSync(new URL('./levetel.js', import.meta.url), 'utf-8'), /if \(frissPoszt\(j\._meta\)\) console\.warn/);
});
if (hiba) { console.log(`\n❌ friss-poszt.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ friss-poszt.test: mind rendben');
