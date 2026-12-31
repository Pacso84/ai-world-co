// A 2026-12-28-i 18 cikkes átnézés VALÓDI hibás mondatai (user: „ezeknek a hibáknak is kell szabály!”)
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { rosszBejelento, hamisUtmutato, hamisHiany, hamisHianyJelzesek, kiadoNevek } from './forras-hamis-hiany.js';
import { forrasHirJelzesek } from './forras-tema.js';
import { BLOCKING_CODES } from './auto-check-codes.js';
import { utmutatoE } from './guide-kind.js';

let pass = 0; const t = (n, f) => { f(); pass++; console.log('  ✓ ' + n); };
const PICSART = ['https://picsart.com/blog/how-to-make-youtube-shorts/'];
const YT = "# YouTube's new AI turns long videos into up to 12 captioned Shorts\n\nYouTube says its new tool can scan one long video.\n\nAccording to YouTube's announcement, the workflow has two parts.\n\nYouTube's announcement describes what the tool does.";

t('🏢 a Picsart eszköze „YouTube bejelentéseként” → jelez', () => {
  const r = rosszBejelento(YT, PICSART);
  assert.equal(r.idegen, 'YouTube'); assert.deepEqual(r.kiado, ['picsart']);
  assert.match(hamisHianyJelzesek(YT, PICSART, '')[0], /^WRONG_ANNOUNCER: /);
});
t('🏢 ha a cikk megnevezi a kiadót, vagy csak idéz egy másik céget → csend', () => {
  assert.equal(rosszBejelento(YT + "\n\nThis is Picsart's tool.", PICSART), null);
  assert.equal(rosszBejelento('Google says the API is free. Google says data is safe.', ['https://zapier.com/blog/gemini-api']), null);
  assert.equal(rosszBejelento(YT, ['https://news.google.com/rss/articles/x']), null, 'átirányítóból nem ítélünk');
});
t('🏢 kiadónevek a domainből', () => {
  assert.deepEqual(kiadoNevek('https://workspaceupdates.googleblog.com/x'), ['google']);
  assert.deepEqual(kiadoNevek('https://openai.com/index/x'), ['openai']);
  assert.deepEqual(kiadoNevek('nem link'), []);
});

