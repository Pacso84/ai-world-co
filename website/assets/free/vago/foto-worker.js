// 📷 Fotó mód — a kijelölő modell (SlimSAM) Web Workerben (2026-12-25). A kép a látogató gépén marad: a hálózaton csak a modell
// (Hugging Face, rögzített változat) és az ellenőrzött futtató kód (tf-konyvtar.js) jön le, az első használatkor.
//
// be:  { tipus: 'kep', W, H, px }                 a kép (≤ 1024 px) RGBA-ban → előkészítés (képenként egyszer, a leglassabb lépés)
//      { tipus: 'tema', id, W, H, px }             a fő téma EGÉSZE (U-2-Net kicsi változata, 4,6 MB) — az előkészítés nélkül is megy; utána felszabadul
//      { tipus: 'targy', id, W, H, px }            megnevezett, egész tárgyak (33 MB) — az előkészítés nélkül is megy; utána felszabadul
//      { tipus: 'reszek', id, tema }               a téma darabjai és a különálló tárgyak; tema nélkül a régi, egész képes keresés
//      { tipus: 'pont', id, x, y }                 egy koppintás (0..1)
//      { tipus: 'ember', id, W, H, px }            az ember(ek) kijelölése (MODNet) — a kép előkészítése nélkül is megy; utána a modell felszabadul
// ki:  { tipus: 'halad', fazis: 'letoltes'|'elokeszit'|'keres', szazalek|null } · { tipus: 'kepKesz' }
//      { tipus: 'reszek', id, reszek: [{ m, darab }] } · { tipus: 'tema', id, m } (m: null, ha nincs) · { tipus: 'pont', id, jeloltek: [jelolt()] } · { tipus: 'ember', id, m } (m: null, ha nincs ember a képen) · { tipus: 'targy', id, targyak: [{ kulcs, m }] } · { tipus: 'hiba', id, uzenet }
import { konyvtar } from './tf-konyvtar.js';
import { racs, pontKell, jelolt, maszkMeret, reszek, mattMaszk, vanEmber, temaBemenet, temaMaszk, temaPontok, darabKell, temaReszei } from './foto-mag.js';
import { targyak } from './foto-targy.js';

const MODELL = 'Xenova/slimsam-77-uniform', VALTOZAT = '5850ab45f587c112167512ffef949107115e26a0';   // Apache-2.0
const EMBER = 'Xenova/modnet', EMBER_VALTOZAT = 'fa2fa546052fba4c08921230a26cc69a333fca12';   // Apache-2.0
const TEMA = 'BritishWerewolf/U-2-Netp', TEMA_VALTOZAT = '7112208dbac3a3642496c8d54e2f0f9bb3dc1dc8', TEMA_N = 320;   // Apache-2.0
const TARGY = 'Younicorn/rf-detr-seg-small-ONNX', TARGY_VALTOZAT = '6d296b3922367529922291eb5497791f6e1ee40a', TARGY_N = 384;   // RF-DETR-Seg, Apache-2.0
const RACS = 6, KEP = 1024;
let modell = null, jelen = null;   // jelen: { emb, mw, mh } — a mostani kép előkészítve

/** A letöltés haladása az összes modellfájlból; ossz: a várható méret (a fájlok nem egyszerre jelentkeznek). */
function haladas(varhato) {
  const f = {};
  return (p) => {
    if (p.status !== 'progress' || !p.file || !/\.onnx$/.test(p.file)) return;
    f[p.file] = [p.loaded || 0, p.total || 0];
    const [k, o] = Object.values(f).reduce((a, x) => [a[0] + x[0], a[1] + x[1]], [0, 0]);
    postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek: o ? Math.min(99, Math.floor(100 * k / Math.max(o, varhato))) : null });
  };
}

async function betolt() {
  if (modell) return modell;
  const { SamModel, AutoProcessor, RawImage, Tensor } = await konyvtar(), progress_callback = haladas(13.7e6);
  const opc = { revision: VALTOZAT };
  const [sam, elo] = await Promise.all([SamModel.from_pretrained(MODELL, { ...opc, dtype: 'q8', device: 'wasm', progress_callback }), AutoProcessor.from_pretrained(MODELL, opc)]);
  modell = { sam, elo, RawImage, Tensor };
  return modell;
}

async function kep({ W, H, px }) {
  jelen = null;
  postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek: null });
  const { sam, elo, RawImage } = await betolt();
  postMessage({ tipus: 'halad', fazis: 'elokeszit', szazalek: null });
  const be = await elo(new RawImage(px, W, H, 4).rgb());
  const emb = await sam.get_image_embeddings(be), [mh, mw] = be.reshaped_input_sizes[0];
  jelen = { emb, mw, mh };
  postMessage({ tipus: 'kepKesz' });
}

/** Egy pont a modellnek → a három nagyságú maszk (rész, nagyobb rész, egész), a kép valódi oldalarányára vágva. */
async function kerdez(x, y) {
  const { sam, Tensor } = modell, { emb, mw, mh } = jelen;
  const o = await sam({ ...emb, input_points: new Tensor('float32', Float32Array.from([x * mw, y * mh]), [1, 1, 1, 2]), input_labels: new Tensor('int64', BigInt64Array.from([1n]), [1, 1, 1]) });
  const [, , db, h, w] = o.pred_masks.dims, D = o.pred_masks.data, iou = o.iou_scores.data, H = Math.round(h * mh / KEP), W = Math.round(w * mw / KEP);
  return Array.from({ length: db }, (_, j) => {
    const d = new Float32Array(W * H);
    for (let s = 0; s < H; s++) d.set(D.subarray((j * h + s) * w, (j * h + s) * w + W), s * W);
    return { m: { d, w: W, h: H }, iou: iou[j] };
  });
}

