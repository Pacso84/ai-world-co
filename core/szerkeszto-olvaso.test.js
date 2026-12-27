// 🎬 Szerkesztőablak — hibatűrő kép- és hangolvasás (olvaso.js, 2026-12-27). Ingyenes, hálózat nélküli.
// MIÉRT: a böngészős próbákban (memoria/reports/nema-video) egyetlen sérült csomag, páratlan méretű VP9/AV1, elvett dekódoló vagy félbeszakadt
// MP4 miatt az EGÉSZ videó elbukott. A user: „ha minden hiba kijavitásra került csak utána megyünk tovább”.
// Az ál-dekódoló a mért viselkedést utánozza: előre dolgozik, hibánál a sorban lévő kész kockák elvesznek, és azonnal dob.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const VAGO = join(dirname(fileURLToPath(import.meta.url)), '../website/assets/free/vago');
const adat = s => 'data:text/javascript;base64,' + Buffer.from(s, 'utf8').toString('base64');
let hiba = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + String(e.stack || e.message).split('\n').slice(0, 8).join('\n     ')); } };
console.log('\n🧪 szerkeszto-olvaso');

// 10 kép/s-os forrás, kulcskocka GOP kockánként; ELORE = ennyi kockával jár a dekódoló a kiadott előtt
const LIB = `
const ELORE = 4, GOP = 10, FPS = 10;
const hibat = (n, u) => Object.assign(new Error(u), { name: n });
export class CanvasSink {
  constructor(s, o) { this.s = s; this.sw = o.decoderOptions?.hardwareAcceleration === 'prefer-software'; s.nyitott = (s.nyitott || 0) + 1; s.modok.push(this.sw ? 'sw' : 'hw'); s.meret = o; }
  dekodol(i) {
    const s = this.s; s.dek++;
    if (this.sw && s.nincsSw) throw hibat('NotSupportedError', 'Unsupported configuration.');
    if (!this.sw && s.egyszer === i) { s.egyszer = -1; throw hibat('EncodingError', 'Decoding error.'); }
    if (s.fajlHiba) throw hibat('NotReadableError', 'The requested file could not be read');
    if (s.elvesz > 0 && i >= s.elveszNal) { s.elvesz--; throw hibat(s.elveszNev || 'InvalidStateError', 'Codec reclaimed due to inactivity.'); }
    if (!this.sw && s.hwRossz && s.hwRossz(i)) throw hibat('EncodingError', 'Decoding error.');
    if (s.rossz.includes(i)) throw hibat('EncodingError', 'Decoding error.');
  }
  async *canvasesAtTimestamps(idok) {
    const l = [...idok], s = this.s, sor = [];
    let hol = -1, k = 0;
    const kell = l.map((x) => Math.min(s.db - 1, Math.floor(x * FPS + 1e-6)));
    for (let n = 0; n < l.length; n++) {
      for (; k < Math.min(l.length, n + ELORE); k++) {
        const i = kell[k], G = s.gop || GOP, kulcs = i - i % G;
        for (let j = hol >= kulcs && hol <= i ? hol + 1 : kulcs; j <= i; j++) if (!s._backing || await s._backing.getPacket(j / FPS + 0.01).then((p) => p && p.i === j)) this.dekodol(j);   // az átugrott csomag nem jut el a dekódolóig
        hol = i; sor.push(i);
      }
      const i = sor.shift();
      yield i < 0 ? null : { canvas: { kocka: i, sw: this.sw, width: 4, height: 2 }, timestamp: i / FPS, duration: 1 / FPS };
    }
  }
}
export class EncodedPacketSink {
  constructor(s) { this.s = s; }
  async getPacket(x) { const i = Math.min(this.s.db - 1, Math.floor(x * FPS + 1e-6)); return { i, timestamp: i / FPS }; }
  async getNextPacket(p) { const i = p.i + 1; return i < this.s.db ? { i, timestamp: i / FPS } : null; }
  async getNextKeyPacket(p) { const G = this.s.gop || GOP, i = p.i - p.i % G + G; return i < this.s.db ? { i, timestamp: i / FPS, type: 'key' } : null; }
  async *packets() { for (const [timestamp, duration] of this.s.csomagok) { if (timestamp === 'hiba') throw new Error('vége'); yield { timestamp, duration }; } }
}
const hangPuffer = (i) => { const d = new Float32Array(4800).fill(1); return { i, length: 4800, numberOfChannels: 1, sampleRate: 48000, getChannelData: () => d }; };
export class AudioBufferSink {   // 0,1 mp-es darabok; 2 darabbal jár előre
  constructor(s) { this.s = s; s.nyitott++; }
  async *buffers(a = 0, b = Infinity) {
    const s = this.s, sor = [], el = Math.max(0, Math.floor(a * 10 + 1e-6)), ve = Math.min(s.db, Math.ceil(b * 10 - 1e-6));
    let k = el;
    for (let n = el; n < ve; n++) {
      for (; k < Math.min(ve, n + 2); k++) {
        if (s.fajlHiba) throw hibat('NotReadableError', 'x');
        if (s.elvesz > 0 && k >= s.elveszNal) { s.elvesz--; throw hibat('InvalidStateError', 'closed'); }
        if (s.rossz.includes(k)) throw hibat('EncodingError', 'Decoding error.');
        sor.push(k);
      }
      const i = sor.shift(); yield { timestamp: i / 10, duration: 0.1, buffer: hangPuffer(i) };
    }
  }
}`;
const { kockak, egyKocka, hangDarabok, hangSav, hossz, hianyos, savNelkul } = await import(adat(readFileSync(join(VAGO, 'olvaso.js'), 'utf8').replace(/from '\.\/lib\/mediabunny\.min\.mjs'/, 'from ' + JSON.stringify(adat(LIB))).replace("'./hang-potlo.js'", JSON.stringify(adat('export const potSav = async (l) => { globalThis.__pot = (globalThis.__pot || 0) + 1; return l.find((s) => s.nev === "p") || null; }, sajat = async (s) => s.nev === "p";')))));

