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
  assert.ok(/import \{ eqAlkalmaz \} from '\.\/eq\.js'/.test(KOD), 'az eqAlkalmaz be van importálva');
  assert.equal(KOD.split('eqAlkalmaz(').length - 1, 1, 'az EQ egyetlen helyen hívódik');
  assert.ok(!KOD.includes('eqRender('), 'a kódoló nem hív közvetlenül eqRender-t (a hibakezelő eqAlkalmaz-on át megy)');
  const hangLezar = KOD.slice(KOD.indexOf('async function hangLezar()'), KOD.indexOf('async function tisztaHangSzal()'));
  assert.ok(hangLezar.includes('await eqAlkalmaz('), 'az EQ a közös hangLezar()-ban fut');
  assert.ok(hangLezar.includes('extra.eqHiba'), 'a hibát a felületnek jelzi');
  assert.ok(EQ.includes('await eqRender(egy, dbk)'), 'az eqRender az eqAlkalmaz-ban, try/catch-csel fut');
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
  assert.ok(/async function hangTovabb\(buf\) \{\s*if \(!buf\) return;\s*if \(!eqDb\) \{ await aForras\.add\(buf\); return; \}/.test(KOD), 'EQ nélkül azonnali add');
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
    constructor(...arg) { this.arg = arg; this.nev = nev; this.state = 'suspended'; this.currentTime = 0; this.destination = { nev: 'cel' }; naplo.kontextusok.push(this); }
    createBiquadFilter() {
      if (naplo.szuroHiba) throw new Error('szűrő');
      const f = { type: null, frequency: hamisParam(0), gain: hamisParam(0), Q: hamisParam(1), kotesek: [], connect(x) { f.kotesek.push(x); }, disconnect() { f.kotesek = []; } };
      naplo.szurok.push(f); return f;
    }
    createMediaElementSource(m) {
      if (naplo.forrasHiba || m.forrasVan) { const e = new Error('InvalidStateError'); e.name = 'InvalidStateError'; throw e; }
      m.forrasVan = true; naplo.elemek.push(m); const s = { kotesek: [], connect(x) { s.kotesek.push(x); }, disconnect() { s.kotesek = []; } }; naplo.forrasok.push(s); return s; }
    createBufferSource() { const s = { buffer: null, kotesek: [], connect(x) { s.kotesek.push(x); }, disconnect() { s.kotesek = []; }, start(m, tol) { s.inditva = true; s.tol = tol; }, stop() { s.inditva = false; } }; naplo.bufferForrasok.push(s); return s; }
    createGain() { const g = { gain: hamisParam(1), kotesek: [], connect(x) { g.kotesek.push(x); }, disconnect() { g.kotesek = []; } }; naplo.nemitok.push(g); return g; }
    resume() {   // naplo.all: gesztuson kívül / iPhone-on a kérés ellenére sem indul el
      if (naplo.all) return new Promise(() => {});
      this.state = 'running'; if (this.onstatechange) this.onstatechange(); return Promise.resolve();
    }
    suspend() { this.altatva = (this.altatva || 0) + 1; return new Promise(ok => { this.elalszik = () => { this.state = 'suspended'; if (this.onstatechange) this.onstatechange(); ok(); }; if (!naplo.lassuAltatas) this.elalszik(); }); }
    async close() { this.state = 'closed'; }
    async startRendering() { if (naplo.renderHiba) throw new Error('render'); return { kiment: true, arg: this.arg }; }
  };
}
/** A szándékos hiba figyelmeztetése ne szemetelje a kimenetet, de jöjjön meg. */
async function csendben(fn) {
  const eredeti = console.warn; let db = 0; console.warn = () => { db++; };
  try { await fn(); } finally { console.warn = eredeti; }
  assert.equal(db, 1, 'egy figyelmeztetés a konzolon');
}
function hamisMedia() {
  const figyelok = {};
  return { paused: true, seeking: false, currentTime: 0, addEventListener(n, f) { figyelok[n] = f; }, removeEventListener(n) { delete figyelok[n]; }, jatsz() { if (figyelok.play) figyelok.play(); }, figyelok };
}
async function kornyezet(fn) {
  const naplo = { kontextusok: [], szurok: [], elemek: [], forrasok: [], bufferForrasok: [], nemitok: [] };
  const regi = { AudioContext: globalThis.AudioContext, OfflineAudioContext: globalThis.OfflineAudioContext };
  globalThis.AudioContext = hamisCtx('elo', naplo);
  globalThis.OfflineAudioContext = hamisCtx('offline', naplo);
  globalThis.requestAnimationFrame ??= () => 0; globalThis.cancelAnimationFrame ??= () => {};   // Node-ban nincs
  try { await fn(naplo, await eqBetolt()); }
  finally { globalThis.AudioContext = regi.AudioContext; globalThis.OfflineAudioContext = regi.OfflineAudioContext; }
}

