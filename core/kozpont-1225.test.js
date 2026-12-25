// 12-25: a központ átnézésekor talált, agent-fájlban ülő hibák őrei (az agentek nem importálhatók: feltétel nélküli main()).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const f = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// 1) az elutasítás-szűrő nem dobhat el kész cikket, amiért idézi a chatbot mondatát
const src = f('core/ai-router.js'), i = src.indexOf('function safetyFilter('), v = src.slice(i, src.indexOf('\n}', i) + 2);
const safetyFilter = new Function(v + '; return safetyFilter;')();
assert.equal(safetyFilter({ text: "I'm not able to help with this." }).safe, false);
assert.equal(safetyFilter({ text: '---\ntitle: "How to Summarize a Page"\n---\n' + 'Open the page. '.repeat(20) + 'If it says "I\'m not able to open that link", paste the text.' }).safe, true);

// 2) a bíráló promptja ugyanazt a küszöböt mondja, amit a kód kér
const e = f('agents/ellenorzo/agent.js');
assert.ok(!/overall_score >= \d|clarity_score >= \d/.test(e), 'beégetett küszöb');
assert.ok(e.search(/const MIN_PASSING_SCORE|import [^;]*MIN_PASSING_SCORE/) < e.indexOf('PASS rules:'), 'a küszöb a prompt után definiált');

// 3) a „json” szó egy valódi kifogásban nem bíráló-hiba
for (const a of ['iro', 'guide']) {
  const m = f('agents/' + a + '/agent.js').match(/\/(could not parse\|[^\n]*?)\/i\.test/);
  assert.ok(m, a + ': nincs meg a minta');
  const rx = new RegExp(m[1], 'i');
  assert.ok(rx.test('Could not parse reviewer response') && rx.test('Invalid JSON'), a);
  assert.ok(!rx.test('The article never explains what a JSON file is'), a + ': a valódi kifogást bíráló-hibának nézi');
}

// 4) a napi keret nem „hónap végéig szünetel”; az összeomlott lépés riaszt; a sikertelen forráskör is időbélyeget ír
const c = f('agents/ceo/agent.js');
assert.ok(c.includes("'daily-hard-cap'") && /if \(code\) notify\('alert'/.test(c));
assert.ok(f('agents/source-scout/agent.js').includes('last_attempt_at: new Date()'));
console.log('✅ kozpont-1225.test rendben');
