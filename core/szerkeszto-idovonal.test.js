// ✂ Szerkesztő 2. kör — az idővonal-mag tesztjei (2026-12-23). Ingyenes, hálózat nélküli.
// Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.1)
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import * as V from './videovago-mag.js';
import { javitottakPotlasa } from './szerkeszto-mag.js';
import * as I from './szerkeszto-idovonal.js';
const {
  MIN_MEGTART_S, RAHAGYAS_S, darabLista, darabVag, darabTorol, darabDuplaz, darabMozgat, darabCsendek, csendValt,
  lejatszasiLista, listaHossz, listaEltolas, tengelyHossz, tengelyBol, tengelyre, aktivSzakasz, szavakListan, darabVagasok, darabIgazit, serultEgyben, serultListan, serultKivag
} = I;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

console.log('\n🧪 szerkeszto-idovonal');

const cs = [{ start: 2, end: 3 }, { start: 6, end: 7.5 }];
const fv = { szavakAt: V.szavakAt, javitottakPotlasa };
const egesz = (hossz = 10, visszavont = []) => darabLista({ darabok: null, visszavont }, hossz);
const sz = (kulcs, start, end, javitott) => Object.assign({ kulcs, w: kulcs, start, end }, javitott ? { javitott: true } : {});
const fagyaszt = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(fagyaszt); Object.freeze(x); } return x; };

t('🟰 egy darab, időrendben = a mostani megtartott() és szavak — bájtra', () => {
  const d = darabLista({ darabok: null, visszavont: [1] }, 10);
  const lista = lejatszasiLista(d, cs);
  const regi = V.megtartott([cs[0]], 10, V.RAHAGYAS_S);
  assert.deepEqual(lista.map(({ start, end }) => ({ start, end })), regi);
  const mind = [{ kulcs: 'a', w: 'hi', start: 0.5, end: 1 }, { kulcs: 'b', w: 'yo', start: 4, end: 4.5 }];
  const ujSz = szavakListan(mind, lista, d, fv).map(({ elofordulas, ...x }) => x);
  assert.deepEqual(ujSz, javitottakPotlasa(mind, V.szavakAt(mind, regi), regi));
});

