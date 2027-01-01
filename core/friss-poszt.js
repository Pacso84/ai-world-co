// ===================================================================
// MUTAT-E A CIKKRE FRISS KÖZÖSSÉGI POSZT? (2027-01-01)
// ===================================================================
// MI VOLT A HIBA: a hétvégi útiterv-cikk Reelje 01-01 16:41-kor kiment a Facebookra („Full guide: …/article/<slug>”), a cikk
// este ismétlésként lekerült → a friss poszt linkje 410-et ad. Átirányítás nincs (user 12-31), ezért a levételnél kell figyelni:
// amíg a poszt friss, géppel nem kerül le a cikk. Később igen, akkor már alig nézi valaki a posztot.
// Kézi levételnél a core/levetel.js figyelmeztet.
// ===================================================================
export const FRISS_POSZT_NAP = 14;
const MEZOK = ['reel_at', 'fb_reel_at', 'csalas_reel_at', 'social_at'];

/** @returns {boolean} volt-e poszt a cikkről az utolsó FRISS_POSZT_NAP napban */
export function frissPoszt(meta, most = new Date().toISOString()) {
  const hatar = Date.parse(most) - FRISS_POSZT_NAP * 864e5;
  return MEZOK.some(k => Date.parse(meta?.[k]) >= hatar);
}

export default { frissPoszt, FRISS_POSZT_NAP };
