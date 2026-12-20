// 🎚️ Hangszín (5 sávos EQ) — élő előnézet + a letöltött videó hangja ugyanazzal a szűrőlánccal (2026-12-17).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → szerkesztőablak.
// A „Tiszta beszéd / Mély hang / Saját” hangszín csak akkor őszinte, ha amit a lejátszóban hallasz,
// az kerül a kész fájlba is — ezért az élő lánc és a render UGYANABBÓL a szűrő-leírásból (eqParameterek) épül.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 3)
//
// ⚠️ Semmit nem tárol a böngészőben (se tár, se adatbázis); az AudioContext csak a lejátszás-gesztus után jön létre.
import { eqParameterek } from './szerkeszto-mag.js';

/** A kész videó hangján ennél hosszabb (mp) anyagra nem futtatjuk az EQ-t: az egész hang egy pufferben van. */
export const EQ_MAX_MP = 1200;

// Egy BiquadFilterNode a mag leírása szerint (közös: élő és offline lánc).
function szuroKesz(ctx, p) {
  const f = ctx.createBiquadFilter();
  f.type = p.type;
  f.frequency.value = p.frequency;
  f.gain.value = p.gain;
  if (p.Q != null) f.Q.value = p.Q;
  return f;
}

// A createMediaElementSource elemenként csak EGYSZER hívható, és az elem hangját végleg átirányítja a kontextusba.
// Ezért elemenként megjegyezzük a kontextust és a forrás-csomópontot: egy második eqElo ugyanazzal az elemmel
// újrahasználja (nem dob InvalidStateError-t), és a bezar() sem némítja el az elemet.
const lancok = new WeakMap();

// 12-20 (Task 8): ha van zajszűrt hang, a lejátszásban is AZ szól (a hallott = a letöltött). A puffer a videó órájához igazodik;
// ennél nagyobb elcsúszásnál (mp) onnan indul újra, ahol a kép áll.
const CSUSZAS_S = 0.08;
const IGAZITO_ESEMENYEK = ['playing', 'pause', 'waiting', 'seeking', 'seeked', 'timeupdate', 'ended'];

/**
 * Élő lánc egy <video>/<audio> elemhez: forrás → 5 szűrő → kimenet.
 * @param {HTMLMediaElement} media
 * @returns {{beallit(dbk: number[]|null): void, csere(h: {pcm: Float32Array, sampleRate: number}|null): void, megkerul(igen: boolean): void, bezar(): void}}
 *   beallit(null) = minden sáv 0 dB (a hang változatlan); megkerul(true) = a szűrők kihagyva (összehasonlításhoz).
 *   csere(h) = az elem saját hangja helyett ez szól (az elem idővonalán, a szűrőkön át); csere(null) = újra a saját hangja.
 *   Ha a lánc nem építhető fel (nincs Web Audio, vagy az elem forrása már foglalt), az elem a szokásos módon,
 *   szűretlenül szól tovább, és a beállítások ártalmatlan üres műveletek.
 */
