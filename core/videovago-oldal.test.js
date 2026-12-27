// 🎬 Videóvágó — az eszközoldal (/video-cutter) tesztjei (2026-12-05, Task 5). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 5)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { vagoHtml, muhelyHtml, VAGO_UTAK, KREATOR_MUHELY_BE } from './videovago-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';
import * as VO from './videovago-oldal.js';
import { eszkozSavHtml } from './ingyenes-eszkozok.js';
import { ESZKOZ_SZ } from './ingyenes-eszkozok-szoveg.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const jobb = [];
const t = (nev, fn) => { jobb.push((async () => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } })()); };

const HIRDETES = '<div class="ad">X</div>';
const html = vagoHtml(vagoSzoveg('en'), { lp: '', hirdetes: HIRDETES });
const db = (re, s = html) => (s.match(re) || []).length;
// a beágyazott, NEM modul és NEM JSON szkript(ek): a `<script>` attribútum nélkül
const betolto = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);

console.log('\n🧪 videovago-oldal');

t('🧪 próbaverzió-jelzés mindkét lapon, mindhárom nyelven (user 12-07)', () => {
  const vart = { en: 'Beta · still in development', hu: 'Próbaverzió · fejlesztés alatt', es: 'Versión de prueba · en desarrollo' };
  for (const [ny, szoveg] of Object.entries(vart)) {
    const sz = vagoSzoveg(ny);
    assert.equal(sz.beta, szoveg, ny);
    const jel = '<span class="fx-beta">🧪 ' + szoveg + '</span>';
    assert.ok(vagoHtml(sz, {}).includes(jel), ny + ': a vágón nincs próbaverzió-jelzés');
    assert.ok(muhelyHtml(sz, {}).includes(jel), ny + ': a műhelyen nincs próbaverzió-jelzés');
  }
});
t('🔒 a kapcsoló BE (élesítve 12-07), az útvonalak a terv szerintiek', () => {
  assert.equal(KREATOR_MUHELY_BE, true, 'élesítve 12-07 (user az előnézet után: „rád bízom!”); kikapcsolás csak user-döntéssel');
  assert.deepEqual(VAGO_UTAK, { vago: 'video-cutter', muhely: 'creators' });
});

t('🏷️ pontosan 1 H1 és 1 hirdetés; a hirdetés a #vgIndit UTÁN áll (az eszköz alatt)', () => {
  assert.equal(db(/<h1[\s>]/g), 1);
  assert.equal(db(/class="ad"/g), 1);
  assert.ok(html.indexOf('id="vgIndit"') >= 0 && html.indexOf(HIRDETES) > html.indexOf('id="vgIndit"'), 'a hirdetés az eszköz alatt');
});

t('📜 az MI-figyelmeztetés és az ígéret szó szerint ott van', () => {
  assert.ok(html.includes('Captions are made by AI — check them before you download.'), 'MI-jelölés');
  assert.ok(html.includes('Your video never leaves your device.'), 'ígéret');
});

t('🧩 a vezérlő által használt azonosítók mind megvannak', () => {
  for (const id of ['vgFajl', 'vgHiany', 'vgEro', 'vgFelirat', 'vgNyelv', 'vgStilus', 'vgIndit', 'vgHalad', 'vgElonezet', 'vgSzavak', 'vgLetolt', 'vgSrt', 'vgMegoszt'])
    assert.equal(db(new RegExp('id="' + id + '"', 'g')), 1, 'hiányzik / kétszer van: #' + id);
  assert.ok(/id="vgHalad"[^>]*role="progressbar"|role="progressbar"[^>]*id="vgHalad"/.test(html), '#vgHalad role=progressbar');
  assert.ok(/id="vgHalad"[^>]*aria-valuenow=|aria-valuenow=[^>]*id="vgHalad"/.test(html), '#vgHalad aria-valuenow');
  assert.ok(/id="vgElonezet"/.test(html) && /<canvas[^>]*id="vgElonezet"/.test(html), '#vgElonezet canvas');
  assert.ok(/<[^>]*id="vgHiany"[^>]*\shidden/.test(html), 'a képesség-hiány doboz alapból rejtett');
  assert.ok(html.includes("Your browser can't edit video. Open this page in Chrome or Safari: tap ⋯ → Open in browser."), 'képesség-hiány üzenet');
});

t('💸 nincs ár, összehasonlítás vagy lájk-/megosztás-kérés; nincs COOP/COEP', () => {
  for (const tilos of ['$', 'USD', '€', 'Ft', 'price']) assert.equal(html.includes(tilos), false, 'tiltott: ' + tilos);
  assert.equal(/like and share|please share/i.test(html), false);
  assert.equal(/Cross-Origin-(Embedder|Opener)-Policy/i.test(html), false);
  assert.equal(/\b(better than|vs\.?|versus|alternative to)\b/i.test(html), false, 'összehasonlítás tilos');
});

