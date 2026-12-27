// 🎬 Videóvágó — a kész MP4 elkészítése a látogató gépén (2026-12-04).
// A megtartott szakaszokat összefűzi, képkockánként rárajzolja a feliratot, és újrakódolja
// (H.264 + AAC). A forgatás-metaadatot a CanvasSink alkalmazza → a kimenet „egyenes” kockákból áll.
import {
  Input, BlobSource, ALL_FORMATS, CanvasSink,
  Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, EncodedPacketSink, EncodedVideoPacketSource,
  QUALITY_HIGH, QUALITY_MEDIUM, canEncodeAudio
} from './lib/mediabunny.min.mjs';
import { feliratRajzol, aktivSor } from './felirat-rajz.js';
import { hangIllesztes, varratHalk, varratok, hangVeg, pcmSzelet } from './mag.js';
import { eqAlkalmaz } from './eq.js';
import { kepUres } from './szerkeszto-mag.js';
import { mp4Megjegyzes } from './szerkeszto-hatter.js';
import { avccVag, belsoSps, tizenhatra } from './h264-vagas.js';
import { kockak, hangDarabok, hangSav, hangAlak } from './olvaso.js';
import { hangAtalakito } from './hang-atalakit.js';
import { egyformaHang } from './hang-egyforma.js';
import { kepsavLetrehoz } from './kepsav.js';

export const MAX_OLDAL = 1920;   // a hosszabbik oldal felső határa (1080p)

const MAX_FPS = 60;                                  // efölött a gyenge telefon nem bírná
const SZOKASOS_FPS = [15, 24, 25, 30, 50, 60], KOZELI = 0.015;   // a 29,97 és a 23,976 is „30”, „24”
const UGRAS_S = 0.4;                                 // ekkora ugrás a forrásidőben: vágás (a háttércsere maszkja újraindul)
const HATTER_KERES = 3, MIN_EMBER = 0.002;           // ennyi kockánként néz körül új emberért; ekkora részt kitöltő alak már ember
const ZENE_HZ = 48000;                               // a hangsáv mintavétele, ha a videónak nincs hangja, csak a zene szól
const FOLYTATAS_MAX = 2;                             // ennyiszer folytatja ugyanonnan, ha a kódoló vagy a videókártya kiesett
const MAX_CSOMAG = 50000;                            // ennyi kockaidőből már látszik a jellemző (a 3 perces korlát 240 kép/s-nál 43 200)

/** 12-24 (szerkesztő): a képsáv jellemző sebessége a TELJES sávból. A telefon sötétben 15, világosban 30 kép/s-mal vesz fel; az első
 *  120 kocka átlaga (a régi út) sötét kezdetnél 15-öt adott az egész videóra, és minden második kocka kimaradt.
 *  A jellemző köz az, aminél a közök negyede rövidebb: a sűrűbb rész számít (ott veszne el kocka; a ritkábban csak ismétlődik), pár
 *  kiugró köz viszont nem dönt. A körülötte lévők átlaga kiegyenlíti a kerekített és ugráló időbélyegeket. Csak az időket olvassa. */
async function jellemzoFps(vSav, jel) {
  const idok = [];
  for await (const cs of new EncodedPacketSink(vSav).packets(undefined, undefined, { metadataOnly: true })) {
    if (jel && jel.aborted) break;
    if (idok.push(cs.timestamp) >= MAX_CSOMAG) break;
  }
  idok.sort(function (a, b) { return a - b; });   // a csomagok dekódolási sorrendben jönnek
  const kozok = [];
  for (let i = 1; i < idok.length; i++) if (idok[i] - idok[i - 1] > 1e-3) kozok.push(idok[i] - idok[i - 1]);
  if (!kozok.length) return 30;
  kozok.sort(function (a, b) { return a - b; });
  const negyed = kozok[Math.floor(kozok.length / 4)];
  const kore = kozok.filter(function (k) { return Math.abs(k / negyed - 1) < 0.2; });
  const fps = kore.length / kore.reduce(function (s, k) { return s + k; }, 0);
  const szokasos = SZOKASOS_FPS.find(function (f) { return Math.abs(fps / f - 1) <= KOZELI; });
  return Math.min(MAX_FPS, szokasos || Math.ceil(fps - 0.1));   // fölfelé: inkább ismétlődjön egy kocka, mint kimaradjon
}

function parosra(n) { return Math.max(2, Math.round(n / 2) * 2); }   // a H.264 páros méretet kér

