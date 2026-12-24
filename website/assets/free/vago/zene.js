// 🎵 Szerkesztőablak — a zene motorja: betöltés, élő keverés az előnézethez, keverés a letöltött videóba (2026-12-24).
// MIÉRT VAN: a user 12-21-én saját zenét kért a videó alá, a dal általa választott részével és külön hangerőkkel; ami az előnézetben
// szól, annak kell a letöltött fájlba is kerülnie.
// Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.2, 6.3)
// Terv: docs/superpowers/plans/2026-12-22-szerkeszto-2-kor.md (Task 4–5)
//
// EGY KEVERŐ KÉT HELYEN: az élő hang (zeneEloLetrehoz) és a letöltés (zeneKever) ugyanazt a láncot építi (keveroLanc), ugyanazokat az
// értékeket állítja be (ertekek), és ugyanúgy ütemezi a dalt (szakaszIndit). Hangot befolyásoló változtatás csak ebbe a háromba kerüljön.
//
//   dal szakaszai (saját fel- és lefutással) → 5 sávos hangszín → zene hangereje ─┐
//   a videó hangja (zajszűrve, hangszínezve) → videó hangereje ───────────────────┴→ korlátozó → kimenet
//
// ⚠️ A dal a gépen marad, semmit nem tárolunk. Lejátszó hangkimenetet a modul nem hoz létre és nem indít: azt a hívó adja, koppintás után.
import { eqErtekek, eqParameterek, hullam, keveresGain, zeneBurkolo, zeneMintak, zeneSzakaszok } from './szerkeszto-mag.js';

export const ZENE_MAX_BAJT = 20 * 1024 * 1024;
// Mérve (12-24, Chrome, 44,1 kHz-es sztereó AAC): kibontva percenként ~22 MB marad a memóriában, de dekódolás közben a lap csúcsa
// 3 percnél ~440 MB, 6 percnél ~690 MB, 9,5 percnél ~1120 MB — ez utóbbi telefonon már a lap összeomlását kockáztatja.
export const ZENE_MAX_S = 360;
const DAL_HZ = 48000;        // erre dekódolunk: a legtöbb hangkimenet és telefonos videó is ennyi, így később nem kell átmintavételezni
const DAL_OSZLOP = 400;      // a dal hullámformájának oszlopszáma (mint a videó hangsávjáé)

// ---------- hangszín ----------
/** A kész beállítások (dB: 120 · 400 · 1200 · 3500 · 9000 Hz). halk = „Halkabb mély”: helyet hagy a beszédnek; elenk = „Élénkebb”. */
export const ZENE_EQ_KESZ = { halk: [-9, -4, -1, -2, 0], elenk: [2, -1, 0, 2, 4] };

/** A `zene.eq` mód dB-értékei; 'ki' → null; 'sajat' → a látogató értékei a megengedett tartományra vágva. */
export function zeneEqErtekek(mod, sajat) {
  return Object.hasOwn(ZENE_EQ_KESZ, mod) ? ZENE_EQ_KESZ[mod].slice() : eqErtekek(mod === 'sajat' ? mod : 'ki', sajat);
}

// ---------- betöltés ----------
/** A dal hossza dekódolás NÉLKÜL (mp); null, ha nem derül ki. Egy 20 MB-os, alacsony bitrátájú fájl 40 perces is lehet: kibontva ~900 MB. */
async function hosszElore(file) {
  try {
    const { Input, BlobSource, ALL_FORMATS } = await import('./lib/mediabunny.min.mjs');
    return await new Input({ source: new BlobSource(file), formats: ALL_FORMATS }).computeDuration();
  } catch (e) { return null; }   // ezt a formátumot csak a böngésző ismeri: a dekódolás után mérjük
}

/**
 * @param {File} file
 * @returns {Promise<{nev: string, buffer: AudioBuffer, hullam: number[]}>}  hullam: 400 csúcsérték (0…1) az egész dalra
 * @throws Error('ZENE_KORLAT') túl nagy vagy túl hosszú · Error('ZENE_DEKOD') nem olvasható hangfájl
 */
