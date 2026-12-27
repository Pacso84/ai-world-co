// 🎬 Videóvágó — a hangsáv kinyerése 16 kHz-es monó mintákká (2026-12-04), és a hang tisztítása (2026-12-07).
// A videó a látogató gépén marad: a Mediabunny a fájlt helyben olvassa (BlobSource).
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 3)
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import { hossz, hangSav, hangAlak, hangDarabok } from './olvaso.js';
import {
  osszefuz, TISZTITO_HZ, TISZTITO_KESES, TISZTITO_VARAKOZAS_MS, tisztitasHossz, tisztitasKesesLevag, tisztitasLepesek, tisztitasFutatas
} from './mag.js';

export const MINTA_HZ = 16000;   // a Whisper ezt várja

/**
 * @param {File} file
 * @param {{teljes?: boolean}} [opciok]  teljes: a zajszűrőnek még egy 48 kHz-es monó másolat is kell (`teljes` mező)
 * @returns {Promise<{ pcm: Float32Array, sampleRate: number, hosszS: number, teljes?: Float32Array, olvashatatlan?: boolean, serult?: {start:number,end:number}[], elo?: { csatornak: Float32Array[], sampleRate: number } }>}
 *   üres pcm = nincs használható hang; olvashatatlan: van hangsáv, de nem tudjuk beolvasni;
 *   serult: a hang olvashatatlan részei (zajszűrésnél a kódoló már nem olvassa az eredeti hangot, ezért itt derül ki)
 *   elo: a 48 kHz-es hang az előnézetnek, ha a <video> elem ezt a hangot nem tudja lejátszani (hang-potlo.js)
 */
export async function hangKinyer(file, opciok) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const hosszS = await hossz(input), { sav, olvashatatlan, potolt } = await hangSav(input);
  const nincs = (o) => ({ pcm: new Float32Array(0), sampleRate: MINTA_HZ, hosszS: hosszS || 0, olvashatatlan: o });
  if (!sav || !(hosszS > 0)) return nincs(olvashatatlan);
  // 12-05: a dekódolt darabokat EGY sávba fűzzük (core/videovago-mag.js osszefuz), és a böngésző
  // átmintavételezője egyetlen forrásból kever monóra / 16 kHz-re — darabonként külön forrással
  // egy 53 s-os videónál 6,6 s volt, így ~25 ms.
  const { sr, csat: cs } = await hangAlak(sav);
  const cel = osszefuz([], sr, cs, hosszS);
  const serult = [];
  let van = false;
  for await (const { buffer, timestamp } of hangDarabok(sav, 0, hosszS, { serult: (start, end) => serult.push({ start, end }) })) {
    van = true;
    const csatornak = [];
    for (let c = 0; c < Math.min(cs, buffer.numberOfChannels); c++) csatornak.push(buffer.getChannelData(c));
    osszefuz([{ timestamp, csatornak }], sr, cs, hosszS, cel);
  }
  if (!van) return nincs(true);
  const egesz = new AudioBuffer({ length: cel[0].length, numberOfChannels: cs, sampleRate: sr });
  for (let c = 0; c < cs; c++) egesz.copyToChannel(cel[c], c);
  const ki = { pcm: await monoRender(egesz, MINTA_HZ, hosszS), sampleRate: MINTA_HZ, hosszS, serult };
  if (potolt) {   // 12-27: e nélkül az előnézet néma volna, pedig a kész videónak van hangja
    try { const b = await render(egesz, TISZTITO_HZ, hosszS, Math.min(2, cs)); ki.elo = { csatornak: Array.from({ length: Math.min(2, cs) }, (_, c) => b.getChannelData(c)), sampleRate: TISZTITO_HZ }; }
    catch (e) { console.warn('[vago] előnézeti hang:', e); /* nincs rá memória: a kész fájl így is jó */ }
  }
  // 12-07: a zajszűrő bemenete a TELJES minőségű (48 kHz) hang — a 16 kHz-es Whisper-hangot nem szabad kimenetnek használni
  if (opciok && opciok.teljes) {
    try { ki.teljes = await monoRender(egesz, TISZTITO_HZ, hosszS); }
    catch (e) { console.warn('[vago] tisztítás:', e); /* nincs memória / nem támogatott: a vágás megy tovább, a hívó figyelmeztet */ }
  }
  return ki;
}

