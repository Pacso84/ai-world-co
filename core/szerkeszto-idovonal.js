// ===================================================================
// ✂ SZERKESZTŐ, 2. KÖR — az idővonal-mag: darabok, lejátszási lista, tengely, szavak (2026-12-23)
// ===================================================================
//
// MIÉRT VAN: a user 12-21-én: „legyen egy vágó rész is ahol össze tudja vágni a videóját!”, 12-22-én:
// „darabolás és a darabokat saját izlése szerint össze tudja illeszteni esetleg törölni”, „lehessen
// duplázni, ha akarja”. Eddig az idővonal a megtartott szakaszok időrendi listája volt (`megtartott()`,
// core/videovago-mag.js); mostantól a DARABOK rendezett listája az egyetlen igazságforrás, és ebből
// vezetjük le, mit kell lejátszani. Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.1)
//
// Egy darab, időrendben = pontosan a régi számítás, bájtra (a teszt őrzi).
//
//   Darab   = { id, start, end, visszavont: number[] }   eredeti (forrás) idő; visszavont = a visszatett csendek indexei
//   Szakasz = { start, end, k }                          forrásidő; k = a darab indexe a listában
//
// ⚠️ KÉT HELYEN FUT UGYANAZ A FÁJL: a Node-tesztben (core/szerkeszto-idovonal.test.js) ÉS a böngészőben —
// a build `/assets/free/vago/szerkeszto-idovonal.js`-ként másolja ki (core/videovago-lib.js). Ezért semmit
// nem tölt be kívülről, és nem hivatkozik böngésző- vagy Node-objektumra. Minden függvény tiszta.
// ===================================================================

export const RAHAGYAS_S = 0.12;     // = core/videovago-mag.js (a teszt őrzi az egyezést)
export const MIN_MEGTART_S = 0.15;  // = core/videovago-mag.js

// ---------- darabok ----------
/** A beállítás darab-listája; amíg nem vágtak (`darabok` null), az egész videó egy darab. */
export function darabLista(beall, hosszS) {
  return beall.darabok || [{ id: 'd0', start: 0, end: hosszS, visszavont: beall.visszavont }];
}

/** A `k`. darab kettévágva `forrasT`-nél; az első fél megtartja az id-t, a második `ujId`-t kap.
 *  null, ha valamelyik fél MIN_MEGTART_S-nél rövidebb lenne (vagy nincs ilyen darab). */
export function darabVag(darabok, k, forrasT, ujId) {
  const d = darabok[k];
  if (!d || !(forrasT - d.start >= MIN_MEGTART_S && d.end - forrasT >= MIN_MEGTART_S)) return null;
  const elso = { ...d, end: forrasT, visszavont: d.visszavont.slice() };
  const masodik = { ...d, id: ujId, start: forrasT, visszavont: d.visszavont.slice() };
  return [...darabok.slice(0, k), elso, masodik, ...darabok.slice(k + 1)];
}

/** A `k`. darab nélkül; az utolsó darab nem törölhető (null) — a videó nem lehet üres. */
export function darabTorol(darabok, k) {
  if (!darabok[k] || darabok.length <= 1) return null;
  return darabok.filter((_, i) => i !== k);
}

/** A `k`. darab másolata közvetlenül mögé, saját visszatett-csend listával. */
export function darabDuplaz(darabok, k, ujId) {
  const ki = darabok.slice(), d = darabok[k];
  if (d) ki.splice(k + 1, 0, { ...d, id: ujId, visszavont: d.visszavont.slice() });
  return ki;
}

/** A `honnan`. darab áthelyezése; `hova` a beszúrás indexe az elvétel UTÁNI listában. */
export function darabMozgat(darabok, honnan, hova) {
  const ki = darabok.slice();
  if (ki[honnan]) ki.splice(hova, 0, ...ki.splice(honnan, 1));
  return ki;
}

