// 🎵 Szerkesztőablak — a zene motorja: betöltés, élő keverés az előnézethez, keverés a letöltött videóba (2026-12-24).
// MIÉRT VAN: a user 12-21-én saját zenét kért a videó alá, a dal általa választott részével és külön hangerőkkel; ami az előnézetben
// szól, annak kell a letöltött fájlba is kerülnie.
// Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.2, 6.3)
// Terv: docs/superpowers/plans/2026-12-22-szerkeszto-2-kor.md (Task 4–5)
//
// EGY KEVERŐ KÉT HELYEN: az élő hang (zeneEloLetrehoz) és a letöltés (zeneKever) ugyanazt a láncot építi (keveroLanc), ugyanazokat az
// értékeket állítja be (ertekek), és ugyanúgy ütemezi a dalt (szakaszIndit, burkoloUtemez).
// Hangot befolyásoló változtatás csak ezekbe kerüljön.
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

/** Egy szakasz hangereje a `param`-ra, `mikor`-tól. `eltolas` = a kész videó ideje mínusz a kontextus órája. false = a szakasz már véget ért. */
function burkoloUtemez(param, pontok, eltolas, mikor) {
  const k = pontok.findIndex((p) => p.t - eltolas > mikor);
  if (k < 0) return false;
  const a = pontok[k - 1], b = pontok[k];
  if (a) param.setValueAtTime(a.ero + (b.ero - a.ero) * (mikor + eltolas - a.t) / (b.t - a.t), mikor);
  else param.setValueAtTime(b.ero, b.t - eltolas);
  pontok.slice(a ? k : 1).forEach((p) => param.linearRampToValueAtTime(p.ero, p.t - eltolas));
  return true;
}

/** Az `i`. szakasz hangja a `cel` csomópontba, legkorábban `mikor`-tól; a forrást adja vissza, vagy null-t, ha a szakasz már véget ért.
 *  A forrás a dal végéig fut, a szakasz végén a hangereje 0: így a videó hossza menet közben is változhat alatta. */
function szakaszIndit(ctx, cel, { buffer, szakaszok }, i, eltolas, mikor) {
  const m = zeneMintak([szakaszok[i]], ctx.sampleRate)[0], sr = ctx.sampleRate;
  const kezd = Math.max(mikor, m.celMinta / sr - eltolas), kimarad = Math.max(0, kezd + eltolas - m.celMinta / sr);
  if (kimarad >= m.n / sr) return null;
  const forras = ctx.createBufferSource();
  forras.buffer = buffer;
  forras.connect(cel);
  forras.start(kezd, m.forrasMinta / sr + kimarad);
  return forras;
}

// ---------- élő keverés ----------
const CSUSZAS_S = 0.08;     // ennél nagyobb eltérésnél a zene a kész idő szerinti pontról indul újra
const ELORE_S = 0.02;       // ennyivel (+ a kontextus puffere) előre ütemezünk: ami a hangszálon már elmúlt, az a halkítás közepén kezdődne, és kattan
const KESES_S = 0.006;      // a korlátozó késése (lásd korlatozoKeses): az út váltásakor a közvetlen hang ennyivel később úszik át, különben rés lenne
const SIMIT_S = 0.005;      // minden élő változás ezzel az időállandóval simul (hirtelen ugrás kattanna)
const LEALL_S = 0.05;       // tíz időállandó: a lehalkítás kezdete után ennyivel áll le a forrás
const VARAKOZAS_MS = 80;    // ennyi ideig álló kép (ugrás egy vágásnál) alatt a zene még szól: a letöltött videóban is folyamatos
const ELORE_LAT_S = 10;     // ennyire előre ütemezzük az ismétlés szakaszait (egy 1 mp-es dalból 180 mp-hez ~360 kellene)…
const POTOL_MS = 3000;      // …és ilyen sűrűn pótoljuk (háttérben lévő lapon az időzítő ritkul, ezért nagyobb az előny)
const TAKARIT_MS = 1000;    // a leállított forrás és a kihagyott út ennyi idő múlva kapcsolódik le (addigra biztosan elhalkult)