t('▶️ eqElo: se a beállítás, se a lejátszás nem épít láncot, csak a gesztus(); 5 szűrővel', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia();
    const e = eqElo(m);
    e.beallit([4, 2, 0, -1, -2]); e.csere({ pcm: new Float32Array(9), sampleRate: 1000 }); m.jatsz(); e.megkerul(true); e.megkerul(false); e.csere(null);
    assert.equal(naplo.kontextusok.length, 0, 'gesztus nélkül nincs AudioContext, az elem hangja érintetlen');
    e.gesztus();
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

t('⏯️ eqElo: az elem hangját csak FUTÓ kontextus veszi át; amíg áll, az elem érintetlen, a következő gesztus újra próbálja', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia();
    const e = eqElo(m);
    naplo.all = true; e.beallit([1, 0, 0, 0, 0]); e.gesztus(); m.jatsz(); await Promise.resolve();
    assert.equal(naplo.kontextusok.length, 1); assert.equal(naplo.elemek.length, 0, 'álló kontextus: nincs átirányítás');
    naplo.all = false; e.gesztus();
    assert.equal(naplo.kontextusok.length, 1, 'ugyanaz a kontextus'); assert.equal(naplo.elemek.length, 1);
    assert.equal(naplo.szurok[0].gain.value, 1, 'a közben kért érték él');
    naplo.kontextusok[0].state = 'suspended'; m.jatsz();
    assert.equal(naplo.kontextusok[0].state, 'running', 'a kész láncot a lejátszás is felébreszti');
    // a rendszer magától indítja el később: az állapotváltásra vált át
    const m2 = hamisMedia(), e2 = eqElo(m2); naplo.all = true; e2.beallit([2, 0, 0, 0, 0]); e2.gesztus();
    const c = naplo.kontextusok[1]; c.state = 'running'; c.onstatechange(); assert.equal(m2.forrasVan, true);
    // bezárva, mielőtt elindult volna: az elem érintetlen, a kontextus eldobva
    const m3 = hamisMedia(), e3 = eqElo(m3); e3.beallit([2, 0, 0, 0, 0]); e3.gesztus(); e3.bezar();
    assert.deepEqual([naplo.kontextusok[2].state, m3.forrasVan, m3.figyelok.play], ['closed', undefined, undefined]);
  });
});

t('↔️ eqElo: megkerul(true) a forrást a kimenetre köti, megkerul(false) vissza a szűrőkre; bezar lezár', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia();
    const e = eqElo(m);
    e.beallit([3, 0, 0, 0, 0]); e.gesztus();
    const ctx = naplo.kontextusok[0], src = naplo.forrasok[0];
    e.megkerul(true);
    assert.deepEqual(src.kotesek, [ctx.destination], 'megkerülve közvetlenül a kimenet');
    e.megkerul(false);
    assert.deepEqual(src.kotesek, [naplo.szurok[0]], 'vissza a szűrőkre');
    e.bezar();
    assert.notEqual(ctx.state, 'closed', 'a kontextus él: az elem hangja csak rajta át szól, zárva néma maradna');
    assert.deepEqual(src.kotesek, [ctx.destination], 'bezár után a forrás közvetlenül a kimenetre köt — az elem HALLHATÓ');
    assert.ok(naplo.szurok.every(f => f.kotesek.length === 0), 'a szűrők leválasztva');
    assert.equal(m.figyelok.play, undefined, 'a lejátszás-figyelő leszedve');
    e.beallit([1, 1, 1, 1, 1]); e.gesztus();   // bezárás után nem épül újra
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

t('♻️ eqElo: ugyanazzal az elemmel második példány NEM dob, újrahasználja a forrást; a bezár után is hallható marad', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia();
    const e1 = eqElo(m);
    e1.beallit([3, 0, 0, 0, 0]); e1.gesztus();
    const src = naplo.forrasok[0], ctx = naplo.kontextusok[0];
    e1.bezar();
    const e2 = eqElo(m);
    assert.doesNotThrow(() => { e2.beallit([0, 0, 5, 0, 0]); e2.gesztus(); }, 'a második eqElo nem dob InvalidStateError-t');
    assert.equal(naplo.kontextusok.length, 1, 'ugyanaz a kontextus');
    assert.equal(naplo.forrasok.length, 1, 'nincs második createMediaElementSource');
    assert.equal(naplo.szurok.length, 10, 'az új példány saját 5 szűrőt épít');
    assert.deepEqual(src.kotesek, [naplo.szurok[5]], 'a forrás az ÚJ lánc első szűrőjére megy');
    assert.equal(naplo.szurok[7].gain.value, 5, 'a második példány értékei élnek');
    e2.bezar();
    assert.deepEqual(src.kotesek, [ctx.destination], 'a végén is hallható');
    assert.notEqual(ctx.state, 'closed');
  });
});