// Egy AudioBuffer [i0, i1) mintatartománya (a buffer saját mintáiban).
function hangSzelet(buf, i0, i1) {
  const ki = new AudioBuffer({ length: i1 - i0, numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate });
  for (let c = 0; c < buf.numberOfChannels; c++) ki.copyToChannel(buf.getChannelData(c).subarray(i0, i1), c);
  return ki;
}

// n minta csend (nullák) — a hang késői kezdetének / hézagainak pótlására.
function csendPuffer(n, csatorna, sr) {
  return new AudioBuffer({ length: n, numberOfChannels: csatorna, sampleRate: sr });
}

/** 12-27: a hanghoz legközelebbi alak, amit ez a böngésző kódolni tud (8 kHz-es telefonhang, 96 kHz-es felvevő, 4 csatorna: az AAC nem mindet
 *  vállalja, és eddig az egész videó elbukott rajta). null = nincs hangkódoló. */
async function hangForma({ sr, csat }) {
  for (const codec of ['aac', 'opus']) for (const cs of new Set([csat, Math.min(2, csat), 1])) for (const hz of new Set([sr, 48000, 44100])) {
    if (await canEncodeAudio(codec, { sampleRate: hz, numberOfChannels: cs, bitrate: QUALITY_MEDIUM })) return { codec, sr: hz, csat: cs };
  }
  return null;
}

/**
 * 12-24 (szerkesztő, 🎵 zene): a hangsáv elé kötött gyűjtő, ugyanazzal az add/close felülettel. A videó kész hangja (zajszűrve, hangszínezve)
 * egyetlen pufferbe gyűlik, és a lezáráskor a zenével keverve megy a kódolóba (zene.js zeneKever, korlátozóval).
 * A zene SOSE buktathatja az exportot: hibánál a zene nélküli hang megy tovább, és egyszer szól az `extra.zeneHiba('hiba')`.
 * Ilyenkor is a látogató által beállított hangerővel (gain.video): amit elnémított, az nem kerülhet a megosztott fájlba.
 * A zene.js csak itt, igény szerint töltődik be: a régi lap nem tölti le.
 * @param {AudioBufferSource} cel  a valódi hangsáv
 * @param {number} hosszS  a kész videó hossza (mp)
 * @param {() => Error} megszakitva
 */
function zeneGyujto(cel, hosszS, extra, jel, megszakitva, zeneSr) {
  let hang = null, irt = 0, kell = true;   // hang: a teljes videóhang; null marad, ha a videónak nincs hangja
  const hiba = function (e) {
    console.warn('[kodolo] zene:', e);
    kell = false;
    zeneJelez(extra);
  };
  /** Egy darab a hangsávba. A kevert hang már kész; zene-hiba után itt kapja meg a videó hangja a hangerejét (a darab mindig saját másolat). */
  async function tovabb(buf) {
    const ero = kell ? 1 : extra.zene.gain.video;
    if (!(ero > 0)) return;
    if (ero < 1) for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= ero; }
    await cel.add(buf);
  }
  return {
    async add(buf) {
      if (kell && !hang) {   // előre, a teljes hosszra: darabokat gyűjtve az összefűzéskor kétszer lenne a memóriában
        try { hang = new AudioBuffer({ length: Math.max(1, Math.round(hosszS * buf.sampleRate)), numberOfChannels: buf.numberOfChannels, sampleRate: buf.sampleRate }); } catch (e) { hiba(e); }
      }
      if (!hang) { await tovabb(buf); return; }
      for (let c = 0; c < hang.numberOfChannels; c++) hang.copyToChannel(buf.getChannelData(Math.min(c, buf.numberOfChannels - 1)), c, irt);
      irt += buf.length;
    },
    async close() {
      let ki = hang;
      hang = null;
      if (kell) {
        try {
          const { zeneKever } = await import('./zene.js');
          ki = await zeneKever(ki, hosszS, ki ? ki.sampleRate : zeneSr, extra.zene, jel);
        } catch (e) {
          if (jel && jel.aborted) throw megszakitva();
          hiba(e);
        }
      }
      for (let i = 0; ki && i < ki.length; i += ki.sampleRate) {   // 1 s-os szeletek, megszakítható
        if (jel && jel.aborted) throw megszakitva();
        await tovabb(hangSzelet(ki, i, Math.min(ki.length, i + ki.sampleRate)));
      }
      cel.close();   // zene-hiba után hang nélküli vagy elnémított videónál üres a sáv: a fájlba nem kerül be, a videó néma
    }
  };
}

