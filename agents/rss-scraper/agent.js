// ===================================================================
// RSS SCRAPER AGENT (v2.0 - éles teszt után optimalizálva)
// ===================================================================
//
// FELADAT:
//   1. Beolvassa az engedélyezett RSS forrásokat (sources/rss-feeds.json)
//   2. Feedenként CSAK a legújabb N cikket nézi (max_items_per_feed)
//   3. INGYENES kulcsszó-előszűrő: nyilvánvaló nem-AI cikkek kiszűrése
//   4. A maradékot KÖTEGELVE (batch) küldi az AI-nak (kvóta spórolás!)
//   5. Releváns cikkeket lement (content/drafts/)
//
// FUTTATÁS:
//   node agents/rss-scraper/agent.js
//   node agents/rss-scraper/agent.js --max-ai-calls 3   (kvóta limit)
//
// v2.0 VÁLTOZÁSOK (éles teszt tanulságai):
//   - Limit feedenként (volt: 992 cikk egy feedből!)
//   - Kulcsszó előszűrő (ingyenes)
//   - Batch AI hívás (volt: 1 hívás/cikk -> kvóta azonnal elfogyott)
//   - Seen bug fix: csak sikeres AI döntés után jelöl "látottnak"
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import Parser from 'rss-parser';
import { tartalekLetoltes, hibaSzoveg } from '../../core/rss-tartalek.js';   // 2026-12-22 (Microsoft: robot-UA átirányítás-hurok)
import { ask } from '../../core/ai-router.js';
import { skillsBlock } from '../../core/skills.js';
import { extractJsonArray } from '../../core/extract-json.js';
import { tulRegiTetel } from '../../core/hir-frissesseg.js';
import { isStaticPage, googleNewsForras, keszulekBemutato } from '../../core/statikus-lap.js';   // 2026-10-29   // 🕰️ 2026-10-29 korhatár
import { cimSzuronAtmegy, datumCimPotlas, kulcsszoSzuroKell } from '../../core/forras-cimszuro.js';   // 🎯 2026-10-30 forrásonkénti címszűrő
import { tisztaUrl, latottLinkek, htmlSzoveg, forrasLetoltes } from '../../core/forras-letoltes.js';   // ✂️ 2026-11-01 szóközös linkek
import { hirfolyamSzovegIr, vazlatKivonatIr } from '../../core/forras-cache.js';   // 🔒 2026-11-02 a teljes szöveg git-en kívül
import {
  CSALAS_FIGYELO_BE, csalasForras, csalasFriss, CSALAS_SZURO_RENDSZER, csalasSzuroPrompt, csalasDontesek,
  csalasSzetosztas, csalasVazlatMeta, csalasGuardFrissit, csalasKivonatPotlas,
} from '../../core/csalas-figyelo.js';   // 🛡️ 2026-11-24 csalás-figyelő ága (terv 5. rész)
import { relevanciaLista } from '../../core/relevancia-lista.js';   // 🐛 2026-11-24 „Title: undefined” javítás

// ===================================================================
// SETUP
// ===================================================================

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..', '..');

const FEEDS_PATH = join(PROJECT_ROOT, 'sources', 'rss-feeds.json');
const DRAFTS_DIR = join(PROJECT_ROOT, 'content', 'drafts');
const LOGS_DIR = join(PROJECT_ROOT, 'logs');
const SEEN_ITEMS_PATH = join(__dirname, 'seen-items.json');
const CSALAS_GUARD_PATH = join(PROJECT_ROOT, 'memory', 'csalas-guard.json');

const AGENT_NAME = 'rss-scraper';

// Mennyi cikket küldjünk egy AI hívásba (batch méret)
const BATCH_SIZE = 10;
// Hány új cikknél magasabb relevancia-pont kell a mentéshez
const MIN_SCORE = 6;

const parser = new Parser({
  timeout: 15000,
  headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AIWorldCo/1.0; +https://aiworld.co)' }
});

// ===================================================================
// PARANCSSORI ARGUMENTUMOK
// ===================================================================

function parseArgs() {
  const args = process.argv.slice(2);
  let maxAiCalls = Infinity;
  const idx = args.indexOf('--max-ai-calls');
  if (idx !== -1 && args[idx + 1]) maxAiCalls = parseInt(args[idx + 1], 10);
  return { maxAiCalls };
}

// ===================================================================
// KULCSSZÓ ELŐSZŰRŐ (INGYENES - nem hív AI-t!)
// ===================================================================
// Ha a cikk címében/leírásában van AI-kapcsolódó szó, átengedi.
// Így a nyilvánvaló nem-AI cikkeket ingyen kiszűrjük.
// ===================================================================

