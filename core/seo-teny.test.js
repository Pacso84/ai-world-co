// Keresőleírás ↔ cikk (2026-12-31): az élő leírások VALÓDI hibáival. node core/seo-teny.test.js
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { seoTenyHibak } from './seo-teny.js';
import { seoKapuk, keresoFej } from './seo-kapuk.js';

const most = new Date('2026-12-31'), kod = (l, md = l) => seoTenyHibak('', l, md, most).map(h => h.split(':')[0]);
assert.deepEqual(kod('The source cites 2560 × 1440 pixels as the banner upload size.'), ['SEO_FORRAS']);
assert.deepEqual(kod('Ask for the source, open the link, cross-check a second source.'), []);
assert.deepEqual(kod('Google is adding Ask Gemini in Chat to Google Chat on August 26, 2026.'), ['SEO_LEJART']);
assert.deepEqual(kod('Google added Ask Gemini in Chat on August 26, 2026.'), []);
assert.deepEqual(kod('Kimi says API access is coming soon.'), ['SEO_HAMAROSAN']);
assert.deepEqual(kod('It uses over 40% fewer output tokens.', 'It uses 30% fewer output tokens.'), ['SEO_SZAM']);
assert.deepEqual(kod('Five apps, 10 steps and 1,000 photos.', 'five apps, ten steps, 1000 photos'), []);
assert.deepEqual(kod('Paid ChatGPT plans on iOS and Android can add live camera video.', 'Free and Go are not on the list.'), ['SEO_CSOMAG']);
assert.deepEqual(kod('ChatGPT Plus and Pro can add live camera video.', 'Free and Go are not on the list.'), []);
// 2027-01-01: a Gemini Omni-cikk a Zapier útmutatójából készült, a keresőleírás mégis a Google szájába adta
assert.deepEqual(kod('Google says its Gemini Omni model makes AI video harder to tell apart.', "Gemini Omni is Google's AI model for making video. A guide from Zapier says AI video looks convincing."), ['SEO_KI_MONDTA']);
assert.deepEqual(kod('Zapier says AI video looks convincing.', 'A guide from Zapier says AI video looks convincing.'), []);
assert.deepEqual(kod('Google says Meet covers 63 languages.', 'According to Google, Meet covers 63 languages.'), []);
// bekötve: az író kapujában és a buildnél is
assert.ok(seoKapuk({ cim: 'What Kimi K3.2 Flash Can Do', leiras: 'Kimi says API access is coming soon.', cikkMd: 'x' }).some(h => h.startsWith('SEO_HAMAROSAN')));
const md = 'Picsart banner upload size 2560';
assert.equal(keresoFej({ seo: { v: 2, seo_title: 'Picsart banner upload size', meta_description: 'The source cites 2560 pixels.' } }, { lang: 'en', cikkMd: md }), null);
assert.ok(keresoFej({ seo: { v: 2, seo_title: 'Picsart banner upload size', meta_description: 'Picsart cites 2560 pixels.' } }, { lang: 'en', cikkMd: md }));
// élő cikkek: csak jelez (a build a hibás párt magától kihagyja)
const dir = new URL('../content/articles/', import.meta.url), t = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
  const a = JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), 'utf-8')), s = a._meta?.seo;
  if (s?.v !== 2 || s.eles === false || s.megtartva) continue;
  const h = seoTenyHibak(s.seo_title, s.meta_description, a.article_markdown); if (h.length) t.push(a._meta.slug + ' — ' + h.join(' | '));
}
console.log(t.length ? '⚠️ élő keresőleírás (nem megy ki):\n' + t.join('\n') : '  ✓ élő keresőleírások: 0 jelzés');
console.log('✅ seo-teny.test: rendben');
