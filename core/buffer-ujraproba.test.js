// core/buffer-ujraproba.test.js — ⏳ „could not be read from its URL” → várakozás + újrapróba, MINDEN küldőben (2026-12-18).
// Hálózat nélkül, valódi várakozás nélkül (ál-alvás).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { kuldUjraprobaval, MEDIA_NEM_OLVASHATO, UJRAPROBA_DB, UJRAPROBA_VARAS_MS } from './buffer-ujraproba.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// Szó szerint az éles naplókból: 12-17 (Videóvágó-Reel → TikTok), 10-29 (Databricks-kép).
const VIDEO_HIBA = 'InvalidInputError: Invalid post: Video could not be read from its URL.';
const KEP_HIBA = 'InvalidInputError: Invalid post: Image could not be read from its URL.';
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const sor = valaszok => { const v = [...valaszok]; const f = async () => { f.db++; return v.length > 1 ? v.shift() : v[0]; }; f.db = 0; return f; };
const ora = () => { const varasok = []; return { varasok, alvas: async ms => { varasok.push(ms); } }; };

await t('🔴 12-17 éles eset: elsőre nem olvasható a videó → vár 60 mp-et, másodszorra kimegy', async () => {
  const k = sor([{ error: VIDEO_HIBA }, { data: { id: 'p' } }]), o = ora();
  assert.deepEqual(await kuldUjraprobaval(k, { alvas: o.alvas, naplo: () => {} }), { data: { id: 'p' } });
  assert.equal(k.db, 2); assert.deepEqual(o.varasok, [UJRAPROBA_VARAS_MS]); assert.equal(UJRAPROBA_VARAS_MS, 60000);
});

await t('a képre is érvényes; tartós hibánál véges számú próba, és a hiba NEM tűnik el', async () => {
  const k = sor([{ error: KEP_HIBA }]), o = ora();
  assert.deepEqual(await kuldUjraprobaval(k, { alvas: o.alvas, naplo: () => {} }), { error: KEP_HIBA });
  assert.equal(k.db, 1 + UJRAPROBA_DB); assert.equal(o.varasok.length, UJRAPROBA_DB);
});

await t('siker vagy MÁS hiba (időtúllépés, keret) → egyetlen küldés, hogy semmi ne menjen ki kétszer', async () => {
  for (const v of [{ data: { id: 'p' } }, { error: 'HTTP 500' }, { error: 'LimitReachedError: daily limit' }, { error: 'The operation was aborted due to timeout' }]) {
    const k = sor([v]), o = ora();
    assert.deepEqual(await kuldUjraprobaval(k, { alvas: o.alvas, naplo: () => {} }), v);
    assert.equal(k.db, 1); assert.equal(o.varasok.length, 0);
  }
  assert.ok(!MEDIA_NEM_OLVASHATO.test('HTTP 500'));
});

await t('🔌 ŐR: minden Buffer-küldés a közös újrapróbán át megy (új küldő sem kerülheti meg)', () => {
  const fajlok = [];
  const jar = d => { for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = join(d, e.name);
    if (e.isDirectory()) jar(p); else if (/\.m?js$/.test(e.name) && !/\.test\.m?js$/.test(e.name)) fajlok.push(p);
  } };
  for (const d of ['core', 'agents', 'scripts']) if (existsSync(join(ROOT, d))) jar(join(ROOT, d));
  const kuldok = [], rosszak = [];
  for (const f of fajlok) {
    const nev = relative(ROOT, f).replace(/\\/g, '/');
    if (nev === 'core/buffer-api.js') continue;   // maga a hívás definíciója
    const kod = readFileSync(f, 'utf-8').replace(/^\s*(\/\/|\*).*$/gm, '');
    for (const m of kod.matchAll(/\bcreatePost\(/g)) {
      kuldok.push(nev);
      if (!/kuldUjraprobaval\(\(\) => (?:[\w.]+\.)?$/.test(kod.slice(0, m.index))) rosszak.push(nev);
    }
  }
  assert.deepEqual([...new Set(rosszak)], [], '🔴 újrapróba nélküli Buffer-küldés');
  for (const k of ['agents/social/buffer-poster.js', 'core/hirado-kuldes.js', 'core/pb-buffer.js']) assert.ok(kuldok.includes(k), 'az őr nem látja a küldőt: ' + k);
});

if (hiba) { console.log(`\n❌ buffer-ujraproba.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ buffer-ujraproba.test: mind rendben');