const AI_KEYWORDS = [
  'ai', 'a.i.', 'artificial intelligence', 'machine learning', 'deep learning',
  'llm', 'large language model', 'neural', 'gpt', 'chatgpt', 'openai',
  'claude', 'anthropic', 'gemini', 'deepmind', 'mistral', 'llama', 'meta ai',
  'copilot', 'midjourney', 'dall-e', 'dalle', 'sora', 'stable diffusion',
  'generative', 'chatbot', 'agent', 'automation', 'algorithm', 'model',
  'hugging face', 'nvidia', 'transformer', 'prompt', 'fine-tun', 'inference',
  'robot', 'autonomous', 'multimodal',
  'alexa'   // 2026-10-29: az Alexa+ MI-asszisztens (24 útmutatónk) — az Amazon Alexa-csatorna funkcióhírei eddig kiestek
];


// ===================================================================
// KÖZÖNSÉG-KAPU (2026-07-28) — csak az audience_gate:"everyday" forrásokra.
// ===================================================================
// A vállalati/fejlesztői források (AWS ML, Snowflake, Databricks, SAP…)
// bőven termelnek, de a hírek nagy része a MI olvasónknak nem szól.
// Két mintacsoport a FORRÁS EREDETI CÍMÉN:
//   DEV_MARKERS  — fejlesztői/üzemeltetői anyag (Bedrock, SageMaker, pipeline,
//                  deployment, enterprise, compliance…)
//   CORP_MARKERS — céges sajtóközlemény (partnerség, felvásárlás, milliárdos
//                  beruházás, "Hogyan építette fel az X csapatunk…")
// MÉRVE 107 megjelent, vállalati forrású cikken: 46%-ot fogott volna ki, és a
// 41 tisztán üzletiből 23-at. Amit "tévesen" fogott, az mérés szerint szintén
// fejlesztői anyag volt, csak az író rosszul címkézte hétköznapinak.
// Ingyenes: nincs AI-hívás.
// ===================================================================
const DEV_MARKERS = /\b(bedrock|sagemaker|cortex|dataiku|kubernetes|terraform|vpc|iam|sdk|api|etl|mlops|llmops|pipeline|inference|endpoint|cluster|warehouse|lakehouse|orchestrat|deployment|deploy|provisioned|throughput|quantiz|fine-tun|embedding model|vector (database|store)|observability|multi-account|entitlement|governance|compliance|production-grade|at scale|enterprise|benchmark|latency|serverless|microservice|data lake|feature store|agentcore|langgraph|langchain|llamaindex|strands|mcp|guardrail|knowledge base|distillation|batch inference|prompt caching|spec|rag|nemotron|gpt oss)\b/i;
const CORP_MARKERS = /\b(marketplace|partners? earn|strategic (multi-year )?agreement|q[1-4] (results|earnings)|acquisition|appoints?|names? new|summit \d{4}|deepens? commitment|new data:|case study|customer story|middle managers|(marketing|finance|sales|hr) teams?|is transforming|built an ai-native|inside the .*strateg|reclaimed .*hours|forecasting at the speed)\b|\$\d+([.,]\d+)? ?(billion|million|bn|m)\b|\bannounc\w+ .* on (snowflake|aws|azure|bedrock)\b/i;

// ÖSSZEHASONLÍTÓ-LISTA KAPU (2026-07-28) — MINDEN forrásra, nem csak a
// vállalatiakra. A cégblogok SEO-listákat gyártanak ("10 Best Sora
// Alternatives", "5 Best Tavus Alternatives") — ezek versenytárs-összevetések,
// amiket a márkaszabályunk KIFEJEZETTEN tilt ("No comparisons between different
// companies' products"). Ha ilyen jut az Íróhoz, vagy megszegi a szabályt, vagy
// kínlódva kerülgeti — jobb be sem engedni. A "N módszer/tipp" alakot NEM
// fogja, csak a rangsorolót és az alternatíva-listát.
const LISTICLE_MARKERS = /\b(\d+\s+best|best\s+\d+|top\s+\d+|\d+\s+top)\b|\bthe\s+(best|top)\b|\balternatives?\b|\bvs(?!\s+code\b)\.?\b|\bcomparison\b/i;

export function isListicle(title) {
  return LISTICLE_MARKERS.test(String(title || ''));
}