// a közös vászon: az alsó képet mutatja (kocka), és megjegyzi, mi olvad rá és mennyire
globalThis.OffscreenCanvas = class { constructor(w, h) { Object.assign(this, { width: w, height: h }); } getContext() { const v = this; let a = 1; return { set globalAlpha(x) { a = x; }, drawImage(k) { if (a === 1) { v.kocka = k.kocka; v.ra = null; } else v.ra = [k.kocka, Math.round(a * 100) / 100]; } }; } };
const sav = (o = {}) => Object.assign({ db: 60, rossz: [], modok: [], dek: 0, nyitott: 0 }, o);
const racs = (a, b) => Array.from({ length: b - a }, (_, i) => (a + i) / 10);
const szamok = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const n = (db, x) => Array(db).fill(x);
async function kep(s, idok = racs(0, 60), opc = {}) { const ki = []; for await (const c of kockak(s, { width: 4, height: 2 }, idok, opc)) ki.push(c.kocka); return ki; }
/** Az átmenetek: [kért idő sorszáma, alul, fölé, mennyire]. */
async function olvadas(s, idok = racs(0, 60)) { const ki = []; let n = 0; for await (const c of kockak(s, { width: 4, height: 2 }, idok)) { if (c.ra) ki.push([n, c.kocka, ...c.ra]); n++; } return ki; }
async function reszei(s, idok) { const ki = []; const k = await kep(s, idok, { serult: (a, b) => ki.push([Math.round(a * 100) / 100, Math.round(b * 100) / 100]) }); return { k, ki }; }
async function hang(s, a = 0, b = 6, opc = {}) { const ki = []; for await (const d of hangDarabok(s, a, b, opc)) ki.push(d.buffer.i); return ki; }

