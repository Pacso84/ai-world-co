// ===================================================================
// 🪟 SZERKESZTŐABLAK — a tiszta számítási mag (2026-12-17)
// ===================================================================
//
// MIÉRT VAN: a user 12-17-én: a régi vágó „bántja a szememet”, kezdőknek nem használható →
// helyette szerkesztőablak (idősáv, ↶/↷ történet, hangszín-EQ, letöltés-gomb állapot, AA kontraszt).
// Spec: docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 1)
//
// MIT CSINÁL: csak számol — nincs benne DOM, fájl- és hálózatkezelés, semmit nem tárol.
//
// ⚠️ KÉT HELYEN FUT UGYANAZ A FÁJL: a Node-tesztben (core/szerkeszto-mag.test.js) ÉS a böngészőben —
// a build `/assets/free/vago/szerkeszto-mag.js`-ként másolja ki (core/videovago-lib.js), a böngészős
// modulok `./szerkeszto-mag.js`-ként töltik be. Ezért semmit nem tölthet be kívülről, és nem
// hivatkozhat böngésző- vagy Node-objektumra (a teszt ezt szövegesen őrzi).
// ===================================================================

// ---------- ↶/↷ történet ----------
export const TORTENET_MAX = 50;

/** Új történet egyetlen (kezdő) állapotból. T = { mult, most, jovo }. */
export function tortenetUj(allapot) {
  return { mult: [], most: allapot, jovo: [] };
}

/** Új állapot a történetbe. Azonos (JSON-egyenlő) állapotnál UGYANAZT az objektumot adja vissza.
 *  A jövő törlődik; a múlt max TORTENET_MAX, a legrégebbi esik ki. A bemenetet nem módosítja. */
export function tortenetLep(t, uj) {
  if (JSON.stringify(t.most) === JSON.stringify(uj)) return t;
  const mult = t.mult.concat([t.most]);
  while (mult.length > TORTENET_MAX) mult.shift();
  return { mult, most: uj, jovo: [] };
}

export function vanVissza(t) { return t.mult.length > 0; }
export function vanElore(t) { return t.jovo.length > 0; }

/** Egy lépés vissza; ha nincs hova, ugyanazt a történetet adja (nem dob). */
export function tortenetVissza(t) {
  if (!vanVissza(t)) return t;
  return { mult: t.mult.slice(0, -1), most: t.mult[t.mult.length - 1], jovo: [t.most].concat(t.jovo) };
}

/** Minden állapot átírása `fv`-vel (a múlté és a jövőé is), új lépés NÉLKÜL; az így egymás mellé került azonos állapotok
 *  összeolvadnak, hogy ne maradjon hatástalan ↶. A bemenetet nem módosítja. */
export function tortenetAtir(t, fv) {
  const egyezik = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const mult = t.mult.map(fv), most = fv(t.most), jovo = t.jovo.map(fv);
  return {
    mult: mult.filter((x, i) => !egyezik(x, i + 1 < mult.length ? mult[i + 1] : most)),
    most,
    jovo: jovo.filter((x, i) => !egyezik(x, i ? jovo[i - 1] : most))
  };
}

/** Egy lépés előre; ha nincs hova, ugyanazt a történetet adja. */
export function tortenetElore(t) {
  if (!vanElore(t)) return t;
  return { mult: t.mult.concat([t.most]), most: t.jovo[0], jovo: t.jovo.slice(1) };
}

// ---------- 🎚️ hangszín-EQ (5 sáv) ----------
export const EQ_SAVOK = [
  { tipus: 'lowshelf', f: 120 },
  { tipus: 'peaking', f: 400, q: 1 },
  { tipus: 'peaking', f: 1200, q: 1 },
  { tipus: 'peaking', f: 3500, q: 1 },
  { tipus: 'highshelf', f: 9000 }
];
export const EQ_KESZ = { tiszta: [-4, -1, 0, 3, 2], mely: [4, 2, 0, -1, -2] };
export const EQ_MAX_DB = 12;

