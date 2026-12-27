// 🎬 Videóvágó — a böngészős könyvtárak és a mag kimásolása (2026-12-04). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 2 + a ledger rulingja)
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from 'fs';
import { mkdtempSync as ujMappa, cpSync as masol, existsSync as van, readdirSync as lista } from 'node:fs';
import { tmpdir as ideigl } from 'node:os';
import { createHash } from 'crypto';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';
import { VAGO_LIB, VAGO_VENDOR, HATTER_LIB, ORT_VERZIO, ORT_CDN, TF_VERZIO, TF_CDN, TF_SHA384, ORT_SHA384, vagoLibMasol, vagoVerzio, vagoVerzioMasol } from './videovago-lib.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX = 25 * 1024 * 1024;   // Cloudflare Pages: fájlonként legfeljebb 25 MiB
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

console.log('\n🧪 videovago-lib');

t('📦 a gitben tartott (vendor) könyvtárak megvannak, ≤ 25 MiB, licencfájllal', () => {
  assert.ok(VAGO_VENDOR.length >= 2);
  for (const f of VAGO_VENDOR) {
    const p = join(ROOT, 'website', 'assets', f);
    assert.ok(existsSync(p), 'hiányzik: ' + f);
    assert.ok(statSync(p).size <= MAX, 'túl nagy a Pages-nek: ' + f);
  }
  assert.ok(VAGO_VENDOR.some(f => /LICENSE.*mediabunny/i.test(f)));
});

t('🎧 zajszűrő (GTCRN): a 3 fájl a gitben, VÁLTOZATLANUL (SHA-256), a licencek megvannak, a VERSIONS.txt rögzíti, npm-függőség nincs', () => {
  const MAP = 'free/vago/lib/gtcrn/';
  // a @sapphi-red/web-noise-suppressor 0.4.2 csomag fájljainak lenyomata — ha ezek eltérnek, a fájlt valaki átírta / újraépítette
  const SHA = {
    'workletProcessor.js': '6d953111d7baac2712300f2706fd0327a3d3104a5f4fecd1ae6a31daed67098f',
    'gtcrn.wasm': '01a5286ddaa1ce6d0dd5510bd9241f3bf0cc727a05d5767ae6881d85d9983719',
    'LICENSE': 'd91a727fcf7115e66c14fd7430b920baaa2c49f9908d0df473e7d971affcf21a'
  };
  for (const [nev, sha] of Object.entries(SHA)) {
    assert.ok(VAGO_VENDOR.includes(MAP + nev), 'nincs a VAGO_VENDOR-ban: ' + nev);
    const p = join(ROOT, 'website', 'assets', MAP + nev);
    assert.ok(existsSync(p) && statSync(p).size > 0 && statSync(p).size <= MAX, 'hiányzik / túl nagy: ' + nev);
    // a `.gitattributes` nélküli CRLF-konverzió ne hamisítsa a lenyomatot: a bináris (wasm) érintetlen, a szöveget LF-re hozzuk
    const bajt = readFileSync(p);
    const norm = nev === 'gtcrn.wasm' ? bajt : Buffer.from(bajt.toString('utf-8').split('\r\n').join('\n'), 'utf-8');
    assert.equal(createHash('sha256').update(norm).digest('hex'), sha, nev + ' nem a hivatalos csomag fájlja');
  }
  const wasm = readFileSync(join(ROOT, 'website', 'assets', MAP + 'gtcrn.wasm'));
  assert.deepEqual(Array.from(wasm.subarray(0, 4)), [0, 0x61, 0x73, 0x6d], 'WebAssembly-fejléc');
  const worklet = readFileSync(join(ROOT, 'website', 'assets', MAP + 'workletProcessor.js'), 'utf-8');
  assert.ok(/GTCRN[\s\S]{0,40}MIT License[\s\S]{0,80}Rong Xiaobin/.test(worklet), 'a GTCRN licenc-fejléc a workletben marad');
  assert.ok(worklet.includes('registerProcessor(`@sapphi-red/web-noise-suppressor/gtcrn`'), 'a processzor neve (a hang.js erre hivatkozik)');
  assert.ok(/MIT License/.test(readFileSync(join(ROOT, 'website', 'assets', MAP + 'LICENSE'), 'utf-8')));
  const v = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'lib', 'VERSIONS.txt'), 'utf-8');
  assert.ok(v.includes('web-noise-suppressor 0.4.2') && v.includes('GTCRN'), 'VERSIONS.txt');
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
  assert.equal((pkg.dependencies || {})['@sapphi-red/web-noise-suppressor'], undefined, 'nincs npm-függőség (ledger 12-06)');
  assert.equal((pkg.devDependencies || {})['@sapphi-red/web-noise-suppressor'], undefined);
});

