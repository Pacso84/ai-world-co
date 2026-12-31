// TESZT — eszköz → forrásszint leképezés (core/forras-szint.js). Ingyenes, hálózat nélküli.
import { varhatoUtmutato } from './elo-cikkszam.js';
import assert from 'assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { SZINT, forrasSzint, ESZKOZ_SZINT, sugoKulcsok } from './forras-szint.js';
import { FORRASOK } from './sugo-index.js';

let pass = 0, hiba = 0;
const t = (n, f) => { try { f(); pass++; console.log('  ✅ ' + n); } catch (e) { hiba++; console.log('  ❌ ' + n + '\n     ' + String(e.message).split('\n')[0]); } };
console.log('🧪 forrásszint-leképezés\n');

const sz = (tool, company = '') => forrasSzint(tool, company).szint;

t('a szintek neve rögzített és fagyasztott', () => {
  assert.deepEqual({ ...SZINT }, { TELJES: 'teljes', RESZLEGES: 'reszleges', NINCS: 'nincs', CEGFUGGETLEN: 'cegfuggetlen' });
  assert.ok(Object.isFrozen(SZINT));
});

t('már jóváhagyott súgók: teljes', () => {
  for (const [tool, ceg] of [['ChatGPT', 'OpenAI'], ['Claude', 'Anthropic'], ['Gemini', 'Google'], ['Gemini Notebook', 'Google'],
    ['NotebookLM', 'Google'], ['Google Photos', 'Google'], ['Microsoft Copilot', 'Microsoft'], ['Copilot', 'Microsoft'],
    ['Le Chat', 'Mistral'], ['Mistral AI', 'Mistral'], ['Apple Intelligence', 'Apple'], ['Image Playground', 'Apple'], ['Siri', 'Apple'],
    ['Alexa+', 'Amazon'], ['Alexa', 'Amazon']])
    assert.equal(sz(tool, ceg), 'teljes', tool);
});

t('új jóváhagyott súgók: teljes', () => {
  for (const [tool, ceg] of [['Grok', 'xAI'], ['Perplexity', 'Perplexity'], ['Perplexity', 'Perplexity AI'], ['GitHub Copilot', 'GitHub'],
    ['Hugging Face', 'Hugging Face'], ['Hugging Face Spaces', 'Hugging Face'], ['Cohere', 'Cohere'], ['Duck.ai', 'DuckDuckGo'],
    ['Lumo', 'Proton'], ['Z.ai', 'Z.ai'], ['ElevenLabs', 'ElevenLabs'], ['Scribe v3', 'ElevenLabs'], ['Scribe', 'ElevenLabs']])
    assert.equal(sz(tool, ceg), 'teljes', tool);
});

// 11-30 (user-jóváhagyás: „Mind a 8”): 8 új hivatalos súgó
t('🆕 11-30: Word, Google Docs/Meet/Flow, Zapier, Together AI: teljes — aliasokkal együtt (Midjourney és Picsart: lásd a következő teszt)', () => {
  for (const [tool, ceg, kanon] of [
    ['Word', 'Microsoft', 'Microsoft Word'], ['Microsoft Word', 'Microsoft', 'Microsoft Word'], ['Word', '', 'Microsoft Word'],
    ['Google Docs', 'Google', 'Google Docs'], ['Google Meet', 'Google', 'Google Meet'], ['Meet', 'Google', 'Google Meet'],
    ['Google Flow', 'Google', 'Google Flow'],
    ['Zapier', 'Zapier', 'Zapier'],
    ['Together AI', 'Together AI', 'Together AI'], ['Together', 'Together AI', 'Together AI'], ['Together AI', 'Together', 'Together AI']]) {
    const r = forrasSzint(tool, ceg);
    assert.equal(r.szint, 'teljes', tool + '/' + ceg);
    assert.equal(r.eszkoz, kanon, tool + '/' + ceg);
  }
  // csak cég (az új, saját cégű sorok)
  assert.equal(forrasSzint('', 'Zapier').eszkoz, 'Zapier');
  assert.equal(forrasSzint('', 'Together AI').eszkoz, 'Together AI');
  assert.equal(forrasSzint('', 'Google').eszkoz, 'Gemini', 'a Google fő terméke továbbra is a Gemini');
  assert.equal(forrasSzint('', 'Microsoft').eszkoz, 'Microsoft Copilot', 'a Microsoft fő terméke továbbra is a Copilot');
  // előtag-illesztés nincs
  assert.equal(sz('Word Pro', 'Microsoft'), 'nincs');
  assert.equal(sz('Google Docs Offline', 'Google'), 'nincs');
});

