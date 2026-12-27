// 🎬 Szerkesztőablak — a letöltött videó kockái (2026-12-24, 2. kör, Task 7). Ingyenes, hálózat nélküli.
// MIÉRT: a böngészős próbában az átrendezett videó 396 helyett 403 kockát kapott, két kocka azonos időbélyeggel, és a vágásoknál egy-egy
// kocka a szomszéd rész képét mutatta. Gyökérok: a forrás kockái a szakasz elejéhez képest tört kockányi időre estek, a kódoló viszont a
// képfrissítés rácsára kerekíti az időbélyegeket (addVideoTrack frameRate). Csak csendvágással, egyetlen darabnál is így volt.
// A kodolo.js itt TÉNYLEGESEN fut, a rácsra kerekítő ál-kódolóval.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { getEventListeners } from 'events';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { kockaRacs } from './szerkeszto-idovonal.js';
import { spsMeret, tizenhatra } from './h264-vagas.js';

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
export class BlobSource {} export const ALL_FORMATS = [], QUALITY_HIGH = 1, QUALITY_MEDIUM = 2; export const canEncodeAudio = async (k, o) => !K.nincsKodek && (!K.kodolhato || K.kodolhato(k, o));
const hangsav = () => (K.hang ? { canDecode: async () => !K.hang.nemOlvas, getSampleRate: async () => K.hang.leirt || K.hang.sr, getNumberOfChannels: async () => K.hang.csat } : null);
export class Input { async getPrimaryAudioTrack() { return hangsav(); } async getAudioTracks() { return [hangsav()].filter(Boolean); } async getPrimaryVideoTrack() { return { getDisplayWidth: async () => (K.meret || [640, 360])[0], getDisplayHeight: async () => (K.meret || [640, 360])[1],
  getFirstTimestamp: async () => K.elso, computePacketStats: async (n) => ({ averagePacketRate: K.idok ? n / (K.idok[n] - K.idok[0]) : K.fps }) }; } }
const ido = (i) => (K.idok ? K.idok[i] ?? K.vege : K.elso + i / K.fps), kocka = (i) => ({ canvas: { eredeti: i }, timestamp: ido(i), duration: K.idok ? ido(i + 1) - ido(i) : 1 / K.fps });
export class EncodedPacketSink { async getPacket(t) { return { timestamp: Math.floor(t * K.fps + 1e-6) / K.fps }; } async getNextKeyPacket(p) { const t = Math.floor(p.timestamp + 1e-6) + 1; return t < K.elso + K.db / K.fps ? { timestamp: t } : null; }   // kulcskocka másodpercenként
  async *packets(a, b, o) { if (K.csomagHiba) throw new Error('csomag'); K.csakAdat = o && o.metadataOnly;
  for (let i = 0; i < K.db; i++) { K.olvasott = i + 1; yield kocka(i % 3 === 1 && i + 1 < K.db ? i + 1 : i % 3 === 2 ? i - 1 : i); } } }   // dekódolási sorrend (B-kockák)
export class CanvasSink { constructor(v, o) { K.olvaso = this.o = o; }
  async *canvases(a, b) { for (let i = 0; i < K.db; i++) { const k = kocka(i); if (k.timestamp + k.duration > a + 1e-9 && k.timestamp < b - 1e-9) yield k; } }
  async *canvasesAtTimestamps(idok) { for await (const x of idok) { if (K.kepHiba && K.kepHiba(x, this.o)) throw new Error('Decoding error.'); const i = K.idok ? K.idok.filter((y) => y <= x + 1e-9).length - 1 : Math.min(K.db - 1, Math.floor((x - K.elso) * K.fps + 1e-9)); yield i < 0 ? null : kocka(i); } }
}
export class BufferTarget { constructor() { this.buffer = new ArrayBuffer(1); } } export class Mp4OutputFormat {}
export class AudioBufferSink { async *buffers(a, b) { const { sr, csat, jel, rossz } = K.hang, S = Math.floor(a), E = Math.min(K.db / K.fps, Math.ceil(b)); for (let m = S; m < E; m++) { if (rossz === m) throw new Error('Decoding error.');
  const buffer = new AudioBuffer({ length: sr, numberOfChannels: csat, sampleRate: sr }); for (let c = 0; c < csat; c++) buffer.copyToChannel(Float32Array.from({ length: sr }, (_, i) => jel(m + i / sr)), c); yield { timestamp: m, duration: 1, buffer }; } } }
