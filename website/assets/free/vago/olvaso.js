// 🎬 Szerkesztőablak — hibatűrő kép- és hangolvasás (2026-12-27).
// MIÉRT VAN: egyetlen sérült csomag, a videókártyának ismeretlen képméret, egy menet közben elvett dekódoló vagy egy félbeszakadt fájl miatt
// az egész videó elbukott, pedig a többi része ép (mérések: memoria/reports/nema-video). A könyvtár dekódolója hibánál azonnal dob, és a
// sorban álló kész kockákat is eldobja; itt ugyanattól a kért kockától folytatjuk, és csak az marad ki, ami tényleg olvashatatlan.
import { CanvasSink, AudioBufferSink, EncodedPacketSink } from './lib/mediabunny.min.mjs';

const UJRA_MAX = 3;          // ennyiszer próbáljuk egy helyben újra az elvett dekódolót, és ennyi hibát nézünk el a videókártyának
const FOLYTATAS_S = 0.5;     // ennél nagyobb ugrás: másik jelenet, az utolsó kép nem tartható ki rá
const ATMENET_S = 0.3;       // a kitartott kép ennyi idő alatt olvad át a következő ép képbe
const RITKA_KULCS_S = 2;     // ha ennél messzebb van a következő kulcskocka, előbb a rossz csomagok átugrását próbáljuk
const LEPES_DB = 32;         // a hibás kockát ekkora lépésekkel közelítjük: a dekódoló ennél nem jár jóval előrébb
const ABLAK_S = 0.25, RAFUTAS_S = 0.06, JO_ABLAK = 8;   // sérült hang: ekkora részek; a dekódoló bemelegedése; ennyi jó rész után újra egyben
const HALK_S = 0.005;        // a kieső hang szélén ennyi idő alatt halkul el és jön vissza (különben kattan)

export function megallt(jel) { if (jel && jel.aborted) { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; throw e; } }
/** A rendszer vette el a dekódolót (háttérbe tett lap, sok megnyitott videó): a fájl ép. */
const elvett = (e) => /InvalidState|QuotaExceeded|reclaim/i.test(e.name + ' ' + e.message);
/** Maga a fájl tűnt el vagy zárult el: itt nincs mit átugrani. */
export const eltunt = (e) => /NotReadable|NotFound|NotAllowed|Security/.test(e.name);
const CSAK_IDO = { metadataOnly: true };

/** Ugyanaz a sáv a megadott csomagok nélkül (a könyvtár belső olvasóján át: 1.66.5-höz kötve, a teszt a valódi könyvtárral őrzi). */
export function savNelkul(sav, kihagy) {
  const b = sav._backing;
  const kov = async (p, o) => { let q = p; do q = await b.getNextPacket(q, o); while (q && kihagy.has(q.timestamp)); return q; };
  const itt = async (t, o) => { let q = await b.getPacket(t, o); while (q && kihagy.has(q.timestamp)) q = await b.getPacket(q.timestamp - 1e-6, o); return q; };
  const sajat = { getNextPacket: kov, getPacket: itt };
  return Object.create(sav, { _backing: { value: new Proxy(b, { get: (o, k) => sajat[k] || (typeof o[k] === 'function' ? o[k].bind(o) : o[k]) }) } });
}

/** a → b átmenet x (0–1) állásnál, a közös vásznon; null = itt nincs vászon. */
function keveres(a, b, x, hova) {
  const v = hova || (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(a.width, a.height) : Object.assign(document.createElement('canvas'), { width: a.width, height: a.height }));
  const c = v.getContext('2d');
  c.globalAlpha = 1;
  c.drawImage(a, 0, 0);
  c.globalAlpha = x;
  c.drawImage(b, 0, 0);
  return v;
}

/**
 * A kért időpontok képei, ugyanannyi és ugyanabban a sorrendben. Az időpontok visszafelé is ugorhatnak (átrendezett darabok).
 * Olvashatatlan résznél a kép áll, és a rész végén átolvad a következő ép képbe. Hibát csak akkor dob, ha semmi nem olvasható, vagy a fájl eltűnt.
 * @param {object} meret  a CanvasSink méretei (width, height, fit, poolSize)
 * @param {{jel?: AbortSignal, serult?: (tol: number, ig: number) => void}} [opc]  serult: minden olvashatatlan részről egyszer szól, a forrás idejében
 */
