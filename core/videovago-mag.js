// ===================================================================
// 🎬 VIDEÓVÁGÓ — a tiszta számítási mag (2026-12-04)
// ===================================================================
//
// MIÉRT VAN: a user 12-04-én: „csináljunk influenszereknek segítő oldalt MI-vel!” → „Egy hasonló,
// egyszerűbb vágót az oldalra, ami böngészőben fut, mindenkinek, telepítés nélkül: csendvágás +
// felirat.” A-út (user: „a”): MINDEN a látogató gépén fut, semmit nem töltünk fel.
// Terv: docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md
//
// MIT CSINÁL: csak számol — csendkeresés a hangmintákból, a megtartott szakaszok, az idővonal
// átszámítása a vágások után, a feliratsorok és az SRT. Nincs benne DOM, fájl- és hálózatkezelés.
//
// ⚠️ KÉT HELYEN FUT UGYANAZ A FÁJL: a Node-tesztben (core/videovago-mag.test.js) ÉS a böngészőben —
// a build `/assets/free/vago/mag.js`-ként másolja ki (core/videovago-lib.js). Ezért NEM importálhat
// semmit, és nem hivatkozhat böngésző- vagy Node-objektumra (a teszt ezt szövegesen őrzi).
// ===================================================================

// A vágás erőssége: legalább ennyi ideig tartó csendet vágunk ki; a csendküszöb = zajpadló + eltolás.
export const ERO_FOKOK = {
  enyhe: { minCsendS: 0.8, eltolasDb: 6 },
  kozepes: { minCsendS: 0.55, eltolasDb: 8 },
  eros: { minCsendS: 0.35, eltolasDb: 10 }
};
export const RAHAGYAS_S = 0.12;     // a megtartott rész mindkét szélén — hogy ne „harapja el” a szavakat
export const MIN_MEGTART_S = 0.15;  // ennél rövidebb megmaradt darab csak villanás lenne → eldobjuk
export const MAX_HOSSZ_S = 180;     // a telefon memóriája miatt (spec 6.2)
export const MAX_BAJT = 300 * 1024 * 1024;

// Ha a hangos és a halk rész között nincs legalább ekkora különbség, nincs mit kivágni
// (csupa beszéd vagy csupa zene/csend) — a küszöb a „hangos” szint alá ennyivel kerül.
const KONTRASZT_DB = 20;
const SOR_SZUNET_S = 0.8;           // ekkora szünet után új feliratsor indul

/** Ablakonkénti RMS-energia. */
export function rmsAblakok(pcm, sampleRate, ablakS) {
  if (ablakS === undefined) ablakS = 0.02;
  const n = Math.max(1, Math.round(ablakS * sampleRate));
  const db = Math.floor(pcm.length / n);
  const ki = new Float32Array(db);
  for (let a = 0; a < db; a++) {
    let s = 0;
    for (let i = a * n; i < (a + 1) * n; i++) s += pcm[i] * pcm[i];
    ki[a] = Math.sqrt(s / n);
  }
  return ki;
}

function percentilis(rendezett, p) {
  if (!rendezett.length) return 0;
  const i = Math.min(rendezett.length - 1, Math.max(0, Math.floor(p * (rendezett.length - 1))));
  return rendezett[i];
}

/** Csend-szakaszok másodpercben. Zajpadló = a dB-értékek 10. percentilise; küszöb = padló + eltolás,
 *  de legfeljebb a hangos szint (95. percentilis) − 20 dB — így csupa beszédnél / csupa csendnél nem vág. */
export function csendek(rms, ablakS, ero) {
  const fok = ERO_FOKOK[ero] || ERO_FOKOK.kozepes;
  const dB = Array.prototype.map.call(rms, function (r) { return 20 * Math.log10(r + 1e-9); });
  const rendezett = dB.slice().sort(function (a, b) { return a - b; });
  const padlo = percentilis(rendezett, 0.1);
  const csucs = percentilis(rendezett, 0.95);
  const kuszob = Math.min(padlo + fok.eltolasDb, csucs - KONTRASZT_DB);
  const ki = [];
  let kezd = -1;
  for (let i = 0; i <= dB.length; i++) {
    const halk = i < dB.length && dB[i] < kuszob;
    if (halk && kezd < 0) kezd = i;
    if (!halk && kezd >= 0) {
      if ((i - kezd) * ablakS >= fok.minCsendS) ki.push({ start: kezd * ablakS, end: i * ablakS });
      kezd = -1;
    }
  }
  return ki;
}

