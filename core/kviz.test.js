// core/kviz.js — a „Melyik AI való neked?” kvíz MEGSZŰNT (2026-12-08, user: „a kvízt szüntessük meg! mert ez
// olyasmi ajánlásnak tűnik a végeredmény!”). Őr: KI állásban sehol nincs link rá, nem készül el, nincs a
// sitemapben, a régi cím 301-gyel a /tools-ra megy, és a chat-asszisztens sem ajánlja. Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KVIZ_BE, KVIZ_ATIRANYITAS } from './kviz.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8').replace(/\r\n/g, '\n');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 kviz (a /wizard kvíz megszűnt)');

t('a kapcsoló KI (visszakapcsolás csak user-döntéssel), cél: /tools', () => {
  assert.equal(KVIZ_BE, false);
  assert.equal(KVIZ_ATIRANYITAS, 'tools');
});
t('minden /wizard link KVIZ_BE mögött van (Rólunk, szótár, útmutató „Tovább” sáv)', () => {
  const sorok = src.split('\n').filter(s => /href="(?:\.\.\/)?wizard"/.test(s));
  assert.ok(sorok.length >= 3, 'eltűntek a kvíz-link sorok — a teszt elavult?');
  for (const s of sorok) assert.match(s, /KVIZ_BE \?/, `kapcsoló nélküli kvíz-link: ${s.trim().slice(0, 100)}`);
});
t('az oldal nem készül el és a sitemapbe sem kerül, ha KI', () => {
  assert.match(src, /if \(KVIZ_BE\) writeFileSync\(join\(outBase, 'wizard\.html'\)/);
  assert.match(src, /if \(KVIZ_BE\) sitemapUrls\.push\(\{ loc: `\$\{SITE\.url\}\$\{lp\}\/wizard`/);
  const irasok = src.match(/writeFileSync\([^)]*'wizard\.html'/g) || [];
  assert.equal(irasok.length, 1, 'van egy kapcsoló nélküli wizard.html-írás is');
});
t('KI állásban 301 a /tools-ra (en/hu/es, .html-lel is)', () => {
  assert.match(src, /\$\{langPrefix\(l\)\}\/wizard \$\{langPrefix\(l\)\}\/\$\{KVIZ_ATIRANYITAS\} 301/);
  assert.match(src, /\$\{langPrefix\(l\)\}\/wizard\.html \$\{langPrefix\(l\)\}\/\$\{KVIZ_ATIRANYITAS\} 301/);
});
t('a chat-asszisztens oldallistájában sincs /wizard', () => {
  const cs = readFileSync(join(ROOT, 'telegram-worker', 'src', 'cs-engine.js'), 'utf-8');
  const m = cs.match(/const SITE_PAGES = \[([^\]]*)\]/);
  assert.ok(m, 'nincs SITE_PAGES');
  assert.ok(!m[1].includes('/wizard'), 'a chat még a kvízre küldene');
});

if (hiba) { console.log(`\n❌ kviz: ${hiba} hiba`); process.exit(1); }
console.log('✅ kviz: minden eset zöld');
