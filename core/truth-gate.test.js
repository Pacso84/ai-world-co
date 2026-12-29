// ===================================================================
// HITELESSÉG-KAPU TESZT — futtatás: node core/truth-gate.test.js
// Offline: NEM hív se hálózatot, se AI-t (injektált ál-fetch + ál-ask).
// A 2026-07-16-i valós esetek mintáin bizonyít (copilot.github.com stb.).
// ===================================================================
import { strict as assert } from 'assert';
import { extractLinks, probeUrl, checkLinks, truthGate, BIRO_FORRAS_MAX } from './truth-gate.js';
import { forrasKulcs, forrasCacheIr } from './forras-cache.js';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

// --- 1. link-kigyűjtés: kódblokk kimarad, saját domain kimarad, dedup ---
const md1 = `# Guide
Go to [Copilot](https://copilot.github.com) and start.
Also see https://copilot.github.com again and [us](https://aiworldhq.com/about).
\`\`\`text
https://platform.openai.com/     <- kódblokkban: NEM próbáljuk
\`\`\`
Inline \`https://inline.example.com\` kód: az sem.`;
const links1 = extractLinks(md1);
assert.deepEqual(links1, ['https://copilot.github.com/'], 'csak a kódon kívüli, nem-saját link, dedupolva');

// --- 2. próba-osztályozás ál-fetch-csel ---
const fakeFetch = (behavior) => async (url, opts) => {
  const b = behavior[new URL(url).hostname];
  if (b === 'dns') { const e = new TypeError('fetch failed'); e.cause = { code: 'ENOTFOUND' }; throw e; }
  if (b === 'timeout') { const e = new Error('t'); e.name = 'TimeoutError'; throw e; }
  return { status: b ?? 200 };
};
assert.equal((await probeUrl('https://dead.example.com/', fakeFetch({ 'dead.example.com': 'dns' }))).status, 'dead', 'DNS-hiba = dead');
assert.equal((await probeUrl('https://ok.example.com/', fakeFetch({}))).status, 'ok', '200 = ok');
assert.equal((await probeUrl('https://gone.example.com/', fakeFetch({ 'gone.example.com': 404 }))).status, 'dead', '404 (HEAD+GET után is) = dead');
assert.equal((await probeUrl('https://slow.example.com/', fakeFetch({ 'slow.example.com': 'timeout' }))).status, 'warn', 'időtúllépés = csak warn');
assert.equal((await probeUrl('https://bot.example.com/', fakeFetch({ 'bot.example.com': 403 }))).status, 'ok', '403 bot-védelem = átengedve');
assert.equal((await probeUrl('https://sick.example.com/', fakeFetch({ 'sick.example.com': 503 }))).status, 'warn', '5xx = warn');

// --- 3. a kapu: halott link = blokk, AI-t NEM is hívja ---
let aiCalled = 0;
const draft = (md) => ({ article_markdown: md, _meta: { type: 'guide', tool: 'Copilot', company: 'Microsoft' } });
const g1 = await truthGate(draft('Menj a [Copilotra](https://copilot.github.com).'), {
  ask: async () => { aiCalled++; return { text: '{"credible":true,"problems":[]}', costUsd: 0.01 }; },
  fetcher: fakeFetch({ 'copilot.github.com': 'dns' })
});
assert.equal(g1.pass, false, 'halott link = bukás');
assert.equal(g1.hold, false, 'halott link = rejected, nem hold');
assert.equal(aiCalled, 0, 'link-bukásnál AI-hívás NINCS ($0)');
assert.ok(g1.blockers[0].includes('copilot.github.com'), 'indok megnevezi a linket');