t('🛟 eqElo: ha a createMediaElementSource elbukik, nem dob, az elem érintetlen marad, a beállítások üres műveletek', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    naplo.forrasHiba = true;
    const m = hamisMedia();
    const e = eqElo(m);
    await csendben(() => { e.beallit([4, 2, 0, -1, -2]); e.gesztus(); m.jatsz(); e.megkerul(true); e.beallit(null); e.megkerul(false); e.gesztus(); });
    assert.equal(naplo.forrasok.length, 0, 'nincs forrás: az elem a megszokott módon szól');
    assert.equal(naplo.kontextusok[0].state, 'closed', 'a félig kész kontextus eldobva');
    assert.doesNotThrow(() => e.bezar());
    // a hiba után a második példány sem dob, és nem is épít (nincs létrehozott forrás)
    naplo.forrasHiba = false;
    const e2 = eqElo(m);
    assert.doesNotThrow(() => e2.beallit([1, 1, 1, 1, 1]));
    // a szűrők nem épülnek fel: az elem hangjához hozzá sem nyúl
    const m3 = hamisMedia(), e3 = eqElo(m3); naplo.szuroHiba = true;
    await csendben(() => { e3.beallit([1, 0, 0, 0, 0]); e3.gesztus(); });
    assert.equal(m3.forrasVan, undefined); assert.equal(naplo.kontextusok.at(-1).state, 'closed');
  });
});

t('🪟 eqRender: OfflineAudioContext híján a webkitOfflineAudioContext-et használja; egyik sincs → hiba (az eqAlkalmaz elkapja)', async () => {
  await kornyezet(async (naplo, { eqRender }) => {
    const regiO = globalThis.OfflineAudioContext;
    globalThis.webkitOfflineAudioContext = regiO; delete globalThis.OfflineAudioContext;
    try {
      const ki = await eqRender({ length: 10, numberOfChannels: 1, sampleRate: 16000 }, [1, 0, 0, 0, 0]);
      assert.ok(ki.kiment, 'a webkit-es osztály futott');
      delete globalThis.webkitOfflineAudioContext;
      await assert.rejects(() => eqRender({ length: 10, numberOfChannels: 1, sampleRate: 16000 }, [1, 0, 0, 0, 0]), /NINCS_OFFLINE_AUDIO/);
    } finally { delete globalThis.webkitOfflineAudioContext; globalThis.OfflineAudioContext = regiO; }
  });
});

// ---------- eqAlkalmaz: az export SOSE bukik az EQ miatt ----------
class HamisPuffer {
  constructor({ length, numberOfChannels, sampleRate }) {
    HamisPuffer.db++;
    this.length = length; this.numberOfChannels = numberOfChannels; this.sampleRate = sampleRate;
    this.csat = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  }
  getChannelData(c) { return this.csat[c]; }
  copyToChannel(src, c, eltol = 0) { this.csat[c].set(src, eltol); }
}
HamisPuffer.db = 0;
const darab = (n, ertek, sr = 1000) => { const b = new HamisPuffer({ length: n, numberOfChannels: 1, sampleRate: sr }); b.csat[0].fill(ertek); return b; };

async function alkalmazKornyezet(fn) {
  const regi = globalThis.AudioBuffer;
  globalThis.AudioBuffer = HamisPuffer;
  try { await kornyezet(fn); } finally { if (regi === undefined) delete globalThis.AudioBuffer; else globalThis.AudioBuffer = regi; }
}

