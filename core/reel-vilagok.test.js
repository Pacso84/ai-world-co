// 🛡️ Őr (2026-12-28, user: „a reel videók … ugyan úgy néznek ki! ez tömegterméknek néz ki” + „mind motion dizájn legyen”):
// a videók kinézete váltakozik, minden kinézet végig mozog, és minden valódi cikkből kiférő kocka lesz.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { VILAGOK, VILAG_BE, KERUL_DB, valasztVilag, kiosztVilag, kiosztott, memTar, fajlTar } from './reel-forgatas.js';
import { RAJZOK, vilagSvg, vilagRajzolo, illeszt, cetliHely, nyugtaSorok, chatElrendezes, chatGorgetes, FELIRAT_TETO, lepesek, FIGURA_SOR, FIGURA_MAPPA, BIZTOS_ALJA } from './reel-vilagok.js';
import { alkalmasVilagok, vilagJelenet, csalasJelenet } from './egyseges-reel.js';
import { utmutatoRenderelo, videoLepesDb } from './reel-post.js';
import { lepesRovid, idovonal, becsultSzavak } from './motion-reel.js';
import { cardsFromGuide } from './short-video.js';
import { promoKartyak } from './packs-reel.js';
import { reklamReel } from './vago-reel.js';
import { utmutatoE } from './guide-kind.js';
import { csalasReelSzkript } from './csalas-reel.js';

const ROOT = new URL('..', import.meta.url);
const utmutatok = readdirSync(new URL('content/articles/', ROOT)).filter(f => f.endsWith('.json'))
  .map(f => [f, JSON.parse(readFileSync(new URL('content/articles/' + f, ROOT), 'utf-8'))]).filter(([f, d]) => utmutatoE(f, d) && cardsFromGuide(d.article_markdown || '').cards).map(([, d]) => ({ slug: d._meta.slug, md: d.article_markdown, cards: cardsFromGuide(d.article_markdown).cards }));
const vonal = s => idovonal(s, s.map(x => becsultSzavak(x.mond)));
const szavak = s => s.trim().split(/\s+/);

test('30 egymás utáni videó: szomszédok sosem egyformák, az előző három kinézete sem jön vissza, mind a hat sorra kerül', async () => {
  const kapott = [], tar = memTar();
  const motion = { MOTION_REEL_BE: true, lepesRovid, renderMotionReel: async (s, o) => { kapott.push(o.jelenet); return { seconds: 9 }; } };
  const r = utmutatoRenderelo({ cikkek: utmutatok, regi: () => assert.fail('régi dizájn'), motion, naplo: () => {}, tar });
  const kep = fileURLToPath(new URL('core/logo.test.js', ROOT));   // létező fájl elég: rajzolás itt nincs
  for (const c of utmutatok.slice(0, 30)) await r(c.cards, { out: c.slug + '.mp4', kepUt: kep });
  const v = kapott.map(x => x.vilag);
  for (let i = 0; i < v.length; i++) for (let k = 1; k <= KERUL_DB; k++) assert.notEqual(v[i], v[i - k], `${i}. videó = ${i - k}. videó: ${v[i]}`);
  assert.deepEqual([...new Set(v)].sort(), [...VILAGOK].sort());
  assert.ok(new Set(kapott.map(x => x.vilag + x.paletta)).size >= 15, 'a színváltozat is lép');
  // újragyártás: ugyanaz a videó ugyanazt a kinézetet kapja, és nem lépteti a sort
  const elozo = kapott[3], db = tar.olvas().length;
  await r(utmutatok[3].cards, { out: utmutatok[3].slug + '.mp4', kepUt: kep });
  assert.deepEqual(kapott.at(-1), elozo); assert.equal(tar.olvas().length, db);
});

test('a reklám naponta új videó, a nap folyamán ugyanaz; képernyőképpel sosem csevegés', async () => {
  const kapott = [], tar = memTar(); let nap = '2026-12-29';
  const motion = { MOTION_REEL_BE: true, lepesRovid, renderMotionReel: async (s, o) => { kapott.push(o.jelenet.vilag); return {}; } };
  const r = utmutatoRenderelo({ cikkek: [], regi: () => {}, motion, naplo: () => {}, tar, ma: () => nap }), k = reklamReel(0);
  const megy = () => r(k.cards, { out: k.slug + '.mp4', kepUtak: k.cards.map(() => 'k.jpg') });
  await megy(); await megy(); nap = '2027-01-01'; await megy();
  assert.equal(kapott[0], kapott[1]); assert.notEqual(kapott[1], kapott[2]);
  assert.ok(!alkalmasVilagok({ kepUtak: ['a'] }).includes('chat'));
});

