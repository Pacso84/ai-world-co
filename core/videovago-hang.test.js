// 🎧 Videóvágó — a zajszűrő (hang.js tisztit) vezérlési lánca Node-ban, HAMIS böngésző-objektumokkal (2026-12-07).
// A valódi hang-minőséget és a worklet futását csak böngésző méri (Task 5, a vezérlő); ez azt őrzi, ami Node-ban is
// ellenőrizhető: a várakozás sorrendje, a néma-kimenet újrapróba, a késés-levágás, a haladás, a megszakítás, a hibaág.
// A hang.js a build-ben kap `./mag.js`-t (core/videovago-mag.js másolata) → itt is így állítjuk össze egy ideiglenes mappában.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'fs';
import { join, dirname } from 'path';
import { tmpdir } from 'os';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

console.log('\n🧪 videovago-hang');

// ── ideiglenes „build”: hang.js + mag.js + a Mediabunny helyett üres modul ──
const tmp = mkdtempSync(join(tmpdir(), 'vago-hang-'));
mkdirSync(join(tmp, 'lib'));
writeFileSync(join(tmp, 'hang.js'), readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'hang.js'), 'utf-8'));
writeFileSync(join(tmp, 'mag.js'), readFileSync(join(ROOT, 'core', 'videovago-mag.js'), 'utf-8'));
writeFileSync(join(tmp, 'olvaso.js'), readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'olvaso.js'), 'utf-8'));
// a pótló itt ál: a „pot” jelű sávot olvassa (a valódit a szerkeszto-hangpotlo.test.js méri)
writeFileSync(join(tmp, 'hang-potlo.js'), `export const sajat = async (s) => !!s.pot; export const potSav = async (l) => { const s = l.find((x) => x.pot); if (s) s.canDecode = async () => true; return s || null; };`);
writeFileSync(join(tmp, 'lib', 'mediabunny.min.mjs'), `export const ALL_FORMATS = []; export class BlobSource {} export class CanvasSink {} export class EncodedPacketSink {}
export class Input { async computeDuration() { return 3; } async getTracks() { return []; } async getPrimaryAudioTrack() { return __sav; } async getAudioTracks() { return __sav ? [__sav] : []; } }
export class AudioBufferSink { constructor(s) { this.s = s; } async *buffers(a = 0, b = Infinity) { const s = this.s;   // 0,5 mp-es darabok
  for (let i = Math.floor(a * 2 + 1e-6); i < Math.min(6, Math.ceil(b * 2 - 1e-6)); i++) { if (s.rossz(i)) throw new Error('Decoding error.'); const buffer = new AudioBuffer({ length: s.sr / 2, sampleRate: s.sr, numberOfChannels: s.csat }); for (let c = 0; c < s.csat; c++) buffer.copyToChannel(new Float32Array(s.sr / 2).fill(0.5), c); yield { buffer, timestamp: i / 2, duration: 0.5 }; } } }`);

// ── hamis böngésző ──
const HZ = 48000, KESES = 1536;
const naplo = { fetch: [], kontextus: [], varakozas: [], resume: 0, suspend: 0, startRendering: 0, destroy: 0, modul: [] };
let modok = [];   // kontextusonként: 'jo' (a bemenet fele, KESES mintával késve) | 'nema' (nullák)
let fetchHiba = false;

