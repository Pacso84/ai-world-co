// 🎬 A KREÁTOR-MŰHELY A MAI SZERKESZTŐT MUTATJA (2026-12-28)
// MIÉRT: a szerkesztő 12-17…12-27 között hét eszközt, fotó módot és új nevet kapott, a /creators viszont a régi „Videóvágót”
// ígérte három eszközzel, három nyelven — a user vette észre, egyetlen teszt sem nézte a két lapot EGYÜTT.
import assert from 'assert/strict';
import { readFileSync, existsSync, statSync } from 'fs';
import { vagoSzoveg } from './videovago-szoveg.js';
import { muhelyBeagyazva } from './videovago-oldal.js';
import { szerkesztoHtml, SZERKESZTO_BE } from './szerkeszto-oldal.js';
import { szerkesztoElrendezesEllenorzes } from './output-guard.js';
import { fotoResz } from './foto-oldal.js';

let ok = 0, bukott = 0;
const t = (nev, fn) => { try { fn(); ok++; console.log('  ✅ ' + nev); } catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const REGI = /videóvágó|video cutter|cortador de v[ií]deo/i;
const HIRDETES = '<ins class="adsbygoogle"></ins>';
const db = (re, x) => (x.match(re) || []).length;
const lap = ny => { const sz = vagoSzoveg(ny);
  return { sz, h: szerkesztoHtml(sz, { foto: fotoResz(ny), hirdetes: HIRDETES, beagyazva: muhelyBeagyazva(sz, { pbHref: '/pb', cimkeHref: '/ai-label' }) }) }; };
const panelek = h => [...h.matchAll(/<section class="sz-p [^>]*data-panel="([a-z]+)"/g)].map(m => m[1]);

t('a szerkesztő MAGÁN a műhely lapján ül, minden eszközével (user 12-28: „ugyanezen az oldalon”)', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const { sz, h } = lap(ny), kulon = szerkesztoHtml(sz, { foto: fotoResz(ny) });
    assert.ok(panelek(kulon).length >= 7, ny + ': a szerkesztő eszközei nem olvashatók ki');
    assert.deepEqual(panelek(h), panelek(kulon), ny + ': a műhely szerkesztőjéből hiányzik eszköz');
    const [app, csempe, hird] = [h.indexOf('id="szApp"'), h.indexOf('class="mh-lepesek"'), h.indexOf('adsbygoogle')];
    assert.ok(csempe > 0 && h.indexOf('<h1') < csempe && csempe < app && app < hird, ny + ': a sorrend nem fejléc → csempék → szerkesztő → hirdetés (user 12-28: különben nem olvassák el a lépéseket)');
    const ugras = h.indexOf('href="#szApp"');
    assert.ok(ugras > 0 && ugras < csempe, ny + ': a csempék fölött nincs ugrás a szerkesztőhöz');
    assert.equal(db(/<h1[\s>]/g, h), 1, ny + ': H1');
    assert.equal(szerkesztoElrendezesEllenorzes([{ f: ny, h }]), null, ny + ': a kimenet-őr szerint rossz az elrendezés');
    const idk = [...h.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(idk).size, idk.length, ny + ': kettős id');
  }
});

t('📢 EGY hirdetés, KÖZVETLENÜL a szerkesztő alatt (user 12-28); előtte csak az adatvédelmi sor, a haladó rész utána', () => {
  // Fölé nem kerülhet: a később betöltő / eltűnő reklám munka közben ellökné a gombokat → véletlen kattintás.
  for (const ny of ['en', 'hu', 'es']) {
    const { h } = lap(ny), hird = h.indexOf(HIRDETES), halado = h.indexOf('class="mh-halado"');
    assert.equal(db(/adsbygoogle/g, h), 1, ny + ': nem pontosan egy hirdetés');
    assert.match(h.slice(0, hird), /<p class="fx-priv">(?:(?!<\/p>)[\s\S])*<\/p>\s*$/, ny + ': a hirdetés előtt nem közvetlenül az adatvédelmi sor áll');
    assert.ok(hird > h.indexOf('id="szApp"') && halado > hird, ny + ': a haladó rész a szerkesztő és a hirdetés közé ékelődött');
  }
});

t('kilenc csempe; a szerkesztős lépések a lapon ülő szerkesztőre visznek, létező eszközre', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const { sz, h } = lap(ny), cs = [...h.matchAll(/<li class="mh-lepes"[^>]*>[\s\S]*?<\/li>/g)].map(m => m[0]);
    assert.equal(cs.length, 9, ny);
    assert.equal(/href="[^"]*video-cutter/.test(h), false, ny + ': a műhely másik oldalra küld a szerkesztőért');
    const kep = cs.map(c => (/<span class="mh-kocka"><img src="([^"]+)" alt="[^"]{5,}"/.exec(c) || [])[1]);
    assert.ok(new Set(kep).size === 9 && kep.every(k => k && existsSync(new URL('../website' + k, import.meta.url))), ny + ': nem mind a kilenc lépésnek van saját, létező képe');
    assert.ok(kep.reduce((o, k) => o + statSync(new URL('../website' + k, import.meta.url)).size, 0) < 300_000, 'a kilenc kép együtt túl nagy (telefonon lassú)');
    assert.ok(sz.muhely.kepJel && h.includes(sz.muhely.kepJel), ny + ': nincs jelölve, hogy a képek MI-vel készültek');
    assert.ok(/prefers-reduced-motion: no-preference\) \{\s*\.mh-lejatszik/.test(h), ny + ': a mozgás nem tiszteli a csökkentett mozgást');
    const eszk = [...h.matchAll(/href="#szApp" data-mh-eszk="([a-z]+)"/g)].map(m => m[1]);
    assert.deepEqual(eszk, ['zaj', 'csend', 'felirat'], ny);
    for (const e of eszk) assert.ok(panelek(h).includes(e), ny + ': nincs ilyen eszköz: ' + e);
    for (const c of cs) assert.ok(/<summary>[\s\S]*<h3>\d\. [^<]+<\/h3><span class="mh-elso">[^<]{20,}<\/span><\/summary>\s*<div class="mh-tobbi"><p>[^<]{20,}<\/p>/.test(c), ny + ': hiányos csempe');
    assert.ok(/details:not\(\[open\]\) \.mh-elso \{ display: none/.test(h) && /repeat\(20,/.test(h) && /max-width: 1023px\) \{ \.mh-lepesek \{ grid-template-columns: repeat\(3,/.test(h), ny + ': a lépések nem férnek ki gépen két sorban, telefonon 3 × 3-ban (user 12-28: „telefonon ez nagyon hosszú”)');
  }
});

t('a régi „Videóvágó” név sehol nincs a műhelyben, a kártyáin és az útmutatók ajánló linkjében', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const { sz, h } = lap(ny);
    for (const [hol, x] of [['lap', h], ['szöveg', JSON.stringify(sz.muhely)], ['ajánló link', sz.vago.tov]]) assert.equal((REGI.exec(x) || [])[0], undefined, ny + ' ' + hol + ': régi név');
  }
});

