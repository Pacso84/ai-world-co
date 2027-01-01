// ===================================================================
// 👆 SZERKESZTŐ-BEMUTATÓ REEL — a videó azt MUTATJA, ahogy az eszköz dolgozik (2027-01-02)
// ===================================================================
// MIÉRT: user 01-01: „csináljunk neki reel videót és menjen ki 3 naponta egy hétig! Lehet hogy kéne egy kis reklám!”
// A szerkesztőt 12-25 óta alig látta idegen; a régi reklám-Reel álló ábrákból állt, a néző pedig ~2 mp-nél dönt (12-27).
// Ezért már az első másodpercben látszik az EREDMÉNY (előtte/utána csúszka), utána a lépések.
//
// ⚠️ CSAK VALÓDI EREDMÉNY: a shared/reel-demo képei az ÉLŐ szerkesztő kimenetei (2027-01-01, telefonos nézet): eredeti (a),
//    a kijelölés sárga körvonala (jel), háttér nélkül (b), kész (c). Az alapfotók MI-vel készültek → a leírás kimondja.
//    A „video” jelenet rajzolt ábra (ugyanaz a figura, mint 12-16 óta): csendvágás + javítható felirat.
// Szabályok, mint core/reel-vilagok.js: végig mozog, az utolsó kocka = az első, márka + „AI” jel, fontos szöveg y ≤ 1290.
// Teszt: core/reel-demo.test.js
// ===================================================================
import { fileURLToPath } from 'node:url';
import { horogSzeles as G, tordel, W, H } from './short-video.js';
import { BETU_CSALAD } from './video-font.js';
import { illeszt, pillanat } from './reel-vilagok.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const DEMO_MAPPA = ROOT + 'shared/reel-demo/';
const BESZELO = { ut: ROOT + 'website/assets/promo/vago/tiszta.jpg', vag: { left: 92, top: 352, width: 896, height: 476 } };
const X = 90, SZ = 820, AB_Y = 560, AB_H = 730, R = 40;            // az ablak: 820 × 730 (a képek aránya 1024 × 912)
const ZARO = { kep: 'Try it free', url: 'aiworldhq.com/creators', mond: 'Try it free in our Creator Workshop, at aiworldhq dot com.' };

/** A három videó. `cel` = a tárgy közepe a képen (0…1). */
export const DEMOK = {
  kutya: { szin: { hat: '#ffd23f', sz: '#1b1033', jel: '#ff5a3c', jelSz: '#ffffff' }, cel: [0.5, 0.45], tabla: [
    { kep: 'Messy background?', mond: 'Messy background in your photo?' },
    { kep: 'Tap the dog', mond: 'Just tap the dog.' },
    { kep: 'Background gone', mond: 'The background is gone.' },
    { kep: 'Add a new one', mond: 'Then add a new one.' }, ZARO] },
  video: { szin: { hat: '#1b1033', sz: '#ffffff', jel: '#ffd23f', jelSz: '#1b1033' }, tabla: [
    { kep: 'Too many pauses?', mond: 'Too many pauses in your video?' },
    { kep: 'Cut them in one go', mond: 'Our free editor finds them, and cuts them out.' },
    { kep: 'Add captions', mond: 'It writes the captions for you.' },
    { kep: 'Tap a word to fix it', mond: 'Tap any word to fix it.' }, ZARO] },
  siraly: { szin: { hat: '#0b6e6e', sz: '#ffffff', jel: '#ffd23f', jelSz: '#0b3b3b' }, cel: [0.505, 0.755], kozel: 1.55, tabla: [
    { kep: 'A bird in your photo?', mond: 'A bird in your perfect photo?' },
    { kep: 'Tap the bird', mond: 'Just tap the bird.' },
    { kep: 'Erase it', mond: 'Then erase it.' },
    { kep: 'The gap is filled', mond: 'The editor fills the gap for you.' }, ZARO] }
};

