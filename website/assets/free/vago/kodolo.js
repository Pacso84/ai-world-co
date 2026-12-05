// 🎬 Videóvágó — a kész MP4 elkészítése a látogató gépén (2026-12-04).
// A megtartott szakaszokat összefűzi, képkockánként rárajzolja a feliratot, és újrakódolja
// (H.264 + AAC). A forgatás-metaadatot a CanvasSink alkalmazza → a kimenet „egyenes” kockákból áll.
import {
  Input, BlobSource, ALL_FORMATS, CanvasSink, AudioBufferSink,
  Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource,
  QUALITY_HIGH, QUALITY_MEDIUM, canEncodeAudio
} from './lib/mediabunny.min.mjs';
import { feliratRajzol, aktivSor } from './felirat-rajz.js';

export const MAX_OLDAL = 1920;   // a hosszabbik oldal felső határa (1080p)
export const MI_MEGJEGYZES = 'Captions generated with AI · aiworldhq.com';

function parosra(n) { return Math.max(2, Math.round(n / 2) * 2); }   // a H.264 páros méretet kér

// Egy AudioBuffer [a, b) másodperc közé eső része (a buffer saját idejében).
function hangSzelet(buf, kezdS, a, b) {
  const sr = buf.sampleRate;
  const i0 = Math.max(0, Math.round((a - kezdS) * sr));
  const i1 = Math.min(buf.length, Math.round((b - kezdS) * sr));
  if (i1 <= i0) return null;
  const ki = new AudioBuffer({ length: i1 - i0, numberOfChannels: buf.numberOfChannels, sampleRate: sr });
  for (let c = 0; c < buf.numberOfChannels; c++) ki.copyToChannel(buf.getChannelData(c).subarray(i0, i1), c);
  return ki;
}

/**
 * @param {File} file
 * @param {{start:number,end:number}[]} megt  a megtartott szakaszok (eredeti idő)
 * @param {{start:number,end:number,szavak:any[]}[]} sorok  feliratsorok a VÁGOTT idővonalon ([] = nincs felirat)
 * @param {'klasszikus'|'doboz'|'nagy'} stilus
 * @param {(arany:number)=>void} onHalad
 * @returns {Promise<Blob>} video/mp4
 */
export async function renderel(file, megt, sorok, stilus, onHalad) {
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
  output.setMetadataTags({ comment: MI_MEGJEGYZES });
  await output.start();

  const osszHossz = megt.reduce(function (s, d) { return s + (d.end - d.start); }, 0) || 1;
  const kepek = new CanvasSink(vSav, { width: w, height: h, fit: 'contain', poolSize: 2 });

  async function kepSzal() {
    let eltolas = 0, utolso = -1;
    for (const d of megt) {
      for await (const k of kepek.canvases(d.start, d.end)) {
        let t = eltolas + Math.max(0, k.timestamp - d.start);
        if (t <= utolso) t = utolso + 1e-4;          // szigorúan növekvő időbélyeg
        const tartam = Math.max(1 / 240, Math.min(k.duration, d.end - k.timestamp));
        ctx.drawImage(k.canvas, 0, 0, w, h);
        if (sorok.length) feliratRajzol(ctx, aktivSor(sorok, t), t, stilus, w, h);
        await vForras.add(t, tartam);
        utolso = t;
        onHalad(Math.min(0.999, (t + tartam) / osszHossz));
      }
      eltolas += d.end - d.start;
    }
    vForras.close();
  }

  async function hangSzal() {
    if (!aForras) return;
    const sink = new AudioBufferSink(aSav);
    for (const d of megt) {
      // pontosan [start, end) — így a hang hossza = a kép hossza, a vágások után is szinkronban
      for await (const b of sink.buffers(d.start, d.end)) {
        const szelet = hangSzelet(b.buffer, b.timestamp, Math.max(d.start, b.timestamp), Math.min(d.end, b.timestamp + b.duration));
        if (szelet) await aForras.add(szelet);
      }
    }
    aForras.close();
  }

  await Promise.all([kepSzal(), hangSzal()]);
  await output.finalize();
  onHalad(1);
  return new Blob([target.buffer], { type: 'video/mp4' });
}
