// Útmutató ↔ súgó őr: a tesztmondatok az élő útmutatókban talált VALÓDI hibák (2027-01-01).
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { UTMUTATO_SZABALYOK, utmutatoJelzesek } from './utmutato-allitas.js';
import { BLOCKING_CODES } from './auto-check-codes.js';
import { kapuHibak } from './javitas-kapu.js';

const proba = new Set();
/** id, [hibás mondat, súgó], [jó mondat, súgó] */
const p = (id, rossz, jo) => {
  const s = UTMUTATO_SZABALYOK.find(x => x.id === id);
  assert.ok(s, 'nincs ilyen szabály: ' + id);
  assert.ok(s.fn(rossz[0], rossz[1] || '').length, id + ' nem fogja: ' + rossz[0]);
  assert.equal(s.fn(jo[0], jo[1] || '').length, 0, id + ' tévesen fogja: ' + jo[0]);
  proba.add(id);
};
p('sugo-nem-garantal', ["Grok's help center says it can read PDFs and spreadsheets, but it cannot guarantee every figure is right, so always verify.","Grok excels at summarizing complex papers."], ["Grok's help center says it can summarize PDFs. It can still get a figure wrong, so always verify.","Grok excels at summarizing complex papers."]);
p('keppel-teli-pdf', ["If the PDF is a photo of paper pages rather than typed text, the AI may struggle to read it.","ChatGPT can analyze both text and images in PDFs, including charts."], ["If the PDF is a photo of paper pages, ChatGPT can still look at it, but you cannot search it for exact words.","ChatGPT can analyze both text and images in PDFs, including charts."]);
p('mondat-kesik-video-rovidites', ["If a sentence finishes after the scene has changed, shorten the video clip or move the audio left."], ["If a sentence finishes after the scene has changed, move the audio left or shorten the sentence."]);
p('rendszergazdas-eszkoz-csaladnak', ["The same checks apply to family or community groups on Teams.","A Microsoft Teams admin needs to approve the Bot."], ["The same questions help before a bot joins any shared chat.","A Microsoft Teams admin needs to approve the Bot."]);
p('inkognito-ugyanolyan', ["Claude answers in the same chat, and the conversation behaves like any other chat for the length of this session.","Starting an incognito chat won’t use Claude’s existing memory."], ["Claude answers in the same chat, but it does not use what it remembers about you.","Starting an incognito chat won’t use Claude’s existing memory."]);
// — ÚJ PRÓBA IDE —

for (const s of UTMUTATO_SZABALYOK) assert.ok(proba.has(s.id) && s.mi && s.uz, s.id + ': nincs próbája vagy leírása');
assert.equal(new Set(UTMUTATO_SZABALYOK.map(s => s.id)).size, UTMUTATO_SZABALYOK.length, 'ismétlődő azonosító');
assert.ok(BLOCKING_CODES.includes('SCOPE_WIDER'), 'a jelzés elutasít');

// BEKÖTVE: az ellenőrző és a javítás utáni zárókapu is futtatja
assert.match(readFileSync(new URL('../agents/ellenorzo/agent.js', import.meta.url), 'utf-8'), /utmutatoJelzesek\(markdown/);
assert.match(readFileSync(new URL('./javitas-kapu.js', import.meta.url), 'utf-8'), /utmutatoJelzesek\(md/);

// KORPUSZ: az élő útmutatókban nincs forrás nélkül is felismerhető hiba
const A = new URL('../content/articles/', import.meta.url), rossz = [];
for (const f of readdirSync(A).filter(f => f.endsWith('.json'))) {
  const a = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8'));
  if (a._meta?.type === 'guide') for (const j of utmutatoJelzesek(a.article_markdown)) rossz.push(f + ' → ' + j.slice(0, 260));
}
assert.deepEqual(rossz, [], 'hibás mondat élő útmutatóban');
console.log('✅ utmutato-allitas.test: ' + UTMUTATO_SZABALYOK.length + ' szabály rendben');
