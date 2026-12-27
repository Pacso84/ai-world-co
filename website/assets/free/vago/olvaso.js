// 🎬 Szerkesztőablak — hibatűrő kép- és hangolvasás (2026-12-27).
// MIÉRT VAN: egyetlen sérült csomag, a videókártyának ismeretlen képméret, egy menet közben elvett dekódoló vagy egy félbeszakadt fájl miatt
// az egész videó elbukott, pedig a többi része ép (mérések: memoria/reports/nema-video). A könyvtár dekódolója hibánál azonnal dob, és a
// sorban álló kész kockákat is eldobja; itt ugyanattól a kért kockától folytatjuk, és csak az marad ki, ami tényleg olvashatatlan.
import { CanvasSink, AudioBufferSink, EncodedPacketSink } from './lib/mediabunny.min.mjs';

const UJRA_MAX = 3;          // ennyiszer próbáljuk egy helyben újra az elvett dekódolót, és ennyi hibát nézünk el a videókártyának
const FOLYTATAS_S = 0.5;     // ennél nagyobb ugrás: másik jelenet, az utolsó kép nem tartható ki rá
const ABLAK_S = 0.25, RAFUTAS_S = 0.06, JO_ABLAK = 8;   // sérült hang: ekkora részek; a dekódoló bemelegedése; ennyi jó rész után újra egyben

export function megallt(jel) { if (jel && jel.aborted) { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; throw e; } }
/** A rendszer vette el a dekódolót (háttérbe tett lap, sok megnyitott videó): a fájl ép. */
const elvett = (e) => /InvalidState|QuotaExceeded|reclaim/i.test(e.name + ' ' + e.message);
/** Maga a fájl tűnt el vagy zárult el: itt nincs mit átugrani. */
export const eltunt = (e) => /NotReadable|NotFound|NotAllowed|Security/.test(e.name);

/**
 * A kért időpontok képei, ugyanannyi és ugyanabban a sorrendben. Az időpontok visszafelé is ugorhatnak (átrendezett darabok).
 * Olvashatatlan résznél a kép a következő kulcskockáig áll. Hibát csak akkor dob, ha semmi nem olvasható, vagy a fájl eltűnt.
 * @param {object} meret  a CanvasSink méretei (width, height, fit, poolSize)
 * @param {{jel?: AbortSignal, serult?: () => void}} [opc]  serult: egyszer szól, ha valami olvashatatlan volt
 */
export async function* kockak(sav, meret, idok, { jel, serult } = {}) {
  const rossz = [];   // { tol, ig, kep }: olvashatatlan részek a forrás idejében
  let i = 0, utolso = null, utolsoIdo = 0, kartyaHiba = 0, elvettDb = 0, elsoHiba = null;

  /** A kockák [i, ig) között; a hibát visszaadja, nem dobja. */
  async function* fut(ig, szoftveres) {
    const sink = new CanvasSink(sav, szoftveres ? { ...meret, decoderOptions: { hardwareAcceleration: 'prefer-software' } } : meret);
    try {
      for await (const k of sink.canvasesAtTimestamps(idok.slice(i, ig))) {
        megallt(jel);
        if (k) { utolso = k.canvas; utolsoIdo = idok[i]; }
        i++; elvettDb = 0;
        yield utolso;
      }
      return null;
    } catch (e) {
      megallt(jel);
      if (eltunt(e)) throw e;
      elsoHiba = elsoHiba || e;
      return e;
    }
  }
  /** Elvett dekódoló: ugyanonnan ugyanúgy újra. Ha helyben jár, a hiba megy tovább. */
  function ujra(e) { if (!elvett(e)) return false; if (++elvettDb > UJRA_MAX) throw e; return true; }
  async function kovKulcs(t) {
    try {
      const csomagok = new EncodedPacketSink(sav), most = await csomagok.getPacket(t, { metadataOnly: true }), k = most && await csomagok.getNextKeyPacket(most, { metadataOnly: true });
      return k && k.timestamp > t ? k.timestamp : Infinity;
    } catch (e) { return Infinity; }
  }
  /** Az első ép kép a rész után. */
  async function kovetkezo(t) {
    for (; t < Infinity; t = await kovKulcs(t)) {
      megallt(jel);
      try {
        const sink = new CanvasSink(sav, { ...meret, poolSize: 1, decoderOptions: { hardwareAcceleration: 'prefer-software' } });
        for await (const k of sink.canvasesAtTimestamps([t])) if (k) return k.canvas;
      } catch (e) { if (eltunt(e)) throw e; }
    }
    return null;
  }
  const hol = (t) => rossz.find((r) => t >= r.tol && t < r.ig);

  while (i < idok.length) {
    megallt(jel);
    const t = idok[i], r = hol(t);
    if (r) {
      if (!utolso || t < utolsoIdo || t - utolsoIdo > FOLYTATAS_S) {
        if (r.kep === undefined) r.kep = await kovetkezo(r.ig);
        utolso = r.kep || utolso;
        if (!utolso) throw elsoHiba;
      }
      utolsoIdo = t; i++;
      yield utolso;
      continue;
    }
    let ig = i, e;
    while (ig < idok.length && !hol(idok[ig])) ig++;
    if (kartyaHiba < UJRA_MAX) {
      e = yield* fut(ig, false);
      if (!e || ujra(e)) continue;
      kartyaHiba = i ? kartyaHiba + 1 : UJRA_MAX;   // egy képet sem adott: ezt a videót a kártya nem tudja
      if (kartyaHiba < UJRA_MAX) {                  // csak a megakadt szakasz megy szoftveresen
        const tol = idok[i], k = await kovKulcs(tol);
        let j = i;
        while (j < ig && idok[j] >= tol && idok[j] < k) j++;
        ig = j;
      }
    }
    e = yield* fut(ig, true);
    if (!e || ujra(e)) continue;
    // szoftveresen sem megy: felezve megkeressük az első olvashatatlan kockát, addig minden jó kocka kimegy
    for (let db = ig - i; i < ig;) {
      db = Math.ceil(db / 2);
      e = yield* fut(Math.min(ig, i + db), true);
      if (!e || ujra(e) || db > 1) continue;
      if (!rossz.length && serult) serult();
      rossz.push({ tol: idok[i], ig: await kovKulcs(idok[i]) });
      break;
    }
  }
}