function zeneJelez(extra) {
  if (typeof extra.zeneHiba === 'function') { try { extra.zeneHiba('hiba'); } catch (e) { /* a jelzés hibája nem állítja meg az exportot */ } }
}

/**
 * @param {File} file
 * @param {{start:number,end:number}[]} megt  a megtartott szakaszok (eredeti idő)
 * @param {{start:number,end:number,szavak:any[]}[]} sorok  feliratsorok a VÁGOTT idővonalon ([] = nincs felirat)
 * @param {'klasszikus'|'doboz'|'nagy'} stilus
 * @param {(arany:number)=>void} onHalad
 * @param {AbortSignal} [jel]  megszakítás (12-06, záró átnézés I5): új javítás / új fájl esetén a futó,
 *   már elavult renderelés leáll — képkockánként figyeljük, és az Output is leáll (nem nő tovább a puffer)
 * @param {{pcm: Float32Array, sampleRate: number}|null} [tisztaHang]  12-07 (zajszűrő): a TISZTÍTOTT hang (monó, az
 *   eredeti idővonalon, 0-tól). Ha megvan, a kimeneti hangsáv ebből készül (az eredeti sáv helyett); a vágás-idővonalat
 *   nem érinti, mert a tisztított hang időben pontosan egyezik az eredetivel (hang.js tisztit). null = az eredeti hang.
 * @param {{hely?: 'lent'|'kozep'|'fent', eq?: number[]|null, eqHiba?: (ok: 'hiba') => void, racs?: (fps: number) => {t:number, forras:number}[],
 *   zene?: object|null, zeneHiba?: (ok: 'hiba') => void, kep?: object|null, hatter?: object|null, nincsEmber?: () => void}} [extra]  12-17 (szerkesztőablak): `hely` = a felirat
 *   helye (nélküle a régi kinézet); `eq` = a hang 5 sávos hangszíne (dB-értékek);
 *   ha van, a hangsáv (eredeti VAGY tisztított) EGY AudioBuffer-be gyűlik, azon fut egyszer az EQ (eq.js eqAlkalmaz → eqRender; darabhatáron nem kattan). Hibánál
 *   a SZŰRETLEN hang megy tovább (az export nem bukik), és `extra.eqHiba('hiba')` szól a felületnek.
 *   Nélküle / üresen / csupa 0 dB-nél a hangút változatlan.
 *   `racs` (12-24, (fps) => { t, forras }[]): a kimeneti kockák ideje és forrásideje. Ezzel minden kockának saját helye van a kódoló
 *   időrácsán, és a vágásnál nem jelenik meg a szomszéd rész képe (szerkeszto-idovonal.js kockaRacs). Nélküle a régi út, változatlanul
 *   (az élő régi lap ezt használja).
 *   `zene` (12-24): a zene.js zeneLeiras() eredménye, UGYANEBBŐL a `megt` listából számolt hosszal. A zene a hangszín UTÁN keveredik a videó
 *   hangjához (zeneGyujto); hang nélküli videó is kap hangsávot. Hibánál `extra.zeneHiba('hiba')`, és a videó hangja
 *   zene nélkül, a beállított hangerővel (gain.video) megy tovább; 0-nál a kész videó néma.
 *   `kep` (12-25): a képjavítás négy értéke (kepjavito.js) vagy null; csak a `racs`-os úton hat, minden kockára a felirat ELŐTT. Ha a
 *   videókártya nem tudja (vagy menet közben végleg kiesik), Error('NINCS_KEPJAVITO') — javítatlan videó nem készül el csendben.
 *   `hatter` (12-27): háttércsere (hatter-panel.js kesz: { hatter, kep, motor, rajz }) vagy null; csak a `racs`-os úton, a képjavítás UTÁN, a
 *   felirat ELŐTT. Ha a felismerő vagy a videókártya kiesik, Error('NINCS_HATTER') — eredeti hátterű videó nem készül el csendben: a
 *   látogató azt hiszi, a szobája nem látszik. `nincsEmber()`: szinte egyetlen kockán sem volt ember, a kész videó csupa háttér.
 *   `jelez(kod, mi, hol)` (12-27): 'serult' = a videó egy része olvashatatlan volt (mi: 'kep', ott a kép áll · 'hang', ott csend van; hol: { tol, ig } a forrás idejében, részenként egyszer) · 'hangNelkul' = a videó hangja nem
 *   olvasható vagy nem kódolható, a kész videóból kimaradt. Mindegyik legfeljebb egyszer.
 * @returns {Promise<Blob>} video/mp4
 */
