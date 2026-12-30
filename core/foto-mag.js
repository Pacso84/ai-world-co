// ===================================================================
// 📷 FOTÓ MÓD — a tiszta mag: maszkok, a kép részei, háttérkivétel (2026-12-25)
// ===================================================================
// Terv: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md, 6.2 (user 12-25: „mutassa a rétegeket!”,
// „ki lehessen szedni a hátteret is!”). DOM és hálózat nélkül: ugyanez fut a Node-tesztben és a böngészőben.
//
// MASZK = { d: Float32Array(w*h), w, h } a kijelölő modell nyers értékeivel: > 0 = benne van, a nagysága = mennyire biztos.
// Így az unió = max, a kivonás = min(a, −b), és a nagyításkor a szél sima átmenet lesz (0/1 maszkból recés volt).
//
// MIÉRT EZEK A SZABÁLYOK (próba 12-25, memoria/reports/foto-kapu/v3): minden találatot részként felsorolva a macskás
// képen 11 „rész” lett (padló- és faldarabok is), a telefon keretestül nem volt meg, a háttér kivétele pedig a padlót is
// megtartotta. Ezért: a kisebb darab a nagyobb egész alá kerül, a kép széléhez tapadó felület háttér, és a háttérkivétel
// a FŐ TÉMÁBÓL / a user választásából számol, sosem az összes találatból.
// ===================================================================

export const IOU_MIN = .8;          // a modell saját jósága
export const STABIL_MIN = .82;      // mennyit változik a maszk, ha a küszöb ±1
export const TER_MIN = .003, TER_MAX = .8;
export const AZONOS = .7;           // ennél nagyobb átfedés = ugyanaz a rész
export const BENNE = .85;           // a kisebb ekkora része van a nagyobban → annak a darabja
export const SZEL_HATTER = .22;     // a körvonal ekkora része a kép szélén → háttér
export const RESZ_MAX = 8;
const BIZTOS = 8;

export function maszkMeret(m) {
  const { d, w, h } = m;
  let ter = 0, biz = 0, laz = 0, korvonal = 0, szel = 0, sx = 0, sy = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const v = d[i];
    if (v > -1) laz++;
    if (v > 1) biz++;
    if (!(v > 0)) continue;
    ter++; sx += x; sy += y;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    const kep = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    if (kep) { korvonal++; szel++; }
    else if (!(d[i - 1] > 0 && d[i + 1] > 0 && d[i - w] > 0 && d[i + w] > 0)) korvonal++;
  }
  return {
    px: ter, ter: ter / (w * h), stabil: laz ? biz / laz : 0, szel: korvonal ? szel / korvonal : 0, vastag: korvonal ? ter / korvonal : 0,
    kozep: ter ? [sx / ter / w, sy / ter / h] : [.5, .5], doboz: ter ? [x0, y0, x1 + 1, y1 + 1] : null
  };
}

/** A maszk más rácsra simán átméretezve. */
export function atmeretez(m, W, H) {
  if (m.w === W && m.h === H) return m;
  const { d, w, h } = m, ki = new Float32Array(W * H);
  for (let Y = 0, o = 0; Y < H; Y++) {
    const fy = Math.max(0, Math.min(h - 1, (Y + .5) * h / H - .5)), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), b = fy - y0;
    for (let X = 0; X < W; X++, o++) {
      const fx = Math.max(0, Math.min(w - 1, (X + .5) * w / W - .5)), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1), a = fx - x0;
      ki[o] = (d[y0 * w + x0] * (1 - a) + d[y0 * w + x1] * a) * (1 - b) + (d[y1 * w + x0] * (1 - a) + d[y1 * w + x1] * a) * b;
    }
  }
  return { d: ki, w: W, h: H };
}
/** Két maszk közös rácson: az emberkijelölő modellé finomabb, mint a koppintásé → a durvábbat nagyítjuk. */
const paros = (a, b) => (a.w * a.h >= b.w * b.h ? [a, atmeretez(b, a.w, a.h)] : [atmeretez(a, b.w, b.h), b]);
const kozos = (x, y) => { const [a, b] = paros(x, y); let n = 0; for (let i = 0; i < a.d.length; i++) if (a.d[i] > 0 && b.d[i] > 0) n++; return n; };