t('🟰 egy darab = megtartott() sok véletlen csendlistán is (ugyanazok a lebegőpontos számok, szavakkal)', () => {
  let mag = 12345;
  const rnd = () => (mag = (mag * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let kor = 0; kor < 400; kor++) {
    const hossz = 0.1 + rnd() * 30, csendek = [], mind = [];
    for (let x = rnd() * 2; x < hossz; ) {
      const veg = Math.min(hossz, x + rnd() * 2);
      csendek.push({ start: x, end: veg });
      x = veg + rnd() * 2;
    }
    // a szavak a videó végén túl is lóghatnak, sőt ott is kezdődhetnek (a Whisper ideje nincs a hosszhoz vágva)
    for (let x = rnd(), n = 0; x < hossz + 2; x += rnd() * 1.5, n++) mind.push(sz('s' + n, x, x + rnd(), rnd() < 0.3));
    mind.push(sz('hatar', hossz, hossz + 0.4, true), sz('tul', hossz + 0.5, hossz + 0.9, true));
    const visszavont = csendek.map((_, i) => i).filter(() => rnd() < 0.2);
    const regi = V.megtartott(csendek.filter((_, i) => !visszavont.includes(i)), hossz);
    const d = egesz(hossz, visszavont), lista = lejatszasiLista(d, csendek);
    assert.deepEqual(lista.map(({ start, end }) => ({ start, end })), regi, 'lista, kör ' + kor);
    const uj = szavakListan(mind, lista, d, fv, hossz).map(({ elofordulas, ...x }) => x);
    assert.deepEqual(uj, javitottakPotlasa(mind, V.szavakAt(mind, regi), regi), 'szavak, kör ' + kor);
  }
});

t('🟰 a videó végén túlnyúló utolsó szó sem vész el (a közepe már a hosszon túl van)', () => {
  const d = egesz(), lista = lejatszasiLista(d, cs);
  const mind = [sz('a', 9.8, 10.6)];
  assert.deepEqual(szavakListan(mind, lista, d, fv, 10).map((x) => x.kulcs), ['a']);
});

t('🟰 a videó hosszán TÚL kezdődő javított szó is megmarad, ugyanott, mint eddig', () => {
  const d = egesz(), lista = lejatszasiLista(d, []), mind = [sz('a', 10.1, 10.5, true)];
  const regi = V.megtartott([], 10);
  const ki = szavakListan(mind, lista, d, fv, 10).map(({ elofordulas, ...x }) => x);
  assert.deepEqual(ki, javitottakPotlasa(mind, V.szavakAt(mind, regi), regi));
  assert.equal(ki.length, 1);
});

t('🗑 törölt vég: a törölt részbe eső közepű szó nem szivárog vissza (hosszal és anélkül sem)', () => {
  const d = darabTorol(darabVag(egesz(), 0, 4, 'd1'), 1);   // csak [0–4]
  const mind = [sz('atlogo', 3.99, 6), sz('javitott', 3.99, 6, true), sz('tul', 10.1, 10.5, true)];
  const l = lejatszasiLista(d, []);
  assert.deepEqual(szavakListan(mind, l, d, fv, 10), []);
  assert.deepEqual(szavakListan(mind, l, d, fv), []);
});

t('⧉ duplázott utolsó darab: a videó végén túlnyúló szó mindkét előfordulásban ott van', () => {
  const d = darabDuplaz(darabVag(egesz(), 0, 4, 'd1'), 1, 'd2');   // [0–4][4–10][4–10]
  const ki = szavakListan([sz('vege', 9.8, 10.6), sz('tul', 10.1, 10.5, true)], lejatszasiLista(d, []), d, fv, 10);
  assert.deepEqual(ki.filter((x) => x.kulcs === 'vege').map((x) => x.elofordulas), [1, 2]);
  assert.deepEqual(ki.filter((x) => x.kulcs === 'tul').map((x) => x.elofordulas), [1, 2]);
});

t('📋 darabLista: null → egy teljes darab; meglévő lista változatlanul', () => {
  assert.deepEqual(egesz(10, [1]), [{ id: 'd0', start: 0, end: 10, visszavont: [1] }]);
  const darabok = [{ id: 'x', start: 1, end: 2, visszavont: [] }];
  assert.equal(darabLista({ darabok, visszavont: [1] }, 10), darabok);
});

t('✂ vágás, 🗑 törlés, ⧉ duplázás, ↔ mozgatás', () => {
  let d = darabLista({ darabok: null, visszavont: [] }, 10);
  assert.equal(darabVag(d, 0, 0.1, 'x'), null, 'túl közel a szélhez');
  d = darabVag(d, 0, 4, 'd1');                                  // [0–4][4–10]
  d = darabMozgat(d, 1, 0);                                     // [4–10][0–4]
  assert.deepEqual(d.map((x) => [x.start, x.end]), [[4, 10], [0, 4]]);
  d = darabDuplaz(d, 1, 'd2');                                  // [4–10][0–4][0–4]
  assert.equal(d.length, 3); assert.notEqual(d[1].visszavont, d[2].visszavont);
  assert.equal(darabTorol([d[0]], 0), null, 'az utolsó darab nem törölhető');
  assert.deepEqual(d.map((x) => x.id), ['d1', 'd0', 'd2']);
  assert.deepEqual(darabTorol(d, 1).map((x) => x.id), ['d1', 'd2']);
  assert.deepEqual(darabMozgat(d, 0, 2).map((x) => x.id), ['d0', 'd2', 'd1'], 'hova = hely az elvétel utáni listában');
});

t('✂ rossz hely / rossz index: null, illetve változatlan sorrend', () => {
  const d = fagyaszt(darabVag(egesz(), 0, 4, 'd1'));
  for (const hely of [-1, 0, 3.9, 4, 4.1, 11, NaN]) assert.equal(darabVag(d, 1, hely, 'x'), null, 'hely ' + hely);
  assert.equal(darabVag(d, 5, 2, 'x'), null);
  assert.equal(darabTorol(d, 5), null);
  assert.deepEqual(darabDuplaz(d, 5, 'x'), d);
  assert.deepEqual(darabMozgat(d, 5, 0), d);
  assert.deepEqual(csendValt(d, 5, 0), d);
});

t('🧊 a műveletek nem módosítják a bemenetet', () => {
  const d = fagyaszt(darabVag(egesz(10, [1, 0]), 0, 4, 'd1'));
  const mind = fagyaszt([sz('a', 0.5, 1), sz('b', 6.1, 6.4, true)]);
  darabVag(d, 1, 7, 'x'); darabTorol(d, 0); darabDuplaz(d, 0, 'x'); darabMozgat(d, 1, 0); csendValt(d, 0, 0);
  const l = fagyaszt(lejatszasiLista(d, fagyaszt(cs.slice().reverse())));
  szavakListan(mind, l, d, fv); tengelyBol(5, d); tengelyre(1, 5, d); aktivSzakasz(l, 0, 1);
});

t('🤫 darabCsendek: a darabra vágva, eredeti indexszel; csendValt ki-be, rendezve', () => {
  const darab = { id: 'x', start: 2.5, end: 7, visszavont: [] };
  assert.deepEqual(darabCsendek(darab, cs), [{ i: 0, start: 2.5, end: 3 }, { i: 1, start: 6, end: 7 }]);
  assert.deepEqual(darabCsendek({ ...darab, start: 3, end: 6 }, cs), [], 'az érintkező csend nem számít');
  let d = csendValt(egesz(), 0, 1);
  d = csendValt(d, 0, 0);
  assert.deepEqual(d[0].visszavont, [0, 1]);
  assert.deepEqual(csendValt(d, 0, 1)[0].visszavont, [0]);
});

t('🔁 duplázott példányok csendjei függetlenek; a lista nem időrendi és ismétlődik', () => {
  let d = darabDuplaz(darabLista({ darabok: null, visszavont: [] }, 10), 0, 'd1');
  d = csendValt(d, 1, 0);
  assert.deepEqual(d[0].visszavont, []); assert.deepEqual(d[1].visszavont, [0]);
  const l = lejatszasiLista(d, cs);
  assert.ok(l.some((s, i) => i > 0 && s.start < l[i - 1].start), 'visszaugrás a forrásban');
  assert.equal(listaHossz(l), listaHossz(lejatszasiLista([d[0]], cs)) + listaHossz(lejatszasiLista([d[1]], cs)));
});

t('📏 listaHossz és listaEltolas', () => {
  const l = [{ start: 4, end: 6, k: 0 }, { start: 0, end: 1.5, k: 1 }];
  assert.equal(listaHossz(l), 3.5);
  assert.equal(listaEltolas(l, 0), 0);
  assert.equal(listaEltolas(l, 1), 2);
  assert.equal(listaHossz([]), 0);
});

t('📍 tengely: oda-vissza, darabhatáron; aktív szakasz csendben a következő', () => {
  const d = darabMozgat(darabVag(darabLista({ darabok: null, visszavont: [] }, 10), 0, 4, 'd1'), 1, 0);
  assert.equal(tengelyHossz(d), 10);
  assert.deepEqual(tengelyBol(7, d), { k: 1, forras: 1 });
  assert.equal(tengelyre(1, 1, d), 7);
  const l = lejatszasiLista(d, cs);
  assert.equal(l[aktivSzakasz(l, 1, 2.5)].start >= 2.5 || l[aktivSzakasz(l, 1, 2.5)].end > 2.5, true);
  assert.deepEqual(tengelyBol(6, d), { k: 1, forras: 0 }, 'a határ a következő darab eleje');
  assert.deepEqual(tengelyBol(-1, d), { k: 0, forras: 4 });
  assert.deepEqual(tengelyBol(99, d), { k: 1, forras: 4 });
  assert.equal(tengelyre(0, 99, d), 6, 'a darab szélére vágva');
});

t('📍 aktivSzakasz: a darabon belül; a darab utolsó szakasza után -1', () => {
  const l = [{ start: 4, end: 6, k: 0 }, { start: 0, end: 1.5, k: 1 }, { start: 2, end: 3, k: 1 }];
  assert.equal(aktivSzakasz(l, 1, 0.5), 1);
  assert.equal(aktivSzakasz(l, 1, 1.7), 2, 'csendben a következő');
  assert.equal(aktivSzakasz(l, 1, 1.5), 2, 'a szakasz vége már a következőé');
  assert.equal(aktivSzakasz(l, 1, 3.5), -1);
  assert.equal(aktivSzakasz(l, 0, 6.5), -1, 'nem ugrik át a másik darabba');
});

t('🎬 a darabhatár a ráhagyást is levágja (nem lóg ki a darabból)', () => {
  const d = darabVag(darabLista({ darabok: null, visszavont: [] }, 10), 0, 6.5, 'd1');   // vágás a 2. csend közepén
  for (const s of lejatszasiLista(d, cs)) assert.ok(s.start >= d[s.k].start && s.end <= d[s.k].end);
});

t('💬 szavakListan átrendezett, duplázott listán: kész idő, közép szerinti darab, két előfordulás', () => {
  let d = darabMozgat(darabVag(egesz(), 0, 4, 'd1'), 1, 0);   // [4–10][0–4]
  d = darabDuplaz(d, 0, 'd2');                                // [4–10][4–10][0–4]
  const mind = [sz('a', 0.5, 1), sz('atlogo', 3.8, 4.6), sz('b', 8, 8.5)];
  const l = lejatszasiLista(d, []);
  const ki = szavakListan(mind, l, d, fv);
  assert.deepEqual(ki.map((x) => [x.kulcs, x.elofordulas]), [['atlogo', 0], ['b', 0], ['atlogo', 1], ['b', 1], ['a', 2]]);
  assert.deepEqual(ki.map((x) => x.start), [0, 4, 6, 10, 12.5], 'a 2. darab szava az elején; az átlógó a darab elejére vágva');
  assert.equal(ki[4].end, 13);
});

t('💬 a határra eső közép a következő darabé; a videó végén zárt', () => {
  const d = darabVag(egesz(), 0, 4, 'd1');
  const ki = szavakListan([sz('hatar', 3.5, 4.5), sz('vege', 9.5, 10.5)], lejatszasiLista(d, []), d, fv);
  assert.deepEqual(ki.map((x) => [x.kulcs, x.elofordulas]), [['hatar', 1], ['vege', 1]]);
});

t('💬 törölt darab szava nem jön vissza; a javított, csendbe eső szó a saját darabjában marad', () => {
  const d = darabTorol(darabVag(egesz(), 0, 4, 'd1'), 0);   // csak [4–10]
  const mind = [sz('torolt', 1, 1.5, true), sz('csendben', 6.5, 6.8, true)];
  const ki = szavakListan(mind, lejatszasiLista(d, cs), d, fv);
  assert.deepEqual(ki.map((x) => x.kulcs), ['csendben']);
});

t('💬 a teljesen csendes (kimaradó) darab nem tesz 0 hosszú szót a feliratba', () => {
  const d = darabVag(darabVag(egesz(), 0, 6, 'd1'), 1, 7.5, 'd2');   // a középső darab [6–7.5] csupa csend
  const l = lejatszasiLista(d, cs);
  assert.equal(l.some((s) => s.k === 1), false);
  assert.deepEqual(szavakListan([sz('x', 6.5, 6.8, true)], l, d, fv), []);
});

t('🤫 darabVagasok: csak az a csend vágás, amelyikből a ráhagyás után is kiesik valami (a darab szélén nincs ráhagyás)', () => {
  const d = (start, end) => ({ id: 'd', start, end, visszavont: [] }), c = [{ start: 2, end: 3 }];
  assert.deepEqual(darabVagasok(d(0, 10), c), [{ i: 0, start: 2, end: 3 }]);
  assert.deepEqual(darabVagasok(d(0, 2.1), c), [], 'a darab végén 0,1 s csend: a ráhagyás megtartja, nincs mit kivágni');
  assert.deepEqual(darabVagasok(d(0, 2.5), c), [{ i: 0, start: 2, end: 2.5 }]);
  assert.deepEqual(darabVagasok(d(2.95, 5), c), []);
  assert.deepEqual(darabVagasok(d(2.2, 2.6), c), [{ i: 0, start: 2.2, end: 2.6 }], 'teljesen csendes darab');
  // az állítás a lejátszási listával egyezik: pontosan akkor vágás, ha a lista rövidebb a darabnál
  for (const [a, b] of [[0, 10], [0, 2.1], [0, 2.13], [2.87, 5], [2.89, 5], [2.95, 5], [0, 2]]) {
    const rovidebb = listaHossz(lejatszasiLista([d(a, b)], c)) < b - a - 1e-9;
    assert.equal(darabVagasok(d(a, b), c).length > 0, rovidebb, a + '–' + b);
  }
});

t('📏 darabIgazit: a videó pontosított hosszához a régi végig érő darabok igazodnak (másolat is), a belsők nem; a hosszon túliak kiesnek', () => {
  const d = [{ id: 'b', start: 4, end: 10, visszavont: [1] }, { id: 'a', start: 0, end: 4, visszavont: [] }, { id: 'c', start: 4, end: 10, visszavont: [] }];
  assert.deepEqual(darabIgazit(d, 10, 10.2).map((x) => [x.id, x.start, x.end]), [['b', 4, 10.2], ['a', 0, 4], ['c', 4, 10.2]]);
  assert.deepEqual(darabIgazit(d, 10, 9.9).map((x) => x.end), [9.9, 4, 9.9]);
  assert.deepEqual(darabIgazit(d, 10, 10.2)[0].visszavont, [1]);
  assert.deepEqual(darabIgazit(d, 10, 4.05).map((x) => x.id), ['a'], 'a MIN_MEGTART_S-nél rövidebb maradék kiesik');
  assert.equal(darabIgazit([d[0]], 10, 3), null, 'nem maradt darab → a vágatlan videó');
  assert.equal(darabIgazit(null, 10, 9), null);
  assert.equal(d[0].end, 10, 'a bemenet érintetlen');
});

// ⚠️ 12-27 (sérült részek)
const D = (id, start, end, visszavont = []) => ({ id, start, end, visszavont });
const R = (...l) => l.map(([start, end]) => ({ start, end }));
const ki = (d, r) => { let n = 0; const x = serultKivag(fagyaszt(d), fagyaszt(r), () => 'u' + (++n)); return x && x.map((y) => [y.id, y.start, y.end]); };

t('⚠️ az egymásba érő sérült részek (kép + hang) egynek számítanak; a listán darabonként, csak ami bele is kerül', () => {
  assert.deepEqual(serultEgyben(R([5, 6], [1, 2], [1.5, 2.5], [2.52, 3], [4, 4])), R([1, 3], [5, 6]));
  const l = [{ start: 0, end: 1.5, k: 0 }, { start: 2, end: 4, k: 0 }, { start: 1, end: 2, k: 1 }];
  assert.deepEqual(serultListan(l, R([1.2, 2.3], [8, 9])), [{ k: 0, start: 1.2, end: 1.5 }, { k: 0, start: 2, end: 2.3 }, { k: 1, start: 1.2, end: 2 }]);
  assert.deepEqual(serultListan([D('a', 0, 5), D('b', 0, 5)], R([1, 2])), [{ k: 0, start: 1, end: 2 }, { k: 1, start: 1, end: 2 }], 'darabokon is, a másolatban újra');
  assert.deepEqual(serultListan([{ start: 0, end: 2, k: 0 }, { start: 2, end: 4, k: 1 }], R([2, 3])).map((x) => x.k), [1], 'a határon érintkező rész nem számít');
});

t('⚠️ kivágás: az eredeti id az első maradéké, a visszatett csendek mindkettőben megmaradnak; a bemenet nem változik', () => {
  assert.deepEqual(ki([D('d0', 0, 10)], R([3, 4])), [['d0', 0, 3], ['u1', 4, 10]]);
  assert.deepEqual(ki([D('d0', 0, 10)], R([3, 4], [6, 7], [3.5, 4.5])), [['d0', 0, 3], ['u1', 4.5, 6], ['u2', 7, 10]]);
  assert.deepEqual(ki([D('d0', 0, 10)], R([0, 4])), [['d0', 4, 10]], 'sérült kezdet'); assert.deepEqual(ki([D('d0', 0, 10)], R([8, Infinity])), [['d0', 0, 8]], 'a videó végéig');
  const x = serultKivag([D('d0', 0, 10, [1, 2])], R([3, 4]), () => 'u'); assert.deepEqual(x.map((d) => d.visszavont), [[1, 2], [1, 2]]); assert.notEqual(x[0].visszavont, x[1].visszavont);
});

t('⚠️ kivágás vágott, átrendezett, duplázott darabokból: minden másolatból; az ép darab ugyanaz az objektum', () => {
  const d = [D('c', 6, 10), D('a', 0, 3), D('b', 3, 6), D('a2', 0, 3)];
  assert.deepEqual(ki(d, R([1, 2], [3, 6])), [['c', 6, 10], ['a', 0, 1], ['u1', 2, 3], ['a2', 0, 1], ['u2', 2, 3]]);
  const x = serultKivag(d, R([1, 2]), () => 'u'); assert.equal(x[0], d[0]);
  assert.deepEqual(serultListan(serultKivag(d, R([1, 2], [3, 6]), () => 'u'), R([1, 2], [3, 6])), [], 'utána nincs több sérült rész');
});

t('⚠️ kivágás: a túl rövid maradék kiesik; ha semmi nem maradna vagy nincs mit kivágni: null', () => {
  assert.deepEqual(ki([D('d0', 0, 10)], R([0.1, 4], [4.1, 5])), [['d0', 5, 10]]);
  assert.equal(ki([D('d0', 0, 10)], R([0, 10])), null); assert.equal(ki([D('d0', 0, 10)], R([0.1, 9.9])), null, 'csak morzsák maradnának');
  assert.equal(ki([D('d0', 0, 10)], []), null); assert.equal(ki([D('d0', 0, 5)], R([6, 7])), null, 'a sérült rész már nincs a videóban');
  assert.deepEqual(ki([D('a', 0, 0.1), D('b', 1, 5)], R([2, 3])), [['a', 0, 0.1], ['b', 1, 2], ['u1', 3, 5]], 'a rövid, de ép darab marad');
});

t('🔒 import nélküli modul; a konstansok egyeznek a videovago-mag-gal', () => {
  const src = readFileSync(join(ROOT, 'core', 'szerkeszto-idovonal.js'), 'utf-8');
  assert.equal(/^\s*import\b|\bimport\s*\(|\brequire\s*\(|^\s*export\b[^\n]*\bfrom\s*['"]/m.test(src), false, 'a böngészőben is fut');
  assert.equal(MIN_MEGTART_S, V.MIN_MEGTART_S);
  assert.equal(RAHAGYAS_S, V.RAHAGYAS_S);
  assert.equal(MIN_MEGTART_S, 0.15);
  assert.equal(RAHAGYAS_S, 0.12);
});

if (hiba) { console.log(`\n❌ szerkeszto-idovonal.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-idovonal.test: mind rendben');