export async function renderel(file, megt, sorok, stilus, onHalad, jel, tisztaHang, extra = {}) {
  /** Egy próbálkozás saját leállítóval: hibánál a másik szála (pl. a hangé) se dolgozzon tovább a következő próbálkozás alatt. */
  async function proba(kiegeszit) {
    const c = new AbortController(), le = () => c.abort();
    if (jel && jel.aborted) le(); else if (jel) jel.addEventListener('abort', le, { once: true });
    try { return await keszit(kiegeszit, file, megt, sorok, stilus, onHalad, c.signal, tisztaHang, extra); } catch (e) { le(); throw e; } finally { if (jel) jel.removeEventListener('abort', le); }
  }
  try { return await proba(true); } catch (e) {
    if (e.message !== 'NINCS_VAGAS') throw e;
    // ezzel a kódolóval a kép széle nem egészíthető ki: inkább 1 képpontnyi csík, mint hogy ne legyen videó (az első kockánál kiderül)
    console.warn('[kodolo] a kép széle nem egészíthető ki, a régi módon készül');
  }
  return proba(false);
}

async function keszit(kiegeszit, file, megt, sorok, stilus, onHalad, jel, tisztaHang, extra) {
  const megszakitva = () => { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; return e; };
  if (jel && jel.aborted) throw megszakitva();
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const vSav = await input.getPrimaryVideoTrack();
  if (!vSav) throw new Error('NINCS_VIDEO');
  const { sav: aSav, olvashatatlan } = await hangSav(input);
  const szolt = new Set(), jelez = (kod, mi, hol) => { const kulcs = [kod, mi, hol && hol.tol].join(); if (typeof extra.jelez === 'function' && !szolt.has(kulcs)) { szolt.add(kulcs); extra.jelez(kod, mi, hol); } };
  const olvas = (mi) => ({ jel, serult: (tol, ig) => jelez('serult', mi, { tol, ig }) });
  if (olvashatatlan) jelez('hangNelkul');

  const dw = await vSav.getDisplayWidth(), dh = await vSav.getDisplayHeight();
  const arany = Math.min(1, MAX_OLDAL / Math.max(dw, dh));
  // páratlan méretnél (1081×607) a szélső képpontsor marad le: a páros méretre nyújtott kép az egész képen életlenebb lenne
  const vag = !!extra.racs && arany === 1 && Math.min(dw, dh) > 2 && (dw % 2 || dh % 2);
  const w = vag ? dw - dw % 2 : parosra(dw * arany), h = vag ? dh - dh % 2 : parosra(dh * arany);
  let fps = 30;
  if (extra.racs) { try { fps = await jellemzoFps(vSav, jel); } catch (e) { /* marad 30 */ } }
  else try { const st = await vSav.computePacketStats(120); if (st.averagePacketRate > 0) fps = Math.min(60, Math.round(st.averagePacketRate)); } catch (e) { /* marad 30 */ }

  // 12-27 (zöld csík): a H.264 16-os tömbökben tárol. 1080-nál a videókártya kódolója a hiányzó 8 képpontot nullával (zöld) tölti ki, és
  // lejátszáskor ebből 1 képpontnyi a kép szélére szivárog. Ezért a vászon 16-ra kiegészített, a szélén túl a szélső képponttal
  // kitöltve (szegely); a látható méret a leírásba kerül (vagas). A régi lap útja (nincs `racs`) változatlan.
  const kiegeszitve = kiegeszit && !!extra.racs, kw = kiegeszitve ? tizenhatra(w) : w, kh = kiegeszitve ? tizenhatra(h) : h, kell = kw !== w || kh !== h;
  const ujVaszon = (a, b) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(a, b) : Object.assign(document.createElement('canvas'), { width: a, height: b }));
  const vaszon = ujVaszon(kw, kh);
  // 12-24: rácsos úton (szerkesztő) a vászon a processzoré. Mérve (Chrome, Intel grafika): a videókártyán lévő vászonról néha TELJESEN
  // FEKETE kocka került a kész fájlba (1–8 db / 370, terhelés alatt); így 6 mérésből egyszer sem, és nem lassabb.
  const ctx = vaszon.getContext('2d', extra.racs ? { willReadFrequently: true } : undefined);
  let vagva = !kell, vagasHiba = false, kepkodolo = false;
  function vagas(csomag, meta) {
    if (belsoSps(csomag.data)) vagasHiba = true;
    const d = meta && meta.decoderConfig;
    if (!d) return;
    try { d.description = avccVag(d.description, w, h); d.codedWidth = d.displayAspectWidth = w; d.codedHeight = d.displayAspectHeight = h; vagva = true; } catch (e) { vagasHiba = true; console.warn('[kodolo] vágás:', e); }
  }
  const jobb = kw > w ? ctx.createImageData(kw - w, h) : null, also = kh > h ? ctx.createImageData(kw, kh - h) : null;
  /** A kép szélén túli pár képpont a szélső képpont színével. Csak ezt írja: az egész kép másolása telefonon kockánként 3–19 ms volt. */
  function szegely() {
    if (jobb) {
      const n = kw - w, be = new Uint32Array(ctx.getImageData(w - 1, 0, 1, h).data.buffer), ki = new Uint32Array(jobb.data.buffer);
      for (let y = 0; y < h; y++) ki.fill(be[y], y * n, y * n + n);
      ctx.putImageData(jobb, w, 0);
    }
    if (also) {
      const be = new Uint32Array(ctx.getImageData(0, h - 1, kw, 1).data.buffer), ki = new Uint32Array(also.data.buffer);
      for (let y = 0; y < kh - h; y++) ki.set(be, y * kw);
      ctx.putImageData(also, 0, h);
    }
  }
  async function kockaKi(t, tartam) {
    if (kell) szegely();
    try { await vForras.add(t, tartam); } catch (e) { kepkodolo = true; throw e; }
    if (vagasHiba) throw new Error('NINCS_VAGAS');
  }
  // 🌗 még az output.start() előtt: hibánál nincs mit leállítani. A régi lap nem tölti le a modult.
  let kep = extra.racs && !kepUres(extra.kep) ? (await import('./kepjavito.js')).kepjavitoLetrehoz(w, h) : null;
  if (!kep && !kepUres(extra.kep)) throw new Error('NINCS_KEPJAVITO');
  const hatter = extra.racs && extra.hatter && extra.hatter.motor ? { rajz: extra.hatter.rajz(w, h), koveto: extra.hatter.motor.koveto(HATTER_KERES), ember: 0, forras: -1 } : null;
  if (extra.hatter && !(hatter && hatter.rajz)) { if (kep) kep.lezar(); throw new Error('NINCS_HATTER'); }
  const elenged = () => { if (kep) kep.lezar(); if (hatter) hatter.rajz.lezar(); };
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  // a szerkesztőben a kész kockák folyamatosan a fájlba kerülnek, és kiesésnél onnan folytatódik (kepsav.js); a régi lap közvetlenül ír
  const beall = { codec: 'avc', bitrate: QUALITY_HIGH }, racs = extra.racs ? extra.racs(fps) : null, celSav = racs ? new EncodedVideoPacketSource('avc') : null;
  const vForras = racs ? kepsavLetrehoz({ cel: celSav, vaszon, racs, fps, beall, csomagra: (p, meta) => { if (kell) vagas(p, meta); } }) : new CanvasSource(vaszon, beall);
  output.addVideoTrack(celSav || vForras, { frameRate: fps });
  let aForras = null, atalakit = null, hangBe = null, hangSr = ZENE_HZ;
  if (aSav || extra.zene) {
    const tiszta = aSav && tisztaHang && tisztaHang.pcm && tisztaHang.pcm.length;
    if (aSav) hangBe = tiszta ? { sr: tisztaHang.sampleRate, csat: 1 } : await hangAlak(aSav, jel);
    const forma = await hangForma({ sr: hangBe ? hangBe.sr : ZENE_HZ, csat: extra.zene ? 2 : hangBe.csat });   // a zene sztereóra bővítheti a sávot
    if (forma) {
      aForras = new AudioBufferSource({ codec: forma.codec, bitrate: QUALITY_MEDIUM });
      output.addAudioTrack(aForras);
      hangSr = forma.sr;
      const ki = hangBe && { sr: forma.sr, csat: Math.min(hangBe.csat, forma.csat) };
      if (ki && (ki.sr !== hangBe.sr || ki.csat !== hangBe.csat)) atalakit = hangAtalakito(hangBe, ki);
    } else {   // nincs hangkódoló: a kész videó néma
      if (extra.zene) zeneJelez(extra);
      if (aSav) jelez('hangNelkul');
    }
  }
  // 12-06 (M3): az MI-megjegyzés csak akkor kerül a fájlba, ha tényleg van felirat, ill. (12-27) cserélt háttér
  const megjegyzes = mp4Megjegyzes(sorok.length > 0, !!hatter);
  if (megjegyzes) output.setMetadataTags({ comment: megjegyzes });
  try { await output.start(); } catch (e) { elenged(); throw e; }
  // megszakításkor az Output azonnal leáll: a függő add()-ok felszabadulnak, a puffer eldobódik
  const leall = () => { if (racs) vForras.megall(); output.cancel().catch(function () { /* már leállt */ }); };
  if (jel) jel.addEventListener('abort', leall, { once: true });

  const osszHossz = megt.reduce(function (s, d) { return s + (d.end - d.start); }, 0) || 1;
  if (aForras && extra.zene) aForras = zeneGyujto(aForras, osszHossz, extra, jel, megszakitva, hangSr);   // a hangszálak ugyanúgy írnak bele
  const kepMeret = { width: w, height: h, fit: 'contain', poolSize: 2, ...(vag ? { crop: { left: 0, top: 0, width: w, height: h } } : {}) };

  /** Hol az ember az eredeti kockán. */
  function hatterMaszk(kocka, forras) {
    try {
      const m = hatter.koveto.maszk(kocka, hatter.forras < 0 || forras < hatter.forras || forras - hatter.forras > UGRAS_S);
      hatter.forras = forras;
      if (m.arany > MIN_EMBER) hatter.ember++;
      return m;
    } catch (e) {
      if (jel && jel.aborted) throw megszakitva();
      console.warn('[kodolo] háttér:', e);
      throw new Error('NINCS_HATTER');
    }
  }

  /** A kiolvasott kocka (pontosan w×h) javítva, új háttérrel. A videókártyán marad, a vászonra csak a kész kép kerül: a nyers kocka
   *  külön átmásolása telefonon kockánként ~75 ms volt (12-27). Ha a kártya kiesik, megvárjuk (~3 s): egy érintetlen kocka villanna. */
  async function javitott(kocka, forras) {
    const maszk = hatter ? hatterMaszk(kocka, forras) : null;
    let javult = false;
    for (let i = 0; i < 30; i++) {
      if (jel && jel.aborted) throw megszakitva();
      const j = kep ? kep.rajzol(kocka, extra.kep) : kocka;
      javult = !!j;
      const v = j && hatter ? hatter.rajz.rajzol(j, maszk, extra.hatter.hatter, extra.hatter.kep) : j;
      if (v) return v;
      await new Promise(function (r) { setTimeout(r, 100); });
    }
    throw new Error(javult ? 'NINCS_HATTER' : 'NINCS_KEPJAVITO');
  }

  /** Egyenletes rácson: minden kimeneti kocka a saját forrásidejének képét kapja. */
  async function kepRacson() {
    const elso = await vSav.getFirstTimestamp();   // későn kezdődő képsávnál az első kocka tölti ki az elejét
    const idok = racs.map(function (x) { return Math.max(x.forras, elso); });
    let n = 0, legtovabb = 0, honnan = -1, proba = 0;
    for (;;) {
      try {
        for await (const k of kockak(vSav, kepMeret, idok.slice(n), olvas('kep'))) {
          if (jel && jel.aborted) throw megszakitva();
          const { t, forras } = racs[n];
          if (k) ctx.drawImage(kep || hatter ? await javitott(k, forras) : k, 0, 0, w, h);
          if (sorok.length) feliratRajzol(ctx, aktivSor(sorok, t), t, stilus, w, h, extra.hely);
          await kockaKi(t, 1 / fps);
          legtovabb = Math.max(legtovabb, ++n);
          onHalad(Math.min(0.999, legtovabb / racs.length));   // folytatásnál a százalék nem ugrik vissza
        }
        try { await vForras.vege(); } catch (e) { kepkodolo = true; throw e; }
        break;
      } catch (e) {
        if (jel && jel.aborted) throw megszakitva();
        const kartya = /^NINCS_(HATTER|KEPJAVITO)$/.test(e.message);
        if (!vagva || vagasHiba || !(kartya || (kepkodolo && vForras.indult())) || e.message === 'NINCS_FOLYTATAS') throw e;
        n = vForras.vissza();
        proba = n > honnan ? 1 : proba + 1;
        honnan = n;
        if (proba > FOLYTATAS_MAX) throw e;
        console.warn('[kodolo] folytatás a(z) ' + n + '. kockától:', e);
        kepkodolo = false;
        await kartyaUjra(e);
      }
    }
    if (hatter && hatter.ember < racs.length * 0.03 && extra.nincsEmber) extra.nincsEmber();
  }

  /** A videókártya részei újra: egy elveszett vászon nem mindig éled fel, új viszont kérhető. */
  async function kartyaUjra(e) {
    if (kep) {
      kep.lezar();
      kep = (await import('./kepjavito.js')).kepjavitoLetrehoz(w, h);
      if (!kep) throw e;
    }
    if (!hatter) return;
    hatter.rajz.lezar();
    const motor = e.message === 'NINCS_HATTER' && extra.hatter.ujMotor ? await extra.hatter.ujMotor(jel) : extra.hatter.motor;
    if (jel && jel.aborted) throw megszakitva();
    const rajz = motor && extra.hatter.rajz(w, h);
    if (!rajz) throw e;
    Object.assign(hatter, { rajz, koveto: motor.koveto(HATTER_KERES), forras: -1 });
    extra.hatter.motor = motor;
  }

  async function kepSzal() {
    if (racs) return kepRacson();
    const kepek = new CanvasSink(vSav, kepMeret);
    let eltolas = 0, utolso = -1;
    for (const d of megt) {
      for await (const k of kepek.canvases(d.start, d.end)) {
        if (jel && jel.aborted) throw megszakitva();   // a for-await kilépése a dekódolót is lezárja
        let t = eltolas + Math.max(0, k.timestamp - d.start);
        if (t <= utolso) t = utolso + 1e-4;          // szigorúan növekvő időbélyeg
        const tartam = Math.max(1 / 240, Math.min(k.duration, d.end - k.timestamp));
        ctx.drawImage(k.canvas, 0, 0, w, h);
        if (sorok.length) feliratRajzol(ctx, aktivSor(sorok, t), t, stilus, w, h, extra.hely);
        await kockaKi(t, tartam);
        utolso = t;
        onHalad(Math.min(0.999, (t + tartam) / osszHossz));
      }
      eltolas += d.end - d.start;
    }
    vForras.close();
  }

  // 12-17 (hangszín): a két hangszál (eredeti / tisztított) EGY közös kimeneten át ír az aForras-ba.
  // EQ nélkül a hangKi azonnal továbbad (a régi út, változatlanul); EQ-val egy AudioBuffer-be gyűjt,
  // és a hangLezar fut le egyszer az EQ-val (eqAlkalmaz) — mindkét ág ugyanazon a ponton, nem csak az egyiken.
  const eqDb = Array.isArray(extra.eq) && extra.eq.some(function (v) { return Number.isFinite(Number(v)) && Number(v) !== 0; }) ? extra.eq : null;
  const eqGyujto = [];
  async function hangKi(buf) {
    if (!atalakit) return hangTovabb(buf);
    const l = [];
    for (let c = 0; c < buf.numberOfChannels; c++) l.push(buf.getChannelData(c));
    await hangTovabb(puffer(atalakit.ad(l)));
  }
  /** Az átalakított csatornák egy pufferben; null, ha még nincs kész minta. */
  function puffer(l) {
    if (!l[0].length) return null;
    const b = new AudioBuffer({ length: l[0].length, numberOfChannels: l.length, sampleRate: hangSr });
    l.forEach(function (d, c) { b.copyToChannel(d, c); });
    return b;
  }
  async function hangTovabb(buf) {
    if (!buf) return;
    if (!eqDb) { await aForras.add(buf); return; }
    eqGyujto.push(buf);
  }
  const varrat = varratok(megt);
  /** A vágott hang egy darabja a varratoknál elhalkítva; pos: a k. szakaszon belül. */
  function halkVarrat(buf, pos, n, k) {
    varratHalk(Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c)), pos, n, buf.sampleRate, varrat[k]);
    return buf;
  }
  // Egy puffer 1 s-os szeletekben az aForras-ba (megszakítható).
  async function szeletKi(buf) {
    const sr = buf.sampleRate;
    for (let i = 0; i < buf.length; i += sr) {   // 1 s-os szeletek, mint a tisztított hangnál
      if (jel && jel.aborted) throw megszakitva();
      await aForras.add(hangSzelet(buf, i, Math.min(buf.length, i + sr)));
    }
  }
  async function hangLezar() {
    if (atalakit) await hangTovabb(puffer(atalakit.vege()));
    if (eqDb && eqGyujto.length) {
      // az EQ SOSE buktathatja az exportot: hibánál (pl. memória) a szűretlen hang megy tovább,
      // az okot az extra.eqHiba('hiba') jelzi a felületnek (a megszakítás viszont megszakít)
      const r = await eqAlkalmaz(eqGyujto, eqDb, jel);
      if (jel && jel.aborted) throw megszakitva();
      if (r.ok && typeof extra.eqHiba === 'function') { try { extra.eqHiba(r.ok); } catch (e) { /* a jelzés hibája nem állítja meg az exportot */ } }
      for (const b of r.lista) await szeletKi(b);
    }
    await aForras.close();   // zenénél itt fut a keverés
  }

  // A tisztított hang: a megtartott szakaszok mintái közvetlenül a tisztított PCM-ből (1 s-os darabokban).
  async function tisztaHangSzal() {
    const sr = tisztaHang.sampleRate, pcm = tisztaHang.pcm;
    let kum = 0;
    for (const [k, d] of megt.entries()) {
      const n = Math.round((kum + d.end - d.start) * sr) - Math.round(kum * sr);   // ugyanaz a kumulatív kerekítés, mint lent
      kum += d.end - d.start;
      const S = Math.round(d.start * sr);
      for (let i = S; i < S + n; i += sr) {
        if (jel && jel.aborted) throw megszakitva();
        const j = Math.min(S + n, i + sr);
        const buf = new AudioBuffer({ length: j - i, numberOfChannels: 1, sampleRate: sr });
        buf.copyToChannel(pcmSzelet(pcm, i, j), 0);
        await hangKi(halkVarrat(buf, i - S, n, k));
      }
    }
    await hangLezar();
  }

  async function hangSzal() {
    if (!aForras) return;
    if (!aSav) return hangLezar();   // a videónak nincs hangja: csak a zene szól
    if (tisztaHang && tisztaHang.pcm && tisztaHang.pcm.length) return tisztaHangSzal();
    const { sr, csat } = hangBe;
    let kum = 0;   // a kimenet eddigi hossza (s) — a mintaszám kumulatívan kerekítve, hogy ne halmozódjon a hiba
    for (const [k, d] of megt.entries()) {
      // 12-05 (átnézés): a hang az IDŐBÉLYEG szerint kerül a kimenetbe (hangIllesztes, tiszta, Node-teszttel):
      // a hangsáv késői kezdete / egy hézag csenddel pótolódik, a túllógó rész levágódik, így minden szakasz
      // hangja pontosan a kép hosszával egyezik, és a vágások után sem csúszik el semmi.
      const n = Math.round((kum + d.end - d.start) * sr) - Math.round(kum * sr);
      kum += d.end - d.start;
      const S = Math.round(d.start * sr), E = S + n;
      let kurzor = S;
      for await (const b of egyformaHang(hangDarabok(aSav, d.start, d.end, olvas('hang')), hangBe)) {
        if (jel && jel.aborted) throw megszakitva();
        const p = hangIllesztes(kurzor, Math.round(b.timestamp * sr), b.buffer.length, S, E);
        if (p.nulla > 0) await hangKi(csendPuffer(p.nulla, csat, sr));
        if (p.ig > p.tol) await hangKi(halkVarrat(hangSzelet(b.buffer, p.tol, p.ig), p.kurzor - (p.ig - p.tol) - S, n, k));
        kurzor = p.kurzor;
      }
      const hiany = hangVeg(kurzor, E);
      if (hiany > 0) await hangKi(csendPuffer(hiany, csat, sr));
    }
    await hangLezar();
  }

  try {
    await Promise.all([kepSzal(), hangSzal()]);
    if (jel && jel.aborted) throw megszakitva();
    try { await output.finalize(); } catch (e) { kepkodolo = true; throw e; }
    if (!vagva || vagasHiba) throw new Error('NINCS_VAGAS');   // rövid videónál a kódoló csak a végén ad csomagot
  } catch (e) {
    leall();
    if (jel && jel.aborted) throw megszakitva();
    // még egy csomag sem jött ki: lehet, hogy a kódoló a kiegészített méretet nem vállalja
    throw kepkodolo && !vagva && !/^NINCS_/.test(e.message) ? new Error('NINCS_VAGAS') : e;
  } finally {
    if (jel) jel.removeEventListener('abort', leall);
    elenged();
  }
  onHalad(1);
  return new Blob([target.buffer], { type: 'video/mp4' });
}
