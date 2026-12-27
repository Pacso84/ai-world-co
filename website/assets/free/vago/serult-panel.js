// ⚠️ Szerkesztőablak — a sérült (olvashatatlan) részek: hol vannak, és egy gombbal kivághatók (2026-12-27).
// MIÉRT VAN: sérült fájlból elkészült a videó, de a látogató csak annyit tudott meg, hogy „egy része sérült”. A user: „nem túl profi,
// gyenge szerkesztőért nem fizet senki” → az idősávon látszik a helye, az állapotsor kiírja az idejét, és egy lépésben kivágható.
//
// A részek a FÁJLHOZ tartoznak (forrásidő): a hangét az elemzés, a képét a készítés találja meg (olvaso.js). Csak az látszik belőlük, ami a
// mostani videóba bele is kerül: kivágás után magától eltűnik a jelzés, ↶ után magától visszajön.
import { darabLista, serultListan, tengelyre } from './szerkeszto-idovonal.js';
import { mmss, serultIdo } from './idosav.js';

const LISTA_MAX = 3;   // az állapotsorban ennyi időpont, a többi csak darabszám

/**
 * @param {{gomb: HTMLElement}} el
 * @param {object} S   a lap szövegei
 * @param {object} st  a szerkesztő élő állapota (csak olvassa)
 * @param {{kivag(reszek:{start:number,end:number}[], proba?:boolean):boolean, valtozott():void}} cb   kivag: darabok.js serultKi; valtozott: új részt találtunk
 */
export function serultPanelLetrehoz(el, S, st, cb) {
  const T = S.szerk.serult, felirat = el.gomb.querySelector('span');
  let talalt = [], friss = [];   // a készítések és a most futó készítés találatai (a hangéi az elemzésből: st.hangSerult)

  const mind = () => [...(st.hangSerult || []), ...talalt];
  const jelek = () => serultListan(st.lista, mind());

  function szoveg() {
    const d = darabLista(st.beall, st.hosszS), l = jelek().map((r) => serultIdo(tengelyre(r.k, r.start, d), tengelyre(r.k, r.end, d)));
    if (!l.length) return '';
    let lista = l.slice(0, LISTA_MAX).join(', ');
    if (l.length > LISTA_MAX) lista = T.meg.replace('{l}', lista).replace('{n}', String(l.length - LISTA_MAX));
    return (l.length > 1 ? T.tobb : T.egy).replace('{l}', lista);
  }

  function frissit() {
    const db = jelek().length;
    el.gomb.hidden = !db || !cb.kivag(mind(), true);   // ha az egész videó sérült, nincs mit megtartani
    felirat.textContent = db > 1 ? T.gombok : T.gomb;
  }

  el.gomb.addEventListener('click', () => cb.kivag(mind()));

  return { jelek, szoveg, frissit,
    /** Új videó; vissza: a félbeszakadt fájl jelzése ('' = ép). `v`: a fajl-ellenor.js eredménye. */
    ujFajl(v) {
      talalt = [];
      friss = [];
      return v.hianyos ? T.hianyos.replace('{a}', mmss(v.hossz)) : '';
    },
    /** A kódoló jelzése (kodolo.js `jelez`); vissza: az állapotsor szövege, ha a kész videó hang nélkül marad. hol: { tol, ig } a forrás idejében. */
    jelez(kod, mi, hol) {
      if (st.nemOlvas && mi !== 'kep') return '';   // az olvashatatlan hangról az elemzés óta szól
      if (kod !== 'serult') return S.szerk.hangJelzes.nemMentheto;
      const r = { start: hol.tol, end: hol.ig };
      friss.push(r);
      talalt.push(r);
      cb.valtozott();
      return '';
    },
    /** Elkészült: ami egy korábbi készítésnél hibás volt, de most végig olvasható, az ép (pillanatnyi hiba volt). */
    kesz() {
      const erint = (r, l) => l.some((x) => r.start < x.end && r.end > x.start);
      talalt = talalt.filter((r) => friss.includes(r) || !erint(r, st.lista) || erint(r, friss));
      friss = [];
      cb.valtozott();
    }
  };
}
