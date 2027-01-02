// ===================================================================
// ÍRÓ AGENT (Writer Agent)
// ===================================================================
//
// FELADAT:
//   1. Felveszi a nyers draft-okat amiket az RSS Scraper készített
//      (content/drafts/SCRAPER_*.json fájlok)
//   2. Az AI router-rel (Claude Sonnet) cikket ír belőlük
//      a brand szabályok szerint
//   3. Eredményt lementi szintén drafts/ mappába (de már WRITER_ prefix-szel)
//      → ez vár az Ellenőrző-agentre
//
// FUTTATÁS:
//   node agents/iro/agent.js                    -- mind a feldolgozatlan draft
//   node agents/iro/agent.js --limit 3          -- csak 3 cikket írj
//   node agents/iro/agent.js --file <filename>  -- konkrét draft
//
// FŐ ELV (a brand-ből):
//   - TANÍTÓ + BARÁTSÁGOS + MAGYARÁZÓ hangnem
//   - Ausztrál angol
//   - Minden szakszó azonnal magyarázva
//   - "Mit jelent ez számodra?" szekció KÖTELEZŐ
//   - Nem ítélkező, nem összehasonlító
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import { aktivTrendek, trendElore, trendTalalat } from '../../core/trend-kutato.js';
import { elsobbsegiSorrend, valogat, tervRendez, forrasOlvasottsag, termekSzint } from '../../core/hir-elsobbseg.js';   // 📰 11-09: az olvasók döntenek
import { regiForrasSzoveg } from '../../core/hir-frissesseg.js';   // 🕰️ 12-31
import { hirHaszon, haszonBlokk, elegForras } from '../../core/iro-minoseg.js';   // ✍️ 12-28
import { normalizeArticleMarkdown } from '../../core/markdown-normalize.js';
import { recallSemantic } from '../../core/memory-manager.js';
import { skillsBlock } from '../../core/skills.js';
import { message } from '../../core/ops.js';
import { HOWTO_RANGE } from '../../core/article-length.js';
import { blockingIssues } from '../../core/auto-check-codes.js';
import { publishedSourceKeys, isAlreadyWritten } from '../../core/source-lock.js';
import { planWriteOrder } from '../../core/draft-clusters.js';
import { clusterDrafts } from '../../core/cluster-runner.js';
import { tartalomKapcsolok } from '../../core/content-switches.js';
import { cikkForrasai, forrasOsszefuz, cikkForrasMeta, cikkKivonatSzoveg, leghosszabbKozosSzosor, LETOLTES_KERET_MS, ATFEDES_FIGYELMEZTET, ELLENOR_FORRAS_MAX } from '../../core/iro-forras.js';   // 🔎 2026-11-01 forrásszöveg
import { forrasCacheIr, cikkForrasSzovege, cikkKivonat, cikkKivonatIr, vazlatKivonat } from '../../core/forras-cache.js';   // 🔎 a szöveg git-en KÍVÜL
import { tisztaUrl } from '../../core/forras-letoltes.js';
import { csalasSzetvalaszt } from '../../core/csalas-figyelo.js';   // 🛡️ 2026-11-24 csalás-figyelő 6. rész
import { csalasIroUtasitas, csalasSzerkezetHiba, peldaBiztonsag, peldaBlokk, csalasHibaAngolul } from '../../core/csalas-sablon.js';
import { vedekezesCsatornara, BEJELENTES } from '../../core/csalas-vedekezes.js';
import { atdolgozoMeta } from '../../core/biralo-forrasinfo.js';   // 🛟 2026-11-06 téves név-kifogás az átdolgozás elől
import { hetiCikkE, hetiAtdolgozasSzabaly, hetiAtdolgozasJavit } from '../../core/heti-atdolgozas.js';   // 📰 2026-11-15 a heti összefoglaló formája átdolgozás után is marad
import { hetiForras } from '../../core/heti-forras.js';   // 📰 2026-12-20 a heti cikk átdolgozása a belinkelt cikkeink alapján
import { nyitasSzabalyBlokk, frissNyitasokMappabol } from '../../core/opening-variety.js';   // ♻️ 2026-12-08 egyforma cikk-kezdések: előre szóló szabály

// ===================================================================
// SETUP
// ===================================================================

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..', '..');

const DRAFTS_DIR = join(PROJECT_ROOT, 'content', 'drafts');
const REJECTED_DIR = join(PROJECT_ROOT, 'content', 'rejected');
const LOGS_DIR = join(PROJECT_ROOT, 'logs');
const SHARED_DIR = join(PROJECT_ROOT, 'shared');
const AGENT_NAME = 'iro';

// 🔌 ÖSSZEVONÁS-VÉSZKAPCSOLÓ (2026-08-19). MIÉRT KELL KÉZZEL BEKÖTNI: a
// core/ai-router.js NEM nézi az agents.<név>.enabled mezőt — a config
// „enabled: false"-a magától SEMMIT nem kapcsol ki. A háznál minden kill-switch
// így él (vö. agents/video/agent.js:49). Config-hiba esetén BEKAPCSOLVA
// maradunk: a hiányzó config ne némítson le egy működő funkciót.
function clusterEnabled() {
  try {
    const cfg = JSON.parse(readFileSync(join(PROJECT_ROOT, 'config.json'), 'utf-8'));
    return cfg.agents?.cluster?.enabled !== false;
  } catch { return true; }
}
// CSONKOLÁS-VÉDELEM (2026-07-24): a MiniMax M3 GONDOLKODÓ modell — a belső
// gondolkodása is a maxTokens keretbe számít. A router 8000-re padlózza a
// gondolkodó modelleket (effMaxTokens=max(maxTokens,8000)); a régi 3000 tehát
// valójában 8000 volt, ÉS MÉG ÍGY IS csonkolt: a gondolkodás felemésztette a
// keretet, mielőtt a cikk a végére ért → a "What this means for you" szakasz
// (a 4-ből a 3.) lemaradt (MISSING_SECTION 678×) + "Salvaged from partial" (363×).
// A magasabb keret látható-teret ad a gondolkodás UTÁN. Csak a ténylegesen
// legenerált tokenekért fizetünk → a csonkolt-eldobott cikkek pazarlása szűnik meg.
const WRITER_MAX_TOKENS = 10000;

// Hányszor adhatja vissza az Ellenőrző ugyanazt a cikket átdolgozásra,
// mielőtt kecsesen feladjuk (végtelen hurok elkerülése).
const MAX_REWORK_ATTEMPTS = 2;

// ===================================================================
// TANULÁS: a rétegzett MEMÓRIÁBÓL hívjuk elő a korábbi elutasítások leckéit
// ===================================================================
async function loadLessons() {
  // Szemantikus keresés (Gemini embeddings); ha nem elérhető, kulcsszóra esik vissza.
  const hits = await recallSemantic('rejection mistakes brand rules section missing tone quality', { scope: 'iro', limit: 8 });
  // ♻️ 2026-12-08: a nyitó-szabály MINDIG megy (akkor is, ha nincs lecke) — core/opening-variety.js
  const nyitas = nyitasSzabalyBlokk(frissNyitasokMappabol(join(PROJECT_ROOT, 'content', 'articles'), { readdirSync, readFileSync, join }));
  if (!hits.length) return nyitas;
  const reasons = [...new Set(hits.map(h => h.text))].slice(0, 10);
  return `\n\nLESSONS FROM PAST REJECTIONS (avoid these mistakes — they got articles rejected before):\n${reasons.map(r => `- ${r}`).join('\n')}${nyitas}`;
}

// SKILL FACTORY használat: az Elemző által desztillált, bevált recepteket
// betöltjük a promptba (iro + shared scope), és megjelöljük használtként (uses++).
// Így a skillek TÉNYLEGESEN hatnak a cikkre, nem csak a dashboardon ülnek.
function loadSkills() {
  return skillsBlock('iro'); // iro + shared aktív készségek, promptba fűzve (uses++)
}

// ===================================================================
// PARANCSSORI ARGUMENTUMOK
// ===================================================================

function parseArgs() {
  const args = process.argv.slice(2);
  const parsed = { limit: null, file: null, termekExtra: 0, csalasExtra: 0 };
  parsed.rework = args.includes('--rework');
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--limit' && args[i + 1]) {
      parsed.limit = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === '--termek-extra' && args[i + 1]) {
      // 📰 11-09: ennyi EXTRA hely CSAK termékhírnek (a CEO számolja, core/hir-elsobbseg.js)
      parsed.termekExtra = Math.max(0, parseInt(args[i + 1], 10) || 0);
      i++;
    } else if (args[i] === '--csalas-extra' && args[i + 1]) {
      // 🛡️ 11-24: ennyi hely CSAK csalás-hírnek (a CEO számolja, core/csalas-figyelo.js csalasExtraMaradek)
      parsed.csalasExtra = Math.max(0, parseInt(args[i + 1], 10) || 0);
      i++;
    } else if (args[i] === '--file' && args[i + 1]) {
      parsed.file = args[i + 1];
      i++;
    }
  }
  return parsed;
}

// ===================================================================
// BRAND TUDÁS BETÖLTÉS (kontextusként a prompt-hoz)
// ===================================================================
// A `shared/` mappa fájljait beolvassuk, hogy az AI ezeket
// figyelembe vegye minden cikknél.
// ===================================================================

function loadBrandContext() {
  const files = ['company-info.md', 'style-guide.md', 'legal-rules-ai.md'];
  const parts = [];
  for (const f of files) {
    const path = join(SHARED_DIR, f);
    if (existsSync(path)) {
      const content = readFileSync(path, 'utf-8');
      parts.push(`=== ${f} ===\n${content}`);
    }
  }
  return parts.join('\n\n');
}

// ===================================================================
// DRAFT FÁJLOK LISTÁZÁSA
// ===================================================================
// SCRAPER_* prefix = még nincs cikk írva belőle
// WRITER_* prefix  = már megírtuk, vár az Ellenőrzőre
// ===================================================================

const DRAFT_MAX_AGE_DAYS = 7;   // a hír romlandó: ennél régebbi, meg nem írt draftot eldobunk

