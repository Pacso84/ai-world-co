// ===================================================================
// RIPORT-SOROK  —  a napi jelentés két félrevezető sorának javítása
// ===================================================================
import { szortToldalek, szortBecsles } from './szort-robot.js';
import { utmutatoE } from './guide-kind.js';
import { leckeNevHu } from './auto-check-codes.js';
import { eszkozFelsorolas } from './fek.js';   // 🧯 közös felsorolás-sorrend a fék konzol- és riport-sorához
import { UJRAPROBA_NAP } from './sugo-horgony.js';   // 🧭 hány nap múlva próbálja újra a horgony a tartósan sikertelen témát
import { CSALAS_FIGYELO_BE } from './csalas-figyelo.js';   // 🛡️ 2026-11-27 csalás-figyelő 10. rész
//
// User-jelzés (2026-08-06): "ne küldjön valótlan adatokat".
//
// 1. "📘 Facebook-poszt: 6"
//    A szám a MI jelölésünkből jött (posted_fb), ami a webhook HTTP 200-as
//    válaszára kerül rá — az viszont csak annyit jelent, hogy a Make ÁTVETTE
//    a kérést. Élesben mérve: a Pinterest 3 pinje elbukott a kimeneti
//    modulban, miközben nálunk mind "kiküldve" volt. A riport tehát
//    magabiztosan írt ki olyan számot, ami felfelé torzít.
//    JAVÍTÁS: a Make futási naplójából vett TÉNYLEGES szám is odakerül.
//    Ha nincs Make-adat, a sor őszintén csak annyit mond: "kiküldve".
//
// 2. "♻️ ISMÉTLŐDŐ hiba … (legmakacsabb 4×) — kemény szabály kellhet"
//    A 4 nem MAI szám volt, hanem a lecke TELJES élettartamára (2026-07-03
//    óta, 34 nap) vonatkozó összeg. Így a sor havi 4 előfordulást úgy
//    mutatott, mintha ma történt volna négyszer — és sürgetett is.
//    JAVÍTÁS: az időtáv kiírva, a sürgetés pedig HETI ÜTEMHEZ kötve.
// ===================================================================

// Efölött szólunk kemény szabályért. 4 előfordulás / 34 nap ≈ heti 0,8 —
// az nem makacs hiba, hanem a minőségkapu normál működése.
export const REPEAT_URGENT_PER_WEEK = 3;

/**
 * A közösségi posztok sora: mennyit KÜLDTÜNK és mennyi MENT KI valóban.
 *
 * @param {number} sent       amit mi kiküldtünk (posted_fb, 24 óra)
 * @param {number|null} delivered  a Make sikeres futásai (null = nincs adat)
 */
export function describePosts(sent, delivered) {
  if (delivered == null) return `📘 Facebook-poszt: ${sent} kiküldve`;
  // A Make-napló ablaka nem pont ugyanaz, mint a mienk; ha többet mutat,
  // attól még nem jelenhetett meg több, mint amennyit küldtünk.
  const shown = Math.min(delivered, sent);
  if (shown < sent) {
    return `📘 Facebook-poszt: ${sent} kiküldve, de csak ${shown} jelent meg ⚠️`;
  }
  return `📘 Facebook-poszt: ${sent} kiküldve, mind megjelent`;
}

// NAP ELEJÉTŐL NAP ELEJÉIG mérünk. (Az első változat a záró naphoz
// 23:59:59-et adott, ami egy egész napot kerekített felfelé — a teszt
// kapta el: 34 nap helyett 35-öt írt volna a riportba.)
const dayDiff = (fromIso, toIso) => {
  const a = Date.parse(String(fromIso).slice(0, 10) + 'T00:00:00Z');
  const b = Date.parse(String(toIso).slice(0, 10) + 'T00:00:00Z');
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(1, Math.round((b - a) / 86400000));
};

/**
 * Az ismétlődő hibák sora — vagy null, ha ma nem ismétlődött semmi.
 *
 * @param {Array}  repeated  a ma ismétlődött leckék
 * @param {number} types     hány TÍPUS ismétlődött ma
 * @param {string} today     'YYYY-MM-DD'
 */
/**
 * SŰRŰ-e a ma ismétlődött hibák legrosszabbika (heti ütem ≥ küszöb)?
 *
 * 2026-11-10 (user: „mindig írja, hogy makacs hiba!”): a ♻️ sor MINDEN nap
 * kiment, ha bármelyik régi lecke aznap újra előjött — a napok többségén
 * olyan ritka esetért (20× 86 nap alatt), amit a minőségkapu magától kezel,
 * és amivel a usernek nincs teendője. A zajszűrés elve (08-28: „csak ha
 * VÁLTOZIK / teendő van”) szerint a Telegramba csak a SŰRŰ eset megy; a ritka
 * a CI-naplóban marad. A daily-report.js ezzel a függvénnyel dönt.
 */
export function ismetlesSuru(repeated, today) {
  if (!repeated || !repeated.length) return false;
  return repeated.some(l => {
    const days = dayDiff(l.created, today);
    return days ? ((l.repeats || 0) / days) * 7 >= REPEAT_URGENT_PER_WEEK : false;
  });
}

export function describeRepeat(repeated, types, today) {
  if (!repeated || !repeated.length) return null;
  const worst = [...repeated].sort((a, b) => (b.repeats || 0) - (a.repeats || 0))[0];
  const n = worst.repeats || 0;
  const days = dayDiff(worst.created, today);
  const span = days ? ` ${days} nap alatt` : '';
  const perWeek = days ? (n / days) * 7 : 0;

  // 2026-11-10 (user: „mindig írja, hogy makacs hiba!”): a sor a puszta kódot
  // vagy egy angol mondat első 60 betűjét írta ki („[guide] LEDE_TOO_LONG…”),
  // amiből a user semmit nem értett. Most a hiba MAGYAR neve megy ki.
  const SZEREP = { guide: 'útmutató-író', iro: 'hírszerkesztő', translator: 'fordító', shared: 'közös' };
  const nev = leckeNevHu(worst.text) || String(worst.text || '').slice(0, 60) + '…';
  const head = `♻️ Ismétlődő hiba: ${types} típus ma`
    + ` (leggyakoribb: ${nev} [${SZEREP[worst.scope] || worst.scope || '?'}]`
    + ` — ${n}×${span})`;

  // Sürgetni csak akkor, ha tényleg sűrű. Enélkül minden nap riasztana
  // olyasmiért, ami a minőségkapu normál munkája.
  return perWeek >= REPEAT_URGENT_PER_WEEK
    ? head + ' — ez sűrű, kemény szabály kellhet!'
    : head;
}

// ===================================================================
// 3. "🌍 Fordítás-hiány: 1 pár"  (2026-08-10)
//
//    A 2026-08-09-i heti összefoglaló magyar fordítása ÜRESEN maradt (a
//    fordító hatszor bukott el rajta némán), és a cikk magyarul ANGOLUL
//    ment ki — a főoldal tetején, ahol a legtöbben látják. A riportban ez
//    egyetlen "1 pár" volt: igaz szám, használhatatlan üzenet. A hibát
//    végül a user vette észre az oldalon, nem a rendszer a riportban.
//
//    Egy hiányzó fordítás nem statisztika. Meg kell nevezni, MELYIK cikk
//    az, és mi a baja — különben nincs mit kezdeni a sorral.
// ===================================================================

// Efölött már listát nem írunk, csak példát: a riport egy Telegram-üzenet.
const GAP_EXAMPLES = 3;