/** 🛟 Ha a mozgó változat nem készül el: ugyanez a mese álló táblákon (renderVideo), hogy a leírás akkor is a videóról szóljon. */
export function demoTablak(id) {
  return DEMOK[id].tabla.map(s => ({ cimke: '', nagy: s.url ? 'aiworldhq.com\n/creators' : tordel(s.kep), kicsi: 'Free photo and video editor', mond: s.mond }));
}
export function demoKepUtak(id) {
  const fotok = { kutya: ['a', 'a', 'b', 'c', 'c'], siraly: ['a', 'a', 'c', 'c', 'c'] }[id];
  return fotok ? fotok.map(n => DEMO_MAPPA + `${id}-${n}.jpg`) : ['csend', 'vagva', 'felirat', 'felirat', 'oldal'].map(n => ROOT + 'website/assets/promo/vago/' + n + '.jpg');
}

export function demoSzegmensek(id) {
  const t = DEMOK[id].tabla;
  return t.map((s, i) => ({ tipus: i === 0 ? 'horog' : i === t.length - 1 ? 'vege' : 'lepes', cimke: '', ...s }));
}

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n1 = x => Number(x).toFixed(1), c01 = x => Math.max(0, Math.min(1, x));
const ki = x => 1 - Math.pow(1 - c01(x), 3), be = x => { x = c01(x); return x * x * (3 - 2 * x); };
const GF = `font-family="${BETU_CSALAD}" font-weight="900"`;

function cimsor(d, seg, t) {
  const ws = seg.kep.split(' '), o = illeszt(ws, SZ, 210, 112, { min: 56 }), ur = G(' ', o.m) * 1.12; let r = '';
  const y0 = 325 + (210 - o.mag) / 2, egy = c01((t - seg.kezd) / Math.max(0.4, seg.veg - seg.kezd - 0.15));
  o.r.forEach((sor, q) => { let cx = X; const a = y0 + o.m * 0.82 + q * o.m * o.lh;
    for (const i of sor) { const w = G(ws[i], o.m), jel = Math.min(ws.length - 1, Math.floor(egy * ws.length)) === i && seg.tipus !== 'vege';
      const p = seg.tipus === 'horog' ? 1 : ki((t - seg.kezd - i * 0.05 + 0.1) / 0.22);
      if (jel) r += `<rect x="${n1(cx - 8)}" y="${n1(a - o.m * 0.8)}" width="${n1(w + 16)}" height="${n1(o.m * 1.02)}" rx="12" fill="${d.szin.jel}"/>`;
      r += `<text x="${n1(cx)}" y="${n1(a + (1 - p) * 50)}" opacity="${c01(p * 1.5).toFixed(2)}" font-size="${o.m}" ${GF} fill="${jel ? d.szin.jelSz : d.szin.sz}">${esc(ws[i])}</text>`; cx += w + ur; } });
  return r;
}
const fejlec = d => `<text x="${X}" y="300" font-size="38" letter-spacing="1" ${GF} fill="${d.szin.sz}">AI WORLD HQ</text><rect x="814" y="261" width="96" height="52" rx="10" fill="${d.szin.sz}"/><text x="862" y="300" text-anchor="middle" font-size="35" ${GF} fill="${d.szin.hat}">AI</text>`;
/** Az ablakon kívüli rész a háttérszínnel (ettől kerek a kép sarka), rajta két lassan vándorló forma. */
const keret = (d, t) => `<path fill-rule="evenodd" fill="${d.szin.hat}" d="M0 0H${W}V${H}H0ZM${X + R} ${AB_Y}H${X + SZ - R}Q${X + SZ} ${AB_Y} ${X + SZ} ${AB_Y + R}V${AB_Y + AB_H - R}Q${X + SZ} ${AB_Y + AB_H} ${X + SZ - R} ${AB_Y + AB_H}H${X + R}Q${X} ${AB_Y + AB_H} ${X} ${AB_Y + AB_H - R}V${AB_Y + R}Q${X} ${AB_Y} ${X + R} ${AB_Y}Z"/>`
  + [0, 1, 2].map(i => `<circle cx="${n1(560 + 330 * Math.sin(t * 0.7 + i * 2))}" cy="${n1(1610 + 90 * Math.cos(t * 0.9 + i * 2))}" r="${130 + i * 50}" fill="none" stroke="${d.szin.sz}" stroke-width="26" opacity=".14"/>`).join('');
