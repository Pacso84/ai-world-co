// 🎬 Szerkesztőablak — a letöltött videó kockái (2026-12-24, 2. kör, Task 7). Ingyenes, hálózat nélküli.
// MIÉRT: a böngészős próbában az átrendezett videó 396 helyett 403 kockát kapott, két kocka azonos időbélyeggel, és a vágásoknál egy-egy
// kocka a szomszéd rész képét mutatta. Gyökérok: a forrás kockái a szakasz elejéhez képest tört kockányi időre estek, a kódoló viszont a
// képfrissítés rácsára kerekíti az időbélyegeket (addVideoTrack frameRate). Csak csendvágással, egyetlen darabnál is így volt.
// A kodolo.js itt TÉNYLEGESEN fut, a rácsra kerekítő ál-kódolóval.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { kockaRacs } from './szerkeszto-idovonal.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VAGO = join(ROOT, 'website/assets/free/vago');
const olvas = f => readFileSync(join(VAGO, f), 'utf8').replace(/\r\n/g, '\n');
const adat = s => 'data:text/javascript;base64,' + Buffer.from(s, 'utf8').toString('base64');
const corebol = f => pathToFileURL(join(ROOT, 'core', f)).href;
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message.split('\n').slice(0, 12).join('\n     ')); } };
console.log('\n🧪 szerkeszto-kodolo');

