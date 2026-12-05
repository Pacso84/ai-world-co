// 🎬 Videóvágó — a hangsáv kinyerése 16 kHz-es monó mintákká (2026-12-04).
// A videó a látogató gépén marad: a Mediabunny a fájlt helyben olvassa (BlobSource).
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 3)
import { Input, BlobSource, ALL_FORMATS, AudioBufferSink } from './lib/mediabunny.min.mjs';

export const MINTA_HZ = 16000;   // a Whisper ezt várja

/** @returns {Promise<{ pcm: Float32Array, sampleRate: number, hosszS: number }>} */
export async function hangKinyer(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const hosszS = await input.computeDuration();
  const sav = await input.getPrimaryAudioTrack();
  if (!sav || !(hosszS > 0)) return { pcm: new Float32Array(0), sampleRate: MINTA_HZ, hosszS: hosszS || 0 };
  // Monóra és 16 kHz-re a böngésző saját átmintavételezője kever (OfflineAudioContext).
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(hosszS * MINTA_HZ)), MINTA_HZ);
  const sink = new AudioBufferSink(sav);
  for await (const { buffer, timestamp } of sink.buffers()) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    if (timestamp >= 0) src.start(timestamp);
    else src.start(0, -timestamp);   // a negatív kezdőidejű első darab elejét levágjuk
  }
  const kesz = await ctx.startRendering();
  return { pcm: kesz.getChannelData(0), sampleRate: MINTA_HZ, hosszS };
}
