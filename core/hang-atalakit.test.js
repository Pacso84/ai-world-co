// 🔊 A hang átalakítása (hang-atalakit.js): hossz, magasság, hangerő, darabolás, tükröződés, csatornák. node core/hang-atalakit.test.js
import assert from 'node:assert/strict';
import { hangAtalakito, keverosulyok } from './hang-atalakit.js';

let hiba = 0;
const t = (nev, f) => { try { f(); console.log('  ✅', nev); } catch (e) { hiba++; console.log('  ❌', nev, '\n    ', e.message); } };
console.log('\n🧪 hang-atalakit');

const szin = (hz, sr, mp, ero = 0.5) => Float32Array.from({ length: Math.round(sr * mp) }, (_, i) => ero * Math.sin(2 * Math.PI * hz * i / sr));
function fut(be, ki, csatornak, darab) {
  const a = hangAtalakito(be, ki), ki2 = [], n = csatornak[0].length;
  for (let i = 0; i < n; i += darab) ki2.push(a.ad(csatornak.map((d) => d.subarray(i, i + darab))));
  ki2.push(a.vege());
  return Array.from({ length: ki.csat }, (_, c) => Float32Array.from(ki2.flatMap((x) => Array.from(x[c]))));
}
const SR = [[8000, 48000], [11025, 48000], [16000, 48000], [22050, 44100], [32000, 48000], [44100, 48000], [48000, 44100], [96000, 48000], [192000, 48000], [44099, 48000]];

t('minden mintavételnél pontos a hossz, a hangmagasság és a hangerő', () => {
  for (const [a, b] of SR) {
    const [k] = fut({ sr: a, csat: 1 }, { sr: b, csat: 1 }, [szin(1000, a, 1.3)], 1024);
    assert.equal(k.length, Math.round(Math.round(a * 1.3) * b / a), a + '→' + b);
    for (let i = 2000; i < k.length - 2000; i++) assert.ok(Math.abs(k[i] - 0.5 * Math.sin(2 * Math.PI * 1000 * i / b)) < 0.002, a + '→' + b + ' ' + i);
  }
});
t('a darabolás nem számít: 1 mintás, prímszámú és egyben adott darabok ugyanazt adják', () => {
  for (const [a, b] of [[8000, 48000], [96000, 44100]]) {
    const j = szin(440, a, 0.2), egyben = fut({ sr: a, csat: 1 }, { sr: b, csat: 1 }, [j], j.length)[0];
    for (const d of [1, 37, 1021]) assert.deepEqual(fut({ sr: a, csat: 1 }, { sr: b, csat: 1 }, [j], d)[0], egyben, a + ' ' + d);
  }
});
t('lefelé mintavételezve a túl magas hang eltűnik, nem lesz belőle sípolás', () => {
  const [k] = fut({ sr: 96000, csat: 1 }, { sr: 48000, csat: 1 }, [szin(30000, 96000, 0.5)], 4096);
  assert.ok(Math.max(...k.subarray(500, -500).map(Math.abs)) < 0.002);
});
t('üres és nagyon rövid hang sem hiba', () => {
  assert.equal(hangAtalakito({ sr: 8000, csat: 1 }, { sr: 48000, csat: 1 }).vege()[0].length, 0);
  assert.equal(fut({ sr: 8000, csat: 1 }, { sr: 48000, csat: 1 }, [new Float32Array(1)], 1)[0].length, 6);
});
t('csatornák: semelyik nem vész el (a mély kivételével), és teljes hangerőn sem torzít', () => {
  for (const be of [2, 3, 4, 5, 6, 8]) for (const ki of [1, 2]) {
    if (ki >= be) continue;
    const s = keverosulyok(be, ki);
    s.forEach((x) => assert.ok(Math.abs(x.reduce((a, b) => a + b) - 1) < 1e-9, be + '→' + ki));
    for (let b = 0; b < be; b++) assert.equal(s.some((x) => x[b] > 0), !(be >= 6 && b === 3), be + '→' + ki + ' ' + b);
  }
  assert.deepEqual(keverosulyok(4, 2), [[0.5, 0, 0.5, 0], [0, 0.5, 0, 0.5]]);
  assert.deepEqual(keverosulyok(2, 1), [[0.5, 0.5]]);
});
t('a bal marad bal, a jobb marad jobb', () => {
  const bal = szin(300, 8000, 0.5), jobb = new Float32Array(bal.length), [b, j] = fut({ sr: 8000, csat: 2 }, { sr: 48000, csat: 2 }, [bal, jobb], 500);
  assert.ok(Math.max(...b) > 0.45); assert.ok(j.every((x) => x === 0));
});

if (hiba) { console.log(`\n❌ hang-atalakit.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ hang-atalakit.test: mind rendben');