/** A csendek komplementere, ráhagyással; az egymásba érők összeolvadnak, a túl rövidek kiesnek. */
export function megtartott(csendLista, hosszS, rahagyasS) {
  if (rahagyasS === undefined) rahagyasS = RAHAGYAS_S;
  const nyers = [];
  let t = 0;
  const rendezett = csendLista.slice().sort(function (a, b) { return a.start - b.start; });
  for (const c of rendezett) {
    if (c.start > t) nyers.push({ start: t, end: c.start });
    t = Math.max(t, c.end);
  }
  if (t < hosszS) nyers.push({ start: t, end: hosszS });
  const ki = [];
  for (const d of nyers) {
    const s = Math.max(0, d.start - rahagyasS), e = Math.min(hosszS, d.end + rahagyasS);
    const elozo = ki[ki.length - 1];
    if (elozo && s <= elozo.end) elozo.end = Math.max(elozo.end, e);
    else ki.push({ start: s, end: e });
  }
  return ki.filter(function (d) { return d.end - d.start >= MIN_MEGTART_S; });
}

/** Eredeti idő → a vágott videó ideje; a kivágott részbe eső időre null. */
export function atszamol(t, megt) {
  let eltolas = 0;
  for (const d of megt) {
    if (t < d.start) return null;
    if (t <= d.end) return eltolas + (t - d.start);
    eltolas += d.end - d.start;
  }
  return null;
}

/** A szavak a vágott idővonalon: a teljesen kivágott kimarad, a részben kivágott a legnagyobb
 *  megmaradt darabjára szorul. */
export function szavakAt(szavak, megt) {
  const ki = [];
  for (const sz of szavak) {
    let legjobb = null, atfedes = 0;
    for (const d of megt) {
      const a = Math.min(sz.end, d.end) - Math.max(sz.start, d.start);
      if (a > atfedes) { atfedes = a; legjobb = d; }
    }
    if (!legjobb) continue;
    const s = atszamol(Math.max(sz.start, legjobb.start), megt);
    const e = atszamol(Math.min(sz.end, legjobb.end), megt);
    ki.push(Object.assign({}, sz, { start: s, end: e }));   // a további mezők (pl. id) megmaradnak — a szerkesztés ezen követi a szót
  }
  return ki;
}

/** Feliratsorok: új sor mondatvégnél, `maxKar` elérésekor és nagy szünet után. */
export function sorokba(szavak, maxKar) {
  if (maxKar === undefined) maxKar = 42;
  const sorok = [];
  let akt = null;
  const lezar = function () { if (akt && akt.szavak.length) sorok.push(akt); akt = null; };
  for (const sz of szavak) {
    if (akt) {
      const utolso = akt.szavak[akt.szavak.length - 1];
      const hossz = akt.szavak.map(function (x) { return x.w; }).join(' ').length + 1 + sz.w.length;
      if (hossz > maxKar || sz.start - utolso.end > SOR_SZUNET_S) lezar();
    }
    if (!akt) akt = { start: sz.start, end: sz.end, szavak: [] };
    akt.szavak.push(sz);
    akt.end = sz.end;
    if (/[.!?…]$/.test(sz.w)) lezar();
  }
  lezar();
  return sorok;
}

function idoSrt(t) {
  const ms = Math.round(t * 1000);
  const p = function (n, h) { return String(n).padStart(h, '0'); };
  return p(Math.floor(ms / 3600000), 2) + ':' + p(Math.floor(ms / 60000) % 60, 2) + ':' + p(Math.floor(ms / 1000) % 60, 2) + ',' + p(ms % 1000, 3);
}

