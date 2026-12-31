// 🏷 Fotó mód — a tárgyfelismerő találataiból névvel ellátott részlista (2026-12-30). Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as TM from './foto-targy.js';
import { targyak, targyLista, sorszamoz, TARGY_NEVEK } from './foto-targy.js';
import { temaBemenet, maszkMeret } from './foto-mag.js';
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const W = 48, H = 48, C = 91, EMBER = 1, KUTYA = 18, MACSKA = 17, TORTA = 61;
const doboz = (x0, y0, x1, y1) => ({ w: W, h: H, d: Float32Array.from({ length: W * H }, (_, i) => (i % W >= x0 && i % W < x1 && (i / W | 0) >= y0 && (i / W | 0) < y1 ? 5 : -5)) });
const lg = p => Math.log(p / (1 - p));
/** A modell nyers kimenete [osztály, valószínűség, maszk] találatokból. */
const ki = l => { const logits = new Float32Array(l.length * C).fill(-9), maszkok = new Float32Array(l.length * W * H); l.forEach(([o, p, m], q) => { logits[q * C + o] = lg(p); maszkok.set(m.d, q * W * H); }); return { logits, maszkok, Q: l.length, C, w: W, h: H }; };
const kulcsok = l => l.map(x => x.kulcs);

t('🐛 a kutyás kép: a kutya és az ember KÉT külön, megnevezett rész', () => {
  const r = targyak(ki([[KUTYA, .96, doboz(5, 20, 18, 44)], [EMBER, .89, doboz(20, 8, 40, 44)]]));
  assert.deepEqual(kulcsok(r).sort(), [EMBER, KUTYA]); assert.ok(r.every(x => maszkMeret(x.m).px > 200));
});
t('a bizonytalan találat és a semmilyen nevű osztály kimarad', () => {
  assert.deepEqual(targyak(ki([[EMBER, .42, doboz(5, 5, 20, 20)], [12, .9, doboz(5, 5, 20, 20)], [0, .9, doboz(25, 5, 40, 20)]])), []);
});
t('🐛 a tortás kép: ugyanaz a tárgy kétszer felismerve egyszer szerepel, a biztosabb néven', () => {
  assert.deepEqual(kulcsok(targyak(ki([[TORTA, .55, doboz(10, 10, 40, 40)], [51, .6, doboz(10, 11, 40, 40)]]))), [51]);
});
t('a morzsányi távoli alak kimarad, a lista legfeljebb 8, a legnagyobb elöl', () => {
  const l = Array.from({ length: 12 }, (_, i) => [EMBER, .9, doboz((i % 4) * 12, (i / 4 | 0) * 16, (i % 4) * 12 + 6, (i / 4 | 0) * 16 + 6)]);
  const r = targyak(ki([[EMBER, .9, doboz(46, 46, 48, 48)], ...l, [KUTYA, .8, doboz(7, 0, 12, 46)]])); assert.equal(r.length, 8); assert.equal(r[0].kulcs, KUTYA);
});
t('🐛 a macskás kép: ha a fő téma maga a macska, a fő téma kapja a nevét, és nincs kétszer', () => {
  const m = doboz(10, 10, 35, 44), r = targyLista([{ kulcs: MACSKA, p: .9, m }, { kulcs: 62, p: .8, m: doboz(2, 5, 9, 46) }], doboz(10, 11, 35, 44));
  assert.equal(r.temaKulcs, MACSKA); assert.deepEqual(kulcsok(r.lista), [62]);
});
t('ha a fő téma több tárgy együtt, egyik nevét sem veszi fel', () => {
  const r = targyLista([{ kulcs: KUTYA, p: .9, m: doboz(5, 20, 18, 44) }, { kulcs: EMBER, p: .9, m: doboz(20, 8, 40, 44) }], doboz(5, 8, 40, 44)); assert.equal(r.temaKulcs, 0); assert.equal(r.lista.length, 2);
  assert.equal(targyLista([{ kulcs: KUTYA, p: .9, m: doboz(5, 20, 18, 44) }], null).lista.length, 1);
});
t('azonos fajtából több van → sorszám; egyetlenből nincs; a fő téma nevét is beleszámolja', () => {
  assert.deepEqual(sorszamoz([{ kulcs: 1 }, { kulcs: 18 }, { kulcs: 1 }]).map(x => x.sz), [1, 0, 2]);
  assert.deepEqual(sorszamoz([{ kulcs: 1 }], 1).map(x => x.sz), [2]);
});
t('🌐 80 név három nyelven, üres és ismétlődő nélkül; nem angol lapon nincs angol név', () => {
  const en = TARGY_NEVEK.en, k = Object.keys(en); assert.equal(k.length, 80); assert.equal(en[18], 'Dog'); assert.equal(TARGY_NEVEK.hu[18], 'Kutya'); assert.equal(TARGY_NEVEK.es[18], 'Perro'); assert.equal(en[90], 'Toothbrush'); assert.equal(TARGY_NEVEK.hu[90], 'Fogkefe');
  for (const ny of ['hu', 'es']) { assert.deepEqual(Object.keys(TARGY_NEVEK[ny]), k); assert.ok(Object.values(TARGY_NEVEK[ny]).every(x => x && x.trim())); }
  assert.equal(TARGY_NEVEK.hu[63], 'Kanapé'); assert.equal(TARGY_NEVEK.es[62], 'Silla');
});
t('a bemenet a tárgyfelismerőhöz fix 255-tel oszt, nem a kép legvilágosabb pontjával', () => {
  const px = new Uint8ClampedArray(4 * 16).fill(0).map((_, i) => (i % 4 === 3 ? 255 : 102)), x = temaBemenet(px, 4, 4, 4, 255); assert.ok(Math.abs(x[0] - (.4 - .485) / .229) < 1e-4); assert.ok(Math.abs(temaBemenet(px, 4, 4, 4)[0] - (1 - .485) / .229) < 1e-4);
});
t('🐛 a fő témával együtt mozognak és tűnnek el a benne lévő részek; a külön elhúzott és a mellette álló nem', () => {
  const M = { t: doboz(5, 5, 40, 44), a: doboz(8, 8, 20, 20), b: doboz(22, 22, 35, 40), c: doboz(41, 5, 47, 20) }, r = (id, dx = 0, eltunt = false) => ({ id, m: id, dx, dy: 0, eltunt });
  const l = [r('t'), r('a'), r('b', .2), r('c')]; assert.deepEqual(TM.csalad(l, l[0], m => M[m]), ['t', 'a']); assert.deepEqual(TM.csalad(l, l[1], m => M[m]), ['a'], 'a részlet nem viszi az egészet');
  assert.deepEqual(TM.csalad([r('t', 0, true), r('a', 0, true), r('c')], r('t', 0, true), m => M[m]), ['t', 'a']);
});
t('a kijelölt tárgy darabjai közvetlenül alá kerülnek, a régi darabjai helyére; a látogató módosításai maradnak', () => {
  const l = [{ id: 'k' }, { id: 'd1', szulo: 'k', darab: true }, { id: 'd2', szulo: 'k', darab: true, sajat: true }, { id: 'e' }];
  assert.deepEqual(TM.beilleszt(l, 'k', [{ id: 'u' }], x => !!x.sajat).map(x => x.id), ['k', 'u', 'd2', 'e']);
});
t('🐛 a kávézós kép: a kép szélén levágott, bizonytalan csonk (ablakból „autó”, székdarab) kimarad; a biztos ember a szélen is marad', () => {
  assert.deepEqual(kulcsok(targyak(ki([[3, .77, doboz(0, 5, 7, 20)], [62, .8, doboz(0, 30, 6, 48)], [EMBER, .96, doboz(8, 10, 30, 48)], [EMBER, .95, doboz(42, 10, 48, 48)]]))), [EMBER, EMBER]);
  assert.deepEqual(kulcsok(targyak(ki([[15, .78, doboz(0, 10, 48, 40)]]))), [15], 'a nagy pad széltől szélig valódi');
});
t('🐛 az utcai kép: a főszereplőhöz képest apró, azonos fajtájú alakok (járókelők) kimaradnak', () => {
  assert.equal(targyak(ki([[EMBER, .96, doboz(15, 5, 32, 44)], [EMBER, .9, doboz(2, 20, 6, 32)]])).length, 1);
  assert.equal(targyak(ki([[EMBER, .96, doboz(15, 5, 32, 44)], [KUTYA, .9, doboz(2, 20, 6, 32)]])).length, 2, 'más fajta kicsi tárgy marad');
});
const FEJ = { ember: doboz(5, 5, 30, 44), sapka: doboz(8, 6, 20, 14), kutya: doboz(28, 24, 44, 44), minden: doboz(5, 5, 44, 44) }, maszkja = m => FEJ[m];
const rr = (id, o = {}) => Object.assign({ id, m: id, dx: 0, dy: 0, eltunt: false }, o), rajzolt = l => TM.retegek(l, maszkja).map(x => x.id);
t('🐛 sapka eltüntetve, utána az ember elhúzva: a sapka NEM jön vissza az emberrel (és fordított sorrendben sem)', () => {
  const r = TM.retegek([rr('ember', { dx: .2 }), rr('sapka', { eltunt: true })], maszkja); assert.deepEqual(r.map(x => x.id), ['ember']); assert.deepEqual(r[0].lyuk, ['sapka']);
  assert.deepEqual(TM.retegek([rr('ember', { dx: .2 }), rr('sapka', { dx: .5 })], maszkja)[0].lyuk, ['sapka'], 'a külön elhúzott sapka nem látszik kétszer');
  assert.deepEqual(TM.retegek([rr('ember', { dx: .2 }), rr('sapka', { dx: .2 })], maszkja)[0].lyuk, [], 'az együtt mozgó marad rajta');
});
t('🐛 az ember eltüntetve, a sapka visszahozva: a sapka tényleg kirajzolódik a kitöltés fölé', () => assert.deepEqual(rajzolt([rr('ember', { eltunt: true }), rr('sapka')]), ['sapka']));
t('az eltüntetett ember mellett a kutya széle ép marad; az őt tartalmazó „fő téma” viszont nem hozza vissza', () => {
  assert.deepEqual(rajzolt([rr('minden'), rr('ember', { eltunt: true }), rr('kutya')]), ['kutya']); assert.deepEqual(rajzolt([rr('minden'), rr('ember'), rr('kutya')]), [], 'ha semmi nem tűnt el, nincs mit újrarajzolni');
  assert.deepEqual(rajzolt([rr('ember', { eltunt: true }), rr('masik', { m: 'ember' })]), [], 'ugyanannak a dolognak a másik kijelölése nem hozza vissza');
  assert.deepEqual(rajzolt([rr('ember', { dx: .3 }), rr('kutya')]), ['kutya', 'ember'], 'az elhúzott van felül');
});
t('🐛 „Vissza”: csak azok jönnek vissza, akik vele együtt tűntek el', () => {
  const l = [rr('ember', { eltunt: true, vele: 'ember' }), rr('sapka', { eltunt: true, vele: 'sapka' }), rr('kutya', { eltunt: true, vele: 'ember' })]; assert.deepEqual(TM.visszajon(l, 'ember'), ['ember', 'kutya']); assert.deepEqual(TM.visszajon(l, 'sapka'), ['sapka']);
});
t('🐛 a kulcsot „Padnak” nevezte: a bizonytalan találat megmarad, de NÉV NÉLKÜL', () => {
  const l = (p, q) => kulcsok(targyak(ki([[15, p, doboz(30, 20, 44, 40)], ...(q ? [[KUTYA, q, doboz(5, 10, 25, 44)]] : [])]))).sort((a, b) => a - b);
  assert.deepEqual(l(.49), [0]); assert.deepEqual(l(.52), [0], 'a csavarkulcs .52-vel volt „Olló”'); assert.deepEqual(l(.6), [15]);
  assert.deepEqual(l(.47, .9), [15, KUTYA], 'valódi jelenetben (van biztos tárgy) a bizonytalan név is jó: a kávézó asztala'); assert.deepEqual(l(.47, .6), [0, KUTYA]);
  assert.deepEqual(sorszamoz([{ kulcs: 0 }, { kulcs: 0 }]).map(x => x.sz), [0, 0]);
});
t('🐛 a kanapés kép: ha a fő téma alakja csak nagyjából egyezik a felismert tárggyal, a tárgy pontosabb alakja kell', () => {
  const targy = doboz(10, 10, 40, 40), elter = doboz(5, 10, 36, 40), pontos = doboz(10, 11, 40, 40);
  assert.equal(targyLista([{ kulcs: 63, p: .9, m: targy }], elter).temaMaszk, targy, 'a témába egy cserép is belekerült'); assert.equal(targyLista([{ kulcs: 63, p: .9, m: targy }], pontos).temaMaszk, null, 'jó egyezésnél a téma finomabb rajzolata marad');
  assert.equal(targyLista([{ kulcs: 0, p: .46, m: targy }], elter).temaMaszk, null, 'bizonytalan találat nem írja felül');
});
t('🐛 12-30 (user: „lemarad egy darab, például a széken ülő macska farka”): amit a téma maszkja kihagyott, a felismert tárgyból pótolja; a durvább körvonalat nem veszi át', () => {
  const N = 96, r = (fn) => ({ w: N, h: N, d: Float32Array.from({ length: N * N }, (_, i) => (fn(i % N, i / N | 0) ? 4 : -4)) }), test = (x, y) => x >= 30 && x < 66 && y >= 10 && y < 80, farok = (x, y) => x >= 14 && x < 30 && y >= 70 && y < 77;
  const k = targyLista([{ kulcs: 17, p: .8, m: r((x, y) => (x >= 29 && x < 67 && y >= 9 && y < 81) || farok(x, y)) }], r(test)), m = k.temaMaszk;
  assert.ok(m && m.d[73 * N + 20] > 0, 'a farok benne van'); assert.ok(m.d[40 * N + 29] <= 0 && m.d[9 * N + 45] <= 0, 'a körvonal a finomabb maradt');
  assert.equal(targyLista([{ kulcs: 17, p: .8, m: r((x, y) => x >= 29 && x < 67 && y >= 9 && y < 81) }], r(test)).temaMaszk, null, 'csak a szélén eltérő maszknál nincs mit pótolni');
});
t('🐛 12-30 az eltüntetett macska szőrös széle visszakerült a szék képével: ami a tárgy MÖGÖTT van, azt nem rajzolja vissza a kitöltésre; ami mellette áll (kutya az ember mellett), azt igen', () => {
  const N = 40, r = (fn) => ({ w: N, h: N, d: Float32Array.from({ length: N * N }, (_, i) => (fn(i % N, i / N | 0) ? 4 : -4)) }), macska = (x, y) => x >= 14 && x < 26 && y >= 6 && y < 32;
  const mk = { macska: r(macska), szek: r((x, y) => x >= 9 && x < 31 && y >= 12 && y < 38 && !(x >= 15 && x < 25 && y < 31)), kutya: r((x, y) => x >= 25 && x < 38 && y >= 18 && y < 38) }, l = [rr('macska', { eltunt: true }), rr('szek'), rr('kutya')];
  assert.deepEqual(TM.retegek(l, (m) => mk[m]).map((x) => x.id), ['kutya']);
});
t('🐛 12-30 a torta eltüntetése után a gyertyák a levegőben maradtak: ha a felismert tárgy a téma nagy része, a téma EGÉSZE kapja a nevét', () => {
  const N = 40, r = (fn) => ({ w: N, h: N, d: Float32Array.from({ length: N * N }, (_, i) => (fn(i % N, i / N | 0) ? 4 : -4)) }), torta = (x, y) => x >= 8 && x < 32 && y >= 16 && y < 32, gyertya = (x, y) => y >= 6 && y < 16 && x >= 10 && x < 30 && x % 4 < 2;
  const tema = r((x, y) => torta(x, y) || gyertya(x, y)), k = targyLista([{ kulcs: 61, p: .5, m: r(torta) }], tema); assert.equal(k.temaKulcs, 61); assert.equal(k.temaMaszk, null); assert.equal(k.lista.length, 0);
  assert.equal(targyLista([{ kulcs: 1, p: .9, m: r((x) => x < 14) }, { kulcs: 18, p: .9, m: r((x) => x >= 14 && x < 20) }], r((x) => x < 20)).temaKulcs, 0, 'kutya és gazdája: két külön tárgy, a téma nem az egyiküké');
});
t('🐛 12-31 a keresés KÖZBEN eltüntetett fő téma: az utána megtalált ember és kutya nem rajzolódik vissza a kitöltésre', () => {
  const uj = [rr('ember'), rr('kutya')], tema = rr('minden', { eltunt: true, vele: 'minden' }), jo = TM.orokol(uj, [tema], maszkja);
  assert.deepEqual(rajzolt([tema, ...uj]), ['ember', 'kutya'], 'öröklés nélkül ez volt a hiba'); assert.deepEqual(rajzolt([tema, ...jo]), []);
  assert.deepEqual(TM.visszajon([tema, ...jo], 'minden'), ['minden', 'ember', 'kutya'], 'a „Vissza” mindet visszahozza');
  assert.deepEqual(TM.orokol(uj, [rr('minden', { dx: .2, dy: .1 })], maszkja).map(x => [x.dx, x.dy, x.eltunt]), [[.2, .1, false], [.2, .1, false]], 'az elhúzott témával együtt mozdulnak');
  assert.deepEqual(TM.orokol(uj, [rr('minden')], maszkja), uj, 'a visszavont állapotban minden látszik'); assert.equal(TM.orokol([rr('kutya')], [rr('ember', { eltunt: true })], maszkja)[0].eltunt, false, 'ami nincs benne, ahhoz nem nyúl');
  const mod = readFileSync(new URL('../website/assets/free/vago/foto-mod.js', import.meta.url), 'utf8'); assert.equal((mod.match(/orokol\((?:ujak|reszei), b\.reszek, /g) || []).length, 2, 'a tárgykeresés és a szétszedés is örökít, történeti állapotonként');
});
if (hiba) { console.log(`\n❌ ${hiba} hiba`); process.exit(1); }
console.log('\n✅ tárgyfelismerés rendben');
