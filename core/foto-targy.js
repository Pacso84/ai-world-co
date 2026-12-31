// 🏷 FOTÓ MÓD — megnevezett tárgyak a képen (2026-12-30). DOM és hálózat nélkül: ugyanez fut a Node-tesztben és a böngészőben.
//
// User 12-30: „a részeknél nem jól szedi ki a részeket!”, „ez lett volna a lényeg!”. GYÖKÉROK: a koppintás-modell színfoltokat választ szét,
// nem dolgokat (a macskából fül és mancs lett, a kutya és a gazdája egyetlen „fő téma”). A tárgyfelismerő egész tárgyakat ad, osztállyal;
// itt lesz belőle rövid, ismétlés nélküli, megnevezett lista. Amit nem ismer (földgömb, robot), azt továbbra is a daraboló szedi szét.
import { maszkMeret, foltTisztit, lyukTomes, ugyanaz, bennevan, resze, atmeretez } from './foto-mag.js';

export const TARGY_MIN = .44, NEV_MIN = .55, NEV_MIN_JELENET = .45, TARGY_MAX = 8;   // NEV_MIN alatt a tárgy megvan, de nevet nem kap: 12-30, 110 képen a képkeretet „Órának”,
// a csavarkulcsot „Ollónak” hitte .50–.52-vel. Ha a képen van biztosan felismert tárgy (≥ .7), valódi jelenet: ott a .45 is elég (kávézó asztala, növények)
// a .44 mérve: a valódi torta .45, a kirakatüvegben látott „ember” .42
const TER = .004;                                  // ennél kisebb: távoli járókelő, nem amit szerkeszteni akar
const CSONK = .2;                                  // a körvonal ekkora része a kép szélén: levágott darab (kávézós kép: ablakszélből „autó”)

const KULCS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 28, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 46, 47, 48, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 67, 70, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81, 82, 84, 85, 86, 87, 88, 89, 90];
const nevek = s => Object.fromEntries(s.split(',').map((n, i) => [KULCS[i], n]));
export const TARGY_NEVEK = {
  en: nevek('Person,Bicycle,Car,Motorcycle,Airplane,Bus,Train,Truck,Boat,Traffic light,Fire hydrant,Stop sign,Parking meter,Bench,Bird,Cat,Dog,Horse,Sheep,Cow,Elephant,Bear,Zebra,Giraffe,Backpack,Umbrella,Handbag,Tie,Suitcase,Frisbee,Skis,Snowboard,Ball,Kite,Baseball bat,Baseball glove,Skateboard,Surfboard,Tennis racket,Bottle,Wine glass,Cup,Fork,Knife,Spoon,Bowl,Banana,Apple,Sandwich,Orange,Broccoli,Carrot,Hot dog,Pizza,Donut,Cake,Chair,Couch,Potted plant,Bed,Table,Toilet,TV,Laptop,Mouse,Remote,Keyboard,Phone,Microwave,Oven,Toaster,Sink,Fridge,Book,Clock,Vase,Scissors,Teddy bear,Hair dryer,Toothbrush'),
  hu: nevek('Ember,Kerékpár,Autó,Motor,Repülő,Busz,Vonat,Teherautó,Hajó,Közlekedési lámpa,Tűzcsap,Stoptábla,Parkolóóra,Pad,Madár,Macska,Kutya,Ló,Birka,Tehén,Elefánt,Medve,Zebra,Zsiráf,Hátizsák,Esernyő,Táska,Nyakkendő,Bőrönd,Frizbi,Síléc,Hódeszka,Labda,Sárkány,Baseballütő,Baseballkesztyű,Gördeszka,Szörfdeszka,Teniszütő,Üveg,Borospohár,Csésze,Villa,Kés,Kanál,Tál,Banán,Alma,Szendvics,Narancs,Brokkoli,Répa,Hot dog,Pizza,Fánk,Torta,Szék,Kanapé,Növény,Ágy,Asztal,Vécé,Tévé,Laptop,Egér,Távirányító,Billentyűzet,Telefon,Mikró,Sütő,Kenyérpirító,Mosogató,Hűtő,Könyv,Óra,Váza,Olló,Plüssmaci,Hajszárító,Fogkefe'),
  es: nevek('Persona,Bicicleta,Coche,Moto,Avión,Autobús,Tren,Camión,Barco,Semáforo,Boca de incendios,Señal de stop,Parquímetro,Banco,Pájaro,Gato,Perro,Caballo,Oveja,Vaca,Elefante,Oso,Cebra,Jirafa,Mochila,Paraguas,Bolso,Corbata,Maleta,Frisbee,Esquís,Tabla de snowboard,Pelota,Cometa,Bate de béisbol,Guante de béisbol,Monopatín,Tabla de surf,Raqueta de tenis,Botella,Copa,Taza,Tenedor,Cuchillo,Cuchara,Bol,Plátano,Manzana,Sándwich,Naranja,Brócoli,Zanahoria,Perrito caliente,Pizza,Dónut,Tarta,Silla,Sofá,Planta,Cama,Mesa,Inodoro,Tele,Portátil,Ratón,Mando,Teclado,Teléfono,Microondas,Horno,Tostadora,Fregadero,Nevera,Libro,Reloj,Jarrón,Tijeras,Osito de peluche,Secador,Cepillo de dientes')
};

