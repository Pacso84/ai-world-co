// ===================================================================
// SEO-ÍRÓ v3 — egy cikk teljes köre (2026-12-27)
// ===================================================================
// User 12-27: „ellenőrizd a seo írót, nem nagyon vagyok vele megelégedve!” → „legyen jobb és minőségibb a seo-nk!”
// MÉRVE (1098 cikk): 1. új cikknél még nincs kulcsszó, ezért a cikkcím első 4 szava volt a Google-mag
// („ask questions across a”) → 12-06 óta 142 címből 95 valódi keresés NÉLKÜL készült; 2. ahol volt keresés,
// a cím ritkán használta (új: 47-ből 13); 3. a döcögős címet semmi nem fogta meg
// („What Is Google's Gemini Neon and Helium?”); 4. a leírások 18%-a „Learn how/what…”.
//
// A KÖR: kulcsszavak (AI) → Google-javaslatok ezekre → 3 címjelölt + leírás (AI) → kód-kapuk →
//        szerkesztő-bíró (AI) választ vagy visszadob → legfeljebb 1 újraírás → különben a cikk saját címe marad.
// Tiszta logika: a hívások (kerdez, javaslat) kívülről jönnek, ezért hálózat nélkül tesztelhető.
// ===================================================================

import { seoKapuk, cimEgyediKapu, CIM_MIN, CIM_MAX, LEIRAS_MIN, LEIRAS_MAX } from './seo-kapuk.js';
import { hasznosKeresesek, javaslatMagok, NAVIGACIO_RX, IRO_VERZIO } from './seo-iro.js';
import { normal, OSSZEHASONLITAS_RX, TENY_RX, TILTOTT_RX } from './trend-kutato.js';

export { IRO_VERZIO };
export const MAG_DB = 4;
export const MAG_SZO = 5;
export const JELOLT_DB = 3;
export const KERESES_LISTA = 12;

const jsonBol = text => {
  const s = String(text || ''); const a = s.indexOf('{'), z = s.lastIndexOf('}');
  if (a < 0 || z <= a) return null;
  try { return JSON.parse(s.slice(a, z + 1)); } catch { return null; }
};
const cikkBlokk = b => `ARTICLE
Title: ${b.cim}
Subtitle: ${b.alcim}
In short: ${b.roviden}
Section headings: ${b.h2k.join(' | ')}
Text: ${b.torzs}`;

// ── 1. KULCSSZAVAK ──
export function magPrompt(b) {
  return `Which short Google searches would an everyday person type if this article is exactly what they need?

RULES:
- ${MAG_DB} searches, each 2-${MAG_SZO} words, lowercase, the way people really type (e.g. "chatgpt custom instructions", "summarize pdf with ai", "fake job offer email").
- Start with the most common wording of the main task or topic, then variations of it.
- If the article is about a named product, include the product name in at least two of them.
- Only what this article really answers. No prices, no comparisons, no "best".

${cikkBlokk(b)}

Respond ONLY with JSON: {"searches": ["...", "..."]}`;
}

/** A kulcsszó-válasz → használható Google-magok (rövid, nem tiltott, egyedi). */
export function magValasz(text) {
  const l = jsonBol(text)?.searches;
  const ki = [];
  for (const k of (Array.isArray(l) ? l : []).filter(x => typeof x === 'string').map(normal)) {
    const n = k.split(' ').filter(Boolean).length;
    if (n < 2 || n > MAG_SZO || ki.includes(k)) continue;
    if (OSSZEHASONLITAS_RX.test(k) || TENY_RX.test(k) || TILTOTT_RX.test(k) || NAVIGACIO_RX.test(k)) continue;
    ki.push(k);
    if (ki.length >= MAG_DB) break;
  }
  return ki;
}

/** Amelyik magra a Google legalább 3 javaslatot ad, az maga is valódi keresés → a saját javaslatai elé kerül (a googleJavaslatok kihagyja). */
export function magokIs(talalat) {
  const db = new Map();
  for (const t of talalat || []) if (t.mag && normal(t.kifejezes).includes(normal(t.mag))) db.set(t.mag, (db.get(t.mag) || 0) + 1);
  return [...[...db].filter(([, n]) => n >= 3).map(([mag]) => ({ kifejezes: mag, mag })), ...(talalat || [])];
}

/** A javaslatok magonként felváltva (eddig az első mag kitöltötte az egész listát). */
export function felvaltva(talalat) {
  const cs = new Map();
  for (const t of talalat || []) { if (!cs.has(t.mag)) cs.set(t.mag, []); cs.get(t.mag).push(t); }
  const ki = [], sorok = [...cs.values()];
  for (let i = 0; sorok.some(s => i < s.length); i++) for (const s of sorok) if (s[i]) ki.push(s[i]);
  return ki;
}

