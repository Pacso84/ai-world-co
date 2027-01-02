// 📊 Névtelen használatszámláló (2027-01-02): a jelző, a Worker, a riport-sor és az adatvédelmi szöveg együtt. Ingyenes, hálózat nélküli.
// A LÉNYEG: a lap azt ígéri, hogy a fájl nem hagyja el a gépet → a jelző a négy rögzített szövegen kívül semmit nem küldhet.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { szerkHasznalatSor } from './szerkeszto-hasznalat.js';
import { JELEK, NAPI_OSSZ, handleSzerkHit, szerkExport } from '../telegram-worker/src/szerkeszto-szamlalo.js';
const olvas = u => readFileSync(new URL('../' + u, import.meta.url), 'utf-8').replace(/\r\n/g, '\n');

// 1) A JELZŐ: valódi futtatás ál-hálózattal
const SRC = olvas('website/assets/free/vago/szamlalo.js'), eredetiFetch = globalThis.fetch;
const modul = async host => { globalThis.location = { hostname: host }; const kuld = []; globalThis.fetch = (u, o) => { kuld.push([u, o]); return Promise.reject(new Error('nincs net')); };
  return { kuld, ...(await import('data:text/javascript,' + encodeURIComponent(SRC + '\n// ' + host + Math.random()))) }; };
{
  const m = await modul('aiworldhq.com');
  for (const j of [...JELEK, ...JELEK, 'video:nyit nyaralas.mp4', { file: 'x' }, undefined]) m.szamol(j);
  assert.deepEqual(m.kuld.map(([, o]) => o.body), JELEK, 'mindegyik egyszer, és csak a négy rögzített jel');
  for (const [u, o] of m.kuld) { assert.equal(u, 'https://api.aiworldhq.com/szerk-hit'); assert.deepEqual(Object.keys(o).sort(), ['body', 'keepalive', 'method']); }
  const h = await modul('localhost'); h.szamol('foto:nyit'); assert.equal(h.kuld.length, 0, 'helyi próba nem számít');
  globalThis.fetch = eredetiFetch; delete globalThis.location;
  assert.ok(!/localStorage|sessionStorage|indexedDB|cookie|navigator|import /.test(SRC.replace(/\/\/.*$/gm, '')), 'nem tárol, nem azonosít');
}
// 2) A HÍVÁSOK: csak rögzített szöveggel, a megfelelő helyeken
{
  const V = olvas('website/assets/free/vago/szerkeszto.js'), F = olvas('website/assets/free/vago/foto-mod.js');
  for (const [s, k] of [[V, 'video'], [F, 'foto']]) {
    const h = [...s.matchAll(/szamol\(([^)]*)\)/g)].map(m => m[1]);
    assert.ok(h.length === 3 && h.every(x => x === `'${k}:nyit'` || x === `'${k}:kesz'`), k + ': ' + h);
    assert.ok(s.includes("import { szamol } from './szamlalo.js';"));
  }
}
// 3) A WORKER: számol, a szemetet és az idegen oldalt elutasítja, a plafon véd, az export tiszta
{
  const tar = new Map(), env = { FEEDBACK: { get: async k => tar.get(k) ?? null, put: async (k, v, o) => { assert.ok(o.expirationTtl > 300 * 86400); tar.set(k, v); } } };
  const NAP = Date.parse('2027-01-02T12:00:00Z'), ker = (body, o = 'https://aiworldhq.com', method = 'POST') => new Request('https://w.invalid/szerk-hit', { method, headers: o ? { Origin: o } : {}, body: method === 'POST' ? body : undefined });
  const st = async (...a) => (await handleSzerkHit(ker(...a), env, NAP)).status;
  assert.equal(await st('video:nyit'), 200); assert.equal(await st('video:nyit'), 200); assert.equal(await st('foto:kesz'), 200);
  assert.equal(await st('video:nyit titok.mp4'), 400); assert.equal(await st(''), 400); assert.equal(await st('video:nyit', 'https://mas.example'), 403);
  assert.equal(await st(null, 'https://aiworldhq.com', 'GET'), 405);
  assert.deepEqual([...tar.keys()], ['szk:2027-01-02']);
  assert.deepEqual(await szerkExport(env, NAP), { '2027-01-02': { 'video:nyit': 2, 'video:kesz': 0, 'foto:nyit': 0, 'foto:kesz': 1 } });
  tar.set('szk:2027-01-02', JSON.stringify({ 'video:nyit': NAPI_OSSZ })); assert.equal(await st('video:kesz'), 429);
  tar.set('szk:2027-01-02', 'sérült'); assert.equal(await st('video:kesz'), 200);
  assert.deepEqual(await szerkExport({ FEEDBACK: { get: async () => { throw new Error('KV'); } } }, NAP), { error: true });
  const w = olvas('telegram-worker/src/worker.js');
  assert.match(w, /path === '\/szerk-hit'\) return handleSzerkHit\(request, env\)/); assert.match(w, /out\.__szk = await szerkExport\(env\)/);
}
// 4) A RIPORT-SOR
{
  const NOW = Date.parse('2027-01-10T06:00:00Z');
  assert.equal(szerkHasznalatSor(null, NOW), ''); assert.equal(szerkHasznalatSor({}, NOW), '');
  assert.equal(szerkHasznalatSor({ '2027-01-01': { 'video:nyit': 9 } }, NOW), '', '7 napnál régebbi');
  assert.match(szerkHasznalatSor({ error: true }, NOW), /nem sikerült lekérdezni/);
  assert.equal(szerkHasznalatSor({ '2027-01-10': { 'video:nyit': 50 }, '2027-01-09': { 'video:nyit': 4, 'video:kesz': 1 }, '2027-01-05': { 'foto:nyit': 3, 'foto:kesz': 2 } }, NOW),
    '🎬 Szerkesztő tegnap: videó 4 megnyitva / 1 letöltve, fotó 0 / 0 · 7 nap: videó 4 megnyitva / 1 letöltve, fotó 3 / 2');
  const dr = olvas('core/daily-report.js');
  assert.match(dr, /szerkHasznalatSor\(exp\.__szk\)/); assert.match(dr, /import \{ szerkHasznalatSor \} from '\.\/szerkeszto-hasznalat\.js'/);
}
// 5) AZ ADATVÉDELMI LAP mindhárom nyelven leírja
{
  const p = [...olvas('website/build.js').matchAll(/privStatsP: '([^']+)'/g)].map(m => m[1]);
  assert.equal(p.length, 3);
  assert.match(p[0], /video and photo editor/); assert.match(p[1], /videó- és fotószerkesztő/); assert.match(p[2], /editor de video y fotos/);
}
console.log('✅ szerkeszto-hasznalat: jelző, Worker, riport, adatvédelem rendben');
