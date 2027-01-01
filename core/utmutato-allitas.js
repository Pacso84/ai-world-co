// ÚTMUTATÓ ↔ SÚGÓ ŐR (2027-01-01, user: „minden egyes hibánál … egy szabály, hogy többet ne forduljon elő”).
// A core/forras-allitas.js szabályai csak HÍRRE futnak. Ezek az élő útmutatók és a hivatalos súgó összevetésekor talált
// VALÓDI hibák szabályai. A forrást igénylő szabály súgószöveg nélkül nem ítél. Ingyenes, MI-hívás nélkül fut:
// agents/ellenorzo (új útmutató) + core/javitas-kapu.js (gépi javítás után). Jelzése SCOPE_WIDER kódú = elutasít.
const torzs = md => String(md || '').replace(/^---[\s\S]*?\n---/, '');
const mondatok = md => torzs(md).split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
const van = (forras, re) => re.test(String(forras || ''));
const mind = (md, re) => mondatok(md).filter(m => re.test(m));

/** { id, mi: magyar leírás, uz: angol utasítás az átdolgozónak, fn(md, súgó) → a hibás mondatok } */
export const UTMUTATO_SZABALYOK = [
  { id: 'sugo-nem-garantal', mi: "a súgó szájába adott mondat: „nem garantálja, hogy minden szám pontos”",
    uz: "The help page does not say this. Give it as advice in your own words (\"It can still get a figure wrong\"), do not credit it to the help center:",
    fn: (md, s) => (!s || van(s, /guarantee/i) ? [] : mind(md, /\bhelp (?:center|page|article)\b[^.]*\b(?:says|notes|states|explains)\b[^.]*\b(?:cannot|can't|does not|doesn't) guarantee\b/i)) },
  { id: 'keppel-teli-pdf', mi: "azt írja, hogy a képekből álló PDF-et nem tudja olvasni, pedig a súgó szerint a képeket is elemzi",
    uz: "The help page says the tool can analyze text AND images in PDFs. Do not say it struggles with pages saved as pictures:",
    fn: (md, s) => (van(s, /analyze both text and images in PDFs/i) ? mind(md, /\bphoto of paper pages\b[^.]*\bstruggle to read\b/i) : []) },
  { id: 'mondat-kesik-video-rovidites', mi: "fordított tanács: ha a mondat túllóg a jeleneten, a videót rövidítteti",
    uz: "Shortening the video makes this worse. Tell the reader to start the audio earlier or shorten the sentence:",
    fn: md => mind(md, /\bsentence (?:finishes|ends|runs)\b[^.]*\bafter the scene\b[^.]*\bshorten the video\b/i) },
  { id: 'rendszergazdas-eszkoz-csaladnak', mi: "családi csoportnak ajánl olyan eszközt, amelyhez szervezeti rendszergazda kell",
    uz: "The help page requires an organization and an admin approval, so a family group cannot do this. Give an example the reader can really use:",
    fn: (md, s) => (van(s, /\badmin(?:istrator)?\b[^.]*\b(?:approves?|needs? to approve)\b/i) ? mind(md, /\bfamily or community groups on Teams\b/i) : []) },
  { id: 'inkognito-ugyanolyan', mi: "az inkognitócsevegést a szokásossal azonosnak írja, pedig nem használja a memóriát és nem készít fájlt",
    uz: "The help page lists differences (no existing memory, no files or code in the new experience). Name them instead of saying it behaves like any other chat:",
    fn: (md, s) => (van(s, /incognito chat won.t use/i) ? mind(md, /\bbehaves like any other chat\b/i) : []) },
  // — ÚJ SZABÁLY IDE —
];

/** @returns {string[]} "SCOPE_WIDER: …" jelzések */
export function utmutatoJelzesek(md, sugo = '') {
  return UTMUTATO_SZABALYOK.flatMap(s => { const l = s.fn(md, sugo); return l.length ? [`SCOPE_WIDER: ${s.uz} ${l.slice(0, 3).map(x => `"${String(x).slice(0, 160)}"`).join(' | ')}`] : []; });
}

export default { UTMUTATO_SZABALYOK, utmutatoJelzesek, mondatok, van, mind };