t('🔊 hang-pótló: az AC-3 és az AMR dekódoló a hivatalos csomag fájlja (SHA-256); az egyetlen átírás a könyvtár címe; licencek, VERSIONS.txt', () => {
  const MAP = join(ROOT, 'website', 'assets', 'free', 'vago', 'lib'), be = (f) => readFileSync(join(MAP, f), 'utf-8').split('\r\n').join('\n'), sha = (s) => createHash('sha256').update(Buffer.from(s, 'utf-8')).digest('hex');
  const SHA = {
    'ac3/LICENSE': '3f3d9e0024b1921b067d6f7f88deb4a60cbe7a78e76c64e3f1d7fc3b779b9d04',
    'ac3/LICENSE-ffmpeg.md': 'e6dc72d5665a1ebd6dcc841de59278dad4ca77ecc47b03f1064a55c3e9ea8bb8',
    'ac3/COPYING.LGPLv2.1': '246041b6ecf9bc32d718a62c57877c78b5eb397b6467e74ed7ae2626ab189c30',
    'amr/decode-amr.js': '0efd841e0ef7395f5d514564425a618212efc376ee3c76e039116c7d91556fdb',
    'amr/src/amr.wasm.js': 'c4f3eada53683897ad26252f29bf5a5cde526298555475d69aa03390130e1f08',
    'amr/LICENSE': '8b3f1762349248d444ab9acbafe73941254e36e1064954da56bb9ddbd5873ddb'
  };
  for (const m of ['dts', 'truehd']) for (const f of ['LICENSE', 'LICENSE-ffmpeg.md', 'COPYING.LGPLv2.1']) SHA[m + '/' + f] = SHA['ac3/' + f];
  for (const [nev, x] of Object.entries(SHA)) { assert.ok(VAGO_VENDOR.includes('free/vago/lib/' + nev), 'nincs a VAGO_VENDOR-ban: ' + nev); assert.equal(sha(be(nev)), x, nev + ' nem a hivatalos csomag fájlja'); }
  const UJ = 'from"../mediabunny.min.mjs"', REGI = 'from"mediabunny"';
  for (const [m, x] of [['ac3', '91d0f04c5c0176a7ef658ea9e74ec5fc3f238652f8282350640efc7b86937de1'], ['dts', '5aa5d46702b62b0c8f0cfdc00e9ba51c218ad47660ab7e425f54f68229aa01ac'], ['truehd', '7ff02932da1f5c6f2c9112ee1162feaa49006bf43ec708f12aa0b33d30966f04']]) {
  const kd = be(`${m}/mediabunny-${m}.min.mjs`);
  assert.equal(kd.split(UJ).length - 1, 3); assert.ok(!kd.includes(REGI), 'csupasz import: a böngésző nem tudná betölteni');
  assert.equal(sha(kd.split(UJ).join(REGI)), x, m + ' nem az 1.66.8-as csomag fájlja');
  for (const f of [`${m}/mediabunny-${m}.min.mjs`, m + '/NOTICE.txt']) assert.ok(VAGO_VENDOR.includes('free/vago/lib/' + f), f);
  const n = be(m + '/NOTICE.txt'); assert.ok(n.includes(UJ) && /LGPL v2\.1/.test(n) && n.includes('60a2818f76dcd1fee3155b1791304af104a0fc1b'), 'NOTICE');
  }
  const v = be('VERSIONS.txt'); assert.ok(['ac3', 'dts', 'truehd'].every((m) => v.includes(`@mediabunny/${m} 1.66.8`)) && v.includes('@audio/decode-amr 1.3.1') && v.includes('LGPL'), 'VERSIONS.txt');
});