t('a build a szerkesztőt a műhelybe ágyazza, és a Rólunk lap is a mai nevet írja', () => {
  const b = readFileSync(new URL('../website/build.js', import.meta.url), 'utf8');
  const f = b.slice(b.indexOf('function buildCreatorsPage'), b.indexOf('function buildAiLabelPage'));
  assert.equal((REGI.exec((b.match(/aboutToolsP: '[^']*'/g) || []).join(' ')) || [])[0], undefined, 'a Rólunk lap a régi nevet írja');
  assert.ok(SZERKESZTO_BE && /beagyazva: muhelyBeagyazva\(sz/.test(f), 'a buildCreatorsPage nem ágyazza be a szerkesztőt');
  assert.ok(/for \(const dir of \[[^\]]*'muhely'/.test(b), 'a build nem másolja ki a lépések képeit');
});

t('a régi /video-cutter cím a műhely szerkesztőjéhez visz (user 12-28): 301 mindhárom nyelven, külön lap és sitemap-sor nélkül', () => {
  const b = readFileSync(new URL('../website/build.js', import.meta.url), 'utf8');
  assert.ok(b.includes("KREATOR_MUHELY_BE && SZERKESZTO_BE ? SITE_LANGS.flatMap(l => ['', '.html'].map(v => `${langPrefix(l)}/${VAGO_UTAK.vago}${v} ${langPrefix(l)}/${VAGO_UTAK.muhely}#szApp 301`))"), 'nincs átirányítás');
  assert.ok(/if \(KREATOR_MUHELY_BE && !SZERKESZTO_BE\) writeFileSync\(join\(outBase, VAGO_UTAK\.vago/.test(b), 'a régi lap is elkészül — a statikus fájl és a 301 ütközne');
  assert.ok(/Object\.values\(VAGO_UTAK\)\.filter\(u => !SZERKESZTO_BE \|\| u !== VAGO_UTAK\.vago\)\) sitemapUrls/.test(b), 'az átirányított cím a sitemapban');
  assert.ok(b.includes("SZERKESZTO_BE ? VAGO_UTAK.muhely + '#szApp' : VAGO_UTAK.vago}\">✂️"), 'az útmutatók linkje a régi címre visz');
});

console.log(`\n${ok} rendben, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