/** SubRip (.srt) szöveg. */
export function srt(sorok) {
  return sorok.map(function (s, i) {
    return (i + 1) + '\n' + idoSrt(s.start) + ' --> ' + idoSrt(s.end) + '\n' + s.szavak.map(function (x) { return x.w; }).join(' ') + '\n\n';
  }).join('');
}

/** Dekódolt hangdarabok ({ timestamp, csatornak: Float32Array[] }) EGY folytonos sávba csatornánként,
 *  az időbélyeg szerinti helyre; rés = csend, a hossz utáni rész és a negatív idő levágva.
 *  MIÉRT: a böngésző átmintavételezőjében (OfflineAudioContext) darabonként külön forrás 2508
 *  AAC-darabnál 6,6 s volt, egyetlen sávval 23 ms (12-05, mérve).
 *  `cel` megadásával abba ír (darabonkénti hívás — nem kell az összes darabot megtartani). */
export function osszefuz(darabok, sampleRate, csatornaSzam, hosszS, cel) {
  const n = Math.max(1, Math.ceil(hosszS * sampleRate));
  const ki = cel || [];
  if (!cel) for (let c = 0; c < csatornaSzam; c++) ki.push(new Float32Array(n));
  for (const d of darabok) {
    const kezd = Math.round(d.timestamp * sampleRate);
    for (let c = 0; c < csatornaSzam && c < d.csatornak.length; c++) {
      let forras = d.csatornak[c], hova = kezd;
      if (hova < 0) { forras = forras.subarray(-hova); hova = 0; }
      if (hova >= n) continue;
      ki[c].set(forras.subarray(0, n - hova), hova);
    }
  }
  return ki;
}

/** Az a feliratsor, amelyik a `t` (vágott) időpontban látszik; ha egyik sem, null.
 *  A sor a vége után még UTANA_S-ig kint marad, de ha közben új sor indult, az új nyer
 *  (12-05 élő próba: az első találat miatt az előző sor 0,25 s-ig rátakart az újra). */
export const UTANA_S = 0.25;
export function aktivSor(sorok, t) {
  let ki = null;
  for (const s of sorok) if (t >= s.start && t <= s.end + UTANA_S && (!ki || s.start >= ki.start)) ki = s;
  return ki;
}

/** A `t` időpontban elhangzó szó indexe a soron belül; ha épp nincs szó, -1. */
export function aktivIndex(sor, t) {
  for (let i = 0; i < sor.szavak.length; i++) if (t >= sor.szavak[i].start && t <= sor.szavak[i].end) return i;
  return -1;
}

/** Elfér-e a videó a telefon memóriájában — a nehéz letöltés ELŐTT ellenőrizzük. */
export function korlatEllenor(hosszS, bajt) {
  if (hosszS > MAX_HOSSZ_S) return { ok: false, kod: 'HOSSZ' };
  if (bajt > MAX_BAJT) return { ok: false, kod: 'MERET' };
  return { ok: true };
}

/**
 * A Whisper nem-beszédre (zene, taps) címkét ír: „Music”, „[Music]”, „(applause)”, „♪”. Ezek nem
 * felirat-szavak — különben a zenés videó „Nem találtam beszédet” ága (Review Focus 1) soha nem futna.
 *  (a) a címke-alakú szavak (zárójelben / csillagok közt / csak hangjegy és írásjel) MINDIG kiesnek;
 *  (b) ha a maradék MIND csupasz címke-szó, üres listát adunk; a valódi beszédben elhangzó „music” marad.
 * @param {{w:string,start:number,end:number}[]} szavak
 */
const CIMKE_ALAK = /^\[.*\]$|^\(.*\)$|^\*.*\*$/;
const NEM_BESZED = ['music', 'applause', 'laughter', 'laughing', 'silence', 'noise', 'inaudible', 'blank_audio',
  'zene', 'música', 'musica', 'aplausos', 'risas', 'taps', 'nevetés'];