export function eqElo(media) {
  let ctx = null, forras = null, szurok = [];
  let ertekek = null;      // a kért dB-értékek (a lánc létrejötte előtt is megjegyezzük)
  let megkerulve = false;
  let bezart = false;
  let hibas = false;       // a lánc nem épült fel → az elem érintetlen, minden hívás no-op

  let csereHang = null;    // { pcm, sampleRate }: ez szól az elem saját hangja helyett
  let puffer = null;       // ugyanez AudioBufferként (a lánc létrejötte után)
  let szolo = null;        // { node, eltolas }: a most szóló puffer; eltolas = a hang ideje mínusz a kontextus órája

  let elozoT = -1;         // a kép órája az előző igazításkor: ebből látszik, hogy a kép tényleg halad
  let keret = 0;

  function pufferKeszit() {
    puffer = null;
    if (!csereHang) return;
    try {
      const b = new AudioBuffer({ length: csereHang.pcm.length, numberOfChannels: 1, sampleRate: csereHang.sampleRate });
      b.copyToChannel(csereHang.pcm, 0);
      puffer = b;
    } catch (e) { console.warn('[eq] a szűrt hang előnézete:', e); /* nem fért a memóriába: az eredeti szól, a kész fájl így is a szűrt hangot kapja */ }
  }

  function szoloAll() {
    if (!szolo) return;
    szolo.node.stop();
    szolo.node.disconnect();
    szolo = null;
  }

  // A cserélt hang a kép mellé: csak akkor indul, amikor a kép már halad, és onnan, ahol jár. Ugrás után a dekódolás miatt a kép
  // még állhat egy darabig; ha a hang nem várná meg, a vágásnál többször is elölről kezdené (dadogna).
  function szoloIgazit() {
    const t = media.currentTime, halad = t !== elozoT;
    elozoT = t;
    if (!ctx || !puffer || megkerulve || media.paused || media.seeking) { szoloAll(); return; }
    if (szolo && Math.abs(ctx.currentTime + szolo.eltolas - t) < CSUSZAS_S) return;
    szoloAll();
    if (!halad) {
      cancelAnimationFrame(keret);
      keret = requestAnimationFrame(szoloIgazit);
      return;
    }
    const node = ctx.createBufferSource();
    node.buffer = puffer;
    node.connect(szurok[0]);
    node.start(0, t);
    szolo = { node: node, eltolas: t - ctx.currentTime };
  }

  // Az útvonal: megkerülve a forrás közvetlenül a kimenetre megy, különben végig a szűrőkön.
  function utvonal() {
    if (!ctx || !forras) return;
    try { forras.disconnect(); } catch (e) { /* még nem volt kötve */ }
    if (megkerulve || !szurok.length) forras.connect(ctx.destination);
    else if (puffer) {
      // némítva, de BEKÖTVE: a sehova nem kötött elem hangját a böngésző nem olvasná, és a kép is megállna
      const nema = ctx.createGain();
      nema.gain.value = 0;
      forras.connect(nema);
      nema.connect(ctx.destination);
    } else forras.connect(szurok[0]);
    szoloIgazit();
  }

  function gainFrissit() {
    const ps = eqParameterek(ertekek);   // null → [] → alább minden gain 0
    for (let i = 0; i < szurok.length; i++) szurok[i].gain.value = ps[i] ? ps[i].gain : 0;
  }

  // A lánc az ELSŐ valódi igénynél épül (böngészők: AudioContext csak felhasználói gesztus után indulhat).
  function felepit() {
    if (ctx || bezart || hibas) return;
    let c = null, f = null;
    const kesz = lancok.get(media);
    if (kesz) { c = kesz.ctx; f = kesz.forras; }
    else {
      try {
        const AC = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
        if (!AC) { hibas = true; return; }
        c = new AC();
        try {
          f = c.createMediaElementSource(media);
        } catch (e) {
          // a forrás nem vehető át (pl. már másik kontextusé): az elem érintetlen, a kontextust eldobjuk
          try { c.close().catch(function () { /* már zárva */ }); } catch (e2) { /* nincs mit */ }
          hibas = true; return;
        }
        lancok.set(media, { ctx: c, forras: f });
      } catch (e) {
        hibas = true; return;
      }
    }
    // a szűrőket 0 dB-lel hozzuk létre a mag leírása szerint, majd a kért értékeket állítjuk rájuk
    try {
      const sz = eqParameterek([0, 0, 0, 0, 0]).map(function (p) { return szuroKesz(c, p); });
      for (let i = 0; i < sz.length - 1; i++) sz[i].connect(sz[i + 1]);
      sz[sz.length - 1].connect(c.destination);
      szurok = sz;
    } catch (e) {
      // a szűrők nem épültek: a forrás közvetlenül a kimenetre, hogy az elem ne maradjon néma
      try { f.disconnect(); } catch (e2) { /* nem volt kötve */ }
      f.connect(c.destination);
      hibas = true; return;
    }
    ctx = c; forras = f;
    gainFrissit();
    pufferKeszit();
    utvonal();
  }

  function folytat() {
    // nem csak 'suspended': az iPhone egy hívás után 'interrupted'-et ad, és a videó némán futna tovább
    if (ctx && ctx.state !== 'running') ctx.resume().catch(function () { /* a következő gesztus újra próbálja */ });
  }

  // lejátszás-gesztus: ekkor épül (ha már van kért EQ vagy cserélt hang), és az esetleg felfüggesztett kontextus indul
  const lejatszasra = function () { if (ertekek || csereHang) felepit(); folytat(); };
  media.addEventListener('play', lejatszasra);
  IGAZITO_ESEMENYEK.forEach(function (n) { media.addEventListener(n, szoloIgazit); });

  return {
    beallit(dbk) {
      ertekek = Array.isArray(dbk) ? dbk.slice() : null;
      if (hibas || bezart) return;
      // „ki” (null) és még nincs lánc: nem is hozunk létre semmit — az elem hangja érintetlen marad
      if (!ctx && ertekek) felepit();
      gainFrissit();
      folytat();
    },
    csere(h) {
      if (h === csereHang) return;
      csereHang = h;
      if (hibas || bezart) return;
      if (!ctx) { if (h) felepit(); return; }
      pufferKeszit();
      utvonal();
    },
    megkerul(igen) {
      if (megkerulve === !!igen) return;   // fölösleges újrakötés lejátszás közben kattanna
      megkerulve = !!igen;
      utvonal();
    },
    bezar() {
      bezart = true;
      media.removeEventListener('play', lejatszasra);
      IGAZITO_ESEMENYEK.forEach(function (n) { media.removeEventListener(n, szoloIgazit); });
      szoloAll();
      if (!ctx) return;
      // A kontextust NEM zárjuk: a createMediaElementSource miatt az elem hangja csak rajta át szól, egy zárt
      // kontextussal örökre néma maradna. A szűrőket leválasztjuk, a forrás közvetlenül a kimenetre kerül.
      try { forras.disconnect(); } catch (e) { /* már leválasztva */ }
      szurok.forEach(function (f) { try { f.disconnect(); } catch (e) { /* már leválasztva */ } });
      try { forras.connect(ctx.destination); } catch (e) { /* a kontextus már nincs */ }
      ctx = null; forras = null; szurok = [];
    }
  };
}

