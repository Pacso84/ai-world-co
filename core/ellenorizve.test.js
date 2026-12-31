// „✓ Ellenőrizve” sor (2026-12-31) — csak igaz állítás jelenhet meg, és mindkét cikksablonban ott van.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ellenorizveNap, ellenorizveSor, hianyzoJeloles, ellenorizveNyelvHiba, SZERKESZTO } from './ellenorizve.js';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let ok = 0, bukott = 0;
const t = (n, f) => { try { f(); ok++; console.log('  ✅ ' + n); } catch (e) { bukott++; console.log('  ❌ ' + n + '\n     ' + String(e.message).slice(0, 300)); } };
const d = x => x;

t('csak a kézi ellenőrzés számít, a gépi kapu nem', () => {
  assert.equal(ellenorizveNap({ published_at: '2026-12-01T10:00:00Z', fact_verified_at: '2026-12-02T10:00:00Z', ai_review: { overall_score: 9 } }), null);
  assert.equal(ellenorizveNap({ published_at: '2026-12-01T10:00:00Z', ellenorizve_at: '2026-12-30' }), '2026-12-30');
  for (const rossz of [undefined, null, {}, { ellenorizve_at: 'holnap' }]) assert.equal(ellenorizveNap(rossz), null);
});
t('ha a szöveg az ellenőrzés után változott, vagy gyanú van rajta, a sor eltűnik', () => {
  for (const m of ['howto_upgraded_at', 'fresh_updated_at', 'elakadas_at', 'fact_checked_at', 'published_at'])
    assert.equal(ellenorizveNap({ ellenorizve_at: '2026-12-30', [m]: '2026-12-31T05:00:00Z' }), null, m);
  assert.equal(ellenorizveNap({ ellenorizve_at: '2026-12-30', fact_checked_at: '2026-12-30T19:03:22Z' }), '2026-12-30', 'aznapi javítás maradhat');
  assert.equal(ellenorizveNap({ ellenorizve_at: '2026-12-30', fact_check_flag: true }), null);
});
t('a sor három nyelven kész, a szerkesztő nevével, és nem állít emberi átolvasást', () => {
  for (const [ny, rx] of [['en', /Checked against official sources/], ['hu', /Ellenőrizve a hivatalos forrás alapján/], ['es', /Comprobado con fuentes oficiales/]]) {
    const s = ellenorizveSor('2026-12-30', ny, d);
    assert.match(s, rx); assert.ok(s.includes(SZERKESZTO));
    assert.doesNotMatch(s, /(checked|reviewed|written) by|human|ellenőrizte|írta|emberi|revisado por|humano|álnév|pen name/i);
  }
  assert.equal(ellenorizveSor(null, 'en', d), '');
});
t('mindkét cikksablon kiteszi, és az MI-jelölés fölötte-mellette marad', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8').replace(/\r\n/g, '\n');
  for (const k of ['aiLabelNews', 'aiLabelGuide']) assert.ok(b.includes("${ellenorizveSor(a.ellenorizve, LANG, formatDate)}\n      ${aiLabelHtml('" + k + "')}"), k);
});
t('🔑 az élő cikkek: van jelölt, érvényes dátummal', () => {
  const D = join(ROOT, 'content', 'articles'); let n = 0; const rossz = [];
  for (const f of readdirSync(D).filter(x => x.startsWith('ARTICLE_'))) {
    const m = JSON.parse(readFileSync(join(D, f), 'utf-8'))._meta || {};
    if (hianyzoJeloles(m)) rossz.push('jelölés nélkül: ' + m.slug);
    if (!m.ellenorizve_at) continue;
    n++;
    if (!/^\d{4}-\d\d-\d\d$/.test(m.ellenorizve_at)) rossz.push(m.slug);
  }
  assert.ok(n >= 100, 'jelölt: ' + n); assert.deepEqual(rossz, []);
});
t('a forrás szerint átírt, de jelöletlen cikk kiderül', () => {
  const m = { manual_fix_note: '2026-12-30: az útmutató a gyártó hivatalos súgója szerint újraírva és ellenőrizve (en/hu/es)' };
  assert.equal(hianyzoJeloles(m), true);
  assert.equal(hianyzoJeloles({ ...m, ellenorizve_at: '2026-12-30' }), false);
  assert.equal(hianyzoJeloles({ manual_fix_note: '2026-12-31: kopott nyitás ki (en/hu/es)' }), false, 'egy mondat javítása nem teljes átnézés');
});
t('a kimenet-őr jelzi, ha a magyar lapon angolul áll a sor (12-31-i valódi hiba)', () => {
  const en = ellenorizveSor('2026-12-30', 'en', d), hu = ellenorizveSor('2026-12-30', 'hu', d);
  assert.equal(ellenorizveNyelvHiba([{ f: 'hu/article/a.html', h: en }]).code, 'ELLENORIZVE_NYELV');
  assert.equal(ellenorizveNyelvHiba([{ f: 'hu/article/a.html', h: hu }, { f: 'article/a.html', h: en }, { f: 'es/x.html', h: '' }]), null);
});
console.log(`\n${bukott ? '❌' : '✅'} ${ok} sikeres, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
