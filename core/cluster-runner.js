// ===================================================================
// ÖSSZEVONÓ FUTTATÓ — több hírből egy cikk
// ===================================================================
//
// USER-KÉRÉS (2026-08-18): „ne több nézőpontból legyen több cikk, hanem több
// hírből egy cikk."
//
// MIÉRT A core/-BAN (2026-08-19, user kérdésére): ez a rész eredetileg az
// agents/iro/agent.js-ben volt, ahol NEM lehet tesztelni — az agents/ alól
// tilos importálni, mert 21 agent feltétel nélkül hívja a main()-t, tehát a
// puszta import valódi pénzt költene és publikálna. Így épp az a 45 sor
// maradt fedezetlenül, ami NÉMÁN üres tömböt adhat örökre.
//
// Az AI-hívás és a lemezolvasás ezért PARAMÉTER. A modul maga nem tud sem a
// fájlrendszerről, sem az OpenRouterről — ezért végigjárható hálózat és pénz
// nélkül.
//
// A ROKONSÁGOT AI DÖNTI EL, mert gépi mércével nem megy: a ROKON Midjourney-ötös
// cím-hasonlósága 0,056, a FÜGGETLEN OpenAI-ötösé 0,022 — megkülönböztethetetlen.
// A korlátokat viszont NEM az AI szabja: azok a core/draft-clusters.js-ben élnek.
//
// ⚠️ ALAPSZABÁLY: BÁRMILYEN hiba → üres csoport, vagyis a MAI viselkedés
// (minden hír külön cikk). Az összevonás soha nem kötelező, csak lehetőség.
// ===================================================================

import { extractJsonArray } from './extract-json.js';
import { vazlatKivonat } from './forras-cache.js';   // 🔒 2026-11-03 a kivonat a privát tárban
import { parseClusterReply, MAX_CLUSTER } from './draft-clusters.js';

const SNIPPET_MAX = 180;   // a döntéshez a cím + pár sor elég; a tokent nem szórjuk

export const CLUSTER_SYSTEM_PROMPT = `You group tech-news items that are about THE SAME underlying story or product release.

Group items ONLY when a single article could cover them together without losing focus.
Do NOT group items just because they come from the same company or the same day.
Five unrelated announcements from one company are FIVE topics, not one.

Respond with {"groups": [...]}. Each group: {"theme": "<short specific shared topic>", "ids": ["<id>", ...]}.
- "theme" must name the actual shared subject (e.g. "Midjourney V8 release"), never a section name like "AI news".
- Include at most ${MAX_CLUSTER} ids per group, at least 2.
- Items that do not clearly belong with another item MUST be left out entirely.
- If nothing belongs together, respond with {"groups": []}.`;

// KAPU A MODELL UTÁN (12-31, 8. adag): az OpenAI víz- és áramméréséhez a modell „AI environmental impact research” címkével
// odahúzta a Microsoft „AI safety can't wait” írását — a cikkben egy szó sincs róla, a másik hír pedig elveszett. Két KÜLÖNBÖZŐ
// forrás híre csak akkor tartozik össze, ha az egyik CÍMÉNEK legalább egy jellemző szava a másik címében vagy kivonatában is ott van.
const KOZHELY = new Set('about after agent agents already also announces announcing app apps artificial assistant available best better business businesses company create does every first from have help helps here into introducing intelligence itself just know launch launches look make makes meet model models more most need needs news next now official only over people release releases says small some start that their them these they thing things this time today tool tools update updates using version want were what when where which while will with work works year your users team teams data could should must before being'.split(' '));
const jellemzo = s => new Set((String(s || '').toLowerCase().match(/[a-z0-9][a-z0-9.]{3,}/g) || []).map(w => w.replace(/\.$/, '').replace(/s$/, '')).filter(w => !KOZHELY.has(w) && !KOZHELY.has(w + 's')));
export function osszeTartozik(a, b) {
  if (a.source && a.source === b.source) return true;
  const egyik = (x, y) => { const m = jellemzo(y.title + ' ' + y.snippet); return [...jellemzo(x.title)].some(w => m.has(w)); };
  return egyik(a, b) || egyik(b, a);
}
/** A csoportból kiesik, ami egyetlen társához sem tartozik; kettő alatt nincs csoport. */
export function idegenekKi(groups, tetelek) {
  const t = new Map(tetelek.map(x => [x.id, x]));
  return groups.map(g => ({ ...g, ids: g.ids.filter(i => g.ids.some(k => k !== i && osszeTartozik(t.get(i), t.get(k)))) })).filter(g => g.ids.length >= 2);
}

