// 🔊 Szerkesztőablak — saját hangdekódolók (2026-12-27), amikor a böngésző egyetlen hangsávot sem tud olvasni.
// MIÉRT VAN: az AC-3 / E-AC-3 (kamerák, tévéfelvételek), a DTS / TrueHD (lemezről mentett filmek) és az AMR (régi telefonok) hangját a böngészők nem ismerik, és a kész videó néma lett.
// A user: „gyenge szerkesztőért nem fizet senki”. Az olvaso.js csak ilyenkor tölti be, a dekódoló pedig csak a fájlhoz illő (lib/ac3, lib/dts, lib/truehd, lib/amr).
import { EncodedPacketSink } from './lib/mediabunny.min.mjs';
import { megallt, eltunt } from './olvaso.js';

const KERET_S = 0.02;        // egy AMR-keret mindig 20 ms
const RAFUTAS_S = 0.2;       // a dekódoló az előző keretekre épít: vágás után ennyivel korábbról indul
const TURES_S = 0.005;       // ennél nagyobb eltérés a fájl időbélyegétől: hézag vagy átfedés, új darab kezdődik
// A keret hossza bájtban, a fejlécével, módonként; 0 = a szabványban nincs ilyen (sérült keret)
const AMR = {
  samr: { sr: 8000, fej: '#!AMR\n', meret: [13, 14, 16, 18, 20, 21, 27, 32, 6, 0, 0, 0, 0, 0, 0, 1] },
  sawb: { sr: 16000, fej: '#!AMR-WB\n', meret: [18, 24, 33, 37, 41, 47, 51, 59, 61, 6, 0, 0, 0, 0, 1, 1] }
};

/** Amit a könyvtár a fájlból kiolvas, csak dekódolni nem tud: a kiegészítője regisztrálja magát, utána a canDecode igaz. */
const ac3 = async () => (await import('./lib/ac3/mediabunny-ac3.min.mjs')).registerAc3Decoder();
const KIEG = {
  ac3, eac3: ac3,
  dts: async () => (await import('./lib/dts/mediabunny-dts.min.mjs')).registerDtsDecoder(),
  truehd: async () => (await import('./lib/truehd/mediabunny-truehd.min.mjs')).registerTrueHdDecoder()
};
const kesz = new Set();   // a már regisztrált kiegészítők: a lap végéig szól, a második videónál a canDecode már magától igaz

/** Ezt a sávot a mi dekódolónk olvassa, nem a böngésző → a <video> elem némán játssza, az előnézetnek külön hang kell. */
export async function sajat(sav) { return kesz.has(KIEG[await sav.getCodec()]); }

/** Az első sáv, amit saját dekódolóval olvasni tudunk, vagy null. Hibát nem dob: ha ez sem megy, a videó hang nélkül szerkeszthető. */
export async function potSav(savok) {
  for (const sav of savok) {
    try {
      const kieg = KIEG[await sav.getCodec()];
      if (kieg) {
        if (!kesz.has(kieg)) await kieg();
        kesz.add(kieg);
        if (await sav.canDecode()) return sav;
      }
      const fajta = AMR[await sav.getInternalCodecId()];
      if (fajta) return amrSav(sav, fajta, (await import('./lib/amr/decode-amr.js')).decoder);
    } catch (e) { console.warn('[szerkeszto] hang-pótló:', e); }
  }
  return null;
}

/** AMR: a könyvtár csak a csomagokat adja. A visszaadott sávot az olvaso.js hangDarabok a `darabok`-kal olvassa. Mindig monó: a fájl leírása
 *  a telefonoknál gyakran mást mond. */
function amrSav(sav, { sr, fej, meret }, dekoder) {
  /** A [tol, ig) rész legfeljebb 1 mp-es darabokban, a fájl időbélyegeivel. A sérült keret helye üres marad (a hívónál csend lesz). */
  async function* darabok(tol, ig, { jel, serult } = {}) {
    const csomagok = new EncodedPacketSink(sav), dek = await dekoder();
    let db = [], kezd = 0, itt = tol;
    const resek = [];   // a kieső részek a forrás idejében, az egymás utániak egyben
    const hiba = (a, b) => {
      const u = resek[resek.length - 1], x = Math.max(tol, a), y = Math.min(ig, b);
      if (y <= x) return;
      if (u && x - u.ig < TURES_S + 1e-6) u.ig = Math.max(u.ig, y); else resek.push({ tol: x, ig: y });
    };
    function darab() {
      const n = db.reduce((a, x) => a + x.length, 0), buffer = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr });
      let hol = 0;
      for (const x of db) { buffer.copyToChannel(x, 0, hol); hol += x.length; }
      db = [];
      return { buffer, timestamp: kezd, duration: n / sr };
    }
    try {
      dek.decode(new TextEncoder().encode(fej));
      const elso = await csomagok.getPacket(Math.max(0, tol - RAFUTAS_S));   // null: a hang később kezdődik
      for await (const p of csomagok.packets(elso || undefined)) {
        megallt(jel);
        if (p.timestamp >= ig) break;
        const d = p.data;
        itt = p.timestamp;
        for (let o = 0, t = p.timestamp; o < d.length; t += KERET_S) {   // egy csomagban több keret is lehet
          const m = (d[o] & 0x83) === 0 ? meret[d[o] >> 3 & 15] : 0;
          if (!m || o + m > d.length) { hiba(t, Math.max(t + KERET_S, p.timestamp + (p.duration || 0))); break; }
          const x = dek.decode(d.subarray(o, o + m)).channelData[0];
          o += m;
          if (!x || t + KERET_S <= tol + 1e-6 || t >= ig) continue;
          if (db.length && (db.length * KERET_S >= 1 || Math.abs(kezd + db.length * KERET_S - t) > TURES_S)) yield darab();
          if (!db.length) kezd = t;
          db.push(x);
        }
      }
    } catch (e) {
      megallt(jel);
      if (eltunt(e)) throw e;
      console.warn('[szerkeszto] AMR:', e);
      hiba(itt, ig);   // innen olvashatatlan; ami eddig megvan, az megmarad
    } finally { dek.free(); }
    if (db.length) yield darab();
    if (serult) resek.forEach((r) => serult(r.tol, r.ig));
  }
  return { darabok, getSampleRate: async () => sr, getNumberOfChannels: async () => 1 };
}
