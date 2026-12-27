// Őr (2026-12-27, user: „motion dizájn legyen mindegyik, de több dizájnnal készül minden!”): MINDEN éles Reel az egységes
// arculatot kapja, és minden valódi cikkből hibátlan, kiférő kocka lesz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { utmutatoRenderelo } from './reel-post.js';
import { MOTION_REEL_BE, lepesRovid, idovonal, becsultSzavak } from './motion-reel.js';
import { reelJelenet, csalasJelenet, utmutatoJelenet, felsoSvg, keresSorok, cimIllesztes, posztSvg, reelKeres, KERES_MAX, ABLAK } from './egyseges-reel.js';
import { reklamReel } from './vago-reel.js';
import { promoKartyak } from './packs-reel.js';
import { cardsFromGuide, horogSlugbol } from './short-video.js';
import { utmutatoE } from './guide-kind.js';
import { peldaBlokk } from './csalas-sablon.js';
import { csalasReelSzkript } from './csalas-reel.js';

const ROOT = new URL('..', import.meta.url);
const olvas = f => JSON.parse(readFileSync(new URL('content/articles/' + f, ROOT), 'utf-8'));
const utmutatok = readdirSync(new URL('content/articles/', ROOT)).filter(f => f.endsWith('.json')).map(f => [f, olvas(f)]).filter(([f, d]) => utmutatoE(f, d));
const vonal = s => idovonal(s, s.map(x => becsultSzavak(x.mond)));

test('MINDEN videófajta az egységes jelenettel készül, a régi álló táblás út egyszer sem fut', async () => {
  const [, d] = utmutatok.find(([, x]) => cardsFromGuide(x.article_markdown || '').cards);
  const cikk = { slug: d._meta.slug, md: d.article_markdown };
  const hivasok = [];
  const motion = { MOTION_REEL_BE, lepesRovid, renderMotionReel: async (sz, o) => { hivasok.push([sz, o]); return { seconds: 9 }; } };
  const r = utmutatoRenderelo({ cikkek: [cikk], regi: () => { throw new Error('RÉGI DIZÁJN'); }, motion, naplo: () => {} });
  const g = cardsFromGuide(cikk.md).cards;
  await r(g, { out: cikk.slug + '.mp4', kepUt: 'b.jpg' });
  await r(g, { out: 'ismeretlen-cikk.mp4', kepUt: 'b.jpg' });
  await r(promoKartyak({ utmutatoDb: 445 }).cards, { out: 'packs.mp4', kepUtak: [] });
  for (let n = 0; n < 12; n++) { const k = reklamReel(n); await r(k.cards, { out: k.slug + '.mp4', kepUtak: k.cards.map(() => 'k.jpg') }); }
  assert.equal(hivasok.length, 15);
  for (const [sz, o] of hivasok) { assert.ok(o.jelenet?.fajta); assert.equal(o.sablon, undefined); assert.ok(sz.every(x => x.kep && x.mond)); assert.ok(sz.at(-1).url || o.out.startsWith('ismeretlen')); }
});

test('gyártási hiba → ugyanaz az arculat a kártyákból, NEM a régi dizájn; kétszeri hiba felszáll', async () => {
  const cards = [{ nagy: 'A', mond: 'A.' }, { nagy: 'aiworldhq\n.com', mond: 'B.' }];
  let n = 0;
  const kell = hibak => utmutatoRenderelo({ cikkek: [], regi: () => { throw new Error('RÉGI'); }, naplo: () => {},
    motion: { MOTION_REEL_BE: true, lepesRovid, renderMotionReel: async (s, o) => { if (n++ < hibak) throw new Error('ffmpeg'); return { o }; } } });
  assert.equal((await kell(1)(cards, { out: 'x.mp4' })).o.jelenet.fajta, 'kep');
  n = 0; await assert.rejects(kell(2)(cards, { out: 'x.mp4' }), /ffmpeg/);
});