/** A videó hossza pontosodott (a hang elemzése után): ami a régi végéig ért, az az újig ér; ami az új végén túlra esne, kimarad.
 *  null = nincs darab-lista (vagy nem maradt belőle semmi): a vágatlan videó. */
export function darabIgazit(darabok, regiHossz, ujHossz) {
  if (!darabok) return null;
  const ki = darabok
    .map((d) => ({ ...d, end: d.end >= regiHossz ? ujHossz : Math.min(d.end, ujHossz) }))
    .filter((d) => d.end - d.start >= MIN_MEGTART_S);
  return ki.length ? ki : null;
}

// ---------- ⚠️ sérült (olvashatatlan) részek, forrásidőben: { start, end } ----------
const OSSZEER_S = 0.05;   // ennél közelebbi két sérült rész egynek számít (a kép és a hang sérülése ritkán egyezik pontosan)

/** Időrendben, az egymásba érők összevonva. */
export function serultEgyben(reszek) {
  const ki = [];
  for (const { start, end } of reszek.filter((r) => r.end > r.start).sort((a, b) => a.start - b.start)) {
    const elozo = ki[ki.length - 1];
    if (elozo && start <= elozo.end + OSSZEER_S) elozo.end = Math.max(elozo.end, end);
    else ki.push({ start, end });
  }
  return ki;
}

/** A sérült részekből ami a `lista` szakaszaiba (vagy darabjaiba) esik: { k, start, end } sorban. `k`: a szakasz darabja, ill. a lista indexe. */
export function serultListan(lista, reszek) {
  const mind = serultEgyben(reszek), ki = [];
  lista.forEach((s, n) => mind.forEach((r) => {
    const k = s.k === undefined ? n : s.k, start = Math.max(s.start, r.start), end = Math.min(s.end, r.end), elozo = ki[ki.length - 1];
    if (end - start <= 1e-3) return;
    if (elozo && elozo.k === k && start - elozo.end <= OSSZEER_S && start >= elozo.start) elozo.end = end; else ki.push({ k, start, end });
  }));
  return ki;
}

/** A darabok a sérült részek nélkül. Az első megmaradó rész megtartja a darab id-jét, a többi `ujId()`-t kap; a MIN_MEGTART_S-nél rövidebb
 *  maradék kiesik. null, ha nincs mit kivágni, vagy semmi nem maradna. */
export function serultKivag(darabok, reszek, ujId) {
  if (!serultListan(darabok, reszek).length) return null;
  const mind = serultEgyben(reszek);
  const ki = darabok.flatMap((d) => {
    const marad = [];
    let t = d.start;
    for (const r of mind) {
      if (r.end <= t || r.start >= d.end) continue;
      marad.push([t, r.start]);
      t = r.end;
    }
    if (t === d.start) return [d];   // ép darab: változatlan (a rövid is)
    marad.push([t, d.end]);
    return marad.filter(([a, b]) => b - a >= MIN_MEGTART_S).map(([start, end], i) => ({ ...d, id: i ? ujId() : d.id, start, end, visszavont: d.visszavont.slice() }));
  });
  return ki.length ? ki : null;
}

// ---------- 🤫 csendek darabonként ----------
/** A darab tartományára vágott csendek, az eredeti indexükkel (a visszatettek is). */
export function darabCsendek(darab, cs) {
  return cs
    .map((c, i) => ({ i, start: Math.max(c.start, darab.start), end: Math.min(c.end, darab.end) }))
    .filter((c) => c.end > c.start);
}

/** A darab csendjei közül azok, amelyekből a ráhagyás után is kiesik valami — a felületen csak ezek vágások. A darab szélén nincs
 *  ráhagyás (mint a lejatszasiLista-ban), belül mindkét oldalon van: egy szélre eső, 0,1 s-os csend-maradék így nem vágás. */
export function darabVagasok(darab, cs, rahagyasS = RAHAGYAS_S) {
  return darabCsendek(darab, cs).filter((c) =>
    c.end - c.start > (c.start > darab.start ? rahagyasS : 0) + (c.end < darab.end ? rahagyasS : 0));
}

