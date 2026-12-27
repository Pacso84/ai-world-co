// 🔊 Szerkesztőablak — a böngészőnek ismeretlen hangok (AC-3, E-AC-3, AMR) saját dekódolói (hang-potlo.js, 2026-12-27). Ingyenes, hálózat nélküli.
// MIÉRT: ezeknél a kész videó néma lett; a user: „gyenge szerkesztőért nem fizet senki”. A VALÓDI könyvtárakkal, valódi bitfolyamon mér:
// hangmagasság, időzítés, csatornák. (A Node-ban nincs AudioDecoder, így minden hang „ismeretlen” — pont, mint a böngészőben az AC-3.)
const AMR_NB = 'BIA4H+/rafWOAKnGgAQdPTKnu881FqTsdygEjTgyl3tthXvwXIqKBD4vMqZ7WkToZS5ZTgSNODaqa+ZUAlMDMSoEPj0yp2vZlMrYswtCBI04Npd7ZaQl8wutOgSNPTKme18F4gRMSrYEPjgyprsndI8aROVABI09MqZ7XxUaZRRS6AQ+ODKne8qksXMRK0IEjT0yp2udZTwQgRCgBI04MmZ7r6X9bFKKwgQ+LzKne2mFYNEur1AEjTg2putRZERtjFOwBD49Mqdr2YTqzpMKWgSNODaba8SEYehNoGIEjT02Z3thZB32op/QBD44Mqa7J1SrUmxlUASNPTJm2x8lm8pTMGoEHZwwPAMfOkBxi6UmBPgA4zANEDO34aNycgRjPMfwR4Q1//XgERgENxjH8G0EM//gAAAABDY8x/BnBDX/4AAAAAT/GMfwbQQz/+AAAAAENjzH8GcENf/gAAAABP8Yx/BtBDP/4AAAAAQ2PMfwZwQ1/+AAAAAE/xjH8G0EM//gAAAABDY8x/BnBDX/4AAAAAT/GMfwbQQz/+AAAAAENjzH8GcENf/gAAAABP8Yx/BtBDP/4AAAAAQ2PMfwZwQ1/+AAAAAE/xjH8G0EM//gAAAABDY8x/BnBDX/4AAAAAT/GMfwbQQz/+AAAAAENjzH8GcENf/gAAAABP8Yx/BtBDP/4AAAAARiOB/f42n7j4DoRAAEHT01qntBdY7lJPsIBI04Nadr0cX6JE0KhAQ+PTKnq2lkzM0WunwEjTg2lusxRGHzsFIqBD49Mqdr3YTujpqKQgSNODaba8RkYfMTpSIEjT02Z3thZF2wMxrABD44MqZ752SrWKxtWASNPTKme15VXFWJMLoEPjgypnvLZPFikStCBI09Mqd7XUXkKJk4bASNODWna9GF8xxJOswEPi8yp2tZhOylMxtOBI04Nqt7YFQgYyhXtAQ+PTKme3tE606TClIEjTg2qmvCZGByhP1OBI09MqtrzEXgcE6KgAQ+ODKme8dUzxME7VgEjT0yZntfNZnpEFKg';   // 1,2 mp 440 Hz, közben 0,4–0,8 között csend; opencore-amr kódoló, 4,75 kbit/s
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const VAGO = join(dirname(fileURLToPath(import.meta.url)), '../website/assets/free/vago');
const modul = (f) => import(pathToFileURL(join(VAGO, f)).href);
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + String(e.stack || e.message).split('\n').slice(0, 8).join('\n     ')); } };
console.log('\n🧪 szerkeszto-hangpotlo');

globalThis.AudioBuffer = class {
  constructor(o) { Object.assign(this, { length: o.length, sampleRate: o.sampleRate, numberOfChannels: o.numberOfChannels || 1, duration: o.length / o.sampleRate }); this.d = Array.from({ length: this.numberOfChannels }, () => new Float32Array(o.length)); }
  copyToChannel(a, c, hol = 0) { this.d[c].set(a, hol); }
  getChannelData(c) { return this.d[c]; }
};
const figy = []; console.warn = (...a) => figy.push(a.join(' '));

const M = await modul('lib/mediabunny.min.mjs');
const { hangSav, hangDarabok, hangAlak } = await modul('olvaso.js');
const ujBe = (b) => new M.Input({ source: new M.BlobSource(new Blob([b])), formats: M.ALL_FORMATS });

