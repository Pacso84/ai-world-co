// 📷 Fotó mód — a lap, a szövegek és a bekötés tesztjei (2026-12-25). Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { FOTO_MOD_BE, FOTO_VEZERLO, HATTEREK, fotoResz } from './foto-oldal.js';
import { fotoSzoveg, FOTO_NYELVEK } from './foto-szoveg.js';
import { szerkesztoHtml, szerkSzoveg } from './szerkeszto-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';
import { kepFajl, valaszt, elvesz, jelolt, gyengeEszkoz } from './foto-mag.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), olvas = f => readFileSync(join(ROOT, 'website/assets/free/vago', f), 'utf-8');
const MOD = olvas('foto-mod.js'), KAPU = olvas('foto-kapu.js'), WORKER = olvas('foto-worker.js'), KITOLT = olvas('foto-kitolt-worker.js');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const lapos = (o, e = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? lapos(v, e + k + '.') : [[e + k, v]]));
const lap = ny => szerkesztoHtml(vagoSzoveg(ny), { foto: fotoResz(ny, { be: true }) });

t('🔒 a kapcsoló: KI → a lapon semmi fotós nincs, és bájtra ugyanaz, mint foto nélkül', () => {
  assert.equal(typeof FOTO_MOD_BE, 'boolean'); assert.equal(fotoResz('hu', { be: false }), null);
  const ki = szerkesztoHtml(vagoSzoveg('hu'), { foto: null }); assert.equal(ki, szerkesztoHtml(vagoSzoveg('hu'))); assert.ok(!/fmApp/.test(ki)); assert.ok(ki.includes('accept="video/*"'));
  assert.ok(!/image\/\*/.test(szerkesztoHtml(vagoSzoveg('hu'), { foto: null, videoHatter: false })), 'képválasztó csak a videó-háttér „Saját kép” gombjához lehet (12-27)');
});
t('🌐 3 nyelv: azonos kulcsok, nincs üres szöveg, azonos helyőrzők, nincs közös (fordítatlan) mondat', () => {
  const alap = lapos(fotoSzoveg('en')); assert.deepEqual(FOTO_NYELVEK, ['en', 'hu', 'es']);
  for (const ny of ['hu', 'es']) {
    const l = new Map(lapos(fotoSzoveg(ny))); assert.deepEqual([...l.keys()], alap.map(x => x[0]), ny);
    for (const [k, v] of alap) {
      const m = l.get(k); assert.ok(m && m.trim(), ny + ' ' + k); assert.deepEqual((m.match(/\{\w+\}/g) || []).sort(), (v.match(/\{\w+\}/g) || []).sort(), ny + ' ' + k);
      if (v.split(' ').length > 2) assert.notEqual(m, v, ny + ' ' + k + ' angolul maradt');
    }
  }
  for (const ny of FOTO_NYELVEK) { const s = fotoSzoveg(ny).szerk; assert.ok(s.title.length <= 62 && s.meta.length <= 160, `${ny}: cím ${s.title.length}, leírás ${s.meta.length}`); }
});
t('🧱 a lap: egy H1, minden azonosító egyszer, a vezérlő minden $() azonosítója megvan, a hirdetés helye nem változik', () => {
  for (const ny of FOTO_NYELVEK) {
    const h = lap(ny), id = [...h.matchAll(/\sid="([^"]+)"/g)].map(x => x[1]); assert.equal((h.match(/<h1/g) || []).length, 1); assert.equal(new Set(id).size, id.length, ny + ': kettőzött azonosító');
    for (const x of (MOD + KAPU).matchAll(/\$\('((?:fm|sz)\w+)'\)/g)) assert.ok(id.includes(x[1]), 'hiányzik: ' + x[1]);
    for (const x of MOD.matchAll(/\[('fm[^\]]+)\]/g)) for (const y of x[1].matchAll(/'(fm\w+)'/g)) assert.ok(id.includes(y[1]), 'hiányzik: ' + y[1]);
    for (const x of h.matchAll(/(?:aria-controls|aria-labelledby)="([^"]+)"/g)) assert.ok(id.includes(x[1]), 'rossz hivatkozás: ' + x[1]);
    assert.ok(h.includes('accept="video/*,image/*"'));
    assert.ok(!/\{mb\}/.test(h.slice(0, h.indexOf('id="fmSz"'))), 'nyers helyőrző');
  }
  assert.equal(szerkSzoveg(vagoSzoveg('hu'), fotoResz('hu', { be: true })).h1, fotoSzoveg('hu').szerk.h1);
});
t('🗂 user 12-25: a részek listája mindig látszik, a Háttér külön csempe; kivenni egy helyen, a nagy gombbal lehet (user 12-30: „káoszosak a funkciók”); a háttér 5 módja', () => {
  const h = lap('hu'); assert.ok(/<ul class="fm-lista" id="fmLista"[^>]*><\/ul>/.test(h) && !/id="fmLista"[^>]*hidden/.test(h));
  assert.ok(MOD.includes("$('fmLista').replaceChildren(...sorok, h)") && /'data-hatter': 'nyit'/.test(MOD) && !/data-szem|'valt'/.test(MOD));
  for (const k of HATTEREK) assert.ok(h.includes(`data-opc="${k}"`) && fotoSzoveg('hu').hatter.opc[k], k);
});
t('🔐 a modellek rögzített változatból, a kitöltő lenyomattal; megnyitáskor csak a kicsi főtéma-modell indul, adattakarékos módban az sem; semmi nem tárolódik', () => {
  assert.ok(/VALTOZAT = '[0-9a-f]{40}'/.test(WORKER) && /resolve\/[0-9a-f]{40}\//.test(KITOLT) && /LAMA_SHA384 = 'sha384-[A-Za-z0-9+/]{64}'/.test(KITOLT));
  const nyit = MOD.slice(MOD.indexOf('export async function megnyit'), MOD.indexOf('// ── letöltés, megosztás')); assert.ok(!/elokeszit\(|keres\(|new Worker/.test(nyit), 'megnyitáskor a nagy modell nem indulhat'); assert.ok(/if \(!net\.saveData\) tema\(true\)\.then\(\(\) => \{ if \(st\.gen === gen\) targyKeres\(true\); \}\)/.test(nyit) , 'user 12-30: telefonon is magától keres; csak az adattakarékos mód állítja meg');
  for (const [n, s] of Object.entries({ MOD, KAPU, WORKER, KITOLT })) assert.ok(!/localStorage|sessionStorage|indexedDB|XMLHttpRequest|sendBeacon|\bfetch\(/.test(s), n);
  assert.ok(!/\.filter\s*=\s*['"`]/.test(MOD), 'a canvas filter az iPhone-on némán kimarad');
});
t('🚪 a kapuőr elfogó fázisban dönt, a videót a változatlan vezérlőnek hagyja', () => {
  assert.equal(FOTO_VEZERLO, 'foto-kapu.js'); assert.equal((KAPU.match(/\}, true\);/g) || []).length, 2); assert.ok(KAPU.includes("await import('./szerkeszto.js')"));
  assert.ok(kepFajl({ type: 'image/png', name: 'a' }) && kepFajl({ type: '', name: 'IMG.HEIC' }) && !kepFajl({ type: 'video/mp4', name: 'a.jpg.mp4' }) && !kepFajl(null) && !kepFajl(undefined));
});
t('🛟 12-27: a szerkesztett fotó nem vész el: visszaút a videóról, új fotónál kérdés; a teljes nézet a közös modulé', () => {
  for (const [ny, sz] of [['en', 'Back to the photo'], ['hu', 'Vissza a fotóhoz'], ['es', 'Volver a la foto']]) {
    const g = lap(ny).match(/<button[^>]*data-fotohoz[^>]*>/g); assert.equal(g.length, 2, 'fejlécben és az üres választónál'); assert.ok(g.every(x => x.includes(sz) && / hidden>/.test(x)), ny);
  }
  assert.ok(!szerkesztoHtml(vagoSzoveg('hu'), { foto: null }).includes('data-fotohoz'));
  assert.ok(KAPU.includes('mod.kinal(file,') && !KAPU.includes('.megnyit('), 'a kapuőr csak a kérdező úton nyithat fotót');
  assert.ok(MOD.includes("ablakNezetLetrehoz({ app") && !/toggleAttribute\('data-teljes'/.test(MOD), 'a Vissza gomb és a Tab-zár a közös modulból');
  assert.ok(/tipus = png \?/.test(MOD) && MOD.includes('png = attetszo(px)'), 'átlátszó képből PNG');
});
t('🐛 12-25: a videós vezérlő a lap ÖSSZES [data-eszk] gombját kezeli → a fotós ablakban ilyen nem lehet (attól a szerkesztő el sem indult)', () => {
  const h = lap('hu'), fm = h.slice(h.indexOf('id="fmApp"'), h.indexOf('id="fmSz"')); assert.ok(fm.includes('data-feszk="reszek"') && !fm.includes('data-eszk='));
  assert.ok(/document\.querySelectorAll\('button\[data-eszk\]'\)/.test(olvas('szerkeszto.js')), 'ha ez már nem lapszintű, a szabály elhagyható');
});
t('👆 koppintás: elsőre a legbiztosabb maszk, újra koppintva egy kisebb darab; elvételnél nem tűnhet el az egész rész', () => {
  const m = (x0, x1) => ({ w: 60, h: 20, d: Float32Array.from({ length: 1200 }, (_, i) => (i % 60 >= x0 && i % 60 < x1 && i >= 120 && i < 1080 ? 5 : -5)) }), j = (a, b, i) => jelolt(m(a, b), i);
  const egesz = j(10, 50, .9), fel = j(10, 30, .95), kicsi = j(10, 14, .99), l = [egesz, fel, kicsi];
  assert.equal(valaszt(l), kicsi.m); assert.equal(valaszt(l, egesz.m), fel.m); assert.equal(valaszt([egesz], egesz.m), null); assert.equal(valaszt([]), null);
  assert.equal(elvesz(l, egesz.m), fel.m); assert.equal(elvesz([egesz], egesz.m), null);
});
t('📱 12-26: gyenge eszköz (≤ 4 GB vagy iPhone) → a 2 GB-os modell előtt kérdés, az emberkijelölő elöl; az erős telefon nem kap kérdést', () => {
  const A = 'Mozilla/5.0 (Linux; Android 16) Chrome/159', I = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', M = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)';
  assert.deepEqual([{ deviceMemory: 8, userAgent: A }, { deviceMemory: 4, userAgent: A }, { deviceMemory: 2, userAgent: A }, { userAgent: A }, { userAgent: I, maxTouchPoints: 5 }, { userAgent: M, maxTouchPoints: 5 }, { userAgent: M, maxTouchPoints: 0 }, { deviceMemory: 16, userAgent: 'Windows NT 10.0' }].map(x => gyengeEszkoz(x)), [false, true, true, true, true, true, false, false]);
  const k = MOD.slice(MOD.indexOf('async function kerd('), MOD.indexOf('// ── a beállítások')); assert.ok(k.indexOf('gyengeKerdez()') > 0 && k.indexOf('gyengeKerdez()') < k.indexOf('munkasIndit()'), 'a kérdés a modell előtt van'); assert.ok(k.includes('nagyModell(tipus) && !gyengeMehet') && MOD.includes("nagyModell = (tipus) => tipus === 'reszek' || tipus === 'pont'"), 'a fő téma, a tárgykereső és az ember nem kérdez');
  // user 12-30: „ez ne kérdezzük meg, legyen automatikus, mert olyan, mintha hibás lenne” → a szebb kitöltés magától indul; a gomb csak akkor látszik, ha nem indulhatott
  const g = MOD.slice(MOD.indexOf('function kitoltKer('), MOD.indexOf('async function szebbreVar(')); assert.ok(/kesz: data\.sik/.test(g) && /vedett/.test(g) && /szebbKer\(\)/.test(g)); assert.ok(/\$\('fmSzebb'\)\.hidden = [^;]*!szebbTilt/.test(MOD));
  assert.ok(/\$\('fmSzebb'\)\.addEventListener\('click', \(\) => \{ st\.uzenet = '';/.test(MOD), 'sikeres újrapróbálás után ne maradjon kint a régi „nem indult el” felirat (12-30, valódi próbán derült ki)');
  assert.ok(MOD.includes('szebbFut && szebbKell() ? T.allapot.szebb'), 'visszavonás után nem írja, hogy még tölt'); assert.ok(!/dolgozik\(T\.allapot\.szebb/.test(g), 'a szépítés közben a gombok élnek'); assert.ok(/await szebbreVar\(\)/.test(MOD.slice(MOD.indexOf('async function keszFajl'))), 'a letöltött képben sem maradhat a foltos változat');
});
t('🌑 12-26: a felület megmondja, mit tegyen az ottmaradt árnyékkal — a valódi gombnévvel', () => {
  for (const ny of FOTO_NYELVEK) { const r = fotoSzoveg(ny).reszek; assert.ok(r.arnyek.includes(r.mod.add), ny); assert.ok(lap(ny).includes(r.arnyek.replace(/'/g, '&#39;')) || lap(ny).includes(r.arnyek), ny); }
});
t('🐛 12-30 (user: „nem tölti ki a helyét és vissza rakja”): az elhúzott rész hibánál SEM kerül vissza, és az alap kitöltés nem tölt le semmit', () => {
  const k = MOD.slice(MOD.indexOf('function kitoltKer('), MOD.indexOf('// ── rajzolás')); assert.ok(k.length > 200 && !/eltunt: false|dx: 0/.test(k), 'a kitöltés hibája nem állíthatja vissza a részt');
  assert.ok(/if \(data\.szebb\) \{ const px = await szebb\(data\)/.test(KITOLT)); assert.ok(!/ellenorzottLetoltes|https?:/.test(readFileSync(join(ROOT, 'core/foto-kitolt.js'), 'utf-8')));
});
t('⚖️ 12-30: nem kereskedelmi licencű modell (MI-GAN) nem kerülhet vissza a hirdetéses lapra', () => {
  for (const [n, s] of Object.entries({ MOD, WORKER, KITOLT })) assert.ok(!/migan[_/.]|andraniksargsyan/i.test(s), n); assert.ok(!/MI-GAN/.test(lap('en')));
});
t('👶 12-30 (user: „egy 5 éves is tudja kezelni”): megnyitás után három nagy gomb, a ritka eszközök összecsukva; a kijelölt rész mód nélkül húzható', () => {
  const h = lap('hu'), gy = h.slice(h.indexOf('id="fmGyors"'), h.indexOf('id="fmSzebb"')); assert.deepEqual([...gy.matchAll(/<button[^>]* id="(\w+)"/g)].map(x => x[1]), ['fmHatterKi', 'fmEltuntet', 'fmAthuz']);
  const f = h.slice(h.indexOf('<details class="fm-finom"'), h.indexOf('</details>', h.indexOf('<details class="fm-finom"'))); for (const id of ['fmMod', 'fmEcset', 'fmEmber', 'fmTorol']) assert.ok(f.includes(`id="${id}"`), id); assert.ok(!/<details[^>]* open/.test(f));
  assert.ok(/vonas\.huzhat = st\.mod === 'mozgat' \|\| \(st\.mod === 'uj'/.test(MOD) && /#fmApp\[data-kij\] #fmJelol \{ touch-action: none/.test(h));
});
t('🔒 12-26: a lap adatvédelmi mondata a fotós modellekre is igaz — a „csak a beszédfelismerő modell töltődik le” nem maradhat', () => {
  for (const ny of FOTO_NYELVEK) { const h = lap(ny), v = vagoSzoveg(ny).vago, i = fotoSzoveg(ny).igeret; for (const k of ['badge', 'promise', 'promiseTail']) { assert.ok(h.includes(i[k]), ny + ' ' + k); assert.ok(!h.includes(v[k]), ny + ': a csak videós mondat maradt: ' + k); } }
});
t('🔛 a kapcsoló BE (user 12-26: „élesítsd”) — kikapcsolni csak user-döntéssel', () => assert.equal(FOTO_MOD_BE, true));
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ fotó-oldal rendben');
