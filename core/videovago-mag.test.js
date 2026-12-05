// 🎬 Videóvágó — a tiszta számítási mag tesztjei (2026-12-04). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 1)
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  ERO_FOKOK, RAHAGYAS_S, MIN_MEGTART_S, MAX_HOSSZ_S, MAX_BAJT,
  rmsAblakok, csendek, megtartott, atszamol, szavakAt, sorokba, srt, aktivIndex, aktivSor, osszefuz, beszedSzavak, korlatEllenor, kepessegek
} from './videovago-mag.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const kozel = (a, b, eps, uz) => assert.ok(Math.abs(a - b) <= eps, `${uz || ''} várt ≈${b}, kaptam ${a}`);

// Szintetikus hang, 16 kHz: „beszéd” = 0,3 amplitúdójú 220 Hz-es szinusz, „csend” = 0,002 amplitúdójú zaj.
const SR = 16000;
let mag = 12345;
const zaj = () => { mag = (mag * 1103515245 + 12345) % 2147483648; return mag / 2147483648 * 2 - 1; };
function hang(reszek) {
  const n = reszek.reduce((s, r) => s + Math.round(r.s * SR), 0);
  const pcm = new Float32Array(n); let i = 0;
  for (const r of reszek) for (let k = 0; k < Math.round(r.s * SR); k++, i++)
    pcm[i] = r.beszed ? 0.3 * Math.sin(2 * Math.PI * 220 * i / SR) : 0.002 * zaj();
  return pcm;
}
const ABL = 0.02;
const csendLista = (pcm, ero) => csendek(rmsAblakok(pcm, SR, ABL), ABL, ero);

console.log('\n🧪 videovago-mag');

t('⚙️ állandók a terv szerint', () => {
  assert.deepEqual(ERO_FOKOK, { enyhe: { minCsendS: 0.8, eltolasDb: 6 }, kozepes: { minCsendS: 0.55, eltolasDb: 8 }, eros: { minCsendS: 0.35, eltolasDb: 10 } });
  assert.equal(RAHAGYAS_S, 0.12); assert.equal(MIN_MEGTART_S, 0.15); assert.equal(MAX_HOSSZ_S, 180); assert.equal(MAX_BAJT, 300 * 1024 * 1024);
});

t('🔇 1 s beszéd + 1 s csend + 1 s beszéd, közepes → pontosan 1 csend 1,0–2,0 s', () => {
  const cs = csendLista(hang([{ s: 1, beszed: true }, { s: 1 }, { s: 1, beszed: true }]), 'kozepes');
  assert.equal(cs.length, 1, JSON.stringify(cs));
  kozel(cs[0].start, 1.0, 0.03, 'start'); kozel(cs[0].end, 2.0, 0.03, 'end');
});

t('🎚️ 0,4 s csend: enyhe → 0 csend, erős → 1 csend', () => {
  const pcm = hang([{ s: 1, beszed: true }, { s: 0.4 }, { s: 1, beszed: true }]);
  assert.equal(csendLista(pcm, 'enyhe').length, 0);
  assert.equal(csendLista(pcm, 'eros').length, 1);
});

t('🤫 csupa csend (beszéd nélküli videó) → nincs 0,15 s alatti megtartott darab, üres felirat', () => {
  const pcm = hang([{ s: 3 }]);
  const m = megtartott(csendLista(pcm, 'kozepes'), 3);
  for (const d of m) assert.ok(d.end - d.start >= MIN_MEGTART_S, JSON.stringify(m));
  assert.deepEqual(sorokba([]), []);
  assert.equal(srt([]), '');
});

t('🗣️ csend nélkül → a teljes videó megmarad', () => {
  const pcm = hang([{ s: 3, beszed: true }]);
  assert.deepEqual(megtartott(csendLista(pcm, 'kozepes'), 3), [{ start: 0, end: 3 }]);
  assert.deepEqual(megtartott([], 3), [{ start: 0, end: 3 }]);
});

t('✂️ megtartott: ráhagyás a vágás két szélén', () => {
  const m = megtartott([{ start: 1, end: 2 }], 3);
  assert.equal(m.length, 2);
  kozel(m[0].start, 0, 1e-9); kozel(m[0].end, 1.12, 1e-9); kozel(m[1].start, 1.88, 1e-9); kozel(m[1].end, 3, 1e-9);
});