/** A mód dB-értékei: ki → null; tiszta/mely → kész lista; sajat → 5 szám ±EQ_MAX_DB-re vágva (NaN → 0). */
export function eqErtekek(mod, sajat) {
  if (mod === 'tiszta' || mod === 'mely') return EQ_KESZ[mod].slice();
  if (mod !== 'sajat') return null;
  const forras = Array.isArray(sajat) ? sajat : [];
  return EQ_SAVOK.map((_, i) => {
    const v = Number(forras[i]);
    if (!Number.isFinite(v)) return 0;
    return Math.max(-EQ_MAX_DB, Math.min(EQ_MAX_DB, v));
  });
}

/** A BiquadFilter-beállítások (type, frequency, gain, peaking-nél Q). null → nincs szűrő. */
export function eqParameterek(dbk) {
  if (!Array.isArray(dbk)) return [];
  return EQ_SAVOK.map((s, i) => {
    const p = { type: s.tipus, frequency: s.f, gain: Number(dbk[i]) || 0 };
    if (s.q != null) p.Q = s.q;
    return p;
  });
}

// ---------- ⏱️ idősáv-geometria ----------
const korlat = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Idő (mp) → x (0…szel); a széleken vágva. */
export function idoX(t, hosszS, szel) {
  if (!(hosszS > 0) || !(szel > 0)) return 0;
  return korlat(t / hosszS * szel, 0, szel);
}

/** x (0…szel) → idő (mp); a széleken vágva. */
export function xIdo(x, hosszS, szel) {
  if (!(hosszS > 0) || !(szel > 0)) return 0;
  return korlat(x / szel * hosszS, 0, hosszS);
}

/** A csíkok (vágatlan szakaszok) érintési célterülete: a vékony csík a közepe körül minPx-re bővül
 *  (az idővonalon belül maradva), a szomszédokat a köztük lévő rés közepén vágjuk el, így nem fednek át.
 *  Visszaadja: [{ i (az eredeti index), x0, x1 }] az eredeti sorrendben. */
export function csikCelpontok(cs, hosszS, szel, minPx = 44) {
  const lista = (cs || []).map((c, i) => {
    const r0 = idoX(c.start, hosszS, szel), r1 = idoX(c.end, hosszS, szel);
    let x0 = r0, x1 = r1;
    if (r1 - r0 < minPx) {
      if (szel <= minPx) { x0 = 0; x1 = szel; }
      else {
        const kozep = (r0 + r1) / 2;
        x0 = korlat(kozep - minPx / 2, 0, szel - minPx);
        x1 = x0 + minPx;
      }
    }
    return { i, x0, x1, r0, r1 };
  });
  const sor = lista.slice().sort((a, b) => a.r0 - b.r0 || a.i - b.i);
  for (let k = 1; k < sor.length; k++) {
    const a = sor[k - 1], b = sor[k];
    if (a.x1 > b.x0) {
      // a határ a két valódi csík közti rés közepe (nem a bővített területeké), hogy egyik se vesszen el
      const hatar = korlat((Math.min(a.r1, b.r0) + Math.max(a.r1, b.r0)) / 2, 0, szel);
      a.x1 = Math.max(a.x0, Math.min(a.x1, hatar));
      b.x0 = Math.min(b.x1, Math.max(b.x0, hatar));
    }
  }
  return lista.map(({ i, x0, x1 }) => ({ i, x0, x1 }));
}

// ---------- 〰️ hullámforma ----------
/** Oszloponként a csúcsérték (0…1). Üres pcm → csupa 0. */
export function hullam(pcm, oszlop) {
  const n = pcm ? pcm.length : 0;
  const ki = new Array(Math.max(0, oszlop | 0)).fill(0);
  if (!n) return ki;
  for (let o = 0; o < ki.length; o++) {
    const a = Math.floor(o * n / ki.length);
    const b = Math.min(n, Math.max(a + 1, Math.floor((o + 1) * n / ki.length)));
    let m = 0;
    for (let k = a; k < b; k++) { const v = Math.abs(pcm[k]); if (v > m) m = v; }
    ki[o] = Math.min(1, m);
  }
  return ki;
}