await t('🎞️ hibátlan videó: minden kocka egyszer, egyetlen olvasóval, a videókártyán', async () => {
  const s = sav(); assert.deepEqual(await kep(s), szamok(0, 60)); assert.deepEqual(s.modok, ['hw']); assert.equal(s.meret.width, 4);
});
await t('🎞️ sérült kocka: a kép a következő kulcskockáig áll, előtte és utána minden kocka megvan, és egyszer szól', async () => {
  const s = sav({ rossz: [25] }); let szolt = 0;
  assert.deepEqual(await kep(s, undefined, { serult: () => { szolt++; } }), [...szamok(0, 25), ...n(5, 24), ...szamok(30, 60)]); assert.equal(szolt, 1);
  assert.equal(s.modok.at(-1), 'hw', 'a sérült rész után visszatér a gyors útra');
});
await t('🎞️ két sérült rész, az egyik a legvégén: ott az utolsó jó kép marad', async () => {
  assert.deepEqual(await kep(sav({ rossz: [12, 57] })), [...szamok(0, 12), ...n(8, 11), ...szamok(20, 57), ...n(3, 56)]);
});
await t('🎞️ sérült kezdet: a következő ép kulcskocka képe tölti ki, nem fekete; ha az is sérült, az azutáni', async () => {
  assert.deepEqual(await kep(sav({ rossz: [0] })), [...n(10, 10), ...szamok(10, 60)]);
  assert.deepEqual(await kep(sav({ rossz: [0, 10] })), [...n(20, 20), ...szamok(20, 60)]);
});
await t('🎞️ vágás után sérült résszel kezdődő darab: nem az előző darab képe áll ki, hanem a saját következő képe', async () => {
  assert.deepEqual(await kep(sav({ rossz: [0] }), [...racs(40, 45), ...racs(5, 15)]), [...szamok(40, 45), ...n(5, 10), ...szamok(10, 15)]);
});
await t('🎞️ átrendezett és duplázott darabok (visszaugró idő) sérült résszel is a helyükön', async () => {
  const d = [...racs(20, 35), ...racs(0, 5), ...racs(20, 35)], egy = [...szamok(20, 25), ...n(5, 24), ...szamok(30, 35)];
  assert.deepEqual(await kep(sav({ rossz: [25] }), d), [...egy, ...szamok(0, 5), ...egy]);
});
await t('🎞️ amit a videókártya egyáltalán nem tud (páratlan méretű VP9/AV1), szoftveresen végig hibátlan, és nem jelez sérülést', async () => {
  const s = sav({ hwRossz: () => true }); let szolt = 0;
  assert.deepEqual(await kep(s, undefined, { serult: () => { szolt++; } }), szamok(0, 60)); assert.equal(szolt, 0);
  assert.deepEqual(s.modok, ['hw', 'sw'], 'nem próbálkozik újra a kártyával');
});
await t('🎞️ ha a kártya menet közben hibázik, egyetlen kocka sem vész el', async () => {
  assert.deepEqual(await kep(sav({ hwRossz: i => i === 33 })), szamok(0, 60));
  assert.deepEqual(await kep(sav({ hwRossz: i => i % 7 === 6 })), szamok(0, 60));
});
await t('🎞️ elvett dekódoló: ugyanonnan, ugyanúgy folytatja; ha folyton elveszik, hibát ad, nem pörög a végtelenben', async () => {
  for (const elveszNev of ['InvalidStateError', 'QuotaExceededError']) { const s = sav({ elvesz: 2, elveszNal: 30, elveszNev }); assert.deepEqual(await kep(s), szamok(0, 60)); assert.ok(!s.modok.includes('sw')); }
  const s = sav({ elvesz: Infinity, elveszNal: 0 }); await assert.rejects(kep(s)); assert.ok(s.nyitott < 40, 'próbák: ' + s.nyitott);
});
await t('🎞️ ha semmi nem olvasható, a valódi hibát kapjuk; eltűnt fájlnál azonnal, nem áll ki csendben egy kép', async () => {
  await assert.rejects(kep(sav({ rossz: szamok(0, 60) })), /Decoding error/);
  const s = sav({ fajlHiba: true }); await assert.rejects(kep(s), { name: 'NotReadableError' }); assert.equal(s.nyitott, 1);
});
// 12-27 (B1. 1. hiba): HEVC / iPhone — a legtöbb gépen csak a videókártya tudja, a szoftveres tartalék mindig hibát ad
const hevc = (o) => sav({ nincsSw: true, ...o });
for (const [mod, van] of [['a böngésző előre megmondja', true], ['csak a próbán derül ki', false]]) await t('📱 csak kártyával olvasható videó (' + mod + '): pillanatnyi hiba nyom nélkül, a sérült részen kívül minden kocka megvan', async () => {
  const kerd = []; if (van) globalThis.VideoDecoder = { isConfigSupported: async (c) => { kerd.push(c); return { supported: false }; } };
  try {
    const H = (o) => { const s = hevc(o); s.getDecoderConfig = async () => ({ codec: 'hvc1' }); return s; };
    for (const egyszer of [0, 1, 33, 59]) { const s = H({ egyszer }), { k, ki } = await reszei(s); assert.deepEqual(k, szamok(0, 60), 'egyszeri hiba: ' + egyszer); assert.deepEqual(ki, []); assert.ok(s.nyitott <= (van ? 3 : 5), 'olvasók: ' + s.nyitott); }
    if (van) { assert.deepEqual(kerd[0], { codec: 'hvc1', hardwareAcceleration: 'prefer-software' }); assert.equal(kerd.length, 4, 'videónként egyszer kérdez'); }
    let r = await reszei(H({ rossz: [0] })); assert.deepEqual(r, { k: [...n(10, 10), ...szamok(10, 60)], ki: [[0, 1]] });
    r = await reszei(H({ rossz: [12, 22, 32] })); assert.deepEqual(r, { k: [...szamok(0, 12), ...n(8, 11), 20, 21, ...n(8, 21), 30, 31, ...n(8, 31), ...szamok(40, 60)], ki: [[1.2, 2], [2.2, 3], [3.2, 4]] });
    assert.deepEqual(await kep(H({ elvesz: 2, elveszNal: 30 })), szamok(0, 60));
    await assert.rejects(kep(H({ rossz: szamok(0, 60) })));
  } finally { delete globalThis.VideoDecoder; }
});
await t('🎞️ átmenet: a kitartott kép a rész végén olvad át a következő ép képbe; vágásnál, visszaugrásnál, másik sérülés előtt nem', async () => {
  const a = await olvadas(sav({ rossz: [25] })); assert.deepEqual(a.map((x) => x.slice(0, 3)), [[28, 24, 30], [29, 24, 30]]); assert.ok(a[0][3] > 0 && a[0][3] < a[1][3] && a[1][3] < 1);
  assert.deepEqual((await olvadas(sav({ rossz: [29] }))).map((x) => x[0]), [], 'egyetlen kockányi rész: nincs mit átmosni');
  for (const [nev, d] of [['vágás a rész közepén', [...racs(20, 29), ...racs(40, 50)]], ['visszaugrás', [...racs(20, 29), ...racs(0, 9)]], ['itt a vége', racs(20, 29)], ['a rész közepén kezdődő darab', [...racs(0, 5), ...racs(26, 40)]]]) assert.deepEqual(await olvadas(sav({ rossz: [25] }), d), [], nev);
  assert.deepEqual((await olvadas(sav({ rossz: [25, 30] }))).map((x) => [x[0], x[1], x[2]]), [[38, 24, 40], [39, 24, 40]], 'két egymás utáni rossz szakasz: csak a végén');
  assert.deepEqual(await olvadas(sav({ rossz: [55] })), [], 'a videó végén nincs mibe');
});
await t('📍 a sérült rész határai a forrás idejében: a sérült kocka elejétől a következő ép képig; minden rész egyszer (duplázva is)', async () => {
  assert.deepEqual((await reszei(sav({ rossz: [25] }), racs(0, 60).map((x) => x + 0.047))).ki, [[2.5, 3]], 'a fél kockával későbbi kérésnél is a kocka eleje');
  assert.deepEqual((await reszei(sav({ rossz: [12, 41] }), [...racs(0, 60), ...racs(0, 60)])).ki, [[1.2, 2], [4.1, 5]]);
  const s = sav({ rossz: [57] }); s.computeDuration = async () => 6; assert.deepEqual((await reszei(s)).ki, [[5.7, 6]], 'a videó végéig');
  assert.deepEqual((await reszei(sav({ rossz: [25] }), [...racs(0, 5), ...racs(27, 35)])).ki, [[2.7, 3]], 'vágott videónál csak ami látszana');
});
await t('✂️ a kivágott sérült rész után nincs több jelzés', async () => {
  const { ki: [[a, b]] } = await reszei(sav({ rossz: [25] })), marad = racs(0, 60).map((x) => x + 0.047).filter((x) => x < a - 1e-3 || x >= b);
  assert.deepEqual((await reszei(sav({ rossz: [25] }), marad)).ki, []);
});
await t('🎞️ egyetlen kulcskocka: nem áll a kép a videó végéig, csak a rossz csomagok maradnak ki', async () => {
  const B = (o) => { const s = sav({ db: 60, gop: 1000, ...o }); s._backing = { getPacket: async (x) => { const i = Math.min(59, Math.floor(x * 10 + 1e-6)); return i < 0 ? null : { i, timestamp: i / 10 }; }, getNextPacket: async (p) => (p.i < 59 ? { i: p.i + 1, timestamp: (p.i + 1) / 10 } : null) }; return s; };
  let r = await reszei(B({ rossz: [25] })); assert.deepEqual(r, { k: [...szamok(0, 25), 24, ...szamok(26, 60)], ki: [[2.5, 2.6]] });
  r = await reszei(B({ rossz: [25, 26, 27, 40] })); assert.deepEqual(r.k.slice(0, 25), szamok(0, 25)); assert.deepEqual(r.k.slice(28, 40), szamok(28, 40)); assert.deepEqual(r.k.slice(43), szamok(43, 60)); assert.equal(r.ki.length, 2);
  r = await reszei(B({ rossz: [25], nincsSw: true })); assert.deepEqual(r.k.slice(26), szamok(26, 60), 'csak kártyával is');
  const s = B({ rossz: szamok(25, 60) }); s.computeDuration = async () => 6; r = await reszei(s); assert.deepEqual(r, { k: [...szamok(0, 25), ...n(35, 24)], ki: [[2.5, 6]] }, 'ha a többi sem megy: áll a kép');
});
await t('⏱️ pillanatnyi hiba a szoftveres keresés közben: nem nyit kockánként új olvasót', async () => {
  let m = 0; const s = sav({ db: 300, hwRossz: () => true }); Object.defineProperty(s, 'rossz', { get: () => ({ includes: (i) => i === 150 && m++ < 2 }) });
  assert.deepEqual(await kep(s, racs(0, 300)), szamok(0, 300)); assert.ok(s.nyitott < 20, 'olvasók: ' + s.nyitott);
});
await t('⏱️ hosszú kulcskocka-köznél is kevés újradolgozás', async () => {
  const s = sav({ rossz: [9] }); await kep(s); assert.ok(s.dek < 160, 'dekódolt kockák: ' + s.dek);
});
await t('⏹️ megszakításkor nem próbálkozik tovább', async () => {
  const c = new AbortController(), s = sav({ rossz: [25] }); let db = 0;
  await assert.rejects((async () => { for await (const _ of kockak(s, {}, racs(0, 60), { jel: c.signal })) if (++db === 5) c.abort(); })(), { name: 'AbortError' }); assert.equal(db, 5);
});
await t('🖼 egyetlen kocka (automatikus kép, sebességpróba): sérült helyen a legközelebbi következő ép kép', async () => {
  assert.equal((await egyKocka(sav(), {}, 2.5)).kocka, 25); assert.equal((await egyKocka(sav({ rossz: [0] }), {}, 0)).kocka, 10); assert.equal((await egyKocka(sav({ hwRossz: () => true }), {}, 1.2)).kocka, 12);
});

