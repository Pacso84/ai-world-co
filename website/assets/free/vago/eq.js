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

// A createMediaElementSource elemenként csak EGYSZER hívható, és az elem hangját végleg átirányítja a kontextusba.
// Ezért elemenként megjegyezzük a kontextust és a forrás-csomópontot: egy második eqElo ugyanazzal az elemmel
// újrahasználja (nem dob InvalidStateError-t), és a bezar() sem némítja el az elemet.
const lancok = new WeakMap();

// 12-20 (Task 8): ha van zajszűrt hang, a lejátszásban is AZ szól (a hallott = a letöltött). A puffer a videó órájához igazodik;
// ennél nagyobb elcsúszásnál (mp) onnan indul újra, ahol a kép áll.
const CSUSZAS_S = 0.08;
const INDUL_MS = 1000;   // ennyit várunk a hangkimenet indulására, mielőtt jelezzük, hogy az előnézet mást ad (rendesen pár száz ms alatt elindul)
const EBRED_MS = 1500;   // a kép ennyit vár a hangkimenet ébredésére, ha a videó hangja csak a láncon át szól
const ALTAT_MS = 1000;   // ennyi szünet után alszik el a hangkimenet (telefonon az akkut fogyasztaná); a rövid megállás és az ugrás nem altatja el
const IGAZITO_ESEMENYEK = ['playing', 'pause', 'waiting', 'seeking', 'seeked', 'timeupdate', 'ended'];

/**
 * Élő lánc egy <video>/<audio> elemhez: forrás → 5 szűrő → kimenet.
 * @param {HTMLMediaElement} media
 * @param {(igen: boolean) => void} [elter]  változáskor: igen = most nem a beállított hang hallatszik (a kész fájl ettől még jó)
 * @param {(ctx: AudioContext) => object} [keveroKeszit]  a zene keverője (zene.js zeneEloLetrehoz) a lánc kontextusában: az utolsó szűrő után ül
 * @returns {{atvett(): boolean, gesztus(): void, beallit(dbk: number[]|null): void, csere(h: {pcm: Float32Array, sampleRate: number}|null): void, megkerul(igen: boolean): void, bezar(): void,
 *   zene(zene: object|null, dal: object|null, videoHossz: number): void, zeneIndit(keszIdo: number, varakozik: boolean): void, zeneAll(): void, zeneUgras(keszIdo: number): void}}
 *   zene…() = a keverő azonos nevű műveletei. A zene() a lánc előtt is hívható (megjegyzi); a többi keverő nélkül, és amíg az eredeti szól, nem tesz semmit.
 *   gesztus() = a hangkimenet indítása: CSAK valódi koppintás / billentyű kezelőjéből hívható, e nélkül nincs hanglánc (a többi hívás csak megjegyzi
 *   a kért beállítást). Amíg a kontextus nem fut, az elem érintetlen: a saját hangja szól, és a következő gesztus() újra próbálja.
 *   beallit(null) = minden sáv 0 dB (a hang változatlan); megkerul(true) = a szűrők kihagyva (összehasonlításhoz).
 *   csere(h) = az elem saját hangja helyett ez szól (az elem idővonalán, a szűrőkön át); csere(null) = újra a saját hangja.
 *   Ha a lánc nem építhető fel (nincs Web Audio, vagy az elem forrása már foglalt), az elem a szokásos módon,
 *   szűretlenül szól tovább, és a beállítások ártalmatlan üres műveletek.
 */