t('🕰️ a beágyazott betöltő ES5 (régi iOS-es FB-böngésző): nincs =>, let, const, ?., sablonszöveg', () => {
  assert.ok(betolto.length >= 1, 'van beágyazott, nem modul szkript');
  for (const kod of betolto) {
    assert.equal(kod.includes('=>'), false, '=>');
    assert.equal(/\blet\s/.test(kod), false, 'let');
    assert.equal(/\bconst\s/.test(kod), false, 'const');
    assert.equal(kod.includes('?.'), false, '?.');
    assert.equal(kod.includes('`'), false, 'sablon-szöveg');
    assert.doesNotThrow(() => new vm.Script(kod), 'a betöltő érvényes szkript');
  }
  assert.equal(db(/<script[^>]*type="module"/g), 0, 'a modult csak import() tölti, a képesség-ellenőrzés után');
});

// A betöltő futtatása egy kis „böngészőben”: hiányzó képességnél a #vgHiany látszik, az import() nem indul.
function betoltoFuttat(hianyzik) {
  const elemek = { vgHiany: { hidden: true, textContent: '', getAttribute: () => 'Betöltési hiba' }, vgApp: { hidden: false } };
  const win = { WebAssembly: {}, Worker: function () {}, VideoDecoder: function () {}, VideoEncoder: function () {}, AudioDecoder: function () {}, AudioEncoder: function () {} };
  if (hianyzik) delete win[hianyzik];
  const g = { window: win, document: { getElementById: id => elemek[id] }, Promise,
    // az import() helyett: a vm-ben nincs modul-betöltő → egy elbukó „import” (a tartalék ág próbája)
    Function: function () { return function () { return Promise.reject(new Error('nincs modul')); }; }, console, setTimeout };
  g.self = g.globalThis = g;
  Object.assign(g, win);
  if (hianyzik) delete g[hianyzik];
  vm.runInNewContext(betolto[0], g);
  return elemek;
}
t('🧭 a betöltő: hiányzó VideoEncoder → #vgHiany látszik, az eszköz rejtve', () => {
  const e = betoltoFuttat('VideoEncoder');
  assert.equal(e.vgHiany.hidden, false);
  assert.equal(e.vgApp.hidden, true);
});
t('🧭 a betöltő: minden képesség megvan → #vgHiany rejtve marad, a hiba (import nem megy) esetén a betöltési üzenet jön', async () => {
  const e = betoltoFuttat(null);
  assert.equal(e.vgHiany.hidden, true, 'az import() indulásakor még rejtve');
  await new Promise(ok => setTimeout(ok, 30));   // a vm-ben az import() elbukik → a tartalék ág
  assert.equal(e.vgHiany.hidden, false, 'ha a modul nem töltődik be, nem marad üres lap');
  assert.equal(e.vgHiany.textContent, 'Betöltési hiba');
});

t('🧠 a vezérlő forrása: nincs tárolás, nincs kimenő hálózat, a képesség-ellenőrzés után tölt, a modell a mag döntése', () => {
  const vezerlo = readFileSync(join(ROOT, 'website/assets/free/vago/vago.js'), 'utf-8').replace(/\r\n/g, '\n').replace(/\/\/.*$/gm, '');
  for (const tilos of ['localStorage', 'sessionStorage', 'indexedDB', 'fetch(', 'XMLHttpRequest', 'sendBeacon', 'WebSocket'])
    assert.equal(vezerlo.includes(tilos), false, 'tiltott a vezérlőben: ' + tilos);
  assert.ok(vezerlo.includes('alapModell('), 'az alapmodellt a mag alapModell() adja (egy helyen hangolható)');
  assert.ok(vezerlo.includes('korlatEllenor('), '180 s / 300 MiB ellenőrzés');
  const elsoKorlat = vezerlo.indexOf('korlatEllenor('), elsoWorker = vezerlo.indexOf('new Worker(');
  assert.ok(elsoKorlat > 0 && elsoWorker > elsoKorlat, 'a korlát-ellenőrzés a modell-worker ELŐTT áll a forrásban');
  assert.equal(/\d+\s*MB/.test(vezerlo.replace(/MAX_BAJT|1048576/g, '')), false, 'modell-méret nincs beégetve a vezérlőbe');
});

t('🌐 a szövegek: en teljes; hu/es kulcsai ugyanazok (a Task 6 cseréli); a megosztás nem „kérés”', () => {
  const en = vagoSzoveg('en');
  for (const nyelv of ['hu', 'es']) {
    const x = vagoSzoveg(nyelv);
    assert.deepEqual(Object.keys(x.vago).sort(), Object.keys(en.vago).sort(), nyelv + ' vago kulcsok');
    assert.deepEqual(Object.keys(x.priv).sort(), ['h', 'p']);
  }
  assert.ok(en.priv.p.includes('Hugging Face'), 'az adatvédelmi szöveg megmondja, honnan jön a modell');
  assert.equal(vagoSzoveg('xx').vago.h1, en.vago.h1, 'ismeretlen nyelv → angol');
});

t('📄 a licenc-lábjegyzet: Mediabunny MPL-2.0, transformers.js Apache-2.0, Whisper MIT — linkkel', () => {
  for (const [nev, lic] of [['Mediabunny', 'MPL-2.0'], ['transformers.js', 'Apache-2.0'], ['Whisper', 'MIT']]) {
    assert.ok(new RegExp('<a [^>]*href="https://[^"]+"[^>]*>' + nev + '</a>[^<]*' + lic).test(html), nev + ' ' + lic + ' linkkel');
  }
});