// --- 4. AI-bíró: credible=false = blokk indokokkal ---
const g2 = await truthGate(draft('A GPT-5.6 modellt válaszd a CORTEX.GPT5_6 függvénnyel.'), {
  ask: async () => ({ text: '```json\n{"credible": false, "problems": ["GPT-5.6 model does not exist"], "confidence": 9}\n```', costUsd: 0.01 }),
  fetcher: fakeFetch({})
});
assert.equal(g2.pass, false, 'kitalált állítás = bukás');
assert.equal(g2.hold, false, 'kitaláltság = rejected');
assert.ok(g2.blockers[0].includes('GPT-5.6'), 'a bíró indoka megy tovább');

// --- 5. AI nem elérhető = HOLD (marad a drafts-ban) ---
const g3 = await truthGate(draft('Rendes cikk linkek nélkül.'), { ask: async () => null, fetcher: fakeFetch({}) });
assert.equal(g3.pass, false, 'bíró nélkül nincs publikálás');
assert.equal(g3.hold, true, 'bíró-hiba = HOLD, nem rejected');

// --- 6. minden rendben = átmegy (warning nem akadály) ---
const g4 = await truthGate(draft('Menj a [Copilotra](https://copilot.microsoft.com). Lassú: https://slow.example.com/x'), {
  ask: async () => ({ text: '{"credible":true,"problems":[],"confidence":8}', costUsd: 0.01 }),
  fetcher: fakeFetch({ 'slow.example.com': 'timeout' })
});
assert.equal(g4.pass, true, 'hiteles cikk átmegy');
assert.equal(g4.warnings.length, 1, 'timeout-link csak figyelmeztetés');

// --- 7. ellenőrzött-név lista bekerül a bíró promptjába (Alexa+ FP ellen) ---
import { aiTruthVerdict } from './truth-gate.js';
let seenPrompt = '';
await aiTruthVerdict('Alexa+ is great.', { title: 't', knownNames: ['Alexa+', 'ChatGPT'] }, async (p) => { seenPrompt = p; return { text: '{"credible":true,"problems":[]}', costUsd: 0 }; });
assert.ok(seenPrompt.includes('VERIFIED-REAL NAMES'), 'a bíró promptja tartalmazza az ellenőrzött-név blokkot');
assert.ok(seenPrompt.includes('Alexa+'), 'Alexa+ a promptban van (nem minősül kitaláltnak)');

// --- 8. A HIVATALOS FORRÁS SAJÁT CÍMÉVEL SZEMBEN A „NEM LÉTEZIK" NEM ÁLL MEG ---
// Valós eset, 2026-09-23: az AWS hivatalos blogjának „Claude Opus 5.5 is now
// available on AWS" hírét a bíró azzal blokkolta, hogy a tudása januárig tart.
// Az átdolgozás KIVETTE a modell nevét — a hír lényege tűnt el.
import { forrasVisszaigazol } from './truth-gate.js';
const OPUS_KIFOGAS = "Invented model name 'Claude Opus 5.5': Anthropic's model lineup in my training (through January 2026) tops out at Claude Opus 4 / 4.1. The 'Opus 5.5' designation represents a major version jump that does not match any known Anthropic release, and the article states it as a hard fact rather than hedging.";
const hir = (md, extra = {}) => ({
  article_markdown: `---\ntitle: "Claude's Top Model Just Reached AWS"\n---\n${md}`,
  original_title: 'Claude Opus 5.5 is now available on AWS',
  _meta: { source_name: 'AWS Machine Learning (hivatalos)', source_link: 'https://aws.amazon.com/blogs/machine-learning/claude-opus-5-5-is-now-available-on-aws/', ...extra }
});
const itelet = (problems) => async () => ({ text: JSON.stringify({ credible: false, problems, confidence: 5 }), costUsd: 0.01 });
const nincsLink = fakeFetch({});

const g8 = await truthGate(hir('Claude Opus 5.5 is now on Amazon Bedrock.'), { ask: itelet([OPUS_KIFOGAS]), fetcher: nincsLink });
assert.equal(g8.pass, true, '🔑 a VALÓS Opus 5.5-kifogás a forrás címével szemben nem blokkolhat');
assert.equal(g8.overridden?.length, 1, 'a felülbírált kifogás visszakereshető');
assert.ok(g8.warnings.some(w => /felülbíráltuk/.test(w)), 'a felülbírálás nem néma — a naplóba kerül');