t('✅ eqAlkalmaz: rendben → egy szűrt puffer, ok = null; a darabok kiürülnek', async () => {
  await alkalmazKornyezet(async (naplo, { eqAlkalmaz }) => {
    const darabok = [darab(1000, 0.1), darab(500, 0.2)];
    const r = await eqAlkalmaz(darabok, [3, 0, 0, 0, 0]);
    assert.equal(r.ok, null);
    assert.equal(r.lista.length, 1);
    assert.ok(r.lista[0].kiment, 'az eqRender eredménye megy tovább');
    assert.deepEqual(naplo.kontextusok[0].arg, [1, 1500, 1000], 'az összefűzött hossz renderelődik');
    assert.equal(darabok.length, 0);
  });
});

t('💥 eqAlkalmaz: ha az eqRender elbukik → szűretlen összefűzött hang + ok = "hiba" (az export megy tovább)', async () => {
  await alkalmazKornyezet(async (naplo, { eqAlkalmaz }) => {
    naplo.renderHiba = true;
    const r = await eqAlkalmaz([darab(1000, 0.1), darab(500, 0.2)], [3, 0, 0, 0, 0]);
    assert.equal(r.ok, 'hiba');
    assert.equal(r.lista.length, 1);
    const egy = r.lista[0];
    assert.equal(egy.length, 1500, 'a teljes szűretlen hang megvan');
    assert.equal(egy.csat[0][0], Math.fround(0.1)); assert.equal(egy.csat[0][999], Math.fround(0.1)); assert.equal(egy.csat[0][1000], Math.fround(0.2), 'a darabhatár helyén, érintetlenül');
  });
});

t('🙅 eqAlkalmaz: nincs OfflineAudioContext sem webkit-es → ok = "hiba", szűretlen hang', async () => {
  await alkalmazKornyezet(async (naplo, { eqAlkalmaz }) => {
    const regiO = globalThis.OfflineAudioContext; delete globalThis.OfflineAudioContext;
    try {
      const egyetlen = darab(800, 0.3);
      const r = await eqAlkalmaz([egyetlen], [1, 0, 0, 0, 0]);
      assert.equal(r.ok, 'hiba');
      assert.equal(r.lista[0], egyetlen, 'egyetlen darabnál nincs másolás, ugyanaz a puffer megy tovább');
    } finally { globalThis.OfflineAudioContext = regiO; }
  });
});

// 12-21 (végső átnézés, M5): a régi 20 perces EQ-ág (EQ_MAX_MP = 1200, ok = 'hossz', „20 percnél hosszabb” szöveg) halott kód volt:
// a szerkesztő a MAX_HOSSZ_S-nél (180 mp, spec 6.2) hosszabb fájlt el sem fogadja. Egy korlát van, egy helyen.
t('⏳ eqAlkalmaz: nincs külön (halott) hossz-korlát — a hosszú hang is szűrve megy; az egyetlen korlát a fájlvizsgálat MAX_HOSSZ_S-e', async () => {
  await alkalmazKornyezet(async (naplo, mod) => {
    assert.equal('EQ_MAX_MP' in mod, false, 'nincs második, szétcsúszható hossz-szám');
    assert.equal(/ok: 'hossz'/.test(EQ), false, 'nincs „hossz” ok');
    const darabok = [darab(1000 * 700, 0.1), darab(1000 * 600, 0.2)];   // 1300 mp @ 1 kHz
    const r = await mod.eqAlkalmaz(darabok, [3, 0, 0, 0, 0]);
    assert.equal(r.ok, null);
    assert.equal(naplo.kontextusok.length, 1, 'renderelt');
  });
  const { MAX_HOSSZ_S, korlatEllenor } = await import('./videovago-mag.js');
  assert.equal(MAX_HOSSZ_S, 180);
  assert.equal(korlatEllenor(MAX_HOSSZ_S + 1, 1).ok, false, 'a hosszabb fájl el sem jut a kódolóig');
  const { vagoSzoveg } = await import('./videovago-szoveg.js');
  for (const ny of ['en', 'hu', 'es']) assert.equal('hibaHossz' in vagoSzoveg(ny).szerk.eszk.eq, false, ny + ': a soha meg nem jelenő szöveg törölve');
});

t('🛑 eqAlkalmaz: megszakításnál a render hibája továbbdobódik (nem nyeli el)', async () => {
  await alkalmazKornyezet(async (naplo, { eqAlkalmaz }) => {
    naplo.renderHiba = true;
    const jel = { aborted: true };
    await assert.rejects(() => eqAlkalmaz([darab(1000, 0.1)], [3, 0, 0, 0, 0], jel), /render/);
  });
});