export async function* kockak(sav, meret, idok, { jel, serult } = {}) {
  const rossz = [];   // { tol, ig, kep, kepIdo }: olvashatatlan részek a forrás idejében; kep: az első ép kép a rész után
  let i = 0, utolso = null, utolsoIdo = 0, utolsoVeg = 0, kartyaHiba = 0, elvettDb = 0, elsoHiba = null;
  let forras = sav, vanSzoftver = null, probalt = null, vaszon = null;
  const kihagyott = new Set();   // átugrott csomagok ideje (ritka kulcskockánál)

  /** Van-e szoftveres dekódoló? A HEVC-nek (iPhone) a legtöbb gépen nincs: ott minden a videókártyán megy. */
  async function szoftver() {
    if (vanSzoftver === null) {
      vanSzoftver = true;
      try { if (typeof VideoDecoder !== 'undefined') vanSzoftver = (await VideoDecoder.isConfigSupported({ ...await sav.getDecoderConfig(), hardwareAcceleration: 'prefer-software' })).supported !== false; } catch (e) { /* majd a próba megmondja */ }
    }
    return vanSzoftver;
  }
  const sink = (s, m, szoftveres) => new CanvasSink(s, szoftveres ? { ...m, decoderOptions: { hardwareAcceleration: 'prefer-software' } } : m);

  /** A kockák [i, ig) között; a hibát visszaadja, nem dobja. */
  async function* fut(ig, szoftveres) {
    try {
      for await (const k of sink(forras, meret, szoftveres).canvasesAtTimestamps(idok.slice(i, ig))) {
        megallt(jel);
        if (k) { utolso = k.canvas; utolsoIdo = idok[i]; utolsoVeg = k.timestamp + (k.duration || 0); }
        i++; elvettDb = 0;
        yield utolso;
      }
      return null;
    } catch (e) {
      megallt(jel);
      if (eltunt(e)) throw e;
      if (szoftveres && e.name === 'NotSupportedError') vanSzoftver = false;
      elsoHiba = elsoHiba || e;
      return e;
    }
  }
  /** Elvett dekódoló: ugyanonnan ugyanúgy újra. Ha helyben jár, a hiba megy tovább. */
  function ujra(e) { if (!elvett(e)) return false; if (++elvettDb > UJRA_MAX) throw e; return true; }
  async function kovKulcs(t) {
    try {
      const csomagok = new EncodedPacketSink(sav), most = await csomagok.getPacket(t, CSAK_IDO), k = most && await csomagok.getNextKeyPacket(most, CSAK_IDO);
      return k && k.timestamp > t ? k.timestamp : Infinity;
    } catch (e) { return Infinity; }
  }
  /** Az első ép kép a rész után: { kep, kepIdo }. */
  async function kovetkezo(t) {
    let db = 0;
    while (t < Infinity) {
      megallt(jel);
      try {
        for await (const k of sink(forras, { ...meret, poolSize: 0 }, await szoftver()).canvasesAtTimestamps([t])) if (k) return { kep: k.canvas, kepIdo: t };
      } catch (e) {
        if (eltunt(e)) throw e;
        if (elvett(e) && db++ < UJRA_MAX) continue;
        if (e.name === 'NotSupportedError' && vanSzoftver) { vanSzoftver = false; continue; }
      }
      t = await kovKulcs(t);
    }
    return { kep: null, kepIdo: Infinity };
  }
  const hol = (t) => rossz.find((r) => t >= r.tol && t < r.ig);

  /** Az idok[i] kocka olvashatatlan: meddig tart a rész, és szól róla. A sérült kocka ELEJÉTŐL számít, hogy a kivágása után semmi ne maradjon belőle. */
  async function serultResz() {
    const t = idok[i], folyt = utolso && t >= utolsoIdo && t - utolsoIdo <= FOLYTATAS_S, r = { tol: t, ig: await kovKulcs(t) };
    if (folyt && utolsoVeg > utolsoIdo - 1) r.tol = Math.min(t, utolsoVeg);
    else try { r.tol = Math.min(t, (await new EncodedPacketSink(sav).getPacket(t, CSAK_IDO)).timestamp); } catch (e) { /* marad a kért idő */ }
    if (!(r.tol <= t)) r.tol = t;   // enélkül a rész nem fedné a kockát, és helyben járnánk
    if (r.ig - t > RITKA_KULCS_S) Object.assign(r, await atlep(t, folyt ? utolsoIdo : t, r.ig));
    rossz.push(r);
    if (!serult) return;
    let ig = r.ig;
    if (ig === Infinity) try { ig = Math.max(t, await sav.computeDuration()); } catch (e) { /* a videó végéig */ }
    serult(r.tol, ig);
  }

  /** Ritka kulcskockánál (képernyőfelvétel, egyetlen kulcskocka) a videó végéig állna a kép. Ezért csak a rossz csomagokat hagyjuk ki: a dekódoló
   *  a többiből többnyire tovább tudja rajzolni. Előbb kipróbáljuk; ha egyik lépés sem jó, marad az állókép a kulcskockáig ({}). */
  async function atlep(t, joIdo, kulcs) {
    try {
      const cs = new EncodedPacketSink(sav), cel = await cs.getPacket(t, CSAK_IDO), jo = await cs.getPacket(joIdo, CSAK_IDO), lista = [];
      let p = cel.timestamp > jo.timestamp ? await cs.getNextPacket(jo, CSAK_IDO) : cel, plusz = 0, megvan = false;
      for (const hatar of [1, 3, 7, 15, 31, 63]) {
        for (; p && plusz < hatar; p = await cs.getNextPacket(p, CSAK_IDO)) {   // a célig minden, utána egyre több
          lista.push(p.timestamp);
          if (megvan || (megvan = p.timestamp === cel.timestamp)) plusz++;
          if (lista.length > 200) return {};
        }
        if (!p || p.timestamp >= kulcs) return {};
        const s = savNelkul(sav, new Set([...kihagyott, ...lista])), ig = p.timestamp;
        const probak = [ig, ig + 0.1, ig + 0.3].filter((x) => x < kulcs);
        for (const sw of await szoftver() ? [true, false] : [false]) {
          megallt(jel);
          try {
            let kep = null, db = 0;
            for await (const k of sink(s, { ...meret, poolSize: 0 }, sw).canvasesAtTimestamps(probak)) { if (k) { kep = kep || k.canvas; db++; } }
            if (db < probak.length) continue;
            lista.forEach((x) => kihagyott.add(x));
            forras = s;
            if (!sw) kartyaHiba = 0;   // ezt csak a kártya viszi tovább
            return { ig, kep, kepIdo: ig };
          } catch (e) { megallt(jel); if (eltunt(e)) throw e; }
        }
      }
    } catch (e) { megallt(jel); if (eltunt(e)) throw e; }
    return {};
  }

  /** A rész utolsó `ATMENET_S` mp-ében a kitartott kép átolvad a következőbe; null, ha itt vágás vagy visszaugrás van, vagy nincs mibe. */
  async function atmenet(r, n) {
    const t = idok[n], hossz = Math.min(ATMENET_S, r.ig - r.tol), x = (t - r.ig + hossz) / hossz;
    if (!(r.ig < Infinity) || !(x > 1e-6)) return null;
    let j = n;
    while (j < idok.length && idok[j] < r.ig) { j++; if (!(idok[j] > idok[j - 1] && idok[j] - idok[j - 1] <= FOLYTATAS_S)) return null; }
    if (hol(idok[j])) return null;
    if (r.kep === undefined) Object.assign(r, await kovetkezo(r.ig));
    if (!r.kep || r.kepIdo !== r.ig || r.kep === utolso) return null;
    return (vaszon = keveres(utolso, r.kep, x * x * (3 - 2 * x), vaszon));
  }

  while (i < idok.length) {
    megallt(jel);
    const t = idok[i], r = hol(t);
    if (r) {
      if (!utolso || t < utolsoIdo || t - utolsoIdo > FOLYTATAS_S) {
        if (r.kep === undefined) Object.assign(r, await kovetkezo(r.ig));
        utolso = r.kep || utolso;
        if (!utolso) throw elsoHiba;
      }
      utolsoIdo = t;
      const kevert = await atmenet(r, i);
      i++;
      yield kevert || utolso;
      continue;
    }
    let ig = i, e, sw = kartyaHiba >= UJRA_MAX && await szoftver();
    while (ig < idok.length && !hol(idok[ig])) ig++;
    e = yield* fut(ig, sw);
    if (!e || ujra(e)) continue;
    if (!sw && await szoftver()) {
      sw = true;
      kartyaHiba = i ? kartyaHiba + 1 : UJRA_MAX;   // egy képet sem adott: ezt a videót a kártya nem tudja
      if (kartyaHiba < UJRA_MAX) {                  // csak a megakadt szakasz megy szoftveresen
        const tol = idok[i], k = await kovKulcs(tol);
        let j = i;
        while (j < ig && idok[j] >= tol && idok[j] < k) j++;
        ig = j;
      }
      e = yield* fut(ig, true);
      if (!e || ujra(e)) continue;
    }
    if (sw && !vanSzoftver) continue;               // most derült ki, hogy szoftveresen nem megy
    if (!sw && !(probalt && idok[i] >= probalt.tol && idok[i] < probalt.ig)) {   // csak kártyával megy: a hiba lehet pillanatnyi, egyszer ugyanonnan újra
      probalt = { tol: idok[i], ig: await kovKulcs(idok[i]) };
      continue;
    }
    // újra sem megy: közelítve megkeressük az első olvashatatlan kockát, addig minden jó kocka kimegy
    for (let lepes = LEPES_DB; i < ig;) {
      const egy = ig - i === 1, veg = egy ? ig : i + Math.min(lepes, Math.ceil((ig - i) / 2));
      e = yield* fut(veg, sw);
      if (e && ujra(e)) continue;
      if (e && sw && !vanSzoftver) break;
      if (e && !egy) { ig = Math.max(veg, i + 1); continue; }
      if (e) await serultResz();
      else if (!egy) { lepes *= 2; continue; }
      break;                                        // megvan a rossz kocka, vagy a hiba elmúlt: tovább a rendes úton
    }
  }
}

