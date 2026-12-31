// ===================================================================
// ELLENTMONDÁS-JAVÍTÓ (2026-12-28, user: „ezeknek a hibáknak is kell szabály!”)
//
// MI TÖRTÉNT: 156 novemberi–decemberi hírt vetettünk össze a tárolt forrásával. A kitalálás-vágó (core/iro-minoseg.js) csak
// azt keresi, ami NINCS a forrásban; átengedte azt, ami MÁST mond nála: „OpenAI saját értékelése” (valójában az Artificial
// Analysis mérte), „mindkét szemüveg kapható Koreában” (csak a Gentle Monster), „a GPT-Live-1.2 az ingyenes csomag alapmodellje”
// (a Quip változat az). Egy cikkben az író hangos gondolkodása is bent maradt („…paper stacked up... no, more than that”).
//
// A LÉPÉS: a modell megjelöli az ellentmondó mondatot, SZÓ SZERINTI forrás-bizonyítékot ad, és átírja a mondatot. A KÓD dönt:
// az idézet tényleg a forrásban van-e, és a javított mondat nem hozhat be olyan számot vagy nevet, ami sem a forrásban, sem az
// eredeti mondatban nincs. Ami nem igazolható, változatlan marad. Hiba esetén a cikk érintetlenül megy tovább.
// ===================================================================
import { forrasbanVan } from './iro-minoseg.js';
import { vanAr } from './ar-tilalom.js';
import { ELLENOR_FORRAS_MAX } from './iro-forras.js';

/** Kapcsoló: false → a lépés kimarad. */
export const ELLENTMONDAS_BE = true;
/** Ennyi igazolt, de nem javítható ellentmondástól a cikk visszamegy az írónak. */
export const MAX_JAVITATLAN = 2;

export const ELLENTMONDAS_PROMPT = `You compare an ARTICLE with its OFFICIAL SOURCE (the source may be cut off at the end). Report ONLY statements in the article that are WRONG according to the source:
- a different fact (who, what, where, which plan, product version, country, date, number, step, order)
- a statement credited to the wrong company or person, or a quote the person did not say that way
- something said to be available, certain or for everyone although the source says planned, limited or conditional
- "most", "first", "biggest", "easiest" or "only" where the source is weaker
Do NOT report: things merely absent from the source, simplified or shortened wording that is still true, advice, definitions, style.

For each one give:
- "s": the sentence, copied EXACTLY from the article (without a leading "- " or "> ")
- "q": the sentence or clause of the source that proves it wrong, copied EXACTLY, one continuous passage
- "fix": the same sentence with only the wrong part corrected, in plain American English. Keep everything that was right, keep the formatting. Use only facts from the source. No prices. Never mention "the source" or "the article".
Reply with ONE JSON object only: {"wrong":[{"s":"…","q":"…","fix":"…"}]}. If nothing is wrong: {"wrong":[]}.`;

// az író félbehagyja és kijavítja magát: „a few sheets of paper stacked up... no, more than that:”
const GONDOLKODAS = /(?:\.\.\.|…|\s—|\s–)\s*(?:no|wait|scratch that|hmm|or rather|correction)\s*[,:—–]\s?[^.!?\n]{0,80}|\b(?:scratch that|on second thought|let me (?:rephrase|correct (?:that|myself)|fix that))\b/i;
/** Az első mondatrész, ahol az író magával beszél; '' = nincs. */
export const hangosGondolkodas = md => (String(md || '').replace(/^.*(?:💬|🧪).*$/gm, '').match(GONDOLKODAS) || [''])[0].trim();

const jsonBol = t => { try { return JSON.parse(String(t || '').match(/\{[\s\S]*\}/)[0]); } catch { return null; } };
const lapos = s => String(s).toLowerCase().replace(/[’‘‑]/g, c => (c === '‑' ? '-' : "'"));
/** Mi az akadálya a javított mondatnak? '' = beengedhető. */
export function javitasHiba(volt, fix, forras) {
  const f = String(fix || '').trim(), v = String(volt).trim();
  if (f.length < 20 || f === v) return 'nincs javítás';
  if (f.length > v.length * 1.6 + 60) return 'túl hosszú';
  if (/\n/.test(f) || (f.match(/\*\*/g) || []).length % 2 || /[.!?:]["”*)]*$/.test(v) !== /[.!?:]["”*)]*$/.test(f)) return 'más forma';
  if (vanAr(f)) return 'ár';
  if (/\bthe (?:source|article)\b/i.test(f)) return 'forrásra utal';
  const ismert = lapos(forras + ' ' + v);
  // szám és tulajdonnév (mondat közbeni nagybetűs szó) csak ismert lehet
  const uj = (f.match(/[\p{L}\p{N}][\p{L}\p{N}.,'’‑-]*/gu) || []).slice(1).filter(w => /\d|^\p{Lu}/u.test(w))
    .map(w => lapos(w).replace(/(?:'s|[.,'-])+$/, '')).filter(w => w && !ismert.includes(w));
  return uj.length ? 'ismeretlen név vagy szám: ' + uj.slice(0, 3).join(', ') : '';
}

/** @returns {{md:string, javitott:{volt:string,lett:string}[], maradt:{s:string,ok:string}[], vissza:string[], koltseg:number}} */
export async function ellentmondasJavito({ md, forras = '', ask, be = ELLENTMONDAS_BE }) {
  const ki = { md, javitott: [], maradt: [], vissza: [], koltseg: 0 };
  if (!be) return ki;
  const g = hangosGondolkodas(md);
  if (g) ki.vissza.push(`The writer corrects itself in the published text: "${g}". Write the final sentence only.`);
  if (String(forras).trim().length < 300) return ki;
  try {
    const f = String(forras).slice(0, ELLENOR_FORRAS_MAX);
    const r = await ask(`OFFICIAL SOURCE:\n${f}\n\nARTICLE:\n${md}`, { agentName: 'guide', systemPrompt: ELLENTMONDAS_PROMPT, maxTokens: 3000, jsonMode: true, tiszta: true });
    ki.koltseg = r?.costUsd || 0;
    const lista = jsonBol(r?.text)?.wrong;
    if (!Array.isArray(lista)) return { ...ki, hiba: true };   // 12-31: nem történt vizsgálat → visszatartás
    const javitatlan = [];
    for (const x of Array.isArray(lista) ? lista : []) {
      const s = String(x?.s || '').trim(), fix = String(x?.fix || '').trim();
      if (s.length < 20 || ki.md.split(s).length !== 2) { ki.maradt.push({ s, ok: 'nem pontosan egyszer szerepel' }); continue; }
      if (!forrasbanVan(x.q, forras)) { ki.maradt.push({ s, ok: 'a bizonyíték nincs a forrásban' }); continue; }
      const hiba = javitasHiba(s, fix, forras);
      if (hiba) { ki.maradt.push({ s, ok: hiba }); if (hiba !== 'nincs javítás') javitatlan.push(`"${s.slice(0, 200)}" ↔ source: "${String(x.q).slice(0, 200)}"`); continue; }
      ki.md = ki.md.replace(s, () => fix);
      ki.javitott.push({ volt: s, lett: fix });
    }
    if (javitatlan.length >= MAX_JAVITATLAN) ki.vissza.push(...javitatlan.map(j => 'Contradicts the official source: ' + j));
    return ki;
  } catch { return { ...ki, hiba: true }; }
}

export default { ellentmondasJavito, hangosGondolkodas, javitasHiba, ELLENTMONDAS_BE, ELLENTMONDAS_PROMPT };