await t('🔊 hibátlan hang: minden darab egyszer, egy olvasóval; a kért rész', async () => {
  const s = sav(); assert.deepEqual(await hang(s), szamok(0, 60)); assert.equal(s.nyitott, 1); assert.deepEqual(await hang(sav(), 2, 3), szamok(20, 30));
});
await t('🔊 sérült hangdarab: csak a környéke marad ki (legfeljebb fél mp), ismétlés nincs, a sorrend megmarad, és egyszer szól', async () => {
  for (const r of [0, 1, 20, 23, 41, 59]) {
    let szolt = 0; const s = sav({ rossz: [r] }), ki = await hang(s, 0, 6, { serult: () => { szolt++; } }), hianyzik = szamok(0, 60).filter(i => !ki.includes(i));
    assert.deepEqual(ki, [...new Set(ki)].sort((a, b) => a - b)); assert.ok(hianyzik.includes(r) && hianyzik.length <= 5 && hianyzik.every(i => Math.abs(i - r) <= 5), r + ' → ' + hianyzik); assert.equal(szolt, 1);
    assert.ok(s.nyitott < 20, 'visszatér a rendes útra: ' + s.nyitott);
  }
});
await t('🔊 a kieső hang két széle elhalkul (nem kattan), máshol egy minta sem változik; a rés határait megmondja', async () => {
  const ki = [], l = []; for await (const d of hangDarabok(sav({ rossz: [23] }), 0, 6, { serult: (a, b) => ki.push([a, b].map((x) => Math.round(x * 10) / 10)) })) l.push(d);
  assert.equal(ki.length, 1); const [a, b] = ki[0]; assert.ok(a <= 2.3 && b >= 2.4 && b - a <= 0.5, a + '–' + b);
  const e = l.find((d) => Math.abs(d.timestamp + 0.1 - a) < 1e-6).buffer.getChannelData(0), u = l.find((d) => Math.abs(d.timestamp - b) < 1e-6).buffer.getChannelData(0);
  assert.equal(e.at(-1), 0); assert.ok(e[4800 - 120] > 0.4 && e[4800 - 120] < 0.6); assert.equal(e[4800 - 241], 1); assert.equal(u[0], 0); assert.equal(u[241], 1); assert.equal(u.at(-1), 1);
  assert.equal(l.filter((d) => d.buffer.getChannelData(0).some((x) => x !== 1)).length, 2, 'csak a két szomszéd');
  const v = []; await hang(sav({ rossz: [59] }), 0, 6, { serult: (x, y) => v.push([x, y]) }); assert.ok(v.length === 1 && v[0][1] === 6, 'a videó végén is');
  const m = []; await hang(sav({ rossz: szamok(0, 60) }), 0, 6, { serult: (x, y) => m.push([x, y]) }); assert.deepEqual(m, [[0, 6]], 'végig: egyetlen rész');
});
await t('🔊 elvett hangdekódolónál semmi nem vész el; végig olvashatatlan hang: üres, hiba nélkül; eltűnt fájl: hiba', async () => {
  assert.deepEqual(await hang(sav({ elvesz: 2, elveszNal: 30 })), szamok(0, 60));
  assert.deepEqual(await hang(sav({ rossz: szamok(0, 60) })), []);
  await assert.rejects(hang(sav({ fajlHiba: true })), { name: 'NotReadableError' });
});