/** Egyetlen kocka képe; sérült helyen a következő ép kép. */
export async function egyKocka(sav, meret, t, opc) {
  for await (const c of kockak(sav, meret, [t], opc)) return c;
}

/** A darab eleje (be) vagy vége elhalkítva, helyben. */
function halkit(b, be) {
  const { numberOfChannels, length, sampleRate } = b.buffer, n = Math.min(length, Math.round(HALK_S * sampleRate));
  for (let c = 0; c < numberOfChannels; c++) {
    const d = b.buffer.getChannelData(c);
    for (let i = 0; i < n; i++) d[be ? i : length - 1 - i] *= i / n;
  }
}

/**
 * A hang [tol, ig) része dekódolt darabokban ({ buffer, timestamp, duration }), sorban, ismétlés nélkül. Az olvashatatlan rész kimarad:
 * a hívó az időbélyegek szerint helyezi el a darabokat, így ott csend lesz, és semmi nem csúszik el. A rés két széle elhalkul.
 * serult(tol, ig): minden kieső részről egyszer szól, a forrás idejében.
 */
export async function* hangDarabok(sav, tol, ig, { jel, serult } = {}) {
  if (sav.darabok) { yield* sav.darabok(tol, ig, { jel, serult }); return; }   // hang-potlo.js: a könyvtár nem ismeri ezt a hangot
  let t = tol, utolso = -Infinity, jo = JO_ABLAK, elozoRossz = false, elvettDb = 0;
  let tart = null, res = null;   // tart: az utolsó darab, amíg ki nem derül, rés jön-e utána; res: a nyitott rés { tol, ig }
  const zar = (veg) => {
    const van = veg - res.tol > 1e-3;
    if (van && tart) halkit(tart, false);
    if (van && serult) serult(res.tol, veg);
    res = null;
    return van;
  };
  while (t < ig) {
    const egyben = jo >= JO_ABLAK, veg = egyben ? ig : Math.min(ig, t + ABLAK_S);
    let e = null;
    try {
      // rész közepén indulva a dekódoló első darabja tompa: kicsit korábbról kezdjük, a már kiadottat átlépjük
      for await (const b of new AudioBufferSink(sav).buffers(t > tol && !elozoRossz ? Math.max(tol, t - RAFUTAS_S) : t, veg)) {
        megallt(jel);
        if (b.timestamp <= utolso + 1e-6) continue;
        utolso = b.timestamp; elvettDb = 0;
        t = Math.max(t, Math.min(veg, b.timestamp + b.duration));
        if (res && zar(b.timestamp)) halkit(b, true);
        if (tart) yield tart;
        tart = b;
      }
    } catch (x) { megallt(jel); if (eltunt(x)) throw x; e = x; }
    if (e && elvett(e)) { if (++elvettDb > UJRA_MAX) throw e; continue; }
    if (e) {
      if (egyben) { jo = 0; elozoRossz = false; continue; }   // innen kis részekben
      res = { tol: res ? res.tol : t, ig: veg };
    }
    elozoRossz = !!e;
    jo = e ? 0 : jo + 1;
    t = veg;
  }
  if (res) zar(res.ig);
  if (tart) yield tart;
}

