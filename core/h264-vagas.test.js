// 🎬 A kész videó szélének zöld csíkja (2026-12-27, user: „tessék kijavitani!”). Ingyenes, hálózat nélküli.
// MIÉRT: a H.264 16-os tömbökben tárol; 1080-nál a videókártya kódolója a hiányzó 8 képpontot NULLÁVAL (zöld) töltötte ki, és a megjelenítés
// abból 1 képpontnyit beszívott a kép szélére. Most mi töltjük ki a szélső képponttal, és a vágást mi írjuk a fájl leírásába.
import assert from 'node:assert/strict';
import { avccVag, belsoSps, spsMeret, tizenhatra } from './h264-vagas.js';
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const b = h => Uint8Array.from(h.match(/../g), x => parseInt(x, 16)), hex = u => Buffer.from(u).toString('hex');
console.log('\n🧪 h264-vagas');
// valódi leírások (Chrome, Intel videókártyás és szoftveres kódoló, 12-27): [tárolt méret, látható méret, avcC]
const VALODI = [
  [1088, 1920, 1080, 1920, '01640028ffe1001467640028ac16c902201e34dc0434041341108c9001000468ee3cb0fdf8f800'],
  [1088, 1920, 1080, 1920, '01640c28ffe1001367640c28ac18d0088078d37010d0107844235001000468ce3c80fdf8f800'],
  [1920, 1088, 1920, 1080, '01640028ffe1001467640028ac16c903c01134dc0434041341108c9001000468ee3cb0fdf8f800'],
  [1920, 1088, 1920, 1080, '01640c28ffe1001367640c28ac18d00f0044d37010d0107844235001000468ce3c80fdf8f800'],
  [416, 720, 406, 720, '0164001effe100136764001eac16c90d02dd37010d0104d044232401000468ee3cb0fdf8f800'],
  [416, 720, 404, 718, '01640c1effe1001267640c1eac18d0340b74dc0434041e1108d401000468ce3c80fdf8f800']
];
const sps = a => a.slice(8, 8 + (a[6] << 8 | a[7])), utana = a => hex(a.slice(8 + (a[6] << 8 | a[7])));

