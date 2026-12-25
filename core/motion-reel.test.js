// TESZT — a motion design Reel (core/motion-reel.js), 2026-11-15
// Ingyenes, hálózat és ffmpeg nélküli: a szkriptet, az idővonalat, a tördelést és a képkocka-réteget nézi.
// A szövegek VALÓDI útmutatókból jönnek (content/articles) — a 10-17-i lecke: kitalált bemenet mellé néz.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  trukkSzkript, lepesRovid, becsultHossz, becsultSzavak, idovonal, illesztes, kockaSvg, allapot, sablonValaszt,
  kimondottDb, nyers, vagasHatarok, sablonCikkhez, motionLepesDb, MOTION_REEL_BE, AKTIV_SABLONOK, CEL_MIN_MP, CEL_MAX_MP, HUROK_MP, LEPES_DB, SABLONOK, SZOVEG_SZELES,
  SZOVEG_ELRENDEZES, ABLAK_TETO, ABLAK_MAG, SOR_TAV
} from './motion-reel.js';
import { horogSzeles, nagybetusHorog, SAV_FELSO } from './short-video.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

// A legfrissebb valódi, legalább 3 lépéses útmutatók (a CI-ban is ugyanezek a fájlok vannak).
function valodiUtmutatok(db = 12) {
  const D = join(ROOT, 'content', 'articles');
  if (!existsSync(D)) return [];
  const ki = [];
  for (const f of readdirSync(D)) {
    if (!f.endsWith('.json')) continue;
    try {
      const a = JSON.parse(readFileSync(join(D, f), 'utf-8'));
      const md = a.article_markdown || '';
      if ((md.match(/^##\s*Step\s*\d+/gim) || []).length >= 3) ki.push({ slug: a._meta?.slug || f, md, d: String(a._meta?.published_at || '') });
    } catch { /* hibás fájl: nem ennek a tesztnek a dolga */ }
  }
  return ki.sort((x, y) => y.d.localeCompare(x.d)).slice(0, db);
}
const MINTAK = valodiUtmutatok();

console.log('\n🧪 motion-reel.test');

t('✅ a kapcsoló BE (user-döntés 11-15, az előnézet után); visszaállítás: false', () => {
  assert.equal(MOTION_REEL_BE, true);
});

t('van valódi mintánk (legalább 5 friss útmutató)', () => assert.ok(MINTAK.length >= 5, 'csak ' + MINTAK.length));

t('a szkript: horog + 3 lépés + webcím; a lépés sorszáma se kimondva, se a szövegben (csak a „STEP n / 3” címke)', () => {
  for (const m of MINTAK) {
    const { szegmensek, reason } = trukkSzkript(m.md);
    assert.ok(szegmensek, m.slug + ': ' + reason);
    assert.deepEqual(szegmensek.map(s => s.tipus), ['horog', 'lepes', 'lepes', 'lepes', 'vege'], m.slug);
    assert.equal(szegmensek.filter(s => s.tipus === 'lepes').length, LEPES_DB);
    for (const s of szegmensek.filter(s => s.tipus === 'lepes')) {
      assert.ok(!/^(One|Two|Three)\. /.test(s.mond), m.slug + ': kimondott sorszám (utána holt idő jön)');
      assert.equal(s.mond, s.kep + '.', m.slug);
    }
    assert.match(szegmensek.at(-1).mond, /aiworldhq dot com/);
  }
});

t('🔴 12-18 éles eset: az aposztrófok közé tett cím nyitásán nincs idézőjel-maradék, és a „How to” is lekerül', () => {
  // Szó szerint az élő útmutató fejléce; a TikTok-videó „'How to turn on …” nyitással készült el.
  const md = '---\ntitle: \'How to turn on "Take notes for me" in Google Meet and choose who gets the notes\'\nsubtitle: "x"\n---\n\n'
    + '## Step 1 — Open Meet\n\n## Step 2 — Click it\n\n## Step 3 — Choose\n';
  const { szegmensek } = trukkSzkript(md);
  assert.equal(szegmensek[0].kep, 'Turn on "Take notes for me" in Google Meet and choose who gets the notes');
  assert.equal(szegmensek[0].mond, szegmensek[0].kep + ". Here's how.");
  const esc = md.replace(/^title: .*$/m, 'title: "How to use \\"Ask\\" in Chrome"');
  assert.equal(trukkSzkript(esc).szegmensek[0].kep, 'Use "Ask" in Chrome');
});

t('🔴 MINDEN valódi útmutató nyitása nagybetűvel kezdődik (kivéve a védett nevet), és nem fejléc-idézőjellel', () => {
  const D = join(ROOT, 'content', 'articles'), baj = []; let n = 0;
  for (const f of readdirSync(D).filter(x => x.endsWith('.json'))) {
    let md = ''; try { md = JSON.parse(readFileSync(join(D, f), 'utf-8')).article_markdown || ''; } catch { continue; }
    const { szegmensek } = trukkSzkript(md);
    if (!szegmensek) continue;
    n++;
    const k = szegmensek[0].kep;
    if (k !== nagybetusHorog(k) || /^'|\\"/.test(k)) baj.push(f + ': ' + k);
  }
  assert.ok(n >= 300, 'csak ' + n + ' útmutatót látott');
  assert.deepEqual(baj.slice(0, 5), [], baj.length + ' hibás nyitás');
});

t('🔌 őr: a videó-gyártók a közös cím-olvasót használják (core/frontmatter.js), nincs saját másolat', () => {
  for (const f of ['motion-reel.js', 'csalas-reel.js', 'short-video.js']) {
    const src = readFileSync(join(ROOT, 'core', f), 'utf-8');
    assert.match(src, /import \{[^}]*\bfm\b[^}]*\} from '\.\/frontmatter\.js'/, f + ': nem a közös olvasót importálja');
    assert.ok(!src.includes('/^title:'), f + ': saját cím-olvasó');
  }
});

t('a hossz a 12–18 mp-es célon belül (becslés, valódi útmutatókon)', () => {
  for (const m of MINTAK) {
    const { szegmensek } = trukkSzkript(m.md);
    const h = becsultHossz(szegmensek);
    assert.ok(h >= CEL_MIN_MP - 1 && h <= CEL_MAX_MP + 3, `${m.slug}: ${h.toFixed(1)} mp`);
  }
});

// A lépés végén lógó névelő/elöljáró. Kivétel az igekötős ige: „Sign in”, „Turn on”, és a KETTÉVÁLT alak is
// („Turn customization on”, 12-25-i éles lépés) — ott az on/off/in/out/up az igéhez tartozik, nem lóg.
const IGEKOTOS = /^(sign|log|turn|switch|opt|plug|check|set|zoom)\s(?:\S+\s){0,3}(in|on|out|up)$/i;
const logoVegu = kep => !IGEKOTOS.test(kep) && !/^.*\s(sign|log|turn|switch|opt|plug|check|set|zoom)\s(in|on|out|up)$/i.test(kep)
  && /\s(a|an|the|and|or|for|to|of|in|on|with|by|from|your|any)$/i.test(kep);

t('a lógó-vég őr: az igekötős ige (egyben és kettéválva) jó, a valóban lógó vég hiba', () => {
  for (const jo of ['Turn customization on', 'Turn on', 'Sign in', 'Open settings and sign in', 'Attach your selfie']) assert.equal(logoVegu(jo), false, jo);
  for (const rossz of ['Ask for the likely cause of', 'Turn customization on for your', 'Click the button on', 'Turn the page to', 'Open a']) assert.equal(logoVegu(rossz), true, rossz);
});

t('a hosszú lépés az első tagmondatig rövidül, és nem lóg a végén névelő/elöljáró', () => {
  assert.equal(lepesRovid('Open a new chat and check for an image option'), 'Open a new chat');
  assert.equal(lepesRovid('Gather three ingredients and make a test copy'), 'Gather three ingredients');
  assert.equal(lepesRovid('Attach your selfie'), 'Attach your selfie');
  // 12-25: a 7. szónál vágás ezeket tette ki a Reelre („…in a plain.”, „…is turned.”, „Have your conversation,”)
  for (const [be, ki] of [
    ['Draft your standing instructions in a plain note'], ['Confirm Microsoft Teams is turned on for your team'], ['Write a private list of what to hide'],
    ['Ask for the likely cause of the error'], ['Take a clean, well-lit photo of your room'], ['Turn on Gmail, Drive, and Docs access'], ['Name the topic, the age and the goal'],
    ['Describe the file you want, in plain words', 'Describe the file you want'], ['Have your conversation, then ask for a summary', 'Have your conversation'],
    ['Choose focus or sleep, and say how long', 'Choose focus or sleep'], ['In Google Docs, open the side panel first today']
  ]) assert.equal(lepesRovid(be), ki || be);
  assert.equal(lepesRovid('Run Check Accessibility — the built-in tool'), 'Run Check Accessibility');
  for (const m of MINTAK) for (const s of trukkSzkript(m.md).szegmensek.filter(s => s.tipus === 'lepes')) {
    assert.ok(!logoVegu(s.kep), m.slug + ': „' + s.kep + '”');
  }
});

// Valósághű felolvasó-adat: a kimondott szavak száma pont annyi, amennyit vártunk (1:1 eset).
const hangokBecsult = sz => sz.map(s => becsultSzavak(s.mond));

t('idővonal: a szegmensek hézag nélkül követik egymást, a vég után a hurok jön', () => {
  const { szegmensek } = trukkSzkript(MINTAK[0].md);
  const iv = idovonal(szegmensek, hangokBecsult(szegmensek));
  for (let i = 1; i < iv.szegmensek.length; i++) assert.equal(iv.szegmensek[i].kezd, iv.szegmensek[i - 1].veg);
  assert.ok(Math.abs(iv.osszes - iv.hangVege - HUROK_MP) < 1e-9);
  // a képen látszó szavak sorrendben indulnak, a saját szegmensükön belül
  for (const s of iv.szegmensek) {
    for (let j = 1; j < s.szavak.length; j++) assert.ok(s.szavak[j].t >= s.szavak[j - 1].t);
    for (const w of s.szavak) assert.ok(w.t >= s.kezd && w.t < s.veg, `${w.w} ${w.t} ∉ [${s.kezd}, ${s.veg})`);
  }
});

t('idővonal: 1:1 megfeleltetés a felolvasó szóidőzítésével; eltérő szószámnál arányos (nem omlik össze)', () => {
  const sz = [{ tipus: 'lepes', szam: 1, db: 3, kep: 'Attach your selfie', elotag: 1, mond: 'One. Attach your selfie.' }];
  const pontos = idovonal(sz, [{ hossz: 2, szavak: [{ t: 0.1 }, { t: 0.5 }, { t: 1.0 }, { t: 1.3 }] }]);
  assert.deepEqual(pontos.szegmensek[0].szavak.map(w => w.t), [0.5, 1.0, 1.3]);   // a „One” nem látszik
  const elcsuszott = idovonal(sz, [{ hossz: 2, szavak: [{ t: 0.1 }, { t: 0.9 }] }]);
  assert.equal(elcsuszott.szegmensek[0].szavak.length, 3);
  assert.ok(elcsuszott.szegmensek[0].szavak.every(w => Number.isFinite(w.t)));
  const ures = idovonal(sz, [{ hossz: 2, szavak: [] }]);
  assert.ok(ures.szegmensek[0].szavak.every(w => Number.isFinite(w.t)));
});

t('az ELSŐ képkockán már a teljes horog látszik (nincs beúszás), és ki van emelve az első szó', () => {
  const { szegmensek } = trukkSzkript(MINTAK[0].md);
  const iv = idovonal(szegmensek, hangokBecsult(szegmensek));
  for (const sab of SABLONOK) {
    const svg = kockaSvg(iv, 0, sab).toString();
    for (const w of szegmensek[0].kep.split(' ')) assert.ok(svg.includes('>' + w.replace(/&/g, '&amp;') + '<'), `${sab}: „${w}” hiányzik az első kockáról`);
  }
});

t('HUROK: az utolsó képkocka réteg-azonos az elsővel (varrat nélküli újrakezdés)', () => {
  for (const m of MINTAK.slice(0, 4)) {
    const { szegmensek } = trukkSzkript(m.md);
    const iv = idovonal(szegmensek, hangokBecsult(szegmensek));
    for (const sab of SABLONOK) assert.equal(kockaSvg(iv, iv.osszes - 0.01, sab).toString(), kockaSvg(iv, 0, sab).toString(), m.slug + ' ' + sab);
    assert.equal(allapot(iv, iv.osszes - 0.01).hurok, true);
  }
});

t('lépésben a szó akkor jelenik meg, amikor elhangzik (karaoke), előtte nem', () => {
  const { szegmensek } = trukkSzkript(MINTAK[0].md);
  const iv = idovonal(szegmensek, hangokBecsult(szegmensek));
  const lepes = iv.szegmensek[1], utolso = lepes.szavak.at(-1);
  const elotte = kockaSvg(iv, utolso.t - 0.2, 'tinta').toString(), utana = kockaSvg(iv, utolso.t + 0.1, 'tinta').toString();
  const jel = '>' + utolso.w.replace(/&/g, '&amp;') + '<';
  assert.ok(!elotte.includes(jel) || lepes.szavak.filter(w => w.w === utolso.w).length > 1, 'a szó a kimondása előtt látszik');
  assert.ok(utana.includes(jel));
});

t('MI-jelölés (EU AI Act) és márka MINDEN sablon minden szakaszán', () => {
  const { szegmensek } = trukkSzkript(MINTAK[1].md);
  const iv = idovonal(szegmensek, hangokBecsult(szegmensek));
  for (const sab of SABLONOK) for (const s of iv.szegmensek) {
    const svg = kockaSvg(iv, s.kezd + 0.3, sab).toString();
    assert.match(svg, />AI<\/text>/, sab + ' ' + s.tipus);
    assert.match(svg, /AI WORLD HQ/);
  }
});

t('a szöveg kifér: szélesség ≤ a sáv, magasság ≤ az elrendezés; ablakos sablonnál a képablak és a leírás-sáv közt marad', () => {
  for (const m of MINTAK) for (const s of trukkSzkript(m.md).szegmensek) {
    for (const [nev, elr] of Object.entries(SZOVEG_ELRENDEZES)) {
      const ws = s.kep.split(' ');
      const keret = s.tipus === 'lepes' ? elr.lepesMaxMag : elr.maxMag;
      const { meret, sorok } = illesztes(ws, { maxMag: keret });
      const mag = sorok.length * meret * SOR_TAV;
      assert.ok(mag <= keret + 1, `${m.slug} ${nev}: ${mag} > ${keret} („${s.kep}”)`);
      for (const w of ws) assert.ok(horogSzeles(w, meret) <= SZOVEG_SZELES, `${m.slug}: túl széles szó „${w}”`);
      if (nev === 'ablakos') {
        assert.ok(elr.kozepY - mag / 2 - 80 >= ABLAK_TETO + ABLAK_MAG, `${m.slug}: a szöveg/címke rálóg a képablakra`);
        assert.ok(elr.kozepY + mag / 2 + (s.tipus === 'lepes' ? 90 : 0) <= 1290, `${m.slug}: a szöveg/pöttysor a leírás-sávba lóg („${s.kep}”)`);
      }
    }
  }
  assert.ok(ABLAK_TETO >= SAV_FELSO + 100);
});

t('sablon: 12-05 óta CSAK a papír (user-döntés a 28 napos FB-mérés után); a másik kettő a kódban marad', () => {
  assert.deepEqual(AKTIV_SABLONOK, ['papir']);
  for (const [d, i] of [['2026-11-16', 0], ['2026-11-16', 1], ['2026-11-17', 0], ['2026-12-06', 5]]) assert.equal(sablonValaszt(d, i), 'papir');
  for (const s of AKTIV_SABLONOK) assert.ok(SABLONOK.includes(s), 'az aktív sablon a renderelhetők közt legyen: ' + s);
  assert.deepEqual(SABLONOK, ['tinta', 'borito', 'papir'], 'a visszakapcsolhatóság miatt mindhárom renderelhető marad');
});

t('raw-adat továbbadása: csak méret és csatorna (a premultiplied jelzés kiégette a színeket)', () => {
  assert.deepEqual(nyers({ width: 2, height: 3, channels: 3, premultiplied: true, size: 18, format: 'raw' }), { width: 2, height: 3, channels: 3 });
  const src = readFileSync(join(ROOT, 'core', 'motion-reel.js'), 'utf-8');
  assert.ok(!/\{\s*raw:\s*\w+\.info\s*\}/.test(src), 'van még nyers .info-továbbadás');
});

t('csendvágás: az első szó előtt 0,04, az utolsó után 0,12 mp marad; szóidőzítés nélkül nincs vágás', () => {
  assert.deepEqual(vagasHatarok([{ t: 0.3, d: 0.2 }, { t: 1.0, d: 0.4 }], 2.5), { tol: 0.26, ig: 1.52 });
  assert.deepEqual(vagasHatarok([], 2.5), { tol: 0, ig: 2.5 });
  assert.deepEqual(vagasHatarok([{ t: 0.01, d: 2.6 }], 2.5), { tol: 0, ig: 2.5 });
});

t('őr: a concat-hanglista csak fájlnevet kap (a CI-ban a relatív út duplázódott → 0 videó, 11-15)', () => {
  const src = readFileSync(join(ROOT, 'core', 'motion-reel.js'), 'utf-8');
  assert.match(src, /darabok\.push\(`p\$\{i\}\.wav`\)/);
});

t('kimondottDb: az írásjel nem szó', () => {
  assert.equal(kimondottDb('One. Attach your selfie — now.'), 5);
});

t('sablon cikkenként: ugyanarra a cikkre mindig ugyanaz; a hír nem számít', () => {
  const cikkek = [
    { slug: 'a', type: 'guide', published_at: '2026-11-16T04:01:00Z' },
    { slug: 'b', type: 'guide', published_at: '2026-11-16T04:02:00Z' },
    { slug: 'c', type: 'guide', published_at: '2026-11-16T12:30:00Z' },
    { slug: 'h', type: 'news', published_at: '2026-11-16T04:00:00Z' },
    { slug: 'x', type: 'guide', published_at: '2026-11-17T04:01:00Z' }
  ];
  const sa = sablonCikkhez(cikkek[0], cikkek), sb = sablonCikkhez(cikkek[1], cikkek), sc = sablonCikkhez(cikkek[2], cikkek);
  assert.equal(new Set([sa, sb, sc]).size, AKTIV_SABLONOK.length, 'a nap útmutatói az aktív sablonok közt forognak');
  assert.equal(sablonCikkhez(cikkek[0], cikkek), sa);
  // egy később megjelenő útmutató nem változtatja meg a korábbiak sablonját (a nap közbeni újragyártás ugyanazt adja)
  assert.equal(sablonCikkhez(cikkek[0], cikkek.slice(0, 2)), sa);
  assert.equal(sablonCikkhez(cikkek[1], cikkek.slice(0, 2)), sb);
  assert.equal(sablonCikkhez(cikkek[4], cikkek), 'papir');
});

t('a leírás lépésszáma: motion Reelnél 3 (a videó ennyit mutat)', () => {
  assert.equal(motionLepesDb(MINTAK[0].md), LEPES_DB);
  assert.equal(motionLepesDb('---\ntitle: "X"\n---\n## Step 1 — a\n'), null);
});

// A VÁLTÓ (core/reel-post.js utmutatoRenderelo) — hamis renderelőkkel, ffmpeg nélkül.
const { utmutatoRenderelo, videoLepesDb } = await import('./reel-post.js');
const motionMod = await import('./motion-reel.js');
const cikkMinta = { slug: MINTAK[0].slug, type: 'guide', published_at: '2026-11-16T04:00:00Z', md: MINTAK[0].md };
const hivas = [];
const regiRender = async (cards, o) => { hivas.push(['regi', o.out]); return { file: o.out, seconds: 30, betu: { ok: true } }; };
const hamisMotion = (extra = {}) => ({
  ...motionMod,
  renderMotionReel: async (sz, o) => { hivas.push(['motion', o.out, o.sablon]); return { file: o.out, seconds: 14, betu: { ok: true }, sablon: o.sablon }; },
  ...extra
});
const nemaNaplo = () => {};
try {
  hivas.length = 0;
  const r = await utmutatoRenderelo({ cikkek: [cikkMinta], regi: regiRender, motion: hamisMotion(), naplo: nemaNaplo })([], { out: 'x\\shorts\\' + cikkMinta.slug + '.mp4', workDir: 'w', kepUt: 'k.jpg' });
  assert.equal(hivas[0][0], 'motion', 'útmutató-videóra nem a motion Reel készült (Windows-útvonal)');
  assert.ok(SABLONOK.includes(r.sablon));
  hivas.length = 0;
  const bukik = hamisMotion({ renderMotionReel: async () => { throw new Error('Edge 403'); } });
  const r2 = await utmutatoRenderelo({ cikkek: [cikkMinta], regi: regiRender, motion: bukik, naplo: nemaNaplo })([], { out: '/x/' + cikkMinta.slug + '.mp4' });
  assert.deepEqual(hivas.map(h => h[0]), ['regi'], 'motion-hibánál nem a régi Reel készült');
  assert.equal(r2.seconds, 30);
  hivas.length = 0;
  await utmutatoRenderelo({ cikkek: [cikkMinta], regi: regiRender, motion: hamisMotion(), naplo: nemaNaplo })([], { out: '/x/packs-promo.mp4', kepUtak: ['a', 'b'] });
  await utmutatoRenderelo({ cikkek: [cikkMinta], regi: regiRender, motion: hamisMotion(), naplo: nemaNaplo })([], { out: '/x/ismeretlen.mp4' });
  await utmutatoRenderelo({ cikkek: [cikkMinta], regi: regiRender, motion: hamisMotion({ MOTION_REEL_BE: false }), naplo: nemaNaplo })([], { out: '/x/' + cikkMinta.slug + '.mp4' });
  await utmutatoRenderelo({ cikkek: [{ ...cikkMinta, md: '---\ntitle: "X"\n---\n' }], regi: regiRender, motion: hamisMotion(), naplo: nemaNaplo })([], { out: '/x/' + cikkMinta.slug + '.mp4' });
  assert.deepEqual(hivas.map(h => h[0]), ['regi', 'regi', 'regi', 'regi'], 'reklám / ismeretlen / KI-kapcsoló / nem videózható → régi');
  assert.equal(await videoLepesDb(MINTAK[0].md, { cards: [1, 2, 3, 4, 5, 6] }), LEPES_DB);
  console.log('  ✅ váltó: útmutató → motion; hiba → régi; reklám / ismeretlen / KI / nem videózható → régi');
} catch (e) { hiba++; console.log('  ❌ váltó\n     ' + e.message); }

t('őr: a reel-post.js mindkét gyártó fázisa a váltón át renderel, a küldés rögzíti a sablont', () => {
  const rp = readFileSync(join(ROOT, 'core', 'reel-post.js'), 'utf-8');
  assert.equal((rp.match(/const renderVideo = utmutatoRenderelo\(/g) || []).length, 3, 'prepareReel + prepareTiktokExtra + prepareVideoPotlas (12-19)');
  assert.equal((rp.match(/videoSteps: await videoLepesDb\(/g) || []).length, 2, 'send + sendTiktokExtraFb');
  assert.match(rp, /cikk\._meta\.video_sablon = /);
});

console.log(`\n${hiba === 0 ? '✅' : '❌'} motion-reel.test: ${hiba} bukott`);
if (hiba) process.exit(1);
