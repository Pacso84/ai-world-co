// 🪟 Szerkesztőablak — az idősáv (2026-12-19, Task 6).
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható → szerkesztőablak. A régi
// „vágások listája” helyett a kivágott részek itt látszanak csíkosan, és egy koppintással visszatehetők.
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md (6.1 Idősáv)
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 6)
//
// DARABOS CSÍK (2026-12-24, 2. kör): a user 12-22-én: „a sorrendbe rakás úgy nézzen ki, hogy egy hosszú egyenes és ezt lehessen
// feldarabolni és egérrel helyezgetni” · „telefonnál ujjal lehessen rendezni a részeket, pc-n meg egérrel!” → a Videó sor a darabok
// a KÉSZ sorrendjükben. Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.1, 5.4)
//
// NAGYÍTÁS, MONDATOK (2026-12-27, dizájn-kör 2, a user a mintarajzra: „kezdheted az új kinézetet”): a felirat sávja egész mondatokat ír ki,
// mert a szavak kis nagyításnál olvashatatlan töredékek; nagyítva szavanként. Az épp elhangzó sárga. A nagyítás csak asztalon.
//
// Csak RAJZOL és SZÓL, a nagyításon kívül állapota nincs. A TENGELY a darabok teljes hossza, a csendekkel együtt (szerkeszto-idovonal.js): a vonalzó,
// minden sor és a lejátszófej ezen áll; kifelé viszont mindig (darab, forrásidő) megy. Asztalon 3 sor (Videó / Hang / Felirat)
// és egy vonalzó, telefonon 1 sor (videó-csík, rajta halványan a hullám). Ha szól zene, a csík alatt egy vékony 🎵 sáv is (12-24, spec 5.2).
//   darabon:  egérrel húzás = áthelyezés · ujjal 300 ms nyomva tartás, majd húzás = áthelyezés (előtte a csík görget)
//   máshol (és ha csak egy darab van):  húzás = a lejátszófej megy · koppintás = ugrás, darabon kijelölés is
//   kivágott csenden:  koppintás = vissza / újra ki; több darabnál előbb a darabot jelöli ki (rövid darabot a csík célterülete egészen elfedhet)
//                      a keskeny csík gombja 44 px széles, de csak a látható része (legalább CSIK_KOPP_PX) vált, a többi a lejátszófejé
import { sorokba } from './mag.js';
import { csikCelpontok, idoX, xIdo } from './szerkeszto-mag.js';
import { darabVagasok, tengelyHossz, tengelyBol, tengelyre } from './szerkeszto-idovonal.js';

export const mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
/** „0:12–0:13”: a vége felfelé kerekítve, mint a kivágott csendeké; a videó végén a pár ezredmásodpercnyi hangtöbblet nem kerekít fel. */
export const serultIdo = (a, b) => mmss(a) + '–' + mmss(Math.max(Math.floor(a) + 1, Math.ceil(b - 0.1)));

