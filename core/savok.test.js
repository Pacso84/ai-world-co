// core/savok.js + a SEO tömeges kör bekötése (2026-12-28). Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { savokban, egyenkent } from './savok.js';
import { cimEgyediKapu } from './seo-kapuk.js';

let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const var_ = ms => new Promise(r => setTimeout(r, ms));
console.log('\n🧪 savok');

await t('minden elem pontosan egyszer, legfeljebb 3 egyszerre, és tényleg párhuzamosan', async () => {
  let fut = 0, csucs = 0; const volt = [];
  const m = await savokban([...Array(10).keys()], 3, async x => { csucs = Math.max(csucs, ++fut); await var_(5); fut--; volt.push(x); });
  assert.equal(m, 0); assert.equal(csucs, 3); assert.deepEqual(volt.sort((a, b) => a - b), [...Array(10).keys()]);
});
await t('időkeret: letelte után nem indul új, a maradékot visszaadja; a futók befejeződnek', async () => {
  let kesz = 0, ido = 0;
  const m = await savokban([...Array(9).keys()], 3, async () => { await var_(3); ido++; kesz++; }, { mehet: () => ido < 1 });
  assert.equal(kesz + m, 9); assert.ok(kesz >= 3 && kesz <= 5, String(kesz));
});
await t('egy elem hibája nem viszi magával a többit; üres lista rendben', async () => {
  const h = []; let kesz = 0;
  await savokban([1, 2, 3, 4], 2, async x => { if (x === 2) throw new Error('x'); kesz++; }, { hiba: (e, x) => h.push(x) });
  assert.equal(kesz, 3); assert.deepEqual(h, [2]); assert.equal(await savokban([], 3, async () => {}), 0);
});
await t('egyenkent: a Google-kérések sosem futnak egyszerre, hiba után is mennek tovább', async () => {
  let fut = 0, csucs = 0;
  const f = egyenkent(async x => { csucs = Math.max(csucs, ++fut); await var_(3); fut--; if (x === 1) throw new Error('x'); return x; });
  const r = await Promise.allSettled([0, 1, 2].map(f));
  assert.equal(csucs, 1); assert.deepEqual(r.map(x => x.status), ['fulfilled', 'rejected', 'fulfilled']);
});
await t('🔌 a SEO-agent: 3 sáv, sorban menő javaslat, és mentés előtt újra nézi, hogy a cím szabad-e', async () => {
  const a = readFileSync(new URL('../agents/seo/agent.js', import.meta.url), 'utf-8');
  assert.match(a, /savokban\(lista, SAV_DB,/); assert.match(a, /const javaslat = egyenkent\(/);
  const ellen = a.indexOf('cimEgyediKapu(r.v.seo_title, foglaltCimek('), ment = a.indexOf('else ir(c, seo);');
  assert.ok(ellen > 0 && ellen < ment, 'két sáv ugyanazt a címet adhatná két cikknek');
  assert.equal(cimEgyediKapu('Summarize a PDF With Grok', ['Summarize a PDF with Grok']).length, 1);
});
if (hiba) { console.log(`\n❌ savok: ${hiba} hiba`); process.exit(1); }
console.log('✅ savok: minden eset zöld');