/**
 * A fordítás-hiány sora: melyik cikk, milyen nyelven, mi a baja.
 *
 * @param {Array<{slug:string, lang:string, ok:string, kiemelt?:boolean}>} gaps
 * @returns {string} a riport-sor, vagy '' ha nincs hiány
 */
export function describeTranslationGaps(gaps) {
  if (!gaps || !gaps.length) return '';

  // A KIEMELT tartalom (heti összefoglaló) előre: az ül a főoldal tetején
  // minden nyelven, tehát ott a legdrágább egy angolul maradt cikk.
  const sorrend = [...gaps].sort((a, b) => (b.kiemelt ? 1 : 0) - (a.kiemelt ? 1 : 0));
  const pelda = sorrend.slice(0, GAP_EXAMPLES)
    .map(g => `${g.lang}: ${g.slug} (${g.ok})`)
    .join(' · ');

  const fej = `🌍 Fordítás-hiány: ${gaps.length} pár`;
  const kiemelt = sorrend.find(g => g.kiemelt);
  const figyelem = kiemelt
    ? ` ⚠️ ebből a HETI ÖSSZEFOGLALÓ (${kiemelt.lang}) — az a főoldal tetején van!`
    : '';

  return `${fej} — ${pelda}${gaps.length > GAP_EXAMPLES ? ' …' : ''}${figyelem}`;
}
/**
 * 🔗 Hír-összevonás — hány cikk készült több hírből az elmúlt N napban.
 *
 * MIÉRT KELL EZ A SOR: az összevonás legvalószínűbb csendes hibája nem az,
 * hogy rosszul csoportosít, hanem hogy SOSEM csoportosít. Az ítélet
 * visszaeshet üres válaszra, a korlátok lehetnek túl szigorúak — és minden
 * „működni" látszana, mert a cikkek elkészülnek. Ez a szám a különbség az
 * „elkészült" és a „működik" között.
 *
 * ⚠️ AZ ABLAK SZÁMÍT: csak a MAI (N napos) cikkeket nézzük. A teljes élettartam
 * összege akkor is szép számot mutatna, amikor az ítélet ma már nem von össze
 * semmit — ez a hiba egyszer már megtörtént az „ISMÉTLŐDŐ hiba" sorral.
 */
/**
 * 📰 TERMÉKHÍR-SOR (2026-11-09, core/hir-elsobbseg.js): az elmúlt `days` nap híreiből hány szólt LLM-cég új
 * funkciójáról/modelljéről, és hány jelent meg az extra (+2) helyen. Mérés 2 hétig: hozzák-e az olvasókat.
 */
export function termekHirLine(articles, days = 1) {
  const lista = Array.isArray(articles) ? articles : [];
  const hatar = Date.now() - days * 86400000;
  let hir = 0, termek = 0, extra = 0;
  for (const a of lista) {
    const m = a?._meta || {};
    const at = Date.parse(m.published_at || '');
    if (!Number.isFinite(at) || at < hatar || utmutatoE(a?.__file || '', a)) continue;
    hir++;
    if (m.termek_hir) termek++;
    if (m.termek_extra) extra++;
  }
  return `📰 Termékhír (új funkció/modell): ${termek} / ${hir} hír${extra ? ` — ebből ${extra} az extra helyen` : ''}`;
}

export function mergeLine(articles, days = 1) {
  const lista = Array.isArray(articles) ? articles : [];
  const hatar = Date.now() - days * 86400000;
  let cikk = 0, hir = 0;
  for (const a of lista) {
    const at = Date.parse(a?._meta?.published_at || '');
    if (!Number.isFinite(at) || at < hatar) continue;
    const n = Number(a?._meta?.merged_from) || 1;
    if (n > 1) { cikk++; hir += n; }
  }
  const mikor = Number.isFinite(days) ? `${days} nap` : 'tegnap';   // Infinity: a hívó már a riport napjára szűrt
  return cikk
    ? `🔗 Összevonás: ${cikk} cikk ${hir} hírből (${mikor})`
    : `🔗 Összevonás: nem volt (0 cikk, ${mikor})`;
}
/**
 * 📝 Magyar helyesírás — mi kér EMBERI DÖNTÉST?
 *
 * MIÉRT CSAK EZ MEGY KI: az auto-javított szóalakkal nincs teendőd, azt a gép
 * már rendbe tette a szövegben. A riportba az való, amihez a gép nem nyúlhatott
 * magától — mert a bíró javaslata nem volt egyszerű behelyettesítés
 * (élesben: «askolsz vagy „túl tág kérdéseket teszel fel»).
 *
 * ⚠️ CSENDES, ha nincs teendő. A napi jelentés hosszú; ami nem kér tőled
 * semmit, az ne foglaljon benne sort.
 */
export function huSpellingLine(store) {
  const review = store?.review;
  if (!review || typeof review !== 'object') return '';
  const lista = Object.entries(review);

  // ⚠️ A LEFEDETTSÉG AKKOR IS KIMEGY, HA NINCS TEENDŐ (2026-08-21, éles lelet).
  // Az őrszem egy elrontott fájlválasztás miatt 773 cikkből 12-t nézett —
  // mindig ugyanazt a 12-t —, és erre „0 megítélendő szóalak"-ot jelentett.
  // Zöld volt a naplóban. A néma siker és a néma vakság ugyanúgy néz ki, ezért
  // a SZÁM kimegy: a „0 szóalak 773 cikkből" megnyugtató, a „0 szóalak 12
  // cikkből" viszont azonnal szemet szúr.
  const db = Number(store?.scan?.files);
  const fedes = Number.isFinite(db) && db > 0 ? `${db} cikk átnézve` : '';

  if (!lista.length) return fedes ? `📝 Helyesírás: ${fedes} · nincs átnézendő` : '';

  const pelda = lista.slice(0, 3).map(([w, d]) => `${w} → ${String(d?.correct || '').slice(0, 24)}`).join(' · ');
  const fej = fedes ? `📝 Helyesírás (${fedes}) — átnézésre: ` : '📝 Magyar szóalak átnézésre: ';
  return `${fej}${lista.length} — ${pelda}${lista.length > 3 ? ' …' : ''}`;
}

/**
 * 🔧 „Ha elakadsz” doboz — a napi generátor (core/elakadas-gen.js) mai munkája egy sorban.
 *
 * A generátor a memory/elakadas-state.json fájlba írja: { nap (UTC), koltseg, uj, forditva, kimaradt }.
 * ⚠️ CSAK A MAI ÁLLAPOTOT mutatjuk: egy tegnapi fájlból „🔧 2 új doboz” azt sugallná, hogy ma is futott
 * a generátor — a „nem volt dolga” és az „el sem indult” így kívülről egyformán nézne ki. Régi vagy
 * hiányzó állapotra `null` (a hívó ilyenkor semmit sem ír ki). A hibás számmező 0, sosem NaN.
 * A `kimaradt` (pl. „keret”) egy sorba tördelve és rövidítve kerül a sor végére.
 *
 * @param {object|null} allapot  a memory/elakadas-state.json tartalma
 * @param {string} maNap         YYYY-MM-DD (UTC) — a riport mai napja
 * @returns {string|null}
 */