export async function zeneBetolt(file) {
  if (file.size > ZENE_MAX_BAJT || await hosszElore(file) > ZENE_MAX_S) throw new Error('ZENE_KORLAT');
  let buffer;
  try {
    // offline kontextus: koppintás nélkül is dekódol, és a mintavétel nem a hangkártyától függ
    buffer = await new OfflineAudioContext(1, 1, DAL_HZ).decodeAudioData(await file.arrayBuffer());
  } catch (e) {
    console.warn('[zene] dekódolás:', e);
    throw new Error('ZENE_DEKOD');
  }
  if (buffer.duration > ZENE_MAX_S) throw new Error('ZENE_KORLAT');
  const savok = [];
  for (let c = 0; c < buffer.numberOfChannels; c++) savok.push(hullam(buffer.getChannelData(c), DAL_OSZLOP));
  return { nev: file.name, buffer, hullam: savok[0].map((_, i) => Math.max(...savok.map((s) => s[i]))) };
}

// ---------- a közös keverő ----------
/**
 * A panel beállításából a keverő bemenete — a letöltés `extra.zene`-je is EZ legyen.
 * @param {object} zene  a szerkesztő `beall.zene` objektuma
 * @param {{buffer: AudioBuffer}|null} dal
 * @param {number} videoHossz  a kész videó hossza (mp)
 * @param {boolean} vanVideoHang
 * @returns {{buffer: AudioBuffer, szakaszok: object[], gain: {video:number, zene:number}, eq: number[]|null}|null}  null = nincs zene
 */
export function zeneLeiras(zene, dal, videoHossz, vanVideoHang) {
  if (!dal || !zene || zene.mod !== 'be') return null;
  return {
    buffer: dal.buffer,
    szakaszok: zeneSzakaszok(dal.buffer.duration, videoHossz, zene.kezdS, zene.ismetles),
    gain: keveresGain({ videoHangero: zene.videoHangero, zeneHangero: zene.hangero, csakZene: zene.csakZene, vanVideoHang }),
    eq: zeneEqErtekek(zene.eq, zene.eqSajat)
  };
}

// A korlátozó két lépcsője és egy csapdája. (1) DynamicsCompressor: a -3 dB fölötti részt fogja vissza. A szabvány szerint magától fel is erősít
// (a teljes hangerőn mért csillapítás 0,6-od részével) — ezt visszaosztjuk, különben a zene bekapcsolásától a beszéd is hangosodna.
const KUSZOB_DB = -3, ARANY = 20;
const SAJAT_ERO = Math.pow(10, -0.6 * (KUSZOB_DB - KUSZOB_DB / ARANY) / 20);
// (2) A hirtelen csúcsot az (1) átengedi: a hullámformáló TETO_TOL fölött lágyan a TETO-hoz simítja, alatta nem nyúl a hanghoz.
// (3) Az (1) „hidegen” indul: az első ~0,2 mp-et erősen lehalkítja (mérve). Ennyi csend után már a rendes szintet adja.
const MELEG_S = 0.4;
const TETO_TOL = 0.875, TETO = 0.98, TETO_BE = 4, TETO_PONT = 4097;

function tetoGorbe() {
  return Float32Array.from({ length: TETO_PONT }, (_, i) => {
    const x = (2 * i / (TETO_PONT - 1) - 1) * TETO_BE, a = Math.abs(x), h = TETO - TETO_TOL;
    return a <= TETO_TOL ? x : Math.sign(x) * (TETO_TOL + h * Math.tanh((a - TETO_TOL) / h));
  });
}

function erosito(ctx, ertek) {
  const g = ctx.createGain();
  g.gain.value = ertek;
  return g;
}

function korlatozo(ctx) {
  const k = ctx.createDynamicsCompressor();
  k.threshold.value = KUSZOB_DB; k.knee.value = 0; k.ratio.value = ARANY; k.attack.value = 0.002; k.release.value = 0.2;
  const vissza = erosito(ctx, 1 / (SAJAT_ERO * TETO_BE)), teto = ctx.createWaveShaper();   // a hullámformáló bemenete ±1 → ±TETO_BE
  teto.curve = tetoGorbe();
  k.connect(vissza).connect(teto);
  return { be: k, ki: teto };
}

