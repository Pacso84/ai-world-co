// core/pb-doboz.test.js — 🧩 Promptépítő-doboz az asszisztens-útmutatókban (2026-12-03).
// Ingyenes, hálózat nélküli: tiszta függvények + a build forrásának bekötés-vizsgálata.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pbDobozKell, pbDobozHtml, pbDobozFajta, pbDobozUjHtml, KIZART_ESZKOZOK } from './pb-doboz.js';
import { pbDobozAdat, pbAdat, pbMag } from './promptepito.js';
import { ESZKOZ_SZ } from './ingyenes-eszkozok-szoveg.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const olvas = p => readFileSync(join(ROOT, ...p.split('/')), 'utf-8').replace(/\r\n/g, '\n');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

t('asszisztens-útmutató kap dobozt (ChatGPT, Gemini, Claude, Perplexity)', () => {
  for (const tool of ['ChatGPT', 'Gemini', 'Claude', 'Perplexity'])
    assert.equal(pbDobozKell({ tool, company: 'x' }), true, tool);
});

t('kép/videó/hang eszköz és cég/eszköz nélküli útmutató NEM kap', () => {
  assert.equal(pbDobozKell({ tool: 'Midjourney', company: 'Midjourney' }), false);
  assert.equal(pbDobozKell({ tool: 'Suno', company: 'Suno' }), false);
  assert.equal(pbDobozKell({}), false);
  assert.equal(pbDobozKell(null), false);
});

t('a kizárt asszisztensek (kódolás, hang, készülék) NEM kapnak', () => {
  for (const tool of KIZART_ESZKOZOK) assert.equal(pbDobozKell({ tool }), false, tool);
});

t('eszköz nélküli általános útmutató csak „prompt” slugnál kap', () => {
  assert.equal(pbDobozKell({ slug: 'how-to-write-a-clear-prompt-that-gets-better-ai-answers' }), true);
  assert.equal(pbDobozKell({ slug: 'how-to-turn-a-recurring-chore-into-a-reusable-ai-prompt-template' }), true);
  assert.equal(pbDobozKell({ slug: 'how-to-spot-a-deepfake-call' }), false);
  assert.equal(pbDobozKell({ slug: 'promptly-reply-to-emails' }), false, 'szórészlet nem számít');
});

t('kép/videó/zene/hang témájú útmutató asszisztensnél sem kap', () => {
  assert.equal(pbDobozKell({ tool: 'Gemini', slug: 'how-to-write-a-gemini-image-prompt-that-gets-close-to-what-you-picture' }), false);
  assert.equal(pbDobozKell({ tool: 'Meta AI', slug: 'how-to-remove-a-photo-background-cleanly-with-meta-ai-on-your-phone' }), false);
  assert.equal(pbDobozKell({ slug: 'how-to-write-ai-video-editing-prompts-that-actually-work' }), false);
  assert.equal(pbDobozKell({ tool: 'ChatGPT', slug: 'chatgpt-custom-instructions' }), true);
});

t('kikapcsolva (be=false) SEHOL nincs doboz', () => {
  assert.equal(pbDobozKell({ tool: 'ChatGPT' }, false), false);
});

t('3 nyelven van szöveg, és a nem angol doboz nem tartalmaz angol mondatot', () => {
  const en = pbDobozHtml(ESZKOZ_SZ.en.pb, '../prompt-builder');
  for (const lang of ['hu', 'es']) {
    const sz = ESZKOZ_SZ[lang].pb;
    assert.ok(sz.cta && sz.cta.h && sz.cta.btn && sz.cta.meta, lang + ': hiányzó cta-szöveg');
    const h = pbDobozHtml(sz, '../prompt-builder');
    for (const k of ['h', 'p', 'btn', 'meta', 'kicker'])
      assert.ok(!h.includes(ESZKOZ_SZ.en.pb.cta[k]), `${lang}: angol „${k}” szöveg maradt`);
    assert.notEqual(h, en);
  }
});

