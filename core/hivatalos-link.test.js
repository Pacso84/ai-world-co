// A „↗ <eszköz> · Hivatalos oldal” gomb felirata és célja ugyanarról szóljon (2026-12-15).
// Valódi hiba: a Google Meet-, Docs- és Family Link-útmutatón a „Meet” / „Docs” / „Family Link” gomb a https://ai.google-re
// vitt, mert link híján a cég oldala jött, de a felirat az eszközé maradt — és a napi riport sem szólt.
import assert from 'assert';
import { readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { hivatalosLink, sajatLinkHianyzik } from './hivatalos-link.js';
import { canonicalChip } from './quality-guard.js';
import { utmutatoE } from './guide-kind.js';
import { knownRealNames } from './truth-gate.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TL = JSON.parse(readFileSync(join(ROOT, 'website', 'tool-links.json'), 'utf-8'));
let pass = 0, bukott = 0;
const t = (nev, fn) => { try { fn(); pass++; console.log(`  ✓ ${nev}`); } catch (e) { bukott++; console.log(`  ✗ ${nev}\n    ${e.message}`); } };

t('saját link: a gomb az eszközé (Meet → Google Meet oldala, nem az ai.google)', () => {
  assert.deepEqual(hivatalosLink('Meet', 'Google', TL), { href: 'https://workspace.google.com/products/meet/', felirat: 'Meet' });
  assert.deepEqual(hivatalosLink('ChatGPT', 'OpenAI', TL), { href: 'https://chatgpt.com', felirat: 'ChatGPT' });
});
t('nincs saját link → a cég oldala, de CÉG-felirattal; semmi sincs → null', () => {
  assert.deepEqual(hivatalosLink('Uj Dolog', 'Google', TL), { href: TL.companies.Google, felirat: 'Google' });
  assert.equal(hivatalosLink('Uj Dolog', 'Ismeretlen Cég', TL), null);
  assert.equal(hivatalosLink('', '', TL), null); assert.equal(hivatalosLink('X', 'Y', null), null);
});
t('a rövid név a céggel együtt dönt: a Picsart „Flow” nem kapja meg egy másik cég Flow-jának linkjét', () => {
  const tl = { tools: {}, companies: {}, ceg_eszkozok: { Google: { Flow: 'https://g' }, Picsart: { Flow: 'https://p' } } };
  assert.equal(hivatalosLink('Flow', 'Picsart', tl).href, 'https://p');
  assert.equal(hivatalosLink('Flow', 'Google', tl).href, 'https://g');
});
t('a riport akkor is szól, ha csak a cég általános oldala van meg', () => {
  assert.equal(sajatLinkHianyzik('Uj Dolog', 'Google', TL), true);
  assert.equal(sajatLinkHianyzik('Meet', 'Google', TL), false);
  assert.equal(sajatLinkHianyzik('MiniMax', 'MiniMax', TL), false, 'a cég és az eszköz neve azonos');
  assert.equal(sajatLinkHianyzik('', 'Google', TL), false);
  assert.equal(sajatLinkHianyzik('', 'Ismeretlen Cég', TL), true);
  assert.equal(sajatLinkHianyzik('SkillOpt', 'X', TL), false, 'ignore-lista');
});
t('🔒 a rövid köznevek (Meet, Docs) NEM kerülnek a hiteles névlistába — ott a „Meet your new team” címet terméknek vennék', () => {
  const nevek = knownRealNames();
  for (const n of ['Meet', 'Docs', 'Vids']) assert.ok(!nevek.includes(n), n);
});
t('🔒 minden link https (+ tájékoztató: melyik mai útmutatónak nincs saját linkje)', () => {
  for (const c of Object.values(TL.ceg_eszkozok)) for (const u of Object.values(c)) assert.match(u, /^https:\/\//);
  const hianyzo = new Set(); const strip = s => String(s || '').trim().replace(/^["']+|["']+$/g, '').trim();
  for (const f of readdirSync(join(ROOT, 'content', 'articles')).filter(x => x.endsWith('.json'))) {
    const d = JSON.parse(readFileSync(join(ROOT, 'content', 'articles', f), 'utf-8'));
    if (!utmutatoE(f, d)) continue;
    const md = d.article_markdown || '';
    const ceg = strip((md.match(/^company:\s*(.*)$/m) || [])[1] || d._meta?.company);
    const eszk = canonicalChip((md.match(/^tool:\s*(.*)$/m) || [])[1] || d._meta?.tool, ceg);
    if (sajatLinkHianyzik(eszk, ceg, TL)) hianyzo.add(`${eszk} (${ceg})`);
  }
  // új eszköz új cikkel bármikor jöhet a CI-ból: ez csak TÁJÉKOZTAT (a riport 🔗 sora szól), a tesztet nem buktatja
  if (hianyzo.size) console.log('    ℹ️ link nélkül: ' + [...hianyzo].join(', '));
});
t('a build és a riport ugyanezt a választót használja', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8'), r = readFileSync(join(ROOT, 'core', 'daily-report.js'), 'utf-8');
  assert.match(b, /hivatalosLink\(a\.tool, a\.company, /); assert.doesNotMatch(b, /TOOL_LINKS\[/);
  assert.match(r, /sajatLinkHianyzik\(tool, comp, tl\)/);
});
console.log(`\n${pass} OK, ${bukott} hiba`); if (bukott) process.exit(1);