async function keres({ id, tema }) {
  const lista = [], ter = tema ? maszkMeret(tema).ter : 0, p = tema ? temaPontok(tema) : { be: [], ki: racs(RACS) }, pontok = p.be.concat(p.ki);
  for (let i = 0; i < pontok.length; i++) {
    if (!(i < p.be.length ? darabKell(pontok[i], lista, ter) : pontKell(pontok[i], lista))) continue;
    for (const k of await kerdez(...pontok[i])) { const j = jelolt(k.m, k.iou); if (j) lista.push(j); }
    postMessage({ tipus: 'halad', fazis: 'keres', szazalek: Math.floor(100 * i / pontok.length) });
  }
  const t = tema ? temaReszei(lista, tema) : null;
  postMessage({ tipus: 'reszek', id, reszek: t ? t.darabok.map((r) => ({ m: r.m, darab: true })).concat(t.kulsok.map((r) => ({ m: r.m, darab: false }))) : reszek(lista).filter((r) => !r.hatter).map((r) => ({ m: r.m, darab: false })) });
}

async function tema({ id, W, H, px }) {
  postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek: null });
  const { AutoModel, Tensor } = await konyvtar(), mod = await AutoModel.from_pretrained(TEMA, { revision: TEMA_VALTOZAT, dtype: 'fp32', device: 'wasm', progress_callback: haladas(4.6e6) });
  try {
    postMessage({ tipus: 'halad', fazis: 'tema', szazalek: null });
    const ki = Object.values(await mod({ [Object.values(mod.sessions)[0].inputNames[0]]: new Tensor('float32', temaBemenet(px, W, H, TEMA_N), [1, 3, TEMA_N, TEMA_N]) }))[0];
    postMessage({ tipus: 'tema', id, m: temaMaszk(ki.data.slice(0, TEMA_N * TEMA_N), TEMA_N, TEMA_N) });
  } finally { await mod.dispose(); }
}

async function targy({ id, W, H, px }) {
  postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek: null });
  const { AutoModel, Tensor } = await konyvtar(), mod = await AutoModel.from_pretrained(TARGY, { revision: TARGY_VALTOZAT, dtype: 'fp32', model_file_name: 'model_q8', device: 'wasm', progress_callback: haladas(33.2e6) });   // a q8-as fájl neve eltér a könyvtár szokásától
  try {
    postMessage({ tipus: 'halad', fazis: 'keres', szazalek: null });
    const { logits, pred_masks } = await mod({ pixel_values: new Tensor('float32', temaBemenet(px, W, H, TARGY_N, 255), [1, 3, TARGY_N, TARGY_N]) }), [, Q, C] = logits.dims, [h, w] = pred_masks.dims.slice(-2);
    postMessage({ tipus: 'targy', id, targyak: targyak({ logits: logits.data, maszkok: pred_masks.data, Q, C, w, h }) });
  } finally { await mod.dispose(); }
}

async function pont({ id, x, y }) {
  const mind = await kerdez(x, y);
  let jo = mind.map((k) => jelolt(k.m, k.iou)).filter(Boolean);
  // a látogató ide mutatott: bizonytalan találatból is a legjobbat kapja, nem semmit
  if (!jo.length) { const l = mind.reduce((a, b) => (b.iou > a.iou ? b : a)), s = maszkMeret(l.m); if (s.px) jo = [{ m: l.m, iou: l.iou, ...s, jo: l.iou * s.stabil }]; }
  postMessage({ tipus: 'pont', id, jeloltek: jo });
}

async function ember({ id, W, H, px }) {
  postMessage({ tipus: 'halad', fazis: 'letoltes', szazalek: null });
  const { AutoModel, AutoProcessor, RawImage } = await konyvtar(), opc = { revision: EMBER_VALTOZAT };
  const [mod, elo] = await Promise.all([AutoModel.from_pretrained(EMBER, { ...opc, dtype: 'q8', device: 'wasm', progress_callback: haladas(6.3e6) }), AutoProcessor.from_pretrained(EMBER, opc)]);
  try {
    postMessage({ tipus: 'halad', fazis: 'ember', szazalek: null });
    const { pixel_values } = await elo(new RawImage(px, W, H, 4).rgb()), ki = (await mod({ input: pixel_values })).output, [h, w] = ki.dims.slice(-2);
    postMessage({ tipus: 'ember', id, m: vanEmber(ki.data) ? mattMaszk(ki.data, w, h) : null });
  } finally { await mod.dispose(); }
}

let sor = Promise.resolve();   // egyszerre egy kérés fut (a modell nem párhuzamos)
addEventListener('message', ({ data }) => {
  sor = sor.then(() => {
    if (data.tipus === 'kep') return kep(data);
    if (data.tipus === 'ember') return ember(data);
    if (data.tipus === 'tema') return tema(data);
    if (data.tipus === 'targy') return targy(data);
    if (!jelen) throw new Error('NINCS_KEP');
    return data.tipus === 'reszek' ? keres(data) : pont(data);
  }).catch((e) => postMessage({ tipus: 'hiba', id: data.id, uzenet: String((e && e.message) || e) }));
});
