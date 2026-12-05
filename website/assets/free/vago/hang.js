// 🎬 Videóvágó — a hangsáv kinyerése 16 kHz-es monó mintákká (2026-12-04).
// A videó a látogató gépén marad: a Mediabunny a fájlt helyben olvassa (BlobSource).
// Terv: docs/superpowers/plans/2026-12-04-kreator-muhely-vago.md (Task 3)
import { Input, BlobSource, ALL_FORMATS, AudioBufferSink } from './lib/mediabunny.min.mjs';
import { osszefuz } from './mag.js';

export const MINTA_HZ = 16000;   // a Whisper ezt várja

/** @returns {Promise<{ pcm: Float32Array, sampleRate: number, hosszS: number }>} */
export async function hangKinyer(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const hosszS = await input.computeDuration();
  const sav = await input.getPrimaryAudioTrack();
  if (!sav || !(hosszS > 0)) return { pcm: new Float32Array(0), sampleRate: MINTA_HZ, hosszS: hosszS || 0 };
  // 12-05: a dekódolt darabokat EGY sávba fűzzük (core/videovago-mag.js osszefuz), és a böngésző
  // átmintavételezője egyetlen forrásból kever monóra / 16 kHz-re — darabonként külön forrással
  // egy 53 s-os videónál 6,6 s volt, így ~25 ms.
  const sr = sav.sampleRate, cs = sav.numberOfChannels;
  const cel = osszefuz([], sr, cs, hosszS);
  for await (const { buffer, timestamp } of new AudioBufferSink(sav).buffers()) {
    const csatornak = [];
    for (let c = 0; c < Math.min(cs, buffer.numberOfChannels); c++) csatornak.push(buffer.getChannelData(c));
    osszefuz([{ timestamp, csatornak }], sr, cs, hosszS, cel);
  }
  const egesz = new AudioBuffer({ length: cel[0].length, numberOfChannels: cs, sampleRate: sr });
  for (let c = 0; c < cs; c++) egesz.copyToChannel(cel[c], c);
  const ctx = new OfflineAudioContext(1, Math.max(1, Math.ceil(hosszS * MINTA_HZ)), MINTA_HZ);
  const src = ctx.createBufferSource();
  src.buffer = egesz;
  src.connect(ctx.destination);   // több csatornát a böngésző monóra kever
  src.start(0);
  const kesz = await ctx.startRendering();
  return { pcm: kesz.getChannelData(0), sampleRate: MINTA_HZ, hosszS };
}
