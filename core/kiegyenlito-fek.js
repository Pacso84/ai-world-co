// ===================================================================
// KIEGYENLÍTŐ-FÉK — horgony nélkül parkoló témák után nincs új kiegyenlítő téma (2026-12-07, parkolt pont)
// ===================================================================
//
// MIÉRT: a kiegyenlítő (agents/guide/agent.js --balance, a CEO IDLE-FILL lépése) a lemaradó cégekhez kér új
// útmutató-témát. A célt a legtöbb útmutatós cég adja, így a kis cégek (Brave, Z.ai, Kimi, MiniMax, Proton…)
// SOSEM érik el — a kiegyenlítő újra és újra témát kér nekik. Ezek súgója viszont szűk (RÉSZLEGES szint),
// a téma nem talál illő súgócikket (core/sugo-horgony.js: „nincs illő súgócikk”), és 14 naponként újrapróbálva
// parkol. 12-07-i mérés: 36 horgony nélkül parkoló téma, a Brave-nek 6 (1 kész útmutató mellett).
// Olcsó, de szemét: AI-hívás az ötletre + AI-hívás a hiábavaló horgony-keresésre, hétről hétre.
//
// SZABÁLY: ha egy cégnek már PARKOLT_MAX vagy több nyitott (todo) témája bukott el a horgony-keresésen,
// a kiegyenlítő ebben a körben NEM kér hozzá újat — előbb a meglévők kapjanak horgonyt (vagy maradjanak).
// A már parkoló témákat NEM bántja (14 naponként maguktól újrapróbálkoznak; ha a súgó bővül, átmennek).
// Tiszta függvény, nincs hálózat, nincs fájlírás.
// ===================================================================

export const PARKOLT_MAX = 2;

/** Horgony-keresésen elbukott, még nyitott téma? (a horgony-jegyzés: core/horgony-valasztas.js → t.horgony = { at, ok:false, … }) */
export function horgonyNelkulParkol(t) {
  return t?.status === 'todo' && t?.horgony?.ok === false;
}

/**
 * Azok a (normalizált) cégnevek, amelyekhez a kiegyenlítő most NE kérjen új témát.
 * @param {Array} topics  a guides/guide-topics.json `topics` tömbje
 * @param {(s:string)=>string} norm  cégnév-normalizáló (az agent normCompany-ja)
 */
export function kiegyenlitoFekCegek(topics = [], norm = s => String(s || '').trim().toLowerCase(), max = PARKOLT_MAX) {
  const db = new Map();
  for (const t of topics) {
    if (!t?.company || !horgonyNelkulParkol(t)) continue;
    const k = norm(t.company);
    db.set(k, (db.get(k) || 0) + 1);
  }
  return new Set([...db].filter(([, n]) => n >= max).map(([k]) => k));
}

export default { PARKOLT_MAX, horgonyNelkulParkol, kiegyenlitoFekCegek };
