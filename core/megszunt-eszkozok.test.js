// ===================================================================
// TESZT — megszűnt eszközökről nem születhet új útmutató
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
//
// MIÉRT (2026-11-04): a 2026-01-21-én megszüntetett NVIDIA ChatRTX-hez 10-30-án
// és 10-31-én is írtunk új útmutatót (lásd core/megszunt-eszkozok.js).
// ===================================================================

import assert from 'assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { megszuntTema, MEGSZUNT_ESZKOZOK, SZUNETELO_ESZKOZOK } from './megszunt-eszkozok.js';

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ✅ ' + name); };

console.log('🧪 megszűnt eszközök\n');

t('🪦 ChatRTX-téma kiszűrve (eszköz, cím vagy szög alapján) — EZ VOLT A HIBA', () => {
  assert.ok(megszuntTema({ tool: 'ChatRTX', title: 'Plan a party' }));
  assert.ok(megszuntTema({ tool: 'NVIDIA ChatRTX', title: 'x' }));
  assert.ok(megszuntTema({ tool: '', title: 'Summarize a report with Chat RTX' }));
  assert.ok(megszuntTema({ title: 'Plan dinners', angle: 'Tell ChatRTX your needs' }));
});

t('✅ más NVIDIA- és általános témák NEM esnek ki', () => {
  assert.equal(megszuntTema({ company: 'NVIDIA', tool: 'NVIDIA Broadcast', title: 'Clean up your mic' }), null);
  assert.equal(megszuntTema({ tool: 'ChatGPT', title: 'Plan a kids birthday party' }), null);
  assert.equal(megszuntTema({ title: 'RTX graphics cards explained' }), null);
  assert.equal(megszuntTema(null), null);
});

t('🪦 Egyedi GPT-téma kiszűrve (2026-12-11-én kivezetik) — a GPT-5 / ChatGPT-témák NEM', () => {
  assert.equal(megszuntTema({ tool: 'ChatGPT', title: 'How to set up a custom GPT in ChatGPT for a task you repeat weekly' })?.nev, 'Custom GPTs (ChatGPT)');
  assert.ok(megszuntTema({ tool: 'ChatGPT', title: 'Create your own custom GPT in ChatGPT (no coding)' }));
  assert.ok(megszuntTema({ title: 'How to use custom GPTs (and build a simple one)' }));
  assert.ok(megszuntTema({ title: 'Find helpers', angle: 'Browse the GPT Store for a recipe helper' }));
  assert.ok(megszuntTema({ title: 'x', angle: 'Open Explore GPTs and pick one' }));
  assert.ok(megszuntTema({ title: 'Build your own GPT for meal plans' }));
  assert.equal(megszuntTema({ tool: 'ChatGPT', title: 'Getting started with ChatGPT: your first 15 minutes' }), null);
  assert.equal(megszuntTema({ tool: 'ChatGPT', title: 'What GPT-5 changes for everyday users' }), null);
  assert.equal(megszuntTema({ tool: 'ChatGPT', title: 'Set ChatGPT custom instructions so it answers your way' }), null);
  assert.equal(megszuntTema({ title: 'Build a GPT-4o voice reminder' }), null);
  assert.equal(megszuntTema({ tool: 'ChatGPT Projects', title: 'Keep a project folder in ChatGPT' }), null);
});

t('🪦 Gemini Gem-téma kiszűrve (2026-12-17) — a készségek és a „hidden gem” NEM', () => {
  assert.equal(megszuntTema({ tool: 'Gemini', title: 'How to Set Up a Gemini Gem as a Reusable Helper for One Recurring Task' })?.nev, 'Gemini Gems');
  assert.ok(megszuntTema({ tool: 'Gemini', title: 'Build a Gem for meal plans' }));
  assert.equal(megszuntTema({ tool: 'Gemini', title: 'How to save a recurring task as a Gemini skill' }), null);
  assert.equal(megszuntTema({ tool: 'Gemini', title: 'Find a hidden gem for your weekend trip' }), null);
});

t('📜 VALÓDI témalista: egyetlen ChatRTX-téma sem vár írásra', () => {
  const topics = JSON.parse(readFileSync(new URL('../guides/guide-topics.json', import.meta.url), 'utf-8')).topics;
  const varo = topics.filter(x => !['done', 'removed'].includes(x.status) && megszuntTema(x));
  assert.deepEqual(varo.map(x => x.id), []);
});