let potlo = null;   // a hang-potlo.js, miután egyszer kellett

/** Az első olvasható hangsáv, az elsődlegessel kezdve (az új iPhone a térhatású mellé sima sávot is ment). Ha a böngésző egyiket sem ismeri,
 *  a saját dekódolóink (hang-potlo.js) következnek; `potolt`: a <video> elem ezt a hangot nem adja, az előnézetnek külön kell. */
export async function hangSav(input) {
  const elso = await input.getPrimaryAudioTrack(), mind = await input.getAudioTracks();
  const sorban = [elso, ...mind.filter((x) => x !== elso)].filter(Boolean), jo = (sav, potolt) => Object.assign({ sav, olvashatatlan: false }, potolt && { potolt });
  for (const s of sorban) {
    try { if (await s.canDecode()) return jo(s, !!potlo && await potlo.sajat(s)); } catch (e) { /* a következő sáv */ }
  }
  if (sorban.length) {
    try {
      potlo = await import('./hang-potlo.js');
      const s = await potlo.potSav(sorban);
      if (s) return jo(s, true);
    } catch (e) { console.warn('[szerkeszto] hang-pótló:', e); /* nem töltődött le: hang nélkül, jelezve */ }
  }
  return { sav: null, olvashatatlan: mind.length > 0 };
}

