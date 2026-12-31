// ✍️ ÍRÓ-MINŐSÉG (2026-12-28, user: „az írót is kéne valamit vele csinálni, hogy jobb cikkeket írjon” → „rád bízom a döntést is”)
//
// MÉRÉS (11-28 – 12-28, 138 hír + 58 útmutató): a „What this means for you” 196/196 cikkben ugyanazzal a három
// olvasótípussal, a „You'll know it worked” 58/58 útmutatóban, átlag 5,7×; valódi mintaválasz 2/58-ban; és
// 9 pontot kapott olyan hír is, amiből az olvasó semmit nem tud használni (egy cég új irodája).
//
//   1. hirHaszon()    — írás ELŐTT: tud-e az olvasó bármit kezdeni a bejelentéssel? Ha nem, nem lesz belőle cikk.
//   2. valodiProba()  — megjelenés ELŐTT: az útmutató egyik példakérését tényleg lefuttatjuk, és a kapott választ
//                       KÓD teszi be szó szerint. A modell nem írhat „mintaválaszt” a fejéből.
//
// Mindkettő NYITVA bukik: ha a hívás nem sikerül, minden a régi úton megy tovább. Tiszta függvények, az `ask` kívülről jön.
import { vanAr } from './ar-tilalom.js';
import { ELLENOR_FORRAS_MAX } from './iro-forras.js';

export const HIR_HASZON_BE = true;     // ⏪ false = minden hír megíródik, mint 12-28 előtt
export const VALODI_PROBA_BE = true;   // ⏪ false = nincs valódi válasz az útmutatókban
export const VALASZ_MAX_SZO = 130;