// 11-30 javítás: a Midjourney és a Picsart cikkoldala gépi lekérésre 403 (Cloudflare) → NINCS, amíg a CI súgó-próba (sugo-proba.yml) mást nem mutat
t('🆕 11-30: Midjourney és Picsart (aliasokkal, Picsart Flow-val együtt) NINCS — a cikkoldal gépi lekérésre 403', () => {
  for (const [tool, ceg, kanon] of [['Midjourney', 'Midjourney', 'Midjourney'], ['Midjourney', 'Midjourney Inc.', 'Midjourney'],
    ['Picsart', 'Picsart', 'Picsart'], ['Picsart Flow', 'Picsart', 'Picsart'], ['Picsart AI Playground', 'Picsart', 'Picsart'], ['Flow', 'Picsart', 'Picsart']]) {
    const r = forrasSzint(tool, ceg);
    assert.equal(r.szint, 'nincs', tool + '/' + ceg);
    assert.equal(r.eszkoz, kanon, tool + '/' + ceg);
    assert.equal(r.ok, 'nincs jóváhagyott hivatalos súgó', tool);
  }
  assert.equal(forrasSzint('', 'Midjourney').eszkoz, 'Midjourney');
  assert.equal(forrasSzint('', 'Picsart').eszkoz, 'Picsart');
  for (const n of ['Midjourney', 'Picsart']) { assert.deepEqual(ESZKOZ_SZINT[n].kulcsok, [], n); assert.deepEqual(ESZKOZ_SZINT[n].sugo, [], n); }
  assert.deepEqual(sugoKulcsok('Picsart', 'Picsart'), []);
  assert.deepEqual(sugoKulcsok('Midjourney', 'Midjourney'), []);
});

t('🆕 11-30: a puszta „Flow” a CÉG szerint dől el (Picsart / Google / más → nincs); Tabletop, Qwen, Meta AI marad nincs (a Vids 12-10 óta teljes)', () => {
  assert.equal(forrasSzint('Flow', 'Picsart').eszkoz, 'Picsart');
  assert.equal(sz('Flow', 'Picsart'), 'nincs', 'a Picsart 11-30 óta NINCS (cikkoldal 403) — a Flow-szabály azonosít, a szint a Picsart soré');
  assert.equal(forrasSzint('Flow', 'Google').eszkoz, 'Google Flow');
  assert.equal(sz('Flow', 'Google'), 'teljes');
  assert.equal(forrasSzint(' flow ', 'GOOGLE').eszkoz, 'Google Flow', 'kisbetű/szóköz nem számít');
  assert.equal(sz('Flow', ''), 'nincs');
  assert.equal(sz('Flow', 'Zapier'), 'nincs', 'más cég: nincs');
  assert.equal(forrasSzint('Flow', '').eszkoz, null);
  // a puszta „flow” nem alias egyik soron sem
  for (const [nev, e] of Object.entries(ESZKOZ_SZINT)) assert.ok(!e.aliasok.includes('flow'), nev + ': puszta flow alias tilos');
  for (const [tool, ceg] of [['Tabletop', 'Google'], ['Qwen', 'Alibaba'], ['Meta AI', 'Meta']]) assert.equal(sz(tool, ceg), 'nincs', tool);
  // a Flow-eset kulcsot is a cég szerint ad
  assert.deepEqual(sugoKulcsok('Flow', 'Picsart'), [], 'Picsart = NINCS → nincs kulcs');
  assert.deepEqual(sugoKulcsok('Flow', 'Google'), ['googleflow']);
  assert.deepEqual(sugoKulcsok('Flow', ''), []);
});

t('🆕 11-30: az új súgó-kulcsok és forrás-sorok megvannak', () => {
  for (const [nev, kulcs] of [['Microsoft Word', 'word'], ['Google Docs', 'googledocs'], ['Google Meet', 'googlemeet'], ['Google Flow', 'googleflow'],
    ['Zapier', 'zapier'], ['Together AI', 'together']]) {
    assert.deepEqual(ESZKOZ_SZINT[nev].kulcsok, [kulcs], nev);
    assert.equal(ESZKOZ_SZINT[nev].szint, SZINT.TELJES, nev);
    assert.ok(FORRASOK[kulcs] && FORRASOK[kulcs].length, 'FORRASOK.' + kulcs);
  }
  // a Midjourney/Picsart forrás-sor és engedély MARAD (a CI-próba teszteli őket), de nincs eszköz-kulcsuk
  for (const k of ['midjourney', 'picsart']) assert.ok(FORRASOK[k] && FORRASOK[k].length, 'FORRASOK.' + k);
});

