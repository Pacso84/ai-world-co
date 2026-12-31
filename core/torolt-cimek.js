// ===================================================================
// 🧹 VÉGLEG TÖRÖLT CIKKEK CÍMLISTÁJA (2026-12-28, user: „sok fölösleges szemetet ne tároljuk a honlapunkon”)
// ===================================================================
// A cikk maga nincs meg sehol, csak a címe és a régi útvonala (core/torolt-cimek-adat.js). Két dologra kell:
//   1. A RÉGI LINK VÁLASZA — functions/_middleware.js: mindig 410 + barátságos lap; ha a cikk más címen él, gombbal. NEM a _redirects-ben: ott 2000 szabály a
//      plafon, 338 cikk × 3 nyelv × 2 alak egymaga 2028 lenne.
//   2. ISMÉTLÉS-ŐR — a hír- és az útmutató-író a törölt címekhez is hasonlít, így nem írja meg újra ugyanazt.
// Az utód nélkül LEVETT cikkek (content/withdrawn, 12-26 óta) is ide kerülnek 12-31 óta; a core/levett-cimek.js megszűnt.
// `hova`: 'article/<slug>' (a megmaradó, ugyanarról szóló útmutató: a lap gombja oda visz) vagy 'archive' | 'guides' (nincs utódja).
// 🔎 2026-12-31 (user: „nagyon sok van belőle”): utód nélkül eddig 301 ment a gyűjtőoldalra. A Google kifejezetten óv ettől
// („Don't redirect many old URLs to one irrelevant single URL” → soft 404), és 404-et vagy 410-et kér:
// developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes
// Hálózat és lemez nélküli modul: a Cloudflare-oldali kód is ezt tölti be.
import { TOROLT } from './torolt-cimek-adat.js';

const UT = /^(\/hu|\/es)?\/article\/([a-z0-9-]+?)(?:\.html)?\/?$/;

/** A két lap neve (website/build.js írja ki mindhárom nyelven): a cikk megszűnt / a cikk él, de más címen. */
export const MEGSZUNT_LAP = 'gone', UJ_CIM_LAP = 'moved';
/** A „más címen él” lap gombjának helyőrzője; a middleware cseréli a cikk rendes címére. */
export const UJ_CIM_HELY = '#uj-cim';

/**
 * Régi cikkcím → melyik lap menjen ki rá 410-es kóddal. ÁTIRÁNYÍTÁS NINCS (2026-12-31, user).
 * @param {object} lista       a törölt cikkek
 * @param {object} atnevezett  { régi-slug: mostani-slug } (a build /assets/regi-cimek.json fájlja)
 * @returns {{lap:string, uj:string|null}|null}  null: nem régi cikkcím
 */
export function regiCimLap(path, lista = TOROLT, atnevezett = {}) {
  const p = String(path || ''), sajat = p.match(/^(\/hu|\/es)?\/(?:gone|moved)(?:\.html)?\/?$/);
  if (sajat) return { lap: `${sajat[1] || ''}/${MEGSZUNT_LAP}`, uj: null };
  const m = p.match(UT);
  if (!m) return null;
  const nyelv = m[1] || '';
  const uj = Object.hasOwn(lista, m[2]) ? (lista[m[2]].hova.startsWith('article/') ? lista[m[2]].hova.slice(8) : null)
    : Object.hasOwn(atnevezett, m[2]) ? atnevezett[m[2]] : undefined;
  if (uj === undefined) return null;
  return uj ? { lap: `${nyelv}/${UJ_CIM_LAP}`, uj: `${nyelv}/article/${uj}` } : { lap: `${nyelv}/${MEGSZUNT_LAP}`, uj: null };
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