// Az AudioBuffer a megadott csatornaszámra keverve és mintavételre átmintavételezve (a böngésző végzi).
async function render(egesz, hz, hosszS, csat) {
  const ctx = new OfflineAudioContext(csat, Math.max(1, Math.ceil(hosszS * hz)), hz);
  const src = ctx.createBufferSource();
  src.buffer = egesz;
  src.connect(ctx.destination);   // a csatornákat a böngésző keveri össze
  src.start(0);
  return ctx.startRendering();
}
async function monoRender(egesz, hz, hosszS) { return (await render(egesz, hz, hosszS, 1)).getChannelData(0); }

// ===================================================================
// 🎧 HANG TISZTÍTÁSA (GTCRN, @sapphi-red/web-noise-suppressor 0.4.2) — 2026-12-07
// ===================================================================
// A fájlok a gitben: lib/gtcrn/ (workletProcessor.js + gtcrn.wasm, változatlanul; core/videovago-lib.js). A mérések és
// a csapdák: .superpowers/sdd/2026-12-06-zajszuro/task-1-report.md. A tiszta logika (néma-kimenet ellenőrzés, újrapróba,
// késés-levágás, haladás-lépések) a core/videovago-mag.js-ben van, Node-teszttel.
//
// DÖNTÉSEK (Task 3):
//  • KÉSÉS-KOMPENZÁCIÓ: a bemenet végére csendes farok (≥ a késés + 50 ms), a kimenet elejéről a késés (1536 minta) elvetve,
//    az eredeti hosszra vágva → a tisztított hang időben PONTOSAN egyezik az eredetivel (a vágás-idővonal változatlan).
//  • HALADÁS: ctx.suspend() 2 s-onként (Task 1 mérte: offline kontextusban működik) → „Hang tisztítása… N%”.
//  • MEGSZAKÍTÁS: az OfflineAudioContext-nek nincs leállító API-ja, a renderelést szeletelni pedig nem érdemes (a modell
//    belső állapota elveszne a határokon). Ezért a megszakítás azonnal elengedi a hívót (reject), a renderelés pedig a következő
//    haladás-szünetnél (≤ 2 s hang ≈ 0,15 s munka) megáll: ott NEM hívjuk a resume()-ot. Haladás-szünet nélküli
//    böngészőben (suspend hiba) a háttérben lefut, az eredmény eldobódik.
//  • A NEM 48 kHz-es bemenetet nem fogadja (a worklet csak 16/48 kHz-et ismer) → hibaként kezeli (az eredeti hang marad).
const WORKLET_URL = new URL('./lib/gtcrn/workletProcessor.js', import.meta.url).href;
const WASM_URL = new URL('./lib/gtcrn/gtcrn.wasm', import.meta.url).href;
const PROCESSZOR = '@sapphi-red/web-noise-suppressor/gtcrn';   // a worklet ezen a néven regisztrálja magát (teszt őrzi)
const HALAD_LEPES_S = 2;

let wasmEloleges = null;   // a .wasm egyszer töltődik (újrapróbánál/második videónál a böngésző-gyorsítótár úgyis megvan)
function wasmBetolt() {
  if (!wasmEloleges) {
    wasmEloleges = fetch(WASM_URL).then(function (v) {
      if (!v.ok) throw new Error('gtcrn.wasm: ' + v.status);
      return v.arrayBuffer();
    });
    wasmEloleges.catch(function () { wasmEloleges = null; });   // hibánál a következő próba újra kérje
  }
  return wasmEloleges;
}

function megszakitva() { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; return e; }

