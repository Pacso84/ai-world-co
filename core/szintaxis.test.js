// 🧪 SZINTAXIS-ŐR (2026-11-30). Miért kell: a website/build.js kettős `szotarBetolt`
// import miatt SZINTAKTIKAILAG hibás volt (SyntaxError), a 244 teszt mégsem fogta,
// mert EGYIK sem tölti be a build.js-t; a CI build elhalt volna. Ez a teszt minden
// website/*.js, agents/*/*.js és core/*.js fájlra lefuttatja a `node --check`-et.
// Ingyenes, hálózat nélküli.
import { readdirSync } from 'fs';
import { spawn } from 'child_process';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let bukott = 0;
let pass = 0;

const jsFajlok = (mappa) => readdirSync(mappa, { withFileTypes: true })
  .filter((d) => d.isFile() && d.name.endsWith('.js'))
  .map((d) => join(mappa, d.name));

const agentFajlok = () => {
  const agentsDir = join(ROOT, 'agents');
  return readdirSync(agentsDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => jsFajlok(join(agentsDir, d.name)));
};

const fajlok = [
  ...jsFajlok(join(ROOT, 'website')),
  ...agentFajlok(),
  ...jsFajlok(join(ROOT, 'core')),
];

console.log('\n🧪 szintaxis-őr (node --check)');
// 4 szálon (12-31): egyenként 645 indítás ~35 mp volt; ugyanaz az ellenőrzés, csak párhuzamosan
const ellenoriz = f => new Promise((kesz) => {
  const p = spawn(process.execPath, ['--check', f]);
  let ki = '';
  p.stderr.on('data', (d) => { ki += d; });
  p.on('error', (e) => kesz({ status: -1, ki: String(e) }));
  p.on('close', (status) => kesz({ status, ki }));
});
const ered = new Array(fajlok.length);
let kov = 0;
await Promise.all([1, 2, 3, 4].map(async () => { while (kov < fajlok.length) { const i = kov++; ered[i] = await ellenoriz(fajlok[i]); } }));
for (const [i, f] of fajlok.entries()) {
  const rel = f.slice(ROOT.length + 1).split('\\').join('/');
  const r = ered[i];
  if (r.status === 0) {
    pass++;
    console.log('  ✅ ' + rel);
  } else {
    bukott++;
    console.log('  ❌ ' + rel + '\n     ' + r.ki.split('\n').filter(Boolean).slice(0, 3).join(' | '));
  }
}

console.log(`\n${bukott ? '❌' : '✅'} ${pass} sikeres, ${bukott} bukott`);
if (bukott) process.exit(1);