export function elakadasLine(allapot, maNap) {
  if (!allapot || typeof allapot !== 'object' || Array.isArray(allapot)) return null;
  if (!allapot.nap || allapot.nap !== maNap) return null;

  const szam = x => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : 0);
  const uj = Math.max(0, Math.round(szam(allapot.uj)));
  const forditva = Math.max(0, Math.round(szam(allapot.forditva)));
  const koltseg = Math.max(0, szam(allapot.koltseg));

  let sor = `🔧 „Ha elakadsz” dobozok: ${uj} új, ${forditva} fordítás ($${koltseg.toFixed(3)})`;
  const kimaradt = kimaradtSzoveg(allapot.kimaradt);
  if (kimaradt) sor += ` · kimaradt: ${kimaradt}`;
  return sor;
}

// 11-05: a „kimaradt: index ×3” belső kód volt (core/elakadas-gen.js okai) → közérthető mondat.
const KIMARADT_OK = {
  index: 'nem kaptunk cikklistát a gyártó súgójából',
  'idő': 'elfogyott a futásidő',
  keret: 'elfogyott a napi keret',
  hiba: 'hiba történt'
};
/** „index ×3, idő ×1” → „3 útmutató (nem jött le a gyártó súgóoldal-listája), 1 útmutató (elfogyott a futásidő)”. */
export function kimaradtSzoveg(nyers) {
  const s = String(nyers ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  return s.split(/\s*,\s*/).map(resz => {
    const m = resz.match(/^(\S+?)(?:\s*×\s*(\d+))?$/u);
    if (!m || !KIMARADT_OK[m[1]]) return resz;
    return m[2] ? `${m[2]} útmutató (${KIMARADT_OK[m[1]]})` : KIMARADT_OK[m[1]];
  }).join(', ').slice(0, 120);
}

/** Szóhatáron rövidít, „…”-lel (a riport címlistájához; eddig szó közepén vágott: „…és mi mar”). */
export function rovidCim(s, max = 70) {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const vag = t.slice(0, max - 1);
  const sz = vag.lastIndexOf(' ');
  return (sz > max * 0.6 ? vag.slice(0, sz) : vag).replace(/[\s,;:–—-]+$/u, '') + '…';
}

/**
 * 👔 A főnöki napló (memory/ceo-desk-log.json, agents/ceo/desk.js) mai bejegyzései közérthetően.
 * 11-05: eddig a nyers bejegyzés ment ki: „Újraindítva (rewrite-explainer, 1. főnöki kör): "Heimstaden…”.
 */
export function fonokiDontesSor(bejegyzesek) {
  const td = (Array.isArray(bejegyzesek) ? bejegyzesek : []).filter(x => typeof x === 'string' && x.trim());
  if (!td.length) return '';
  const cim = s => `„${rovidCim(String(s).replace(/[*_`[\]]/g, ''), 45)}”`;
  const egy = (b) => {
    let m;
    if ((m = b.match(/^Újraindítva \(([^,]+), \d+\. főnöki kör\): "(.*)"$/u))) {
      const mit = m[1] === 'fix-only' ? 'kijavíttatta' : 'újraíratta közérthetőbben';
      return `${mit}: ${cim(m[2])}`;
    }
    if ((m = b.match(/^Menthetetlen .*lezárva: "(.*)"$/u))) return `elvetette (többszöri javítás után sem ment át): ${cim(m[1])}`;
    if ((m = b.match(/^Elvetve \(okafogyott\): "(.*)"$/u))) return `elvetette (már nem aktuális): ${cim(m[1])}`;
    if ((m = b.match(/^Duplikátum lezárva: "(.*)"$/u))) return `lezárta (már megírtuk): ${cim(m[1])}`;
    if ((m = b.match(/^Rövidhírként mentve[^:]*: "(.*)"/u))) return `rövidhírként mentette: ${cim(m[1])}`;
    return rovidCim(b, 70);
  };
  const reszek = td.slice(0, 2).map(egy);
  return `👔 Főnöki döntés ma: ${td.length} — ${reszek.join(' · ')}${td.length > 2 ? ` · …és még ${td.length - 2}` : ''}`;
}

/**
 * 🧩 A kimenet-őr (core/output-guard.js → memory/output-guard.json) sora közérthetően. '' = nincs lelet.
 * 11-05: eddig a nyers osztálynevek mentek ki („midread, midread__arrow, … pack-foot”) — érthetetlenül, így a
 * mögöttük álló valódi hiba (az útmutatókból eltűnt „Ezt olvasd utána” doboz) napokig senkinek nem tűnt fel.
 */
const ELEM_NEV = {
  midread: 'az „Ezt olvasd utána” doboz',
  'pack-foot': 'a PDF-csomag ajánló sor',
  'ad-slot': 'a hirdetés helye'
};
export function kimenetOrSor(og) {
  const p = Array.isArray(og?.problems) ? og.problems : [];
  if (!p.length) return '';
  const nevek = (elemek) => [...new Set((elemek || []).map(k => {
    const alap = String(k).split('__')[0];
    return ELEM_NEV[alap] || `„${alap}”`;
  }))].join(', ');
  const egy = (x) => {
    if (x.code === 'PARITAS_CSAK_HIR' && x.elemek?.length) return `az útmutató-oldalakról hiányzik, ami a híreken megvan: ${nevek(x.elemek)}`;
    if (x.code === 'PARITAS_CSAK_UTMUTATO' && x.elemek?.length) return `csak az útmutató-oldalakon van (a híreken nincs): ${nevek(x.elemek)}`;
    if (x.code === 'PARITAS_TAG' && x.elemek?.length) return `a hír- és az útmutató-oldal HTML-je eltér: <${x.elemek.join('>, <')}>`;
    return String(x.uzenet || x.code || '?');
  };
  const fedes = `${og.hir ?? '?'} hír + ${og.utmutato ?? '?'} útmutató átnézve`;
  return `🧩 KIMENET-ŐR (a kész oldalak ellenőrzése): ${p.length} lelet — ${p.slice(0, 3).map(egy).join(' · ')} — ${fedes}`;
}

/**
 * 🧩 Régi promptok kitölthetővé tétele — a napi generátor (core/kitoltheto-regi-gen.js) mai munkája egy sorban.
 * Az elakadasLine mintájára: CSAK a MAI állapot ad sort (régi/hiányzó/hibás állapot → null), a hibás szám 0.
 * @param {object|null} allapot  a memory/kitoltheto-regi-state.json tartalma: { nap, koltseg, uj (útmutató), mezo, kimaradt }
 * @param {string} maNap         YYYY-MM-DD (UTC)
 */
export function kitolthetoRegiLine(allapot, maNap) {
  if (!allapot || typeof allapot !== 'object' || Array.isArray(allapot)) return null;
  if (!allapot.nap || allapot.nap !== maNap) return null;
  const szam = x => (Number.isFinite(Number(x)) && x !== null && x !== '' ? Number(x) : 0);
  const uj = Math.max(0, Math.round(szam(allapot.uj))), mezo = Math.max(0, Math.round(szam(allapot.mezo)));
  let sor = `🧩 Régi promptok kitölthetővé: ${uj} útmutató, ${mezo} mező ($${Math.max(0, szam(allapot.koltseg)).toFixed(3)})`;
  // 🇭🇺🇪🇸 11-05: nyelvenkénti bontás, ha a generátor már így írja
  const ny = allapot.nyelvek && typeof allapot.nyelvek === 'object' ? allapot.nyelvek : null;
  if (ny && (szam(ny.hu) || szam(ny.es))) sor += ` — en ${Math.round(szam(ny.en))} · hu ${Math.round(szam(ny.hu))} · es ${Math.round(szam(ny.es))}`;
  const kimaradt = String(allapot.kimaradt ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);   // 11-05: `/s+/` volt (backslash nélkül)
  if (kimaradt) sor += ` · kimaradt: ${kimaradt}`;
  return sor;
}

/**
 * 🕵️ Tény-ellenőrző — mit nézett át az elmúlt 24 órában (2026-11-01, 4. rész).
 *
 * MIÉRT: 10-21 – 10-31 között 42 visszautasított javítás és gyanú üzenete CSAK a memory/ops.json-ba ment, amit
 * senki nem olvas — a tény-ellenőrző munkája láthatatlan volt (az átnézés 10-31-én a naplókból derítette ki,
 * hogy 22 útmutató-javítást „emlékezetből” utasított vissza, 5 jó hír-javítás elveszett). Most a
 * logs/factcheck_*.json naplókból (a CI commitolja; a fact-check lépés a napi riport ELŐTT fut) egy sor + max 4
 * részletsor a javított / gyanús / visszautasított tételekről.
 *
 * Három állapot, mint az ismétlés-őrnél: „nem futott” (⚠️, mert hiba) · „futott, nem volt dolga” · eredmények.
 * A régi formájú napló (11-01 előtt: csak ok/fixed/cost) is beszámít, részletsor nélkül.
 * A cím a Telegram Markdown-jét elronthatná (*, _, `, [) → ezeket kivesszük.
 *
 * @param {object[]} naplok  a beolvasott factcheck_*.json objektumok (bármennyi; az ablakon kívülieket kiszűri)
 * @param {number} [now]
 * @param {number} [oraAblak]  ennyi órára visszamenőleg (a riport naponta egyszer megy)
 */