// 12-01 (user: „a 4 új forrást … az egyéb útmutatókat” → „oké”): Suno, Ideogram, Recraft, Upscayl — curl-lel mérve 12-01 ($0)
t('🆕 12-01: Suno, Ideogram, Recraft, Upscayl: teljes — aliasokkal; a Kling és a Galaxy Ring marad nincs', () => {
  for (const [tool, ceg, kanon] of [
    ['Suno', 'Suno', 'Suno'], ['Suno.ai', 'Suno.ai', 'Suno'], ['Suno', '', 'Suno'],
    ['Ideogram', 'Ideogram', 'Ideogram'], ['Recraft', 'Recraft', 'Recraft'],
    ['Upscayl', 'NVIDIA', 'Upscayl'], ['Upscayl', '', 'Upscayl']]) {
    const r = forrasSzint(tool, ceg);
    assert.equal(r.szint, 'teljes', tool + '/' + ceg);
    assert.equal(r.eszkoz, kanon, tool + '/' + ceg);
  }
  for (const [nev, kulcs] of [['Suno', 'suno'], ['Ideogram', 'ideogram'], ['Recraft', 'recraft'], ['Upscayl', 'upscayl']]) {
    assert.deepEqual(ESZKOZ_SZINT[nev].kulcsok, [kulcs], nev);
    assert.ok(ESZKOZ_SZINT[nev].sugo.length, nev + ': súgó-előtag');
    assert.ok(FORRASOK[kulcs] && FORRASOK[kulcs].length, 'FORRASOK.' + kulcs);
  }
  for (const [tool, ceg] of [['Kling', 'Kling'], ['Galaxy Ring', 'Samsung'], ['Tabletop', 'Google']]) assert.equal(sz(tool, ceg), 'nincs', tool);
  assert.equal(forrasSzint('', 'Suno').eszkoz, 'Suno', 'csak cég: a Suno-sor');
});

t('részleges: csak a funkció léte igazolható', () => {
  for (const [tool, ceg] of [['DeepSeek', 'DeepSeek'], ['DeepSeek Chat', 'DeepSeek'], ['Kimi', 'Moonshot AI'],
    ['MiniMax Code', 'MiniMax'], ['Brave Leo', 'Brave']])
    assert.equal(sz(tool, ceg), 'reszleges', tool);
});

t('Kimi (11-18): a felhasználói súgó is a súgó-listán, a szint MARAD részleges', () => {
  const k = ESZKOZ_SZINT.Kimi;
  assert.equal(k.szint, SZINT.RESZLEGES);
  assert.ok(k.sugo.includes('https://platform.kimi.ai/docs') && k.sugo.includes('https://www.kimi.com/en/help'), 'mindkét súgó-előtag');
  assert.equal(forrasSzint('Kimi', 'Moonshot AI').szint, 'reszleges');
});

t('🧯 nincs jóváhagyott súgó: fék', () => {
  for (const [tool, ceg] of [['Meta AI', 'Meta'], ['Qwen', 'Alibaba'], ['Qwen Chat', 'Alibaba'], ['Alibaba Cloud', 'Alibaba'],
    ['Kling', 'Kling'], ['Galaxy Ring', 'Samsung'],   // 12-01: Suno, Recraft, Ideogram, Upscayl kapott súgót (lásd lent)
    ['Tabletop', 'Google'],   // 11-30: nincs olvasható hivatalos súgó (mérve) → marad nincs; a Vids 12-10 óta teljes (a Docs-súgó témaköre)
    ['Project Genie', 'Google'], ['FooBot', 'Foo Inc']]) {
    const r = forrasSzint(tool, ceg);
    assert.equal(r.szint, 'nincs', tool);
    assert.equal(r.ok, 'nincs jóváhagyott hivatalos súgó', tool);
  }
  assert.equal(forrasSzint('FooBot', 'Foo Inc').eszkoz, null, 'ismeretlennek nincs kanonikus neve');
  assert.equal(forrasSzint('Qwen Chat', 'Alibaba').eszkoz, 'Qwen');
});