globalThis.fetch = async (url) => {
  naplo.fetch.push(String(url));
  if (fetchHiba) return { ok: false, status: 404 };
  return { ok: true, arrayBuffer: async () => new ArrayBuffer(16) };
};
globalThis.AudioBuffer = class {
  constructor(o) { this.length = o.length; this.sampleRate = o.sampleRate; this.numberOfChannels = o.numberOfChannels || 1; this.csat = Array.from({ length: this.numberOfChannels }, () => new Float32Array(o.length)); }
  copyToChannel(arr, c) { this.csat[c].set(arr); }
  getChannelData(c) { return this.csat[c]; }
};
globalThis.AudioWorkletNode = class {
  constructor(ctx, nev, opciok) { this.ctx = ctx; this.nev = nev; this.opciok = opciok; ctx.node = this; this.port = { postMessage: (m) => { if (m === 'destroy') naplo.destroy++; } }; }
  connect() {}
};
globalThis.OfflineAudioContext = class {
  constructor(csat, hossz, sr) {
    this.hossz = hossz; this.sampleRate = sr; this.mod = modok.shift() || 'jo'; this.szunetek = [];
    this.audioWorklet = { addModule: async (u) => { naplo.modul.push(String(u)); } };
    this.destination = {};
    naplo.kontextus.push({ csat, hossz, sr, mod: this.mod });
  }
  createBufferSource() { const f = { connect() {}, start() {}, buffer: null }; this.forras = f; return f; }
  suspend(ido) { naplo.suspend++; return new Promise((ok) => this.szunetek.push({ ido, ok })); }
  resume() { naplo.resume++; this.folytat && this.folytat(); return Promise.resolve(); }
  async startRendering() {
    naplo.startRendering++;
    for (const sz of this.szunetek.sort((a, b) => a.ido - b.ido)) {
      await new Promise((ok) => { this.folytat = ok; sz.ok(); });   // addig áll, amíg a vezérlő resume()-ot nem hív (megszakításnál soha)
    }
    const be = this.forras.buffer.getChannelData(0);
    const ki = new Float32Array(this.hossz);
    if (this.mod === 'jo') for (let i = KESES; i < this.hossz; i++) ki[i] = 0.5 * be[i - KESES];
    return { getChannelData: () => ki };
  }
};
const setTimeoutEredeti = globalThis.setTimeout;
const figyelmeztetesek = [];
console.warn = (...a) => figyelmeztetesek.push(a);   // a hibaágak diagnosztikája: a teszt kimenete ne zajos, a tartalmát ellenőrizzük
globalThis.setTimeout = (fn, ms, ...a) => { naplo.varakozas.push(ms); return setTimeoutEredeti(fn, 0, ...a); };   // a várakozás hosszát rögzítjük, de nem várjuk ki

const { tisztit, hangKinyer } = await import(pathToFileURL(join(tmp, 'hang.js')).href);

const hang = (n, a = 0.3) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(i / 9));
const alap = () => { naplo.fetch = []; naplo.kontextus = []; naplo.varakozas = []; naplo.resume = 0; naplo.suspend = 0; naplo.startRendering = 0; naplo.destroy = 0; naplo.modul = []; fetchHiba = false; };

await t('🎧 jó első próba: 48 kHz-es kontextus, node → várakozás → renderelés, a késés levágva, az eredeti hosszon, haladással', async () => {
  alap(); modok = ['jo'];
  const be = hang(HZ * 7 + 321);
  const halad = [];
  const r = await tisztit(be, HZ, undefined, (a) => halad.push(a));
  assert.equal(r.ok, true);
  assert.equal(r.pcm.length, be.length, 'az eredeti hossz');
  for (const i of [0, 1000, 123456, be.length - 1]) assert.ok(Math.abs(r.pcm[i] - 0.5 * be[i]) < 1e-6, 'időben egyezik az eredetivel: ' + i);
  assert.equal(naplo.kontextus.length, 1);
  assert.deepEqual([naplo.kontextus[0].csat, naplo.kontextus[0].sr], [1, HZ]);
  assert.ok(naplo.kontextus[0].hossz >= be.length + KESES + 0.05 * HZ, 'csendes farok');
  assert.deepEqual(naplo.varakozas.slice(0, 1), [1000], 'az első várakozás 1 s');
  assert.ok(naplo.modul[0].endsWith('/lib/gtcrn/workletProcessor.js'), naplo.modul[0]);
  assert.ok(naplo.fetch[0].endsWith('/lib/gtcrn/gtcrn.wasm'), naplo.fetch[0]);
  assert.equal(naplo.destroy, 1, 'a node felszabadítva');
  assert.ok(halad.length >= 3 && halad.every((x, i) => i === 0 || x >= halad[i - 1]) && halad[halad.length - 1] === 1, 'haladás: ' + halad.join(','));
  assert.equal(naplo.suspend, naplo.resume, 'minden szünet folytatva');
});