export const TENY_RESZLET_MAX = 4;
export function tenyellenorzoLine(naplok, now = Date.now(), oraAblak = 24) {
  const tol = now - oraAblak * 3600e3;
  const ablakban = (Array.isArray(naplok) ? naplok : []).filter(n => {
    const t = Date.parse(n?.at || '');
    return n && typeof n === 'object' && Number.isFinite(t) && t >= tol && t <= now + 3600e3;
  });
  if (!ablakban.length) return `🕵️ Tény-ellenőrző: ⚠️ NEM FUTOTT az elmúlt ${oraAblak} órában (nincs napló) — nézd meg a CI fact-check lépését`;

  const szam = x => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const d = { ok: 0, javitva: 0, gyanu: 0, visszautasitva: 0, kihagyva: 0, ertelmezhetetlen: 0 };
  let osszes = 0, koltseg = 0, ures = 0;
  const reszletek = [];
  for (const n of ablakban) {
    koltseg += szam(n.cost);
    if (n.darab && typeof n.darab === 'object') {
      for (const k of Object.keys(d)) d[k] += szam(n.darab[k]);
      osszes += Number.isFinite(Number(n.osszes)) ? Number(n.osszes) : Object.keys(d).reduce((s, k) => s + szam(n.darab[k]), 0);
    } else {
      // régi forma (11-01 előtt): csak ok + fixed
      d.ok += szam(n.ok); d.javitva += szam(n.fixed); osszes += szam(n.ok) + szam(n.fixed);
    }
    for (const it of Array.isArray(n.items) ? n.items : []) {
      // 2026-12-11: kifogás nélküli „nem ok” válasz (a naploTetel jelöli, core/friss-tenyellenorzes.js) — külön számoljuk
      if (it?.ures_kifogas) ures++;
      if (['javitva', 'gyanu', 'visszautasitva'].includes(it?.eredmeny)) reszletek.push(it);
    }
  }
  // 2026-11-02 (kód-átnézés): az agent üres sornál, időkorlátnál és hibánál is ír naplót → ezek látszanak, nem „NEM FUTOTT”.
  const megszakadt = ablakban.filter(n => n.megszakitva).length, hibas = ablakban.filter(n => n.hiba).length;
  const zavar = [megszakadt ? `⏱️ ${megszakadt}× időkorlát miatt megszakadt` : '', hibas ? `💥 ${hibas}× hibával állt le` : ''].filter(Boolean);
  if (!osszes) return `🕵️ Tény-ellenőrző: futott (${ablakban.length}×), de nem volt átnéznivaló cikk` + (zavar.length ? ` · ${zavar.join(' · ')}` : '');

  const tag = [`${osszes} cikk`];
  if (d.ok) tag.push(`✅ ${d.ok} rendben`);
  if (d.javitva) tag.push(`🔧 ${d.javitva} javítva`);
  // 11-05: a „⛔ javítás visszautasítva” félreérthető volt (nem a cikk hibás, hanem a gép JAVASOLT rossz javítást,
  // és a rendszer NEM engedte élő szövegre). A gyanúhoz senki nem nyúl → ezt is kimondjuk.
  if (d.gyanu) tag.push(`🙋 ${d.gyanu} gyanú (nem javítottuk)`);
  if (d.visszautasitva) tag.push(`⛔ ${d.visszautasitva} javítás-javaslatot nem engedtünk át`);
  if (d.kihagyva) tag.push(`⏭️ ${d.kihagyva} forrás olvashatatlan`);
  // 12-11: a kifogás nélküli „nem ok” válasz (ures_kifogas) nem hiba és nem gyanú — magától újra sorra kerül → nincs ⚠️
  const rossz = Math.max(0, d.ertelmezhetetlen - ures);
  if (ures) tag.push(`🔁 ${ures} újra sorra kerül (a gép konkrét hiba nélkül kifogásolt)`);
  if (rossz) tag.push(`⚠️ ${rossz} értelmezhetetlen válasz`);
  tag.push(...zavar);
  tag.push(`$${koltseg.toFixed(2).replace('.', ',')}`);

  const tiszta = s => String(s || '').replace(/[*_`[\]]/g, '').replace(/\s+/g, ' ').trim();
  // a javítás a legfontosabb (élő szöveg változott), utána a visszautasítás, végül a gyanú
  const rang = { javitva: 0, visszautasitva: 1, gyanu: 2 };
  const sorok = reszletek
    .sort((a, b) => rang[a.eredmeny] - rang[b.eredmeny])
    .slice(0, TENY_RESZLET_MAX)
    .map(it => {
      const cim = tiszta(it.cim || it.file || '?');
      const ok = tiszta(it.ok_hu).slice(0, 140);
      // 11-05: minden tétel elé a fajtája — eddig nem derült ki, melyik pont gyanú, melyik kivédett javítás
      const jel = { javitva: '🔧 javítva', visszautasitva: '⛔ nem engedtük', gyanu: '🙋 gyanú' }[it.eredmeny];
      return `  • ${jel} „${cim.length > 50 ? cim.slice(0, 49) + '…' : cim}”${ok ? ` — ${ok}` : ''}`;
    });
  if (reszletek.length > TENY_RESZLET_MAX) sorok.push(`  • …és még ${reszletek.length - TENY_RESZLET_MAX} (logs/factcheck_*.json)`);
  return [`🕵️ Tény-ellenőrző: ${tag.join(' · ')}`, ...sorok].join('\n');
}

/**
 * 🔁 Ismétlés-őr — hány készülő cikket fogott meg, mert már írtunk róla?
 *
 * MIÉRT KELL EZ A SOR (2026-08-25). A témaismétlés-őr beágyazása HÓNAPOK ÓTA
 * halott volt: a Google-kulcs kerete elfogyott, a hívás némán `null`-t adott,
 * az őr meg szó nélkül átváltott a durva tartalékra. Mérve: 15 ismert
 * ismétlésből 1-et fogott meg (7%). Végig ZÖLDNEK LÁTSZOTT.
 *
 * ⚠️ EZÉRT KÜLÖNBÖZTETÜNK MEG HÁROM ÁLLAPOTOT, nem kettőt:
 *     „nem futott"  — az őr el sem indult  → ⚠️, mert ez HIBA
 *     „nem volt"    — futott, nem talált    → csendes rendben
 *     „N ismétlés"  — futott és fogott      → mit hagyott ki, és mi helyett
 *
 * A „nem volt" és a „nem futott" kívülről EGYFORMÁN néz ki (mindkettő nulla),
 * és pont ez a különbségtétel hiányzott hónapokig.
 */
export function repeatLine(stats) {
  const s = (stats && typeof stats === 'object') ? stats : {};
  // 💤 2027-01-01: ünnepnapon (0 új hír, 0 új témaötlet) az őrnek nem volt dolga; ez nem hiba. Ha volt hír és nincs napló, AZ hiba.
  if (s.nemVoltMit === true) return '🔁 Ismétlés-őr: 💤 nem volt mit vizsgálni (nem jött új hír és új témaötlet)';
  const db = Number(s.skipped_repeat);
  const lista = Array.isArray(s.repeats) ? s.repeats : null;

  if (!Number.isFinite(db) || !lista) {
    return '🔁 Ismétlés-őr: ⚠️ NEM FUTOTT (nincs adat) — ez hiba, nézd meg a naplót';
  }
  if (!db) return '🔁 Ismétlés-őr: nem volt ismétlés (0)';

  const reszek = lista.slice(0, 3).map(r => {
    const cim = String(r?.cim || '?').slice(0, 44);
    const mar = String(r?.mar || '?').slice(0, 44);
    const p = Number(r?.pont);
    return `   • „${cim}"\n     helyett megvan: „${mar}"${Number.isFinite(p) ? ` (${p.toFixed(2)})` : ''}`;
  });
  const tobb = lista.length > 3 ? `\n   …és még ${lista.length - 3}` : '';
  return `🔁 Ismétlés-őr: ${db} cikk NEM jelent meg, mert már írtunk róla\n${reszek.join('\n')}${tobb}`;
}

/** ✍️ Hír-haszon szűrő (2026-12-28): amiből az olvasó semmit nem tud használni, abból nem készül cikk. */
export function uselessLine(lista) {
  const l = Array.isArray(lista) ? lista : [];
  const reszek = l.slice(0, 3).map(x => `   • „${String(x?.cim || '?').slice(0, 70)}"`);
  return `✍️ Hírszűrő: ${l.length} céges bejelentésből nem készült cikk, mert az olvasó nem tudna vele mit kezdeni\n${reszek.join('\n')}${l.length > 3 ? `\n   …és még ${l.length - 3}` : ''}`;
}

// ===================================================================
// 👥 LÁTOGATÓSZÁM (2026-08-28, user-döntés)
// ===================================================================
// A user panasza: „kapok napi jelentést, de amit küld, az nem releváns."
// A riport 14 sorából 7 egy fejlesztőnek szólt — és közben A LEGFONTOSABB
// SZÁM HIÁNYZOTT BELŐLE: hány látogató volt. Az adat hónapok óta megvan
// (memory/traffic-log.json), csak sosem került a jelentésbe.
//
// ⚠️ A DÁTUMOT NEM FELTÉTELEZZÜK. A Cloudflare-adat késhet, a CI is
// csúszhat — a naplóban lévő LEGFRISSEBB napot mutatjuk, és ha az nem
// tegnap volt, kiírjuk a dátumot. Egy „Tegnap: 67" felirat egy három napos
// adaton rosszabb, mint a semmi.
// ===================================================================

/** Egy nap belépőinek száma (a --report is így számol: minden útvonal). */
export function napiBelepok(rows) {
  if (!Array.isArray(rows)) return 0;
  return rows.reduce((s, r) => s + (Number(r?.visits) || 0), 0);
}

/**
 * @param {object} days  memory/traffic-log.json → days
 * @param {string} today YYYY-MM-DD (UTC)
 * @returns {string} a 👥 sor, vagy '' ha nincs elég adat
 */
export function visitorLine(days, today, szort = null) {
  if (!days || typeof days !== 'object') return '';
  const kulcsok = Object.keys(days).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort();
  if (!kulcsok.length) return '';

  const utolso = kulcsok[kulcsok.length - 1];
  const db = napiBelepok(days[utolso]);

  const tegnap = new Date(Date.parse(today + 'T00:00:00Z') - 86400e3).toISOString().slice(0, 10);
  const cimke = utolso === tegnap ? 'Tegnap' : utolso;

  // 7 napos átlag — csak ha van mihez viszonyítani (3 nap alatt félrevezető).
  const utolso7 = kulcsok.slice(-7);
  let atlag = '';
  if (utolso7.length >= 3) {
    const ossz = utolso7.reduce((s, k) => s + napiBelepok(days[k]), 0);
    atlag = ` (${utolso7.length} napos átlag: ${Math.round(ossz / utolso7.length)})`;
  }
  // 🤖 11-05: szétszórt robot JELZÉSE (core/szort-robot.js) — csak kiírja, semmit nem von le
  const toldalek = szortToldalek(szort && typeof szort === 'object' ? szort[utolso] : null, db);
  return `👥 ${cimke}: ${db} látogató${atlag}${toldalek}`;
}

/** 👥 A HETI riport látogató-sora: a napló (robotszűrt) utolsó 7 lezárt napja, a szétszórt robotok becslésével. '' ha kevés az adat. */
export function hetiLatogatok(days, szort) {
  const k = Object.keys(days || {}).filter(x => /^\d{4}-\d{2}-\d{2}$/.test(x)).sort().slice(-7);
  if (k.length < 7) return '';
  let ossz = 0, robot = 0;
  for (const n of k) { const db = napiBelepok(days[n]); ossz += db; robot += szortBecsles(szort?.[n], db); }
  return `👥 Látogatók a héten (${k[0].slice(5)}–${k[6].slice(5)}): *${ossz}*${robot ? ` — ebből ~${robot} gyanús robot, valódi kb. *${ossz - robot}*` : ''}`;
}

/**
 * Futott-e ma a témaismétlés-őr?
 *
 * ⚠️ KÉT FORRÁSBÓL, MERT AZ ŐR KÉT HELYEN DOLGOZIK (2026-08-30, hibavadászat).
 * A hívó eddig CSAK a `logs/writer_<ma>*.json` fájlokat nézte — azokat viszont
 * a HÍR-ÍRÓ készíti. Egy olyan napon, amikor csak útmutató születik (a
 * `guide-balance` / `guide-ideas` ágon), nincs writer-napló, és a riport
 * „⚠️ NEM FUTOTT — ez hiba"-t írt.
 *
 * ÉLESBEN MÉRVE 2026-08-30-án: a `memory/topic-dedup-log.json`-ban 4 mai
 * bejegyzés volt (mind `guide-*` forrásból), a riport mégis két EGYMÁSNAK
 * ELLENTMONDÓ sort adott, tizenöt sor távolságra:
 *     🔁 Ismétlődő téma kiszűrve: 4 (…)
 *     🔁 Ismétlés-őr: ⚠️ NEM FUTOTT (nincs adat) — ez hiba
 *
 * A hamis vészjelzés rosszabb a néma hibánál is: leszoktatja az embert arról,
 * hogy a ⚠️-t komolyan vegye.
 *
 * @param {{writerNaplok?: number, dedupMai?: number}} p
 */
export function orFutott({ writerNaplok = 0, dedupMai = 0 } = {}) {
  return Number(writerNaplok) > 0 || Number(dedupMai) > 0;
}

// ===================================================================
// A JELENTÉS ZÁRÓSORA (2026-10-12, user: „nem mentek ki a posztok facebookra
// és tiktokra sem! pedig telegram azt írta, hogy igen!!!!!")
// ===================================================================
// Élő eset 10-12: a jelentésben ott állt „🎬 REEL-ŐRSZEM: a videó-gyártás
// elbukott — Edge TTS … 403" és „⚠️ REEL-POSZTOLÓ: 1/2 poszt ELBUKOTT" — az
// utolsó sor mégis FELTÉTEL NÉLKÜL ezt mondta: „Minden megy magától. ✅".
// Aki csak a végét olvassa (mobilon ez látszik), az azt hiszi, minden kiment.
// Mostantól a zárósor számolja a hibajelző sorokat. A KRÓNIKUS leletek
// (🧩 kimenet-őr, ♻️ ismétlődő hiba) nem kimaradás, ezért nem számítanak.
// 🔴 FELTÖLTÉS + ÉLŐ-ŐRSZEM (2026-11-13). A 15:46-os futás deployja Cloudflare-503-mal bukott; a riportban ebből
// csak „🌐 ÉLŐ-ŐRSZEM: 1 lelet — FRESH_ARTICLE_DOWN” látszott, és NEM számított hibajelzésnek → a zárósor csak
// a TikTokot és a tesztet említette. Most: a bukott deploy saját 🔴 sort kap, az élő-őrszem kódjai magyarul.
/** A deploy-lépés kimenetele (steps.deploy.outcome) → 🔴 sor, ha bukott; különben üres. */
export function deployLine(outcome) {
  if (outcome !== 'failure') return '';
  return '🔴 FELTÖLTÉS BUKOTT: a Cloudflare 3 próbára sem fogadta el az új oldalverziót — a most kiadott cikkek a következő futásig 404-et adnak (a Facebook-posztjuk addig a sorban vár).';
}

/** Az élő-őrszem kódjai olvasható magyarul (ismeretlen kód → maga a kód). */
export const ELO_KOD_HU = {
  FRESH_ARTICLE_DOWN: 'a ma kiadott cikk nem érhető el az oldalon (404)',
  MODELL_ELTUNT: 'a videó- vagy fotószerkesztő egyik MI-modellje nem tölthető le',
};
/** memory/live-guard.json → riport-sor. A „cikk nem él” lelet 🔴 (hibajelzés), a többi 🌐 marad. */
export function eloOrszemLine(lg) {
  const p = Array.isArray(lg?.problems) ? lg.problems : [];
  if (!p.length) return '';
  const sulyos = p.some(x => ['FRESH_ARTICLE_DOWN', 'MODELL_ELTUNT'].includes(x?.code));
  const szoveg = p.slice(0, 2).map(x => ELO_KOD_HU[x?.code] || x?.code).join(', ') + (p.length > 2 ? '…' : '');
  return `${sulyos ? '🔴' : '🌐'} ÉLŐ-ŐRSZEM: ${p.length} lelet — ${szoveg}`;
}

const HIBA_JEL = /^\s*(⚠️|❌|🔴|🚨|⛔)|elbukott|ELBUKOTT|nem sikerült|leállt/;

/** Hány sor jelez valódi hibát? */
export function hibaSorok(sorok) {
  return (Array.isArray(sorok) ? sorok : []).filter(s => HIBA_JEL.test(String(s || '')));
}

/** A jelentés utolsó sora: ✅ csak akkor, ha egyetlen hibajelzés sincs fent. */
// A hibasor rövid neve a zárósorba („🎬 REEL-ŐRSZEM: a videó-gyártás…” → „REEL-ŐRSZEM”). 10-28: a zárósor csak
// a számot írta („3 hibajelzés fent”), és a Reel-hiba a 25 sor között elveszett (user: „szerintem nem írta a Telegram”).
const hibaNev = s => String(s || '').replace(/^[^\p{L}\p{N}]+/u, '').split(/\s*[:—]\s|\s+\(/)[0].trim().slice(0, 32);

export function zaroSor(sorok) {
  const hibak = hibaSorok(sorok);
  if (!hibak.length) return 'Minden megy magától. ✅';
  const nevek = [...new Set(hibak.map(hibaNev).filter(Boolean))];
  return `⚠️ Nem minden ment magától: ${hibak.length} hibajelzés — ${nevek.join(' · ')}. Fent a részletek.`;
}

// 🛟 TÉVES „KITALÁLT NÉV” KIFOGÁS FELÜLBÍRÁLVA (2026-11-06, user: „a hibák ne forduljanak többet elő”).
// Az ellenőrző (agents/ellenorzo) a logs/reviewer_*.json `nev_felulbiralva` tömbjébe írja, ha a bíró egy
// hivatalos forrásban álló / hiteles listás nevet kitaláltnak mondott, és a kód kivette a kifogást
// (core/biralo-forrasinfo.js). Csak akkor szól, ha volt ilyen — ilyenkor érdemes a nevet felvenni a
// website/tool-links.json-ba (hivatalos URL-lel), hogy a bíró már elsőre tudja.
export function nevVedesLine(naplok, now = Date.now(), oraAblak = 24) {
  const tol = now - oraAblak * 3600e3;
  const esetek = [];
  for (const n of Array.isArray(naplok) ? naplok : []) {
    const t = Date.parse(n?.started_at || '');
    if (!Number.isFinite(t) || t < tol || t > now + 3600e3) continue;
    for (const e of Array.isArray(n.nev_felulbiralva) ? n.nev_felulbiralva : []) if (e && Array.isArray(e.nevek)) esetek.push(e);
  }
  if (!esetek.length) return '';
  const nevek = [...new Set(esetek.flatMap(e => e.nevek))];
  const at = esetek.filter(e => e.dontes === 'PASS').length;
  const sorok = esetek.slice(0, 3).map(e => `   · ${e.nevek.join(', ')} — „${rovidCim(e.cim, 60)}” → ${e.dontes === 'PASS' ? '✅ a bírálaton átment' : '❌ más okból nem ment át'}`);
  return [`🛟 Ellenőrző: ${esetek.length}× téves „kitalált név” kifogást a kód felülbírált (${at} a bírálaton átment) — a név a hivatalos forrásban áll: ${nevek.join(', ')}. Ha új termék: vedd fel a website/tool-links.json-ba.`, ...sorok].join('\n');
}

// 🛟 NEM LÉTEZŐ IDÉZETRE ÉPÜLŐ KIFOGÁS FELÜLBÍRÁLVA (2026-12-03): a bíráló olyan szöveget kifogásolt
// („Duplicate "Table Table"”), ami nincs a cikkben (core/biralo-idezet.js). Az ellenőrző a logs/reviewer_*.json
// `idezet_felulbiralva` tömbjébe írja. Csak akkor szól, ha volt ilyen. Info-sor, nem hibajel.
export function idezetVedesLine(naplok, now = Date.now(), oraAblak = 24) {
  const tol = now - oraAblak * 3600e3;
  const esetek = [];
  for (const n of Array.isArray(naplok) ? naplok : []) {
    const t = Date.parse(n?.started_at || '');
    if (!Number.isFinite(t) || t < tol || t > now + 3600e3) continue;
    for (const e of Array.isArray(n.idezet_felulbiralva) ? n.idezet_felulbiralva : []) if (e && Array.isArray(e.idezetek)) esetek.push(e);
  }
  if (!esetek.length) return '';
  const at = esetek.filter(e => e.dontes === 'PASS').length;
  const sorok = esetek.slice(0, 3).map(e => `   · ${e.idezetek.map(q => `„${q}”`).join(', ')} — „${rovidCim(e.cim, 60)}” → ${e.dontes === 'PASS' ? '✅ a bírálaton átment' : 'más okból nem ment át'}`);
  return [`🛟 Ellenőrző: ${esetek.length}× olyan kifogást vett ki a kód, ami a cikkben NEM szereplő szövegre hivatkozott (${at} a bírálaton átment).`, ...sorok].join('\n');
}

/**
 * 🧯 A FÉK sora a napi Telegram-riportban (TÉNYKÖZPONT 0. fázis, 2026-11-12): hány útmutató-téma vár hivatalos súgóra,
 * mert az eszközének még nincs jóváhagyott, olvasható súgója (core/fek.js írja: memory/fek-allapot.json).
 * `allapot` = { at, db, eszkozok: { eszköz: db } } · `maNap` = 'YYYY-MM-DD' (UTC, mint a többi riport-sor).
 * CSENDES (null), ha nincs fájl / hibás a tartalma / db = 0 / az `at` nem a mai vagy tegnapi napé — a CI naponta 3-szor
 * fut, és a riport az első futás előtt is mehet, ezért a tegnapi állapot még friss; ennél régebbit nem állítunk.
 * SOSEM dob.
 */
export function fekLine(allapot, maNap) {
  try {
    const db = Number(allapot?.db);
    if (!allapot || typeof allapot !== 'object' || !Number.isFinite(db) || db <= 0) return null;
    const at = String(allapot.at || '').slice(0, 10);
    const ma = Date.parse(String(maNap) + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(at) || !Number.isFinite(Date.parse(at + 'T00:00:00Z')) || !Number.isFinite(ma)) return null;
    const tegnap = new Date(ma - 86400000).toISOString().slice(0, 10);
    if (at !== String(maNap) && at !== tegnap) return null;
    const nevek = eszkozFelsorolas(allapot.eszkozok);
    return `🧯 Fék: ${db} útmutató-téma vár hivatalos súgóra${nevek ? ` (${nevek})` : ''} — ezekről addig nem írunk.`;
  } catch { return null; }
}

/**
 * 🧭 A SÚGÓ-HORGONY sora a napi Telegram-riportban (TÉNYKÖZPONT 1d, 2026-11-14): hány útmutató-téma kapott hivatalos
 * súgócikket (azokat a súgóból írjuk), és hány nem — és mikor próbálkozunk velük újra (core/horgony-valasztas.js írja:
 * memory/horgony-allapot.json).
 * `allapot` = { at, probak, sikeres, sikertelen: [{ cim, eszkoz, ok, atmeneti? }] } · `maNap` = 'YYYY-MM-DD' (UTC) ·
 * `felfedezett` (nem kötelező) = a felfedezettSzamok() kimenete: ha van, a sor mögé kerül az „Új súgó-forrás” mondat; ha az alap-sor
 * nincs (ma nem volt próba), a mondat önmagában áll.
 * Kétféle kudarc van: a TARTÓS (a téma miatt: nincs illő cikk, túl rövid cikk…) UJRAPROBA_NAP napot vár, az ÁTMENETI
 * (a súgó most nem volt elérhető) már a következő futásban újra próbálkozik — a sor ezt külön kimondja.
 * CSENDES (null), ha nincs fájl / hibás a tartalma / nem volt próba / az `at` nem a mai vagy tegnapi napé (a CI naponta
 * 3-szor fut, a riport az első futás előtt is mehet, ezért a tegnapi állapot még friss) / nincs mit mondani.
 * SOSEM dob.
 */
export function horgonyLine(allapot, maNap, felfedezett) {
  const sor = horgonyAlapSor(allapot, maNap);
  const mondat = ujSugoForrasMondat(felfedezett);
  if (!mondat) return sor;
  return sor ? sor + ' ' + mondat : mondat;   // ha az alap-sor nincs (ma nem volt próba), a mondat önmagában áll
}

/**
 * Az ÚJONNAN felfedezett súgó-forrású témák száma hostonként — a napi riport 🧭 sorának „Új súgó-forrás” mondatához
 * (súgókereső záró javítás, 11-18). EGYETLEN IGAZSÁGFORRÁS a téma maga (guides/guide-topics.json): a sikeres horgony-jegyzés
 * (`horgony.ok === true`, `horgony.at` az utolsó 24 órán belül) ÉS `official_sources[0].felfedezett === true`. A memory/horgony-allapot.json
 * nem jó forrás: minden próbás futás felülírja, így egy későbbi futás elnyelné a reggeli felfedezést.
 * Visszaad: { "<host>": darab } — a host `new URL(url).hostname` kisbetűvel, csak `^[a-z0-9.-]+$`; útvonal SOSEM kerül bele.
 * Jövőbeli / rossz dátum nem számít. SOSEM dob (hibás bemenetre {}).
 */
export function felfedezettSzamok(topics, most = Date.now()) {
  try {
    const db = new Map();   // Map: a „constructor” / „__proto__” nevű host sem szennyezi az objektum-prototípust
    for (const t of Array.isArray(topics) ? topics : []) {
      try {
        if (!t || typeof t !== 'object') continue;
        if (t.horgony?.ok !== true) continue;
        const ido = Date.parse(String(t.horgony.at || ''));
        const kor = Number(most) - ido;
        if (!Number.isFinite(ido) || !Number.isFinite(kor) || kor < 0 || kor > 86400000) continue;
        const f = t.official_sources?.[0];
        if (!f || f.felfedezett !== true) continue;
        const host = new URL(String(f.url)).hostname.toLowerCase();
        if (!/^[a-z0-9.-]+$/.test(host)) continue;
        db.set(host, (db.get(host) || 0) + 1);
      } catch { /* egy hibás téma kimarad */ }
    }
    return Object.fromEntries(db);   // a fromEntries saját tulajdonságot hoz létre (a „__proto__” sem öröklődik)
  } catch { return {}; }
}

/**
 * ÚJ SÚGÓ-FORRÁS mondat a 🧭 sorhoz (súgókereső 6): azok a hostok, amelyeknek a FELFEDEZETT (az eszköz saját hostján talált, nem
 * a jóváhagyott listás) súgócikkéhez az utolsó 24 órában rögzítettünk témát. Nem „először látott host”, hanem a friss
 * rögzítések hostonként (`felfedezett` = { host: téma-darab }, a felfedezettSzamok() adja). Legfeljebb 3 host (csökkenő darab, döntetlennél ábécé),
 * a többi „és még N”. Hiányzó/üres/hibás bemenet → '' (a sor betűre a régi). SOSEM dob.
 */
function ujSugoForrasMondat(f) {
  try {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return '';
    const hostok = Object.entries(f)
      .map(([h, n]) => [String(h), Math.floor(Number(n))])
      .filter(([h, n]) => /^[a-z0-9.-]+$/.test(h) && Number.isFinite(n) && n > 0)
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    if (!hostok.length) return '';
    const lista = hostok.slice(0, 3).map(([h, n]) => `${h} (${n} téma)`).join(', ');
    const tobb = hostok.length > 3 ? ` és még ${hostok.length - 3}` : '';
    return `🧭 Új súgó-forrás: ${lista}${tobb}.`;
  } catch { return ''; }
}

function horgonyAlapSor(allapot, maNap) {
  try {
    if (!allapot || typeof allapot !== 'object' || Array.isArray(allapot)) return null;
    const probak = Number(allapot.probak);
    if (!Number.isFinite(probak) || probak <= 0) return null;
    const at = String(allapot.at || '').slice(0, 10);
    const ma = Date.parse(String(maNap) + 'T00:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(at) || !Number.isFinite(Date.parse(at + 'T00:00:00Z')) || !Number.isFinite(ma)) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(maNap))) return null;
    const tegnap = new Date(ma - 86400000).toISOString().slice(0, 10);
    if (at !== String(maNap) && at !== tegnap) return null;

    const sikeres = Math.max(0, Math.floor(Number(allapot.sikeres) || 0));
    const bukasok = (Array.isArray(allapot.sikertelen) ? allapot.sikertelen : []).filter(x => x && typeof x === 'object' && !Array.isArray(x));
    if (!sikeres && !bukasok.length) return null;

    const nap = at === String(maNap) ? 'ma' : 'tegnap';
    if (!bukasok.length) return `🧭 Súgó-horgony: ${nap} ${sikeres} útmutató-téma kapott hivatalos súgócikket — ezek a súgóból íródnak.`;

    const darabok = {};
    for (const x of bukasok) { const n = String(x.eszkoz ?? '').trim(); if (n) darabok[n] = (darabok[n] || 0) + 1; }
    const nevek = eszkozFelsorolas(darabok);
    const atmeneti = bukasok.filter(x => x.atmeneti === true).length;
    const tartos = bukasok.length - atmeneti;
    const elso = `🧭 Súgó-horgony: ${sikeres} téma kapott hivatalos súgócikket, ${bukasok.length} nem${nevek ? ` (${nevek})` : ''} — `;
    if (!atmeneti) return elso + `azok ${UJRAPROBA_NAP} nap múlva újra próbálkoznak, addig más téma íródik.`;
    if (!tartos) return elso + 'a súgó most nem volt elérhető, a következő futásban újra próbálkoznak, addig más téma íródik.';
    return elso + `${tartos} közülük ${UJRAPROBA_NAP} nap múlva próbálkozik újra, ${atmeneti} (átmeneti hiba) már a következő futásban; addig más téma íródik.`;
  } catch { return null; }
}

// 🛡️ CSALÁS-FIGYELŐ SOR (2026-11-27, csalás-figyelő 10. rész; spec 8.8). Forrás: memory/csalas-guard.json — a hírgyűjtő
// (figyelo_*: utolsó futás jelöltjei, csalásai, eldobott tételei, besoroló-hibája) és a kép-lépés (kep_hibak) őrszeme —,
// a ma megírt csalás-hírek címe, és a mai writer-naplók csalas_hiba-ja (megíratlan, mert a sablon-/kép-őr kétszer is
// hibát talált; a vázlat marad). „NEM FUTOTT”: a hírgyűjtő 24 órája nem írt figyelo_at-et (a feltétel nélküli lépés
// kimaradt — 11-05-i tanulság). Sorok tömbje: a zárósor (hibaSorok) soronként keres hibajelet.
export function csalasLine(guard, maiCsalasCimek = [], now = Date.now(), { be = CSALAS_FIGYELO_BE, irasHibak = [] } = {}) {
  if (!be) return ['🛡️ Csalás-figyelő: kikapcsolva'];
  const g = guard && typeof guard === 'object' ? guard : {};
  const at = Date.parse(g.figyelo_at || '');
  if (!Number.isFinite(at) || now - at > 24 * 3600000) {
    return ['🛡️ Csalás-figyelő: ⚠️ NEM FUTOTT az elmúlt 24 órában (a hírgyűjtő nem írta az őrszemet) — nézd meg a CI hírgyűjtő lépését'];
  }
  const cimek = Array.isArray(maiCsalasCimek) ? maiCsalasCimek.filter(Boolean) : [];
  const sorok = [`🛡️ Csalás-figyelő: ${Number(g.figyelo_jelolt) || 0} új tétel · ${Number(g.figyelo_csalas) || 0} csalás · ${cimek.length} megírva`];
  for (const c of cimek.slice(0, 3)) sorok.push(`   ✅ ${rovidCim(c)}`);
  for (const e of (Array.isArray(g.figyelo_eldobva) ? g.figyelo_eldobva : []).slice(0, 3)) {
    sorok.push(`   eldobva: ${rovidCim(e?.cim || '?', 60)}${e?.ok ? ` — ${String(e.ok).slice(0, 80)}` : ''}`);
  }
  if (g.figyelo_hiba) sorok.push(`⚠️ Csalás-besoroló hiba: ${String(g.figyelo_hiba).slice(0, 120)} (a tételek a következő futásban újra jönnek)`);
  const ih = Array.isArray(irasHibak) ? irasHibak : [];
  if (ih.length) sorok.push(`⚠️ Csalás-hír: ${ih.length} vázlatot nem sikerült megírni (a vázlat marad) — ${String(ih[0]?.hiba || '').slice(0, 90)}`);
  const kh = Array.isArray(g.kep_hibak) ? g.kep_hibak.length : 0;
  if (kh) sorok.push(`   🖼️ képhiba: ${kh}`);
  return sorok;
}

// ✉️ HÍRLEVÉL-SOR (2026-11-29). Forrás: memory/hirlevel-guard.json — a core/hirlevel.js --send írja, ha TÉNYLEG
// küldeni próbált (kiment / hiba / kevés hír). Mért ok: 11-29-én a Kit 401-et adott („Authentication Failed”), és ez csak
// a CI-naplóban látszott — a Telegram-riport és a zárósor néma maradt. 24 óránál régebbi állapot → nincs sor
// (a hírlevél hetente egyszer megy; a heti napon kívül nincs mit mondani). A ⚠️ a zárósor hibái közé kerül (hibaSorok).
export function hirlevelLine(guard, now = Date.now()) {
  const g = guard && typeof guard === 'object' ? guard : null;
  const at = Date.parse(g?.at || '');
  if (!g || !Number.isFinite(at) || now - at > 24 * 3600000) return null;
  if (g.eredmeny === 'kiment') return `✉️ Hírlevél KIMENT: „${rovidCim(String(g.targy || '?'), 70)}”${g.kampany ? ` (Kit ${g.kampany})` : ''}`;
  if (g.eredmeny === 'várakozik') return '⏳ Hírlevél: a heti cikk még nem élt az oldalon — a következő futás küldi';
  if (g.eredmeny === 'kevés hír') return `⚠️ Hírlevél NEM ment ki: a heti cikkben csak ${Number(g.hirDb) || 0} hír-alcím (legalább 3 kell) — a következő futás újra próbálja`;
  const hiba = String(g.hiba || 'ismeretlen hiba');
  const kulcs = /\b401\b|Authentication Failed|Unauthorized/i.test(hiba)
    ? ' — a Kit nem fogadja el a kulcsot: új API-kulcs kell (app.kit.com → Settings → Developer), majd a KIT_API_KEY titok cseréje (GitHub + Worker)'
    : ' — a következő futás újra próbálja';
  return `⚠️ Hírlevél NEM ment ki: ${hiba.slice(0, 90)}${kulcs}`;
}