/** MP4 a megadott csomagokból: [mp, hossz, bájtok]; `cimke`: a kodek átnevezve (a könyvtár AMR-t nem ír). */
async function mp4(codec, config, csomagok, cimke) {
  const cel = new M.BufferTarget(), o = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: cel }), s = new M.EncodedAudioPacketSource(codec);
  o.addAudioTrack(s); await o.start();
  let i = 0; for (const [mp, h, b] of csomagok) await s.add(new M.EncodedPacket(b, 'key', mp, h), i++ ? undefined : { decoderConfig: config });
  s.close(); await o.finalize();
  const b = Buffer.from(cel.buffer), stsd = b.indexOf('stsd');
  if (cimke) { b.write(cimke, b.indexOf('mp4a', stsd), 'latin1'); b.write('damr', b.indexOf('esds', stsd), 'latin1'); }
  return b;
}
const amr = (l, cimke = 'samr') => mp4('aac', { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: cimke === 'samr' ? 8000 : 16000, description: new Uint8Array([0x11, 0x90]) }, l, cimke);
const NB = Buffer.from(AMR_NB, 'base64'), KERET = Array.from({ length: 60 }, (_, i) => new Uint8Array(NB.subarray(i * 13, i * 13 + 13)));
const nbCsomagok = () => KERET.map((k, i) => [i * 0.02, 0.02, k]);

/** A darabok egy közös idővonalon (ahogy a kész videóba kerülnek); a hiányzó rész csend. */
async function hang(sav, tol, ig, opc) {
  const { sr, csat } = await hangAlak(sav), ki = Array.from({ length: csat }, () => new Float32Array(Math.round(ig * sr))); let elozo = -Infinity, elso = null;
  for await (const { buffer, timestamp, duration } of hangDarabok(sav, tol, ig, opc)) {
    assert.ok(timestamp >= elozo - 1e-6, 'sorban, átfedés nélkül'); elozo = timestamp + duration; if (elso === null) elso = timestamp;
    for (let c = 0; c < csat; c++) { const d = buffer.getChannelData(c), h = Math.round(timestamp * sr); for (let i = 0; i < d.length; i++) if (h + i >= 0 && h + i < ki[c].length) ki[c][h + i] = d[i]; }
  }
  return { sr, ki, elso, veg: elozo };
}
const ero = (d, sr, a, b) => { const x = d.subarray(Math.round(a * sr), Math.round(b * sr)); return Math.sqrt(x.reduce((s, y) => s + y * y, 0) / x.length); };
/** Hangmagasság a nullátmenetekből. */
const hz = (d, sr, a, b) => { let n = 0, el = 0, ut = 0; for (let i = Math.round(a * sr) + 1; i < b * sr; i++) if (d[i - 1] < 0 && d[i] >= 0) { const h = i - 1 + d[i - 1] / (d[i - 1] - d[i]); if (!n++) el = h; ut = h; } return (n - 1) * sr / (ut - el); };
const kozel = (a, b, tures, mi) => assert.ok(Math.abs(a - b) <= tures, `${mi || ''} ${a} ≉ ${b}`);

const AC3 = await modul('lib/ac3/mediabunny-ac3.min.mjs'); AC3.registerAc3Encoder();
for (const [m, f] of [['dts', 'registerDtsEncoder'], ['truehd', 'registerTrueHdEncoder']]) (await modul(`lib/${m}/mediabunny-${m}.min.mjs`))[f]();   // csak a próbafájlhoz; a dekódolót a hang-potlo.js regisztrálja
/** 3 mp sztereó: bal 440 Hz, jobb 880 Hz, 1–2 mp között csend. `ront`: ezek a csomagok véletlen bájtok. */
async function ac3(codec, ront = [], forma = 'Mp4') {
  const n = 144000, d = new Float32Array(n * 2); for (let i = 0; i < n; i++) if (i < 48000 || i >= 96000) { d[i] = 0.3 * Math.sin(2 * Math.PI * 440 * i / 48000); d[n + i] = 0.3 * Math.sin(2 * Math.PI * 880 * i / 48000); }
  const cel = new M.BufferTarget(), o = new M.Output({ format: forma === 'Mkv' ? new M.MkvOutputFormat() : new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: cel }), s = new M.AudioSampleSource({ codec, bitrate: codec === 'dts' ? 1509000 : 192000 }), m = new M.AudioSample({ data: d, format: 'f32-planar', numberOfChannels: 2, sampleRate: 48000, timestamp: 0 });
  o.addAudioTrack(s); await o.start(); await s.add(m); m.close(); s.close(); await o.finalize();
  if (!ront.length) return cel.buffer;
  const a = await ujBe(cel.buffer).getPrimaryAudioTrack(), l = [];
  for await (const p of new M.EncodedPacketSink(a).packets()) l.push([p.timestamp, p.duration, ront.includes(l.length) ? p.data.map((_, i) => i * 73 + 11 & 255) : p.data]);
  return mp4(codec, await a.getDecoderConfig(), l);
}
const sztereoJo = ({ sr, ki }) => {
  assert.equal(sr, 48000); assert.equal(ki.length, 2);
  [440, 880].forEach((f, c) => { kozel(hz(ki[c], sr, 0.2, 0.8), f, 1); kozel(hz(ki[c], sr, 2.2, 2.8), f, 1); kozel(ero(ki[c], sr, 0.2, 0.8), 0.3 * Math.SQRT1_2, 0.01, 'hangerő'); assert.ok(ero(ki[c], sr, 1.1, 1.9) < 0.002, 'a csend csend'); });
  let be = 0; while (Math.abs(ki[0][96000 - 4800 + be]) < 0.03) be++;   // hol szólal meg újra: a képhez képest nem csúszhat el
  kozel(be - 4800, 0, 480, 'időzítés (minta)');
};