await t('🎧 néma első próba → friss kontextus, 3 s várakozással; a második jó (a .wasm egyszer töltődött)', async () => {
  alap(); modok = ['nema', 'jo'];
  const be = hang(HZ * 3);
  const r = await tisztit(be, HZ);
  assert.equal(r.ok, true);
  assert.equal(naplo.kontextus.length, 2, 'két kontextus');
  assert.deepEqual(naplo.varakozas.slice(0, 2), [1000, 3000]);
  assert.equal(naplo.fetch.length, 0, 'a .wasm az előző teszt óta a memóriában (egyszer töltődik)');
  assert.ok(Math.abs(r.pcm[5000] - 0.5 * be[5000]) < 1e-6);
});

await t('🎧 mindkét próba néma → az EREDETI hang, ok:false (a vezérlő figyelmeztet)', async () => {
  alap(); modok = ['nema', 'nema'];
  const be = hang(HZ * 2);
  const r = await tisztit(be, HZ);
  assert.equal(r.ok, false); assert.equal(r.miert, 'nema'); assert.equal(r.pcm, be);
  assert.equal(naplo.kontextus.length, 2, 'harmadik próba nincs');
});

await t('🎧 nem 48 kHz-es bemenet / üres hang → nem fut, az eredeti hang, ok:false', async () => {
  alap();
  const be = hang(16000);
  for (const [pcm, sr] of [[be, 16000], [new Float32Array(0), HZ]]) {
    const r = await tisztit(pcm, sr);
    assert.equal(r.ok, false); assert.equal(r.pcm, pcm);
  }
  assert.equal(naplo.kontextus.length, 0);
  assert.equal(figyelmeztetesek.length, 2, 'a két hibaág a konzolra naplóz');
  figyelmeztetesek.length = 0;
});

await t('🎧 a worklet-modul betöltése bukik → nem kivétel, az eredeti hang + ok:false', async () => {
  alap(); modok = ['jo'];
  const AOC = globalThis.OfflineAudioContext;
  globalThis.OfflineAudioContext = class extends AOC { constructor(...a) { super(...a); this.audioWorklet = { addModule: async () => { throw new Error('nincs AudioWorklet'); } }; } };
  try {
    const be = hang(HZ);
    const r = await tisztit(be, HZ);
    assert.equal(r.ok, false); assert.equal(r.miert, 'hiba'); assert.equal(r.pcm, be);
    assert.equal(naplo.kontextus.length, 1, 'hibánál nincs újrapróba');
    assert.equal(figyelmeztetesek.length, 1);
    assert.equal(figyelmeztetesek[0][0], '[vago] tisztítás:'); assert.equal(figyelmeztetesek[0][1].message, 'nincs AudioWorklet', 'a valódi ok látszik');
    figyelmeztetesek.length = 0;
  } finally { globalThis.OfflineAudioContext = AOC; }
});

await t('🛑 megszakítás renderelés közben: AbortError, a renderelés a következő szünetnél megáll (nem folytatódik), a node felszabadul', async () => {
  alap(); modok = ['jo'];
  const be = hang(HZ * 12);
  const vez = new AbortController();
  let jelzes = 0;
  const p = tisztit(be, HZ, vez.signal, () => { if (++jelzes === 1) vez.abort(); });
  await assert.rejects(p, { name: 'AbortError' });
  await new Promise((ok) => setTimeoutEredeti(ok, 30));   // a hamis renderelés kifut / megáll
  assert.equal(naplo.resume, 1, `csak a megszakítás előtti szünet folytatódott (suspend ${naplo.suspend}, resume ${naplo.resume})`);
  assert.equal(naplo.kontextus.length, 1, 'újrapróba nincs');
  assert.equal(naplo.destroy, 1);
});

await t('🛑 megszakítás a várakozás alatt: azonnal AbortError, a renderelés el sem indul', async () => {
  alap(); modok = ['jo'];
  const vez = new AbortController();
  globalThis.setTimeout = (fn, ms) => { naplo.varakozas.push(ms); return setTimeoutEredeti(fn, 50); };   // elég idő a megszakításra
  try {
    const p = tisztit(hang(HZ), HZ, vez.signal);
    setTimeoutEredeti(() => vez.abort(), 5);
    await assert.rejects(p, { name: 'AbortError' });
    assert.equal(naplo.startRendering, 0, 'nem indult renderelés');
  } finally { globalThis.setTimeout = (fn, ms, ...a) => { naplo.varakozas.push(ms); return setTimeoutEredeti(fn, 0, ...a); }; }
});