test('minden éles gyártási hely a tartós naplót kapja (különben minden futás elölről kezdené a sort)', () => {
  const src = readFileSync(new URL('core/reel-post.js', ROOT), 'utf-8');
  const hivas = [...src.matchAll(/= utmutatoRenderelo\(\{.*$/gm)].map(m => m[0]);
  assert.ok(hivas.length >= 3); for (const h of hivas) assert.match(h, /tar: fajlTar\(ROOT\)/);
  assert.ok(!/^memory\/reel-vilag/m.test(readFileSync(new URL('.gitignore', ROOT), 'utf-8')), 'a naplót a CI menti');
  const d = mkdtempSync(join(tmpdir(), 'vilag-'));
  try { const s = kiosztVilag(fajlTar(d), { kulcs: 'a' }); assert.deepEqual(kiosztott(fajlTar(d), 'a'), s); assert.equal(kiosztott(fajlTar(d), 'b'), null); } finally { rmSync(d, { recursive: true, force: true }); }
});

test('üres alkalmas-lista hibát ad (→ tartalék), ismert videónál is csak alkalmas kinézet marad', () => {
  assert.throws(() => valasztVilag([], { kulcs: 'x', alkalmas: [] }));
  assert.equal(valasztVilag([{ k: 'x', vilag: 'foto', paletta: 0 }], { kulcs: 'x', alkalmas: ['orias'] }).sor.vilag, 'orias');
});

test('a leírás csak akkor ígér lépésszámot, ha a videó lépéseket mutat', async () => {
  const c = utmutatok.find(x => alkalmasVilagok({ md: x.md, lepesRovid }).includes('chat'));
  assert.equal(await videoLepesDb(c.md, null, 'chat'), null); assert.equal(await videoLepesDb(c.md, null, 'nyugta'), 3);
});

test('MOTION: minden kinézet minden ötödmásodpercben változik, az utolsó kocka az első, márka + AI jel végig', () => {
  assert.equal(VILAG_BE, true); assert.deepEqual(Object.keys(RAJZOK), [...VILAGOK, 'riaszto']);
  const c = utmutatok.find(x => alkalmasVilagok({ md: x.md, lepesRovid }).includes('chat') && alkalmasVilagok({ md: x.md, lepesRovid }).length >= 5);
  const f = readdirSync(new URL('content/csalas-archiv/', ROOT)).filter(x => x.endsWith('.json')).map(x => JSON.parse(readFileSync(new URL('content/csalas-archiv/' + x, ROOT), 'utf-8')).article_markdown).find(m => csalasReelSzkript(m).szegmensek);
  for (const vilag of [...VILAGOK, 'riaszto']) for (const paletta of [0, 1, 2]) {
    const { szegmensek, jelenet } = vilag === 'riaszto' ? csalasJelenet(csalasReelSzkript(f).szegmensek, 'k.png') : vilagJelenet({ vilag, paletta }, { ...c, kepUt: 'k.jpg', lepesRovid });
    assert.equal(jelenet.vilag, vilag);
    const j = { paletta, ...jelenet }, iv = vonal(szegmensek), kep = t => vilagSvg(iv, j, t);
    let elozo = kep(0);
    for (let t = 0.2; t < iv.hangVege; t += 0.2) { const most = kep(t); assert.notEqual(most, elozo, `${vilag}: áll a kép ${t.toFixed(1)} mp-nél`); assert.ok(!/NaN|undefined|Infinity/.test(most), vilag); assert.match(most, /AI WORLD HQ/); assert.match(most, />AI<\/text>/); elozo = most; }
    assert.equal(kep(iv.osszes), kep(0), vilag + ': hurok');
  }
});

test('MINDEN valódi útmutató és reklám minden alkalmas kinézettel kifér a biztos sávba', () => {
  const anyag = [...utmutatok.map(c => ({ ...c, kepUt: 'k.jpg', lepesRovid })), { cards: promoKartyak({ utmutatoDb: 445 }).cards, slug: 'packs', kepUtak: ['k'] },
    ...Array.from({ length: 12 }, (_, n) => reklamReel(n)).map(k => ({ cards: k.cards, slug: k.slug, kepUtak: k.cards.map(() => 'k.jpg') }))];
  for (const a of anyag) for (const vilag of alkalmasVilagok(a)) {
    const { szegmensek, jelenet } = vilagJelenet({ vilag, paletta: 0 }, a), iv = vonal(szegmensek), h = `${a.slug} [${vilag}]`;
    const jo = (s, w, m, max, o) => assert.ok(!illeszt(szavak(s), w, m, max, o).kilog, h + ': ' + s);
    assert.ok(lepesek(iv).length >= 1 || vilag === 'chat', h);
    if (vilag === 'chat') { const e = chatElrendezes(iv, jelenet); assert.ok(!e.o1.kilog && !e.o2.kilog, h); // 12-30: a FB automatikus felirata ráült a kérés utolsó sorára (12-29, élő Reel) → a kész kérés és a zárókártya fölötte álljon
      const [horog, vege] = [iv.szegmensek[0], iv.szegmensek.at(-1)], keresKesz = chatGorgetes(iv, e, horog.veg + 0.5), vegen = chatGorgetes(iv, e, vege.kezd + 0.3);
      assert.equal(chatGorgetes(iv, e, horog.veg - 0.05), 0, h + ': a horog alatt áll a beszélgetés');
      assert.ok(e.y2 + e.h2 - keresKesz <= FELIRAT_TETO + 1, h + ': a felirat a kérésre ül'); assert.ok(e.alja - vegen <= FELIRAT_TETO + 1, h + ': a felirat a zárókártyára ül');
      assert.ok(e.y2 - vegen >= 350, h + ': a kérés eleje a fejléc alá csúszik'); }
    if (vilag === 'nyugta') { const n = nyugtaSorok(iv); assert.ok(!n.cim.kilog && n.sorok.every(s => !s.o.kilog), h); assert.ok(384 + n.osszeg + 150 <= BIZTOS_ALJA, h + ': ' + (384 + n.osszeg + 150)); }
    if (vilag === 'cetli') { jo(szegmensek[0].kep, 820, 205, 104, { min: 44 }); const hely = cetliHely(lepesek(iv).length); lepesek(iv).forEach((l, i) => jo(l.szoveg, 455, hely[i].h - 66, 72, { min: 26 })); hely.forEach((x, i) => i && assert.ok(x.y >= hely[i - 1].y + hely[i - 1].h - 2, 'a cetli eltakarja az előzőt')); }
    for (const s of szegmensek) {
      if (vilag === 'orias') jo(s.kep, 820, s.url ? 560 : 780, 270, { lh: 0.96, min: 56 });
      if (vilag === 'figura') jo(s.kep, 740, s.url ? 240 : s.kicsi ? 260 : 320, 124, { min: 44 });
      if (vilag === 'foto') jo(s.kep, 820, s.url ? 200 : s.kicsi ? 250 : 320, 122, { min: 48 });
    }
  }
});

test('a figura jelenetei megvannak, és a kockakészítő valódi képpel is 1080×1920-at ad', async () => {
  for (const s of FIGURA_SOR) for (const n of [s.horog, ...s.lepes, s.vege]) assert.ok(existsSync(FIGURA_MAPPA + n + '.webp'), n);
  const d = mkdtempSync(join(tmpdir(), 'vilag-'));
  try {
    const allo = join(d, 'allo.png'), fekvo = join(d, 'fekvo.png');
    await sharp({ create: { width: 400, height: 900, channels: 3, background: '#fff' } }).composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="800"><rect width="300" height="800" fill="#c33"/></svg>') }]).png().toFile(allo);
    await sharp({ create: { width: 1280, height: 720, channels: 3, background: '#36c' } }).png().toFile(fekvo);
    const c = utmutatok[0], cs = [['figura', fekvo], ['foto', fekvo], ['foto', allo], ['riaszto', fekvo], ['orias', '']];
    for (const [vilag, kepUt] of cs) {
      const { szegmensek, jelenet } = vilagJelenet({ vilag, paletta: 1 }, { ...c, kepUt, lepesRovid }), iv = vonal(szegmensek);
      if (vilag === 'riaszto') jelenet.kepek = [kepUt];
      const rajz = await vilagRajzolo(sharp, iv, jelenet);
      for (const t of [0, szegmensek.length && iv.szegmensek[1].kezd + 0.05, iv.hangVege - 0.05, iv.osszes]) { const k = await rajz(t); assert.deepEqual([k.info.width, k.info.height, k.info.channels], [1080, 1920, 3], vilag); }
    }
  } finally { rmSync(d, { recursive: true, force: true, maxRetries: 5 }); }
});
