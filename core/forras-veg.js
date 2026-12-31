// ===================================================================
// A LEVÁGOTT FORRÁS VÉGE (2026-12-31, forrás-összevetés 7. adag)
//
// MI TÖRTÉNT: a Gemini Live-hír forrásának legalján, lábjegyzetben áll, hogy az újdonság az Egyesült Királyságban és az
// EGT-ben egyelőre nincs; a Siri AI bejelentésének alján, hogy az EU-ban iPhone-on nem érhető el. A forrásból a promptba
// 9–12 ezer karakter fér, a cégek pedig a korlátokat az oldal VÉGÉRE teszik → se az író, se a bíró nem látta, és mindkét
// hír úgy ment ki, mintha itthon is használható lenne.
// Most a vágás a keret végén helyet hagy, és a levágott rész korlát-mondatait (hol, kinek, milyen feltétellel) odateszi.
// ===================================================================

export const VEG_CIMKE = ' [LIMITS STATED FURTHER DOWN THE PAGE:] ';
export const VEG_ARANY = 0.15;      // a keretnek legfeljebb ekkora részét kaphatják a végéről hozott mondatok
const MONDAT_MAX = 420;

// Erős: kizárás (hely, kor, nyelv). Ezek kapnak először helyet.
const EROS = /\b(?:excludes?|excluding|unavailable|(?:not|isn['’]t|aren['’]t) (?:\w+ )?(?:available|supported|offered)|not all (?:features|plans|countries|regions|languages)|only available|available only|at least 1[38]|18\+|under 1[38]|except (?:in|for))\b/i;
const GYENGE = /\b(?:available (?:in beta|on|in|to|with|for)|requires? (?:an?|the|a paid|at least)|(?:ask|asks|asking) (?:for )?your (?:permission|approval|confirmation)|subject to|usage limits?|supported (?:languages|countries|devices)|rolling out)\b/i;

const mondatok = s => s.split(/(?<=[.!?])\s+(?=[A-Z0-9"“•*])/).map(x => x.trim()).filter(x => x.length >= 15 && x.length <= MONDAT_MAX);

/** A szöveg legfeljebb `max` karakteren; ha vágni kell, a levágott rész korlát-mondatai a végére kerülnek. */
export function vagasVeggel(szoveg, max) {
  const s = String(szoveg ?? '');
  if (!(max > 0) || s.length <= max) return s;
  const hely = Math.floor(max * VEG_ARANY) - VEG_CIMKE.length;
  if (hely < 80) return s.slice(0, max);
  const eleje = s.slice(0, max), jeloltek = [...new Set(mondatok(s.slice(max - Math.floor(max * VEG_ARANY))))].filter(m => !eleje.slice(0, max - hely - VEG_CIMKE.length).includes(m));
  const ki = new Set();
  let marad = hely;
  for (const re of [EROS, GYENGE]) for (const m of jeloltek) if (!ki.has(m) && re.test(m) && m.length + 1 <= marad) { ki.add(m); marad -= m.length + 1; }
  if (!ki.size) return eleje;
  const veg = VEG_CIMKE + jeloltek.filter(m => ki.has(m)).join(' ');
  return s.slice(0, max - veg.length) + veg;
}