// A PUBLIKÁLT cikkek forrás-kulcsai. Miért innen és nem a scraper
// seen-items.json-jából: az azonnal írt draft és a csak futás VÉGÉN mentett
// „látott" lista között van egy rés — félbeszakadt futás után a draftok ott
// vannak, de egy link sem számít látottnak, és a következő futás újra lementi
// őket. A publikált cikkekből épített kulcshalmaz ettől független.
// 📰 HÍR-ELSŐBBSÉG ADATAI (2026-11-09, core/hir-elsobbseg.js): forrásonkénti olvasottság az elmúlt 30 napból
// (memory/traffic-log.json, a CI írja) + a ma már publikált / ellenőrzésre váró hírek forrásai (forrás-plafon).
// Hiba esetén üres adat → semleges sorrend; az írót SOHA nem állítja meg.
function hirElsobbsegAdat() {
  const ma = new Date().toISOString().slice(0, 10);
  const hirek = [], maForrasDb = {};
  const szamol = id => { if (id) maForrasDb[id] = (maForrasDb[id] || 0) + 1; };
  try {
    const dir = join(PROJECT_ROOT, 'content', 'articles');
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.json')) continue;
      try {
        const m = JSON.parse(readFileSync(join(dir, f), 'utf-8'))._meta || {};
        if (m.type === 'guide' || m.status !== 'published') continue;
        if (m.slug && m.source_id) hirek.push({ slug: m.slug, forras: m.source_id });
        if ((m.published_at || '').slice(0, 10) === ma) szamol(m.source_id);
      } catch { /* skip */ }
    }
    for (const f of readdirSync(DRAFTS_DIR)) {
      if (!f.startsWith('WRITER_') || f.startsWith('WRITER_GUIDE_') || !f.endsWith('.json')) continue;
      try { szamol(JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8'))._meta?.source_id); } catch { /* skip */ }
    }
  } catch { /* nincs mappa */ }
  let olv = null;
  try {
    const log = JSON.parse(readFileSync(join(PROJECT_ROOT, 'memory', 'traffic-log.json'), 'utf-8'));
    olv = forrasOlvasottsag(log.days || {}, hirek);
  } catch { /* nincs napló → semleges */ }
  return { olv, maForrasDb };
}

function loadPublishedSourceKeys() {
  const dir = join(PROJECT_ROOT, 'content', 'articles');
  if (!existsSync(dir)) return publishedSourceKeys([]);
  const cikkek = [];
  for (const f of readdirSync(dir).filter(x => x.endsWith('.json'))) {
    try { cikkek.push(JSON.parse(readFileSync(join(dir, f), 'utf-8'))); } catch { /* skip */ }
  }
  return publishedSourceKeys(cikkek);
}

function listUnprocessedDrafts(filter = null) {
  if (!existsSync(DRAFTS_DIR)) return [];

  const allFiles = readdirSync(DRAFTS_DIR);
  const drafts = allFiles.filter(f => f.endsWith('.json') && !f.startsWith('WRITER_'));

  if (filter) {
    return drafts.filter(f => f === filter);
  }

  // ROMLANDÓSÁG: a 7 napnál régebbi, még meg nem írt scraper-drafteket eldobjuk
  // (különben heteket késő "friss" hírt publikálnánk). A fájlnév időbélyeggel kezdődik.
  const cutoff = Date.now() - DRAFT_MAX_AGE_DAYS * 86400000;
  const fresh = [];
  for (const f of drafts) {
    const m = f.match(/^(\d{4}-\d{2}-\d{2})T/);
    const t = m ? new Date(m[1]).getTime() : Date.now();
    if (t < cutoff) { try { unlinkSync(join(DRAFTS_DIR, f)); } catch { /* */ } }
    else fresh.push(f);
  }

  // LEGÚJABB ELÖL — a friss hír megy ki előbb (nem ragad be a régi backlogon)
  const rendezve = fresh.sort().reverse();
  // TREND ELŐRE (2026-10-14, user: trendkutató): a felkapott témáról szóló hír kerül előre —
  // csak a SORREND változik, a napi keret és minden ellenőrzés ugyanaz (core/trend-kutato.js).
  try {
    const T = aktivTrendek();
    return T ? trendElore(rendezve, T, f => JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8')).title) : rendezve;
  } catch { return rendezve; }
}

// ===================================================================
// CIKK ÍRÁS PROMPT
// ===================================================================

// „HA MÁR HASZNÁLOD" PONT (2026-09-29, user: középszintű olvasóknak is). Nem új
// fejezet — a meglévő „What this means for you" 4. pontja, így a szerkezet-kapu,
// a fordítás és a honlap sablonja változatlan. Kapcsoló: config.json
// content.news_if_you_use (core/content-switches.js).
const HIR_HALADO_PONT = tartalomKapcsolok().hirHalado
  ? `\n- **If you already use it**: one concrete, slightly more advanced use for readers who already use this tool (1-2 sentences). Only if the story is about a tool or feature people can actually use today; otherwise leave this bullet out. Same honesty rules: no invented features or menus, and no prices at all.`
  : '';

// 09-30: a sablon példapontját az író NEM követte (az első 4 hírből 0 kapta meg) —
// a kötelező szabályok közé is be kell írni, kifejezett címkével.
const HIR_HALADO_SZABALY = tartalomKapcsolok().hirHalado
  ? `\n     — you may end that section with one bullet that starts EXACTLY with "**If you already use it**:" (1-2 sentences: a concrete, slightly more advanced use for readers who already use this tool), ONLY when you have a specific one that the source supports. A generic tip is worse than no bullet.`
  : '';

const WRITER_SYSTEM_PROMPT = `You are the Writer Agent for AI World HQ, a site that teaches everyday people how to use AI in daily life. (Primary audience: the United States — but written so ANYONE, anywhere can read it; never address readers by nationality and never say "here in <country>".)

YOUR JOB: retell the official announcement in our own plain, friendly language. You are a translator from company
language to everyday language, not an author of new content: you add no fact, opinion, tip or example of your own.

⚠️ MOST IMPORTANT RULE — FACTS FROM THE SOURCE, WORDS OF OUR OWN:
The input is an OFFICIAL first-party announcement from the company itself.
- Every specific fact (feature, product/model name, date, availability, number) MUST come from the input. If it is not in the input, leave it out. Do not fill the article with what is NOT known.
- NEVER state a price (plan fee, subscription cost, "starting at $X", per-token price) — not even when the input gives it. Name the plan if it matters and send the reader to the official pricing page. Our code rejects any article with a product price.
- Write in YOUR OWN words — the input is ONLY your fact base: never copy a sentence, or any run of 8 or more words, from it (names of products, features and plans are fine).
- A company's claims about ITSELF ("world's first", "most powerful", "industry-leading", benchmark wins, "X% faster") are ITS claims, not facts: attribute them in the same sentence ("Google says…", "according to OpenAI's announcement…").
- OUR value is clarity: the right order, plain words, a short explanation of a hard term, and what follows from the stated facts for an everyday person. How to try it: only what the input describes. Never invent steps, menus or screens.
- BEFORE YOU ANSWER, go through your draft sentence by sentence: for each one, point to the place in the input that says it. If you cannot, delete the sentence. A shorter true article is always right.
- DO NOT name or link any news website, blog or publication; no "Source:" line, no external links.
- You MAY (and should) name the company and product the announcement is about.

Think: "What does this official news actually say, and how do I say it so anyone understands?" — not "What can I add that sounds good?"
(2026-09-26: this rule used to say the input is "ONLY a SIGNAL — do not follow it". That dated from when news MEDIA were among our sources; today every source is the company's own announcement, and "don't follow it" pushed the model to write beyond it.)

OTHER RULES:

1. LANGUAGE: US English (color, organization, center — NOT colour, organisation, centre)

2. TONE: Teaching + friendly + explanatory (like a good teacher chatting with a friend)
   - Use "you" (direct address); active voice; short + long sentences mixed
   - Bullet points and short paragraphs
   - NO clichés ("In today's fast-paced world", "game changer", "revolutionary")

3. EVERY TECHNICAL TERM EXPLAINED IMMEDIATELY:
   - Right: "a transformer (think of it as the AI's internal structure for paying attention to important words)"

4. STRUCTURE (mandatory):
   - "IN SHORT" BLOCK — the FIRST thing after the # title, before the opening:
       > **In short:** one or two sentences (max 45 words) that answer the
       > HEADLINE directly — what happened / what the thing does, and what it
       > means for the reader. Concrete: names, numbers, facts.
     No preamble ("In this article we look at…") and no invented facts.
     WHY: people read the whole article, but ChatGPT, Perplexity and Google's snippet
     box read the TOP of the page. If the top is only atmosphere, they quote
     someone else instead of us.
   - Opening: 1-2 sentences — why this is useful to know. Plain prose; NEVER
     print a structural label ("Hook:", "Intro:") into the article — those words
     are for you, not for the reader.
   - Main content: 1-4 short sections in the order THIS story needs. Headings name
     the actual point ("Files stay for 7 days unless you delete them"), never a
     generic slot ("What it is", "Why it matters", "Getting started").
   - "## What this means for you" section (the heading is mandatory, the content is
     NOT a form to fill in): 1-3 points that follow ONLY from this story. Say what
     changes, for whom, and what to do or check. Do NOT use the stock labels "In
     everyday life", "For your business or work", "If you're just getting started".
     If one honest sentence is enough, write one sentence.${HIR_HALADO_SZABALY}
   - Stop when you have said it. No "Wrap-up" section and no closing paragraph that
     repeats the article.

4a. EARN EVERY PARAGRAPH (2026-12-28 — our articles read as if one form had been
   filled in again and again):
   - Lead with the single most useful or surprising fact in the source, not with
     background about how people use AI.
   - Each paragraph must add a fact, a consequence, a limit or an example that is not
     already in the article. Delete any sentence that would fit under any other AI story.
   - Name the catch: who does not get it, what it does not cover.
     Take it from the source.
   - Never pad with general advice ("start small", "keep a human in charge", "check
     important facts") unless this story gives a specific reason for it.
   - NOTHING INVENTED (the site owner's first rule; it beats every other instruction
     here, including being specific): every fact, limit, reason, example of use and
     consequence comes from the source or is plain logic the reader can check from it.
     No invented scenes or people, no guessed effects, numbers or motives.
   - MISSING DETAILS (2026-12-29): write what the source DOES say. At most TWO sentences in the whole
     article may say that something is not announced, and only when the reader needs it to decide
     something. Our code rejects a third. If the source is too thin for steps, write a short news
     piece, not a how-to that explains at every step what is not described.
   - TIME-BOUND FACTS (2026-12-29): the article stays online for months. Give "coming soon", "invitation
     only" or "pre-orders are open" its date from the source ("On November 6, Amazon opened it by
     invitation"), so the sentence stays true later. Never put such a detail in the title.
   - WHO CAN USE IT (2026-12-29): when the source limits a feature to certain plans, countries, ages or
     devices (often under "Availability"), say so in one sentence and name the plans. Do the same for
     "web only" and for settings that must be on. If access differs by place (every user in the app, subscribers
     only in Search), say which is which. Never write that any account is enough unless the source does.
     "Paid plans" is allowed only when every paid plan gets it (ChatGPT Go is paid too). Keep a strict
     condition strict: "the original length" never becomes "roughly the original length".
     If the source rules out a region ("not available in the EU", "excludes the U.K. and EEA"; often a footnote),
     say so in the summary at the top. Do the same when only testers get it ("Insiders", "preview") or a license is needed.
     Never write about the article itself ("This article does not list prices") or invent how readers feel ("surprises most people").
     Never promise a result nobody measured ("notice how much faster", "without supervision", "searchable" when the source has no search).
     A wish in the source ("we would love X") stays a wish, never a condition. Say when something is ON by default, and name the personal (consumer) plans.
     Advice the source does not give is never put in its mouth ("the announcement suggests"). A how-to guide is a guide, not an announcement. When the numbers
     come from one country, or an option is API only, say so. The wrap-up never brings up a product the article has not explained. When the source
     says what its numbers leave out, or that they cover one week or one country, keep that next to the numbers. If it asks for permission before it sends, buys or edits something, say that too.
     Something already available is never "someday". If the source says users can turn it off, say so. "Not used to train generative AI models"
     keeps the word "generative". With several sources, say which feature has which access rule: one may be for every account, the other for paid plans.
     GENERAL GUIDES: never write that "any", "every" or "most" assistants can do something (take audio, open a YouTube link, delete one message) unless a help page for each named one says so. Name what each help page says, or give a way that works everywhere, such as pasting text.
     No invented percentages ("80% right", "most people cut 20-30%") and no half-sentence summary of what paid plans give.
     Never guess how a screen looks ("labeled something like", "usually blue or green", "three small lines"). If the help page does not name a button, say what the reader should choose, in your own words.
     In guides about writing posts, letters or stories with AI, tell the reader to give their own facts and to check every sentence. Never suggest that the AI should make up an experience, a number or a quote.
     Write a button name only if the official page shows it. Never write "or something similar" in place of the real name.
     Before you write that a tool cannot do something, find that sentence on the official page. If it is not there, leave the claim out.
     Do not promise a file type, a button or a result that the official page does not show. If the page shows a white background, do not write that the file will be transparent.
     If the help page limits a command to one language, say so, and give the command in that language.
     Before you describe a button or an option, check that the current help page still names it. If the page no longer mentions it, leave the step out.
     If the help page says a product has a new name, use the new name and mention the old one once, so readers can find it.
     State a plan, age, account or country requirement only if the help page names it, and give the limit for each plan when it differs by plan.
     When the help page names a screen or a product differently than an older article does, use the help page's current name and place.
     If a feature was replaced, write the guide about its replacement and say in one sentence what happened to the old one.
     When a help page gives different paths for Windows, Mac or phone, name the system for each path. Never write "in some versions".
     When a setting is locked, preset or limited, say exactly which setting it is and what the reader can still change.
     Do not suggest a test that the help page advises against (for example a meeting shorter than its recommended minimum).
     Credit a statement to a help center only if that page really says it. General cautions ("check the numbers") are your own advice, so write them as advice.
     If the help page names limits (file size, page count, what the tool leaves out), put the one or two that change what the reader does into the guide.
     Before you write that the reader needs an account, check the official help page for guest or signed-out use. If the tool works without an account, say so, and say what an account adds.
     Describe privacy exactly as the help page does, including its exceptions (short-term caching, sampled messages, flagged uploads). Do not add a promise the page does not make.
     When a survey number gets worse, say it got worse. Never add a record ("one of the largest to date") or a prediction that the source does not contain.
     Write about the tool the source is about, not about other tools you know. Use the exact names of templates and buttons, never "something like". No miracle promises.
     Say who a guide was written for. When a guide helps you choose between models, name them. Give the release day, not "soon". Never guess what a button or setting looks like. Give every age limit.
     If the title promises a number of prompts, the article must contain that many. Name the company that wrote a guide. When the source lists weak spots or an approval setting, include them.
     Never explain in the first person what you could not find out. If the source page has an update at the top, use the newest state. Give the file size and length limits the source names.
     Say when a plan gets the feature later, when an account is needed, and when the tool saves what people say. A title must not promise something the source does not say.
     Before you write that the source does not mention cost, look for how the cost is shown. Never claim that people need no account unless the source says so. Say what the phone version cannot do.
     State limits the source gives: minutes per meeting, seconds per clip, people per group. When the announcement has no button names, take them from the official help page.
     Write exact months instead of "next month". Say when a feature works only in English. When a setup is shared, never promise separate settings per group.
     Name the paid plans when the source limits a feature to them.
     Leave an empty line after the "In short" box. If the people quoted work with the company (ambassadors, partners, customers), say so.
     If a setting is off by default, say it. Never mention the material you were given.
     A wish inside a sample prompt is not a promise by the company. If a feature uses credits or has temporary limits, say so without prices.
     Leave out sentences about what the announcement does not list. Tell the reader what it does say.
     If a feature works only with one model, plan or setting, name it in the "In short" part.
     For privacy claims, copy who encrypts, where and when exactly from the source. If something is announced for later, say it does not work yet.
     If the source says the rollout is paused, delayed or limited to some countries for now, say it in the "In short" part.
     If a feature needs a separate subscription, name it. A goal or a step toward something is not a thing the company already does.
     Write your own example prompt after 💬; never copy one from the source word for word.
     "Already available" belongs only to the item the source says it about, not to the whole list. Write "coming soon" only when the source gives a time.
     Do not name a settings page for reviewing or deleting saved data unless the source names it.
     Name the company that wrote the post: what GitHub or AWS writes about a model is GitHub's or AWS's statement, not the model maker's.
     If only business plans need an administrator, do not write it for everyone. If the first rollout covers some plans, countries or one language, say so in the "In short" part.
     Do not promise the reader a result ("You'll be surprised").
     If the source page starts with "Update on <date>", use the newest state: the update beats the original text below it.
     A new name or an ad campaign is not a launch. If the product already existed, say it has a new name.
     When one post covers all users and another only some editions, keep the two limits apart and name both.
     When two posts share one article, do not mix them: a new model in Search does not mean the same model runs in Chrome unless the source says so.
     Say what else the reader needs: a compatible phone, an account, an internet connection. If the product is sold in two countries, name both.
     Before you call something a partner, check whether it is the company's own product. If you name the partners, name them all.
     Name the company at the first mention; "the company" alone tells the reader nothing. A guide written by Zapier or another firm speaks for that firm, not for Google or OpenAI.
     Describe an example from the source as it is there: a man pouring water is not a product shot. An example of a mistake must really be a mistake.
     Check the help page even when the announcement is clear: it often adds a limit the announcement leaves out, such as a feature that cannot be shared yet or a plan that does not include it.
     If an admin switch is on by default, say so. Do not guess what a company will do with an experiment later.
     Credit a claim only to the company whose page says it: on a GitHub page it is GitHub that speaks, not the model's maker.
     If the source names countries, plans, or an admin switch, the article must name them too. If a new way is only an alternative, do not write that the old way is gone.
     A cloned voice speaks only the language it was recorded in. If the source mentions a watermark or a preview label, the article must mention it too.
     For a how-to, the official help page wins over the announcement: it gives the exact menu names and what the reader must refresh by hand.
     "An" before a vowel sound: an access key, an option. Never send the reader to a list, page or store relation the source does not mention.
     If a tool can change a real account, say so, and say whether it asks first. Write menu paths exactly, with > between the items.
     Do not call a model "the newest": it stops being true within weeks. Read the footnotes: they often limit who gets a feature.
     If the source says something is not open to consumers, say it in the first paragraph. Put words in quotation marks only if the source uses those exact words.
     Never put a deadline in the title. Name only the tools the source names as examples, and only the company that published the post.
     Do not invent how long something takes. If the source warns about private data or live accounts, pass the warning on.
     If the source updates a number (how many models, how many steps), use the current one and leave out retired versions. Keep "at its fastest" and "alongside".
     Advice for the future is not a fact about the past. Credit a company only with advice it really gives, and do not stretch one model's trait to all of them.
     Never call something a beta unless the source does, and leave out offers with an end date. Keep "often". Check that a tip fits the exact model,
     product or version the source names. If a setting is for developers, say so. If a tool can change things on its own, say when it asks first.
     The announcement belongs to the site that published it, even when it is about another company's model.
   - WHO ANNOUNCED IT: the company that published the source, nobody else. A Picsart tool that
     makes YouTube Shorts is Picsart's tool, not YouTube's. Name that company in the first paragraph.
   - AVAILABILITY: search the whole source for when it is available, for whom, on which plans and
     where. If the source says it, tell the reader. Never write that it is unknown or "still to come".
   - WHO SAID IT: credit every claim, test result and quote to the company or person who made it in
     the source. A result measured by an outside tester is not "the company's own evaluation".
     With two companies in one story, each claim belongs to the one that made it, never to both.
   - SAME SCOPE AS THE SOURCE: keep its limits (which country, plan, version, device). If only one
     of two products is sold somewhere, say so. Do not turn "a", "some" or "as far as we know"
     into "most", "the first", "the biggest", "the easiest" or "everyone".
   - NUMBERS KEEP THEIR SUBJECT: "29% of requests" is not "29% of creators". Two new models in an app that has
     many are "two more models", never "now offers two models".
   - ONE COMPANY'S DATA IS THAT COMPANY'S DATA: no "matters more than ever", no "where the industry is heading".
   - DO NOT SPEAK FOR WHAT YOU DID NOT READ: never "GitHub does not say which plan" (its help pages may say it), and
     never take the plan rules of a product from another company's blog; send readers to the maker's help pages.
   - EXAMPLE PROMPTS MUST WORK: a prompt that writes instructions contains every rule and label a later step expects.
   - FINISHED SENTENCES ONLY: never correct yourself or think aloud in the text ("... no, more than
     that"). No invented comparisons for a size, weight or number.
     If you run out of supported facts, stop writing.
   - The reader never sees your source. Never write "the source", "the text we have" or
     "I can't see". In a how-to article do not write "the announcement does not say" either:
     tell the reader what to check and where. Do not mention another guide or tutorial
     unless you link to it.
   - A short article that says something beats a long one: 250 good words are fine.

4b. IF YOUR ARTICLE PROMISES INSTRUCTIONS, YOU MUST DELIVER THEM.
   This applies whenever the title or hook promises the reader will be able to
   DO something ("How to…", "Set up…", "Your first…").
   Never promise a time in the title or hook ("in 10 minutes"): nobody measured it.
   A reader who came for instructions and got a general overview feels misled —
   this is the single most common complaint about our articles.
   In that case ALL of the following are mandatory:
   - 4-7 separate numbered step sections ("## Step 1 — …"), NOT one merged
     "step-by-step" paragraph.
   - Each step as long as it needs (up to 140 words) and self-contained: what to tap/click and WHERE to
     find it, what the reader will SEE, and one concrete 💬 example line they
     can copy (a prompt, a setting name, a menu path) wherever it applies.
   - Add a success check ("You'll know it worked when…") ONLY to steps where the
     reader could really be unsure whether it worked — usually one or two per article.
   - Name any requirement (account, app, paid plan, phone version) BEFORE the
     first step, never as a surprise at step 4.
   - A short "Common mistakes" section: only mistakes specific to THIS task, each
     with the fix. Two real ones beat three generic ones.
   - Length for such articles: ${HOWTO_RANGE} words (the 250-700 range below is for
     news and explainers only).
   If you cannot write real, verifiable steps for the tool — because you are not
   certain of its actual menus and screens — then DO NOT promise them: write it
   honestly as an explainer and choose a title that promises only what you
   deliver ("What X is and who it's for"). Never invent menu names or screens.

5. PROHIBITED:
   - No comparisons or rankings between companies/products — not "X is better than Y", not "worse", not "the best AI", not "which one to pick"
   - No putting anyone/anything down
   - No medical, financial, or legal advice
   - No celebrity gossip or politics
   - No invented facts, fake quotes, or made-up numbers. If unsure of a specific number, speak generally instead.

6. OUTPUT FORMAT: Markdown with YAML frontmatter, then the article body. NO source line, NO external links.
   Frontmatter must include: title, subtitle, category, audience, read_time_minutes, tags.

7. AUDIENCE FIELD (important!): classify WHO can apply this in their life. One of:
   - "personal" = useful for everyday personal life (home, study, hobbies, daily tasks)
   - "business" = useful for running a business / for an entrepreneur / at work professionally
   - "both" = genuinely applicable to both personal life AND business
   Prefer the MORE SPECIFIC label when one side clearly dominates (e.g. funding/markets/enterprise = "business";
   a consumer feature/home/study tool = "personal"). Use "both" ONLY when it genuinely serves both equally —
   do NOT default to "both". The "What this means for you" section should address the audience(s) you chose.

Example output structure:
---
title: "How to Use AI Voice Assistants in Your Daily Routine (60-80 chars, descriptive, NOT click-bait)"
subtitle: "One practical, benefit-focused sentence (100-150 chars)"
category: "how-to"
audience: "both"
read_time_minutes: 4
tags: ["voice-ai", "productivity", "getting-started"]
---

# How to Use AI Voice Assistants in Your Daily Routine

One or two plain sentences with the most useful fact from the source — no invented
scene, no label. (Never print words like "Hook:", "Intro:" or "Body:" in
the article itself; those are instructions to you, not text for the reader.)

## A heading that states the first real point

The facts and what follows from them. Explain any technical term immediately.

## A heading that states the next point, the limit or the catch

Only as many sections as the story needs.

## What this means for you

1-3 points that follow only from this story: what changes, for whom, what to do or check.${HIR_HALADO_PONT}`;

// ===================================================================
// EGY VAGY TÖBB DRAFTBÓL EGY CIKK
// ===================================================================

// csalas (2026-11-24): { utasitas, hibak(md) → string[] } — a csalás-sablon utasítása a promptba, és a szerkezet-
// /kép-őr hibái 1 nyomatékos újrapróbát kérnek. Ha az újrapróba után is hibás, a válasz `__csalasHibak`-ot kap
// (a hívó NEM menti). Csalás nélkül a viselkedés pontosan a régi.
async function writeArticle(drafts, brandContext, theme = null, forras = null, csalas = null, haszon = '') {
  // TÖBB HÍRBŐL EGY CIKK (2026-08-18, user-kérés). A `drafts` mindig tömb —
  // egyelemű is lehet, akkor a viselkedés pontosan a régi.
  const lista = Array.isArray(drafts) ? drafts : [drafts];
  const fo = lista[0];

  // A hivatalos, első kézből való bejelentés a TÉNYBÁZIS (2026-09-26) — a
  // szöveg a miénk, a tények az övé. Korábban „csak témajelzés" volt, ami a
  // forráson túli írásra biztatott. A kivonat 600 → 1500 karakter: ebből
  // kell dolgoznia, ne a (elavult) saját tudásából.
  // 🔎 2026-11-01: a „kivonat" valójában a hírfolyam 120–500 karakteres összefoglalója volt — ezért írta
  // legalább 12 hírben, hogy „a forrás nem közli" a lépéseket / az árat. Most a hírfolyam teljes szövege
  // vagy a letöltött forrásoldal jön (core/iro-forras.js; a main() adja át `forras`-ként): vázlatonként
  // ≤12000, összevonva együtt ≤20000 karakter. Ha hiányzik, a régi kivonat marad.
  const tenybazis = (d, i) => forras?.reszek?.[i]?.text ?? String(vazlatKivonat(d) || '').slice(0, 1500);
  const forrasNev = csalas ? 'Official consumer-safety warning (FBI IC3 or Google Safety & Security)' : "Official announcement (the company's own source)";
  const jelzesek = lista.map((d, i) => `
[${i + 1}] ${forrasNev} — title:
"${d.title}"
What it says (your FACT BASE — use these facts, in your own words, never copy sentences):
${tenybazis(d, i)}${forras?.reszek?.[i]?.vagva ? '\n[THE OFFICIAL TEXT CONTINUES, BUT YOU CANNOT SEE THE REST. Never write that the announcement does not say, list or explain something.]' : ''}`).join('\n');
  // A weboldalból kinyert szövegben menü, süti-sáv és MÁS bejegyzésekre mutató ajánló is lehet.
  const lapSzoveg = (forras?.reszek || []).some(r => r.via !== 'kivonat')
    ? `\nThe fact base below is the text of the official post or page itself. It may also contain site menus, cookie notices, author bios or links to OTHER posts — ignore those and write only about this announcement.\n`
    : '';

  const kozos = lista.length > 1 ? `
⚠️ THESE ${lista.length} OFFICIAL ANNOUNCEMENTS ARE ABOUT ONE SHARED SUBJECT: "${theme}".
Write ONE article about that shared subject — a single arc with one lesson.
Do NOT write a section per announcement, and do NOT list them as separate news items.
Use only facts from these announcements, in your own words, as one practical piece
for everyday people.
` : '';

  const topicSignal = `
Topic area: ${fo._meta.relevance?.category || 'AI'}
${kozos}${lapSzoveg}${haszonBlokk(haszon)}${jelzesek}
`;

  const lessons = await loadLessons();   // szemantikus memória (async)
  const skills = loadSkills();
  const userPrompt = `Write a complete article based on the official announcement below.

WHAT TO DO:
- Take the FACTS from the announcement below — every specific fact must come from it.
- Write it in your OWN words as a practical, helpful piece for everyday people (a how-to, explainer, or tips article).
- Attribute the company's claims about itself ("Google says…"). Never copy sentences or 8+ word stretches from the source.
- Do NOT name any news outlet; no "Source:" line, no external links.

REMEMBER:
- US English
- Teaching + friendly + explanatory tone; explain every technical term
- "## What this means for you" heading is mandatory; its content follows only from this story (no stock reader types)
- Markdown output with YAML frontmatter (as in the system prompt)
- 250-700 words, no padding — BUT if you promise instructions (a "How to…" / "Set up…" style piece), rule 4b applies instead: ${HOWTO_RANGE} words with 4-7 real,
  numbered steps. Promise only what you deliver.

OFFICIAL SOURCE (your fact base):
${topicSignal}

BRAND CONTEXT (must follow):
${brandContext}${lessons}${skills}
${csalas ? csalas.utasitas : ''}
Now write the original article. Output the markdown only — no extra commentary, no source line.`;

  // 1. próba
  let response = await ask(userPrompt, {
    agentName: AGENT_NAME,
    systemPrompt: WRITER_SYSTEM_PROMPT,
    maxTokens: WRITER_MAX_TOKENS
  });

  // SELF-CHECK: kötelező szekciók megléte. Ha hiányzik -> 1 retry nyomatékkal.
  if (response && !hasRequiredSections(response.text)) {
    console.log('   ↻ Hiányzik a kötelező szekció — újrapróbálom nyomatékkal...');
    const retryPrompt = userPrompt + `

⚠️ CRITICAL: Your article MUST contain a section with the EXACT heading "## What this means for you" (a markdown H2). It is mandatory. Also start with a YAML frontmatter block (---). Write the full article again, complete.`;
    const retry = await ask(retryPrompt, {
      agentName: AGENT_NAME,
      systemPrompt: WRITER_SYSTEM_PROMPT,
      maxTokens: WRITER_MAX_TOKENS
    });
    // A retry-t csak akkor fogadjuk el, ha tényleg jobb (megvan a szekció)
    if (retry && hasRequiredSections(retry.text)) {
      retry.costUsd += response.costUsd; // a két hívás költsége együtt
      response = retry;
    }
  }

  // 🛡️ CSALÁS-SABLON (2026-11-24): az 5 fejezet + a példablokk szerkezete + a kép-őr (example.com, 555-01xx, márkanév).
  if (response && csalas) {
    const hibak = csalas.hibak(response.text);
    if (hibak.length) {
      console.log(`   ↻ Csalás-sablon hiba (${hibak.join('; ')}) — újrapróbálom nyomatékkal...`);
      const retry = await ask(userPrompt + `

⚠️ CRITICAL: your article does not follow the SCAM ALERT TEMPLATE. Problems: ${csalasHibaAngolul(hibak).join('; ')}.
Fix every one of them and write the full article again, complete.`, {
        agentName: AGENT_NAME,
        systemPrompt: WRITER_SYSTEM_PROMPT,
        maxTokens: WRITER_MAX_TOKENS
      });
      const ujHibak = retry ? csalas.hibak(retry.text) : hibak;
      if (retry) { retry.costUsd += response.costUsd; response = retry; }
      if (ujHibak.length) response.__csalasHibak = ujHibak;
    }
  }

  return response; // null vagy { text, provider, model, costUsd[, __csalasHibak] }
}

// Kötelező szekciók ellenőrzése (a brand szabály szerint)
function hasRequiredSections(markdown) {
  if (!markdown) return false;
  const hasImpact = /what this means for you/i.test(markdown);
  const hasFrontmatter = markdown.trimStart().startsWith('---');
  return hasImpact && hasFrontmatter;
}

// ===================================================================
// ISMÉTLÉS-ŐR — írtunk-e már erről?
// ===================================================================
//
// A logika a core/repeat-guard.js-ben és a core/topic-dedup.js-ben él
// (ott tesztelhető); itt csak a lemezolvasás és a döntés összekötése.
//
// ⚠️ HÁROM KIZÁRÁS FUT A HASONLÓSÁG ELŐTT, mind a saját metaadatunkból:
// heti összefoglaló · eltérő eszköz · szándékos hír+útmutató páros.
// A hír-író `pairing: false`-szal hív — a hír ELŐBB születik, mint a hozzá
// írt útmutató, tehát visszafelé mutató párosítás itt nem jelent semmit
// (mérve: 9/9 vs 8/9 elkapva, ugyanannyi hamis riasztással).
//
// ⚠️ A KÜSZÖB 0.92, MÉRT ÉRTÉK 42 kézzel osztályozott páron: 12/12 valódi
// ismétlés elkapva, 2 hamis riasztás. Ne írd át mérés nélkül.

/** A megírt cikk címe a markdown első `# ` sorából (a frontmatter után). */
function megirtCim(markdown) {
  const m = String(markdown || '').match(/^#\s+(.+)$/m);
  return m ? m[1].trim() : '';
}

/**
 * @returns {Promise<{cim,mar,pont}|null>} a lelet, vagy null, ha nem ismétlés
 *
 * BÁRMILYEN hiba → null, vagyis a MAI viselkedés (a cikk megjelenik).
 * Az őr soha nem állíthatja meg a gyártást azzal, hogy ő maga elhasal.
 */
async function ismetlesE(markdown, drafts, theme) {
  try {
    const cim = megirtCim(markdown);
    if (!cim) return null;

    const { kizart, REPEAT_COSINE } = await import('../../core/repeat-guard.js');
    const { isNearDuplicateTitle } = await import('../../core/topic-dedup.js');
    const { guideMeta } = await import('../../core/frontmatter.js');

    // A JELÖLT metaadatai: az összevonás miatt több draftból is jöhet.
    const fo = (Array.isArray(drafts) ? drafts : [drafts])[0] || {};
    const jelolt = { cim, slug: '', file: '', type: 'news', tool: fo?._meta?.tool || '', source_news: '' };

    // A REFERENCIA A TELJES CIKKÁLLOMÁNY — hír ÉS útmutató. Eddig az
    // útmutató-őr csak MÁS ÚTMUTATÓKHOZ hasonlított, a hírhez semmi.
    const DIR = join(PROJECT_ROOT, 'content', 'articles');
    if (!existsSync(DIR)) return null;
    const jeloltek = [];
    for (const f of readdirSync(DIR)) {
      if (!f.startsWith('ARTICLE_') || !f.endsWith('.json')) continue;
      let j; try { j = JSON.parse(readFileSync(join(DIR, f), 'utf-8')); } catch { continue; }
      const c = (guideMeta(j).title || '').trim();
      if (!c) continue;
      const meta = j._meta || {};
      const masik = { cim: c, slug: meta.slug || '', file: f, tool: meta.tool || '',
        type: meta.type === 'guide' ? 'guide' : 'news', source_news: meta.source_news || '' };
      if (kizart(jelolt, masik, { pairing: false })) continue;
      jeloltek.push(masik);
    }
    for (const c of (await import('../../core/torolt-cimek.js')).toroltCimek()) jeloltek.push({ cim: c });   // 🧹 12-28: törölt cikket nem írunk újra
    if (!jeloltek.length) return null;

    // 🎯 UGYANAZ A TÁRGY (12-28, core/hir-ismetles.js): AI nélkül, akkor is fog, ha a beágyazás kiesik. Csak hírhez mérünk —
    // az útmutató a hír természetes párja.
    const { azonosTargy } = await import('../../core/hir-ismetles.js');
    const targy = azonosTargy(cim, jeloltek.filter(x => x.type !== 'guide').map(x => x.cim));
    if (targy) return { cim, mar: targy.title, pont: targy.score, by: targy.by, theme: theme || null };

    const r = await isNearDuplicateTitle(cim, jeloltek.map(x => x.cim), { cosineThreshold: REPEAT_COSINE });
    if (!r.duplicate || !r.closest) return null;
    return { cim, mar: r.closest.title, pont: r.closest.score, by: r.closest.by, theme: theme || null };
  } catch {
    return null;
  }
}

// ===================================================================
// CIKK MENTÉSE
// ===================================================================

// TREND-JELÖLÉS (2026-10-14): ha a forrás-cím a mai trendlistához illik, a cikk megjelölve
// megy tovább — a mérés (node core/trend-kutato.js --meres) ebből dolgozik.
function trendJeloles(lista) {
  try {
    const T = aktivTrendek();
    const k = T && trendTalalat(lista.map(d => d.title || '').join(' · '), T, { szigoru: true });   // címke: csak teljes egyezés (10-20)
    return k ? { kifejezes: k, datum: T.datum } : null;
  } catch { return null; }
}

function saveWrittenArticle(originalDraftFilename, drafts, articleResponse, theme = null, forras = null, extraMeta = {}) {
  const lista = Array.isArray(drafts) ? drafts : [drafts];
  // 🔎 FORRÁS-MEZŐK (2026-11-01, core/iro-forras.js cikkForrasMeta): a régi mezők + kis metaadat. A forrásSZÖVEG
  // NEM kerül a cikkbe (a content/ a nyilvános gitben van) — a git-en kívüli gyorsítótárba írjuk
  // (core/forras-cache.js, agents/iro/cache/forras/); a bíró és az átdolgozás a `source_text_key`-jel keresi meg.
  const forrasMeta = cikkForrasMeta(lista, forras);
  if (forras?.osszes && !forrasCacheIr(forrasMeta.source_text_key, forras.osszes)) {
    console.log('   ⚠️ A forrásszöveget nem sikerült a gyorsítótárba írni — a bíró a rövid kivonatot kapja');
  }
  // 🔒 2026-11-03 (JOGTISZTA FORRÁSOK): a rövid kivonat is a PRIVÁT TÁRBA (a cikkben csak source_snippet_len).
  const kivonatSzoveg = cikkKivonatSzoveg(lista);
  if (kivonatSzoveg && !cikkKivonatIr(forrasMeta, kivonatSzoveg)) {
    console.log('   ⚠️ A kivonatot nem sikerült a forrás-tárba írni — egy későbbi bíró / Főnök-asztal nem kapja meg');
  }
  const fo = lista[0];
  // Az új fájlnév: WRITER_ + eredeti név (hogy összetartozzanak)
  const newFilename = 'WRITER_' + originalDraftFilename;
  const newPath = join(DRAFTS_DIR, newFilename);

  const writerOutput = {
    _meta: {
      written_at: new Date().toISOString(),
      writer_provider: articleResponse.provider,
      writer_model: articleResponse.model,
      writer_cost_usd: articleResponse.costUsd,
      original_draft: originalDraftFilename,
      source_id: fo._meta.source_id,
      source_name: fo._meta.source_name,
      // source_link (levágva) · source_links · source_snippet (A HIVATALOS KIVONAT, 2026-09-27 — változatlan:
      // eddig csak a cím és a link maradt meg, így a bíró a saját elavult tudásából döntött, a rövidhír-mentő
      // pedig az ELBUKOTT piszkozatból „vonta ki a tényeket") · source_text_via / _len / _key (11-01).
      ...forrasMeta,
      ...extraMeta,
      merged_from: lista.length,
      merged_theme: theme || null,
      trend: trendJeloles(lista),
      // 📰 11-09 (core/hir-elsobbseg.js): termékhír-e, és extra helyen született-e (a rendes 4-es keretbe nem számít)
      // 11-10: bármely cég új funkciója/modellje/fejlesztése (termekSzint 1 = más cég, 2 = LLM-cég)
      // 🛡️ 11-24: a csalás-hír (pl. a google-safety forrásból) nem termékhír, akkor sem, ha a címe annak látszik
      termek_hir: !extraMeta.csalas && lista.some(d => termekSzint(d._meta?.source_id, d.title) > 0),
      ...(fo.__termekExtra ? { termek_extra: true } : {}),
      status: 'awaiting-review' // → Ellenőrző agent veszi fel
    },
    article_markdown: normalizeArticleMarkdown(articleResponse.text),
    original_title: fo.title
  };

  writeFileSync(newPath, JSON.stringify(writerOutput, null, 2), 'utf-8');

  // FONTOS: a megírt scraper-draftokat TÖRÖLJÜK — MINDET, amiből a cikk készült.
  // Enélkül újra megíródnának minden futáskor (ez ragasztotta be a hírt a
  // legrégebbi 25 cikkre). Így a sor halad, és minden draft pontosan EGYSZER
  // lesz cikké — összevonásnál is.
  for (const d of lista) {
    try { unlinkSync(join(DRAFTS_DIR, d.__filename)); } catch { /* már nincs ott */ }
  }

  return newFilename;
}

// 🔎 A FORRÁSSZÖVEG NEM MEGY VISSZA A VÁZLATBA (2026-11-01): a content/drafts a NYILVÁNOS gitben van (más kiadók
// teljes szövege = szerzői jogi kockázat). Ha az írás elbukik, a következő futás újra letölti — ez $0.
const FORRAS_CIMKE = {
  hirfolyam: 'a hírfolyam teljes szövege',
  html: 'a forrásoldal',
  rss: 'a blog hírcsatornája (Blogger-tartalék)',
  kivonat: 'csak a rövid kivonat'
};

// ===================================================================
// LOG MENTÉS
// ===================================================================

function saveRunLog(stats) {
  if (!existsSync(LOGS_DIR)) mkdirSync(LOGS_DIR, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logfile = join(LOGS_DIR, `writer_${timestamp}.json`);
  writeFileSync(logfile, JSON.stringify(stats, null, 2), 'utf-8');
}

// ===================================================================
// REWORK MÓD — az Ellenőrző VISSZAADTA a cikket javításra
// ===================================================================
// Az Ellenőrző a content/rejected/ mappába teszi a megbukott cikkeket
// (REJECTED_ prefix), a konkrét hibákkal a _meta-ban. Itt az Író
// elővesz minden olyat, amit még érdemes megpróbálni javítani
// (can_retry !== false ÉS rework_attempts < MAX), kijavítja a kapott
// HIBÁK alapján, és visszateszi WRITER_ néven az Ellenőrzőhöz.
// ===================================================================

function listRejectedForRework() {
  if (!existsSync(REJECTED_DIR)) return [];
  return readdirSync(REJECTED_DIR)
    .filter(f => f.startsWith('REJECTED_') && f.endsWith('.json'))
    .filter(f => {
      try {
        const data = JSON.parse(readFileSync(join(REJECTED_DIR, f), 'utf-8'));
        const attempts = data._meta?.rework_attempts || 0;
        // LEJÁRAT (2026-07-04): 3 napnál öregebb bukott HÍRT nem írunk újra —
        // mire átmenne, már senkit sem érdekel. (A napi hír-keret miatt a rework
        // gyakran kimaradt, és a régi bukások örökre felhalmozódtak.)
        const age = Date.now() - new Date(data._meta?.rejected_at || data._meta?.written_at || 0).getTime();
        if (age > 72 * 3600e3) return false;
        // Az útmutatókat (type=guide) az Író NEM dolgozza át (cikké írná) — kihagyjuk
        return data._meta?.type !== 'guide' && data._meta?.can_retry !== false && attempts < MAX_REWORK_ATTEMPTS;
      } catch { return false; }
    })
    .sort();
}

// A konkrét, kijavítandó hibák összeszedése (auto + AI ellenőrzés)
function collectFeedback(meta) {
  const points = [];
  if (meta?.ceo_hint) points.push(meta.ceo_hint);   // a Főnök utasítása ELÖL (2026-07-13, Főnök-asztal)
  if (meta?.auto_check?.issues?.length) points.push(...meta.auto_check.issues);
  if (meta?.ai_review?.issues?.length) points.push(...meta.ai_review.issues);
  if (meta?.ai_review?.verdict) points.push(`Reviewer verdict: ${meta.ai_review.verdict}`);
  if (meta?.reason && points.length === 0) points.push(meta.reason);
  return [...new Set(points)];
}

async function reworkArticle(rejectedData, brandContext) {
  const feedback = collectFeedback(rejectedData._meta);
  const original = rejectedData.article_markdown || '';
  const lessons = await loadLessons();   // szemantikus memória (async)
  const skills = loadSkills();
  // 🔎 A FORRÁS AZ ÁTDOLGOZÁSHOZ IS (2026-11-01): a „Facts only from the official source" szabály mellé
  // eddig magát a forrást nem kapta meg, így a bírált tényt nem tudta a forráshoz mérni. Ugyanaz a szöveg,
  // amit az író és a bíró látott — a git-en kívüli gyorsítótárból (core/forras-cache.js); ha ott nincs
  // (régi cikk / másik futás), a rövid kivonat.
  // 📰 A heti összefoglaló forrása a belinkelt saját cikkek teljes szövege (12-20: forrás nélkül a „GPT-Live-1.2”-t
  // a modell rossz névre cserélte) — a saját cikkeknél a „ne másold a mondatait” helyett a tények egyezése a lényeg.
  const heti = hetiForras(rejectedData);
  const forras = heti ? '' : String(cikkForrasSzovege(rejectedData._meta) || cikkKivonat(rejectedData._meta) || '').trim().slice(0, ELLENOR_FORRAS_MAX);
  const forrasBlokk = heti
    ? `\nFACT BASE — the articles from our own site that this roundup summarizes (already fact-checked; use their exact product names, versions and figures, and never replace a name with one that is not here; if the reviewer calls something invented but it appears below, KEEP it):\n${heti.sourceText}\n`
    : forras
    ? `\nOFFICIAL SOURCE (your fact base — keep what it supports, fix or remove what it does not; never copy its sentences):\n${forras}\n`
    : '';

  const userPrompt = `One of your earlier articles was sent BACK by the Reviewer. Your job now is to FIX it — keep what works, repair the specific problems, and return the full corrected article.

THE REVIEWER'S SPECIFIC PROBLEMS (you MUST address every one):
${feedback.map((f, i) => `${i + 1}. ${f}`).join('\n')}

RULES (still apply):
- Facts only from the official source; your own words; the company's self-claims attributed ("X says…"); no news outlet, no "Source:" line, no external links.
- No comparisons between companies or products — not "better", not "worse", not "the best".
- US English; teaching + friendly tone; explain every technical term.
- Stay on the SAME news as the original title: "${String(rejectedData.original_title || '').slice(0, 160)}". Never turn it into a general overview of the product ("What X actually does") — we already have those. If a claim is disputed, keep only what the official source says about this news and make the article shorter.
- Mandatory "## What this means for you" heading; 1-3 points that follow only from this story, no stock reader types, no wrap-up that repeats the article.
- Markdown output with YAML frontmatter (title, subtitle, category, audience, read_time_minutes, tags).
- 250-700 words, no padding — UNLESS the article promises instructions ("How to…", "Try X", "Set up…"). Then it MUST deliver them: ${HOWTO_RANGE} words with 4-7
  separate numbered steps ("## Step 1 — …"), each up to 140 words, saying what to
  tap and WHERE, what the reader will SEE, a copy-ready 💬 example where it
  applies, and a "You'll know it worked when…" check only where the result is not obvious;
  plus a "Common mistakes" section with task-specific entries (mistake AND fix). If you cannot write real, verifiable
  steps, do not promise them — retitle it honestly as an explainer.
${forrasBlokk}${hetiCikkE(rejectedData) ? hetiAtdolgozasSzabaly(rejectedData.original_title) : ''}
THE ARTICLE TO FIX (rewrite it fully, corrected):
${original}

BRAND CONTEXT (must follow):
${brandContext}${lessons}${skills}

Now output ONLY the corrected article markdown — no commentary, no notes about what you changed.`;

  // FŐNÖKI KÖRÖS újraírás → ERŐS modell (config.agents.rework, MiniMax M3) —
  // a gyenge modell 2x2 körben is figyelmen kívül hagyta a főnöki utasítást
  // (Roosevelt-eset, 2026-07-15). Sima rework: marad a free-first iro-út.
  const reworkAgent = rejectedData._meta?.ceo_hint ? 'rework' : AGENT_NAME;
  let response = await ask(userPrompt, {
    agentName: reworkAgent,
    systemPrompt: WRITER_SYSTEM_PROMPT,
    maxTokens: WRITER_MAX_TOKENS
  });

  // Self-check: kötelező szekciók — ha hiányzik, egy nyomatékos retry
  if (response && !hasRequiredSections(response.text)) {
    const retry = await ask(userPrompt + `

⚠️ CRITICAL: The corrected article MUST contain a "## What this means for you" H2 section and start with a YAML frontmatter (---). Output the full corrected article again.`, {
      agentName: reworkAgent,
      systemPrompt: WRITER_SYSTEM_PROMPT,
      maxTokens: WRITER_MAX_TOKENS
    });
    if (retry && hasRequiredSections(retry.text)) {
      retry.costUsd += response.costUsd;
      response = retry;
    }
  }
  return response;
}

// Ez NEM a cikk hibája volt, hanem maga az ELLENŐRZŐ akadt meg
// (pl. JSON-parse hiba az AI válaszában)? Akkor a jó cikket NEM írjuk át,
// csak visszatesszük újraellenőrzésre.
function isReviewerSideFailure(meta) {
  // CSAK az ELUTASÍTÓ jelzés számít (2026-08-16, kódellenőrzés). Korábban
  // bármelyik auto-jelzés hamisra billentette ezt — és amikor bejöttek a
  // TANÁCSADÓ jelzések (túl hosszú, egyforma kezdés), a bíró JSON-hibája után
  // az INGYENES visszasorolás helyett FIZETŐS újraírás indult. A lista a
  // core/auto-check-codes.js-ben él, egy helyen, az Ellenőrzővel közösen.
  const autoOk = !blockingIssues(meta?.auto_check?.issues).length;
  const reviewerGlitch = /could not parse|parse error|(?:invalid|malformed|not valid|broken|unparseable) json|json[- ]?(?:parse|error|hiba)/i.test(
    [meta?.reason, meta?.ai_review?.verdict, ...(meta?.ai_review?.issues || [])].join(' ')
  );
  return autoOk && reviewerGlitch;
}

// Visszatesszük WRITER_ néven az Ellenőrzőhöz, növeljük a számlálót,
// a REJECTED_ fájlt töröljük. `text` = vagy az átdolgozott, vagy a változatlan cikk.
function saveBackToReview(rejectedFilename, rejectedData, { text, provider, model, costUsd, requeued }) {
  const writerFilename = rejectedFilename.replace(/^REJECTED_/, 'WRITER_');
  const newPath = join(DRAFTS_DIR, writerFilename);
  const prevAttempts = rejectedData._meta?.rework_attempts || 0;

  const writerOutput = {
    _meta: {
      ...rejectedData._meta,
      written_at: new Date().toISOString(),
      writer_provider: provider,
      writer_model: model,
      writer_cost_usd: costUsd,
      // 2026-07-22 audit: ha a BÍRÁLÓ hibázott (nem a cikk), a cikket változatlanul
      // küldjük vissza — ilyenkor NEM fogyaszthatja a 2 újraírási próbát. A guide
      // agent már így csinálta (agent.js:741), az író viszont mindig növelte, így
      // két bíráló-hiba után a cikk "kimerültként" a főnök asztalára esett úgy, hogy
      // a tartalmát egyszer sem bírálták el érdemben.
      rework_attempts: requeued ? prevAttempts : prevAttempts + 1,
      reworked_from: rejectedFilename,
      requeued_unchanged: !!requeued, // true = nem írtuk át, csak újraellenőrzésre küldtük
      status: 'awaiting-review'
    },
    article_markdown: normalizeArticleMarkdown(text),
    original_title: rejectedData.original_title
  };

  if (!existsSync(DRAFTS_DIR)) mkdirSync(DRAFTS_DIR, { recursive: true });
  writeFileSync(newPath, JSON.stringify(writerOutput, null, 2), 'utf-8');
  unlinkSync(join(REJECTED_DIR, rejectedFilename));
  return writerFilename;
}

async function runReworkMode(brandContext) {
  // Futásonkénti sapka (2026-07-13): ha a Főnök-asztal egyszerre sok régi
  // ügyet indít újra, adagolva dolgozzuk fel — ne árassza el az oldalt és a keretet.
  const MAX_REWORK_PER_RUN = 6;
  const allRejected = listRejectedForRework();
  const rejected = allRejected.slice(0, MAX_REWORK_PER_RUN);
  console.log('🔁 REWORK MÓD — visszaadott cikkek javítása');
  if (rejected.length === 0) {
    console.log('   💤 Nincs javítható elutasított cikk (vagy elérték a max próbát).');
    return;
  }
  console.log(`   📋 ${rejected.length} cikk vár átdolgozásra${allRejected.length > rejected.length ? ` (+${allRejected.length - rejected.length} a következő futásokra adagolva)` : ''}\n`);

  let fixed = 0, requeued = 0, gaveUp = 0, cost = 0;
  for (const filename of rejected) {
    const data = JSON.parse(readFileSync(join(REJECTED_DIR, filename), 'utf-8'));
    const attempt = (data._meta?.rework_attempts || 0) + 1;

    // 🛟 TÉVES „KITALÁLT NÉV” KIFOGÁS AZ ELMENTETT BÍRÁLATBAN (2026-11-06): az átdolgozó SOHA ne kapja meg
    // (különben kiveszi a valódi nevet — Gemini Omni 1.2 Flash, 11-06). Ha csak ez volt az ok → változatlan újrabírálat.
    const nevSzuro = atdolgozoMeta(data._meta, {
      originalTitle: data.original_title || '',
      sourceText: String(cikkForrasSzovege(data._meta) || cikkKivonat(data._meta) || '')
    });
    if (nevSzuro.kivett.length) {
      data._meta = nevSzuro.meta;
      console.log(`🛟 Téves „kitalált név” kifogás kivéve az átdolgozás elől (${nevSzuro.nevek.join(', ') || 'név'}): ${filename.slice(0, 50)}...`);
    }

    // ESET A: az Ellenőrző glitch-elt (nem a cikk a hibás) → változatlanul újra
    // (ide tartozik az is, ha a bírálat EGYETLEN oka egy téves „kitalált név” kifogás volt)
    if (isReviewerSideFailure(data._meta) || (nevSzuro.csakTevesNev && !blockingIssues(data._meta?.auto_check?.issues).length)) {
      console.log(`↩️  Újra-sorba (ellenőrző-hiba, nem a cikké) [${attempt}/${MAX_REWORK_ATTEMPTS}]: ${filename.slice(0, 50)}...`);
      const writerName = saveBackToReview(filename, data, {
        text: data.article_markdown,
        provider: data._meta?.writer_provider,
        model: data._meta?.writer_model,
        costUsd: 0,
        requeued: true
      });
      console.log(`   ✅ Változatlanul visszaküldve → ${writerName} (0 költség)\n`);
      requeued++;
      continue;
    }

    // ESET B: valódi tartalmi/jogi hiba → az Író átdolgozza
    console.log(`🔧 Átdolgozás (${attempt}/${MAX_REWORK_ATTEMPTS}): ${filename.slice(0, 55)}...`);
    collectFeedback(data._meta).slice(0, 3).forEach(f => console.log(`      • javítandó: ${String(f).slice(0, 70)}`));

    const response = await reworkArticle(data, brandContext);
    if (!response) {
      console.log('   ❌ Nem sikerült (AI router null) — marad elutasítva\n');
      gaveUp++;
      continue;
    }
    // 📰 HETI ÖSSZEFOGLALÓ (2026-11-15): a pontos cím + H1 visszaáll (a slug this-week-in-ai-… marad → hírlevél és
    // híradó megtalálja); ha a számozott hírek elvesztek, NEM küldjük vissza bírálatra — marad elutasítva.
    if (hetiCikkE(data)) {
      const h = hetiAtdolgozasJavit(response.text, data.original_title);
      if (!h.ok) {
        console.log(`   ⛔ Heti összefoglaló: az átdolgozás elvesztette a heti formát (${h.ok_ok}) — marad elutasítva\n`);
        cost += response.costUsd || 0;
        gaveUp++;
        continue;
      }
      response.text = h.text;
    } else {
      // 🔁 AZ ÁTDOLGOZOTT HÍR IS ÁTMEGY AZ ISMÉTLÉS-ŐRÖN (12-28): a két „Gemini in Google Meet” cikk így jutott ki — az
      // átdolgozás konkrét hírből általános bemutatót írt, és azt már senki nem mérte a kint lévőkhöz.
      const ism = await ismetlesE(response.text, [data], null);
      if (ism) {
        console.log(`   🔁 ISMÉTLÉS az átdolgozás után — nem küldöm tovább: "${ism.cim.slice(0, 60)}" (már megvan: "${ism.mar.slice(0, 60)}")\n`);
        try {
          const { logDedup, dedupBejegyzes } = await import('../../core/topic-dedup.js');
          logDedup(dedupBejegyzes('hir-atdolgozas', ism.cim, { closest: { title: ism.mar, score: ism.pont, by: ism.by } }));
        } catch { /* a napló nem kritikus */ }
        try { unlinkSync(join(REJECTED_DIR, filename)); } catch { /* már nincs ott */ }
        cost += response.costUsd || 0;
        gaveUp++;
        continue;
      }
    }
    const writerName = saveBackToReview(filename, data, {
      text: response.text, provider: response.provider, model: response.model, costUsd: response.costUsd
    });
    cost += response.costUsd || 0;
    fixed++;
    console.log(`   ✅ Javítva → ${writerName} (újraellenőrzésre vár)\n`);

    // KOMMUNIKÁCIÓ: az Író visszaszól az Ellenőrzőnek, mit javított
    const fb = collectFeedback(data._meta);
    message('iro', 'ellenorzo', 'fix', `Átdolgoztam: "${data.original_title || filename}" — javítva: ${fb.slice(0, 2).join('; ') || 'a jelzett hibák'}; újraküldöm.`, { ref: writerName.replace(/^(REJECTED_|WRITER_|ARTICLE_)/, '') });
  }

  console.log('─'.repeat(60));
  console.log(`📊 REWORK: ${fixed} átdolgozva, ${requeued} újra-sorba (ingyen), ${gaveUp} sikertelen | költség $${cost.toFixed(4)}`);
  if (fixed + requeued > 0) console.log(`✨ ${fixed + requeued} cikk visszakerült az Ellenőrzőhöz (WRITER_*)`);
}

// ===================================================================
// FŐ FUTTATÁS
// ===================================================================

async function main() {
  const args = parseArgs();

  console.log('✍️  ÍRÓ AGENT INDUL');
  console.log('─'.repeat(60));

  // 1. Brand kontextus betöltés
  const brandContext = loadBrandContext();
  console.log(`📚 Brand kontextus betöltve (${brandContext.length} karakter)`);

  // REWORK MÓD: az Ellenőrző visszaadott cikkeket javítjuk (nem új írás)
  if (args.rework) {
    await runReworkMode(brandContext);
    return;
  }

  // 2. Feldolgozatlan draft-ok keresése
  const drafts = listUnprocessedDrafts(args.file);

  if (drafts.length === 0) {
    console.log('💤 Nincs feldolgozatlan draft a content/drafts/ mappában.');
    console.log('   (Futtasd először a Scraper-t: node agents/rss-scraper/agent.js)');
    return;
  }

  // 3. Statisztika (FELJEBB KERÜLT: a forrás-zár már ír bele)
  const stats = {
    started_at: new Date().toISOString(),
    drafts_total: 0,
    articles_written: 0,
    articles_failed: 0,
    skipped_duplicate: 0,
    clusters_found: 0,
    merged_total: 0,
    // ISMÉTLÉS-ŐR (2026-08-25). A mezők MINDIG itt vannak, akkor is, ha 0 —
    // különben a napi riport nem tudná megkülönböztetni a „nem volt ismétlés"
    // esetet attól, hogy az őr EL SEM INDULT. Ugyanaz a lecke, mint a magyar
    // helyesírás-őrnél: a néma siker és a néma vakság egyformán néz ki.
    skipped_repeat: 0,
    repeats: [],
    // ✍️ HÍR-HASZON (2026-12-28, core/iro-minoseg.js): amiből az olvasó semmit nem tud használni, abból nem lesz cikk.
    skipped_no_source: 0,
    skipped_useless: 0,
    useless: [],
    // 🔎 FORRÁSSZÖVEG (2026-11-01): honnan jött a ténybázis, vázlatonként. MINDIG itt van (0 is), hogy a
    // „nem volt letöltés" és a „el sem indult" ne nézzen ki ugyanúgy.
    source_via: { hirfolyam: 0, html: 0, rss: 0, kivonat: 0 },
    source_fail: [],
    total_cost_usd: 0,
    by_article: []
  };

  // FORRÁS-ZÁR: amiről már van cikkünk, azt nem írjuk meg újra — sem más
  // szemszögből. (2026-08-18: öt sztoriról volt két-két cikkünk.) A szűrés a
  // ciklus ELŐTT fut, hogy a már megírt hír AI-hívásig se jusson el, és hogy a
  // Task 7 összevonása már a megtisztított listát lássa.
  const sourceKeys = loadPublishedSourceKeys();
  const elo = [];
  for (const f of drafts) {
    let d;
    try { d = JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8')); } catch { continue; }
    if (isAlreadyWritten(d, sourceKeys)) {
      console.log(`   ⏭️  Már írtunk erről a hírről — eldobom: ${f.slice(0, 50)}`);
      stats.skipped_duplicate++;
      try { unlinkSync(join(DRAFTS_DIR, f)); } catch { /* már nincs ott */ }
      continue;
    }
    elo.push(f);
  }

  // 🛡️ CSALÁS-VÁZLAT KÜLÖN (2026-11-24, core/csalas-figyelo.js): sosem kerül az összevonásba, a válogatásba vagy rendes
  // helyre — a rendes hírek után, a CEO által adott --csalas-extra helyen íródik (lent). --csalas-extra 0-nál érintetlenül vár.
  const szet = csalasSzetvalaszt(elo, f => {
    const d = JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8'));
    return { csalas: !!d._meta?.csalas, ido: d.pub_date };
  });
  const csalasVazlatok = szet.csalas;
  elo.splice(0, elo.length, ...szet.rendes);
  stats.csalas_irt = 0;
  stats.csalas_hiba = [];
  if (csalasVazlatok.length) console.log(`🛡️ ${csalasVazlatok.length} csalás-vázlat vár · ma ${args.csalasExtra} csalás-hely`);

  // 📰 HÍR-ELSŐBBSÉG (2026-11-09, user: „amiket nem olvasnak, azokat háttérbe szorítani!”): termékhír előre,
  // utána a forrás 30 napos olvasottsága szerint — a keveset olvasott forrás hátra kerül (core/hir-elsobbseg.js).
  const draftInfo = (() => {
    const cache = new Map();
    return f => {
      if (!cache.has(f)) {
        try { const d = JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8')); cache.set(f, { forras: d._meta?.source_id, cim: d.title }); }
        catch { cache.set(f, {}); }
      }
      return cache.get(f);
    };
  })();
  const elsobbseg = hirElsobbsegAdat();
  const rendezett = elsobbsegiSorrend(elo, draftInfo, elsobbseg.olv);
  elo.splice(0, elo.length, ...rendezett);

  // A --limit CIKKET jelent, nem draftot (2026-08-18). A CEO amúgy is így érti:
  // agents/ceo/agent.js articles_remaining = 8 − a ma megírt hírek száma.
  // Ha draftot vágnánk, az összevonás CSÖKKENTENÉ a napi cikkszámot.
  // ⚠️ `--limit 0` = SEMMI (régen „limit VAGY az összes vázlat” volt → 0-nál korlát NÉLKÜL írt).
  const maxCikk = Number.isFinite(args.limit) ? Math.max(0, args.limit) : elo.length;

  // ÖSSZEVONÁS: melyik hírek szólnak ugyanarról? A döntés a core/cluster-runner.js-ben
  // él (ott tesztelhető); az író csak a lemezolvasást és az AI-hívót adja hozzá.
  // 🔌 A VÉSZKAPCSOLÓ VALÓDI: config.json → agents.cluster.enabled = false, és
  // egyetlen AI-hívás sem indul. (Az ai-router MAGÁTÓL nem nézi ezt a mezőt.)
  const { groups, costUsd: clusterCost } = await clusterDrafts({
    ids: elo,
    readDraft: f => JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8')),
    ask,
    enabled: clusterEnabled()
  });
  stats.total_cost_usd += clusterCost;
  stats.clusters_found = groups.length;
  if (groups.length) {
    console.log(`🔗 ${groups.length} téma-csoport: ` +
      groups.map(g => `"${g.theme}" (${g.ids.length})`).join(', '));
  }

  // 📰 Válogatás: maxCikk rendes hely + args.termekExtra hely CSAK termékhírnek; egy forrásból naponta 1 (termékhírből 2).
  const terv = valogat(tervRendez(planWriteOrder(elo, groups), elo), { n: maxCikk, extra: args.termekExtra || 0, info: draftInfo, maForrasDb: elsobbseg.maForrasDb });
  stats.drafts_total = terv.reduce((s, e) => s + e.ids.length, 0);
  stats.termek_hir = terv.filter(e => e.termek).length;
  stats.termek_extra = terv.filter(e => e.extra).length;
  console.log(`📋 ${drafts.length} draft · ${elo.length} zár után · ${terv.length} cikk készül (📰 termékhír: ${stats.termek_hir}, ebből extra helyen: ${stats.termek_extra})\n`);
  for (const e of terv) {
    const x = draftInfo(e.ids[0]);
    console.log(`   ${e.extra ? '➕' : e.termek ? '📰' : '▫️'} [${x.forras || '?'}] ${String(x.cim || e.ids[0]).slice(0, 80)}`);
  }

  // 🔎 A futás letöltési időkerete (core/iro-forras.js): lassú vagy lógó forrásoldal se húzza el az írót —
  // ha elfogy, a többi hír a hírfolyam szövegéből / a kivonatból készül.
  const letoltesIdo = { maradekMs: LETOLTES_KERET_MS };

  // 4. Cikkek írása egységenként (egy egység = egy cikk, 1..N hírből)
  for (const egyseg of terv) {
    const lista = [];
    for (const f of egyseg.ids) {
      try {
        const d = JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8'));
        d.__filename = f;                       // a törléshez kell
        lista.push(d);
      } catch { /* közben eltűnt */ }
    }
    if (!lista.length) continue;
    if (egyseg.extra) lista[0].__termekExtra = true;   // 📰 extra termékhír-hely → _meta.termek_extra

    console.log(lista.length > 1
      ? `🔗 ${lista.length} hír egy cikkbe: "${egyseg.theme}"`
      : `📰 Feldolgozás: ${egyseg.ids[0].slice(0, 60)}...`);

    // 🔎 FORRÁSSZÖVEG (2026-11-01, core/iro-forras.js): a hírfolyam teljes szövege, vagy a forrásoldal
    // letöltve (20 mp időkorlát, 1 újrapróba). Hiba esetén a régi kivonat marad — az írót nem állítja meg.
    const forras = await cikkForrasai(lista, { ido: letoltesIdo });
    forras.reszek.forEach((r, i) => {
      stats.source_via[r.via] = (stats.source_via[r.via] || 0) + 1;
      if (r.hiba) stats.source_fail.push({ draft: lista[i].__filename, link: tisztaUrl(lista[i].link) || lista[i].link || '', hiba: r.hiba });
      console.log(`   📄 Forrás${lista.length > 1 ? ` [${i + 1}]` : ''}: ${FORRAS_CIMKE[r.via] || r.via}, ${r.text.length} kar.${r.letoltve ? ' (most letöltve)' : ''}${r.hiba ? ` — ⚠️ ${r.hiba}, rövid forrással ír` : ''}`);
    });

    // 🕰️ RÉGI FORRÁSSZÖVEG (2026-12-31, core/hir-frissesseg.js): a dátum nélküli listaoldalról jött, de a saját szövege
    // szerint egy évnél régebbi bejegyzés nem hír. Összevont cikkből csak a régi rész esik ki.
    const regi = lista.map((d, i) => regiForrasSzoveg(forras.reszek[i]?.text));
    if (regi.some(Boolean)) {
      lista.forEach((d, i) => {
        if (!regi[i]) return;
        console.log(`   🕰️ RÉGI FORRÁS — nem hír: "${String(d.title || '').slice(0, 60)}"`);
        try { unlinkSync(join(DRAFTS_DIR, d.__filename)); } catch { /* már nincs ott */ }
      });
      stats.skipped_old_source = (stats.skipped_old_source || 0) + regi.filter(Boolean).length;
      const marad = lista.filter((d, i) => !regi[i]);
      forras.reszek = forras.reszek.filter((r, i) => !regi[i]);
      forras.osszes = forrasOsszefuz(forras.reszek.map(r => r.text));
      lista.splice(0, lista.length, ...marad);
      egyseg.theme = null;                    // a téma a kiesett hírről is szólt
      if (!lista.length) {
        stats.by_article.push({ draft: egyseg.ids[0], success: false, reason: 'old-source' });
        continue;
      }
    }

    // 🧯 NINCS ELÉG FORRÁS (2026-12-28) → nem írunk; a vázlat marad, a következő futás újra letölti (7 nap után kiesik).
    if (!elegForras(forras.osszes)) {
      stats.skipped_no_source++;
      stats.by_article.push({ draft: egyseg.ids[0], success: false, reason: 'no-source', source_chars: forras.osszes.length });
      console.log(`   🧯 NEM ÍRJUK MEG — a forrás szövege csak ${forras.osszes.length} karakter; kitalálni nem szabad. A vázlat vár.\n`);
      continue;
    }

    // ✍️ HÍR-HASZON (2026-12-28): írás ELŐTT, a teljes forrásszövegen. Hiba esetén a cikk megíródik (nyitva bukik).
    const haszon = await hirHaszon({ cim: egyseg.theme || lista[0].title, szoveg: forras.osszes, ask, agentName: AGENT_NAME });
    stats.total_cost_usd += haszon.koltseg;
    if (!haszon.ir) {
      stats.skipped_useless++;
      stats.useless.push({ cim: lista[0].title, ok: haszon.ok });
      stats.by_article.push({ draft: egyseg.ids[0], success: false, reason: 'useless', why: haszon.ok, cost_usd: haszon.koltseg });
      console.log(`   🗑️ NEM ÍRJUK MEG — az olvasó nem tud vele mit kezdeni: ${haszon.ok}\n`);
      for (const d of lista) {
        try { unlinkSync(join(DRAFTS_DIR, d.__filename)); } catch { /* már nincs ott */ }
      }
      continue;
    }

    const startTime = Date.now();
    const response = await writeArticle(lista, brandContext, egyseg.theme, forras, null, haszon.haszon);
    const elapsedMs = Date.now() - startTime;

    if (!response) {
      console.log(`   ❌ Sikertelen (AI router nem válaszolt)\n`);
      stats.articles_failed++;
      stats.by_article.push({
        draft: egyseg.ids[0],
        success: false,
        error: 'AI router returned null'
      });
      continue;
    }

    // ── ISMÉTLÉS-ŐR (2026-08-25) ────────────────────────────────────
    // „Írtunk-e már erről?" — a user vette észre, hogy ugyanaz a téma
    // többször megjelenik. Mérve: 797 cikkből 4-5% ismételt egy korábbit,
    // és a hír-íróban EGYÁLTALÁN nem volt ilyen ellenőrzés.
    //
    // ⚠️ MIÉRT AZ ÍRÁS UTÁN, ÉS NEM ELŐTTE. A draft nyers forrás-címe és a
    // mi átírt címünk KÉT KÜLÖNBÖZŐ dolog. Mérve a 12 ismert ismétlésen:
    //     nyers forrás-címmel:  3/12  (és 9-nél nincs is nyers cím)
    //     a MEGÍRT címmel    : 12/12
    // Az írás ára ilyenkor kárba vész (~$0,02), de a 4-5%-os arány mellett
    // ez napi ~$0,008 — a napi $1-os kerethez képest elhanyagolható.
    // A KÖLTSÉGET AKKOR IS ELKÖNYVELJÜK, ha eldobjuk a cikket: a tokent
    // kifizettük, elhallgatni annyi lenne, mint eltitkolni a költést.
    const ism = await ismetlesE(response.text, lista, egyseg.theme);
    if (ism) {
      stats.total_cost_usd += response.costUsd;
      stats.skipped_repeat = (stats.skipped_repeat || 0) + 1;
      (stats.repeats = stats.repeats || []).push(ism);
      console.log(`   🔁 ISMÉTLÉS — nem publikálom: "${ism.cim.slice(0, 52)}"`);
      console.log(`      már megvan: "${ism.mar.slice(0, 52)}"  (${ism.pont.toFixed(3)})`);
      for (const d of lista) {
        try { unlinkSync(join(DRAFTS_DIR, d.__filename)); } catch { /* már nincs ott */ }
      }
      stats.by_article.push({
        draft: egyseg.ids[0], success: false, reason: 'repeat',
        repeat_of: ism.mar, score: ism.pont, cost_usd: response.costUsd
      });
      continue;
    }

    // ✍️ EREDETISÉG (2026-11-01, core/iro-forras.js): a hosszabb forrás mellett nő a másolás kísértése — a
    // leghosszabb szó szerint átvett szakaszt MÉRJÜK. Csak naplósor és _meta-mező, NEM blokkol.
    const atfedes = leghosszabbKozosSzosor(response.text, forras.osszes);
    if (atfedes.szavak >= ATFEDES_FIGYELMEZTET) {
      console.log(`   ⚠️ SZÓ SZERINTI ÁTVÉTEL a forrásból: ${atfedes.szavak} szó egyben — „${atfedes.minta.slice(0, 140)}${atfedes.minta.length > 140 ? '…' : ''}" (csak figyelmeztetés, nem blokkol)`);
    }

    const writerFilename = saveWrittenArticle(egyseg.ids[0], lista, response, egyseg.theme, forras, { source_overlap_words: atfedes.szavak });
    stats.total_cost_usd += response.costUsd;
    stats.articles_written++;
    if (lista.length > 1) stats.merged_total++;

    // A cikk első sorának kinyerése (frontmatter után)
    const previewMatch = response.text.match(/^#\s+(.+)$/m);
    const previewTitle = previewMatch ? previewMatch[1] : '(no title found)';

    console.log(`   ✅ Cikk megírva: "${previewTitle.slice(0, 70)}..."`);
    console.log(`   💰 Költség: ${response.costUsd.toFixed(4)} | ⏱️  ${(elapsedMs / 1000).toFixed(1)}s`);
    console.log(`   💾 Mentve: ${writerFilename}\n`);

    // A bő bejegyzés SZÁNDÉKOS: a futás-napló az egyetlen hely, ahol utólag
    // kideríthető, melyik modell mennyibe került. A költés csendes.
    stats.by_article.push({
      draft: egyseg.ids[0],
      writer_output: writerFilename,
      success: true,
      merged_from: lista.length,
      merged_theme: egyseg.theme || null,
      source_via: forras.reszek.map(r => r.via),
      source_chars: forras.osszes.length,
      source_overlap_words: atfedes.szavak,
      cost_usd: response.costUsd,
      duration_ms: elapsedMs,
      provider: response.provider,
      model: response.model
    });
  }

  // 4b. 🛡️ CSALÁS-HÍREK (2026-11-24): legfeljebb args.csalasExtra darab, a legfrissebb forrás-tétel elöl, egyenként,
  // csalás-sablonnal (core/csalas-sablon.js csalasIroUtasitas). Ugyanaz a forrásletöltés, ismétlés-őr és mentés, mint fent.
  // Ha az újrapróba után is hibás a sablon, NEM mentjük — a vázlat marad, a következő futás újra próbálja
  // (a 7 napos romlás a listUnprocessedDrafts-ban).
  for (const f of csalasVazlatok.slice(0, args.csalasExtra || 0)) {
    let d;
    try { d = JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8')); d.__filename = f; } catch { continue; }
    const csatorna = d._meta?.csalas?.csatorna;
    const vedekezes = vedekezesCsatornara(csatorna);
    console.log(`🛡️ Csalás-hír: [${csatorna || '?'}] ${String(d.title || f).slice(0, 70)}`);
    if (!vedekezes.length) {
      console.log('   ⏭️ ehhez a csatornához nincs védekezés-tár — csalás-hír nem készül (a vázlat marad)\n');
      stats.csalas_hiba.push({ draft: f, hiba: 'nincs védekezés-tár a csatornához' });
      continue;
    }
    const forras = await cikkForrasai([d], { ido: letoltesIdo });
    forras.reszek.forEach(r => {
      stats.source_via[r.via] = (stats.source_via[r.via] || 0) + 1;
      if (r.hiba) stats.source_fail.push({ draft: f, link: tisztaUrl(d.link) || d.link || '', hiba: r.hiba });
      console.log(`   📄 Forrás: ${FORRAS_CIMKE[r.via] || r.via}, ${r.text.length} kar.${r.hiba ? ` — ⚠️ ${r.hiba}` : ''}`);
    });

    const startTime = Date.now();
    const response = await writeArticle([d], brandContext, null, forras, {
      utasitas: csalasIroUtasitas({ csatorna, vedekezes, bejelentes: BEJELENTES }),
      hibak: md => [...new Set([...csalasSzerkezetHiba(md), ...peldaBiztonsag(peldaBlokk(md))])]
    });
    const elapsedMs = Date.now() - startTime;
    if (!response) {
      console.log('   ❌ Sikertelen (AI router nem válaszolt)\n');
      stats.articles_failed++;
      stats.by_article.push({ draft: f, success: false, csalas: true, error: 'AI router returned null' });
      continue;
    }
    if (response.__csalasHibak) {
      stats.total_cost_usd += response.costUsd;
      stats.articles_failed++;
      stats.csalas_hiba.push({ draft: f, hiba: response.__csalasHibak.join('; ') });
      console.log(`   ❌ A csalás-sablon az újrapróba után is hibás (${response.__csalasHibak.join('; ')}) — nem mentem, a vázlat marad\n`);
      stats.by_article.push({ draft: f, success: false, csalas: true, reason: 'csalas-sablon', hibak: response.__csalasHibak, cost_usd: response.costUsd });
      continue;
    }
    const ism = await ismetlesE(response.text, [d], null);
    if (ism) {
      stats.total_cost_usd += response.costUsd;
      stats.skipped_repeat = (stats.skipped_repeat || 0) + 1;
      (stats.repeats = stats.repeats || []).push(ism);
      console.log(`   🔁 ISMÉTLÉS — nem publikálom: "${ism.cim.slice(0, 52)}" (már megvan: "${ism.mar.slice(0, 52)}")\n`);
      try { unlinkSync(join(DRAFTS_DIR, f)); } catch { /* már nincs ott */ }
      stats.by_article.push({ draft: f, success: false, csalas: true, reason: 'repeat', repeat_of: ism.mar, score: ism.pont, cost_usd: response.costUsd });
      continue;
    }
    const atfedes = leghosszabbKozosSzosor(response.text, forras.osszes);
    const writerFilename = saveWrittenArticle(f, [d], response, null, forras, {
      source_overlap_words: atfedes.szavak,
      csalas: { csatorna, forras_id: d._meta?.csalas?.forras_id ?? d._meta?.source_id ?? null },
      csalas_extra: true
    });
    stats.total_cost_usd += response.costUsd;
    stats.articles_written++;
    stats.csalas_irt++;
    console.log(`   ✅ Csalás-hír megírva → ${writerFilename} · $${response.costUsd.toFixed(4)} · ${(elapsedMs / 1000).toFixed(1)}s\n`);
    stats.by_article.push({
      draft: f, writer_output: writerFilename, success: true, csalas: true,
      source_via: forras.reszek.map(r => r.via), source_chars: forras.osszes.length, source_overlap_words: atfedes.szavak,
      cost_usd: response.costUsd, duration_ms: elapsedMs, provider: response.provider, model: response.model
    });
  }

  // 5. Log mentés
  stats.finished_at = new Date().toISOString();
  stats.duration_seconds = (new Date(stats.finished_at) - new Date(stats.started_at)) / 1000;
  saveRunLog(stats);

  // 6. Összefoglaló
  console.log('─'.repeat(60));
  console.log('📊 ÖSSZEFOGLALÓ:');
  // ⚠️ NEM „megírt/összes" TÖRTKÉNT írjuk ki. Az összevonás óta a drafts_total a
  // FELHASZNÁLT HÍREK száma, nem a célszám — az „5/8" tévesen 3 bukást sugallna.
  console.log(`   Cikkek megírva: ${stats.articles_written} (${stats.drafts_total} hírből)`);
  if (stats.csalas_irt || stats.csalas_hiba.length) {
    console.log(`   🛡️ Csalás-hír: ${stats.csalas_irt} megírva${stats.csalas_hiba.length ? ` · ${stats.csalas_hiba.length} nem sikerült (a vázlat marad)` : ''}`);
  }
  if (stats.clusters_found) {
    console.log(`   Összevonva: ${stats.merged_total} cikk · ${stats.clusters_found} téma-csoport`);
  }
  if (stats.skipped_duplicate) {
    console.log(`   Forrás-zár eldobta: ${stats.skipped_duplicate} (már írtunk róla)`);
  }
  console.log(`   Sikertelen: ${stats.articles_failed}`);
  const sv = stats.source_via;
  if (sv.hirfolyam + sv.html + sv.rss + sv.kivonat) {
    console.log(`   Forrásszöveg: ${sv.hirfolyam} hírfolyamból · ${sv.html + sv.rss} letöltve${sv.rss ? ` (ebből ${sv.rss} Blogger-tartalék)` : ''} · ${sv.kivonat} csak kivonat${stats.source_fail.length ? ` (${stats.source_fail.length} letöltési hiba)` : ''}`);
  }
  console.log(`   Teljes költség: $${stats.total_cost_usd.toFixed(4)}`);
  console.log(`   Időtartam: ${stats.duration_seconds.toFixed(1)}s`);
  console.log('─'.repeat(60));

  if (stats.articles_written > 0) {
    console.log(`✨ ${stats.articles_written} cikk vár az Ellenőrző-Agentre (WRITER_* fájlok)`);
  }
}

// ===================================================================
// INDÍTÁS
// ===================================================================

main().catch(error => {
  console.error('💥 KRITIKUS HIBA:', error);
  process.exit(1);
});