// ---------- a zene keverője a láncban (12-24, 2. kör, Task 4) ----------
function hamisKevero(naplo) {
  return ctx => { const k = { ctx, videoBemenet: { nev: 'keverő' }, hiv: [] }; naplo.kevero = k; for (const n of ['beallit', 'indit', 'megall', 'ugras', 'lezar']) k[n] = (...x) => { if (naplo.keveroHiba === n) throw new Error(n); k.hiv.push([n, ...x]); }; return k; };
}
t('🎵 eqElo + keverő: CSAK az utolsó szűrő megy a keverőbe; a megkerülő, a néma és a tartalék ág, meg a bezárás a kimenetre köt', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia(), e = eqElo(m, null, hamisKevero(naplo)), Z = { mod: 'be' }, D = { nev: 'd' };
    e.zene(Z, D, 12); assert.equal(naplo.kontextusok.length, 0, 'gesztus nélkül csak megjegyzi'); m.paused = false; e.gesztus();
    const ctx = naplo.kontextusok[0], k = naplo.kevero, src = naplo.forrasok[0];
    assert.equal(k.ctx, ctx); assert.deepEqual(k.hiv, [['beallit', Z, D, 12]], 'a megjegyzett beállítást megkapja');
    assert.deepEqual(naplo.szurok[4].kotesek, [k.videoBemenet]); assert.deepEqual(src.kotesek, [naplo.szurok[0]]);
    e.zeneIndit(3, true); assert.deepEqual(k.hiv.at(-1), ['indit', 3, true]); e.zeneUgras(5); assert.deepEqual(k.hiv.at(-1), ['ugras', 5]);
    e.megkerul(true); assert.deepEqual(src.kotesek, [ctx.destination]); assert.equal(k.hiv.at(-1)[0], 'megall', '◫: a zene elhallgat');
    let n = k.hiv.length; e.zeneIndit(4, false); assert.equal(k.hiv.length, n, '◫ alatt nem indul'); e.megkerul(false);
    m.paused = true; e.zeneIndit(4, false); assert.equal(k.hiv.length, n, 'álló videónál nem indul'); m.paused = false;
    e.zeneAll(); assert.equal(k.hiv.at(-1)[0], 'megall'); e.zene(null, null, 0); assert.deepEqual(k.hiv.at(-1), ['beallit', null, null, 0]);
    e.bezar(); assert.deepEqual(src.kotesek, [ctx.destination]); assert.equal(k.hiv.at(-1)[0], 'lezar');
  });
});
t('🛟 eqElo + keverő: ha a keverő bármikor hibázik, a videó hangja a kimenetre kerül vissza, és jelez; ha a videó átkötése hibázik, a zene is elhallgat', async () => {
  for (const hol of ['beallit', 'indit']) await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia(), jel = [], e = eqElo(m, x => jel.push(x), hamisKevero(naplo)); m.paused = false; naplo.keveroHiba = hol;
    e.zene({ mod: 'be' }, { nev: 'd' }, 12);
    await csendben(() => { e.gesztus(); e.zeneIndit(1, false); e.zeneIndit(2, false); });
    assert.deepEqual(naplo.szurok[4].kotesek, [naplo.kontextusok[0].destination], hol); assert.equal(jel.at(-1), true, hol); assert.equal(naplo.kevero.hiv.at(-1)[0], 'lezar');
    e.zene({ mod: 'ki' }, null, 12); assert.equal(jel.at(-1), false, 'zene nélkül nincs mihez eltérni');
  });
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia(), e = eqElo(m, null, hamisKevero(naplo)); e.zene({ mod: 'be' }, { nev: 'd' }, 12); m.paused = false; e.gesztus();
    const src = naplo.forrasok[0], jo = src.connect; let egyszer = true; src.connect = x => { if (egyszer) { egyszer = false; throw new Error('kotes'); } jo(x); };
    await csendben(() => { e.megkerul(true); e.megkerul(false); }); const k = naplo.kevero;
    assert.ok(k.hiv.some(x => x[0] === 'megall'));
  });
});

