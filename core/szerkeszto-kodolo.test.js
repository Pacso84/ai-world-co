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
export class BlobSource {} export const ALL_FORMATS = [], QUALITY_HIGH = 1, QUALITY_MEDIUM = 2; export const canEncodeAudio = async () => !K.nincsKodek;
export class Input { async getPrimaryAudioTrack() { return K.hang ? { getSampleRate: async () => K.hang.sr, getNumberOfChannels: async () => K.hang.csat } : null; } async getPrimaryVideoTrack() { return { getDisplayWidth: async () => 640, getDisplayHeight: async () => 360,
  getFirstTimestamp: async () => K.elso, computePacketStats: async (n) => ({ averagePacketRate: K.idok ? n / (K.idok[n] - K.idok[0]) : K.fps }) }; } }
const ido = (i) => (K.idok ? K.idok[i] ?? K.vege : K.elso + i / K.fps), kocka = (i) => ({ canvas: i, timestamp: ido(i), duration: K.idok ? ido(i + 1) - ido(i) : 1 / K.fps });
export class EncodedPacketSink { async *packets(a, b, o) { if (K.csomagHiba) throw new Error('csomag'); K.csakAdat = o && o.metadataOnly;
  for (let i = 0; i < K.db; i++) { K.olvasott = i + 1; yield kocka(i % 3 === 1 && i + 1 < K.db ? i + 1 : i % 3 === 2 ? i - 1 : i); } } }   // dekódolási sorrend (B-kockák)
export class CanvasSink {
  async *canvases(a, b) { for (let i = 0; i < K.db; i++) { const k = kocka(i); if (k.timestamp + k.duration > a + 1e-9 && k.timestamp < b - 1e-9) yield k; } }
  async *canvasesAtTimestamps(idok) { for await (const x of idok) { const i = K.idok ? K.idok.filter((y) => y <= x + 1e-9).length - 1 : Math.min(K.db - 1, Math.floor((x - K.elso) * K.fps + 1e-9)); yield i < 0 ? null : kocka(i); } }
}
export class BufferTarget { constructor() { this.buffer = new ArrayBuffer(1); } } export class Mp4OutputFormat {}
export class AudioBufferSink { async *buffers(a, b) { const { sr, csat, jel } = K.hang, S = Math.floor(a), E = Math.min(K.db / K.fps, Math.ceil(b)); for (let m = S; m < E; m++) {
  const buffer = new AudioBuffer({ length: sr, numberOfChannels: csat, sampleRate: sr }); for (let c = 0; c < csat; c++) buffer.copyToChannel(Float32Array.from({ length: sr }, (_, i) => jel(m + i / sr)), c); yield { timestamp: m, buffer }; } } }