t('📜 az útmutató-író bekötve: témaválasztó + ötletelő szűr, a cég-katalógusban nincs ChatRTX', () => {
  const src = readFileSync(new URL('../agents/guide/agent.js', import.meta.url), 'utf-8');
  assert.ok((src.match(/megszuntTema\(/g) || []).length >= 3, 'pickTopics + kiegyenlítő + ötletelő');
  const katalogus = src.slice(src.indexOf('const COMPANY_CATALOG'), src.indexOf('];', src.indexOf('const COMPANY_CATALOG')));
  assert.doesNotMatch(katalogus, /tool:\s*'[^']*ChatRTX/);
});

t('📜 nincs élő ChatRTX-útmutató', () => {
  const dir = new URL('../content/articles/', import.meta.url);
  for (const f of readdirSync(dir)) {
    if (!f.startsWith('ARTICLE_GUIDE_')) continue;
    const a = JSON.parse(readFileSync(new URL(f, dir), 'utf-8'));
    const fej = (a.article_markdown || '').slice(0, 600);
    const tool = (fej.match(/^tool:\s*"([^"]*)"/m) || [])[1] || '';
    const title = (fej.match(/^title:\s*"([^"]*)"/m) || [])[1] || '';
    // csak a MEGSZŰNT eszköz tilos élőben — a szünetelő (Alexa+) meglévő útmutatói a user döntése szerint maradnak
    assert.equal(MEGSZUNT_ESZKOZOK.find(e => e.minta.test([tool, title].join(' '))) || null, null, f);
  }
});

t('⏸️ 11-16 Alexa+ szünetel (user: „alexa ne maradjon elég volt!”): új téma nem jön róla', () => {
  assert.ok(megszuntTema({ tool: 'Alexa+', title: 'How to convert cups to grams' }));
  assert.ok(megszuntTema({ tool: 'Amazon Alexa+', title: 'x' }));
  assert.ok(megszuntTema({ tool: 'Amazon', title: 'How to set reminders with Alexa on your Echo' }));
  assert.equal(megszuntTema({ tool: 'Amazon Q', title: 'Summarize a document' }), null);
  assert.equal(megszuntTema({ tool: 'ChatGPT', title: 'Write a lexical list' }), null);   // szóhatár: „lexa” nem Alexa
});

t('⏸️ a szünetelő eszköz NEM kerül az író-prompt „end of life” listájába (az eszköz nem szűnt meg)', () => {
  assert.ok(SZUNETELO_ESZKOZOK.some(e => /Alexa/.test(e.nev)));
  assert.ok(!MEGSZUNT_ESZKOZOK.some(e => /Alexa/i.test(e.nev)));
  const src = readFileSync(new URL('../agents/guide/agent.js', import.meta.url), 'utf-8');
  assert.match(src, /MEGSZUNT_ESZKOZOK\.map\(e => `\$\{e\.nev\} \(end of life/);
  assert.doesNotMatch(src, /SZUNETELO_ESZKOZOK\.map\(e => `\$\{e\.nev\} \(end of life/);
});

t('🪦 Ready Player Me (leállt 2026-01-31): nem készül róla útmutató; a „player” szó magában nem akad fenn', () => {
  assert.equal(megszuntTema({ tool: 'Ready Player Me', title: 'Make a 3D avatar from a selfie' })?.nev, 'Ready Player Me');
  assert.ok(megszuntTema({ title: 'x', angle: 'Visit readyplayer.me and upload a photo' }));
  assert.equal(megszuntTema({ title: 'Is your media player ready? Ask me anything with ChatGPT' }), null);
});

t('🪦 Sora (OpenAI, leállt 2026-04-26): nem készül róla útmutató; a magyar „sora” szó nem akad fenn', () => {
  assert.match(megszuntTema({ tool: 'ChatGPT', title: 'How to make your first video with Sora' })?.nev || '', /Sora/);
  assert.match(megszuntTema({ tool: 'Sora 2', title: 'Write a video prompt' })?.nev || '', /Sora/);
  assert.equal(megszuntTema({ tool: 'Gemini', title: 'A táblázat sora kimarad' }), null);
});

t('🪦 OpenAI Agent Builder (leállás 2026-11-30): nem készül róla útmutató; más cég Agent Buildere nem akad fenn', () => {
  assert.equal(megszuntTema({ title: 'How to export your OpenAI Agent Builder workflows' })?.nev, 'OpenAI Agent Builder');
  assert.equal(megszuntTema({ title: 'Build an agent with Copilot agent builder' }), null);
});

console.log(`\n✅ ${pass} eset rendben`);