/** A `k`. darabban az `i`. csend visszatétele / újra kivágása. */
export function csendValt(darabok, k, i) {
  return darabok.map((d, n) => {
    if (n !== k) return d;
    const van = d.visszavont.includes(i);
    return { ...d, visszavont: van ? d.visszavont.filter((x) => x !== i) : [...d.visszavont, i].sort((a, b) => a - b) };
  });
}

// ---------- ▶ lejátszási lista ----------
/** Egy darab megmaradó szakaszai: a `megtartott()` algoritmusa a [start, end] tartományon, a ráhagyás a
 *  DARAB széleihez vágva (különben a szomszéd — vagy a törölt — rész hangja belógna). */
function darabSzakaszok(darab, cs, rahagyasS, minS) {
  const kivag = darabCsendek(darab, cs).filter((c) => !darab.visszavont.includes(c.i)).sort((a, b) => a.start - b.start);
  const nyers = [];
  let t = darab.start;
  for (const c of kivag) {
    if (c.start > t) nyers.push({ start: t, end: c.start });
    t = Math.max(t, c.end);
  }
  if (t < darab.end) nyers.push({ start: t, end: darab.end });
  const ki = [];
  for (const n of nyers) {
    const s = Math.max(darab.start, n.start - rahagyasS), e = Math.min(darab.end, n.end + rahagyasS);
    const elozo = ki[ki.length - 1];
    if (elozo && s <= elozo.end) elozo.end = Math.max(elozo.end, e);
    else ki.push({ start: s, end: e });
  }
  return ki.filter((n) => n.end - n.start >= minS);
}

/** Amit sorban le kell játszani / kódolni: a darabok szakaszai a darabok sorrendjében. */
export function lejatszasiLista(darabok, cs, rahagyasS = RAHAGYAS_S, minS = MIN_MEGTART_S) {
  return darabok.flatMap((d, k) => darabSzakaszok(d, cs, rahagyasS, minS).map((s) => ({ start: s.start, end: s.end, k })));
}

/** A kész videó hossza. Darabonként részösszeg, majd azok összege: így a lista hossza lebegőpontosan is
 *  pontosan a darabok hosszának összege (egy darabnál ugyanaz, mint a sima összeadás). */
export function listaHossz(lista) {
  let ossz = 0, resz = 0;
  lista.forEach((x, i) => {
    if (i && x.k !== lista[i - 1].k) { ossz += resz; resz = 0; }
    resz += x.end - x.start;
  });
  return ossz + resz;
}

/** Az `i`. szakasz kezdete a kész idővonalon. */
export function listaEltolas(lista, i) {
  return listaHossz(lista.slice(0, i));
}

/** A kész videó kockái egyenletes rácson: { t (kész idő), forras (melyik forrásidő képe) } sorban. A kódoló az időbélyegeket a
 *  képfrissítés rácsára kerekíti; a forrás kockáit egyenként betéve ezért a vágásoknál két kocka eshetne ugyanarra az időre, és a
 *  szakasz első kockája a határ elé. Itt a rács az első, és minden kocka annak a szakasznak a képe, amelyikben az ideje van.
 *  A kért forrásidő majdnem fél kockával későbbi (KOCKA_FAZIS): egy kerekítési hibás forrás-időbélyeg így nem ugraszt kockát. */
const KOCKA_FAZIS = 0.47;   // nem 0.5: a csendek 0,02 s-os rácsa 25 kép/s-nál épp fél kocka, ott a kerekítés ide-oda ugrana
export function kockaRacs(lista, fps) {
  const db = Math.max(1, Math.round(listaHossz(lista) * fps)), ki = [];
  let i = 0, eleje = 0;
  for (let n = 0; n < db; n++) {
    const t = n / fps;
    while (i < lista.length - 1 && t >= eleje + (lista[i].end - lista[i].start) - 1e-6) { eleje += lista[i].end - lista[i].start; i++; }
    const { start, end } = lista[i];
    ki.push({ t, forras: Math.max(start, Math.min(end - 1e-3, start + Math.max(0, t - eleje) + KOCKA_FAZIS / fps)) });
  }
  return ki;
}

