// 🪟 Szerkesztőablak — az előnézet (2026-12-19, Task 6; a szerkeszto.js-ből kiemelve).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → az előnézet a fájl kiválasztása
// után azonnal látszik, és úgy játszik, ahogy a kész videó fog. Külön fájl, mert a Task 7–8 a vezérlőre épít.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (5.1–5.3)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 6)
//
// A hang is olyan, amilyen a kész videóé lesz (12-20, Task 8): a zajszűrt hang, ha kész, és a Hangszín (eq.js eqElo); a ◫ mindkettőt kihagyja.
//
// A forrásvideó (rejtett <video>) kockái + a felirat a vásznon, a kivágott részek átugrásával. A szerkesztő állapotát
// (`st`) CSAK OLVASSA: megt, sorok, hosszS, beall.stilus, beall.hely.
import { atszamol, aktivSor } from './mag.js';
import { feliratRajzol } from './felirat-rajz.js';
import { mmss } from './idosav.js';
import { eqElo } from './eq.js';

const ELO_MAX = 720;   // az előnézet-vászon hosszabbik oldala (a kész videó felbontásától független)

/**
 * @param {{vaszon:HTMLCanvasElement, play:HTMLElement, elotte:HTMLElement, ido:HTMLElement}} el
 * @param {object} S   a lap szövegei (S.szerk.play, S.szerk.pause)
 * @param {object} st  a szerkesztő élő állapota
 * @param {{fej(t:number):void, vagottHossz():number, hiba():void, indul():void, eq():number[]|null, tiszta():{pcm:Float32Array,sampleRate:number}|null, hangKell():boolean, hangElter(igen:boolean):void}} cb
 *   fej: a lejátszófej az idősávon · hiba: a böngésző nem tudja lejátszani a fájlt · indul: a videó lejátszása indul
 *   eq, tiszta: a most érvényes hangszín és zajszűrt hang (null = nincs) · hangKell: be van-e kapcsolva a Zaj vagy a Hangszín
 *   hangElter: az előnézetben most nem a beállított hang hallatszik (igen), vagy már rendben van
 * @returns {{keszit(file:File):void, leallit():void, poziciora():void, rajzol():void, ugras(t:number):void, idoKiir(t:number):void,
 *   hangIgazit():void, megall():void, most():number}}
 */