export function beszedSzavak(szavak) {
  const marad = (szavak || []).filter(function (s) {
    const w = String(s.w || '').trim();
    if (!w || CIMKE_ALAK.test(w)) return false;
    return /[\p{L}\p{N}]/u.test(w) && !/^[♪♫]+$/u.test(w);   // csak hangjegy / írásjel → címke
  });
  const csupaszCimke = marad.length > 0 && marad.every(function (s) {
    return NEM_BESZED.indexOf(String(s.w).trim().toLowerCase().replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '')) >= 0;
  });
  return csupaszCimke ? [] : hurokNelkul(marad);
}

/**
 * 🔁 A Whisper érthető beszéd nélküli (zajos, zenés) hangra ISMÉTLŐ HURKOT ír, és az beégett a feliratba (12-13, a user
 * Redmijén mérve: „Okay ×223”, „a szállat, a szállat, …”). A hurokból egy előfordulás marad, az eredeti időzítésével.
 *  • egy szónál csak 4 ismétléstől: a „no, no, no” / „very, very, very good” valódi beszéd; kifejezésnél 3-tól;
 *  • ha a szöveg nagyobb része hurok volt ÉS alig maradt valami, a maradék is találgatás → üres lista, így a látogató a
 *    „nem találtunk beszédet” üzenetet kapja. Hosszabb maradék = valódi beszéd volt a zaj mellett → megmarad.
 */
const HUROK_MAX_SZO = 8;        // a leghosszabb figyelt kifejezés
const HUROK_MARADEK_SZO = 15;   // a mért zagyvaságból legfeljebb ennyi szó maradt a hurok összehúzása után
function hurokNelkul(szavak) {
  const kulcs = szavak.map(function (s) { return String(s.w).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); });
  const ki = [];
  let i = 0;
  while (i < szavak.length) {
    let lepes = 1, marad = 1;
    for (let p = 1; p <= HUROK_MAX_SZO && i + p < szavak.length; p++) {
      let j = i + p;
      while (j < szavak.length && kulcs[j] === kulcs[j - p]) j++;
      const ismetles = Math.floor((j - i) / p);
      if (ismetles >= (p === 1 ? 4 : 3)) { lepes = ismetles * p; marad = p; break; }
    }
    for (let k = 0; k < marad; k++) ki.push(szavak[i + k]);
    i += lepes;
  }
  const foleg = szavak.length - ki.length > szavak.length / 2;
  return foleg && ki.length <= HUROK_MARADEK_SZO ? [] : ki;
}

/**
 * A renderelt hang pontos elhelyezése egy megtartott szakaszon belül (12-05, átnézés: a hang időbélyeg
 * szerint kerül a kimenetbe, nem „egymás után fűzve” — különben a hangsáv késői kezdete vagy egy hézag
 * az egész videót elcsúsztatná). Minden érték MINTA a forrás idővonalán.
 *  kurzor   = a szakasz eddig kiadott vége (indulás: szakKezd)
 *  pufKezd  = a dekódolt puffer első mintájának helye, pufHossz = a hossza
 *  [szakKezd, szakVeg) = a megtartott szakasz
 * Vissza: { nulla: ennyi csendmintát kell ELŐRE tenni (hézag), tol/ig: a pufferből a [tol, ig) rész,
 *           kurzor: az új kurzor }. Ha a puffer nem ad hozzá semmit (a kurzor mögött / a szakasz után van),
 *           nulla = 0, tol = ig = 0 és a kurzor változatlan.
 */
export function hangIllesztes(kurzor, pufKezd, pufHossz, szakKezd, szakVeg) {
  const veg = Math.min(pufKezd + pufHossz, szakVeg);
  const kezd = Math.max(pufKezd, szakKezd, kurzor);
  if (veg <= kezd) return { nulla: 0, tol: 0, ig: 0, kurzor };
  return { nulla: kezd - kurzor, tol: kezd - pufKezd, ig: veg - pufKezd, kurzor: veg };
}

/** A szakasz végén hiányzó csendminták száma — így minden szakasz hangja pontosan szakVeg − szakKezd hosszú. */
export function hangVeg(kurzor, szakVeg) {
  return Math.max(0, szakVeg - kurzor);
}

