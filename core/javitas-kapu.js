// ===================================================================
// ZÁRÓKAPU — GÉPI JAVÍTÁS UTÁN ÚJRA MINDEN SZABÁLY (2026-12-31, user: „lehet javítás automatikus, hogyha betartja
// ezeket a szabályokat” + „hibásan így ne menjenek ki a cikkek”)
//
// MI VOLT A RÉS: a kódos kapuk EGYSZER futottak, a cikk érkezésekor. Utána három gépi javító (nyitás-átíró,
// kitalálás-vágó, ellentmondás-javító) még átírta a szöveget, és azt már csak MI-bíró látta. A kint lévő cikket
// javító tény-ellenőrző és felújító pedig csak az árat, az ismert tévedést és a szerkezetet nézte.
// SZABÁLY: amit gép ír át, azon a kapuk újra lefutnak; a javítás nem hozhat be olyan hibát, ami előtte nem volt.
// Ingyenes (nincs MI-hívás). Bekötve: agents/ellenorzo, agents/fact-check, agents/iro/upgrade-howtos.js.
// ===================================================================
import { forrasHirJelzesek } from './forras-tema.js';
import { utmutatoJelzesek } from './utmutato-allitas.js';
import { utmutatoE } from './guide-kind.js';
import { arJelzes } from './ar-tilalom.js';
import { tevedesJelzes } from './ismert-tevedesek.js';
import { idegenIrasJelzes } from './idegen-iras.js';
import { blockingIssues, issueCode } from './auto-check-codes.js';

/** Az elutasító szöveg-szabályok jelzései egy cikkre. @returns {string[]} */
export function kapuHibak(markdown, data = {}, forras = '') {
  const md = String(markdown || '');
  return blockingIssues([
    arJelzes(md), tevedesJelzes(md, 'en'), idegenIrasJelzes(md),
    ...forrasHirJelzesek({ ...data, article_markdown: md }, forras || ''),
    ...(utmutatoE('', { ...data, article_markdown: md }) ? utmutatoJelzesek(md, forras || '') : [])
  ].filter(Boolean));
}

/** Amit a javítás HOZOTT BE: a régi szövegben még nem jelzett kódok. @returns {string[]} */
export function ujKapuHibak(regi, uj, data = {}, forras = '') {
  const volt = new Set(kapuHibak(regi, data, forras).map(issueCode));
  return kapuHibak(uj, data, forras).filter(h => !volt.has(issueCode(h)));
}

export default { kapuHibak, ujKapuHibak };