t('🎚️ a beállítások: a vágás-erősség a mag ERO_FOKOK-ja, alap közepes; felirat alapból be; stílus 3 csempe', () => {
  assert.ok(/<select[^>]*id="vgEro"[\s\S]*?<\/select>/.test(html));
  const ero = html.match(/<select[^>]*id="vgEro"[\s\S]*?<\/select>/)[0];
  for (const v of ['enyhe', 'kozepes', 'eros']) assert.ok(ero.includes('value="' + v + '"'), 'ero: ' + v);
  assert.ok(/value="kozepes"\s+selected|selected\s+value="kozepes"/.test(ero), 'alap közepes');
  assert.ok(/<input[^>]*id="vgFelirat"[^>]*checked/.test(html), 'felirat alapból be');
  const stilus = html.match(/id="vgStilus"[\s\S]*?<\/div>/)[0];
  assert.equal(db(/data-stilus="/g, stilus), 3, 'stílus: 3 csempe');
  assert.ok(/<select[^>]*id="vgNyelv"[\s\S]*?value="en"[\s\S]*?<\/select>/.test(html));
});

// ── Task 6: magyar + spanyol szövegek, a Kreátor-műhely (/creators) ────────────────────────────
// Kivétel-lista: márka-/formátumnevek és licencek, amik minden nyelven ugyanúgy íródnak.
const KIVETEL = ['MP4', 'SRT', '.srt', 'Whisper', 'Mediabunny', 'transformers.js', 'MPL-2.0', 'Apache-2.0', 'MIT'];
const TILTOTT_ANGOL = /\b(the|your|and|video cutter|download|captions|share)\b/i;
const levelek = (o, ut = '') => Object.entries(o).flatMap(([k, v]) =>
  (v && typeof v === 'object') ? levelek(v, ut + k + '.') : (typeof v === 'string' ? [[ut + k, v]] : []));
const kivetelNelkul = s => KIVETEL.reduce((a, k) => a.split(k).join(''), s);
const esc2 = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

t('🌍 hu/es: minden szöveg-levél eltér az angoltól és nincs benne angol szó (kivétel-lista kívül)', () => {
  const en = vagoSzoveg('en');
  for (const ny of ['hu', 'es']) {
    const x = vagoSzoveg(ny);
    for (const resz of ['vago', 'muhely', 'priv', 'szerk']) {
      const enL = Object.fromEntries(levelek(en[resz]));
      const xL = Object.fromEntries(levelek(x[resz]));
      assert.deepEqual(Object.keys(xL).sort(), Object.keys(enL).sort(), ny + '.' + resz + ' kulcsok');
      for (const [ut, szoveg] of Object.entries(xL)) {
        assert.ok(szoveg.trim().length > 0, `${ny}.${resz}.${ut} üres`);
        const magTartalom = kivetelNelkul(szoveg).replace(/[^\p{L}]/gu, '');   // csak betűk: az emoji-levél (pl. ✂️) minden nyelven ugyanaz
        if (magTartalom && !/\.(link|ikon)$/.test(ut)) assert.notEqual(szoveg, enL[ut], `${ny}.${resz}.${ut} még az angol szöveg`);
        assert.equal(TILTOTT_ANGOL.test(kivetelNelkul(szoveg)), false, `${ny}.${resz}.${ut} angol szó: „${szoveg}”`);
      }
    }
  }
});

t('📜 az ígéret és az MI-jelölés SZÓ SZERINT nyelvenként (hu, es)', () => {
  const v = {
    hu: ['A videód nem hagyja el a gépedet.', 'A feliratot MI készíti — letöltés előtt ellenőrizd.'],
    es: ['Tu vídeo nunca sale de tu dispositivo.', 'Los subtítulos los crea una IA: revísalos antes de descargar.']
  };
  for (const ny of ['hu', 'es']) {
    const h = vagoHtml(vagoSzoveg(ny), { lp: '/' + ny, hirdetes: HIRDETES });
    assert.ok(h.includes(v[ny][0]), ny + ' ígéret');
    assert.ok(h.includes(v[ny][1]), ny + ' MI-jelölés');
    assert.equal(vagoSzoveg(ny).vago.promise, v[ny][0]);
    assert.equal(vagoSzoveg(ny).vago.ai, v[ny][1]);
  }
});

t('🧭 a műhely: pontosan 9 lépés, az 1. → Promptépítő, a 3. → hangtisztítás, a 4. és 5. → videóvágó, a 8. → MI-címke segítő (a gomb csak MI_CIMKE_BE mellett); nincs „később”/ár/összehasonlítás/kérés', () => {
  const sorrend = ['pb', null, 'tisztit', 'vago', 'vago', null, null, 'cimke', null];
  for (const ny of ['en', 'hu', 'es']) {
    const m = vagoSzoveg(ny).muhely;
    assert.equal(m.lepesek.length, 9, ny + ': 9 lépés');
    m.lepesek.forEach((l, i) => {
      assert.equal(l.link || null, sorrend[i], `${ny} ${i + 1}. lépés linkje`);
      assert.ok(l.ikon && l.cim && l.szoveg, `${ny} ${i + 1}. lépés hiányos`);
      const mondat = (l.szoveg.match(/[.!?…](\s|$)/g) || []).length;
      assert.ok(mondat >= 2 && mondat <= 4, `${ny} ${i + 1}. lépés: 2–4 mondat kell, van ${mondat}`);
    });
    assert.ok(m.haladok.cim && m.haladok.szoveg.length > 60, ny + ' haladók doboz');
    const mind = JSON.stringify(m);
    assert.equal(/\blater\b|coming soon|később|hamarosan|\bpronto\b|más adelante|próximamente/i.test(mind), false, ny + ': „később”-szerű szó');
    assert.equal(/[$€£]|\bUSD\b|\bFt\b|\bEUR\b|price|precio|free trial/i.test(mind) || /(?<![\p{L}])ár(?![\p{L}])/u.test(mind), false, ny + ': ár');
    assert.equal(/\b(better than|vs\.?|versus|unlike|jobb mint|mejor que|a diferencia de)\b/i.test(mind), false, ny + ': összehasonlítás');
    assert.equal(/like and share|please share|kövess|lájkol|me gusta|sígueme/i.test(mind), false, ny + ': lájk/megosztás-kérés');
  }
  assert.ok(/help/i.test(vagoSzoveg('en').muhely.lepesek[7].szoveg), 'en 8. lépés: help');
  assert.ok(/súgó/i.test(vagoSzoveg('hu').muhely.lepesek[7].szoveg), 'hu 8. lépés: súgó');
  assert.ok(/ayuda/i.test(vagoSzoveg('es').muhely.lepesek[7].szoveg), 'es 8. lépés: ayuda');
  assert.ok(vagoSzoveg('hu').muhely.lepesek[7].szoveg.includes('A nagy platformok megkövetelhetik az MI-vel készült tartalom jelölését — nézd meg a platform súgóját, mielőtt posztolsz.'), 'hu 8. lépés rögzített mondata');
});

t('🧾 a műhely-lap: 1 H1, 1 hirdetés, az 1. lépés a Promptépítőre, a 3. a hangtisztításra, a 4. és 5. a videóvágóra mutat; a CSS közös', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const sz = vagoSzoveg(ny);
    const h = muhelyHtml(sz, { lp: ny === 'en' ? '' : '/' + ny, hirdetes: HIRDETES, vagoHref: '/VAGO-HREF', pbHref: '/PB-HREF' });
    assert.equal(db(/<h1[\s>]/g, h), 1, ny + ' H1');
    assert.equal(db(/class="ad"/g, h), 1, ny + ' hirdetés');
    const lepesek = [...h.matchAll(/<li class="mh-lepes"[\s\S]*?<\/li>/g)].map(m => m[0]);
    assert.equal(lepesek.length, 9, ny + ' lépés-elem');
    assert.ok(lepesek[3].includes('href="/VAGO-HREF"') && lepesek[4].includes('href="/VAGO-HREF"'), ny + ' 4–5. → vágó');
    assert.ok(lepesek[0].includes('href="/PB-HREF"'), ny + ' 1. → Promptépítő');
    assert.ok(lepesek[2].includes('href="/VAGO-HREF"') && !h.includes('#vgTisztit'), ny + ' 3. → a szerkesztő, halott horgony nélkül');
    assert.ok(lepesek[2].includes(esc2(sz.muhely.tisztitBtn)), ny + ' 3. lépés gombja');
    lepesek.forEach((l, i) => { if (![0, 2, 3, 4].includes(i)) assert.equal(l.includes('href='), false, `${ny} ${i + 1}. lépésben nincs link`); });
    assert.equal(db(/id="vgCss"/g, h), 1, ny + ' a közös CSS egyszer');
    assert.equal(/<script/i.test(h), false, ny + ' a műhely-lap nem tölt szkriptet');
    assert.equal(/[$€]|\bUSD\b/.test(h), false, ny + ' ár-jel');
    assert.equal(/href=""/.test(h), false, ny + ' üres href');
    assert.ok(h.includes(esc2(sz.muhely.haladok.cim)) && h.includes(esc2(sz.muhely.haladok.szoveg)), ny + ' haladók doboz');
    assert.ok(h.includes(esc2(sz.muhely.h1)), ny + ' H1 szöveg');
  }
});

