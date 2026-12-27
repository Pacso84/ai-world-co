// 🖼 Szerkesztőablak — a videó-háttércsere tiszta része (2026-12-27). Ugyanaz a kód fut a Node-tesztben és a böngészőben.
// MIÉRT VAN: a user a videóban is háttércserét kért (12-17); 12-27-én a „nagy felismerő, tartaléknak a kicsi” utat választotta.
// Spec: docs/superpowers/specs/2026-12-27-video-hatter-design.md

export const MASZK_OLDAL = 256;   // a felismerő be- és kimenete (négyzetre nyújtott kocka)
export const HATTER_ALAP = { mod: 'ki', ero: 50, szin: '#2f7d86' };
const NAGY_HA_KICSI_MS = 15;      // mérve 12-27: asztali gép 9 ms, Redmi 26 ms (ott a nagy 138 ms, 1 perc videó 6,4 perc)
const NAGY_MAX_MS = 60;
const PEREM = 40;                 // ennél halványabb maszk-képpont háttér
const BIZTOS = 128;
const BELSO = 3;
const MIN_FOLT = 0.015;           // a legnagyobb alak ekkora részénél kisebb különálló folt nem ember (egy kéz ennél nagyobb)

/** Nincs mit cserélni. */
export function hatterUres(h) { return !h || !h.mod || h.mod === 'ki'; }

/** Érdemes-e letölteni a nagy felismerőt? Csak videókártyával, és ha a kicsi már gyors. */
export function nagyKell({ gpu, kicsiMs } = {}) { return !!gpu && kicsiMs > 0 && kicsiMs <= NAGY_HA_KICSI_MS; }
/** A mért kockaidőkből az, amelyik a gépre jellemző: a harmadik leggyorsabb. A terhelés vagy az ébredő videókártya csak lassítani tud, ezért
 *  a középérték ugyanazon a gépen hol 30, hol 68 ms volt (12-27), és a letöltött nagy felismerő kárba ment. */
export function jellemzoMs(l) { return l.slice().sort((a, b) => a - b)[Math.min(2, l.length - 1)]; }
export function nagyMarad(ms) { return ms > 0 && ms <= NAGY_MAX_MS; }

/** A különálló kis foltok (lámpa, ablak, táblarészlet) törlése, helyben. Visszaadja, a kép mekkora része ember (0…1).
 *  `test`: ahol bőr vagy haj látszik, ha a felismerő külön tudja — a kézben tartott tárgy marad, a magában álló (bicikli, 12-27) nem ember;
 *  a legnagyobb alak mindig marad (háttal álló, kapucnis ember). */
export function foltSzur(m, w, h, test = m) {
  const n = w * h, cimke = new Int32Array(n), sor = new Int32Array(n), meret = [0], nagysag = [0];
  for (let k = 0; k < n; k++) {
    if (cimke[k] || m[k] < PEREM) continue;
    const id = meret.length;
    let eleje = 0, vege = 0, biztos = 0, db = 0;
    cimke[k] = id; sor[vege++] = k;
    while (eleje < vege) {
      const p = sor[eleje++], x = p % w;
      if (test[p] >= BIZTOS) biztos++;
      if (m[p] >= BIZTOS) db++;
      const szomszed = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w];
      for (const q of szomszed) if (q >= 0 && q < n && !cimke[q] && m[q] >= PEREM) { cimke[q] = id; sor[vege++] = q; }
    }
    meret.push(biztos); nagysag.push(db);
  }
  const hatar = Math.max(1, meret.reduce((a, b) => Math.max(a, b), 0) * MIN_FOLT), fo = nagysag.indexOf(nagysag.reduce((a, b) => Math.max(a, b), 1));
  let ember = 0;
  for (let k = 0; k < n; k++) {
    if (!cimke[k] || (meret[cimke[k]] < hatar && cimke[k] !== fo)) m[k] = 0;
    else if (m[k] >= BIZTOS) ember++;
  }
  return ember / n;
}