export function elonezetLetrehoz(el, S, st, cb) {
  // eredeti: amíg a ◫ nyomva van: { t, allt } (hol tartott, állt-e) — ilyenkor nincs átugrás és felirat
  const elo = { video: null, url: '', ctx: null, w: 0, h: 0, raf: 0, hiba: false, eredeti: null };
  // a videóelem EGY, a fájlváltást is túléli: a hangja elemenként csak egyszer vezethető át a hangszín-láncba (createMediaElementSource)
  let elem = null, eq = null;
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
      const k = Math.min(1, ELO_MAX / Math.max(vw, vh));
      elo.w = Math.max(2, Math.round(vw * k)); elo.h = Math.max(2, Math.round(vh * k));
      el.vaszon.width = elo.w; el.vaszon.height = elo.h;
      elo.ctx = el.vaszon.getContext('2d');
      eloPoziciora();
    });
    ['loadeddata', 'seeked'].forEach((n) => video.addEventListener(n, () => { if (enyem()) eloRajzol(); }));
    video.addEventListener('ended', () => { if (enyem()) eloMegall(); });
    // a böngésző maga is megállíthatja vagy folytathatja (hívás, fülhallgató-gomb, másik hang) — a gomb kövesse;
    // a `paused` a most érvényes állapot: egy későn érkező esemény így nem zavar bele
    video.addEventListener('pause', () => { if (enyem() && video.paused) eloMegall(); });
    video.addEventListener('play', () => { if (enyem() && !video.paused) { cb.indul(); eloFut(); } });
    video.addEventListener('error', () => {
      if (!enyem()) return;
      elo.hiba = true;
      el.vaszon.hidden = true; el.play.disabled = true; el.elotte.disabled = true;
      cb.hiba();
    });
    document.body.appendChild(video);
    eq = eqElo(video, cb.hangElter);
    return video;
  }

  function eloLeallit() {
    const v = elo.video;
    eloMegall();
    Object.assign(elo, { video: null, ctx: null, hiba: false, eredeti: null });
    el.elotte.setAttribute('aria-pressed', 'false');
    if (eq) { eq.csere(null); eq.beallit(null); }   // a régi fájl szűrt hangja felszabadul
    if (v) { v.removeAttribute('src'); v.load(); }
    if (elo.url) URL.revokeObjectURL(elo.url);
    elo.url = '';
    el.vaszon.width = 640; el.vaszon.height = 360;   // az átméretezés a régi kockát is letörli
    el.vaszon.hidden = false; el.play.disabled = false; el.elotte.disabled = false;
  }

  const megtartottban = (t) => st.megt.some((d) => t >= d.start && t < d.end);

  /** Ha a fej kivágott részen áll, a következő megtartott elejére megy (a végén túl: az elejére). */
  function eloPoziciora() {
    const v = elo.video;
    if (!v || elo.hiba) return;
    if (!elo.eredeti && !megtartottban(v.currentTime)) v.currentTime = (st.megt.find((d) => d.start >= v.currentTime) || st.megt[0]).start;
    eloRajzol();
  }

  /** Ugrás az idősávról (eredeti idő). Kivágott részre esve a mozgás irányába eső megtartott rész a cél — különben
   *  a balra lépegetés sosem jutna át egy vágáson. */
  function ugras(t) {
    const v = elo.video;
    if (!v || elo.hiba) return;
    let cel = t;
    if (!megtartottban(t)) {
      const elozo = st.megt.filter((d) => d.end <= t).pop(), kov = st.megt.find((d) => d.start > t);
      if (elozo && (t < v.currentTime || !kov)) cel = Math.max(elozo.start, elozo.end - 0.05);
      else if (kov) cel = kov.start;
    }
    v.currentTime = cel;
    cb.fej(cel);
  }

  function eloRajzol() {
    const v = elo.video;
    if (!v || !elo.ctx || elo.hiba || !v.videoWidth) return;
    const c = elo.ctx;
    c.fillStyle = '#000'; c.fillRect(0, 0, elo.w, elo.h);
    try { c.drawImage(v, 0, 0, elo.w, elo.h); } catch (e) { /* a kocka még nem kész */ }
    const t = atszamol(v.currentTime, st.megt);
    if (!elo.eredeti && t !== null && st.sorok.length) feliratRajzol(c, aktivSor(st.sorok, t), t, st.beall.stilus, elo.w, elo.h, st.beall.hely);
    cb.fej(v.currentTime);
    idoKiir(t === null ? 0 : t);
  }

  /** Az óra: a vágott videó ideje; amíg az eredeti fut, az eredetié. */
  function idoKiir(t) {
    el.ido.textContent = elo.eredeti ? mmss(elo.video.currentTime) + ' / ' + mmss(st.hosszS) : mmss(t) + ' / ' + mmss(cb.vagottHossz());
  }

  function eloLep() {
    const v = elo.video;
    if (!v || v.paused) return;
    if (!elo.eredeti && !megtartottban(v.currentTime)) {
      const kov = st.megt.find((d) => d.start >= v.currentTime);
      if (kov) v.currentTime = kov.start;       // a kivágott részt átugorjuk
      else { eloMegall(); v.currentTime = st.megt[0].start; eloRajzol(); return; }
    }
    eloRajzol();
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
    eq.megkerul(!!elo.eredeti);
    eq.csere(cb.tiszta());
    eq.beallit(cb.eq());
  }

  /** A hanglánc EGYETLEN indítója: egy koppintás vagy billentyű a szerkesztőben, ha a videó játszik és a hang be van állítva (a ▶ is ide jut,
   *  a saját kezelője után). Már a Zaj „Be” és a „Saját” koppintása előkészíti: a szűrés vége és a csúszka húzása nem számít gesztusnak.
   *  12-21 (végső átnézés, I1): ha a lánc egyszer felépült, az elem hangja a Zaj és a Hangszín „Ki”-je mellett is csak rajta át szól —
   *  egy rendszer-megszakítás (hívás, appváltás) után a koppintásnak ilyenkor is folytatnia kell, különben a videó némán fut. */
  function hangGesztus() {
    if (elo.video && !elo.video.paused && (cb.hangKell() || eq.atvett())) eq.gesztus();
  }
  ['pointerdown', 'pointerup', 'click', 'keydown'].forEach((n) => el.app.addEventListener(n, hangGesztus));

  function eloIndit() {
    const v = elo.video;
    cb.indul();
    hangIgazit();
    const p = v.play();
    // a böngésző nem engedte (vagy közben megállították) — a gomb visszaáll, a következő koppintás újra próbálja
    if (p && p.catch) p.catch(() => { if (elo.video === v && v.paused) eloMegall(); });
    eloFut();
  }

  function eloFut() {
    playGomb(true);
    cancelAnimationFrame(elo.raf);
    elo.raf = requestAnimationFrame(eloLep);
  }

  function eloMegall() {
    cancelAnimationFrame(elo.raf);
    if (elo.video) elo.video.pause();
    playGomb(false);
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
    elo.eredeti = { t: v.currentTime, allt: v.paused };
    el.elotte.setAttribute('aria-pressed', 'true');
    if (elo.eredeti.allt) eloIndit(); else hangIgazit();
    eloRajzol();
  }

  function eredetiKi() {
    const volt = elo.eredeti;
    if (!volt) return;
    elo.eredeti = null;
    el.elotte.setAttribute('aria-pressed', 'false');
    if (volt.allt) { eloMegall(); elo.video.currentTime = volt.t; }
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

  return { keszit: eloKeszit, leallit: eloLeallit, poziciora: eloPoziciora, rajzol: eloRajzol, ugras, idoKiir,
    hangIgazit,
    megall: eloMegall,
    /** A lejátszófej (eredeti idő). */
    most: () => (elo.video ? elo.video.currentTime : 0)
  };
}