t('✂️ megtartott: a ráhagyással egymásba érő darabok összeolvadnak, a túl rövid kiesik', () => {
  // 0,2 s-os csend: a 0,12-es ráhagyás két oldalról átfedi → nincs vágás
  assert.deepEqual(megtartott([{ start: 1, end: 1.2 }], 3), [{ start: 0, end: 3 }]);
  // a videó elején 0,1 s beszéd, aztán hosszú csend → a 0,1+0,12 = 0,22 s marad (≥ 0,15), de 0,02-es nem
  const m = megtartott([{ start: 0.02, end: 2.5 }], 3, 0);
  for (const d of m) assert.ok(d.end - d.start >= MIN_MEGTART_S, JSON.stringify(m));
});

t('⏱️ atszamol: eredeti idő → vágott idővonal, kivágott részre null', () => {
  const m = megtartott([{ start: 1, end: 2 }], 3);
  kozel(atszamol(0.5, m), 0.5, 1e-9);
  assert.equal(atszamol(1.5, m), null);
  kozel(atszamol(2.0, m), 1.24, 0.001);
  kozel(atszamol(3.0, m), 2.24, 0.001);
});

t('🔤 szavakAt: a kivágott szó kimarad, a részben kivágott a szélre szorul, semmi nem lóg túl', () => {
  const m = [{ start: 0, end: 1 }, { start: 2, end: 3 }];
  const ki = szavakAt([
    { w: 'egy', start: 0.1, end: 0.5 },
    { w: 'kivágva', start: 1.2, end: 1.8 },
    { w: 'félig', start: 0.9, end: 1.3 },
    { w: 'kettő', start: 2.1, end: 2.6 }
  ], m);
  assert.deepEqual(ki.map(s => s.w), ['egy', 'félig', 'kettő']);
  kozel(ki[1].start, 0.9, 1e-9); kozel(ki[1].end, 1.0, 1e-9);
  kozel(ki[2].start, 1.1, 1e-9);
  const ossz = m.reduce((s, d) => s + d.end - d.start, 0);
  assert.ok(ki[ki.length - 1].end <= ossz + 1e-9);
});

t('📝 sorokba: maxKar betartva; mondatvégnél új sor; nagy szünetnél új sor', () => {
  const sz = 'ez egy elég hosszú mondat amit most több sorba kell tördelni szépen'.split(' ').map((w, i) => ({ w, start: i * 0.3, end: i * 0.3 + 0.25 }));
  for (const s of sorokba(sz, 20)) assert.ok(s.szavak.map(x => x.w).join(' ').length <= 20, s.szavak.map(x => x.w).join(' '));
  const ket = sorokba([{ w: 'Szia.', start: 0, end: 0.4 }, { w: 'Mi', start: 0.5, end: 0.6 }, { w: 'újság?', start: 0.6, end: 1 }]);
  assert.equal(ket.length, 2);
  const szun = sorokba([{ w: 'egy', start: 0, end: 0.3 }, { w: 'kettő', start: 1.5, end: 1.8 }]);
  assert.equal(szun.length, 2);
  assert.equal(ket[0].start, 0); assert.equal(ket[1].end, 1);
});

t('📄 srt: pontos formátum', () => {
  assert.equal(srt([{ start: 1.25, end: 3, szavak: [{ w: 'Szia' }, { w: 'világ' }] }]), '1\n00:00:01,250 --> 00:00:03,000\nSzia világ\n\n');
  assert.match(srt([{ start: 3725.5, end: 3726, szavak: [{ w: 'x' }] }]), /^1\n01:02:05,500 --> 01:02:06,000\n/);
});

t('✨ aktivIndex: a szó idején belül az index, szavak között -1', () => {
  const sor = { start: 0, end: 2, szavak: [{ w: 'a', start: 0, end: 0.5 }, { w: 'b', start: 1, end: 1.5 }] };
  assert.equal(aktivIndex(sor, 0.2), 0);
  assert.equal(aktivIndex(sor, 1.2), 1);
  assert.equal(aktivIndex(sor, 0.7), -1);
  assert.equal(aktivIndex(sor, 5), -1);
});