// ...de a kapu TOVÁBBRA IS fog, ahol kell:
const g9 = await truthGate(hir('x'), { ask: itelet(["'Claude Opus 5.5' is said to cost $3 per million tokens — invented price, not in any announcement"]), fetcher: nincsLink });
assert.equal(g9.pass, false, 'ÁR-kifogás a címben szereplő névről is BLOKK marad');

const g10 = await truthGate(hir('x'), { ask: itelet(["Invented model name 'GPT-5.6': no such OpenAI release exists"]), fetcher: nincsLink });
assert.equal(g10.pass, false, 'a forrás címében NEM szereplő kitalált név BLOKK marad');

const g11 = await truthGate(hir('x'), { ask: itelet(["'Claude Opus 5.5' has no 'Rewrite with Opus' button — this UI element does not exist"]), fetcher: nincsLink });
assert.equal(g11.pass, false, 'ha csak az EGYIK idézett név van a címben (a gomb nincs), BLOKK marad');

const g12 = await truthGate(hir('x'), { ask: itelet([OPUS_KIFOGAS, "Invented model name 'GPT-5.6': no such release"]), fetcher: nincsLink });
assert.equal(g12.pass, false, 'vegyes ítéletnél a valódi kifogás miatt BLOKK marad');
assert.equal(g12.blockers.length, 1, 'de csak a valódi kifogás megy tovább az átdolgozóhoz');
assert.ok(/GPT-5\.6/.test(g12.blockers[0]), 'a megmaradt kifogás a GPT-5.6-os');

// Az útmutatónak VAN original_title-je (a témája), de NINCS hivatalos forrás-
// URL-je. Valós eset a kalibrálásból: a Safari-útmutató kitalált „Summarize"
// menüpontját a bíró JOGOSAN fogta — a szűrő első változata elengedte volna.
const utmutato = {
  article_markdown: '---\ntitle: "How to x"\n---\nx',
  original_title: 'Claude Opus 5.5 is now available on AWS',     // szándékosan UGYANAZ a cím
  _meta: { source_id: 'guide', source_name: 'AI World Guide', source_link: '' }
};
const g13 = await truthGate(utmutato, { ask: itelet([OPUS_KIFOGAS]), fetcher: nincsLink });
assert.equal(g13.pass, false, '🔑 forrás-URL nélkül (útmutató) a szűrő SEMMIT nem enged el, a cím egyezése ellenére sem');

// Felületről szóló kifogás hivatalos forrás mellett is BLOKK marad
const safari = hir('x');
safari.original_title = 'Summarize long web articles in Safari with Apple Intelligence';
const g14 = await truthGate(safari, { ask: itelet(["Step 4 describes a 'Summarize' option appearing in the Safari Reader-mode page menu (the Aa panel) — this UI element does not exist in Safari."]), fetcher: nincsLink });
assert.equal(g14.pass, false, '🔑 kitalált menüpont/gomb kifogása SOHA nem engedhető el, a név a címben van');