// ===================================================================
// STATIKUS-LAP KAPU (2026-07-28) — a Google News "site:" forrásokhoz.
// ===================================================================
// A site:deepseek.com / site:perplexity.ai keresés nem csak hírt ad vissza,
// hanem a weboldal ÁLLANDÓ lapjait is: "DeepSeek", "DeepSeek Platform",
// "Connectors - Perplexity", "API Platform", "What is Perplexity?". Ezek
// minden futásban AI relevancia-hívást égettek, aztán elbuktak. Mérve: a
// DeepSeek feed első 5 eleméből 4, a Perplexityéből 4 ilyen volt.
// Két jel árulja el őket:
//   - a cím a " - Cégnév" levágása után 1-3 szó (nincs benne állítás)
//   - vagy tipikus menüpont-név
// Igazi hír ("DeepSeek V4 Preview Release", "Personal Computer is now
// available on Windows") mindkettőn átmegy.
// ===================================================================
// A függvény 2026-10-29 óta a core/statikus-lap.js-ben (a rövid-cím szabály csak Google News-forrásra).
export { isStaticPage };

function everydayRelevant(title) {
  const t = String(title || '');
  return !DEV_MARKERS.test(t) && !CORP_MARKERS.test(t);
}

function keywordPrefilter(item) {
  const haystack = `${item.title || ''} ${item.contentSnippet || item.content || ''}`.toLowerCase();
  return AI_KEYWORDS.some(kw => haystack.includes(kw));
}

// ===================================================================
// SEEN ITEMS
// ===================================================================

function loadSeenItems() {
  if (!existsSync(SEEN_ITEMS_PATH)) return {};
  try {
    return JSON.parse(readFileSync(SEEN_ITEMS_PATH, 'utf-8'));
  } catch {
    return {};
  }
}

function saveSeenItems(seen) {
  for (const id of Object.keys(seen)) {
    if (seen[id].length > 300) seen[id] = seen[id].slice(-300);
  }
  writeFileSync(SEEN_ITEMS_PATH, JSON.stringify(seen, null, 2), 'utf-8');
}

// ===================================================================
// RSS FEED LETÖLTÉS
// ===================================================================

async function fetchFeed(feedConfig) {
  // SITEMAP-FORRÁS (2026-07-22): néhány nagy cég (Anthropic, Cohere) nem ad RSS-t,
  // de a hivatalos sitemap.xml-jéből ugyanúgy előállítható a hírfolyam. Innentől
  // a cikk a MEGSZOKOTT úton megy tovább (kulcsszó → AI relevancia → író → kapu).
  if (feedConfig.type === 'sitemap') {
    const { fetchSitemapFeed } = await import('../../core/sitemap-feed.js');
    return fetchSitemapFeed(feedConfig, { limit: 10 });
  }
  // LISTAOLDAL-FORRÁS (2026-09-26): se RSS, se hír-sitemap (MiniMax, Kimi) —
  // a hivatalos blog-listaoldal AZONOS domainű linkjei. Lásd core/html-list-feed.js.
  if (feedConfig.type === 'html-list') {
    const { fetchHtmlListFeed } = await import('../../core/html-list-feed.js');
    return fetchHtmlListFeed(feedConfig, { limit: 10 });
  }
  try {
    const feed = await parser.parseURL(feedConfig.url);
    return { ok: true, items: feed.items || [] };
  } catch (error) {
    // TARTALÉK: nyers XML letöltése + hibás entitások javítása, majd parseString.
    // (Pl. Apple feed: escape-eletlen & -> "Invalid character in entity name".)
    try {
      // 12-22: a közös tartalék (core/rss-tartalek.js) — böngésző-fejléc CSAK user-engedéllyel (rss-feeds.json bongeszoFejlec)
      const xml = await tartalekLetoltes(feedConfig);
      const feed = await parser.parseString(xml);
      return { ok: true, items: feed.items || [], recovered: true };
    } catch (e2) {
      return { ok: false, error: hibaSzoveg(error, e2), items: [] };
    }
  }
}

// ===================================================================
// BATCH RELEVANCIA ELLENŐRZÉS (több cikk EGY AI hívásban!)
// ===================================================================

const RELEVANCE_SYSTEM_PROMPT = `You are a content curator for AI World HQ, an AI news portal for everyday people (not developers).

RELEVANT topics: AI company news (OpenAI, Anthropic, Google, Meta, etc.), new AI features and how to use them, AI in daily life, AI and work/learning/safety, practical AI usage.

NOT RELEVANT: politics, gambling, adult content, military, medical advice, celebrity gossip, comparisons that put down competitors, pure academic research with no practical angle, anything not AI-related.

You will receive a NUMBERED LIST of articles. For EACH article decide relevance.
Respond ONLY with a JSON object (no markdown, no extra text) holding one entry per article — do NOT stop until EVERY listed index has an entry:
{"decisions": [{"index": 0, "relevant": true, "score": 8, "category": "ai-news", "reason": "brief"}, {"index": 1, "relevant": false, "score": 2, "category": "other", "reason": "brief"}]}

Categories: ai-news, how-to, business, work, creative, other.
Score 1-10 (how well it fits our portal).`;