// ===== Task 7: a build-bekötés (forrás-vizsgálat, mint a sablon-nyelv.test.js) =====
const BUILD = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
const sorHa = re => BUILD.split('\n').filter(l => re.test(l));

t('🔌 a build a két lapot CSAK a KREATOR_MUHELY_BE mögött írja, a sitemap-sor és az adatvédelmi kártya is', () => {
  assert.ok(/import \{[^}]*KREATOR_MUHELY_BE[^}]*\} from '\.\.\/core\/videovago-oldal\.js'/.test(BUILD), 'a build nem importálja a kapcsolót');
  const ir = sorHa(/writeFileSync\(join\(outBase, VAGO_UTAK\.(vago|muhely) \+ '\.html'\)/);
  assert.equal(ir.length, 2, 'a két lap írása nem található');
  for (const l of ir) assert.ok(/KREATOR_MUHELY_BE/.test(l), 'kapcsoló nélküli írás: ' + l.trim());
  const sm = sorHa(/VAGO_UTAK/).filter(l => /sitemapUrls\.push/.test(l));
  assert.ok(sm.length >= 1, 'nincs sitemap-sor');
  for (const l of sm) assert.ok(/KREATOR_MUHELY_BE/.test(l), 'kapcsoló nélküli sitemap-sor: ' + l.trim());
  const kartya = sorHa(/vagoSzoveg\(LANG\)\.priv/);
  assert.ok(kartya.length >= 1 && kartya.every(l => /KREATOR_MUHELY_BE/.test(l)), 'az adatvédelmi kártya nincs a kapcsoló mögött');
  // a noindex nyelv nem kerül a sitemapba: a sor a `if (!noindexNyelv(lang)) {` blokkban áll
  const i = BUILD.indexOf('VAGO_UTAK', BUILD.indexOf('// sitemap (nyelvenként)'));
  assert.ok(i > 0 && BUILD.lastIndexOf('if (!noindexNyelv(lang)) {', i) > BUILD.lastIndexOf('// sitemap (nyelvenként)', i), 'a sitemap-sor nem a noindex-őr alatt áll');
});

