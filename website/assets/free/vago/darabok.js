// ✂️ Szerkesztőablak — a darabok műveletei és gombjai (2026-12-24, 2. kör, Task 3).
// MIÉRT VAN: a user 12-21-én: „legyen egy vágó rész is ahol össze tudja vágni a videóját!”, 12-22-én: „darabolás és a darabokat saját
// izlése szerint össze tudja illeszteni esetleg törölni”, „lehessen duplázni, ha akarja”, „telefonnál ujjal lehessen rendezni a
// részeket, pc-n meg egérrel!” → ✂ ⧉ 🗑 az idősáv fölött (telefonon ◀ ▶ is, tartaléknak); a húzás maga az idosav.js-ben.
// Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.1, 5.4)
//
// Minden változtatás egy `beallitas({ darabok })` = EGY lépés a történetben. A KIJELÖLÉS nem szerkesztés: nem lép, a darab id-jén ül
// (áthelyezéskor vele megy, ↶ után eltűnt darabnál megszűnik).
import { darabLista, darabVag, darabTorol, darabDuplaz, darabMozgat, darabVagasok, csendValt, tengelyHossz, serultKivag } from './szerkeszto-idovonal.js';
import { mmss } from './idosav.js';

/**
 * @param {Record<string, HTMLElement>} el  vag, duplaz, torol, balra, jobbra (gombok), tipp, keszHossz, csendTipp
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (csak olvassa)
 * @param {{beallitas(uj:object):void, frissit():void, hely():{k:number, forras:number}, vagottHossz():number, mobil():boolean, lattat(k:number, fokusz:boolean):void}} cb
 *   frissit: a kijelölés változott, az idősáv rajzolódjon újra · hely: hol áll a lejátszófej · lattat: a darab látsszon (és kapja a fókuszt)
 */
