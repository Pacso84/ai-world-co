// ===================================================================
// 🧹 VÉGLEG TÖRÖLT CIKKEK CÍMLISTÁJA (2026-12-28, user: „sok fölösleges szemetet ne tároljuk a honlapunkon”)
// ===================================================================
// A cikk maga nincs meg sehol, csak a címe és a régi útvonala (core/torolt-cimek-adat.js). Két dologra kell:
//   1. ÁTIRÁNYÍTÁS — functions/_middleware.js: a régi link ne hibaoldalra vigyen. NEM a _redirects-ben: ott 2000 szabály a
//      plafon, 338 cikk × 3 nyelv × 2 alak egymaga 2028 lenne.
//   2. ISMÉTLÉS-ŐR — a hír- és az útmutató-író a törölt címekhez is hasonlít, így nem írja meg újra ugyanazt.
// `hova`: 'archive' | 'guides' (gyűjtőoldal) vagy 'article/<slug>' (a megmaradó, ugyanarról szóló útmutató).
// Hálózat és lemez nélküli modul: a Cloudflare-oldali kód is ezt tölti be.
import { TOROLT } from './torolt-cimek-adat.js';

const UT = /^(\/hu|\/es)?\/article\/([a-z0-9-]+?)(?:\.html)?\/?$/;

/** A régi útvonal új helye (a nyelv megtartásával), vagy null, ha nem törölt cikk. */
export function toroltCel(path, lista = TOROLT) {
  const m = String(path || '').match(UT);
  if (!m || !Object.hasOwn(lista, m[2])) return null;
  return `${m[1] || ''}/${lista[m[2]].hova}`;
}

/** A törölt cikkek címei az ismétlés-őrnek (a heti összefoglalók nélkül: azok címe minden héten hasonló). */
export function toroltCimek(lista = TOROLT) {
  return Object.values(lista).map(x => x.cim).filter(c => c && !/^this week in ai\b/i.test(c));
}

/**
 * 🚪 ÉLŐ CIKK, AMIT SENKI NEM TUD MEGNYITNI (2026-12-29): kint van, de a címéről átirányítás visz el (törölt cikk, összevonás
 * vagy levétel címlistája). Élő eset: két útmutató a törölt párja címén ment ki, FB-re és TikTokra is. A kimenet-őr hívja.
 * @param {Iterable<string>} elok  az élő cikkek slugjai   @param {object[]} listak  { slug: … } átirányítás-listák
 */
export function elerhetetlenCikkek(elok, listak = [TOROLT]) {
  return [...elok].filter(s => listak.some(l => l && Object.hasOwn(l, s)));
}