/** 12-27: vágásnál a két rész hullámformája nem ott folytatódik, ahol abbamaradt — ez hallhatóan kattan. A valódi varratok (varratok()) mellett
 *  5 ms alatt halkul el és jön vissza a hang. csatornak: a szakasz egy darabja, helyben módosul; pos: hol kezdődik a szakaszon belül;
 *  n: a szakasz hossza mintában; v: { be, ki } — az elején / a végén van-e varrat. */
export function varratHalk(csatornak, pos, n, sr, v) {
  const h = Math.min(Math.round(0.005 * sr), n >> 1);
  if (!h || !(v.be || v.ki)) return;
  for (const d of csatornak) {
    if (v.be) for (let i = 0; i < d.length && pos + i < h; i++) d[i] *= (pos + i) / h;
    if (v.ki) for (let i = Math.max(0, n - h - pos); i < d.length; i++) d[i] *= Math.max(0, n - 1 - pos - i) / h;
  }
}

/** Hol van valódi varrat: a videó eleje, vége és az egymás után folytatódó részek közt nincs. */
export function varratok(megt) {
  const ugras = (a, b) => !!a && !!b && Math.abs(a.end - b.start) > 1e-4;
  return megt.map((d, i) => ({ be: ugras(megt[i - 1], d), ki: ugras(d, megt[i + 1]) }));
}

/** Hány darabban dolgozza fel a Whisper-csővezeték a hangot (chunk_length_s / stride_length_s) — az
 *  átírási haladás-jelzéshez. A transformers.js ciklusával egyezik: lépés = chunk − 2·stride. */
export function darabSzam(mintaSzam, sampleRate, chunkS, strideS) {
  const darab = sampleRate * chunkS, lepes = darab - 2 * sampleRate * strideS;
  if (mintaSzam <= darab || lepes <= 0) return 1;
  return 1 + Math.ceil((mintaSzam - darab) / lepes);
}


/** Telefon/tablet-e: `mobil` = navigator.userAgentData.mobile, `ua` = navigator.userAgent (12-06, záró átnézés I2). */
export function mobilEszkoz(g) {
  return !!g && (g.mobil === true || /Android|iPhone|iPad|Mobi/.test(String(g.ua || '')));
}

/** Az alapértelmezett felismerő-modell az eszköz szerint — EGYETLEN hely, hogy a telefonos mérés
 *  (Task 4 kapu) egy sorban átállíthassa. 12-05 (user: „jó lenne telefonra és pc-re is”): asztalon, ahol van
 *  WebGPU, a pontosabb base megy (asztali mérés: 22 s / 53 s hang); minden más esetben a kisebb, gyorsabb tiny.
 *  12-06 (záró átnézés I2, controller): TELEFONON MINDIG tiny, WebGPU-val is — a base WebGPU-n ~200 MB-os
 *  letöltés (fp32 kódoló), mobilnetről bejelentés nélkül nem mehet le.
 *  @param {{webgpu?: boolean, mobil?: boolean, ua?: string}} [g] */
export function alapModell(g) {
  if (!g || !g.webgpu || mobilEszkoz(g)) return 'tiny';
  return 'base';
}

/** A felismerő futtatási eszköze: telefonon MINDIG 'wasm' (CPU), máshol undefined (a worker dönt: WebGPU, ha van).
 *  12-13 VALÓDI TELEFONOS MÉRÉS (a user Redmi Note 14 Pro 5G-je, Chrome 158, adb-n át vezérelve), TISZTA beszéddel
 *  (a heti MI-híradó 32 s-os videója): mind a 4 modell×eszköz változat helyes, 42 szavas feliratot adott, de a tiny
 *  CPU-n (wasm) volt a LEGGYORSABB (19 s; tiny WebGPU 24 s, base wasm 27 s, base WebGPU 33 s), és pontosabb is
 *  (a tiny WebGPU „we're”-t írt „were” helyett). → telefonon a CPU-út a jobb. (Egy korábbi, érthető beszéd nélküli
 *  videón minden változat zagyvaságot hallucinált — az NEM a WebGPU hibája volt.) Asztali WebGPU-n a felirat helyes
 *  és gyors (12-05 próba: base 91 szó / 53 s) → ott marad a worker döntése.
 *  @param {{webgpu?: boolean, mobil?: boolean, ua?: string}} [g] */
