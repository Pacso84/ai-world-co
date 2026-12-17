// 🎚️ Szerkesztőablak — a hangszín (EQ) tesztjei (2026-12-17). Ingyenes, hálózat nélküli.
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 3)
// Forráskód-ellenőrzés + az eq.js tényleges futtatása hamis Web Audio objektumokkal (a böngészős modult
// semmi más Node-teszt nem tölti be, így egy SyntaxError vagy elütött név máshol észrevétlen maradna).
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { eqParameterek } from './szerkeszto-mag.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VAGO = join(ROOT, 'website/assets/free/vago');
const EQ = readFileSync(join(VAGO, 'eq.js'), 'utf8');
const KOD = readFileSync(join(VAGO, 'kodolo.js'), 'utf8');
let hiba = 0;
// SORBAN futnak (a hamis Web Audio a globalThis-en ül, párhuzamosan egymás alól cserélnék ki)
let sor = Promise.resolve();
const t = (nev, fn) => {
  sor = sor.then(async () => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } });
};

t('🎚️ az eq.js a magból veszi a szűrő-leírást, és élő + offline láncot is épít', () => {
  assert.ok(/import \{[^}]*\beqParameterek\b[^}]*\} from '\.\/szerkeszto-mag\.js'/.test(EQ), 'eqParameterek a ./szerkeszto-mag.js-ből');
  assert.ok(EQ.includes('OfflineAudioContext'), 'offline render');
  assert.ok(EQ.includes('createMediaElementSource'), 'élő lánc a lejátszó elemből');
  assert.ok(/export function eqElo\(/.test(EQ) && /export async function eqRender\(/.test(EQ), 'a két publikus belépő');
  for (const m of ['beallit', 'megkerul', 'bezar']) assert.ok(new RegExp(m + '\\s*\\(').test(EQ), 'eqElo.' + m);
});

