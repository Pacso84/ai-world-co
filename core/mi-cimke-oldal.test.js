// 🏷️ „Kell-e MI-címke?” segítő (/ai-label) — tesztek (2026-12-08). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/specs/2026-12-08-mi-cimke-segito-design.md
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { MI_CIMKE_BE, MI_CIMKE_UT, miCimkeHtml } from './mi-cimke-oldal.js';
import { MI_CIMKE_SZ, miCimkeSzoveg, ITELET, HELYZETEK, PLATFORMOK, FORRASOK, ELLENORIZVE } from './mi-cimke-szoveg.js';
import { muhelyHtml } from './videovago-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';
import { vanAr } from './ar-tilalom.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BUILD = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
let pass = 0;
const t = (nev, fn) => { fn(); pass++; console.log('  ✅ ' + nev); };
const HIRDETES = '<div class="ad">X</div>';
const db = (re, s) => (s.match(re) || []).length;
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

console.log('\n🧪 mi-cimke-oldal');

t('🔒 a kapcsoló BE (user 12-09: „igen kapcsoljuk de tudod teszt verzió azt kell kiirni”), az útvonal ai-label', () => {
  assert.equal(MI_CIMKE_BE, true, 'a user 12-09-én jóváhagyta; kikapcsolni csak user-döntéssel');
  // 🧪 a próbaverzió-jelzés élesben kötelező, mindhárom nyelven, a H1 felett
  for (const ny of ['en', 'hu', 'es']) {
    const sz = miCimkeSzoveg(ny), html = miCimkeHtml(sz, {});
    assert.match(sz.beta, ny === 'hu' ? /Próbaverzió/ : ny === 'es' ? /Versión de prueba/ : /Beta/, ny + ': próbaverzió-szöveg');
    assert.ok(html.indexOf('class="fx-beta"') > -1 && html.indexOf('class="fx-beta"') < html.indexOf('<h1'), ny + ': a jelzés a H1 felett');
  }
  assert.equal(MI_CIMKE_UT, 'ai-label');
});