t('🔌 a /creators-csempe, a /more-tools kártya és a cikk-lábjegyzet link is kapcsoló mögött áll', () => {
  const sav = sorHa(/muhelyHref:/);
  assert.ok(sav.length >= 1 && sav.every(l => /KREATOR_MUHELY_BE/.test(l)), 'a sáv-csempe nincs a kapcsoló mögött');
  const kart = sorHa(/muhely\.card/);
  assert.ok(kart.length >= 1 && kart.every(l => /KREATOR_MUHELY_BE/.test(l)), '/more-tools kártya');
  const tov = sorHa(/\.vago\.tov/);
  assert.ok(tov.length >= 1 && tov.every(l => /KREATOR_MUHELY_BE/.test(l)), 'cikk-lábjegyzet link');
});


t('🎞️ videóeszköz-felismerés: Kling/Google Flow igen; hang/zene (ElevenLabs, Suno), ChatGPT, Midjourney nem', () => {
  assert.equal(typeof VO.videoUtmutatoE, 'function', 'videoUtmutatoE hiányzik');
  for (const a of [{ tool: 'Kling' }, { tool: 'Google Flow' }]) assert.equal(VO.videoUtmutatoE(a), true, JSON.stringify(a));
  for (const a of [{ tool: 'ChatGPT' }, { tool: 'Midjourney' }, { tool: 'ElevenLabs' }, { tool: 'Suno' }, { company: 'Suno' }, { company: 'ElevenLabs' }, {}, { tool: '' }]) assert.equal(VO.videoUtmutatoE(a), false, JSON.stringify(a));
});

