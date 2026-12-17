// 🎬 Videóvágó — a kész MP4 elkészítése a látogató gépén (2026-12-04).
// A megtartott szakaszokat összefűzi, képkockánként rárajzolja a feliratot, és újrakódolja
// (H.264 + AAC). A forgatás-metaadatot a CanvasSink alkalmazza → a kimenet „egyenes” kockákból áll.
import {
  Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink,
  Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource,
  QUALITY_HIGH, QUALITY_MEDIUM, canEncodeAudio
} from './lib/mediabunny.min.mjs';
import { feliratRajzol, aktivSor } from './felirat-rajz.js';
import { hangIllesztes, hangVeg, pcmSzelet } from './mag.js';

export const MAX_OLDAL = 1920;   // a hosszabbik oldal felső határa (1080p)
export const MI_MEGJEGYZES = 'Captions generated with AI · aiworldhq.com';

function parosra(n) { return Math.max(2, Math.round(n / 2) * 2); }   // a H.264 páros méretet kér

// Egy AudioBuffer [i0, i1) mintatartománya (a buffer saját mintáiban).
function hangSzelet(buf, i0, i1) {
  const ki = new AudioBuffer({ length: i1 - i0, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
  for (let c = 0; c < buf.numberOfChannels; c++) ki.copyToChannel(buf.getChannelData(c).subarray(i0, i1), c);
  return ki;
}

// n minta csend (nullák) — a hang késői kezdetének / hézagainak pótlására.
function csendPuffer(n, csatorna, sr) {
  return new AudioBuffer({ length: n, numberOfChannels: csatorna, sampleRate: sr });
}

/**
 * @param {File} file
 * @param {{start:number,end:number}[]} megt  a megtartott szakaszok (eredeti idő)
 * @param {{start:number,end:number,szavak:any[]}[]} sorok  feliratsorok a VÁGOTT idővonalon ([] = nincs felirat)
 * @param {'klasszikus'|'doboz'|'nagy'} stilus
 * @param {(arany:number)=>void} onHalad
 * @param {AbortSignal} [jel]  megszakítás (12-06, záró átnézés I5): új javítás / új fájl esetén a futó,
 *   már elavult renderelés leáll — képkockánként figyeljük, és az Output is leáll (nem nő tovább a puffer)
 * @param {{pcm: Float32Array, sampleRate: number}|null} [tisztaHang]  12-07 (zajszűrő): a TISZTÍTOTT hang (monó, az
 *   eredeti idővonalon, 0-tól). Ha megvan, a kimeneti hangsáv ebből készül (az eredeti sáv helyett); a vágás-idővonalat
 *   nem érinti, mert a tisztított hang időben pontosan egyezik az eredetivel (hang.js tisztit). null = az eredeti hang.
 * @param {{hely?: 'lent'|'kozep'|'fent', eq?: number[]|null}} [extra]  12-17 (szerkesztőablak): `hely` = a felirat
 *   helye (nélküle a régi kinézet); `eq` a hang hangszínszabályzója — a Task 3-ban él, itt még nincs használva.
 * @returns {Promise<Blob>} video/mp4
 */
export async function renderel(file, megt, sorok, stilus, onHalad, jel, tisztaHang, extra = {}) {
  const megszakitva = () => { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; return e; };
  if (jel && jel.aborted) throw megszakitva();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const vSav = await input.getPrimaryVideoTrack();
  if (!vSav) throw new Error('NINCS_VIDEO');
  const aSav = await input.getPrimaryAudioTrack();

  const dw = await vSav.getDisplayWidth(), dh = await vSav.getDisplayHeight();
  const arany = Math.min(1, MAX_OLDAL / Math.max(dw, dh));
  const w = parosra(dw * arany), h = parosra(dh * arany);
  let fps = 30;
  try { const st = await vSav.computePacketStats(120); if (st.averagePacketRate > 0) fps = Math.min(60, Math.round(st.averagePacketRate)); } catch (e) { /* marad 30 */ }

  const vaszon = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = vaszon.getContext('2d');
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const vForras = new CanvasSource(vaszon, { codec: 'avc', bitrate: QUALITY_HIGH });
  output.addVideoTrack(vForras, { frameRate: fps });
  let aForras = null;
  if (aSav) {
    const kodek = (await canEncodeAudio('aac')) ? 'aac' : ((await canEncodeAudio('opus')) ? 'opus' : null);
    if (kodek) { aForras = new AudioBufferSource({ codec: kodek, bitrate: QUALITY_MEDIUM }); output.addAudioTrack(aForras); }
  }
  // 12-06 (M3): az „MI-felirat” megjegyzés csak akkor kerül a fájlba, ha tényleg van felirat
  if (sorok.length) output.setMetadataTags({ comment: MI_MEGJEGYZES });
  await output.start();
  // megszakításkor az Output azonnal leáll: a függő add()-ok felszabadulnak, a puffer eldobódik
  const leall = () => { output.cancel().catch(function () { /* már leállt */ }); };
  if (jel) jel.addEventListener('abort', leall, { once: true });

  const osszHossz = megt.reduce(function (s, d) { return s + (d.end - d.start); }, 0) || 1;
  const kepek = new CanvasSink(vSav, { width: w, height: h, fit: 'contain', poolSize: 2 });

  async function kepSzal() {
    let eltolas = 0, utolso = -1;
    for (const d of megt) {
      for await (const k of kepek.canvases(d.start, d.end)) {
        if (jel && jel.aborted) throw megszakitva();   // a for-await kilépése a dekódolót is lezárja
        let t = eltolas + Math.max(0, k.timestamp - d.start);
        if (t <= utolso) t = utolso + 1e-4;          // szigorúan növekvő időbélyeg
        const tartam = Math.max(1 / 240, Math.min(k.duration, d.end - k.timestamp));
        ctx.drawImage(k.canvas, 0, 0, w, h);
        if (sorok.length) feliratRajzol(ctx, aktivSor(sorok, t), t, stilus, w, h, extra.hely);
        await vForras.add(t, tartam);
        utolso = t;
        onHalad(Math.min(0.999, (t + tartam) / osszHossz));
      }
      eltolas += d.end - d.start;
    }
    vForras.close();
  }

  // A tisztított hang: a megtartott szakaszok mintái közvetlenül a tisztított PCM-ből (1 s-os darabokban).
  async function tisztaHangSzal() {
    const sr = tisztaHang.sampleRate, pcm = tisztaHang.pcm;
    let kum = 0;
    for (const d of megt) {
      const n = Math.round((kum + d.end - d.start) * sr) - Math.round(kum * sr);   // ugyanaz a kumulatív kerekítés, mint lent
      kum += d.end - d.start;
      const S = Math.round(d.start * sr);
      for (let i = S; i < S + n; i += sr) {
        if (jel && jel.aborted) throw megszakitva();
        const j = Math.min(S + n, i + sr);
        const buf = new AudioBuffer({ length: j - i, numberOfChannels: 1, sampleRate: sr });
        buf.copyToChannel(pcmSzelet(pcm, i, j), 0);
        await aForras.add(buf);
      }
    }
    aForras.close();
  }

  async function hangSzal() {
    if (!aForras) return;
    if (tisztaHang && tisztaHang.pcm && tisztaHang.pcm.length) return tisztaHangSzal();
    const sink = new AudioBufferSink(aSav);
    const sr = await aSav.getSampleRate(), csat = await aSav.getNumberOfChannels();
    let kum = 0;   // a kimenet eddigi hossza (s) — a mintaszám kumulatívan kerekítve, hogy ne halmozódjon a hiba
    for (const d of megt) {
      // 12-05 (átnézés): a hang az IDŐBÉLYEG szerint kerül a kimenetbe (hangIllesztes, tiszta, Node-teszttel):
      // a hangsáv késői kezdete / egy hézag csenddel pótolódik, a túllógó rész levágódik, így minden szakasz
      // hangja pontosan a kép hosszával egyezik, és a vágások után sem csúszik el semmi.
      const n = Math.round((kum + d.end - d.start) * sr) - Math.round(kum * sr);
      kum += d.end - d.start;
      const S = Math.round(d.start * sr), E = S + n;
      let kurzor = S;
      for await (const b of sink.buffers(d.start, d.end)) {
        if (jel && jel.aborted) throw megszakitva();
        const p = hangIllesztes(kurzor, Math.round(b.timestamp * sr), b.buffer.length, S, E);
        if (p.nulla > 0) await aForras.add(csendPuffer(p.nulla, csat, sr));
        if (p.ig > p.tol) await aForras.add(hangSzelet(b.buffer, p.tol, p.ig));
        kurzor = p.kurzor;
      }
      const hiany = hangVeg(kurzor, E);
      if (hiany > 0) await aForras.add(csendPuffer(hiany, csat, sr));
    }
    aForras.close();
  }

  try {
    await Promise.all([kepSzal(), hangSzal()]);
    if (jel && jel.aborted) throw megszakitva();
    await output.finalize();
  } catch (e) {
    leall();
    throw (jel && jel.aborted) ? megszakitva() : e;
  } finally {
    if (jel) jel.removeEventListener('abort', leall);
  }
  onHalad(1);
  return new Blob([target.buffer], { type: 'video/mp4' });
}
