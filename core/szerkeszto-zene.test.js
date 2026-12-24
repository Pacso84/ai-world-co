// 🎵 Szerkesztőablak — a zene tesztjei (2026-12-24). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-22-szerkeszto-2-kor.md (Task 4–5)
// A tiszta számítás (szerkeszto-mag.js) + a zene.js tényleges futtatása hamis Web Audio-val. A valódi hangot (csúcs, áttűnés,
// élő = letöltés) böngészős mérés ellenőrzi; itt a szabályok és az élő keverő állapotai vannak őrizve.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import * as MAG from './szerkeszto-mag.js';

const { ZENE_HALK_S, zeneAblak, zeneIsmetelheto, zeneSzakaszok, zeneBurkolo, zeneErosites, keveresGain, zeneMintak } = MAG;
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0, sor = Promise.resolve();
// SORBAN futnak (a hamis Web Audio a globalThis-en ül)
const t = (nev, fn) => { sor = sor.then(async () => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } }); };
const kozel = (a, b, uz) => assert.ok(Math.abs(a - b) < 1e-9, `${uz || ''} várt ≈${b}, kaptam ${a}`);

// ---------- tiszta számítás ----------
t('🪟 zeneAblak: a kezdőpont sosem tolódik, a vége a dal végéig ér', () => {
  assert.equal(ZENE_HALK_S, 1);
  assert.deepEqual(zeneAblak(180, 31, 170), { kezd: 170, veg: 180, hossz: 10 });
  assert.deepEqual(zeneAblak(180, 31, 20), { kezd: 20, veg: 51, hossz: 31 });
  assert.deepEqual(zeneAblak(180, 31, 180), { kezd: 180, veg: 180, hossz: 0 }, 'a dal legvége');
  assert.deepEqual(zeneAblak(60, 31, 170), { kezd: 170, veg: 170, hossz: 0 }, 'rövidebb dalra cserélve sem tolódik');
  assert.deepEqual(zeneAblak(0, 31, 0), { kezd: 0, veg: 0, hossz: 0 }, 'üres dal');
  assert.deepEqual(zeneAblak(180, 31, NaN), { kezd: 0, veg: 31, hossz: 31 });
});

t('🔢 hibás bemenet: szöveges szám számként számít, nem véges hossz → 0 és üres lista (nincs végtelen ciklus)', () => {
  assert.deepEqual(zeneSzakaszok(180, 31, '5', false), [{ cel: 0, forras: 5, hossz: 31 }], "a '5' + 31 nem '531'");
  assert.deepEqual(zeneAblak('180', '31', '170'), { kezd: 170, veg: 180, hossz: 10 });
  assert.equal(zeneIsmetelheto('20', '31', '0'), true); assert.deepEqual(zeneSzakaszok('20', '29', '5', true), zeneSzakaszok(20, 29, 5, true));
  for (const rossz of [NaN, Infinity, -Infinity, undefined, null, 'abc', -3]) for (const ism of [false, true]) {
    assert.deepEqual(zeneAblak(180, rossz, 0), { kezd: 0, veg: 0, hossz: 0 }, 'videó: ' + rossz); assert.deepEqual(zeneAblak(rossz, 31, 0), { kezd: 0, veg: 0, hossz: 0 }, 'dal: ' + rossz);
    assert.deepEqual(zeneSzakaszok(20, rossz, 0, ism), []); assert.deepEqual(zeneSzakaszok(rossz, 31, 0, ism), []);
    assert.equal(zeneIsmetelheto(20, rossz, 0), false); assert.equal(zeneIsmetelheto(rossz, 31, 0), false);
    assert.equal(zeneAblak(180, 31, rossz).kezd, 0);
  }
});

t('🔁 zeneIsmetelheto: csak ha a dal maradéka rövidebb a videónál, és van mit ismételni', () => {
  assert.equal(zeneIsmetelheto(20, 31, 0), true);
  assert.equal(zeneIsmetelheto(180, 31, 0), false);
  assert.equal(zeneIsmetelheto(31, 31, 0), false, 'épp végig ér');
  assert.equal(zeneIsmetelheto(180, 31, 170), true, 'a kezdőponttól számít');
  assert.equal(zeneIsmetelheto(180, 31, 180), false, 'a dal végén nincs mit ismételni');
  assert.equal(zeneIsmetelheto(0, 31, 0), false);
});