const CSS = `
.ids { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 0 12px; height: 100%; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
.ids-cimkek, .ids-ter { display: grid; grid-template-rows: 14px 48px minmax(20px, 1fr) 44px; row-gap: 3px; min-width: 0; }
.ids-cimkek span { align-self: center; font-size: 12.5px; font-weight: 700; color: var(--sz-halvany); }
.ids-gorgo { min-width: 0; margin-inline: -6px; padding-inline: 6px; overflow: hidden; scrollbar-width: thin; scrollbar-color: var(--line-strong) transparent; }
.ids[data-gorog] .ids-gorgo { overflow-x: auto; }
.ids-ter { position: relative; height: 100%; touch-action: pan-y; cursor: pointer; }
.ids[data-gorog] .ids-ter { touch-action: pan-x pan-y; }
.ids-sor { position: relative; min-width: 0; }
.ids-vonalzo small { position: absolute; top: 0; padding-left: 4px; border-left: 1px solid var(--line-strong); font-size: 11px; line-height: 13px; font-variant-numeric: tabular-nums; color: var(--sz-halvany); }
.ids-reszek { position: absolute; inset: 0; border-radius: 9px; }
.ids[data-ures] .ids-reszek { background: var(--paper-2); }
.ids-darab { position: absolute; top: 0; bottom: 0; }
.ids[data-huzhato] .ids-darab { cursor: grab; }
.ids-lap { position: absolute; inset: 2px 1px; overflow: hidden; border-radius: 7px; background: var(--sz-akc); }
.ids-lap canvas { display: block; width: 100%; height: 100%; }
.ids-szam { position: absolute; top: 5px; left: 5px; z-index: 2; min-width: 18px; box-sizing: border-box; padding: 0 5px; border-radius: 6px; background: var(--card); color: var(--ink); font-size: 11.5px; font-weight: 800; line-height: 17px; text-align: center; font-variant-numeric: tabular-nums; }
.ids-darab::after { content: ""; position: absolute; inset: 0; z-index: 3; box-sizing: border-box; border-radius: 9px; pointer-events: none; }
.ids[data-huzhato] .ids-darab:hover::after { box-shadow: inset 0 0 0 2px var(--sz-kijelol); }
.ids-darab[aria-selected="true"]::after { border: 3px solid var(--sz-kijelol); box-shadow: inset 0 0 0 1.5px var(--paper); }
.ids-darab:focus-visible { outline: none; }
.ids-darab:focus-visible::after { outline: 3px solid var(--ink); outline-offset: -3px; box-shadow: inset 0 0 0 5px var(--paper); }
.ids[data-mozog] .ids-darab { z-index: 1; cursor: grabbing; transition: transform .15s ease-out; }
.ids[data-mozog] .ids-darab[data-fogva] { z-index: 4; transition: none; opacity: .92; }
.ids-serult { position: absolute; top: 2px; bottom: 2px; z-index: 2; box-sizing: border-box; min-width: 4px; border: solid var(--sz-serult); border-width: 0 2px; border-radius: 3px; pointer-events: none;
  background: repeating-linear-gradient(45deg, var(--sz-serult) 0 3px, rgba(0, 0, 0, .35) 3px 8px); }
.ids-serult i { position: absolute; top: 12px; width: 20px; height: 20px; margin-left: -10px; border-radius: 50%; background: var(--sz-serult); box-shadow: 0 0 0 2px var(--card); color: var(--sz-feher); font-size: 14px; font-style: normal; font-weight: 900; line-height: 20px; text-align: center; }
.ids-darab[data-fogva] .ids-lap { box-shadow: 0 5px 16px rgba(0, 0, 0, .45); }
.ids-beszur { position: absolute; top: -3px; bottom: -3px; z-index: 5; width: 4px; margin-left: -2px; border-radius: 3px; background: var(--sz-beszur); box-shadow: 0 0 0 1.5px var(--card); pointer-events: none; }
.ids-vag { position: absolute; top: 2px; height: 44px; padding: 0; border: 0; background: none; cursor: pointer; }
.ids-vag i { position: absolute; top: 0; bottom: 0; box-sizing: border-box; min-width: 3px; border: 1px solid var(--line-strong); border-radius: 3px; background: repeating-linear-gradient(135deg, var(--card) 0 4px, var(--line-strong) 4px 7px); }
.ids-vag[data-megtartva] i { border: 2px dashed var(--sz-feher); background: rgba(0, 0, 0, .28); }
.ids-vag i:hover { outline: 2px solid var(--ink); outline-offset: -2px; }
.ids .ids-vag:focus-visible { outline-offset: -3px; }
.ids[data-zene] .ids-cimkek, .ids[data-zene] .ids-ter { grid-template-rows: 14px 48px 10px minmax(12px, 1fr) 38px; }
.ids-cimkek .ids-zcimke { font-size: 11.5px; line-height: 10px; }
.ids[data-zene] .ids-szo { top: 5px; bottom: 5px; }
.ids-sor--zene { border-radius: 4px; background: var(--paper-2); }
.ids-sor--zene svg { display: block; width: 100%; height: 100%; fill: var(--sz-c); }
.ids-zhatar { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--card); }
.ids-hang { position: absolute; top: 0; bottom: 0; pointer-events: none; }
.ids-hang svg { display: block; width: 100%; height: 100%; fill: var(--sz-halvany); }
.ids-arny { position: absolute; top: 0; bottom: 0; background: var(--card); opacity: .72; pointer-events: none; }
.ids-sor--felirat { display: flex; align-items: center; overflow: hidden; border-radius: 8px; background: var(--paper-2); }
.ids-nincs { position: sticky; left: 0; padding: 0 10px; font-size: 13px; color: var(--sz-halvany); }
.ids-szo { position: absolute; top: 8px; bottom: 8px; box-sizing: border-box; padding: 0 3px; overflow: hidden; border: 1px solid var(--line-strong); border-radius: 5px; background: var(--card); color: var(--ink); font-size: 12px; line-height: 26px; white-space: nowrap; pointer-events: none; }
.ids-szo--sor { padding: 0 8px; text-overflow: ellipsis; }
.ids-szo[data-most] { border-color: color-mix(in srgb, var(--sz-kiemel) 55%, #000); background: var(--sz-kiemel); color: var(--sz-csempe); font-weight: 700; }
.ids-fej { position: absolute; top: 0; bottom: 0; left: 0; z-index: 6; width: 2px; margin-left: -1px; border-radius: 2px; background: var(--sz-fej); box-shadow: 0 0 0 1px var(--card); pointer-events: none; }
.ids-fej::before { content: ""; position: absolute; top: 0; left: -4px; width: 10px; height: 10px; border-radius: 50%; background: var(--sz-fej); }
.ids-fej:focus-visible { outline: 3px solid var(--ink); outline-offset: 0; }
.ids[data-ures] .ids-fej { display: none; }
.ids-tipp { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.ids[data-mobil] { display: block; height: 48px; }
.ids[data-mobil] .ids-cimkek, .ids[data-mobil] .ids-vonalzo, .ids[data-mobil] .ids-sor--felirat { display: none; }
.ids[data-mobil] .ids-gorgo { scrollbar-width: none; }
.ids[data-mobil] .ids-ter { display: block; height: 48px; }
.ids[data-mobil] .ids-sor--video { height: 48px; }
.ids[data-mobil][data-zene], .ids[data-mobil][data-zene] .ids-ter { height: 59px; }
.ids[data-mobil] .ids-sor--zene { position: absolute; left: 0; right: 0; top: 51px; height: 8px; }
.ids[data-mobil] .ids-sor--hang { position: absolute; inset: 11px 0 auto; height: 26px; pointer-events: none; opacity: .55; }
.ids[data-mobil][data-mozog] .ids-sor--hang { opacity: 0; }
.ids[data-mobil] .ids-hang svg { fill: var(--sz-feher); }
.ids[data-mobil] .ids-arny { display: none; }
@media (prefers-reduced-motion: reduce) { .ids[data-mozog] .ids-darab { transition: none; } }
`;

const HUZAS_PX = 6;          // ennyi elmozdulás alatt koppintás, felette húzás
const TARTAS_MS = 300;       // ujjal ennyi nyomva tartás után indul az áthelyezés (addig a csík görget)
const MIN_DARAB_PX = 46;     // a legrövidebb darab is ujjal elérhető (44 px + a hézag) → a tengely megnyúlik és görgethető…
const MAX_TENGELY_PX = 16384;   // …de legfeljebb eddig: ennyi a legszélesebb vászon, amit minden böngésző (az iPhone is) kirajzol, és így a
                                // darabok vásznai EGYÜTT sem foglalnak ~6 MB-nál többet
const SZEGELY_PX = 6;        // a görgető belső széle: a lejátszófej pöttye a két végén is kifér
const CSIK_KOPP_PX = 24;     // a keskeny csík koppintható szélessége (a WCAG 2.5.8 legkisebb célja): eltalálható, de mellette marad hely a fejnek
const SZEL_PX = 44, GORGET_PX = 14, VEGIG_KOCKA = 240;   // húzás közben ennyire a széltől görget, képkockánként ennyit, széles csíkon annyit, hogy ~4 mp alatt végigérjen
const KEZI_MS = 4000;        // kézi görgetés után ennyi ideig nem követi a lejátszófejet
const LEPES_S = 1, NAGY_LEPES_S = 5;
const NAGY_MAX = 12, NAGY_LEPES = 1.6;   // a legnagyobb nagyítás, és a + / − egy lépése
const BETU_PX = 6.6, SZO_SZEL_PX = 7;    // egy betű átlagos szélessége a szó-dobozban, és a doboz széle
const SZAVANKENT = 0.75;     // ha a szavak ekkora része kifér, szavanként; különben mondatonként
const MIN_SOR_PX = 60, SOR_HEZAG_S = 0.6;   // az ennél keskenyebb mondat-töredék a közvetlenül előtte állóhoz olvad

