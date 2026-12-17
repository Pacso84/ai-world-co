// 🎬 Videóvágó — a felirat rajzolása egy képkockára (2026-12-04). Ugyanez rajzol az előnézetben
// és a kész videóban, így amit a látogató lát, az kerül a fájlba.
import { aktivIndex, aktivSor, feliratElrendez, feliratAlja } from './mag.js';
export { aktivSor };   // a kodolo.js innen veszi (a logika a magban, Node-teszttel)

export const FELIRAT_STILUSOK = ['klasszikus', 'doboz', 'nagy'];

const BETU = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SARGA = '#FFD400', ZOLD = '#2BD576';

// 12-06 (záró átnézés M2): a tördelést és a betűméretet a mag feliratElrendez()-e adja (Node-teszttel): minden
// sor elfér a kép szélességének 86%-án (álló videón a „nagy” stílus 42 karakteres sora is), legfeljebb 2 sorban.
// A „nagy” stílusban a kiemelt szó 1,15×-ös — ezért minden szó HELYE a nagyított szélesség, és a szó a helye
// közepére kerül: a kiemelés nem lóg rá a szomszédra, és a sor sem ugrál, ahogy a kiemelés halad.
const NAGYITAS = 1.15;

/** Egy feliratsor rárajzolása; az épp elhangzó szó kiemelve.
 *  `helyNev` (12-17, szerkesztőablak): 'lent' | 'kozep' | 'fent'; nélküle a régi kinézet (nagy: közép, más: lent). */
export function feliratRajzol(ctx, sor, t, stilus, w, h, helyNev) {
  if (!sor || !sor.szavak.length) return;
  const nagy = stilus === 'nagy';
  const alapPx = Math.round(Math.min(w, h) * (nagy ? 0.075 : 0.06));
  const akt = aktivIndex(sor, t);
  ctx.save();
  ctx.font = '800 ' + alapPx + 'px ' + BETU;
  const hely0 = sor.szavak.map(function (sz) { return ctx.measureText(sz.w).width * (nagy ? NAGYITAS : 1); });
  const ter0 = ctx.measureText(' ').width;
  const elr = feliratElrendez(hely0, ter0, w * 0.86, 2);
  const px = Math.max(1, Math.floor(alapPx * elr.arany));
  const k = px / alapPx;   // a mért szélességek a betűmérettel arányosak
  const hely = hely0.map(function (x) { return x * k; }), ter = ter0 * k;
  ctx.font = '800 ' + px + 'px ' + BETU;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  const sorok = elr.sorok;
  const sorMag = px * 1.25;
  const alja = feliratAlja(helyNev, stilus, h, sorok.length, sorMag);
  sorok.forEach(function (idxek, si) {
    const y = alja - (sorok.length - 1 - si) * sorMag;
    const ossz = idxek.reduce(function (a, i) { return a + hely[i]; }, 0) + ter * (idxek.length - 1);
    let x = (w - ossz) / 2;
    if (stilus === 'doboz') {
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      const p = px * 0.3;
      ctx.fillRect(x - p, y - sorMag / 2, ossz + 2 * p, sorMag);
    }
    idxek.forEach(function (i) {
      const kiemelt = i === akt;
      const szo = sor.szavak[i].w;
      const kozep = x + hely[i] / 2;
      const meret = nagy && kiemelt ? NAGYITAS : 1;
      if (meret !== 1) ctx.font = '800 ' + Math.round(px * meret) + 'px ' + BETU;
      if (stilus !== 'doboz') {
        ctx.lineWidth = px * 0.16;
        ctx.strokeStyle = '#000';
        ctx.strokeText(szo, kozep, y);
      }
      ctx.fillStyle = kiemelt ? (stilus === 'doboz' ? ZOLD : SARGA) : '#fff';
      ctx.fillText(szo, kozep, y);
      if (meret !== 1) ctx.font = '800 ' + px + 'px ' + BETU;
      x += hely[i] + ter;
    });
  });
  ctx.restore();
}