export function alapEszkoz(g) {
  return mobilEszkoz(g) ? 'wasm' : undefined;
}

/** A modell első letöltésének mért, kerekített mérete (MB) — a Start előtti „kb. N MB, Wi-Fi ajánlott” jelzéshez.
 *  Mérve 12-05: base WebGPU-n ~197 MB, tiny ~40 MB. */
export const MODELL_MB = { base: 200, tiny: 40 };

/** A látogató javításai a szavakon: szerk = { [id]: 'új szöveg' }. Üres szöveg = a szó kimarad a feliratból;
 *  a belső szóköz egyre zsugorodik. Az eredeti szavakat nem módosítja. */
export function szavakSzerkesztve(szavak, szerk) {
  const ki = [];
  for (const sz of szavak) {
    if (szerk && Object.prototype.hasOwnProperty.call(szerk, sz.id)) {
      const w = String(szerk[sz.id]).replace(/\s+/g, ' ').trim();
      if (!w) continue;
      ki.push(Object.assign({}, sz, { w }));
    } else ki.push(sz);
  }
  return ki;
}

/** A vágott idővonal `t` ideje → az eredeti videó ideje (az atszamol fordítottja); a határon az előző szakasz vége. */
export function forrasIdo(t, megt) {
  if (!megt.length) return 0;
  if (t <= 0) return megt[0].start;
  let maradt = t;
  for (const d of megt) {
    const hossz = d.end - d.start;
    if (maradt <= hossz) return d.start + maradt;
    maradt -= hossz;
  }
  return megt[megt.length - 1].end;
}

/** A videószerkesztéshez hiányzó böngésző-képességek (pl. a Facebook-app belső böngészőjében). */
export function kepessegek(g) {
  return ['VideoDecoder', 'VideoEncoder', 'AudioDecoder', 'AudioEncoder', 'WebAssembly', 'Worker']
    .filter(function (n) { return !g || g[n] === undefined || g[n] === null; });
}

/**
 * A telefonos sebességpróba kimásolható szövege (0. kapu): soronként egy „kulcs: érték”.
 * Az érték egy sorba kerül (a User-Agent / hibaüzenet sortörése nem bonthatja szét a listát);
 * ami nincs (undefined/null) az „n/a”.
 * @param {Array<[string, any]>} parok
 */
export function probaSzoveg(parok) {
  return parok.map(function (p) {
    const v = p[1] === undefined || p[1] === null ? 'n/a' : String(p[1]).replace(/\s*[\r\n]+\s*/g, ' ').trim();
    return p[0] + ': ' + (v === '' ? 'n/a' : v);
  }).join('\n');
}

/**
 * Az időtúllépő átírás hibasora a próbalapon: az utolsó jel (fázis + százalék) maga is mérési adat.
 * @param {string|null} fazis 'letoltes'|'atiras'|null (null: még egyetlen jel sem jött)
 * @param {number|null} szazalek
 * @param {string} ok 'csend' (a jelek elmaradtak) | 'felso' (az abszolút felső korlát)
 */
export function idotullepesSzoveg(fazis, szazalek, ok) {
  const jel = fazis ? fazis + ' ' + szazalek + '%' : 'nem jött jel';
  return 'időtúllépés (' + (ok === 'felso' ? 'felső korlát' : 'csend') + '; utolsó jel: ' + jel + ')';
}

/**
 * A feliratsor tördelése úgy, hogy MINDEN sor elférjen a kép szélességében (12-06, záró átnézés M2: álló
 * videón a „nagy” stílus 42 karakteres sora kilógott). Mohó tördelés; ha `maxSor`-nál több sor kellene, vagy
 * egy szó magában is szélesebb, a betűméret arányosan csökken (×0,92 lépésben, legfeljebb `minArany`-ig).
 * A legkisebb aránynál a szélesség a fontosabb: akkor több sor is lehet.
 * @param {number[]} szel  a szavak szélessége a TELJES betűméreten (a kiemelt szó helyével együtt)
 * @param {number} ter  a szóköz szélessége a teljes betűméreten
 * @param {number} maxW  a megengedett sorszélesség (px)
 * @returns {{arany: number, sorok: number[][]}}  arany: a betűméret szorzója; sorok: szó-indexek soronként
 */