function uj(tag, osztaly, szulo) {
  const e = document.createElement(tag);
  if (osztaly) e.className = osztaly;
  if (szulo) szulo.append(e);
  return e;
}

/** A teljes hullámforma tükrözött sávként (0…1 csúcsértékek); a leghangosabb rész tölti ki a magasságot. '' = nincs hang. */
export function hullamUt(h) {
  const max = h.reduce((m, v) => Math.max(m, v), 0);
  if (!(max > 0)) return '';
  const y = (v, jel) => (50 + jel * Math.max(1, v / max * 48)).toFixed(1);
  return 'M' + h.map((v, i) => i + ' ' + y(v, -1)).join('L') + 'L' + h.map((v, i) => i + ' ' + y(v, 1)).reverse().join('L') + 'Z';
}

/** A vonalzó beosztása (mp): legfeljebb 8 köz. */
function vonalzoLepes(hosszS) { return [1, 2, 5, 10, 15, 30, 60].find((l) => hosszS / l <= 8) || Math.ceil(hosszS / 8); }

/** A tengely szélessége (px) egy `keret` széles ablakban: több darabnál akkora, hogy a legrövidebb is elérhető legyen. */
function tengelySzel(darabok, keret) {
  const rovid = Math.min(...darabok.map((d) => d.end - d.start));
  if (darabok.length < 2 || !(rovid > 0)) return keret;
  return Math.round(Math.max(keret, Math.min(MAX_TENGELY_PX, MIN_DARAB_PX / rovid * tengelyHossz(darabok))));
}

/**
 * @param {HTMLElement} gyoker  az üres tartó (#szIdosav)
 * @param {{ugras(k:number, forras:number, nyil?:boolean):void, vagasValt(k:number, i:number):void, szoKattint(id:number):void, kijelol(k:number):void,
 *   mozgat(honnan:number, hova:number):void, torol(k:number):void,
 *   meretezve():void}} cb   meretezve: más széles lett a tengely (átméretezés) → friss adatot (más számú bélyegképet) kér · k: a darab indexe; hova: az elvétel UTÁNI lista indexe; nyil: a lejátszófej billentyűi
 * @param {{video:string, hang:string, felirat:string, zene:string, serult:string, poz:string, kivagva:string, megtartva:string, ures:string, reszek:string, darab:string, billentyu:string,
 *   kivagvaKijelol:string, megtartvaKijelol:string}} szoveg   (…Kijelol: a csík neve, amíg a koppintás a darabot jelöli ki)
 * @param {{ki:HTMLElement, be:HTMLElement, csuszka:HTMLInputElement}} [nagyito]  a − és + gomb és a köztük lévő csúszka (0…100)
 * @returns {{frissit(a:{hosszS:number, darabok:{id:string,start:number,end:number,visszavont:number[]}[], kijelolt:number|null, huzhato:boolean,
 *   cs:{start:number,end:number}[], hullam:number[], szavak:{id:number,w:string,start:number,end:number}[], mobil:boolean,
 *   kepek:Map<string, (ImageBitmap|null)[]>, zene?:{a:number, b:number, pontok:{t:number, ero:number}[]}[], serult?:{k:number, start:number, end:number}[]}):void, fej(k:number, forras:number):void, szel(darabok:object[]):number, lattat(k:number, fokusz:boolean):void}}
 *   zene: a zene szakaszai a TENGELY idejében (a..b), a hangerő-görbéjük töréspontjaival; üres = nincs sáv
 *   hosszS: a FORRÁSvideó hossza (a hullámforma és a szavak ezen állnak) · szel: a tengely szélessége képpontban ezekkel a darabokkal
 */