t('🔑 az eszköz-egyezés erősebb a cégnél: Project Genie (Google Labs) nem kap Gemini-súgót', () => {
  assert.equal(sz('Project Genie', 'Google'), 'nincs');
});

t('cégfüggetlen: se eszköz, se cég', () => {
  assert.equal(sz('', ''), 'cegfuggetlen');
  assert.equal(sz('-', ''), 'cegfuggetlen');
  assert.equal(sz(undefined, null), 'cegfuggetlen');
  assert.equal(forrasSzint('', '').eszkoz, null);
});

t('csak cég: a cég fő termékének súgója számít', () => {
  assert.equal(sz('', 'Google'), 'teljes');
  assert.equal(sz('-', 'Google'), 'teljes');
  assert.equal(sz('', 'Meta'), 'nincs');
  assert.equal(sz('', 'DeepSeek'), 'reszleges');
  assert.equal(sz('', 'Amazon'), 'teljes');
  assert.equal(sz('', 'Valami Kft'), 'nincs');
});

t('kisbetű, szóköz, + megtartva', () => {
  assert.equal(sz(' alexa+ ', 'amazon'), 'teljes');
  assert.equal(sz('Hugging   Face', 'HUGGING FACE'), 'teljes');
  assert.equal(forrasSzint(' alexa+ ', 'amazon').eszkoz, 'Alexa+');
  assert.equal(forrasSzint('Alexa', 'Amazon').eszkoz, 'Alexa+', 'az Alexa az Alexa+ aliasa');
  assert.equal(forrasSzint('Grok', 'xAI').eszkoz, 'Grok');
});

t('cégnél a .ai / " ai" végződés levágva', () => {
  assert.equal(sz('', 'Perplexity AI'), 'teljes');
  assert.equal(sz('', 'Moonshot AI'), 'reszleges');
  assert.equal(sz('', 'Z.ai'), 'teljes');
});

