// ===================================================================
// HETI ÖSSZEFOGLALÓ — BELSŐ LINKEK KÓDOS JAVÍTÁSA (2026-12-06)
// ===================================================================
// MI TÖRTÉNT: a „This Week in AI … (December 6, 2026)” cikkben a kaliforniai
// OpenAI-hír „Read the full story” linkje 404 volt — en/hu/es, és a vasárnapi
// HÍRLEVÉL is ezzel ment ki. A digest agent a HELYES slugot adta át, ami a
// slugify 70 karakteres vágása miatt csonka („…state-and-local-public-se”);
// az AI-író ezt „kijavította” a teljes szóra („…public-servants”). A prompt
// tiltja a kitalált URL-t, de a modell ezt nem érzi kitalálásnak.
//
// MEGOLDÁS: a kimenetben minden /article/<slug> linket összevetünk az ÁTADOTT
// címekkel. Pontos egyezés → marad. Ha egyetlen átadott slug a link előtagja
// (kötőjel-határon, hosszú slugnál szó közben is) vagy fordítva → visszaírjuk az átadottra. Kétértelmű vagy
// idegen link → NEM nyúlunk hozzá (nem találunk ki), csak jelezzük; azt a
// halott-link őr és a hitelesség-kapu kezeli.
// ===================================================================

const CIKK_LINK = /\]\(((?:https?:\/\/[^)\s/]+)?\/article\/)([a-z0-9-]+?)(\.html)?\)/gi;

function slugOf(url) {
  const m = String(url || '').match(/\/article\/([a-z0-9-]+?)(?:\.html)?\/?$/i);
  return m ? m[1].toLowerCase() : null;
}

/**
 * A rövid slug a hosszú előtagja. Rövid slugnál csak kötőjel-határon (az „a-one”
 * nem előtagja az „a-onex”-nek); ≥40 karakternél szó közben is — a slugify 70-nél
 * SZÓ KÖZBEN vág („…public-se”), és ekkora előtag már egyértelmű.
 */
const HOSSZU_ELOTAG = 40;
function elotag(rovid, hosszu) {
  return hosszu.length > rovid.length && hosszu.startsWith(rovid)
    && (hosszu[rovid.length] === '-' || rovid.endsWith('-') || rovid.length >= HOSSZU_ELOTAG);
}

/**
 * @param {string} md       az AI által írt heti cikk markdownja
 * @param {{url:string}[]} items  az AI-nak átadott cikkek (a digest collectWeek() kimenete)
 * @returns {{md:string, javitott:{rossz:string,jo:string}[], ismeretlen:string[]}}
 */
export function digestLinkJavit(md, items) {
  const javitott = [];
  const ismeretlen = [];
  if (typeof md !== 'string' || !md) return { md, javitott, ismeretlen };
  const atadott = new Set((Array.isArray(items) ? items : []).map(i => slugOf(i && i.url)).filter(Boolean));
  const out = md.replace(CIKK_LINK, (teljes, elo, slug, _html) => {
    const s = slug.toLowerCase();
    if (atadott.has(s)) return teljes;
    const jeloltek = [...atadott].filter(a => elotag(a, s) || elotag(s, a));
    if (jeloltek.length === 1) {
      javitott.push({ rossz: s, jo: jeloltek[0] });
      return `](${elo}${jeloltek[0]})`;
    }
    ismeretlen.push(s);
    return teljes;
  });
  return { md: out, javitott, ismeretlen };
}
