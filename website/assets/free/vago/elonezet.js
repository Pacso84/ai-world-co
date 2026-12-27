// 🪟 Szerkesztőablak — az előnézet (2026-12-19, Task 6; a szerkeszto.js-ből kiemelve).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → az előnézet a fájl kiválasztása
// után azonnal látszik, és úgy játszik, ahogy a kész videó fog. Külön fájl, mert a Task 7–8 a vezérlőre épít.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (5.1–5.3)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 6)
//
// A hang is olyan, amilyen a kész videóé lesz (12-20, Task 8): a zajszűrt hang, ha kész, és a Hangszín (eq.js eqElo); a ◫ mindkettőt kihagyja.
// 12-25 (Task 6b): a Kép eszköz javítása is, a letöltéssel közös modulból (kepjavito.js); a ◫ alatt az eredeti kép látszik.
// 12-24 (2. kör, Task 4): a zene is — a KÉSZ idő szerint, minden képkockánál igazítva (zene.js); a ◫ alatt nem szól.
//
// A forrásvideó (rejtett <video>) kockái + a felirat a vásznon, a kivágott részek átugrásával. A szerkesztő állapotát
// (`st`) CSAK OLVASSA: lista, sorok, hosszS, beall.stilus, beall.hely, beall.darabok.
//
// 12-23 (2. kör, darabok): a lejátszási lista nem feltétlenül időrendi, és egy rész kétszer is szerepelhet → a videó idejéből nem
// derül ki, hol tart a kész videó. Ezért az előnézet a lista INDEXÉT követi (`elo.akt`), a kész idő is abból számolódik.
import { aktivSor } from './mag.js';
import { feliratRajzol } from './felirat-rajz.js';
import { darabLista, listaEltolas, aktivSzakasz } from './szerkeszto-idovonal.js';
import { mmss } from './idosav.js';
import { eqElo } from './eq.js';
import { zeneEloLetrehoz } from './zene.js';
import { kepjavitoLetrehoz } from './kepjavito.js';

const VISSZA_S = 0.1;   // ennyivel a szakasz eleje ELŐTT még a tekerés pontatlansága (a ráhagyáson belül), nem külső visszatekerés
const ELO_MAX = 720;   // az előnézet-vászon hosszabbik oldala (a kész videó felbontásától független)
const FEKETE_UJRA = 6, FEKETE_MS = 250;   // álló, teljesen fekete kocka: ennyiszer, ekkora szünettel rajzoljuk újra
const UGRAS_S = 0.4;   // ekkora ugrás a videó idejében már vágás vagy tekerés: a háttércsere maszkja újraindul
const KERES = 10;       // a háttércsere ennyi kockánként néz körül új emberért (a letöltés sűrűbben: kodolo.js)
const ELO_ASZTAL = 1280;   // asztalon (12-25): a nagy és a teljes képernyős előnézet is éles legyen

/**
 * @param {{vaszon:HTMLCanvasElement, play:HTMLElement, elotte:HTMLElement, ido:HTMLElement}} el
 * @param {object} S   a lap szövegei (S.szerk.play, S.szerk.pause)
 * @param {object} st  a szerkesztő élő állapota
 * @param {{fej(k:number, forras:number):void, vagottHossz():number, hiba():void, indul():void, eq():number[]|null, tiszta():{pcm:Float32Array,sampleRate:number}|null, potHang():{csatornak:Float32Array[],sampleRate:number}|null, zene():[object, object|null, number], kep():object|null, hatter():object|null, hatterKiesett(motor:object):void, hatterEmber(van:boolean):void, hangKell():boolean, hangElter(igen:boolean):void}} cb
 *   fej: a lejátszófej az idősávon (a darab indexe + forrásidő) · hiba: a böngésző nem tudja lejátszani a fájlt · indul: a videó lejátszása indul
 *   eq, tiszta: a most érvényes hangszín és zajszűrt hang (null = nincs) · hangKell: be van-e kapcsolva a Zaj, a Hangszín vagy a zene
 *   potHang: a videó saját hangja, ha a <video> elem nem tudja lejátszani (hang.js `elo`), különben null
 *   zene: [a zene beállítása, a dal, a kész videó hossza] — a keverő beallit() paraméterei
 *   kep: a most érvényes képjavítás (null = a kép érintetlen)
 *   hatter: a most érvényes háttércsere (hatter-panel.js elo; null = az eredeti háttér)
 *   hangElter: az előnézetben most nem a beállított hang hallatszik (igen), vagy már rendben van
 * @returns {{keszit(file:File):void, leallit():void, poziciora():void, rajzol():void, ugras(k:number, forras:number, nyil?:boolean):void, idoKiir(t:number):void,
 *   hangIgazit():void, megall():void, most():number, hely():{k:number, forras:number}}}
 */