t('✂️ valódi leírások: a látható méret pontos, a tárolt méret és minden más (hossz, a PPS, a záró bájtok) érintetlen', () => {
  for (const [cw, ch, w, h, a] of VALODI) {
    const be = b(a), ki = avccVag(be, w, h);
    assert.deepEqual(spsMeret(sps(be)), { cw, ch, w: cw, h: ch }); assert.deepEqual(spsMeret(sps(ki)), { cw, ch, w, h });
    assert.equal(utana(ki), utana(be)); assert.equal(hex(ki.slice(0, 6)), hex(be.slice(0, 6))); assert.equal(hex(be), a, 'a bemenetet nem írja át');
    assert.equal(hex(avccVag(ki, cw, ch)), a, 'oda-vissza bájtra ugyanaz: a leírás többi része sem sérül');
  }
});
t('🛡️ vészjel-bájtok: a leírásban nem maradhat 00 00 0x sorozat', () => {
  for (const [, , w, h, a] of VALODI) assert.ok(!/^(..)*?0000(00|01|02)/.test(hex(sps(avccVag(b(a), w, h)))));
  // mesterséges: nagy időzítési számok a leírás végén → 00 00 03 a bemenetben
  const bit = '01100111' + '01000010' + '00000000' + '00011110' + '1' + '1' + '1' + '1' + '010' + '0' + '000011010' + '00000101101' + '1' + '1' + '0' + '1' + '0000' + '1' + '0'.repeat(31) + '1' + '0'.repeat(31) + '1' + '1' + '0000' + '1';
  const nyers = [...bit.padEnd(Math.ceil(bit.length / 8) * 8, '0').matchAll(/.{8}/g)].map(x => parseInt(x[0], 2)), v = []; let n = 0;
  for (const x of nyers) { if (n >= 2 && x <= 3) { v.push(3); n = 0; } v.push(x); n = x ? 0 : n + 1; }
  assert.ok(hex(v).includes('000003'));
  const be = Uint8Array.from([1, 66, 0, 30, 255, 225, 0, v.length, ...v, 1, 0, 1, 104]), m = spsMeret(sps(be)), ki = avccVag(be, m.cw - 10, m.ch - 2);
  assert.deepEqual(spsMeret(sps(ki)), { ...m, w: m.cw - 10, h: m.ch - 2 }); assert.equal(hex(avccVag(ki, m.cw, m.ch)), hex(be));
});
t('🚫 amit nem ért, arra hibát dob (a kódoló ilyenkor a régi módon készít videót)', () => {
  const a = b(VALODI[0][4]);
  for (const [x, w, h] of [[a, 1088 - 16, 1920], [a, 1090, 1920], [a, 1081, 1920], [a, NaN, 1920], [new Uint8Array(0), 2, 2], [a.slice(0, 12), 1080, 1920], [Uint8Array.from([1, 2, 3]), 2, 2], [undefined, 2, 2]]) assert.throws(() => avccVag(x, w, h));
});
// a szabvány (7.3.2.1.1) szerint összerakott leírások: amit a két kipróbált kódoló nem használ, más igen
const ue = n => { const x = (n + 1).toString(2); return '0'.repeat(x.length - 1) + x; };
function gyart({ profil = 100, szin = 1, skala = 0, poc = 0, mezos = 0, cw = 1088, ch = 1920, vagas = '0' }) {
  const n = x => x.toString(2).padStart(8, '0'), bit = n(0x67) + n(profil) + n(0) + n(40) + ue(0) + (profil >= 100 ? ue(szin) + (szin === 3 ? '0' : '') + ue(0) + ue(0) + '0' + skala : '') + ue(0)
    + ue(poc) + (poc === 0 ? ue(2) : poc === 1 ? '1' + ue(3) + ue(4) + ue(2) + ue(5) + ue(6) : '') + ue(1) + '0' + ue(cw / 16 - 1) + ue(ch / 16 / (1 + mezos) - 1) + (mezos ? '01' : '1') + '1' + vagas + '0' + '1';
  return bit.padEnd(Math.ceil(bit.length / 8) * 8, '0').match(/.{8}/g).map(x => parseInt(x, 2));
}
const avcc = (...l) => Uint8Array.from([1, 100, 0, 40, 255, 224 | l.length, ...l.flatMap(s => [0, s.length, ...s]), 1, 0, 2, 0x68, 0xee]);
t('🧩 más kódolók leírásai: 1-es és 2-es kockasorrend, mezőkódolt kép (ott 4 képpont az egység), meglévő vágás cseréje, több leírás', () => {
  for (const o of [{ poc: 1 }, { poc: 2 }, { profil: 66 }, { vagas: '1' + ue(0) + ue(1) + ue(2) + ue(3) }]) assert.deepEqual(spsMeret(sps(avccVag(avcc(gyart(o)), 1080, 1920))), { cw: 1088, ch: 1920, w: 1080, h: 1920 }, JSON.stringify(o));
  const m = avcc(gyart({ mezos: 1, cw: 1920, ch: 1088 })); assert.deepEqual(spsMeret(sps(m)), { cw: 1920, ch: 1088, w: 1920, h: 1088 });
  assert.deepEqual(spsMeret(sps(avccVag(m, 1920, 1080))), { cw: 1920, ch: 1088, w: 1920, h: 1080 }); assert.throws(() => avccVag(m, 1920, 1082), /SPS_MERET/, 'mezőkódoltnál 4-gyel nem osztható maradék');
  const ket = avccVag(avcc(gyart({}), gyart({ poc: 1 })), 1080, 1920), n = ket[7]; assert.equal(ket[5], 226);
  assert.deepEqual([ket.slice(8, 8 + n), ket.slice(10 + n, 10 + n + ket[9 + n])].map(x => spsMeret(x).w), [1080, 1080]); assert.equal(hex(ket.slice(10 + n + ket[9 + n])), '01000268ee');
});
t('🚫 más színformátum, saját skálázás, nem 4 bájtos hosszjelzés: hiba, nem találgatás', () => {
  assert.throws(() => avccVag(avcc(gyart({ profil: 244, szin: 3 })), 1080, 1920), /SPS_SZINFORMATUM/); assert.throws(() => avccVag(avcc(gyart({ skala: 1 })), 1080, 1920), /SPS_SKALA/);
  const a = avcc(gyart({})); a[4] = 253; assert.throws(() => avccVag(a, 1080, 1920), /NEM_AVCC/);
});
t('🔎 leírás a képek között: csak az egység típusa számít, a kép tartalma nem; csonka csomagnál sem akad el', () => {
  const nal = (...l) => Uint8Array.from(l.flatMap(x => [0, 0, 0, x.length, ...x])), nagy = new Uint8Array(4 + 300); nagy.set([0, 0, 1, 44, 0x65]); nagy.fill(0x67, 5);
  for (const x of [nal([0x67, 1], [0x68], [0x65, 1]), nal([9, 16], [0x27, 1]), nal([0x65, 1], [0x47])]) assert.equal(belsoSps(x), true);
  for (const x of [nal([0x65, 0x67, 7]), nal([6, 7, 0x67], [0x41, 0x67]), nagy, new Uint8Array(0), Uint8Array.from([0, 0, 0]), Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0]), Uint8Array.from([255, 255, 255, 255, 0x65, 0x67])]) assert.equal(belsoSps(x), false);
});
t('📐 16-ra kerekítés', () => assert.deepEqual([1080, 1920, 406, 2, 16].map(tizenhatra), [1088, 1920, 416, 16, 16]));
if (hiba) { console.log('❌ h264-vagas.test: ' + hiba + ' hiba'); process.exit(1); } console.log('✅ h264-vagas.test: mind rendben');