/** Hozzáad: ami bármelyikben benne van. Üres listára null. */
export function unio(lista) {
  if (!lista.length) return null;
  const { w, h } = lista.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)), ki = { d: Float32Array.from(atmeretez(lista[0], w, h).d), w, h };
  for (const x of lista.slice(1)) { const m = atmeretez(x, w, h); for (let i = 0; i < ki.d.length; i++) if (m.d[i] > ki.d[i]) ki.d[i] = m.d[i]; }
  return ki;
}

/** Elvesz: ami a-ban benne van, b-ben nincs. */
export function kivon(x, y) {
  const [a, b] = paros(x, y);
  return { w: a.w, h: a.h, d: a.d.map((v, i) => Math.min(v, -b.d[i])) };
}

/** Ecset: a (0..1) pontok körüli kör hozzáadása / elvétele; r a szélesség arányában. */
export function ecset(m, pontok, r, hozzaad = true) {
  const { w, h } = m, d = Float32Array.from(m.d), R = Math.max(.5, r * w), jel = hozzaad ? BIZTOS : -BIZTOS;
  for (const [px, py] of pontok) {
    const cx = px * w - .5, cy = py * h - .5;
    for (let y = Math.max(0, Math.ceil(cy - R)); y <= Math.min(h - 1, cy + R); y++)
      for (let x = Math.max(0, Math.ceil(cx - R)); x <= Math.min(w - 1, cx + R); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) d[y * w + x] = jel;
  }
  return { d, w, h };
}

/** A maszk belsejében lévő lyukak betömése: ami nem ér ki a kép szélére, az a részhez tartozik (max: a kép ekkora hányada). */
export function lyukTomes(m, max = 1) {
  const { w, h } = m, d = Float32Array.from(m.d), lat = new Uint8Array(w * h), sor = new Int32Array(w * h);
  for (let s = 0; s < d.length; s++) {
    if (lat[s] || d[s] > 0) continue;
    let e = 0, v = 0, kint = false; sor[v++] = s; lat[s] = 1;
    const be = j => { if (!lat[j] && !(d[j] > 0)) { lat[j] = 1; sor[v++] = j; } };
    while (e < v) {
      const i = sor[e++], x = i % w;
      if (x === 0 || x === w - 1 || i < w || i >= w * (h - 1)) kint = true;
      if (x) be(i - 1); if (x < w - 1) be(i + 1); if (i >= w) be(i - w); if (i < w * (h - 1)) be(i + w);
    }
    if (!kint && v <= max * w * h) for (let k = 0; k < v; k++) d[sor[k]] = BIZTOS;
  }
  return { d, w, h };
}

/** Az elszórt apró foltok kivétele: csak a legnagyobb összefüggő folt `arany` részénél nagyobbak maradnak. */
export function foltTisztit(m, arany = .05) {
  const { w, h } = m, d = Float32Array.from(m.d), cimke = new Int32Array(w * h), sor = new Int32Array(w * h), db = [0];
  for (let s = 0; s < d.length; s++) {
    if (cimke[s] || !(d[s] > 0)) continue;
    const c = db.length; let e = 0, v = 0; sor[v++] = s; cimke[s] = c;
    const be = j => { if (!cimke[j] && d[j] > 0) { cimke[j] = c; sor[v++] = j; } };
    while (e < v) { const i = sor[e++], x = i % w; if (x) be(i - 1); if (x < w - 1) be(i + 1); if (i >= w) be(i - w); if (i < w * (h - 1)) be(i + w); }
    db.push(v);
  }
  const min = arany * db.reduce((a, b) => Math.max(a, b), 0);
  for (let i = 0; i < d.length; i++) if (cimke[i] && db[cimke[i]] < min) d[i] = -BIZTOS;
  // a bizonytalan derengés is csak a megtartott folt szélén maradhat: messzebb halvány pöttyként látszott a kivett háttéren (12-30)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    if (d[i] > 0 || d[i] < -1) continue;
    let van = false;
    for (let j = Math.max(0, y - 2); j <= Math.min(h - 1, y + 2) && !van; j++) for (let k = Math.max(0, x - 2); k <= Math.min(w - 1, x + 2); k++) if (d[j * w + k] > 0) { van = true; break; }
    if (!van) d[i] = -BIZTOS;
  }
  return { d, w, h };
}

