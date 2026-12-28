// ===================================================================
// GYANÚS ÚTMUTATÓ-PÁROK — HETI LISTA TELEGRAMRA (2026-12-28)
// ===================================================================
// User (12-28): „igen, építsd be, hogy küldje el Telegramon a listát!” A heti automata összevonó
// (core/utmutato-osszevonas.js) szándékosan szigorú: a 12-28-án lemért 11 kézzel összevont párból egyet sem vont volna össze.
// Ez a modul a lazább gyanút (azonos feladat, akár más eszközzel) csak JELENTI: semmit nem töröl, nem ír át.
// A pár addig szerepel a heti listán, amíg össze nem vonjuk, vagy be nem kerül a „maradhat” listába:
//   content/osszevonas-maradhat.json → [["slug-a","slug-b"], …]
// Teljes lista bármikor: node core/utmutato-osszevonas.js --dry
// ===================================================================
import { azonosFeladat } from './feladat-ismetles.js';
import { hasonlo } from './utmutato-osszevonas.js';

export const MAX_LISTA = 10;
const kulcs = (a, b) => [a, b].sort().join('|');

/** Élő útmutatók ({slug, cim, tool, olv, torzs}) → [{a, b}], a hét összefoglalója és a „maradhat” párok nélkül. */
export function gyanusParok(utmutatok, maradhat = []) {
  const kihagy = new Set((Array.isArray(maradhat) ? maradhat : []).map(p => kulcs(p[0], p[1])));
  const u = (utmutatok || []).filter(x => x?.slug && !/^this-week-in-ai-/.test(x.slug));
  const ki = [];
  for (let i = 0; i < u.length; i++) for (let j = i + 1; j < u.length; j++) {
    const elso = /\b(?:getting|get) started\b/i;   // az „első lépések” cikkek eszközönként valóban mások
    if (elso.test(u[i].cim) || elso.test(u[j].cim) || kihagy.has(kulcs(u[i].slug, u[j].slug))) continue;
    const f = azonosFeladat(u[i].cim, [u[j].cim], { be: true });
    if (f || hasonlo(u[i], u[j])) ki.push({ a: u[i], b: u[j], pont: f?.score || 0.4 });
  }
  return ki.sort((x, y) => y.pont - x.pont);
}

const tiszta = s => String(s || '').replace(/[*_`\[\]]/g, '').trim();
/** A heti üzenet. Üres listánál is küldünk egy sort: a csend így hibát jelent, nem azt, hogy nincs mit nézni. */
export function gyanusUzenet(parok, hirParok = []) {
  // 📰 12-28: a hírek is (core/hir-ismetles.js) — a két Google Meet-cikk hónapokig állt kint, mert a lista csak útmutatót nézett.
  const hirResz = '\n\n' + (hirParok.length
    ? `📰 Hasonló hírek: ${hirParok.length} pár\n\n` + hirParok.slice(0, MAX_LISTA).map((p, i) => `${i + 1}. ${tiszta(p.a.cimHu || p.a.cim)}\n    ↔ ${tiszta(p.b.cimHu || p.b.cim)}`).join('\n')
    : '📰 Hasonló hírek: most nincs gyanús pár.');
  if (!parok.length) return '🔎 Hasonló útmutatók (heti lista): most nincs gyanús pár.' + hirResz;
  const sor = x => `${tiszta(x.cimHu || x.cim)} (${x.olv || 0} olvasó)`;
  return `🔎 Hasonló útmutatók (heti lista): ${parok.length} pár — semmit nem vontam össze.\n\n`
    + parok.slice(0, MAX_LISTA).map((p, i) => `${i + 1}. ${sor(p.a)}\n    ↔ ${sor(p.b)}`).join('\n')
    + (parok.length > MAX_LISTA ? `\n…és még ${parok.length - MAX_LISTA} pár.` : '')
    + hirResz
    + '\n\nAz olvasószám az utolsó 60 napra szól. Ha átnézetnéd, írd meg Claude-nak: „nézd át a hasonló cikkeket”.';
}