/** A lánc a zene és a videó bemenetétől a korlátozó végéig. A `video` → `be` és a `ki` → kimenet kötés a hívóé (élőben van köztük kapcsoló). */
function keveroLanc(ctx) {
  const szurok = eqParameterek([0, 0, 0, 0, 0]).map((p) => {   // 0 dB-lel a szűrő átereszt: a „Ki” ugyanez a lánc
    const f = ctx.createBiquadFilter();
    f.type = p.type; f.frequency.value = p.frequency;
    if (p.Q != null) f.Q.value = p.Q;
    return f;
  });
  const zeneGain = erosito(ctx, 0), video = erosito(ctx, 1), { be, ki } = korlatozo(ctx);
  szurok.concat(zeneGain).reduce((a, b) => a.connect(b));
  zeneGain.connect(be);
  return { zene: szurok[0], szurok, zeneGain, video, be, ki };
}

/** A hangszín és a két hangerő a láncra; `allit(param, érték)`: offline azonnal, élőben kattanás nélkül. */
function ertekek(lanc, leiras, allit) {
  const eq = eqParameterek(leiras.eq);
  lanc.szurok.forEach((f, i) => allit(f.gain, eq[i] ? eq[i].gain : 0));
  allit(lanc.zeneGain.gain, leiras.gain.zene);
  allit(lanc.video.gain, leiras.gain.video);
}

/** A dal szakaszainak ütemezése: a kontextus `mikor` pillanatában a kész videó `keszIdo` ideje szól. A forrás-csomópontokat adja vissza. */
function szakaszIndit(ctx, cel, { buffer, szakaszok }, mikor, keszIdo) {
  const sr = ctx.sampleRate, ki = [];
  zeneMintak(szakaszok, sr).forEach((m, i) => {
    const kimarad = Math.max(0, keszIdo - m.celMinta / sr);   // ennyi már elmúlt a szakaszból
    if (kimarad >= m.n / sr) return;
    const ora = (t) => mikor + (t - keszIdo), kezd = Math.max(mikor, ora(m.celMinta / sr));
    const forras = ctx.createBufferSource(), ero = erosito(ctx, 0);
    const pontok = zeneBurkolo(szakaszok, i), k = pontok.findIndex((p) => ora(p.t) > kezd);
    if (k < 0) return;
    const a = pontok[k - 1] || pontok[k], b = pontok[k];
    ero.gain.setValueAtTime(b.t > a.t ? a.ero + (b.ero - a.ero) * (kezd - ora(a.t)) / (b.t - a.t) : a.ero, kezd);
    pontok.slice(k).forEach((p) => ero.gain.linearRampToValueAtTime(p.ero, ora(p.t)));
    forras.buffer = buffer;
    forras.connect(ero).connect(cel);
    forras.start(kezd, m.forrasMinta / sr + kimarad, m.n / sr - kimarad);
    ki.push({ forras, ero });
  });
  return ki;
}

// ---------- élő keverés ----------
const CSUSZAS_S = 0.08;     // ennél nagyobb eltérésnél a zene a kész idő szerinti pontról indul újra
const ELORE_S = 0.02;       // ennyivel (+ a kontextus puffere) előre ütemezünk: ami a hangszálon már elmúlt, az a halkítás közepén kezdődne, és kattan
const KESES_S = 0.006;      // a korlátozó késése (lásd korlatozoKeses): az út váltásakor a közvetlen hang ennyivel később úszik át, különben rés lenne
const SIMIT_S = 0.005;      // minden élő változás ezzel az időállandóval simul (hirtelen ugrás kattanna)
const LEALL_S = 0.05;       // tíz időállandó: a lehalkítás kezdete után ennyivel áll le a forrás
const TAKARIT_MS = 1000;    // a leállított forrás és a kihagyott út ennyi idő múlva kapcsolódik le (addigra biztosan elhalkult)