t('a táblázat szerkezete: minden tételnek érvényes szintje, aliasa, cége, súgó-listája', () => {
  const szintek = new Set(Object.values(SZINT));
  for (const [nev, e] of Object.entries(ESZKOZ_SZINT)) {
    assert.ok(szintek.has(e.szint) && e.szint !== 'cegfuggetlen', nev + ': szint');
    assert.ok(Array.isArray(e.aliasok) && Array.isArray(e.cegek) && Array.isArray(e.sugo), nev + ': mezők');
    if (e.szint === 'nincs') assert.equal(e.sugo.length, 0, nev + ': a „nincs” szintnek nincs súgó-URL-je');
    else assert.ok(e.sugo.length > 0 && e.sugo.every(u => /^https:\/\//.test(u)), nev + ': súgó-URL kell');
  }
});

t('🔑 a jóváhagyott súgóban dokumentált al-termékek (Claude Code, Codex, Sora, ChatGPT Atlas, Gemini Live): teljes — a Project Genie marad nincs', () => {
  for (const [tool, ceg, kanon] of [['Claude Code', 'Anthropic', 'Claude'], ['Codex', 'OpenAI', 'ChatGPT'], ['Sora', 'OpenAI', 'ChatGPT'],
    ['ChatGPT Atlas', 'OpenAI', 'ChatGPT'], ['Gemini Live', 'Google', 'Gemini']]) {
    assert.equal(sz(tool, ceg), 'teljes', tool);
    assert.equal(forrasSzint(tool, ceg).eszkoz, kanon, tool);
  }
  assert.equal(sz('Project Genie', 'Google'), 'nincs');
  // csak a teljes alak: előtag-illesztés nincs
  assert.equal(sz('Claude Code Review Pro', 'Anthropic'), 'nincs');
  assert.equal(sz('Sora Pro Max', 'OpenAI'), 'nincs');
});

t('Upscayl és Galaxy Ring: csak az eszköznév egyezik, a cég NEM (nem NVIDIA / Samsung terméket nevez meg tévesen)', () => {
  assert.deepEqual(ESZKOZ_SZINT['Upscayl'].cegek, []);
  assert.deepEqual(ESZKOZ_SZINT['Galaxy Ring'].cegek, []);
  assert.equal(forrasSzint('Upscayl', 'NVIDIA').eszkoz, 'Upscayl');
  assert.equal(forrasSzint('Galaxy Ring', 'Samsung').eszkoz, 'Galaxy Ring');
  // csak cég: se Samsung, se NVIDIA nem ad már konkrét eszközt, de a szint továbbra is „nincs” (nincs jóváhagyott súgó)
  assert.equal(forrasSzint('', 'Samsung').eszkoz, null);
  assert.equal(forrasSzint('', 'NVIDIA').eszkoz, null);
  assert.equal(sz('', 'Samsung'), 'nincs');
  assert.equal(sz('', 'NVIDIA'), 'nincs');
});

// ── VALÓDI ADAT: a 11-12-i számlálás szerint a „nincs” szintű útmutatók száma 30–60 (mért ~43) ─────────
function keret(md, kulcs) {
  const m = String(md).match(/^---\n([\s\S]*?)\n---/);
  const s = m && m[1].match(new RegExp('^' + kulcs + ':\\s*(.*)$', 'm'));
  return s ? s[1].trim().replace(/^["']|["']$/g, '') : '';
}

t('🔑 VALÓDI ADAT: egyetlen élő útmutató sem ad ismeretlen szintet; a „nincs” 15–60 db (12-28: ismétlődők törölve)', () => {
  const dir = new URL('../content/articles/', import.meta.url);
  const szintek = new Set(Object.values(SZINT));
  let nincs = 0, ossz = 0;
  const nincsCegek = {};
  for (const f of readdirSync(dir)) {
    if (!/^ARTICLE_GUIDE_.*\.json$/.test(f)) continue;
    let j; try { j = JSON.parse(readFileSync(new URL(f, dir), 'utf-8')); } catch { continue; }
    const md = j.article_markdown || '';
    const tool = keret(md, 'tool') || (j._meta && j._meta.tool) || '';
    const company = keret(md, 'company') || (j._meta && j._meta.company) || '';
    const r = forrasSzint(tool, company);
    assert.ok(r && szintek.has(r.szint), f + ': ismeretlen szint (' + tool + '/' + company + ')');
    ossz++;
    if (r.szint === 'nincs') { nincs++; nincsCegek[tool + '/' + company] = (nincsCegek[tool + '/' + company] || 0) + 1; }
  }
  assert.ok(ossz >= varhatoUtmutato(), 'túl kevés útmutatót olvasott: ' + ossz);
  assert.ok(nincs >= 15 && nincs <= 60, '🔴 a „nincs” szintű útmutatók száma ' + nincs + ' (várt 15–60): ' + JSON.stringify(nincsCegek));
});

t('megjelenített eszköznevek (cég-katalógus): „Amazon Alexa+” és „Le Chat (Mistral)” ugyanaz, mint az Alexa+ / Le Chat — nem „nincs”', () => {
  assert.equal(sz('Amazon Alexa+', 'Amazon'), 'teljes');
  assert.equal(sz('Le Chat (Mistral)', 'Mistral'), 'teljes');
  assert.equal(sz('Amazon Alexa+', 'Amazon'), sz('Alexa+', 'Amazon'));
  assert.equal(sz('Le Chat (Mistral)', 'Mistral'), sz('Le Chat', 'Mistral'));
  assert.equal(forrasSzint('Amazon Alexa+', 'Amazon').eszkoz, 'Alexa+');
  assert.equal(forrasSzint('Le Chat (Mistral)', 'Mistral').eszkoz, 'Le Chat');
  // csak az EXPLICIT alak: előtag-illesztés nincs
  assert.equal(sz('Amazon Alexa+ Pro Max', 'Amazon'), 'nincs');
  assert.equal(sz('Le Chat (Mistral) Enterprise', 'Mistral'), 'nincs');
});

t('🔑 sugoKulcsok: az eszköz kanonikus neve alapján adja a súgó-kulcsokat', () => {
  assert.deepEqual(sugoKulcsok('ChatGPT', 'OpenAI'), ['openai']);
  assert.deepEqual(sugoKulcsok('Perplexity AI', ''), ['perplexity']);
  assert.deepEqual(sugoKulcsok('', 'xAI'), ['grok']);
  assert.deepEqual(sugoKulcsok('DeepSeek Chat', 'DeepSeek'), ['deepseek']);
  assert.deepEqual(sugoKulcsok('Meta AI', 'Meta'), []);
  assert.deepEqual(sugoKulcsok('Word', 'Microsoft'), ['word'], '11-30: a Word súgója jóváhagyva (user: „Mind a 8”)');
  assert.deepEqual(sugoKulcsok('Excel', 'Microsoft'), [], 'ismeretlen eszköz ismert cégnél: nincs');
  assert.deepEqual(sugoKulcsok('', ''), []);
  // másolatot ad: a hívó nem írhatja át a táblát
  sugoKulcsok('ChatGPT', 'OpenAI').push('x');
  assert.deepEqual(ESZKOZ_SZINT['ChatGPT'].kulcsok, ['openai']);
});

t('🔑 tábla-épség: minden kulcs létezik; a „nincs” szintnek nincs kulcsa; nincs árva FORRASOK-kulcs', () => {
  const hasznalt = new Set();
  for (const [nev, e] of Object.entries(ESZKOZ_SZINT)) {
    assert.ok(Array.isArray(e.kulcsok), nev + ': kulcsok mező kell');
    if (e.szint === SZINT.NINCS) assert.deepEqual(e.kulcsok, [], nev);
    for (const k of e.kulcsok) { assert.ok(FORRASOK[k], nev + ': ismeretlen kulcs ' + k); hasznalt.add(k); }
  }
  // 11-30: a Midjourney és a Picsart forrás-sora szándékosan marad (NINCS szint, de a sugo-proba.yml CI-próba teszteli) — ez az egyetlen megengedett „árva”
  const PROBARA_VARO = new Set(['midjourney', 'picsart']);
  for (const k of Object.keys(FORRASOK)) assert.ok(hasznalt.has(k) || PROBARA_VARO.has(k), 'árva FORRASOK-kulcs: ' + k);
});

// 12-10 (user: „keressünk meg nem jelent útmutatóhoz súgókat” → „rád bízom”): a fékben várt témák eszközei — curl-lel mérve 12-10 ($0)
t('🆕 12-10: Vids, ElevenCreative, Family Link, Google Search, Pomelli súgóval; Brave Search részleges; Tabletop, Muse Charm, Picsart továbbra sem', () => {
  // a 12-10-i fék-állapot (memory/fek-allapot.json) valódi tool/company párjai
  for (const [tool, ceg, nev, kulcs] of [['Vids', 'Google', 'Google Vids', 'googlevids'], ['Family Link', 'Google', 'Google Family Link', 'familylink'],
    ['Search', 'Google', 'Google Search', 'googlesearch'], ['ElevenCreative', 'ElevenLabs', 'ElevenLabs', 'elevenlabs'], ['Pomelli', 'Google Labs', 'Pomelli', 'pomelli']]) {
    const r = forrasSzint(tool, ceg);
    assert.equal(r.szint, SZINT.TELJES, tool);
    assert.equal(r.eszkoz, nev, tool);
    assert.deepEqual(sugoKulcsok(tool, ceg), [kulcs], tool);
    assert.ok(FORRASOK[kulcs] && FORRASOK[kulcs].length, 'FORRASOK.' + kulcs);
  }
  // a Vids SAJÁT kulcsot kap (csak a Vids-témakör), nem a teljes Docs-súgót
  assert.notDeepEqual(ESZKOZ_SZINT['Google Vids'].kulcsok, ['googledocs']);
  // a puszta „search” a cég szerint dől el: Brave → RÉSZLEGES (2. kör: Safe Search súgó + hivatalos blogcikk, gombnév nélkül); cég nélküli → nincs
  assert.equal(sz('Search', 'Brave'), 'reszleges', 'Brave Search: részleges');
  assert.equal(forrasSzint('Search', 'Brave').eszkoz, 'Brave Search');
  assert.deepEqual(sugoKulcsok('Search', 'Brave'), ['bravesearch']);
  assert.equal(sz('Search', ''), 'nincs');
  for (const [nev, e] of Object.entries(ESZKOZ_SZINT)) assert.ok(!e.aliasok.includes('search'), nev + ': puszta search alias tilos');
  // 12-10 újramérve: nincs gépileg olvasható hivatalos súgó
  // 12-10 2. kör: Picsart = Cloudflare-ellenőrzés Node-lekérésre (nem kerüljük meg) · Tabletop csak JS · Muse Charm szövege JS-ből
  for (const [tool, ceg] of [['Tabletop', 'Google'], ['Muse Charm', 'Meta'], ['Picsart', 'Picsart'], ['Flow', 'Picsart'], ['Picsart AI Playground', 'ByteDance']]) assert.equal(sz(tool, ceg), 'nincs', tool);
});

if (hiba) { console.log(`\n❌ forras-szint.test: ${hiba} hiba`); process.exit(1); }
console.log(`\n✅ forras-szint.test: mind a ${pass} eset rendben`);