t('🎼 zeneSzakaszok: ismétlés nélkül egy szakasz; ismétléssel a kezdőponttól újra, 1 s átfedéssel, a videó végéig', () => {
  assert.deepEqual(zeneSzakaszok(180, 31, 20, false), [{ cel: 0, forras: 20, hossz: 31 }]);
  assert.deepEqual(zeneSzakaszok(180, 31, 20, true), [{ cel: 0, forras: 20, hossz: 31 }], 'hosszú dalnál a kapcsolónak nincs hatása');
  assert.deepEqual(zeneSzakaszok(20, 31, 5, false), [{ cel: 0, forras: 5, hossz: 15 }]);
  assert.deepEqual(zeneSzakaszok(20, 29, 5, true), [{ cel: 0, forras: 5, hossz: 15 }, { cel: 14, forras: 5, hossz: 15 }]);
  // 2 × 15 s átfedéssel csak 29 s: a 31 s-os videóhoz harmadik szakasz is kell (spec 5.2: „ameddig a videó tart”)
  assert.deepEqual(zeneSzakaszok(20, 31, 5, true), [{ cel: 0, forras: 5, hossz: 15 }, { cel: 14, forras: 5, hossz: 15 }, { cel: 28, forras: 5, hossz: 3 }]);
  assert.deepEqual(zeneSzakaszok(180, 31, 180, true), [], 'a dal legvégén');
  assert.deepEqual(zeneSzakaszok(0, 31, 0, true), []);
  assert.deepEqual(zeneSzakaszok(20, 0, 0, true), [], 'üres videó');
});

t('🎼 zeneSzakaszok sok hosszal: hézagmentes, az átfedés ≤ 1 s, pontosan a videó végén ér véget, egyszerre legfeljebb két szakasz szól', () => {
  for (const dal of [1, 1.3, 1.99, 2, 2.7, 7.1, 20]) for (const video of [0.4, 1.05, 3, 31.37, 180]) {
    const sz = zeneSzakaszok(dal, video, 0, true), nev = dal + '/' + video + ': ';
    assert.ok(sz.length <= 2 * video + 1, nev + sz.length + ' szakasz');
    kozel(sz[sz.length - 1].cel + sz[sz.length - 1].hossz, video, nev + 'vége');
    sz.forEach((s, i) => {
      assert.ok(s.hossz > 0 && s.forras + s.hossz <= dal + 1e-9, nev + 'a dalon belül');
      if (!i) return;
      const atfed = sz[i - 1].cel + sz[i - 1].hossz - s.cel;
      assert.ok(atfed > 0 && atfed <= 1 + 1e-9, nev + 'átfedés ' + atfed);
      if (i > 1) assert.ok(sz[i - 2].cel + sz[i - 2].hossz <= s.cel + 1e-9, nev + 'három egyszerre');
    });
  }
});

t('📈 zeneErosites: 1 s fel, 1 s le; rövid szakasznál a hely fele-fele', () => {
  const sz = zeneSzakaszok(180, 31, 0, false);
  assert.equal(zeneErosites(0, sz), 0); assert.equal(zeneErosites(0.25, sz), 0.25); assert.equal(zeneErosites(1, sz), 1);
  assert.equal(zeneErosites(15, sz), 1); assert.equal(zeneErosites(30.5, sz), 0.5); assert.equal(zeneErosites(31, sz), 0);
  assert.equal(zeneErosites(-1, sz), 0); assert.equal(zeneErosites(40, sz), 0); assert.equal(zeneErosites(1, []), 0);
  const rovid = [{ cel: 0, forras: 0, hossz: 0.4 }];
  kozel(zeneErosites(0.1, rovid), 0.5); kozel(zeneErosites(0.2, rovid), 1); kozel(zeneErosites(0.4, rovid), 0);
});