/**
 * @param {AudioContext} ctx      a hívó kontextusa (a videó hangszín-láncáé, eq.js); a modul nem indítja és nem zárja be
 * @param {AudioNode} kimenet     ahová a kevert hang megy (rendesen ctx.destination)
 * @returns {{videoBemenet: GainNode, beallit(zene: object, dal: object|null, videoHossz: number): void, indit(keszIdo: number): void,
 *   megall(): void, ugras(keszIdo: number): void, lezar(): void}}
 *   videoBemenet: ide kell kötni a videó hangláncának VÉGÉT. Zene nélkül egyenesen a kimenetre megy (se hangerő, se korlátozó).
 *   beallit: `zene` = a szerkesztő beall.zene-je. Csúszka-húzás közben is hívható; szóló zenénél az új kezdőpont / hossz azonnal hallatszik.
 *   indit: a videó JÁTSZIK, és a kész ideje most `keszIdo`. Képkockánként is hívható: 80 ms csúszásig nem tesz semmit, azon túl igazít.
 *     Álló kontextusnál nem szól semmi; a következő hívás újra próbálja.
 *   megall: a videó áll (vagy kockára vár). ugras: a fej máshova került; álló zenét nem indít el.
 *   lezar: végleges; minden forrás leáll, a dal felszabadul, a videoBemenet is lekapcsolódik (a hívó előbb kösse vissza a videó hangját).
 */
export function zeneEloLetrehoz(ctx, kimenet) {
  const lanc = keveroLanc(ctx);
  const kozvetlen = erosito(ctx, 1), keverobe = erosito(ctx, 0);   // a videó hangjának két útja: egyenesen a kimenetre, ill. a korlátozóba
  const meleg = ctx.currentTime + MELEG_S;   // a korlátozó eddig a csenden melegszik; a videó hangja addig a közvetlen úton marad
  lanc.video.connect(kozvetlen).connect(kimenet);
  lanc.video.connect(keverobe);
  lanc.ki.connect(kimenet);
  let leiras = null, kulcs = '', szol = null, utOra = 0, lezart = false;   // szol: { kapu, forrasok, eltolas } — eltolas = kész idő mínusz a kontextus órája
  const lecsengok = new Map();   // leállított, de még halkuló indítások → a takarításuk időzítője

  const hamar = () => ctx.currentTime + ELORE_S + (ctx.baseLatency || 0);
  const simit = (param, ertek, mikor = hamar()) => param.setTargetAtTime(ertek, mikor, SIMIT_S);

  function takarit(s) {
    clearTimeout(lecsengok.get(s));
    lecsengok.delete(s);
    s.forrasok.forEach(({ forras, ero }) => { forras.stop(); forras.disconnect(); ero.disconnect(); forras.buffer = null; });
    s.kapu.disconnect();
  }

  function leall() {
    const s = szol;
    szol = null;
    if (!s) return;
    if (ctx.state !== 'running') { takarit(s); return; }   // nem szól: nincs mit lehalkítani, és az ütemezés sem futna le
    simit(s.kapu.gain, 0);
    s.forrasok.forEach(({ forras }) => forras.stop(hamar() + LEALL_S));
    lecsengok.set(s, setTimeout(() => takarit(s), TAKARIT_MS));
  }

  function innen(keszIdo) {
    const kapu = erosito(ctx, 0), mikor = hamar();
    kapu.connect(lanc.zene);
    simit(kapu.gain, 1, mikor);
    szol = { kapu, eltolas: keszIdo - ctx.currentTime, forrasok: szakaszIndit(ctx, kapu, leiras, mikor, keszIdo + mikor - ctx.currentTime) };
  }

  /** Zenével a videó hangja is a korlátozón megy át, nélküle egyenesen; ilyenkor az átúsztatás után a korlátozó le is válik róla. */
  function utvonal(vanZene) {
    clearTimeout(utOra);
    const mikor = Math.max(hamar(), meleg);
    simit(keverobe.gain, vanZene ? 1 : 0, mikor);
    simit(kozvetlen.gain, vanZene ? 0 : 1, mikor + KESES_S);
    if (vanZene) keverobe.connect(lanc.be); else utOra = setTimeout(() => keverobe.disconnect(), TAKARIT_MS);
  }

  function indit(keszIdo) {
    if (lezart || !leiras) return;
    if (ctx.state !== 'running') { leall(); return; }
    if (szol && Math.abs(ctx.currentTime + szol.eltolas - keszIdo) <= CSUSZAS_S) return;
    leall();
    innen(keszIdo);
  }

  return {
    videoBemenet: lanc.video,
    beallit(zene, dal, videoHossz) {
      if (lezart) return;
      const volt = leiras;
      leiras = zeneLeiras(zene, dal, videoHossz, true);   // hang nélküli videónál a videoBemenet úgyis üres
      if (!!volt !== !!leiras) utvonal(!!leiras);
      if (!leiras) { leall(); kulcs = ''; simit(lanc.video.gain, 1); return; }
      ertekek(lanc, leiras, simit);
      const uj = JSON.stringify(leiras.szakaszok), masDal = !volt || volt.buffer !== leiras.buffer;
      if (szol && (uj !== kulcs || masDal)) { const t = ctx.currentTime + szol.eltolas; leall(); innen(t); }
      kulcs = uj;
    },
    indit,
    megall: leall,
    ugras(keszIdo) { if (szol) indit(keszIdo); },
    lezar() {
      if (lezart) return;
      lezart = true;
      clearTimeout(utOra);
      if (szol) takarit(szol);
      [...lecsengok.keys()].forEach(takarit);
      szol = null; leiras = null;
      [...lanc.szurok, lanc.zeneGain, lanc.video, lanc.ki, kozvetlen, keverobe].forEach((n) => n.disconnect());
    }
  };
}

