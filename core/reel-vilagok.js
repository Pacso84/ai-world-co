// ===================================================================
// 🎨 HAT REEL-KINÉZET FELVÁLTVA + CSALÁS-RIASZTÓ (2026-12-28)
// ===================================================================
// MIÉRT: user 12-28: „a reel videók … ugyan úgy néznek ki! ez tömegterméknek néz ki, ez zavar!” → hat minta után:
// „igen, mehet mind a hat kinézet felváltva, élesítsd! de mind motion dizájn legyen”. 12-27-ig csak a papír, utána csak az
// egységes ablakos elrendezés ment (core/egyseges-reel.js — core/reel-forgatas.js VILAG_BE = false visszakapcsolja).
//
//   orias  — a szöveg a kép, ütemenként teljes színváltás     chat   — az egész képernyő egy beszélgetés (a cikk VALÓDI kérése)
//   cetli  — színes cetlik csapódnak a táblára                figura — a saját rajzfilmfiguránk (shared/reel-figura, MI-kép, „AI” jel)
//   foto   — a cikk borítója / a képernyőkép lassú kamerával  nyugta — a lépések blokkra nyomtatva
//   riaszto — CSAK a csalás-Reel: piros, mozgó figyelmeztető szalag (nem forog a többivel)
//
// SZABÁLYOK (őr: core/reel-vilagok.test.js):
//   • MOTION: a hangsáv alatt végig minden ötödmásodpercben változik a kép — álló tábla nincs.
//   • Az utolsó kocka = az első (varrat nélküli hurok). Minden kockán márka + „AI” jel (EU AI Act).
//   • A fontos szöveg y ≤ 1290 (alatta a Facebook leírás-sávja), x 90…910 (jobbra a gombsáv).
//   • FORGATÁS: core/reel-forgatas.js — ugyanaz a videó újragyártva ugyanazt kapja, a következő mindig mást.
// ===================================================================
import { fileURLToPath } from 'node:url';
import { BETU_CSALAD } from './video-font.js';
import { horogSzeles as G, W, H } from './short-video.js';
import { torzsSzeles as A, TORZS_BETU } from './egyseges-reel.js';
import { PALETTA_DB } from './reel-forgatas.js';

export const BIZTOS_ALJA = 1290;
/** A Facebook automatikus felirata a kép ~60–70%-án ül (12-29, élő Reelen mérve), és a feltöltő nem tudja kikapcsolni. */
export const FELIRAT_TETO = 1130;
export const FIGURA_MAPPA = fileURLToPath(new URL('../shared/reel-figura/', import.meta.url));

const X = 90, SZ = 820, FEJ_Y = 300;
const GF = `font-family="${BETU_CSALAD}" font-weight="900"`, AF = `font-family="${TORZS_BETU}" font-weight="700"`;
const MF = `font-family="'Liberation Mono', 'Courier New', monospace" font-weight="700"`;
const M = (s, m) => [...String(s)].length * m * 0.6;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n1 = x => Number(x).toFixed(1);
const c01 = x => Math.max(0, Math.min(1, x));
const ki = x => 1 - Math.pow(1 - c01(x), 3);
const rug = x => { x = c01(x); return 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2); };
const szavak = s => String(s || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);

// ── SZÖVEG ──────────────────────────────────────────────────────────
export function tordel(ws, m, w, mer = G) {
  const r = [[]]; let sz = 0; const ur = mer(' ', m) * 1.12;
  ws.forEach((z, i) => { const b = mer(z, m); if (r.at(-1).length && sz + ur + b > w) { r.push([]); sz = 0; } sz += (r.at(-1).length ? ur : 0) + b; r.at(-1).push(i); });
  return r;
}
/** A legnagyobb betű, amivel a szöveg a dobozba fér; `kilog` = a legkisebbel sem. */
export function illeszt(ws, w, h, max, { min = 34, lh = 1.04, mer = G } = {}) {
  for (let m = max; m >= min; m -= 2) { const r = tordel(ws, m, w, mer); if (r.length * m * lh <= h && !ws.some(z => mer(z, m) > w)) return { m, r, lh, mag: r.length * m * lh }; }
  const r = tordel(ws, min, w, mer); return { m: min, r, lh, mag: r.length * min * lh, kilog: true };
}
/** Szavanként rajzolt szöveg. `allapot(i)` → { p: megjelenés 0…1, jel: a kimondott szó-e }. */
function szoveg(ws, o, x, y, szin, { mer = G, F = GF, jelSzin = '', jelSzoveg = '', allapot = () => ({ p: 1 }), ugras = 60 } = {}) {
  const ur = mer(' ', o.m) * 1.12; let ki_ = '';
  o.r.forEach((sor, q) => { let cx = x; const alap = y + o.m * 0.82 + q * o.m * o.lh;
    for (const i of sor) {
      const w = mer(ws[i], o.m), { p, jel } = allapot(i);
      if (p > 0) {
        if (jel && jelSzin) ki_ += `<rect x="${n1(cx - 8)}" y="${n1(alap - o.m * 0.8)}" width="${n1(w + 16)}" height="${n1(o.m * 1.02)}" rx="10" fill="${jelSzin}"/>`;
        ki_ += `<text x="${n1(cx)}" y="${n1(alap + (1 - p) * ugras)}" font-size="${o.m}" ${F} fill="${jel && jelSzoveg ? jelSzoveg : szin}" opacity="${c01(p * 1.6).toFixed(2)}">${esc(ws[i])}</text>`;
      }
      cx += w + ur;
    } });
  return ki_;
}
/** A kimondott szó: látszik-e már (a horog az első kockától), és most hangzik-e el. */
const szoAllapot = (seg, t, mindig = false) => i => {
  const s = seg.szavak[i], kov = seg.szavak[i + 1], horog = seg.tipus === 'horog' || mindig;
  return { p: horog ? 1 : rug((t - s.t + 0.06) / 0.22), jel: (t >= s.t - 0.04 || (horog && i === 0)) && (!kov || t < kov.t - 0.04) && t < seg.veg - 0.08 };
};
const urlMeret = (url, w, max) => { let m = max; while (m > 26 && G(url, m) > w) m -= 2; return m; };
const gomb = (url, y, h, hatter, szin, { x = X, w = SZ, rx = 24, max = 60 } = {}) => { const m = urlMeret(url, w - 60, max);
  return `<rect x="${x}" y="${n1(y)}" width="${w}" height="${h}" rx="${rx}" fill="${hatter}"/><text x="${x + w / 2}" y="${n1(y + h / 2 + m * 0.35)}" text-anchor="middle" font-size="${m}" ${GF} fill="${szin}">${esc(url)}</text>`; };