t('🧰 az eszközsáv: muhelyHref nélkül változatlan, vele harmadik csempe a /creators-ra', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const e = ESZKOZ_SZ[ny];
    const alap = eszkozSavHtml(e, { lp: '/' + ny });
    assert.equal(db(/<a class="fx-mini/g, alap), 2, ny + ' alap: 2 csempe');
    const sz = vagoSzoveg(ny);
    const h = eszkozSavHtml(e, { lp: '/' + ny, muhelyHref: '/' + ny + '/creators', muhely: sz.muhely });
    assert.equal(db(/<a class="fx-mini/g, h), 3, ny + ' 3 csempe');
    assert.ok(h.includes('href="/' + ny + '/creators"') && h.includes(esc2(sz.muhely.name)) && h.includes(esc2(sz.muhely.card)), ny + ' a harmadik csempe tartalma');
  }
});

// ── 12-06 (záró átnézés I1): a Facebook/Instagram app belső böngészője — előbb „nyisd meg a böngésződben”, de NEM tiltás ──
const FB_UA = 'Mozilla/5.0 (Linux; Android 14; 23078RKD5C Build/UP1A) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/490.0.0.40.108;]';
const IG_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 357.0.0.25.101';
function betoltoUa(ua, hianyzik) {
  const elemek = {
    vgHiany: { hidden: true, textContent: '', getAttribute: () => 'Betöltési hiba' }, vgApp: { hidden: false },
    vgInApp: { hidden: true }, vgInAppTovabb: { onclick: null }
  };
  const win = { WebAssembly: {}, Worker: function () {}, VideoDecoder: function () {}, VideoEncoder: function () {}, AudioDecoder: function () {}, AudioEncoder: function () {}, navigator: { userAgent: ua } };
  if (hianyzik) delete win[hianyzik];
  const importok = [];
  const g = { window: win, document: { getElementById: id => elemek[id] }, Promise,
    Function: function () { return function (u) { importok.push(u); return new Promise(() => {}); }; }, console, setTimeout };
  g.self = g.globalThis = g;
  Object.assign(g, win);
  if (hianyzik) delete g[hianyzik];
  vm.runInNewContext(betolto[0], g);
  return { elemek, importok };
}
t('📲 a betöltő: FB-app (FBAV/FB_IAB) → a „nyisd meg a böngésződben” doboz látszik, az eszköz rejtve, még nem tölt', () => {
  for (const ua of [FB_UA, IG_UA, 'Mozilla/5.0 [FBAN/FBIOS;FBAV/450.0]']) {
    const { elemek, importok } = betoltoUa(ua);
    assert.equal(elemek.vgInApp.hidden, false, 'látszik a doboz: ' + ua);
    assert.equal(elemek.vgApp.hidden, true, 'az eszköz rejtve');
    assert.equal(elemek.vgHiany.hidden, true, 'nem a képesség-hiány doboz');
    assert.equal(importok.length, 0, 'gombnyomás előtt nem tölt');
    assert.equal(typeof elemek.vgInAppTovabb.onclick, 'function', 'a „Próbáld itt” gomb működik');
    elemek.vgInAppTovabb.onclick();
    assert.equal(elemek.vgInApp.hidden, true, 'gomb után eltűnik');
    assert.equal(elemek.vgApp.hidden, false, 'gomb után az eszköz látszik');
    assert.equal(importok.length, 1, 'gomb után betölt (nem tiltás)');
  }
});
t('📲 a betöltő: rendes böngészőben nincs doboz, azonnal tölt; FB-appban hiányzó képességnél a képesség-hiány doboz jön', () => {
  const r = betoltoUa('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36');
  assert.equal(r.elemek.vgInApp.hidden, true);
  assert.equal(r.importok.length, 1);
  const r2 = betoltoUa(FB_UA, 'AudioEncoder');
  assert.equal(r2.elemek.vgHiany.hidden, false);
  assert.equal(r2.elemek.vgInApp.hidden, true);
  assert.equal(r2.importok.length, 0);
});
t('📲 a lapon: #vgInApp alapból rejtve, benne a „Próbáld itt” gomb; a szöveg nem nevez meg készüléket', () => {
  assert.ok(/<[^>]*id="vgInApp"[^>]*\shidden/.test(html), '#vgInApp rejtve');
  assert.equal(db(/id="vgInAppTovabb"/g), 1);
  for (const ny of ['en', 'hu', 'es']) {
    const v = vagoSzoveg(ny).vago;
    assert.ok(v.inApp && v.inAppTovabb, ny + ' inApp szövegek');
    assert.ok(v.inApp.includes('⋯') && v.inApp.includes('⋮'), ny + ': a ⋯ / ⋮ menü');
    assert.equal(/iPhone|Android|Samsung|Pixel|Redmi|Xiaomi|iPad/i.test(v.inApp), false, ny + ': készüléknév tilos');
    const h = vagoHtml(vagoSzoveg(ny), { lp: '', hirdetes: HIRDETES });
    assert.ok(h.includes(esc2(v.inApp)) && h.includes(esc2(v.inAppTovabb)), ny + ' a lapon');
  }
});

// ── 12-06 (I2, I3, I6): modellméret + Wi-Fi a letöltés előtt; jsDelivr az adatvédelmi szövegben; kodek-hiba ──
t('📦 a modell várható mérete a Start előtt ({mb}), a vezérlő a mag MODELL_MB-jét használja', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const v = vagoSzoveg(ny).vago;
    assert.ok(v.modellInfo && v.modellInfo.includes('{mb}') && /Wi-?Fi/i.test(v.modellInfo), ny + ' modellInfo ({mb} + Wi-Fi)');
    assert.ok(v.hibak.kodek && v.hibak.kodek.includes('MP4') && v.hibak.kodek.includes('H.264'), ny + ' kodek-hiba: MP4 (H.264)');
  }
  assert.equal(db(/id="vgModellInfo"/g), 1, '#vgModellInfo');
  assert.ok(/<[^>]*id="vgModellInfo"[^>]*\shidden/.test(html), '#vgModellInfo alapból rejtve');
  const v = readFileSync(join(ROOT, 'website/assets/free/vago/vago.js'), 'utf-8');
  assert.ok(v.includes('MODELL_MB['), 'a méret a mag MODELL_MB-jéből');
  assert.ok(/alapModell\(\{[^}]*ua:/.test(v), 'az alapModell megkapja a UA-t (telefonon tiny)');
});
t('🔒 az adatvédelmi kártya és az ígéret mögötti mondat a jsDelivrt is megnevezi (mindhárom nyelv)', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const sz = vagoSzoveg(ny);
    for (const [nev, s] of [['priv.p', sz.priv.p], ['promiseTail', sz.vago.promiseTail]]) {
      assert.ok(s.includes('Hugging Face') && s.includes('jsDelivr'), ny + ' ' + nev + ': Hugging Face + jsDelivr');
    }
    assert.ok(/IP/.test(sz.priv.p), ny + ' priv.p: IP-cím');
  }
});