/**
 * A letöltött videó hangja: ugyanaz a lánc OfflineAudioContext-ben, egyben a TELJES hangon
 * (darabonként renderelve a darabhatárokon kattanna a szűrők állapota miatt).
 * @param {AudioBuffer} buf
 * @param {number[]} dbk  5 dB-érték
 * @returns {Promise<AudioBuffer>}  ugyanannyi csatorna / mintaszám / mintavétel
 */
export async function eqRender(buf, dbk) {
  if (!buf || !buf.length) return buf;
  const OAC = typeof OfflineAudioContext !== 'undefined' ? OfflineAudioContext : (typeof webkitOfflineAudioContext !== 'undefined' ? webkitOfflineAudioContext : null);
  if (!OAC) throw new Error('NINCS_OFFLINE_AUDIO');
  const off = new OAC(buf.numberOfChannels, buf.length, buf.sampleRate);
  const src = off.createBufferSource();
  src.buffer = buf;
  const szurok = eqParameterek(dbk).map(function (p) { return szuroKesz(off, p); });
  let elozo = src;
  szurok.forEach(function (f) { elozo.connect(f); elozo = f; });
  elozo.connect(off.destination);
  src.start(0);
  return off.startRendering();
}

/**
 * A kimeneti hang EQ-ja úgy, hogy az export SOSE bukjon el miatta (12-17, átnézés): ha a hang túl hosszú vagy
 * a render / a puffer-összefűzés hibázik, a SZŰRETLEN hang megy tovább, és az ok visszajön ('hossz' | 'hiba').
 * A megszakítást (jel.aborted) nem nyeli el.
 * @param {AudioBuffer[]} darabok  a kimenet darabjai sorrendben (EGYFORMA csatornaszám és mintavétel); siker után
 *   a lista kiürül (a darabok a GC-nek), hogy ne éljen egyszerre három példány
 * @param {number[]} dbk
 * @param {AbortSignal} [jel]
 * @returns {Promise<{lista: AudioBuffer[], ok: null|'hossz'|'hiba'}>} a kimenetre írandó pufferek (szűrt VAGY szűretlen)
 */
export async function eqAlkalmaz(darabok, dbk, jel) {
  let hossz = 0;
  darabok.forEach(function (b) { hossz += b.length; });
  const elso = darabok[0];
  if (hossz / elso.sampleRate > EQ_MAX_MP) return { lista: darabok.slice(), ok: 'hossz' };
  // egyetlen buffer: nem másoljuk újra
  let egy = elso;
  if (darabok.length > 1) {
    try {
      egy = new AudioBuffer({ length: hossz, numberOfChannels: elso.numberOfChannels, sampleRate: elso.sampleRate });
      let eltol = 0;
      for (const b of darabok) {
        for (let c = 0; c < egy.numberOfChannels; c++) egy.copyToChannel(b.getChannelData(c), c, eltol);
        eltol += b.length;
      }
    } catch (e) {
      return { lista: darabok.slice(), ok: 'hiba' };   // a darabok érintetlenek → szűretlenül mennek
    }
  }
  darabok.length = 0;   // az összefűzött puffer a szűretlen tartalék; a darabokra nincs több szükség
  try {
    return { lista: [await eqRender(egy, dbk)], ok: null };
  } catch (e) {
    if (jel && jel.aborted) throw e;
    return { lista: [egy], ok: 'hiba' };
  }
}