const fejlec = (szin, hatter) => `<text x="${X}" y="${FEJ_Y}" font-size="38" letter-spacing="1" ${GF} fill="${szin}">AI WORLD HQ</text><rect x="814" y="${FEJ_Y - 39}" width="96" height="52" rx="10" fill="${szin}"/><text x="862" y="${FEJ_Y}" text-anchor="middle" font-size="35" ${GF} fill="${hatter}">AI</text>`;
const nagyit = (x, y, s, b, rot = 0, o = 1) => `<g opacity="${c01(o).toFixed(2)}" transform="translate(${n1(x)} ${n1(y)}) rotate(${rot.toFixed(2)}) scale(${s.toFixed(3)}) translate(${n1(-x)} ${n1(-y)})">${b}</g>`;
const lap = b => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${b}</svg>`;
const teli = c => `<rect width="${W}" height="${H}" fill="${c}"/>`;

/** Az idővonal pillanata; a hurok-vég maga az első kocka. */
export function pillanat(iv, t) {
  const tt = t >= iv.hangVege ? 0 : t;
  let i = iv.szegmensek.findIndex(s => tt < s.veg); if (i < 0) i = iv.szegmensek.length - 1;
  const seg = iv.szegmensek[i];
  return { t: tt, i, seg, lt: tt - seg.kezd, halad: tt / iv.hangVege };
}
/** A felsorolható lépések (cetli, nyugta): a középső szegmensek szövege + mikor hangzanak el. */
export const lepesek = iv => iv.szegmensek.map((s, i) => ({ s, i })).filter(x => x.s.tipus === 'lepes').slice(0, 4).map(x => ({ szoveg: x.s.kep, kezd: x.s.kezd, veg: x.s.veg }));

// ── 1. ÓRIÁSBETŰ ────────────────────────────────────────────────────
const ORIAS = [
  [['#ff5a3c', '#1b1033'], ['#1b1033', '#ffd23f'], ['#ffd23f', '#1b1033'], ['#3d5afe', '#ffffff'], ['#ffffff', '#1b1033']],
  [['#00c2a8', '#0d1b2a'], ['#ff3d81', '#ffffff'], ['#0d1b2a', '#7cf5d6'], ['#ffe14d', '#0d1b2a'], ['#ffffff', '#d6165c']],
  [['#7a3cff', '#ffffff'], ['#c8ff3d', '#23104f'], ['#23104f', '#ffb3f0'], ['#ff8a1f', '#23104f'], ['#ffffff', '#5b1fe0']]
];
function oriasTabla(iv, i, t, pal) {
  const seg = iv.szegmensek[i], utolso = i === iv.szegmensek.length - 1, [hat, sz] = utolso ? pal[4] : pal[i % 4], lt = t - seg.kezd;
  const ws = szavak(seg.kep), o = illeszt(ws, SZ, seg.url ? 560 : seg.kicsi ? 700 : 780, 270, { lh: 0.96, min: 56 });
  // mozgó óriásformák a háttérben — végig vándorolnak
  const fx = 780 + 150 * Math.sin(t * 0.9 + i), fy = 1480 + 90 * Math.cos(t * 1.1 + i);
  let b = teli(hat) + `<g fill="none" stroke="${sz}" opacity=".16">${i % 2 ? [0, 1, 2, 3].map(k => `<circle cx="${n1(fx)}" cy="${n1(fy)}" r="${n1(120 + k * 130 + (t * 60) % 130)}" stroke-width="44"/>`).join('')
    : [0, 1, 2, 3, 4, 5, 6].map(k => `<path d="M${n1(-300 + k * 260 + (t * 90) % 260)} 1960l420 -560" stroke-width="70"/>`).join('')}</g>` + fejlec(sz, hat);
  if (seg.cimke) b += `<text x="${X}" y="392" font-size="40" letter-spacing="4" ${GF} fill="${sz}" opacity=".75">${esc(seg.cimke)}</text>`;
  const y = 430 + Math.max(0, ((seg.url ? 560 : 780) - o.mag) / 2.4);
  b += szoveg(ws, o, X, y, sz, { allapot: szoAllapot(seg, t), ugras: 110 });
  // vastag vonal húzódik a szöveg alá a mondat ütemére
  b += `<rect x="${X}" y="${n1(y + o.mag + 22)}" width="${n1(SZ * c01(0.15 + 0.85 * lt / Math.max(0.5, seg.veg - seg.kezd - 0.2)))}" height="20" fill="${sz}"/>`;
  if (seg.kicsi) { const km = Math.min(46, SZ / A(seg.kicsi, 1)); b += `<text x="${X}" y="${n1(y + o.mag + 104)}" font-size="${n1(km)}" ${AF} fill="${sz}">${esc(seg.kicsi)}</text>`; }
  if (seg.url) { const p = rug((lt - 0.1) / 0.3); b += nagyit(X + SZ / 2, 1180, 0.6 + 0.4 * p, gomb(seg.url, 1120, 124, sz, hat, { rx: 0 }), 0, p * 2); }
  return b;
}
function orias(iv, j, t) {
  const p = pillanat(iv, t), pal = ORIAS[j.paletta % PALETTA_DB], q = p.i ? ki(p.lt / 0.32) : 1, irany = p.i % 2;
  const elo = q < 1 ? oriasTabla(iv, p.i - 1, p.t, pal) : '';
  const vago = irany ? `<rect x="0" y="${n1(H * (1 - q))}" width="${W}" height="${H}"/>` : `<rect x="${n1(W * (1 - q))}" y="0" width="${W}" height="${H}"/>`;
  return { alul: lap(`${elo}<clipPath id="v">${vago}</clipPath><g clip-path="url(#v)">${oriasTabla(iv, p.i, p.t, pal)}</g>`) };
}

// ── 2. CSEVEGÉS ─────────────────────────────────────────────────────
const CHAT = [
  { hat: '#0c2b26', fej: '#143f37', pont: '#1d4c43', te: '#5fe3a1', sz: '#0c2b26', jel: '#ffd23f' },
  { hat: '#e9e2ff', fej: '#5b2be0', pont: '#d3c6ff', te: '#5b2be0', sz: '#1c1140', teSz: '#ffffff', jel: '#ffb020' },
  { hat: '#10203f', fej: '#1b3363', pont: '#1f3768', te: '#58b7ff', sz: '#10203f', jel: '#ffe14d' }
];
/** A kérés szavai, a [szögletes] részek jelölve. */
export function keresSzavak(keres) { let benn = false; return szavak(keres).map(w => { if (w.includes('[')) benn = true; const h = benn; if (w.includes(']')) benn = false; return { w, h }; }); }
export function chatElrendezes(iv, j) {
  const horog = szavak(iv.szegmensek[0].kep), ks = keresSzavak(j.keres), kw = ks.map(x => x.w);
  const o1 = illeszt(horog, 620, 300, 92, { lh: 1.06, min: 36 }), o2 = illeszt(kw, 640, 400, 50, { lh: 1.32, mer: A, min: 32 });
  const y1 = 396, h1 = o1.mag + 64, y2 = y1 + h1 + 44, h2 = o2.mag + 56, y3 = y2 + h2 + 44, h3 = 236;
  return { horog, ks, kw, o1, o2, y1, h1, y2, h2, y3, h3, alja: y3 + h3 };
}
/** Mennyivel csúszott fel a beszélgetés: a horog elhangzása után a kérés, a végén a zárókártya is a felirat fölé kerül. */
export function chatGorgetes(iv, e, tt) {
  const g1 = Math.max(0, e.y2 + e.h2 - FELIRAT_TETO), g2 = Math.max(g1, e.alja - FELIRAT_TETO);
  return g1 * ki((tt - iv.szegmensek[0].veg) / 0.45) + (g2 - g1) * ki((tt - iv.szegmensek.at(-1).kezd + 0.25) / 0.45);
}
function chat(iv, j, t) {
  const p = pillanat(iv, t), c = CHAT[j.paletta % PALETTA_DB], e = chatElrendezes(iv, j), vege = iv.szegmensek.at(-1), tt = p.t;
  const kesz = Math.min(vege.kezd - 0.5, Math.max(iv.szegmensek[0].veg + 0.5, 2.6)), osszK = j.keres.length;
  let db = Math.round(osszK * c01(0.12 + 0.88 * tt / kesz));
  let h = `<g fill="${c.pont}">`; const el = (tt * 26) % 96;
  for (let y = -96; y < H; y += 96) for (let x = 0; x < W + 96; x += 96) h += `<circle cx="${n1(x + ((y / 96) % 2) * 48)}" cy="${n1(y + el)}" r="7"/>`;
  h = teli(c.hat) + h + '</g>';
  // a beszélgetés felcsúszik, hogy az új buborék a FB-felirat fölött legyen — mint egy igazi csevegésben
  const gorg = chatGorgetes(iv, e, tt);
  let b = nagyit(X, e.y1 + e.h1, 1 + 0.012 * Math.sin(tt * 5), `<rect x="${X - 20}" y="${e.y1}" width="700" height="${n1(e.h1)}" rx="42" fill="#fff"/><path d="M${X - 20} ${n1(e.y1 + e.h1 - 70)}v104l60 -40z" fill="#fff"/>` + szoveg(e.horog, e.o1, X + 18, e.y1 + 30, '#14121f', { allapot: szoAllapot(iv.szegmensek[0], tt, true), jelSzin: tt < iv.szegmensek[0].veg ? c.jel : '' }));
  // a kérés betűnként gépelődik
  const bx = 200, bw = 710, teSz = c.teSz || c.sz; let ker = '';
  const ur = A(' ', e.o2.m) * 1.12, jelol = tt > kesz - 0.4, puls = p.seg.sarga ? 0.88 + 0.12 * Math.sin(tt * 9) : 0.95;
  e.o2.r.forEach((sor, q) => { let cx = bx + 34; const alap = e.y2 + 28 + e.o2.m * 0.95 + q * e.o2.m * 1.32;
    for (const i of sor) { const { w, h: jel } = e.ks[i], sz = A(w, e.o2.m);
      if (db > 0) { const lat = w.slice(0, db); db -= w.length + 1;
        if (jel) ker += `<rect x="${n1(cx - 5)}" y="${n1(alap - e.o2.m * 0.92)}" width="${n1(A(lat, e.o2.m) + 10)}" height="${n1(e.o2.m * 1.22)}" rx="8" fill="${c.jel}" opacity="${((jelol ? 1 : 0.9) * puls).toFixed(2)}"/>`;
        ker += `<text x="${n1(cx)}" y="${n1(alap)}" font-size="${e.o2.m}" ${AF} fill="${jel ? '#14121f' : teSz}">${esc(lat)}</text>`;
        if (db <= 0 && tt < kesz) ker += `<rect x="${n1(cx + A(lat, e.o2.m) + 5)}" y="${n1(alap - e.o2.m * 0.85)}" width="6" height="${e.o2.m}" fill="${teSz}"/>`; }
      cx += sz + ur; } });
  b += nagyit(bx + bw, e.y2 + e.h2, 1 + 0.008 * Math.sin(tt * 4 + 2), `<rect x="${bx}" y="${n1(e.y2)}" width="${bw}" height="${n1(e.h2)}" rx="42" fill="${c.te}"/><path d="M${bx + bw} ${n1(e.y2 + e.h2 - 70)}v104l-60 -40z" fill="${c.te}"/>` + ker);
  if (tt >= kesz && tt < vege.kezd) { const q = rug((tt - kesz) / 0.3); // a válasz készül: pattogó pöttyök (kitalált választ nem mutatunk)
    b += nagyit(X, e.y3 + 104, q, `<rect x="${X - 20}" y="${n1(e.y3)}" width="236" height="108" rx="54" fill="#fff"/>` + [0, 1, 2].map(i => `<circle cx="${X + 42 + i * 56}" cy="${n1(e.y3 + 54 - 18 * Math.max(0, Math.sin(tt * 9 - i * 0.9)))}" r="14" fill="${c.fej}"/>`).join('')); }
  if (tt >= vege.kezd) { const q = rug((tt - vege.kezd) / 0.35), vs = szavak(vege.kep), vo = illeszt(vs, 740, 84, 74, { min: 40 });
    b += nagyit(X, e.y3 + e.h3, q * (1 + 0.012 * Math.sin(tt * 6)), `<rect x="${X - 20}" y="${n1(e.y3)}" width="820" height="${e.h3}" rx="42" fill="#fff"/><path d="M${X - 20} ${n1(e.y3 + e.h3 - 70)}v104l60 -40z" fill="#fff"/>` + szoveg(vs, vo, X + 18, e.y3 + 26, '#14121f', {}) + (vege.url ? gomb(vege.url, e.y3 + 122, 88, c.jel, '#14121f', { x: X + 12, w: 756, rx: 44, max: 48 }) : '')); }
  return { alul: lap(`${h}<g transform="translate(0 ${n1(-gorg)})">${b}</g><rect width="${W}" height="346" fill="${c.fej}"/>${fejlec('#ffffff', c.fej)}<rect y="340" width="${n1(W * p.halad)}" height="8" fill="${c.jel}"/>`) };
}

// ── 3. CETLIK ───────────────────────────────────────────────────────
const CETLI = [
  { hat: '#8cc4fb', racs: '#6aa9e9', sz: '#0b2447', lapok: ['#ffe14d', '#ff9ecb', '#8ff0c5', '#ffb86b'] },
  { hat: '#ffc9a3', racs: '#f3ac7c', sz: '#3b1420', lapok: ['#ffffff', '#ffe14d', '#9fe3ff', '#c9f28b'] },
  { hat: '#2f6b4f', racs: '#3d7d5f', sz: '#10291d', cimSz: '#ffffff', lapok: ['#ffe14d', '#ffffff', '#ffa8c5', '#a9e8ff'] }
];
const CETLI_W = 660;
export const cetliHely = db => { const teto = 588, h = db > 3 ? 138 : 186, lep = h; return Array.from({ length: db }, (_, i) => ({ x: [100, 230, 130, 220][i], y: teto + i * lep, h, r: [-3.5, 2.6, -2, 3][i] })); };
function cetli(iv, j, t) {
  const p = pillanat(iv, t), c = CETLI[j.paletta % PALETTA_DB], tt = p.t, l = lepesek(iv), hely = cetliHely(l.length), vege = iv.szegmensek.at(-1), cimSz = c.cimSz || c.sz;
  const el = (tt * 24) % 72; let b = teli(c.hat) + `<g stroke="${c.racs}" stroke-width="3">`;
  for (let i = -72; i < H; i += 72) b += `<path d="M0 ${n1(i + el)}H${W}"/>` + (i < W ? `<path d="M${n1(i + el)} 0V${H}"/>` : '');
  b += '</g>' + fejlec(cimSz, c.hat);
  const hs = szavak(iv.szegmensek[0].kep), ho = illeszt(hs, SZ, 205, 104, { min: 44 });
  b += szoveg(hs, ho, X, 350, cimSz, { allapot: szoAllapot(iv.szegmensek[0], tt, true), jelSzin: tt < iv.szegmensek[0].veg ? c.lapok[0] : '', jelSzoveg: c.sz });
  l.forEach((s, i) => { const { x, y, h, r } = hely[i];
    // az első cetli az első kockától a táblán van; a többi a saját mondatára csapódik be
    const q = i === 0 ? 1 : ki((tt - s.kezd + 0.05) / 0.2); if (q <= 0) return;
    const aktiv = tt >= s.kezd && tt < s.veg, ws = szavak(s.szoveg), o = illeszt(ws, CETLI_W - 205, h - 66, 72, { min: 26 });
    const leng = 0.9 * Math.sin(tt * 2.6 + i * 1.7), lok = aktiv ? 0.07 * Math.max(0, Math.sin(c01((tt - s.kezd) / 0.45) * Math.PI)) : 0;
    b += nagyit(x + CETLI_W / 2, y + 20, 1 + (1 - q) * 1.2 + lok, `<path d="M${x + 12} ${n1(y + 18)}h${CETLI_W}v${h}h${-CETLI_W}z" fill="#000" opacity=".2"/><rect x="${x}" y="${n1(y)}" width="${CETLI_W}" height="${h}" fill="${c.lapok[i]}"/><rect x="${x}" y="${n1(y)}" width="${CETLI_W}" height="32" fill="#000" opacity=".07"/>`
      + `<text x="${x + 34}" y="${n1(y + h / 2 + 58)}" font-size="${Math.min(130, h - 40)}" ${GF} fill="${c.sz}">${i + 1}</text>` + szoveg(ws, o, x + 160, y + 36 + (h - 60 - o.mag) / 2, c.sz, {})
      + (aktiv ? `<rect x="${x + 160}" y="${n1(y + h - 20)}" width="${n1((CETLI_W - 200) * c01((tt - s.kezd) / (s.veg - s.kezd)))}" height="10" fill="${c.sz}"/>` : ''), r + leng + (1 - q) * 16, q * 1.6); });
  if (vege.url && tt >= vege.kezd) { const q = rug((tt - vege.kezd) / 0.35); b += nagyit(X + SZ / 2, 1215, q * (1 + 0.015 * Math.sin(tt * 6)), `<rect x="${X + 8}" y="1168" width="${SZ}" height="118" rx="16" fill="#000" opacity=".25"/>` + gomb(vege.url, 1158, 118, '#14121f', '#ffe14d', { rx: 16 }), -1.5, q * 2); }
  return { alul: lap(b) };
}

// ── 4. FIGURA ───────────────────────────────────────────────────────
// 1 ötlet · 2 meglepett · 3 gondolkodik · 4 telefon · 5 laptop · 6 mutat · 7 bemutat · 8 jegyzetel · 9 siker · 10 integet
export const FIGURA_SOR = [{ horog: 3, lepes: [4, 6, 5], vege: 9 }, { horog: 2, lepes: [5, 8, 1], vege: 10 }, { horog: 1, lepes: [8, 7, 4], vege: 9 }];
export const figuraKep = (iv, i, paletta) => { const s = FIGURA_SOR[paletta % PALETTA_DB], n = iv.szegmensek.length; return i === 0 ? s.horog : i === n - 1 ? s.vege : s.lepes[(i - 1) % 3]; };
const FIG_M = 1140, FIG_Y = 810;
function figura(iv, j, t, tar) {
  const p = pillanat(iv, t), tt = p.t, q = p.i ? ki(p.lt / 0.3) : 1, seg = p.seg;
  const egy = (i, elt) => { const k = tar.get('fig' + figuraKep(iv, i, j.paletta)); return { kep: k, x: -30 + Math.round(elt + 12 * Math.sin(tt * 1.7)), y: FIG_Y + Math.round(14 * Math.sin(tt * 4.2)) }; };
  const most = egy(p.i, (1 - q) * W), szin = most.kep.szin, kepek = [];
  if (q < 1) kepek.push(egy(p.i - 1, -q * W * 0.4));
  kepek.push(most);
  const ws = szavak(seg.kep), o = illeszt(ws, 740, seg.url ? 240 : seg.kicsi ? 260 : 320, 124, { min: 44 });
  const h = o.mag + 76 + (seg.url ? 124 : seg.kicsi ? 60 : 0), y = 346, pop = p.i ? rug(p.lt / 0.35) : 1;
  const bub = `<rect x="${X}" y="${y}" width="${SZ}" height="${n1(h)}" rx="44" fill="#fff"/><path d="M430 ${n1(y + h - 4)}h150l-92 84z" fill="#fff"/>` + szoveg(ws, o, X + 40, y + 36, '#14121f', { allapot: szoAllapot(seg, tt, true), jelSzin: '#ffd23f' })
    + (seg.kicsi && !seg.url ? `<text x="${X + 40}" y="${n1(y + h - 36)}" font-size="${n1(Math.min(40, 740 / A(seg.kicsi, 1)))}" ${AF} fill="#5a5570">${esc(seg.kicsi)}</text>` : '')
    + (seg.url ? gomb(seg.url, y + h - 132, 100, '#14121f', '#ffd23f', { x: X + 36, w: SZ - 72, rx: 50, max: 54 }) : '');
  return { hatter: szin, kepek, felul: lap(`<defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${szin}"/><stop offset="1" stop-color="${szin}" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${FIG_Y + 22}" fill="${szin}"/><rect y="${FIG_Y + 20}" width="${W}" height="150" fill="url(#g)"/>`
    + fejlec('#ffffff', szin) + nagyit(500, y + h + 80, 0.7 + 0.3 * pop, nagyit(500, y + h + 80, 1, bub, 0.8 * Math.sin(tt * 2.2)))) };
}

// ── 5. TELJES KÉP ───────────────────────────────────────────────────
const FOTO = ['#ff7a2f', '#39e0c0', '#ffd23f'];
const FOTO_M = 1300;
function foto(iv, j, t, tar) {
  const p = pillanat(iv, t), tt = p.t, seg = p.seg, sz = FOTO[j.paletta % PALETTA_DB];
  const ws = szavak(seg.kep), hely = seg.url ? 200 : seg.kicsi ? 250 : 320, o = illeszt(ws, SZ, hely, 122, { min: 48 });
  const y = BIZTOS_ALJA - 10 - (seg.url ? 140 : seg.kicsi ? 70 : 0) - o.mag, kepek = [];
  const ut = j.kepek[Math.min(p.i, j.kepek.length - 1)], k = tar.get(ut);
  if (k?.allo) { // saját képernyőkép: telefon-kártya úszik az elmosott mása előtt
    const h2 = tar.get('hom:' + ut); kepek.push({ kep: h2, x: -Math.round(60 + 50 * Math.sin(tt * 0.6)), y: -Math.round(60 + 50 * Math.cos(tt * 0.5)) });
    const be = p.i && ut !== j.kepek[p.i - 1] ? ki(p.lt / 0.35) : 1, le = Math.min(170, Math.max(0, k.h - 640)) * p.lt / (seg.veg - seg.kezd);
    kepek.push({ kep: k, x: Math.round((1000 - k.w) / 2 + (1 - be) * W), y: Math.round(380 - le + 10 * Math.sin(tt * 2.4)), tetoVag: 340 });
  } else if (k) { const a = tar.get('hom:' + ut); if (a) kepek.push({ kep: a, x: -Math.round(100 + 90 * Math.sin(tt * 0.6)), y: -Math.round(110 + 90 * Math.cos(tt * 0.5)) });
    const f = 1 + 0.22 * p.halad + 0.05 * ki(p.lt / 0.5) * (p.i % 2), bal = (k.w * f - W) * (0.5 + 0.35 * Math.sin(tt * 0.45)); kepek.push({ kep: k, x: -Math.round(bal), y: -Math.round((k.h * f - k.h) * 0.45), f, alja: FOTO_M }); }
  let b = `<defs><linearGradient id="g" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".62"/><stop offset=".2" stop-color="#000" stop-opacity=".12"/><stop offset=".4" stop-color="#000" stop-opacity=".1"/><stop offset=".58" stop-color="#000" stop-opacity=".84"/><stop offset=".66" stop-color="#000" stop-opacity=".97"/><stop offset=".7" stop-color="#000" stop-opacity=".9"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>` + fejlec('#ffffff', '#1a1a1a');
  if (seg.cimke) b += `<text x="${X + 34}" y="${n1(y - 40)}" font-size="36" letter-spacing="4" ${GF} fill="${sz}">${esc(seg.cimke)}</text>`;
  if (seg.cimke) b += `<rect x="${X}" y="${n1(y - 70)}" width="14" height="36" fill="${sz}"/>`;
  b += szoveg(ws, o, X, y, '#fff', { allapot: szoAllapot(seg, tt), jelSzin: sz, jelSzoveg: '#111' });
  if (seg.kicsi && !seg.url) b += `<text x="${X}" y="${BIZTOS_ALJA - 14}" font-size="${n1(Math.min(40, SZ / A(seg.kicsi, 1)))}" ${AF} fill="#d8d4cc">${esc(seg.kicsi)}</text>`;
  if (seg.url) { const q = rug((p.lt - 0.05) / 0.3); b += nagyit(X + SZ / 2, 1230, 0.6 + 0.4 * q, gomb(seg.url, 1170, 114, sz, '#111', { rx: 57 }), 0, q * 2); }
  // a képszalag alul: vándorló fénycsík + haladás
  b += `<rect x="${n1(-400 + (tt * 420) % 1700)}" y="1330" width="360" height="6" fill="${sz}" opacity=".8"/><rect x="0" y="1330" width="${W}" height="6" fill="#fff" opacity=".18"/>`;
  return { hatter: '#000000', kepek, felul: lap(b) };
}

// ── 6. NYUGTA ───────────────────────────────────────────────────────
const NYUGTA = [{ hat: '#ff7a2f', sug: '#ff8f4d', sz: '#3a1200', jel: '#e0401c' }, { hat: '#25b7a3', sug: '#3cc5b2', sz: '#04302a', jel: '#0c7f70' }, { hat: '#f56aa0', sug: '#f881b0', sz: '#3d0a21', jel: '#d21f63' }];
export function nyugtaSorok(iv) {
  const l = lepesek(iv), ws = szavak(iv.szegmensek[0].kep.toUpperCase()), cim = illeszt(ws, 660, 200, 80, { min: 36 });
  let y = 64 + cim.mag + 60; const lepMag = Math.min(150, (620 - cim.mag) / Math.max(1, l.length));
  const sorok = l.map(s => { const w = szavak(s.szoveg), o = illeszt(w, 570, lepMag - 26, 48, { mer: M, min: 28, lh: 1.12 }); const r = { ...s, ws: w, o, y }; y += lepMag; return r; });
  return { ws, cim, sorok, lepMag, osszeg: y + 10, mag: y + 190 };
}
function nyugta(iv, j, t) {
  const p = pillanat(iv, t), c = NYUGTA[j.paletta % PALETTA_DB], tt = p.t, n = nyugtaSorok(iv), vege = iv.szegmensek.at(-1), px = 130, pw = 740, py = 384;
  // forgó napsugarak
  let b = teli(c.hat) + `<g fill="${c.sug}" transform="translate(500 760) rotate(${(tt * 9).toFixed(2)})">`;
  for (let i = 0; i < 12; i++) b += '<path d="M0 0L1700 -210V210Z" transform="rotate(' + i * 30 + ')"/>';
  b += '</g>' + fejlec(c.sz, c.hat) + `<rect x="80" y="350" width="840" height="62" rx="31" fill="${c.sz}"/>`;
  // a papír minden mondatnál egy sorral lejjebb jön; a cím az első kockán már kint van
  let ki_ = n.cim.mag + 100 + n.lepMag * 0.55, nyom = false;
  n.sorok.forEach((s, i) => { const q = c01((tt - s.kezd + 0.15) / 0.4); ki_ = Math.max(ki_, q > 0 ? (i ? n.sorok[i].y : n.cim.mag + 100 + n.lepMag * 0.55) + (n.sorok[i].y + n.lepMag - (i ? n.sorok[i].y : n.cim.mag + 100 + n.lepMag * 0.55)) * q : 0); if (q > 0 && q < 1) nyom = true; });
  const qv = c01((tt - vege.kezd + 0.15) / 0.5); if (qv > 0) { ki_ += (n.mag - ki_) * qv; if (qv < 1) nyom = true; }
  const raz = nyom ? 3 * Math.sin(tt * 70) : 2.5 * Math.sin(tt * 2.4), F = ki_, fog = Array.from({ length: 21 }, (_, i) => `L${px + pw - i * pw / 20} ${n1(F + (i % 2 ? 0 : 24))}`).join('');
  let r = `<path d="M${px + 14} 0H${px + pw + 14}V${n1(F + 14)}H${px + 14}Z" fill="#000" opacity=".2"/><clipPath id="p"><path d="M${px} 0H${px + pw}V${n1(F)}${fog}Z"/></clipPath><g clip-path="url(#p)"><rect x="${px}" y="0" width="${pw}" height="${n1(F + 30)}" fill="#fffdf6"/>`;
  r += szoveg(n.ws, n.cim, px + 40, 52, '#1d1a16', { allapot: szoAllapot(iv.szegmensek[0], tt, true), jelSzin: '#ffe14d' }) + `<path d="M${px + 40} ${n1(82 + n.cim.mag)}H${px + pw - 40}" stroke="#1d1a16" stroke-width="5" stroke-dasharray="16 12"/>`;
  for (const s of n.sorok) { const m = s.y + (n.lepMag - 26) / 2, q = c01((tt - s.kezd - 0.35) / 0.25);
    if (tt >= s.kezd && tt < s.veg) r += `<rect x="${px + 24}" y="${n1(s.y - 12)}" width="${n1((pw - 48) * c01((tt - s.kezd) / 0.3))}" height="${n1(n.lepMag - 6)}" fill="#ffe14d" opacity=".55"/>`;
    r += `<rect x="${px + 44}" y="${n1(m - 26)}" width="52" height="52" fill="#fffdf6" stroke="#1d1a16" stroke-width="6"/>` + (q > 0 ? `<path d="M${px + 52} ${n1(m)}l18 20 38 -50" stroke="${c.jel}" stroke-width="13" fill="none" stroke-dasharray="100" stroke-dashoffset="${n1(100 * (1 - q))}"/>` : '') + szoveg(s.ws, s.o, px + 132, m - s.o.mag / 2, '#1d1a16', { mer: M, F: MF }); }
  r += `<path d="M${px + 40} ${n1(n.osszeg)}H${px + pw - 40}" stroke="#1d1a16" stroke-width="5" stroke-dasharray="16 12"/><text x="${px + 44}" y="${n1(n.osszeg + 78)}" font-size="60" ${GF} fill="#1d1a16">TOTAL</text><text x="${px + pw - 44}" y="${n1(n.osszeg + 78)}" text-anchor="end" font-size="60" ${GF} fill="${c.jel}">FREE</text>`;
  if (vege.url) { const m = urlMeret(vege.url, 640, 50); r += `<text x="${px + pw / 2}" y="${n1(n.osszeg + 150)}" text-anchor="middle" font-size="${m}" ${GF} fill="#1d1a16">${esc(vege.url)}</text>`; }
  b += `<clipPath id="n"><rect x="0" y="${py}" width="${W}" height="${H}"/></clipPath><g clip-path="url(#n)"><g transform="translate(${n1(nyom ? raz : 0)} ${py}) rotate(${(nyom ? 0 : raz * 0.12).toFixed(3)} 500 0)">${r}</g></g></g>`;
  return { alul: lap(b) };
}

// ── CSALÁS-RIASZTÓ ──────────────────────────────────────────────────
const RIASZTO_KEP = { w: 780, h: 440, y: 372 };
function riaszto(iv, j, t, tar) {
  const p = pillanat(iv, t), tt = p.t, seg = p.seg, k = tar.get(j.kepek[0]), e = (tt * 130) % 120;
  const szalag = (y, ir) => `<svg x="0" y="${y}" width="${W}" height="64"><rect width="${W}" height="64" fill="#ffd23f"/>${Array.from({ length: 13 }, (_, i) => `<path d="M${n1(i * 120 - 180 + ir * e)} 64l60 -64h60l-60 64z" fill="#1a0505"/>`).join('')}</svg>`;
  const ws = szavak(seg.kep), hely = seg.url ? 190 : 300, o = illeszt(ws, SZ, hely, 104, { min: 44 }), y = 930;
  const f = 1 + 0.05 * Math.sin(tt * 1.6), kepek = k ? [{ kep: k, f, x: Math.round((1000 - k.w * f) / 2), y: Math.round(RIASZTO_KEP.y + (RIASZTO_KEP.h - k.h * f) / 2 + 6 * Math.sin(tt * 2.3)) }] : [];
  const villan = 0.75 + 0.25 * Math.sin(tt * 8), cs = G(seg.cimke || '', 40) + (seg.cimke || '').length * 3 + 56;
  let b = `<rect x="0" y="${RIASZTO_KEP.y + RIASZTO_KEP.h + 30}" width="${W}" height="${H}" fill="#c2201c"/>` + szalag(150, 1) + szalag(1330, -1) + fejlec('#ffffff', '#c2201c');
  if (seg.cimke) b += `<rect x="${X}" y="848" width="${n1(cs)}" height="66" fill="#ffd23f" opacity="${villan.toFixed(2)}"/><text x="${X + 26}" y="895" font-size="40" letter-spacing="3" ${GF} fill="#1a0505">${esc(seg.cimke)}</text>`;
  b += szoveg(ws, o, X, y + 8, '#fff', { allapot: szoAllapot(seg, tt), jelSzin: '#ffd23f', jelSzoveg: '#1a0505' });
  if (seg.url) { const q = rug(p.lt / 0.3); b += nagyit(X + SZ / 2, 1220, 0.6 + 0.4 * q, gomb(seg.url, 1160, 118, '#fff', '#c2201c'), 0, q * 2); }
  return { hatter: '#c2201c', kepek, felul: lap(b) };
}

export const RAJZOK = { orias, chat, cetli, figura, foto, nyugta, riaszto };

// ── KOCKA-KÉSZÍTŐ ───────────────────────────────────────────────────
const nyersKep = async (s, extra = {}) => { const r = await s.removeAlpha().raw().toBuffer({ resolveWithObject: true }); return { adat: r.data, w: r.info.width, h: r.info.height, c: r.info.channels, ...extra }; };
async function kepTar(sharp, iv, j) {
  const tar = new Map();
  if (j.vilag === 'figura') for (const n of new Set(iv.szegmensek.map((_, i) => figuraKep(iv, i, j.paletta)))) {
    const s = sharp(FIGURA_MAPPA + n + '.webp').resize(FIG_M, FIG_M), fel = await sharp(FIGURA_MAPPA + n + '.webp').extract({ left: 0, top: 0, width: 1024, height: 40 }).resize(1, 1).removeAlpha().raw().toBuffer();
    tar.set('fig' + n, await nyersKep(s, { szin: '#' + fel.toString('hex').slice(0, 6) }));
  }
  if (j.vilag === 'foto') for (const ut of new Set((j.kepek || []).filter(Boolean))) {
    const md = await sharp(ut).metadata();
    if (md.height > md.width) {
      const v = await sharp(ut).trim({ threshold: 12 }).toBuffer();
      const k = await sharp(v).resize({ width: 620 }).toBuffer({ resolveWithObject: true }), hh = Math.min(k.info.height, 900);
      const maszk = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="620" height="${hh}"><rect width="620" height="${hh}" rx="36" fill="#fff"/></svg>`);
      const r = await sharp(await sharp(k.data).extract({ left: 0, top: 0, width: 620, height: hh }).ensureAlpha().composite([{ input: maszk, blend: 'dest-in' }]).png().toBuffer()).raw().toBuffer({ resolveWithObject: true });
      tar.set(ut, { adat: r.data, w: 620, h: hh, c: 4, allo: true });
      tar.set('hom:' + ut, await nyersKep(sharp(v).resize(W + 220, H + 220, { fit: 'cover' }).blur(40).modulate({ saturation: 1.6, brightness: 0.8 })));
    } else {
      tar.set('hom:' + ut, await nyersKep(sharp(ut).resize(W + 220, H + 220, { fit: 'cover' }).blur(45).modulate({ saturation: 1.5 })));
      tar.set(ut, await nyersKep(sharp(ut).resize({ height: FOTO_M, width: Math.max(W + 300, Math.round(FOTO_M * md.width / md.height)), fit: 'cover' })));
    }
  }
  if (j.vilag === 'riaszto') for (const ut of new Set(j.kepek.filter(Boolean))) tar.set(ut, await nyersKep(sharp(ut).resize(RIASZTO_KEP.w, RIASZTO_KEP.h, { fit: 'inside' }).flatten({ background: '#c2201c' })));
  return tar;
}
/** A kép vászonra eső része (a sharp nem fogad kilógó réteget); `f` = nagyítás. */
async function reteg(sharp, { kep: k, x, y, f = 1, tetoVag = 0, alja = H }) {
  const w = Math.round(k.w * f), h = Math.round(k.h * f), l = Math.max(0, -x), o = Math.max(0, tetoVag - y), lw = Math.min(w - l, W - Math.max(0, x)), lh = Math.min(h - o, alja - Math.max(tetoVag, y));
  if (lw < 2 || lh < 2) return null;
  const s = sharp(k.adat, { raw: { width: k.w, height: k.h, channels: k.c } });
  let ki_;
  if (f === 1) ki_ = await s.extract({ left: l, top: o, width: lw, height: lh }).raw().toBuffer({ resolveWithObject: true });
  else { // nagyításnál előbb a forrásból vágunk, csak a látható részt méretezzük
    const L = Math.max(0, Math.floor(l / f)), O = Math.max(0, Math.floor(o / f));
    ki_ = await s.extract({ left: L, top: O, width: Math.min(k.w - L, Math.ceil(lw / f)), height: Math.min(k.h - O, Math.ceil(lh / f)) }).resize(lw, lh, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  }
  return { input: ki_.data, raw: { width: ki_.info.width, height: ki_.info.height, channels: ki_.info.channels }, left: Math.max(0, x), top: Math.max(tetoVag, y) };
}

/** Egy pillanat SVG-je (a tesztnek is): a képes kinézetnél csak a felső réteg. */
export function vilagSvg(iv, j, t, tar = null) {
  const al = tar || { get: () => ({ w: 1300, h: 1300, c: 3, szin: '#123456', adat: null }) };
  const r = RAJZOK[j.vilag](iv, j, t, al);   // a képrétegek helye is a kocka része (a mozgás-őr ezt is nézi)
  return r.alul || r.felul + '<!--' + r.kepek.map(k => [k.x, k.y, k.f || 1].join()).join('|') + '-->';
}

/** (t) → nyers RGB kocka — ugyanaz a felület, mint az egysegesRajzolo-é. */
export async function vilagRajzolo(sharp, iv, jelenet) {
  const j = { paletta: 0, ...jelenet }, rajz = RAJZOK[j.vilag];
  if (!rajz) throw new Error('ismeretlen Reel-kinézet: ' + j.vilag);
  const tar = await kepTar(sharp, iv, j);
  return async t => {
    const r = rajz(iv, j, t, tar);
    if (r.alul) return sharp(Buffer.from(r.alul)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const retegek = (await Promise.all(r.kepek.filter(k => k.kep).map(k => reteg(sharp, k)))).filter(Boolean);
    return sharp({ create: { width: W, height: H, channels: 3, background: r.hatter } }).composite([...retegek, { input: Buffer.from(r.felul) }]).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  };
}

export default { vilagRajzolo, vilagSvg };