/** Egy sáv meglévő csomagjainak vége (mp). */
async function savVege(s) {
  let veg = 0;
  try { for await (const p of new EncodedPacketSink(s).packets(undefined, undefined, CSAK_IDO)) veg = Math.max(veg, p.timestamp + p.duration); } catch (e) { /* eddig olvasható */ }
  return veg;
}
/** A képsáv, ha MP4/MOV-ban a leírás szerinti utolsó csomagja már nincs a fájlban; különben null. */
async function csonkaKep(input) {
  try { const v = await input.getPrimaryVideoTrack(); return v && await v.computeDurationOrNull() === null ? v : null; } catch (e) { return null; }
}

/** A videó hossza (mp). Félbeszakadt fájlnál a könyvtár 0-t (vagy csak a hang hosszát) mondja: ilyenkor a meglévő képcsomagok vége. */
export async function hossz(input) {
  const csonka = await csonkaKep(input), kep = csonka ? await savVege(csonka) : 0;
  if (kep > 0) return kep;
  try { const h = await input.computeDuration(); if (h > 0) return h; } catch (e) { /* a csomagokból */ }
  let veg = 0;
  for (const s of await input.getTracks()) veg = Math.max(veg, await savVege(s));
  return veg;
}

/** WebM/MKV: a fájl rövidebb, mint amennyit az elején a saját méretéről ír. (Az élőben mentett felvétel nem ír méretet: arról nem tudható.) */
async function ebmlCsonka(file) {
  const b = new Uint8Array(await file.slice(0, 256).arrayBuffer());
  const szam = (o, jelzovel) => {   // változó hosszú EBML-szám: { ertek, veg }; a csupa 1-es méret = ismeretlen
    let n = 1;
    while (n <= 8 && !(b[o] & (0x100 >> n))) n++;
    if (n > 8 || o + n > b.length) return null;
    let x = jelzovel ? b[o] : b[o] & (0xff >> n), teli = (b[o] & (0xff >> n)) === (0xff >> n);
    for (let i = 1; i < n; i++) { x = x * 256 + b[o + i]; teli = teli && b[o + i] === 0xff; }
    return { ertek: !jelzovel && teli ? Infinity : x, veg: o + n };
  };
  for (let o = 0; ;) {
    const azon = szam(o, true), meret = azon && szam(azon.veg, false);
    if (!meret || (o === 0 && azon.ertek !== 0x1a45dfa3)) return false;
    if (azon.ertek === 0x18538067) return meret.ertek < Infinity && meret.veg + meret.ertek > file.size;
    o = meret.veg + meret.ertek;
  }
}

/** Félbeszakadt letöltés / másolás? A leírás jóval hosszabb a meglévőnél, ÉS a fájlból bizonyíthatóan hiányoznak bájtok: a rövidebb hangsáv,
 *  a későn kezdődő kép vagy a pontatlan leírás önmagában nem hiány. @param {number} meglevo a hossz() eredménye */
export async function hianyos(input, file, meglevo) {
  try {
    const leiras = await (await input.getPrimaryVideoTrack()).getDurationFromMetadata();
    return leiras - meglevo > 1 && (!!await csonkaKep(input) || await ebmlCsonka(file));
  } catch (e) { return false; }
}

/** A hang alakja, ahogy a dekódoló adja: a HE-AAC leírása a felét is mondhatja a valódi mintavételnek. */
export async function hangAlak(sav, jel) {
  const t = sav.getFirstTimestamp ? Math.max(0, await sav.getFirstTimestamp()) : 0;   // a később kezdődő hangnál is az első valódi darab számít
  for await (const b of hangDarabok(sav, t, t + 2, { jel })) return { sr: b.buffer.sampleRate, csat: b.buffer.numberOfChannels };
  return { sr: await sav.getSampleRate(), csat: await sav.getNumberOfChannels() };
}
