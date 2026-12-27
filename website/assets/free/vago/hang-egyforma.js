// 🔊 Szerkesztőablak — a dekódolt hangdarabok egyforma alakra hozása (2026-12-27).
// MIÉRT VAN: ha a hang menet közben vált (monó → sztereó, más mintavétel), a kódoló az első eltérő darabnál megállt, és az egész videó elbukott.
import { hangAtalakito } from './hang-atalakit.js';

const UGRAS_S = 0.05;   // ennél nagyobb hézag után új átalakító indul: a csend a hívó dolga

/** @param {AsyncIterable<{buffer:AudioBuffer, timestamp:number}>} darabok  @param {{sr:number, csat:number}} alak */
export async function* egyformaHang(darabok, alak) {
  let m = null;   // { a, sr, csat, kezd, be, ki }: a futó átalakító; be / ki: az eddigi minták
  const puffer = (l) => {
    const n = l[0].length;
    if (!n) return null;
    const buffer = new AudioBuffer({ length: n, numberOfChannels: alak.csat, sampleRate: alak.sr }), timestamp = m.kezd + m.ki / alak.sr;
    l.forEach((d, c) => buffer.copyToChannel(d, c));
    m.ki += n;
    return { buffer, timestamp, duration: n / alak.sr };
  };
  const vege = () => { const d = m && puffer(m.a.vege()); m = null; return d; };
  for await (const d of darabok) {
    const b = d.buffer, sr = b.sampleRate, csat = b.numberOfChannels, sima = sr === alak.sr && csat === alak.csat;
    if (m && (sima || m.sr !== sr || m.csat !== csat || Math.abs(m.kezd + m.be / m.sr - d.timestamp) > UGRAS_S)) { const v = vege(); if (v) yield v; }
    if (sima) { yield d; continue; }
    if (!m) m = { a: hangAtalakito({ sr, csat }, alak), sr, csat, kezd: d.timestamp, be: 0, ki: 0 };
    m.be += b.length;
    const k = puffer(m.a.ad(Array.from({ length: csat }, (_, c) => b.getChannelData(c))));
    if (k) yield k;
  }
  const v = vege();
  if (v) yield v;
}