// ── 12-06 (I5, I6, I7, M1, M3): a vezérlő és a kódoló forrása ──
const VEZ = readFileSync(join(ROOT, 'website/assets/free/vago/vago.js'), 'utf-8').replace(/\r\n/g, '\n');
const KOD = readFileSync(join(ROOT, 'website/assets/free/vago/kodolo.js'), 'utf-8').replace(/\r\n/g, '\n');
t('🎞️ kodek-ellenőrzés a fájl kiválasztásakor (canDecode), a modell-worker ELŐTT', () => {
  const kod = VEZ.replace(/\/\/.*$/gm, '');
  assert.ok(kod.includes('.canDecode()'), 'canDecode');
  assert.ok(kod.indexOf('.canDecode()') < kod.indexOf('new Worker('), 'a kodek-ellenőrzés a worker előtt áll');
  assert.ok(kod.includes('S.hibak.kodek'), 'saját üzenet');
});
t('🔆 képernyő ébren tartása munka közben (wakeLock), elengedés, újrakérés visszatéréskor', () => {
  assert.ok(VEZ.includes("wakeLock.request('screen')"), 'wakeLock.request');
  assert.ok(/'wakeLock' in navigator|navigator\.wakeLock\s*&&|!navigator\.wakeLock/.test(VEZ), 'képesség-ellenőrzés');
  assert.ok(VEZ.includes('.release()'), 'elengedés');
  assert.ok(VEZ.includes("'visibilitychange'"), 'újrakérés, ha a lap újra látszik');
});
t('🛑 megszakítható renderelés: AbortController, a jel a kódolóig megy; a régi kész videó eldobva; a fájlválasztó nem tiltott', () => {
  assert.ok(VEZ.includes('new AbortController()') && /renderel\([\s\S]{0,400}?ctrl\.signal[,)]/.test(VEZ), 'a jel a renderel()-be megy');
  assert.ok(/renderAllapot\.kesz = null;[^\n]*\n[^\n]*renderel\(|renderAllapot\.kesz = null;\s*\n\s*const blob = await renderel\(/.test(VEZ) || /renderAllapot\.kesz = null;[\s\S]{0,200}await renderel\(/.test(VEZ), 'a renderelés előtt a régi kész videó eldobva');
  assert.equal(/el\.fajl\.disabled\s*=\s*dolgozik/.test(VEZ), false, 'a fájlválasztó munka közben is használható');
  assert.ok(/export async function renderel\([^)]*jel(, tisztaHang)?(, extra = \{\})?\)/.test(KOD), 'a renderel() átveszi a jelet');
  assert.ok(KOD.includes('output.cancel()'), 'megszakításkor az Output leáll');
  assert.ok((KOD.match(/jel\s*&&\s*jel\.aborted|jel\.aborted/g) || []).length >= 2, 'a kép- és a hangszál is figyeli a jelet');
});
t('🎚️ a csúszka: pointercancel és change is elengedi a húzást (M1)', () => {
  const m = VEZ.match(/\[([^\]]*)\]\.forEach\(\(ev\) => el\.poz\.addEventListener\(ev, \(\) => \{ elo\.huz = false; \}\)\)/);
  assert.ok(m, 'a csúszka elengedő eseményei egy listában');
  for (const ev of ['pointerup', 'pointercancel', 'change']) assert.ok(m[1].includes("'" + ev + "'"), 'a csúszka: ' + ev);
});
t('🏷️ az MP4 MI-megjegyzése csak felirattal (M3) vagy cserélt háttérrel (12-27) kerül a fájlba', () => {
  assert.ok(/const megjegyzes = mp4Megjegyzes\(sorok\.length > 0, !!hatter\);\s*if \(megjegyzes\) output\.setMetadataTags\(\{ comment: megjegyzes \}\)/.test(KOD), 'csak ha van feliratsor vagy háttércsere');
});

// ── 12-07: 🎧 „Hang tisztítása” (GTCRN zajszűrő) ──
t('🎧 a kapcsoló: #vgTisztit jelölőnégyzet, alapból KI, címke + egysoros magyarázat (aria-describedby), mindhárom nyelven', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const sz = vagoSzoveg(ny), v = sz.vago;
    const h = vagoHtml(sz, { lp: ny === 'en' ? '' : '/' + ny, hirdetes: HIRDETES });
    const be = h.match(/<input[^>]*id="vgTisztit"[^>]*>/);
    assert.ok(be, ny + ' van #vgTisztit');
    assert.ok(/type="checkbox"/.test(be[0]) && !/checked/.test(be[0]), ny + ' jelölőnégyzet, alapból kikapcsolva');
    assert.ok(be[0].includes('aria-describedby="vgTisztitInfo"') && h.includes('id="vgTisztitInfo">' + esc2(v.tisztitInfo)), ny + ' magyarázat');
    assert.ok(h.includes(esc2(v.tisztit)), ny + ' címke');
    assert.ok(v.fazis.tisztit && v.hibak.tisztitHiba, ny + ' haladás- és hibaszöveg');
    for (const [kulcs, s] of [['tisztit', v.tisztit], ['tisztitInfo', v.tisztitInfo], ['tisztitHiba', v.hibak.tisztitHiba], ['tisztitBtn', sz.muhely.tisztitBtn]]) {
      assert.equal(/[$€£]|\bUSD\b|price|precio|\bár\b/i.test(s), false, ny + ' ' + kulcs + ': ár');
      assert.equal(/better than|vs\.?|versus|unlike|jobb mint|mejor que|a diferencia de/i.test(s), false, ny + ' ' + kulcs + ': összehasonlítás');
    }
    assert.ok(db(/id="vgTisztit"/g, h) === 1, ny + ' egyetlen kapcsoló');
    assert.ok(h.includes('"tisztit":"'), ny + ' a vezérlő megkapja a haladás-szöveget (fazis)');
    assert.ok(h.includes('"tisztitHiba":"'), ny + ' a vezérlő megkapja a hibaüzenetet');
  }
  assert.equal(vagoSzoveg('hu').vago.tisztit, '🎧 Hang tisztítása');
  assert.equal(vagoSzoveg('hu').vago.tisztitInfo, 'Halkítja a háttérzajt: zúgást, ventilátort, utcazajt.');
});

