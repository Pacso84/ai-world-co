// 🔊 Videószerkesztő — a hang átalakítása olyan alakra, amit a böngésző kódolni tud (2026-12-27).
// MIÉRT VAN: 8 kHz-es telefonhang, 96 kHz-es felvevő vagy 4 csatornás hang esetén az AAC-kódoló elutasította a hangot, és az EGÉSZ videó
// elbukott (mérések: memoria/reports/nema-video). Darabonként dolgozik, darabhatáron nem kattan, és a hossz mintára pontos marad.
// Tiszta logika (Node-ban is fut); a kodolo.js használja.

const FEL = 16;        // a szűrő fél szélessége nullátmenetekben: beszédre és zenére bőven elég
const FAZIS = 512;     // ennyi előre kiszámolt köztes hely két minta között, köztük egyenes vonallal
const SAV = 0.94;      // a hallható tartomány ekkora része marad meg; fölötte a visszatükröződő sípolás ellen vágunk
const FELE = Math.SQRT1_2;

/** Mennyit kap a kimeneti csatorna az egyes bemenetiekből (a szokásos sorrend: bal, jobb, közép, mély, bal hátsó, jobb hátsó, …). Az összeg 1,
 *  így a keverés sosem torzít. */
export function keverosulyok(be, ki) {
  if (ki >= be) return Array.from({ length: ki }, (_, c) => Array.from({ length: be }, (_, b) => (b === Math.min(c, be - 1) ? 1 : 0)));
  const oldal = (o) => {   // o: 0 = bal, 1 = jobb
    const s = new Array(be).fill(0);
    s[o] = 1;
    if (be === 4) s[2 + o] = 1;
    else {
      if (be > 2) s[2] = FELE;
      if (be === 5) s[3 + o] = FELE;
      for (let b = 4 + o; be >= 6 && b < be; b += 2) s[b] = FELE;
    }
    return s;
  };
  const sorok = ki === 1 ? [oldal(0).map((x, b) => x + (oldal(1)[b] || 0))] : Array.from({ length: ki }, (_, c) => (c < 2 ? oldal(c) : oldal(c % 2)));
  return sorok.map((s) => { const o = s.reduce((a, b) => a + b, 0); return s.map((x) => x / o); });
}

function kever(be, csat) {
  if (be.length === csat) return be;
  const n = be[0].length;
  return keverosulyok(be.length, csat).map((sulyok) => {
    const ki = new Float32Array(n);
    sulyok.forEach((s, b) => { if (s) { const d = be[b]; for (let i = 0; i < n; i++) ki[i] += s * d[i]; } });
    return ki;
  });
}

/** A szűrő táblája: (FAZIS + 1) sor, soronként 2 × fel együttható, mindegyik sor összege 1. */
function tabla(vagas, fel) {
  const t = new Float32Array((FAZIS + 1) * 2 * fel);
  for (let f = 0; f <= FAZIS; f++) {
    let ossz = 0;
    for (let j = 0; j < 2 * fel; j++) {
      const x = j - fel + 1 - f / FAZIS, a = Math.PI * x * vagas, r = x / fel;
      const ablak = Math.abs(r) >= 1 ? 0 : 0.42 + 0.5 * Math.cos(Math.PI * r) + 0.08 * Math.cos(2 * Math.PI * r);
      ossz += t[f * 2 * fel + j] = (a ? Math.sin(a) / a : 1) * ablak;
    }
    for (let j = 0; j < 2 * fel; j++) t[f * 2 * fel + j] /= ossz;
  }
  return t;
}

/**
 * @param {{sr:number, csat:number}} be
 * @param {{sr:number, csat:number}} ki
 * @returns {{ad(csatornak:Float32Array[]): Float32Array[], vege(): Float32Array[]}}  az eddig kész minták, csatornánként (lehet üres);
 *   összesen kerekítve (bemenet × ki.sr / be.sr) minta jön ki
 */
export function hangAtalakito(be, ki) {
  const ures = () => Array.from({ length: ki.csat }, () => new Float32Array(0));
  if (be.sr === ki.sr) return { ad: (l) => kever(l, ki.csat), vege: ures };
  const vagas = SAV * Math.min(1, ki.sr / be.sr), fel = Math.ceil(FEL / vagas), szel = 2 * fel, tab = tabla(vagas, fel);
  let tar = Array.from({ length: ki.csat }, () => new Float32Array(fel)), tarTol = -fel;   // a még kellő bemenet; tarTol: az első minta sorszáma
  let jott = 0, ment = 0;

  function szamol(vege) {   // a `vege` előtti kimeneti minták
    const n = Math.max(0, vege - ment), eredm = Array.from({ length: ki.csat }, () => new Float32Array(n));
    for (let i = 0; i < n; i++) {
      const szorzat = (ment + i) * be.sr, p = Math.floor(szorzat / ki.sr), f = (szorzat - p * ki.sr) / ki.sr * FAZIS;
      const f0 = Math.floor(f), a = f - f0, s0 = f0 * szel, s1 = s0 + szel, h = p - fel + 1 - tarTol;
      for (let c = 0; c < ki.csat; c++) {
        const d = tar[c];
        let o0 = 0, o1 = 0;
        for (let j = 0; j < szel; j++) { const x = d[h + j]; o0 += x * tab[s0 + j]; o1 += x * tab[s1 + j]; }
        eredm[c][i] = a ? o0 + a * (o1 - o0) : o0;   // a = 0-nál a következő sor a táblán túl is lehetne
      }
    }
    ment += n;
    const el = Math.max(0, Math.min(tar[0].length, Math.floor(ment * be.sr / ki.sr) - fel + 1 - tarTol));
    tar = tar.map((d) => d.slice(el));
    tarTol += el;
    return eredm;
  }
  function hozza(l) {
    tar = tar.map((d, c) => { const uj = new Float32Array(d.length + l[c].length); uj.set(d); uj.set(l[c], d.length); return uj; });
  }

  return {
    ad(l) {
      hozza(kever(l, ki.csat));
      jott += l[0].length;
      // egy kimeneti mintához a helye utáni `fel` bemeneti minta is kell
      return szamol(Math.ceil((jott - fel) * ki.sr / be.sr));
    },
    vege() {
      hozza(Array.from({ length: ki.csat }, () => new Float32Array(szel + 2)));
      return szamol(Math.round(jott * ki.sr / be.sr));
    }
  };
}