/**
 * @param {AudioContext} ctx      a hívó kontextusa (a videó hangszín-láncáé, eq.js); a modul nem indítja és nem zárja be
 * @param {AudioNode} kimenet     ahová a kevert hang megy (rendesen ctx.destination)
 * @returns {{videoBemenet: GainNode, beallit(zene: object, dal: object|null, videoHossz: number): void,
 *   indit(keszIdo: number, varakozik?: boolean): void,
 *   megall(): void, ugras(keszIdo: number): void, lezar(): void}}
 *   videoBemenet: ide kell kötni a videó hangláncának VÉGÉT. Zene nélkül egyenesen a kimenetre megy (se hangerő, se korlátozó).
 *   beallit: `zene` = a szerkesztő beall.zene-je. Csúszka-húzás közben is hívható. Szóló zenénél az új kezdőpont azonnal hallatszik; ha csak
 *     a videó hossza változik, a dal megszakítás nélkül szól tovább, és a végi elhalkulása igazodik.
 *   indit: a videó JÁTSZIK, és a kész ideje most `keszIdo`. Képkockánként kell hívni: 80 ms csúszásig nem tesz semmit, azon túl igazít.
 *     `varakozik` = a kép épp ugrik vagy kockára vár: a zene VARAKOZAS_MS-ig szól tovább, azután elhallgat, és a következő várakozás nélküli
 *     hívás a helyes pontról folytatja. Álló kontextusnál nem szól semmi; a következő hívás újra próbálja.
 *   megall: a videó áll (szünet, a videó vége, ◫ Eredeti).
 *   ugras: a látogató máshova tette a fejet: a zene elhallgat, és a következő indit-tól az új helyről szól.
 *   lezar: végleges; minden forrás leáll, a dal felszabadul, a videoBemenet is lekapcsolódik (a hívó előbb kösse vissza a videó hangját).
 */
