// A nyilvántartás minden kódja mögött ÉLŐ őr és teszt áll, és szabály nélkül kézzel sem lehet cikket javítani (2026-12-31).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { HIBA_SZABALYOK, hianyzoSzabaly } from './hiba-szabalyok.js';
import { tervez } from './kezi-javitas.js';

const olvas = p => readFileSync(new URL('../' + p, import.meta.url), 'utf-8');
for (const [k, s] of Object.entries(HIBA_SZABALYOK)) for (const mi of ['or', 'teszt']) {
  assert.ok(s.mi && olvas(s[mi][0]).includes(s[mi][1]), `${k}: a(z) ${mi} nem él (${s[mi].join(' → ')})`);
}
assert.equal(hianyzoSzabaly({ slug: 'a' }).length, 1, 'kód nélkül nem enged');
assert.equal(hianyzoSzabaly({ slug: 'a', hibak: ['NINCS_ILYEN'] }).length, 1, 'szabály nélküli hibatípust nem enged');
assert.deepEqual(hianyzoSzabaly({ slug: 'a', hibak: ['WORD_PAIR'] }), []);

const d = mkdtempSync(join(tmpdir(), 'kezi-'));
try {
  for (const m of ['articles', 'translations']) mkdirSync(join(d, m));
  writeFileSync(join(d, 'articles', 'A.json'), JSON.stringify({ article_markdown: 'egy kettő kettő', _meta: { slug: 'a' } }));
  writeFileSync(join(d, 'translations', 'A.json'), JSON.stringify({ hu: 'három', es: 'x' }));
  const o = { tartalom: d };
  assert.equal(tervez([{ slug: 'a', note: 'n', seo: 'rendben', hibak: ['WORD_PAIR'], en: [['kettő', 'x']] }], o).hibak.length, 1, 'kétszer szereplő szöveg');
  assert.equal(tervez([{ slug: 'a', note: 'n', seo: 'rendben', en: [['egy', 'x']] }], o).hibak.length, 1, 'nincs szabály');
  assert.match(tervez([{ slug: 'a', note: 'n', hibak: ['WORD_PAIR'], en: [['egy', '1']] }], o).hibak.join(), /hiányzik a seo/, 'a keresőleírás átnézése kötelező');
  // apro (2027-01-02): egy sor törlése nem frissítés — dátum és note nem íródik; hosszabbítani nem lehet vele
  const ap = tervez([{ slug: 'a', apro: true, hibak: ['PREP_TIME'], en: [['egy', '1']] }], o);
  assert.deepEqual(ap.hibak, []); assert.ok(ap.irando.length && !/fact_checked_at|manual_fix_note/.test(ap.irando[0][1]));
  // 2027-01-02: a hiányzó magyar fordítás helyére üres szöveg került
  writeFileSync(join(d, 'translations', 'A.json'), JSON.stringify({ es: 'x' }));
  assert.ok(!tervez([{ slug: 'a', apro: true, hibak: ['PREP_TIME'], en: [['egy', '1']], hu: [], es: [['x', '']] }], o).irando.some(i => /"hu"/.test(i[1])), 'üres fordítást nem írhat');
  writeFileSync(join(d, 'translations', 'A.json'), JSON.stringify({ hu: 'három', es: 'x' }));
  assert.match(tervez([{ slug: 'a', apro: true, hibak: ['PREP_TIME'], en: [['egy', 'hosszabb']] }], o).hibak.join(), /csak rövidíthet/);
  const j = tervez([{ slug: 'a', note: 'n', seo: 'rendben', hibak: ['WORD_PAIR'], en: [['egy', '1']], hu: [['három', '3']] }], o);
  assert.deepEqual([j.hibak.length, j.irando.length], [0, 2]);
  const m = JSON.parse(j.irando[0][1]);
  assert.ok(m.article_markdown === '1 kettő kettő' && m._meta.manual_fix_note && m._meta.fact_checked_at && m._meta.javitott_hibak[0] === 'WORD_PAIR');
} finally { rmSync(d, { recursive: true, force: true }); }

// 2027-01-01-től minden kézzel javított cikk megnevezi a szabályát (megkerülni sem lehet a javítóeszközt)
const A = new URL('../content/articles/', import.meta.url), rossz = [];
for (const f of readdirSync(A).filter(f => f.endsWith('.json'))) {
  const m = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8'))._meta || {};
  const nap = String(m.manual_fix_note || '').slice(0, 10);
  if (m.javitott_hibak || (/^\d{4}-/.test(nap) && nap >= '2027-01-01')) rossz.push(...hianyzoSzabaly({ slug: m.slug, hibak: m.javitott_hibak }));
}
assert.deepEqual(rossz, [], 'kézi javítás szabály nélkül');
console.log('✅ hiba-szabalyok.test: minden átment');
