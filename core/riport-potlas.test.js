// TESZT — riport-pótlás (döntés + a CI-munka). Ingyenes, hálózat nélküli. Miért: core/riport-potlas.js fejléce.
import assert from 'assert/strict';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { riportPotlasKell, RIPORT_NAPI_MAX, RIPORT_SZUNET_ORA } from './riport-potlas.js';
import { KEZDES_ORA, VEGE_ORA } from './report-window.js';

const GYOKER = join(dirname(fileURLToPath(import.meta.url)), '..');
const olvas = p => readFileSync(join(GYOKER, p), 'utf-8').replace(/\r\n/g, '\n');
const ido = (ora, perc = 7) => Date.UTC(2026, 11, 21, ora, perc);
const alap = { lastSent: '2026-12-20', futasAllapot: 'completed' };

let pass = 0, bukott = 0;
const t = (name, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + name); }
  catch (e) { bukott++; console.log('  ❌ ' + name + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 riport-pótlás\n');

t('🔑 a 12-21-i eset: hajnali futás kész, riport nincs → az ablak első órájában indít', () => {
  const d = riportPotlasKell({ ...alap, now: ido(KEZDES_ORA) });
  assert.equal(d.trigger, true, d.reason);
  assert.deepEqual(d.bokes, { nap: '2026-12-21', db: 1, at: new Date(ido(KEZDES_ORA)).toISOString() });
});
t('hajnalban és késő este nem ébreszt', () => {
  assert.equal(riportPotlasKell({ ...alap, now: ido(KEZDES_ORA - 1, 59) }).trigger, false);
  assert.equal(riportPotlasKell({ ...alap, now: ido(VEGE_ORA + 1) }).trigger, false);
});
t('ha ma már kiment, nem indít', () => {
  assert.equal(riportPotlasKell({ ...alap, lastSent: '2026-12-21', now: ido(8) }).trigger, false);
});
t('futó vagy sorban álló automata mellett vár', () => {
  for (const s of ['in_progress', 'queued', 'waiting', 'pending', 'requested'])
    assert.equal(riportPotlasKell({ ...alap, futasAllapot: s, now: ido(8) }).trigger, false, s);
});
t('a „nem tudom” nem „igen” — és ISMERETLEN-ként látszik', () => {
  for (const x of [{ lastSent: null }, { futasAllapot: null }, { now: NaN }, { now: 'hopp' }]) {
    const d = riportPotlasKell({ ...alap, now: ido(8), ...x });
    assert.equal(d.trigger, false);
    assert.ok(d.reason.startsWith('ISMERETLEN'), d.reason);
  }
});
t('szünet, majd második próba, aztán elég — másnap újra indulhat', () => {
  const elso = riportPotlasKell({ ...alap, now: ido(8) }).bokes;
  assert.equal(riportPotlasKell({ ...alap, now: ido(9), bokes: elso }).trigger, false);
  const m = riportPotlasKell({ ...alap, now: ido(8 + RIPORT_SZUNET_ORA), bokes: elso });
  assert.equal(m.trigger, true);
  assert.equal(m.bokes.db, 2);
  assert.equal(riportPotlasKell({ ...alap, now: ido(20), bokes: { ...m.bokes, db: RIPORT_NAPI_MAX } }).trigger, false);
  assert.equal(riportPotlasKell({ ...alap, now: ido(8) + 86400e3, bokes: m.bokes }).trigger, true);
});

const yml = olvas('.github/workflows/riport-potlas.yml');
const auto = olvas('.github/workflows/auto.yml');
t('a CI-munka a Worker eseménynevére indul, és az automatával közös sorban áll', () => {
  assert.match(yml, /types: \[riport-potlas\]/);
  assert.match(olvas('telegram-worker/src/watchdog.js'), /'riport-potlas'/);
  const sor = s => s.match(/^concurrency:\n\s+group: (\S+)\n\s+cancel-in-progress: (\S+)/m).slice(1).join();
  assert.equal(sor(yml), sor(auto));
});
t('a riport ugyanazokat a kulcsokat kapja, mint az automatában (hiányzó kulcs = hiányzó sor)', () => {
  const kulcsok = s => {
    const lepes = s.split(/\n\s+- (?=name:|uses:)/).find(x => /run: node core\/daily-report\.js/.test(x));
    return [...lepes.matchAll(/^\s+([A-Z][A-Z0-9_]+): \$\{\{/gm)].map(x => x[1]).filter(k => k !== 'DEPLOY_OUTCOME').sort();
  };
  assert.ok(kulcsok(auto).length >= 8);
  assert.deepEqual(kulcsok(yml), kulcsok(auto));
});
t('💰 a rövid futás nem gyárt és nem posztol semmit', () => {
  const futtat = [...yml.matchAll(/node (\S+\.js)/g)].map(x => x[1]);
  assert.deepEqual(futtat, ['core/privat-allapot.js', 'core/traffic-log.js', 'core/daily-report.js', 'core/privat-allapot.js']);
  assert.ok(!/--force/.test(yml), 'a --force kikerülné a napi egyet');
});

console.log(`\n${bukott ? '❌' : '✅'} riport-potlas.test: ${pass} rendben, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