/** A modell nyers kimenete → [{ kulcs, p, m }]: a biztos, elég nagy, egymástól különböző tárgyak, a nagyobb elöl. */
export function targyak({ logits, maszkok, Q, C, w, h }) {
  const jo = [];
  for (let q = 0; q < Q; q++) {
    let kulcs = 0, v = -Infinity;
    for (let c = 0; c < C; c++) if (logits[q * C + c] > v) { v = logits[q * C + c]; kulcs = c; }
    const p = 1 / (1 + Math.exp(-v));
    if (p >= TARGY_MIN && TARGY_NEVEK.en[kulcs]) jo.push({ kulcs, p, q });
  }
  const ki = [], nevMin = jo.some(x => x.p >= .7) ? NEV_MIN_JELENET : NEV_MIN;
  for (const { kulcs, p, q } of jo.sort((a, b) => b.p - a.p)) {
    const m = lyukTomes(foltTisztit({ w, h, d: maszkok.slice(q * w * h, (q + 1) * w * h) }), .004), { ter, szel } = maszkMeret(m);
    if (p < .85 && ter < .1 && szel > CSONK) continue;
    if (p < NEV_MIN && ki.some(x => x.kulcs === kulcs && (resze(m, x.m) > .5 || resze(x.m, m) > .5))) continue;   // bizonytalan második találat ugyanarra (a kávézó asztala kétszer)
    if (ter >= TER && !ki.some(x => ugyanaz(x.m, m))) ki.push({ kulcs: p < nevMin ? 0 : kulcs, p, m, ter });
  }
  const tars = x => Math.max(...ki.filter(y => y === x || (x.kulcs && y.kulcs === x.kulcs)).map(y => y.ter));   // az utcai képen hat távoli járókelő is „Ember” volt
  return ki.filter(x => x.ter >= .12 * tars(x)).sort((a, b) => b.ter - a.ter).slice(0, TARGY_MAX).map(({ kulcs, p, m }) => ({ kulcs, p, m }));
}