export function darabokLetrehoz(el, S, st, cb) {
  const T = S.szerk.csik;
  let kijeloltId = '', sorszam = 0, rendezett = false;   // sorszam: fájlváltáskor sem indul újra → egy id sosem ismétlődik

  const lista = () => darabLista(st.beall, st.hosszS);
  /** Szerkeszthető-e a csík: a hang elemzése még pontosíthatja a videó hosszát, addig nem. (Elemzési hiba után igen.) */
  const szabad = () => !!st.file && st.elemzes !== 'fut';
  const kijelolt = () => { const k = lista().findIndex((d) => d.id === kijeloltId); return k < 0 ? null : k; };
  const ujId = () => 'd' + (++sorszam);

  /** Egy szerkesztés = egy történet-lépés; `id`: utána ez a darab legyen a kijelölt. */
  function lep(darabok, id = kijeloltId) {
    kijeloltId = id;
    cb.beallitas({ darabok });
  }

  function vagva() {
    const h = cb.hely();
    return szabad() ? darabVag(lista(), h.k, h.forras, 'd' + (sorszam + 1)) : null;
  }

  function vag() {
    const uj = vagva();
    if (uj) { ujId(); lep(uj); }
  }

  function duplaz() {
    const k = kijelolt();
    if (k === null || !szabad()) return;
    const id = ujId();
    lep(darabDuplaz(lista(), k, id), id);
    cb.lattat(k + 1, false);
  }

  function torol(k) {
    const uj = szabad() && darabTorol(lista(), k);
    if (!uj) return;
    lep(uj, lista()[k].id === kijeloltId ? '' : kijeloltId);
    cb.lattat(Math.min(k, uj.length - 1), true);   // a fókusz a helyére lépő darabra: a gomb, amin állt, most tiltva
  }

  /** ⚠️ Az összes sérült rész ki, egyetlen lépésben. Van-e mit (és marad-e utána videó): `proba`. */
  function serultKi(reszek, proba) {
    const elotte = lista(), uj = szabad() && serultKivag(elotte, reszek, proba ? () => '' : ujId);
    if (!uj || proba) return !!uj;
    const k = uj.findIndex((d, i) => !elotte[i] || d.id !== elotte[i].id || d.start !== elotte[i].start || d.end !== elotte[i].end);
    lep(uj);
    cb.lattat(Math.max(0, Math.min(k, uj.length - 1)), true);   // a gomb eltűnik: a fókusz az első vágás darabjára
    return true;
  }

  function mozgat(honnan, hova) {
    const d = lista();
    if (!szabad() || honnan === hova || !d[honnan] || !d[hova]) return;
    rendezett = true;
    lep(darabMozgat(d, honnan, hova), d[honnan].id);
    cb.lattat(hova, false);
  }

  function kijelol(k) {
    const d = lista()[k];
    if (!d || d.id === kijeloltId) return;
    kijeloltId = d.id;
    frissit();
    cb.frissit();
  }

  /** Egy csend visszatétele / újra kivágása a `k`. darabban; ha ott nincs ilyen vágás, nem történik semmi (üres ↶-lépés sem). */
  function vagasValt(k, i) {
    const d = lista();
    if (!d[k] || !darabVagasok(d[k], st.cs).some((c) => c.i === i)) return;
    const uj = csendValt(d, k, i);
    cb.beallitas(st.beall.darabok ? { darabok: uj } : { visszavont: uj[0].visszavont });   // amíg nem vágtak, a darab-lista null marad
  }

  // ── gombok, szövegek ────────────────────────────────────────────────────────────
  const tilt = (g, igen) => { if (g.disabled !== igen) g.disabled = igen; };

  /** A gombok a lejátszófejhez és a kijelöléshez; lejátszás közben képkockánként fut. */
  function gombok() {
    const k = kijelolt(), n = lista().length, van = k !== null && szabad();
    tilt(el.vag, !vagva());
    tilt(el.duplaz, !van);
    tilt(el.torol, !van || n < 2);
    tilt(el.balra, !van || k === 0);
    tilt(el.jobbra, !van || k === n - 1);
  }

  function frissit() {
    gombok();
    const tobb = lista().length > 1, mobil = cb.mobil();
    el.tipp.textContent = !tobb ? T.tippVag : mobil ? T.tippUjj : T.tippEger;
    el.tipp.hidden = !st.file || (mobil && (!tobb || rendezett));   // telefonon csak addig foglal helyet, amíg új
    el.csendTipp.hidden = !tobb || !lista().some((d) => darabVagasok(d, st.cs).length);
    const a = mmss(cb.vagottHossz()), b = mmss(tengelyHossz(lista()));
    el.keszHossz.textContent = !st.file ? '' : (vagasDb() ? T.keszCsend : T.kesz).replace('{a}', a).replace('{b}', b);
  }

  /** Hány csend van most ténylegesen kivágva, a másolatokéval együtt. */
  function vagasDb() {
    return lista().reduce((s, d) => s + darabVagasok(d, st.cs).filter((c) => !d.visszavont.includes(c.i)).length, 0);
  }

  function csendInfo() {
    if (!st.rms || st.beall.csend === 'ki') return '';
    if (st.csakCsend) return S.szerk.csakCsend;
    if (!st.cs.length) return S.vago.nincsVagas;
    return S.szerk.csendInfo.replace('{n}', vagasDb()).replace('{a}', mmss(tengelyHossz(lista()))).replace('{b}', mmss(cb.vagottHossz()));
  }

  el.vag.addEventListener('click', vag);
  el.duplaz.addEventListener('click', duplaz);
  el.torol.addEventListener('click', () => torol(kijelolt()));
  el.balra.addEventListener('click', () => mozgat(kijelolt(), kijelolt() - 1));
  el.jobbra.addEventListener('click', () => mozgat(kijelolt(), kijelolt() + 1));

  return { frissit, gombok, kijelol, kijelolt, szabad, vagasValt, mozgat, torol, serultKi, csendInfo,
    /** Új fájl: a kijelölés elfelejtve. */
    uj() { kijeloltId = ''; }
  };
}