t('🔀 áttűnés: a két szakasz összege sosem több 1-nél, teljes szakaszok közt pontosan 1 (nincs hangerő-púp)', () => {
  const resz = (sz, i, x) => { const p = zeneBurkolo(sz, i); for (let k = 1; k < p.length; k++) if (x >= p[k - 1].t && x <= p[k].t) return p[k - 1].ero + (p[k].ero - p[k - 1].ero) * (x - p[k - 1].t) / (p[k].t - p[k - 1].t); return 0; };
  for (const [dal, video] of [[20, 60], [1.5, 9], [15, 29.1], [15, 30.2], [2, 31.37]]) {
    const sz = zeneSzakaszok(dal, video, 0, true), utolso = sz[sz.length - 1];
    for (let x = 1; x < video; x += 0.0137) {
      const o = sz.reduce((s, _, i) => s + resz(sz, i, x), 0);
      assert.ok(o <= 1 + 1e-9, `${dal}/${video} @${x}: ${o}`);
      if (x < utolso.cel) kozel(o, 1, `${dal}/${video} @${x}`);
    }
    kozel(resz(sz, sz.length - 1, video), 0, 'a videó végén csend');
  }
  const sz = zeneSzakaszok(20, 60, 0, true);
  kozel(zeneErosites(19.5, sz), 0.5, 'a szakaszhatáron az erősebbik szakaszé');
});

t('🎛️ keveresGain: 0–100 → 0…1; Csak a zene / hang nélküli videó → a videó néma', () => {
  const g = (o) => keveresGain({ videoHangero: 80, zeneHangero: 40, csakZene: false, vanVideoHang: true, ...o });
  assert.deepEqual(g(), { video: 0.8, zene: 0.4 });
  assert.deepEqual(g({ csakZene: true }), { video: 0, zene: 0.4 });
  assert.deepEqual(g({ vanVideoHang: false }), { video: 0, zene: 0.4 });
  assert.deepEqual(g({ videoHangero: 250, zeneHangero: -5 }), { video: 1, zene: 0 });
  assert.deepEqual(g({ zeneHangero: NaN }), { video: 0.8, zene: 0 });
});

t('🔢 zeneMintak: kumulatív kerekítés — a szakasz vége a videó végének mintáján van', () => {
  assert.deepEqual(zeneMintak([{ cel: 0, forras: 5, hossz: 15 }, { cel: 14, forras: 5, hossz: 3 }], 48000),
    [{ celMinta: 0, forrasMinta: 240000, n: 720000 }, { celMinta: 672000, forrasMinta: 240000, n: 144000 }]);
  for (const sr of [44100, 48000, 22050]) for (const video of [31.37, 9.9999, 180]) {
    const m = zeneMintak(zeneSzakaszok(3.3333, video, 0.1, true), sr);
    assert.equal(m[m.length - 1].celMinta + m[m.length - 1].n, Math.round(video * sr));
    for (const x of m) assert.ok(Number.isInteger(x.celMinta) && Number.isInteger(x.forrasMinta) && Number.isInteger(x.n));
  }
  assert.deepEqual(zeneMintak([], 48000), []);
});

// ---------- a zene.js hamis Web Audio-val ----------
const ZENE = () => readFileSync(join(ROOT, 'website/assets/free/vago/zene.js'), 'utf8');
const betolt = () => import('data:text/javascript;base64,' + Buffer.from(ZENE().replace("'./szerkeszto-mag.js'", JSON.stringify(pathToFileURL(join(ROOT, 'core/szerkeszto-mag.js')).href)), 'utf8').toString('base64'));