/** A maszk különálló foltjai, amelyek az egésznek legalább `arany` részét adják (legfeljebb 4, különben nem tárgyak). */
export function foltok(m, arany = .06) {
  const { w, h, d } = m, cimke = new Int32Array(w * h), sor = new Int32Array(w * h), db = [0];
  for (let s = 0; s < d.length; s++) {
    if (cimke[s] || !(d[s] > 0)) continue;
    const c = db.length; let e = 0, v = 0; sor[v++] = s; cimke[s] = c;
    const be = j => { if (!cimke[j] && d[j] > 0) { cimke[j] = c; sor[v++] = j; } };
    while (e < v) { const i = sor[e++], x = i % w; if (x) be(i - 1); if (x < w - 1) be(i + 1); if (i >= w) be(i - w); if (i < w * (h - 1)) be(i + w); }
    db.push(v);
  }
  const ossz = db.reduce((a, b) => a + b, 0), nagy = db.map((n, c) => [n, c]).filter(([n]) => n > arany * ossz);
  return nagy.length > 4 ? [] : nagy.map(([, c]) => ({ w, h, d: d.map((v, i) => (v > 0 && cimke[i] !== c ? -BIZTOS : v)) }));
}

/** A kérdezendő pontok (0..1), középről kifelé: a fő téma jön meg először. */
export function racs(n = 6) {
  const ki = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) ki.push([(x + .5) / n, (y + .5) / n]);
  const t = ([x, y]) => (x - .5) ** 2 + (y - .5) ** 2;
  return ki.sort((a, b) => t(a) - t(b) || a[1] - b[1] || a[0] - b[0]);
}

/** Kell-e még kérdezni ezt a pontot? Ha egy megbízható, nem egész képes jelölt már lefedi, nem (ez a lassú lépés). */
export const pontKell = ([x, y], jeloltek) => !jeloltek.some(j => j.m.d[Math.min(j.m.h - 1, y * j.m.h | 0) * j.m.w + Math.min(j.m.w - 1, x * j.m.w | 0)] > 0);

/** A modell egy találata → jelölt, vagy null, ha nem megbízható. */
export function jelolt(m, iou) {
  const s = maszkMeret(m);
  if (!(iou >= IOU_MIN) || s.stabil < STABIL_MIN || s.ter < TER_MIN || s.ter > TER_MAX) return null;
  return { m, iou, ...s, jo: iou * s.stabil };
}

/** Mennyire lehet ez a kép fő témája: nagy, középen van, nem a kép széléhez tapad. */
export function temaPont(r) {
  const tav = Math.hypot(r.kozep[0] - .5, (r.kozep[1] - .5) * .8);
  return Math.sqrt(r.ter) * Math.max(.05, 1 - 1.6 * tav) * (r.hatter ? .05 : 1);
}

/** Jelöltek → a felhasználónak mutatott részek: ismétlés nélkül, a darabok az egész alatt (`darab`), a fő téma elöl. */
export function reszek(jeloltek, max = RESZ_MAX) {
  const egyedi = [];
  for (const j of [...jeloltek].sort((a, b) => b.jo - a.jo)) {
    if (egyedi.some(e => { const k = kozos(e.m, j.m); return k / (e.px + j.px - k) > AZONOS; })) continue;
    egyedi.push({ ...j, hatter: j.szel > SZEL_HATTER, darab: [] });
  }
  egyedi.sort((a, b) => b.px - a.px);
  const ki = [];
  for (const r of egyedi) {
    const egesz = ki.find(e => e.hatter === r.hatter && kozos(e.m, r.m) / r.px > BENNE);
    if (egesz) egesz.darab.push(r); else ki.push(r);
  }
  for (const r of ki) r.tema = temaPont(r);
  return ki.sort((a, b) => b.tema - a.tema).slice(0, max);
}