// ---------- 💬 a felirat javítása (Task 7) ----------
/**
 * Egy feliratsor átírása: a régi szavak ideje az új szavakra osztva. A javítás ELŐTTI, változatlan szavak a helyükön maradnak;
 * a többi új szó arányosan oszlik el a többi régi szón: több szónál egy régi szó idején többen osztoznak (egyenlően), kevesebbnél
 * egy új szó több régi szó idejét kapja, és a kimaradó régi szó '' lesz. Üres szöveg → minden szó ''.
 * @param {{id:number, w:string, start:number, end:number}[]} sorSzavak
 * @param {string} ujSzoveg
 * @returns {{id:number, w:string, start:number, end:number}[]}  id = annak a régi szónak az id-je, amelyiknek a helyére került
 */
export function sorSzerkesztes(sorSzavak, ujSzoveg) {
  const uj = String(ujSzoveg).split(/\s+/).filter(Boolean);
  const kimarad = (sz) => ({ id: sz.id, w: '', start: sz.start, end: sz.end });
  if (!uj.length) return sorSzavak.map(kimarad);
  let elso = 0;
  while (elso < Math.min(uj.length, sorSzavak.length) - 1 && uj[elso] === sorSzavak[elso].w) elso++;
  const n = sorSzavak.length - elso, m = uj.length - elso;
  const regi = (j) => elso + Math.min(n - 1, Math.round(j * n / m));   // a j. új szó helye a régiek közt
  const csoport = new Map();   // régi szó indexe → az új szavak, amik a helyére kerülnek
  for (let j = 0; j < m; j++) csoport.set(regi(j), (csoport.get(regi(j)) || []).concat(uj[elso + j]));
  const ki = [];
  sorSzavak.forEach((sz, i) => {
    if (i < elso) { ki.push({ id: sz.id, w: sz.w, start: sz.start, end: sz.end }); return; }
    const szavak = csoport.get(i);
    if (!szavak) { ki.push(kimarad(sz)); return; }
    let veg = i;               // a kimaradó szomszédok ideje is ezeké
    while (veg + 1 < sorSzavak.length && !csoport.has(veg + 1)) veg++;
    const lepes = (sorSzavak[veg].end - sz.start) / szavak.length;
    szavak.forEach((w, k) => ki.push({ id: sz.id, w, start: sz.start + k * lepes, end: k === szavak.length - 1 ? sorSzavak[veg].end : sz.start + (k + 1) * lepes }));
  });
  return ki;
}

/** A felismert szavak a látogató javításaival: javitas = { [id]: [{ w, start, end }] } ([] = a szó kimarad). Minden szó egyedi
 *  `kulcs`-ot kap („id.sorszám”), mert egy régi szó helyén több új is állhat; `javitott` = a látogató mentette. A bemenetet nem módosítja. */
export function szavakJavitva(szavak, javitas) {
  return szavak.flatMap((sz) => {
    const jav = javitas && javitas[sz.id];
    return (jav || [sz]).map((x, i) => Object.assign({}, sz, x, { kulcs: sz.id + '.' + i }, jav ? { javitott: true } : {}));
  });
}

const POTOLT_SZO_S = 0.4;       // a visszatett szó ideje, ha van hely
const POTOLT_SZO_MIN_S = 0.15;  // ennél rövidebb hely már nem olvasható: inkább a szomszéddal osztozik

/**
 * 🐛 12-20: a szavakAt a teljesen kivágott szót eldobja. Egy felismert szónál ez helyes, a látogató által BEÍRT szó viszont nem
 * tűnhet el attól, hogy az ideje egy (akár később bekapcsolt) kivágásba esik → visszakerül a sorrendi helyére, a vágás pontjához.
 * @param mind a javított szavak eredeti idővel (szavakJavitva)  @param vagott ugyanezek a vágott idővonalon (szavakAt)
 * @returns a vágott idővonal szavai a kiesett javított szavakkal együtt; ha nincs mit pótolni, maga a `vagott`
 */
