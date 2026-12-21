// ===================================================================
// TESZT — kimenet-őr (a friss build ellenőrzése a deploy előtt)
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
// A miértet lásd a core/output-guard.js és a core/built-output.js fejlécében.
//
// KÉT RÉSZ:
//   1. A DÖNTÉSEK kitalált lapokon — minden lelet-kódra külön eset.
//   2. A BEKÖTÉS — a CI-lépés a build UTÁN és a deploy ELŐTT fut, a napi riport
//      olvassa a leletet, és a frissesség-térképben is ott van. A kimenetet
//      néző ellenőrzések pont azért voltak vakok, mert ROSSZ HELYEN futottak —
//      ezért a HELYÜKET is őrizzük, nem csak a tartalmukat.
// ===================================================================

import assert from 'assert/strict';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
// 🔴 IDŐ ELŐTTI KILÉPÉS-ŐR (2026-09-12). A tesztfuttató (core/run-tests.js)
// CSAK a kilépési kódot nézi. Ha a kimenet-őr parancssori része importkor
// lefutna, a `process.exit(0)` ezt a tesztet EGYETLEN állítás nélkül, ZÖLDEN
// lőné le — és a CI-ban is zöld maradna. Ezért az importot a figyelő UTÁN
// végezzük, és ha a teszt 0-val lép ki, de nem ért a végére, 1-re állítjuk.
let VEGE = false;
process.on('exit', (kod) => {
  if (!VEGE && kod === 0) {
    console.error('🔴 a teszt IDŐ ELŐTT, zölden lépett ki — a kimenet-őr parancssori része importkor lefutott?');
    process.exitCode = 1;
  }
});
const { kimenetEllenorzes, kozvetlenFuttatas, LINK_MAX, MIDREAD_MAX } = await import('./output-guard.js');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const forras = (p) => readFileSync(join(ROOT, p), 'utf-8').replace(/\r\n/g, '\n');
const kommentNelkul = (s) => s.split('\n').filter(x => !/^\s*\/\//.test(x)).join('\n');

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ✅ ' + name); };
console.log('🧪 kimenet-őr\n');

// --- KITALÁLT LAPOK -------------------------------------------------
// A hír és az útmutató tag- és osztálykészlete a műfaji elemek kivételével
// azonos, így a „tiszta" eset valóban tiszta, és minden teszt EGY hibát visz be.
const HIR = (i, extra = '') => ({ f: `hir-${i}.html`, h:
  '<article class="article"><div class="kozos">'
  + '<aside class="lede"><p>röviden</p></aside>'
  + '<aside class="midread"><a class="midread__link" href="valami">x</a></aside>'
  // a HÍRBEN a gyűjtő-link szándékos (user-döntés) — nem lelet
  + '<p><a class="guide-link" href="/tools#c-openai">ChatGPT</a></p>'
  + '</div>' + extra + '</article><footer class="site-footer"></footer>' });

const UTM = (i, { intro = '<aside class="lede"><p>röviden</p></aside>', dobozok = ['elso-cikk', 'masodik-cikk'],
  linkek = ['/article/kezdo-utmutato'], extra = '' } = {}) => ({ f: `utm-${i}.html`, h:
  '<article class="article guide"><div class="kozos">'
  + '<div class="g-intro">' + intro + '</div>'
  + '<div class="g-steps">'
  + dobozok.map(d => `<aside class="midread"><a class="midread__link" href="${d}">x</a></aside>`).join('')
  + '<p>' + linkek.map(u => `<a class="guide-link" href="${u}">termék</a>`).join(' ') + '</p>'
  + '</div></div>' + extra + '</article><footer class="site-footer"></footer>' });

const sok = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const tiszta = () => [...sok(60, i => HIR(i)), ...sok(60, i => UTM(i))];
const kodok = (e) => e.problems.map(p => p.code).sort();

t('tiszta kimenet → nincs lelet', () => {
  const e = kimenetEllenorzes(tiszta());
  assert.deepEqual(e.problems, [], JSON.stringify(e.problems));
  assert.deepEqual([e.hir, e.utmutato], [60, 60]);
});

t('túl kevés lap → KEVES_LAP (a „nem látott semmit" nem lehet „minden rendben")', () => {
  const e = kimenetEllenorzes([...sok(10, i => HIR(i)), ...sok(10, i => UTM(i))]);
  assert.ok(kodok(e).includes('KEVES_LAP'), JSON.stringify(kodok(e)));
});

t('🔴 csak a hírbe bekötött új funkció → PARITAS_CSAK_HIR', () => {
  const lapok = [...sok(60, i => HIR(i, '<div class="uj-funkcio"></div>')), ...sok(60, i => UTM(i))];
  assert.deepEqual(kodok(kimenetEllenorzes(lapok)), ['PARITAS_CSAK_HIR']);
});

t('a link-plafon túllépése → LINK_PLAFON', () => {
  const lapok = tiszta();
  lapok[70] = UTM(70, { linkek: ['/article/a', '/article/b', '/article/c'] });
  assert.equal(LINK_MAX, 2);
  assert.deepEqual(kodok(kimenetEllenorzes(lapok)), ['LINK_PLAFON']);
});

t('🔴 útmutatóból gyűjtőre vivő link → UTMUTATO_HUB_LINK (a hírben NEM lelet)', () => {
  const lapok = tiszta();
  lapok[61] = UTM(61, { linkek: ['/tools#c-openai'] });
  lapok[62] = UTM(62, { linkek: ['/hu/tools#c-google'] });
  const e = kimenetEllenorzes(lapok);
  assert.deepEqual(kodok(e), ['UTMUTATO_HUB_LINK']);
  assert.ok(e.problems[0].uzenet.startsWith('2 lap'), e.problems[0].uzenet);
});

t('csupasz idézetblokk a bevezetőben → CSUPASZ_IDEZET', () => {
  const lapok = tiszta();
  lapok[63] = UTM(63, { intro: '<blockquote><p>röviden</p></blockquote>' });
  assert.deepEqual(kodok(kimenetEllenorzes(lapok)), ['CSUPASZ_IDEZET']);
});

t('kettőnél több közép-doboz → MIDREAD_TOBB', () => {
  const lapok = tiszta();
  lapok[64] = UTM(64, { dobozok: ['a', 'b', 'c'] });
  assert.equal(MIDREAD_MAX, 2);
  assert.deepEqual(kodok(kimenetEllenorzes(lapok)), ['MIDREAD_TOBB']);
});

t('két doboz ugyanarra a cikkre → MIDREAD_UGYANAZ', () => {
  const lapok = tiszta();
  lapok[65] = UTM(65, { dobozok: ['ugyanaz', 'ugyanaz'] });
  assert.deepEqual(kodok(kimenetEllenorzes(lapok)), ['MIDREAD_UGYANAZ']);
});

t('a link-plafon a build.js értékével egyezik', () => {
  const m = /const GUIDE_LINK_MAX\s*=\s*(\d+)/.exec(kommentNelkul(forras('website/build.js')));
  assert.ok(m, 'nem találom a GUIDE_LINK_MAX-ot a build.js-ben');
  assert.equal(Number(m[1]), LINK_MAX, '🔴 a kimenet-őr plafonja eltér a build.js-étől');
});

t('🔴 importkor NEM fut le a parancssori rész', () => {
  // Ha lefutna, a `process.exit(0)` minden importáló tesztet ZÖLDEN lelőne,
  // egyetlen állítás nélkül.
  assert.equal(kozvetlenFuttatas('/home/runner/work/x/core/output-guard.js'), true);
  // Windows-alakú, fordított perjeles út — SZÁNDÉKOSAN meghajtóbetű NÉLKÜL:
  // a core/test-hygiene.test.js tiltja (Linuxon relatív mappa lenne belőle).
  assert.equal(kozvetlenFuttatas('\\work\\ai-world-co\\core\\output-guard.js'), true);
  assert.equal(kozvetlenFuttatas('/x/core/output-guard.test.js'), false);
  assert.equal(kozvetlenFuttatas('/x/core/run-tests.js'), false);
  assert.equal(kozvetlenFuttatas(undefined), false);
});

// --- A BEKÖTÉS ------------------------------------------------------
t('🔌 CI: a lépés a build UTÁN és a deploy ELŐTT fut', () => {
  const yml = forras('.github/workflows/auto.yml');
  const iTeszt = yml.indexOf('run: node core/run-tests.js');
  const iBuild = yml.indexOf('- name: Weboldal build');
  const iOr = yml.indexOf('run: node core/output-guard.js');
  const iDeploy = yml.indexOf('- name: Deploy — Cloudflare Pages');
  assert.ok(iOr > 0, '🔴 nincs kimenet-őr lépés a CI-ban');
  assert.ok(iBuild > 0 && iOr > iBuild, '🔴 a kimenet-őr a build ELŐTT fut — nincs mit néznie');
  assert.ok(iDeploy > iOr, '🔴 a kimenet-őr a deploy UTÁN fut — a hiba már kint van, mire szól');
  // és ez az oka, hogy egyáltalán kell: a tesztek a build ELŐTT futnak
  assert.ok(iTeszt > 0 && iTeszt < iBuild, 'megváltozott a tesztlépés helye — nézd át, kell-e még ez a lépés');
  const lepes = yml.slice(yml.lastIndexOf('- name:', iOr), iOr + 60);
  assert.ok(/if: always\(\) && steps\.build\.outcome == 'success'/.test(lepes), '🔴 hiányzik a sikeres-build feltétel');
  assert.ok(/node core\/output-guard\.js \|\| true/.test(lepes), '🔴 a lépés megállíthatná a kiadást (`|| true` hiányzik)');
});

t('🔌 napi riport: olvassa a leletet, és a frissesség-térképben is ott van', () => {
  const dr = kommentNelkul(forras('core/daily-report.js'));
  assert.ok(/'output-guard\.json': 'kimenet'/.test(dr),
    '🔴 nincs a frissesség-térképben — a „nem futott le" azonos lenne a „minden rendben"-nel');
  assert.ok(/readFileSync\(join\(ROOT, 'memory', 'output-guard\.json'\)/.test(dr), '🔴 a riport nem olvassa');
  // 11-05: a lelet-sort a report-lines.js kimenetOrSor(og)-ja írja (közérthető elemnevekkel)
  assert.ok((/og\.problems/.test(dr) || /kimenetOrSor\(og\)/.test(dr)) && /og\.megjavult/.test(dr), '🔴 a riport nem írja ki a leletet');
});

// ── 🔎 SEO_FEJ_ELTER (2026-11-25): az SEO-agent leírása július óta NEM jutott ki, és senki nem vette észre ──
const { seoFejEllenorzes } = await import('./output-guard.js');
const seoLap = (slug, titleTag, metaDesc) => ({ f: slug + '.html', h: `<html><head><title>${titleTag}</title>\n  <meta name="description" content="${metaDesc}"></head></html>` });
const SEO_ELV = new Map([['meet', { titleTag: 'Where to Find Google Meet Recordings', metaDesc: 'Google Meet saves recordings in Drive.' }]]);
t('SEO: egyező <title> + leírás → nincs lelet', () => {
  assert.equal(seoFejEllenorzes([seoLap('meet', 'Where to Find Google Meet Recordings', 'Google Meet saves recordings in Drive.')], SEO_ELV), null);
});
t('🔴 SEO: más van kint, mint az SEO-agent címe → SEO_FEJ_ELTER', () => {
  const r = seoFejEllenorzes([seoLap('meet', 'How to Find Your Google Meet Recordings', 'Google Meet saves recordings in Drive.')], SEO_ELV);
  assert.equal(r?.code, 'SEO_FEJ_ELTER');
  assert.match(r.uzenet, /nem az SEO-agent/);
});
t('🔴 SEO: a leírás tér el → SEO_FEJ_ELTER', () => {
  assert.equal(seoFejEllenorzes([seoLap('meet', 'Where to Find Google Meet Recordings', 'Valami más.')], SEO_ELV)?.code, 'SEO_FEJ_ELTER');
});
t('SEO: „&” és idézőjel a címben — a build escape-jével egyezik → nincs lelet', () => {
  const elv = new Map([['x', { titleTag: 'Notes & "Recaps" in Meet', metaDesc: 'A & B <ok>' }]]);
  assert.equal(seoFejEllenorzes([seoLap('x', 'Notes &amp; &quot;Recaps&quot; in Meet', 'A &amp; B &lt;ok&gt;')], elv), null);
});
t('SEO: üres elvárás-lista / hiányzó lap → nincs lelet', () => {
  assert.equal(seoFejEllenorzes([seoLap('meet', 'a', 'b')], new Map()), null);
  assert.equal(seoFejEllenorzes([], SEO_ELV), null);
});
t('SEO: hu/article/<slug> kulcs a hu lapra illeszkedik, az angol kulcs nem keveredik vele', () => {
  const lapok = [{ f: 'hu/article/s1.html', h: '<title>Jó cím — AI WORLD HQ</title><meta name="description" content="Jó leírás">' }];
  assert.equal(seoFejEllenorzes(lapok, new Map([['hu/article/s1', { titleTag: 'Jó cím — AI WORLD HQ', metaDesc: 'Jó leírás' }]])), null);
  assert.equal(seoFejEllenorzes(lapok, new Map([['hu/article/s1', { titleTag: 'Más', metaDesc: 'Jó leírás' }]]))?.code, 'SEO_FEJ_ELTER');
  assert.equal(seoFejEllenorzes(lapok, new Map([['s1', { titleTag: 'Más', metaDesc: 'Más' }]])), null);
});
t('🔌 SEO: a CLI a hu/es lapokat is olvassa, és ugyanazt a keresoForditott-döntést használja, mint a build; a kimenet-őr csak az angolt kapja', () => {
  const og = kommentNelkul(forras('core/output-guard.js'));
  assert.match(og, /keresoForditott/);
  assert.match(og, /'public', nyelv, 'article'/);
  assert.ok(og.includes("f: `${nyelv}/article/${f}`"));
  assert.ok(og.includes("kimenetEllenorzes(lapok)"));
  assert.ok(og.includes("seoFejEllenorzes(seoLapok, elvart)"));
});

// --- 📘 CSOMAG-SZÁMOK ÉS -NYELV (2026-12-10) -------------------------
// A VALÓDI hibás kimenet: az élő /packs lap két kártyája és egy élő magyar útmutató csomag-sora
// (letöltve 12-10-én, a javítás előtt). A régi szövegre jeleznie KELL, az újra (a forrásból) nem.
{
  const { csomagEllenorzes } = await import('./output-guard.js');
  const { csomagSzoveg, PACKS_UI } = await import('./packs-text.js');
  const { DB_MINI } = await import('./ebook-pack.js');
  const kartya = (big, igeret, meta) => `<article class="packs__item${big ? ' packs__item--big' : ''}">
      <h2 class="packs__name">x</h2>
      <p class="packs__promise">${igeret}</p>
      <p class="packs__meta">${meta}</p>
      <p class="packs__price">Free</p>
    </article>`;
  const MUNKA = kartya(false, 'Email replies, meeting notes, resumes, and interview practice, step by step.', '30 guides · 149 pages · PDF');
  const REGI_NAGY = kartya(true, 'All eight packs in one file: every subject, one download.', '370 guides · 1698 pages · PDF');
  const REGI_HU_SOR = '<p class="pack-foot">📘 Egyben is jó lenne? <a href="/hu/packs" title="Pénz és papírmunka — az AI-csomag">Pénz és papírmunka — az AI-csomag (20 útmutató, ingyenes, nyomtatható PDF)</a></p>';
  const o = { dbMini: DB_MINI, huPdf: false };

  t('📘 a régi (élő, 12-10) gyűjtemény-kártya → CSOMAG_GYUJTEMENY_SZAM', () => {
    const l = csomagEllenorzes([{ f: 'packs.html', h: MUNKA + REGI_NAGY }], o);
    assert.deepEqual(l.map(x => x.code), ['CSOMAG_GYUJTEMENY_SZAM']);
  });
  t('📘 az új szöveg (forrásból, 3 nyelv) → nincs lelet; egyenlő összegnél a régi szöveg sem lelet', () => {
    for (const [ny, f] of [['en', 'packs.html'], ['hu', 'hu/packs.html'], ['es', 'es/packs.html']]) {
      const uj = kartya(true, csomagSzoveg('all', ny).igeret, '370 guides · 1698 pages · PDF');
      assert.deepEqual(csomagEllenorzes([{ f, h: MUNKA + uj }], o), [], ny);
    }
    assert.deepEqual(csomagEllenorzes([{ f: 'packs.html', h: MUNKA + REGI_NAGY.replace('370 guides', '30 guides') }], o), []);
  });
  t('📘 a régi (élő) magyar csomag-sor → CSOMAG_NYELV_HU; az új forrás-szöveg és a meglévő hu PDF → nincs', () => {
    assert.deepEqual(csomagEllenorzes([{ f: 'hu/article/a.html', h: REGI_HU_SOR }], o).map(x => x.code), ['CSOMAG_NYELV_HU']);
    const uj = REGI_HU_SOR.replace('(20 útmutató, ingyenes, nyomtatható PDF)', PACKS_UI.hu.packsFootMore.replace('{name}', '').replace('{n}', '20'));
    assert.deepEqual(csomagEllenorzes([{ f: 'hu/article/a.html', h: uj }], o), []);
    assert.deepEqual(csomagEllenorzes([{ f: 'hu/article/a.html', h: REGI_HU_SOR }], { ...o, huPdf: true }), []);
    assert.deepEqual(csomagEllenorzes([{ f: 'article/a.html', h: REGI_HU_SOR }], o), [], 'angol lapon nem kell');
  });
  t('📘 a csomag-őr be van kötve a parancssori futásba (DB_MINI + hu PDF a lemezről)', () => {
    const og = forras('core/output-guard.js');
    assert.ok(og.includes('csomagEllenorzes(minden, { dbMini: DB_MINI, huPdf })'));
  });
}

// --- 🔥 /trending FEJLÉC (2026-12-10) — a valódi élő lead (12-10, javítás előtt) -----------------
{
  const { trendFejlecEllenorzes } = await import('./output-guard.js');
  const REGI_LEAD = '<p class="lh-lead">Every day we pick one thing people are searching for about AI and answer it with a step-by-step guide. This list only ever shows the last 7 days.</p>';
  const UJRA = '<p class="tr-again">Trending again</p>';
  const b = forras('website/build.js');
  const trTag = ny => { const s = b.match(/trTag: '([^']+)'/g)[['en', 'hu', 'es'].indexOf(ny)]; return s.slice(8, -1); };
  const trAgain = ny => b.match(/trAgain: '([^']+)'/g)[['en', 'hu', 'es'].indexOf(ny)].slice(10, -1);
  t('🔥 a régi (élő) /trending lead + „Trending again” elem → TREND_FEJLEC_UJRA', () => {
    assert.equal(trendFejlecEllenorzes([{ f: 'trending.html', h: REGI_LEAD + UJRA }])?.code, 'TREND_FEJLEC_UJRA');
    assert.equal(trendFejlecEllenorzes([{ f: 'trending.html', h: REGI_LEAD }]), null, 'újra-felkapott elem nélkül nem lelet');
  });
  t('🔥 az új lead (build.js forrásból, 3 nyelv) megnevezi a jelölést → nincs lelet', () => {
    for (const [ny, f] of [['en', 'trending.html'], ['hu', 'hu/trending.html'], ['es', 'es/trending.html']]) {
      const h = `<p class="lh-lead">${trTag(ny)}</p><p class="tr-again">${trAgain(ny)}</p>`;
      assert.equal(trendFejlecEllenorzes([{ f, h }]), null, ny + ': ' + trTag(ny));
    }
  });
  t('🔥 a trend-fejléc őre be van kötve a parancssori futásba', () => {
    assert.ok(forras('core/output-guard.js').includes('trendFejlecEllenorzes(minden)'));
  });
}

// --- 🪟 SZERKESZTŐABLAK ELRENDEZÉSE (2026-12-21, végső átnézés M2) — a VALÓDI szerkesztő-HTML-lel (szerkesztoHtml) és a VALÓDI
// hirdetés-blokkal (hirdetesBlokk); a kapcsoló (SZERKESZTO_BE) ettől KI marad, az őr csak a szerkesztőt adó lapon szól ---------------
{
  const { szerkesztoElrendezesEllenorzes } = await import('./output-guard.js');
  const { szerkesztoHtml, SZERKESZTO_BE } = await import('./szerkeszto-oldal.js');
  const { vagoHtml } = await import('./videovago-oldal.js');
  const { vagoSzoveg } = await import('./videovago-szoveg.js');
  const { hirdetesBlokk } = await import('./ads.js');
  const HIRD = { be: true, slot: '1234567890', kliens: 'ca-pub-0000000000000000' };
  const keret = torzs => `<!DOCTYPE html><html><head><title>x</title></head><body><header class="site-header"><a href="/">AI World HQ</a></header><main>${torzs}</main></body></html>`;
  const opts = ny => ({ lp: ny === 'en' ? '' : '/' + ny, hirdetes: hirdetesBlokk(HIRD, ny) });
  const lap = ny => keret(szerkesztoHtml(vagoSzoveg(ny), opts(ny)));
  const fajl = ny => (ny === 'en' ? '' : ny + '/') + 'video-cutter.html';
  t('🪟 a valódi szerkesztő-lap (3 nyelv, valódi hirdetés-blokkal): fejléc → szerkesztőablak → EGY hirdetés → nincs lelet', () => {
    assert.equal(SZERKESZTO_BE, false, 'a kapcsoló KI marad');
    const lapok = ['en', 'hu', 'es'].map(ny => ({ f: fajl(ny), h: lap(ny) }));
    for (const { h } of lapok) assert.equal((h.match(/<ins\b[^>]*class="adsbygoogle/g) || []).length, 1, 'a próbalapon tényleg van hirdetés');
    assert.equal(szerkesztoElrendezesEllenorzes(lapok), null);
    assert.equal(szerkesztoElrendezesEllenorzes([{ f: 'video-cutter.html', h: keret(szerkesztoHtml(vagoSzoveg('en'), { lp: '' })) }]), null, 'hirdetés nélkül (AdSense KI) nem lelet');
  });
  t('🪟 a régi lap (vagoHtml, kapcsoló KI) és a többi lap nem érintett', () => {
    assert.equal(szerkesztoElrendezesEllenorzes([{ f: 'video-cutter.html', h: keret(vagoHtml(vagoSzoveg('en'), opts('en'))) }, { f: 'index.html', h: keret('<h1>x</h1>' + hirdetesBlokk(HIRD, 'en')) }]), null);
  });
  t('🪟 elrontott szerkesztő-lap → SZERKESZTO_ELRENDEZES: hirdetés a munkaterületben, két hirdetés, fejléc a szerkesztőablak után', () => {
    const jo = lap('hu'), ad = hirdetesBlokk(HIRD, 'hu');
    const nyito = jo.indexOf('>', jo.indexOf('id="szApp"')) + 1;
    const rossz = {
      'hirdetés a munkaterületben': keret(szerkesztoHtml(vagoSzoveg('hu'), { lp: '/hu' })).replace(/(id="szApp"[^>]*>)/, '$1' + ad),
      'hirdetés a szerkesztőablak előtt': jo.replace(ad, '').replace('<div id="vgApp">', ad + '<div id="vgApp">'),
      'két hirdetés': jo.slice(0, nyito) + jo.slice(nyito).replace('<p class="sz-lab">', ad + '<p class="sz-lab">'),
      'fejléc a szerkesztőablak után': (() => { const m = jo.match(/<section class="fx-top sz-top">[\s\S]*?<\/section>/)[0]; return jo.replace(m, '').replace('<p class="fx-priv">', m + '<p class="fx-priv">'); })()
    };
    for (const [nev, h] of Object.entries(rossz)) {
      assert.notEqual(h, jo, nev + ': a rontás megtörtént');
      const l = szerkesztoElrendezesEllenorzes([{ f: 'hu/video-cutter.html', h }]);
      assert.equal(l?.code, 'SZERKESZTO_ELRENDEZES', nev);
      assert.ok(l.pelda[0].startsWith('hu/video-cutter.html'), nev);
    }
    assert.match(szerkesztoElrendezesEllenorzes([{ f: 'a.html', h: rossz['két hirdetés'] }]).uzenet, /2 hirdetés/);
  });
  t('🪟 a szerkesztő-elrendezés őre be van kötve a parancssori futásba (minden kiépített lapon)', () => {
    assert.ok(forras('core/output-guard.js').includes('szerkesztoElrendezesEllenorzes(minden)'));
  });
}

VEGE = true;
console.log(`\n✅ ${pass} teszt rendben`);