/** Az ember BELSEJÉBEN bizonytalan részek (a kis felismerő a karon hagyott ilyet, 12-27) emberré tétele, helyben: ami félig-meddig
 *  ember, és BELSO képponton belül sehol nincs mellette biztos háttér. A kar és a test közti valódi rés értéke 0 körüli, az marad. */
export function belsoKitolt(m, w, h) {
  const sor = new Uint8Array(w * h), n = 2 * BELSO + 1;
  for (let y = 0; y < h; y++) for (let x = 0, db = 0; x < w + BELSO; x++) {   // hány egymás melletti képpont nem háttér; a kép szélén túl sem az
    db = x >= w || m[y * w + x] >= PEREM ? db + 1 : 0;
    if (x >= BELSO && db >= Math.min(n, x + 1)) sor[y * w + x - BELSO] = 1;
  }
  for (let x = 0; x < w; x++) for (let y = 0, db = 0; y < h + BELSO; y++) {
    db = y >= h || sor[y * w + x] ? db + 1 : 0;
    if (y >= BELSO && db >= Math.min(n, y + 1)) m[(y - BELSO) * w + x] = 255;
  }
  return m;
}

/** Hol az ember a maszkon: a képpontokban mért téglalap `ter`-en belül, vagy null. */
export function emberDoboz(m, w, h, ter) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x] >= BIZTOS) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  return x1 < 0 ? null : { x: ter.x + x0 / w * ter.w, y: ter.y + y0 / h * ter.h, w: (x1 - x0 + 1) / w * ter.w, h: (y1 - y0 + 1) / h * ter.h };
}

/** Két téglalap közös burka (bármelyik lehet null). */
export function burok(a, b) {
  if (!a || !b) return a || b || null;
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
}

/** A képnek az a része, amit a felismerő kap: távoli, egész alakos embert a teljes képen szétdarabolt (12-27), köré vágva egyben hagyja.
 *  Az `elozo` kivágás marad (ugyanaz az objektum), amíg az ember kényelmesen elfér benne: a folyton mozgó kivágástól villogna a széle. */
export function kivagas(doboz, elozo, W, H) {
  const teljes = { x: 0, y: 0, w: W, h: H };
  if (!doboz) return elozo && elozo.w === W && elozo.h === H ? elozo : teljes;
  const kell = Math.max(doboz.w * 1.6, doboz.h * 1.25, Math.min(W, H) / 5), w = Math.min(W, kell), h = Math.min(H, kell);
  const uj = w > 0.85 * W && h > 0.85 * H ? teljes : {
    x: Math.max(0, Math.min(W - w, doboz.x + (doboz.w - w) / 2)), y: Math.max(0, Math.min(H - h, doboz.y + (doboz.h - h) / 2)), w, h };
  if (!elozo) return uj;
  const e = elozo, r = 0.05, elfer = (e.x <= 0 || doboz.x - e.x > r * e.w) && (e.y <= 0 || doboz.y - e.y > r * e.h)
    && (e.x + e.w >= W - 0.5 || e.x + e.w - doboz.x - doboz.w > r * e.w) && (e.y + e.h >= H - 0.5 || e.y + e.h - doboz.y - doboz.h > r * e.h);
  return elfer && e.w * e.h < 1.7 * uj.w * uj.h ? elozo : uj;
}

const TAGAN = 30;   // ennyi kockáig marad a teljes kép, ha a kivágásban elveszett az ember
/** Az embert követő kivágás egy nézőnek (előnézet, letöltés). `nez(ter)`: lefuttatja a felismerőt a kép `ter` részén, és az ember dobozát adja
 *  (vagy null). A lep() UTOLJÁRA azon a részen futtatja, amelyiket visszaadja. `koz`: ennyi kockánként a teljes képet is átnézi (új ember). */