export function idosavLetrehoz(gyoker, cb, szoveg, nagyito) {
  if (!document.getElementById('idsCss')) {
    const stilus = uj('style', '', document.head);
    stilus.id = 'idsCss';
    stilus.textContent = CSS;
  }
  const doboz = uj('div', 'ids', gyoker);
  const cimkek = uj('div', 'ids-cimkek', doboz);
  const cimke = ['', szoveg.video, szoveg.zene, szoveg.hang, szoveg.felirat].map((c) => { const e = uj('span', '', cimkek); e.textContent = c; return e; });
  cimke[2].className = 'ids-zcimke';
  const gorgo = uj('div', 'ids-gorgo', doboz);
  const ter = uj('div', 'ids-ter', gorgo);
  const vonalzo = uj('div', 'ids-sor ids-vonalzo', ter);
  vonalzo.setAttribute('aria-hidden', 'true');
  const video = uj('div', 'ids-sor ids-sor--video', ter);
  // rács (nem lista): a kijelölhető darabon belül gombok is vannak (a kivágott csendek)
  const racs = uj('div', '', video);
  racs.setAttribute('role', 'grid');
  racs.setAttribute('aria-label', szoveg.reszek);
  const reszek = uj('div', 'ids-reszek', racs);
  reszek.setAttribute('role', 'row');
  const beszur = uj('div', 'ids-beszur', video);
  beszur.hidden = true;
  const zene = uj('div', 'ids-sor ids-sor--zene sz-t-zene', ter);   // az eszköz színe (szerkeszto-oldal.js ESZK_SZIN)
  zene.setAttribute('role', 'img');
  zene.setAttribute('aria-label', szoveg.zene);
  const hang = uj('div', 'ids-sor ids-sor--hang', ter);
  const felirat = uj('div', 'ids-sor ids-sor--felirat', ter);
  const fejE = uj('div', 'ids-fej', ter);
  fejE.setAttribute('role', 'slider');
  fejE.setAttribute('tabindex', '0');
  fejE.setAttribute('aria-label', szoveg.poz);
  fejE.setAttribute('aria-valuemin', '0');
  const tipp = uj('span', 'ids-tipp', doboz);
  tipp.id = 'idsBillentyu';
  tipp.textContent = szoveg.billentyu;

  let a = { hosszS: 0, darabok: [], kijelolt: null, huzhato: false, cs: [], hullam: [], szavak: [], mobil: false, kepek: new Map(), zene: [] };
  let ossz = 0, szel = 0;        // a tengely hossza (mp) és szélessége (px)
  let vagasok = [];              // darabonként a tényleges kivágások (a visszatettek is)
  let most = 0, fejX = null;     // a lejátszófej a tengelyen (mp); az utoljára látott helye (px), null = ne kövesse a görgetés
  const elemek = new Map();      // darab-id → { doboz, vaszon, szam, csikok, k, kepek, kepSzel } (a megmaradó darab eleme ugyanaz marad)
  let sajatBal = 0, kezi = 0;    // ahová mi görgettünk (px); a kézi görgetés órája (0 = a csík a fejet követi)
  let rajzolt = {};              // amit nem kell újrarajzolni, ha nem változott

  let nagy = 1;                  // nagyítás (1 = az egész videó kifér)
  let buborek = [], sarga = null;   // a Felirat sor dobozai { t0, t1, e } és közülük az épp elhangzó

  const szazalek = (t) => idoX(t, ossz, 100) + '%';
  const keret = () => Math.max(0, gorgo.clientWidth - 2 * SZEGELY_PX);

  const nagyitva = (d) => Math.min(MAX_TENGELY_PX, Math.round(tengelySzel(d, keret()) * (a.mobil ? 1 : nagy)));

  // ── a Videó sor ──────────────────────────────────────────────────────────────
  function ujDarab(id) {
    const e = { doboz: uj('div', 'ids-darab', reszek), csikok: [], serult: [], k: 0, kepek: null, kepSzel: 0 };
    e.vaszon = uj('canvas', '', uj('div', 'ids-lap', e.doboz));
    e.szam = uj('span', 'ids-szam', e.doboz);
    e.szam.setAttribute('aria-hidden', 'true');
    e.doboz.setAttribute('role', 'gridcell');
    e.doboz.setAttribute('tabindex', '0');
    e.doboz.setAttribute('aria-describedby', 'idsBillentyu');
    e.doboz.addEventListener('keydown', (ev) => {
      if (ev.target !== e.doboz) return;   // a benne lévő csík-gomb billentyűje
      if (ev.key === 'Enter' || ev.key === ' ') cb.kijelol(e.k);
      else if (ev.key === 'Delete') cb.torol(e.k);
      else if (ev.altKey && ev.key === 'ArrowLeft') cb.mozgat(e.k, e.k - 1);
      else if (ev.altKey && ev.key === 'ArrowRight') cb.mozgat(e.k, e.k + 1);
      else return;
      ev.preventDefault();   // Alt + ← a böngészőben „Vissza” lenne
    });
    elemek.set(id, e);
    return e;
  }

  function darabRajz() {
    const kell = new Set(ossz > 0 ? a.darabok.map((d) => d.id) : []);
    elemek.forEach((e, id) => { if (!kell.has(id)) { e.doboz.remove(); elemek.delete(id); } });
    if (!kell.size) return;
    const fokuszban = document.activeElement;
    a.darabok.forEach((d, k) => {
      const e = elemek.get(d.id) || ujDarab(d.id), hossz = d.end - d.start;
      e.k = k;
      if (reszek.children[k] !== e.doboz) reszek.insertBefore(e.doboz, reszek.children[k] || null);   // a Tab a kész sorrendben jár
      e.doboz.style.left = szazalek(tengelyre(k, d.start, a.darabok));
      e.doboz.style.width = szazalek(hossz);
      e.doboz.setAttribute('aria-selected', String(k === a.kijelolt));
      e.doboz.setAttribute('aria-label', szoveg.darab.replace('{n}', String(k + 1)).replace('{h}', mmss(Math.max(1, Math.round(hossz)))));
      e.szam.textContent = String(k + 1);
      e.szam.hidden = a.darabok.length < 2;
      kepRajz(e, a.kepek.get(d.id) || null, hossz / ossz * szel);
      csikRajz(e, d, vagasok[k], hossz / ossz * szel);
      serultRajz(e, k, hossz / ossz * szel);
    });
    // az áthelyezett DOM-elem elveszti a fókuszt: a billentyűzettel mozgató a darabján maradjon
    if (fokuszban && reszek.contains(fokuszban) && document.activeElement !== fokuszban) fokuszban.focus({ preventScroll: true });
  }

  /** A darab bélyegképei egymás mellett, a helyüket kitöltve; amelyik nincs kész, ott a darab színe látszik. */
  function kepRajz(e, kepek, px) {
    if (e.kepek === kepek && e.kepSzel === px) return;
    Object.assign(e, { kepek, kepSzel: px });
    const n = Math.min(2, globalThis.devicePixelRatio || 1, MAX_TENGELY_PX / szel), v = e.vaszon;
    v.width = Math.max(1, Math.round(px * n));   // az átméretezés törli is
    v.height = Math.round(44 * n);
    if (!kepek || !kepek.some(Boolean)) return;
    const c = v.getContext('2d'), w = v.width / kepek.length;
    kepek.forEach((b, i) => {
      if (!b) return;
      const arany = Math.max(w / b.width, v.height / b.height), sw = w / arany, sh = v.height / arany;
      c.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, i * w, 0, w, v.height);
    });
  }

  /** Több darabnál a csíkra koppintás előbb a darabját jelöli ki; csak a kijelölt darabén vált. */
  const elobbKijelol = (k) => a.darabok.length > 1 && k !== a.kijelolt;

  /** A csík gombjának arra a részére koppintott, ahol nem a csík látszik? */
  function mellette(e, g, clientX) {
    const d = ter.getBoundingClientRect(), x = clientX - d.left - idoX(tengelyre(e.k, a.darabok[e.k].start, a.darabok), ossz, d.width);
    return x < g.kopp[0] || x > g.kopp[1];
  }

  /** ⚠️ A sérült részek a darabon: csíkozás és egy „!” jel. Koppintani nem lehet rájuk (a darabot takarnák), a gomb a csík fölött van. */
  function serultRajz(e, k, px) {
    e.serult.forEach((x) => x.remove());
    const d = a.darabok[k], eleje = tengelyre(k, d.start, a.darabok);
    let elozo = -Infinity;
    e.serult = (a.serult || []).filter((r) => r.k === k).map((r) => {
      const s = uj('span', 'ids-serult', e.doboz), x0 = (r.start - d.start) / ossz * szel, x1 = (r.end - d.start) / ossz * szel;
      s.style.left = Math.min(x0, px - 4) + 'px';
      s.style.width = (x1 - x0) + 'px';
      s.setAttribute('role', 'img');
      s.setAttribute('aria-label', szoveg.serult.replace('{l}', serultIdo(eleje + r.start - d.start, eleje + r.end - d.start)));
      const kozep = Math.max(12, Math.min(px - 12, (x0 + x1) / 2));   // a jel a darabon belül marad, és két közeli jel nem fedi egymást
      if (kozep - elozo >= 24) { const j = uj('i', '', s); j.textContent = '!'; j.setAttribute('aria-hidden', 'true'); j.style.left = (kozep - Math.min(x0, px - 4) - 2) + 'px'; elozo = kozep; }
      return s;
    });
  }

  function csikRajz(e, d, lista, px) {
    const hossz = d.end - d.start;
    const cel = csikCelpontok(lista.map((c) => ({ start: c.start - d.start, end: c.end - d.start })), hossz, px);
    // a meglévő gombokat használjuk újra: koppintás után a billentyűzet-fókusz a csíkon marad
    while (e.csikok.length > cel.length) e.csikok.pop().remove();
    while (e.csikok.length < cel.length) {
      const g = uj('button', 'ids-vag', e.doboz);
      g.setAttribute('type', 'button');
      uj('i', '', g);
      g.addEventListener('click', (ev) => {
        if (ev.detail > 0 && mellette(e, g, ev.clientX)) return;   // a kinyúló célterület: a kattintás a sávé (kijelöl és odaugrik)
        ev.stopPropagation();
        if (elnyel(ev)) return;
        if (elobbKijelol(e.k)) cb.kijelol(e.k); else cb.vagasValt(e.k, g.vagas);
      });
      e.csikok.push(g);
    }
    cel.forEach(({ i, x0, x1 }) => {
      const c = lista[i], g = e.csikok[i], megtartva = d.visszavont.includes(c.i);
      const r0 = idoX(c.start - d.start, hossz, px), r1 = idoX(c.end - d.start, hossz, px);
      g.vagas = c.i;
      // a gomb közepe mindig vált: a szélre szorult csíknál is, mert a képernyőolvasó koppintása oda érkezik
      g.kopp = [Math.min(r0, (x0 + x1 - CSIK_KOPP_PX) / 2), Math.max(r1, (x0 + x1 + CSIK_KOPP_PX) / 2)];
      g.style.left = x0 + 'px';
      g.style.width = (x1 - x0) + 'px';
      g.firstElementChild.style.left = (r0 - x0) + 'px';
      g.firstElementChild.style.width = (r1 - r0) + 'px';
      g.toggleAttribute('data-megtartva', megtartva);
      const [t0, t1] = [c.start, c.end].map((t) => tengelyre(e.k, t, a.darabok));
      const felirata = szoveg[(megtartva ? 'megtartva' : 'kivagva') + (elobbKijelol(e.k) ? 'Kijelol' : '')].replace('{a}', mmss(t0)).replace('{b}', mmss(Math.ceil(t1)));
      g.setAttribute('aria-label', felirata);
      g.setAttribute('title', felirata);
    });
  }

  // ── 🎵 zene ───────────────────────────────────────────────────────────────────
  /** Hol szól a zene: szakaszonként a hangerő alakja (a szélein elhalkul); ismétlésnél a határt vékony rés jelzi. */
  function zeneRajz() {
    const sz = ossz > 0 && a.zene ? a.zene : [];
    doboz.toggleAttribute('data-zene', sz.length > 0);
    zene.hidden = cimke[2].hidden = !sz.length;
    zene.replaceChildren();
    if (!sz.length) return;
    const x = (t) => (t / ossz * 1000).toFixed(2);
    uj('div', '', zene).innerHTML = '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true" focusable="false">'
      + sz.map((s) => '<path d="M' + x(s.a) + ' 100L' + s.pontok.map((p) => x(p.t) + ' ' + (100 - 100 * p.ero).toFixed(1)).join('L') + 'L' + x(s.b) + ' 100Z"/>').join('') + '</svg>';
    zene.firstElementChild.style.height = '100%';
    sz.slice(1).forEach((s, i) => { uj('div', 'ids-zhatar', zene).style.left = szazalek((s.a + sz[i].b) / 2); });
  }

  // ── Hang, vonalzó, Felirat ───────────────────────────────────────────────────────
  /** Darabonként a hullámforma szelete (ugyanaz a rajz, más kivágással), rajta a kivágott részek halványan. */
  function hangRajz() {
    hang.replaceChildren();
    if (!(ossz > 0)) return;
    if (rajzolt.hullam !== a.hullam) rajzolt.ut = hullamUt(a.hullam);
    const oszlop = Math.max(1, a.hullam.length - 1) / a.hosszS;
    a.darabok.forEach((d, k) => {
      if (rajzolt.ut) {
        const e = uj('div', 'ids-hang', hang);
        e.style.left = szazalek(tengelyre(k, d.start, a.darabok));
        e.style.width = szazalek(d.end - d.start);
        e.innerHTML = '<svg viewBox="' + d.start * oszlop + ' 0 ' + (d.end - d.start) * oszlop + ' 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="' + rajzolt.ut + '"/></svg>';
      }
      vagasok[k].filter((c) => !d.visszavont.includes(c.i)).forEach((c) => {
        const e = uj('div', 'ids-arny', hang);
        e.style.left = szazalek(tengelyre(k, c.start, a.darabok));
        e.style.width = szazalek(c.end - c.start);
      });
    });
  }

  function vonalzoRajz() {
    vonalzo.replaceChildren();
    if (!(ossz > 0)) return;
    const l = vonalzoLepes(ossz * Math.min(1, keret() / szel || 1));
    for (let t = 0; t < ossz * 0.96; t += l) {
      const e = uj('small', '', vonalzo);
      e.textContent = mmss(t);
      e.style.left = szazalek(t);
    }
  }

  function szavakRajz() {
    felirat.replaceChildren();
    buborek = [];
    sarga = undefined;
    if (!a.szavak.length) {
      uj('span', 'ids-nincs', felirat).textContent = ossz > 0 ? szoveg.ures : '';
      return;
    }
    // a szavak egy percnyi videónál pár képpont szélesek → nem külön gombok: a SOR koppintható, a legközelebbi szó nyílik
    // (a billentyűzetes út a Felirat panel mondatlistája)
    buborek = buborekok().map((b) => {
      const e = uj('span', b.sor ? 'ids-szo ids-szo--sor' : 'ids-szo', felirat);
      e.textContent = b.w;
      e.style.left = szazalek(b.t0);
      e.style.width = szazalek(b.t1 - b.t0);
      return { t0: b.t0, t1: b.t1, e };
    });
  }

  /** Szavanként, ha (szinte) mind kifér a dobozába; különben mondatonként, mint a kész feliratban. Mondat nem nyúlik át másik darabba. */
  function buborekok() {
    const szavak = szavakDarabonkent().map((x) => ({ k: x.k, w: x.sz.w, start: x.t0, end: x.t1 })), px = (t) => t / ossz * szel;
    const elfer = szavak.filter((x) => px(x.end - x.start) >= x.w.length * BETU_PX + SZO_SZEL_PX).length;
    if (elfer >= szavak.length * SZAVANKENT) return szavak.map((x) => ({ w: x.w, t0: x.start, t1: x.end }));
    return a.darabok.flatMap((_, k) => sorokba(szavak.filter((x) => x.k === k)).reduce((ki, r) => {
      const w = r.szavak.map((x) => x.w).join(' '), elozo = ki[ki.length - 1];
      if (elozo && r.start - elozo.t1 < SOR_HEZAG_S && Math.min(px(r.end - r.start), px(elozo.t1 - elozo.t0)) < MIN_SOR_PX) { elozo.w += ' ' + w; elozo.t1 = r.end; } else ki.push({ sor: true, w, t0: r.start, t1: r.end });
      return ki;
    }, []));
  }

  function sargit(t) {
    const uj = buborek.findLast ? buborek.findLast((b) => t >= b.t0 && t < b.t1) : buborek.filter((b) => t >= b.t0 && t < b.t1).pop();
    if (uj === sarga) return;
    if (sarga) sarga.e.removeAttribute('data-most');
    if (uj) uj.e.setAttribute('data-most', '');
    sarga = uj;
  }

  /** A szavak a tengelyen: abban a darabban, amelyikbe a közepük esik (mint a kész feliratban, szavakListan); a másolatban újra. */
  function szavakDarabonkent() {
    return a.darabok.flatMap((d, k) => a.szavak.filter((sz) => {
      const kozep = (sz.start + sz.end) / 2;
      return kozep >= d.start && (kozep < d.end || d.end >= a.hosszS);
    }).map((sz) => ({ sz, k, t0: tengelyre(k, sz.start, a.darabok), t1: tengelyre(k, sz.end, a.darabok) })));
  }

  // ── a lejátszófej ───────────────────────────────────────────────────────────────
  function fej(k, forras) {
    if (a.darabok[k]) fejRajz(tengelyre(k, forras, a.darabok));
  }

  function fejRajz(t) {
    most = t;
    fejE.style.left = szazalek(t);
    fejE.setAttribute('aria-valuenow', String(Math.round(t)));
    fejE.setAttribute('aria-valuetext', mmss(t));
    sargit(t);
    const x = idoX(t, ossz, szel);
    if (fejX !== null && !kezi && Math.abs(x - fejX) > 0.5) idegorget(x, x);
    fejX = x;
  }

  function gorget(x) {
    gorgo.scrollLeft = x;
    sajatBal = gorgo.scrollLeft;   // a böngésző a végeknél levágja, és kerekíthet
  }

  /** Aki kézzel elgörgetett (lejátszás közben is), azt nem rántjuk vissza a fejhez, amíg görget, és utána még egy kicsit. */
  function kovessen() {
    clearTimeout(kezi);
    kezi = 0;
  }
  gorgo.addEventListener('scroll', () => {
    if (Math.abs(gorgo.scrollLeft - sajatBal) <= 1) return;   // a saját görgetésünk visszhangja
    sajatBal = gorgo.scrollLeft;
    kovessen();
    kezi = setTimeout(kovessen, KEZI_MS);
  });

  /** Nagyított csíknál a [x0, x1] rész (px) az ablakba; húzás közben nem nyúl a görgetéshez. */
  function idegorget(x0, x1) {
    if (!doboz.hasAttribute('data-gorog') || (huzas && huzas.mod)) return;
    const ablak = keret(), bal = gorgo.scrollLeft;
    if (x0 < bal || x1 > bal + ablak) gorget(Math.max(0, x0 - ablak * 0.15));
  }

  function lattat(k, fokusz) {
    const e = a.darabok[k] && elemek.get(a.darabok[k].id);
    if (!e) return;
    kovessen();
    if (fokusz) e.doboz.focus({ preventScroll: true });
    const x0 = idoX(tengelyre(k, a.darabok[k].start, a.darabok), ossz, szel);
    idegorget(x0, x0 + Math.min(MIN_DARAB_PX, idoX(a.darabok[k].end - a.darabok[k].start, ossz, szel)));
  }

  /** Más darabok, vagy más sorrendben / hosszal? (A lista-objektum egyetlen darabnál minden frissítéskor új.) */
  const masSor = (x, y) => x.length !== y.length || x.some((d, i) => d.id !== y[i].id || d.start !== y[i].start || d.end !== y[i].end);

  /** Ugyanaz az egyetlen darab, csak a hossza pontosabb (az elemzés vége): a fej húzása mehet tovább. Új fájlnál előbb 0 a hossz. */
  const csakPontosabb = (x) => x.length === 1 && a.darabok.length === 1 && x[0].id === a.darabok[0].id && ossz > 0 && tengelyHossz(x) > 0;

  function frissit(adat) {
    const mas = masSor(adat.darabok, a.darabok) && !csakPontosabb(adat.darabok);
    if (huzas && (mas || (huzas.darab && !adat.huzhato))) huzasVege(false);   // más lett az ujj alatt
    a = adat;
    ossz = tengelyHossz(a.darabok);
    if (!(ossz > 0) && nagy > 1) nagyAllit(1);   // új fájl: újra az egész videó látszik
    vagasok = a.darabok.map((d) => darabVagasok(d, a.cs));
    doboz.toggleAttribute('data-mobil', a.mobil);
    doboz.toggleAttribute('data-ures', !(ossz > 0));
    doboz.toggleAttribute('data-huzhato', a.huzhato && a.darabok.length > 1);
    fejE.setAttribute('aria-valuemax', String(Math.round(ossz)));
    fejX = null;             // a darabok változása nem viszi el a csíkot a látogató elől…
    rajz();
    fejRajz(Math.min(most, ossz));
  }

  function rajz() {
    const ujSzel = nagyitva(a.darabok), nyulik = ujSzel > keret();
    const masSzel = ujSzel !== szel;
    if (nyulik && masSzel) fejX = -1;   // …csak ha a nagyítás is változott: akkor a fejhez áll
    szel = ujSzel;
    doboz.toggleAttribute('data-gorog', nyulik);
    ter.style.width = nyulik ? szel + 'px' : '';
    if (masSzel) { kovessen(); sajatBal = gorgo.scrollLeft; }   // a rövidebb csíkon a böngésző maga is odébb görget
    cimkek.style.paddingBottom = nyulik ? (gorgo.offsetHeight - gorgo.clientHeight || 0) + 'px' : '';   // a görgetősáv helye
    darabRajz();
    zeneRajz();
    const valtozott = (...k) => k.some((x) => rajzolt[x] !== a[x]);
    if (rajzolt.szel !== szel || valtozott('darabok')) vonalzoRajz();
    if (valtozott('darabok', 'hullam', 'hosszS', 'cs')) hangRajz();
    if (rajzolt.szel !== szel || valtozott('darabok', 'szavak', 'hosszS')) szavakRajz();
    Object.assign(rajzolt, { darabok: a.darabok, hullam: a.hullam, szavak: a.szavak, hosszS: a.hosszS, cs: a.cs, szel });
  }

  // ── húzás és koppintás: bárhol megfogható (a csíkokon is); ami húzás volt, az nem koppintás ──
  // huzas: { id, x, x0, darab, ujj, mod: '' (még nem dőlt el) | 'teker' | 'mozgat', idozito, helyek, hova }
  let huzas = null, huzasVolt = false;
  const elnyel = (e) => huzasVolt && e.detail > 0;   // a húzást követő egér-kattintás (a billentyűs kattintás detail-je 0)
  const ido = (clientX) => { const d = ter.getBoundingClientRect(); return xIdo(clientX - d.left, ossz, d.width); };
  const ugras = (t, ...nyil) => { const h = tengelyBol(t, a.darabok); kovessen(); cb.ugras(h.k, h.forras, ...nyil); };
  const darabja = (elem) => { const d = elem.closest('.ids-darab'); return d && [...elemek.values()].find((e) => e.doboz === d); };

  ter.addEventListener('pointerdown', (e) => {
    if (e.isPrimary === false) return;   // második ujj
    huzasVege(false);
    huzasVolt = false;
    if (!(ossz > 0) || e.button) return;
    const ujj = e.pointerType === 'touch';
    huzas = { id: e.pointerId, x: e.clientX, x0: e.clientX, darab: a.huzhato && a.darabok.length > 1 ? darabja(e.target) : null, ujj, mod: '', idozito: 0 };
    if (huzas.darab && ujj) huzas.idozito = setTimeout(mozgatKezd, TARTAS_MS);
  });
  ter.addEventListener('pointermove', (e) => {
    if (!huzas || e.pointerId !== huzas.id) return;   // másik ujj
    if (e.buttons === 0) { huzasVege(false); return; }   // a sávon kívül engedték el: oda a pointerup nem jön meg
    huzas.x = e.clientX;
    if (huzas.mod === 'mozgat') { mozgatRajz(); return; }
    if (!huzas.mod) {
      if (Math.abs(e.clientX - huzas.x0) < HUZAS_PX) return;
      huzasVolt = true;
      if (huzas.darab && !huzas.ujj) { mozgatKezd(); return; }
      if (huzas.ujj && doboz.hasAttribute('data-gorog')) { huzasVege(false); return; }   // ez a csík görgetése: a böngészőé
      clearTimeout(huzas.idozito);
      huzas.mod = 'teker';
      ter.setPointerCapture(e.pointerId);
    }
    ugras(ido(e.clientX));
  });
  const enyem = (e) => huzas && e.pointerId === huzas.id;
  ter.addEventListener('pointerup', (e) => { if (enyem(e)) huzasVege(true); });
  ter.addEventListener('pointercancel', (e) => { if (enyem(e)) huzasVege(false); });
  // amíg egy darab az ujjon van, se a csík, se a lap ne görögjön (csak nem passzív figyelőből állítható meg)
  ter.addEventListener('touchmove', (e) => { if (huzas && huzas.mod === 'mozgat' && e.cancelable) e.preventDefault(); }, { passive: false });
  ter.addEventListener('contextmenu', (e) => { if (huzas && huzas.ujj) e.preventDefault(); });   // Androidon a hosszú nyomás menüje

  function mozgatKezd() {
    const h = huzas, d = ter.getBoundingClientRect();
    huzasVolt = true;
    let x = 0;
    h.helyek = a.darabok.map((r) => { const w = (r.end - r.start) / ossz * d.width; x += w; return { x: x - w, w }; });
    Object.assign(h, { mod: 'mozgat', fogas: h.x0 - d.left, hova: h.darab.k });
    ter.setPointerCapture(h.id);
    doboz.setAttribute('data-mozog', '');
    h.darab.doboz.setAttribute('data-fogva', '');
    mozgatRajz();
    if (doboz.hasAttribute('data-gorog')) requestAnimationFrame((most) => szelenGorget(h, most));
  }

  /** A húzott darab az egérrel / ujjal megy, a többi helyet ad neki; a beszúrásjelző az új helye elején áll. */
  function mozgatRajz() {
    const h = huzas, d = ter.getBoundingClientRect(), honnan = h.darab.k, sajat = h.helyek[honnan];
    const p = Math.max(0, Math.min(d.width, h.x - d.left));
    const dx = Math.max(-sajat.x, Math.min(d.width - sajat.x - sajat.w, p - h.fogas));   // a csíkról nem lóg le
    // a mutató számít, nem a darab közepe: így a szélén megfogott hosszú darab is eljut a csík végéig
    h.hova = h.helyek.filter((r, i) => i !== honnan && r.x + r.w / 2 < p).length;
    a.darabok.forEach((r, i) => {
      const tol = i === honnan ? dx : i > honnan && i <= h.hova ? -sajat.w : i < honnan && i >= h.hova ? sajat.w : 0;
      elemek.get(r.id).doboz.style.transform = tol ? 'translateX(' + tol + 'px)' : '';
    });
    beszur.hidden = h.hova === honnan;
    beszur.style.left = h.helyek.filter((_, i) => i !== honnan).slice(0, h.hova).reduce((s, r) => s + r.w, 0) + 'px';
  }

  function szelenGorget(h, most) {
    if (huzas !== h) return;
    const kocka = Math.min(3, (most - h.kocka) / (1000 / 60)) || 1;   // 120 Hz-es kijelzőn is ugyanaz a tempó
    h.kocka = most;
    const d = gorgo.getBoundingClientRect(), bal = h.x - d.left, jobb = d.right - h.x;
    const v = bal < SZEL_PX ? bal - SZEL_PX : jobb < SZEL_PX ? SZEL_PX - jobb : 0;
    if (v) {
      const max = Math.max(GORGET_PX, szel / VEGIG_KOCKA);
      gorget(gorgo.scrollLeft + Math.max(-1, Math.min(1, v / (3 * GORGET_PX))) * max * kocka);
      mozgatRajz();
    }
    requestAnimationFrame((t) => szelenGorget(h, t));
  }

  /** `ejt`: a gombot / ujjat felengedték → az új sorrend EGY szólás. Megszakítva minden visszaáll. */
  function huzasVege(ejt) {
    const h = huzas;
    huzas = null;
    if (!h) return;
    clearTimeout(h.idozito);
    if (h.mod !== 'mozgat') return;
    doboz.removeAttribute('data-mozog');
    h.darab.doboz.removeAttribute('data-fogva');
    elemek.forEach((e) => { e.doboz.style.transform = ''; });
    beszur.hidden = true;
    if (!ejt) return;
    if (h.hova !== h.darab.k) cb.mozgat(h.darab.k, h.hova); else cb.kijelol(h.darab.k);
  }

  felirat.addEventListener('click', (e) => {
    const szavak = szavakDarabonkent();
    if (!szavak.length) return;
    e.stopPropagation();
    if (elnyel(e)) return;
    const t = ido(e.clientX);
    const tav = (x) => Math.max(x.t0 - t, t - x.t1, 0);
    cb.szoKattint(szavak.reduce((m, x) => (tav(x) < tav(m) ? x : m)).sz.id);
  });
  ter.addEventListener('click', (e) => {
    if (!(ossz > 0) || elnyel(e)) return;
    const d = darabja(e.target);
    if (d) cb.kijelol(d.k);
    ugras(ido(e.clientX));
  });
  fejE.addEventListener('keydown', (e) => {
    const cel = { ArrowLeft: most - LEPES_S, ArrowDown: most - LEPES_S, ArrowRight: most + LEPES_S, ArrowUp: most + LEPES_S,
      PageDown: most - NAGY_LEPES_S, PageUp: most + NAGY_LEPES_S, Home: 0, End: ossz }[e.key];
    if (cel === undefined) return;
    e.preventDefault();
    ugras(Math.max(0, Math.min(ossz, cel)), true);
  });
  // a csíkok célterülete képpontban számolódik → átméretezéskor (és amikor a rejtett sáv megjelenik) újra kell rajzolni
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => {
      if (huzas && huzas.mod === 'mozgat') return;
      if (nagyitva(a.darabok) !== szel) cb.meretezve(); else rajz();
    }).observe(gorgo);
  }

  // ── nagyítás ───────────────────────────────────────────────────────────────────
  function nagyAllit(z) {
    nagy = Math.max(1, Math.min(NAGY_MAX, z));
    if (!nagyito) return;
    nagyito.csuszka.value = String(Math.round(Math.log(nagy) / Math.log(NAGY_MAX) * 100));
    nagyito.csuszka.setAttribute('aria-valuetext', Math.round(nagy * 100) + '%');
    nagyito.ki.disabled = nagy <= 1;
    nagyito.be.disabled = nagy >= NAGY_MAX;
  }
  /** A piros vonal a nagyítás közben ott marad a képernyőn, ahol volt (ha kilógott az ablakból: középre kerül). */
  function nagyit(z) {
    if (!(ossz > 0)) return;
    huzasVege(false);
    const ablak = keret(), volt = idoX(most, ossz, szel) - gorgo.scrollLeft;
    nagyAllit(z);
    cb.meretezve();
    kovessen();
    gorget(Math.max(0, idoX(most, ossz, szel) - (volt >= 0 && volt <= ablak ? volt : ablak / 2)));
  }
  if (nagyito) {
    nagyAllit(1);
    nagyito.be.addEventListener('click', () => nagyit(nagy * NAGY_LEPES));
    nagyito.ki.addEventListener('click', () => nagyit(nagy / NAGY_LEPES));
    nagyito.csuszka.addEventListener('input', () => nagyit(NAGY_MAX ** (Number(nagyito.csuszka.value) / 100)));
  }

  return { frissit, fej, lattat, szel: nagyitva };
}