const be = (l, elso = l[0]) => ({ getAudioTracks: async () => l, getPrimaryAudioTrack: async () => elso ?? null });
const hs = (nev, jo) => ({ nev, canDecode: async () => { if (jo === 'dob') throw new Error('x'); return jo; } });
await t('🔊 az első olvasható hangsáv (iPhone: térhatású + sima sáv); ha egy sincs, hang nélkül, jelezve', async () => {
  const a = hs('a', true), b = hs('b', true), r = hs('r', false), d = hs('d', 'dob');
  assert.deepEqual(await hangSav(be([a, b], b)), { sav: b, olvashatatlan: false }, 'az elsődleges az első');
  assert.equal((await hangSav(be([r, d, a]))).sav, a); assert.deepEqual(await hangSav(be([r, d])), { sav: null, olvashatatlan: true });
  assert.deepEqual(await hangSav(be([])), { sav: null, olvashatatlan: false });
  // 12-27: a saját dekódoló (hang-potlo.js) csak akkor jön, ha a böngésző egyiket sem tudja
  const p = hs('p', false); globalThis.__pot = 0; assert.equal((await hangSav(be([p, a]))).sav, a); assert.equal((await hangSav(be([]))).sav, null); assert.equal(globalThis.__pot, 0, 'fölöslegesen nem töltődik le');
  assert.deepEqual(await hangSav(be([r, p])), { sav: p, olvashatatlan: false, potolt: true }); assert.equal((await hangSav(be([hs('p', true)]))).potolt, true, 'a második videónál is');
});
await t('⏱️ félbeszakadt MP4: ha a könyvtár 0 hosszt mond, a megmaradt csomagokból számol; különben nem olvassa végig', async () => {
  const f = (d, l, csonka) => ({ computeDuration: async () => { if (d === 'dob') throw new Error('x'); return d; }, getTracks: async () => l.map(csomagok => ({ csomagok })), getPrimaryVideoTrack: async () => ({ csomagok: l[0], computeDurationOrNull: async () => csonka ? null : d }) });
  assert.equal(await hossz(f(5, [[['hiba']]])), 5);
  for (const d of [0, 'dob', NaN]) assert.equal(await hossz(f(d, [[[0, 0.5], [2, 0.5], [1, 0.5]], [[0, 1], [1.5, 0.7], ['hiba']]])), 2.5);
  assert.equal(await hossz(f(0, [])), 0);
  assert.equal(await hossz(f(9, [[[0, 0.5], [2, 0.5]], [[0, 9]]], true)), 2.5, 'a hang megvan, a kép csak 2,5 mp-ig: a kép a mérvadó');
});

