// 🪟 Szerkesztőablak — a felirat: felismerés, mondatlista, kinézet / hely / nyelv, .srt (2026-12-20, Task 7).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → a felirat egy választó: bekapcsoláskor
// magától elkészül, és mondatonként javítható. Külön fájl, hogy a vezérlő (szerkeszto.js) áttekinthető maradjon.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (5.3, 6.1)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 7)
//
// A hang a látogató gépén marad, a hálózaton csak a modell jön le, és az is CSAK bekapcsolás után. A szerkesztő állapotát (`st`)
// csak olvassa; minden beállítás és javítás a `cb.beallitas()`-on át megy, így egy lépés a történetben (↶ ↷).
//
// FELISMERÉSEK: nyelvenként egy, a fájl élettartamára megjegyezve, sorszámmal. A javítás a beállítások része:
// st.beall.javitas = { [a felismerés sorszáma]: { [szó id]: [{ w, start, end }] } } → soha nem kerülhet egy másik felismerés
// szavaira, és a ↶ a régi nyelvhez a régi, javított szavakat hozza vissza. Ha egy nyelvnek nincs kész felismerése, újraindul.
import {
  beszedSzavak, szavakAt, sorokba, srt, forrasIdo, alapModell, alapEszkoz, mobilEszkoz, MODELL_MB
} from './mag.js';
import { sorSzerkesztes, szavakJavitva, javitottakPotlasa } from './szerkeszto-mag.js';
import { darabLista, listaEltolas, szavakListan } from './szerkeszto-idovonal.js';
import { mentes } from './mentes.js';
import { mmss } from './idosav.js';

const CSEND_KORLAT_MS = 4 * 60 * 1000;    // ennyi ideig nem jön jel a felismerőtől → hiba (mint a vago.js-ben)
const FELSO_KORLAT_MS = 15 * 60 * 1000;

const eszkoz = () => ({ mobil: navigator.userAgentData ? navigator.userAgentData.mobile : undefined, ua: navigator.userAgent });