// Várakozás, ami megszakításra azonnal véget ér.
function varakozas(ms, jel) {
  return new Promise(function (ok, bukik) {
    if (jel && jel.aborted) { bukik(megszakitva()); return; }
    const ido = setTimeout(function () { if (jel) jel.removeEventListener('abort', le); ok(); }, ms);
    const le = function () { clearTimeout(ido); bukik(megszakitva()); };
    if (jel) jel.addEventListener('abort', le, { once: true });
  });
}

// EGY renderelési próba: friss kontextus, a node létrehozása után `varMs` várakozás (a WASM ezalatt példányosodik).
async function egyProba(pcm, wasm, varMs, jel, onHalad) {
  const hossz = tisztitasHossz(pcm.length, TISZTITO_HZ);
  const ctx = new OfflineAudioContext(1, hossz, TISZTITO_HZ);
  await ctx.audioWorklet.addModule(WORKLET_URL);
  const puffer = new AudioBuffer({ length: hossz, numberOfChannels: 1, sampleRate: TISZTITO_HZ });
  puffer.copyToChannel(pcm, 0);   // az AudioBuffer nullákkal indul → a vége (a késés + 50 ms) magától csend
  const forras = ctx.createBufferSource();
  forras.buffer = puffer;
  const node = new AudioWorkletNode(ctx, PROCESSZOR, { processorOptions: { maxChannels: 1, wasmBinary: wasm.slice(0) } });
  forras.connect(node);
  node.connect(ctx.destination);
  forras.start(0);
  try {
    await varakozas(varMs, jel);
    const kimenet = await new Promise(function (ok, bukik) {
      const leall = function () { bukik(megszakitva()); };
      if (jel) jel.addEventListener('abort', leall, { once: true });
      try {
        tisztitasLepesek(hossz, TISZTITO_HZ, HALAD_LEPES_S).forEach(function (t) {
          ctx.suspend(t).then(function () {
            if (jel && jel.aborted) { bukik(megszakitva()); return; }   // NEM folytatjuk: a renderelés itt megáll
            if (onHalad) onHalad(Math.min(1, t * TISZTITO_HZ / hossz));
            return ctx.resume();
          }).catch(function () { /* a haladás csak jelzés — a renderelés enélkül is lefut */ });
        });
      } catch (e) { /* suspend nem elérhető: nincs részletes haladás */ }
      ctx.startRendering().then(function (k) { ok(k.getChannelData(0)); }, bukik);
    });
    return tisztitasKesesLevag(kimenet, pcm.length, TISZTITO_KESES);
  } finally {
    try { node.port.postMessage('destroy'); } catch (e) { /* nem kritikus */ }
  }
}

/**
 * Háttérzaj-szűrés (GTCRN) a TELJES hangon. Nem dob hibát a hibás működésre: az eredeti hangot adja vissza ok:false-szal
 * (a hívó figyelmeztető állapotsort mutat). Csak a megszakítás (AbortError) megy tovább kivételként.
 * @param {Float32Array} pcm  monó, KÖTELEZŐEN TISZTITO_HZ (48 kHz)
 * @param {number} sampleRate
 * @param {AbortSignal} [jel]
 * @param {(arany:number)=>void} [onHalad]  0–1
 * @returns {Promise<{ok:boolean, pcm:Float32Array, miert?:string}>}
 */
export async function tisztit(pcm, sampleRate, jel, onHalad) {
  if (sampleRate !== TISZTITO_HZ || !pcm || !pcm.length) {
    console.warn('[vago] tisztítás: nem 48 kHz-es vagy üres bemenet', sampleRate);
    return { ok: false, pcm: pcm, miert: 'hiba' };
  }
  let wasm;
  try { wasm = await wasmBetolt(); }
  catch (e) { console.warn('[vago] tisztítás:', e); return { ok: false, pcm: pcm, miert: 'hiba' }; }
  const r = await tisztitasFutatas(pcm, TISZTITO_VARAKOZAS_MS, function (varMs) { return egyProba(pcm, wasm, varMs, jel, onHalad); }, jel);
  if (r.ok && onHalad) onHalad(1);
  return r;
}
