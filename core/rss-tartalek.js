// 📡 RSS-TARTALÉK LETÖLTÉS (2026-12-22) — a hírgyűjtő (agents/rss-scraper) második próbája, ha az rss-parser elbukik.
//
// MIÉRT VAN: 12-20 03:15 UTC óta a „Microsoft AI (hivatalos)” csatorna (news.microsoft.com/source/topics/ai/feed/)
// minden CI-futásban „Too many redirects”-tel bukott — a GitHub (USA) gépeiről a robot-azonosítónkra körbe-átirányít,
// böngésző-fejléccel ugyanonnan 200 (mérve: forras-proba.yml, run 51155629567). Helyből mindkettő 200.
// A tartalék eddig is a robot-azonosítóval kért → ugyanúgy bukott, és a hibáját el is nyelte.
//
// ⚠️ USER-SZABÁLY: „blokkot nem kerülünk meg” → böngésző-fejlécet CSAK az a csatorna kap, amelyiknél a user
// kifejezetten engedte (sources/rss-feeds.json `"bongeszoFejlec": true`). Az engedélyezett csatornák listája a
// tesztben rögzítve (core/rss-tartalek.test.js ENGEDELYEZETT) — új csatornát csak user-jóváhagyással szabad felvenni.
//   • microsoft-ai — user 12-22: „igen mehet így!”
import { BONGESZO_FEJLEC } from './forras-letoltes.js';

/** A régi (és az alapértelmezett) robot-azonosító a tartalék lekéréshez. */
export const ROBOT_UA = 'Mozilla/5.0 (compatible; AIWorldCo/1.0)';

/** A tartalék lekérés fejléce: böngésző-fejléc csak kifejezett engedéllyel, különben a robot-azonosító. */
export function tartalekFejlec(feedConfig) {
  if (feedConfig && feedConfig.bongeszoFejlec === true) {
    return { ...BONGESZO_FEJLEC, Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.8' };
  }
  return { 'User-Agent': ROBOT_UA };
}

/** Escape-eletlen & javítása (pl. Apple feed: „Invalid character in entity name”). */
export function entitasJavit(xml) {
  return xml.replace(/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/g, '&amp;');
}

/**
 * A hírcsatorna nyers XML-je, javított entitásokkal. Hibánál dob (HTTP-kód vagy a fetch hibája).
 * @param {{url:string, bongeszoFejlec?:boolean}} feedConfig
 * @param {typeof fetch} [fetchFn]
 */
export async function tartalekLetoltes(feedConfig, fetchFn = fetch) {
  const r = await fetchFn(feedConfig.url, { headers: tartalekFejlec(feedConfig), signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return entitasJavit(await r.text());
}

/** A két próba hibája egy sorban — eddig csak az elsőé látszott, a tartaléké elveszett. */
export function hibaSzoveg(elso, tartalek) {
  const a = (elso && elso.message) || String(elso);
  const b = tartalek ? ((tartalek && tartalek.message) || String(tartalek)) : '';
  return b && b !== a ? `${a} · tartalék: ${b}` : a;
}