// ===== a VALÓDI könyvtárral: kis fájlok, dekódolás nélkül =====
const M = await import(pathToFileURL(join(VAGO, 'lib/mediabunny.min.mjs')).href);
const valodi = await import(adat(readFileSync(join(VAGO, 'olvaso.js'), 'utf8').replace(/'\.\/lib\/mediabunny\.min\.mjs'/, JSON.stringify(pathToFileURL(join(VAGO, 'lib/mediabunny.min.mjs')).href))));
/** VP8/Opus csomagokból épített fájl: kep/hang = [kezdet, mp]. */
async function gyart(format, { kep: [k0, k1], hang: h, gop = 10 }) {
  const cel = new M.BufferTarget(), ki = new M.Output({ format, target: cel }), v = new M.EncodedVideoPacketSource('vp8'), a = h && new M.EncodedAudioPacketSource('opus');
  ki.addVideoTrack(v); if (a) ki.addAudioTrack(a); await ki.start();
  const bajt = (n) => { const b = new Uint8Array(n); b[0] = 0x10; return b; };
  let elsoV = true, elsoA = true;
  for (let i = 0; i < Math.max(k1, h ? h[1] : 0) * 10; i++) {
    if (i < k1 * 10) { const kulcs = i % gop === 0, b = bajt(900); if (kulcs) b.set([0x10, 0, 0, 0x9d, 1, 0x2a, 64, 0, 64, 0]); else b[0] = 0x11; await v.add(new M.EncodedPacket(b, kulcs ? 'key' : 'delta', k0 + i / 10, 0.1), elsoV ? { decoderConfig: { codec: 'vp8', codedWidth: 64, codedHeight: 64 } } : undefined); elsoV = false; }
    if (h && i < h[1] * 10) { await a.add(new M.EncodedPacket(bajt(200), 'key', h[0] + i / 10, 0.1), elsoA ? { decoderConfig: { codec: 'opus', sampleRate: 48000, numberOfChannels: 2 } } : undefined); elsoA = false; }
  }
  v.close(); if (a) a.close(); await ki.finalize(); return new Uint8Array(cel.buffer);
}
const megnyit = async (b) => { const f = new Blob([b]), i = new M.Input({ source: new M.BlobSource(f), formats: M.ALL_FORMATS }), h = await valodi.hossz(i); return { h: Math.round(h * 10) / 10, hiany: await valodi.hianyos(i, f, h), i }; };
const FORMAK = { mp4: () => new M.Mp4OutputFormat({ fastStart: 'in-memory' }), webm: () => new M.WebMOutputFormat(), mkv: () => new M.MkvOutputFormat() };
await t('✂️ félbeszakadt letöltés: felismeri, és megmondja, meddig van meg (MP4, WebM, MKV)', async () => {
  for (const [nev, f] of Object.entries(FORMAK)) {
    const b = await gyart(f(), { kep: [0, 10], hang: [0, 10] }), r = await megnyit(b.slice(0, Math.floor(b.length * 0.6)));
    assert.equal(r.hiany, true, nev); assert.ok(r.h > 4.5 && r.h < 7, nev + ' ' + r.h);
  }
});
await t('✅ ép fájlnál soha nem szól: rövid / hosszú / későn kezdődő hang, későn kezdődő kép; alig csonka és élőben mentett fájlnál sem', async () => {
  for (const [nev, f] of Object.entries(FORMAK)) for (const o of [{ kep: [0, 10] }, { kep: [0, 10], hang: [0, 1] }, { kep: [0, 3], hang: [0, 10] }, { kep: [0, 10], hang: [7, 3] }, { kep: [5, 5], hang: [0, 10] }]) assert.equal((await megnyit(await gyart(f(), o))).hiany, false, nev + ' ' + JSON.stringify(o));
  const b = await gyart(FORMAK.mp4(), { kep: [0, 10], hang: [0, 10] }); assert.equal((await megnyit(b.slice(0, b.length - 1500))).hiany, false, 'fél mp hiányért nem szólunk');
  const e = await gyart(new M.WebMOutputFormat({ appendOnly: true }), { kep: [0, 10] }); assert.equal((await megnyit(e.slice(0, Math.floor(e.length * 0.6)))).hiany, false, 'nincs bizonyíték');
});
await t('🎞️ savNelkul: a valódi könyvtárban is csak a kért csomagok maradnak ki, az eredeti sáv érintetlen', async () => {
  const { i } = await megnyit(await gyart(FORMAK.mp4(), { kep: [0, 3], gop: 1000 })), v = await i.getPrimaryVideoTrack(), ki = new Set();
  const idok = async (s) => { const l = [], cs = new M.EncodedPacketSink(s); for (let p = await cs.getFirstPacket(); p; p = await cs.getNextPacket(p)) l.push(p.timestamp); return l; };
  const mind = await idok(v); assert.equal(mind.length, 30); ki.add(mind[5]); ki.add(mind[6]);
  const s = savNelkul(v, ki); assert.ok(s instanceof M.InputVideoTrack); assert.deepEqual(await idok(s), mind.filter((x) => !ki.has(x))); assert.equal((await idok(v)).length, 30);
  assert.equal((await new M.EncodedPacketSink(s).getPacket(0.65)).timestamp, mind[4]); assert.equal(await s.getDisplayWidth(), 64); new M.CanvasSink(s, {});
});

if (hiba) { console.log(`\n❌ ${hiba} hibás`); process.exit(1); }
console.log('\n✅ szerkeszto-olvaso rendben');