t('⚖️ minden helyzet × platform ítélete érvényes; a forrás mindháromnál hivatalos https-link', () => {
  assert.deepEqual(Object.keys(ITELET), HELYZETEK);
  for (const h of HELYZETEK) for (const p of PLATFORMOK)
    assert.ok(['igen', 'nem', 'kerdeses'].includes(ITELET[h][p]), `${h}/${p}`);
  assert.match(FORRASOK.youtube, /^https:\/\/support\.google\.com\/youtube\//);
  assert.match(FORRASOK.tiktok, /^https:\/\/www\.tiktok\.com\/creator-academy\//);
  assert.match(FORRASOK.meta, /^https:\/\/about\.fb\.com\//);
  assert.match(ELLENORIZVE, /^\d{4}-\d{2}-\d{2}$/);
});

t('📜 a kimondott forrás-ítéletek (12-08-án olvasva) nem csúsztak el', () => {
  // YouTube: saját hang klónozása NEM kell (szó szerint a listán); TikTok: általános TTS NEM kell; anime NEM kell
  assert.equal(ITELET.sajathang.youtube, 'nem');
  assert.equal(ITELET.narrator.tiktok, 'nem');
  assert.equal(ITELET.zene.youtube, 'igen');
  for (const p of PLATFORMOK) { assert.equal(ITELET.arc[p], 'igen'); assert.equal(ITELET.rajz[p], 'nem'); }
});

t('🌐 mindhárom nyelv teljes, ugyanazokkal a kulcsokkal', () => {
  for (const [ny, sz] of Object.entries(MI_CIMKE_SZ)) {
    for (const h of HELYZETEK) {
      assert.ok(sz.helyzet[h], `${ny}: helyzet ${h}`);
      for (const p of PLATFORMOK) assert.ok(sz.ok[h]?.[p], `${ny}: ok ${h}/${p}`);
    }
    for (const p of PLATFORMOK) { assert.ok(sz.hogyan[p] && sz.ha[p] && sz.platform[p], `${ny}: ${p}`); }
    for (const k of ['igen', 'nem', 'kerdeses']) assert.ok(sz.itelet[k], `${ny}: itelet ${k}`);
    assert.equal(typeof sz.ellenorizve, 'function');
  }
  assert.equal(miCimkeSzoveg('xx'), MI_CIMKE_SZ.en, 'ismeretlen nyelv → angol');
});

t('🇭🇺🇪🇸 a hu/es szövegben nincs angol mondat (a felületi szavak csak idézőjelben)', () => {
  const angol = /\b(the|and|you|your|with|label it|post|this|that|are)\b/i;   // az „is” magyar szó is
  for (const ny of ['hu', 'es']) {
    const sz = MI_CIMKE_SZ[ny];
    const szovegek = [sz.title, sz.meta, sz.h1, sz.lead, sz.s1, sz.s2, sz.valassz, sz.tipp, sz.ellenorizve('X'),
      ...Object.values(sz.helyzet), ...Object.values(sz.itelet), ...Object.values(sz.hogyan), ...Object.values(sz.ha),
      ...HELYZETEK.flatMap(h => Object.values(sz.ok[h]))];
    for (const s of szovegek) {
      const idezet_nelkul = s.replace(/„[^”]*”|«[^»]*»|“[^”]*”/g, ' ').replace(/YouTube Studi\w*|YouTube|TikTok|Instagram|Facebook|Meta/g, ' ');
      assert.ok(!angol.test(idezet_nelkul), `${ny}: angolnak tűnő szó: „${s.slice(0, 80)}…”`);
    }
  }
});

t('🚫 a Meta „hogyan” sora NEM talál ki gombnevet (nincs olvasható hivatalos lépéssor)', () => {
  for (const sz of Object.values(MI_CIMKE_SZ)) assert.ok(!/[„“«]/.test(sz.hogyan.meta), sz.hogyan.meta);
});

t('💵 ár nincs a szövegben (ártilalom)', () => {
  for (const sz of Object.values(MI_CIMKE_SZ)) {
    const minden = JSON.stringify(sz);
    assert.equal(vanAr(minden), false);
  }
});

for (const ny of ['en', 'hu', 'es']) {
  const sz = miCimkeSzoveg(ny);
  const html = miCimkeHtml(sz, { lp: ny === 'en' ? '' : '/' + ny, hirdetes: HIRDETES, muhelyHref: '/creators' });
  t(`🏷️ ${ny}: 1 H1, 1 hirdetés az eszköz ALATT, próbaverzió-jelzés, 9 választó + 27 kártya`, () => {
    assert.equal(db(/<h1[\s>]/g, html), 1);
    assert.equal(db(/class="ad"/g, html), 1);
    assert.ok(html.indexOf(HIRDETES) > html.indexOf('id="mcEredmeny"'), 'a hirdetés az eredmény alatt');
    assert.ok(html.includes('<span class="fx-beta">🧪 ' + sz.beta + '</span>'), 'próbaverzió-jelzés');
    assert.ok(html.includes('class="fx-akta"'), 'papírlapos fejléc');
    assert.equal(db(/<input type="radio" class="mc-radio"/g, html), HELYZETEK.length);
    assert.equal(db(/<article class="mc-kartya/g, html), HELYZETEK.length * PLATFORMOK.length);
    for (const h of HELYZETEK) {
      assert.ok(html.includes(`#mcH-${h}:checked ~ .mc-l2 .mc-ered--${h}`), 'CSS-választó: ' + h);
      assert.equal(db(new RegExp(`<label class="mc-csempe" for="mcH-${h}">`, 'g'), html), 1);
    }
    for (const p of PLATFORMOK) assert.ok(html.includes(`href="${FORRASOK[p].replace(/&/g, '&amp;')}"`), 'forráslink: ' + p);
    assert.ok(html.includes('href="/creators"'), 'vissza a műhelyhez');
  });
}

t('❗ az ítélet előtt NINCS kérdőjelnek látszó ikon (user 12-08: „a nincs kimondva mért van a kérdőjel a mondat elején? ez így nem helyes!”)', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const html = miCimkeHtml(miCimkeSzoveg(ny), {});
    assert.ok(!/[❓❔?¿]\s*<|[❓❔]/.test(html.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, '').match(/<p class="mc-itelet[^"]*">[^<]*<\/p>|<i>[^<]*<\/i>/g).join('')), ny + ': kérdőjeles ikon az ítéletben');
    assert.ok(html.includes('⚠️ ' + miCimkeSzoveg(ny).itelet.kerdeses), ny + ': a „nincs kimondva” ítélet ⚠️-tel');
  }
});

t('📜 a beágyazott szkript ES5 (régi FB-böngésző), és csak görget', () => {
  const html = miCimkeHtml(miCimkeSzoveg('en'), {});
  const szkript = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  assert.ok(szkript.length > 0);
  assert.ok(!/=>|\blet\b|\bconst\b|`|\?\./.test(szkript), 'nem ES5');
  assert.ok(!/fetch|XMLHttpRequest|localStorage|cookie/.test(szkript), 'nem tölt le, nem tárol');
});

t('🧩 a műhely 8. lépésének gombja CSAK cimkeHref mellett van', () => {
  const sz = vagoSzoveg('hu');
  const nelkul = muhelyHtml(sz, { vagoHref: '/hu/video-cutter', pbHref: '/hu/prompt-builder' });
  assert.ok(!nelkul.includes(sz.muhely.cimkeBtn), 'kapcsoló nélkül nincs gomb');
  assert.ok(!/href="undefined"|href=""/.test(nelkul), 'nincs üres link');
  const vel = muhelyHtml(sz, { vagoHref: '/hu/video-cutter', pbHref: '/hu/prompt-builder', cimkeHref: '/hu/ai-label' });
  assert.ok(vel.includes('href="/hu/ai-label"') && vel.includes(sz.muhely.cimkeBtn));
  for (const ny of ['en', 'hu', 'es']) assert.ok(vagoSzoveg(ny).muhely.cimkeBtn, ny + ': cimkeBtn');
});

t('🔌 a build a lapot, a sitemap-sort és a műhely-gombot CSAK a MI_CIMKE_BE mögött adja', () => {
  assert.ok(/import \{[^}]*MI_CIMKE_BE[^}]*\} from '\.\.\/core\/mi-cimke-oldal\.js'/.test(BUILD), 'a build nem importálja a kapcsolót');
  const sorok = BUILD.split('\n').filter(l => /MI_CIMKE_UT/.test(l) && /writeFileSync|sitemapUrls\.push|cimkeHref/.test(l));
  assert.ok(sorok.length >= 3, 'hiányzik egy bekötés: ' + sorok.length);
  for (const l of sorok) assert.ok(/MI_CIMKE_BE/.test(l), 'kapcsoló nélküli sor: ' + l.trim());
});

// 🎨 12-09 DIZÁJN-ÁTNÉZÉS (user: „használjunk dizájn tervezőt!”) — a mért hibák ne térhessenek vissza.
const stilus = ny => miCimkeHtml(miCimkeSzoveg(ny), {}).match(/<style id="mcCss">([\s\S]*?)<\/style>/)[1];
const blokkja = (html, h) => html.split(`<div class="mc-ered mc-ered--${h}">`)[1].split('<article')[0];

t('🔤 nincs dupla pont a dátum után (hu: „2026. december 8.. Ezek” — valódi hiba az előnézetben)', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const txt = miCimkeHtml(miCimkeSzoveg(ny), {}).replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>/g, ' ');
    assert.ok(!/[^.]\.\.(?!\.)/.test(txt), ny + ': dupla pont: ' + (txt.match(/.{30}[^.]\.\.(?!\.).{10}/) || [''])[0]);
  }
});

t('🏷️ az ítélet a kártya legerősebb eleme: színezett sáv ítélet szerinti osztállyal, ≥ 19px', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const html = miCimkeHtml(miCimkeSzoveg(ny), {});
    for (const h of HELYZETEK) for (const p of PLATFORMOK)
      assert.ok(html.includes(`id="mcK-${h}-${p}"`), ny + ': kártya-azonosító ' + h + '/' + p);
    assert.equal(db(/<p class="mc-itelet mc-itelet--(igen|nem|kerdeses)">/g, html), HELYZETEK.length * PLATFORMOK.length, ny);
  }
  const fs = Number((stilus('en').match(/\.mc-itelet \{[^}]*font-size: (\d+)px/) || [])[1]);
  assert.ok(fs >= 19, 'az ítélet betűmérete ≥ 19px (most ' + fs + ')');
});

t('↩️ az eredmény megmondja, mit választottál, és visszavisz a választóhoz', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const sz = miCimkeSzoveg(ny);
    const html = miCimkeHtml(sz, {});
    assert.ok(sz.masik, ny + ': masik szöveg');
    for (const h of HELYZETEK) {
      const b = blokkja(html, h);
      assert.ok(b.includes(esc(sz.helyzet[h])), ny + ': a választás nincs kiírva: ' + h);
      assert.ok(b.includes('href="#mcS1"') && b.includes(esc(sz.masik)), ny + ': nincs vissza-link: ' + h);
    }
  }
});

t('📱 keskeny kijelzőn összefoglaló: a 3 ítélet egy pillantásra, soronként a részletekhez ugrik', () => {
  const html = miCimkeHtml(miCimkeSzoveg('hu'), {});
  for (const h of HELYZETEK) for (const p of PLATFORMOK)
    assert.ok(blokkja(html, h).includes(`href="#mcK-${h}-${p}"`), 'összefoglaló-sor: ' + h + '/' + p);
  const c = stilus('hu');
  assert.ok(/\.mc-osszegzo \{[^}]*display: none/.test(c), 'asztalon rejtve');
  assert.ok(/@media \(max-width: 760px\) \{[^\n]*\.mc-osszegzo \{ display: grid/.test(c), 'mobilon látszik');
  assert.ok(/\.mc-osszegzo a \{[^}]*min-height: (4[4-9]|[5-9]\d)px/.test(c), 'koppintási cél ≥ 44px');
});

t('🌗 kontraszt: a halvány --muted nem szövegszín (2,6–2,9:1 volt), ALL CAPS címke nincs, a forráslink nem halvány zsálya', () => {
  const c = stilus('en');
  assert.ok(!/[;{ ]color: var\(--muted/.test(c), 'szöveg --muted színnel');
  assert.ok(!/text-transform: uppercase/.test(c), 'csupa nagybetűs címke');
  assert.ok(!/\.mc-kartya a \{[^}]*color: var\(--accent,/.test(c), 'a forráslink halvány zsályazöld (3,7:1)');
});

t('🔒 12-28: TikTok — magánszemély képmása beleegyezés nélkül címkével sem megy (3 nyelven kiírva)', () => {
  for (const [l, re] of [['en', /without their consent/], ['hu', /beleegyezése nélkül/], ['es', /sin su consentimiento/]]) assert.match(miCimkeSzoveg(l).ok.arc.tiktok, re, l);
});

console.log('\n✅ mi-cimke-oldal.test: mind a ' + pass + ' eset rendben');