// ---------- eqElo.csere: a videó saját hangja helyett a zajszűrt hang (12-20, Task 8) ----------
t('🔊 eqElo.csere: a szűrt hang a szűrőkön át szól, a videó saját hangja elnémul (de köt: különben a kép megállna); null = vissza', async () => {
  await alkalmazKornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia(), e = eqElo(m);
    e.csere({ pcm: new Float32Array(3000).fill(0.5), sampleRate: 1000 });   // EQ nélkül is
    e.beallit(null); e.gesztus();
    const src = naplo.forrasok[0];
    assert.equal(src.kotesek.length, 1); assert.equal(src.kotesek[0], naplo.nemitok[0]); assert.equal(naplo.nemitok[0].gain.value, 0);
    assert.equal(naplo.bufferForrasok.length, 0, 'álló videónál nem szól');
    m.paused = false; m.currentTime = 1.5; m.figyelok.playing();
    const b = naplo.bufferForrasok[0];
    assert.deepEqual([b.inditva, b.tol, b.kotesek[0] === naplo.szurok[0]], [true, 1.5, true]);
    e.megkerul(false); e.beallit(null); assert.equal(naplo.nemitok.length, 1, 'változás nélkül nem köt újra (lejátszás közben kattanna)');
    naplo.kontextusok[0].currentTime = 1; m.currentTime = 2.51; m.figyelok.timeupdate();
    assert.equal(naplo.bufferForrasok.length, 1, 'amíg együtt fut a képpel, nem indul újra');
    m.currentTime = 2.8; m.figyelok.timeupdate();
    assert.equal(b.inditva, false, 'elcsúszva a régi leáll'); assert.equal(naplo.bufferForrasok[1].tol, 2.8, 'és a képhez igazítva folytatja');
    e.megkerul(true);
    assert.equal(naplo.bufferForrasok[1].inditva, false); assert.deepEqual(src.kotesek, [naplo.kontextusok[0].destination], '◫: az eredeti szól');
    m.currentTime = 2.9; e.megkerul(false); assert.equal(naplo.bufferForrasok[2].inditva, true);
    m.seeking = true; m.figyelok.seeking(); assert.equal(naplo.bufferForrasok[2].inditva, false, 'ugrás közben csend');
    m.seeking = false; m.figyelok.seeked(); m.currentTime = 2.92; m.figyelok.timeupdate(); assert.equal(naplo.bufferForrasok[3].inditva, true);
    e.csere(null); assert.equal(naplo.bufferForrasok[3].inditva, false); assert.deepEqual(src.kotesek, [naplo.szurok[0]]);
    e.csere({ pcm: new Float32Array(3000), sampleRate: 1000 }); e.bezar();
    assert.ok(naplo.bufferForrasok.every(x => !x.inditva), 'bezárva nem szól tovább');
  });
});

// 🐛 12-20 (Chrome-ban mérve): ugrás után a kép még 100–300 ms-ig állt, a hang közben háromszor is elölről indult (dadogás a vágásnál)
t('🐛 eqElo.csere: ugrás után a hang megvárja, hogy a kép tényleg haladjon, és EGYSZER indul; a megakadt kép alatt sem ismétel', async () => {
  await alkalmazKornyezet(async (naplo, { eqElo }) => {
    const regi = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]; let keret = null;
    globalThis.requestAnimationFrame = f => { keret = f; return 1; }; globalThis.cancelAnimationFrame = () => { keret = null; };
    try {
      const m = hamisMedia(), e = eqElo(m), kep = () => { const f = keret; keret = null; if (f) f(); };
      e.csere({ pcm: new Float32Array(9000), sampleRate: 1000 }); e.gesztus();
      const ctx = naplo.kontextusok[0], db = () => naplo.bufferForrasok.length;
      m.paused = false; m.currentTime = 4; m.seeking = true; m.figyelok.seeking(); m.seeking = false; m.figyelok.seeked(); m.figyelok.playing();
      for (let i = 1; i <= 10; i++) { ctx.currentTime = i * 0.03; kep(); }
      assert.equal(db(), 0, 'a kép még áll');
      m.currentTime = 4.016; kep();
      assert.equal(db(), 1, 'a következő képkockánál indul, nem a 250 ms-os timeupdate-nél'); assert.equal(naplo.bufferForrasok[0].tol, 4.016);
      for (let i = 1; i <= 10; i++) { ctx.currentTime += 0.03; m.figyelok.timeupdate(); kep(); }   // a kép megakadt
      assert.equal(db(), 1, 'megakadt képnél nem ismétel'); assert.equal(naplo.bufferForrasok[0].inditva, false);
      m.currentTime = 4.03; kep(); assert.equal(db(), 2); assert.equal(keret, null, 'ha szól, nem kér több képkockát');
    } finally { [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = regi; }
  });
});

