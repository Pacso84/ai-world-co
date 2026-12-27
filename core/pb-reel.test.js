// core/pb-reel.test.js — 🧩 Promptépítő-reklám Reel 2–3 naponta (2026-12-03). Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { pbReelKell, pbCel, pbKartyak, pbKepUtak, pbTemak, pbCaption, PB_CELOK, PB_SLUG, PB_UT, PB_SZUNET_NAP } from './pb-reel.js';
import { pbAllapot } from './reel-post.js';
import { ESZKOZ_UTAK } from './ingyenes-eszkozok.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const olvas = p => readFileSync(join(ROOT, ...p.split('/')), 'utf-8').replace(/\r\n/g, '\n');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

const H = Date.parse('2026-12-07T08:30:00Z');   // hétfő
const ora = 3600000, nap = 24 * ora;

t('első alkalommal (nincs előző) mehet', () => assert.equal(pbReelKell({ be: true, now: H }).kell, true));
t('vasárnap SOSEM (a csomag-reklám napja)', () => assert.equal(pbReelKell({ be: true, now: Date.parse('2026-12-06T08:30:00Z') }).kell, false));
t('ha ma már ment csomag-reklám, nem', () => assert.equal(pbReelKell({ be: true, now: H, packsUtolso: '2026-12-07T01:00:00Z' }).kell, false));
t('ma már ment → nem', () => assert.equal(pbReelKell({ be: true, now: H, utolso: '2026-12-07T00:10:00Z' }).kell, false));
t('2,5 napos szünet: 2 nap után még nem, 2,6 után igen', () => {
  assert.equal(PB_SZUNET_NAP, 2.5);
  assert.equal(pbReelKell({ be: true, now: H, utolso: new Date(H - 2 * nap).toISOString() }).kell, false);
  assert.equal(pbReelKell({ be: true, now: H, utolso: new Date(H - 2.6 * nap).toISOString() }).kell, true);
});
t('olvashatatlan időbélyeg nem némít el', () => assert.equal(pbReelKell({ be: true, now: H, utolso: 'xx-yy-zzT' }).kell, true));
t('kikapcsolva soha', () => assert.equal(pbReelKell({ now: H, be: false }).kell, false));

t('napi 3 futással 2 hét alatt 4–7 reklám, vasárnap egy sem (szimuláció)', () => {
  let utolso = '', db = 0;
  for (let h = 0; h < 14 * 24; h += 8) {
    const now = Date.parse('2026-12-07T00:05:00Z') + h * ora;
    if (pbReelKell({ be: true, now, utolso }).kell) {
      assert.notEqual(new Date(now).getUTCDay(), 0, 'vasárnapra esett');
      utolso = new Date(now).toISOString(); db++;
    }
  }
  assert.ok(db >= 4 && db <= 7, 'db=' + db);
});

t('a cél körbejár a 6 célon, egymás után sosem ugyanaz', () => {
  assert.equal(PB_CELOK.length, 6);
  const ids = [0, 1, 2, 3, 4, 5, 6].map(n => pbCel(n).id);
  assert.equal(new Set(ids.slice(0, 6)).size, 6);
  assert.equal(ids[6], ids[0]);
  assert.equal(pbCel(-1).id, pbCel(5).id);
  assert.equal(pbCel('x').id, pbCel(0).id);
});

t('táblák: 4 db (12-27: rövidebb videó), nyitó a soros cél, záró a /prompt-builder címmel, a témák száma egyezik', () => {
  for (let n = 0; n < 6; n++) {
    const { cards, cel } = pbKartyak(n);
    assert.equal(cards.length, 4);
    assert.equal(cel, pbCel(n).id);
    assert.equal(cards[0].mond, pbCel(n).mond);
    assert.match(cards.at(-1).nagy, /\/prompt-builder$/);
    assert.equal(pbTemak(n).length, cards.length);
    for (const c of cards) assert.ok(c.nagy && c.kicsi && c.mond, 'üres mező');
  }
});

t('ÁR SEHOL (se $, se dollar, se USD, se price) — táblán és leírásban', () => {
  for (let n = 0; n < 6; n++) {
    const s = JSON.stringify(pbKartyak(n).cards) + pbCaption({ n });
    assert.ok(!/\$|\bdollars?\b|\bUSD\b|\bprice|\bcost/i.test(s), 'ár-jellegű szó: ' + n);
  }
});

t('leírás: link a Promptépítőre, MI-jelölés, nem kér lájkot/megosztást', () => {
  assert.equal(PB_UT, '/' + ESZKOZ_UTAK.pb);
  assert.equal(PB_SLUG, ESZKOZ_UTAK.pb);
  const c = pbCaption({ n: 2 });
  assert.ok(c.includes('https://aiworldhq.com/prompt-builder'));
  assert.match(c, /Written by AI/);
  assert.ok(!/\b(like|share|follow|comment)\b/i.test(c.replace(/aiworldhq\.com\/prompt-builder/, '')), 'lájk/megosztás-kérés');
});

t('pbAllapot: hiányzó / hibás fájl → üres; jó fájl → last + n', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'pbr-'));
  try {
    assert.deepEqual(pbAllapot(tmp, join, readFileSync), { utolso: '', n: 0 });
    mkdirSync(join(tmp, 'memory'));
    writeFileSync(join(tmp, 'memory', 'pb-reel.json'), '{rossz');
    assert.deepEqual(pbAllapot(tmp, join, readFileSync), { utolso: '', n: 0 });
    writeFileSync(join(tmp, 'memory', 'pb-reel.json'), JSON.stringify({ last: '2026-12-07T00:00:00Z', n: 3 }));
    assert.deepEqual(pbAllapot(tmp, join, readFileSync), { utolso: '2026-12-07T00:00:00Z', n: 3 });
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

t('🔌 bekötés: a gyártó ág a csomag-reklám UTÁN, csak ha az nem lépett működésbe; a küldő ág a cikk-ág ELŐTT', () => {
  const b = olvas('core/reel-post.js');
  const packsGyart = b.indexOf("kind: 'packs', slug: PROMO_SLUG");
  const pbGyart = b.indexOf("kind: 'pb', slug: rk.slug");
  assert.ok(packsGyart > 0 && pbGyart > packsGyart, 'a pb-gyártás nem a csomag-reklám után van');
  assert.ok(b.includes('if (!(kellPromo.kell || maMarPromo)) {'), 'nincs csomag-reklám-őr');
  const pbKuld = b.indexOf("if (pending?.kind === 'pb')");
  const cikkAg = b.indexOf("if (!pending?.file) { console.log('💤 Reel: hibás előkészítés");
  assert.ok(pbKuld > 0 && cikkAg > pbKuld, 'a pb-küldés nem a cikk-ág előtt van');
  assert.ok(b.slice(pbKuld, cikkAg).includes("'pb-reel.json'"), 'a küldés nem jelöl');
});

t('🖼️ minden célhoz megvan a 6 háttérkép (az eszköz képernyői), a táblák számával egyezően', () => {
  for (let n = 0; n < 6; n++) {
    const k = pbKepUtak({ ROOT, join, existsSync, n });
    assert.ok(k, 'hiányzó kép a(z) ' + pbCel(n).id + ' célhoz');
    assert.equal(k.length, pbKartyak(n).cards.length);
    assert.ok(k[0].includes('tiles-' + pbCel(n).id));
  }
  assert.equal(pbKepUtak({ ROOT: '/nincs/ilyen', join, existsSync, n: 0 }), null);
});

if (hiba) { console.log(`\n❌ pb-reel.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ pb-reel.test: mind rendben');