await t('🔊 AC-3 és E-AC-3: a kiegészítő az 1.66.5-ös könyvtárral dekódol; jó hangmagasság, hangerő, időzítés, a sztereó megmarad; a második videónál is jelzi, hogy az előnézetnek külön hang kell', async () => {
  for (const kd of ['ac3', 'eac3']) {
    const f = await ac3(kd);
    for (let i = 0; i < 2; i++) { const r = await hangSav(ujBe(f)); assert.equal(r.potolt, true, kd); assert.equal(r.olvashatatlan, false); let szolt = 0; const h = await hang(r.sav, 0, 3, { serult: () => { szolt++; } }); assert.equal(szolt, 0); if (!i) sztereoJo(h); }
  }
});
await t('🔊 DTS és TrueHD (12-27, user: „ezt kéne javitani”): MP4-ben és MKV-ben is; jó hangmagasság, hangerő, időzítés, sztereó; a videó közepéről indulva is', async () => {
  for (const [kd, forma] of [['dts', 'Mp4'], ['dts', 'Mkv'], ['truehd', 'Mkv']]) {
    const f = await ac3(kd, [], forma);
    for (let i = 0; i < 2; i++) {
      const r = await hangSav(ujBe(f)); assert.deepEqual([r.potolt, r.olvashatatlan], [true, false], kd); let szolt = 0;
      const h = await hang(r.sav, 0, 3, { serult: () => { szolt++; } }); assert.equal(szolt, 0, kd + ' sérültnek jelzi'); sztereoJo(h);
      const k = await hang(r.sav, 2.3, 2.9); kozel(k.elso, 2.3, 0.03); kozel(hz(k.ki[1], k.sr, 2.35, 2.85), 880, 1, kd + ' középről');
    }
  }
});
await t('🔊 AC-3 sérült csomagokkal: a többi a helyén marad', async () => {
  let szolt = 0; const { sav } = await hangSav(ujBe(await ac3('ac3', [70, 71]))), { sr, ki } = await hang(sav, 0, 3, { serult: () => { szolt++; } });   // 2,24 mp
  for (const [a, b] of [[0.2, 0.8], [2.03, 2.15], [2.6, 2.9]]) kozel(hz(ki[1], sr, a, b), 880, 3, a + ' mp');
  assert.ok(ero(ki[0], sr, 1.1, 1.9) < 0.002); assert.equal(szolt, 1);
});
await t('📼 AMR-NB valódi bitfolyam: 8 kHz monó, jó hangmagasság és időzítés; egy csomagban egy vagy több keret', async () => {
  for (const l of [nbCsomagok(), Array.from({ length: 6 }, (_, i) => [i * 0.2, 0.2, new Uint8Array(NB.subarray(i * 130, i * 130 + 130))])]) {
    const r = await hangSav(ujBe(await amr(l))); assert.equal(r.potolt, true); assert.deepEqual(await hangAlak(r.sav), { sr: 8000, csat: 1 });
    let szolt = 0; const { sr, ki, elso, veg } = await hang(r.sav, 0, 1.2, { serult: () => { szolt++; } }), d = ki[0];
    assert.equal(szolt, 0); assert.equal(elso, 0); kozel(veg, 1.2, 1e-6);
    for (const [a, b] of [[0.1, 0.35], [0.9, 1.15]]) { kozel(hz(d, sr, a, b), 440, 4); kozel(ero(d, sr, a, b), 0.3 * Math.SQRT1_2, 0.06, 'hangerő'); }
    assert.ok(ero(d, sr, 0.5, 0.75) < 0.02, 'a csend csend: ' + ero(d, sr, 0.5, 0.75));
  }
});
await t('📼 AMR: rész közepéről ugyanaz a hang jön, mint az elejéről; a kért részen kívül semmi', async () => {
  const { sav } = await hangSav(ujBe(await amr(nbCsomagok()))), e = await hang(sav, 0, 1.2), r = await hang(sav, 0.9, 1.1);
  kozel(r.elso, 0.9, 0.0201); kozel(r.veg, 1.1, 0.0201);
  let kul = 0; for (let i = 7300; i < 8700; i++) kul = Math.max(kul, Math.abs(e.ki[0][i] - r.ki[0][i])); assert.ok(kul < 0.05, 'eltérés: ' + kul);
});
await t('📼 AMR: sérült, csonka, üres csomag helye csend, egyszer szól, a többi pontosan a helyén; hézagos időbélyegnél sem csúszik el', async () => {
  const l = nbCsomagok(); l[45][2] = new Uint8Array(13).fill(0xff); l[46][2] = l[46][2].slice(0, 7); l[47][2] = new Uint8Array([0x7c]);   // 0x7c: szabályos „nincs adat” keret
  let szolt = 0, hol; const jo = (await hang((await hangSav(ujBe(await amr(nbCsomagok())))).sav, 0, 1.2)).ki[0], d = (await hang((await hangSav(ujBe(await amr(l)))).sav, 0, 1.2, { serult: (a, b) => { szolt++; hol = [a, b]; } })).ki[0];
  assert.equal(szolt, 1); kozel(hol[0], 0.9, 1e-6); kozel(hol[1], 0.94, 1e-6); assert.equal(ero(d, 8000, 0.9, 0.94), 0); assert.deepEqual(d.slice(0, 7200), jo.slice(0, 7200)); kozel(hz(d, 8000, 1.05, 1.18), 440, 6);
  const h = await hang((await hangSav(ujBe(await amr(nbCsomagok().map(([a, b, c], i) => [i < 20 ? a : a + 0.5, i === 19 ? b + 0.5 : b, c]))))).sav, 0, 1.7);
  assert.ok(ero(h.ki[0], 8000, 0.45, 0.88) < 1e-6, 'a hézag csend'); kozel(hz(h.ki[0], 8000, 1.4, 1.65), 440, 4); kozel(h.veg, 1.7, 1e-3);
});
await t('📼 AMR-WB: 16 kHz monó, a teljes hosszon szól', async () => {
  const l = Array.from({ length: 100 }, (_, i) => [i * 0.02, 0.02, Uint8Array.from({ length: 33 }, (_, j) => (j ? (i * 31 + j * 97) & 255 : 0x14))]);   // szabályos fejléc, mesterséges tartalom
  const r = await hangSav(ujBe(await amr(l, 'sawb'))); assert.deepEqual(await hangAlak(r.sav), { sr: 16000, csat: 1 });
  const h = await hang(r.sav, 0, 2); assert.equal(h.elso, 0); kozel(h.veg, 2, 1e-6); assert.ok(ero(h.ki[0], 16000, 0.5, 1.9) > 1e-4);
});
await t('⏹️ AMR: megszakításkor megáll; ha a fájl eltűnt, valódi hibát ad, nem csendet', async () => {
  const { sav } = await hangSav(ujBe(await amr(nbCsomagok()))), c = new AbortController(); c.abort();
  await assert.rejects(hang(sav, 0, 1.2, { jel: c.signal }), { name: 'AbortError' });
  const b = await amr(nbCsomagok()); let el = false;
  const be = new M.Input({ source: new M.CustomSource({ getSize: () => b.length, read: (a, z) => { if (el) throw Object.assign(new Error('eltűnt'), { name: 'NotReadableError' }); return b.subarray(a, z); }, maxCacheSize: 0 }), formats: M.ALL_FORMATS });
  const s = (await hangSav(be)).sav; el = true; await assert.rejects((async () => { for await (const _ of hangDarabok(s, 0, 1.2)); })(), { name: 'NotReadableError' });
});
await t('🔇 amit mi sem ismerünk: marad a „nem olvasható” jelzés, hiba nélkül', async () => {
  const b = await amr(nbCsomagok(), 'qcel'); assert.deepEqual(await hangSav(ujBe(b)), { sav: null, olvashatatlan: true });
});
await t('📦 csak akkor töltődik le, ha kell: sehol nincs rá közvetlen (statikus) import, és semmi nem jön idegen címről', () => {
  const be = (f) => readFileSync(join(VAGO, f), 'utf8').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '');
  assert.ok(be('olvaso.js').includes("await import('./hang-potlo.js')")); assert.ok(!/^import .*(hang-potlo|lib\/(ac3|dts|truehd|amr))/m.test(be('olvaso.js') + be('hang-potlo.js')));
  assert.ok(be('hang-potlo.js').includes("await import('./lib/ac3/mediabunny-ac3.min.mjs')") && be('hang-potlo.js').includes("await import('./lib/amr/decode-amr.js')"));
  assert.ok(!/https?:/.test(be('hang-potlo.js')));
});

if (hiba) { console.log(`\n❌ ${hiba} hibás`); process.exit(1); }
console.log('\n✅ szerkeszto-hangpotlo rendben'); process.exit(0);