// ── a fő téma EGÉSZE és a darabjai (2026-12-30) ─────────────────────────────
// User 12-30, a földgömbös logóval: „nem jól szedi ki a részeket”, „a részeket nem túl jól sorolja fel”. Három gyökérok:
// 1. a megtalált gömb MINDEN belső pontját lefedettnek vette → a kontinenseket meg sem kérdezte; 2. a megtalált darabokat a
// reszek() az egész alá tette, és a felület sosem mutatta őket; 3. az egészet a koppintás-modellre bízta, az pedig darabol (a robotnak csak
// a hasa, a portrénak csak a haja lett „fő téma”). Ezért az egészet külön modell adja (temaMaszk), a koppintás-modell csak a darabokat.

export const DARAB_MAX = 6, KULSO_MAX = 3;
const VEKONY = 1.6;                 // terület / körvonal: ez alatt vonal, nem rész (a gömb közepén egy rácsvonalat jelölt ki)

/** A kép → a főtéma-modell bemenete (3×n×n, normálva); az átlátszó rész fehér. Átlagolva kicsinyít, DOM nélkül. */
export function temaBemenet(px, W, H, n = 320, oszto = 0) {
  const o = kicsinyit(px, W, H, n);
  let max = 1;   // a főtéma-modell a kép legvilágosabb pontjával oszt, a tárgyfelismerő (`oszto`) fix 255-tel
  for (const v of o) if (v > max) max = v;
  if (oszto) max = oszto;
  const kozep = [.485, .456, .406], szor = [.229, .224, .225];
  return o.map((v, i) => { const c = i / (n * n) | 0; return (v / max - kozep[c]) / szor[c]; });
}

/** n×n-es, élsimított (háromszög-szűrős) kép RGB-síkokban, az átlátszó rész fehér. Ugyanaz a módszer, mint a modellek tanításánál:
 *  a 12-30 előtti, egész képpontokra vágó átlagtól a felismerő kihagyta a finom részeket (a macska farkát). */
function kicsinyit(px, W, H, n) {
  const sulyok = (be) => {
    const s = be / n, r = Math.max(1, s);
    return Array.from({ length: n }, (_, i) => {
      const k = (i + .5) * s - .5, a = Math.max(0, Math.ceil(k - r)), b = Math.min(be - 1, Math.floor(k + r)), w = [];
      for (let j = a; j <= b; j++) w.push(Math.max(0, 1 - Math.abs(j - k) / r));
      const o = w.reduce((x, y) => x + y, 0);
      return { a, w: w.map((v) => v / o) };
    });
  };
  const X = sulyok(W), Y = sulyok(H), t = new Float32Array(3 * n * H), o = new Float32Array(3 * n * n);
  for (let y = 0; y < H; y++) for (let i = 0; i < n; i++) for (let j = 0, { a, w } = X[i]; j < w.length; j++) {
    const p = (y * W + a + j) * 4, al = px[p + 3] / 255;
    for (let c = 0; c < 3; c++) t[(c * H + y) * n + i] += w[j] * (px[p + c] * al + 255 * (1 - al));
  }
  for (let c = 0; c < 3; c++) for (let i = 0; i < n; i++) for (let j = 0, { a, w } = Y[i]; j < w.length; j++) for (let x = 0; x < n; x++) o[(c * n + i) * n + x] += w[j] * t[(c * H + a + j) * n + x];
  return o;
}

