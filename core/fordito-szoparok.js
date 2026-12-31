// ===================================================================
// FÉLREFORDÍTOTT SZÓPÁROK (2026-12-31, user: „ami hiba van, mindenre legyen szabály”)
//
// Élő fordításban talált félrefordítások: ha az angolban ott a kifejezés, a fordításban a megadott rossz alak TILOS.
// A fordító a mentés előtt ellenőrzi (agents/translator/agent.js), a szabályt a promptjában is megkapja (szoparokPrompt).
// ÚJ HIBA: egy új sor ide (angol minta, nyelv, rossz alak, helyes alak, a valódi hibás mondat) — a teszt magától fut rá.
// ===================================================================
export const SZOPAROK = Object.freeze([
  { en: /\beveryday (?:\w+ )?(?:creators?|users?|people|makers?)\b/i, nev: 'everyday creators', l: 'es', rossz: /quienes (?:crean|usan|hacen|utilizan)[^.\n]{0,20} a diario/i, jo: 'los creadores de a pie', pelda: 'Para quienes crean contenido a diario, una foto puede encargarse' },
  { en: /\bbuilt-in integration\b/i, nev: 'built-in integration', l: 'es', rossz: /integraci[oó]n integrada/i, jo: 'integración ya incorporada', pelda: 'Un conector es una integración integrada' },
  { en: /^(?=[\s\S]*\baccents?\b)(?![\s\S]*\bdialects?\b)/i, nev: 'accent', l: 'hu', csakCim: true, rossz: /tájszólás/i, jo: 'akcentus', pelda: 'ezt jelentik a tájszólások a videóidban' },
  { en: /\brepositor(?:y|ies)\b/i, nev: 'repository', l: 'hu', rossz: /különleges tárhely|tárhely(?:et|re|ben)? klónoz/i, jo: 'repository (kódtár)', pelda: 'Nincs szükséged különleges tárhelyre vagy példafájlokra.' },
  { en: /\bhouse sitter\b/i, nev: 'house sitter', l: 'hu', rossz: /házfelügyelő/i, jo: 'aki vigyáz a lakásodra', pelda: 'mintha egy házfelügyelőnek kulcsot adnál' },
  { en: /\bmost (?:capable|advanced|powerful) (?:\w+ )?models? yet\b/i, nev: 'most capable models yet', l: 'hu', rossz: /leg\p{L}+ (?:\p{L}+ )?modell\p{L}* közé tartozik/iu, jo: 'az eddigi legjobb képességű modelljei', pelda: 'ez a páros az eddigi legfejlettebb modelljei közé tartozik videók' },
  { en: /\bdrafting stage\b/i, nev: 'drafting stage', l: 'hu', rossz: /tervezési szakasz/i, jo: 'a vázlatok készítése', pelda: 'elsősorban a tervezési szakaszhoz való' },
  { en: /\bcontact system\b|\bCRM\b/, nev: 'contact system', l: 'hu', rossz: /kapcsolattartó rendszer/i, jo: 'ügyfélnyilvántartás', pelda: 'kerül be a kapcsolattartó rendszeredbe' },
  { en: /\bthe shots\b/i, nev: 'the shots (video)', l: 'hu', rossz: /a témát, a beállításokat/i, jo: 'a felvételeket', pelda: 'A témát, a beállításokat és azt, hogy mit kell kihagyni' },
  { en: /\bimage prompts?\b/i, nev: 'image prompt', l: 'hu', rossz: /képes utasítás/i, jo: 'a képekhez írt utasítás', pelda: 'hosszabbak a képes utasításoknál' },
  { en: /\brequested clips?\b/i, nev: 'requested clip', l: 'hu', rossz: /igényelt klip/i, jo: 'a kért klip', pelda: 'az igényelt klipek átlagos hossza' },
  { en: /\bending in\b/i, nev: 'a file ending in .md', l: 'hu', rossz: /fájlra végződ/i, jo: '.md végű fájl', pelda: 'található `.md` fájlra végződjön' },
  { en: /\breview the result before you trust\b/i, nev: 'review the result before you trust it', l: 'hu', rossz: /bízd rá csak azután/i, jo: 'ellenőrizd az eredményt, mielőtt megbíznál benne', pelda: 'és bízd rá csak azután, hogy ellenőrizted' }
]);

const cim = s => (String(s || '').match(/^title:\s*(.*)$/m) || [])[1] || '';
/** A fordításban álló tiltott alak, vagy ''. Az en / fordítás a teljes markdown (címmel együtt). */
export function rosszSzopar(en, forditas, nyelv) {
  for (const p of SZOPAROK) {
    if (p.l !== nyelv) continue;
    const e = p.csakCim ? cim(en) : String(en || ''), f = p.csakCim ? cim(forditas) : String(forditas || '');
    const m = e && p.en.test(e) && f.match(p.rossz);
    if (m) return `${m[0]} → ${p.jo}`;
  }
  return '';
}
/** A promptba csak a cikkben tényleg előforduló kifejezések mennek. */
export const szoparokPrompt = (nyelv, en) => SZOPAROK.filter(p => p.l === nyelv && p.en.test(p.csakCim ? cim(en) : String(en || ''))).map(p => `- "${p.nev}" → "${p.jo}"`).join('\n');

// „minden hetedik videókérésen keresztülük érkezett” — a névutó kétszer; a -on/-en rag után csak „keresztül” állhat
export const kettosNevuto = s => (String(s || '').match(/\p{L}+(?:on|en|ön|án|én) keresztül(?:em|ed|ük|ünk|etek)(?!\p{L})/u) || [''])[0];

// SÚGÓCIKK CÍME: a megnevezett angol cikket az olvasó a címéről találja meg → az eredeti cím maradjon a fordításban is
const SUGOCIM = /\b(?:article|help page|guide),? (?:called |titled |named )?["“]([A-Z][^"”\n]{8,90}?)[.,]?["”]/g;
export const eltuntSugocim = (en, forditas) => [...String(en || '').matchAll(SUGOCIM)].map(m => m[1]).filter(c => !String(forditas || '').includes(c));
