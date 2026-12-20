// TESZT — idegen (kínai/japán/koreai) írásjel az angol cikkben (core/idegen-iras.js)
// MIÉRT VAN (2026-12-20): a 12-20-i heti vázlatban „feel less like机器 (machine-made)” állt, és egy ÉLŐ útmutatóban
// „how many hours of活动 time” — a bíráló mindkettőt látta, mégis átengedte. A fordításoknál 11-07 óta van őr
// (core/translation-guard.js), az ANGOL eredetinél nem volt. Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { idegenIrasJelzes } from './idegen-iras.js';
import { isBlocking } from './auto-check-codes.js';

const ITT = dirname(fileURLToPath(import.meta.url));
const { vazlat } = JSON.parse(readFileSync(join(ITT, 'fixtures', 'heti-2026-12-20.json'), 'utf-8'));
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 idegen-iras.test');

t('a 12-20-i heti vázlat „机器”-je elutasít, a jelzés megnevezi', () => {
  const j = idegenIrasJelzes(vazlat.article_markdown);
  assert.ok(j && j.startsWith('FOREIGN_SCRIPT') && j.includes('机器'), String(j));
  assert.equal(isBlocking(j), true);
});
t('az élő útmutató hibája (kódblokkban, szóköz nélkül) is', () => {
  assert.ok(idegenIrasJelzes('```text\nNext, say how many hours of活动 time you can fill.\n```'));
});
t('idézett / zárójeles eredeti név NEM hiba (CyberAgent-cikk valódi dalcíme)', () => {
  assert.equal(idegenIrasJelzes('For the track 「見せないズ」, the team used a demo.'), null);
  assert.equal(idegenIrasJelzes('Say "你好" (hello) to greet someone. The Chinese word for tea (茶) is short.'), null);
  assert.equal(idegenIrasJelzes('Plain English — café, naïve, 25 °C, 🎉'), null);
  assert.equal(idegenIrasJelzes(''), null);
});
t('az élő angol cikkek között egyben sincs ilyen', () => {
  const dir = join(ITT, '..', 'content', 'articles');
  const rossz = readdirSync(dir).filter(f => f.endsWith('.json')).filter(f => {
    try { return idegenIrasJelzes(JSON.parse(readFileSync(join(dir, f), 'utf-8')).article_markdown); } catch { return false; }
  });
  assert.deepEqual(rossz, []);
});
t('bekötés: az ellenőrző auto-checkje hívja', () => {
  const ell = readFileSync(join(ITT, '..', 'agents', 'ellenorzo', 'agent.js'), 'utf-8');
  assert.ok(/idegenIrasJelzes\(articleMarkdown\)/.test(ell));
});
if (hiba) { console.log(`\n❌ idegen-iras.test: ${hiba} bukott`); process.exit(1); }
console.log('✅ idegen-iras.test: minden átment');