export function zeneEloLetrehoz(ctx, kimenet) {
  const lanc = keveroLanc(ctx);
  const kozvetlen = erosito(ctx, 1), keverobe = erosito(ctx, 0);   // a videó hangjának két útja: egyenesen a kimenetre, ill. a korlátozóba
  const meleg = ctx.currentTime + MELEG_S;   // a korlátozó eddig a csenden melegszik; a videó hangja addig a közvetlen úton marad
  lanc.video.connect(kozvetlen).connect(kimenet);
  lanc.video.connect(keverobe);
  lanc.ki.connect(kimenet);
  let leiras = null, szol = null, utOra = 0, varOra = 0, lezart = false;
  // szol: { kapu, eltolas, ora, reszek } — eltolas = kész idő mínusz a kontextus órája; ora = a pótlás időzítője;
  // reszek: a szakasz sorszáma → { forras, ut: { ero, ajto }, kulcs } (kulcs: a szakasz hangerő-görbéje)
  const halasztott = new Map();   // az elhalkult csomópontok lekapcsolása: időzítő → teendő

  const hamar = () => ctx.currentTime + ELORE_S + (ctx.baseLatency || 0);
  const simit = (param, ertek, mikor = hamar()) => param.setTargetAtTime(ertek, mikor, SIMIT_S);

  function kesobb(fv) {
    const o = setTimeout(() => { halasztott.delete(o); fv(); }, TAKARIT_MS);
    halasztott.set(o, fv);
  }

  function utBont({ ero, ajto }) { ero.disconnect(); ajto.disconnect(); }

  function reszBont({ forras, ut }) {
    forras.stop();
    forras.disconnect();
    forras.buffer = null;
    utBont(ut);
  }

  function takarit(s) {
    s.reszek.forEach(reszBont);
    s.kapu.disconnect();
  }

  function leall() {
    clearTimeout(varOra);
    varOra = 0;
    const s = szol;
    szol = null;
    if (!s) return;
    clearInterval(s.ora);
    if (ctx.state !== 'running') { takarit(s); return; }   // nem szól: nincs mit lehalkítani, és az ütemezés sem futna le
    simit(s.kapu.gain, 0);
    s.reszek.forEach(({ forras }) => forras.stop(hamar() + LEALL_S));
    kesobb(() => takarit(s));
  }

  /** Egy szakasz hangerő-útja (görbe + ajtó) a `mikor` pillanattól; menet közben nyíló útnál az ajtó simán nyit. null = a szakasz véget ért. */
  function utNyit(s, pontok, mikor) {
    const ut = { ero: erosito(ctx, 0), ajto: erosito(ctx, 0) };
    if (!burkoloUtemez(ut.ero.gain, pontok, s.eltolas, mikor)) return null;
    if (pontok[0].t - s.eltolas >= mikor) ut.ajto.gain.value = 1; else simit(ut.ajto.gain, 1, mikor);
    ut.ero.connect(ut.ajto).connect(s.kapu);
    return ut;
  }

  /** A lejárt szakaszok elengedése és a közeliek ütemezése. */
  function utemez(s) {
    const most = ctx.currentTime + s.eltolas;
    leiras.szakaszok.forEach((sz, i) => {
      const r = s.reszek.get(i);
      if (r && sz.cel + sz.hossz < most - LEALL_S) { reszBont(r); s.reszek.delete(i); }
      if (r || sz.cel + sz.hossz <= most || sz.cel > most + ELORE_LAT_S) return;   // szól már · lejárt · még messze van
      const mikor = hamar(), pontok = zeneBurkolo(leiras.szakaszok, i), ut = utNyit(s, pontok, mikor);
      const forras = ut && szakaszIndit(ctx, ut.ero, leiras, i, s.eltolas, mikor);
      if (forras) s.reszek.set(i, { forras, ut, kulcs: JSON.stringify(pontok) });
    });
  }

  /** Más lett a videó hossza (vagy az ismétlés), de a dal és a kezdőpont nem: a szóló források maradnak, csak a hangerejük útja cserélődik.
   *  A régi és az új út ajtaja egyszerre, egymást kiegészítve mozog, ezért a kettő összege nem süllyed. */
  function hosszIgazit(s) {
    const mikor = hamar();
    s.reszek.forEach((r, i) => {
      const pontok = leiras.szakaszok[i] ? zeneBurkolo(leiras.szakaszok, i) : null, kulcs = JSON.stringify(pontok);
      if (kulcs === r.kulcs) return;
      const regi = r.ut, uj = pontok && utNyit(s, pontok, mikor);
      simit(regi.ajto.gain, 0, mikor);
      if (uj) {
        r.forras.connect(uj.ero);
        r.ut = uj;
        r.kulcs = kulcs;
        kesobb(() => utBont(regi));
      } else {   // ez a szakasz már nem kell
        s.reszek.delete(i);
        r.forras.stop(mikor + LEALL_S);
        kesobb(() => reszBont(r));
      }
    });
    utemez(s);
  }

  function innen(keszIdo) {
    const s = szol = { kapu: erosito(ctx, 1), eltolas: keszIdo - ctx.currentTime, reszek: new Map(), ora: 0 };
    s.kapu.connect(lanc.zene);
    utemez(s);
    s.ora = setInterval(() => utemez(s), POTOL_MS);
  }

  /** Zenével a videó hangja is a korlátozón megy át, nélküle egyenesen; ilyenkor az átúsztatás után a korlátozó le is válik róla. */
  function utvonal(vanZene) {
    clearTimeout(utOra);
    const mikor = Math.max(hamar(), meleg);
    simit(keverobe.gain, vanZene ? 1 : 0, mikor);
    simit(kozvetlen.gain, vanZene ? 0 : 1, mikor + KESES_S);
    if (vanZene) keverobe.connect(lanc.be); else utOra = setTimeout(() => keverobe.disconnect(), TAKARIT_MS);
  }

  const csuszik = (keszIdo) => Math.abs(ctx.currentTime + szol.eltolas - keszIdo) > CSUSZAS_S;

  function indit(keszIdo, varakozik) {
    if (lezart || !leiras) return;
    if (ctx.state !== 'running') { leall(); return; }
    if (varakozik) {
      if (szol && !varOra) varOra = setTimeout(leall, VARAKOZAS_MS);
      return;
    }
    clearTimeout(varOra);
    varOra = 0;
    if (szol && !csuszik(keszIdo)) return;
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
      if (!leiras) { leall(); simit(lanc.video.gain, 1); return; }
      ertekek(lanc, leiras, simit);
      if (!szol) return;
      const kezdet = (l) => l.szakaszok[0] && l.szakaszok[0].forras;
      if (volt.buffer === leiras.buffer && kezdet(volt) === kezdet(leiras)) { hosszIgazit(szol); return; }
      const most = ctx.currentTime + szol.eltolas;
      leall();
      innen(most);
    },
    indit,
    megall: leall,
    ugras(keszIdo) { if (szol && csuszik(keszIdo)) leall(); },
    lezar() {
      if (lezart) return;
      lezart = true;
      clearTimeout(utOra);
      clearTimeout(varOra);
      if (szol) { clearInterval(szol.ora); takarit(szol); }
      halasztott.forEach((fv, o) => { clearTimeout(o); fv(); });
      halasztott.clear();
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
 * @param {AbortSignal} [jel]  megszakításkor a maradék üresen, gyorsan lefut, és hibát dob (a böngésző futó keverést nem tud leállítani)
 * @returns {Promise<AudioBuffer>}  round(hosszS·sr) minta, 1 vagy 2 csatorna. Hibánál dob (memória): a hívó a zene nélküli hanggal menjen tovább.
 */
export async function zeneKever(videoHang, hosszS, sr, zene, jel) {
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
  zene.szakaszok.forEach((_, i) => {
    const ero = erosito(ctx, 0);
    burkoloUtemez(ero.gain, zeneBurkolo(zene.szakaszok, i), -elo / sr, elo / sr);
    szakaszIndit(ctx, ero, zene, i, -elo / sr, elo / sr);
    ero.connect(lanc.zene);
  });
  const leall = () => lanc.ki.disconnect();
  if (jel) jel.addEventListener('abort', leall, { once: true });
  let nyers;
  try {
    if (jel && jel.aborted) leall();
    nyers = await ctx.startRendering();
  } finally { if (jel) jel.removeEventListener('abort', leall); }
  if (jel && jel.aborted) throw new DOMException('MEGSZAKITVA', 'AbortError');
  const kesz = new AudioBuffer({ length: n, numberOfChannels: csatorna, sampleRate: sr });
  for (let c = 0; c < csatorna; c++) kesz.copyToChannel(nyers.getChannelData(c).subarray(levag), c);
  return kesz;
}