export function kovetoLetrehoz(nez, koz) {
  let ter = null, szam = 0, tagan = 0;
  return function lep(W, H, ugras) {
    const teljes = { x: 0, y: 0, w: W, h: H }, egesz = (t) => t.w === W && t.h === H;
    if (ugras || !ter) { ter = teljes; szam = tagan = 0; }
    const uj = (d) => (tagan ? (egesz(ter) ? ter : teljes) : kivagas(d, ter, W, H));
    if (tagan) tagan--;
    let hol = ter, doboz = nez(ter), utolso = hol, talalt = egesz(hol) && !!doboz;
    ter = uj(doboz);
    if (++szam % koz === 0 && !egesz(hol)) {
      const d = nez(utolso = teljes);
      talalt = !!d;
      ter = uj(burok(doboz, d));
    }
    for (let i = 0; i < 3 && (ter !== hol || utolso !== hol); i++) { hol = utolso = ter; doboz = nez(ter); ter = uj(doboz); }
    if (!doboz && talalt && !egesz(hol)) { nez(hol = ter = teljes); tagan = TAGAN; }   // csak a teljes képen látszik: az a maszk jó
    return hol;
  };
}

/** A kivágás maszkja a teljes kép maszkjába (azonos oldalú négyzet), helyben a `cel`-ba; a kivágáson kívül 0. Visszaadja: hányad része ember. */
export function beilleszt(cel, m, n, ter, W, H) {
  let ember = 0;
  const k = (v) => Math.max(0, Math.min(n - 1, v));
  for (let y = 0; y < n; y++) {
    const fy = ((y + 0.5) / n * H - ter.y) / ter.h * n - 0.5, y0 = Math.floor(fy), ty = fy - y0, a = k(y0) * n, b = k(y0 + 1) * n;
    for (let x = 0; x < n; x++) {
      const fx = ((x + 0.5) / n * W - ter.x) / ter.w * n - 0.5;
      let v = 0;
      if (fx > -1 && fx < n && fy > -1 && fy < n) {
        const x0 = Math.floor(fx), tx = fx - x0, p = k(x0), q = k(x0 + 1);
        v = (m[a + p] * (1 - tx) + m[a + q] * tx) * (1 - ty) + (m[b + p] * (1 - tx) + m[b + q] * tx) * ty;
      }
      cel[y * n + x] = v;
      if (v >= BIZTOS) ember++;
    }
  }
  return ember / (n * n);
}

/** Időbeli simítás a villogás ellen: kis eltérést lassan, nagyot (valódi mozgás) azonnal követ. `ugras` (vágás, tekerés, első kocka):
 *  tiszta lappal indul, különben az előző jelenet árnyéka látszana. Az `elozo`-t írja felül, azt is adja vissza. */
export function maszkSimit(elozo, uj, ugras) {
  if (!elozo || elozo.length !== uj.length) return Uint8ClampedArray.from(uj);
  if (ugras) { elozo.set(uj); return elozo; }
  for (let i = 0; i < uj.length; i++) {
    const d = uj[i] - elozo[i];
    elozo[i] = Math.abs(d) < 2 ? uj[i] : elozo[i] + d * Math.min(1, 0.4 + Math.abs(d) / 128);
  }
  return elozo;
}

/** A saját kép kitölti a kockát, a felesleg középről levágva: a kép kirajzolandó téglalapja. */
export function kitoltes(kw, kh, w, h) {
  const k = Math.max(w / kw, h / kh), sz = kw * k, m = kh * k;
  return { x: (w - sz) / 2, y: (h - m) / 2, w: sz, h: m };
}

/** Az MP4 megjegyzése (gépileg olvasható MI-jelzés); '' = nincs mit jelölni. */
export function mp4Megjegyzes(felirat, hatter) {
  const mit = [felirat ? 'Captions generated with AI' : '', hatter ? 'Background edited with AI' : ''].filter(Boolean);
  return mit.length ? mit.join(' · ') + ' · aiworldhq.com' : '';
}
