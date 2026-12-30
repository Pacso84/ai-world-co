// ŐR (2026-12-30): hosszú szó a címben telefonon nem tolhatja oldalra a lapot.
// MIÉRT: 360 px-en 17 magyar cikk („Kusza megbeszélésjegyzetből…”) vízszintesen görgethető volt. Böngészőben mérve: 171 hosszú szavas lapból 0 maradt.
// INGYENES, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../website/assets/style.css', import.meta.url), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
const build = readFileSync(new URL('../website/build.js', import.meta.url), 'utf-8');

test('minden címsor megtörheti a sornál hosszabb szót, és későbbi szabály nem veszi vissza', () => {
  assert.match(css, /h1, h2, h3, h4 \{[^}]*overflow-wrap: break-word/);
  for (const [, valaszto, torzs] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) if (/article__title|g-step__h|article__body h[1-4]/.test(valaszto))
    assert.ok(!/overflow-wrap:\s*normal|white-space:\s*nowrap|hyphens:\s*(?:none|manual)/.test(torzs), valaszto.trim());
});

test('telefonon a magyar cikkcím elválasztható; ehhez a lap nyelve is meg van adva', () => {
  assert.match(css, /@media \(max-width: 640px\) \{\s*\.article__title:lang\(hu\) \{[^}]*hyphens: auto/);
  assert.match(build, /<html lang="\$\{HTML_LANG\[LANG\]/);
});
