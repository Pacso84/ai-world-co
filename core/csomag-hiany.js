// ===================================================================
// CSOMAG-HIÁNY ŐR (2026-12-29, user: „kellenek szabályok is, hogy ne forduljanak elő még egyszer!”)
//
// MI TÖRTÉNT: a júliusi hírek kézi átnézésénél három Google-cikk (Docs-megjegyzések, Docs-képek, Forms-kvíz) úgy
// tanította a funkciót, mintha bárkinek járna („a Google account is enough”), pedig a hivatalos bejelentés
// „Availability” része felsorolja, melyik csomagokban van benne. Az olvasó hiába keresi a gombot.
// Mérve a 66 élő Google Workspace-cikken: további 4 egy szót sem szólt a csomagokról.
//
// SZABÁLY: ha a forrás „Availability” része meghatározott csomagokhoz köti a funkciót, a cikknek legalább
// egyszer szólnia kell róla (csomagnév, vagy plan / edition / subscription / eligible) → PLAN_NOT_NAMED (elutasít).
// „Available to all Google Workspace customers” → nem korlátozott, csend. Forrásszöveg nélkül SOHA nem ítél.
// ===================================================================

const CSOMAG = /\b(?:Business (?:Starter|Standard|Plus)|Enterprise (?:Starter|Standard|Plus)|Education (?:Fundamentals|Standard|Plus)|Google AI (?:Pro|Ultra|Plus)|Frontline (?:Starter|Standard|Plus)|AI Expanded Access)\b/;
const CSOMAG_SZO = /\b(?:plans?|editions?|subscri(?:ption|ptions|ber|bers|be)|eligible)\b/i;
const RESZ = 700;

/** A forrás(ok) „Availability” részei, amelyek csomaghoz kötik a funkciót (üres, ha mindenkinek jár / nem derül ki). */
export function korlatozottReszek(forrasSzoveg) {
  return [...String(forrasSzoveg || '').matchAll(/\bAvailability\b:?\s+(?=(?:Business|Enterprise|Education|Consumer|Google Workspace)\b[^.]{0,40}:)/g)]
    .map(m => forrasSzoveg.slice(m.index, m.index + RESZ).split(/\bResources\b/)[0])
    .filter(r => CSOMAG.test(r));
}

/** Szól-e a cikk arról, hogy csomag kell hozzá? */
export const szolACsomagrol = markdown => CSOMAG.test(String(markdown || '')) || CSOMAG_SZO.test(String(markdown || ''));

/** Az Ellenőrző jelzése, vagy null. */
export function csomagHianyJelzes(markdown, forrasSzoveg) {
  const r = korlatozottReszek(forrasSzoveg);
  if (!r.length || szolACsomagrol(markdown)) return null;
  return `PLAN_NOT_NAMED: the source limits this feature to certain plans, but the article never says so. Source: "${r[0].replace(/\s+/g, ' ').slice(0, 320)}". `
    + 'Fix: add one sentence that names the plans, so readers know why they may not see the feature.';
}

export default { korlatozottReszek, szolACsomagrol, csomagHianyJelzes };