export function javitottakPotlasa(mind, vagott, megt) {
  const megvan = new Map(vagott.map((x) => [x.kulcs, x]));
  if (!mind.some((x) => x.javitott && !megvan.has(x.kulcs))) return vagott;
  const teljes = megt.reduce((s, d) => s + d.end - d.start, 0);
  const vagasPont = (t) => megt.reduce((s, d) => s + Math.max(0, Math.min(t, d.end) - d.start), 0);
  const ki = [];
  let varo = [];
  const oszt = (szavak, a, b) => szavak.map((x, i) => Object.assign({}, x, { start: a + (b - a) * i / szavak.length, end: a + (b - a) * (i + 1) / szavak.length }));
  /** A várakozó kiesett szavak az utolsó kész szó és a `kov` közé; a `kov`-ot adja vissza (osztozásnál rövidebbet). */
  const betesz = (kov) => {
    if (!varo.length) return kov;
    const elozo = ki[ki.length - 1];
    const a = elozo ? elozo.end : 0, b = kov ? kov.start : teljes, hely = b - a, n = varo.length;
    if (hely / n >= POTOLT_SZO_MIN_S) {
      const h = n * Math.min(POTOLT_SZO_S, hely / n);
      const kezd = Math.max(a, Math.min(b - h, vagasPont(varo[0].start) - h / 2));
      ki.push(...oszt(varo, kezd, kezd + h));
    } else if (elozo && (!kov || elozo.end - elozo.start >= kov.end - kov.start)) {
      ki.push(...oszt([ki.pop(), ...varo], elozo.start, b));
    } else if (kov) {
      const uj = oszt([...varo, kov], a, kov.end);
      kov = uj.pop();
      ki.push(...uj);
    } else ki.push(...oszt(varo, a, b));
    varo = [];
    return kov;
  };
  for (const x of mind) {
    if (megvan.has(x.kulcs)) ki.push(betesz(megvan.get(x.kulcs)));
    else if (x.javitott) varo.push(x);
  }
  betesz(null);
  return ki;
}

// ---------- ⬇ letöltés-gomb állapota ----------
/** A gomb állapota: futó felismerés/zajszűrés → 'var' (a futó %-a); különben fut a render → 'keszul';
 *  különben ha kész → 'kesz'; különben 'keszul' 0%. */
export function letoltesGomb({ felismeres, zaj, render, kesz }) {
  if (felismeres != null) return { kulcs: 'var', szazalek: felismeres };
  if (zaj != null) return { kulcs: 'var', szazalek: zaj };
  if (render != null) return { kulcs: 'keszul', szazalek: render };
  if (kesz) return { kulcs: 'kesz', szazalek: null };
  return { kulcs: 'keszul', szazalek: 0 };
}

// ---------- 🎨 kontraszt (WCAG 2.1) ----------
function fenyesseg(szin) {
  let h = String(szin).trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const rgb = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}

