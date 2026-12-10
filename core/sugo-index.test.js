// core/sugo-index.js — a hivatalos súgók cikklistája a „🔧 Ha elakadsz” dobozhoz (2026-10-24). Ingyenes, hálózat nélküli.
//
// A MÉRCE IRÁNYA: a veszély az, hogy (1) nem jóváhagyott oldal kerül forrásnak (pl. egy
// help.openai.com.evil.example), (2) rossz súgó jut egy eszközhöz, (3) egy letöltési hiba
// megállítja a futást.
import assert from 'node:assert/strict';
import { engedelyezett, szolgaltatok, sitemapCikkek, linkCikkek, listaCikkek, slugCim, indexLetolt, ENGEDELY, FORRASOK } from './sugo-index.js';

// 1) engedélylista — csak a user által jóváhagyott 7 szolgáltató (10-23), pontos előtaggal
for (const u of ['https://help.openai.com/en/articles/8555545-uploading-files', 'https://support.claude.com/en/articles/1-x',
  'https://support.google.com/gemini/answer/13594961', 'https://support.google.com/photos/answer/1',
  'https://support.microsoft.com/en-us/microsoft-copilot/x', 'https://help.mistral.ai/en/articles/1-x',
  'https://www.perplexity.ai/help-center/en/x'])   // 11-12: a Perplexity jóváhagyva (spec 4.1)
  assert.ok(engedelyezett(u), 'el kellett volna fogadni: ' + u);
for (const u of ['https://help.openai.com.evil.example/en/articles/1', 'http://help.openai.com/en/articles/1',
  'https://support.google.com/youtube/answer/1', 'https://example.com/help.openai.com/', '', null])
  assert.ok(!engedelyezett(u), 'nem lett volna szabad elfogadni: ' + u);
assert.ok(ENGEDELY.every(p => p.startsWith('https://') && p.endsWith('/')));

// új előtagok (spec 4.1, user 11-12)
for (const u of ['https://www.perplexity.ai/help-center/en/articles/1-x', 'https://docs.x.ai/grok/x', 'https://docs.x.ai/x-subscription/x',
  'https://docs.github.com/en/copilot/get-started', 'https://huggingface.co/docs/hub', 'https://docs.cohere.com/docs/x',
  'https://duckduckgo.com/duckduckgo-help-pages/ai-features/x', 'https://proton.me/support/lumo-x', 'https://docs.z.ai/guides/x',
  'https://elevenlabs.io/docs/overview/x', 'https://api-docs.deepseek.com/news/x', 'https://platform.kimi.ai/docs/x',
  'https://platform.minimax.io/docs/x', 'https://brave.com/leo/'])
  assert.ok(engedelyezett(u), 'új jóváhagyott előtag: ' + u);
for (const u of ['https://docs.x.ai/developers/x', 'https://docs.x.ai/console/x', 'https://docs.github.com/en/actions/x', 'https://brave.com/search/'])
  assert.ok(!engedelyezett(u), 'jóváhagyáson kívüli rész: ' + u);

// 11-18 (user-jóváhagyás 11-17): Kimi felhasználói súgó — az ANGOL súgóközpont: www.kimi.com/en/help/
// (11-18 mérés: a www.kimi.com/help/* a KÍNAI súgó, címe pl. „Kimi 新手入门指南” — az NINCS jóváhagyva)
assert.ok(engedelyezett('https://www.kimi.com/en/help/new-user-guide/x'), 'Kimi angol súgó jóváhagyva');
assert.ok(!engedelyezett('https://www.kimi.com/help/new-user-guide/x'), 'a kínai /help/ előtag NINCS jóváhagyva');
assert.ok(!engedelyezett('https://www.kimi.com/'), 'a Kimi főoldal nincs jóváhagyva');
assert.ok(!engedelyezett('https://www.kimi.com/chat/x'), 'a Kimi többi része nincs jóváhagyva');
assert.ok(!engedelyezett('https://www.kimi.com/en/helpx/x'), 'nem szakasz-határos előtag');
assert.equal(FORRASOK.kimi.length, 2, 'Kimi: platform-dok sor + súgó-sitemap sor');
assert.equal(FORRASOK.kimi[0].lap, 'https://platform.kimi.ai/docs', 'a platform.kimi.ai sor marad');
assert.equal(FORRASOK.kimi[1].sitemap, 'https://www.kimi.com/sitemap/sitemap-ug-helpcenter-en-cn.xml');
{
  const xml = ['/en/help/new-user-guide/x', '/en/help/kimi-api/y', '/en/help/search', '/en/help', '/en/help/new-user-guide', '/en/help/membership/y-z',
    '/help/new-user-guide/x', '/en/help/search/z']
    .map(u => '<loc>https://www.kimi.com' + u + '</loc>').join('');
  assert.deepEqual(sitemapCikkek(xml, FORRASOK.kimi[1].minta, FORRASOK.kimi[1].kizar).map(c => c.url),
    ['https://www.kimi.com/en/help/new-user-guide/x', 'https://www.kimi.com/en/help/membership/y-z'],
    'csak az angol súgócikkek (kimi-api, search, /en/help gyökér, szakasz-nyitólap, kínai /help/ kihagyva)');
}