function gomb(d, seg, lt) {
  let m = 62; while (m > 30 && G(seg.url, m) > 700) m -= 2;
  const p = ki((lt - 0.05) / 0.3), y = 1150 + (1 - p) * 60, lukt = 1 + 0.015 * Math.sin(lt * 7);
  return `<g opacity="${p.toFixed(2)}" transform="translate(500 ${n1(y + 60)}) scale(${lukt.toFixed(3)}) translate(-500 ${n1(-y - 60)})"><rect x="130" y="${n1(y)}" width="740" height="120" rx="60" fill="${d.szin.jel}" stroke="#ffffff" stroke-width="8"/><text x="500" y="${n1(y + 60 + m * 0.35)}" text-anchor="middle" font-size="${m}" ${GF} fill="${d.szin.jelSz}">${esc(seg.url)}</text></g>`;
}

/** Fotós jelenet egy pillanata: melyik kép(ek), hol a csúszka, mekkora a nagyítás, látszik-e a körvonal és az ujj. Tiszta függvény. */
export function fotoAllas(id, i, lt, hossz, t = 0) {
  const d = DEMOK[id], kozel = d.kozel || 1.06, lassu = 0.03 * (1 - Math.cos(t * 0.8)) / 2;
  const a = { bal: 'a', jobb: null, v: 0, nagy: 1.0 + lassu, jel: 0, ujj: 0, nyom: 0 };
  if (i === 0) { // az eredmény már az első másodpercben: a csúszka végigsöpör, majd vissza
    const v = lt < 0.25 ? 0 : lt < 1.15 ? be((lt - 0.25) / 0.9) : 1 - be((lt - 1.5) / 0.6);
    return { ...a, bal: 'c', jobb: 'a', v: c01(v) };
  }
  if (i === 1) return { ...a, nagy: 1 + lassu + (kozel - 1) * be(lt / 0.6), ujj: 1 - ki((0.45 - lt) / 0.45), nyom: c01((lt - 0.5) / 0.6), jel: ki((lt - 0.6) / 0.25) };
  if (id === 'kutya') {
    if (i === 2) return { ...a, bal: 'b', jobb: 'a', v: be((lt - 0.1) / 0.7), nagy: 1 + lassu + (kozel - 1) * (1 - be(lt / 0.8)) };
    if (i === 3) return { ...a, bal: 'c', jobb: 'b', v: be((lt - 0.1) / 0.8) };
    return { ...a, bal: 'c' };
  }
  const ki_ = be((lt - 0.5) / 0.5);
  if (i === 2) return { ...a, bal: 'a', fole: 'c', atlatszo: ki_, nagy: lassu + kozel, jel: 1 - ki((lt - 0.45) / 0.3) };
  if (i === 3) return { ...a, bal: 'c', nagy: 1 + lassu + (kozel - 1) * (1 - be(lt / Math.max(0.8, hossz - 0.3))) };
  return { ...a, bal: 'c' };
}

const KEP_W = 1024, KEP_H = 912;
/** A nagyított képkivágás bal felső sarka és mérete a forráskép képpontjaiban (a tárgyra közelít, de nem lóg ki). */
export function kivagas(nagy, cel = [0.5, 0.5]) {
  const w = KEP_W / nagy, h = KEP_H / nagy, l = c01((cel[0] * KEP_W - w / 2) / (KEP_W - w || 1)) * (KEP_W - w), o = c01((cel[1] * KEP_H - h / 2) / (KEP_H - h || 1)) * (KEP_H - h);
  return { l, o, w, h };
}