async function checkRelevanceBatch(batch) {
  // batch: [{ feedConfig, item, snippet }] — 2026-11-24: a cím az item.title-ben van (eddig „Title: undefined”).
  const list = relevanciaLista(batch);

  const prompt = `Evaluate these ${batch.length} articles. Respond with {"decisions": [...]} containing exactly ${batch.length} objects (index 0 to ${batch.length - 1}).

${list}
${skillsBlock('rss-scraper')}`;

  const response = await ask(prompt, {
    agentName: AGENT_NAME,
    systemPrompt: RELEVANCE_SYSTEM_PROMPT,
    maxTokens: 4000,
    jsonMode: true
  });

  if (!response) return { ok: false, results: null, cost: 0 };

  try {
    const parsed = extractJsonArray(response.text);
    return { ok: true, results: parsed, cost: response.costUsd };
  } catch (e) {
    return { ok: false, results: null, cost: response.costUsd, error: e.message };
  }
}

// ===================================================================
// DRAFT MENTÉS
// ===================================================================

// A vázlat kivonata: ennyit használ az író is (core/iro-forras.js: content_snippet.slice(0, 1500)).
const KIVONAT_MAX = 1500;

// extraMeta (2026-11-24): a csalás-ág { csalas: {...} }-t ad — a _meta-ba terül (core/csalas-figyelo.js csalasVazlatMeta).
function saveDraft(item, feedConfig, relevance, extraMeta = {}) {
  if (!existsSync(DRAFTS_DIR)) mkdirSync(DRAFTS_DIR, { recursive: true });

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeTitle = (item.title || 'untitled').slice(0, 50).replace(/[^a-z0-9-]/gi, '_');
  const filename = `${timestamp}_${feedConfig.id}_${safeTitle}.json`;
  const filepath = join(DRAFTS_DIR, filename);

  // 🔒 2026-11-02 (user: „a kiadók szövegét ne tartalmazza”): a hírfolyam TELJES szövege NEM megy a vázlatba (a
  // content/drafts a NYILVÁNOS gitben van) — a git-en kívüli tárba kerül (core/forras-cache.js), az író onnan olvassa.
  // A kivonat is legfeljebb KIVONAT_MAX karakter, HTML nélkül (eddig contentSnippet híján a teljes HTML ment bele).
  const teljesSzoveg = item['content:encoded'] || item.content || '';
  if (teljesSzoveg) hirfolyamSzovegIr(item.link, teljesSzoveg);
  const kivonat = htmlSzoveg(item.contentSnippet || item.content || '', KIVONAT_MAX);
  // 🔒 2026-11-03 (JOGTISZTA FORRÁSOK): a kivonat is a PRIVÁT TÁRBA (a link kulcsával); a vázlatba csak a hossza.
  // Olvasás: core/forras-cache.js vazlatKivonat(d).
  if (kivonat) vazlatKivonatIr(item.link, kivonat);

  const draft = {
    _meta: {
      scraped_at: new Date().toISOString(),
      source_id: feedConfig.id,
      source_name: feedConfig.name,
      source_country: feedConfig.country,
      relevance: relevance,
      ...extraMeta
    },
    title: item.title,
    link: item.link,
    pub_date: item.pubDate,
    author: item.creator || item.author || null,
    content_snippet_len: kivonat.length,
    content_full_len: teljesSzoveg.length,
    categories: item.categories || []
  };

  writeFileSync(filepath, JSON.stringify(draft, null, 2), 'utf-8');
  return filename;
}

