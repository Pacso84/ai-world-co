// ===================================================================
// TESZT — melyik útmutató-lapra kerül egy útmutató (2026-12-01)
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
// Miért: a /tools csak LLM-asszisztens ESZKÖZ útmutatóit mutathatja, minden más
// eszközé a /more-tools-ra megy (user 12-01: „külön kéne rakni az llm modeleket
// és a másik oldalra az egyébb útmutatókat!”). Besorolás az ESZKÖZ szerint.
// ===================================================================

import assert from 'assert/strict';
import { readdirSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { utmutatoLapja, lapKulcs, MORE_UT } from './eszkoz-lap.js';
import { utmutatoE } from './guide-kind.js';
import { canonicalChip } from './quality-guard.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ✅ ' + name); };
console.log('🧪 eszköz-lap (melyik útmutató-lapra)\n');

t('asszisztens eszköz → /tools', () => {
  assert.equal(utmutatoLapja({ company: 'OpenAI', tool: 'ChatGPT' }), 'tools');
  assert.equal(utmutatoLapja({ company: 'Google', tool: 'Gemini' }), 'tools');
});

t('asszisztens cég, NEM asszisztens eszköz → /more-tools (Google Photos, Upscayl)', () => {
  assert.equal(utmutatoLapja({ company: 'Google', tool: 'Google Photos' }), 'more');
  assert.equal(utmutatoLapja({ company: 'NVIDIA', tool: 'Upscayl' }), 'more');
  assert.equal(utmutatoLapja({ company: 'Apple', tool: 'Image Playground' }), 'more');
});

t('képgenerátor / egyéb cég → /more-tools', () => {
  assert.equal(utmutatoLapja({ company: 'Midjourney', tool: 'Midjourney' }), 'more');
  assert.equal(utmutatoLapja({ company: 'Hugging Face', tool: '' }), 'more');
});

t('eszköz nélkül a cég dönt: Google | - → /tools', () => {
  assert.equal(utmutatoLapja({ company: 'Google', tool: '' }), 'tools');
  assert.equal(utmutatoLapja({ company: 'Google' }), 'tools');
});

t('cég és eszköz nélkül → /guides; ismeretlen eszköz SOHA nem /tools', () => {
  assert.equal(utmutatoLapja({}), 'guides');
  assert.equal(utmutatoLapja({ company: '  ', tool: '' }), 'guides');
  assert.equal(utmutatoLapja(null), 'guides');
  assert.equal(utmutatoLapja({ company: 'OpenAI', tool: 'Valami Új Dolog' }), 'more');
});

t('lapKulcs: /tools-on a cég (aliasszal), /more-tools-on az eszköz (üresnél a cég)', () => {
  assert.equal(lapKulcs({ company: 'Perplexity AI', tool: 'Perplexity' }, 'tools'), 'Perplexity');
  assert.equal(lapKulcs({ company: 'Google Labs', tool: '' }, 'more'), 'Google');   // 12-15, Pomelli-útmutató: nem külön cég
  assert.equal(lapKulcs({ company: 'Google Labs', tool: 'Pomelli' }, 'more'), 'Pomelli');
  assert.equal(lapKulcs({ company: 'OpenAI', tool: 'ChatGPT' }, 'tools'), 'OpenAI');
  assert.equal(lapKulcs({ company: 'Google', tool: 'Google Photos' }, 'more'), 'Google Photos');
  assert.equal(lapKulcs({ company: 'Hugging Face', tool: '' }, 'more'), 'Hugging Face');
  assert.equal(lapKulcs({ company: 'Suno', tool: '' }, 'more'), 'Suno.ai');
  assert.equal(MORE_UT, 'more-tools');
});

t('VALÓDI adat: minden megjelent útmutató pontosan egy lapra esik; Google Photos a /more-tools-on', () => {
  const dir = join(ROOT, 'content', 'articles');
  const db = { guides: 0, tools: 0, more: 0 };
  let photos = 0;
  for (const f of readdirSync(dir)) {
    if (!f.startsWith('ARTICLE_') || !f.endsWith('.json')) continue;
    let d; try { d = JSON.parse(readFileSync(join(dir, f), 'utf-8')); } catch { continue; }
    if (!utmutatoE(f, d)) continue;
    const m = d._meta || {};
    const g = { company: m.company || '', tool: canonicalChip(m.tool || '', m.company || '') };
    const lap = utmutatoLapja(g);
    assert.ok(lap in db, f + ': ismeretlen lap ' + lap);
    db[lap]++;
    if (g.tool === 'Google Photos') { photos++; assert.equal(lap, 'more'); }
  }
  assert.ok(db.tools > 100 && db.more > 10 && db.guides > 50, 'gyanús eloszlás: ' + JSON.stringify(db));
  assert.ok(photos >= 1, 'a Google Photos-útmutató eltűnt a mintából');
});

console.log('\n✅ eszkoz-lap.test: mind a ' + pass + ' eset rendben');