t('📞 eqElo: a megszakított (iOS: „interrupted”) hangkimenet a következő lejátszásra újraindul', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia(), e = eqElo(m); e.beallit([1, 0, 0, 0, 0]); e.gesztus();
    naplo.kontextusok[0].state = 'interrupted'; m.jatsz(); await Promise.resolve();
    assert.equal(naplo.kontextusok[0].state, 'running');
  });
});

t('🔔 a kódolóban a „hiba” jelzés és a szűretlen tartalék 1 s-os szeletekben megy, a jelzés hibája nem állítja meg az exportot', () => {
  const hl = KOD.slice(KOD.indexOf('async function szeletKi('), KOD.indexOf('async function tisztaHangSzal()'));
  assert.ok(/for \(const b of r\.lista\) await szeletKi\(b\)/.test(hl), 'a szűrt VAGY szűretlen lista is a szeletKi-n át megy');
  assert.ok(/i \+= sr\)/.test(hl) && hl.includes('jel.aborted'), '1 s-os szeletek, megszakítható');
  assert.ok(/try \{ extra\.eqHiba\(r\.ok\); \} catch/.test(hl), 'az eqHiba-hívás védett');
  assert.ok(/if \(r\.ok && typeof extra\.eqHiba === 'function'\)/.test(hl), 'az eqHiba opcionális');
});

// ---------- 12-24 (2. kör, Task 7): szünetben alszik; hiba után van újrapróba ----------
/** Kézzel léptetett időzítők: `lep()` lefuttatja az élőket. */
async function idozitokkel(fn) {
  const regi = [globalThis.setTimeout, globalThis.clearTimeout], idok = [];
  globalThis.setTimeout = f => idok.push(f); globalThis.clearTimeout = id => { if (id) idok[id - 1] = null; };
  try { await fn(() => { idok.forEach((f, i) => { idok[i] = null; if (f) f(); }); }); } finally { [globalThis.setTimeout, globalThis.clearTimeout] = regi; }
}
const megy = m => { m.paused = false; m.figyelok.play(); m.figyelok.playing(); }, allj = m => { m.paused = true; m.figyelok.pause(); };

t('🔋 eqElo: szünetben a hangkimenet elalszik (rövid megállásra nem), lejátszásra felébred — akkor is, ha az elaltatás még úton van', async () => {
  await idozitokkel(async lep => kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia(), e = eqElo(m); e.beallit([1, 0, 0, 0, 0]); megy(m); e.gesztus();
    const c = naplo.kontextusok[0]; assert.equal(c.state, 'running');
    allj(m); megy(m); lep(); assert.equal(c.altatva, undefined, 'megállás és azonnali folytatás: marad');
    allj(m); assert.equal(c.state, 'running'); lep(); assert.equal(c.state, 'suspended', 'szünetben alszik');
    megy(m); await Promise.resolve(); assert.equal(c.state, 'running', 'a lejátszás ébreszti');
    naplo.lassuAltatas = true; allj(m); lep(); assert.equal(c.state, 'running', 'az elaltatás még úton van');
    let kert = 0; const eredeti = c.resume.bind(c); c.resume = () => { kert++; return eredeti(); };
    megy(m); assert.equal(kert, 1, 'a még „running”-ot is folytatni kell: különben a videó némán menne');
    e.bezar(); lep();
  }));
});

t('🔋 eqElo: ha a lejátszást a hangkimenet ébredése KÖZBEN állítják meg, az ébredés után megint elalszik (különben szünetben futna tovább)', async () => {
  await idozitokkel(async lep => kornyezet(async (naplo, { eqElo }) => {
    const m = hamisMedia(), e = eqElo(m); e.beallit([1, 0, 0, 0, 0]); megy(m); e.gesztus();
    const c = naplo.kontextusok[0]; allj(m); lep(); assert.equal(c.state, 'suspended');
    let ebred; c.resume = () => new Promise(ok => { ebred = () => { c.state = 'running'; c.onstatechange(); ok(); }; });
    megy(m); allj(m); lep(); assert.equal(c.state, 'suspended', 'még úton van');
    ebred(); await Promise.resolve(); assert.equal(c.state, 'running'); lep(); assert.equal(c.state, 'suspended', 'álló videónál visszaalszik');
    megy(m); ebred(); lep(); assert.equal(c.state, 'running', 'lejátszás közben ébren marad');
    e.bezar(); lep();
  }));
});