t('🖼 háttércsere: a felismerő fájljai változatlanok (SHA-256), ≤ 25 MiB, a megjegyzés-fájl megvan, és nincs bennük adatküldő kód', () => {
  const MAP = join(ROOT, 'website', 'assets', 'free', 'hatter-lib');
  assert.deepEqual(lista(MAP).sort(), [...Object.keys(HATTER_LIB), 'NOTICE.txt'].sort());
  for (const [nev, sha] of Object.entries(HATTER_LIB)) {
    const bajt = readFileSync(join(MAP, nev)), bin = /\.(wasm|tflite)$/.test(nev);
    assert.ok(bajt.length <= MAX, 'túl nagy: ' + nev);
    assert.equal(createHash('sha256').update(bin ? bajt : Buffer.from(bajt.toString('utf-8').split('\r\n').join('\n'), 'utf-8')).digest('hex'), sha, nev + ' nem a rögzített fájl');
    // az 1.x csomag a Google-nek jelent; ha egy frissítés behozná, a „semmi nem megy ki” ígéret hazug lenne
    if (!nev.endsWith('.tflite')) assert.ok(!/odml\.pa\.googleapis|play\.googleapis\.com\/log|mediapipeLogger/i.test(bajt.toString('latin1')), 'adatküldő kód: ' + nev);
  }
  assert.ok(/0\.10\.35/.test(readFileSync(join(MAP, 'NOTICE.txt'), 'utf-8')));
  const m = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'hatter-maszk.js'), 'utf-8');
  assert.ok(m.includes("'/assets/free/hatter-lib/'") && !/https?:\/\//.test(m), 'csak saját címről tölt');
});

t('🎧 hang.js: a tisztítás a lib/gtcrn/ fájljait tölti, a worklet nevét ismeri, nincs tárolás, egyetlen saját kérés', () => {
  const h = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'hang.js'), 'utf-8').split('\r\n').join('\n');
  const kod = h.replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '');
  assert.ok(kod.includes("new URL('./lib/gtcrn/workletProcessor.js', import.meta.url)"), 'worklet-útvonal');
  assert.ok(kod.includes("new URL('./lib/gtcrn/gtcrn.wasm', import.meta.url)"), 'wasm-útvonal');
  assert.ok(kod.includes("'@sapphi-red/web-noise-suppressor/gtcrn'"), 'processzor-név');
  assert.ok(/new OfflineAudioContext\(1, hossz, TISZTITO_HZ\)/.test(kod), '48 kHz-es offline kontextus');
  assert.ok(kod.indexOf('await varakozas(varMs, jel)') > kod.indexOf('new AudioWorkletNode(') && kod.indexOf('await varakozas(varMs, jel)') < kod.lastIndexOf('startRendering()'), 'node létrehozása → várakozás → renderelés');
  for (const tilos of ['localStorage', 'sessionStorage', 'indexedDB', 'sendBeacon', 'XMLHttpRequest', 'https://']) assert.equal(kod.includes(tilos), false, 'tiltott a hang.js-ben: ' + tilos);
  assert.equal((kod.match(/fetch\(/g) || []).length, 1, 'egyetlen kérés: a saját tárhelyről a .wasm');
});

t('🔗 a transformers.js a rögzített jsDelivr-címről jön (nem a gitből), a worker pontosan ezt tölti (ellenőrizve)', () => {
  assert.equal(TF_CDN, `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TF_VERZIO}/dist/transformers.min.js`);
  assert.ok(/^\d+\.\d+\.\d+$/.test(TF_VERZIO), 'rögzített verzió kell, nem „latest”/tartomány');
  const w = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'tf-konyvtar.js'), 'utf-8');
  assert.ok(w.includes("const TF_CDN = '" + TF_CDN + "';"), 'a tf-konyvtar.js nem a TF_CDN-t tölti (betűre)');
  assert.ok(w.includes("const ORT_CDN = '" + ORT_CDN + "';"), 'a tf-konyvtar.js nem az ORT_CDN-t ismeri (betűre)');
  assert.ok(!existsSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'lib', 'transformers.min.js')),
    'a transformers.min.js ne legyen a repóban (a GitHub push protection téves riasztása, 12-05)');
  assert.equal(ORT_CDN, `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERZIO}/dist/`);
  const v = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'lib', 'VERSIONS.txt'), 'utf-8');
  assert.ok(v.includes('transformers ' + TF_VERZIO) && v.includes(ORT_VERZIO), 'a VERSIONS.txt nem a rögzített verziókat írja');
});

