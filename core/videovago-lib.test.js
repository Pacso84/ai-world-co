// 🎬 Videóvágó — a böngészős könyvtárak és a mag kimásolása (2026-12-04). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 2 + a ledger rulingja)
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, mkdtempSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath } from 'url';
import { VAGO_LIB, VAGO_VENDOR, ORT_VERZIO, ORT_CDN, TF_VERZIO, TF_CDN, vagoLibMasol } from './videovago-lib.js';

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

t('🔗 a transformers.js a rögzített jsDelivr-címről jön (nem a gitből), a worker pontosan ezt importálja', () => {
  assert.equal(TF_CDN, `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TF_VERZIO}/dist/transformers.min.js`);
  assert.ok(/^\d+\.\d+\.\d+$/.test(TF_VERZIO), 'rögzített verzió kell, nem „latest”/tartomány');
  const w = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'felismero-worker.js'), 'utf-8');
  assert.ok(w.includes("from '" + TF_CDN + "'"), 'a felismero-worker.js nem a TF_CDN-t importálja');
  assert.ok(!existsSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'lib', 'transformers.min.js')),
    'a transformers.min.js ne legyen a repóban (a GitHub push protection téves riasztása, 12-05)');
  assert.equal(ORT_CDN, `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERZIO}/dist/`);
  const v = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'lib', 'VERSIONS.txt'), 'utf-8');
  assert.ok(v.includes('transformers ' + TF_VERZIO) && v.includes(ORT_VERZIO), 'a VERSIONS.txt nem a rögzített verziókat írja');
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

t('🏗️ a build meghívja a vagoLibMasol-t, és nincs npm-függőség a nagy csomagokra', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /vagoLibMasol\(OUT_ASSETS_DIR\)/);
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf-8'));
  for (const n of ['@huggingface/transformers', 'onnxruntime-web', 'onnxruntime-node', 'mediabunny'])
    assert.equal((pkg.dependencies || {})[n], undefined, 'nem kell npm-függőség: ' + n);
});

if (hiba) { console.log(`\n❌ videovago-lib.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ videovago-lib.test: mind rendben');
