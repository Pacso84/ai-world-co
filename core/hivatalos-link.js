// ===================================================================
// AZ ÚTMUTATÓ „HIVATALOS OLDAL” LINKJE — a felirat és a cél egyezzen (2026-12-15)
//
// MIÉRT: saját link híján a cég általános oldala jött, de a gombon az eszköz neve maradt: a „↗ Meet · Hivatalos oldal”
// a https://ai.google-re vitt (Docs, Family Link, Project Genie ugyanígy). Most link híján a felirat is a cégé.
//
// A `ceg_eszkozok` (website/tool-links.json) azért KÜLÖN tábla, és nem a `tools`: a `tools` kulcsait hiteles terméknévként
// olvassa a hitelesség-bíró, a forrás-téma őr, a csempe-szabály és a súgó-felfedező — ott a „Meet” / „Docs” köznév téves
// találatot adna („Meet your new creative team”), egy új cím pedig új súgó-hostot nyitna. Itt csak link van.
// ===================================================================

/** Az eszköz SAJÁT hivatalos oldala, vagy null (cégre itt nincs visszaesés). */
export const sajatLink = (tool, company, tl) =>
  (tool && (tl?.ceg_eszkozok?.[company]?.[tool] || tl?.tools?.[tool])) || null;

/** @returns {{href: string, felirat: string} | null} az eszköz saját oldala, különben a cégé (cég-felirattal) */
export function hivatalosLink(tool, company, tl) {
  const s = sajatLink(tool, company, tl);
  if (s) return { href: s, felirat: tool };
  const c = company && tl?.companies?.[company];
  return c ? { href: c, felirat: company } : null;
}

/** Kell-e új sor a tool-links.json-ba? (nincs link, vagy az eszközről csak a cég általános oldala van meg) */
export function sajatLinkHianyzik(tool, company, tl) {
  if (!tool && !company) return false;
  const ignore = tl?.ignore || [];
  if (ignore.includes(tool) || ignore.includes(company)) return false;
  if (sajatLink(tool, company, tl)) return false;
  return !(tl?.companies?.[company] && (!tool || tool === company));
}

export default { sajatLink, hivatalosLink, sajatLinkHianyzik };