function hamisCtx() {
  const param = (v) => ({ value: v, defaultValue: v, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime() {}, setTargetAtTime(x, mikor) { this.value = x; c.utemezve.push({ param: this, x, mikor }); }, cancelScheduledValues() {} });
  const c = { state: 'running', currentTime: 5, sampleRate: 48000, destination: { nev: 'cel' }, forrasok: [], korlatozok: [], utemezve: [] };
  const csomo = (x = {}) => Object.assign({ kotesek: new Set(), connect(y) { this.kotesek.add(y); return y; }, disconnect() { this.kotesek.clear(); } }, x);
  c.createGain = () => csomo({ gain: param(1) });
  c.createBiquadFilter = () => csomo({ frequency: param(350), gain: param(0), Q: param(1) });
  c.createDynamicsCompressor = () => { const k = csomo({ threshold: param(-24), knee: param(30), ratio: param(12), attack: param(0), release: param(0) }); c.korlatozok.push(k); return k; };
  c.createWaveShaper = () => csomo({ curve: null });
  c.createBufferSource = () => { const s = csomo({ buffer: null, szol: false, start(mikor, tol, n) { Object.assign(s, { szol: true, mikor, tol, n }); }, stop() { s.szol = false; } }); c.forrasok.push(s); return s; };
  c.szolnak = () => c.forrasok.filter((s) => s.szol);
  return c;
}
const eler = (tol, cel, volt = new Set()) => tol === cel || (!volt.has(tol) && !!tol.kotesek && (volt.add(tol), [...tol.kotesek].some((x) => eler(x, cel, volt))));
const alszik = (ms) => new Promise((r) => setTimeout(r, ms));
const BEALL = { mod: 'be', kezdS: 0, hangero: 40, videoHangero: 80, csakZene: false, ismetles: false, eq: 'ki', eqSajat: [0, 0, 0, 0, 0] };
const DAL = { nev: 'a.mp3', buffer: { duration: 60, length: 60 * 48000, sampleRate: 48000, numberOfChannels: 2 }, hullam: [] };
const elo = async () => { const { zeneEloLetrehoz } = await betolt(); const c = hamisCtx(); return { c, z: zeneEloLetrehoz(c, c.destination) }; };