t('🔒 az eq.js semmit nem tárol, és Node-importja sincs', () => {
  assert.ok(!/localStorage|sessionStorage|indexedDB/.test(EQ), 'nincs tárolás');
  assert.ok(!/from 'fs'|from 'path'|from 'node:|require\(/.test(EQ), 'nincs Node-import');
  assert.ok(/addEventListener\('play'/.test(EQ), 'az AudioContext a lejátszás-gesztusnál is indulhat');
});

t('🎧 a kódolóban az eqRender a két hangszál KÖZÖS kimenetén fut (nem csak az eredeti ágon)', () => {
  assert.ok(/import \{ eqRender \} from '\.\/eq\.js'/.test(KOD), 'az eqRender be van importálva');
  assert.equal(KOD.split('eqRender(').length - 1, 1, 'az eqRender egyetlen helyen hívódik');
  const hangLezar = KOD.slice(KOD.indexOf('async function hangLezar()'), KOD.indexOf('async function tisztaHangSzal()'));
  assert.ok(hangLezar.includes('await eqRender('), 'az eqRender a közös hangLezar()-ban fut');
  const tisztaSzal = KOD.slice(KOD.indexOf('async function tisztaHangSzal()'), KOD.indexOf('async function hangSzal()'));
  const eredetiSzal = KOD.slice(KOD.indexOf('async function hangSzal()'), KOD.indexOf('try {\n    await Promise.all'));
  for (const [nev, sz] of [['tisztaHangSzal', tisztaSzal], ['hangSzal', eredetiSzal]]) {
    assert.ok(sz.includes('await hangLezar()'), nev + ' a közös lezárón át ér véget');
    assert.ok(sz.includes('hangKi('), nev + ' a közös gyűjtőbe ír');
    assert.ok(!sz.includes('aForras.add('), nev + ' nem ír közvetlenül az aForras-ba (különben kimaradna az EQ-ból)');
    assert.ok(!sz.includes('aForras.close()'), nev + ' nem zárja külön az aForras-t');
  }
});

t('🟰 extra.eq nélkül / üresen / csupa 0-nál a hangút a régi: a hangKi azonnal továbbad, az eqRender nem hívódik', () => {
  assert.ok(/async function hangKi\(buf\) \{\s*if \(!eqDb\) \{ await aForras\.add\(buf\); return; \}/.test(KOD), 'EQ nélkül azonnali add');
  assert.ok(/const eqDb = Array\.isArray\(extra\.eq\)/.test(KOD), 'az extra.eq-ból jön, tömbnek kell lennie');
  assert.ok(/if \(eqDb && eqGyujto\.length\)/.test(KOD), 'az eqRender csak EQ-val és gyűjtött hanggal fut');
  assert.ok(/1 s-os szeletek/.test(KOD) && /i \+= sr\)/.test(KOD), '1 s-os szeletek az aForras-ba');
});

// ---------- az eq.js tényleges futtatása hamis Web Audio-val ----------
// A modul a ./szerkeszto-mag.js-t a buildből kapja; itt a core/ példányára irányítjuk, és data:-modulként töltjük be.
async function eqBetolt() {
  const forras = EQ.replace("'./szerkeszto-mag.js'", JSON.stringify(pathToFileURL(join(ROOT, 'core/szerkeszto-mag.js')).href));
  return import('data:text/javascript;base64,' + Buffer.from(forras, 'utf8').toString('base64'));
}

function hamisParam(v) { return { value: v }; }
function hamisCtx(nev, naplo) {
  return class {
    constructor(...arg) { this.arg = arg; this.nev = nev; this.state = 'suspended'; this.destination = { nev: 'cel' }; naplo.kontextusok.push(this); }
    createBiquadFilter() {
      const f = { type: null, frequency: hamisParam(0), gain: hamisParam(0), Q: hamisParam(1), kotesek: [], connect(x) { f.kotesek.push(x); }, disconnect() { f.kotesek = []; } };
      naplo.szurok.push(f); return f;
    }
    createMediaElementSource(m) { naplo.elemek.push(m); const s = { kotesek: [], connect(x) { s.kotesek.push(x); }, disconnect() { s.kotesek = []; } }; naplo.forrasok.push(s); return s; }
    createBufferSource() { const s = { buffer: null, kotesek: [], connect(x) { s.kotesek.push(x); }, start() { s.inditva = true; } }; naplo.bufferForrasok.push(s); return s; }
    async resume() { this.state = 'running'; }
    async close() { this.state = 'closed'; }
    async startRendering() { return { kiment: true, arg: this.arg }; }
  };
}
function hamisMedia() {
  const figyelok = {};
  return { addEventListener(n, f) { figyelok[n] = f; }, removeEventListener(n) { delete figyelok[n]; }, jatsz() { if (figyelok.play) figyelok.play(); }, figyelok };
}
async function kornyezet(fn) {
  const naplo = { kontextusok: [], szurok: [], elemek: [], forrasok: [], bufferForrasok: [] };
  const regi = { AudioContext: globalThis.AudioContext, OfflineAudioContext: globalThis.OfflineAudioContext };
  globalThis.AudioContext = hamisCtx('elo', naplo);
  globalThis.OfflineAudioContext = hamisCtx('offline', naplo);
  try { await fn(naplo, await eqBetolt()); }
  finally { globalThis.AudioContext = regi.AudioContext; globalThis.OfflineAudioContext = regi.OfflineAudioContext; }
}

t('▶️ eqElo: ki (null) állapotban a lejátszás nem épít láncot; az első valódi érték létrehozza, 5 szűrővel', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia();
    const e = eqElo(m);
    e.beallit(null); m.jatsz();
    assert.equal(naplo.kontextusok.length, 0, 'ki állapotban nincs AudioContext, az elem hangja érintetlen');
    e.beallit([4, 2, 0, -1, -2]);
    assert.equal(naplo.kontextusok.length, 1);
    assert.equal(naplo.elemek.length, 1, 'createMediaElementSource egyszer');
    assert.equal(naplo.szurok.length, 5);
    const vart = eqParameterek([4, 2, 0, -1, -2]);
    naplo.szurok.forEach((f, i) => {
      assert.equal(f.type, vart[i].type); assert.equal(f.frequency.value, vart[i].frequency); assert.equal(f.gain.value, vart[i].gain);
      if (vart[i].Q != null) assert.equal(f.Q.value, vart[i].Q);
    });
    assert.equal(naplo.szurok[4].kotesek[0], naplo.kontextusok[0].destination, 'a lánc vége a kimenet');
    assert.equal(naplo.forrasok[0].kotesek[0], naplo.szurok[0], 'a forrás az első szűrőre megy');
    e.beallit([1, 1, 1, 1, 1]);
    assert.equal(naplo.kontextusok.length, 1, 'újabb beállítás nem épít újra');
    assert.equal(naplo.szurok[0].gain.value, 1);
    e.beallit(null);
    assert.ok(naplo.szurok.every(f => f.gain.value === 0), 'null = minden gain 0');
  });
});

