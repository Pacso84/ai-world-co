// 🧭 „Melyik AI való neked?” 1 perces kvíz (/wizard) — KIKAPCSOLVA 2026-12-08.
//
// User-döntés (külső átnézés a Rólunk oldalról): „a kvízt szüntessük meg! mert ez olyasmi ajánlásnak tűnik
// a végeredmény!” — a kvíz eredménye egy konkrét MI-eszközt „ajánlott”, ami termékajánlásnak hat.
//
// KI (false) mellett a build (website/build.js):
//   • NEM írja ki a /wizard oldalt (en/hu/es), és a sitemapbe sem teszi;
//   • kiveszi a linkjét a Rólunk oldalról, a szótár aljáról és minden útmutató „Tovább” sávjából;
//   • a régi /wizard címet 301-gyel a /tools oldalra küldi (az felel ugyanarra a kérdésre, ajánlás nélkül).
// Visszakapcsolás CSAK user-döntéssel. Őr: core/kviz.test.js.

export const KVIZ_BE = false;
export const KVIZ_ATIRANYITAS = 'tools';