export class AudioBufferSource { async add(b) { K.hangKi.push(b); } close() { K.hangZar++; } }
export class Output { addVideoTrack(s, o) { K.racs = o.frameRate; } addAudioTrack() { K.hangSav = true; } setMetadataTags(m) { K.megj = m.comment; } async start() {} async cancel() {} async finalize() {} }
export class CanvasSource { async add(t, d) { K.ki.push({ t: Math.round(t * K.racs) / K.racs, kep: K.kep, d }); } close() {} }`;
async function fut(lista, extra, forras = {}) {
  const K = globalThis.__k = Object.assign({ fps: 30, elso: 0, db: 396, ki: [], kep: null, hangKi: [], hangZar: 0 }, forras);
  globalThis.OffscreenCanvas = class { getContext(m, o) { K.vaszon = o; return { drawImage(c) { (K.rajz = K.rajz || []).push(c); if (c !== 'javitott') K.kep = c; } }; } };
  const csere = { './lib/mediabunny.min.mjs': adat(LIB + '//' + Math.random()), './felirat-rajz.js': adat('export const feliratRajzol = () => { (globalThis.__k.rajz = globalThis.__k.rajz || []).push("felirat"); }, aktivSor = () => null;'), './szerkeszto-mag.js': corebol('szerkeszto-mag.js'),
    './kepjavito.js': adat('export const kepjavitoLetrehoz = (...a) => globalThis.__k.kepjavito(...a);'), './mag.js': corebol('videovago-mag.js'), './szerkeszto-hatter.js': corebol('szerkeszto-hatter.js'), './eq.js': adat('export const eqAlkalmaz = (...a) => globalThis.__k.eq(...a);'),
    './zene.js': adat(K.nincsModul ? 'throw new Error("halozat");//' + Math.random() : 'export const zeneKever = (...a) => globalThis.__k.kever(...a);') };
  const { renderel } = await import(adat(olvas('kodolo.js').replace(/(from |import\()'(\.[^']+)'/g, (m, e, u) => e + JSON.stringify(csere[u])) + '\n//' + Math.random()));
  await renderel({}, lista, K.sorok || [], 'klasszikus', K.halad || (() => {}), K.jel, K.tiszta, extra);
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

// a legrövidebb darab 0,15 mp (szerkeszto-idovonal.js MIN_MEGTART_S)
await t('🎞️ a megengedett legrövidebb, 0,15 mp-es darabokból álló sor is pontos rácsot kap', async () => {
  const kezdet = [3.0133, 0.52, 7.7, 7.85, 1.1111, 12, 5.05, 0.52], l = kezdet.map((s, k) => ({ start: s, end: s + 0.15, k }));
  for (const fps of [24, 25, 30, 50, 60]) ellenoriz(await fut(l, { racs: f => kockaRacs(l, f) }, { fps, db: Math.round(13.2 * fps) }), l, fps, '0,15 mp ' + fps);
});

// ---- 12-24 (átnézés, M3): telefonos, változó sebességű felvétel. A régi mérés az első 120 kocka átlaga: sötét, 15 kép/s-os kezdet → az egész videó 15.
/** Kockaidők: [hossz mp, kép/s] részekből; `zaj`: ennyi mp-es véletlen elcsúszás. */
const idosor = (reszek, zaj = 0) => { const ki = []; let e = 0; for (const [h, f] of reszek) { for (let i = 0; i < Math.round(h * f); i++) ki.push(e + i / f + zaj * Math.sin(i * 12.9)); e += h; } return { idok: ki, db: ki.length, vege: e }; };
const sebesseg = async forras => { await fut([{ start: 0, end: 1 }], { racs: f => kockaRacs([{ start: 0, end: 1 }], f) }, forras); return globalThis.__k.racs; };

await t('🌗 változó sebességű felvétel: a sötét, 15 kép/s-os eleje után a 30-as rész egyetlen kockája sem marad ki, és a hossz pontos', async () => {
  const f = idosor([[10, 15], [5, 30]]), l = [{ start: 0, end: 15, k: 0 }], ki = await fut(l, { racs: x => kockaRacs(l, x) }, f);
  assert.equal(globalThis.__k.racs, 30); assert.equal(ki.length, 450); assert.equal(globalThis.__k.csakAdat, true, 'csak az időket olvassa, a képadatot nem');
  ki.forEach((k, i) => assert.ok(Math.abs(k.t - i / 30) < 1e-9));
  assert.deepEqual([...new Set(ki.map(k => k.kep))], Array.from({ length: 300 }, (_, i) => i), 'minden forráskocka, sorban');
});

await t('⏱️ a jellemző sebesség: kiugró köz nem viszi el, a szokásoshoz közelit kerekíti, a többit nem; legfeljebb 60, és a végtelen csomagsort nem olvassa végig', async () => {
  const eset = [
    [[[20, 30]], 0, 30], [[[20, 30000 / 1001]], 0, 30], [[[20, 24000 / 1001]], 0, 24], [[[20, 25]], 0, 25], [[[20, 60]], 0, 60], [[[20, 30]], 0.004, 30],
    [[[0.2, 60], [20, 30]], 0, 30, 'pár sűrű kocka az elején'], [[[4, 30], [3, 0.4], [4, 30]], 0, 30, 'megakadás'], [[[6, 30], [30, 15]], 0, 30, 'a kockák negyede már 30-as'], [[[1, 30], [60, 15]], 0, 15],
    [[[20, 27.5]], 0, 28, 'nincs a közelében szokásos érték'], [[[20, 12]], 0, 12], [[[10, 120]], 0, 60], [[[10, 240]], 0, 60]
  ];
  for (const [r, zaj, vart, nev] of eset) assert.equal(await sebesseg(idosor(r, zaj)), vart, nev || JSON.stringify(r));
  const ms = idosor([[20, 60]]); ms.idok = ms.idok.map(x => Math.round(x * 1000) / 1000); assert.equal(await sebesseg(ms), 60, 'ezredmásodpercre kerekített időbélyegek (WebM)');
  assert.equal(await sebesseg({ idok: [0], db: 1, vege: 5 }), 30, 'egyetlen kocka'); assert.equal(await sebesseg({ csomagHiba: true }), 30, 'olvashatatlan csomagsor');
  await sebesseg({ fps: 240, db: 240 * 400 }); assert.ok(globalThis.__k.olvasott <= 50000, 'felső korlát: ' + globalThis.__k.olvasott);
});

await t('🕰️ változó sebességnél is: `racs` nélkül (régi lap) a sebesség a régi mérésből jön, a csomagsort nem olvassa', async () => {
  await fut([{ start: 0, end: 15 }], {}, idosor([[10, 15], [5, 30]])); assert.equal(globalThis.__k.racs, 15); assert.equal(globalThis.__k.olvasott, undefined);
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

// ---- 🌗 képjavítás a letöltött videóban (12-25, Task 6b) ----
const ALLAS = { fenyero: 30, kontraszt: 0, szinek: 0, elesseg: 0 };
const javito = (rajzol = () => 'javitott') => { const k = { meret: null, hiv: 0, zart: 0 }; k.uj = (w, h) => { k.meret = [w, h]; return { rajzol: (f, a) => { k.hiv++; k.allas = a; return rajzol(k.hiv); }, lezar: () => { k.zart++; } }; }; return k; };
await t('🌗 minden kocka javítva kerül a fájlba, a felirat ELŐTT; a kockák száma és ideje változatlan; a végén a videókártya felszabadul', async () => {
  const racs = f => kockaRacs(ATRENDEZETT, f), alap = await fut(ATRENDEZETT, { racs }), j = javito();
  const ki = await fut(ATRENDEZETT, { racs, kep: ALLAS }, { kepjavito: j.uj, sorok: [{}] }), r = globalThis.__k.rajz;
  assert.deepEqual(ki, alap); assert.equal(j.hiv, ki.length); assert.deepEqual([j.meret, j.allas, j.zart], [[640, 360], ALLAS, 1]);
  for (let i = 0; i < r.length; i += 3) assert.ok(typeof r[i] === 'number' && r[i + 1] === 'javitott' && r[i + 2] === 'felirat', i + ': ' + r.slice(i, i + 3));
});
await t('🌗 csupa 0-nál (vagy „Ki”) a videókártyához nem nyúl; ha nem elérhető, NINCS_KEPJAVITO — nem készül csendben javítatlan videó', async () => {
  const racs = f => kockaRacs(CSENDES, f), tilos = () => { throw new Error('nem kellett volna'); };
  for (const kep of [null, undefined, { fenyero: 0, kontraszt: 0, szinek: 0, elesseg: 0 }]) await fut(CSENDES, { racs, kep }, { kepjavito: tilos });
  await assert.rejects(fut(CSENDES, { racs, kep: ALLAS }, { kepjavito: () => null }), /NINCS_KEPJAVITO/);
});
// ---- 🖼 háttércsere a letöltött videóban (12-27) ----
const hatterO = (o = {}) => { const k = { ugras: [], forras: [], kapott: [], zart: 0, hiv: 0 }; k.extra = { hatter: { mod: 'szin' }, kep: null,
  rajz: () => (o.nincsRajz ? null : { rajzol: (f, m) => { k.hiv++; k.forras.push(f); k.kapott.push(m); return o.rajzol ? o.rajzol(k.hiv) : 'javitott'; }, lezar: () => { k.zart++; } }),
  motor: { koveto: () => ({ maszk: (f, u) => { if (o.maszk) o.maszk(); k.ugras.push(u); return { kocka: f, arany: o.arany ?? 0.3 }; } }) } }; return k; };
await t('🖼 háttércsere: a maszk az EREDETI kockából, a javítás után, a felirat előtt; vágásnál a követés újraindul; az MP4 jelölve', async () => {
  const racs = f => kockaRacs(ATRENDEZETT, f), alap = await fut(ATRENDEZETT, { racs }), h = hatterO(), j = javito(() => 'fenyesebb'); let nincs = 0;
  assert.equal(globalThis.__k.megj, undefined, 'háttér és felirat nélkül nincs MI-jelölés');
  const ki = await fut(ATRENDEZETT, { racs, kep: ALLAS, hatter: h.extra, nincsEmber: () => { nincs++; } }, { kepjavito: j.uj, sorok: [{}] }), r = globalThis.__k.rajz;
  assert.deepEqual(ki, alap); assert.equal(h.zart, 1); assert.equal(nincs, 0);
  assert.ok(h.forras.every(f => f === 'fenyesebb'), 'a javított képre kerül'); assert.ok(h.kapott.every((m, i) => m.kocka === ki[i].kep), 'a maszk az eredeti kockáé');
  for (let i = 0; i < r.length; i += 3) assert.ok(typeof r[i] === 'number' && r[i + 1] === 'javitott' && r[i + 2] === 'felirat');
  const vagas = ki.map((k, i) => i === 0 || k.kep < ki[i - 1].kep || k.kep - ki[i - 1].kep > 12);
  assert.ok(vagas.filter(Boolean).length > 1); assert.deepEqual(h.ugras, vagas);
  assert.equal(globalThis.__k.megj, 'Captions generated with AI · Background edited with AI · aiworldhq.com');
});
await t('🖼 a háttér kiesésénél NEM készül csendben eredeti hátterű videó; kis kiesést megvár; a „nincs ember” jelzést ad', async () => {
  const l = [{ start: 0, end: 0.2, k: 0 }], racs = f => kockaRacs(l, f);
  await assert.rejects(fut(l, { racs, hatter: hatterO({ nincsRajz: true }).extra }), /NINCS_HATTER/);
  await assert.rejects(fut(l, { racs, hatter: { ...hatterO().extra, motor: null } }), /NINCS_HATTER/, 'felismerő nélkül sincs csendes eredeti háttér');
  await assert.rejects(fut(l, { hatter: hatterO().extra }), /NINCS_HATTER/, 'a régi úton nincs háttércsere');
  const m = hatterO({ maszk: () => { throw new Error('kiesett'); } }), eredeti = console.warn; console.warn = () => {};
  try { await assert.rejects(fut(l, { racs, hatter: m.extra }), /NINCS_HATTER/); } finally { console.warn = eredeti; } assert.equal(m.zart, 1);
  const h = hatterO({ rajzol: n => (n === 2 ? null : 'javitott') }); assert.equal((await fut(l, { racs, hatter: h.extra })).length, 6); assert.equal(h.hiv, 7);
  let nincs = 0; await fut(l, { racs, hatter: hatterO({ arany: 0 }).extra, nincsEmber: () => { nincs++; } }); assert.equal(nincs, 1);
});
await t('🌗 ha a videókártya egy pillanatra kiesik, a kódoló megvárja, és a kockát is újrarajzolja; megszakításkor is felszabadul', async () => {
  const l = [{ start: 0, end: 0.2, k: 0 }], racs = f => kockaRacs(l, f), j = javito(n => (n === 2 ? null : 'javitott'));
  assert.equal((await fut(l, { racs, kep: ALLAS }, { kepjavito: j.uj })).length, 6); assert.equal(j.hiv, 7); assert.deepEqual(globalThis.__k.rajz.slice(0, 5), [0, 'javitott', 1, 1, 'javitott']);
  const c = new AbortController(), m = javito(() => { c.abort(); return null; }); await assert.rejects(fut(l, { racs, kep: ALLAS }, { kepjavito: m.uj, jel: c.signal }), /MEGSZAKITVA/); assert.equal(m.zart, 1);
});

// ---- 🎵 zene a letöltött videóban (12-24, Task 5) ----
globalThis.AudioBuffer = class { constructor(o) { if (globalThis.__k.puffHiba && o.length > o.sampleRate) throw new Error('memoria'); Object.assign(this, { numberOfChannels: 1 }, o); this.savok = Array.from({ length: this.numberOfChannels }, () => new Float32Array(o.length)); }
  getChannelData(c) { if (c >= this.numberOfChannels) throw new Error('IndexSizeError'); return this.savok[c]; } copyToChannel(d, c, tol = 0) { const s = this.savok[c]; s.set(d.subarray(0, Math.max(0, s.length - tol)), tol); } };
const HANG = { sr: 1000, csat: 2, jel: x => x / 100 };              // a minta értéke = a forrás ideje / 100
const DAL = { buffer: {}, szakaszok: [], gain: { video: 1, zene: 1 }, eq: null };
const kever = async (v, hossz, sr) => { const k = globalThis.__k; k.kevert = { v, hossz, sr, db: (k.kevert ? k.kevert.db : 0) + 1 }; const ki = new AudioBuffer({ length: Math.round(hossz * sr), numberOfChannels: 2, sampleRate: sr }); for (const s of ki.savok) s.fill(0.7); return ki; };
const minta = () => globalThis.__k.hangKi.flatMap(b => [...b.savok[0]]);
const zenevel = async (forras, extra = {}, lista = ATRENDEZETT) => { const jelez = []; const warn = console.warn; console.warn = () => {}; try { await fut(lista, { racs: f => kockaRacs(lista, f), zene: DAL, zeneHiba: x => jelez.push(x), ...extra }, { kever, ...forras }); } finally { console.warn = warn; } return { k: globalThis.__k, jelez }; };
const vartIdok = l => { let e = 0; return l.flatMap(d => { const n = Math.round((e + d.end - d.start) * 1000) - Math.round(e * 1000); e += d.end - d.start; return Array.from({ length: n }, (_, i) => (Math.round(d.start * 1000) + i) / 1e5); }); };

await t('🎵 a teljes hang EGY pufferben megy a keverőbe (átrendezett darabok, a kész idővonalon), és a kimenetre csak a kevert hang kerül, 1 s-os szeletekben', async () => {
  const { k, jelez } = await zenevel({ hang: HANG }), n = Math.round(ossz(ATRENDEZETT) * 1000);
  assert.equal(k.kevert.db, 1); assert.equal(k.kevert.sr, 1000); assert.ok(Math.abs(k.kevert.hossz - ossz(ATRENDEZETT)) < 1e-9); assert.equal(k.kevert.v.length, n); assert.equal(k.kevert.v.numberOfChannels, 2);
  const vart = vartIdok(ATRENDEZETT); for (const s of k.kevert.v.savok) s.forEach((x, i) => assert.ok(Math.abs(x - vart[i]) < 1e-6, i + '. minta: ' + x + ' / ' + vart[i]));
  const m = minta(); assert.equal(m.length, n); assert.ok(m.every(x => Math.abs(x - 0.7) < 1e-6)); assert.ok(k.hangKi.every(b => b.length <= 1000)); assert.equal(k.hangZar, 1); assert.deepEqual(jelez, []);
});

await t('🎵 a zene az EQ UTÁN keveredik; a zajszűrt hanggal is', async () => {
  const eq = async l => { const b = l[0]; l.forEach(x => x.savok.forEach(s => s.fill(0.25))); return { lista: l.slice(), ok: null }; };
  const { k } = await zenevel({ hang: HANG, eq }, { eq: [3, 0, 0, 0, 0] }); assert.ok(k.kevert.v.savok.every(s => s.every(x => x === 0.25)), 'a keverő a már szűrt hangot kapja'); assert.equal(k.hangKi.length, Math.ceil(ossz(ATRENDEZETT)));
  const { k: z } = await zenevel({ hang: HANG, tiszta: { sampleRate: 1000, pcm: new Float32Array(13200).fill(0.125) } }); assert.equal(z.kevert.v.numberOfChannels, 1); assert.ok(z.kevert.v.savok[0].every(x => x === 0.125));
});

await t('🎵 hang nélküli videó + zene: a kimenet kap hangsávot, a hang a zenéből áll; zene nélkül továbbra sincs hangsáv', async () => {
  const { k, jelez } = await zenevel({}); assert.equal(k.hangSav, true); assert.equal(k.kevert.v, null); assert.equal(k.kevert.sr, 48000);
  assert.equal(minta().length, Math.round(ossz(ATRENDEZETT) * 48000)); assert.equal(k.hangZar, 1); assert.deepEqual(jelez, []);
  await fut(CSENDES, { racs: f => kockaRacs(CSENDES, f), zene: null }); assert.equal(globalThis.__k.hangSav, undefined);
});

await t('🛟 zene-hiba (keverés, modul, memória, nincs hangkódoló): az export elkészül, a zene nélküli hang megy tovább, egyszer jelez', async () => {
  const vart = vartIdok(ATRENDEZETT), jo = m => { assert.equal(m.length, vart.length); m.forEach((x, i) => assert.ok(Math.abs(x - vart[i]) < 1e-6)); }, rossz = async () => { throw new Error('memoria'); };
  for (const [nev, f] of [['keverés', { kever: rossz }], ['modul', { nincsModul: true }], ['memória a gyűjtésnél', { puffHiba: true }]]) {
    const { k, jelez } = await zenevel({ hang: HANG, ...f }); assert.deepEqual(jelez, ['hiba'], nev); jo(minta()); assert.equal(k.hangZar, 1, nev); assert.ok(k.ki.length > 200, nev);
  }
  const { k, jelez } = await zenevel({ kever: rossz }); assert.deepEqual(jelez, ['hiba']); assert.equal(k.hangKi.length, 0, 'hang nélküli videó: üres sáv, a kész fájlba nem kerül'); assert.equal(k.hangZar, 1); assert.ok(k.ki.length > 200);
  const n = await zenevel({ hang: HANG, nincsKodek: true }); assert.deepEqual(n.jelez, ['hiba']); assert.equal(n.k.hangSav, undefined); assert.ok(n.k.ki.length > 200);
  await zenevel({ hang: HANG, kever: rossz }, { zeneHiba: () => { throw new Error('felület'); } }); jo(minta()); await zenevel({ hang: HANG, kever: rossz }, { zeneHiba: undefined }); jo(minta());
});

// 12-24, döntés: amit a látogató elnémított vagy lehalkított, az zene-hibánál sem kerülhet teljes hangerővel a megosztott fájlba
await t('🔇 zene-hibánál a videó hangja a beállított hangerővel megy tovább; elnémítva (Csak a zene, 0 %) a kész videó néma', async () => {
  const vart = vartIdok(ATRENDEZETT), rossz = async () => { throw new Error('memoria'); };
  for (const [nev, f] of [['keverés', { kever: rossz }], ['modul', { nincsModul: true }], ['memória a gyűjtésnél', { puffHiba: true }]]) for (const video of [0, 0.5, 1]) {
    const { k, jelez } = await zenevel({ hang: HANG, ...f }, { zene: { ...DAL, gain: { video, zene: 1 } } }), m = minta(), n = nev + ' ' + video;
    assert.deepEqual(jelez, ['hiba'], n); assert.equal(k.hangZar, 1, n); assert.ok(k.ki.length > 200, n);
    if (!video) { assert.equal(m.length, 0, n + ': semmi nem íródik a hangsávba'); continue; }
    assert.equal(m.length, vart.length, n); m.forEach((x, i) => assert.ok(Math.abs(x - vart[i] * video) < 1e-6, n + ' ' + i + '. minta: ' + x));
    assert.ok(k.hangKi.every(b => b.savok.every((s, c) => !c || s.every((x, i) => x === b.savok[0][i]))), n + ': minden csatorna');
  }
  const { k, jelez } = await zenevel({ kever: rossz }, { zene: { ...DAL, gain: { video: 0, zene: 1 } } }); assert.deepEqual(jelez, ['hiba'], 'hang nélküli videó'); assert.equal(k.hangKi.length, 0); assert.equal(k.hangZar, 1);
  const { k: jo } = await zenevel({ hang: HANG }, { zene: { ...DAL, gain: { video: 0.5, zene: 1 } } }); assert.ok(minta().every(x => Math.abs(x - 0.7) < 1e-6), 'sikeres keverésnél nincs második halkítás'); assert.ok(Math.abs(jo.kevert.v.savok[0][100] - vart[100]) < 1e-6, 'a keverő a teljes hangerejű hangot kapja');
});

await t('⏹️ megszakítás keverés közben: AbortError, a zene-hiba nem szól, a hang nem íródik ki; a haladás közben is mozog', async () => {
  const c = new AbortController(); let kapott;
  const lassu = async (v, h, sr, z, jel) => { kapott = jel; await new Promise(r => setTimeout(r, 30)); c.abort(); throw new Error('leallt'); };
  const jelez = [], h = []; await assert.rejects(fut(CSENDES, { racs: f => kockaRacs(CSENDES, f), zene: DAL, zeneHiba: x => jelez.push(x) }, { hang: HANG, kever: lassu, jel: c.signal, halad: x => h.push(x) }), { name: 'AbortError' });
  assert.equal(kapott, c.signal, 'a keverő is megkapja a jelet'); assert.deepEqual(jelez, []); assert.equal(globalThis.__k.hangKi.length, 0); assert.ok(h.length > 200 && !h.includes(1));
});

await t('🕰️ `zene` nélkül a hangút a régi: darabonként, gyűjtés nélkül; a régi lap a zene moduljait nem tölti le', async () => {
  await fut(CSENDES, {}, { hang: HANG, nincsModul: true }); const m = minta(), vart = vartIdok(CSENDES);
  assert.equal(m.length, vart.length); m.forEach((x, i) => assert.ok(Math.abs(x - vart[i]) < 1e-6)); assert.equal(globalThis.__k.hangKi.length, 11, 'másodperces darabok a szakaszhatárokon vágva, egyben tartva nem'); assert.equal(globalThis.__k.hangZar, 1);
  assert.equal(/from '[^']*zene/.test(olvas('kodolo.js')), false, 'csak igény szerint (import())'); assert.equal(/\bzene(:|\.js|Hiba)/.test(olvas('vago.js')), false);
});

if (hiba) { console.log(`\n❌ szerkeszto-kodolo.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-kodolo.test: mind rendben');
