// 🎬 Szerkesztőablak — hibatűrő kép- és hangolvasás (olvaso.js, 2026-12-27). Ingyenes, hálózat nélküli.
// MIÉRT: a böngészős próbákban (memoria/reports/nema-video) egyetlen sérült csomag, páratlan méretű VP9/AV1, elvett dekódoló vagy félbeszakadt
// MP4 miatt az EGÉSZ videó elbukott. A user: „ha minden hiba kijavitásra került csak utána megyünk tovább”.
// Az ál-dekódoló a mért viselkedést utánozza: előre dolgozik, hibánál a sorban lévő kész kockák elvesznek, és azonnal dob.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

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
        const i = kell[k], kulcs = i - i % GOP;
        for (let j = hol >= kulcs && hol <= i ? hol + 1 : kulcs; j <= i; j++) this.dekodol(j);
        hol = i; sor.push(i);
      }
      const i = sor.shift();
      yield i < 0 ? null : { canvas: { kocka: i, sw: this.sw }, timestamp: i / FPS };
    }
  }
}
export class EncodedPacketSink {
  constructor(s) { this.s = s; }
  async getPacket(x) { return { i: Math.min(this.s.db - 1, Math.floor(x * FPS + 1e-6)) }; }
  async getNextKeyPacket(p) { const i = p.i - p.i % GOP + GOP; return i < this.s.db ? { i, timestamp: i / FPS, type: 'key' } : null; }
  async *packets() { for (const [timestamp, duration] of this.s.csomagok) { if (timestamp === 'hiba') throw new Error('vége'); yield { timestamp, duration }; } }
}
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
      const i = sor.shift(); yield { timestamp: i / 10, duration: 0.1, buffer: { i } };
    }
  }
}`;
const { kockak, egyKocka, hangDarabok, hangSav, hossz } = await import(adat(readFileSync(join(VAGO, 'olvaso.js'), 'utf8').replace(/from '\.\/lib\/mediabunny\.min\.mjs'/, 'from ' + JSON.stringify(adat(LIB))).replace("'./hang-potlo.js'", JSON.stringify(adat('export const potSav = async (l) => { globalThis.__pot = (globalThis.__pot || 0) + 1; return l.find((s) => s.nev === "p") || null; }, sajat = async (s) => s.nev === "p";')))));

const sav = (o = {}) => Object.assign({ db: 60, rossz: [], modok: [], dek: 0, nyitott: 0 }, o);
const racs = (a, b) => Array.from({ length: b - a }, (_, i) => (a + i) / 10);
const szamok = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const n = (db, x) => Array(db).fill(x);
async function kep(s, idok = racs(0, 60), opc = {}) { const ki = []; for await (const c of kockak(s, { width: 4, height: 2 }, idok, opc)) ki.push(c.kocka); return ki; }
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
  const f = (d, l) => ({ computeDuration: async () => { if (d === 'dob') throw new Error('x'); return d; }, getTracks: async () => l.map(csomagok => ({ csomagok })) });
  assert.equal(await hossz(f(5, [[['hiba']]])), 5);
  for (const d of [0, 'dob', NaN]) assert.equal(await hossz(f(d, [[[0, 0.5], [2, 0.5], [1, 0.5]], [[0, 1], [1.5, 0.7], ['hiba']]])), 2.5);
  assert.equal(await hossz(f(0, [])), 0);
});

if (hiba) { console.log(`\n❌ ${hiba} hibás`); process.exit(1); }
console.log('\n✅ szerkeszto-olvaso rendben');