/** A `k`. darabban a `forras` időt tartalmazó vagy az utána következő szakasz indexe; ha a darabban
 *  már nincs ilyen, -1. A szakasz vége már nem tartozik a szakaszhoz. */
export function aktivSzakasz(lista, k, forras) {
  return lista.findIndex((s) => s.k === k && forras < s.end);
}

// ---------- 📍 az idősáv tengelye: a darabok teljes hossza, a csendekkel EGYÜTT (spec 5.1 „A”) ----------
export function tengelyHossz(darabok) {
  return listaHossz(darabok);
}

/** Tengely-idő → { k: darab, forras: forrásidő }. A darabhatár a következő darab eleje; a széleken vágva. */
export function tengelyBol(t, darabok) {
  let eleje = 0, k = 0;
  for (; k < darabok.length - 1; k++) {
    const hossz = darabok[k].end - darabok[k].start;
    if (t < eleje + hossz) break;
    eleje += hossz;
  }
  const d = darabok[k];
  return { k, forras: Math.max(d.start, Math.min(d.end, d.start + (t - eleje))) };
}

/** A `k`. darab `forras` ideje → tengely-idő (a darab szélére vágva). */
export function tengelyre(k, forras, darabok) {
  const d = darabok[k];
  return tengelyHossz(darabok.slice(0, k)) + Math.max(0, Math.min(d.end, forras) - d.start);
}

// ---------- 💬 a felirat szavai a kész idővonalon ----------
/**
 * Darab-előfordulásonként: a darabé az a szó, amelyiknek a KÖZEPE a darab [start, end) tartományába esik; így a
 * darabhatáron átlógó szó csak egyszer jelenik meg, a duplázott darabé kétszer. Csak annak a darabnak nincs felső
 * határa, amelyik a VIDEÓ végéig ér (`end >= hosszS`): a felismerő ideje túlnyúlhat a videó hosszán, és az a szó sem
 * veszhet el. Ha a vég törölve van, a törölt részbe eső közepű szó nem jelenik meg. `hosszS` nélkül csak a
 * legnagyobb `end` zárt végpont.
 * A darabonkénti blokkok a lejátszás sorrendjében következnek, tehát a kimenet kész idő szerint rendezett.
 * @param mind  a javított szavak forrásidővel (szavakJavitva)
 * @param fv  { szavakAt (mag.js), javitottakPotlasa (szerkeszto-mag.js) } — kívülről, mert ez a fájl semmit nem tölt be
 * @param hosszS  a forrásvideó teljes hossza
 * @returns a szavak kész idővel, mindegyiken `elofordulas: k`
 */
export function szavakListan(mind, lista, darabok, fv, hosszS) {
  const veg = Math.max(...darabok.map((d) => d.end));
  return darabok.flatMap((d, k) => {
    const elso = lista.findIndex((s) => s.k === k);
    if (elso < 0 && lista.length) return [];   // a darab teljesen csend: nincs ideje a kész videóban
    const helyi = lista.filter((s) => s.k === k);
    const szavai = mind.filter((x) => {
      const kozep = (x.start + x.end) / 2;
      return kozep >= d.start && (kozep < d.end || (hosszS === undefined ? d.end === veg && kozep === veg : d.end >= hosszS));
    });
    const eltolas = listaEltolas(lista, Math.max(0, elso));
    return fv.javitottakPotlasa(szavai, fv.szavakAt(szavai, helyi), helyi)
      .map((x) => Object.assign({}, x, { start: x.start + eltolas, end: x.end + eltolas, elofordulas: k }));
  });
}