// ── rajzolt videó-jelenet ───────────────────────────────────────────
const SAVOK = [[0, 7], ['cs', 4], [1, 7], ['cs', 5], [2, 7], ['cs', 3], [3, 7]];   // beszéd / csend, egység
function idosav(y, h, osszehuz, t) {
  const egyseg = SAVOK.reduce((s, [k, n]) => s + (k === 'cs' ? n * (1 - osszehuz) : n), 0), u = (SZ - 48) / egyseg; let x = X + 24, r = `<rect x="${X}" y="${y}" width="${SZ}" height="${h}" fill="#1c1a16"/>`;
  for (const [k, n] of SAVOK) { const w = u * (k === 'cs' ? n * (1 - osszehuz) : n);
    if (k === 'cs') { if (w > 3) r += `<rect x="${n1(x + 2)}" y="${y + 22}" width="${n1(w - 4)}" height="${h - 44}" rx="10" fill="#c5402c" opacity="${n1(0.75 + 0.25 * Math.sin(t * 6))}"/>`; }
    else for (let q = 0; q < n * 2; q++) { const m = (h - 70) * (0.25 + 0.75 * Math.abs(Math.sin(q * 1.7 + k * 2.1)) * (0.75 + 0.25 * Math.sin(t * 9 + q))); r += `<rect x="${n1(x + (q + 0.25) * w / (n * 2))}" y="${n1(y + h / 2 - m / 2)}" width="${n1(w / (n * 4))}" height="${n1(m)}" rx="4" fill="#7fc7a8"/>`; }
    x += w; }
  const px = X + 24 + ((t * 190) % (SZ - 48));
  return r + `<rect x="${n1(px)}" y="${y + 8}" width="6" height="${h - 16}" rx="3" fill="#ffffff"/>`;
}
function videoJelenet(d, p) {
  const { i, lt, t } = p, teto = 436, oh = i === 0 ? 0 : i === 1 ? be((lt - 0.8) / 0.9) : 1, mp = Math.round(42 - 12 * oh);
  let r = idosav(AB_Y + teto, AB_H - teto, oh, t) + `<rect x="750" y="${AB_Y + 24}" width="136" height="60" rx="14" fill="#1c1a16" opacity=".85"/><text x="818" y="${AB_Y + 67}" text-anchor="middle" font-size="38" ${GF} fill="#fff">0:${mp}</text>`;
  if (i >= 2) { const szo = ['Hello', 'and', i === 2 || (i === 3 && lt < 0.75) ? 'welcom' : 'welcome!'], m = 68, ur = 20, sz = szo.map(s => G(s, m)), ossz = sz.reduce((a, b) => a + b, 0) + 2 * ur; let x = 500 - ossz / 2; const y = AB_Y + 395;
    szo.forEach((s, q) => { const b = i === 2 ? ki((lt - 0.25 - q * 0.3) / 0.2) : 1; if (b > 0) {
      if (q === 2 && i === 3 && lt < 1.3) r += `<rect x="${n1(x - 12)}" y="${y - 70}" width="${n1(sz[q] + 24)}" height="92" rx="14" fill="none" stroke="#ffd23f" stroke-width="7"/>`;
      r += `<text x="${n1(x)}" y="${n1(y + (1 - b) * 40)}" opacity="${b.toFixed(2)}" font-size="${m}" ${GF} fill="${q === 2 ? '#ffd23f' : '#ffffff'}" stroke="#111" stroke-width="12" stroke-linejoin="round" paint-order="stroke">${esc(s)}</text>`; } x += sz[q] + ur; });
    if (i === 3) r += ujj(620, y - 20, ki(lt / 0.4) * (1 - c01((lt - 1) / 0.4)), c01((lt - 0.45) / 0.6)); }
  return r;
}
const ujj = (x, y, o, nyom) => o <= 0 ? '' : `<g opacity="${o.toFixed(2)}"><circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(44 + 90 * ki(nyom))}" fill="none" stroke="#fff" stroke-width="10" opacity="${(nyom > 0 ? 1 - nyom : 0).toFixed(2)}"/><circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(44 - 10 * Math.sin(Math.PI * nyom))}" fill="#fff" opacity=".85" stroke="#1b1033" stroke-width="6"/></g>`;