/** Egyetlen kocka képe; sérült helyen a következő ép kép. */
export async function egyKocka(sav, meret, t, opc) {
  for await (const c of kockak(sav, meret, [t], opc)) return c;
}

/**
 * A hang [tol, ig) része dekódolt darabokban ({ buffer, timestamp, duration }), sorban, ismétlés nélkül. Az olvashatatlan rész kimarad:
 * a hívó az időbélyegek szerint helyezi el a darabokat, így ott csend lesz, és semmi nem csúszik el.
 */
export async function* hangDarabok(sav, tol, ig, { jel, serult } = {}) {
  if (sav.darabok) { yield* sav.darabok(tol, ig, { jel, serult }); return; }   // hang-potlo.js: a könyvtár nem ismeri ezt a hangot
  let t = tol, utolso = -Infinity, jo = JO_ABLAK, elozoRossz = false, elvettDb = 0, szolt = false;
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
        yield b;
      }
    } catch (x) { megallt(jel); if (eltunt(x)) throw x; e = x; }
    if (e && elvett(e)) { if (++elvettDb > UJRA_MAX) throw e; continue; }
    if (e) {
      if (egyben) { jo = 0; elozoRossz = false; continue; }   // innen kis részekben
      if (serult && !szolt) serult();
      szolt = true;
    }
    elozoRossz = !!e;
    jo = e ? 0 : jo + 1;
    t = veg;
  }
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

/** A videó hossza (mp). Félbeszakadt fájlnál a könyvtár 0-t mond: ilyenkor a meglévő csomagok vége. */
export async function hossz(input) {
  try { const h = await input.computeDuration(); if (h > 0) return h; } catch (e) { /* a csomagokból */ }
  let veg = 0;
  for (const s of await input.getTracks()) {
    try { for await (const p of new EncodedPacketSink(s).packets(undefined, undefined, { metadataOnly: true })) veg = Math.max(veg, p.timestamp + p.duration); } catch (e) { /* eddig olvasható */ }
  }
  return veg;
}

/** A hang alakja, ahogy a dekódoló adja: a HE-AAC leírása a felét is mondhatja a valódi mintavételnek. */
export async function hangAlak(sav, jel) {
  const t = sav.getFirstTimestamp ? Math.max(0, await sav.getFirstTimestamp()) : 0;   // a később kezdődő hangnál is az első valódi darab számít
  for await (const b of hangDarabok(sav, t, t + 2, { jel })) return { sr: b.buffer.sampleRate, csat: b.buffer.numberOfChannels };
  return { sr: await sav.getSampleRate(), csat: await sav.getNumberOfChannels() };
}