/** A főtéma-modell kimenete (0..1) → maszk; null, ha nincs értékelhető téma (üres vagy az egész kép). */
export function temaMaszk(ertek, w, h) {
  const m = lyukTomes(foltTisztit({ w, h, d: Float32Array.from(ertek, v => (v - .5) * 3 || -.001) }, .04), .004), t = maszkMeret(m).ter;
  return t > .004 && t < .93 ? m : null;
}

/** A kérdezendő pontok, ha ismert a téma: a dobozán belül sűrűn a témára, azon kívül ritkán. */
export function temaPontok(tema, n = 6, kint = 4) {
  const { w, h, d } = tema, [x0, y0, x1, y1] = maszkMeret(tema).doboz, be = [], ki = [];
  const rajta = (x, y) => d[Math.min(h - 1, y * h | 0) * w + Math.min(w - 1, x * w | 0)] > 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = [(x0 + (x + .5) / n * (x1 - x0)) / w, (y0 + (y + .5) / n * (y1 - y0)) / h]; if (rajta(...p)) be.push(p); }
  for (const p of racs(kint)) if (!rajta(...p)) ki.push(p);
  return { be, ki };
}

/** Kell-e a témán ezt a pontot kérdezni? Csak akkor nem, ha már egy DARAB lefedi — az egész téma nem számít lefedésnek. */
export const darabKell = (p, jeloltek, temaTer) => pontKell(p, jeloltek.filter(j => j.ter < .4 * temaTer));

/** Jelöltek + a téma → { tema, darabok, kulsok }: a darabok nagyság szerint, a külsők csak a megbízható, különálló tárgyak. */
export function temaReszei(jeloltek, tema) {
  const T = maszkMeret(tema), egyedi = [];
  for (const j of [...jeloltek].sort((a, b) => b.jo - a.jo)) {
    if (j.vastag < VEKONY || egyedi.some(e => { const k = kozos(e.m, j.m); return k / (e.px + j.px - k) > AZONOS; })) continue;
    egyedi.push(j);
  }
  const darabok = [], kulsok = [];
  for (const j of egyedi) {
    const benn = kozosTer(j.m, tema) / j.ter;
    if (benn > .75) { if (j.ter < .75 * T.ter && j.ter > .012 * T.ter) darabok.push(j); }
    else if (benn < .25 && !j.szel && j.jo >= .86 && j.ter < .25 && j.ter > .03) kulsok.push(j);
  }
  // ha a téma több különálló tárgy (két ember, toll és gombóc), azok külön-külön is kellenek, egészben
  const kulon = foltok(tema, .06);
  if (kulon.length > 1) for (const f of kulon) { const s = maszkMeret(f), i = darabok.findIndex(d => ugyanaz(d.m, f)); if (i >= 0) darabok.splice(i, 1); darabok.push({ m: f, ...s, jo: 1 }); }
  darabok.sort((a, b) => b.ter - a.ter);
  return { tema, darabok: darabok.slice(0, DARAB_MAX), kulsok: kulsok.sort((a, b) => b.jo * Math.sqrt(b.ter) - a.jo * Math.sqrt(a.ter)).slice(0, KULSO_MAX) };
}

/** Egy koppintás maszkja, ha ismert a téma. A témára koppintva egy valódi, jól elváló darab — vagy ha ott csak morzsa van, az EGÉSZ
 *  téma; mellé koppintva a megbízhatóak közül a legnagyobb (a legbiztosabb többnyire csak a tárgy egy darabja volt). */
export function koppintas(jeloltek, tema, x, y) {
  const jo = jeloltek.filter(j => j.vastag >= VEKONY && j.szel <= SZEL_HATTER);
  if (tema && tema.d[Math.min(tema.h - 1, y * tema.h | 0) * tema.w + Math.min(tema.w - 1, x * tema.w | 0)] > 0) {
    const T = maszkMeret(tema).ter, l = jo.filter(j => j.iou >= IOU_MIN && j.stabil >= STABIL_MIN && j.ter > .12 * T && j.ter < .75 * T && kozosTer(j.m, tema) > .75 * j.ter);
    return l.length ? l.reduce((a, b) => (b.jo > a.jo ? b : a)).m : tema;
  }
  if (!jo.length) return valaszt(jeloltek);
  const leg = Math.max(...jo.map(j => j.jo));
  return jo.filter(j => j.jo >= .9 * leg).reduce((a, b) => (b.ter > a.ter ? b : a)).m;
}

