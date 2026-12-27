// 🎬 Videóvágó — a tiszta számítási mag tesztjei (2026-12-04). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 1)
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  ERO_FOKOK, RAHAGYAS_S, MIN_MEGTART_S, MAX_HOSSZ_S, MAX_BAJT,
  varratHalk, varratok, rmsAblakok, csendek, megtartott, atszamol, szavakAt, sorokba, srt, aktivIndex, aktivSor, osszefuz, beszedSzavak, hangIllesztes, hangVeg, darabSzam, korlatEllenor, kepessegek, probaSzoveg, idotullepesSzoveg,
  alapModell, alapEszkoz, szavakSzerkesztve, forrasIdo, mobilEszkoz, MODELL_MB, feliratElrendez,
  feliratAlja, TISZTITO_HZ, TISZTITO_KESES, TISZTITO_VARAKOZAS_MS, pcmRms, tisztitasNema, tisztitasHossz, tisztitasKesesLevag, tisztitasLepesek, tisztitasFutatas, pcmSzelet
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

// 🔁 A minták VALÓDIAK: a user Redmijén 12-13-án mért átírások (memoria/reports/telefon-szim/nyelv-telefon.json), egy
// érthető beszéd nélküli videóról; a napló 160 karakternél vágott, ezért a hurok a mért szószám közeléig van folytatva.
const szoSor = (szoveg) => szoveg.split(/\s+/).filter(Boolean).map((w, i) => ({ w, start: i * 0.3, end: i * 0.3 + 0.25 }));
const szovege = (l) => l.map((x) => x.w).join(' ');

t('🔁 beszedSzavak: a Whisper ismétlő hurka (beszéd nélküli videó) nem lesz felirat', () => {
  const MERT = {
    'tiny/wasm/auto, 223 szó': 'Okay, '.repeat(223),
    'tiny/webgpu/hu, 194 szó': 'Azt kívánkunk. A lényeket ., ' + 'hogy a szukatok, '.repeat(63),
    'base/webgpu/hu, 84 szó': 'Azt a szállat, ' + 'a szállat, '.repeat(40),
    'tiny/wasm/hu, 69 szó': 'Ha! ' + 'ha, '.repeat(60) + 'hogy a szójt',
    'base/wasm/hu, 88 szó': 'Aztának a szálltokat, hogy az álltokat, hogy az a helyzet, ' + 'hogy az egész a helyzet, '.repeat(15),
  };
  for (const [nev, szoveg] of Object.entries(MERT)) assert.equal(szovege(beszedSzavak(szoSor(szoveg))), '', nev);
});

t('🔁 beszedSzavak: valódi beszéd melletti hurok EGY előfordulásra húzódik össze, a beszéd és az időzítés marad', () => {
  const beszed = "Hi, and welcome to this week's AI News from AI World HQ. Here are the stories people were talking about. First up, AI at work is getting less frustrating.";
  const be = szoSor(beszed + ' ' + 'Okay, '.repeat(200));
  const ki = beszedSzavak(be);
  assert.equal(szovege(ki), beszed + ' Okay,');
  assert.deepEqual(ki, be.slice(0, ki.length), 'az első előfordulás eredeti időzítésének kell maradnia');
  assert.equal(szovege(beszedSzavak(szoSor('a szállat, '.repeat(5) + beszed))), 'a szállat, ' + beszed, 'a hurok UTÁNI beszéd elveszett');
});

t('🔁 beszedSzavak: a valódi, élőbeszédbeli ismétléshez nem nyúl', () => {
  for (const szoveg of [
    'No, no, no, that is not what I meant.',
    'It was very, very, very good.',
    'Again and again and we did it again.',
    'Tényleg jó, hidd el, hidd el.',
    "Hi, and welcome to this week's AI News from AI World HQ. Here are the stories people were talking about.",
    "I'm gonna go to the next one. I'm going to be a little bit more careful.",
  ]) assert.equal(szovege(beszedSzavak(szoSor(szoveg))), szoveg);
});