export function feliratElrendez(szel, ter, maxW, maxSor, minArany) {
  if (maxSor === undefined) maxSor = 2;
  if (minArany === undefined) minArany = 0.5;
  const tordel = function (hatar) {
    const sorok = [];
    let akt = null, w = 0;
    for (let i = 0; i < szel.length; i++) {
      if (akt && w + ter + szel[i] > hatar) { sorok.push(akt); akt = null; }
      if (!akt) { akt = [i]; w = szel[i]; } else { akt.push(i); w += ter + szel[i]; }
    }
    if (akt) sorok.push(akt);
    return sorok;
  };
  const szelesseg = function (sor) {
    let w = ter * (sor.length - 1);
    for (const i of sor) w += szel[i];
    return w;
  };
  let arany = 1;
  for (;;) {
    const hatar = maxW / arany;
    const sorok = tordel(hatar);
    const fer = sorok.every(function (s) { return szelesseg(s) <= hatar + 1e-9; });
    if ((fer && sorok.length <= maxSor) || arany <= minArany) {
      if (fer || arany > minArany) return { arany, sorok };
      // a legkisebb arány mellett is kilógó egyetlen szó: annyival kisebb, hogy elférjen
      let kell = minArany;
      for (const s of sorok) kell = Math.min(kell, maxW / szelesseg(s));
      return { arany: kell, sorok };
    }
    arany = Math.max(minArany, arany * 0.92);
  }
}

/**
 * A felirat LEGALSÓ sorának függőleges közepe (px) — a szerkesztőablak „felirat helye” választója (2026-12-17).
 * hely nélkül (a régi vágólap hívása) a MOSTANI kinézet: a „nagy” stílus középen, a többi lent.
 * @param {'lent'|'kozep'|'fent'|undefined} hely
 * @param {string} stilus  'klasszikus' | 'doboz' | 'nagy'
 * @param {number} h  a kép magassága (px)
 * @param {number} sorDb  hány sorban áll a felirat
 * @param {number} sorMag  egy sor magassága (px)
 */
export function feliratAlja(hely, stilus, h, sorDb, sorMag) {
  if (hely === undefined) hely = stilus === 'nagy' ? 'kozep' : 'lent';
  if (hely === 'fent') return h * 0.14 + (sorDb - 1) * sorMag;
  if (hely === 'kozep') return h * 0.5 + (sorDb - 1) * sorMag / 2;
  return h * (1 - 0.14);
}

// ===================================================================
// 🎧 ZAJSZŰRŐ (GTCRN) — a tiszta logika (2026-12-07). A böngészős rész: website/assets/free/vago/hang.js
// ===================================================================
// A mérések (Task 1 jelentés, .superpowers/sdd/2026-12-06-zajszuro/task-1-report.md):
//  • a worklet CSAK 16 vagy 48 kHz-en él → mi 48 kHz-et használunk;
//  • a processzor (WASM) aszinkron indul: ha a renderelés előbb kezdődik, a kimenet TÖKÉLETESEN NÉMA, hiba nélkül
//    → várakozás + RMS-ellenőrzés + egyszer újra, hosszabb várakozással, különben az eredeti hang;
//  • a kimenet ~1530 mintával (32 ms) KÉSIK → a bemenet végére csendes farok, a kimenet elejéről a késés eldobva.

export const TISZTITO_HZ = 48000;
export const TISZTITO_KESES = 1536;                // 2×768 minta @48 kHz (mérve ~1530) — a modell két kerete
export const TISZTITO_VARAKOZAS_MS = [1000, 3000]; // a node létrehozása és a renderelés között; az újrapróbánál hosszabb
const TISZTITO_FAROK_S = 0.05;                     // a bemenet végére tett csend (≥ a késés)
const NEMA_BE_RMS = 0.001;                         // −60 dBFS: e fölött a bemenet „van hang”
const NEMA_KI_RMS = 0.00001;                       // −100 dBFS: e alatt a kimenet „néma”