// ── 2. CÍMJELÖLTEK ──
export function jeloltPrompt(b, { keresesek = [], hibak = [] } = {}) {
  return `You write the Google/Bing result (title + description) for one article on AI World HQ, plain-language AI news and how-to guides for everyday people. The reader sees ten results and gives each one second. Yours must be the one that clearly answers what they typed.

STEP 1 - target_search: ${keresesek.length
    ? 'from the list of real searches below, pick the ONE this article answers most fully and copy it exactly. If none of them is truly what the article is about, use "".'
    : 'use "" (no search data for this article).'}
STEP 2 - titles: write ${JELOLT_DB} clearly different candidates.
- ${CIM_MIN}-${CIM_MAX} characters each. A sentence or headline a good human editor would sign: natural word order, correct grammar, understandable on its own.
- If target_search is not "", every title contains its important words, as early as natural English allows. Never bend the grammar to fit them.
- Name the concrete result or topic. Keep every product name that is in the article title.
- Do not narrow, widen or change what the article is about. Do not glue two topics together with "and" unless the article is equally about both.
- News says what happened. A how-to teaches, so its title starts with "How to" or with the task as a verb ("Summarize a PDF with Grok"), even when the search is a question like "can grok summarize pdf"; never a bare claim like "Grok Can Summarize a PDF".
- A weekly roundup names two of its stories.
- We are an independent site: never write "official", "official guide" or anything that sounds like the company itself is speaking.
STEP 3 - meta_description: ${LEIRAS_MIN}-${LEIRAS_MAX} characters, one or two sentences. First the answer or the concrete result, then one specific detail from the article that a competitor would not have. Never start with "Yes", "Learn", "See how", "Discover", "Find out", "This article" or "A guide".
STEP 4 - keywords: 5-8 realistic searches.

ALWAYS:
- Use only facts stated in the article; promise nothing it does not deliver. An example in the article is not a typical result. A company's own claim or test result is credited ("Google says...").
- Never write "the source": name the company. No "coming soon" and no future tense with a date: the result stays online for months. Every number must be in the article.
- no prices, no plan prices, no credit counts, no dollar amounts.
- no comparisons and no superlatives: never "best", "vs", "versus", "better than", "compared", "alternative", "top 5", "#1".
- No exclamation marks, no ALL CAPS words, no "secret", no "our guide", no brand suffix. American English spelling.
${keresesek.length ? `\nREAL SEARCHES people type into Google and Bing (most useful first):\n${keresesek.map(k => '- ' + k).join('\n')}\n` : ''}${hibak.length ? `\nYOUR PREVIOUS ANSWER WAS REJECTED. Fix every problem:\n${hibak.map(h => '- ' + h).join('\n')}\n` : ''}
${cikkBlokk(b)}

Respond ONLY with JSON: {"target_search": "...", "titles": ["...", "...", "..."], "meta_description": "...", "keywords": ["..."]}`;
}

export function jeloltValasz(text, keresesek = []) {
  const j = jsonBol(text);
  const cimek = (Array.isArray(j?.titles) ? j.titles : []).filter(c => typeof c === 'string' && c.trim()).map(c => c.trim());
  const leiras = typeof j?.meta_description === 'string' ? j.meta_description.trim() : '';
  if (!cimek.length || !leiras) return null;
  const cel = normal(j.target_search || '');
  return {
    cel: keresesek.map(normal).includes(cel) ? cel : '',      // csak a VALÓDI listából való keresés számít
    cimek: [...new Set(cimek)].slice(0, JELOLT_DB), leiras,
    keywords: (Array.isArray(j.keywords) ? j.keywords : []).filter(k => typeof k === 'string' && k.trim()).map(k => k.trim())
  };
}

const TOLTELEK = new Set(['a', 'an', 'the', 'to', 'in', 'on', 'of', 'for', 'with', 'and', 'or', 'from', 'by', 'at', 'is', 'are', 'do', 'does',
  'can', 'you', 'your', 'my', 'i', 'it', 'how', 'what', 'free', 'app', 'ai', 'online', 'example', 'examples', 'using', 'use']);
const to = w => w.replace(/(ies)$/, 'y').replace(/(?<=\w{3})(ing|ed|es|s|e)$/, '');

/** A választott keresés fontos szavai benne legyenek a címben (ragozás-tűréssel). */
export function celKapu(cim, cel) {
  if (!cel) return [];
  const c = new Set(normal(cim).replace(/[^a-z0-9+. ]+/g, ' ').split(/\s+/).map(w => to(w.replace(/\.$/, ''))));
  const hiany = cel.split(' ').filter(w => w && !TOLTELEK.has(w) && !c.has(to(w)));
  return hiany.length ? [`CELKERESES: a cím nem tartalmazza a választott keresés szavait (${hiany.join(', ')}) — „${cel}”`] : [];
}