t('🔗 osszefuz: a dekódolt hangdarabok egy sávba, időbélyeg szerint (12-05: 2508 külön forrás = 6,6 s → 23 ms)', () => {
  const d = (ts, ...cs) => ({ timestamp: ts, csatornak: cs.map((c) => Float32Array.from(c)) });
  // 10 Hz, 1 s: két darab, köztük rés, a második túllóg a végén
  const ki = osszefuz([d(0, [1, 2, 3], [4, 5, 6]), d(0.5, [7, 8, 9, 9, 9, 9, 9])], 10, 2, 1);
  assert.equal(ki.length, 2);
  assert.deepEqual(Array.from(ki[0]), [1, 2, 3, 0, 0, 7, 8, 9, 9, 9]);
  assert.deepEqual(Array.from(ki[1]), [4, 5, 6, 0, 0, 0, 0, 0, 0, 0], 'a hiányzó csatorna csenddel telik');
  // negatív kezdőidő: az eleje levágva
  assert.deepEqual(Array.from(osszefuz([d(-0.2, [1, 2, 3, 4])], 10, 1, 0.5)[0]), [3, 4, 0, 0, 0]);
  assert.deepEqual(Array.from(osszefuz([], 10, 1, 0.3)[0]), [0, 0, 0]);
  // folyamatos írás egy meglévő célba (a böngésző darabonként hívja — nem tartja meg az összes darabot)
  const cel = osszefuz([], 10, 1, 0.6);
  osszefuz([d(0, [1, 1])], 10, 1, 0.6, cel); osszefuz([d(0.3, [2, 2])], 10, 1, 0.6, cel);
  assert.deepEqual(Array.from(cel[0]), [1, 1, 0, 2, 2, 0]);
});

t('🎞️ aktivSor: sorváltáskor az ÚJ sor látszik (12-05 élő próba: az előző sor 0,25 s-ig rajta maradt)', () => {
  const sorok = [{ start: 6.24, end: 8.08, szavak: [] }, { start: 8.08, end: 9.04, szavak: [] }, { start: 9.34, end: 11.36, szavak: [] }];
  assert.equal(aktivSor(sorok, 7), sorok[0]);
  assert.equal(aktivSor(sorok, 8.3), sorok[1], 'az új sor már elindult');
  assert.equal(aktivSor(sorok, 9.2), sorok[1], 'a sor vége után 0,25 s-ig még látszik, ha nem jön új');
  assert.equal(aktivSor(sorok, 9.34), sorok[2]);
  assert.equal(aktivSor(sorok, 12), null);
  assert.equal(aktivSor(sorok, 1), null);
  assert.equal(aktivSor([], 1), null);
});

t('🎼 beszedSzavak: a Whisper nem-beszéd címkéit (zenére „Music”) eldobja, a valódi beszédet nem', () => {
  const sz = (...w) => w.map((x, i) => ({ w: x, start: i, end: i + 0.5 }));
  assert.deepEqual(beszedSzavak(sz('Music')), []);
  assert.deepEqual(beszedSzavak(sz('[Music]', 'Hello', 'world.')).map((x) => x.w), ['Hello', 'world.']);
  assert.deepEqual(beszedSzavak(sz('I', 'love', 'music.')).map((x) => x.w), ['I', 'love', 'music.']);
  assert.deepEqual(beszedSzavak(sz('♪', 'Music')), []);
  assert.deepEqual(beszedSzavak([]), []);
  assert.deepEqual(beszedSzavak(sz('[', 'Music', ']')), []);
  assert.deepEqual(beszedSzavak(sz('(applause)', '*laughs*', '♪♪')), []);
  assert.deepEqual(beszedSzavak(sz('Música.', 'Aplausos')), []);
});

t('🚧 korlatEllenor: 180 s és 300 MiB a határ', () => {
  assert.deepEqual(korlatEllenor(181, 1), { ok: false, kod: 'HOSSZ' });
  assert.deepEqual(korlatEllenor(60, 301 * 1024 * 1024), { ok: false, kod: 'MERET' });
  assert.deepEqual(korlatEllenor(180, 1), { ok: true });
});

t('🧭 kepessegek: a hiányzó WebCodecs-elemeket sorolja (FB-böngésző)', () => {
  const hiany = kepessegek({ WebAssembly: {}, Worker: function () {} });
  assert.ok(hiany.includes('VideoEncoder') && hiany.includes('AudioEncoder'), hiany.join(','));
  const f = function () {};
  assert.deepEqual(kepessegek({ VideoDecoder: f, VideoEncoder: f, AudioDecoder: f, AudioEncoder: f, WebAssembly: {}, Worker: f }), []);
});

t('🌐 a mag böngészőben is fut: nincs import/require/document/window/process', () => {
  const src = readFileSync(join(ROOT, 'core', 'videovago-mag.js'), 'utf-8').replace(/\/\/.*$/gm, '');
  for (const sz of ['import ', 'require(', 'document.', 'window.', 'process.']) assert.equal(src.includes(sz), false, 'tiltott: ' + sz);
});

if (hiba) { console.log(`\n❌ videovago-mag.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ videovago-mag.test: mind rendben');
