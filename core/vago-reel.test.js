// core/vago-reel.test.js — ✂️ Videóvágó-Reel a Promptépítő-Reel sávjában, felváltva (2026-12-16). Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VAGO_CELOK, VAGO_REEL_UT, VAGO_SLUG, vagoCel, vagoCaption, vagoKartyak, vagoKepUtak, reklamReel } from './vago-reel.js';
import { PB_CELOK, pbCaption, pbKartyak } from './pb-reel.js';
import { pbBufferSzoveg } from './pb-buffer.js';
import { becsultHossz, tablaSvg } from './short-video.js';
import { KREATOR_MUHELY_BE, VAGO_UTAK } from './videovago-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const olvas = p => readFileSync(join(ROOT, ...p.split('/')), 'utf-8').replace(/\r\n/g, '\n');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const be = { be: true, kampany: false };   // a rendes váltás; a 01-02…01-08-i kampányt a core/reel-demo.test.js nézi

console.log('\n🧪 vago-reel');

t('BE: felváltva — páros a Promptépítő, páratlan a Videóvágó; 12 sorszám alatt mind a 6 és mind a 3 nyitás sorra kerül', () => {
  const s = Array.from({ length: 12 }, (_, n) => reklamReel(n, be));
  s.forEach((r, n) => assert.equal(r.eszkoz, n % 2 ? 'vago' : 'pb', 'n=' + n));
  assert.equal(new Set(s.filter(r => r.eszkoz === 'pb').map(r => r.cel)).size, PB_CELOK.length);
  assert.equal(new Set(s.filter(r => r.eszkoz === 'vago').map(r => r.cel)).size, VAGO_CELOK.length);
});

t('KI: minden sorszám PONTOSAN a régi Promptépítő-videó (tábla, leírás, slug)', () => {
  for (let n = 0; n < 8; n++) {
    const r = reklamReel(n, { be: false });
    assert.equal(r.slug, 'prompt-builder');
    assert.deepEqual(r.cards, pbKartyak(n).cards);
    assert.equal(r.caption, pbCaption({ n }));
  }
});

t('hibás sorszám nem dob', () => { for (const x of [undefined, -3, 'x', NaN, 2.7]) assert.ok(reklamReel(x, be).cards.length); });

t('a Reel egy ÉLŐ oldalra visz (bekapcsolt vágó, egyező útvonal)', () => {
  assert.equal(KREATOR_MUHELY_BE, true, 'a Videóvágó KI van kapcsolva → VAGO_REEL_BE is legyen false');
  assert.equal(VAGO_REEL_UT, '/' + VAGO_UTAK.muhely);
  assert.equal(VAGO_SLUG, VAGO_UTAK.vago);
});

t('táblák: 4 db, kitöltve, legfeljebb 3 sor, záró a /creators címmel, becsült hossz 8–22 mp', () => {
  for (let i = 0; i < 3; i++) {
    const { cards } = vagoKartyak(i);
    assert.equal(cards.length, 4);
    for (const c of cards) { assert.ok(c.nagy && c.kicsi && c.mond); assert.ok(c.nagy.split('\n').length <= 3, c.nagy);
      // 12-16, az első mintán: a 35+ karakteres alcímet a táblarajzoló némán elhagyta → a KÉSZ táblán nézzük, hogy ott van-e
      assert.ok(tablaSvg(c, 0, 4, { kartya: true }).toString().includes('>' + c.kicsi + '</text>'), '🔴 az alcím nem fér ki, lemarad a tábláról: ' + c.kicsi); }
    assert.match(cards.at(-1).nagy, /\/creators$/);
    const mp = becsultHossz(cards);
    assert.ok(mp >= 8 && mp <= 22, vagoCel(i).id + ': ' + mp.toFixed(1) + ' mp');
  }
});

t('🖼️ minden táblának megvan a háttérképe', () => {
  for (let i = 0; i < 3; i++) assert.equal(vagoKepUtak({ ROOT, join, existsSync, i })?.length, 4, vagoCel(i).id);
  assert.equal(vagoKepUtak({ ROOT: '/nincs', join, existsSync, i: 0 }), null);
});

t('csak valódi képesség: amit a leírás állít, az a vágó saját szövegében is ott van', () => {
  const v = vagoSzoveg('en'), c = vagoCaption({ i: 0 });
  assert.match(v.beta, /beta/i); assert.match(c, /\(beta\)/);
  assert.match(v.vago.limits, /Up to 3 minutes/); assert.match(c, /up to 3 minutes/);
  assert.match(v.vago.promise, /never leaves your device/); assert.match(c, /never leaves your device/);
  assert.match(v.vago.tisztitInfo, /background noise/); assert.match(v.vago.szavakTip, /Tap a word to fix/);
});

t('ár, lájk/megosztás-kérés sehol; MI-jelölés és link mindenhol; Threads ≤ 500', () => {
  for (let n = 1; n < 6; n += 2) {
    const r = reklamReel(n, be), tk = pbBufferSzoveg('tiktok', n, be), th = pbBufferSzoveg('threads', n, be);
    for (const s of [r.caption, tk, th]) {
      assert.match(s, /aiworldhq\.com\/creators/); assert.match(s, /Written by AI/);
      assert.ok(!/prompt/i.test(s), 'a Promptépítő szövege keveredett bele');
    }
    const mind = JSON.stringify(r.cards) + r.caption + tk + th;
    assert.ok(!/video[\s-]?cutter/i.test(mind), '🔴 12-28: a megszűnt „Video Cutter” név / cím a reklámban');
    assert.ok(!/[$€£]|\b(dollars?|USD|price|cost)\b/i.test(mind), 'ár-jellegű szó');
    assert.ok(!/\b(like|share|follow|comment|subscribe)\b/i.test(mind), 'lájk/megosztás-kérés');
    assert.ok(th.length > 0 && th.length <= 500, 'Threads: ' + th.length);
  }
});

t('🔌 a gyártó és a küldő is a reklamReel-t kérdezi (nem a Promptépítőt közvetlenül)', () => {
  const b = olvas('core/reel-post.js');
  assert.equal((b.match(/reklamReel\(nB\)/g) || []).length, 2, 'a gyártó és a küldő ág közül az egyik nem');
  assert.ok(!/pbMod\.(pbKartyak|pbKepUtak|pbTemak|PB_SLUG)|pbCaption/.test(b), '🔴 az egyik ág még mindig csak a Promptépítőt ismeri → a videó és a leírás szétcsúszna');
});

if (hiba) { console.log(`\n❌ vago-reel.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ vago-reel.test: mind rendben');