// Segéd: a kodolo.js hangszálának tiszta mása — ugyanazt a tervet hajtja végre, mintákra.
function hangSzalSzimulacio(puffer, szakaszok, sr) {
  const ki = []; let kum = 0;
  for (const d of szakaszok) {
    const hossz = d.end - d.start;
    const n = Math.round((kum + hossz) * sr) - Math.round(kum * sr); kum += hossz;
    const S = Math.round(d.start * sr), E = S + n;
    let kurzor = S, db = 0;
    for (const b of puffer) {
      const p = hangIllesztes(kurzor, b.kezd, b.hossz, S, E);
      db += p.nulla + (p.ig - p.tol); kurzor = p.kurzor;
    }
    ki.push({ n, db: db + hangVeg(kurzor, E) });
  }
  return ki;
}

t('🔇 vágás varrata (12-27): nem kattan, darabokban is; a folytonos részek közt, a videó elején és végén nincs halkítás', () => {
  const megt = [{ start: 0, end: 1 }, { start: 3, end: 4 }, { start: 4, end: 5 }];
  assert.deepEqual(varratok(megt), [{ be: false, ki: true }, { be: true, ki: false }, { be: false, ki: false }]);
  const n = 4800, egy = new Float32Array(n).fill(1), a = new Float32Array(100).fill(1), b = new Float32Array(n - 100).fill(1), v = { be: true, ki: true };
  varratHalk([egy], 0, n, 48000, v); varratHalk([a], 0, n, 48000, v); varratHalk([b], 100, n, 48000, v);
  assert.deepEqual([...a, ...b], [...egy]); assert.deepEqual([egy[0], egy[n - 1], egy[300], egy[n - 300]], [0, 0, 1, 1]);
  assert.ok(egy.every((x, i) => !i || Math.abs(x - egy[i - 1]) < 0.005)); const e = new Float32Array(9).fill(1); varratHalk([e], 0, 9, 48000, { be: false, ki: false }); assert.ok(e.every(x => x === 1));
});
t('🧩 hangIllesztes: a hang 0,05 s-mal a szakasz után indul → 50 csendminta elé, a szakasz hossza marad', () => {
  const p = hangIllesztes(0, 50, 1000, 0, 1000);   // sr = 1000 Hz
  assert.deepEqual(p, { nulla: 50, tol: 0, ig: 950, kurzor: 1000 });
  assert.equal(hangVeg(p.kurzor, 1000), 0);
});

t('🧩 hangIllesztes: hézag a szakasz közepén → csend pótolja, a későbbi hang nem csúszik', () => {
  const a = hangIllesztes(0, 0, 400, 0, 1000);
  assert.deepEqual(a, { nulla: 0, tol: 0, ig: 400, kurzor: 400 });
  const b = hangIllesztes(a.kurzor, 500, 500, 0, 1000);
  assert.deepEqual(b, { nulla: 100, tol: 0, ig: 500, kurzor: 1000 });
});

t('🧩 hangIllesztes: a puffer túllóg a szakasz végén / előtte kezdődik → levágja', () => {
  assert.deepEqual(hangIllesztes(800, 800, 400, 0, 1000), { nulla: 0, tol: 0, ig: 200, kurzor: 1000 });
  assert.deepEqual(hangIllesztes(100, 0, 300, 100, 1000), { nulla: 0, tol: 100, ig: 300, kurzor: 300 });
  assert.deepEqual(hangIllesztes(500, 0, 300, 100, 1000), { nulla: 0, tol: 0, ig: 0, kurzor: 500 });   // a kurzor mögött
  assert.deepEqual(hangIllesztes(500, 1200, 300, 100, 1000), { nulla: 0, tol: 0, ig: 0, kurzor: 500 }); // a szakasz után
  assert.equal(hangVeg(500, 1000), 500);
});

t('🧩 hangIllesztes: az összes szakasz hangja együtt pontosan Σ(end−start) minta (késő hangkezdet + hézag + túllógás)', () => {
  const sr = 48000;
  const szakaszok = [{ start: 0, end: 1.0003 }, { start: 2.0, end: 2.7777 }, { start: 5.1, end: 6.4 }];
  // a hang 0,08 s-mal későn indul, 1,2 s körül 30 ms hézag van, a vége túllóg
  const puf = []; let t0 = 0.08;
  for (let i = 0; i < 80; i++) { const hossz = Math.round(0.1 * sr); puf.push({ kezd: Math.round(t0 * sr), hossz }); t0 += 0.1 + (i === 11 ? 0.03 : 0); }
  const ki = hangSzalSzimulacio(puf, szakaszok, sr);
  for (const k of ki) assert.equal(k.db, k.n, 'szakaszonként pontos hossz');
  const ossz = ki.reduce((s, k) => s + k.db, 0);
  assert.equal(ossz, Math.round(szakaszok.reduce((s, d) => s + d.end - d.start, 0) * sr));
});