const BIZONYTALAN = -3.5;   // a hiányzó darab mellett a bizonytalan is kell: a farok bojtja −1…−3, a háttér −5 alatt
/** A `be` (0/1) vastag foltjainak a belseje, és egy kérdező: van-e ilyen belső pont `r` távolságon belül. */
function vastagja(be, w, h) {
  const ossz = new Int32Array((w + 1) * (h + 1)), R = Math.max(1, Math.round(w / 64));
  const osszegez = (m) => { for (let y = 0; y < h; y++) for (let x = 0, s = 0; x < w; x++) { s += m[y * w + x]; ossz[(y + 1) * (w + 1) + x + 1] = ossz[y * (w + 1) + x + 1] + s; } };
  const ablak = (i, r) => { const x = i % w, y = i / w | 0, a = Math.max(0, x - r), b = Math.min(w, x + r + 1), c = Math.max(0, y - r), d = Math.min(h, y + r + 1); return [(b - a) * (d - c), ossz[d * (w + 1) + b] - ossz[c * (w + 1) + b] - ossz[d * (w + 1) + a] + ossz[c * (w + 1) + a]]; };
  osszegez(be);
  const mag = be.map((v, i) => { const [t, db] = ablak(i, R); return v && t === db ? 1 : 0; });
  osszegez(mag);
  return { van: mag.includes(1), R, kozel: (i, r) => ablak(i, r)[1] > 0 };
}
/** A téma maszkja a tárgy hiányzó darabjaival (a macska farkával) kiegészítve; null, ha nincs mit. A durvább tárgymaszk szélét nem veszi át:
 *  csak azt, ami a téma körvonalától távolabb is hiányzik. */
function potolt(tema, targy) {
  const { w, h } = tema, o = atmeretez(targy, w, h).d, v = vastagja(Uint8Array.from(o, (x, i) => (x > 0 && tema.d[i] <= 0 ? 1 : 0)), w, h), d = Float32Array.from(tema.d);
  if (!v.van) return null;
  let uj = 0, ter = 0;
  for (let i = 0; i < d.length; i++) { if (tema.d[i] > 0) ter++; else if ((o[i] > 0 && v.kozel(i, v.R + 1)) || (o[i] > BIZONYTALAN && v.kozel(i, 2 * v.R + 3))) { d[i] = Math.max(o[i], .5); uj++; } }
  return uj > .004 * ter ? { w, h, d } : null;
}
/** Vastag, idegen darab is van a témában (a kanapéhoz tapadt cserép)? A vékony toldalék (gyertya a tortán) nem az. */
const idegen = (tema, targy) => { const o = atmeretez(targy, tema.w, tema.h).d; return vastagja(Uint8Array.from(tema.d, (x, i) => (x > 0 && o[i] <= 0 ? 1 : 0)), tema.w, tema.h).van; };

/** A tárgyak a fő témához mérve: ha a téma maga az egyik tárgy, az a téma neve lesz (a téma maszkja finomabb), és a listából kimarad. */
export function targyLista(lista, tema) {
  const benne = tema ? lista.filter(x => resze(x.m, tema) > .9) : [];   // egyetlen tárgy, ami a téma nagy része: a téma az, a rajta lévőkkel (gyertyás torta)
  const o = tema && (lista.find(x => ugyanaz(x.m, tema)) || (benne.length === 1 && resze(tema, benne[0].m) > .5 ? benne[0] : null));
  // jó egyezésnél a téma maszkja a finomabb, a kihagyott darabokkal kiegészítve; ha más is belekerült (a kanapéhoz egy cserép), a tárgyé az igaz
  const mas = o && resze(tema, o.m) <= .93 && ugyanaz(o.m, tema) && idegen(tema, o.m);
  const m = !o || !o.kulcs ? null : mas ? o.m : potolt(tema, o.m);
  return { temaKulcs: o ? o.kulcs : 0, temaMaszk: m, lista: lista.filter(x => x !== o) };
}

/** Az azonos fajtájúak sorszáma (`sz`; 0 = egyedül van). A fő téma neve az első a sorban. */
export function sorszamoz(lista, temaKulcs = 0) {
  const n = {}, db = k => lista.filter(x => x.kulcs === k).length + (k === temaKulcs ? 1 : 0);
  if (temaKulcs) n[temaKulcs] = 1;
  return lista.map(x => Object.assign({}, x, { sz: x.kulcs && db(x.kulcs) > 1 ? (n[x.kulcs] = (n[x.kulcs] || 0) + 1) : 0 }));
}