export function eqElo(media, elter, keveroKeszit) {
  let ctx = null, szurok = [];   // a gesztusnál jönnek létre
  let forras = null;       // az elem átirányított hangja — csak FUTÓ kontextusnál vesszük át, különben az elem elnémulna
  let ertekek = null;      // a kért dB-értékek (a lánc létrejötte előtt is megjegyezzük)
  let megkerulve = false;
  let bezart = false;
  let hibas = false;       // a lánc nem épült fel → az elem érintetlen, minden hívás no-op (a következő szünetig)
  let ujraProba = false;   // hiba óta volt szünet: a gesztus() próbálkozhat (egy koppintás több esemény, ne mind próbálja újra)
  let kotesHiba = false;   // az átvett hangot nem sikerült a szűrőkre kötni → közvetlenül szól; a következő gesztus() újra próbálja
  let ebren = null;        // ez a kontextus már szólt egyszer
  let alvas = 0, altatva = false;   // az elaltatás időzítője; mi altattuk el (a suspend() még úton is lehet)

  let csereHang = null;    // { pcm, sampleRate } (monó) vagy { csatornak, sampleRate }: ez szól az elem saját hangja helyett
  let puffer = null;       // ugyanez AudioBufferként (a lánc létrejötte után)
  let szolo = null;        // { node, eltolas }: a most szóló puffer; eltolas = a hang ideje mínusz a kontextus órája

  let kevero = null, zeneKert = [null, null, 0];   // a zene keverője (a lánccal jön létre) és a legutóbb kért beállítása

  let elozoT = -1;         // a kép órája az előző igazításkor: ebből látszik, hogy a kép tényleg halad
  let keret = 0;
  let jelzett = false, ora = 0;   // az elter() legutóbbi értéke; a késleltetett jelzés időzítője

  /** Jelez, ha van beállított hang, de a lánc nem tudja adni. Az álló hangkimenet csak lejátszás közben számít, és csak INDUL_MS után.
   *  12-21 (végső átnézés, I1): ha az elem hangja már a láncon megy (forras), beállítás nélkül is jelez — álló kontextusnál a videó néma. */
  function jelez(lejart) {
    const vanZene = !!(zeneKert[0] && zeneKert[1] && zeneKert[0].mod === 'be');
    const tartos = hibas || kotesHiba || (!!forras && !!csereHang && !puffer) || (vanZene && !!ctx && !kevero);
    const all = !media.paused && !(forras && ctx.state === 'running');
    const rossz = !bezart && (!!(ertekek || csereHang) || vanZene || !!forras) && (tartos || all);
    if (rossz && !tartos && !jelzett && !lejart) {
      if (!ora) ora = setTimeout(function () { ora = 0; jelez(true); }, INDUL_MS);
      return;
    }
    clearTimeout(ora);
    ora = 0;
    if (rossz === jelzett) return;
    jelzett = rossz;
    if (elter) elter(rossz);
  }

  function pufferKeszit() {
    puffer = null;
    if (!csereHang) return;
    try {
      const cs = csereHang.csatornak || [csereHang.pcm], b = new AudioBuffer({ length: cs[0].length, numberOfChannels: cs.length, sampleRate: csereHang.sampleRate });
      cs.forEach(function (x, c) { b.copyToChannel(x, c); });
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
  // Dobhat (a puffer-csomópont nem jön létre) → eseményből, képkockából csak a biztosIgazit() hívja.
  function szoloIgazit() {
    if (kotesHiba) { szoloAll(); return; }   // az eredeti közvetlenül szól: mellette ez másodszor szólna
    const t = media.currentTime, halad = t !== elozoT;
    elozoT = t;
    if (!puffer || megkerulve || media.paused || media.seeking) { szoloAll(); return; }
    if (szolo && Math.abs(ctx.currentTime + szolo.eltolas - t) < CSUSZAS_S) return;
    szoloAll();
    if (!halad) {
      cancelAnimationFrame(keret);
      keret = requestAnimationFrame(biztosIgazit);
      return;
    }
    const node = ctx.createBufferSource();
    node.buffer = puffer;
    node.connect(szurok[0]);
    node.start(0, t);
    szolo = { node: node, eltolas: t - ctx.currentTime };
  }

  function biztosIgazit() {
    try { szoloIgazit(); } catch (e) { kozvetlen(e); jelez(); }
  }

  // Az útvonal: megkerülve a forrás közvetlenül a kimenetre megy, különben végig a szűrőkön.
  function utvonal() {
    if (!forras) return;
    try { forras.disconnect(); } catch (e) { /* még nem volt kötve */ }
    if (megkerulve) forras.connect(ctx.destination);
    else if (puffer) {
      // némítva, de BEKÖTVE: a sehova nem kötött elem hangját a böngésző nem olvasná, és a kép is megállna
      const nema = ctx.createGain();
      nema.gain.value = 0;
      forras.connect(nema);
      nema.connect(ctx.destination);
    } else forras.connect(szurok[0]);
    szoloIgazit();
  }

  /** Az útvonal hibabiztosan: ha valamelyik csomópont nem jön létre, az elem (aminek a hangja már végleg a láncé) közvetlenül szól. */
  function bekot() {
    if (!forras) return;
    kotesHiba = false;
    try { utvonal(); } catch (e) { kozvetlen(e); }
  }

  /** Hiba a láncban: az eredeti hang szól közvetlenül, a szűrt hang elhallgat; a következő gesztus() újra köti. */
  function kozvetlen(e) {
    console.warn('[eq] a hanglánc bekötése:', e);
    kotesHiba = true;
    try { forras.disconnect(); } catch (e2) { /* nem volt kötve */ }
    forras.connect(ctx.destination);
    szoloAll();
    keverovel(function (k) { k.megall(); });
  }

  /** A keverő egy művelete. Ha hibázik, a videó hangja nélküle, közvetlenül szól tovább (a kép és a szerkesztő sem állhat meg miatta). */
  function keverovel(fv) {
    if (!kevero) return;
    try { fv(kevero); } catch (e) {
      console.warn('[eq] zene:', e);
      const k = kevero, vege = szurok[szurok.length - 1];
      kevero = null;
      vege.disconnect();
      vege.connect(ctx.destination);
      try { k.lezar(); } catch (e2) { /* már nem szól */ }
      jelez();
    }
  }

  function keverotKeszit() {
    if (!keveroKeszit) return;
    try { kevero = keveroKeszit(ctx); } catch (e) { console.warn('[eq] zene:', e); return; }
    const vege = szurok[szurok.length - 1];
    vege.disconnect();
    vege.connect(kevero.videoBemenet);
    keverovel(function (k) { k.beallit(...zeneKert); });
  }

  function gainFrissit() {
    const ps = eqParameterek(ertekek);   // null → [] → alább minden gain 0
    for (let i = 0; i < szurok.length; i++) szurok[i].gain.value = ps[i] ? ps[i].gain : 0;
  }

  // 12-20 (javító kör): gesztuson kívül a kontextus iPhone-on állva maradhat, a createMediaElementSource viszont azonnal elveszi az elem
  // hangját — a játszó videó elnémulna. Ezért a kontextus csak gesztusban jön létre, az átirányítás pedig megvárja, hogy fusson (atvesz).
  function felepit() {
    let c = null;
    try {
      const kesz = lancok.get(media);
      const AC = typeof AudioContext !== 'undefined' ? AudioContext : webkitAudioContext;
      c = kesz ? kesz.ctx : new AC();
      // a szűrőket 0 dB-lel hozzuk létre a mag leírása szerint, majd a kért értékeket állítjuk rájuk
      const sz = eqParameterek([0, 0, 0, 0, 0]).map(function (p) { return szuroKesz(c, p); });
      for (let i = 0; i < sz.length - 1; i++) sz[i].connect(sz[i + 1]);
      sz[sz.length - 1].connect(c.destination);
      ctx = c; szurok = sz;
      keverotKeszit();
      c.onstatechange = allapot;
    } catch (e) { elvet(c, e); }
  }

  /** A lánc nem építhető fel: az elem a saját hangján szól tovább. */
  function elvet(c, e) {
    console.warn('[eq] élő hanglánc:', e);
    keverovel(function (k) { k.lezar(); });
    hibas = true; ujraProba = false; ctx = null; szurok = []; kevero = null;
    if (c && !lancok.has(media)) c.close().catch(function () { /* már zárva */ });
  }

  /** A kontextus fut: az elem hangja átkerül a láncra. */
  function atvesz() {
    const kesz = lancok.get(media);
    try { forras = kesz ? kesz.forras : ctx.createMediaElementSource(media); }
    catch (e) { elvet(ctx, e); return; }   // pl. már másik kontextusé
    lancok.set(media, { ctx: ctx, forras: forras });
    gainFrissit();
    pufferKeszit();
    bekot();
  }

  function allapot() {
    if (ctx && !forras && ctx.state === 'running') atvesz();
    if (media.paused) altat();   // ébredés közben állították meg: a pause eseménykor még nem futott, most kell elaltatni
    jelez();
  }

  /** Álló videónál a hangkimenet ALTAT_MS múlva elalszik. */
  function altat() {
    if (!ctx || alvas || altatva || ctx.state !== 'running') return;
    alvas = setTimeout(function () {
      alvas = 0;
      if (bezart || !media.paused || ctx.state !== 'running') return;
      altatva = true;
      ctx.suspend().catch(function () { /* marad ébren */ });
    }, ALTAT_MS);
  }

  function folytat() {
    clearTimeout(alvas);
    alvas = 0;
    // (altatva: az elaltatás még úton lehet, a state ilyenkor még 'running' — folytatás nélkül a lejátszás alatt némulna el)
    // nem csak 'suspended': az iPhone egy hívás után 'interrupted'-et ad, és a videó némán futna tovább
    if (ctx && (altatva || ctx.state !== 'running')) {
      altatva = false;
      ctx.resume().then(allapot, function () { jelez(true); });   // jelzi, és a következő gesztus újra próbálja
    }
    allapot();
  }

  media.addEventListener('play', folytat);   // a már kész lánc folytatása; építeni csak a gesztus() épít
  const igazit = function () {
    if (media.paused) { ujraProba = true; altat(); }   // szünet volt: egy hiba után a következő koppintás újra próbálkozhat
    biztosIgazit();
    jelez();
  };
  IGAZITO_ESEMENYEK.forEach(function (n) { media.addEventListener(n, igazit); });

  return {
    /** Az elem hangja már a láncon megy (a createMediaElementSource végleges): álló kontextusnál a videó NÉMA, a gesztusnak mindig folytatnia kell. */
    atvett() { return !!forras; },
    gesztus() {
      if (bezart || (hibas && !ujraProba)) return;
      hibas = false;
      if (!ctx) felepit();
      if (kotesHiba) bekot();
      folytat();
    },
    /** Koppintásból: felébreszti a hangkimenetet. Ígéret, amíg nem fut (legfeljebb EBRED_MS), vagy null, ha már szól / nem építhető fel. */
    ebreszt() {
      this.gesztus();
      if (!ctx || bezart) return null;
      // a 'running' néha jóval előbb jön, mint az első minta: az órájának kell megindulnia
      const c = ctx, t0 = c.currentTime, hatarido = Date.now() + EBRED_MS;
      if (c.state === 'running' && !altatva && ebren === c) return null;
      return new Promise(function (ok) {
        (function nez() {
          if (c.state === 'running' && c.currentTime > t0) ebren = c;
          else if (Date.now() < hatarido) { setTimeout(nez, 20); return; }
          ok();
        })();
      });
    },
    beallit(dbk) {
      ertekek = Array.isArray(dbk) ? dbk.slice() : null;
      gainFrissit();
      jelez();
    },
    csere(h) {
      if (h === csereHang) return;
      csereHang = h;
      if (forras) { pufferKeszit(); bekot(); }   // különben majd az atvesz()
      jelez();
    },
    megkerul(igen) {
      if (megkerulve === !!igen) return;   // fölösleges újrakötés lejátszás közben kattanna
      megkerulve = !!igen;
      bekot();
      if (megkerulve) keverovel(function (k) { k.megall(); });
    },
    zene(zene, dal, videoHossz) {
      zeneKert = [zene, dal, videoHossz];
      keverovel(function (k) { k.beallit(zene, dal, videoHossz); });
      jelez();
    },
    zeneIndit(keszIdo, varakozik) {
      if (forras && !kotesHiba && !megkerulve && !media.paused) keverovel(function (k) { k.indit(keszIdo, varakozik); });
    },
    zeneAll() { keverovel(function (k) { k.megall(); }); },
    zeneUgras(keszIdo) { keverovel(function (k) { k.ugras(keszIdo); }); },
    bezar() {
      bezart = true;
      clearTimeout(alvas);
      if (altatva && ctx) ctx.resume().catch(function () { /* már zárva */ });   // az elem hangja csak rajta át szól
      media.removeEventListener('play', folytat);
      IGAZITO_ESEMENYEK.forEach(function (n) { media.removeEventListener(n, igazit); });
      jelez();
      szoloAll();
      if (!ctx) return;
      ctx.onstatechange = null;
      if (!forras) { ctx.close().catch(function () { /* már zárva */ }); ctx = null; return; }
      // A kontextust NEM zárjuk: a createMediaElementSource miatt az elem hangja csak rajta át szól, egy zárt
      // kontextussal örökre néma maradna. A szűrőket leválasztjuk, a forrás közvetlenül a kimenetre kerül.
      try { forras.disconnect(); } catch (e) { /* már leválasztva */ }
      szurok.forEach(function (f) { try { f.disconnect(); } catch (e) { /* már leválasztva */ } });
      try { forras.connect(ctx.destination); } catch (e) { /* a kontextus már nincs */ }
      keverovel(function (k) { k.lezar(); });   // csak miután az elem hangja már a kimeneten van
      ctx = null; forras = null; szurok = []; puffer = null; kevero = null;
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
 * A kimeneti hang EQ-ja úgy, hogy az export SOSE bukjon el miatta (12-17, átnézés): ha a render / a puffer-összefűzés
 * hibázik (pl. nem fér a memóriába), a SZŰRETLEN hang megy tovább, és az ok visszajön ('hiba').
 * A megszakítást (jel.aborted) nem nyeli el.
 * 12-21 (végső átnézés, M5): külön hossz-korlát (régen 20 perc, 'hossz') NINCS — a valódi felső korlát a fájlvizsgálat
 * MAX_HOSSZ_S-e (core/videovago-mag.js, 180 mp, spec 6.2), a 20 perces ág sosem futhatott le. A memória-hiány a 'hiba' ágba fut.
 * @param {AudioBuffer[]} darabok  a kimenet darabjai sorrendben (EGYFORMA csatornaszám és mintavétel); siker után
 *   a lista kiürül (a darabok a GC-nek), hogy ne éljen egyszerre három példány
 * @param {number[]} dbk
 * @param {AbortSignal} [jel]
 * @returns {Promise<{lista: AudioBuffer[], ok: null|'hiba'}>} a kimenetre írandó pufferek (szűrt VAGY szűretlen)
 */
export async function eqAlkalmaz(darabok, dbk, jel) {
  let hossz = 0;
  darabok.forEach(function (b) { hossz += b.length; });
  const elso = darabok[0];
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
