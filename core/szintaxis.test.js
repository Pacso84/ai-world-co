// 🧪 SZINTAXIS-ŐR (2026-11-30). Miért kell: a website/build.js kettős `szotarBetolt`
// import miatt SZINTAKTIKAILAG hibás volt (SyntaxError), a 244 teszt mégsem fogta,
// mert EGYIK sem tölti be a build.js-t; a CI build elhalt volna. Ez a teszt minden
// website/*.js, agents/*/*.js és core/*.js fájlra lefuttatja a `node --check`-et.
// Ingyenes, hálózat nélküli.
import { readdirSync } from 'fs';
import { spawnSync } from 'child_process';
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
for (const f of fajlok) {
  const rel = f.slice(ROOT.length + 1).split('\\').join('/');
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status === 0) {
    pass++;
    console.log('  ✅ ' + rel);
  } else {
    bukott++;
    const elso = (r.stderr || r.stdout || '').split('\n').filter(Boolean).slice(0, 3).join(' | ');
    console.log('  ❌ ' + rel + '\n     ' + elso);
  }
}

console.log(`\n${bukott ? '❌' : '✅'} ${pass} sikeres, ${bukott} bukott`);
if (bukott) process.exit(1);