t('⏯️ eqElo: a felfüggesztett kontextus a lejátszásra indul; a lejátszás is építhet, ha már van kért EQ', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia();
    const e = eqElo(m);
    e.beallit([1, 0, 0, 0, 0]);
    assert.equal(naplo.kontextusok[0].state, 'running', 'a beállítás után a kontextus indul');
    naplo.kontextusok[0].state = 'suspended';
    m.jatsz();
    await Promise.resolve();
    assert.equal(naplo.kontextusok[0].state, 'running', 'a lejátszás-gesztus felébreszti');
  });
});

t('↔️ eqElo: megkerul(true) a forrást a kimenetre köti, megkerul(false) vissza a szűrőkre; bezar lezár', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia();
    const e = eqElo(m);
    e.beallit([3, 0, 0, 0, 0]);
    const ctx = naplo.kontextusok[0], src = naplo.forrasok[0];
    e.megkerul(true);
    assert.deepEqual(src.kotesek, [ctx.destination], 'megkerülve közvetlenül a kimenet');
    e.megkerul(false);
    assert.deepEqual(src.kotesek, [naplo.szurok[0]], 'vissza a szűrőkre');
    e.bezar();
    assert.equal(ctx.state, 'closed');
    assert.equal(m.figyelok.play, undefined, 'a lejátszás-figyelő leszedve');
    e.beallit([1, 1, 1, 1, 1]);   // bezárás után nem épül újra
    assert.equal(naplo.kontextusok.length, 1);
  });
});

t('💾 eqRender: OfflineAudioContext ugyanazzal a lánccal, a puffer méretével', async () => {
  await kornyezet(async (naplo, { eqRender }) => {
    const buf = { length: 48000, numberOfChannels: 2, sampleRate: 44100 };
    const ki = await eqRender(buf, [-4, -1, 0, 3, 2]);
    assert.ok(ki.kiment, 'a startRendering eredménye jön vissza');
    const off = naplo.kontextusok[0];
    assert.equal(off.nev, 'offline');
    assert.deepEqual(off.arg, [2, 48000, 44100], 'csatornaszám / hossz / mintavétel egyezik');
    assert.equal(naplo.szurok.length, 5);
    const vart = eqParameterek([-4, -1, 0, 3, 2]);
    naplo.szurok.forEach((f, i) => { assert.equal(f.type, vart[i].type); assert.equal(f.gain.value, vart[i].gain); });
    assert.equal(naplo.bufferForrasok[0].buffer, buf);
    assert.ok(naplo.bufferForrasok[0].inditva);
    assert.equal(naplo.bufferForrasok[0].kotesek[0], naplo.szurok[0]);
    assert.equal(naplo.szurok[4].kotesek[0], off.destination);
    // üres puffer: nem dob, érintetlenül adja vissza (az OfflineAudioContext a 0 hosszt nem szereti)
    const ures = { length: 0, numberOfChannels: 1, sampleRate: 16000 };
    assert.equal(await eqRender(ures, [1, 0, 0, 0, 0]), ures);
  });
});

await sor;
if (hiba) { console.log(`\n❌ szerkeszto-eq.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-eq.test: mind rendben');
