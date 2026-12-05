// 🎬 Videóvágó — a felirat rajzolása egy képkockára (2026-12-04). Ugyanez rajzol az előnézetben
// és a kész videóban, így amit a látogató lát, az kerül a fájlba.
import { aktivIndex } from './mag.js';

export const FELIRAT_STILUSOK = ['klasszikus', 'doboz', 'nagy'];

const BETU = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SARGA = '#FFD400', ZOLD = '#2BD576';

/** Az a feliratsor, amelyik a `t` (vágott) időpontban látszik; ha egyik sem, null. */
export function aktivSor(sorok, t) {
  for (const s of sorok) if (t >= s.start && t <= s.end + 0.25) return s;
  return null;
}

// a szavakat legfeljebb 2 sorba tördeli a kép szélességének 86%-ára
function tordel(ctx, szavak, maxW) {
  const sorok = [[]];
  let akt = '';
  szavak.forEach(function (sz, i) {
    const proba = akt ? akt + ' ' + sz.w : sz.w;
    if (akt && ctx.measureText(proba).width > maxW && sorok.length < 2) { sorok.push([]); akt = sz.w; }
    else akt = proba;
    sorok[sorok.length - 1].push(i);
  });
  return sorok;
}

/** Egy feliratsor rárajzolása; az épp elhangzó szó kiemelve. */
export function feliratRajzol(ctx, sor, t, stilus, w, h) {
  if (!sor || !sor.szavak.length) return;
  const nagy = stilus === 'nagy';
  const px = Math.round(Math.min(w, h) * (nagy ? 0.075 : 0.06));
  const akt = aktivIndex(sor, t);
  ctx.save();
  ctx.font = '800 ' + px + 'px ' + BETU;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const sorok = tordel(ctx, sor.szavak, w * 0.86);
  const sorMag = px * 1.25;
  const alja = nagy ? h * 0.5 + (sorok.length - 1) * sorMag / 2 : h * (1 - 0.14);
  const ter = ctx.measureText(' ').width;
  sorok.forEach(function (idxek, si) {
    const y = alja - (sorok.length - 1 - si) * sorMag;
    const szel = idxek.map(function (i) { return ctx.measureText(sor.szavak[i].w).width; });
    const ossz = szel.reduce(function (a, b) { return a + b; }, 0) + ter * (idxek.length - 1);
    let x = (w - ossz) / 2;
    if (stilus === 'doboz') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      const p = px * 0.3;
      ctx.fillRect(x - p, y - sorMag / 2, ossz + 2 * p, sorMag);
    }
    idxek.forEach(function (i, k) {
      const kiemelt = i === akt;
      const szo = sor.szavak[i].w;
      const meret = nagy && kiemelt ? 1.15 : 1;
      if (meret !== 1) ctx.font = '800 ' + Math.round(px * meret) + 'px ' + BETU;
      if (stilus !== 'doboz') {
        ctx.lineWidth = px * 0.16;
        ctx.strokeStyle = '#000';
        ctx.strokeText(szo, x, y);
      }
      ctx.fillStyle = kiemelt ? (stilus === 'doboz' ? ZOLD : SARGA) : '#fff';
      ctx.fillText(szo, x, y);
      if (meret !== 1) ctx.font = '800 ' + px + 'px ' + BETU;
      x += szel[k] + ter;
    });
  });
  ctx.restore();
}