t('📄 a licenc-lábjegyzet: az AC-3 (FFmpeg) és az AMR dekódolója is linkkel szerepel', () => {
  for (const x of ['<a href="https://ffmpeg.org" target="_blank" rel="noopener">FFmpeg</a> (LGPL-2.1)', '>OpenCORE AMR</a> (Apache-2.0)']) assert.ok(html.includes(x), x);
});

t('📄 a licenc-lábjegyzet: a GTCRN zajszűrő (MIT) is linkkel szerepel', () => {
  assert.ok(/<a [^>]*href="https:\/\/[^"]+"[^>]*>GTCRN<\/a>[^<]*MIT/.test(html), 'GTCRN MIT linkkel');
});

t('🎧 a vezérlő: a tisztítás CSAK a kimeneti hangot érinti — a csendkeresés és az átírás az EREDETI hangon fut; a kapcsoló nem tárolódik', () => {
  const kod = VEZ.replace(/\/\/.*$/gm, '');
  assert.ok(kod.includes("$('vgTisztit')"), 'a kapcsolót a vezérlő olvassa');
  assert.ok(/hangKinyer\(file, \{ teljes: tisztitas \}\)/.test(kod), 'a 48 kHz-es másolat csak kapcsolóra készül');
  assert.ok(/csendek\(rmsAblakok\(h\.pcm,/.test(kod), 'a csendkeresés az eredeti (h.pcm) hangon');
  assert.ok(/atir\(h\.pcm,/.test(kod), 'az átírás az eredeti (h.pcm) hangon');
  assert.ok(/tisztit\(h\.teljes, TISZTITO_HZ, ctrl\.signal,/.test(kod), 'a tisztítás a 48 kHz-es teljes hangon, megszakítóval');
  assert.ok(/renderel\([\s\S]{0,500}?ctrl\.signal, tiszta\)/.test(kod), 'a tisztított hang a kódolóba megy');
  assert.ok(kod.includes("halad('tisztit'") && kod.includes('S.hibak.tisztitHiba'), 'haladás + hiba-állapotsor');
  assert.ok(/st\.tisztitCtrl\.abort\(\)/.test(kod), 'új fájlnál / újraindításnál a tisztítás megszakad');
  assert.equal(/\.checked\s*[,;]?\s*[\s\S]{0,20}(localStorage|sessionStorage)/.test(kod), false);
  assert.equal(/addEventListener\('change'[^\n]*tisztit/.test(kod), false, 'a kapcsoló változása nem indít semmit (csak az Indításkor olvassuk)');
});

t('🧹 a tisztítás után a 48 kHz-es teljes hang elengedődik (GC), mielőtt a renderelés indul; utána senki nem olvassa', () => {
  const kod = VEZ.replace(/\/\/.*$/gm, '');
  const nullaz = kod.indexOf('h.teljes = null;');
  assert.ok(nullaz > kod.indexOf('tisztit(h.teljes') && nullaz < kod.indexOf('await elsoRender(gen)'), 'a nullázás a tisztítás után, a renderelés előtt áll');
  assert.equal(kod.indexOf('h.teljes', nullaz + 10), -1, 'a nullázás után nincs több h.teljes-olvasás');
});

t('🎧 a kódoló: a tisztított hang a megtartott szakaszokból, a kumulatív kerekítéssel; a megszakítást figyeli', () => {
  assert.ok(/export async function renderel\([^)]*jel, tisztaHang(, extra = \{\})?\)/.test(KOD), 'a renderel() átveszi a tisztított hangot');
  assert.ok(KOD.includes('pcmSzelet(pcm, i, j)') && KOD.includes('tisztaHangSzal()'), 'a szeletek a tisztított PCM-ből');
  const sz = KOD.slice(KOD.indexOf('async function tisztaHangSzal()'), KOD.indexOf('async function hangSzal()'));
  // 12-17: a lezárás a közös hangLezar()-ban él (EQ-val ott fut az eqRender); a szál ezt hívja, és ott zárul az aForras
  assert.ok(sz.includes('jel.aborted') && /aForras\.close\(\)|hangLezar\(\)/.test(sz), 'megszakítás + lezárás');
  assert.ok(/async function hangLezar\(\)[\s\S]*?aForras\.close\(\)/.test(KOD), 'a közös hangLezar() zárja az aForras-t');
  assert.ok(sz.includes('Math.round((kum + d.end - d.start) * sr) - Math.round(kum * sr)'), 'ugyanaz a kumulatív kerekítés, mint az eredeti hangszálban');
});

await Promise.all(jobb);
if (hiba) { console.log(`\n❌ videovago-oldal.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ videovago-oldal.test: mind rendben');