await t('🛑 a .wasm nem tölthető → ok:false, nincs kontextus; a következő hívás újra megpróbálja a letöltést', async () => {
  // a modul-szintű gyorsítótár az első tesztben már megvan → új modulpéldány kell
  const friss = await import(pathToFileURL(join(tmp, 'hang.js')).href + '?friss');
  alap(); fetchHiba = true; modok = ['jo'];
  const be = hang(HZ);
  const r = await friss.tisztit(be, HZ);
  assert.equal(r.ok, false); assert.equal(r.miert, 'hiba'); assert.equal(r.pcm, be);
  assert.equal(naplo.kontextus.length, 0);
  assert.equal(figyelmeztetesek.length, 1); assert.ok(/gtcrn.wasm: 404/.test(figyelmeztetesek[0][1].message), 'a letöltési hiba oka látszik');
  figyelmeztetesek.length = 0;
  fetchHiba = false;
  const r2 = await friss.tisztit(be, HZ);
  assert.equal(r2.ok, true, 'a hibás letöltés nem ragad be');
  assert.equal(naplo.fetch.length, 2);
});

// 12-27: egyetlen rossz hangcsomag vagy ismeretlen hangkodek miatt az elemzés elbukott, és a videó nem készülhetett el
await t('🩹 hangKinyer: a sérült rész csend, a többi a helyén marad; a dekódolt mintavétel számít, nem a leírásé', async () => {
  const eredeti = globalThis.OfflineAudioContext; let kapott;
  globalThis.OfflineAudioContext = class { constructor(cs, n, hz) { this.n = n; } createBufferSource() { return { set buffer(b) { kapott = b; }, connect() {}, start() {} }; } async startRendering() { return { getChannelData: () => new Float32Array(this.n) }; } };
  try {
    globalThis.__sav = { sr: 8000, csat: 2, rossz: i => i === 2, canDecode: async () => true, sampleRate: 4000, numberOfChannels: 1 };
    const h = await hangKinyer({}); assert.equal(h.elo, undefined, 'amit a <video> lejátszik, ahhoz nem készül külön hang'); assert.equal(h.hosszS, 3); assert.equal(h.pcm.length, 48000); assert.ok(!h.olvashatatlan);
    assert.deepEqual([kapott.sampleRate, kapott.numberOfChannels, kapott.length], [8000, 2, 24000]);
    const d = kapott.getChannelData(1); for (const [mp, v] of [[0.2, 0.5], [0.9, 0.5], [1.2, 0], [1.6, 0.5], [2.9, 0.5]]) assert.equal(d[Math.round(mp * 8000)], v, mp + ' mp');
    for (const [sav, olvashatatlan] of [[null, false], [{ canDecode: async () => false }, true], [{ sr: 8000, csat: 1, rossz: () => true, canDecode: async () => true, getSampleRate: async () => 8000, getNumberOfChannels: async () => 1 }, true]]) {
      globalThis.__sav = sav; const n = await hangKinyer({}); assert.equal(n.elo, undefined); assert.equal(n.pcm.length, 0); assert.equal(n.hosszS, 3); assert.equal(n.olvashatatlan, olvashatatlan);
    }
    // 12-27: saját dekódolóval olvasott hang → 48 kHz-es, legfeljebb sztereó hang az előnézetnek is (mindkét kinyerésnél)
    for (const csat of [1, 2, 6]) { globalThis.__sav = { pot: true, sr: 8000, csat, rossz: () => false, canDecode: async () => false }; for (let i = 0; i < 2; i++) { const x = await hangKinyer({}, { teljes: !!i }); assert.equal(x.olvashatatlan, undefined); assert.equal(x.pcm.length, 48000); assert.deepEqual([x.elo.sampleRate, x.elo.csatornak.length, x.elo.csatornak[0].length], [48000, Math.min(2, csat), 144000]); } }
  } finally { globalThis.OfflineAudioContext = eredeti; }
});

globalThis.setTimeout = setTimeoutEredeti;
rmSync(tmp, { recursive: true, force: true });
if (hiba) { console.log(`\n❌ videovago-hang.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ videovago-hang.test: mind rendben');