/** Akik a résszel együtt mozdulnak és tűnnek el: ő maga + amik benne vannak, és ugyanott, ugyanúgy állnak. `maszk`: azonosító → maszk. */
export function csalad(reszek, r, maszk) {
  const benne = x => x.dx === r.dx && x.dy === r.dy && x.eltunt === r.eltunt && bennevan(maszk(x.m), maszk(r.m));
  return reszek.filter(x => x.id === r.id || benne(x)).map(x => x.id);
}
/** A most megtalált részek átveszik annak a sorsát, amiben benne vannak: ha azt a látogató a keresés közben már eltüntette vagy elhúzta, velük is az történik. */
export function orokol(ujak, reszek, maszk) {
  const valtozott = reszek.filter(p => p.eltunt || p.dx || p.dy);
  return ujak.map(x => {
    const p = valtozott.find(q => bennevan(maszk(x.m), maszk(q.m)));
    return p ? Object.assign({}, x, { eltunt: p.eltunt, dx: p.dx, dy: p.dy }, p.eltunt ? { vele: p.vele || p.id } : null) : x;
  });
}
/** A szülő új darabjai a lista jó helyére; a szülő régi darabjai kikerülnek, kivéve amihez a látogató hozzányúlt. */
export function beilleszt(reszek, szulo, ujak, megtart) {
  const l = reszek.filter(x => x.szulo !== szulo || megtart(x)), i = l.findIndex(x => x.id === szulo) + 1;
  return l.slice(0, i).concat(ujak, l.slice(i));
}

/** Aki az `id` résszel együtt tűnt el (`vele`), az jön vissza vele; amit a látogató külön tüntetett el, az nem. */
export const visszajon = (reszek, id) => reszek.filter(x => x.id === id || (x.eltunt && x.vele === id)).map(x => x.id);

/** Mit kell a kitöltött kép fölé rajzolni, alulról fölfelé: [{ id, lyuk }]. `lyuk`: a benne lévő, de máshol álló vagy eltüntetett részek — ezek
 *  helye kimarad belőle. Az elhúzottakon kívül az a helyben álló is kell, amelyikbe a kitöltés belelógna (kutya a kivett ember mellett) — de ami az eltüntetett tárgy
 *  MÖGÖTT van (szék a macska mögött), az nem: a szélén ott a tárgy szőre. Mögötte van, ha a tárgy nagyrészt az ő befoglaló dobozában áll. */
export function retegek(reszek, maszk) {
  const hol = r => !!(r.dx || r.dy), elment = reszek.filter(r => r.eltunt || hol(r)), lat = reszek.filter(r => !r.eltunt);
  if (!elment.length) return [];
  const doboz = m => { const [a, b, c, d] = maszkMeret(m).doboz || [0, 0, 0, 0]; return [a / m.w, b / m.h, c / m.w, d / m.h]; };
  const mogotte = (r, p) => { const a = doboz(maszk(r.m)), b = doboz(maszk(p.m)), t = (b[2] - b[0]) * (b[3] - b[1]); return t > 0 && Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])) / t > .6; };
  const visszahozna = (r, p) => !bennevan(maszk(r.m), maszk(p.m)) && resze(maszk(p.m), maszk(r.m)) > .5;
  const erinti = (r, p) => resze(maszk(r.m), maszk(p.m)) > .005 || resze(maszk(p.m), maszk(r.m)) > .005;
  const helyben = lat.filter(r => !hol(r) && !elment.some(p => visszahozna(r, p)) && elment.some(p => erinti(r, p) && (bennevan(maszk(r.m), maszk(p.m)) || !mogotte(r, p))));
  return helyben.concat(lat.filter(hol)).map(r => ({ id: r.id, lyuk: reszek.filter(x => x !== r && (x.eltunt || x.dx !== r.dx || x.dy !== r.dy) && bennevan(maszk(x.m), maszk(r.m))).map(x => x.id) }));
}
