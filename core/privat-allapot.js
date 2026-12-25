// ===================================================================
// 🔒 BELSŐ SZÁMOK A PRIVÁT TÁRBAN (2026-12-25, user: „igen, tedd át a privát tárba!”)
// ===================================================================
// A költés, az egyenleg és a látogatószám nem való a NYILVÁNOS repóba. A fájlok a megszokott helyükön maradnak a
// munkafában (egyetlen olvasó kódot sem kellett átírni), de a .gitignore kizárja őket, és a CI
//   --be      a futás ELEJÉN a privát tárból (`_forrasok/allapot/`) a helyükre másolja,
//   --ki      a futás végén visszamásolja a tárba (a feltöltést a „Forrás-tár mentése” lépés végzi),
//   --mentes  menet közben: --ki + commit + push (megszakadt futásnál se vesszen el a költés),
//   --helyi   a saját gépre hozza a legfrissebbet (csak olvasáshoz; helyben --ki TILOS, régi adattal írna felül).
// ⛔ A --be HANGOSAN bukik, ha nincs meg a költés-napló: üres naplóval a napi $1 / havi $25 plafon nulláról számolna.
import { existsSync, mkdirSync, copyFileSync, readdirSync, readFileSync, rmSync, mkdtempSync, appendFileSync } from 'fs';
import { join, dirname, basename } from 'path';
import { tmpdir } from 'os';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { FORRAS_TAR_DIR } from './forras-cache.js';

export const PRIVAT_FAJLOK = [
  'core/budget-state.json', 'memory/chat-history.json', 'memory/traffic-log.json', 'memory/szort-robot.json',
  'memory/fb-link-guard.json', 'memory/translation-cost.json', 'memory/ops.json', 'memory/elakadas-state.json',
  'memory/kitoltheto-regi-state.json', 'memory/seo-forditas.json', 'memory/riportok.json',
];
/** Mappák, amelyek .json naplói privátak (tükrözve: amit a Házmester töröl, a tárból is kikerül). */
export const PRIVAT_MAPPAK = ['logs'];
/** Ezek nélkül a futás nem indulhat. */
export const KOTELEZO = ['core/budget-state.json', 'memory/traffic-log.json'];

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsonok = d => (existsSync(d) ? readdirSync(d).filter(f => f.endsWith('.json')) : []);
const ervenyes = p => { try { const j = JSON.parse(readFileSync(p, 'utf-8')); return !!j && typeof j === 'object' && Object.keys(j.days || {}).length > 0; } catch { return false; } };
const masol = (honnan, hova) => { mkdirSync(dirname(hova), { recursive: true }); copyFileSync(honnan, hova); };

/** Tár → munkafa. Ha kötelező fájl hiányzik vagy sérült: SEMMIT nem másol. */
export function be(root, tar) {
  const forras = join(tar, 'allapot');
  const hiany = KOTELEZO.filter(f => !ervenyes(join(forras, f)));
  if (hiany.length) return { ok: false, hiany, db: 0 };
  let db = 0;
  for (const f of PRIVAT_FAJLOK) if (existsSync(join(forras, f))) { masol(join(forras, f), join(root, f)); db++; }
  for (const m of PRIVAT_MAPPAK) for (const f of jsonok(join(forras, m))) { masol(join(forras, m, f), join(root, m, f)); db++; }
  return { ok: true, hiany: [], db };
}

/** Munkafa → tár. Hiányzó / sérült kötelező fájlnál nem ír: rossz adat nem kerülhet a jó helyére. */
export function ki(root, tar) {
  const cel = join(tar, 'allapot');
  const hiany = KOTELEZO.filter(f => !ervenyes(join(root, f)));
  if (hiany.length || !existsSync(tar)) return { ok: false, hiany, db: 0 };
  let db = 0;
  for (const f of PRIVAT_FAJLOK) if (existsSync(join(root, f))) { masol(join(root, f), join(cel, f)); db++; }
  for (const m of PRIVAT_MAPPAK) {
    const van = new Set(jsonok(join(root, m)));
    for (const f of van) { masol(join(root, m, f), join(cel, m, f)); db++; }
    for (const f of jsonok(join(cel, m))) if (!van.has(f)) rmSync(join(cel, m, f));
  }
  return { ok: true, hiany: [], db };
}