t('🔁 eqElo: ha a hanglánc nem épült fel, a videó megállítása és újraindítása után a következő koppintás újra próbálja; egy koppintás egy próba', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const jelek = [], m = hamisMedia(), e = eqElo(m, x => jelek.push(x)); naplo.forrasHiba = true; e.beallit([3, 0, 0, 0, 0]);
    m.paused = false; await csendben(() => { e.gesztus(); e.gesztus(); e.gesztus(); });
    assert.equal(naplo.kontextusok.length, 1); assert.deepEqual(jelek, [true]);
    m.paused = true; e.gesztus(); e.gesztus(); assert.equal(naplo.kontextusok.length, 1, 'álló videónál is: a koppintás eseményei nem próbálják újra'); m.paused = false;
    naplo.forrasHiba = false; allj(m); assert.deepEqual(jelek, [true], 'a jelzés a sikerig marad');
    megy(m); e.gesztus();
    assert.equal(naplo.kontextusok.length, 2); assert.equal(naplo.forrasok.length, 1); assert.equal(naplo.szurok.at(-5).gain.value, 3); assert.deepEqual(jelek, [true, false]);
  });
});

t('🛟 eqElo: ha az átvett hangot nem sikerül a szűrőkre kötni, az elem nem némul el (közvetlenül szól), jelez, és a következő koppintás újra köti', async () => {
  await kornyezet(async (naplo, { eqElo }) => {
    const jelek = [], m = hamisMedia(), e = eqElo(m, x => jelek.push(x)); m.paused = false;
    globalThis.AudioBuffer = HamisPuffer;
    try {
      e.csere({ pcm: new Float32Array(9), sampleRate: 1000 });
      const C = globalThis.AudioContext.prototype, regi = C.createGain; C.createGain = () => { throw new Error('gain'); };
      await csendben(() => e.gesztus());
      const c = naplo.kontextusok[0]; assert.deepEqual(naplo.forrasok[0].kotesek, [c.destination], 'a videó a saját hangján szól'); assert.deepEqual(jelek, [true]);
      for (const x of [1, 1.25]) { m.currentTime = x; m.figyelok.timeupdate(); }
      assert.equal(naplo.bufferForrasok.filter(b => b.inditva).length, 0, 'amíg az eredeti szól, a szűrt hang nem indul mellé (kétszer szólna)');
      C.createGain = regi; e.gesztus();
      assert.equal(naplo.forrasok[0].kotesek[0], naplo.nemitok[0]); assert.deepEqual(jelek, [true, false]);
    } finally { delete globalThis.AudioBuffer; }
  });
});

t('🛟 eqElo: ha a szűrt hang indítása lejátszás KÖZBEN bukik el (eseményből vagy képkockából), nincs elkapatlan hiba: az eredeti szól, jelez, a koppintás újra próbálja', async () => {
  await alkalmazKornyezet(async (naplo, { eqElo }) => {
    const regi = [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame]; let keret = null;
    globalThis.requestAnimationFrame = f => { keret = f; return 1; }; globalThis.cancelAnimationFrame = () => { keret = null; };
    try {
      for (const honnan of ['esemény', 'képkocka']) {
        const jelek = [], m = hamisMedia(), e = eqElo(m, x => jelek.push(x));
        e.csere({ pcm: new Float32Array(9000), sampleRate: 1000 }); e.gesztus();
        const c = naplo.kontextusok.at(-1), src = naplo.forrasok.at(-1), jo = c.createBufferSource;
        m.paused = false; m.figyelok.playing(); if (honnan === 'képkocka') m.figyelok.timeupdate();
        c.createBufferSource = () => { throw new Error('puffer'); }; m.currentTime = 0.5;
        await csendben(() => (honnan === 'esemény' ? m.figyelok.timeupdate() : keret()));
        assert.deepEqual(src.kotesek, [c.destination], honnan + ': az eredeti hallható'); assert.deepEqual(jelek, [true], honnan);
        m.currentTime = 0.75; m.figyelok.timeupdate();   // nem próbálja (és nem ír) képkockánként újra
        c.createBufferSource = jo; e.gesztus(); m.currentTime = 1; m.figyelok.timeupdate();
        assert.equal(naplo.bufferForrasok.at(-1).inditva, true); assert.notEqual(src.kotesek[0], c.destination); assert.deepEqual(jelek, [true, false]);
        e.bezar();
      }
    } finally { [globalThis.requestAnimationFrame, globalThis.cancelAnimationFrame] = regi; }
  });
});

await sor;
if (hiba) { console.log(`\n❌ szerkeszto-eq.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-eq.test: mind rendben');
