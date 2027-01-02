// Ismert félrefordítások (2026-12-31): minden sor a saját valódi hibás mondatával próbálja magát.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { ketszerUgyanaz, SZOPAROK, angolPelda, rosszSzopar, szoparTiltja, szoparokPrompt, kettosNevuto, eltuntSugocim } from './fordito-szoparok.js';
import { FAIL, shouldRetryTranslation } from './translation-guard.js';

for (const p of SZOPAROK) {
  assert.ok(p.rossz.test(p.pelda), p.nev + ': a valódi hibás mondatra nem szól');
  assert.ok(!p.rossz.test(p.jo), p.nev + ': a helyes alak is tiltott lenne');
}
assert.ok(rosszSzopar('For everyday creators, a photo helps.', 'Para quienes crean contenido a diario, una foto ayuda', 'es'));
assert.equal(rosszSzopar('For daily creators, a photo helps.', 'Para quienes crean contenido a diario, una foto ayuda', 'es'), '', 'ha az angol tényleg naponta mond, jogos');
assert.ok(rosszSzopar('title: What Accents Mean for Your Videos\ndialects', 'title: ezt jelentik a tájszólások a videóidban', 'hu'));
assert.equal(rosszSzopar('title: What Dialects and Accents Mean', 'title: tájszólások', 'hu'), '');
assert.ok(szoparokPrompt('es', 'everyday creators').includes('de a pie') && szoparokPrompt('es', 'x') === '');
assert.ok(angolPelda('💬 Ejemplo: «Summarize the decisions in this meeting from the transcript in a short list.» (Úsalo solo con Copilot).'), 'a valódi hiba: 42. adag, Teams-összefoglaló');
assert.equal(angolPelda('💬 Ejemplo: «Resume las decisiones de esta reunión en una lista breve.»\n💬 Ejemplo: si preguntó "Where are you from?", responde'), '');
assert.ok(ketszerUgyanaz('di *"Alexa, recuerda que el lanzamiento del segundo trimestre se traslada al 12 de junio."* (Alexa, recuerda que el lanzamiento del segundo trimestre pasa al 12 de junio.)'), 'a valódi hiba: 48. adag');
assert.equal(ketszerUgyanaz('mondd: „Alexa, add eggs to my shopping list.” (Alexa, tedd fel a tojást a bevásárlólistámra.)'), '');
assert.equal(rosszSzopar('x', '💬 Példa: mondd: „Alexa, every weekday at 7 a.m., tell me the weather and read my calendar for the day in the kitchen.”', 'hu'), '');
assert.ok(rosszSzopar('x', '💬 Ejemplo: di: "Alexa, every weekday at 7 a.m., tell me the weather and read my calendar for the day in the kitchen."', 'es'));
assert.equal(rosszSzopar('say "Alexa, add eggs"', 'mondd: „Alexa, add [tétel] to my shopping list.” (Alexa, tedd fel…)', 'hu'), '');
assert.equal(kettosNevuto('Novemberre már körülbelül minden hetedik videókérésen keresztülük érkezett.'), 'videókérésen keresztülük');
assert.equal(kettosNevuto('Egy kapcsolaton keresztül érkezett, vagy rajtuk keresztül.'), '');
assert.deepEqual(eltuntSugocim('check Google\'s Help Center article "Get started with Google Vids."', '„Kezdő lépések a Google Vids használatához” című cikkét'), ['Get started with Google Vids']);
assert.deepEqual(eltuntSugocim('the article "Get started with Google Vids."', 'a „Get started with Google Vids” című cikk'), []);

assert.ok(rosszSzopar('title: "How to Write a Speech"\nsubtitle: "Turn memories into a speech"', 'title: "Vondd be az emlékeidet"\nsubtitle: "Vondd be az emlékeidet"', 'hu').startsWith('a cím az alcím'));

const ag = readFileSync(new URL('../agents/translator/agent.js', import.meta.url), 'utf-8');
for (const k of ['WORD_PAIR', 'DOUBLE_POSTPOSITION', 'HELP_TITLE']) assert.ok(FAIL[k] && shouldRetryTranslation(FAIL[k]) && ag.includes('FAIL.' + k), k + ' nincs bekötve');
assert.ok(ag.includes('szoparokPrompt(nyelv, markdown)') && ag.includes('TITLE OF A HELP ARTICLE'), 'a fordító nem kapja meg a szabályt');

// 2027-01-02: a Search Live útmutató magyar fordítása minden futásban elbukott, mert a gomb nevében is tiltottuk az „AI Mode”-ot
assert.equal(rosszSzopar('Go to **AI Mode history**, in AI Mode.', 'Az AI-módban nyisd meg az **AI Mode history** részt.', 'hu'), '');
assert.ok(rosszSzopar('Open AI Mode.', 'Nyisd meg az AI Mode felületét.', 'hu'));
assert.ok(szoparTiltja('tap **Load more meetings**, then View recap', 'Load more meetings', 'hu') && !szoparTiltja('Go to **AI Mode history**', 'AI Mode history', 'hu'));
assert.equal((ag.match(/!szoparTiltja\(markdown, g, nyelv\)/g) || []).length, 2, 'a gomb-szabály nem követelhet olyan nevet, amit a szópár tilt');

const T = new URL('../content/translations/', import.meta.url), A = new URL('../content/articles/', import.meta.url), rossz = [];
for (const f of readdirSync(T).filter(f => f.endsWith('.json') && existsSync(new URL(encodeURIComponent(f), A)))) {
  const t = JSON.parse(readFileSync(new URL(encodeURIComponent(f), T), 'utf-8')), e = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8')).article_markdown;
  for (const l of ['hu', 'es']) assert.notEqual(t[l], '', `üres ${l} fordítás: ${f}`);   // 2027-01-02: a kézi javító írt ilyet
  for (const l of ['hu', 'es']) if (t[l]) { const x = rosszSzopar(e, t[l], l) || (l === 'hu' && kettosNevuto(t[l])) || eltuntSugocim(e, t[l]).join('; '); if (x) rossz.push(`${l} ${f}: ${x}`); }
}
// a keresőcímek és -leírások is (12-31)
const seo = JSON.parse(readFileSync(new URL('../content/seo-forditas.json', import.meta.url), 'utf-8'));
for (const f of readdirSync(A).filter(f => f.endsWith('.json'))) { const m = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8'))._meta, b = seo[m?.slug]; if (b && m.seo) for (const l of ['hu', 'es']) if (b[l]) { const x = rosszSzopar(`${m.seo.seo_title} ${m.seo.meta_description}`, `${b[l].cim} ${b[l].leiras}`, l); if (x) rossz.push(`kereső ${l} ${m.slug}: ${x}`); } }
assert.deepEqual(rossz, [], 'élő fordításban ismert félrefordítás');
console.log('✅ fordito-szoparok.test: minden átment');