t('🔒 a zene.js semmit nem tárol, és nem hoz létre lejátszó AudioContext-et', () => {
  assert.ok(!/localStorage|sessionStorage|indexedDB|fetch\(|XMLHttpRequest/.test(ZENE()));
  assert.ok(!/new (webkit)?AudioContext|\.resume\(/.test(ZENE()), 'a kontextust a hívó hozza létre és indítja, koppintásra');
});

t('🔇 zene nélkül a videó hangja egyenesen a kimenetre megy, a korlátozó nincs a láncban', async () => {
  const { c, z } = await elo();
  const mast = () => eler(z.videoBemenet, c.korlatozok[0]);
  assert.ok(eler(z.videoBemenet, c.destination)); assert.equal(z.videoBemenet.gain.value, 1); assert.equal(mast(), false);
  z.beallit(BEALL, DAL, 30); assert.equal(z.videoBemenet.gain.value, 0.8); assert.ok(mast(), 'zenével igen');
  z.beallit({ ...BEALL, mod: 'ki' }, DAL, 30); await alszik(1100);
  assert.equal(z.videoBemenet.gain.value, 1); assert.equal(mast(), false, 'kikapcsolva újra nem'); assert.ok(eler(z.videoBemenet, c.destination));
  z.beallit(BEALL, null, 30); assert.equal(z.videoBemenet.gain.value, 1, 'dal nélkül a „Be” sem változtat a videó hangján');
  z.beallit({ ...BEALL, csakZene: true }, DAL, 30); assert.equal(z.videoBemenet.gain.value, 0);
  z.lezar();
});

t('⏱️ indit: a kész időhöz tartozó pontról szól; 80 ms-on belül nem indul újra, azon túl igen', async () => {
  const { c, z } = await elo();
  z.beallit({ ...BEALL, kezdS: 7 }, DAL, 30);
  assert.equal(c.forrasok.length, 0, 'a beállítás magától nem indít hangot');
  z.indit(3);
  assert.equal(c.szolnak().length, 1);
  const f = c.forrasok[0]; kozel(f.tol - 7 - (f.mikor - c.currentTime), 3, 'dal ideje');
  c.currentTime += 1; z.indit(4.07); z.indit(3.93); assert.equal(c.forrasok.length, 1, '70 ms csúszás belefér');
  z.indit(4.09); assert.equal(c.forrasok.length, 2, '90 ms: újraindul'); await alszik(1100);
  assert.equal(c.szolnak().length, 1, 'a régi leállt'); assert.equal(f.buffer, null, 'és elengedte a dalt');
  z.beallit({ ...BEALL, kezdS: 7, hangero: 90, eq: 'elenk' }, DAL, 30); assert.equal(c.forrasok.length, 2, 'a csúszka nem indítja újra');
  z.beallit({ ...BEALL, kezdS: 9 }, DAL, 30); assert.equal(c.forrasok.length, 3, 'új kezdőpont: onnan szól tovább');
  z.lezar();
});

t('⏹️ megall / ugras / lezar: állva semmi nem szól; többször hívva sem dob; álló kontextuson nem ütemez', async () => {
  const { c, z } = await elo();
  z.megall(); z.ugras(3); z.indit(1); assert.equal(c.forrasok.length, 0, 'beállítás előtt');
  z.beallit(BEALL, DAL, 30); z.ugras(5); assert.equal(c.forrasok.length, 0, 'az ugrás állva nem indít');
  z.indit(0); z.ugras(0.05); assert.equal(c.szolnak().length, 1, 'ahol úgyis tart: nem szakad meg'); z.ugras(12); await alszik(1100); assert.equal(c.szolnak().length, 0, 'ugrásnál elhallgat, amíg a kép megérkezik'); z.indit(12); assert.equal(c.forrasok.length, 2); z.megall(); z.megall(); await alszik(1100);
  assert.equal(c.szolnak().length, 0); assert.ok(c.forrasok.every((s) => s.buffer === null));
  c.state = 'suspended'; z.indit(0); assert.equal(c.forrasok.length, 2, 'álló kontextus');
  c.state = 'running'; z.indit(0); c.state = 'suspended'; z.indit(0.5); assert.equal(c.szolnak().length, 0, 'közben megállt: a hang nem marad ütemezve');
  c.state = 'running'; z.indit(0); z.lezar(); z.lezar();
  assert.equal(c.szolnak().length, 0, 'a lezárás azonnali'); assert.ok(c.forrasok.every((s) => s.buffer === null));
  z.indit(1); z.ugras(1); z.megall(); z.beallit(BEALL, DAL, 30); assert.equal(c.szolnak().length, 0);
});

t('🐛 kattanás és hangkiesés ellen (mérve 12-24): minden élő változás a hangszál elé ütemezve; a videó hangja csak a bemelegedett korlátozóra vált', async () => {
  const { c, z } = await elo();
  z.beallit(BEALL, DAL, 30); z.indit(0);
  const zar = c.utemezve.filter((u) => u.x === 0 && u.mikor >= 5.4);
  assert.equal(zar.length, 1, 'a közvetlen út a bemelegedés (0,4 s) után zár');
  c.currentTime = 9; c.utemezve.length = 0; z.beallit({ ...BEALL, hangero: 10, eq: 'halk' }, DAL, 30); z.ugras(20); z.megall(); z.beallit({ ...BEALL, mod: 'ki' }, DAL, 30);
  assert.ok(c.utemezve.length > 5 && c.utemezve.every((u) => u.mikor >= 9.02 - 1e-9), 'a „most” időpont a hangszálon már elmúlt lehet');
  z.lezar();
});

t('🐛 zeneKever: a korlátozó hidegen az első ~0,2 mp-et lehalkítaná → bemelegítő csend elöl, és az eleje levágva (a késéssel együtt)', async () => {
  const { zeneKever, zeneLeiras } = await betolt(), regi = [globalThis.OfflineAudioContext, globalThis.AudioBuffer], ctxek = [];
  globalThis.AudioBuffer = class { constructor(o) { Object.assign(this, o); this.sav = new Float32Array(o.length); } getChannelData() { return this.sav; } copyToChannel(d) { this.masolt = d; } };
  globalThis.OfflineAudioContext = function (ch, n, sr) { const c = Object.assign(hamisCtx(), { currentTime: 0, sampleRate: sr, async startRendering() { const d = Float32Array.from({ length: n }, (_, i) => i); if (n < sr / 10) d.fill(0)[288] = 1; return { getChannelData: () => d }; } }); ctxek.push(c); return c; };
  try {
    const video = { numberOfChannels: 1 }, ki = await zeneKever(video, 2, 48000, zeneLeiras(BEALL, DAL, 2, true));
    const fo = ctxek[1]; assert.equal(ctxek.length, 2);
    for (const f of fo.forrasok) assert.ok((f.mikor ?? 0) >= 0.4 - 1e-9, 'a hang a csend után indul: ' + f.mikor);
    assert.equal(ki.length, 96000); assert.equal(ki.masolt[0], 0.4 * 48000 + 288, 'a csend és a 288 mintás késés levágva'); assert.ok(ki.masolt.length >= 96000);
  } finally { [globalThis.OfflineAudioContext, globalThis.AudioBuffer] = regi; }
});

t('⏳ indit(…, várakozik): rövid ugrásnál a zene folyamatos; ha a kép tovább áll, elhallgat, majd a helyes pontról folytatja', async () => {
  const { c, z } = await elo();
  z.beallit(BEALL, DAL, 30); z.indit(3, true); assert.equal(c.forrasok.length, 0, 'álló képnél nem indul');
  z.indit(3); const f = c.forrasok[0];
  z.indit(3, true); await alszik(30); c.currentTime += 0.03; z.indit(3, true); z.indit(3); await alszik(150);
  assert.equal(c.forrasok.length, 1); assert.equal(f.szol, true, '30 ms: se újraindítás, se leállás');
  z.indit(3, true); await alszik(150); assert.equal(f.szol, false, 'tovább álló kép: magától elhallgat, akkor is, ha közben senki sem hívja');
  c.currentTime += 0.5; z.indit(3, true); assert.equal(c.forrasok.length, 1); z.indit(3.01); assert.equal(c.forrasok.length, 2);
  kozel(c.forrasok[1].tol - (c.forrasok[1].mikor - c.currentTime), 3.01);
  z.indit(3.01, true); z.megall(); z.indit(3.01); await alszik(150); assert.equal(c.szolnak().length, 1, 'a megállítás a türelmi időt is lezárja');
  z.indit(3.01, true); z.lezar(); await alszik(150);
});

t('✂️ változó videóhossz lejátszás közben: ugyanaz a forrás szól tovább, csak a lefutása igazodik; kattanásmentes átadással', async () => {
  const { c, z } = await elo();
  z.beallit(BEALL, DAL, 50); z.indit(3);
  for (let i = 0; i < 40; i++) { c.currentTime += 0.05; z.beallit(BEALL, DAL, 50 - i * 0.5); }
  assert.equal(c.forrasok.length, 1, '40 hossz-változás: nincs új forrás'); assert.ok(eler(c.forrasok[0], c.destination));
  z.beallit(BEALL, DAL, 2); await alszik(1100); assert.equal(eler(c.forrasok[0], c.destination), false, 'a videó vége a fej elé került: csend');
  z.beallit(BEALL, DAL, 50); assert.ok(c.szolnak().some((s) => eler(s, c.destination)), 'újra hosszabb: megint szól');
  z.beallit({ ...BEALL, ismetles: true }, { ...DAL, buffer: { ...DAL.buffer } }, 50); assert.ok(c.forrasok.length > 1, 'másik dal: új forrás');
  z.lezar(); assert.equal(c.szolnak().length, 0); assert.ok(c.forrasok.every((s) => s.buffer === null));
});

t('🔁 rövid dal ismétlése: csak a közeli szakaszok vannak előre ütemezve, a többi menet közben, hézag nélkül', async () => {
  const { c, z } = await elo(), dal = { nev: 'r', buffer: { duration: 1, length: 48000, sampleRate: 48000, numberOfChannels: 1 } };
  z.beallit({ ...BEALL, ismetles: true }, dal, 180); z.indit(0);
  const elso = c.forrasok.length; assert.ok(elso >= 10 && elso <= 40, elso + ' forrás egy indításnál (volt: 359)');
  c.currentTime += 6; await alszik(3200);
  assert.ok(c.forrasok.length > elso, 'magától pótol'); assert.ok(c.forrasok.filter((s) => s.buffer).length <= 40, 'a lejártakat elengedi');
  const kezdetek = c.forrasok.map((s) => s.mikor); kezdetek.slice(2).forEach((m, i) => kozel(m - kezdetek[i + 1], 0.5, 'szakaszok üteme'));
  z.lezar();
});

t('🐛 a már lejárt szakaszokhoz nem készül csomópont (ismétlésnél, a videó vége felé indítva több száz fölösleges volt)', async () => {
  const { c, z } = await elo(), dal = { nev: 'r', buffer: { duration: 1, length: 48000, sampleRate: 48000, numberOfChannels: 1 } };
  const gyart = c.createGain; let db = 0; c.createGain = () => { db++; return gyart(); };
  z.beallit({ ...BEALL, ismetles: true }, dal, 180); z.indit(170); const forras = c.forrasok.length;
  assert.ok(forras >= 15 && forras <= 25, forras + ' forrás'); assert.equal(db, 1 + 2 * forras, 'szakaszonként két erősítő + a kapu');
  z.megall(); db = 0; z.indit(180); assert.equal(c.forrasok.length, forras); assert.equal(db, 1, 'a videó végén csak a kapu');
  z.lezar();
});

t('⏹️ zeneKever megszakítva: a lánc azonnal lekapcsolódik a kimenetről (a maradék üresen, gyorsan lefut), és hibát dob', async () => {
  const { zeneKever, zeneLeiras } = await betolt(), regi = [globalThis.OfflineAudioContext, globalThis.AudioBuffer], ctrl = new AbortController(); let fo, elotte;
  globalThis.AudioBuffer = class { constructor(o) { Object.assign(this, o); this.sav = new Float32Array(o.length); } getChannelData() { return this.sav; } copyToChannel() {} };
  globalThis.OfflineAudioContext = function (ch, n, sr) { const c = Object.assign(hamisCtx(), { currentTime: 0, sampleRate: sr, async startRendering() {
    if (n > sr / 10) { fo = c; elotte = eler(c.korlatozok[0], c.destination); ctrl.abort(); assert.equal(eler(c.korlatozok[0], c.destination), false, 'lekapcsolva'); } return { getChannelData: () => new Float32Array(n) }; } }); return c; };
  try { await assert.rejects(zeneKever(null, 2, 48000, zeneLeiras(BEALL, DAL, 2, false), ctrl.signal), { name: 'AbortError' }); assert.equal(elotte, true); assert.ok(fo); }
  finally { [globalThis.OfflineAudioContext, globalThis.AudioBuffer] = regi; }
});

t('🎚️ zeneEqErtekek: ki / kész / saját, ±12 dB-en belül', async () => {
  const { zeneEqErtekek, ZENE_EQ_KESZ } = await betolt();
  assert.equal(zeneEqErtekek('ki', [1, 1, 1, 1, 1]), null);
  assert.deepEqual(Object.keys(ZENE_EQ_KESZ), ['halk', 'elenk']);
  for (const k of ['halk', 'elenk']) { assert.deepEqual(zeneEqErtekek(k), ZENE_EQ_KESZ[k]); assert.equal(ZENE_EQ_KESZ[k].length, 5); }
  assert.ok(ZENE_EQ_KESZ.halk.every((x) => x <= 0) && ZENE_EQ_KESZ.halk[0] < 0, 'a „Halkabb mély” csak halkít');
  assert.deepEqual(zeneEqErtekek('sajat', [20, -20, 3, NaN]), [12, -12, 3, 0, 0]);
});

t('⚖️ zeneBetolt: a túl nagy fájlt be sem olvassa (ZENE_KORLAT); a hibás ZENE_DEKOD', async () => {
  const { zeneBetolt, ZENE_MAX_BAJT } = await betolt();
  let olvasva = 0;
  const f = (size) => ({ name: 'x.mp3', size, async arrayBuffer() { olvasva++; return new ArrayBuffer(8); } });
  await assert.rejects(zeneBetolt(f(ZENE_MAX_BAJT + 1)), { message: 'ZENE_KORLAT' }); assert.equal(olvasva, 0);
  const regi = globalThis.OfflineAudioContext, warn = console.warn;
  console.warn = () => {};   // a szándékos hiba ne szemetelje a kimenetet
  globalThis.OfflineAudioContext = class { async decodeAudioData() { throw new Error('EncodingError'); } };
  try { await assert.rejects(zeneBetolt(f(8)), { message: 'ZENE_DEKOD' }); } finally { globalThis.OfflineAudioContext = regi; console.warn = warn; }
});

await sor;
if (hiba) { console.log(`\n❌ szerkeszto-zene.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-zene.test: mind rendben');
