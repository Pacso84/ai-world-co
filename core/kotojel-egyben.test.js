// ŐR (2027-01-01): „AI-” / „t” sortörés az élő főcímben. INGYENES, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { kotojelEgyben, kotojelEllenorzes } from './kotojel-egyben.js';

const H1 = 'Hogyan használd az AI-t, hogy elmagyarázz egy nehezen érthető iskolai e-mailt a gyerekednek';   // az élő, hibás cím
const lap = (x) => `<html><body><nav>AI-t</nav><main><h1 class="article__title">${x}</h1></main></body></html>`;
const sima = (h) => h.replace(/<[^>]+>/g, '');

test('az élő hibás cím egyben marad, a szöveg betűre ugyanaz, kétszer futtatva sem változik', () => {
  const ki = kotojelEgyben(lap(H1));
  assert.match(ki, /<span class="ne-tor">AI-t<\/span>, hogy/);
  assert.match(ki, /<span class="ne-tor">e-mailt<\/span>/);
  assert.match(ki, /<nav>AI-t<\/nav>/);
  assert.equal(sima(ki), sima(lap(H1)));
  assert.equal(kotojelEgyben(ki), ki);
});

test('hosszú szó, cím, kód és attribútum érintetlen', () => {
  for (const x of ['AI-készségek', 'Perplexity-előfizetésed', '<a href="/hu/article/how-to-a">x</a>', '<code>AI-t</code>', 'https://pelda.hu/mi-az', '<input value="AI-t">', 'a &amp; b'])
    assert.equal(kotojelEgyben(lap(x)), lap(x), x);
});

test('a kimenet-őr a régi lapot jelzi, a javítottat nem; angol lapot nem néz', () => {
  const f = 'hu/article/a.html';
  assert.equal(kotojelEllenorzes([{ f, h: lap(H1) }]).code, 'KOTOJEL_TORES');
  assert.equal(kotojelEllenorzes([{ f, h: kotojelEgyben(lap(H1)) }]), null);
  assert.equal(kotojelEllenorzes([{ f: 'article/a.html', h: lap(H1) }]), null);
});

test('a build és a stílus be van kötve', () => {
  const be = (p) => readFileSync(new URL(p, import.meta.url), 'utf-8');
  assert.match(be('../website/build.js'), /irLap\(join\(outArticle, `\$\{a\.slug\}\.html`\)/);
  assert.match(be('../website/assets/style.css'), /\.ne-tor \{ white-space: nowrap/);
  assert.match(be('./output-guard.js'), /kotojelEllenorzes\(minden\)/);
});
