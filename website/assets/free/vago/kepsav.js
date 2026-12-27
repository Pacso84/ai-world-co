// 🎬 Szerkesztőablak — a kész videó képsávja, ami a kódoló kiesése után onnan folytatódik, ahol tartott (2026-12-27).
// MIÉRT VAN: ha a rendszer elvette a videókódolót (háttérbe tett lap, másik alkalmazás), a több perces készítés 0%-ról indult újra, vagy a
// sorban álló kockák szó nélkül kimaradtak (mérve: 81 helyett 79). A kódoló itt egy eldobható szakaszban dolgozik; a kész csomagok
// kulcskockánként (~2 mp) kerülnek a végleges fájlba, így kieséskor csak az utolsó, félbemaradt szakasz készül újra.
import { Output, Mp4OutputFormat, NullTarget, CanvasSource } from './lib/mediabunny.min.mjs';

const egyezik = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const bajtok = (d) => (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer, d.byteOffset, d.byteLength) : new Uint8Array(d));

/**
 * @param {object} o
 * @param {import('./lib/mediabunny.min.mjs').EncodedVideoPacketSource} o.cel  a végleges fájl képsávja
 * @param {OffscreenCanvas|HTMLCanvasElement} o.vaszon  erre rajzol a hívó
 * @param {{t:number}[]} o.racs  a kész videó kockáinak ideje
 * @param {object} o.beall  a CanvasSource beállításai
 * @param {(csomag:object, meta?:object) => void} o.csomagra  minden csomagra, kiírás előtt (a leírást átírhatja)
 */
export function kepsavLetrehoz({ cel, vaszon, racs, fps, beall, csomagra }) {
  let szakasz = null, varo = [], kiadva = 0;   // varo: az utolsó kulcskocka óta kész csomagok; kiadva: a fájlba írt kockák
  let hiba = null, irasHiba = null, elsoMeta = null, leiras = null, kihagyott = -1, indult = false;
  const irasok = [];

  function kiad() {
    for (const p of varo) {
      irasok.push(Promise.resolve(cel.add(p, elsoMeta || undefined)).catch((e) => { irasHiba = irasHiba || e; }));
      elsoMeta = null;
    }
    kiadva += varo.length;
    varo = [];
  }
  function csomag(ez, p, meta) {
    if (ez !== szakasz || hiba) return;
    indult = true;
    csomagra(p, meta);
    const d = meta && meta.decoderConfig && meta.decoderConfig.description;
    if (!kiadva && !varo.length) { elsoMeta = meta; leiras = d ? bajtok(d).slice() : null; }
    // a fájlban egyetlen leírás van: más beállítású kódoló csomagjai nem volnának lejátszhatók
    else if (d && leiras && !egyezik(bajtok(d), leiras)) { hiba = new Error('NINCS_FOLYTATAS'); return; }
    const kell = racs[kiadva + varo.length];
    if (kihagyott !== kiadva && (!kell || Math.abs(p.timestamp - kell.t) > 0.5 / fps)) { kihagyott = kiadva; hiba = new Error('KOCKA_KIMARADT'); return; }   // ugyanott másodszor már elfogadjuk
    if (p.type === 'key') kiad();
    varo.push(p);
  }
  async function nyit() {
    const ez = szakasz = {};
    ez.forras = new CanvasSource(vaszon, { ...beall, onEncodedPacket: (p, meta) => csomag(ez, p, meta) });
    ez.ki = new Output({ format: new Mp4OutputFormat({ fastStart: false }), target: new NullTarget() });
    ez.ki.addVideoTrack(ez.forras, { frameRate: fps });
    await ez.ki.start();
  }
  function ellenoriz() { if (hiba || irasHiba) throw hiba || irasHiba; }
  function megall() {
    const ez = szakasz;
    szakasz = null;
    if (ez && ez.ki) ez.ki.cancel().catch(() => { /* már leállt */ });
  }

  return {
    async add(t, tartam) {
      if (!szakasz) await nyit();
      const ez = szakasz;
      await ez.forras.add(t, tartam);
      ellenoriz();
    },
    /** Minden kocka megvolt: az utolsó szakasz is a fájlba. */
    async vege() {
      if (szakasz) await szakasz.ki.finalize();
      ellenoriz();
      if (kihagyott !== kiadva && kiadva + varo.length !== racs.length) { kihagyott = kiadva; throw new Error('KOCKA_KIMARADT'); }
      kiad();
      szakasz = null;
      await Promise.all(irasok);
      ellenoriz();
      cel.close();
    },
    /** Kiesés után: az első kocka sorszáma, amit újra kell készíteni. */
    vissza() { megall(); varo = []; hiba = null; return kiadva; },
    megall,
    /** Adott-e már csomagot a kódoló; ha soha, akkor ezt a videót nem tudja, nem kiesett. */
    indult: () => indult
  };
}
