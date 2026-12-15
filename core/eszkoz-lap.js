// ===================================================================
// MELYIK ÚTMUTATÓ-LAPRA? — /guides · /tools · /more-tools (2026-12-01)
// ===================================================================
// User 12-01: „külön kéne rakni az llm modeleket és a másik oldalra az egyébb
// útmutatókat!” → két fül az Eszközök oldalon: „🤖 MI-asszisztensek” (/tools)
// és „🎨 Kép, hang, videó és egyéb” (/more-tools).
//
// 🔑 A besorolás az útmutató SAJÁT ESZKÖZE szerint megy, NEM a cég szerint.
// Korábban a cég döntött, ezért a Google Photos-útmutató a Gemini mellett ült
// az „asszisztens” fejléc alatt, a Midjourney-é pedig az általános /guides-on.
// Eszköz nélkül a cég dönt; cég és eszköz nélkül → /guides.
//
// Az ismeretlen eszköz SOHA nem asszisztens (core/tool-kinds.js DEFAULT_KIND).
// Ezt a modult használja a szétosztás, a lap csoportosítása ÉS a cikkekbe írt
// gyűjtő-link — egy helyen dől el, hogy a link olyan horgonyra mutasson, ami
// a lapon tényleg létezik.
// ===================================================================

import { kindOf, KINDS } from './tool-kinds.js';

/** A második eszköz-lap útvonala (nyelvi előtag nélkül). */
export const MORE_UT = 'more-tools';

/** Ugyanaz a cég két néven ne adjon két szekciót. */
export const COMPANY_ALIAS = Object.freeze({ 'Perplexity AI': 'Perplexity', 'Google Labs': 'Google', 'Suno': 'Suno.ai' });

const tiszta = (s) => String(s == null ? '' : s).trim();

/**
 * @param {{company?: string, tool?: string}} g
 * @returns {'guides'|'tools'|'more'}
 */
export function utmutatoLapja(g) {
  const tool = tiszta(g?.tool);
  const company = tiszta(g?.company);
  const dontoNev = tool || company;
  if (!dontoNev) return 'guides';
  return kindOf(dontoNev) === KINDS.ASSISTANT ? 'tools' : 'more';
}

/**
 * A szekció kulcsa a lapon: /tools-on a cég (a `#c-<cég>` horgonyok miatt),
 * /more-tools-on az eszköz (üresnél a cég).
 * @param {{company?: string, tool?: string}} g
 * @param {'tools'|'more'} lap
 */
export function lapKulcs(g, lap) {
  const company = tiszta(g?.company);
  const nev = lap === 'more' ? (tiszta(g?.tool) || company) : company;
  return COMPANY_ALIAS[nev] || nev || 'Other';
}

export default { MORE_UT, COMPANY_ALIAS, utmutatoLapja, lapKulcs };