// A bíró MEGKAPJA a forrást és a dátumot — hírnél igen, útmutatónál nem
let latott = '';
const fogo = async (p) => { latott = p; return { text: '{"credible":true,"problems":[]}', costUsd: 0 }; };
await truthGate(hir('x'), { ask: fogo, fetcher: nincsLink });
assert.ok(latott.includes('=== SOURCE'), 'hírnél a bíró megkapja a forrás-blokkot');
assert.ok(latott.includes('Claude Opus 5.5 is now available on AWS'), 'benne az eredeti cím');
assert.ok(latott.includes('aws.amazon.com'), 'benne a hivatalos URL');
assert.ok(/Today's date: \d{4}-\d{2}-\d{2}/.test(latott), 'benne a mai dátum');
await truthGate(utmutato, { ask: fogo, fetcher: nincsLink });
assert.ok(!latott.includes('=== SOURCE'), 'útmutatónál nincs (nem létező) forrás-blokk');

// Az aposztróf a szó közepén NEM idézőjel — különben „s model lineup…" lenne a „név"
const { elvetett: ev } = forrasVisszaigazol([OPUS_KIFOGAS], { originalTitle: 'Claude Opus 5.5 is now available on AWS', sourceUrl: 'https://aws.amazon.com/blogs/x/' });
assert.equal(ev.length, 1, 'az „Anthropic\'s" aposztrófja nem rontja el a névkeresést');
// ugyanez URL NÉLKÜL: semmi (a cím egyedül nem bizonyít — lehet a mi témánk)
const { elvetett: ev0 } = forrasVisszaigazol([OPUS_KIFOGAS], { originalTitle: 'Claude Opus 5.5 is now available on AWS' });
assert.equal(ev0.length, 0, 'forrás-URL nélkül a cím-egyezés önmagában nem elég');
// URL-ből is felismeri (kötőjeles verziószám: opus-5-5)
const { elvetett: ev2 } = forrasVisszaigazol([OPUS_KIFOGAS], { sourceUrl: 'https://aws.amazon.com/blogs/machine-learning/claude-opus-5-5-is-now-available-on-aws/' });
assert.equal(ev2.length, 1, 'a kötőjeles URL-ből (opus-5-5) is visszaigazol');

// ── 9. blokk (2026-09-27): a bíró a HIVATALOS KIVONATOT is megkapja ──────
// Enélkül csak a címből és az URL-ből tudta, mi áll a forrásban — minden más
// részletet a saját (elavult) tudásához mért.
let latottPrompt = '';
const figyelo = async (prompt) => { latottPrompt = prompt; return { text: JSON.stringify({ credible: true, problems: [], confidence: 9 }), costUsd: 0 }; };
await truthGate(hir('x', { source_snippet: 'Claude Opus 5.5 is available in Amazon Bedrock in three regions.' }), { ask: figyelo, fetcher: nincsLink });
assert.ok(latottPrompt.includes('Claude Opus 5.5 is available in Amazon Bedrock in three regions.'), 'a bíró nem kapja meg a hivatalos kivonatot');
latottPrompt = '';
await truthGate(hir('x'), { ask: figyelo, fetcher: nincsLink });
assert.ok(!/What the official announcement says/.test(latottPrompt), 'kivonat nélkül üres „excerpt" blokk kerül a promptba');

// ── 10. blokk (2026-11-01): a bíró a TELJES forrásszöveget kapja (a git-en kívüli gyorsítótárból), és a szóközös link sem
// veszi el tőle a forrást. Az író mostantól a hírfolyam teljes szövegéből / a letöltött forrásoldalból ír —
// ha a bíró csak a rövid kivonatot látná, a forrásban HELYES, de a kivonatban nem szereplő részletet
// „kitaláltnak" hinné. A 10 Dropbox-hírnél a „  https://…" link miatt a forrás-blokk ki is maradt.
// A gyorsítótár a teszt idejére egy ideiglenes mappába (FORRAS_CACHE_DIR) — a valódi agents/iro/cache-hez nem nyúl.
const cacheMappa = mkdtempSync(join(tmpdir(), 'tg-forras-'));
process.env.FORRAS_CACHE_DIR = cacheMappa;
const AWS = 'https://aws.amazon.com/blogs/machine-learning/claude-opus-5-5-is-now-available-on-aws/';
latottPrompt = '';
const hosszu = 'Opus 5.5 costs $3 per million input tokens in Amazon Bedrock. '.repeat(120);   // ~7700 kar.
forrasCacheIr(forrasKulcs([AWS]), hosszu);
await truthGate(hir('x', { source_snippet: 'RÖVID KIVONAT', source_text_key: forrasKulcs([AWS]) }), { ask: figyelo, fetcher: nincsLink });
assert.ok(latottPrompt.includes(hosszu.slice(0, 7000)), 'a bíró nem a gyorsítótárban lévő teljes forrásszöveget kapja');
assert.ok(!latottPrompt.includes('RÖVID KIVONAT'), 'a teljes szöveg mellett a kivonat is bekerült (felesleges token)');
// Kulcs nélkül (pl. az átdolgozott cikk régi _meta-ja) a linkből számolt kulccsal is megtalálja.
latottPrompt = '';
await truthGate(hir('x', { source_snippet: 'RÖVID KIVONAT' }), { ask: figyelo, fetcher: nincsLink });
assert.ok(latottPrompt.includes(hosszu.slice(0, 7000)), 'kulcs nélkül, a linkből nem találja a gyorsítótárat');
// Nincs a gyorsítótárban (másik CI-futás / régi cikk) → a régi kivonat.
latottPrompt = '';
await truthGate(hir('x', { source_link: 'https://openai.com/index/mas', source_snippet: 'RÖVID KIVONAT' }), { ask: figyelo, fetcher: nincsLink });
assert.ok(latottPrompt.includes('RÖVID KIVONAT'), 'gyorsítótár nélkül nem a kivonatra esik vissza');
latottPrompt = '';
forrasCacheIr(forrasKulcs(['https://openai.com/index/hosszu']), 'y'.repeat(BIRO_FORRAS_MAX + 5000));
await truthGate(hir('x', { source_link: 'https://openai.com/index/hosszu' }), { ask: figyelo, fetcher: nincsLink });
assert.ok(latottPrompt.includes('y'.repeat(BIRO_FORRAS_MAX)) && !latottPrompt.includes('y'.repeat(BIRO_FORRAS_MAX + 1)), 'a bíró forrásszövegének nincs plafonja');
delete process.env.FORRAS_CACHE_DIR;
rmSync(cacheMappa, { recursive: true, force: true });
latottPrompt = '';
await truthGate(hir('x', { source_link: '  https://blog.dropbox.com/topics/news/work-seamlessly-with-dropbox-in-claude ', source_snippet: 'Dropbox in Claude.' }), { ask: figyelo, fetcher: nincsLink });
assert.ok(/=== SOURCE/.test(latottPrompt) && latottPrompt.includes('Dropbox in Claude.'), 'szóközös forráslinknél a bíró forrás nélkül ítél');

// --- 11. 🛡️ CSALÁS-HÍR (2026-11-24, csalás-figyelő 7. rész): a védekezési lépések és a bejelentő helyek a KÉZZEL
// ellenőrzött tárból is jöhetnek (core/csalas-vedekezes.js) → a bíró a forrás mellett ezt is megkapja, különben
// a „forward it to 7726” vagy a reportfraud.ftc.gov kitaláltnak látszana. A kitalált példaüzenetet NEM látja.
{
  const { vedekezesCsatornara, BEJELENTES } = await import('./csalas-vedekezes.js');
  const csalasMd = '# Fake toll texts\n\n## Warning signs\n\n> 🧪 [sms]\n> 👤 [[1|+1 (555) 555-0199]]\n> Unpaid toll.\n> [[2|Pay in 24 hours]]\n> [[3|toll-pay.example.com]]\n\n1. **a** — x\n2. **b** — y\n3. **c** — z\n';
  latottPrompt = '';
  await truthGate(hir(csalasMd, { csalas: { csatorna: 'sms', forras_id: 'ic3-psa' } }), { ask: figyelo, fetcher: nincsLink });
  for (const { lepes } of vedekezesCsatornara('sms')) assert.ok(latottPrompt.includes(lepes), 'a tár lépése nincs a bíró forrásában: ' + lepes);
  for (const b of BEJELENTES) assert.ok(latottPrompt.includes(b.url), 'a bejelentő hely nincs a bíró forrásában: ' + b.url);
  assert.ok(!latottPrompt.includes('toll-pay.example.com'), 'a bíró a kitalált példaüzenetet is látja');
  latottPrompt = '';
  await truthGate(hir('Rendes hír.'), { ask: figyelo, fetcher: nincsLink });
  assert.ok(!latottPrompt.includes(vedekezesCsatornara('sms')[0].lepes), 'rendes hírnél is bekerült a csalás-tár');
}

// --- 12. 📘 SÚGÓ-ALAPÚ ÚTMUTATÓ (2026-12-02): a bíró a HIVATALOS SÚGÓ szövegét is megkapja.
// Valós eset: a Google Docs „inline captions” útmutatót (support.google.com/docs/answer/18882431) a bíró
// „kitalált felület” miatt blokkolta (Insert → Page elements → Inline caption, oldalpanel) — pedig a súgó szó
// szerint ezt írja. Az útmutató source_link-je üres, így a bíró forrás NÉLKÜL, a saját régi tudásához mért.
{
  const SUGO_URL = 'https://support.google.com/docs/answer/18882431';
  const SUGO_SZOVEG = 'At the top, click Insert > Page elements > Inline caption. On the right, in the "Inline Caption" section you can enter caption text.';
  const docs = {
    article_markdown: '---\ntitle: "How to add inline captions in Google Docs"\n---\nClick **Insert > Page elements > Inline caption**.',
    original_title: 'How to use inline captions in Google Docs',
    _meta: { type: 'guide', tool: 'Google Docs', company: 'Google', source_id: 'guide', source_name: 'AI World Guide', source_link: '',
      sugo_alapu: true, official_sources: [{ url: SUGO_URL, title: 'Use inline captions & cross-references in Google Docs' }] }
  };
  // (a) a hívó (ellenőrző) már letöltötte a súgót → azt kapja a bíró, újabb letöltés nélkül
  let letoltes = 0;
  const nemKell = async () => { letoltes++; return null; };
  latottPrompt = '';
  await truthGate(docs, { ask: figyelo, fetcher: nincsLink, sugoSzovegek: [SUGO_SZOVEG], sugoSzovegFn: nemKell });
  assert.ok(/=== SOURCE/.test(latottPrompt), '🔑 súgó-alapú útmutatónál a bíró NEM kap forrás-blokkot');
  assert.ok(latottPrompt.includes(SUGO_SZOVEG), 'a bíró nem látja a súgó szövegét');
  assert.ok(latottPrompt.includes(SUGO_URL), 'a bíró nem látja a súgó URL-jét');
  assert.ok(/help/i.test(latottPrompt.split('=== SOURCE')[1].split('\n')[0]), 'a forrás-blokk nem súgócikkként mutatja be a forrást');
  assert.equal(letoltes, 0, 'átadott súgószöveg mellett is újra letöltött');
  // (b) más hívó (CEO-javító, régi útmutató-frissítő) nem ad súgót → a kapu maga tölti le
  latottPrompt = '';
  await truthGate(docs, { ask: figyelo, fetcher: nincsLink, sugoSzovegFn: async (url) => (url === SUGO_URL ? { szoveg: SUGO_SZOVEG, cim: 'x', honnan: 'tar' } : null) });
  assert.ok(latottPrompt.includes(SUGO_SZOVEG), 'súgó átadása nélkül a kapu nem tölti le maga');
  // (c) a súgó nem tölthető le / a letöltő dob → nincs forrás-blokk, a kapu NEM dob (a régi viselkedés)
  latottPrompt = '';
  const g = await truthGate(docs, { ask: figyelo, fetcher: nincsLink, sugoSzovegFn: async () => { throw new Error('hálózat'); } });
  assert.equal(g.pass, true, 'a súgó-letöltés hibája megállította a kaput');
  assert.ok(!/=== SOURCE/.test(latottPrompt), 'súgószöveg nélkül üres forrás-blokk került a promptba');
  // (d) nem súgó-alapú útmutató (régi kézi forráslista) → nincs letöltés, nincs forrás-blokk
  letoltes = 0; latottPrompt = '';
  await truthGate({ ...docs, _meta: { ...docs._meta, sugo_alapu: false } }, { ask: figyelo, fetcher: nincsLink, sugoSzovegFn: nemKell });
  assert.equal(letoltes, 0, 'nem súgó-alapú útmutatónál is letöltött');
  assert.ok(!/=== SOURCE/.test(latottPrompt), 'nem súgó-alapú útmutatónál forrás-blokk került a promptba');
  // (e) a súgó a felület-kifogást NEM engedi el gépileg (FELULET_RX) — a döntés a bíróé, aki most látja a súgót
  const g2 = await truthGate(docs, { ask: itelet(["The 'Inline caption' menu item under Insert does not exist in Google Docs"]), fetcher: nincsLink, sugoSzovegek: [SUGO_SZOVEG] });
  assert.equal(g2.pass, false, 'felületről szóló kifogást a kód sosem enged el, súgó mellett sem');
}

// --- 13. CSONKA BÍRÓ-VÁLASZ → EGY AZONNALI ÚJRAKÉRDEZÉS (2026-12-13) ---
// Valós eset: a M3 bíró 4× (11-06, 11-27, 12-05, 12-13) 2 tokenes választ adott („3627+2 tok”) →
// „érthetetlen AI-válasz: credible mező hiányzik” → HOLD → a kész cikk egy egész futást (~12 óra)
// várt, pedig a következő kérdésre rendes ítélet jött. Most: érthetetlen válasznál még EGY kérdés;
// a valóban elérhetetlen AI (null — a router már a tartalékokat is végigpróbálta) NEM ismétel.
{
  const sor = (...valaszok) => { let n = 0; const f = async () => valaszok[Math.min(n++, valaszok.length - 1)]; f.hivasok = () => n; return f; };
  const csonka = { text: '{}', costUsd: 0.0008 };
  const jo = { text: '{"credible":true,"problems":[],"confidence":8}', costUsd: 0.0014 };
  // (a) csonka, majd rendes → átmegy, 2 hívás, a költség összeadódik
  const a1 = sor(csonka, jo);
  const r1 = await truthGate(draft('Rendes cikk linkek nélkül.'), { ask: a1, fetcher: fakeFetch({}) });
  assert.equal(r1.pass, true, 'a csonka válasz után a 2. kérdés rendes ítéletét nem használta');
  assert.equal(r1.hold, false, 'a 2. kérdés sikere ellenére HOLD lett');
  assert.equal(a1.hivasok(), 2, 'nem kérdezett újra a csonka válasz után: ' + a1.hivasok());
  assert.ok(Math.abs(r1.cost - 0.0022) < 1e-9, 'az első (csonka) hívás költsége elveszett: ' + r1.cost);
  // (b) kétszer csonka → HOLD (mint eddig), de legfeljebb 2 hívás
  const a2 = sor(csonka, csonka, jo);
  const r2 = await truthGate(draft('Rendes cikk linkek nélkül.'), { ask: a2, fetcher: fakeFetch({}) });
  assert.equal(r2.hold, true, 'kétszeri érthetetlen válasz után nem HOLD');
  assert.equal(a2.hivasok(), 2, 'kettőnél többször kérdezett: ' + a2.hivasok());
  // (c) elérhetetlen AI (null) → nincs ismétlés, HOLD
  const a3 = sor(null, jo);
  const r3 = await truthGate(draft('Rendes cikk linkek nélkül.'), { ask: a3, fetcher: fakeFetch({}) });
  assert.equal(r3.hold, true, 'elérhetetlen AI mellett nem HOLD');
  assert.equal(a3.hivasok(), 1, 'elérhetetlen AI-t is újrakérdezett (a router már végigpróbálta a tartalékokat)');
}

console.log('✅ truth-gate.test: mind a 13 blokk átment');