/** A két #rrggbb szín kontrasztaránya (1…21), kerekítés nélkül. */
export function kontraszt(a, b) {
  const la = fenyesseg(a), lb = fenyesseg(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

// ---------- 🎵 zene (2. kör, 2026-12-24; spec 5.2 és 6.3) ----------
// Két idő: a KÉSZ videóé (`cel`) és a dalé (`forras`). Az élő keverés és a letöltés is ezekből számol (zene.js).
export const ZENE_HALK_S = 1;   // felerősödés, elhalkulás és az ismétlés áttűnése (mp)

const hosszSzam = (x) => (Number.isFinite(Number(x)) ? Math.max(0, Number(x)) : 0);   // szövegből is szám; nem véges vagy negatív → 0

/** A dal kiválasztott része: a kezdőponttól a videó hosszáig, de legfeljebb a dal végéig. A kezdőpont SOHA nem tolódik el magától. */
export function zeneAblak(dalHossz, videoHossz, kezdS) {
  const kezd = hosszSzam(kezdS);
  const veg = Math.max(kezd, Math.min(hosszSzam(dalHossz), kezd + hosszSzam(videoHossz)));
  return { kezd, veg, hossz: veg - kezd };
}

/** Felajánlható-e az ismétlés: a dal a kezdőponttól nem ér a videó végéig. 1 mp-nél rövidebb maradékot nem ismétlünk (az csak kerepelne). */
export function zeneIsmetelheto(dalHossz, videoHossz, kezdS) {
  const marad = hosszSzam(dalHossz) - hosszSzam(kezdS);
  return marad >= ZENE_HALK_S && marad < hosszSzam(videoHossz);
}

/** Mikor melyik része szól a dalnak: [{ cel (kész idő), forras (a dal ideje), hossz }]. Ismétlésnél a szomszédok ZENE_HALK_S-nyit (rövid
 *  dalnál a felét) átfednek, és annyi szakasz van, amennyi a videó végéig kell. */
export function zeneSzakaszok(dalHossz, videoHossz, kezdS, ismetles) {
  const { kezd, hossz } = zeneAblak(dalHossz, videoHossz, kezdS);
  if (!(hossz > 0)) return [];
  if (!ismetles || !zeneIsmetelheto(dalHossz, videoHossz, kezdS)) return [{ cel: 0, forras: kezd, hossz }];
  const lepes = hossz - Math.min(ZENE_HALK_S, hossz / 2), video = hosszSzam(videoHossz), ki = [];
  for (let i = 0; ; i++) {
    const cel = i * lepes;
    ki.push({ cel, forras: kezd, hossz: Math.min(hossz, video - cel) });
    if (cel + hossz >= video - 1e-6) return ki;
  }
}

/** Az `i`. szakasz hangereje töréspontokként: [{ t (kész idő), ero (0…1) }], köztük egyenes. A szomszéddal közös részen a két szakasz
 *  egymást egészíti ki 1-re; ha a szakaszban nincs hely a teljes fel- és lefutásra, a kettő metszéspontja a csúcs. */
export function zeneBurkolo(szakaszok, i) {
  const sz = szakaszok[i], elozo = szakaszok[i - 1], kov = szakaszok[i + 1], alap = Math.min(ZENE_HALK_S, sz.hossz / 2);
  const veg = sz.cel + sz.hossz;
  const fel = elozo ? elozo.cel + elozo.hossz - sz.cel : alap, le = kov ? veg - kov.cel : alap;
  const eleje = { t: sz.cel, ero: 0 }, vege = { t: veg, ero: 0 };
  if (fel + le > sz.hossz) { const x = fel * sz.hossz / (fel + le); return [eleje, { t: sz.cel + x, ero: x / fel }, vege]; }
  return [eleje, { t: sz.cel + fel, ero: 1 }, { t: veg - le, ero: 1 }, vege];
}

/** A zene hangereje (0…1) a kész videó `t` idejében; a szakaszhatáron az erősebben szóló szakaszé. */
export function zeneErosites(t, szakaszok) {
  return szakaszok.reduce((ki, _, i) => {
    const p = zeneBurkolo(szakaszok, i), k = p.findIndex((x) => t <= x.t);
    if (k < 1) return ki;
    const a = p[k - 1], b = p[k];
    return Math.max(ki, b.t > a.t ? a.ero + (b.ero - a.ero) * (t - a.t) / (b.t - a.t) : b.ero);
  }, 0);
}

/** A két csúszka (0–100) szorzója. „Csak a zene” alatt, vagy ha a videónak nincs hangja, a videóé 0. */
export function keveresGain({ videoHangero, zeneHangero, csakZene, vanVideoHang }) {
  const arany = (x) => korlat(Number(x) || 0, 0, 100) / 100;
  return { video: csakZene || !vanVideoHang ? 0 : arany(videoHangero), zene: arany(zeneHangero) };
}

/** A szakaszok mintákban, `sr` mintavételen. A szakasz vége is a kész időből kerekítve (mint a kódoló hangszálánál), így nem gyűlik a hiba. */
export function zeneMintak(szakaszok, sr) {
  return szakaszok.map((s) => {
    const celMinta = Math.round(s.cel * sr);
    return { celMinta, forrasMinta: Math.round(s.forras * sr), n: Math.round((s.cel + s.hossz) * sr) - celMinta };
  });
}

// ---------- 🌗 képjavítás (2. kör, 2026-12-24) ----------
// A csúszkák: fényerő, kontraszt, színek −100…+100, élesség 0…100; 0 = változatlan. A képet a kepjavito.js számolja.
/** Nincs mit javítani: mind a négy érték 0 (a hiányzó is annak számít) → a hívó az árnyalót kihagyja. */
export function kepUres(k) {
  return !k || !(k.fenyero || k.kontraszt || k.szinek || k.elesseg);
}

/** ✨ Automatikus javítás: a kép statisztikájából (0…1; a kepjavito.js `stat`-ja) csúszka-értékek.
 *  A jó tartományon belül nem nyúl hozzá (csak enyhe élesség), azon kívül a tartomány széléig sem húzza egészen. A nagyon sötét képnél
 *  minden érték fokozatosan 0 felé tart: az éjszaka éjszaka marad, és a zaja nem erősödik fel. A szándékosan sötét (vagy világos), de
 *  kontrasztos kép — fekete hátterű felirat, sötét képernyő, lámpás utca — nem rosszul exponált: ott a javítás töredékére csökken. */
export function kepAuto(stat) {
  const { atlag, szoras, telitettseg, csucs = 0, alap = 0 } = stat || {};
  if (![atlag, szoras, telitettseg].every(Number.isFinite)) return { fenyero: 0, kontraszt: 0, szinek: 0, elesseg: 0 };
  const vag = (x, a, b) => Math.max(a, Math.min(b, x)), egesz = (x) => Math.round(x) || 0;   // || 0: a −0 ellen
  const a = vag(atlag, 0.001, 0.999), s = vag(szoras, 0, 0.5), c = vag(telitettseg, 0, 1);
  const feny = Math.min(1, vag(atlag, 0, 1) / 0.12);
  // a hatványgörbe kitevője, ami az átlagot a jó tartomány (0,42…0,58) szélére vinné; ennek a 60 %-a
  const kitevo = Math.log(vag(a, 0.42, 0.58)) / Math.log(a);
  // a szórás a közelebbi széltől mért távolsághoz képest: 0,65-ig egyenletesen sötét/világos kép, 1,05-től szándékos kontraszt
  const szandek = 1 - 0.8 * vag((s / Math.min(a, 1 - a) - 0.65) / 0.4, 0, 1);
  // a világosítást a csúcsfény is visszafogja: ahol a világos részek már rendben vannak, ott nem az expozíció a hiba (elhagyható adat)
  const csucsos = a < 0.42 ? 1 - 0.7 * vag((csucs - 0.55) / 0.2, 0, 1) : 1;
  // fekete alapon álló világos kép: lehet túlvilágos videó sávval, de fehér felirat vagy forma is → nem sötétítjük, hogy ne szürküljön el
  const fenyero = vag(-Math.log2(kitevo) * 50, -35 * (1 - alap), 50) * feny * Math.min(szandek, csucsos);
  // a világosítás magától is széthúzza a sötét képet: a kontraszt már ehhez képest igazodik
  const g = Math.pow(2, -fenyero * 0.012), s2 = s * vag(g * Math.pow(a, g - 1), 0.5, 2);
  // az egyszínű képben nincs mit széthúzni; a még mindig sötét vagy világos képet a kontraszt tovább tolná a széle felé
  // (a fekete alapon álló világosat jobban visszafogja, mert ott a sötétítés nem ellensúlyozza)
  const szel = vag((Math.abs(Math.pow(a, g) - 0.5) - 0.1) * 3 + alap * vag((a - 0.58) * 5, 0, 1), 0, 0.8);
  const lapos = vag((0.18 - s2) / 0.18, 0, 1) * Math.min(1, s / 0.04) * (1 - szel);
  const kontraszt = (lapos * 70 - vag((s2 - 0.3) * 100, 0, 15)) * feny * szandek;
  const szinek = (vag((0.25 - c) / 0.25, 0, 1) * 55 * Math.min(1, c / 0.05) - vag((c - 0.6) * 50, 0, 10)) * feny;   // a fekete-fehér az marad
  const elesseg = (8 + lapos * 10) * Math.min(1, a / 0.25) * feny * Math.min(1, s / 0.04);
  return { fenyero: egesz(fenyero), kontraszt: egesz(vag(kontraszt, -15, 45)), szinek: egesz(szinek), elesseg: egesz(elesseg) };
}