// ál mediabunny: `fps`-es forrás (a kocka sorszáma a „képe”); a kódoló a rácsra kerekít, mint a valódi
const LIB = `
const K = globalThis.__k;
export class BlobSource {} export const ALL_FORMATS = [], QUALITY_HIGH = 1, QUALITY_MEDIUM = 2; export const canEncodeAudio = async () => true;
export class Input { async getPrimaryAudioTrack() { return null; } async getPrimaryVideoTrack() { return { getDisplayWidth: async () => 640, getDisplayHeight: async () => 360,
  getFirstTimestamp: async () => K.elso, computePacketStats: async () => ({ averagePacketRate: K.fps }) }; } }
const kocka = (i) => ({ canvas: i, timestamp: K.elso + i / K.fps, duration: 1 / K.fps });
export class CanvasSink {
  async *canvases(a, b) { for (let i = 0; i < K.db; i++) { const k = kocka(i); if (k.timestamp + k.duration > a + 1e-9 && k.timestamp < b - 1e-9) yield k; } }
  async *canvasesAtTimestamps(idok) { for await (const x of idok) { const i = Math.min(K.db - 1, Math.floor((x - K.elso) * K.fps + 1e-9)); yield i < 0 ? null : kocka(i); } }
}
export class BufferTarget { constructor() { this.buffer = new ArrayBuffer(1); } } export class Mp4OutputFormat {} export class AudioBufferSink {} export class AudioBufferSource {}
export class Output { addVideoTrack(s, o) { K.racs = o.frameRate; } addAudioTrack() {} setMetadataTags() {} async start() {} async cancel() {} async finalize() {} }
export class CanvasSource { async add(t, d) { K.ki.push({ t: Math.round(t * K.racs) / K.racs, kep: K.kep, d }); } close() {} }`;
async function fut(lista, extra, forras = {}) {
  const K = globalThis.__k = Object.assign({ fps: 30, elso: 0, db: 396, ki: [], kep: null }, forras);
  globalThis.OffscreenCanvas = class { getContext(m, o) { K.vaszon = o; return { drawImage(c) { K.kep = c; } }; } };
  const csere = { './lib/mediabunny.min.mjs': adat(LIB + '//' + Math.random()), './felirat-rajz.js': adat('export const feliratRajzol = () => {}, aktivSor = () => null;'), './mag.js': corebol('videovago-mag.js'), './eq.js': adat('export const eqAlkalmaz = null;') };
  const { renderel } = await import(adat(olvas('kodolo.js').replace(/from '(\.[^']+)'/g, (m, u) => 'from ' + JSON.stringify(csere[u])) + '\n//' + Math.random()));
  await renderel({}, lista, [], 'klasszikus', () => {}, null, null, extra);
  return K.ki;
}
const ossz = l => l.reduce((s, x) => s + x.end - x.start, 0);
/** Szigorúan növekvő idő, hézag nélkül; minden kocka annak a szakasznak a képe, amelyikben az ideje van. */
function ellenoriz(ki, lista, fps, nev, elso = 0) {
  ki.forEach((k, i) => assert.ok(Math.abs(k.t - i / fps) < 1e-9, `${nev}: ${i}. időbélyeg ${k.t}`));
  assert.ok(Math.abs(ki.length / fps - ossz(lista)) <= 0.5 / fps + 1e-9, `${nev}: ${ki.length} kocka / ${ossz(lista)} s`);
  for (const k of ki) {
    let e = 0, j = 0;
    while (j < lista.length - 1 && k.t >= e + lista[j].end - lista[j].start - 1e-6) { e += lista[j].end - lista[j].start; j++; }
    const a = elso + k.kep / fps, d = lista[j];
    assert.ok(a + 1 / fps > d.start + 1e-9 && a < d.end - 1e-9, `${nev}: ${k.t.toFixed(4)} s-nál idegen kocka (${k.kep})`);
    assert.ok(Math.abs(a - (d.start + k.t - e)) <= 1 / fps + 1e-6, `${nev}: ${k.t.toFixed(4)} s-nál elcsúszott kocka`);
  }
}
const CSENDES = [{ start: 0, end: 2.64, k: 0 }, { start: 6.38, end: 9.14, k: 0 }, { start: 9.98, end: 12.01, k: 0 }];
const ATRENDEZETT = [{ start: 6.9933, end: 9.14, k: 0 }, { start: 9.98, end: 10.5, k: 0 }, { start: 0, end: 2.64, k: 1 }, { start: 3.4933, end: 5.24, k: 2 }, { start: 6.38, end: 6.9933, k: 2 }, { start: 10.5, end: 12.01, k: 3 }];

await t('🎞️ a kész videóban minden kockának saját ideje van, és a vágásnál sincs idegen kép (egy darabnál, átrendezve, 24–60 kép/s)', async () => {
  for (const fps of [24, 25, 30, 50, 60]) for (const [nev, l] of [['csendvágás', CSENDES], ['átrendezve', ATRENDEZETT], ['duplázva', [...ATRENDEZETT.slice(0, 2), ...ATRENDEZETT]]]) {
    const ki = await fut(l, { racs: f => kockaRacs(l, f) }, { fps, db: Math.round(13.2 * fps) });
    ellenoriz(ki, l, fps, nev + ' ' + fps);
  }
});

// 12-24, mérve: a kártyán lévő vászonról (Chrome, Intel) 370 kockából 1–8 teljesen feketén került a fájlba; a processzoré nem
await t('⬛ a szerkesztő kódolója a processzor vásznára rajzol (a videókártyáéról fekete kockák kerültek a kész fájlba)', async () => {
  await fut(CSENDES, { racs: f => kockaRacs(CSENDES, f) }); assert.deepEqual(globalThis.__k.vaszon, { willReadFrequently: true });
  await fut(CSENDES, {}); assert.equal(globalThis.__k.vaszon, undefined, 'a régi lap útja változatlan');
});

await t('🎞️ vágatlan videónál minden forráskocka pontosan egyszer, sorban; későn kezdődő képsávnál az első kocka tölti ki az elejét', async () => {
  const l = [{ start: 0, end: 13.2, k: 0 }], racs = f => kockaRacs(l, f);
  assert.deepEqual((await fut(l, { racs })).map(k => k.kep), Array.from({ length: 396 }, (_, i) => i));
  const keso = await fut(l, { racs }, { elso: 0.1 });
  assert.deepEqual(keso.slice(0, 6).map(k => k.kep), [0, 0, 0, 0, 1, 2]); assert.equal(keso.length, 396);
});

await t('🕰️ `racs` nélkül (az élő régi lap) a kimenet bájtra a régi: ugyanazok a kockák ugyanazokkal az időbélyegekkel', async () => {
  const ki = await fut(CSENDES, {});
  const var_ = []; let e = 0, u = -1;   // a 12-05-i képlet
  for (const d of CSENDES) { for (let i = 0; i < 396; i++) { const ts = i / 30; if (!(ts + 1 / 30 > d.start + 1e-9 && ts < d.end - 1e-9)) continue; let x = e + Math.max(0, ts - d.start); if (x <= u) x = u + 1e-4; var_.push({ t: Math.round(x * 30) / 30, kep: i, d: Math.max(1 / 240, Math.min(1 / 30, d.end - ts)) }); u = x; } e += d.end - d.start; }
  assert.deepEqual(ki, var_);
  const vago = olvas('vago.js');
  assert.equal(/racs/.test(vago), false, 'a régi vezérlő nem kér rácsot');
  assert.equal(/from '[^']*szerkeszto-idovonal/.test(olvas('kodolo.js')), false, 'a régi lap nem tölt le új fájlt: a rácsot a hívó adja');
  assert.ok(/racs: \(fps\) => kockaRacs\(lista, fps\)/.test(olvas('szerkeszto.js')), 'a szerkesztő kéri');
});

if (hiba) { console.log(`\n❌ szerkeszto-kodolo.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-kodolo.test: mind rendben');