// ── 3. SZERKESZTŐ-BÍRÓ ──
export function biroPrompt(b, { cimek, leiras, cel }) {
  return `You are the strict copy chief of a consumer tech site. Choose the title that goes into the search results for this article.

REJECT a title if any of these is true:
- the grammar is wrong, or it reads like a list of keywords (e.g. "What Is Google's Gemini Neon and Helium?" - two things with "Is"; "What Makes a Chatbot Feel Human and the AI Avatar Agent" - two unrelated halves);
- a person who has not read the article would not understand what they get;
- it is a how-to but the title is a bare claim instead of the task;
- it could be read as an official page of the company (we are independent);
- it promises something else, more, or something narrower than the article delivers;
- it uses an unexplained insider word where the article has an everyday one.
Among the rest choose the one an everyday person searching for ${cel ? `"${cel}"` : 'this topic'} would most likely click: clear, specific, natural.

Judge the description too: it must be true to the article, concrete and grammatical; a company's claims are credited to it, and an example is not sold as a typical result.

TITLES
${cimek.map((c, i) => `${i + 1}. ${c}`).join('\n')}
DESCRIPTION: ${leiras}

${cikkBlokk(b)}

Respond ONLY with JSON: {"best": <number of the best title, or 0 if every title must be rejected>, "description_ok": true or false, "problems": ["short, concrete reason for each rejected title or description"]}`;
}

export function biroValasz(text, db) {
  const j = jsonBol(text);
  if (!j || !Number.isInteger(j.best) || j.best < 0 || j.best > db) return null;
  return { best: j.best, leirasOk: j.description_ok !== false, problemak: (Array.isArray(j.problems) ? j.problems : []).filter(p => typeof p === 'string').slice(0, 6) };
}

/**
 * Egy cikk köre.
 * @param kerdez  async (prompt) => ({ text, costUsd })
 * @param javaslat async (magok[]) => ({ talalat, hiba })   Google-javaslatok
 * @param javit   (szöveg) => szöveg (amerikai helyesírás)
 * @param regiCim a cím, amelynek a márkanevei nem tűnhetnek el (alap: a cikk címe)
 * @param elsoKeresesek a valódi Bing-keresések (heti kör) — a Google-javaslatok elé
 * @param sajatCim versenyezzen-e a cikk saját címe is (a heti Bing-körben nem: ott ÚJ cím kell)
 * @returns {{ok:true|false|null, v?, hibak, koltseg, keresesek, magok, cel}}  ok=null: nem jött érvényes válasz
 */
export async function seoKor({ b, cikkMd, regiCim = b.cim, regiLeiras, elsoKeresesek = [], sajatCim = true, elozoCim = '', foglalt = [], kerdez, javaslat, javit = s => s }) {
  let koltseg = 0;
  const hiv = async p => { const r = await kerdez(p); koltseg += r?.costUsd || 0; return r?.text; };
  let magok = magValasz(await hiv(magPrompt(b)));
  if (!magok.length) magok = javaslatMagok({ cim: b.cim });
  const { talalat = [] } = (magok.length && await javaslat(magok)) || {};
  const google = hasznosKeresesek(felvaltva(magokIs(talalat)), [b.cim, b.alcim, cikkMd].join(' '), KERESES_LISTA);
  const keresesek = [...new Set([...elsoKeresesek.map(normal), ...google])].slice(0, elsoKeresesek.length ? 18 : KERESES_LISTA);

  let hibak = [], utolso = null, valaszVolt = false;
  for (let kor = 1; kor <= 2; kor++) {
    const v = jeloltValasz(await hiv(jeloltPrompt(b, { keresesek, hibak })), keresesek);
    if (!v) continue;
    valaszVolt = true;
    v.leiras = javit(v.leiras); v.cimek = v.cimek.map(javit);
    const kapu = cim => seoKapuk({ cim, leiras: v.leiras, cikkMd, regiCim, regiLeiras }).concat(cimEgyediKapu(cim, foglalt));
    const jok = [], rosszak = [];
    for (const cim of v.cimek) { const h = kapu(cim).concat(celKapu(cim, v.cel)); h.length ? rosszak.push(...h.map(x => `"${cim}" → ${x}`)) : jok.push(cim); }
    // A cikk saját címe és a most élő keresőcím is versenyez (ha átmegy a kapukon): az új így nem lehet rosszabb náluk.
    const vanUj = jok.length > 0;
    if (sajatCim && vanUj) for (const c of [b.cim, elozoCim]) if (c && !jok.includes(c) && !kapu(c).length) jok.push(c);
    utolso = { seo_title: jok[0] || v.cimek[0], meta_description: v.leiras, keywords: v.keywords, cel: v.cel };
    if (!vanUj) { hibak = [...new Set(rosszak)].slice(0, 9); continue; }
    const biro = biroValasz(await hiv(biroPrompt(b, { cimek: jok, leiras: v.leiras, cel: v.cel })), jok.length);
    if (biro && biro.best && biro.leirasOk) {
      const cim = jok[biro.best - 1];
      return { ok: true, v: { ...utolso, seo_title: cim, cel: celKapu(cim, v.cel).length ? '' : v.cel }, hibak: [], koltseg, keresesek, magok };
    }
    hibak = biro ? ['SZERKESZTO: ' + (biro.problemak.join(' · ') || 'egyik cím sem elég jó')] : ['SZERKESZTO: nem jött érvényes bírálat'];
  }
  return { ok: valaszVolt ? false : null, v: utolso, hibak, koltseg, keresesek, magok };
}

export default { seoKor, magPrompt, magValasz, jeloltPrompt, jeloltValasz, biroPrompt, biroValasz, celKapu, felvaltva };
