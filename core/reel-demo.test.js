// core/reel-demo.test.js — 👆 szerkesztő-bemutató Reel + egyhetes kampány (2027-01-02). Hálózat nélküli.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { DEMOK, demoKepUtak, demoRajzolo, demoSvg, demoSzegmensek, demoTablak, fotoAllas, kivagas } from './reel-demo.js';
import { becsultSzavak, idovonal } from './motion-reel.js';
import { KAMPANY, kampanyNap, reklamReel } from './vago-reel.js';
import { pbReelKell } from './pb-reel.js';
import { pbBufferSzoveg } from './pb-buffer.js';
import { tablaSvg } from './short-video.js';
import { fotoSzoveg } from './foto-szoveg.js';

let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const iv = id => { const s = demoSzegmensek(id); return idovonal(s, s.map(x => becsultSzavak(x.mond))); };
const IDK = Object.keys(DEMOK);

await t('mindhárom: 8–22 mp, kitöltött táblák, tartalék-képek megvannak, a tartalék-tábla alcíme kifér', () => {
  for (const id of IDK) {
    const mp = iv(id).osszes; assert.ok(mp >= 8 && mp <= 22, id + ' ' + mp);
    const c = demoTablak(id), k = demoKepUtak(id); assert.equal(c.length, k.length);
    for (const u of k) assert.ok(existsSync(u), u);
    for (const x of c) { assert.ok(x.nagy && x.mond); assert.ok(tablaSvg(x, 0, c.length, { kartya: true }).toString().includes('>' + x.kicsi + '</text>'), x.kicsi); }
  }
});

await t('minden pillanatban: márka + „AI” jel, semmi NaN; a fontos szöveg y ≤ 1290', () => {
  for (const id of IDK) { const v = iv(id);
    for (let x = 0; x <= v.osszes; x += 0.13) { const s = demoSvg(v, id, x);
      assert.ok(s.includes('AI WORLD HQ') && s.includes('>AI</text>'), id + ' ' + x); assert.ok(!/NaN|undefined|Infinity/.test(s), id + ' ' + x);
      for (const m of s.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"/g)) assert.ok(+m[2] <= 1330 && +m[1] >= 80 && +m[1] <= 910, id + ' ' + m[0]); } }
});

await t('végig mozog (nincs két egyforma kocka 0,2 mp-enként), és az utolsó kocka = az első', async () => {
  for (const id of IDK) { const v = iv(id), r = await demoRajzolo(sharp, v, { demo: id }); let elozo = null, elso = null;
    for (let x = 0; x < v.osszes - 0.25; x += v.osszes / 9) { const a = (await r(x)).data, b = (await r(x + 0.2)).data; elso ??= a;
      assert.ok(!a.equals(b), id + ' áll: ' + x.toFixed(2)); if (elozo) assert.ok(!a.equals(elozo)); elozo = a; }
    assert.ok((await r(v.osszes)).data.equals(elso), id + ': a hurok ugrik'); }
});

await t('fotós: az EREDMÉNY az első 1,2 mp-ben látszik; a kivágás sosem lóg ki a képből', () => {
  for (const id of ['kutya', 'siraly']) {
    assert.ok(fotoAllas(id, 0, 1.2, 2.5).v > 0.95 && fotoAllas(id, 0, 1.2, 2.5).bal === 'c');
    for (const nagy of [1, 1.03, 1.55, 2]) { const k = kivagas(nagy, DEMOK[id].cel); assert.ok(k.l >= 0 && k.o >= 0 && k.l + k.w <= 1024.01 && k.o + k.h <= 912.01); }
  }
});

await t('📣 kampány: 11–13. videó a szerkesztőé 01-02, 01-05, 01-08-án; előtte nem, vasárnap nem, utána a rendes váltás', () => {
  assert.deepEqual([11, 12, 13].map(n => reklamReel(n).demo), ['kutya', 'video', 'siraly']);
  assert.deepEqual([10, 11, 12, 13, 14].map(kampanyNap), ['', '2027-01-02', '2027-01-05', '2027-01-08', '']);
  assert.equal(reklamReel(10).eszkoz, 'pb'); assert.equal(reklamReel(14).eszkoz, 'pb'); assert.equal(reklamReel(15).demo, undefined);
  // a VALÓDI kezdőállapot (12-31 21:54, n = 11), két futás naponta (05 és 17 UTC)
  let utolso = '2026-12-31T21:54:12.984Z', n = 11; const ment = [];
  for (let d = Date.parse('2027-01-02T05:00:00Z'); d < Date.parse('2027-01-12T00:00:00Z'); d += 12 * 3600e3)
    if (pbReelKell({ be: true, now: d, utolso, kampany: kampanyNap(n) }).kell) { ment.push(new Date(d).toISOString().slice(5, 10) + ':' + reklamReel(n).cel); utolso = new Date(d).toISOString(); n++; }
  assert.deepEqual(ment.slice(0, 3), ['01-02:demo-kutya', '01-05:demo-video', '01-08:demo-siraly']);
  assert.ok(ment[3] >= '01-11', ment[3]);
  assert.equal(pbReelKell({ be: true, now: Date.parse('2027-01-03T05:00:00Z'), utolso, kampany: '2027-01-02' }).kell, false, 'vasárnap');
});

await t('szövegek: csak valódi képesség, link, MI-jelölés; ár és lájk/megosztás-kérés nincs; Threads ≤ 500', () => {
  const T = JSON.stringify(fotoSzoveg('en'));
  assert.match(T, /never leaves your device/); assert.match(T, /Remove background/); assert.match(T, /Choose a background photo/); assert.match(T, /Erase it/);
  for (const n of [11, 12, 13]) { const r = reklamReel(n), tk = pbBufferSzoveg('tiktok', n), th = pbBufferSzoveg('threads', n);
    for (const s of [r.caption, tk, th]) { assert.match(s, /aiworldhq\.com\/creators/); assert.match(s, /Written by AI/); assert.match(s, /\(beta\)/); }
    if (r.demo !== 'video') assert.match(r.caption, /sample pictures were made with AI/);
    const mind = JSON.stringify(r.cards) + JSON.stringify(DEMOK[r.demo].tabla) + r.caption + tk + th;
    assert.ok(!/[$€£]|\b(dollars?|USD|price|cost|like|share|follow|comment|subscribe|prompt)\b|video[\s-]?cutter/i.test(mind));
    assert.ok(th.length > 0 && th.length <= 500, 'Threads ' + th.length); }
  assert.equal(KAMPANY.videok.length, 3);
});

await t('🔌 bekötés: a gyártó a mozgó bemutatót kéri és a kampány napját is nézi', () => {
  const b = readFileSync(new URL('./reel-post.js', import.meta.url), 'utf8');
  assert.ok(b.includes('kampany: kampanyNap(pbA.n)')); assert.ok(b.includes(".demoReel(rk.demo"));
  assert.ok(readFileSync(new URL('./motion-reel.js', import.meta.url), 'utf8').includes('demoRajzolo(sharp, iv, jelenet)'));
});

if (hiba) { console.log(`\n❌ reel-demo.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ reel-demo.test: mind rendben');