// lista-forrás (GitHub pagelist: soronként egy útvonal)
assert.deepEqual(listaCikkek('/en/copilot/get-started\n/en/actions/x\n/en/copilot/how-tos/chat\n', 'https://docs.github.com', /^\/en\/copilot\//).map(c => c.url),
  ['https://docs.github.com/en/copilot/get-started', 'https://docs.github.com/en/copilot/how-tos/chat']);
// kizáró minta minden forrásfajtánál
assert.equal(sitemapCikkek('<loc>https://docs.z.ai/api-reference/a</loc><loc>https://docs.z.ai/guides/b</loc>', /docs\.z\.ai\//, /\/api-reference\//).length, 1);
assert.equal(linkCikkek('<a href="/docs/_mintlify/x">Assets x</a><a href="/docs/guide/chat">Chat guide</a>', 'https://platform.kimi.ai', /^\/docs\//, /\/_mintlify\//).length, 1);
assert.equal(listaCikkek('/en/copilot/a\n/en/copilot/api/b\n', 'https://docs.github.com', /^\/en\/copilot\//, /\/api\//).length, 1);
// 200-as HTML-hibalap sitemap helyett → 0 cikk, nincs kivétel
const hibalap = async () => ({ ok: true, text: async () => '<html><title>Just a moment...</title></html>' });
assert.deepEqual(await indexLetolt('perplexity', hibalap), []);
// egy-lapos forrás: letöltés nélkül az egy cikk
let hivas = 0;
assert.deepEqual(await indexLetolt('braveleo', async () => { hivas++; throw new Error('nem kéne'); }), [{ url: 'https://brave.com/leo/', cim: 'Brave Leo', termekoldal: true }]);   // 11-17: az egy-lapos termékoldal jelölve (core/sugo-horgony.js: csak bevezetőt horgonyoz)
assert.equal(hivas, 0);
// minden FORRASOK-elem forrás-URL-je https, és minden elem mintája RegExp
for (const [k, lista] of Object.entries(FORRASOK)) for (const f of lista) {
  // 12-10: + rögzített cikklista (`cikkek`, Pomelli / Brave Search) — ott nincs minta, de minden tétel https + jóváhagyott (lent külön őr)
  if (f.cikkek) { assert.ok(Array.isArray(f.cikkek) && f.cikkek.length && f.cikkek.every(c => String(c.url).startsWith('https://') && engedelyezett(c.url)), k); continue; }
  assert.ok(String(f.sitemap || f.lap || f.lista || f.llms || f.egy).startsWith('https://'), k);   // 12-01: + llms (Recraft)
  assert.ok(f.minta instanceof RegExp, k);
  if (f.egy) assert.ok(engedelyezett(f.egy), k + ': az egy-lapos forrás URL-je nincs az engedélylistán: ' + f.egy);   // 11-14
}
// mind a 13 új kulcs megvan (a letöltési cím egy index-lap, nem cikk → az engedélylistát a cikk-URL-ek tesztelik)
for (const k of ['perplexity', 'grok', 'githubcopilot', 'huggingface', 'cohere', 'duckai', 'lumo', 'zai', 'elevenlabs', 'deepseek', 'kimi', 'minimax', 'braveleo'])
  assert.ok(Array.isArray(FORRASOK[k]) && FORRASOK[k].length, 'hiányzó új forrás: ' + k);

// 2) eszköz → súgó
assert.deepEqual(szolgaltatok('ChatGPT', 'OpenAI'), ['openai']);
assert.deepEqual(szolgaltatok('Claude', 'Anthropic'), ['claude']);
assert.deepEqual(szolgaltatok('Gemini', 'Google'), ['gemini']);
assert.deepEqual(szolgaltatok('Google Photos', 'Google'), ['photos']);
assert.deepEqual(szolgaltatok('Copilot', 'Microsoft'), ['microsoft']);
assert.deepEqual(szolgaltatok('Microsoft 365 Copilot', 'Microsoft'), ['microsoft']);
assert.deepEqual(szolgaltatok('Le Chat', 'Mistral'), ['mistral']);
assert.deepEqual(szolgaltatok('', ''), ['openai', 'gemini', 'claude'], 'eszköz nélküli útmutató: a nagy asszisztensek súgója');
assert.deepEqual(szolgaltatok('Perplexity', 'Perplexity'), [], 'a doboz-bővítés egy későbbi rész feladata → most nincs doboz');
assert.deepEqual(szolgaltatok('GitHub Copilot', 'GitHub'), [], 'a GitHub Copilot NEM a Microsoft-súgó (jóváhagyás kell)');
assert.deepEqual(szolgaltatok('Qwen', 'Alibaba'), []);

// 3) slug → olvasható cím
assert.equal(slugCim('https://help.openai.com/en/articles/8555545-uploading-files-and-audio-to-chatgpt'), 'Uploading files and audio to chatgpt');
assert.equal(slugCim('https://support.microsoft.com/en-us/microsoft-copilot/conversation-history-in-microsoft-copilot'), 'Conversation history in microsoft copilot');

// 4) sitemap-elemző: csak a mintára illő, egyedi, engedélyezett cím
{
  const xml = `<urlset><url><loc>https://support.claude.com/en/articles/123-how-to-upload-files</loc></url>
    <url><loc>https://support.claude.com/fr/articles/123-televerser</loc></url>
    <url><loc>https://support.claude.com/en/articles/123-how-to-upload-files</loc></url>
    <url><loc>https://evil.example/en/articles/9-x</loc></url></urlset>`;
  assert.deepEqual(sitemapCikkek(xml, /\/en\/articles\//), [{ url: 'https://support.claude.com/en/articles/123-how-to-upload-files', cim: 'How to upload files' }]);
}

// 5) link-elemző: relatív → abszolút, a link szövege a cím, külső link és duplikátum nincs
{
  const html = `<a href="/gemini/answer/13594961?hl=en">Upload files to Gemini</a> <a href="/gemini/answer/13594961?hl=en&co=x">dup</a>
    <a href="https://other.example/gemini/answer/1">külső</a> <a href="/gemini/answer/15000000"><span>Fix   problems</span> with Gems</a>`;
  assert.deepEqual(linkCikkek(html, 'https://support.google.com', /^\/gemini\/answer\/\d+/), [
    { url: 'https://support.google.com/gemini/answer/13594961', cim: 'Upload files to Gemini' },
    { url: 'https://support.google.com/gemini/answer/15000000', cim: 'Fix problems with Gems' }
  ]);
}

// 5b) CÍMEK (független átnézés 10-24): az OpenAI-gyűjtőlap linkje „Cím + Leírás” → a jelölt-pontozás a leírás
// szavaira is illett (pl. CarPlay-cikk a „resume” szóra). Csak a cím kell.
{
  const A = 'https://help.openai.com', M = /^\/en\/articles\/\d+/;
  // blokkelemes horgony: az első címsor (h1–h6) a cím
  assert.deepEqual(linkCikkek('<a href="/en/articles/8555545-uploading-files"><div><h3>Uploading files and audio to ChatGPT</h3><p>Upload documents, spreadsheets, presentations</p></div></a>', A, M),
    [{ url: 'https://help.openai.com/en/articles/8555545-uploading-files', cim: 'Uploading files and audio to ChatGPT' }]);
  // címsor nélkül: az első (belső) blokk
  assert.equal(linkCikkek('<a href="/en/articles/1-x"><div><div>Chat and file retention</div><div>Understand how chats are kept</div></div></a>', A, M)[0].cim, 'Chat and file retention');
  // sima szöveg >80 karakter: vágás az első mondatkezdő nagybetűs szónál (≥3 szó után)
  const vag = t => linkCikkek(`<a href="/en/articles/2-x">${t}</a>`, A, M)[0].cim;
  assert.equal(vag('Uploading files and audio to ChatGPT Upload documents, spreadsheets, presentations and more to ChatGPT'), 'Uploading files and audio to ChatGPT');
  assert.equal(vag('ChatGPT capabilities overview Learn about ChatGPT&#8217;s tools for working with files, images and more'), 'ChatGPT capabilities overview');
  assert.equal(vag('Using ChatGPT in CarPlay Use ChatGPT in Apple CarPlay to start or resume conversations hands-free'), 'Using ChatGPT in CarPlay');
  assert.equal(vag('Using ChatGPT with Apple Music Learn how to connect your Apple Music account and build playlists'), 'Using ChatGPT with Apple Music',
    'két nagybetűs szó egymás után (Apple Music) = név, nem mondatkezdés');
  assert.equal(vag('Use Gemini Apps with Google Workspace'), 'Use Gemini Apps with Google Workspace', '80 karakter alatt nincs vágás');
  // általános első linkszöveg („Learn more”) → a később jövő valódi cím felülírja (a sorrend marad)
  const G = 'https://support.google.com', GM = /^\/gemini\/answer\/\d+$/;
  assert.deepEqual(linkCikkek('<a href="/gemini/answer/123?hl=en">Learn more</a><a href="/gemini/answer/9">Use Gems</a>' +
    '<a href="/gemini/answer/123">Generate &amp; edit images &quot;fast&quot;</a><a href="/gemini/answer/9">Read more</a>', G, GM), [
    { url: 'https://support.google.com/gemini/answer/123', cim: 'Generate & edit images "fast"' },
    { url: 'https://support.google.com/gemini/answer/9', cim: 'Use Gems' }
  ]);
  for (const g of ['Read more', 'Here', 'Learn more about this'])
    assert.equal(linkCikkek(`<a href="/gemini/answer/5">${g}</a><a href="/gemini/answer/5">Manage your Gemini activity</a>`, G, GM)[0].cim, 'Manage your Gemini activity', g);
  // HTML-entitások
  assert.equal(vag('Gemini&#8217;s &rsquo;new&rsquo; tools&nbsp;for &#x27;you&#39; &amp; me'), 'Gemini’s ’new’ tools for \'you\' & me');
}
// slugCim: a Microsoft-cikkek végén álló GUID nem a cím része
assert.equal(slugCim('https://support.microsoft.com/en-us/office/use-copilot-in-word-2c3e4f5a-1b2c-3d4e-5f6a-7b8c9d0e1f2a'), 'Use copilot in word');
assert.equal(slugCim('https://support.microsoft.com/en-us/topic/copilot-faq-2C3E4F5A-1B2C-4D5E-8F90-1234567890AB'), 'Copilot faq');
// engedélylista: normalizált URL (független átnézés 10-24) — a „..” szakasz kiléphetne az engedélyezett előtagból
for (const u of ['https://support.google.com/gemini/../accounts/x', 'https://support.google.com/gemini/x/../answer/1', 'https://support.google.com/gemini/%2e%2e/accounts/x',
  'https://help.openai.com:8443/en/articles/1', 'https://user@help.openai.com/en/articles/1'])
  assert.ok(!engedelyezett(u), 'nem lett volna szabad elfogadni: ' + u);

// 6) letöltési hiba → üres lista, nem kivétel
{
  const rossz = async () => { throw new Error('hálózat'); };
  assert.deepEqual(await indexLetolt('openai', rossz), []);
  assert.deepEqual(await indexLetolt('ismeretlen', rossz), []);
  const ures = async () => ({ ok: false, status: 403, text: async () => '' });
  assert.deepEqual(await indexLetolt('claude', ures), []);
}

// 11-05: MINDEN szolgáltatónak, amit a szolgaltatok() visszaadhat, LEGYEN letöltési forrása. A 'notebooklm' be volt
// kötve, forrása nem volt → üres lista, a „Ha elakadsz” doboz minden NotebookLM-útmutatónál némán kimaradt
// (a riport naponta „kimaradt: index ×3”-at írt, ami letöltési hibának látszott).
{
  const { FORRASOK } = await import('./sugo-index.js');
  const eszkozok = [['', ''], ['ChatGPT', 'OpenAI'], ['Claude', 'Anthropic'], ['Gemini', 'Google'], ['NotebookLM', 'Google'],
    ['Gemini Notebook', 'Google'], ['Google Photos', 'Google'], ['Copilot', 'Microsoft'], ['Le Chat', 'Mistral']];
  for (const [t, c] of eszkozok) for (const s of szolgaltatok(t, c)) {
    assert.ok(Array.isArray(FORRASOK[s]) && FORRASOK[s].length, `🔴 a(z) „${s}” súgónak nincs letöltési forrása (${t || 'üres'})`);
    for (const f of FORRASOK[s]) assert.ok(engedelyezett(f.sitemap || f.lap), `🔴 a(z) „${s}” forrása nincs az engedélylistán: ${f.sitemap || f.lap}`);
  }
  // a Gemini Notebook (volt NotebookLM, 2026-07-16) súgója — a régi cím ide irányít
  assert.deepEqual(szolgaltatok('Gemini Notebook', 'Google'), ['notebooklm']);
  assert.ok(engedelyezett('https://support.google.com/gemininotebook/answer/16206563'));
  const lap = '<a href="/gemininotebook/answer/16206563?hl=en&amp;ref_topic=1">Create a notebook in Gemini Notebook</a>';
  assert.deepEqual(linkCikkek(lap, 'https://support.google.com', FORRASOK.notebooklm[0].minta),
    [{ url: 'https://support.google.com/gemininotebook/answer/16206563', cim: 'Create a notebook in Gemini Notebook' }]);
}

// 11-14 (tényközpont 1a, Task 4): indexLetolt végponttól végpontig egy `lista` forrásra (githubcopilot) — hamis letöltéssel.
// A darabszám és az URL-ek pontosan: a nem-copilot sor és a duplikátum kiesik, a lekérdezés-rész levágva.
{
  const kert = [];
  const fetchFn = async url => {
    kert.push(url);
    return { ok: true, text: async () => ['/en/copilot/get-started', '/en/actions/workflows', '/en/copilot/how-tos/chat',
      '/en/copilot/get-started', '/en/copilot/concepts/agents?tool=vscode', 'nem-utvonal', ''].join('\n') };
  };
  const ki = await indexLetolt('githubcopilot', fetchFn);
  assert.deepEqual(kert, [FORRASOK.githubcopilot[0].lista], 'egyetlen letöltés: a pagelist');
  assert.deepEqual(ki.map(c => c.url), ['https://docs.github.com/en/copilot/get-started', 'https://docs.github.com/en/copilot/how-tos/chat',
    'https://docs.github.com/en/copilot/concepts/agents']);
  assert.equal(ki.length, 3);
  assert.equal(ki[1].cim, 'Chat');
}

// 11-14 (Task 4): a Duck.ai index CSAK AI-témájú cikkeket ad (a böngésző/VPN/adatvédelem egyéb cikkei nem).
// A fixtúra a DuckDuckGo-súgó sitemapjának valódi URL-alakjai (csak címek, szöveg nincs).
{
  const D = 'https://duckduckgo.com/duckduckgo-help-pages/';
  const ai = ['ai-features/opting-out-of-ai', 'ai-features/about-noaiduckduckgocom', 'duckai', 'duckai/chat-models', 'duckai/usage-limits',
    'privacy-pro/duckai', 'privacy-pro/duck-ai/does-duckai-support-file-uploads', 'choosing-the-best-model-for-my-duckai-chat', 'optional-ai',
    'what-information-does-duckai-share-with-model-providers', 'how-does-duckduckgo-run-duckai-experiments-while-protecting-my-privacy',
    'results/ai-assisted-answers'];
  const nemAi = ['privacy-pro/vpn/how-to-set-up-vpn', 'privacy-pro/personal-information-removal/what-is-pir', 'email-protection/duck-addresses/x',
    'sync-and-backup/enable-sync-and-backup', 'results/duckassistbot', 'results/syntax', 'web-browsing-privacy/', 'settings/save', 'threat-protection/scam-blocker'];
  const xml = '<urlset>' + [...ai, ...nemAi].map(u => `<url><loc>${D}${u}</loc></url>`).join('') + '</urlset>';
  const fetchFn = async () => ({ ok: true, text: async () => xml });
  const ki = (await indexLetolt('duckai', fetchFn)).map(c => c.url);
  assert.deepEqual(ki, ai.map(u => D + u), 'a Duck.ai-index pontosan az AI-témájú cikkek');
}

// 11-14 (Task 4): a Lumo index a proton.me/support sitemapból csak a Lumo-cikkeket (angol útvonal, nincs más Proton-termék, nincs nyelvi változat).
{
  const P = 'https://proton.me/';
  const lumo = ['support/lumo', 'support/lumo-getting-started', 'support/lumo-memory', 'support/custom-lumos', 'support/apertus-lumo', 'support/connect-slack-lumo'];
  const mas = ['support/mail/addresses-identities', 'support/drive/albums', 'support/account/manage-account/data-recovery', 'support/vpn-setup-linux',
    'de/support/lumo', 'ja/support/lumo-memory', 'support/account/lumo-nem-cikk/valami', 'lumo/pricing', 'blog/lumo-security-model'];
  const xml = '<urlset>' + [...lumo, ...mas].map(u => `<url><loc>${P}${u}</loc><lastmod>2026-10-09T01:58:19.000Z</lastmod></url>`).join('') + '</urlset>';
  const fetchFn = async () => ({ ok: true, text: async () => xml });
  assert.deepEqual((await indexLetolt('lumo', fetchFn)).map(c => c.url), lumo.map(u => P + u), 'a Lumo-index pontosan a Lumo-cikkek');
}

// 11-14 (záró átnézés, I-3): a proton.me/support/ előtag nem hagyja jóvá az egész Proton-súgót — csak a Lumo-cikkeket
// (a spec 4.1 csak a Lumót engedte). Nem Lumo Proton-cikk, nyelvi változat, részszó („columbus”) nem mehet át.
{
  for (const ut of ['support/lumo', 'support/lumo-getting-started', 'support/custom-lumos', 'support/apertus-lumo', 'support/connect-slack-lumo', 'support/lumo-memory'])
    assert.ok(engedelyezett('https://proton.me/' + ut), 'Lumo-cikk: ' + ut);
  for (const ut of ['support/pass-getting-started', 'support/vpn-setup-linux', 'support/mail/x', 'support/mail/lumo-x', 'de/support/lumo', 'support/columbus-day',
    'support/lumos-x/y', 'support/xlumo', 'support/lumox', 'support/', 'support', 'support/sitemap.xml', 'lumo/pricing', 'support/pass-lumo/x'])
    assert.ok(!engedelyezett('https://proton.me/' + ut), 'nem Lumo-cikk, nem mehet át: ' + ut);
  assert.ok(!engedelyezett('https://proton.me/support/lumo/../pass-x'), '„..” szakasz');
  // a Lumo-index mintája ugyanaz a szabály (DRY): a FORRASOK.lumo.minta és az engedélyezett() egyet mond
  for (const ut of ['support/lumo-x', 'support/custom-lumos', 'support/columbus-day', 'support/xlumo', 'support/pass-x'])
    assert.equal(FORRASOK.lumo[0].minta.test('https://proton.me/' + ut), engedelyezett('https://proton.me/' + ut), 'minta ≠ engedélyezett: ' + ut);
  // a sitemap-URL (forrás, nem cikk) nem megy át az engedelyezett()-en — az indexLetolt nem is hívja rá
  assert.ok(!engedelyezett(FORRASOK.lumo[0].sitemap));
}

// 11-30 (user-jóváhagyás: „Mind a 8”): Word, Google Docs/Meet/Flow, Midjourney, Picsart, Zapier, Together AI
{
  for (const u of ['https://support.microsoft.com/en-us/word/x', 'https://support.google.com/docs/answer/1', 'https://support.google.com/meet/answer/2',
    'https://support.google.com/flow/answer/3', 'https://docs.midjourney.com/hc/en-us/articles/4-x', 'https://support.picsart.com/hc/en-us/articles/5-x',
    'https://help.zapier.com/hc/en-us/articles/6-x', 'https://docs.together.ai/docs/quickstart'])
    assert.ok(engedelyezett(u), '11-30 jóváhagyott: ' + u);
  for (const u of ['https://support.picsart.com/hc/es/articles/1', 'https://support.picsart.com/hc/en-us/community/x', 'https://help.zapier.com/hc/en-us/community/x',
    'https://help.zapier.com/hc/de/articles/1', 'https://docs.midjourney.com/hc/fr/articles/1', 'https://docs.midjourney.com/hc/en-us/community/x',
    'https://support.google.com/youtube/answer/1', 'https://support.google.com/docsx/answer/1', 'https://support.google.com/flowx/answer/1',
    'https://docs.together.ai/reference/x', 'https://docs.together.ai/changelog/x', 'https://docs.together.ai.evil.example/docs/x'])
    assert.ok(!engedelyezett(u), '11-30: jóváhagyáson kívül: ' + u);
  assert.ok(ENGEDELY.every(p => p.startsWith('https://') && p.endsWith('/')));

  for (const k of ['word', 'googledocs', 'googlemeet', 'googleflow', 'midjourney', 'picsart', 'zapier', 'together'])
    assert.ok(Array.isArray(FORRASOK[k]) && FORRASOK[k].length === 1, 'hiányzó 11-30 forrás: ' + k);

  // Word: sitemap, csak az angol Word-cikkek
  const w = FORRASOK.word[0];
  assert.equal(w.sitemap, 'https://support.microsoft.com/_sitemaps/word_en-us_1.xml');
  assert.deepEqual(sitemapCikkek('<loc>https://support.microsoft.com/en-us/word/insert-a-table-1</loc><loc>https://support.microsoft.com/de-de/word/tabelle-2</loc>' +
    '<loc>https://support.microsoft.com/en-us/excel/sum-3</loc>', w.minta, w.kizar).map(c => c.url), ['https://support.microsoft.com/en-us/word/insert-a-table-1']);

  // Google-súgók: lap-forrás, csak a saját termék /answer/<szám> linkjei
  for (const [k, t, masT] of [['googledocs', 'docs', 'meet'], ['googlemeet', 'meet', 'docs'], ['googleflow', 'flow', 'meet']]) {
    const f = FORRASOK[k][0];
    assert.equal(f.lap, `https://support.google.com/${t}/?hl=en`);
    assert.deepEqual(linkCikkek(`<a href="/${t}/answer/111?hl=en">Create a thing in ${t}</a> <a href="/${masT}/answer/222">Másik termék</a>` +
      `<a href="/${t}/topic/333">Témakör</a> <a href="/${t}/answer/abc">Nem szám</a>`, f.alap, f.minta, f.kizar),
    [{ url: `https://support.google.com/${t}/answer/111`, cim: `Create a thing in ${t}` }], k);
  }

  // help-center (Zendesk) sitemapok: csak a /hc/en-us/articles/ cikkek
  for (const [k, host] of [['midjourney', 'docs.midjourney.com'], ['picsart', 'support.picsart.com'], ['zapier', 'help.zapier.com']]) {
    const f = FORRASOK[k][0];
    assert.equal(f.sitemap, `https://${host}/hc/sitemap.xml`);
    assert.deepEqual(sitemapCikkek(`<loc>https://${host}/hc/en-us/articles/100-how-to-x</loc><loc>https://${host}/hc/es/articles/101-como</loc>` +
      `<loc>https://${host}/hc/en-us/sections/102-s</loc><loc>https://${host}/hc/en-us/articles/100-how-to-x</loc>`, f.minta, f.kizar).map(c => c.url),
    [`https://${host}/hc/en-us/articles/100-how-to-x`], k);
  }

  // Together AI: csak /docs/, a reference / api-reference kizárva
  const tg = FORRASOK.together[0];
  assert.equal(tg.sitemap, 'https://docs.together.ai/sitemap.xml');
  assert.deepEqual(sitemapCikkek('<loc>https://docs.together.ai/docs/quickstart</loc><loc>https://docs.together.ai/reference/chat</loc>' +
    '<loc>https://docs.together.ai/docs/api-reference/x</loc><loc>https://docs.together.ai/api-reference/y</loc><loc>https://docs.together.ai/changelog/z</loc>', tg.minta, tg.kizar).map(c => c.url),
  ['https://docs.together.ai/docs/quickstart']);
}

// 12-01: a Google-súgók kezdőlapja csak a KIEMELT cikkeket linkeli (Docs 81 a ~300-ból) — a horgony ezért nem talált
// pl. „Use inline captions & cross-references in Google Docs” cikket (11-30/12-01: Docs, Meet „nincs illő súgócikk”).
// A `temak` minta: a kezdőlap téma-oldalait (/<termék>/topic/<szám>) is bejárjuk, legfeljebb TEMA_MELYSEG szintig és
// TEMA_MAX lapig. (robots.txt: a /topic/ engedélyezett, csak a /search és /api tiltott — mérve 12-01.)
{
  const { TEMA_MAX, TEMA_MELYSEG } = await import('./sugo-index.js');
  assert.ok(TEMA_MELYSEG >= 1 && TEMA_MELYSEG <= 3, 'értelmes bejárási mélység');
  assert.ok(TEMA_MAX >= 20 && TEMA_MAX <= 60, 'a futásonkénti letöltés korlátos');
  for (const k of ['googledocs', 'googlemeet', 'gemini', 'photos']) {
    assert.ok(FORRASOK[k][0].temak instanceof RegExp, k + ': hiányzik a téma-bejárás');
    assert.ok(FORRASOK[k][0].temak.test('/' + FORRASOK[k][0].lap.split('/')[3] + '/topic/123'), k + ': a minta a saját téma-oldalait fogja');
    assert.ok(!FORRASOK[k][0].temak.test('/' + FORRASOK[k][0].lap.split('/')[3] + '/search'), k + ': a keresőt nem járja');
  }
  const G = 'https://support.google.com';
  const lapok = {
    [G + '/docs/?hl=en']: '<a href="/docs/answer/1">Kiemelt cikk</a><a href="/docs/topic/10">Téma</a><a href="/docs/search?q=x">Keresés</a><a href="/meet/topic/99">Más termék</a>',
    [G + '/docs/topic/10?hl=en']: '<a href="https://support.google.com/docs/answer/2?hl=en">Use inline captions &amp; cross-references in Google Docs</a><a href="/docs/topic/11">Al-téma</a><a href="/docs/answer/1">Kiemelt cikk</a>',
    [G + '/docs/topic/11?hl=en']: '<a href="/docs/answer/3">Mély cikk</a><a href="/docs/topic/10">vissza</a><a href="/docs/topic/12">még mélyebb</a>',
    [G + '/docs/topic/12?hl=en']: '<a href="/docs/answer/4">Túl mély</a>'
  };
  const kert = [];
  const fetchFn = async url => { kert.push(url); return lapok[url] ? { ok: true, text: async () => lapok[url] } : { ok: false, text: async () => '' }; };
  const ki = await indexLetolt('googledocs', fetchFn);
  const urlek = ki.map(c => c.url);
  assert.deepEqual(urlek.slice(0, 3), [G + '/docs/answer/1', G + '/docs/answer/2', G + '/docs/answer/3'], 'a kezdőlap cikkei elöl, utánuk a téma-oldalaké, sorrendben');
  assert.equal(new Set(urlek).size, urlek.length, 'nincs ismétlődő cikk');
  assert.equal(ki.find(c => c.url === G + '/docs/answer/2').cim, 'Use inline captions & cross-references in Google Docs');
  assert.ok(!kert.some(u => /\/search|\/meet\//.test(u)), 'keresőt és más terméket nem tölt le: ' + kert.join(' '));
  assert.equal(kert.filter(u => u.includes('/docs/topic/10')).length, 1, 'egy téma-oldalt egyszer tölt le (kör esetén is)');
  if (TEMA_MELYSEG === 2) assert.ok(!urlek.includes(G + '/docs/answer/4') && !kert.some(u => u.includes('/topic/12')), 'a mélységkorlát tart');
  // plafon: 100 téma-oldal a kezdőlapon → legfeljebb TEMA_MAX letöltés a kezdőlapon felül
  const sok = '<a href="/docs/answer/1">A</a>' + Array.from({ length: 100 }, (_, i) => `<a href="/docs/topic/${500 + i}">T${i}</a>`).join('');
  let n = 0;
  await indexLetolt('googledocs', async url => { n++; return { ok: true, text: async () => (url.includes('/topic/') ? '' : sok) }; });
  assert.ok(n <= 1 + TEMA_MAX, 'a téma-letöltés plafonja tart: ' + n);
  // egy téma-oldal hibája nem viszi el a többit
  const hibas = await indexLetolt('googledocs', async url => { if (url.includes('/topic/11')) throw new Error('x'); return lapok[url] ? { ok: true, text: async () => lapok[url] } : { ok: false }; });
  assert.ok(hibas.some(c => c.url === G + '/docs/answer/2'), 'a hibás al-téma mellett a többi cikk megmarad');
  // a nem-Google `lap` forrás (temak nélkül) változatlanul csak a kezdőlapot tölti le
  const kert2 = [];
  await indexLetolt('openai', async url => { kert2.push(url); return { ok: true, text: async () => '<a href="/en/articles/1-x">Cikk egy</a>' }; });
  assert.equal(kert2.length, 1, 'temak nélkül nincs bejárás');
}

// 12-01: Suno (Intercom: kategória-oldalak → cikkek), Ideogram (sitemap, a cégbemutató nélkül),
// Recraft (llms.txt — markdown-linkek, .md levágva, API/MCP nélkül), Upscayl (a projekt GitHub-wikije, előzmény-lap nélkül)
{
  // engedély: a cikkek igen, a szomszédos / fejlesztői részek nem
  for (const u of ['https://help.suno.com/en/articles/3484161-what-are-personas', 'https://docs.ideogram.ai/create/ai-assistants',
    'https://www.recraft.ai/docs/recraft-studio/vectorize', 'https://github.com/upscayl/upscayl/wiki/Guide'])
    assert.ok(engedelyezett(u), 'engedélyezett: ' + u);
  for (const u of ['https://help.suno.com/de/articles/1', 'https://suno.com/blog/x', 'https://github.com/upscayl/upscayl/issues/1',
    'https://github.com/other/repo/wiki/Guide', 'https://www.recraft.ai/blog/x'])
    assert.ok(!engedelyezett(u), 'nem engedélyezett: ' + u);
  // Ideogram: a cégbemutató (about-ideogram) kimarad
  const ix = '<loc>https://docs.ideogram.ai/create/ai-assistants</loc><loc>https://docs.ideogram.ai/about-ideogram/company</loc><loc>https://docs.ideogram.ai/prompting/basics</loc>';
  assert.deepEqual((await indexLetolt('ideogram', async () => ({ ok: true, text: async () => ix }))).map(c => c.url),
    ['https://docs.ideogram.ai/create/ai-assistants', 'https://docs.ideogram.ai/prompting/basics']);
  // Recraft: llms.txt markdown-linkjei → HTML-cím (.md nélkül), a link szövege a cím; API/MCP kimarad
  const llms = '# Recraft\n\n- [Vectorize an image](https://www.recraft.ai/docs/recraft-studio/vectorize.md): Turn a raster…\n' +
    '- [Recraft API Quickstart](https://www.recraft.ai/docs/api-reference/getting-started.md): Get a key\n' +
    '- [MCP tools](https://www.recraft.ai/docs/mcp-reference/tools.md)\n- [Plans](https://www.recraft.ai/docs/plans-and-billing/plans.md)\n';
  assert.deepEqual(await indexLetolt('recraft', async () => ({ ok: true, text: async () => llms })),
    [{ url: 'https://www.recraft.ai/docs/recraft-studio/vectorize', cim: 'Vectorize an image' },
     { url: 'https://www.recraft.ai/docs/plans-and-billing/plans', cim: 'Plans' }]);
  // Suno: kezdőlap → kategória-oldal → cikk (a meglévő téma-bejárás)
  const S = 'https://help.suno.com';
  const sl = { [S + '/en']: '<a href="/en/categories/550017-making-music">Making Music</a><a href="/en/search">Search</a>',
    [S + '/en/categories/550017-making-music?hl=en']: '<a href="/en/articles/3484161">What are Personas?</a><a href="/en/articles/8049409">Create: Hooks</a>' };
  const su = await indexLetolt('suno', async url => sl[url] ? { ok: true, text: async () => sl[url] } : { ok: false });
  assert.deepEqual(su.map(c => c.cim), ['What are Personas?', 'Create: Hooks']);
  // Upscayl: a wiki-lapok, a _history nélkül
  const wk = '<a href="/upscayl/upscayl/wiki/Guide">Guide</a><a href="/upscayl/upscayl/wiki/Troubleshooting">Troubleshooting</a>' +
    '<a href="/upscayl/upscayl/wiki/Home/_history">History</a><a href="/upscayl/upscayl/issues">Issues</a>';
  assert.deepEqual((await indexLetolt('upscayl', async () => ({ ok: true, text: async () => wk }))).map(c => c.url),
    ['https://github.com/upscayl/upscayl/wiki/Guide', 'https://github.com/upscayl/upscayl/wiki/Troubleshooting']);
}

// 12-10 (user: „rád bízom”): Google Family Link + Google Search új előtag; a Vids a jóváhagyott /docs/ alatt, saját témakör-forrással
{
  for (const u of ['https://support.google.com/families/answer/18882213', 'https://support.google.com/websearch/answer/17025248',
    'https://support.google.com/docs/answer/16466593'])
    assert.ok(engedelyezett(u), '12-10 jóváhagyott: ' + u);
  for (const u of ['https://support.google.com/familiesx/answer/1', 'https://support.google.com/websearchx/answer/1',
    'https://support.google.com/tabletop/answer/1', 'https://labs.google.com/pomelli/about', 'https://www.meta.com/help/muse-charm/3600515920108260/'])
    assert.ok(!engedelyezett(u), '12-10: jóváhagyáson kívül: ' + u);
  // valódi linkalak a 12-10-i letöltésből (support.google.com/docs/topic/14950067, /families, /websearch)
  const v = FORRASOK.googlevids[0];
  assert.equal(v.lap, 'https://support.google.com/docs/topic/14950067?hl=en');
  assert.equal(v.temak, undefined, 'a Vids-forrás nem járja be a Docs többi témakörét');
  assert.deepEqual(linkCikkek('<a class="article-link" href="/docs/answer/16466593?hl=en&amp;ref_topic=14950067">Edit videos stored in Google Drive with Google Vids</a>' +
    '<a href="/meet/answer/1">Meet</a>', v.alap, v.minta, v.kizar),
  [{ url: 'https://support.google.com/docs/answer/16466593', cim: 'Edit videos stored in Google Drive with Google Vids' }]);
  for (const [k, t, cikk, cim] of [['familylink', 'families', '18882213', 'Ask questions in Family Link'],
    ['googlesearch', 'websearch', '19017268', 'Manage how your Search Services History is used to train Google generative AI models']]) {
    const f = FORRASOK[k][0];
    assert.equal(f.lap, `https://support.google.com/${t}/?hl=en`);
    assert.ok(f.temak && f.temak.test(`/${t}/topic/7336331`), k + ': témakör-bejárás');
    assert.deepEqual(linkCikkek(`<a href="/${t}/answer/${cikk}?hl=en&amp;ref_topic=7336331">${cim}</a><a href="/docs/answer/2">Más</a>`, f.alap, f.minta, f.kizar),
      [{ url: `https://support.google.com/${t}/answer/${cikk}`, cim }], k);
  }
}

// 12-10 (2. kör): Google Labs (Pomelli) + Brave Search súgó + EGYETLEN Brave-blogcikk; rögzített cikklista (`cikkek`)
{
  for (const u of ['https://support.google.com/labs/answer/19039819', 'https://search.brave.com/help/safesearch', 'https://brave.com/blog/search-subdomains/'])
    assert.ok(engedelyezett(u), '12-10/2 jóváhagyott: ' + u);
  for (const u of ['https://brave.com/blog/other-post/', 'https://brave.com/blog/', 'https://support.google.com/labsx/answer/1', 'https://search.brave.com/search?q=x',
    'https://support.picsart.com.evil.example/hc/en-us/articles/1'])
    assert.ok(!engedelyezett(u), '12-10/2: jóváhagyáson kívül: ' + u);
  // a rögzített lista letöltés NÉLKÜL ad cikkeket (nem termékoldal), és a nem jóváhagyott tételt kiszűri
  let hivas = 0;
  const pom = await indexLetolt('pomelli', async () => { hivas++; return { ok: false }; });
  assert.equal(hivas, 0, 'rögzített lista: nincs hálózati hívás');
  assert.equal(pom.length, 9);
  assert.ok(pom.some(c => c.url === 'https://support.google.com/labs/answer/19039819' && c.cim === 'Create & manage Promo Videos in Pomelli'));
  assert.ok(pom.every(c => !c.termekoldal && engedelyezett(c.url)));
  const br = await indexLetolt('bravesearch', async () => ({ ok: false }));
  assert.deepEqual(br.map(c => c.url), ['https://search.brave.com/help/safesearch', 'https://brave.com/blog/search-subdomains/']);
  // őr: minden `cikkek`-tétel jóváhagyott címre mutat (különben csendben kiesne)
  for (const [k, fs] of Object.entries(FORRASOK)) for (const f of fs) for (const c of f.cikkek || []) assert.ok(engedelyezett(c.url) && c.cim, k + ': ' + c.url);
}

// 12-10 GROK-KÖLTÖZÉS (őr): docs.x.ai → docs.grok.com 301; a régi minta az új címekre 0 cikket adott (CI súgó-próba „❌ grok: 0 cikk”)
{
  const g = FORRASOK.grok[0];
  // valódi sorok a 12-10-i docs.grok.com/sitemap.xml-ből
  const xml = ['grok-bot/microsoft-teams', 'grok/connectors/google-drive', 'x-subscription/premium', 'build/agents-window/x', 'developers/tools/web-search', 'cookbook/examples/a', 'console/faq/b']
    .map(u => '<loc>https://docs.grok.com/' + u + '</loc>').join('') + '<loc>https://docs.x.ai/grok/regi</loc>';
  assert.deepEqual(sitemapCikkek(xml, g.minta, g.kizar).map(c => c.url), ['https://docs.grok.com/grok-bot/microsoft-teams',
    'https://docs.grok.com/grok/connectors/google-drive', 'https://docs.grok.com/x-subscription/premium', 'https://docs.x.ai/grok/regi']);
  for (const u of ['https://docs.grok.com/build/x', 'https://docs.grok.com/developers/x', 'https://docs.grok.com/cookbook/x', 'https://docs.grok.com.evil.example/grok/x'])
    assert.ok(!engedelyezett(u), 'grok fejlesztői/idegen: ' + u);
  assert.equal(g.sitemap, 'https://docs.grok.com/sitemap.xml');
}

console.log('✅ sugo-index: rendben');