async function vanWebGpu() {
  try { return !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (e) { return false; }
}

let modellIgeret = null;
/** Telefonon és WebGPU nélkül a kisebb modell (a döntés a mag alapModell()-jében van). */
function modellValaszt() {
  if (!modellIgeret) {
    const g = eszkoz();
    modellIgeret = (mobilEszkoz(g) ? Promise.resolve(false) : vanWebGpu()).then((webgpu) => alapModell(Object.assign({ webgpu }, g)));
  }
  return modellIgeret;
}

/** Egy felismerés a workerben. `ez.leallit` közben a leállítója: utána az ígéret sosem teljesül. */
function atir(ez, pcm, modell, jelez) {
  return new Promise((ok, bukik) => {
    const w = new Worker(new URL('./felismero-worker.js', import.meta.url), { type: 'module' });
    let csendIdo = 0;
    const lezar = () => { clearTimeout(csendIdo); clearTimeout(felsoIdo); w.terminate(); };
    const hiba = (uzenet) => { lezar(); bukik(new Error(uzenet)); };
    const csendUjra = () => { clearTimeout(csendIdo); csendIdo = setTimeout(() => hiba('IDOTULLEPES'), CSEND_KORLAT_MS); };
    const felsoIdo = setTimeout(() => hiba('IDOTULLEPES'), FELSO_KORLAT_MS);
    csendUjra();
    ez.leallit = lezar;
    w.onmessage = (e) => {
      const m = e.data;
      if (m.tipus === 'halad') { csendUjra(); jelez(m.fazis, m.szazalek); }
      else if (m.tipus === 'kesz') { lezar(); ok(m.szavak); }
      else if (m.tipus === 'hiba') hiba(m.uzenet);
    };
    w.onerror = (e) => hiba((e && e.message) || 'worker-hiba');
    const masolat = pcm.slice();   // az eredeti a csendkereséshez és egy újabb felismeréshez megmarad
    w.postMessage({ tipus: 'indit', pcm: masolat, nyelv: ez.nyelv, modell, eszkoz: alapEszkoz(eszkoz()) }, [masolat.buffer]);
  });
}

/**
 * @param {Record<string, HTMLElement>} el  a Felirat panel elemei: meret, fulek, mondatok, stilus, hely, nyelv, srt
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (elemzes, pcm16, hosszS, lista, beall)
 * @param {{beallitas(uj:object):void, munkaIndit(nev:string, szoveg:string, leallit:()=>void):void,
 *   munkaHalad(nev:string, szazalek:number, szoveg:string):void, munkaVege(nev:string):void, kesz():void, nev():string}} cb
 *   kesz: a felismerés véget ért (szavakkal vagy hibával) → a vezérlő számoljon újra mindent · nev: a letöltött fájl neve kiterjesztés nélkül
 */
export function feliratLetrehoz(el, S, st, cb) {
  const T = S.szerk.eszk.felirat;

  // ── felismerés ──────────────────────────────────────────────────────────────
  const kesz = new Map();   // nyelv → { sorszam, szavak }
  let sorszam = 0;          // fájlváltáskor sem indul újra
  let fut = null;           // { nyelv, leallit }: a futó felismerés; az ELEM AZONOSSÁGA az őr a késői eredmények ellen
  let hibas = '';           // a nyelv, amelyiknek a felismerése elbukott (magától nem próbálja újra)

  function leallit() {
    const volt = fut;
    fut = null;
    if (!volt) return;
    if (volt.leallit) volt.leallit();
    cb.munkaVege('felirat');
  }

  async function indit(nyelv) {
    const ez = { nyelv, leallit: null };
    fut = ez;
    cb.munkaIndit('felirat', S.vago.fazis.modell, leallit);
    try {
      const modell = await modellValaszt();
      if (fut !== ez) return;
      const szavak = await atir(ez, st.pcm16, modell, (fazis, szazalek) => {
        if (fut === ez) cb.munkaHalad('felirat', szazalek, fazis === 'letoltes' ? S.vago.fazis.modell : S.vago.fazis.felirat);
      });
      if (fut !== ez) return;
      kesz.set(nyelv, { sorszam: ++sorszam, szavak: beszedSzavak(szavak).map((sz, id) => Object.assign({ id }, sz)) });
      el.meret.hidden = true;   // a modell már lejött: a „mennyit tölt le” sor helyét a mondatok kapják
    } catch (e) {
      if (fut !== ez) return;
      console.warn('[szerkeszto] felirat:', e);
      hibas = nyelv;
    }
    fut = null;
    cb.munkaVege('felirat');
    cb.kesz();
  }

  /** A vezérlő minden változásnál hívja: elindítja vagy leállítja a felismerést. `foglalt`: előbb a zajszűrés fut le (a kettő együtt
   *  telefonon sok), utána újra hív. true = a beleégetendő felirat készül vagy sorra vár, a renderelés várjon. */
  function kell(foglalt) {
    const b = st.beall;
    const be = b.felirat !== 'ki' && st.elemzes === 'kesz' && st.pcm16.length > 0;
    if (!be || hibas !== b.nyelv) hibas = '';
    const induljon = be && !kesz.has(b.nyelv);
    if (fut && (!induljon || fut.nyelv !== b.nyelv)) leallit();
    if (induljon && !fut && !hibas && !foglalt) indit(b.nyelv);
    return induljon && !hibas && b.felirat === 'beegetve';
  }

  // ── szavak, sorok ────────────────────────────────────────────────────────────
  const aktiv = () => (st.beall.felirat === 'ki' ? undefined : kesz.get(st.beall.nyelv));
  let utolso = { f: null, jav: null, szavak: null };   // ugyanarra a felismerésre és javításra ugyanaz a lista (az idősáv ebből tudja, hogy nem változott)

  /** A szavak a javításokkal, az EREDETI idővonalon; null = ki van kapcsolva vagy még nincs kész. */
  function szavak() {
    const f = aktiv();
    if (!f) return null;
    const jav = st.beall.javitas[f.sorszam];
    if (utolso.f !== f || utolso.jav !== jav) utolso = { f, jav, szavak: szavakJavitva(f.szavak, jav) };
    return utolso.szavak;
  }

  /** A feliratsorok a VÁGOTT idővonalon. Ahol a lejátszás egy másik darabbal a videó más pontján folytatódik, új sor kezdődik. */
  function sorok() {
    const darabok = darabLista(st.beall, st.hosszS), reszek = [];
    szavakListan(szavak() || [], st.lista, darabok, { szavakAt, javitottakPotlasa }, st.hosszS).forEach((x, i, mind) => {
      const e = i ? mind[i - 1].elofordulas : -1;
      if (!i || (e !== x.elofordulas && darabok[e].end !== darabok[x.elofordulas].start)) reszek.push([]);
      reszek[reszek.length - 1].push(x);
    });
    return reszek.flatMap((r) => sorokba(r));
  }

  const szoveg = (sor) => sor.szavak.map((x) => x.w).join(' ');
  // duplázott darabnál ugyanaz a szó kétszer szerepel: az `elofordulas` (a darab indexe) különbözteti meg
  const sorKulcs = (sor) => aktiv().sorszam + ':' + sor.szavak[0].elofordulas + ':' + sor.szavak[0].kulcs;

  /** Egy sor új szövege → egy lépés a történetben. */
  function ment(sor, uj) {
    if (uj.split(/\s+/).filter(Boolean).join(' ') === szoveg(sor)) return;
    const f = aktiv(), mind = szavak();
    const benne = new Set(sor.szavak.map((x) => x.kulcs));
    const regi = mind.filter((x) => benne.has(x.kulcs));          // a sor szavai az EREDETI idővel
    // vissza a forrásidőre, csak a sor saját darabjaiban: a darab elején álló szó különben az előző darab végére esne
    const [k0, k1] = [sor.szavak[0], sor.szavak[sor.szavak.length - 1]].map((x) => x.elofordulas);
    const eltolas = listaEltolas(st.lista, st.lista.findIndex((s) => s.k === k0)), helyi = st.lista.filter((s) => s.k >= k0 && s.k <= k1);
    const forras = (t) => forrasIdo(t - eltolas, helyi);
    // az idő a VÁGOTT idővonalon oszlik el: a sor közepén kivágott szünetre így nem kerülhet beírt szó
    const ujak = sorSzerkesztes(sor.szavak, uj).filter((x) => x.w).map((x) => {
      const i = sor.szavak.findIndex((y) => y.start === x.start && y.end === x.end);   // az ideje nem változott → marad az eredeti
      return Object.assign(x, i < 0 ? { start: forras(x.start), end: forras(x.end) } : { start: regi[i].start, end: regi[i].end });
    });
    // egy id-hez a szomszéd sorban is tartozhat szó (egy szóból több lett) → az érintett id-k teljes listája újraépül
    const lista = mind.flatMap((x) => (x === regi[0] ? ujak : benne.has(x.kulcs) ? [] : [x]));
    const jav = Object.assign({}, st.beall.javitas[f.sorszam]);
    for (const { id } of regi) jav[id] = lista.filter((x) => x.id === id).map(({ w, start, end }) => ({ w, start, end }));
    cb.beallitas({ javitas: Object.assign({}, st.beall.javitas, { [f.sorszam]: jav }) });
  }

  // ── a mondatlista ────────────────────────────────────────────────────────────
  const uj = (tag, osztaly, szulo) => {
    const e = document.createElement(tag);
    e.className = osztaly;
    szulo.append(e);
    return e;
  };
  const ures = el.mondatok.querySelector('.sz-ures');
  const tipp = uj('p', 'sz-mag', el.mondatok);
  tipp.textContent = T.mondatTipp;
  const lista = uj('div', 'sz-mondatok', el.mondatok);
  const elemek = new Map();   // sorKulcs → { doboz, gomb, ido, sz, sor }: a megmaradó sor eleme ugyanaz marad (koppintás, fókusz)
  let mezo = null;            // a nyitott szerkesztő: { kulcs, eredeti, be, vege }
  let lenyomva = null;        // nyitott mező mellett egy másik soron lenyomott egér: { szo, x, y }

  function ujElem(kulcs) {
    const doboz = document.createElement('div');
    const gomb = uj('button', 'sz-mondat', doboz);
    gomb.setAttribute('type', 'button');
    const e = { doboz, gomb, ido: uj('small', '', gomb), sz: uj('span', '', gomb), sor: null };
    gomb.addEventListener('click', () => szoraNyit(e.sor.szavak[0]));
    gomb.addEventListener('mousedown', (ev) => { lenyomva = mezo && !ev.button ? { szo: e.sor.szavak[0], x: ev.clientX, y: ev.clientY } : null; });
    elemek.set(kulcs, e);
    return e;
  }

  function listaRajz() {
    const most = sorok();
    const kulcsok = new Set(most.map(sorKulcs));
    if (mezo && !most.some((s) => sorKulcs(s) === mezo.kulcs && szoveg(s) === mezo.eredeti)) bezar();   // más lett alatta
    elemek.forEach((e, k) => { if (!kulcsok.has(k)) { e.doboz.remove(); elemek.delete(k); } });
    most.forEach((sor, i) => {
      const e = elemek.get(sorKulcs(sor)) || ujElem(sorKulcs(sor));
      e.sor = sor;
      e.ido.textContent = mmss(sor.start);
      e.sz.textContent = szoveg(sor);
      if (lista.children[i] !== e.doboz) lista.insertBefore(e.doboz, lista.children[i] || null);
    });
    ures.hidden = most.length > 0;
    tipp.hidden = !most.length;
    return most;
  }

  function bezar() {
    const m = mezo, e = elemek.get(m.kulcs);
    mezo = null;          // ELŐBB: a mező eltávolítása maga is „blur”-t vált ki
    e.gomb.hidden = false;
    m.be.remove();
  }

  /** A nyitott mező mentése (egy lépés); nyitott mező nélkül semmi. MINDEN más művelet ezzel kezd: az iOS Safari gombra koppintva
   *  nem veszi el a fókuszt a mezőtől, ezért a `blur`-re nem lehet számítani. Az utána érkező blur már nem ment újra. */
  function lezar() { if (mezo) mezo.vege(true, false); }

  /** A szót MOST tartalmazó sor nyílik: a nyitott mező mentése összeolvaszthatta a megkoppintott sort az előzővel. */
  function szoraNyit(szo) {
    lezar();
    const most = sorok(), ahol = (mi) => most.find((s) => s.szavak.some((x) => x[mi] === szo[mi] && x.elofordulas === szo.elofordulas));
    const sor = ahol('kulcs') || ahol('id');
    if (sor) nyit(sorKulcs(sor));
  }

  // a lenyomás blurje ment és átrajzolja a listát: ha a sor eltűnt vagy elcsúszott az egér alól, kattintás már nem jön
  addEventListener('mouseup', (ev) => {
    const l = lenyomva;
    lenyomva = null;
    if (!l || mezo || Math.abs(ev.clientX - l.x) > 10 || Math.abs(ev.clientY - l.y) > 10) return;
    const e = [...elemek.values()].find((x) => x.sor.szavak[0].kulcs === l.szo.kulcs && x.sor.szavak[0].elofordulas === l.szo.elofordulas);
    if (!e || !e.gomb.contains(ev.target)) szoraNyit(l.szo);
  });

  /** Csak lezar() után hívható (szoraNyit, szoNyit): egyszerre egy mező van nyitva. */
  function nyit(kulcs) {
    const e = elemek.get(kulcs), be = uj('textarea', 'sz-mondat-be', e.doboz);
    const m = mezo = { kulcs, eredeti: szoveg(e.sor), be };
    const vege = (mentsd, fokusz) => {
      if (mezo !== m) return;
      const sor = e.sor, ertek = be.value;
      bezar();
      if (mentsd) ment(sor, ertek);
      if (fokusz && elemek.has(kulcs)) e.gomb.focus();   // billentyűzetről a sorra tér vissza (ha nem törölték)
    };
    m.vege = vege;
    be.setAttribute('rows', '2');
    be.setAttribute('aria-label', T.mondatSzerk);
    be.setAttribute('autocomplete', 'off');
    be.setAttribute('enterkeyhint', 'done');
    be.value = m.eredeti;
    be.addEventListener('keydown', (ev) => {
      if (ev.isComposing || (ev.key !== 'Enter' && ev.key !== 'Escape')) return;
      ev.preventDefault();
      vege(ev.key === 'Enter', true);
    });
    be.addEventListener('blur', () => vege(true, false));
    e.gomb.hidden = true;
    be.focus();
    be.scrollIntoView({ block: 'nearest' });
  }

  /** Az idősáv egy szavára koppintottak: a szó sora nyílik (kivágott szónál az előtte lévő). */
  function szoNyit(id) {
    lezar();
    const most = sorok();
    if (!most.length) return;
    fulre('szoveg');
    const elottiek = most.filter((s) => s.szavak[0].id < id);
    nyit(sorKulcs(most.find((s) => s.szavak.some((x) => x.id === id))
      || elottiek.reduce((m, s) => (m && m.szavak[0].id > s.szavak[0].id ? m : s), null) || most[0]));
  }

  // ── a panel ───────────────────────────────────────────────────────────────────
  function fulre(ful) {
    el.fulek.querySelectorAll('[data-ful]').forEach((g) => {
      const ez = g.dataset.ful === ful;
      g.setAttribute('aria-selected', String(ez));
      document.getElementById(g.getAttribute('aria-controls')).hidden = !ez;
    });
  }

  /** A panel a mostani állapothoz igazítva. */
  function frissit() {
    const b = st.beall, vanSor = listaRajz().length > 0;
    el.stilus.querySelectorAll('[data-stilus]').forEach((g) => g.setAttribute('aria-pressed', String(g.dataset.stilus === b.stilus)));
    el.hely.querySelectorAll('[data-hely]').forEach((g) => g.setAttribute('aria-pressed', String(g.dataset.hely === b.hely)));
    el.nyelv.value = b.nyelv;
    el.srt.hidden = !(b.felirat === 'srt' || vanSor);
    el.srt.disabled = !vanSor;
  }

  const valaszto = (gyoker, nev) => gyoker.addEventListener('click', (e) => {
    const g = e.target.closest('[data-' + nev + ']');
    if (g) cb.beallitas({ [nev]: g.dataset[nev] });
  });
  valaszto(el.stilus, 'stilus');
  valaszto(el.hely, 'hely');
  el.nyelv.addEventListener('change', () => cb.beallitas({ nyelv: el.nyelv.value }));
  el.fulek.addEventListener('click', (e) => {
    const g = e.target.closest('[data-ful]');
    if (g) { lezar(); fulre(g.dataset.ful); }
  });
  el.srt.addEventListener('click', () => {
    lezar();
    const most = sorok();
    if (most.length) mentes(new Blob([srt(most)], { type: 'application/x-subrip;charset=utf-8' }), cb.nev() + '.srt');
  });
  modellValaszt().then((m) => { el.meret.textContent = T.meret.replace('{mb}', String(MODELL_MB[m])); });

  return {
    kell, szavak, sorok, frissit, szoNyit, lezar,
    /** Az állapotsorba való jelzés: a felismerés hibája, vagy hogy nem volt beszéd; '' = nincs mit mondani. */
    uzenet() {
      if (hibas) return T.hiba;
      const f = aktiv();
      return f && !f.szavak.length ? S.vago.hibak.nincsBeszed : '';
    },
    elbukott: () => !!hibas,
    dolgozik: () => !!fut,
    /** Hiba után: a következő kell() újra megpróbálja. */
    ujra() { hibas = ''; },
    /** Új fájl: a futó felismerés leáll, a régi videó szavai elfelejtve. */
    torol() { leallit(); kesz.clear(); hibas = ''; }
  };
}