test('a csalás-Reel is az egységes arculatot kapja (nincs többé sötét sablon a gyártásban)', () => {
  const src = readFileSync(new URL('core/reel-post.js', ROOT), 'utf-8');
  assert.ok(!/sablon: 'csalas'/.test(src)); assert.match(src, /csalasJelenet\(szegmensek, kartyaUt\)/);
  const f = readdirSync(new URL('content/csalas-archiv/', ROOT)).filter(x => x.endsWith('.json')).map(x => JSON.parse(readFileSync(new URL('content/csalas-archiv/' + x, ROOT), 'utf-8')).article_markdown).find(m => csalasReelSzkript(m).szegmensek);
  const j = csalasJelenet(csalasReelSzkript(f).szegmensek, 'k.png');
  assert.equal(j.szegmensek.at(-1).url, 'aiworldhq.com/scams'); assert.ok(j.jelenet.egesz); assert.ok(peldaBlokk(f));
});

test('MINDEN valódi útmutató: a címsor és a kérés kifér, a kérés szó szerint a cikkből van, a kocka érvényes SVG', () => {
  let csevego = 0;
  for (const [, d] of utmutatok) {
    const md = d.article_markdown || '', slug = d._meta?.slug;
    const j = utmutatoJelenet(md, { kerdes: horogSlugbol(new URL('.', ROOT).pathname.replace(/^\/(\w:)/, '$1'), slug) || '', lepesRovid });
    if (!j.szegmensek) { assert.ok(!cardsFromGuide(md).cards, slug); continue; }
    for (const s of j.szegmensek) assert.ok(!cimIllesztes(s.kep.split(' '), 330 - 40 - (s.url ? 130 : 0)).kilog, slug + ': ' + s.kep);
    if (j.jelenet.fajta === 'csevego') {
      csevego++;
      assert.ok(j.jelenet.keres.length <= KERES_MAX);
      assert.ok(md.replace(/[>*💬\s]+/g, ' ').includes(j.jelenet.keres.replace(/ …$/, '').replace(/[>*💬\s]+/g, ' ')), slug);
      const k = keresSorok(j.jelenet.keres);
      assert.ok(ABLAK.y + ABLAK.fej + 28 + k.mag + 46 <= 1300, slug + ': a kérés a leírás-sáv alá lóg');
    }
    const iv = vonal(j.szegmensek);
    for (const t of [0, iv.hangVege / 2, iv.osszes]) { const s = felsoSvg(iv, j.jelenet, t); assert.ok(!/NaN|undefined/.test(s), slug); }
    assert.ok(!/\$\d/.test(JSON.stringify(j.szegmensek)), 'ár a videóban: ' + slug);
  }
  assert.ok(csevego > 150, 'csevegős: ' + csevego);
});

test('az első kockán már gépelődik a kérés, és az utolsó kocka azonos az elsővel (hurok)', () => {
  const [, d] = utmutatok.find(([, x]) => reelKeres(x.article_markdown || ''));
  const j = utmutatoJelenet(d.article_markdown, { lepesRovid }), iv = vonal(j.szegmensek);
  assert.equal(felsoSvg(iv, j.jelenet, 0), felsoSvg(iv, j.jelenet, iv.osszes));
  assert.notEqual(felsoSvg(iv, j.jelenet, 0), felsoSvg(iv, j.jelenet, 0.2));       // rögtön mozog
  assert.notEqual(felsoSvg(iv, j.jelenet, 1), felsoSvg(iv, j.jelenet, 1.2));
});

test('MI-jel („AI”) és márka minden kockán és a képes poszton is', () => {
  const j = reelJelenet({ cards: promoKartyak({ utmutatoDb: 445 }).cards, slug: 'packs' });
  const iv = vonal(j.szegmensek);
  for (const s of [felsoSvg(iv, j.jelenet, 0), felsoSvg(iv, j.jelenet, 9), posztSvg('How to X').felso]) { assert.match(s, />AI<\/text>/); assert.match(s, /AI WORLD HQ/); }
});

test('képes poszt: minden valódi cím kifér, és a FB-kép az egységes rajzolót használja', () => {
  for (const [, d] of utmutatok) { const c = ((d.article_markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1]; if (c) assert.ok(posztSvg(c).m >= 42, c); }
  assert.match(readFileSync(new URL('core/share-images.js', ROOT), 'utf-8'), /fmt\.key === 'fb'\) pipe = await egysegesPoszt/);
});
