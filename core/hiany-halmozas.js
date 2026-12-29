// ===================================================================
// „NEM KÖZÖLTÉK”-HALMOZÁS + CÍMBŐL ÍRT CIKK (2026-12-29, user: „kellenek szabályok is, hogy ne forduljanak elő még egyszer!”)
//
// MI TÖRTÉNT: a Skydive-útmutató 9 mondata arról szólt, amit a bejelentés NEM ír le („does not describe the permission
// prompts, so we cannot tell you…”), miközben a hivatalos súgó mindet leírta. Négy másik hír csak a forrás CÍMÉBŐL készült
// (19–68 karakter): végig azt magyarázta, mi nem derül ki. Az olvasó ezekből semmit nem tud meg.
// MIÉRT: az író utasítása engedte („vagy írd, hogy nincs megerősítve”), a szerkesztő-agent pedig kérte is.
// Mérve 12-29, 374 élő híren: 1 ilyen mondat 67 cikkben, 2 → 15, 3 → 7, 9 → 1. Egy-két őszinte korlát hasznos; a 3. már
// azt jelenti, hogy a cikknek nincs elég anyaga → MANY_UNKNOWNS (elutasít, core/auto-check-codes.js).
// ===================================================================
import { elegForras } from './iro-minoseg.js';
import { utmutatoE } from './guide-kind.js';

export const MAX_HIANY = 2;
const N = String.raw`(?:does ?n[o'’]t|do ?n[o'’]t|did ?n[o'’]t|has ?n[o'’]t|does not|do not|did not|has not|is not|are not)`;
// Az alany a FORRÁS (bejelentés, cég, oldal…): a termék korlátja („It doesn't include a Windows app”) nem hiány-mondat.
const FORRAS_ALANY = String.raw`(?:announcement|post|blog|company|source|article|report|documentation|guidance|material|help (?:page|center|article)|(?:release|product) page|OpenAI|Google|Anthropic|Microsoft|Meta|Amazon|Apple|xAI|Perplexity|Samsung|Adobe|NVIDIA|Zapier|Picsart)`;
const IGE = String.raw`(?:say|give|name|list|spell|specif(?:y|ied)|mention(?:ed)?|describe[sd]?|explain(?:ed)?|cover|share[d]?|publish(?:ed)?|announced?|confirm(?:ed)?|detail(?:ed)?|tell|state[d]?)`;
const MINTAK = [
  new RegExp(String.raw`\b${FORRAS_ALANY}\b[^.!?]{0,60}\b${N}\s+(?:yet |fully |exactly |also |actually )?${IGE}\b`, 'i'),
  /\b(?:not (?:yet )?(?:been )?(?:confirmed|announced|described|settled)|no (?:details|word) (?:yet )?(?:on|about))\b/i,
  /\b(?:we|I) (?:can(?:no|['’])t|cannot) (?:tell you|confirm|describe|name|walk you)\b|\bwe will not guess\b/i
];

/** Azok a mondatok, amelyek csak azt közlik, hogy valami nem derül ki. (Az „If X isn't listed…” feltétel nem az.) */
export function hianyMondatok(markdown) {
  return String(markdown || '').replace(/^﻿?---[\s\S]*?\n---/, '').split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.replace(/^[#>*\-\d.\s]+/, '').trim())
    .filter(s => s && !/^\W*(?:If|When)\b/.test(s) && MINTAK.some(r => r.test(s)));
}

/** Az Ellenőrző jelzése, vagy null. */
export function hianyJelzes(markdown) {
  const h = hianyMondatok(markdown);
  if (h.length <= MAX_HIANY) return null;
  return `MANY_UNKNOWNS: ${h.length} sentences only say what is not known (max ${MAX_HIANY}): ${h.slice(0, 3).map(s => `"${s.slice(0, 110)}"`).join(' | ')}. `
    + 'Fix: delete them and write only what the source does say. If little is left, write a short news piece, not a how-to.';
}

/** Élő hír, amely csak a forrás címéből / néhány szavából készült (a hossz a cikk adataiban van). Régi, mérés nélküli cikkről nem ítél. */
export function cimbolIrt(meta) {
  const n = Number(meta?.source_text_len);
  return !utmutatoE('', { _meta: meta || {} }) && meta?.source_id !== 'aiworld-editorial' && Number.isFinite(n) && n > 0 && !elegForras('x'.repeat(n));
}

/** Kimenet-őr: a kint lévő hírek közül a hibásak. @param {{meta, md}[]} cikkek */
export function hianyOr(cikkek) {
  const ki = [];
  const cim = cikkek.filter(c => cimbolIrt(c.meta)).map(c => c.meta.slug);
  const sok = cikkek.filter(c => !utmutatoE('', { _meta: c.meta, article_markdown: c.md }) && hianyMondatok(c.md).length > MAX_HIANY).map(c => c.meta.slug);
  if (cim.length) ki.push({ code: 'CIMBOL_IRT_HIR', uzenet: `📰 ${cim.length} kint lévő hír csak a forrás címéből készült: ${cim.slice(0, 3).join(', ')}`, pelda: cim.slice(0, 10), db: cim.length });
  if (sok.length) ki.push({ code: 'HIANY_HALMOZAS', uzenet: `🕳️ ${sok.length} kint lévő hír ${MAX_HIANY + 1} vagy több mondatban csak azt írja, hogy valami nem ismert: ${sok.slice(0, 3).join(', ')}`, pelda: sok.slice(0, 10), db: sok.length });
  return ki;
}
