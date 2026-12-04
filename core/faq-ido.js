// ===================================================================
// „MENNYI IDŐT VESZ IGÉNYBE?” — a GYIK idő-válasza az útmutató SAJÁT idejéből (2026-12-04)
// ===================================================================
//
// MIÉRT: a GYIK-blokk (website/build.js, 2026-07-11) az OLVASÁSI időt (read_time_minutes)
// írta ki az elvégzés idejeként („Kb. 6 perc — az útmutató 5 lépésből áll”), miközben a
// „Mielőtt elkezded” lista ugyanazon a lapon a VALÓDI elvégzési időt mondja („Nagyjából
// 10 perc”). Egy külső bírálat a Gemini-képes útmutatón vette észre; mérve: 188 útmutatóból
// 181-ben tér el a kettő. A fejléc „6 perc olvasás” címkéje helyes (az tényleg olvasás).
//
// A függvény az előkészület-szekció egyik FELSOROLÁS-sorából veszi ki az időt („About 10–15
// minutes”, „**Kb. 10 perc**”, „Unos 10 minutos”). Ha nincs ilyen sor, null → marad a régi
// (read_time) válasz. Tiszta függvény, hálózat nélkül.
// ===================================================================

// A szám a sorban BÁRHOL állhat („**Becsült idő:** Az első próbálkozásra számolj 5-10 percet”,
// „**Tiempo total aproximado:** reserva entre 5 y 10 minutos”). A MELLÉKNÉVI alak nem idő-igény:
// „a 5-minute video” (a kötőjel miatt nem illeszkedik), „egy 5 perces videó” (perc(?!es)).
const PERC = /(?<![\d.,])(\d{1,3})(?:\s*(?:[–—‑-]|to|or|és|vagy|y|o|a)\s*(\d{1,3}))?\s*(?:minutes?(?![\s-]+(?:video|clip|read|walk))|mins?\b|perc(?!es)|minutos?\b)/iu;

/**
 * @param {string} prepBody  az előkészület-szekció markdownja (bármely nyelven)
 * @returns {string|null}    pl. '10' vagy '10–15'; null, ha nincs időt mondó sor
 */
export function elvegzesiIdo(prepBody) {
  for (const sor of String(prepBody || '').split('\n')) {
    if (!/^\s*[-*•]\s+/.test(sor)) continue;                       // csak felsorolás-sor
    const sima = sor.replace(/^\s*[-*•]\s+/, '').replace(/\*\*|__|`/g, '').trim();
    const m = sima.match(PERC);
    if (!m) continue;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : null;
    if (!(a > 0 && a <= 180) || (b !== null && !(b > a && b <= 240))) continue;
    return b ? `${a}–${b}` : String(a);
  }
  return null;
}

// 🔌 A LAPOT SZÓ SZERINT ISMÉTLŐ GYIK-KÉRDÉSEK (2026-12-04, user: „rádbízom”).
// A GYIK 07-11 óta a „Kell valamit előkészítenem?” és a „Milyen hibákat kerüljek el?” válaszába a
// lap meglévő „Mielőtt elkezded” / „Gyakori hibák” szekcióját másolta be SZÓ SZERINT. Egy külső
// bírálat ezt felesleges ismétlésnek látta, és a Google 2023 augusztusa óta a GYIK-kiemelést csak
// kormányzati/egészségügyi oldalaknál mutatja — így haszna nincs, csak ismétel. KI; az idő- és az
// eszköz-kérdés marad (a blokk ≥2 kérdéssel továbbra is megjelenik). true = a régi viselkedés.
export const GYIK_ISMETLO_BE = false;

export default { elvegzesiIdo, GYIK_ISMETLO_BE };