function jsonBol(szoveg) {
  const s = String(szoveg || ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
const szavak = s => String(s || '').trim().split(/\s+/).filter(Boolean);

// ── 0. VAN-E ELÉG FORRÁS? ───────────────────────────────────────────
// 12-28 (user: „hallucinálni nem lehet a cikkekben”): 3 hír 19, 68 és 149 karakteres forrásból készült, mert az oldal
// nem töltődött le. Ennyiből az író csak kitalálni vagy üresen írni tud → nem ír. A legrövidebb valódi forrás 693 volt.
export const FORRAS_MIN_KAR = 300;
export const elegForras = szoveg => String(szoveg || '').replace(/\s+/g, ' ').trim().length >= FORRAS_MIN_KAR;

// ── 1. HÍR-HASZON ───────────────────────────────────────────────────
export const HIR_HASZON_PROMPT = `You decide whether an official company announcement deserves an article on a site for everyday people who use AI tools (home, study, small business, office work). Developers are not the audience.

Answer "write" if the source text itself contains at least ONE of these:
- something the reader can use, try, turn on, turn off or do differently now or on a stated date;
- a change that affects their privacy, safety, money, account or a tool they may already use;
- concrete findings, methods or explanations (specific facts, not slogans) that teach how AI works, fails or is best used.

Answer "skip" if it is mainly:
- a new office, hiring, a partnership, an award, funding, an event or a teaser without any specific feature;
- a vision or opinion piece, or marketing that stays general;
- a customer success story with nothing a reader could copy;
- release notes or infrastructure that only developers or large-company IT teams can use.

Judge the substance, not the headline. When you are truly unsure, answer "write".
Reply with ONE JSON object only: {"verdict":"write" or "skip","gain":"one plain sentence: what exactly the reader can do or learn, taken from the source; empty if skip","reason":"at most 15 words"}`;

/** @returns {{ir:boolean, haszon:string, ok:string, koltseg:number}} — hiba esetén ir:true (nyitva bukik). */
export async function hirHaszon({ cim, szoveg, ask, agentName = 'iro', be = HIR_HASZON_BE }) {
  const igen = { ir: true, haszon: '', ok: '', koltseg: 0 };
  if (!be || !String(szoveg || '').trim()) return igen;
  try {
    const r = await ask(`TITLE: ${cim}\n\nSOURCE TEXT:\n${String(szoveg).slice(0, 6000)}`, { agentName, systemPrompt: HIR_HASZON_PROMPT, maxTokens: 400, jsonMode: true });
    const koltseg = r?.costUsd || 0, j = jsonBol(r?.text);
    if (!j || !/^(write|skip)$/i.test(String(j.verdict))) return { ...igen, koltseg };
    const ir = !/^skip$/i.test(j.verdict);
    return { ir, haszon: ir ? String(j.gain || '').slice(0, 300) : '', ok: String(j.reason || '').slice(0, 160), koltseg };
  } catch { return igen; }
}

/** Az író promptjába: mire építse a cikket. */
export const haszonBlokk = h => h ? `\nTHE READER'S GAIN (build the article around this; it must still be supported by the source): ${h}\n` : '';

// ── 2. VALÓDI PRÓBA ─────────────────────────────────────────────────
/** A 💬 sorok, amelyek idézőjellel kezdődő, beírandó kérést adnak. [{ sor, prompt }] */
export function probaJeloltek(md) {
  return String(md || '').split('\n').map((s, sor) => {
    const m = s.match(/^[ \t]*💬[ \t]*(?:\*\*)?Example:?(?:\*\*)?:?[ \t]*["“](.{30,1200})["”][ \t]*$/i);
    return m ? { sor, prompt: m[1] } : null;
  }).filter(Boolean);
}

/** Melyik modellen futtassuk? null = ehhez az eszközhöz nem mutatunk más modellről jövő választ. */
export function probaAgent({ company = '', tool = '' } = {}) {
  const c = `${company} ${tool}`.trim();
  if (!c || /openai|chatgpt/i.test(c)) return 'translator';   // GPT-5.6 Luna
  return /anthropic|claude/i.test(c) ? 'guide' : null;        // Claude Haiku
}

export function modellNev(id) {
  const m = String(id || '').split('/').pop();
  if (/^gpt-5\.6-luna/.test(m)) return 'GPT-5.6 Luna';
  const h = m.match(/^claude-(haiku|sonnet|opus)-([\d.]+)/);
  return h ? `Claude ${h[1][0].toUpperCase()}${h[1].slice(1)} ${h[2]}` : '';
}

/** A nyers válasz megjeleníthető eleje: egész sorok, legfeljebb VALASZ_MAX_SZO szó. A szavakon NEM változtat. */
export function valaszKivonat(nyers, max = VALASZ_MAX_SZO) {
  const sorok = String(nyers || '').replace(/\r/g, '').split('\n')
    .map(s => s.replace(/^\s*#{1,6}\s+/, '').replace(/^\s*>\s?/, '').replace(/\*\*|__|`/g, '').trim())
    .filter(s => s && !/^(-{3,}|\|[\s:|-]+\|)$/.test(s));
  const ki = [];
  let db = 0;
  for (const s of sorok) {
    const n = szavak(s).length;
    if (db + n > max) break;
    ki.push(s); db += n;
  }
  return { sorok: ki, szo: db, rovidult: ki.length < sorok.length };
}

/** Megmutatható-e? Üres szöveg = igen, különben az ok. */
export function valaszKifogas(k) {
  const t = k.sorok.join('\n');
  if (k.szo < 20) return 'túl rövid vagy egyetlen túl hosszú bekezdés';
  if (/\|/.test(t)) return 'táblázat';
  if (/https?:|www\.|<[a-z/!]/i.test(t)) return 'link vagy HTML';
  if (vanAr(t)) return 'ár';
  // csak a válasz ELEJÉN: egy megírt levélben a „please provide a refund” rendben van (12-28, próba)
  if (/\bas an ai\b/i.test(t) || /\b(i can['’]t|i cannot|i['’]m unable|i don['’]t (?:see|have)|please (?:paste|provide|share|upload|send))\b/i.test(k.sorok[0])) return 'a modell nem oldotta meg a kérést';
  return '';
}

const HONAP = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export function probaBlokk({ modell, kitoltott, kivonat, megjegyzes, most = new Date() }) {
  const datum = `${HONAP[most.getUTCMonth()]} ${most.getUTCDate()}, ${most.getUTCFullYear()}`;
  const beker = szavak(kitoltott).join(' ');
  const sorok = kivonat.sorok.map(s => '> ' + s.replace(/^[*•]\s+/, '- '));
  return [
    `**A real answer to this prompt.** Our system sent it to the ${modell} model on ${datum}, filled in like this: *${beker.replace(/[*_]/g, '')}*`,
    '',
    `${kivonat.rovidult ? 'The answer began:' : 'The answer:'}`,
    '',
    sorok.join('\n>\n'),
    '',
    `**What to notice:** ${megjegyzes} Your own answer will be worded differently.`,
  ].join('\n');
}

/** 🧪 2026-12-31: két példa („0. … 1. …”) egyetlen kérésként ment ki, és a cikkben is így jelent meg. */
export function osszefolyt(lista, valasztott, kitoltott) {
  const sima = s => String(s).toLowerCase().replace(/\s+/g, ' ');
  return lista.some(x => x !== valasztott && x.prompt !== valasztott.prompt
    && sima(x.prompt.split('[')[0]).trim().length >= 25
    && !sima(valasztott.prompt).includes(sima(x.prompt.split('[')[0]).trim().slice(0, 60))
    && sima(kitoltott).includes(sima(x.prompt.split('[')[0]).trim().slice(0, 60)));
}

const TERV_PROMPT = `You prepare a real test run of ONE example prompt from a how-to guide.
Pick the example whose answer best shows the reader what they will get. It must work in a plain text chat: no uploaded file, photo, web search, app, account, device or earlier chat message needed, and the answer must be TEXT that can be useful within about 120 words.
Then fill every [bracket] with realistic, clearly fictional details. If the prompt asks the reader to paste text, write a natural fictional sample of 40-80 words in its place. No real people or companies, no prices, no medical, legal or financial topic. Do not change any other word of the prompt. "filled" holds ONLY the one chosen prompt, without its list number.
Reply with ONE JSON object only: {"index": <number from the list, or -1 if none fits>, "filled": "the complete filled-in prompt"}`;

const NEZES_PROMPT = `You get a prompt and the exact answer an AI model gave. In ONE or TWO plain sentences (max 45 words) tell a beginner what to notice in THIS answer: a concrete strength, and any real weakness you can see (something invented, missed, too long, too vague, not what was asked). Point to specific words in the answer. If there is no weakness, do not make one up. Say only what can be checked by reading the prompt and the answer; no claims about how the model works or what it usually does. No praise words, no advice about other tools.
Reply with ONE JSON object only: {"usable": true or false, "note": "…"} — usable is false if the answer is wrong, unsafe or would mislead a reader.`;

/**
 * Lefuttat egy példakérést, és a valódi választ beteszi a kérés alá.
 * @returns {{md:string, betett:boolean, ok:string, koltseg:number, meta:object|null}} hiba esetén a `md` változatlan.
 */
export async function valodiProba({ md, meta = {}, ask, be = VALODI_PROBA_BE, most = new Date() }) {
  let koltseg = 0;
  const nem = ok => ({ md, betett: false, ok, koltseg, meta: null });
  if (!be) return nem('kikapcsolva');
  if (/^\*\*A real answer to this prompt\.\*\*/m.test(md)) return nem('már van benne');
  const agent = probaAgent(meta), lista = probaJeloltek(md);
  if (!agent) return nem('más cég eszköze');
  if (!lista.length) return nem('nincs futtatható példa');
  const hiv = async (p, o) => { const r = await ask(p, o); koltseg += r?.costUsd || 0; return r; };
  try {
    const terv = jsonBol((await hiv(lista.map((x, i) => `${i}. ${x.prompt}`).join('\n\n'), { agentName: 'guide', systemPrompt: TERV_PROMPT, maxTokens: 1200, jsonMode: true }))?.text);
    const v = lista[terv?.index], kitoltott = String(terv?.filled || '').replace(/^\s*(?:\[?\d+[.)\]]\s*)/, '').trim();
    if (!v || kitoltott.length < 30) return nem('egyik példa sem futtatható sima csevegésben');
    if (/\[[^\]\n]{2,60}\]/.test(kitoltott) || szavak(kitoltott).length > 170 || vanAr(kitoltott)) return nem('a kitöltött kérés nem megfelelő');
    if (osszefolyt(lista, v, kitoltott)) return nem('a kitöltött kérésbe egy másik példa is belekerült');
    const r = await hiv(kitoltott, { agentName: agent, maxTokens: 1500, tiszta: true });
    const modell = modellNev(r?.model);
    if (!r?.text || !modell) return nem('nem jött válasz ismert modelltől');
    const kivonat = valaszKivonat(r.text), baj = valaszKifogas(kivonat);
    if (baj) return nem('a válasz nem mutatható: ' + baj);
    const n = jsonBol((await hiv(`PROMPT:\n${kitoltott}\n\nANSWER${kivonat.rovidult ? ' (only this first part is shown to the reader)' : ''}:\n${kivonat.sorok.join('\n')}`, { agentName: 'guide', systemPrompt: NEZES_PROMPT, maxTokens: 400, jsonMode: true }))?.text);
    const megjegyzes = String(n?.note || '').replace(/\s+/g, ' ').trim();
    if (n?.usable !== true || szavak(megjegyzes).length < 5 || szavak(megjegyzes).length > 65) return nem('az utóellenőrzés nem engedte át');
    const sorok = md.split('\n');
    sorok.splice(v.sor + 1, 0, '', probaBlokk({ modell, kitoltott, kivonat, megjegyzes, most }), '');
    return { md: sorok.join('\n'), betett: true, ok: '', koltseg, meta: { at: most.toISOString(), model: r.model, prompt: kitoltott, answer: r.text.slice(0, 4000) } };
  } catch (e) { return nem('hiba: ' + String(e?.message || e).slice(0, 80)); }
}

// ── 3. KITALÁLÁS-VÁGÓ (12-28, user: „hozzá se lehet írni semmit, ami nem valós”) ──────────────
// A próbaírásban valós történetként írt kitalált szereplő („Maria's blender arrived…”) és forrás nélküli állítás
// („the most common reason a plan does not fit”) is átment az eddigi kapukon. A modell CSAK KIJELÖL, szó szerint;
// a KÓD töröl. Hozzáírni így nem tud. Ha túl sok a kijelölt mondat, a cikk visszamegy az írónak.
export const KITALALAS_VAGO_BE = true;   // ⏪ false = nincs vágás
export const VAGAS_MAX = 8;

const VAGO_PROMPT = `You protect readers from invented content. You get an ARTICLE and, if there is one, its OFFICIAL SOURCE. List the sentences that state something as real which nothing supports. Copy each sentence EXACTLY, character for character.

List a sentence if it contains:
- a person, story, scene or personal experience told as if it happened ("Maria's blender arrived cracked"). An openly hypothetical example is fine ("Suppose your blender arrived cracked", "for example", a sample list or sample text called a sample);
- a claim about how often, how many or how fast that has no source: "the most common reason", "most people", "usually saves an hour";
- a claimed test, result or typical AI answer ("a likely result is…", "you will get a better reply");
- with a SOURCE: a fact, number, name, feature, limit, date or motive that the source does not contain, or a "the announcement does not say…" that is untrue;
- without a SOURCE: a specific claim about how a named product behaves, what a plan includes, or a statistic.
- with a SOURCE: a sentence whose scope is wider than the source ("every", "each", "any", "all" where the source names only some; a preview or limit attached to the wrong product), or that describes how a program looks or where it runs when the source does not.

Do NOT list: instructions to the reader ("keep a human in the loop"), hedged directions ("look for a button like…", "usually an arrow icon", "your reply appears below your message"), a rough total time for the reader's own work, "a free plan is often enough", plain logic the reader can check, definitions of common terms, general knowledge about AI chat assistants (they only see what you type, they can make mistakes, answers vary), opinions about the reader's own choice, headings, prompts the reader copies, attributed company claims that are in the source.
Reply with ONE JSON object only: {"invented":[{"s":"exact sentence","why":"max 8 words"}]} — an empty list if there is none.`;

/** Kód-oldali törlés: csak szó szerint egyező, sima szövegben álló mondat. Címet, 💬 sort, Röviden-dobozt, fejlécet nem bánt. */
export function mondatTorles(md, mondatok) {
  const torolt = [], maradt = [];
  const fejVege = (String(md).match(/^---\n[\s\S]*?\n---\n/) || [''])[0].length;
  const fej = String(md).slice(0, fejVege);
  let sorok = String(md).slice(fejVege).split('\n');
  for (const nyers of mondatok) {
    const m = String(nyers || '').trim();
    // listát bevezető mondat („…two features:”) és egész listaelem nem törölhető: a lista értelme veszne el
    const i = m.length < 15 || /:$/.test(m) || /^[-*] /.test(m) ? -1 : sorok.findIndex(s => s.includes(m) && !/^\s*(#|>|💬|\`\`\`)/.test(s));
    if (i < 0) { maradt.push(m); continue; }
    const uj = sorok[i].replace(m, () => '').replace(/ {2,}/g, ' ').trimEnd();
    // üres bekezdés / puszta félkövér listacímke nem maradhat
    if (!uj.replace(/^\s*(?:[-*]|\d+\.)\s*/, '').replace(/\*\*[^*]*\*\*/g, '').trim()) sorok.splice(i, 1);
    else sorok[i] = uj.replace(/^ +(?=[A-Z])/, '');
    torolt.push(m);
  }
  return { md: fej + sorok.join('\n').replace(/\n{3,}/g, '\n\n'), torolt, maradt };
}

/** Szerkezet-őr: a vágás után nem maradhat üres szakasz (címsor közvetlenül címsor előtt vagy a végén). */
export const uresSzakasz = md => /^#{2,3} [^\n]+\n\s*(?=#{2,3} |$(?![\s\S]))/m.test(String(md).trimEnd() + '\n');

// ── BIZONYÍTÉK-LÉPÉS (12-28): az első éles hírből a vágó HAT IGAZ mondatot törölt (Google, 2027-es fogadalmak), mert egy
// magyarázó félmondatuk („Plaid, a service many banking apps use”) nem volt a forrásban → „that connection” a semmire utalt.
// A modell a kijelölt mondathoz SZÓ SZERINTI forrás-idézetet ad, és csak TÖRÖLHET a mondatból; mindkettőt a KÓD ellenőrzi.
const BIZONYITEK_PROMPT = `You get an OFFICIAL SOURCE and numbered SENTENCES from an article about it. Another checker suspects each sentence contains something the source does not support. Check each one again.

For every sentence return:
- "evidence": the passage of the source that supports its main statement, copied EXACTLY, character for character (one continuous passage). Empty if the source does not support the main statement.
- "kept": the sentence with every unsupported word deleted. You may ONLY delete words. Never add, replace or reorder words. It must still be a complete, correct sentence. If everything in it is supported (a paraphrase counts as supported), repeat the sentence unchanged. Empty if no correct sentence remains.

An explanation of a term, a frequency, a motive or a detail that the source does not contain is unsupported: delete just that part.
Reply with ONE JSON object only: {"checked":[{"n":1,"evidence":"…","kept":"…"}]}`;

const szoLista = s => String(s || '').toLowerCase().replace(/[’‘]/g, "'").match(/[\p{L}\p{N}]+(?:['.,-][\p{L}\p{N}]+)*/gu) || [];
const TAGADAS = /^(not|no|never|without|only|unless|cannot|.*n't)$/;
/** Csak törölt-e a modell? (a megtartott szavak sorrendben az eredetiből valók, tagadás nem tűnt el) */
export function csakTorolt(eredeti, uj) {
  const e = szoLista(eredeti), u = szoLista(uj);
  if (u.length < 5 || !/^[\p{Lu}\p{N}"“*]/u.test(String(uj).trim()) || !/[.!?]["”*)]*$/.test(String(uj).trim())) return false;
  let i = 0;
  for (const w of u) { while (i < e.length && e[i] !== w) i++; if (i++ >= e.length) return false; }
  return e.filter(w => TAGADAS.test(w)).length === u.filter(w => TAGADAS.test(w)).length;
}
// 12-28, 81 decemberi híren mérve: a modell a „csak törölhetsz” szabállyal is csonkít („an AI helper that works inside the tools.”,
// „Those were the exclusions in Picsart's data.”) és a „the company says”-t is elhagyja (állításból tény lesz). Ezért a szűkítés
// csak TISZTA VÁGÁS lehet: EGY összefüggő rész esik ki, írásjelnél kezdődik, és a mondat végéig vagy a következő írásjelig tart.
const FORRASJEL = /\b(?:says?|said|notes?|according to|describes?|calls?|claims?|reports?|suggests?|lists?|estimates?)\b/gi;
/** @returns {boolean} a `kept` a `volt` egyetlen, írásjelek közti részének elhagyásával állt-e elő */
export function tisztaVagas(volt, kept) {
  const sima = s => String(s).trim().replace(/\s+/g, ' ');
  const v = sima(volt), k = sima(kept);
  if ((v.match(FORRASJEL) || []).length !== (k.match(FORRASJEL) || []).length) return false;
  let e = 0;
  while (e < k.length && v[e] === k[e]) e++;
  // a közös elejét addig húzzuk vissza, amíg a kivágott rész írásjelnél kezdődik
  for (let i = e; i > 0; i--) {
    const resz = v.length - k.length;
    if (v.slice(0, i) + v.slice(i + resz) !== k) continue;
    const ki = v.slice(i, i + resz), utana = v.slice(i + resz);
    // vessző után csak mellékmondat / értelmező eshet ki, állítmány nem („…, saves guests a lot of guessing”)
    if (/^,/.test(ki) && !/^,\s+(?:an?|the|which|who|whose|where|when|while|so|and|but|or|because|since|although|though|as|if|including|such|not|like|especially)\b/i.test(ki)) continue;
    if (/^\s?[,;:(–—]/.test(ki) && (/^[.!?,;:)–—]/.test(utana) || /\)$/.test(ki))) return true;
  }
  return false;
}

/** Tényleg benne van-e a forrásban az idézet? */
export function forrasbanVan(idezet, forras) {
  const i = szoLista(idezet);
  return i.length >= 5 && (' ' + szoLista(forras).join(' ') + ' ').includes(' ' + i.join(' ') + ' ');
}
/** A törölt mondat után álló mondat a töröltre utal-e vissza („In the U.S., that connection can…”)? */
export function logoUtalas(md, mondat) {
  const i = String(md).indexOf(mondat);
  if (i < 0) return false;
  const utana = String(md).slice(i + mondat.length);
  if (/^\s*\n\s*(#|[-*] |\d+\. |>|💬|\|)/.test(utana)) return false;
  return szoLista(utana.trim().slice(0, 90)).slice(0, 6).some(w => /^(that|this|these|those|it|its|they|them|their|both)$/.test(w));
}

/** @returns {{md:string, torolt:string[], vissza:string[], koltseg:number}} vissza = ezért menjen vissza az írónak */
export async function kitalalasVago({ md, forras = '', ask, be = KITALALAS_VAGO_BE }) {
  const semmi = { md, torolt: [], vissza: [], koltseg: 0 };
  if (!be) return semmi;
  // 12-31: `hiba` = a vizsgálat NEM történt meg (nincs vagy olvashatatlan válasz) → az ellenőrző visszatartja a cikket.
  // Eddig ez ugyanúgy nézett ki, mint a „nincs kitalált mondat”, és a cikk átnézés nélkül ment tovább.
  try {
    const r = await ask(`${forras ? `OFFICIAL SOURCE:\n${String(forras).slice(0, ELLENOR_FORRAS_MAX)}\n\n` : 'There is NO official source for this article.\n\n'}ARTICLE:\n${md}`, { agentName: 'guide', systemPrompt: VAGO_PROMPT, maxTokens: 2500, jsonMode: true, tiszta: true });
    let koltseg = r?.costUsd || 0;
    const lista = jsonBol(r?.text)?.invented;
    if (!Array.isArray(lista)) return { ...semmi, koltseg, hiba: true };
    if (!lista.length) return { ...semmi, koltseg };
    let mondatok = [...new Set(lista.map(x => String(x?.s || '').trim()).filter(s => s && String(md).includes(s)))];
    if (!mondatok.length) return { ...semmi, koltseg };
    const eredeti = md, igazolt = [], szukitett = [];
    if (forras) {
      const b = await ask(`OFFICIAL SOURCE:\n${String(forras).slice(0, ELLENOR_FORRAS_MAX)}\n\nSENTENCES:\n${mondatok.map((m, i) => `${i + 1}. ${m}`).join('\n')}`, { agentName: 'guide', systemPrompt: BIZONYITEK_PROMPT, maxTokens: 3000, jsonMode: true, tiszta: true });
      koltseg += b?.costUsd || 0;
      const valasz = jsonBol(b?.text)?.checked;
      mondatok = mondatok.filter((m, i) => {
        const x = Array.isArray(valasz) ? valasz.find(v => Number(v?.n) === i + 1) : null, kept = String(x?.kept || '').trim();
        if (!x || !forrasbanVan(x.evidence, forras) || !csakTorolt(m, kept)) return true;
        // nem tiszta vágás: a lényeget a forrás igazolja → a mondat marad, ahogy volt; kivéve, ha a kieső rész tény (szám, név)
        if (szoLista(m).join(' ') === szoLista(kept).join(' ')) { igazolt.push(m); return false; }
        if (!tisztaVagas(m, kept)) {
          const kiesett = szoLista(kept).reduce((l, w) => { const i = l.indexOf(w); if (i >= 0) l.splice(i, 1); return l; }, (m.match(/[\p{L}\p{N}][\p{L}\p{N}.,'’-]*/gu) || []).slice(1).filter(w => /\d|^\p{Lu}/u.test(w)).map(w => w.toLowerCase().replace(/[.,'’-]+$/, '')));
          if (kiesett.length) return true;
          igazolt.push(m); return false;
        }
        md = md.replace(m, () => kept); szukitett.push({ volt: m, lett: kept });
        return false;
      });
      if (!mondatok.length) return { md, torolt: [], vissza: [], koltseg, igazolt, szukitett };
    }
    const leiras = lista.filter(x => mondatok.includes(String(x?.s || '').trim())).map(x => `Invented or unsupported, remove it: "${String(x.s).slice(0, 160)}" (${String(x.why || '').slice(0, 60)})`);
    const logo = mondatok.filter(m => logoUtalas(md, m) && !mondatok.some(x => x !== m && md.slice(md.indexOf(m) + m.length).trimStart().startsWith(x)));
    const v = mondatTorles(md, mondatok);
    // sok mondat, nem törölhető helyen áll (cím, Röviden-doboz, 💬), vagy üres szakasz maradna → átdolgozás
    if (mondatok.length > VAGAS_MAX || v.maradt.length || logo.length || uresSzakasz(v.md)) return { md: eredeti, torolt: [], vissza: leiras.slice(0, 8), koltseg };
    return { md: v.md, torolt: v.torolt, vissza: [], koltseg, igazolt, szukitett };
  } catch { return { ...semmi, hiba: true }; }   // a `semmi` az EREDETI szöveget adja vissza
}