/** A felső SVG-réteg egy pillanata (a tesztnek is). */
export function demoSvg(iv, id, t) {
  const d = DEMOK[id], p = pillanat(iv, t), hossz = p.seg.veg - p.seg.kezd; let b = '';
  if (id === 'video') b += videoJelenet(d, p);
  else {
    const a = fotoAllas(id, p.i, p.lt, hossz, p.t), v = X + SZ * a.v;
    if (a.jobb && a.v > 0.001 && a.v < 0.999) b += `<rect x="${n1(v - 5)}" y="${AB_Y}" width="10" height="${AB_H}" fill="#fff"/><circle cx="${n1(v)}" cy="${AB_Y + 365}" r="40" fill="#fff"/><path d="M${n1(v - 10)} ${AB_Y + 349}l-16 16l16 16M${n1(v + 10)} ${AB_Y + 349}l16 16l-16 16" fill="none" stroke="#1b1033" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (a.ujj) { const k = kivagas(a.nagy, d.cel); b += ujj(X + SZ * (d.cel[0] * KEP_W - k.l) / k.w, AB_Y + AB_H * (d.cel[1] * KEP_H - k.o) / k.h, a.ujj * (1 - c01((p.lt - 1.05) / 0.3)), a.nyom); }
  }
  b += keret(d, p.t) + fejlec(d) + cimsor(d, p.seg, p.t) + (p.seg.url ? gomb(d, p.seg, p.lt) : '');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${b}</svg>`;
}

/** (t) → nyers RGB kocka — ugyanaz a felület, mint a többi rajzolóé (core/motion-reel.js hívja). */
export async function demoRajzolo(sharp, iv, { demo: id }) {
  if (!DEMOK[id]) throw new Error('ismeretlen bemutató: ' + id);
  const d = DEMOK[id], nyers = async s => { const r = await s.raw().toBuffer({ resolveWithObject: true }); return { a: r.data, w: r.info.width, h: r.info.height, c: r.info.channels }; };
  const kep = {};
  if (id === 'video') kep.b = await nyers(sharp(BESZELO.ut).extract(BESZELO.vag).resize(SZ, 436, { fit: 'cover' }).removeAlpha());
  else {
    for (const n of id === 'kutya' ? ['a', 'b', 'c'] : ['a', 'c']) kep[n] = await nyers(sharp(DEMO_MAPPA + `${id}-${n}.jpg`).resize(KEP_W, KEP_H, { fit: 'fill' }).removeAlpha());
    kep.jel = await nyers(sharp(DEMO_MAPPA + `${id}-jel.png`).resize(KEP_W, KEP_H, { fit: 'fill' }).ensureAlpha());
  }
  const S = (k) => sharp(k.a, { raw: { width: k.w, height: k.h, channels: k.c } });
  const ablak = (k, v) => { const l = Math.round(v.l), o = Math.round(v.o); return S(k).extract({ left: l, top: o, width: Math.min(KEP_W - l, Math.round(v.w)), height: Math.min(KEP_H - o, Math.round(v.h)) }).resize(SZ, AB_H, { fit: 'fill' }); };
  const reteg = async (s, left, top) => { const r = await s.raw().toBuffer({ resolveWithObject: true }); return { input: r.data, raw: { width: r.info.width, height: r.info.height, channels: r.info.channels }, left, top }; };
  return async t => {
    const p = pillanat(iv, t), r = [];
    if (id === 'video') r.push(await reteg(S(kep.b), X, AB_Y));
    else {
      const a = fotoAllas(id, p.i, p.lt, p.seg.veg - p.seg.kezd, p.t), v = kivagas(a.nagy, d.cel), px = Math.round(SZ * a.v);
      r.push(await reteg(ablak(kep[a.bal], v), X, AB_Y));
      if (a.jobb && px < SZ) { const e = await ablak(kep[a.jobb], v).raw().toBuffer(); r.push(await reteg(sharp(e, { raw: { width: SZ, height: AB_H, channels: 3 } }).extract({ left: px, top: 0, width: SZ - px, height: AB_H }), X + px, AB_Y)); }
      const halvany = async (k, o) => { const e = await ablak(k, v).ensureAlpha().raw().toBuffer(); for (let q = 3; q < e.length; q += 4) e[q] = Math.round(e[q] * o); r.push({ input: e, raw: { width: SZ, height: AB_H, channels: 4 }, left: X, top: AB_Y }); };
      if (a.fole && a.atlatszo > 0) await halvany(kep[a.fole], a.atlatszo);
      if (a.jel > 0.01) await halvany(kep.jel, a.jel);
    }
    return sharp({ create: { width: W, height: H, channels: 3, background: d.szin.hat } }).composite([...r, { input: Buffer.from(demoSvg(iv, id, t)) }]).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  };
}

/** A kész MP4 (a hang, a kockák és az ffmpeg a core/motion-reel.js-ben). */
export async function demoReel(id, o) {
  const { renderMotionReel } = await import('./motion-reel.js');
  return renderMotionReel(demoSzegmensek(id), { ...o, jelenet: { demo: id } });
}

export default { DEMOK, demoSzegmensek, demoSvg, demoRajzolo, demoReel, fotoAllas, kivagas };