/** Rajta fekszik-e a rész a fő témán (toll a papíron)? A képpontjai legalább felének két ellentétes oldalán is ott a fő téma. Az ilyen
 *  rész a háttér kivételekor magától megmarad: nélküle a témában egy tárgy alakú lyuk tátongana (12-25, a papír és a toll). */
export function rajtaVan(resz, foResz) {
  const [r, fo] = paros(resz, foResz);
  const { w, h, d } = fo, n = w * h, irany = [new Uint8Array(n), new Uint8Array(n), new Uint8Array(n), new Uint8Array(n)];
  const fut = (t, kezd, lep, db) => { let volt = 0; for (let i = 0, p = kezd; i < db; i++, p += lep) { if (d[p] > 0) volt = 1; t[p] = volt; } };
  for (let y = 0; y < h; y++) { fut(irany[0], y * w, 1, w); fut(irany[1], y * w + w - 1, -1, w); }
  for (let x = 0; x < w; x++) { fut(irany[2], x, w, h); fut(irany[3], x + w * (h - 1), -w, h); }
  let ossz = 0, benn = 0;
  for (let i = 0; i < n; i++) if (r.d[i] > 0) { ossz++; if ((irany[0][i] && irany[1][i]) || (irany[2][i] && irany[3][i])) benn++; }
  return ossz > 0 && benn / ossz >= .5;
}

/** Az előre bejelölt fő téma indexe, −1, ha minden találat háttér. */
export const foTema = lista => lista.findIndex(r => !r.hatter);

/** Ami megmarad a háttér kivételekor: a VÁLASZTOTT részek együtt, részenként a foltok nélkül, a belső lyukak betömve.
 *  Részenként tisztít: egy kicsi, de kiválasztott tárgy (papírgombóc) nem eshet ki a nagy mellett. Választás nélkül null. */
export const megtartott = maszkok => (maszkok.length ? lyukTomes(unio(maszkok.map(m => foltTisztit(m))), .05) : null);

/** Maszk → átlátszóság (0..255) a kép valódi méretében; simán nagyítva, `puha` = az átmenet szélessége
 *  (2-nél a bizonytalan részek szellemképként látszottak: macskás kép, 12-25). */
export function alfa(m, W, H, puha = .6) {
  const { d, w, h } = m, ki = new Uint8ClampedArray(W * H), v = x => Math.max(-4, Math.min(4, x));
  for (let Y = 0, o = 0; Y < H; Y++) {
    const fy = Math.max(0, Math.min(h - 1, (Y + .5) * h / H - .5)), y0 = fy | 0, y1 = Math.min(h - 1, y0 + 1), b = fy - y0;
    for (let X = 0; X < W; X++, o++) {
      const fx = Math.max(0, Math.min(w - 1, (X + .5) * w / W - .5)), x0 = fx | 0, x1 = Math.min(w - 1, x0 + 1), a = fx - x0;
      const z = (v(d[y0 * w + x0]) * (1 - a) + v(d[y0 * w + x1]) * a) * (1 - b) + (v(d[y1 * w + x0]) * (1 - a) + v(d[y1 * w + x1]) * a) * b;
      ki[o] = 255 * (.5 + z / (2 * puha));
    }
  }
  return ki;
}

/** Kép-e a fájl (a típusa, vagy típus nélkül a kiterjesztése szerint). */
/** Kevés memóriájú eszköz: a kijelölő modell (SlimSAM) ~2 GB-ot kér (Redmin mérve 12-26). Az iPhone/iPad nem árulja el a memóriáját → óvatosan gyenge. */
export function gyengeEszkoz({ deviceMemory, userAgent = '', maxTouchPoints = 0 } = {}) {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return true;
  return deviceMemory ? deviceMemory <= 4 : /Android/.test(userAgent);
}

