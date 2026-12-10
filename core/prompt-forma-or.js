// ===================================================================
// 📋 PROMPT-FORMA ŐR (2026-12-10) — a megjelent útmutatók 💬-példái
// ===================================================================
// User (12-10): „a hibák ne csak javítva legyenek, hanem többet ne forduljanak elő!”
// ELŐZMÉNY: a Prompt-tár és a /trending a 💬-példákból veszi a promptot (core/prompt-library.js
// promptJeloltek). Négy alak (idézetblokk, következő sorban idézőjeles/dőlt/`kód`, behúzott kódblokk,
// jelölés nélküli sor) egyikét sem ismerte a kinyerő → 65 angol prompt NÉMÁN kimaradt, és a /trending
// két elemén nem volt prompt-doboz. Ez az őr a kimenet-őr (core/output-guard.js) része: ha egy
// megjelent útmutatóban újra felismerhetetlen alak jelenik meg, a napi riportban 📋 sor szól.
// Az ellenőrző agent ugyanezt tanácsadó leckeként jelzi (PROMPT_FORMAT_UNKNOWN), a teszt pedig a
// valódi korpuszon bukik (core/prompt-library.test.js).
// ===================================================================
import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { ismeretlenPromptForma } from './prompt-library.js';
import { utmutatoE } from './guide-kind.js';

/** Tiszta döntés: [{ f, md }] → lelet vagy null. */
export function promptFormaLelet(cikkek) {
  const rossz = [];
  for (const { f, md } of cikkek) {
    const u = ismeretlenPromptForma(md);
    if (u.length) rossz.push(`${f} (${u.length}: „${u[0].sor.slice(0, 40)}”)`);
  }
  return rossz.length
    ? { code: 'PROMPT_FORMA_ISMERETLEN', uzenet: `📋 ${rossz.length} útmutatóban a Prompt-tár számára felismerhetetlen 💬-prompt (némán kimarad), pl. ${rossz.slice(0, 2).join('; ')}`, pelda: rossz.slice(0, 10), db: rossz.length }
    : null;
}

/** A megjelent útmutatók a lemezről (status=published; „útmutató-e?” = a közös core/guide-kind.js utmutatoE). */
export function promptFormaEllenorzes(mappa) {
  if (!existsSync(mappa)) return null;
  const cikkek = [];
  for (const f of readdirSync(mappa).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
    let d; try { d = JSON.parse(readFileSync(join(mappa, f), 'utf-8')); } catch { continue; }
    if (d?._meta?.status === 'published' && typeof d.article_markdown === 'string' && utmutatoE(f, d)) cikkek.push({ f, md: d.article_markdown });
  }
  return promptFormaLelet(cikkek);
}