export class AudioBufferSource { constructor(o) { K.hangKodek = o.codec; } async add(b) { K.hangKi.push(b); } close() { K.hangZar++; } }
export class NullTarget {} export class EncodedVideoPacketSource { constructor() { K.fajl = []; } async add(p, meta) { if (!K.fajl.length) K.fajlMeta = meta; K.fajl.push(p); } close() { K.kepZar = (K.kepZar || 0) + 1; } }
export class Output { addVideoTrack(s, o) { K.racs = o.frameRate; this.v = s; } addAudioTrack() { K.hangSav = true; } setMetadataTags(m) { K.megj = m.comment; } async start() {} async cancel() {} async finalize() { if (K.vegen && this.v.kiad) this.v.kiad(); } }
const ue = (n) => { const x = (n + 1).toString(2); return '0'.repeat(x.length - 1) + x; };
const leiras = (w, h) => { const b = '01100111' + '01000010' + '00000000' + '00011110' + '1111' + '010' + '0' + ue(w / 16 - 1) + ue(h / 16 - 1) + '11001', s = b.padEnd(Math.ceil(b.length / 8) * 8, '0').match(/.{8}/g).map((x) => parseInt(x, 2)); return Uint8Array.from([1, 66, 0, 30, 255, 225, 0, s.length, ...s, 1, 0, 1, 104]); };
export class CanvasSource { constructor(c, o) { K.forras = c; K.forrasDb = (K.forrasDb || 0) + 1; this.o = o; this.sor = []; }   // kulcskocka 2 mp-enként, mint a könyvtárban
  kiad() { for (const { t, d, kep } of this.sor.splice(0)) { const resz = Math.floor(t / 2 + 1e-9), type = resz !== this.resz ? 'key' : 'delta', elso = this.resz === undefined; this.resz = resz; if (!this.o.onEncodedPacket) continue;
    const p = { type, data: Uint8Array.from(K.csomag), timestamp: t, duration: d, kep }; if (!elso) { this.o.onEncodedPacket(p); continue; } this.o.onEncodedPacket(p, K.meta = K.nincsLeiras ? undefined : { decoderConfig: { description: K.rosszLeiras ? Uint8Array.from([1, 2, 3]) : leiras(K.forras.w, K.forras.h + (K.masLeiras && K.masLeiras() ? 16 : 0)), codedWidth: K.forras.w, codedHeight: K.forras.h, displayAspectWidth: K.forras.w, displayAspectHeight: K.forras.h } }); } }
  async add(t, d) { if (K.kodoloHiba && K.kodoloHiba(K.forras, K.ki.length)) throw new Error('This specific encoder configuration is not supported by this browser.'); for (let v; K.kepVar && (v = K.kepVar());) await v; const kk = Math.round(t * K.racs) / K.racs; if (!(K.elveszt && K.elveszt(K.ki.length))) this.sor.push({ t: kk, d, kep: K.kep }); K.ki.push({ t: kk, kep: K.kep, d }); if (!K.vegen) this.kiad(); } close() {} }`;
const nal = (...l) => l.flatMap(x => [0, 0, 0, x.length, ...x]), KOCKA = nal([6, 0x67, 7, 0x67], [0x65, 0, 0, 0, 1, 0x67, 7]);   // SEI + kép: a 7-es csak az egység ELSŐ bájtjában jelent leírást
const pont = (x, y) => (0xff000000 | (y + 1) << 12 | (x + 1)) >>> 0;   // minden képpont színe a saját helye
const jav = f => ({ eredeti: f.eredeti, kesz: true }), hanyas = l => l.map(f => f.eredeti);   // a javított kép tudja, melyik eredeti kockából lett
async function fut(lista, extra, forras = {}) {
  const K = globalThis.__k = Object.assign({ fps: 30, elso: 0, db: 396, ki: [], kep: null, hangKi: [], hangZar: 0, csomag: KOCKA }, forras);
  globalThis.OffscreenCanvas = class {
    constructor(w, h) { this.w = w; this.h = h; K.vaszonDb = (K.vaszonDb || 0) + 1; if (K.kepes) this.px = new Uint32Array(w * h); }
    getContext(m, o) {
      K.vaszon = o; const { w, h } = this, v = this;
      return {
        drawImage(c, x, y, cw = w, ch = h) { (K.rajz = K.rajz || []).push(c); (K.hova = K.hova || []).push([w, h, x, y, cw, ch].join()); K.kep = c.eredeti; if (v.px) for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) v.px[j * w + i] = pont(i, j); },
        createImageData: (a, b) => ({ width: a, height: b, data: new Uint8ClampedArray(a * b * 4) }),
        getImageData(x, y, a, b) { const ki = new Uint32Array(a * b); if (v.px) for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) ki[j * a + i] = v.px[(y + j) * w + x + i]; return { data: new Uint8ClampedArray(ki.buffer) }; },
        putImageData(d, x, y) { (K.szel = K.szel || []).push([x, y, d.width, d.height]); if (v.px) { const be = new Uint32Array(d.data.buffer); for (let j = 0; j < d.height; j++) for (let i = 0; i < d.width; i++) v.px[(y + j) * w + x + i] = be[j * d.width + i]; } }
      };
    }
  };
  const lib = adat(LIB + '//' + Math.random()), csere = { './lib/mediabunny.min.mjs': lib, './kepsav.js': adat(olvas('kepsav.js').replace("'./lib/mediabunny.min.mjs'", JSON.stringify(lib))), './hang-egyforma.js': adat(olvas('hang-egyforma.js').replace("'./hang-atalakit.js'", JSON.stringify(corebol('hang-atalakit.js')))), './olvaso.js': adat(olvas('olvaso.js').replace("'./lib/mediabunny.min.mjs'", JSON.stringify(lib)).replace("'./hang-potlo.js'", JSON.stringify(adat('export const potSav = async () => null, sajat = async () => false;')))), './hang-atalakit.js': corebol('hang-atalakit.js'), './felirat-rajz.js': adat('export const feliratRajzol = () => { (globalThis.__k.rajz = globalThis.__k.rajz || []).push("felirat"); }, aktivSor = () => null;'), './szerkeszto-mag.js': corebol('szerkeszto-mag.js'),
    './kepjavito.js': adat('export const kepjavitoLetrehoz = (...a) => globalThis.__k.kepjavito(...a);'), './mag.js': corebol('videovago-mag.js'), './szerkeszto-hatter.js': corebol('szerkeszto-hatter.js'), './h264-vagas.js': corebol('h264-vagas.js'), './eq.js': adat('export const eqAlkalmaz = (...a) => globalThis.__k.eq(...a);'),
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
// 12-27 (user: „tessék kijavitani!”): a videókártya kódolója a 16-os tömb hiányzó részét nullázta, és a zöld a kép szélére szivárgott
await t('🟩 a kódoló 16-ra kiegészített képet kap, a szélén túl a szélső képponttal (a sarokban is); a fájl látható mérete változatlan', async () => {
  const l = [{ start: 0, end: 0.2, k: 0 }];
  for (const [w, h] of [[640, 360], [22, 32], [32, 18], [22, 18], [406, 720], [1080, 1920]]) {
    const ki = await fut(l, { racs: f => kockaRacs(l, f) }, { meret: [w, h], kepes: w < 100 }), K = globalThis.__k, d = K.meta.decoderConfig, kw = tizenhatra(w), kh = tizenhatra(h), nev = w + 'x' + h;
    assert.deepEqual([K.forras.w, K.forras.h], [kw, kh], nev); assert.equal(ki.length, 6);
    assert.deepEqual([d.codedWidth, d.codedHeight], [w, h], nev);
    assert.deepEqual([d.displayAspectWidth, d.displayAspectHeight], [w, h], 'a megjelenítési arány is (Chrome: 1088 maradt → a kész videó 1088 széles lett)');
    assert.deepEqual(spsMeret(d.description.slice(8, 8 + d.description[7])), { cw: kw, ch: kh, w, h }, nev);
    // csak a hiányzó szegély íródik, minden kockánál: az egész kép másolása telefonon kockánként 3–19 ms volt
    const vart = [...(kw > w ? [[w, 0, kw - w, h]] : []), ...(kh > h ? [[0, h, kw, kh - h]] : [])];
    assert.deepEqual(K.szel, Array.from({ length: 6 }, () => vart).flat(), nev);
    if (K.kepes) for (let y = 0; y < kh; y++) for (let x = 0; x < kw; x++) assert.equal(K.forras.px[y * kw + x], pont(Math.min(x, w - 1), Math.min(y, h - 1)), `${nev}: ${x},${y}`);
  }
});

await t('🟩 a képjavító és a háttércsere pontosan a kép méretét kapja, nem a kiegészített vásznat (különben 0,7%-kal elcsúszna a kivágás)', async () => {
  const l = [{ start: 0, end: 0.2, k: 0 }], kapott = [];
  await fut(l, { racs: f => kockaRacs(l, f), kep: { fenyero: 30, kontraszt: 0, szinek: 0, elesseg: 0 } }, { meret: [1080, 1920], kepjavito: (w, h) => ({ rajzol(f) { kapott.push([w, h, f.eredeti, !!f.kesz].join()); return jav(f); }, lezar() {} }) });
  const K = globalThis.__k; assert.deepEqual([K.olvaso.width, K.olvaso.height], [1080, 1920], 'a kiolvasott kocka mérete'); assert.equal(K.forras.w, 1088);
  assert.deepEqual(kapott, [0, 1, 2, 3, 4, 5].map(i => `1080,1920,${i},false`), 'maga a kiolvasott kocka'); assert.deepEqual([...new Set(K.hova)], ['1088,1920,0,0,1080,1920'], 'a kész kép a kép helyére, nem széthúzva');
});

await t('🟩 16-tal osztható méretnél és a régi lapon (nincs `racs`) semmi nem változik: nincs kiegészítés, a leíráshoz nem nyúl', async () => {
  const l = [{ start: 0, end: 0.2, k: 0 }];
  for (const [extra, meret] of [[{ racs: f => kockaRacs(l, f) }, [720, 1280]], [{}, [1080, 1920]]]) {
    await fut(l, extra, { meret }); const K = globalThis.__k;
    assert.deepEqual([K.forras.w, K.forras.h], meret); if (extra.racs) assert.equal(K.meta.decoderConfig.codedHeight, meret[1]); else assert.equal(K.meta, undefined); assert.equal(K.szel, undefined); assert.equal(K.forrasDb, 1);
  }
});

await t('🛟 ismeretlen kódoló-leírásnál a videó a régi módon készül el, dupla kocka és hiba nélkül', async () => {
  const eredeti = console.warn; console.warn = () => {};
  try {
    await fut(CSENDES, { racs: f => kockaRacs(CSENDES, f) }, { rosszLeiras: true }); const K = globalThis.__k;
    assert.equal(K.forrasDb, 2); assert.deepEqual([K.forras.w, K.forras.h], [640, 360]); assert.equal(K.ki.length, 1 + 223);
  } finally { console.warn = eredeti; }
});

// 12-27, független átnézés: három helyzet, amikor a kiegészített út nem járható
const csendben = async fn => { const e = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = e; } };
await t('🛟 ha a kódoló a képek közé is tesz leírást (Windowsos Firefox), az felülírná a miénket: a videó a régi módon készül, nem 1088 képpontosan', () => csendben(async () => {
  const racs = f => kockaRacs(CSENDES, f);
  await fut(CSENDES, { racs }, { csomag: nal([9, 0x10], [0x67, 66, 0, 30], [0x68, 1], [0x65, 1, 2]) }); let K = globalThis.__k;
  assert.equal(K.forrasDb, 2); assert.deepEqual([K.forras.w, K.forras.h], [640, 360]);
  await fut(CSENDES, { racs }); K = globalThis.__k; assert.equal(K.forrasDb, 1, 'rendes képkocka: marad a kiegészített út'); assert.equal(K.forras.h, 368);
}));

await t('🛟 ha a kódoló a kiegészített méretet nem vállalja, a videó az eredeti méretben készül el; ha azt sem, a valódi hibát kapjuk', () => csendben(async () => {
  const racs = f => kockaRacs(CSENDES, f);
  await fut(CSENDES, { racs }, { kodoloHiba: c => c.h > 360 }); let K = globalThis.__k;
  assert.equal(K.forrasDb, 2); assert.deepEqual([K.forras.w, K.forras.h], [640, 360]); assert.equal(K.ki.length, 223);
  await assert.rejects(fut(CSENDES, { racs }, { kodoloHiba: () => true }), /not supported/); assert.equal(globalThis.__k.forrasDb, 2);
  await assert.rejects(fut(CSENDES, { racs }, { kodoloHiba: (c, n) => n > 20 }), /not supported/); assert.equal(globalThis.__k.forrasDb, 3, 'ugyanonnan kétszer próbálja, aztán a valódi hiba; nem vált a régi útra'); assert.equal(globalThis.__k.forras.h, 368);
}));

await t('🛟 a csomagot csak a legvégén adó kódolónál (nagyon rövid videó) is a leírás dönt', () => csendben(async () => {
  const racs = f => kockaRacs(CSENDES, f);
  await fut(CSENDES, { racs }, { vegen: true }); assert.equal(globalThis.__k.forrasDb, 1); assert.equal(globalThis.__k.meta.decoderConfig.codedHeight, 360);
  for (const f of [{ rosszLeiras: true }, { nincsLeiras: true }]) { await fut(CSENDES, { racs }, { vegen: true, ...f }); assert.equal(globalThis.__k.forrasDb, 2, JSON.stringify(f)); assert.equal(globalThis.__k.forras.h, 360); }
}));

await t('⏹️ ha a látogató az első próbálkozás közben (vagy már előtte) szakít meg, nem indul második', async () => {
  const c = new AbortController(); let db = 0;
  await assert.rejects(fut(CSENDES, { racs: f => kockaRacs(CSENDES, f) }, { jel: c.signal, halad: () => { if (++db === 20) c.abort(); } }), { name: 'AbortError' });
  assert.equal(globalThis.__k.forrasDb, 1); assert.equal(globalThis.__k.ki.length, 20); assert.equal(getEventListeners(c.signal, 'abort').length, 0);
  await assert.rejects(fut(CSENDES, { racs: f => kockaRacs(CSENDES, f) }, { jel: c.signal }), { name: 'AbortError' }); assert.equal(globalThis.__k.forrasDb, undefined);
});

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
const javito = (rajzol = jav) => { const k = { meret: null, hiv: 0, zart: 0, forras: [] }; k.uj = (w, h) => { k.meret = [w, h]; return { rajzol: (f, a) => { k.hiv++; k.allas = a; k.forras.push(f); return rajzol(f, k.hiv); }, lezar: () => { k.zart++; } }; }; return k; };
// 12-27, mérve: az eredeti kocka külön átmásolása a processzorhoz telefonon a háttércserés készítés ~30%-a volt. A kocka a videókártyán marad, csak a kész kép jön át.
const egyszer = (r, ki, nev) => { assert.equal(r.length, 2 * ki.length, nev + ': kockánként csak a kész kép és a felirat'); ki.forEach((k, i) => assert.ok(r[2 * i].kesz && r[2 * i].eredeti === k.kep && r[2 * i + 1] === 'felirat', nev + ' ' + i)); assert.equal(globalThis.__k.vaszonDb, 1, nev + ': nincs köztes vászon'); };
await t('🌗 minden kocka javítva kerül a fájlba, a felirat ELŐTT; a kockák száma és ideje változatlan; a végén a videókártya felszabadul', async () => {
  const racs = f => kockaRacs(ATRENDEZETT, f), alap = await fut(ATRENDEZETT, { racs }), j = javito();
  const ki = await fut(ATRENDEZETT, { racs, kep: ALLAS }, { kepjavito: j.uj, sorok: [{}] }), r = globalThis.__k.rajz;
  assert.deepEqual(ki, alap); assert.equal(j.hiv, ki.length); assert.deepEqual([j.meret, j.allas, j.zart], [[640, 360], ALLAS, 1]);
  egyszer(r, ki, 'képjavítás'); assert.deepEqual(hanyas(j.forras), ki.map(k => k.kep));
});
await t('🌗 csupa 0-nál (vagy „Ki”) a videókártyához nem nyúl; ha nem elérhető, NINCS_KEPJAVITO — nem készül csendben javítatlan videó', async () => {
  const racs = f => kockaRacs(CSENDES, f), tilos = () => { throw new Error('nem kellett volna'); };
  for (const kep of [null, undefined, { fenyero: 0, kontraszt: 0, szinek: 0, elesseg: 0 }]) await fut(CSENDES, { racs, kep }, { kepjavito: tilos });
  await assert.rejects(fut(CSENDES, { racs, kep: ALLAS }, { kepjavito: () => null }), /NINCS_KEPJAVITO/);
});
// ---- 🖼 háttércsere a letöltött videóban (12-27) ----
const hatterO = (o = {}) => { const k = { ugras: [], forras: [], kapott: [], zart: 0, hiv: 0 }; k.extra = { hatter: { mod: 'szin' }, kep: null,
  rajz: () => (o.nincsRajz ? null : { rajzol: (f, m) => { k.hiv++; k.forras.push(f); k.kapott.push(m); return o.rajzol ? o.rajzol(f, k.hiv) : jav(f); }, lezar: () => { k.zart++; } }),
  motor: { koveto: () => ({ maszk: (f, u) => { if (o.maszk) o.maszk(); k.ugras.push(u); return { kocka: f, arany: o.arany ?? 0.3 }; } }) } }; return k; };
await t('🖼 háttércsere: a maszk az EREDETI kockából, a javítás után, a felirat előtt; vágásnál a követés újraindul; az MP4 jelölve', async () => {
  const racs = f => kockaRacs(ATRENDEZETT, f), alap = await fut(ATRENDEZETT, { racs }), h = hatterO(), j = javito(f => ({ eredeti: f.eredeti, fenyes: true })); let nincs = 0;
  assert.equal(globalThis.__k.megj, undefined, 'háttér és felirat nélkül nincs MI-jelölés');
  const ki = await fut(ATRENDEZETT, { racs, kep: ALLAS, hatter: h.extra, nincsEmber: () => { nincs++; } }, { kepjavito: j.uj, sorok: [{}] }), r = globalThis.__k.rajz;
  assert.deepEqual(ki, alap); assert.equal(h.zart, 1); assert.equal(nincs, 0);
  assert.ok(h.forras.every((f, i) => f.fenyes && f.eredeti === ki[i].kep), 'a javított képre kerül'); assert.ok(h.kapott.every((m, i) => !m.kocka.fenyes && m.kocka.eredeti === ki[i].kep), 'a maszk az eredeti kockáé');
  egyszer(r, ki, 'háttércsere');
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
  const h = hatterO({ rajzol: (f, n) => (n === 2 ? null : jav(f)) }); assert.equal((await fut(l, { racs, hatter: h.extra })).length, 6); assert.deepEqual(hanyas(h.forras), [0, 1, 1, 2, 3, 4, 5]); assert.ok(globalThis.__k.rajz.every(c => c.kesz), 'eredeti hátterű kocka nem kerül a videóba');
  let nincs = 0; await fut(l, { racs, hatter: hatterO({ arany: 0 }).extra, nincsEmber: () => { nincs++; } }); assert.equal(nincs, 1);
});
await t('🌗 ha a videókártya egy pillanatra kiesik, a kódoló megvárja, és ugyanazt a kockát kéri újra; megszakításkor is felszabadul', async () => {
  const l = [{ start: 0, end: 0.2, k: 0 }], racs = f => kockaRacs(l, f), j = javito((f, n) => (n === 2 ? null : jav(f)));
  const ki = await fut(l, { racs, kep: ALLAS }, { kepjavito: j.uj }); assert.deepEqual(ki.map(k => k.kep), [0, 1, 2, 3, 4, 5]); assert.deepEqual(hanyas(j.forras), [0, 1, 1, 2, 3, 4, 5]);
  assert.ok(globalThis.__k.rajz.length === 6 && globalThis.__k.rajz.every(c => c.kesz), 'javítatlan kocka nem kerül a videóba'); assert.deepEqual([...new Set(globalThis.__k.hova)], ['640,368,0,0,640,360']);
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
// 12-27: a vágások varratánál 5 ms (itt 5 minta) alatt elhalkul és visszajön a hang, különben kattan
const halk = (l, k, i, n) => (k && Math.abs(l[k - 1].end - l[k].start) > 1e-4 && i < 5 ? i / 5 : 1) * (l[k + 1] && Math.abs(l[k].end - l[k + 1].start) > 1e-4 && i >= n - 5 ? (n - 1 - i) / 5 : 1);
const vartIdok = l => { let e = 0; return l.flatMap((d, k) => { const n = Math.round((e + d.end - d.start) * 1000) - Math.round(e * 1000); e += d.end - d.start; return Array.from({ length: n }, (_, i) => (Math.round(d.start * 1000) + i) / 1e5 * halk(l, k, i, n)); }); };

await t('🎵 a teljes hang EGY pufferben megy a keverőbe (átrendezett darabok, a kész idővonalon), és a kimenetre csak a kevert hang kerül, 1 s-os szeletekben', async () => {
  const { k, jelez } = await zenevel({ hang: HANG }), n = Math.round(ossz(ATRENDEZETT) * 1000);
  assert.equal(k.kevert.db, 1); assert.equal(k.kevert.sr, 1000); assert.ok(Math.abs(k.kevert.hossz - ossz(ATRENDEZETT)) < 1e-9); assert.equal(k.kevert.v.length, n); assert.equal(k.kevert.v.numberOfChannels, 2);
  const vart = vartIdok(ATRENDEZETT); for (const s of k.kevert.v.savok) s.forEach((x, i) => assert.ok(Math.abs(x - vart[i]) < 1e-6, i + '. minta: ' + x + ' / ' + vart[i]));
  const m = minta(); assert.equal(m.length, n); assert.ok(m.every(x => Math.abs(x - 0.7) < 1e-6)); assert.ok(k.hangKi.every(b => b.length <= 1000)); assert.equal(k.hangZar, 1); assert.deepEqual(jelez, []);
});

await t('🎵 a zene az EQ UTÁN keveredik; a zajszűrt hanggal is', async () => {
  const eq = async l => { const b = l[0]; l.forEach(x => x.savok.forEach(s => s.fill(0.25))); return { lista: l.slice(), ok: null }; };
  const { k } = await zenevel({ hang: HANG, eq }, { eq: [3, 0, 0, 0, 0] }); assert.ok(k.kevert.v.savok.every(s => s.every(x => x === 0.25)), 'a keverő a már szűrt hangot kapja'); assert.equal(k.hangKi.length, Math.ceil(ossz(ATRENDEZETT)));
  const { k: z } = await zenevel({ hang: HANG, tiszta: { sampleRate: 1000, pcm: new Float32Array(13200).fill(0.125) } }); assert.equal(z.kevert.v.numberOfChannels, 1); { let i = 0, e = 0; ATRENDEZETT.forEach((d, k) => { const n = Math.round((e + d.end - d.start) * 1000) - Math.round(e * 1000); e += d.end - d.start; for (let j = 0; j < n; j++, i++) assert.ok(Math.abs(z.kevert.v.savok[0][i] - 0.125 * halk(ATRENDEZETT, k, j, n)) < 1e-6, k + '/' + j); }); }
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
  assert.equal(kapott.aborted, true, 'a keverő is megkapja a jelet'); assert.deepEqual(jelez, []); assert.equal(globalThis.__k.hangKi.length, 0); assert.ok(h.length > 200 && !h.includes(1));
});

// 12-27: a kép elbukik (új próbálkozás kell), miközben az első hangszál épp kever vagy szűr
await t('⏹️ újrakezdésnél az első próbálkozás hangja leáll: nem kerül kétszer a fájlba, és nem jelez téves hibát; a hívó jelén nem marad figyelő', () => csendben(async () => {
  const racs = f => kockaRacs(CSENDES, f), n = Math.round(ossz(CSENDES) * 1000), var_ = ms => new Promise(r => setTimeout(r, ms)), hossz = () => globalThis.__k.hangKi.reduce((s, b) => s + b.length, 0);
  for (const mi of ['zene', 'eq']) {
    const c = new AbortController(), jelek = [], jelez = []; let hiv = 0;
    const kever = async (v, h, sr, z, jel) => { hiv++; jelek.push(jel); await var_(20); if (jel.aborted) throw new Error('memoria'); return v; };
    const eq = async l => { const elso = !hiv++; await var_(20); return { lista: l.slice(), ok: elso ? 'hiba' : null }; };
    const extra = mi === 'zene' ? { zene: DAL, zeneHiba: x => jelez.push(x) } : { eq: [3, 0, 0, 0, 0], eqHiba: x => jelez.push(x) };
    await fut(CSENDES, { racs, ...extra }, { hang: HANG, kever, eq, rosszLeiras: true, jel: c.signal, kepVar: () => (hiv ? null : var_(2)) }); await var_(40);
    assert.equal(globalThis.__k.forrasDb, 2, mi); assert.equal(hiv, 2, mi); assert.deepEqual(jelez, [], mi + ': téves hibajelzés'); assert.equal(hossz(), n, mi + ': a hang pontosan egyszer');
    if (mi === 'zene') assert.deepEqual(jelek.map(j => j.aborted), [true, false]);
    assert.equal(getEventListeners(c.signal, 'abort').length, 0, mi);
  }
}));

await t('🕰️ `zene` nélkül a hangút a régi: darabonként, gyűjtés nélkül; a régi lap a zene moduljait nem tölti le', async () => {
  await fut(CSENDES, {}, { hang: HANG, nincsModul: true }); const m = minta(), vart = vartIdok(CSENDES);
  assert.equal(m.length, vart.length); m.forEach((x, i) => assert.ok(Math.abs(x - vart[i]) < 1e-6)); assert.equal(globalThis.__k.hangKi.length, 11, 'másodperces darabok a szakaszhatárokon vágva, egyben tartva nem'); assert.equal(globalThis.__k.hangZar, 1);
  assert.equal(/from '[^']*zene/.test(olvas('kodolo.js')), false, 'csak igény szerint (import())'); assert.equal(/\bzene(:|\.js|Hiba)/.test(olvas('vago.js')), false);
});

// ---- 🔊 12-27: hangok és képek, amelyek miatt az EGÉSZ videó elbukott (mérések: memoria/reports/nema-video) ----
const SIN = (hz) => x => 0.5 * Math.sin(2 * Math.PI * hz * x);
const l3 = [{ start: 0, end: 3, k: 0 }], r3 = f => kockaRacs(l3, f), csak = (hzk, max = 2) => (k, o) => !!o && k === 'aac' && hzk.includes(o.sampleRate) && o.numberOfChannels <= max;
/** A kész hang alakja; a hang magassága és hangereje a közepén egyezik a forráséval. */
function hangEllen(sr, csat, hz, mp, nev) {
  const k = globalThis.__k; assert.ok(k.hangKi.every(b => b.sampleRate === sr && b.numberOfChannels === csat), nev + ': ' + k.hangKi[0]?.sampleRate + '/' + k.hangKi[0]?.numberOfChannels);
  const m = minta(); assert.ok(Math.abs(m.length - mp * sr) <= 1, nev + ' hossz ' + m.length);
  for (let i = Math.round(sr * 0.2); i < m.length - sr * 0.2; i += 97) assert.ok(Math.abs(m[i] - 0.5 * Math.sin(2 * Math.PI * hz * i / sr)) < 0.01, nev + ' ' + i + ': ' + m[i]);
}
await t('🔊 olyan mintavételű vagy csatornaszámú hang, amit a böngésző nem tud kódolni: átalakítva kerül a videóba, nem bukik el', async () => {
  for (const [sr, csat, kCsat] of [[8000, 1, 1], [11025, 2, 2], [16000, 1, 1], [22050, 2, 2], [32000, 2, 2], [96000, 2, 2], [48000, 4, 2], [44100, 4, 2]]) {
    await fut(l3, { racs: r3 }, { hang: { sr, csat, jel: SIN(100) }, kodolhato: csak([44100, 48000]) });
    assert.equal(globalThis.__k.forrasDb, 1, 'nem a régi úton'); assert.equal(globalThis.__k.ki.length, 90); hangEllen(sr === 44100 ? 44100 : 48000, kCsat, 100, 3, sr + '/' + csat);
  }
  await fut(l3, { racs: r3 }, { hang: { sr: 32000, csat: 2, jel: SIN(100) } }); hangEllen(32000, 2, 100, 3, 'amit tud, ahhoz nem nyúl');
  await fut(l3, { racs: r3 }, { hang: { sr: 44100, csat: 2, jel: SIN(100) }, kodolhato: (k, o) => k === 'opus' && o.sampleRate === 48000 }); assert.equal(globalThis.__k.hangKodek, 'opus'); hangEllen(48000, 2, 100, 3, 'csak opus');
});
await t('🔊 az átalakított hangot kapja a hangszín és a zene is; a zajszűrt hang is átalakul', async () => {
  let eqSr; const eq = async l => { eqSr = l[0].sampleRate; return { lista: l.slice(), ok: null }; }, kodolhato = csak([44100]);
  await zenevel({ hang: { sr: 8000, csat: 1, jel: SIN(100) }, eq, kodolhato }, { eq: [3, 0, 0, 0, 0] }, l3); assert.equal(eqSr, 44100); assert.equal(globalThis.__k.kevert.sr, 44100); assert.equal(globalThis.__k.kevert.v.length, 3 * 44100);
  await zenevel({ kodolhato }, {}, l3); assert.equal(globalThis.__k.kevert.sr, 44100, 'hang nélküli videó zenével');
  await fut(l3, { racs: r3 }, { hang: HANG, kodolhato, tiszta: { sampleRate: 48000, pcm: Float32Array.from({ length: 3 * 48000 }, (_, i) => SIN(100)(i / 48000)) } }); hangEllen(44100, 1, 100, 3, 'zajszűrt');
});
await t('🔊 ha a leírás más mintavételt mond, mint amit a dekódoló ad (HE-AAC), a dekódolté számít: nem lesz lassú vagy gyors a hang', async () => {
  await fut(l3, { racs: r3 }, { hang: { sr: 48000, leirt: 24000, csat: 2, jel: SIN(100) } }); hangEllen(48000, 2, 100, 3, 'HE-AAC');
});
await t('🔊 olvashatatlan hangsáv: a videó hang nélkül elkészül, és szól; zenével a zene megmarad', async () => {
  let jelez = []; await fut(l3, { racs: r3, jelez: x => jelez.push(x) }, { hang: { ...HANG, nemOlvas: true } }); assert.deepEqual(jelez, ['hangNelkul']); assert.equal(globalThis.__k.hangSav, undefined); assert.equal(globalThis.__k.ki.length, 90);
  jelez = []; await zenevel({ hang: { ...HANG, nemOlvas: true } }, { jelez: x => jelez.push(x) }, l3); assert.deepEqual(jelez, ['hangNelkul']); assert.equal(globalThis.__k.kevert.v, null); assert.ok(globalThis.__k.hangKi.length);
  jelez = []; await fut(l3, { racs: r3, jelez: x => jelez.push(x) }, { hang: HANG, nincsKodek: true }); assert.deepEqual(jelez, ['hangNelkul'], 'nincs hangkódoló');
  jelez = []; await fut(l3, { racs: r3, jelez: x => jelez.push(x) }); assert.deepEqual(jelez, [], 'eleve hang nélküli videónál nincs mit jelezni');
});
await t('🩹 sérült képnél és sérült hangnál a videó elkészül, teljes hosszban, és egyszer szól; ép videónál nem', async () => {
  for (const [nev, f] of [['kép', { hang: HANG, kepHiba: x => x > 1 && x < 1.2 }], ['hang', { hang: { ...HANG, rossz: 1 } }], ['mindkettő', { hang: { ...HANG, rossz: 1 }, kepHiba: x => x > 1 && x < 1.2 }], ['ép', { hang: HANG }]]) {
    const jelez = []; await fut(l3, { racs: r3, jelez: (x, mi) => { assert.equal(x, 'serult'); jelez.push(mi); } }, f); const k = globalThis.__k;
    assert.deepEqual(jelez.sort(), { ép: [], mindkettő: ['hang', 'kep'], kép: ['kep'], hang: ['hang'] }[nev], nev); assert.equal(k.ki.length, 90, nev); assert.equal(minta().length, 3000, nev); assert.equal(k.forrasDb, 1, nev);
  }
});
await t('📍 minden sérült részről külön szól, a forrás idejével', async () => {
  const jelez = []; await fut(l3, { racs: r3, jelez: (x, mi, hol) => jelez.push([mi, hol]) }, { hang: { ...HANG, rossz: 2 }, kepHiba: x => (x > 1 && x < 1.2) || (x > 2.4 && x < 2.6) });
  const kep = jelez.filter(x => x[0] === 'kep').map(x => x[1]), hang = jelez.filter(x => x[0] === 'hang').map(x => x[1]);
  assert.equal(kep.length, 2); assert.ok(kep[0].tol > 0.9 && kep[0].tol < 1.2 && kep[0].ig > kep[0].tol && kep[1].tol > 2.3 && kep[1].tol < 2.6, JSON.stringify(kep));
  assert.equal(hang.length, 1); assert.ok(hang[0].tol <= 2.1 && hang[0].ig >= 2 && hang[0].ig - hang[0].tol < 1.1, JSON.stringify(hang));
});
await t('🎞️ amit a videókártya nem tud dekódolni, szoftveresen készül el', async () => {
  const ki = await fut(l3, { racs: r3 }, { kepHiba: (x, o) => o.decoderOptions?.hardwareAcceleration !== 'prefer-software' }); assert.deepEqual(ki.map(k => k.kep), Array.from({ length: 90 }, (_, i) => i));
});
await t('🟩 csak a képkódoló hibája vált a régi (zöld csíkos) útra: a hang vagy a kép olvasásának hibája nem', async () => {
  await assert.rejects(fut(l3, { racs: r3 }, { kepHiba: () => true }), /Decoding error/); assert.equal(globalThis.__k.forrasDb, undefined, 'a kódolóig el sem jut, és nem kezdi újra');
});

// ---- 🔁 12-27: „nem túl profi”: kiesésnél a több perces készítés 0%-ról indult újra ----
const FOLYT = { racs: f => kockaRacs(CSENDES, f) };
/** A FÁJLBA került kockák: mind egyszer, a helyén, a saját képével. */
function fajlEp(nev) { const k = globalThis.__k; ellenoriz(k.fajl.map(p => ({ t: p.timestamp, kep: p.kep })), CSENDES, 30, nev); assert.equal(k.fajl.length, 223, nev); assert.equal(k.fajl[0].type, 'key'); assert.ok(k.fajlMeta, 'leírás'); assert.equal(k.kepZar, 1); }
await t('🔁 a kódoló kiesik: ugyanonnan folytatja, a kész részt nem kódolja újra, a százalék nem ugrik vissza, a hang egyszer kerül be', () => csendben(async () => {
  for (const hol of [70, 150, 222]) {
    let volt = 0; const h = []; await fut(CSENDES, FOLYT, { hang: HANG, halad: x => h.push(x), kodoloHiba: (c, n) => n === hol && !volt++ });
    const k = globalThis.__k; fajlEp('kiesés ' + hol); assert.equal(k.forrasDb, 2); assert.ok(k.ki.length - 223 <= 60, 'újra: ' + (k.ki.length - 223));
    assert.ok(h.every((x, i) => !i || x >= h[i - 1])); assert.equal(k.hangKi.reduce((s, b) => s + b.length, 0), Math.round(ossz(CSENDES) * 1000));
  }
}));
await t('🔁 szó nélkül elveszett kockák (a könyvtár a kiesett kódoló helyett újat nyit, a sorban állók eltűnnek): észreveszi és pótolja', () => csendben(async () => {
  for (const [a, b] of [[100, 103], [220, 223]]) { let db = 0; await fut(CSENDES, FOLYT, { elveszt: n => n >= a && n < b && db++ < b - a }); fajlEp('elveszett ' + a); assert.equal(globalThis.__k.forrasDb, 2); }
}));
await t('🔁 új kódoló más leírással: nem kever össze két félét, a valódi hiba megy ki (a szerkesztő elölről kezdi)', () => csendben(async () => {
  let volt = 0; await assert.rejects(fut(CSENDES, FOLYT, { kodoloHiba: (c, n) => n === 100 && !volt++, masLeiras: () => volt }), /NINCS_FOLYTATAS/);
}));
await t('🔁 a kiesett háttér-felismerő és képjavító helyett új jön, és a készítés folytatódik; ha nem megy, NINCS_HATTER', () => csendben(async () => {
  const epit = () => { let n = 0, uj = 0; const motor = hibas => ({ koveto: () => ({ maszk: () => { if (hibas && ++n === 90) throw new Error('VIDEOKARTYA_KIESETT'); return { m: new Uint8ClampedArray(1), arany: 0.3 }; } }) });
    return { hatter: { mod: 'szin' }, kep: null, motor: motor(true), rajz: () => ({ rajzol: f => f, lezar() {} }), ujMotor: async () => { uj++; return motor(false); }, get uj() { return uj; } }; };
  let h = epit(); await fut(CSENDES, { ...FOLYT, hatter: h }); fajlEp('háttér'); assert.equal(h.uj, 1);
  h = epit(); await assert.rejects(fut(CSENDES, { ...FOLYT, hatter: { ...h, ujMotor: async () => null } }), /NINCS_HATTER/);
}));
await t('⏹️ képhiba után a hang sem dolgozik tovább', async () => {
  let olvas_ = 0; const hang = { ...HANG, jel: x => { olvas_++; return HANG.jel(x); } };
  await assert.rejects(fut(CSENDES, { ...FOLYT, eq: [3, 0, 0, 0, 0] }, { hang, eq: async l => ({ lista: l, ok: null }), kepHiba: () => true })); const most = olvas_; await new Promise(r => setTimeout(r, 30)); assert.equal(olvas_, most);
});
await t('📐 páratlan méretnél a széle marad le, nem nyúlik (nem életlenedik) a kép; nagy videó kicsinyítése változatlan', async () => {
  for (const [meret, w, h, crop] of [[[1081, 607], 1080, 606, true], [[640, 361], 640, 360, true], [[640, 360], 640, 360, false], [[3841, 2161], 1920, 1080, false]]) {
    await fut([{ start: 0, end: 0.2, k: 0 }], { racs: f => kockaRacs([{ start: 0, end: 0.2, k: 0 }], f) }, { meret }); const o = globalThis.__k.olvaso;
    assert.deepEqual([o.width, o.height], [w, h]); assert.deepEqual(o.crop, crop ? { left: 0, top: 0, width: w, height: h } : undefined);
  }
});
await t('🔊 menet közben váltó hang (monó → sztereó, más mintavétel): egyforma alakban, a helyén kerül a videóba', async () => {
  const { egyformaHang } = await import(adat(olvas('hang-egyforma.js').replace("'./hang-atalakit.js'", JSON.stringify(corebol('hang-atalakit.js')))));
  const d = (t, sr, csat) => { const buffer = new AudioBuffer({ length: sr / 10, numberOfChannels: csat, sampleRate: sr }); for (let c = 0; c < csat; c++) buffer.copyToChannel(Float32Array.from({ length: sr / 10 }, (_, i) => SIN(100)(t + i / sr)), c); return { buffer, timestamp: t, duration: 0.1 }; };
  const be = [d(0, 48000, 2), d(0.1, 48000, 1), d(0.2, 24000, 2), d(0.3, 24000, 2), d(0.4, 48000, 2), d(0.9, 24000, 2)], ki = new Float32Array(48000);
  for await (const { buffer: b, timestamp } of egyformaHang((async function* () { yield* be; })(), { sr: 48000, csat: 2 })) { assert.deepEqual([b.sampleRate, b.numberOfChannels], [48000, 2]); ki.set(b.getChannelData(1), Math.round(timestamp * 48000)); }
  for (const [a, b] of [[0, 0.195], [0.21, 0.39], [0.41, 0.5], [0.91, 0.99]]) for (let i = Math.round(a * 48000); i < b * 48000; i += 7) assert.ok(Math.abs(ki[i] - SIN(100)(i / 48000)) < 0.01, i / 48000 + ': ' + ki[i]);
  assert.ok(ki.slice(24000, 43200).every(x => !x), 'a hézag csend');
});

if (hiba) { console.log(`\n❌ szerkeszto-kodolo.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-kodolo.test: mind rendben');