export function elonezetLetrehoz(el, S, st, cb) {
  // eredeti: amíg a ◫ nyomva van: { t, darab, allt } (hol tartott, állt-e) — ilyenkor nincs átugrás és felirat
  // akt: a lejátszási lista épp játszott eleme; k, darab: a darabjának indexe és id-je; darabok: amikor ez beállt (a lista cseréje után
  // ezekből találjuk meg a helyét)
  const elo = { video: null, url: '', ctx: null, w: 0, h: 0, raf: 0, hiba: false, eredeti: null, akt: 0, k: 0, darab: '', darabok: [], kep: null, kepUjra: 0, fekete: 0, feketeUjra: 0, hat: null };
  let minta = null;   // apró vászon a fekete kocka felismeréséhez
  // a videóelem EGY, a fájlváltást is túléli: a hangja elemenként csak egyszer vezethető át a hangszín-láncba (createMediaElementSource)
  let elem = null, eq = null;
  /** A képjavító a vászon méretéhez készül, csak ha kell; új méretnél és fájlváltásnál eldobjuk (videókártya-memória). */
  function kepEldob() {
    clearTimeout(elo.kepUjra);
    if (elo.kep) elo.kep.lezar();
    elo.kep = null;
    if (elo.hat && elo.hat.rajz) elo.hat.rajz.lezar();
    elo.hat = null;
  }

  /** 🖼 Hol az ember a vászonra rajzolt EREDETI kockán (12-27): { h, maszk } vagy null, ha nincs háttércsere. Ugyanarra a kockára nem
   *  számol újra (a képernyő sűrűbben frissül, mint a videó); a videókártya által feketén adott kocka nem számít. */
  function hatterMaszk(v) {
    const h = elo.eredeti ? null : cb.hatter();
    if (!h) {
      if (!elo.eredeti && elo.hat) { if (elo.hat.rajz) elo.hat.rajz.lezar(); elo.hat = null; }   // „Ki”: a videókártya-memória felszabadul
      return null;
    }
    if (!elo.hat || elo.hat.motor !== h.motor) {
      if (elo.hat && elo.hat.rajz) elo.hat.rajz.lezar();
      elo.hat = { motor: h.motor, rajz: h.rajz(elo.w, elo.h), koveto: h.motor.koveto(KERES), maszk: null, kulcs: '', t: -1 };
    }
    const x = elo.hat, t = v.currentTime, q = v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality().totalVideoFrames : t;
    const kulcs = (v.paused ? t : 'f') + ':' + q;
    if (x.maszk && x.kulcs === kulcs) return { h, maszk: x.maszk };
    try {
      x.maszk = x.koveto.maszk(el.vaszon, v.paused || !x.maszk || t < x.t || t - x.t > UGRAS_S);
    } catch (e) { console.warn('[szerkeszto] háttér-előnézet:', e); elo.hat = null; if (x.rajz) x.rajz.lezar(); cb.hatterKiesett(h.motor); return null; }
    if (v.paused && !elo.fekete) cb.hatterEmber(x.maszk.arany > 0);
    x.t = t;
    x.kulcs = elo.fekete ? '' : kulcs;
    return { h, maszk: x.maszk };
  }

  /** Az új háttér a (javított) kocka mögé, a felirat ELŐTT. */
  function hatterRajz(c, m) {
    if (!m || !elo.hat.rajz) return;
    const j = elo.hat.rajz.rajzol(el.vaszon, m.maszk, m.h.hatter, m.h.kep);
    if (j) c.drawImage(j, 0, 0); else ujraHaAll();
  }

  /** A videókártya épp kiesett: álló képnél nincs következő kocka, ami pótolná. */
  function ujraHaAll() {
    if (!elo.video.paused) return;
    clearTimeout(elo.kepUjra);
    elo.kepUjra = setTimeout(() => eloRajzol(), 600);
  }

  /** A vászonra rajzolt kocka javítása, a felirat ELŐTT. Ha a videókártya épp nem tud dolgozni, az eredeti kocka marad. */
  function kepJavit(c) {
    const k = elo.eredeti ? null : cb.kep();
    if (!k) return;
    if (elo.kep === null) elo.kep = kepjavitoLetrehoz(elo.w, elo.h) || false;   // false: nem megy, ne próbálja kockánként
    const j = elo.kep && elo.kep.rajzol(el.vaszon, k);
    if (j) c.drawImage(j, 0, 0);
    else if (elo.kep) ujraHaAll();
  }

  const PLAY_IKON = el.play.innerHTML;
  const PAUSE_IKON = '<svg class="sz-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 4h4v16H6zM14 4h4v16h-4z" fill="currentColor" stroke="none"/></svg>';

  function eloKeszit(file) {
    if (!elem) elem = ujVideo();
    Object.assign(elo, { video: elem, url: URL.createObjectURL(file), hiba: false });
    elem.src = elo.url;
  }

  function ujVideo() {
    const video = document.createElement('video');
    const enyem = () => elo.video === video;   // nincs nyitott fájl → az események nem számítanak (a régi fájléit a load() eldobja)
    video.playsInline = true; video.preload = 'auto';
    video.setAttribute('playsinline', '');
    video.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    video.addEventListener('loadedmetadata', () => {
      if (!enyem()) return;
      const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
      const k = Math.min(1, (matchMedia('(min-width: 1024px)').matches ? ELO_ASZTAL : ELO_MAX) / Math.max(vw, vh));
      elo.w = Math.max(2, Math.round(vw * k)); elo.h = Math.max(2, Math.round(vh * k));
      el.vaszon.width = elo.w; el.vaszon.height = elo.h;
      elo.ctx = el.vaszon.getContext('2d');
      kepEldob();
      eloPoziciora();
    });
    ['loadeddata', 'seeked'].forEach((n) => video.addEventListener(n, () => { if (enyem()) eloRajzol(true); }));
    // 12-27: a `seeked` néha előbb jön, mint az új kocka, és a RÉGI kép maradt a vásznon (mérve: 50 tekerésből 3). Az új kocka megjelenésekor újra.
    let kockaVar = 0;   // húzás közben sok ugrás jön: egyszerre egy kérés él, különben ugyanazt a kockát többször rajzolná
    if (video.requestVideoFrameCallback) video.addEventListener('seeking', () => {
      video.cancelVideoFrameCallback(kockaVar);
      kockaVar = video.requestVideoFrameCallback(() => { if (enyem() && video.paused) eloRajzol(true); });
    });
    video.addEventListener('ended', () => { if (enyem()) fajlVege(); });
    // a böngésző maga is megállíthatja vagy folytathatja (hívás, fülhallgató-gomb, másik hang) — a gomb kövesse;
    // a `paused` a most érvényes állapot: egy későn érkező esemény így nem zavar bele. A videó végén az `ended` dönt (fajlVege)
    video.addEventListener('pause', () => { if (enyem() && video.paused && !video.ended) eloMegall(); });
    video.addEventListener('play', () => { if (enyem() && !video.paused) { cb.indul(); eloFut(); } });
    video.addEventListener('error', () => {
      if (!enyem()) return;
      elo.hiba = true;
      el.vaszon.hidden = true; el.play.disabled = true; el.elotte.disabled = true;
      cb.hiba();
    });
    document.body.appendChild(video);
    eq = eqElo(video, cb.hangElter, (ctx) => zeneEloLetrehoz(ctx, ctx.destination));
    return video;
  }

  function eloLeallit() {
    const v = elo.video;
    clearTimeout(elo.feketeUjra);
    eloMegall();
    kepEldob();
    Object.assign(elo, { video: null, ctx: null, hiba: false, eredeti: null, akt: 0, k: 0, darab: '', darabok: [], fekete: 0 });
    el.elotte.setAttribute('aria-pressed', 'false');
    if (eq) { eq.csere(null); eq.beallit(null); eq.zene(null, null, 0); }   // a régi fájl szűrt hangja és a dal felszabadul
    if (v) { v.removeAttribute('src'); v.load(); }
    if (elo.url) URL.revokeObjectURL(elo.url);
    elo.url = '';
    el.vaszon.width = 640; el.vaszon.height = 360;   // az átméretezés a régi kockát is letörli
    el.vaszon.hidden = false; el.play.disabled = false; el.elotte.disabled = false;
  }

  const benne = (s, t) => t >= s.start && t < s.end;

  /** A `k`. darabban a `t` forrásidőt tartalmazó vagy az utána következő szakasz; ha ott már csak csend van, a következő
   *  darabok első szakasza; -1 = a lista vége. */
  function kovetkezo(k, t) {
    const i = aktivSzakasz(st.lista, k, t);
    return i >= 0 ? i : st.lista.findIndex((s) => s.k > k);
  }

  /** A fej a lista `i`. elemében van; a videó ideje nem változik. */
  function ideAll(i) {
    const k = st.lista[i].k, darabok = darabLista(st.beall, st.hosszS);
    Object.assign(elo, { akt: i, k, darab: darabok[k].id, darabok });
  }

  /** A fej a lista `i`. elemének elejére ugrik. */
  function ideUgrik(i) {
    ideAll(i);
    elo.video.currentTime = st.lista[i].start;
  }

  /** Hol folytatódik a lejátszás, miután a darabok a fej alatt megváltoztak (a `t` forrásidőnél állt). A saját darabjában marad;
   *  ha azt elvágták vagy összevonták (vágás, ↶, ↷), abban, amelyik MOST kapta meg ezt a kockát; ha törölték, a helyére lépő darab
   *  elején — akkor is, ha ugyanez a kocka egy másik példányban is megvan. */
  function ujHelye(t) {
    const uj = darabLista(st.beall, st.hosszS), k = uj.findIndex((d) => d.id === elo.darab);
    if (!elo.darab) return 0;   // új fájl
    if (k < 0 || t >= uj[k].end) {
      const kapta = uj.findIndex((d) => benne(d, t) && !elo.darabok.some((x) => x.id === d.id && benne(x, t)));
      if (kapta >= 0) return kovetkezo(kapta, t);
      if (k < 0) return kovetkezo(Math.min(elo.k, uj.length - 1), -Infinity);
    }
    return kovetkezo(k, t);
  }

  /** A fej helye a (talán megváltozott) listában; kivágott részről a következő lejátszható szakasz elejére megy (a lista végén
   *  túl: az elejére). */
  function eloPoziciora() {
    const v = elo.video;
    if (!v || elo.hiba) return;
    if (!elo.eredeti) {
      const i = Math.max(0, ujHelye(v.currentTime));
      if (benne(st.lista[i], v.currentTime)) ideAll(i); else ideUgrik(i);
    }
    eloRajzol();
  }

  /** Ugrás a `k`. darab `forras` idejére (az idősáv tengelyéről). Kivágott részre KOPPINTVA a fej a darabban marad (a „Vágás itt” a
   *  megkoppintott részre vonatkozik): a következő, ennek híján az utolsó szakaszán. A nyilaknál (`nyil`) és végig néma darabnál a
   *  mozgás irányába eső szakasz a cél — különben a balra lépegetés sosem jutna át egy vágáson. */
  function ugras(k, forras, nyil) {
    const v = elo.video;
    if (!v || elo.hiba) return;
    const kov = kovetkezo(k, forras);
    let i = kov, cel = forras;
    if (kov < 0 || st.lista[kov].k !== k || !benne(st.lista[kov], forras)) {
      const elozo = (kov < 0 ? st.lista.length : kov) - 1;
      const marad = !nyil && st.lista.some((s) => s.k === k), tovabb = kov >= 0 && st.lista[kov].k === k;
      const vissza = marad ? !tovabb : k < elo.k || (k === elo.k && forras < v.currentTime);
      if (elozo >= 0 && (vissza || kov < 0)) { i = elozo; cel = Math.max(st.lista[i].start, st.lista[i].end - 0.05); }
      else cel = st.lista[i].start;
    }
    ideAll(i);
    v.currentTime = cel;
    eq.zeneUgras(keszIdo());
    cb.fej(elo.k, cel);
  }

  /** Hol áll a lejátszófej: melyik darabban, és mi ott a forrásidő. A ◫ alatt az a darab, amelyikben a mutatott kocka van. */
  function hely() {
    const forras = elo.video ? elo.video.currentTime : 0;
    if (elo.eredeti && !(elo.darabok[elo.k] && benne(elo.darabok[elo.k], forras))) {
      const k = elo.darabok.findIndex((d) => benne(d, forras));
      if (k >= 0) return { k, forras };
    }
    return { k: elo.k, forras };
  }

  /** A fej ideje a kész videóban. */
  function keszIdo() {
    const s = st.lista[elo.akt];
    return listaEltolas(st.lista, elo.akt) + Math.max(0, Math.min(s.end, elo.video.currentTime) - s.start);
  }

  /** 12-25: ha a videókártya épp elfoglalt (közben készül a letöltés), a böngésző néha teljesen fekete kockát ad (mérve: 12-ből 3).
   *  Lejátszás közben a következő kocka pótolja, álló képnél semmi — ott újrarajzoljuk. A valóban fekete kép pár próba után marad. */
  function feketeOr(v) {
    clearTimeout(elo.feketeUjra);
    if (!v.paused || !fekete()) { elo.fekete = 0; return; }
    if (++elo.fekete <= FEKETE_UJRA) elo.feketeUjra = setTimeout(() => { if (elo.video === v && v.paused) eloRajzol(); }, FEKETE_MS);
  }
  function fekete() {
    try {
      if (!minta) {
        const m = Object.assign(document.createElement('canvas'), { width: 16, height: 16 });
        minta = m.getContext('2d', { willReadFrequently: true });
      }
      minta.drawImage(el.vaszon, 0, 0, 16, 16);
      return minta.getImageData(0, 0, 16, 16).data.every((x, i) => i % 4 === 3 || x === 0);
    } catch (e) { return false; }
  }

  /** A mostani kocka és felirat a vászonra. Ugrás közben (amíg a kocka nincs kész) az utolsó kép marad, nem villan fekete;
   *  `kesz`: a böngésző épp jelezte, hogy van új kocka. */
  function eloRajzol(kesz = false) {
    const v = elo.video;
    if (!v || !elo.ctx || elo.hiba || !v.videoWidth) return;
    const c = elo.ctx, t = elo.eredeti ? 0 : keszIdo();
    if (kesz || !(v.seeking || v.readyState < 2)) {
      c.fillStyle = '#000'; c.fillRect(0, 0, elo.w, elo.h);
      try { c.drawImage(v, 0, 0, elo.w, elo.h); } catch (e) { /* a kocka még nem kész */ }
      feketeOr(v);
      if (kesz && elo.hat) elo.hat.kulcs = '';   // új kocka jött: a maszk a régié lehet (ugyanaz az idő és kockaszám mellett is)
      const m = hatterMaszk(v);   // az eredeti kockából: a képjavítás ne ronthassa a felismerést
      kepJavit(c);
      hatterRajz(c, m);
      if (!elo.eredeti && st.sorok.length) feliratRajzol(c, aktivSor(st.sorok, t), t, st.beall.stilus, elo.w, elo.h, st.beall.hely);
    }
    const h = hely();
    cb.fej(h.k, h.forras);
    idoKiir(t);
  }

  /** Az óra: a vágott videó ideje; amíg az eredeti fut, az eredetié. */
  function idoKiir(t) {
    const [itt, ossz] = elo.eredeti ? [elo.video.currentTime, st.hosszS] : [t, cb.vagottHossz()];
    el.ido.textContent = mmss(itt) + ' / ' + mmss(ossz);
    el.tekero.max = String(ossz); el.tekero.value = String(itt);
    el.tekero.setAttribute('aria-valuetext', el.ido.textContent);
  }

  /** A teljes képernyő tekerősávja: a KÉSZ videó `t` idejére ugrik (a kivágott részek nincsenek rajta). */
  function keszreUgrik(t) {
    if (!elo.video || elo.hiba || elo.eredeti || !st.lista.length) return;
    let i = 0;
    while (i < st.lista.length - 1 && t >= listaEltolas(st.lista, i + 1)) i++;
    const s = st.lista[i];
    ugras(s.k, Math.min(s.start + t - listaEltolas(st.lista, i), Math.max(s.start, s.end - 0.05)));
  }
  el.tekero.addEventListener('input', () => keszreUgrik(Number(el.tekero.value)));

  /** A kész videó vége: megáll, és az elejére áll. */
  function listaVege() {
    eloMegall();
    ideUgrik(0);
    eloRajzol();
  }

  function eloLep() {
    const v = elo.video;
    if (!v || v.paused) return;
    const s = st.lista[elo.akt], t = v.currentTime;
    if (!elo.eredeti && !v.seeking && t < s.start - VISSZA_S) {
      eloPoziciora();   // kívülről tekerték vissza (a rendszer médiavezérlője): a kivágott részt nem játszhatja le
    } else if (!elo.eredeti && !v.seeking && t >= s.end) {   // vége a szakasznak: a következő jön (a videóban akár visszafelé)
      const kov = kovetkezo(s.k, t);
      if (kov < 0) { listaVege(); return; }
      // nem kell tekerni, ha a fej már ott van: háttérben lévő lapon túlfutott a vágáson, vagy a következő darab épp itt folytatódik
      const x = st.lista[kov], folytonos = x.k === s.k || x.start === st.lista[kov - 1].end;
      if (folytonos && benne(x, t)) ideAll(kov); else ideUgrik(kov);
    }
    eloRajzol();
    if (!elo.eredeti) eq.zeneIndit(keszIdo(), v.seeking || v.readyState < 3);   // álló képnél a keverő kis türelemmel elhallgat
    elo.raf = requestAnimationFrame(eloLep);
  }

  function playGomb(fut) {
    el.play.innerHTML = fut ? PAUSE_IKON : PLAY_IKON;
    const nev = fut ? S.szerk.pause : S.szerk.play;
    el.play.setAttribute('aria-label', nev);
    el.play.title = nev;
  }

  /** Az szóljon, ami a kész fájlba kerül. Háttérmunkából és csúszkáról is hívható: hangkimenetet nem nyit, csak a beállítást adja át. */
  function hangIgazit() {
    if (!elo.video) return;
    const pot = elo.eredeti && cb.potHang();   // 12-27: a <video> elem ezt a hangot nem tudja, így a ◫ alatt is ez az eredeti (hangszín és zene nélkül)
    eq.megkerul(!!elo.eredeti && !pot);
    eq.csere(pot || cb.tiszta() || cb.potHang());
    eq.beallit(pot ? null : cb.eq());
    eq.zene(...(pot ? [null, null, 0] : cb.zene()));
  }

  /** A hanglánc EGYETLEN indítója: egy koppintás vagy billentyű a szerkesztőben, ha a videó játszik és a hang be van állítva (a ▶ is ide jut,
   *  a saját kezelője után). Már a Zaj „Be” és a „Saját” koppintása előkészíti: a szűrés vége és a csúszka húzása nem számít gesztusnak.
   *  12-21 (végső átnézés, I1): ha a lánc egyszer felépült, az elem hangja a Zaj és a Hangszín „Ki”-je mellett is csak rajta át szól —
   *  egy rendszer-megszakítás (hívás, appváltás) után a koppintásnak ilyenkor is folytatnia kell, különben a videó némán fut. */
  function hangGesztus() {
    if (elo.video && !elo.video.paused && (cb.hangKell() || cb.potHang() || eq.atvett())) eq.gesztus();
  }
  ['pointerdown', 'pointerup', 'click', 'keydown'].forEach((n) => el.app.addEventListener(n, hangGesztus));

  let inditas = 0;   // a legutóbbi indítás sorszáma
  function eloIndit() {
    const v = elo.video;
    cb.indul();
    hangIgazit();
    const ez = ++inditas, varj = cb.potHang() && eq.ebreszt();
    const lejatsz = () => {
      if (ez !== inditas || elo.video !== v) return;   // közben megállították, vagy új fájl jött
      const p = v.play();
      // a böngésző nem engedte (vagy közben megállították) — a gomb visszaáll, a következő koppintás újra próbálja
      if (p && p.catch) p.catch(() => { if (elo.video === v && v.paused) eloMegall(); });
      eloFut();
    };
    // 12-27: a <video> itt néma, a hang a miénk → a hangkimenet ébredése alatt a kép várjon, különben az első ~1 mp hang nélkül menne
    if (varj) varj.then(lejatsz); else lejatsz();
  }

  function eloFut() {
    playGomb(true);
    cancelAnimationFrame(elo.raf);
    elo.raf = requestAnimationFrame(eloLep);
  }

  function eloMegall() {
    inditas++;
    cancelAnimationFrame(elo.raf);
    if (elo.video) { elo.video.pause(); eq.zeneAll(); }
    playGomb(false);
  }

  /** A videó végére ért. Átrendezett darabokkal innen még jöhet egy korábbi rész; különben a lista vége. */
  function fajlVege() {
    if (elo.video.ended === false) return;   // későn érkező esemény: a fej közben már máshol jár
    if (elo.eredeti) { eloMegall(); return; }
    const kov = kovetkezo(st.lista[elo.akt].k, Infinity);
    if (kov < 0) { listaVege(); return; }
    ideUgrik(kov);
    eloIndit();
  }

  el.play.addEventListener('click', () => {
    if (!elo.video || elo.hiba) return;
    if (!elo.video.paused) { eloMegall(); return; }
    eloPoziciora();
    eloIndit();
  });

  // ◫ nyomva tartva: az eredeti (vágás-átugrás és felirat nélkül) fut; elengedve minden visszaáll. A hang is az eredeti.
  function eredetiBe() {
    const v = elo.video;
    if (!v || elo.hiba || elo.eredeti) return;
    elo.eredeti = { t: v.currentTime, darab: elo.darab, allt: v.paused };
    el.elotte.setAttribute('aria-pressed', 'true');
    if (elo.eredeti.allt) eloIndit(); else hangIgazit();
    eloRajzol();
  }

  function eredetiKi() {
    const volt = elo.eredeti;
    if (!volt) return;
    // közben vágásokon is átfutott: onnan folytatja, ahol a kép jár, nem abból a részből, ahol a gombot megnyomták
    if (!volt.allt) { const h = hely(), d = elo.darabok[h.k]; if (d) Object.assign(elo, { k: h.k, darab: d.id }); }
    elo.eredeti = null;
    el.elotte.setAttribute('aria-pressed', 'false');
    if (volt.allt) { eloMegall(); elo.darab = volt.darab; elo.video.currentTime = volt.t; }
    hangIgazit();
    eloPoziciora();
  }

  el.elotte.style.touchAction = 'none';   // hosszú nyomásnál a böngésző ne vegye görgetésnek
  el.elotte.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    el.elotte.setPointerCapture(e.pointerId);   // az elengedés akkor is ide jön, ha az ujj lecsúszott a gombról
    eredetiBe();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture', 'blur', 'keyup'].forEach((n) => el.elotte.addEventListener(n, eredetiKi));
  el.elotte.addEventListener('contextmenu', (e) => e.preventDefault());   // Androidon a hosszú nyomás menüje
  el.elotte.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); eredetiBe(); } });
  addEventListener('blur', eredetiKi);

  return { keszit: eloKeszit, leallit: eloLeallit, poziciora: eloPoziciora, rajzol: eloRajzol, ugras, hely, idoKiir,
    hangIgazit,
    megall: eloMegall,
    /** A lejátszófej (eredeti idő). */
    most: () => (elo.video ? elo.video.currentTime : 0)
  };
}
