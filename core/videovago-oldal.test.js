// 🎬 Videóvágó — az eszközoldal (/video-cutter) tesztjei (2026-12-05, Task 5). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 5)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { vagoHtml, VAGO_UTAK, KREATOR_MUHELY_BE } from './videovago-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';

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

t('🔒 a kapcsoló alapból KI, az útvonalak a terv szerintiek', () => {
  assert.equal(KREATOR_MUHELY_BE, false, 'élesítés csak a user előnézet utáni „igen”-jével');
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

await Promise.all(jobb);
if (hiba) { console.log(`\n❌ videovago-oldal.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ videovago-oldal.test: mind rendben');