t('🔐 SHA-384 lenyomat a jsDelivr-kódra: a konstans sha384- alakú, a worker ellenőriz, és csak egyezés után futtat', () => {
  const SRI = /^sha384-[A-Za-z0-9+/]{64}$/;
  assert.match(TF_SHA384, SRI, 'TF_SHA384');
  const ortNevek = Object.keys(ORT_SHA384).sort();
  assert.deepEqual(ortNevek, ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']);
  for (const n of ortNevek) assert.match(ORT_SHA384[n], SRI, 'ORT_SHA384 ' + n);
  const w = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'tf-konyvtar.js'), 'utf-8');
  const kod = w.replace(/^\s*\/\/.*$/gm, '');   // csak a teljes soros megjegyzések (a https:// címek maradnak)
  assert.equal(/^\s*import\s[^;]*from\s*'https?:/m.test(kod), false, 'nincs ellenőrizetlen statikus import a CDN-ről');
  assert.ok(kod.includes("'" + TF_SHA384 + "'"), 'a worker a lib TF_SHA384-ét használja (betűre)');
  for (const n of ortNevek) assert.ok(kod.includes("'" + n + "': '" + ORT_SHA384[n] + "'"), 'a worker ORT-lenyomata eltér: ' + n);
  assert.ok(kod.includes("'" + ORT_CDN + "'"), 'a worker az ORT_CDN-t ismeri');
  assert.ok(kod.includes("crypto.subtle.digest('SHA-384'"), 'SHA-384 számítás');
  assert.ok(/import\(\s*\w+\s*\)/.test(kod) && kod.includes('URL.createObjectURL'), 'a kód blob-URL-ről, import()-tal fut');
  assert.ok(kod.indexOf("crypto.subtle.digest('SHA-384'") < kod.search(/import\(\s*\w+\s*\)/), 'előbb ellenőriz, csak utána importál');
  assert.ok(kod.includes('wasmBinary') && kod.includes('useWasmCache = false'), 'az ORT-motor is ellenőrzött bájtokból indul');
});

t('📤 vagoLibMasol: a mag kikerül mag.js-ként; hiányzó forrásnál hibát dob', () => {
  const ki = mkdtempSync(join(tmpdir(), 'vago-'));
  try {
    const lista = vagoLibMasol(ki);
    for (const l of VAGO_LIB) assert.ok(existsSync(join(ki, l.to)), 'nem másolta: ' + l.to);
    assert.ok(lista.includes('free/vago/mag.js'));
    assert.equal(readFileSync(join(ki, 'free', 'vago', 'mag.js'), 'utf-8'), readFileSync(join(ROOT, 'core', 'videovago-mag.js'), 'utf-8'));
    assert.throws(() => vagoLibMasol(ki, [{ from: 'core/nincs-ilyen.js', to: 'x.js' }]));
  } finally { rmSync(ki, { recursive: true, force: true }); }
});

t('🧷 a szerkesztő verziózott mappából töltődik (12-25: a 4 órás gyorsítótárban régi és új modul keveredne): teljes másolat, minden relatív import megvan benne', () => {
  const ki = ujMappa(join(ideigl(), 'vagov-')); masol(join(ROOT, 'website/assets/free/vago'), join(ki, 'free/vago'), { recursive: true }); vagoLibMasol(ki);
  const ut = vagoVerzioMasol(ki); assert.match(ut, /^\/assets\/free\/vago-[0-9a-f]{10}\/szerkeszto\.js$/); assert.ok(ut.includes(vagoVerzio()));
  const m = join(ki, ut.replace('/assets/', ''), '..'); let db = 0;
  for (const f of lista(m).filter(x => x.endsWith('.js'))) {
    const s = readFileSync(join(m, f), 'utf-8'); assert.ok(!/['"`]\/assets\/free\/vago\//.test(s.replace(/\/\/.*$/gm, '')), f + ': abszolút útvonal kivezetne a verzióból');
    for (const x of s.matchAll(/(?:from|import\(|new URL\()\s*'(\.\/[^']+)'/g)) { db++; assert.ok(van(join(m, x[1])), f + ' → ' + x[1]); }
  }
  assert.ok(db > 30, 'importok: ' + db);
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8'); assert.ok(b.includes("vezerlo: `/assets/free/vago-${vagoVerzio()}/${foto ? FOTO_VEZERLO : 'szerkeszto.js'}`") && b.includes('vagoVerzioMasol(OUT_ASSETS_DIR)'));
});

t('🏗️ a build meghívja a vagoLibMasol-t, és nincs npm-függőség a nagy csomagokra', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /vagoLibMasol\(OUT_ASSETS_DIR\)/);
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
  for (const n of ['@huggingface/transformers', 'onnxruntime-web', 'onnxruntime-node', 'mediabunny'])
    assert.equal((pkg.dependencies || {})[n], undefined, 'nem kell npm-függőség: ' + n);
});

if (hiba) { console.log(`\n❌ videovago-lib.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ videovago-lib.test: mind rendben');