/**
 * Melyik függőben lévő hírek szólnak ugyanarról?
 *
 * @param {object}   o
 * @param {string[]} o.ids        a függőben lévő draftok azonosítói (fájlnevek)
 * @param {(id:string)=>object} o.readDraft  egy draft beolvasása; DOBHAT, ha nincs meg
 * @param {Function} o.ask        a modell-hívó (core/ai-router.js `ask`-je)
 * @param {boolean} [o.enabled]   VÉSZKAPCSOLÓ — false esetén AI-hívás sincs
 * @returns {Promise<{groups: {theme:string, ids:string[]}[], costUsd: number}>}
 */
export async function clusterDrafts({ ids, readDraft, ask, enabled = true }) {
  const ures = { groups: [], costUsd: 0 };

  // 🔌 VÉSZKAPCSOLÓ. MIÉRT ITT: a core/ai-router.js NEM nézi az
  // agents.<név>.enabled mezőt — a config „enabled: false"-a magától SEMMIT nem
  // kapcsol ki. A háznál minden kill-switch kézzel van bekötve (vö.
  // agents/video/agent.js:49). Enélkül a mező csak dísz lenne.
  if (enabled === false) return ures;

  const lista = Array.isArray(ids) ? ids : [];
  if (lista.length < 2) return ures;             // egy hírt nincs mivel összevonni

  const tetelek = [];
  for (const id of lista) {
    try {
      const d = readDraft(id);
      tetelek.push({
        id,
        title: d?.title || '',
        snippet: String(vazlatKivonat(d) || '').slice(0, SNIPPET_MAX),
        source: d?._meta?.source_name || ''
      });
    } catch { /* olvashatatlan draft: kimarad a csoportosításból */ }
  }
  if (tetelek.length < 2) return ures;

  // A FORRÁS IS BEMEGY: ugyanazt a bejelentést több forrás is hozhatja — a
  // Claude Opus 5-öt három forrás jelentette be ugyanazon a napon, abból három
  // cikkünk lett. A kereszt-forrású csoportosítás így ingyen adódik.
  const felsorolas = tetelek.map(it =>
    `id: ${it.id}\n  source: ${it.source}\n  title: ${it.title}\n  summary: ${it.snippet}`
  ).join('\n\n');

  let valasz;
  try {
    valasz = await ask(
      `Group these ${tetelek.length} news items.\n\n${felsorolas}`,
      { agentName: 'cluster', systemPrompt: CLUSTER_SYSTEM_PROMPT, maxTokens: 2000, jsonMode: true }
    );
  } catch {
    return ures;                                  // hálózati hiba: írunk tovább, ahogy ma
  }
  if (!valasz) return ures;

  // A KÖLTSÉG AKKOR IS JÁR, HA A VÁLASZ SZEMÉT: a tokent kifizettük. Elnyelni
  // annyi lenne, mint eltitkolni a költést — a napi keret-őr pont ezen múlik.
  const costUsd = Number(valasz.costUsd) || 0;
  try {
    const groups = idegenekKi(parseClusterReply(extractJsonArray(valasz.text), tetelek.map(t => t.id)), tetelek);
    return { groups, costUsd };
  } catch {
    return { groups: [], costUsd };               // NEM okoskodunk: mai viselkedés
  }
}

export default { clusterDrafts, CLUSTER_SYSTEM_PROMPT };