// ---------- keverés a letöltött videóba ----------
/** A korlátozó késése mintában. A DynamicsCompressor előre néz (a mai böngészőkben 6 ms), ennyivel később adja a hangot; a szabvány nem rögzíti
 *  az értékét, ezért egy próbajellel megmérjük, és a kész hangból levágjuk — különben a hang a képhez képest késne. */
async function korlatozoKeses(sr) {
  const ctx = new OfflineAudioContext(1, Math.ceil(sr * 0.05), sr), jel = ctx.createBufferSource(), { be, ki } = korlatozo(ctx);
  jel.buffer = new AudioBuffer({ length: 1, sampleRate: sr });
  jel.buffer.getChannelData(0)[0] = 0.5;
  jel.connect(be);
  ki.connect(ctx.destination);
  jel.start(0);
  const d = (await ctx.startRendering()).getChannelData(0);
  return d.reduce((m, x, i) => (Math.abs(x) > Math.abs(d[m]) ? i : m), 0);
}

/**
 * A letöltött videó teljes hangja: a videó hangja és a zene, ugyanazzal a keverővel, mint élőben.
 * @param {AudioBuffer|null} videoHang  a kész videó hangja a kész idővonalon (zajszűrve, hangszínezve); null = a videónak nincs hangja
 * @param {number} hosszS  a kész videó hossza (mp)
 * @param {number} sr      a kimenet mintavétele
 * @param {{buffer: AudioBuffer, szakaszok: object[], gain: {video:number, zene:number}, eq: number[]|null}} zene  zeneLeiras() adja
 * @returns {Promise<AudioBuffer>}  round(hosszS·sr) minta, 1 vagy 2 csatorna. Hibánál dob (memória): a hívó a zene nélküli hanggal menjen tovább.
 */
export async function zeneKever(videoHang, hosszS, sr, zene) {
  const n = Math.max(1, Math.round(hosszS * sr)), elo = Math.ceil(MELEG_S * sr), levag = elo + await korlatozoKeses(sr);   // elo: bemelegítő csend
  const csatorna = Math.min(2, Math.max(zene.buffer.numberOfChannels, videoHang ? videoHang.numberOfChannels : 1));
  const ctx = new OfflineAudioContext(csatorna, n + levag, sr), lanc = keveroLanc(ctx);
  ertekek(lanc, zene, (param, ertek) => { param.value = ertek; });
  lanc.video.connect(lanc.be);
  lanc.ki.connect(ctx.destination);
  if (videoHang && zene.gain.video > 0) {
    const v = ctx.createBufferSource();
    v.buffer = videoHang;
    v.connect(lanc.video);
    v.start(elo / sr);
  }
  szakaszIndit(ctx, lanc.zene, zene, elo / sr, 0);
  const nyers = await ctx.startRendering();
  const kesz = new AudioBuffer({ length: n, numberOfChannels: csatorna, sampleRate: sr });
  for (let c = 0; c < csatorna; c++) kesz.copyToChannel(nyers.getChannelData(c).subarray(levag), c);
  return kesz;
}