export const kepFajl = f => !!f && (/^image\//.test(f.type || '') || (!f.type && /\.(jpe?g|png|webp|gif|avif|bmp|heic|heif)$/i.test(f.name || '')));

/** Melyik maszkot kapja a látogató egy koppintásra? Elsőre a legmegbízhatóbbat; ha a már kijelölt részre koppint újra (`benne`),
 *  a legnagyobb olyat, ami annak egy érezhetően kisebb darabja. Nincs ilyen → null. */
export function valaszt(jeloltek, benne = null) {
  if (!benne) return jeloltek.length ? jeloltek.reduce((a, b) => (b.jo > a.jo ? b : a)).m : null;
  // arányokkal számol, mert a két maszk rácsa eltérhet
  const n = maszkMeret(benne).ter, jo = jeloltek.filter(j => (j.vastag ?? VEKONY) >= VEKONY && j.ter < .75 * n && kozosTer(j.m, benne) > BENNE * j.ter);
  return jo.length ? jo.reduce((a, b) => (b.ter > a.ter ? b : a)).m : null;
}

/** Elvételnél a koppintott darab: a legnagyobb, ami a részből legalább a harmadát meghagyja (különben az egész rész eltűnne). */
export function elvesz(jeloltek, resz) {
  const n = maszkMeret(resz).ter, jo = jeloltek.filter(j => kozosTer(j.m, resz) < .67 * n);
  return jo.length ? jo.reduce((a, b) => (b.ter > a.ter ? b : a)).m : null;
}

/** A közös terület a kép arányában. */
function kozosTer(a, b) { return kozos(a, b) / Math.max(a.w * a.h, b.w * b.h); }
/** Az a rész mekkora hányada esik a b-re (0..1). */
export const resze = (a, b) => kozosTer(a, b) / (maszkMeret(a).ter || 1);
/** Az a rész a b-n belül van, és érezhetően kisebb nála. */
export function bennevan(a, b) { const s = maszkMeret(a).ter; return kozosTer(a, b) > BENNE * s && s < .9 * maszkMeret(b).ter; }
/** Ugyanaz a két rész? (átfedés / együtt) */
export function ugyanaz(a, b) { const k = kozosTer(a, b); return k / (maszkMeret(a).ter + maszkMeret(b).ter - k) > AZONOS; }

/** Az emberkijelölő modell áttetszősége (0..1) → maszk: az alfa() 0,6-os alapértékével pontosan ugyanazt az áttetszőséget adja (hajszálak). */
export const mattMaszk = (matt, w, h) => ({ w, h, d: Float32Array.from(matt, a => (a - .5) * 1.2 || -.001) });

/**
 * Tényleg embert talált a modell? Ember nélküli képen is ad foszlányokat, de bizonytalanul.
 * Mérve 12-25 (24 kép): embernél a biztos rész 87–92%, tárgynál és állatnál legfeljebb 73%, félig felismert rajzfiguránál 80%.
 */
export function vanEmber(matt) {
  let ter = 0, laz = 0, biz = 0;
  for (const a of matt) { if (a > .05) laz++; if (a > .5) ter++; if (a > .95) biz++; }
  return ter > .005 * matt.length && biz > .82 * laz;
}

/** A mozgatás határa: a rész fele mindig a képen marad, hogy ne lehessen elveszíteni. dx, dy a kép arányában. */
export function mozgasHatar(m, dx, dy) {
  const b = maszkMeret(m).doboz;
  if (!b) return [0, 0];
  const kx = (b[0] + b[2]) / 2 / m.w, ky = (b[1] + b[3]) / 2 / m.h;
  return [Math.max(-kx, Math.min(1 - kx, dx)), Math.max(-ky, Math.min(1 - ky, dy))];
}