function saveRunLog(stats) {
  if (!existsSync(LOGS_DIR)) mkdirSync(LOGS_DIR, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  writeFileSync(join(LOGS_DIR, `scrape_${timestamp}.json`), JSON.stringify(stats, null, 2), 'utf-8');
}

// ===================================================================
// FŐ FUTTATÁS
// ===================================================================

async function main() {
  const args = parseArgs();

  console.log('🕵️  RSS SCRAPER AGENT v2.0 INDUL');
  console.log('─'.repeat(60));

  const feedsConfig = JSON.parse(readFileSync(FEEDS_PATH, 'utf-8'));
  const enabledFeeds = feedsConfig.sources.filter(f => f.enabled);
  const maxPerFeed = feedsConfig._meta.max_items_per_feed || 5;
  console.log(`📋 ${enabledFeeds.length} aktív forrás | max ${maxPerFeed} cikk/feed | batch méret: ${BATCH_SIZE}`);
  if (args.maxAiCalls !== Infinity) console.log(`⚠️  AI hívás limit: ${args.maxAiCalls}`);
  console.log();

  const seen = loadSeenItems();

  const stats = {
    started_at: new Date().toISOString(),
    feeds_total: enabledFeeds.length,
    feeds_ok: 0,
    feeds_failed: 0,
    items_seen_before: 0,
    items_keyword_filtered: 0,
    candidates_for_ai: 0,
    ai_calls: 0,
    items_relevant: 0,
    items_saved: 0,
    ai_cost_usd: 0,
    failed_feeds: []
  };

  // ===== 1. FÁZIS: Letöltés + előszűrés (INGYENES) =====
  console.log('━━━ 1. FÁZIS: Letöltés + kulcsszó előszűrés (ingyenes) ━━━\n');

  const candidates = []; // { feedConfig, item, snippet }
  // 🛡️ CSALÁS-FIGYELŐ (2026-11-24, core/csalas-figyelo.js): a két hivatalos csalás-forrás (ic3-psa, google-safety)
  // tételei KÜLÖN listába mennek, saját besorolással. A rendes kulcsszó-, közönség- és készülék-kapu NEM fut rájuk,
  // és rendes hír sem lesz belőlük.
  const csalasJeloltek = []; // { feedConfig, item, snippet }

  for (const feedConfig of enabledFeeds) {
    // Kikapcsolt figyelőnél a csalás-forrást le sem töltjük, és semmit nem jelölünk látottnak
    // (bekapcsoláskor a 7 napos frissesség-kapu úgyis kiszűri a régieket).
    if (csalasForras(feedConfig) && !CSALAS_FIGYELO_BE) continue;
    if (!seen[feedConfig.id]) seen[feedConfig.id] = [];
    // ✂️ LEVÁGOTT összevetés (2026-11-01): a régi, szóközös bejegyzések (21 Dropbox-link) is találjanak
    // a lent már levágott új linkre — különben minden régi Dropbox-hír újként jönne vissza.
    const seenLinks = latottLinkek(seen[feedConfig.id]);

    const result = await fetchFeed(feedConfig);
    if (!result.ok) {
      console.log(`❌ ${feedConfig.name}: ${result.error.slice(0, 40)}`);
      stats.feeds_failed++;
      stats.failed_feeds.push({ id: feedConfig.id, error: result.error });
      continue;
    }
    stats.feeds_ok++;

    // CSAK a legújabb N cikk!
    let recent = result.items.slice(0, maxPerFeed);

    // ✂️ A LINK LEVÁGVA, MÉG MINDEN MÁS ELŐTT (2026-11-01): a Dropbox hírfolyama „  https://… " alakban adja
    // (mind a 10 Dropbox-hírünk source_link-je így került be) — a bíró és a tény-ellenőrző `^https?://`
    // szűrője emiatt a forrást kihagyta. Csak érvényes http(s) linket írunk át; minden más marad, ahogy volt.
    for (const it of recent) {
      const tiszta = tisztaUrl(it?.link);
      if (tiszta) it.link = tiszta;
    }

    if (csalasForras(feedConfig)) {
      let uj = 0, latott = 0, regi = 0;
      for (const item of recent) {
        if (!item.link) continue;
        if (seenLinks.has(item.link)) { latott++; continue; }
        // 7 napnál régebbi (vagy dátum nélküli) tétel: látott lesz, hogy holnap se jöjjön vissza.
        if (!csalasFriss(item)) { regi++; seen[feedConfig.id].push(item.link); continue; }
        csalasJeloltek.push({ feedConfig, item, snippet: item.contentSnippet || item.content || '' });
        uj++;
      }
      stats.items_seen_before += latott;
      console.log(`🛡️ ${feedConfig.name.slice(0, 28).padEnd(28)} ${uj} csalás-jelölt | ${latott} régi${regi ? ` | ${regi} 7 napnál régebbi` : ''}`);
      continue;
    }

    // LISTAOLDAL ELSŐ FUTÁSA (2026-09-26): a dátum nélküli bejegyzések csak
    // alapállapot — látottnak jelöljük őket, különben a teljes blog-archívum
    // „új hírként" zúdulna be. Utána minden ÚJ link hír.
    if (feedConfig.type === 'html-list') {
      const { elsoFutas, latottNyelviValtozat } = await import('../../core/html-list-feed.js');
      // 🌐 2026-12-09: a régi /blog/x „látott” → az új /en/blog/x is az (a Kimi áthelyezte; a bejegyzéseken nincs dátum).
      const valtozat = latottNyelviValtozat(recent, seenLinks);
      for (const l of valtozat) { seen[feedConfig.id].push(l); seenLinks.add(l); }
      if (valtozat.length) console.log(`   🌐 ${feedConfig.id}: ${valtozat.length} bejegyzés új (nyelvi előtagos) címen — már látott, nem hír`);
      const { uj, alap } = elsoFutas(recent, seenLinks);
      for (const it of alap) if (it.link) seen[feedConfig.id].push(it.link);
      if (alap.length) console.log(`   📌 ${feedConfig.id}: első futás — ${alap.length} dátum nélküli bejegyzés alapállapotnak jelölve`);
      recent = uj;
    }

    let newCount = 0, kwFiltered = 0, alreadySeen = 0, audFiltered = 0, regiKiszurve = 0;
    for (const item of recent) {
      if (!item.link) continue;
      if (seenLinks.has(item.link)) { alreadySeen++; continue; }
      item.title = datumCimPotlas(feedConfig, item.title, item['content:encoded'] || item.content || item.contentSnippet);   // Z.ai: a cím csak dátum

      // 🕰️ KORHATÁR (2026-10-29, core/hir-frissesseg.js): új link, de régi bejegyzés (pl. a Sony júniusi
      // összefoglalója októberben) → nem hír. Látottnak jelöljük, hogy holnap se jöjjön vissza.
      if (tulRegiTetel(item, { forras: feedConfig })) {
        regiKiszurve++;
        seen[feedConfig.id].push(item.link);
        continue;
      }

      // 🎯 Forrásonkénti címszűrő (2026-10-30, core/forras-cimszuro.js): a vegyes hírfolyamból (Proton, Brave,
      // DuckDuckGo) csak a MI-asszisztensükről szóló cím megy tovább — a többi ingyen kiesik, látottnak jelölve.
      if (!cimSzuronAtmegy(feedConfig, item.title)) {
        kwFiltered++;
        seen[feedConfig.id].push(item.link);
        continue;
      }

      // 🎙️ 2026-11-03: a saját címszűrős MI-cégblognál (mind_mi_tema, pl. ElevenLabs) a kulcsszó-szűrő kimarad.
      if (kulcsszoSzuroKell(feedConfig) && !keywordPrefilter(item)) {
        // Nem AI téma - ingyen kiszűrjük ÉS megjelöljük látottként
        kwFiltered++;
        seen[feedConfig.id].push(item.link);
        continue;
      }

      // KÖZÖNSÉG-KAPU (2026-07-28): a vállalati/fejlesztői forrásoknál (AWS ML,
      // Snowflake, Databricks, SAP…) a hírek nagy része a MI olvasónknak
      // semmit nem mond — SageMaker-telepítés, Bedrock-jogosultságok, céges
      // sajtóközlemény. Ezek a források a hírek 37%-át adták, és a legtöbbet
      // termelő forrásunk (aws-ml, 41 cikk) is közéjük tartozik.
      // A forrást NEM kapcsoljuk ki (user-döntés: "szűrés, ne kikapcsolás") —
      // az igazán érdekes híreik (pl. "új Claude-modell elérhető") így is
      // bejönnek. A kapu a FORRÁS EREDETI CÍMÉRE néz, mert az író utólagos
      // közönség-címkéje megbízhatatlan: mért eset szerint a "Build an agentic
      // healthcare claims pipeline with Bedrock" is "hétköznapi" címkét kapott.
      // Ingyenes, AI nélküli szűrés. Mérve 107 megjelent cikken: 46%-ot fogott
      // ki, és a 41 tisztán üzletiből 23-at.
      if (feedConfig.audience_gate === 'everyday' && !everydayRelevant(item.title || '')) {
        audFiltered++;
        seen[feedConfig.id].push(item.link);
        continue;
      }

      // 📵 Készülékbemutató a készülék-kapus forrásokból (2026-10-29, core/statikus-lap.js) → nem hír nálunk.
      if (feedConfig.eszkoz_kapu && keszulekBemutato(item.title || '')) {
        audFiltered++;
        seen[feedConfig.id].push(item.link);
        continue;
      }

      // Versenytárs-összehasonlító lista → a márkaszabály tiltja (MINDEN forrás).
      if (isListicle(item.title || '')) {
        audFiltered++;
        seen[feedConfig.id].push(item.link);
        continue;
      }

      // Statikus weboldal-lap a Google News "site:" keresésből — nem hír.
      // (NEM jelöljük "látottnak": a menüpontok linkje állandó, és ha egyszer
      // mégis valódi tartalom kerül rá, jöjjön be. Ingyen kiszűrni is elég.)
      if (isStaticPage(item.title || '', { googleNews: googleNewsForras(feedConfig) })) {
        audFiltered++;
        continue;
      }

      candidates.push({
        feedConfig,
        item,
        snippet: item.contentSnippet || item.content || ''
      });
      newCount++;
    }

    stats.items_seen_before += alreadySeen;
    stats.items_keyword_filtered += kwFiltered;
    console.log(`✅ ${feedConfig.name.padEnd(28)} ${newCount} jelölt | ${kwFiltered} kiszűrve${audFiltered ? ` | ${audFiltered} közönség-kapu` : ''} | ${alreadySeen} régi${regiKiszurve ? ` | ${regiKiszurve} túl régi bejegyzés` : ''}`);
  }

  stats.candidates_for_ai = candidates.length;
  console.log(`\n📊 Összesen ${candidates.length} cikk megy AI ellenőrzésre (kötegelve)\n`);

  // ===== 2. FÁZIS: Batch AI ellenőrzés =====
  console.log('━━━ 2. FÁZIS: Batch AI relevancia ellenőrzés ━━━\n');

  for (let i = 0; i < candidates.length; i += BATCH_SIZE) {
    if (stats.ai_calls >= args.maxAiCalls) {
      console.log(`⚠️  Elértük az AI hívás limitet (${args.maxAiCalls}). Maradék cikkek később.`);
      break;
    }

    const batch = candidates.slice(i, i + BATCH_SIZE);
    const batchNum = Math.floor(i / BATCH_SIZE) + 1;
    const totalBatches = Math.ceil(candidates.length / BATCH_SIZE);
    console.log(`🤖 Batch ${batchNum}/${totalBatches} (${batch.length} cikk)...`);

    const { ok, results, cost, error } = await checkRelevanceBatch(batch);
    stats.ai_calls++;
    stats.ai_cost_usd += cost || 0;

    if (!ok || !Array.isArray(results)) {
      console.log(`   ❌ Batch hiba: ${error || 'AI router elesett vagy nem tömböt adott'} — ezek a cikkek később újra`);
      // Saját lecke STABIL szöveggel (ismétlődéskor erősödik) — 2026-07-16
      try { const { remember } = await import('../../core/memory-manager.js'); remember(AGENT_NAME, 'A relevancia-válasz nem volt tömbként értelmezhető és a köteg kimaradt — a {"decisions":[...]} boríték-formátumot kell kérni és kikényszeríteni.', { tags: ['parse-fail'] }); } catch { /* lecke-hiba nem állít meg */ }
      // NEM jelöljük látottnak -> legközelebb újra próbáljuk
      continue;
    }

    // Eredmények alkalmazása
    for (const decision of results) {
      const candidate = batch[decision.index];
      if (!candidate) continue;

      // MOST jelöljük látottnak (sikeres döntés után!)
      seen[candidate.feedConfig.id].push(candidate.item.link);

      if (decision.relevant && decision.score >= MIN_SCORE) {
        saveDraft(candidate.item, candidate.feedConfig, decision);
        stats.items_relevant++;
        stats.items_saved++;
        console.log(`   ✅ [${decision.score}] ${candidate.item.title?.slice(0, 60)}`);
      }
    }
  }

  // ===== 2b. FÁZIS: csalás-besorolás (core/csalas-figyelo.js) =====
  // Egy köteg-hívás. „Csalás” → csalás-vázlat; „nem” → eldobva (NEM rendes hír), látott lesz. Sikertelen
  // hívásnál semmi sem lesz látott — a következő futás újra próbálja. Az őrszem bekapcsolt figyelőnél MINDEN
  // futásban íródik (jelölt nélkül is), hogy a „nem futott” látsszon; kikapcsolva a fájlt nem írjuk
  // (a napi riport frissesség-térképe a hiányzó fájlt kihagyja — core/daily-report.js).
  if (CSALAS_FIGYELO_BE) {
    const guardAdat = { jelolt: csalasJeloltek.length, csalas: 0, eldobva: [] };
    if (csalasJeloltek.length && stats.ai_calls >= args.maxAiCalls) {
      guardAdat.hiba = `AI-hívás limit (${args.maxAiCalls}) — a ${csalasJeloltek.length} csalás-jelölt a következő futásban`;
    } else if (csalasJeloltek.length) {
      console.log(`\n━━━ 2b. FÁZIS: csalás-besorolás (${csalasJeloltek.length} tétel) ━━━\n`);
      try {
        // 📄 11-28: az IC3-hírfolyam csak címet ad → a rövid kivonatú jelölt a hivatalos oldal elejét kapja.
        const potolva = await csalasKivonatPotlas(csalasJeloltek, forrasLetoltes);
        if (potolva) console.log(`   📄 ${potolva} rövid kivonat pótolva a hivatalos oldalról`);
        const response = await ask(
          csalasSzuroPrompt(csalasJeloltek.map(j => ({ title: j.item.title, snippet: j.snippet }))),
          { agentName: AGENT_NAME, systemPrompt: CSALAS_SZURO_RENDSZER, maxTokens: 2000, jsonMode: true }
        );
        stats.ai_calls++;
        stats.ai_cost_usd += response?.costUsd || 0;
        const dontesek = response ? csalasDontesek(response.text, csalasJeloltek.length) : null;
        const sz = csalasSzetosztas(csalasJeloltek, dontesek);
        for (const c of sz.csalas) {
          const meta = csalasVazlatMeta(c, c.jelolt.feedConfig);
          saveDraft(c.jelolt.item, c.jelolt.feedConfig, meta.relevance, { csalas: meta.csalas });
          seen[c.jelolt.feedConfig.id].push(c.jelolt.item.link);
          stats.items_saved++;
          console.log(`   🛡️ [${c.csatorna}] ${String(c.jelolt.item.title || '').slice(0, 60)}`);
        }
        for (const e of sz.eldobva) {
          seen[e.jelolt.feedConfig.id].push(e.jelolt.item.link);
          console.log(`   ⏭️ nem csalás-hír: ${e.cim.slice(0, 60)} — ${e.ok.slice(0, 60)}`);
        }
        guardAdat.csalas = sz.csalas.length;
        guardAdat.eldobva = sz.eldobva.map(({ cim, ok }) => ({ cim, ok }));
        if (!response) guardAdat.hiba = 'a csalás-besoroló hívása sikertelen — a következő futás újrapróbálja';
        else if (!dontesek) guardAdat.hiba = 'a csalás-besoroló válasza nem értelmezhető — a következő futás újrapróbálja';
        else if (sz.dontetlen.length) guardAdat.hiba = `${sz.dontetlen.length} tételre nem jött döntés — a következő futás újrapróbálja`;
      } catch (e) {
        guardAdat.hiba = `csalás-besorolás hiba: ${String(e?.message || e).split('\n')[0].slice(0, 200)}`;
      }
      if (guardAdat.hiba) console.log(`   ⚠️ ${guardAdat.hiba}`);
    }
    try {
      let regi = {};
      try { regi = JSON.parse(readFileSync(CSALAS_GUARD_PATH, 'utf-8')); } catch { /* nincs még fájl */ }
      mkdirSync(dirname(CSALAS_GUARD_PATH), { recursive: true });
      writeFileSync(CSALAS_GUARD_PATH, JSON.stringify(csalasGuardFrissit(regi, guardAdat), null, 2), 'utf-8');
    } catch (e) {
      console.log(`   ⚠️ csalas-guard.json nem írható: ${e.message}`);
    }
  }

  // ===== Mentés =====
  saveSeenItems(seen);
  stats.finished_at = new Date().toISOString();
  stats.duration_seconds = (new Date(stats.finished_at) - new Date(stats.started_at)) / 1000;
  saveRunLog(stats);

  // ===== Összefoglaló =====
  console.log('\n' + '─'.repeat(60));
  console.log('📊 ÖSSZEFOGLALÓ:');
  console.log(`   Forrás OK / FAIL: ${stats.feeds_ok} / ${stats.feeds_failed}`);
  console.log(`   Kulcsszó-szűrt (ingyen): ${stats.items_keyword_filtered}`);
  console.log(`   AI-hoz jelölt: ${stats.candidates_for_ai}`);
  console.log(`   AI hívások: ${stats.ai_calls}`);
  console.log(`   ✅ Releváns + mentve: ${stats.items_saved}`);
  console.log(`   💰 AI költség: $${stats.ai_cost_usd.toFixed(4)}`);
  console.log(`   ⏱️  ${stats.duration_seconds.toFixed(1)}s`);
  console.log('─'.repeat(60));

  if (stats.items_saved === 0) {
    console.log('💤 Nem találtunk releváns új cikket. ("Üres nap jobb mint gyenge nap")');
  } else {
    console.log(`✨ ${stats.items_saved} draft vár az Író-Agentre`);
  }
}

// EXPLICIT KILÉPÉS: egy válasz nélkül lógó RSS-kapcsolat életben tartja a
// node-ot a main() után is (2026-07-01: 6 órás beragadás a felhőben!).
main().then(() => process.exit(0)).catch(error => {
  console.error('💥 KRITIKUS HIBA:', error);
  process.exit(1);
});