const DROPBOX = 'The integration is available now for customers on all Dropbox plans. Appropriate Microsoft Copilot license may be required.';
t('🕳️ Dropbox: „nincs megjelenési dátum / nem írja, mely csomag” a forrás ellenében → jelez', () => {
  const h = hamisHiany('The announcement does not give a release date, pricing, or setup steps. It also does not say which plans or accounts get access.', DROPBOX);
  assert.deepEqual(h.map(x => x.tema), ['elérhetőség', 'csomag']);
});
t('🕳️ Bee, Radisson, Mistral élő mondata → jelez', () => {
  assert.equal(hamisHiany("The announcement doesn't give a shipping date for the Bee devices, so check Amazon's site for current availability.", 'Bee Frontier is available now in Onyx.').length, 1);
  assert.equal(hamisHiany('Radisson has not yet announced exactly when or where the plugin will be available.', 'the team built and launched the Radisson Hotels plugin in six weeks').length, 1);
  assert.equal(hamisHiany('The announcement does not include pricing or a release schedule.', "Available today through Mistral's EU-hosted API").length, 1);
});
t('🕳️ igaz hiány, „though” utáni állítás és feltételes mondat → csend', () => {
  assert.equal(hamisHiany('The announcement does not say when it will arrive.', 'We are testing the tool with partners.').length, 0);
  assert.equal(hamisHiany("The announcement doesn't spell out license terms, though it does say where the model is available now.", 'are available today on Kimi.com').length, 0);
  assert.equal(hamisHiany("If an app you want isn't listed yet, the announcement doesn't say when it will arrive.", 'Available to all Google Workspace customers').length, 0);
});
const CANVAS = "Google's own guidance walks through each step. Google's official guide notes that the option can sit under that menu. Google's guide describes it as more complicated than it needs to be.";
t('📖 Gemini Canvas: Zapier-cikk „Google hivatalos útmutatójaként” → jelez és elutasít', () => {
  const r = hamisUtmutato(CANVAS, ['https://zapier.com/blog/gemini-canvas'], 'Gemini Canvas: What it is and how to use it By Sara J. Nguyen');
  assert.equal(r.ceg, 'Google'); assert.equal(r.n, 3); assert.deepEqual(r.kiado, ['zapier']);
  assert.match(hamisHianyJelzesek(CANVAS, ['https://zapier.com/blog/gemini-canvas'], 'x')[0], /^WRONG_ANNOUNCER: /);
});
t('📖 a cég saját oldala, a forrásban említett útmutató és a „nézd meg a súgót” → csend', () => {
  assert.equal(hamisUtmutato(CANVAS, ['https://blog.google/x'], 'x'), null);
  assert.equal(hamisUtmutato(CANVAS, ['https://zapier.com/blog/x'], "According to Google's prompting guide, be specific."), null);
  assert.equal(hamisUtmutato("Check Google's official documentation. See Google's guide before you start.", ['https://zapier.com/blog/x'], 'x'), null);
});
t('📖 Gemini Omni: Zapier-cikk „Google bejelentéseként”, bár a Zapiert is megnevezi → jelez', () => {
  const o = "Google's new announcement suggests those easy giveaways are fading. Google's announcement says AI video models can now produce footage that looks really good. According to the Zapier guide this article is based on, Omni works in Flow.";
  const l = ['https://zapier.com/blog/gemini-omni'];
  assert.equal(hamisUtmutato(o, l, "Gemini Omni, Google's latest model, is no exception.").n, 2);
  assert.equal(hamisUtmutato(o, ['https://blog.google/x'], 'x'), null);
  assert.equal(hamisUtmutato(o, l, "In Google's announcement of Omni, the company said…"), null);
});
t('⬇️ GitHub Copilot app: „nem nevez meg letöltési oldalt” a forrás ellenében → jelez', () => {
  const f = 'Download the GitHub Copilot app and sign in. Start a local session in a repository you trust.';
  assert.deepEqual(hamisHiany('The announcement does not name a download page or app store listing for the GitHub Copilot app.', f).map(x => x.tema), ['letöltés']);
  assert.equal(hamisHiany('The announcement does not name a download page.', 'We are testing an app.').length, 0);
});
t('🔑 MiniMax M4: „nem ad hozzáférési részleteket” a forrás ellenében → jelez', () => {
  const m = 'The announcement gives no release date or access details beyond what is listed on its own page.';
  assert.deepEqual(hamisHiany(m, 'Available via: API: https://platform.minimax.io').map(x => x.tema), ['elérhetőség']);
  assert.equal(hamisHiany(m, 'We are training a new model.').length, 0);
});
t('🔌 BEKÖTVE: a hír jelzései közt van, elutasít; útmutatóra nem fut; az író is megkapta a szabályt', () => {
  const j = { article_markdown: YT, original_title: 'x', _meta: { source_links: PICSART } };
  assert.ok(forrasHirJelzesek(j, '').some(x => x.startsWith('WRONG_ANNOUNCER')));
  assert.equal(forrasHirJelzesek({ ...j, _meta: { ...j._meta, type: 'guide' } }, '').length, 0);
  assert.ok(BLOCKING_CODES.includes('WRONG_ANNOUNCER') && BLOCKING_CODES.includes('FALSE_UNKNOWN'));
  const iro = readFileSync(new URL('../agents/iro/agent.js', import.meta.url), 'utf-8');
  assert.ok(iro.includes('WHO ANNOUNCED IT:') && iro.includes('AVAILABILITY: search the whole source'));
});
// Élő tartalom: csak figyelmeztet (új tartalom ne állítsa meg a CI-t)
const dir = new URL('../content/articles/', import.meta.url);
const rossz = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => [f, JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), 'utf-8'))])
  .filter(([f, j]) => !utmutatoE(f, j) && rosszBejelento(j.article_markdown, j._meta?.source_links || [j._meta?.source_link]));
console.log(rossz.length ? '⚠️ rossz bejelentő élő hírben: ' + rossz.map(([, j]) => j._meta.slug).join(', ') : '  ✓ élő hírek: 0 rossz bejelentő');
console.log(`✅ forras-hamis-hiany.test: ${pass} eset rendben`);
