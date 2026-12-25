// 🔒 Belső számok a privát tárban (12-25) — hálózat nélkül.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { be, ki, PRIVAT_FAJLOK, PRIVAT_MAPPAK, KOTELEZO } from './privat-allapot.js';
import { naploHianyzik } from './budget.js';
import { takar } from './naplo-takaro.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const olvas = p => readFileSync(join(ROOT, p), 'utf-8').replace(/\r\n/g, '\n');
const dir = mkdtempSync(join(tmpdir(), 'pa-'));
const ir = (p, s) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); };
try {
  const A = join(dir, 'a'), B = join(dir, 'b'), T = join(dir, 'tar'), nap = '{"days":{"2026-12-25":{"total":0.2}}}';
  mkdirSync(T); mkdirSync(B);
  // hiányzó / üres / sérült költés-napló: se ki, se be
  assert.equal(be(B, T).ok, false);
  ir(join(A, 'core/budget-state.json'), '{"days":{}}'); ir(join(A, 'memory/traffic-log.json'), nap);
  assert.equal(ki(A, T).ok, false, 'üres költés-napló nem írhatja felül a jót');
  assert.ok(!existsSync(join(T, 'allapot')));
  // oda-vissza, tükrözött naplómappával
  ir(join(A, 'core/budget-state.json'), nap); ir(join(A, 'logs/ceo_1.json'), '{}'); ir(join(A, 'logs/README.md'), 'x');
  assert.ok(ki(A, T).ok && be(B, T).ok);
  assert.equal(readFileSync(join(B, 'core/budget-state.json'), 'utf-8'), nap);
  assert.deepEqual(readdirSync(join(B, 'logs')), ['ceo_1.json']);
  rmSync(join(A, 'logs/ceo_1.json')); ki(A, T);
  assert.deepEqual(readdirSync(join(T, 'allapot/logs')), [], 'a törölt napló a tárból is kikerül');
  ir(join(T, 'allapot/core/budget-state.json'), '{"days":{"2026'); ir(join(B, 'core/budget-state.json'), nap);
  assert.equal(be(B, T).ok, false); assert.equal(readFileSync(join(B, 'core/budget-state.json'), 'utf-8'), nap, 'sérült tár nem írhat felül semmit');
} finally { rmSync(dir, { recursive: true, force: true }); }

// a nyilvános git egyiket sem követi, és a .gitignore is kizárja
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, stdio: 'pipe' }).toString().trim(); } catch (e) { return String(e.stdout || ''); } };
const mind = [...PRIVAT_FAJLOK, ...PRIVAT_MAPPAK.map(m => m + '/proba.json')];
if (existsSync(join(ROOT, '.git'))) assert.equal(git('ls-files', ...PRIVAT_FAJLOK, 'logs/*.json'), '', 'nyilvánosan követett belső fájl');
const gi = olvas('.gitignore').split('\n');
for (const f of mind) assert.ok(gi.includes(f) || (f.startsWith('logs/') && gi.includes('logs/*.json')), f + ' nincs a .gitignore-ban');

// minden munkafolyamat, amely az állapotot visszacommitolja, előbb visszatölti és végül elmenti
for (const w of readdirSync(join(ROOT, '.github/workflows'))) {
  const y = olvas('.github/workflows/' + w);
  if (!/git add (?:-A|memory)/.test(y.replace(/cd _forrasok[\s\S]*/, ''))) continue;
  const b = y.indexOf('privat-allapot.js --be');
  assert.ok(b > 0, w + ': nincs --be');
  assert.ok(y.indexOf('repository: Pacso84/ai-world-co-forrasok') < b, w + ': a tár a --be előtt jöjjön');
  assert.ok(b < y.search(/run: node (?!core\/privat)|node agents\//), w + ': a --be az első futtatás előtt legyen');
  assert.ok(!/continue-on-error|\|\| true/.test(y.slice(y.lastIndexOf('- name:', b), b + 60)), w + ': a --be hibája NEM nyelhető el');
  assert.match(y.slice(b), /privat-allapot\.js --(?:ki|mentes)/, w + ': nincs mentés');
}
assert.equal(naploHianyzik({ GITHUB_ACTIONS: '1' }, false), true);
assert.equal(naploHianyzik({ GITHUB_ACTIONS: '1', BELSO_SZAMOK_HIANYOZNAK: '1' }, true), true, 'egy később létrejött üres napló sem oldhatja fel');
assert.equal(naploHianyzik({ GITHUB_ACTIONS: '1' }, true), false); assert.equal(naploHianyzik({}, false), false);
assert.ok(KOTELEZO.includes('core/budget-state.json'));

// a nyilvános futási napló kitakarása — valódi sorokkal
assert.equal(takar('✅ [iro] openrouter/x - 5120+900 tok - $0.009621'), '✅ [iro] openrouter/x - 5120+900 tok - $•');
assert.equal(takar('💰 Tegnap: $0.20 · ma: $0.20 / $1 · e havi: $4.1'), '💰 Tegnap: $• · ma: $• / $• · e havi: $•');
assert.equal(takar('  2026-12-24: 143 belépő, 88 oldal'), '  2026-12-24: • belépő, 88 oldal');
assert.equal(takar('2026-12-24 61 látogató/9 poszt'), '2026-12-24 • látogató/9 poszt');
assert.equal(takar('Fordítva: 4 | 3 hír + 1 útmutató élesben'), 'Fordítva: 4 | 3 hír + 1 útmutató élesben', 'amit a főnök a kimenetből kiolvas, sértetlen');
assert.ok(!/console\.log\('── A MA KIKÜLDÖTT/.test(olvas('core/daily-report.js')), 'a riport szövege nem mehet a nyilvános naplóba');
console.log('✅ privat-allapot.test rendben');