/** A tár commitja + feltöltése, 3 próbával. */
function feltolt(tar) {
  const git = (...a) => execFileSync('git', a, { cwd: tar, stdio: 'pipe', timeout: 120000 }).toString();
  git('config', 'user.name', 'AI World Bot'); git('config', 'user.email', 'bot@aiworld.local');
  git('add', '-A');
  if (git('status', '--porcelain').trim()) git('commit', '-q', '-m', 'belső állapot ' + new Date().toISOString());
  for (let i = 0; i < 3; i++) {
    try { git('push', '-q'); return true; } catch { /* más futás megelőzött */ }
    try { git('pull', '-q', '--rebase', '-X', 'theirs'); } catch { try { git('rebase', '--abort'); } catch { /* nem volt mit */ } }
  }
  return false;
}

async function main() {
  const tar = process.env.FORRAS_TAR_DIR || FORRAS_TAR_DIR, arg = process.argv[2];
  if (arg === '--be') {
    const r = be(ROOT, tar);
    if (r.ok) { console.log(`🔒 belső számok a helyükön (${r.db} fájl a privát tárból)`); return; }
    const uzenet = `⛔ A futás LEÁLLT: a privát tárból nem jött meg a költés-/forgalomnapló (${r.hiany.join(', ')}). Nélküle a költségplafon nem működne. A következő futás újrapróbálja.`;
    console.error(uzenet);
    // a későbbi, always() lépések is tudják: fizetős hívás tilos (core/budget.js naploHianyzik), riport nem megy
    if (process.env.GITHUB_ENV) appendFileSync(process.env.GITHUB_ENV, 'BELSO_SZAMOK_HIANYOZNAK=1\n');
    try { const { sendMessage } = await import('./telegram.js'); await sendMessage(uzenet.replace(/[_*`[]/g, ' ')); } catch { /* az értesítés hibája nem számít */ }
    process.exitCode = 1;
  } else if (arg === '--ki' || arg === '--mentes') {
    if (!process.env.GITHUB_ACTIONS) { console.error('⛔ helyben nem írok a privát tárba (régi adattal írná felül a frisset)'); process.exitCode = 1; return; }
    const r = ki(ROOT, tar);
    if (!r.ok) { console.error(`⚠️ belső számok NEM mentve: ${r.hiany.join(', ') || 'nincs privát tár'}`); process.exitCode = 1; return; }
    if (arg === '--mentes' && !feltolt(tar)) { console.error('⚠️ belső számok: a feltöltés 3 próba után sem sikerült'); process.exitCode = 1; return; }
    console.log(`🔒 belső számok ${arg === '--mentes' ? 'feltöltve a privát tárba' : 'a tárba másolva'} (${r.db} fájl)`);
  } else if (arg === '--helyi') {
    if (process.env.GITHUB_ACTIONS) return;
    const tmp = mkdtempSync(join(tmpdir(), 'privat-'));
    try {
      execFileSync('git', ['fetch', '-q', 'origin', 'main'], { cwd: tar });
      execFileSync('git', ['archive', '--format=tar', '-o', join(tmp, 'a.tar'), 'FETCH_HEAD', 'allapot'], { cwd: tar });
      execFileSync('tar', ['-xf', 'a.tar'], { cwd: tmp });
      const r = be(ROOT, tmp);
      console.log(r.ok ? `🔒 friss belső számok a gépen (${r.db} fájl)` : '⚠️ hiányos tár: ' + r.hiany.join(', '));
      if (!r.ok) process.exitCode = 1;
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  } else console.log('használat: --be | --ki | --mentes | --helyi');
}
if (process.argv[1] && basename(process.argv[1]) === 'privat-allapot.js') await main();
