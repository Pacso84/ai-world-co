// 🎚️ Hangszín (5 sávos EQ) — élő előnézet + a letöltött videó hangja ugyanazzal a szűrőlánccal (2026-12-17).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → szerkesztőablak.
// A „Tiszta beszéd / Mély hang / Saját” hangszín csak akkor őszinte, ha amit a lejátszóban hallasz,
// az kerül a kész fájlba is — ezért az élő lánc és a render UGYANABBÓL a szűrő-leírásból (eqParameterek) épül.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 3)
//
// ⚠️ Semmit nem tárol a böngészőben (se tár, se adatbázis); az AudioContext csak a lejátszás-gesztus után jön létre.
import { eqParameterek } from './szerkeszto-mag.js';

// Egy BiquadFilterNode a mag leírása szerint (közös: élő és offline lánc).
function szuroKesz(ctx, p) {
  const f = ctx.createBiquadFilter();
  f.type = p.type;
  f.frequency.value = p.frequency;
  f.gain.value = p.gain;
  if (p.Q != null) f.Q.value = p.Q;
  return f;
}

/**
 * Élő lánc egy <video>/<audio> elemhez: forrás → 5 szűrő → kimenet.
 * @param {HTMLMediaElement} media
 * @returns {{beallit(dbk: number[]|null): void, megkerul(igen: boolean): void, bezar(): void}}
 *   beallit(null) = minden sáv 0 dB (a hang változatlan); megkerul(true) = a szűrők kihagyva (összehasonlításhoz).
 */
export function eqElo(media) {
  let ctx = null, forras = null, szurok = [];
  let ertekek = null;      // a kért dB-értékek (a lánc létrejötte előtt is megjegyezzük)
  let megkerulve = false;
  let bezart = false;

  // Az útvonal: megkerülve a forrás közvetlenül a kimenetre megy, különben végig a szűrőkön.
  function utvonal() {
    if (!ctx || !forras) return;
    try { forras.disconnect(); } catch (e) { /* még nem volt kötve */ }
    if (megkerulve || !szurok.length) forras.connect(ctx.destination);
    else forras.connect(szurok[0]);
  }

  function gainFrissit() {
    const ps = eqParameterek(ertekek);   // null → [] → alább minden gain 0
    for (let i = 0; i < szurok.length; i++) szurok[i].gain.value = ps[i] ? ps[i].gain : 0;
  }

  // A lánc az ELSŐ valódi igénynél épül (böngészők: AudioContext csak felhasználói gesztus után indulhat);
  // a createMediaElementSource elemenként csak egyszer hívható és az elem hangja onnantól csak a láncon át szól.
  function felepit() {
    if (ctx || bezart) return;
    const AC = typeof AudioContext !== 'undefined' ? AudioContext : (typeof webkitAudioContext !== 'undefined' ? webkitAudioContext : null);
    if (!AC) return;
    ctx = new AC();
    forras = ctx.createMediaElementSource(media);
    // a szűrőket 0 dB-lel hozzuk létre a mag leírása szerint, majd a kért értékeket állítjuk rájuk
    szurok = eqParameterek([0, 0, 0, 0, 0]).map(function (p) { return szuroKesz(ctx, p); });
    for (let i = 0; i < szurok.length - 1; i++) szurok[i].connect(szurok[i + 1]);
    szurok[szurok.length - 1].connect(ctx.destination);
    gainFrissit();
    utvonal();
  }

  function folytat() {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () { /* a következő gesztus újra próbálja */ });
  }

  // lejátszás-gesztus: ekkor épül (ha már van kért EQ), és az esetleg felfüggesztett kontextus indul
  const lejatszasra = function () { if (ertekek) felepit(); folytat(); };
  media.addEventListener('play', lejatszasra);

  return {
    beallit(dbk) {
      ertekek = Array.isArray(dbk) ? dbk.slice() : null;
      // „ki” (null) és még nincs lánc: nem is hozunk létre semmit — az elem hangja érintetlen marad
      if (!ctx && ertekek) felepit();
      gainFrissit();
      folytat();
    },
    megkerul(igen) {
      megkerulve = !!igen;
      utvonal();
    },
    bezar() {
      bezart = true;
      media.removeEventListener('play', lejatszasra);
      if (!ctx) return;
      try { forras.disconnect(); } catch (e) { /* már leválasztva */ }
      szurok.forEach(function (f) { try { f.disconnect(); } catch (e) { /* már leválasztva */ } });
      ctx.close().catch(function () { /* már zárva */ });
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
  const off = new OfflineAudioContext(buf.numberOfChannels, buf.length, buf.sampleRate);
  const src = off.createBufferSource();
  src.buffer = buf;
  const szurok = eqParameterek(dbk).map(function (p) { return szuroKesz(off, p); });
  let elozo = src;
  szurok.forEach(function (f) { elozo.connect(f); elozo = f; });
  elozo.connect(off.destination);
  src.start(0);
  return off.startRendering();
}
