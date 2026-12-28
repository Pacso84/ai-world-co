// Futtatás: node core/hir-ismetles.test.js — offline, $0, a valódi hibás címekkel.
import { strict as assert } from 'assert';
import { readFileSync, readdirSync } from 'fs';
import { azonosTargy, hasonloHirek } from './hir-ismetles.js';
import { gyanusUzenet } from './gyanus-parok.js';
import { utmutatoE } from './guide-kind.js';

const EGY = 'What Gemini in Google Meet Actually Does for You Right Now';
const KET = "Gemini in Google Meet: What It Actually Does (and What It Doesn't)";
assert.equal(azonosTargy(KET, ['Another title', EGY])?.title, EGY, 'a 09-05-i cikknek meg kellett volna állnia');
assert.equal(azonosTargy(EGY, [KET])?.by, 'targy', 'fordított sorrendben is');

// valódi fejlemény / más termék NEM ismétlés (élő címek)
for (const [a, b] of [
  ['Gemini in Google Meet Now Translates Captions Live', KET],
  ["What Gemini in Google Sheets Is Now on iOS — Here's What It Does", KET],
  ["MiniMax's H3 Family Explained: What the New Video and Image Models Do", "MiniMax H3-Image: What the New 4K Image Model Does and Who It's For"],
  ['Claude Opus 5.6 and Sonnet 5.6 Now in GitHub Copilot: What Each Is For', 'Claude Fable 5.2 Now in GitHub Copilot and AWS: What It Means for You'],
  ['What ChatGPT 5.6 Does', 'What ChatGPT 5.5 Does'],
  ['This Week in AI: 5 Headlines (December 20, 2026)', 'This Week in AI: 5 Headlines (December 13, 2026)']
]) assert.equal(azonosTargy(a, [b]), null, a + ' ↔ ' + b);
for (const x of [undefined, null, '', 'AI']) assert.equal(azonosTargy(x, [EGY, null]), null);

// heti lista
const h = (slug, cim, torzs) => ({ slug, cim, torzs });
const l = [h('a', EGY, 'notes meeting recap caption presenter'), h('b', KET, 'notes meeting recap caption translate'), h('c', 'Picsart adds a video tool', 'clip export')];
const p = hasonloHirek(l);
assert.deepEqual(p.map(x => [x.a.slug, x.b.slug]), [['a', 'b']]);
assert.equal(hasonloHirek(l, [['b', 'a']]).length, 0, 'a „maradhat” pár ne jöjjön vissza');
assert.match(gyanusUzenet([], p), /Hasonló hírek: 1 pár[\s\S]*Gemini in Google Meet/);
assert.match(gyanusUzenet([], []), /Hasonló hírek: most nincs/);

// az élő állományban nincs két azonos tárgyú hír
const dir = new URL('../content/articles/', import.meta.url);
const cimek = [];
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.json')) continue;
  const j = JSON.parse(readFileSync(new URL(f, dir), 'utf-8'));
  if (utmutatoE(f, j)) continue;
  const c = (j.article_markdown.match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1];
  if (c) cimek.push(c);
}
assert.ok(cimek.length > 100, 'a hírek beolvasása nem működik');
// Csak jelez: a kettős cikkről a heti lista szól; a teszt ne állítsa meg a CI-t egy új tartalom miatt.
cimek.forEach((c, i) => { const r = azonosTargy(c, cimek.slice(i + 1)); if (r) console.log(`⚠️ azonos tárgyú hírek: "${c}" ↔ "${r.title}"`); });

// BEKÖTÉS: az őr az átdolgozás után, a visszaküldés ELŐTT fut, és az első íráskor is
const src = readFileSync(new URL('../agents/iro/agent.js', import.meta.url), 'utf-8');
const rw = src.slice(src.indexOf('async function runReworkMode'), src.indexOf('async function main('));
const ism = rw.indexOf('ismetlesE(response.text, [data]');
assert.ok(ism > 0 && ism < rw.lastIndexOf('saveBackToReview('), 'az átdolgozott hír ismétlés-ellenőrzés nélkül menne ki');
assert.match(src, /azonosTargy\(cim, jeloltek/, 'a cím-őr nincs bekötve az ismetlesE-be');
assert.match(src, /Never turn it into a general overview of the product/, 'az átdolgozó promptjából hiányzik a tiltás');
console.log('✅ hir-ismetles.test: rendben');