t('a HTML: g- előtagú osztályok, link a Promptépítőre, escape', () => {
  const h = pbDobozHtml(ESZKOZ_SZ.en.pb, '../prompt-builder');
  assert.match(h, /^<div class="g-pb">/);
  assert.match(h, /<a class="g-pb__btn" href="\.\.\/prompt-builder">Build my prompt →<\/a>/);
  assert.equal((h.match(/<a /g) || []).length, 1, 'pontosan egy link');
  assert.ok(!/class="(?!g-)/.test(h), 'minden osztály g- előtagú (sablon-paritás)');
  const rossz = pbDobozHtml({ ...ESZKOZ_SZ.en.pb, cta: { ...ESZKOZ_SZ.en.pb.cta, h: '<script>x</script>' } }, '../p');
  assert.ok(!rossz.includes('<script>'));
  assert.equal(pbDobozHtml({}, '../p'), '');
  assert.equal(pbDobozHtml(ESZKOZ_SZ.en.pb, ''), '');
});

t('🔌 bekötés: a jelölő az autolinkek UTÁN cserélődik, csak a buildGuidePage-ben, egyszer', () => {
  const b = olvas('website/build.js');
  const fgv = b.indexOf('function buildGuidePage(');
  const veg = b.indexOf('\nfunction ', fgv + 10);
  const g = b.slice(fgv, veg);
  assert.ok(g.includes("pbDobozKell({ tool: a.tool, company: a.company, slug: a.slug })"));
  assert.ok(g.includes("pbIde ? PB_JEL : ''"), 'a jelölő nincs a lépésben');
  assert.ok(g.includes(`foHtml.includes('class="g-prompt"')`), 'nem a 💬 példás lépést keresi');
  const csere = g.indexOf('.replace(PB_JEL, pbDoboz)');
  const auto = g.indexOf('guideAutolink(glossAutolink(blocks');
  assert.ok(auto > 0 && csere > auto, 'a csere nem az autolinkek után van');
  assert.equal((b.match(/pbDobozHtml\(/g) || []).length, 1, 'pbDobozHtml csak egyszer hívható');
});

// ---- ÚJ DOBOZ (2026-12-18) ----
t('új doboz: a fajta valódi slugokból — levélírás, képkészítés, minden más; a többi semmi', () => {
  const F = (slug, tool = 'ChatGPT') => pbDobozFajta({ slug, tool });
  for (const s of ['how-to-use-claude-to-draft-a-polite-work-email-in-5-minutes', 'write-a-polite-refund-request-email-in-2-minutes-with-chatgpt', 'polish-your-emails-for-better-clarity-and-tone-using-chatgpt']) assert.equal(F(s), 'email', s);
  for (const s of ['how-to-write-a-gemini-image-prompt-that-gets-close-to-what-you-picture', 'how-to-create-custom-images-with-copilot-for-invites-and-social-posts']) assert.equal(F(s, 'Gemini'), 'image', s);
  assert.equal(F('how-to-make-images-in-ideogram', 'Ideogram'), 'image', 'képkészítő eszköz');
  for (const s of ['pull-names-emails-and-phone-numbers-out-of-messy-text-with-cohere', 'how-to-triage-and-clean-up-an-overwhelming-inbox-with-copilot', 'chatgpt-custom-instructions']) assert.equal(F(s), 'goals', s);
  for (const s of ['turn-a-photo-of-your-fridge-into-two-simple-dinner-ideas-with-meta-ai', 'how-to-make-a-short-ai-video-with-gemini-on-your-computer-step-by-step', 'create-a-multi-room-music-playlist-with-alexa', 'how-to-remove-an-image-background', 'talk-to-chatgpt-by-voice-on-your-phone-while-cooking-or-driving']) assert.equal(F(s), '', s);
  assert.equal(pbDobozFajta({ slug: 'create-custom-genmoji-and-images-with-apple-intelligence', tool: 'Apple Intelligence' }), '');
  assert.equal(pbDobozFajta({ tool: 'ChatGPT', slug: 'x' }, false), ''); assert.equal(pbDobozFajta(null), '');
});

t('új doboz HTML: 6 csempe + 1 link, csak g- osztály, van alt, escape, nincs angol a másik két nyelven', () => {
  for (const fajta of ['email', 'image', 'goals']) {
    const en = pbDobozAdat('en', fajta);
    for (const ny of ['en', 'hu', 'es']) {
      const d = pbDobozAdat(ny, fajta), h = pbDobozUjHtml(d, '../prompt-builder');
      assert.equal((h.match(/<a /g) || []).length, 7); assert.equal((h.match(/<img [^>]*alt="[^"]+"/g) || []).length, 6);
      assert.ok(!/class="(?!g-)/.test(h), 'minden osztály g- előtagú (sablon-paritás)'); assert.ok(!/<h\d|<script|undefined/.test(h));
      assert.ok(!/<a (?!class=)/.test(h), 'osztály nélküli link az útmutató link-színét kapná (.article.guide a:not([class]))');
      if (ny !== 'en') for (const k of ['kicker', 'h', 'p', 'more', 'meta']) assert.notEqual(d[k], en[k], ny + '.' + k);
    }
  }
  const d = pbDobozAdat('en', 'goals'); assert.ok(!pbDobozUjHtml({ ...d, h: '<script>x' }, '../p').includes('<script>'));
  assert.equal(pbDobozUjHtml(null, '../p'), ''); assert.equal(pbDobozUjHtml(d, ''), '');
});

t('új doboz: minden csempe linkje élő mélylink, és ugyanazt a választást nyitja meg, amit a csempe ír', () => {
  const M = pbMag();
  for (const ny of ['en', 'hu', 'es']) { const D = pbAdat(ny); for (const fajta of ['email', 'image', 'goals']) for (const x of pbDobozAdat(ny, fajta).l) {
    const S = M.uj(false); assert.equal(M.melylink(D, S, x.q), true, x.q);
    assert.equal(fajta === 'goals' ? D.cel[S.cel].n : M.ertek(D, S, M.cel(D, S).k[0], 0), x.n, x.q);
  } }
});

t('🔌 a doboz csak a bekapcsolt új oldallal él, különben a régi', () => {
  const b = olvas('website/build.js');
  assert.equal((b.match(/PB_UJ_BE && PB_DOBOZ_UJ_BE \?/g) || []).length, 2);
  assert.equal((b.match(/pbDobozUjHtml\(/g) || []).length, 1);
});

if (hiba) { console.log(`\n❌ pb-doboz.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ pb-doboz.test: mind rendben');