/** A minták négyzetes közepe (0, ha üres). */
export function pcmRms(pcm) {
  if (!pcm || !pcm.length) return 0;
  let s = 0;
  for (let i = 0; i < pcm.length; i++) s += pcm[i] * pcm[i];
  return Math.sqrt(s / pcm.length);
}

/** Igaz, ha a bemenet nem néma, de a kimenet az → a processzor nem indult el (néma-kimenet csapda). */
export function tisztitasNema(be, ki) {
  return pcmRms(be) > NEMA_BE_RMS && pcmRms(ki) < NEMA_KI_RMS;
}

/** A renderelt kontextus hossza (minta): az eredeti hossz + a késés + csendes farok. */
export function tisztitasHossz(n, sampleRate) {
  return n + TISZTITO_KESES + Math.round(TISZTITO_FAROK_S * sampleRate);
}

/** A renderelt kimenetből az eredeti hosszú, késés-mentes rész (rövid kimenetnél nullákkal tölt). */
export function tisztitasKesesLevag(ki, n, keses) {
  return pcmSzelet(ki, keses, keses + n);
}

/** A [i, j) mintatartomány új tömbben; a pcm vége utáni rész nulla. */
export function pcmSzelet(pcm, i, j) {
  const ki = new Float32Array(Math.max(0, j - i));
  if (i < pcm.length) ki.set(pcm.subarray(i, Math.min(j, pcm.length)));
  return ki;
}

/** A haladás-jelzés szünetei (másodperc): lépésS-enként, 128-as renderblokkra igazítva, szigorúan növekvők, a hossz alatt. */
export function tisztitasLepesek(hosszMinta, sampleRate, lepesS) {
  const ki = [];
  const blokk = 128;
  const lepes = Math.max(1, Math.round(lepesS * sampleRate / blokk)) * blokk;
  let utolso = 0;
  for (let m = lepes; m < hosszMinta; m += lepes) {
    if (m > utolso) { ki.push(m / sampleRate); utolso = m; }
  }
  return ki;
}

/**
 * A zajszűrés próbálkozási logikája (a tényleges renderelést az `egyProba` végzi).
 * Néma kimenetnél a következő, hosszabb várakozással újra; ha mind néma, vagy kivétel jön → az EREDETI hang (ok:false).
 * A megszakítás (AbortError / jel.aborted) nem hiba: továbbdobjuk, újrapróba nincs.
 * @param {Float32Array} be  az eredeti (48 kHz) hang
 * @param {number[]} varakozasok  ms; próbánként egy
 * @param {(varMs:number)=>Promise<Float32Array>} egyProba  a késés-mentes, eredeti hosszú kimenet
 * @param {{aborted:boolean}} [jel]
 * @returns {Promise<{ok:boolean, pcm:Float32Array, miert?:string}>}  ok:false esetén miert = 'nema' | 'hiba'
 */
export async function tisztitasFutatas(be, varakozasok, egyProba, jel) {
  const megszakitva = function () { const e = new Error('MEGSZAKITVA'); e.name = 'AbortError'; return e; };
  for (let i = 0; i < varakozasok.length; i++) {
    if (jel && jel.aborted) throw megszakitva();
    let ki;
    try { ki = await egyProba(varakozasok[i]); }
    catch (e) {
      if (e && e.name === 'AbortError') throw e;
      if (typeof console !== 'undefined') console.warn('[vago] tisztítás:', e);   // a valódi ok a konzolon (a látogató csak a figyelmeztető sort látja)
      return { ok: false, pcm: be, miert: 'hiba' };
    }
    if (jel && jel.aborted) throw megszakitva();
    if (!tisztitasNema(be, ki)) return { ok: true, pcm: ki };
  }
  return { ok: false, pcm: be, miert: 'nema' };
}