t('📊 darabSzam: a 30 s / 5 s-os Whisper-darabolás (a transformers.js ciklusával egyezően)', () => {
  const SR = 16000;
  assert.equal(darabSzam(0, SR, 30, 5), 1);
  assert.equal(darabSzam(30 * SR, SR, 30, 5), 1);
  assert.equal(darabSzam(30 * SR + 1, SR, 30, 5), 2);
  assert.equal(darabSzam(53.5 * SR, SR, 30, 5), 3);     // 0–30, 20–50, 40–53,5
  assert.equal(darabSzam(180 * SR, SR, 30, 5), 9);      // 1 + ceil(150/20) = 9 (v = 0, 20 … 160 s)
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

t('📋 probaSzoveg: soronként egy kulcs: érték, sortörés nélkül, hiányzó = n/a', () => {
  const sz = probaSzoveg([['a', 1], ['ua', 'Mozilla\r\n  Android'], ['gpu', undefined], ['x', ''], ['b', 0]]);
  assert.equal(sz, 'a: 1\nua: Mozilla Android\ngpu: n/a\nx: n/a\nb: 0');
});

t('⏱️ idotullepesSzoveg: az utolsó jel benne van, jel nélkül is érthető', () => {
  assert.equal(idotullepesSzoveg('atiras', 0, 'csend'), 'időtúllépés (csend; utolsó jel: atiras 0%)');
  assert.equal(idotullepesSzoveg('letoltes', 12, 'felso'), 'időtúllépés (felső korlát; utolsó jel: letoltes 12%)');
  assert.equal(idotullepesSzoveg(null, null, 'csend'), 'időtúllépés (csend; utolsó jel: nem jött jel)');
});

// ── Task 5 (12-05): az eszközoldal vezérlőjének tiszta darabjai ──
t('🧠 alapModell: asztalon (UA nélkül) WebGPU-n base, anélkül tiny', () => {
  assert.equal(alapModell({ webgpu: true }), 'base');
  assert.equal(alapModell({ webgpu: false }), 'tiny');
  assert.equal(alapModell({}), 'tiny');
  assert.equal(alapModell(), 'tiny');
});

// ── 12-06 (záró átnézés I2): telefonon MINDIG tiny (WebGPU-val is) — a base ~200 MB-os letöltés ──
t('📱 mobilEszkoz: userAgentData.mobile vagy Android/iPhone/iPad/Mobi a UA-ban', () => {
  assert.equal(mobilEszkoz({ mobil: true, ua: 'Mozilla/5.0 (Windows NT 10.0)' }), true);
  for (const ua of ['Mozilla/5.0 (Linux; Android 14; 23078RKD5C) Chrome/131.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 'Opera Mobi'])
    assert.equal(mobilEszkoz({ ua }), true, ua);
  assert.equal(mobilEszkoz({ mobil: false, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0' }), false);
  assert.equal(mobilEszkoz({}), false);
  assert.equal(mobilEszkoz(), false);
});

t('🧠 alapModell: telefonon tiny WebGPU-val is; asztalon WebGPU-val base; egyébként tiny', () => {
  const android = 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile Safari/537.36';
  assert.equal(alapModell({ webgpu: true, ua: android }), 'tiny');
  assert.equal(alapModell({ webgpu: true, mobil: true }), 'tiny');
  assert.equal(alapModell({ webgpu: true, mobil: false, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }), 'base');
  assert.equal(alapModell({ webgpu: false, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }), 'tiny');
  assert.equal(alapModell({ webgpu: false, ua: android }), 'tiny');
});

t('📦 MODELL_MB: a mért, kerekített letöltési méret (base/WebGPU ~200, tiny ~40)', () => {
  assert.deepEqual(MODELL_MB, { base: 200, tiny: 40 });
});

// ── 12-06 (záró átnézés M2): a felirat MINDIG elfér a kép szélességében (álló videón a „nagy” stílus is) ──
const sorSzel = (sor, szel, ter) => sor.reduce((a, i) => a + szel[i], 0) + ter * (sor.length - 1);
t('📐 feliratElrendez: ami elfér, teljes méretben marad; a sorok sorrendben az összes szót adják', () => {
  const r = feliratElrendez([100, 120, 80], 20, 900, 2);
  assert.equal(r.arany, 1);
  assert.deepEqual(r.sorok, [[0, 1, 2]]);
  const r2 = feliratElrendez([300, 300, 300, 300], 20, 700, 2);
  assert.equal(r2.arany, 1);
  assert.deepEqual(r2.sorok, [[0, 1], [2, 3]]);
});

t('📐 feliratElrendez: ha 2 sorban sem fér el, kisebb betűvel — minden sor ≤ a szélesség, legfeljebb 2 sor', () => {
  // álló 1080×1920, „nagy” stílus: 81 px-es betű, ~0,55·px karakterenként, a kiemelt szó helye 1,15×
  const px = 81, kar = 0.55 * px * 1.15, maxW = 1080 * 0.86;
  const szavak = 'This is a long caption line made of many words ok'.split(' ');   // 42 karakter
  const szel = szavak.map((w) => w.length * kar), ter = 0.28 * px;
  const r = feliratElrendez(szel, ter, maxW, 2);
  assert.ok(r.arany < 1 && r.arany >= 0.5, 'kisebb betű: ' + r.arany);
  assert.ok(r.sorok.length <= 2, 'legfeljebb 2 sor: ' + r.sorok.length);
  for (const s of r.sorok) assert.ok(sorSzel(s, szel, ter) * r.arany <= maxW + 1e-6, 'a sor kilóg: ' + sorSzel(s, szel, ter) * r.arany);
  assert.deepEqual(r.sorok.flat(), szavak.map((_, i) => i), 'minden szó, sorrendben');
});

t('📐 feliratElrendez: egyetlen túl hosszú szó is elfér (kicsinyítve); a legkisebb aránynál több sor is lehet', () => {
  const r = feliratElrendez([1200], 20, 900, 2);
  assert.ok(r.arany <= 0.75 && r.arany >= 0.5);
  assert.ok(1200 * r.arany <= 900 + 1e-6);
  const sok = Array(30).fill(200);
  const r2 = feliratElrendez(sok, 20, 900, 2, 0.5);
  assert.equal(r2.arany, 0.5);
  for (const s of r2.sorok) assert.ok(sorSzel(s, sok, 20) * 0.5 <= 900 + 1e-6, 'a legkisebb aránynál sem lóghat ki');
  assert.deepEqual(feliratElrendez([], 20, 900, 2).sorok, []);
});

t('🔤 szavakAt: a további mezők (pl. id) megmaradnak — a szerkesztés ezen a szón követi a javítást', () => {
  const ki = szavakAt([{ id: 7, w: 'hello', start: 1, end: 2 }, { id: 8, w: 'gone', start: 5, end: 6 }], [{ start: 0, end: 3 }]);
  assert.deepEqual(ki, [{ id: 7, w: 'hello', start: 1, end: 2 }]);
});

t('✏️ szavakSzerkesztve: a javított szöveg cseréje, üres = törlés, a többi érintetlen, az eredeti nem módosul', () => {
  const sz = [{ id: 0, w: 'helo', start: 0, end: 1 }, { id: 1, w: 'world', start: 1, end: 2 }, { id: 2, w: 'um', start: 2, end: 3 }];
  const ki = szavakSzerkesztve(sz, { 0: '  hello ', 2: '   ' });
  assert.deepEqual(ki, [{ id: 0, w: 'hello', start: 0, end: 1 }, { id: 1, w: 'world', start: 1, end: 2 }]);
  assert.equal(sz[0].w, 'helo', 'az eredeti szó nem módosul');
  assert.deepEqual(szavakSzerkesztve(sz, null), sz);
  assert.equal(szavakSzerkesztve(sz, { 1: 'a\n  b' })[1].w, 'a b', 'a belső szóköz egyetlen szóközzé válik');
});

t('⏪ forrasIdo: a vágott idővonal ideje → az eredeti videó ideje (az atszamol fordítottja)', () => {
  const megt = [{ start: 0, end: 2 }, { start: 5, end: 8 }];
  assert.equal(forrasIdo(1, megt), 1);
  assert.equal(forrasIdo(2, megt), 2, 'a határon az első szakasz vége');
  kozel(forrasIdo(3.5, megt), 6.5, 1e-9);
  assert.equal(forrasIdo(99, megt), 8, 'a végén túl a vége');
  assert.equal(forrasIdo(-1, megt), 0);
  assert.equal(forrasIdo(1, []), 0);
  for (const x of [0.4, 1.9, 2.6, 4.7]) kozel(atszamol(forrasIdo(x, megt), megt), x, 1e-9, 'oda-vissza');
});

// ── 12-07: a zajszűrő (GTCRN) tiszta logikája — a böngészős hang.js ezt hívja ──
const hangos = (n, a) => Float32Array.from({ length: n }, (_, i) => a * Math.sin(i / 7));
const AbortHiba = () => { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; return e; };

t('🎧 a zajszűrő állandói: 48 kHz, 1536 minta késés (2×768), két várakozás növekvő sorrendben', () => {
  assert.equal(TISZTITO_HZ, 48000);
  assert.equal(TISZTITO_KESES, 1536);
  assert.deepEqual(TISZTITO_VARAKOZAS_MS, [1000, 3000]);
});

t('🎧 pcmRms: nulla, állandó, szinusz, üres', () => {
  assert.equal(pcmRms(new Float32Array(100)), 0);
  assert.equal(pcmRms(new Float32Array(0)), 0);
  kozel(pcmRms(new Float32Array(50).fill(0.5)), 0.5, 1e-7);
  kozel(pcmRms(hangos(48000, 0.5)), 0.5 / Math.SQRT2, 0.01);
});

t('🎧 tisztitasNema: csak az „van bemenet, nincs kimenet” a néma-csapda', () => {
  const be = hangos(48000, 0.3);
  assert.equal(tisztitasNema(be, new Float32Array(48000)), true, 'a processzor nem indult: kimenet −180 dB');
  assert.equal(tisztitasNema(be, hangos(48000, 0.05)), false, 'a szűrő halkít, de szól');
  assert.equal(tisztitasNema(new Float32Array(48000), new Float32Array(48000)), false, 'néma bemenet → a néma kimenet rendben van');
  assert.equal(tisztitasNema(hangos(48000, 0.0005), new Float32Array(48000)), false, 'a −60 dB alatti bemenetnél nincs mit ítélni');
  assert.equal(tisztitasNema(be, hangos(48000, 0.00003)), false, 'a −100 dB feletti kimenet nem néma');
  assert.equal(tisztitasNema(be, hangos(48000, 0.000005)), true, 'a −100 dB alatti kimenet néma');
});

t('🎧 tisztitasHossz: az eredeti hossz + a késés + legalább 50 ms csendes farok', () => {
  const n = 48000 * 3;
  const h = tisztitasHossz(n, 48000);
  assert.ok(h - n >= TISZTITO_KESES + 0.05 * 48000, 'farok: ' + (h - n));
  assert.ok(h > n && Number.isInteger(h));
});

t('🎧 tisztitasKesesLevag: az elejéről a késést eldobja, az eredeti hosszra vág; rövid kimenetet nullával tölt', () => {
  const n = 5000, lag = TISZTITO_KESES;
  const ki = Float32Array.from({ length: tisztitasHossz(n, TISZTITO_HZ) }, (_, i) => i + 1);
  const v = tisztitasKesesLevag(ki, n, lag);
  assert.equal(v.length, n);
  assert.equal(v[0], lag + 1, 'a kimenet lag. mintája lesz az első');
  assert.equal(v[n - 1], lag + n);
  const rovid = tisztitasKesesLevag(Float32Array.from([1, 2, 3, 4, 5]), 6, 2);
  assert.deepEqual(Array.from(rovid), [3, 4, 5, 0, 0, 0]);
});

t('🎧 pcmSzelet: tartomány, a vég utáni rész nulla, teljesen kívül csupa nulla; nem módosítja az eredetit', () => {
  const p = Float32Array.from([1, 2, 3, 4, 5]);
  assert.deepEqual(Array.from(pcmSzelet(p, 1, 3)), [2, 3]);
  assert.deepEqual(Array.from(pcmSzelet(p, 3, 8)), [4, 5, 0, 0, 0]);
  assert.deepEqual(Array.from(pcmSzelet(p, 9, 11)), [0, 0]);
  assert.deepEqual(Array.from(p), [1, 2, 3, 4, 5]);
});

t('🎧 tisztitasLepesek: a haladás-szünetek növekvők, 128-as blokkra igazítottak, a hossz alattiak', () => {
  const sr = 48000, hossz = sr * 10 + 777;
  const l = tisztitasLepesek(hossz, sr, 2);
  assert.ok(l.length >= 4 && l.length <= 5, JSON.stringify(l));
  l.forEach((s, i) => {
    assert.equal(Math.round(s * sr) % 128, 0, 'blokkra igazított: ' + s);
    assert.ok(s * sr < hossz, 'a hossz alatt');
    if (i) assert.ok(s > l[i - 1], 'szigorúan növekvő');
  });
  assert.deepEqual(tisztitasLepesek(sr, sr, 2), [], 'rövid hangnál nincs szünet');
});

await (async () => {
  const futat = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
  const be = hangos(4800, 0.3), jo = hangos(4800, 0.05), nema = new Float32Array(4800);

  await futat('🎧 tisztitasFutatas: jó első próba → egy hívás, a rövidebb várakozással', async () => {
    const var1 = [];
    const r = await tisztitasFutatas(be, [1000, 3000], async (ms) => { var1.push(ms); return jo; });
    assert.equal(r.ok, true); assert.equal(r.pcm, jo); assert.deepEqual(var1, [1000]);
  });
  await futat('🎧 tisztitasFutatas: néma első → egyszer újra, hosszabb várakozással; a második jó', async () => {
    const var1 = [];
    const r = await tisztitasFutatas(be, [1000, 3000], async (ms) => { var1.push(ms); return var1.length === 1 ? nema : jo; });
    assert.equal(r.ok, true); assert.equal(r.pcm, jo); assert.deepEqual(var1, [1000, 3000]);
  });
  await futat('🎧 tisztitasFutatas: mindkettő néma → az EREDETI hang, ok:false, harmadik próba nincs', async () => {
    let hiv = 0;
    const r = await tisztitasFutatas(be, [1000, 3000], async () => { hiv++; return nema; });
    assert.equal(r.ok, false); assert.equal(r.miert, 'nema'); assert.equal(r.pcm, be); assert.equal(hiv, 2);
  });
  await futat('🎧 tisztitasFutatas: néma bemenetnél nincs újrapróba (a néma kimenet helyes)', async () => {
    let hiv = 0;
    const r = await tisztitasFutatas(nema, [1000, 3000], async () => { hiv++; return nema; });
    assert.equal(r.ok, true); assert.equal(hiv, 1);
  });
  await futat('🎧 tisztitasFutatas: kivétel → az eredeti hang, ok:false, nincs újrapróba', async () => {
    let hiv = 0;
    const warn = console.warn, napló = [];
    console.warn = (...a) => napló.push(a);   // a hibaág diagnosztikája: a teszt kimenete ne zajos
    let r;
    try { r = await tisztitasFutatas(be, [1000, 3000], async () => { hiv++; throw new Error('nincs AudioWorklet'); }); }
    finally { console.warn = warn; }
    assert.equal(napló.length, 1); assert.equal(napló[0][0], '[vago] tisztítás:'); assert.equal(napló[0][1].message, 'nincs AudioWorklet', 'a valódi ok a konzolra kerül');
    assert.equal(r.ok, false); assert.equal(r.miert, 'hiba'); assert.equal(r.pcm, be); assert.equal(hiv, 1);
  });
  await futat('🎧 tisztitasFutatas: megszakítás (AbortError vagy előre megszakított jel) → továbbdobja, nem „hiba”', async () => {
    await assert.rejects(tisztitasFutatas(be, [1000, 3000], async () => { throw AbortHiba(); }), { name: 'AbortError' });
    await assert.rejects(tisztitasFutatas(be, [1000, 3000], async () => jo, { aborted: true }), { name: 'AbortError' });
    let hiv = 0;
    const jel = { aborted: false };
    await assert.rejects(tisztitasFutatas(be, [1000, 3000], async () => { hiv++; jel.aborted = true; return nema; }, jel), { name: 'AbortError' });
    assert.equal(hiv, 1, 'megszakítás után nincs újrapróba');
  });
})();

t('🌐 a mag böngészőben is fut: nincs import/require/document/window/process', () => {
  const src = readFileSync(join(ROOT, 'core', 'videovago-mag.js'), 'utf-8').replace(/\/\/.*$/gm, '');
  for (const sz of ['import ', 'require(', 'document.', 'window.', 'process.']) assert.equal(src.includes(sz), false, 'tiltott: ' + sz);
});

// ── 12-13: VALÓDI TELEFONOS MÉRÉS (a user Redmi Note 14 Pro 5G-je, Chrome 158, adb-n át vezérelve), tiszta
// beszéddel (heti MI-híradó, 32 s): mind a 4 változat helyes 42 szavas feliratot adott; a tiny CPU-n (wasm) 19 s,
// WebGPU-n 24 s, és a WebGPU-s tiny egy szót elrontott („we're” a „were” helyett). Az élő vágó telefonon tiny-t
// kért, de az eszközt a workerre hagyta → WebGPU-t választott → lassabb és pontatlanabb. Telefonon: MINDIG wasm.
// (Egy érthető beszéd nélküli videón MINDEN változat hallucinált — az nem eszköz-kérdés.)
t('📱 alapEszkoz: telefonon MINDIG wasm (ott gyorsabb és pontosabb), asztalon a worker dönt', () => {
  const REDMI = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36';
  assert.equal(alapEszkoz({ webgpu: true, ua: REDMI }), 'wasm', 'a mért Redmi (WebGPU-val) nem wasm-ot kapott');
  assert.equal(alapEszkoz({ webgpu: true, mobil: true, ua: 'Mozilla/5.0 (X11; Linux x86_64)' }), 'wasm');
  assert.equal(alapEszkoz({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)' }), 'wasm');
  assert.equal(alapEszkoz({ webgpu: true, mobil: false, ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/158.0' }), undefined);
  assert.equal(alapEszkoz(), undefined);
  // a vezérlő a döntést TÉNYLEGESEN átadja a workernek (különben a worker megint a WebGPU-t választaná)
  const vez = readFileSync(join(ROOT, 'website/assets/free/vago/vago.js'), 'utf-8').replace(/\r\n/g, '\n').replace(/\/\/.*$/gm, '');
  assert.match(vez, /alapEszkoz\(/, 'a vago.js nem hívja az alapEszkoz()-t');
  assert.match(vez, /postMessage\(\{\s*tipus:\s*'indit'[^}]*\beszkoz\b/, 'a worker indító üzenetében nincs eszkoz mező');
});

t('🎬 feliratAlja: a felirat helye (lent/közép/fent); hely nélkül a MOSTANI kinézet (a régi lap nem változik)', () => {
  assert.equal(feliratAlja(undefined, 'nagy', 1000, 1, 50), 500, 'nagy hely nélkül: közép');
  assert.equal(feliratAlja(undefined, 'klasszikus', 1000, 2, 50), 860, 'más stílus hely nélkül: lent');
  assert.equal(feliratAlja('fent', 'klasszikus', 1000, 2, 50), 190);
  assert.equal(feliratAlja('kozep', 'doboz', 1000, 3, 50), 550);
  assert.equal(feliratAlja('lent', 'nagy', 1000, 2, 50), 860, 'a kifejezett „lent” a nagy stílusnál is lent');
  assert.equal(feliratAlja('ismeretlen', 'doboz', 1000, 1, 50), 860, 'ismeretlen hely = lent');
});

if (hiba) { console.log(`\n❌ videovago-mag.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ videovago-mag.test: mind rendben');
