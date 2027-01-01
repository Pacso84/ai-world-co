// ===================================================================
// ÚTMUTATÓ AGENT (Guide Agent)
// ===================================================================
//
// FELADAT:
//   Gyakorlati, LÉPÉSRŐL-LÉPÉSRE útmutatókat ír a hétköznapi embereknek
//   (pl. "hogyan írj promptot", cégenkénti kezdő-útmutatók). NEM hír —
//   időtálló, tanító tartalom. Forrás: guides/guide-topics.json (szerkeszthető).
//
//   A kész útmutató a content/drafts/-be kerül WRITER_GUIDE_* néven,
//   _meta.type='guide' jelzéssel → ugyanúgy átmegy az Ellenőrző + pipeline-on.
//
// FUTTATÁS:
//   node agents/guide/agent.js                 -- a legrégebbi 'todo' téma
//   node agents/guide/agent.js --id prompt-basics
//   node agents/guide/agent.js --title "How to ..."
//   node agents/guide/agent.js --limit 3       -- több téma egymás után
//   node agents/guide/agent.js --ideas 8       -- NEM ír, csak ÚJ témákat ötletel
//                                                 a guide-topics.json-ba (cég-lefedettség elöl)
//   node agents/guide/agent.js --general 6   -- CSAK cégmentes (Hétköznapi AI készségek) témák
//   node agents/guide/agent.js --cover         -- a HIÁNYZÓ cégekhez témát ad (ingyen, LLM nélkül)
//   node agents/guide/agent.js --balance 8     -- a LEMARADÓ cégeket hozza fel a küszöbig (arányosság)
//   node agents/guide/agent.js --upgrade [N]   -- a RÉGI publikált útmutatókat írja át a
//                                                 guide-quality-rules.md szintjére (rules_version 2)
//
// FŐ ELV: EREDETI tartalom. A cégek doksiját csak ihletként — sosem másoljuk.
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import { normalizeArticleMarkdown } from '../../core/markdown-normalize.js';
import { recallSemantic } from '../../core/memory-manager.js';
import { skillsBlock } from '../../core/skills.js';
import { message } from '../../core/ops.js';
import { HOWTO_RANGE } from '../../core/article-length.js';
import { blockingIssues } from '../../core/auto-check-codes.js';
import { atdolgozoMeta, utmutatoNevForras } from '../../core/biralo-forrasinfo.js';   // 🛟 2026-11-06 téves név-kifogás az átdolgozás elől
import { valasztHireket, hirBlokk, hirekBetolt, trendBlokk } from '../../core/guide-sources.js';
import { utmutatoE } from '../../core/guide-kind.js';
import { tartalomKapcsolok, maiKozepDb, szintSorrend } from '../../core/content-switches.js';
import { fokuszConfigbol, maiFokuszDb, fokuszElsoHely, fokuszHiany, fokuszOtletPrompt, fokuszCimOk } from '../../core/guide-focus.js';
import { aktivTrendek, trendFelvetelKell, trendProbaJegyez, kertTema, maiTrendTema, trendPrompt } from '../../core/trend-kutato.js';
import { megszuntTema, MEGSZUNT_ESZKOZOK } from '../../core/megszunt-eszkozok.js';
import { lezartTema } from '../../core/tema-elerheto.js';
import { feladatSzuro, eloUtmutatoCimek, visszakuldottIsmetles } from '../../core/feladat-ismetles.js';
import { fekezett as fekezettE, fekSzuro, fekAllapotIr, fekOsszegzo } from '../../core/fek.js';   // 🧯 2026-11-12 FÉK: súgó nélküli eszközről nincs új/átírt útmutató
import { cegLefedettseg } from '../../core/ceg-lefedettseg.js';   // 🏢 2026-11-05 őrszem
import { sugoBlokk, sugoForrasok } from '../../core/sugo-parositas.js';   // 📘 2026-11-11 hír → útmutató CSAK a hivatalos súgóból
import { sugoSzoveg } from '../../core/sugo-tar.js';
import { VISSZAELLENORZES_BE, ellenorizheto, ellenorizhetoTema } from '../../core/ellenorizheto.js';   // 🔒 01-01: csak visszaellenőrizhető téma
import { horgonyKeres, horgonyVar, FUTAS_MAX_PROBA, HORGONY_BE } from '../../core/sugo-horgony.js';   // ⚓ 2026-11-14 (TÉNYKÖZPONT 1d): útmutató csak a hivatalos súgó egy cikkéhez rögzített témáról
import { horgonyozottValasztas, horgonyAllapotIr } from '../../core/horgony-valasztas.js';
import { nyitasSzabalyBlokk, frissNyitasokMappabol } from '../../core/opening-variety.js';   // ♻️ 2026-12-08 egyforma cikk-kezdések: előre szóló szabály
import { kiegyenlitoFekCegek, PARKOLT_MAX } from '../../core/kiegyenlito-fek.js';   // ⚖️ 2026-12-07: horgony nélkül parkoló cégnek nincs új kiegyenlítő téma

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const DRAFTS_DIR = join(ROOT, 'content', 'drafts');
const REJECTED_DIR = join(ROOT, 'content', 'rejected');
const LOGS_DIR = join(ROOT, 'logs');
const SHARED_DIR = join(ROOT, 'shared');
const TOPICS_PATH = join(ROOT, 'guides', 'guide-topics.json');
const AGENT_NAME = 'guide';

// Hány körön át próbálja az Útmutató-agent ÚJRAÍRNI a megbukott guide-ot,
// MIELŐTT a főnök (CEO) elé kerül végső döntésre. (A felhasználó kérése:
// "ha negyedik próbálkozásra sem egyeznek meg, akkor a főnök tegyen rendet".)
const GUIDE_MAX_REWORK = 4;

// ---- argumentumok ----
function parseArgs() {
  const a = process.argv.slice(2);
  const p = { id: null, title: null, limit: 1, rework: false, ideas: 0, cover: false, focus: false, balance: 0, general: 0, upgrade: false, upgradeLimit: 0 };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--upgrade') { p.upgrade = true; if (a[i + 1] && /^\d+$/.test(a[i + 1])) p.upgradeLimit = parseInt(a[++i], 10); }
    else if (a[i] === '--id' && a[i + 1]) { p.id = a[++i]; }
    else if (a[i] === '--title' && a[i + 1]) { p.title = a[++i]; }
    else if (a[i] === '--limit' && a[i + 1]) { p.limit = parseInt(a[++i], 10) || 1; }
    else if (a[i] === '--rework') { p.rework = true; }
    else if (a[i] === '--cover') { p.cover = true; }
    else if (a[i] === '--focus') { p.focus = true; }
    else if (a[i] === '--ideas') { p.ideas = parseInt(a[i + 1], 10) || 6; if (a[i + 1] && /^\d+$/.test(a[i + 1])) i++; }
    else if (a[i] === '--general') { p.general = parseInt(a[i + 1], 10) || 6; if (a[i + 1] && /^\d+$/.test(a[i + 1])) i++; }
    else if (a[i] === '--balance') { p.balance = parseInt(a[i + 1], 10) || 8; if (a[i + 1] && /^\d+$/.test(a[i + 1])) i++; }
  }
  return p;
}

function loadBrandContext() {
  const parts = [];
  // A guide-quality-rules.md a KEZDŐ-ÉRTHETŐSÉGI szabálykönyv (2026-07-03):
  // minden lépés 6 kötelező eleme + őszinteségi szabályok + mélység-előírás.
  for (const f of ['company-info.md', 'style-guide.md', 'legal-rules-ai.md', 'guide-quality-rules.md']) {
    const path = join(SHARED_DIR, f);
    if (existsSync(path)) parts.push(`=== ${f} ===\n${readFileSync(path, 'utf-8')}`);
  }
  return parts.join('\n\n');
}

function loadTopics() {
  return JSON.parse(readFileSync(TOPICS_PATH, 'utf-8'));
}
function saveTopics(data) {
  writeFileSync(TOPICS_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

// 3 SZINTŰ rangsor a 4/nap kereten belül:
//   1) FRISS funkció-útmutató (hír-párosításból = source_news, vagy Telegramon
//      kért = 'requested') → ELŐSZÖR, mert időérzékeny (ne maradjunk le az új
//      funkciókról).
//   2) KIEGYENLÍTÉS (balance/coverage) → a lemaradó cégek felhozása.
//   3) GENERAL (evergreen) → folyamatosan, hogy ne álljon le.
// A 2-3 közt 2:1 interleave, hogy a general is folyamatosan menjen.
function isFresh(t) { return !!t.source_news || t.priority === 'fresh' || t.priority === 'requested'; }
function isBalanceTopic(t) { return t.priority === 'balance' || t.priority === 'coverage'; }

// A MA írt útmutatók _meta-i (drafts + articles) — a középszintű napi kvótához.
function maiGuideMetak() {
  const ki = [];
  for (const dir of [DRAFTS_DIR, join(ROOT, 'content', 'articles')]) {
    if (!existsSync(dir)) continue;
    for (const f of readdirSync(dir)) {
      if (!/GUIDE_.*\.json$/.test(f)) continue;
      try { ki.push(JSON.parse(readFileSync(join(dir, f), 'utf-8'))._meta || {}); } catch { /* sérült fájl: kihagyjuk */ }
    }
  }
  return ki;
}

function pickTopics(store, args) {
  // 🪦 MEGSZŰNT ESZKÖZ (2026-11-04): a 2026-01-21-én megszüntetett ChatRTX-hez 10-30/31-én is írtunk
  // útmutatót — a témalistából semmilyen úton (kézi id/cím sem) nem kerülhet sorra. core/megszunt-eszkozok.js
  store = { ...store, topics: store.topics.filter(t => !megszuntTema(t) && t.status !== 'removed') };   // 🧹 12-29: a levett (törölt) téma se, kézi kérésre se
  // 🧯 FÉK (2026-11-12, TÉNYKÖZPONT 0b): amíg az eszköznek nincs jóváhagyott hivatalos súgója, róla nem írunk útmutatót —
  // a kézi --id / --title kérésre sem. A témát NEM töröljük és a státuszát NEM írjuk át: csak ebben a futásban marad ki,
  // és ha később jóváhagyunk egy súgót, magától újra sorra kerül. Az állapot a napi riportnak megy (memory/fek-allapot.json).
  const fek = fekSzuro(store.topics);
  const fekTodo = fek.fekezett.filter(t => t.status === 'todo');
  fekAllapotIr(fekTodo);
  console.log(fekOsszegzo(fekTodo));
  if (args.id || args.title) {
    for (const t of fek.fekezett) {
      if ((args.id && t.id === args.id) || (args.title && t.title === args.title)) {
        console.log(`🧯 kihagyva: „${String(t.title).slice(0, 60)}” — nincs jóváhagyott súgó (${fekezettE(t).eszkoz || t.tool || t.company})`);
      }
    }
  }
  store = { ...store, topics: fek.mehet };
  // ⚓ HORGONY-VÁRAKOZÁS (2026-11-14, TÉNYKÖZPONT 1d): ha a téma legutóbbi súgó-horgony próbája nem sikerült, és még nem telt le
  // a várakozás (UJRAPROBA_NAP), ebben a futásban kimarad — a kézi --id / --title kérésre is. A témát NEM töröljük és a státuszát
  // NEM írjuk át; a várakozás után magától újra próbálkozik. (A horgony megkeresése a main() írási ciklusa előtt történik.)
  // Kapcsoló (HORGONY_BE = false): a szűrő és a kihagyás-sor is kikapcsol — a mai működés.
  const horgonyMost = Date.now();
  const horgonyVarE = x => HORGONY_BE && horgonyVar(x, horgonyMost);
  if (args.id || args.title) {
    for (const t of store.topics.filter(horgonyVarE)) {
      if ((args.id && t.id === args.id) || (args.title && t.title === args.title)) {
        console.log(`⚓ kihagyva: „${String(t.title).slice(0, 60)}” — nincs hozzá hivatalos súgócikk, később újra próbáljuk`);
      }
    }
  }
  store = { ...store, topics: store.topics.filter(t => !horgonyVarE(t)) };
  if (args.id) return store.topics.filter(t => t.id === args.id);
  if (args.title) return store.topics.filter(t => t.title === args.title);
  // 🔁 UGYANAZ A FELADAT (12-28): ami más eszközzel már kint van, azt a várólistáról sem írjuk meg újra (a kért téma mehet).
  const fel = feladatSzuro(store.topics, eloUtmutatoCimek());
  for (const x of fel.kihagyva) console.log(`🔁 kihagyva: „${String(x.tema).slice(0, 60)}” — ugyanez a feladat már megvan: „${String(x.meglevo).slice(0, 60)}”`);
  store = { ...store, topics: fel.mehet };
  // KÖZÉPSZINT (2026-09-29, user): napi 1 középszintű a 2-ből → ha ma még nincs,
  // az első középszintű téma ELŐRE kerül; ha már van, mára kimaradnak. Kapcsoló:
  // config.json content.intermediate_guides (core/content-switches.js).
  const maNap = new Date().toISOString().slice(0, 10);
  const metak = maiGuideMetak();
  const kozepBe = tartalomKapcsolok().kozepUtmutato;
  const out = [];
  // FÓKUSZ ELŐSZÖR (2026-10-09, user: „először legyen eladásunk"; javítva 10-10):
  // naponta perDay útmutató a fókusz-eszközről (pl. Alexa+, ott a partnerlink),
  // és ha ma még nincs középszintű, EZ lesz az (core/guide-focus.js fokuszElsoHely).
  // Előtte a középszintű elvitte a reggeli egyetlen helyet → 10-09-én 0 Alexa.
  const fok = fokuszConfigbol(undefined, maNap);
  const fk = fokuszElsoHely(store.topics.filter(t => !lezartTema(t)), fok,
    { maiFok: maiFokuszDb(metak, fok, maNap), maiKozep: maiKozepDb(metak, maNap), kozepBe });
  if (fk.tema && args.limit > 0) out.push(fk.tema);
  // KÖZÉPSZINT (2026-09-29, user): napi 1 középszintű a 2-ből → ha ma még nincs,
  // az első középszintű téma ELŐRE kerül; ha már van, mára kimaradnak. Kapcsoló:
  // config.json content.intermediate_guides (core/content-switches.js).
  // A trend-téma CSAK a saját helyén íródhat (lent) — az általános sorba nem csúszhat be.
  const rendezett = szintSorrend(fk.tobbi.filter(t => t.priority !== 'trend'), { maiKozep: fk.maiKozep, be: kozepBe });
  if (out.length < args.limit && rendezett[0]?.level === 'intermediate') out.push(rendezett.shift());
  // KÉRT TÉMA (2026-12-15): a tulajdonos kérése a trend ELÉ — core/trend-kutato.js kertTema.
  const kert = out.length < args.limit ? kertTema(rendezett) : null;
  if (kert) out.push(kert);
  // TREND (2026-10-14, user: „de a középszintű útmutató maradjon! a napi 1"): naponta 1
  // trend-téma a fókusz ÉS a középszintű UTÁN, az általános sor ELÉ — vagyis az általános
  // hely helyére. A napi 2-es keret nem nő: ha a fókusz és a középszintű kitölti, aznap nincs trend.
  const trendTema = out.length < args.limit ? maiTrendTema(fk.tobbi, metak, maNap) : null;
  if (trendTema) out.push(trendTema);
  const todo = rendezett.filter(t => t.level !== 'intermediate');   // egy futás legfeljebb 1 középszintűt ír
  const fresh = todo.filter(t => isFresh(t) && t !== kert);
  // a 0 útmutatós cégek („coverage”) a kiegyenlítők ELÉ (stabil rendezés; 2026-11-05)
  const balance = todo.filter(t => !isFresh(t) && isBalanceTopic(t))
    .sort((a, b) => (b.priority === 'coverage') - (a.priority === 'coverage'));
  const general = todo.filter(t => !isFresh(t) && !isBalanceTopic(t));
  for (const t of fresh) { if (out.length >= args.limit) break; out.push(t); }   // 1) friss elöl
  let bi = 0, gi = 0;                                                            // 2-3) balance:general = 2:1
  while (out.length < args.limit && (bi < balance.length || gi < general.length)) {
    if (bi < balance.length) out.push(balance[bi++]);
    if (out.length < args.limit && bi < balance.length) out.push(balance[bi++]);
    if (out.length < args.limit && gi < general.length) out.push(general[gi++]);
  }
  return out;
}

// Útmutató-szám cégenként (a katalógus kanonikus cégeire)
function companyCounts(store) {
  const c = {};
  for (const t of store.topics) if (t.company) c[normCompany(t.company)] = (c[normCompany(t.company)] || 0) + 1;
  return c;
}

// ===================================================================
// CÉG-LEFEDETTSÉG — "minden követett céghez legyen útmutató"
// ===================================================================
// A katalógus a követett hivatalos AI-cégeket (sources/rss-feeds.json
// category:'ai-company-official') + a hétköznapi felhasználóknak szóló FŐ
// eszközüket tartalmazza. Az ötletelő ELŐSZÖR a 0-útmutatós ("alsó") cégeket
// tölti fel — determinisztikusan, LLM nélkül, ingyen.
const COMPANY_CATALOG = [
  { company: 'OpenAI',       tool: 'ChatGPT',            icon: '🤖', audience: 'both' },
  { company: 'Google',       tool: 'Gemini',             icon: '✨', audience: 'both' },
  { company: 'Anthropic',    tool: 'Claude',             icon: '🧠', audience: 'both' },
  { company: 'Microsoft',    tool: 'Microsoft Copilot',  icon: '🪟', audience: 'both' },
  { company: 'Meta',         tool: 'Meta AI',            icon: '💬', audience: 'personal' },
  { company: 'Apple',        tool: 'Apple Intelligence', icon: '🍎', audience: 'personal' },
  { company: 'Amazon',       tool: 'Amazon Alexa+',      icon: '📦', audience: 'personal' },
  { company: 'Perplexity',   tool: 'Perplexity',         icon: '🔎', audience: 'both' },
  { company: 'xAI',          tool: 'Grok',               icon: '🛰️', audience: 'both' },
  { company: 'DeepSeek',     tool: 'DeepSeek',           icon: '🐳', audience: 'both' },
  { company: 'Mistral',      tool: 'Le Chat (Mistral)',  icon: '🇪🇺', audience: 'both' },
  { company: 'Alibaba',      tool: 'Qwen Chat',          icon: '🐲', audience: 'both' },
  { company: 'Hugging Face', tool: 'Hugging Face',       icon: '🤗', audience: 'both',
    angle: 'A plain-English first look at Hugging Face: how to find and try thousands of free AI models and demos (Spaces) in your browser — no install, no coding.' },
  // NVIDIA ChatRTX KIVÉVE 2026-11-04: az NVIDIA 2026-01-21-én megszüntette (github.com/NVIDIA/ChatRTX) —
  // a kiegyenlítés eddig újabb és újabb ChatRTX-témát kért. Lásd core/megszunt-eszkozok.js.
  { company: 'GitHub',       tool: 'GitHub Copilot',     icon: '🐙', audience: 'business',
    angle: 'GitHub Copilot for absolute beginners: what an AI coding helper does, where it appears, and how to try it safely on a tiny first project.' },
  { company: 'Cohere',       tool: 'Cohere',             icon: '🔵', audience: 'business',
    angle: 'What is Cohere? A friendly, plain-English intro to its AI tools for businesses and what everyday users should know.' },
  // 2026-10-30 (user: „bővítsük az LLM-céglistát”, „mindegyikhez kell hivatalos forrás”): mind a hatnak van
  // hivatalos forrása a sources/rss-feeds.json-ban (kimi-blog, minimax-blog, zai-release-notes, duckduckgo-duck-ai,
  // brave-leo, proton-lumo). Az angle csak azt állítja, ami a hivatalos oldalukon áll.
  { company: 'Moonshot AI',  tool: 'Kimi',               icon: '🌙', audience: 'both',
    angle: 'A plain-English first look at Kimi, the free AI assistant from Moonshot AI: how to open it in your browser, ask your first question, and get useful answers.' },
  { company: 'MiniMax',      tool: 'MiniMax Code',       icon: '🧩', audience: 'both',
    angle: 'A beginner-friendly first look at MiniMax Code (agent.minimax.io): what this AI helper can do for everyday tasks, not only coding, and how to try it safely.' },
  { company: 'Z.ai',         tool: 'Z.ai',               icon: '🔷', audience: 'both',
    angle: 'A plain-English first look at Z.ai (chat.z.ai), the free AI chatbot built on the GLM models: how to start, what to ask, and what to keep private.' },
  { company: 'DuckDuckGo',   tool: 'Duck.ai',            icon: '🦆', audience: 'personal',
    angle: 'How to use Duck.ai, the free private AI chat from DuckDuckGo: how to start a chat without an account and what its privacy settings mean for you.' },
  { company: 'Brave',        tool: 'Brave Leo',          icon: '🦁', audience: 'personal',
    angle: 'How to use Leo, the AI assistant built into the Brave browser: where to find it, how to summarize a page or ask a question, and its privacy basics.' },
  { company: 'Proton',       tool: 'Lumo',               icon: '🔒', audience: 'personal',
    angle: 'How to use Lumo, the privacy-first AI assistant from Proton: how to start, what it can help with, and how it keeps your chats confidential.' }
];

function normCompany(s) { return (s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }

// Mely cégekhez VAN már útmutató(-téma)? (a topics company mezője alapján)
function coveredCompanySet(store) {
  const set = new Set();
  for (const t of store.topics) if (t.company) set.add(normCompany(t.company));
  return set;
}
// 0-útmutatós ("hiányzó") cégek a katalógusból
function missingCompanies(store) {
  const covered = coveredCompanySet(store);
  return COMPANY_CATALOG.filter(c => !covered.has(normCompany(c.company)));
}
// Determinisztikus lefedettségi téma minden hiányzó céghez (LLM nélkül, ingyen)
function addCompanyCoverage(store, max = 99) {
  const missing = missingCompanies(store);
  const usedIds = new Set(store.topics.map(t => t.id).filter(Boolean));
  let added = 0;
  for (const c of missing) {
    if (added >= max) break;
    const title = `Getting started with ${c.tool}: a beginner's guide`;
    // 🧯 FÉK (2026-11-12): jóváhagyott súgó nélküli eszközhöz nem veszünk fel új lefedettségi témát
    // (a katalógus `tool` mezője megjelenített név — „Amazon Alexa+”, „Le Chat (Mistral)” —, ezért itt a CÉG főterméke dönt)
    if (fekezettE({ company: c.company, title }).fek) { console.log(`   🧯 kihagyva: ${title} — nincs jóváhagyott súgó`); continue; }
    if (!ellenorizhetoTema({ company: c.company, title })) continue;   // 🔒 01-01: nincs kereshető hivatalos súgó
    const id = uniqueId(slugify(`getting-started-${c.tool}`), usedIds);
    store.topics.push({
      id, company: c.company, tool: c.tool, title,
      audience: c.audience || 'both', level: 'beginner',
      angle: c.angle || `A friendly first look at ${c.tool} (by ${c.company}) for everyday people: what it is, what it does well, and the easiest way to try it for free.`,
      status: 'todo', icon: c.icon || '🏢',
      priority: 'coverage', proposed_at: new Date().toISOString(), proposed_by: 'company-coverage'
    });
    added++;
  }
  return { added, missing: missing.map(m => m.company) };
}

// ===================================================================
// KIEGYENLÍTÉS (--balance) — minden céget egy ALSÓ KÜSZÖBIG felhozunk,
// hogy ne tűnjön egyik cég fontosabbnak. A leginkább lemaradókat előbb.
// ===================================================================
const GUIDES_PER_COMPANY_TARGET = (() => {
  try { return JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf-8')).limits?.guides_per_company_target ?? 4; }
  catch { return 4; }
})();

// Az új témák mekkora hányada legyen GARANTÁLTAN cégmentes ("Hétköznapi AI
// készségek")? 2026-07-22: e nélkül a cég-lefedettség elvitte az egész keretet.
const GENERAL_GUIDES_MIN_SHARE = (() => {
  try { return JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf-8')).limits?.general_guides_min_share ?? 0.4; }
  catch { return 0.4; }
})();

// Cégenkénti hiány a DINAMIKUS célig (deficit szerint csökkenő sorrend).
// A cél = a LEGTÖBB útmutatóval bíró cég száma (min. a floor) — így ahogy a
// vezető cégek bővülnek (pl. hír-párosításból), a lemaradók célja is NŐ, és a
// rés NEM szélesedik. A napi írás-tempót külön a daily_guides_max fogja.
// ⚠️ A SZÁMOT NE ÍRD IDE: 2026-09-08-ig „(4)" állt itt, közben a config-beli
// érték 2-re ment. Egy szám, ami két helyen él, elcsúszik — a config a forrás.
function dynamicTarget(store, floor = GUIDES_PER_COMPANY_TARGET) {
  const counts = companyCounts(store);
  const max = Math.max(floor, ...COMPANY_CATALOG.map(c => counts[normCompany(c.company)] || 0));
  return max;
}
function companyDeficits(store, target = dynamicTarget(store)) {
  const counts = companyCounts(store);
  return COMPANY_CATALOG
    .map(c => ({ company: c.company, tool: c.tool, audience: c.audience, count: counts[normCompany(c.company)] || 0 }))
    .filter(c => c.count < target)
    .map(c => ({ ...c, need: target - c.count }))
    .sort((a, b) => b.need - a.need);
}

const BALANCE_SYSTEM_PROMPT = `You are the editorial planner for AI World HQ Propose SPECIFIC, varied, genuinely useful BEGINNER guide topics for given AI tools, so each company has a fair, balanced set of guides (no company should look more important than another).

Return ONLY a JSON array: [{"title":"...","company":"OpenAI","tool":"ChatGPT","audience":"personal|business|both","level":"beginner|intermediate","angle":"one practical sentence","icon":"🤖"}]`;

async function proposeCompanyTopics(needs, store, brandContext) {
  const existingByCompany = {};
  for (const t of store.topics) if (t.company) (existingByCompany[normCompany(t.company)] ||= []).push(t.title);
  const usedIds = new Set(store.topics.map(t => t.id).filter(Boolean));
  // KÖZELI-TÉMA-ŐR (2026-07-18) — a cég-lefedettség témái se ismétlődjenek
  const { isNearDuplicateTitle, allExistingGuideTitles, logDedup, dedupBejegyzes } = await import('../../core/topic-dedup.js');
  const dedupRef = allExistingGuideTitles();
  let nearDupSkipped = 0;

  const ask_lines = needs.map(n => {
    const have = (existingByCompany[normCompany(n.company)] || []).slice(0, 8).map(t => `"${t}"`).join(', ') || '(none yet)';
    return `- ${n.company} (tool: ${n.tool}) — need ${n.need} NEW topics. Already has: ${have}`;
  }).join('\n');
  const total = needs.reduce((s, n) => s + n.need, 0);

  const userPrompt = `Propose ${total} new beginner guide topics, distributed across these companies so each gets the requested count. Make each topic SPECIFIC and DIFFERENT from what the company already has (different tasks/use-cases, not reworded duplicates).

COMPANIES NEEDING MORE GUIDES:
${ask_lines}

Mix everyday-life and work uses. Plain English, beginner-friendly.

BRAND CONTEXT:
${brandContext}

Return ONLY the JSON array (${total} items), each with the correct "company" and "tool".`;

  const res = await ask(userPrompt, { agentName: AGENT_NAME, systemPrompt: BALANCE_SYSTEM_PROMPT, maxTokens: 4000 });
  if (!res) return { added: 0, cost: 0 };

  const raw = extractJsonArray(res.text);
  const seenTitles = new Set(store.topics.map(t => normTitle(t.title)));
  let added = 0;
  for (const it of raw) {
    const title = (it.title || '').toString().trim();
    if (!title || title.length < 12) continue;
    if (megszuntTema({ tool: it.tool, title, angle: it.angle })) continue;   // 🪦 megszűnt eszközről nem
    if (!ellenorizhetoTema({ tool: it.tool, company: it.company, title })) { console.log(`   🔒 kihagyva: ${title.slice(0, 70)} — nincs hivatalos súgó, amivel visszaellenőrizhető`); continue; }
    if (fekezettE({ tool: it.tool, company: it.company, title }).fek) { console.log(`   🧯 kihagyva: ${title.slice(0, 70)} — nincs jóváhagyott súgó`); continue; }   // 🧯 FÉK (2026-11-12)
    if (seenTitles.has(normTitle(title))) continue;
    const near = await isNearDuplicateTitle(title, dedupRef, { feladat: true });
    if (near.duplicate) {
      nearDupSkipped++;
      // A bejegyzés alakja a `core/topic-dedup.js`-ben él (ott tesztelhető):
      // a `by` mező mondja meg, BEÁGYAZÁSSAL vagy a gyengébb Jaccard-tartalékkal
      // született-e a döntés — enélkül egy lebutult őr zöldnek látszik.
      logDedup(dedupBejegyzes('guide-balance', title, near));
      continue;
    }
    // (2026-08-03) Itt korábban egy `generalOnly` hivatkozás állt, átmásolva a
    // proposeNewTopics-ból — ahol az valódi paraméter. ITT nem létezik, ezért
    // futás közben ReferenceError-t dobott, és a cég-kiegyenlítés NÉMÁN elveszett.
    // A fogalom ebben a függvényben értelmetlen is: ez a cég-hiányt tölti fel,
    // minden téma DEFINÍCIÓ SZERINT céghez tartozik (a needs listából jön).
    seenTitles.add(normTitle(title));
    dedupRef.push(title);
    const id = uniqueId(slugify(title), usedIds);
    store.topics.push({
      id,
      company: (it.company || '').toString().trim(),
      tool: (it.tool || '').toString().trim(),
      title,
      audience: ['personal', 'business', 'both'].includes(it.audience) ? it.audience : 'both',
      level: it.level === 'intermediate' ? 'intermediate' : 'beginner',
      angle: (it.angle || '').toString().trim(),
      status: 'todo', icon: (it.icon || '🏢').toString().trim(),
      priority: 'balance', proposed_at: new Date().toISOString(), proposed_by: 'guide-balance'
    });
    added++;
  }
  if (nearDupSkipped) console.log(`   🔁 ${nearDupSkipped} közeli-ismétlés cég-témát kiszűrtem.`);
  return { added, cost: res.costUsd || 0, nearDupSkipped };
}

async function runBalanceMode(limit, brandContext) {
  console.log(`⚖️  KIEGYENLÍTŐ MÓD — cél: min ${GUIDES_PER_COMPANY_TARGET} útmutató/cég`);
  console.log('─'.repeat(60));
  const store = loadTopics();
  let deficits = companyDeficits(store);
  // 🧯 FÉK (2026-11-12): a jóváhagyott súgó nélküli cég hiányát nem töltjük (a keret ne fogyjon el olyan ötletre, ami úgyis kiesne)
  deficits = deficits.filter(d => {
    if (!fekezettE({ company: d.company }).fek) return true;   // katalógus-név: a cég főterméke dönt (lásd addCompanyCoverage)
    console.log(`   🧯 kihagyva: ${d.company} (${d.tool}) — nincs jóváhagyott súgó`);
    return false;
  });
  // ⚖️ KIEGYENLÍTŐ-FÉK (2026-12-07): akinek már PARKOLT_MAX+ témája parkol súgó-horgony nélkül, annak most nem kérünk újat
  const parkolCeg = kiegyenlitoFekCegek(store.topics, normCompany);
  deficits = deficits.filter(d => {
    if (!parkolCeg.has(normCompany(d.company))) return true;
    console.log(`   ⚓ kihagyva: ${d.company} — már ${PARKOLT_MAX}+ témája parkol illő súgócikk nélkül`);
    return false;
  });
  if (!deficits.length) { console.log('   ✓ Minden cég eléri a küszöböt — nincs teendő.'); return; }

  // Csak a legnagyobb hiányokat töltjük EBBEN a körben (limit téma összesen)
  const picked = [];
  let budget = limit;
  for (const d of deficits) {
    if (budget <= 0) break;
    const take = Math.min(d.need, budget);
    picked.push({ ...d, need: take });
    budget -= take;
  }
  console.log('   Lemaradó cégek (ebben a körben):', picked.map(p => `${p.company} +${p.need}`).join(', '));

  const before = store.topics.length;
  const { added, cost } = await proposeCompanyTopics(picked, store, brandContext);
  if (added > 0) {
    saveTopics(store);
    console.log(`   ✅ ${added} kiegyenlítő téma a backlogba | költség $${cost.toFixed(4)}`);
    store.topics.slice(before).forEach(t => console.log(`      • ${t.title} [${t.company}]`));
  } else {
    console.log('   💤 Nem született új, nem-duplikátum téma.');
  }
}

// ===================================================================
// ÖTLETELŐ MÓD (--ideas N) — ÚJ, IDŐTÁLLÓ útmutató-témákat javasol
// ===================================================================
// Ha kifogyott a backlog (minden téma 'done'), a CEO idle-fill fázisa
// ezt hívja, hogy legyen MIT írni a maradék kapacitásból. NEM ír cikket,
// csak új 'todo' témákat fűz a guide-topics.json-hoz — duplikátum-szűréssel.
// ===================================================================

const IDEAS_SYSTEM_PROMPT = `You are the editorial planner for AI World HQ, a site that teaches everyday people how to use AI in daily life (primary audience: the United States, but written for anyone).

Propose NEW, EVERGREEN, everyday-friendly guide topics (beginner or intermediate, exactly as the LEVEL MIX in the request says) — practical "how to…" tutorials people genuinely search for. Every topic must be built on ONE named AI tool that has an official help center (ChatGPT, Gemini, Claude, Copilot, Perplexity, etc.) and on something that help center explains, because we check every guide against the official help article. Never propose a generic "any AI assistant" topic, and never leave "tool" or "company" empty. Favour useful, timeless skills over news.

Return ONLY a JSON array, no prose, in this exact shape:
[
  {
    "title": "Clear how-to title (60-90 chars), plain English",
    "company": "OpenAI",          // company name, always filled in
    "tool": "ChatGPT",            // tool name, always filled in
    "audience": "personal" | "business" | "both",
    "level": "beginner" | "intermediate",
    "angle": "One sentence: the specific, practical focus / the single most useful takeaway.",
    "icon": "✍️"                  // one relevant emoji
  }
]`;

// ===================================================================
// SAJÁT, ENGEDÉKENY JSON-KINYERÉS — SZÁNDÉKOSAN NEM core/extract-json.js
// ===================================================================
// 2026-08-18-i átvizsgáláskor mérték ki (hir-osszevonas Task 4): ez a
// függvény HASONLÍT a core/extract-json.js-re, de a SZERZŐDÉSE más, ezért
// NEM lett arra lecserélve. Ne "takarítsd ki" duplikátumként!
//
// Két konkrét eltérés a közös modultól:
//   1. Csonkolás-tűrő mentés: ha a válasz a token-limit miatt félbeszakad
//      (a hívó oldalakon maxTokens: 4000), az utolsó TELJES }-ig vágva,
//      ]-lal lezárva menti a már megírt elemeket. A core/extract-json.js
//      ezt nem tudja — ott a csonka tömb JSON.parse hibát dob.
//   2. Hiba esetén [] -t ad vissza, SOHA nem dob. A core/extract-json.js
//      szándékosan az ellenkezőjét csinálja (dob), mert AZ Ő hívói erre
//      esnek vissza.
//
// Miért nem cserélhető simán: a hívási helyein (proposeCompanyTopics,
// proposeNewTopics — lásd lejjebb) NINCS try/catch az extractJsonArray()
// körül. Egy dobó verzióra váltás a main().catch()-en át az EGÉSZ
// guide-agent futást megállítaná (exit 1) egy csonkolt/hibás LLM-válasz
// miatt, ahelyett hogy csendben 0 (vagy részleges) témával folytatná.
//
// Laza, CSONKOLÁS-TŰRŐ JSON-kinyerés: kódkeret le, az első [-tól indul, és ha
// a tömb a token-limit miatt félbeszakadt, az utolsó teljes }-ig vágva zárjuk.
function extractJsonArray(text) {
  let t = (text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const s = t.indexOf('[');
  if (s === -1) return [];
  t = t.slice(s);
  const e = t.lastIndexOf(']');
  if (e > 0) { try { const v = JSON.parse(t.slice(0, e + 1)); if (Array.isArray(v)) return v; } catch { /* megpróbáljuk menteni */ } }
  // Mentés csonkolt válaszból: az utolsó teljes objektumig + tömbzárás
  const lastBrace = t.lastIndexOf('}');
  if (lastBrace > 0) { try { const v = JSON.parse(t.slice(0, lastBrace + 1) + ']'); if (Array.isArray(v)) return v; } catch { /* feladjuk */ } }
  return [];
}

// Cím-normalizálás a duplikátum-szűréshez (kisbetű, csak betű/szám)
function normTitle(s) {
  return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

// Egyedi id biztosítása (a slug ütközne meglévővel? → -2, -3 …)
function uniqueId(base, used) {
  let id = base || 'guide', n = 2;
  while (used.has(id)) id = `${base}-${n++}`;
  used.add(id);
  return id;
}

async function proposeNewTopics(count, store, brandContext, { generalOnly = false, fokusz = null, trend = null } = {}) {
  const existingTitles = new Set(store.topics.map(t => normTitle(t.title)));
  const usedIds = new Set(store.topics.map(t => t.id).filter(Boolean));
  // KÖZELI-TÉMA-ŐR (2026-07-18): a JELENTÉSBEN közeli ötleteket is kiszűrjük,
  // nem csak a szó szerint azonosakat — a kész guide-ok címeivel is összevetve.
  const { isNearDuplicateTitle, allExistingGuideTitles, logDedup, dedupBejegyzes } = await import('../../core/topic-dedup.js');
  const dedupRef = allExistingGuideTitles();
  let nearDupSkipped = 0;
  // A meglévő címek egy részét megmutatjuk, hogy NE ismételje őket
  const sample = store.topics.slice(-25).map(t => `- ${t.title}`).join('\n');

  // Fél-lefedett cégek (1 útmutató): ezekhez kérünk inkább újat ("alsók")
  const counts = {};
  for (const t of store.topics) if (t.company) counts[normCompany(t.company)] = (counts[normCompany(t.company)] || 0) + 1;
  const underCovered = COMPANY_CATALOG
    .map(c => ({ name: c.company, n: counts[normCompany(c.company)] || 0 }))
    .filter(c => c.n > 0 && c.n < 3)
    .map(c => c.name);
  // generalOnly módban NEM tereljük a cégek felé — pont az a cél, hogy
  // cégfüggetlen, "Hétköznapi AI készségek" témák szülessenek.
  const coverageHint = (!generalOnly && underCovered.length)
    ? `\n\nThese tracked companies have only a FEW guides — please lean towards them (give at least some of your ideas to them): ${underCovered.join(', ')}.`
    : '';

  const generalRule = generalOnly
    ? `\n\nCRITICAL — these must be COMPANY-FREE everyday-skill topics: each idea must work with ANY mainstream AI assistant (ChatGPT, Gemini, Claude, Copilot…). Do NOT build an idea around one product's unique feature, do NOT put a brand in the title, and set "company" to null for every item. Think: real-life tasks (letters, budgeting, studying, job hunting, travel, health admin, parenting, privacy, spotting scams).`
    : '';

  const userPrompt = `Propose ${count + 4} brand-new guide topics for AI World HQ

DO NOT repeat or lightly reword any of these EXISTING topics:
${sample}

Pick fresh, genuinely useful angles people want (e.g. everyday tasks, study, small business, parents, job hunting, accessibility, safety/privacy, mobile apps, voice, images, spreadsheets, email).${generalOnly || fokusz || trend ? '' : trendBlokk(sajatHirek())}${generalOnly || fokusz || trend ? '' : ' Everyday tasks are welcome, but each one must be done with ONE named tool.'}${fokusz || trend ? '' : coverageHint}${generalRule}${fokuszOtletPrompt(fokusz)}${trendPrompt(trend)}${szintKeveres()}

BRAND CONTEXT:
${brandContext}

Return ONLY the JSON array (${count + 4} items).`;

  const res = await ask(userPrompt, { agentName: AGENT_NAME, systemPrompt: IDEAS_SYSTEM_PROMPT, maxTokens: 4000 });
  if (!res) return { added: 0, cost: 0 };

  const raw = extractJsonArray(res.text);
  let added = 0;
  for (const it of raw) {
    const title = (it.title || '').toString().trim();
    if (!title || title.length < 12) continue;
    if (megszuntTema({ tool: it.tool, title, angle: it.angle })) continue;   // 🪦 megszűnt eszközről nem
    // 🧯 FÉK (2026-11-12): arra az eszközre nézzük, ami a témába VALÓBAN bekerül (fókusz-módban a fókusz-eszköz, nem az AI-é)
    if (fekezettE({ tool: fokusz ? fokusz.tool : it.tool, company: fokusz ? fokusz.company : it.company, title }).fek) { console.log(`   🧯 kihagyva: ${title.slice(0, 70)} — nincs jóváhagyott súgó`); continue; }
    // 🔒 01-01: általános („bármelyik asszisztens”) vagy súgó nélküli témát nem veszünk fel — nem lehetne visszaellenőrizni
    if (!ellenorizhetoTema({ tool: fokusz ? fokusz.tool : it.tool, company: fokusz ? fokusz.company : it.company, title })) { console.log(`   🔒 kihagyva: ${title.slice(0, 70)} — nincs hivatalos súgó, amivel visszaellenőrizhető`); continue; }
    if (existingTitles.has(normTitle(title))) continue;     // már van ilyen (szó szerint)
    if (fokusz && !fokuszCimOk(title, fokusz)) continue;    // fókusz-módban csak a fókusz-eszközről
    // JELENTÉSBEN közeli-e valamely meglévő guide-hoz? (dedupRef + a batch eddigi címei)
    const near = await isNearDuplicateTitle(title, dedupRef, { feladat: true });
    if (near.duplicate) {
      nearDupSkipped++;
      // `by` + `unresolved` is a naplóba (2026-09-06): ebből derül ki, hogy a
      // döntés beágyazással vagy a gyengébb Jaccard-tartalékkal született.
      logDedup(dedupBejegyzes('guide-ideas', title, near));
      continue;
    }
    existingTitles.add(normTitle(title));                    // a mostani batch-en belül se duplázzon
    dedupRef.push(title);                                    // a batch új címei is referencia
    const id = uniqueId(slugify(title), usedIds);
    store.topics.push({
      id,
      company: fokusz ? fokusz.company : (it.company || '').toString().trim(),
      tool: fokusz ? fokusz.tool : (it.tool || '').toString().trim(),
      title,
      audience: ['personal', 'business', 'both'].includes(it.audience) ? it.audience : 'both',
      level: it.level === 'intermediate' ? 'intermediate' : 'beginner',
      angle: (it.angle || '').toString().trim(),
      status: 'todo',
      icon: (it.icon || '💡').toString().trim(),
      proposed_at: new Date().toISOString(),
      proposed_by: trend ? 'trend-kutato' : 'guide-ideas',
      ...(trend ? { priority: 'trend', trend: { kifejezes: trend.kifejezes, forras: trend.forras, datum: new Date().toISOString().slice(0, 10) } } : {})
    });
    added++;
    if (added >= count) break;
  }
  if (nearDupSkipped) console.log(`   🔁 ${nearDupSkipped} közeli-ismétlés ötletet kiszűrtem (nem duplikálunk témát).`);
  return { added, cost: res.costUsd || 0, nearDupSkipped };
}

async function runIdeasMode(count, brandContext) {
  console.log(`💡 ÖTLETELŐ MÓD — cél: ${count} új téma (cég-lefedettség előnyben)`);
  console.log('─'.repeat(60));
  const store = loadTopics();
  let before = store.topics.length;

  // GARANTÁLT HÉTKÖZNAPI KERET (2026-07-22, user: "Hétköznapi AI készségek… itt
  // kéne még útmutató, ami le van maradva"). Előtte a cég-lefedettség ELŐSZÖR
  // futott és elvitte az egész keretet, az általános ötletelés meg a maradékot
  // kapta — ami gyakran 0 volt. Mérés: 181 eszköz-útmutató vs 29 hétköznapi,
  // az utolsó héten 55 vs 2. Mostantól a keret egy RÉSZE eleve cégmentes.
  const share = Math.min(0.8, Math.max(0, GENERAL_GUIDES_MIN_SHARE));
  // 🔒 01-01 (user: „ne kerüljön ki, ha nem lehet visszaellenőrizni”): cégmentes témához nincs hivatalos súgó → nem kérünk ilyet
  const generalSlots = VISSZAELLENORZES_BE ? 0 : Math.max(1, Math.round(count * share));
  const covBudget = Math.max(0, count - generalSlots);

  // 1) Cég-lefedettség — de CSAK a neki járó keretből (ingyen, LLM nélkül)
  const cov = covBudget > 0 ? addCompanyCoverage(store, covBudget) : { added: 0 };
  if (cov.added > 0) {
    console.log(`   🏢 ${cov.added} hiányzó céghez coverage-téma:`);
    store.topics.slice(before).forEach(t => console.log(`      • ${t.title} [${t.company}]`));
    before = store.topics.length;
  }

  let llmAdded = 0, cost = 0;

  // 2) HÉTKÖZNAPI (cégmentes) témák — ez a rész NEM adható át a cégeknek
  if (generalSlots > 0) {
    const g = await proposeNewTopics(generalSlots, store, brandContext, { generalOnly: true });
    llmAdded += g.added; cost += g.cost;
    console.log(`   🏠 ${g.added} hétköznapi (cégmentes) téma:`);
    store.topics.slice(before).forEach(t => console.log(`      • ${t.title}`));
    before = store.topics.length;
  }

  // 3) Ami a cég-keretből megmaradt: vegyes ötletelés
  const remaining = count - cov.added - llmAdded;
  if (remaining > 0) {
    const r = await proposeNewTopics(remaining, store, brandContext);
    llmAdded += r.added; cost += r.cost;
    console.log(`   🎯 ${r.added} vegyes téma:`);
    store.topics.slice(before).forEach(t => console.log(`      • ${t.title}${t.company ? ` [${t.company}]` : ''}`));
  }

  if (cov.added + llmAdded > 0) {
    saveTopics(store);
    console.log(`   ✅ Összesen ${cov.added + llmAdded} új téma (${cov.added} cég-lefedettség + ${llmAdded} ötlet), backlog: ${store.topics.length} | költség $${cost.toFixed(4)}`);
  } else {
    console.log('   💤 Nem született új téma (minden cég lefedve, és nincs új ötlet).');
  }
}

async function runCoverMode() {
  console.log('🏢 CÉG-LEFEDETTSÉG MÓD — minden követett céghez legyen útmutató');
  console.log('─'.repeat(60));
  const store = loadTopics();
  const { added, missing } = addCompanyCoverage(store);
  if (added > 0) {
    saveTopics(store);
    console.log(`   ✅ ${added} hiányzó-cég téma hozzáadva: ${missing.slice(0, added).join(', ')}`);
  } else {
    console.log('   ✓ Minden követett céghez van már útmutató(-téma). Nincs teendő.');
  }
  // 🏢 ŐRSZEM (2026-11-05): MINDEN futásban ír, a napi riport ebből szól (core/ceg-lefedettseg.js)
  try {
    const j = cegLefedettseg(store, COMPANY_CATALOG);
    mkdirSync(join(ROOT, 'memory'), { recursive: true });
    writeFileSync(join(ROOT, 'memory', 'ceg-lefedettseg.json'), JSON.stringify(j, null, 2), 'utf-8');
    for (const p of j.problems) console.log(`   ⚠️ [${p.code}] ${p.uzenet}`);
  } catch (e) { console.log('   ⚠️ cég-lefedettség őrszem nem írt: ' + e.message); }
}

async function loadLessons() {
  // A lekérdezés a SZERKEZETI és az ŐSZINTESÉG-leckéket is lefedi, hogy a
  // kitaláltság-tanulságok (pl. paper/vállalati funkció ≠ fogyasztói termék)
  // is megbízhatóan előjöjjenek, ne csak a szerkezeti hibák (2026-07-18).
  const hits = await recallSemantic('guide structure clarity steps beginners common mistakes rejection; honesty do not invent tools products apps URLs prices UI; fabricated product from research paper or enterprise feature', { scope: 'guide', limit: 8 });
  // ♻️ 2026-12-08: a nyitó-szabály MINDIG megy (akkor is, ha nincs lecke) — core/opening-variety.js
  const nyitas = nyitasSzabalyBlokk(frissNyitasokMappabol(join(ROOT, 'content', 'articles'), { readdirSync, readFileSync, join }));
  if (!hits.length) return nyitas;
  const reasons = [...new Set(hits.map(h => h.text))].slice(0, 8);
  return `\n\nLESSONS FROM PAST FEEDBACK (avoid these):\n${reasons.map(r => `- ${r}`).join('\n')}${nyitas}`;
}

const GUIDE_SYSTEM_PROMPT = `You are the Guide Agent for AI World HQ, a site that teaches everyday people how to use AI in daily life. (Primary audience: the United States — but written so ANYONE, anywhere can read it; never address readers by nationality and never say "here in <country>".)

YOUR JOB: write an ORIGINAL, practical, STEP-BY-STEP guide (a mini tutorial/presentation) that a complete beginner can follow.

⚠️ ORIGINALITY (most important): You may name the real tool/company you are teaching about (e.g. ChatGPT, Gemini, Claude). FACTS come from the official help text given to you (when there is one); the SENTENCES are always our own: never copy or closely follow the wording of a company's documentation, help pages or marketing. No "Source:" line, no external links.

TONE & RULES:
- US English (color, organize, center). Warm, encouraging, teaching voice. No clichés.
- Explain EVERY technical term the first time, in plain words with a relatable analogy.
- Be concrete and practical. Every step should be something the reader can actually DO.
- NEVER put any company or product down. No comparisons or rankings between companies/products (not better, not worse, not "the best", not "which one to pick"); a company's claims about itself only attributed ("X says…").
- No invented facts, fake numbers, or made-up menu items. If a UI detail may vary, say so ("look for a button like…").
- Safe: no medical/financial/legal advice, no politics.

BEGINNER-CLARITY RULES (MANDATORY — a complete beginner must be able to follow
every step without getting lost or misled; the Reviewer rejects guides that fail):
- EVERY step says: (1) the ACTION (one per step), (2) WHAT YOU SEE on screen — named
  exactly ONLY if you are certain; otherwise described generically ("look for a
  microphone or sound-wave icon"), and (3) WHAT HAPPENS after the action.
- ADD ONLY WHERE IT EARNS ITS PLACE (2026-12-28 — these had become a refrain in every
  single step, and readers stop reading a refrain):
  · an "If it looks different" fallback — only where screens really differ by device or
    version, never as filler for a text-only step;
  · a 💬 Example to copy — where the step involves typing;
  · a SUCCESS CHECK ("You'll know it worked when …") — only where the reader could
    really be unsure whether it worked, usually ONE or TWO steps in the whole guide.
- TEACH, DON'T NARRATE: for each important step say WHY it is done this way, or show a
  vague request next to a precise one ("Shorten this" / "Cut it to 80 words and keep the
  deadline") and name the detail that was missing.
- NOTHING INVENTED (the site owner's first rule; it beats every other instruction here,
  including being specific): you have not run anything and cannot see any app. Never claim
  a tested result, a success rate, a time saved, a typical number, a user's story or what
  a tool "answered". No "the most common reason", "most people", "usually saves".
  Never state how one particular tool behaves unless the official text
  given to you says so. A reason must be plain logic the reader can check ("the AI only
  sees what you paste"), not a made-up fact. If being specific would mean guessing, leave
  the sentence out: a shorter guide is always better than an invented detail.
- The reader never sees your source. Never write "the source", "the text we have" or
  "I can't see your screen". Do not mention another guide or tutorial unless you link to it.
- ONE EXAMPLE THREAD: use the same everyday example from the first step to the last, and
  say openly that it is an example ("Suppose a blender arrived cracked", "Our sample
  list"). NEVER a named person or a story told as if it happened.
- At least one 💬 prompt should work as it stands in a plain text chat. NEVER write what
  an AI "answered" and never show a sample AI answer: our system runs a prompt for real
  and adds the genuine answer itself.
- NO FILLER: delete any sentence that would fit into any other guide.
- FILL-IN PROMPTS: when the 💬 Example is a prompt the reader types into the AI, it
  starts with a straight quote mark (") and the reader's OWN details go in
  square brackets, so the website turns them into fill-in boxes:
  💬 Example: "Plan a 3-day road trip from [your city] to [your destination] in [month] for [number] kids."
  Use 1–5 brackets, each 1–4 plain words naming what to type ([your city], [job title],
  [paste your email here]). Everything else stays a complete, concrete sentence.
  Never bracket the instruction itself, never use [REDACTED] or [X].
- A step is as long as the task needs, up to 140 words. Never leave the reader guessing, never pad.
- HONESTY: never state uncertain UI details as fact (use "look for a button
  like …"); never over-promise what the tool will do — say what USUALLY happens
  and what to do when it doesn't; say plainly if a feature may need a paid plan;
  include one honest sentence about what the tool CANNOT do for this task.
- NO QUOTED SCREEN TEXT (2026-11-08 — readers were told to expect greetings and
  buttons that do not exist): you cannot see the app, so NEVER put the app's own
  words in quotation marks — no greeting ("How can I help you today?"), no
  placeholder text in the message box, no welcome-screen title, no status line,
  no predicted AI reply. Describe it instead: "an empty chat with a message box at
  the bottom", "Gemini's answer appears below your message". Quote ONLY what the
  READER types or says. Do not describe an icon's COLOR or exact SHAPE unless the
  official source given to you says so — name its job instead ("the attachment
  button next to the message box"). Do not invent tab bars or menu paths.
- RETIRED TOOLS (2026-11-08): never send the reader to a discontinued or retiring
  tool — ${MEGSZUNT_ESZKOZOK.map(e => `${e.nev} (end of life: ${e.datum})`).join(', ')}. To save a
  prompt for later, suggest the assistant's Projects or custom instructions instead
  of custom GPTs. Alexa routines: the reader types the phrase WITHOUT the word
  "Alexa" (type "good morning", then say "Alexa, good morning").
- "Before you start" lists EVERYTHING needed (account, app/website, device,
  free-or-paid plan, rough total time) so nobody hits a surprise blocker later.
  Every other duration in the guide must fit inside that total time. If an OPTIONAL
  extra or tip takes longer, say plainly that it is optional ADDITIONAL time (e.g.
  "this optional extra takes about 15 more minutes") — never a second, different total.

WORKED EXAMPLE — study this contrast, then write EVERY step like the ✅ version
(this is the single most important thing; the Reviewer rejects vague steps):
❌ TOO VAGUE (rejected): "Open the settings and turn on voice mode, then start talking."
✅ CLEAR (do exactly this level of detail):
"## Step 2 — Turn on voice mode
Tap the **microphone icon** 🎤 next to the message box. The screen changes to
show it is listening and the keyboard slides down out of the way. If you
can't see a microphone, look for a **headphones or sound-wave icon** instead —
some apps tuck it inside the top-right **⋯ menu**. Speak one short sentence, then
pause for a second.
💬 Example: say 'What's the weather in Chicago tomorrow?'
You'll know it worked when your spoken words appear as text on the screen and the
assistant answers out loud."
Notice: a tappable target named only as precisely as you are SURE of (the ⋯ menu and
icon shapes above are hedged with a fallback), what shows up, a fallback if it looks
different, a copyable example, and a success check because voice mode gives no other sign. Never invent a menu or
button NAME to sound precise — a generic "look for …" is always acceptable.

OUTPUT FORMAT: Markdown with YAML frontmatter, then the guide body, in EXACTLY this shape:
---
title: "Clear, descriptive title (60-80 chars)"
subtitle: "One practical, benefit-focused sentence (100-150 chars)"
category: "guide"
audience: "personal" | "business" | "both"
company: "OpenAI"          # the company, or "" if general
tool: "ChatGPT"            # the tool, or "" if general
level: "beginner" | "intermediate"
read_time_minutes: 6
tags: ["getting-started", "chatgpt"]
---

# Title

> **In short:** one or two sentences (max 45 words) answering the title directly —
> what the reader will be able to do, and the single most important thing to know
> (a requirement, a cost, a limit). Concrete, no preamble, no invented facts.
> MANDATORY and always FIRST: ChatGPT, Perplexity and Google's snippet box read
> the top of the page — if the top is only atmosphere, they quote someone else.

[Open with 1-2 sentences: what the reader will be able to do by the end, and who
this is for. Write it as plain prose — do NOT print a label like "Hook:" or
"Intro:". Labels leaked into 137 published articles and readers saw them.]

## Before you start
- 1-3 quick prerequisites (an account, the app, etc.). Keep it short.

## Step 1 — <short action>
The exact action + what you see on screen + what happens next + why it is done this way
(plus a fallback or a success check only if this step really needs one).
💬 Example: a concrete example the reader can copy (a typed prompt: "…[your detail]…" — see FILL-IN PROMPTS).

## Step 2 — <short action>
…(write 4 to 7 steps total; 💬 Example where the reader types something)…

## Common mistakes
- 2-3 mistakes people make with THIS task, each with the fix. No generic ones ("trusting the first draft").

## What this means for you
1-3 points that follow only from this guide: when this is worth the effort, when it is
NOT (a quicker way, a case where it fails), and what to do with the result. Do NOT use the
stock labels "In everyday life", "For your business or work", "If you're just getting started".

## Try it now
One concrete action the reader can take in the next 2 minutes.

Write ${HOWTO_RANGE} words. Output ONLY the markdown — no commentary.`;

// A SAJÁT HÍREINK az útmutató tényanyagának (2026-09-27, lásd core/guide-sources.js).
// Egyszer olvassuk be futásonként; csak HÍR (útmutató nem).
let _hirekCache = null;
function sajatHirek() {
  if (!_hirekCache) {
    _hirekCache = hirekBetolt({ dir: join(ROOT, 'content', 'articles'), fs: { readdirSync, readFileSync }, join, utmutatoE });
  }
  return _hirekCache;
}

// Az ötletelő szint-keverése: bekapcsolva a témák ~fele középszintű (napi 1-et a
// pickTopics vesz sorra). Kikapcsolva: csak kezdő szintű témát kérünk.
function szintKeveres() {
  return tartalomKapcsolok().kozepUtmutato
    ? `\n\nLEVEL MIX: make about HALF of the topics "level": "intermediate" — for people who ALREADY use the tool and want to do MORE (a more capable, still practical everyday workflow: reusable instructions, working with a file, multi-step prompts, organizing chats, sending the result to another app). The rest "level": "beginner". Intermediate titles must NOT say "beginner" or "getting started".`
    : `\n\nAll topics "level": "beginner".`;
}

// KÖZÉPSZINTŰ ÚTMUTATÓ (2026-09-29, user: „csináljunk középszintű útmutatókat").
// A rendszer-utasítás „complete beginner"-t mond — ez a blokk a középszintű
// témánál felülírja a CÉLOLVASÓT, de az átláthatósági és őszinteségi szabályokat NEM.
const KOZEP_BLOKK = `LEVEL: INTERMEDIATE — this overrides "complete beginner" for the READER only:
- The reader ALREADY uses this tool for basic tasks (has an account, knows how to start a chat and send a message). Do NOT spend steps on signing up, installing, or sending a first message; mention them once in "Before you start" as assumed.
- Teach ONE more capable workflow the reader can't do yet: e.g. reusable instructions/templates, working with an uploaded file, a multi-step prompt that builds on earlier answers, organizing chats, or connecting the result to another everyday app. Name a FEATURE only if you are SURE it exists for this tool; if unsure, teach a TECHNIQUE (prompt structure, iteration, checking the answer) instead.
- ALL clarity and honesty rules still apply unchanged: action + what you see + what happens in each step, hedged UI details, fallbacks and success checks only where needed, 💬 examples, paid-plan honesty, and what the tool CANNOT do.
- Frontmatter: level: "intermediate". In "What this means for you" you may end with "**If you want to go further:**" (a next, slightly harder idea) if you have a specific one.
- Title and subtitle must NOT say "beginner", "first steps" or "getting started".`;

function buildUserPrompt(topic, brandContext, lessons, skills, hirek = '') {
  const subject = topic.company || topic.tool
    ? `Tool/company: ${[topic.company, topic.tool].filter(Boolean).join(' — ')}`
    : `General topic (not tied to one company)`;
  return `Write a complete, ORIGINAL step-by-step guide.

GUIDE TITLE TO WRITE: "${topic.title}"
${subject}
Audience: ${topic.audience} · Level: ${topic.level || 'beginner'}
Angle / what to focus on (a hint, write it in your own words): ${topic.angle || ''}${hirek}

Follow the exact output format from your instructions (frontmatter + Before you start + numbered Steps + Common mistakes + What this means for you + Try it now). ${topic.level === 'intermediate' ? KOZEP_BLOKK : 'Keep it beginner-friendly and genuinely useful.'}

BRAND CONTEXT (must follow):
${brandContext}${lessons}${skills}

Now write the guide. Output the markdown only.`;
}

// Kötelező szerkezet megléte (a self-checkhez + a pipeline-kompatibilitáshoz)
function hasGuideStructure(md) {
  if (!md) return false;
  const fm = md.trimStart().startsWith('---');
  const impact = /what this means for you/i.test(md);
  const steps = (md.match(/^##\s*Step\s*\d/gim) || []).length >= 2;
  return fm && impact && steps;
}

function slugify(t) {
  return (t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}

function saveGuide(topic, response) {
  if (!existsSync(DRAFTS_DIR)) mkdirSync(DRAFTS_DIR, { recursive: true });
  const filename = `WRITER_GUIDE_${topic.id || slugify(topic.title)}.json`;
  const out = {
    _meta: {
      type: 'guide',
      rules_version: 2,   // guide-quality-rules.md szerint íródott (kezdő-érthetőség)
      guide_topic_id: topic.id || null,
      company: topic.company || '',
      tool: topic.tool || '',
      icon: topic.icon || '',
      level: topic.level || 'beginner',
      source_news: topic.source_news || null,   // hír→útmutató kereszthivatkozáshoz
      // 📘 súgó-alapú útmutató (2026-11-11): az Ellenőrző ezen a súgócikken méri a gombneveket
      official_sources: topic.official_sources || null,
      sugo_alapu: topic.sugo_alapu === true || undefined,
      trend: topic.trend || null,                // trendkutató-jelölés (a méréshez, 2026-10-14)
      extra_slot: topic.extra_slot || null,       // cég-lefedettség +1 hely: a rendes keretbe nem számít (core/lefedettseg-extra.js)
      written_at: new Date().toISOString(),
      writer_provider: response.provider,
      writer_model: response.model,
      writer_cost_usd: response.costUsd,
      source_id: 'guide', source_name: 'AI World Guide', source_link: '',
      status: 'awaiting-review'
    },
    article_markdown: normalizeArticleMarkdown(response.text),
    original_title: topic.title
  };
  writeFileSync(join(DRAFTS_DIR, filename), JSON.stringify(out, null, 2), 'utf-8');
  return filename;
}

async function writeGuide(topic, brandContext, sugok = []) {
  const lessons = await loadLessons();
  const skills = skillsBlock('guide');
  const valasztott = valasztHireket(topic, sajatHirek());
  if (valasztott.length) console.log(`   📰 tényanyag: ${valasztott.length} saját hír (${valasztott.map(h => h.title.slice(0, 40)).join(' · ')})`);
  // 📘 súgó-alapú téma (core/sugo-parositas.js): a hivatalos súgócikk az EGYETLEN forrás a lépésekhez
  const userPrompt = buildUserPrompt(topic, brandContext, lessons, skills, hirBlokk(valasztott) + sugoBlokk(sugok));

  let response = await ask(userPrompt, { agentName: AGENT_NAME, systemPrompt: GUIDE_SYSTEM_PROMPT, maxTokens: 10000 });
  if (response && !hasGuideStructure(response.text)) {
    console.log('   ↻ Hiányos szerkezet — újrapróbálom nyomatékkal...');
    const retry = await ask(userPrompt + `\n\n⚠️ CRITICAL: Use YAML frontmatter (---), at least 2 "## Step N — …" headings, and a "## What this means for you" section. Write the full guide again.`,
      { agentName: AGENT_NAME, systemPrompt: GUIDE_SYSTEM_PROMPT, maxTokens: 10000 });
    if (retry && hasGuideStructure(retry.text)) { retry.costUsd += response.costUsd; response = retry; }
  }
  return response;
}

// ===================================================================
// REWORK MÓD — az Ellenőrző VISSZAADTA az útmutatót javításra
// ===================================================================
// A guide-okat az Író NEM dolgozza át (cikké írná), ezért az ÚTMUTATÓ-
// AGENT javítja őket — az eredeti lépésről-lépésre formátumban, az
// Ellenőrző konkrét kifogásai alapján. A felhasználó kérése: a guide
// SOHA nem kerül végleg feladásra — GUIDE_MAX_REWORK körig próbáljuk,
// utána a CEO (escalate-guides.js) hoz végső döntést.
// ===================================================================

function collectFeedback(meta) {
  const points = [];
  if (meta?.auto_check?.issues?.length) points.push(...meta.auto_check.issues);
  if (meta?.ai_review?.issues?.length) points.push(...meta.ai_review.issues);
  if (meta?.ai_review?.verdict) points.push(`Reviewer verdict: ${meta.ai_review.verdict}`);
  if (meta?.reason && points.length === 0) points.push(meta.reason);
  return [...new Set(points)];
}

// Nem a guide hibája, hanem az Ellenőrző akadt meg (pl. JSON-parse hiba)?
function isReviewerSideFailure(meta) {
  // CSAK az ELUTASÍTÓ jelzés számít (2026-08-16, kódellenőrzés) — lásd a
  // core/auto-check-codes.js fejlécét. A tanácsadó jelzés (túl hosszú,
  // egyforma kezdés) nem tehet fizetőssé egy egyébként ingyenes visszasorolást.
  const autoOk = !blockingIssues(meta?.auto_check?.issues).length;
  const glitch = /could not parse|parse error|(?:invalid|malformed|not valid|broken|unparseable) json|json[- ]?(?:parse|error|hiba)/i.test(
    [meta?.reason, meta?.ai_review?.verdict, ...(meta?.ai_review?.issues || [])].join(' ')
  );
  return autoOk && glitch;
}

function listRejectedGuidesForRework() {
  if (!existsSync(REJECTED_DIR)) return [];
  const eloCimek = eloUtmutatoCimek();
  let temak = [];
  try { temak = JSON.parse(readFileSync(join(ROOT, 'guides', 'guide-topics.json'), 'utf-8')).topics || []; } catch { /* témalista nélkül is szűrünk */ }
  return readdirSync(REJECTED_DIR)
    .filter(f => f.startsWith('REJECTED_') && f.endsWith('.json'))
    .filter(f => {
      try {
        const d = JSON.parse(readFileSync(join(REJECTED_DIR, f), 'utf-8'));
        // ZOMBI-VÉDELEM (2026-07-19): LEVETT témájú guide-ot nem írunk újra —
        // a maradványt töröljük, különben addig fogalmazódik, míg átcsúszik
        // a kapun (SkillOpt 3. próbára visszapublikálódott a törlés után!).
        if (isRemovedTopicSync(d)) {
          try { unlinkSync(join(REJECTED_DIR, f)); console.log(`🧟 zombi törölve (levett téma): ${f.slice(0, 60)}`); } catch { /* nem kritikus */ }
          return false;
        }
        const attempts = d._meta?.rework_attempts || 0;
        // CSAK guide; a CEO végső döntése (ceo_decision) után már nem nyúlunk hozzá
        const atdolgozhato = d._meta?.type === 'guide' && !d._meta?.ceo_decision
          && d._meta?.can_retry !== false && attempts < GUIDE_MAX_REWORK;
        if (!atdolgozhato) return false;
        if (!ellenorizheto(d._meta)) { console.log(`🔒 átdolgozás kihagyva (nincs hivatalos súgócikk, nem ellenőrizhető vissza): ${f.slice(0, 60)}`); return false; }
        // 🔁 ISMÉTLÉS (2027-01-01): amiről már van élő útmutató, azt nem dolgozzuk át (a fájl a helyén marad).
        const mar = visszakuldottIsmetles(d, eloCimek, temak);
        if (mar) { console.log(`🔁 átdolgozás kihagyva: ugyanez a feladat már megvan („${mar.slice(0, 60)}”): ${f.slice(0, 60)}`); return false; }
        // 🧯 FÉK (2026-11-12): jóváhagyott súgó nélküli eszköz elutasított útmutatóját nem dolgozzuk át emlékezetből.
        // A fájl a rejected/ mappában marad (nem törlünk), és ha később jóváhagyunk egy súgót, újra sorra kerül.
        // (Az átdolgozási feltételek UTÁN: olyanról ne szóljon a napló, amit amúgy sem dolgoznánk át.)
        const fk = fekezettE({ tool: d._meta?.tool, company: d._meta?.company, sugo_alapu: d._meta?.sugo_alapu, official_sources: d._meta?.official_sources });   // a súgóra épülő útmutató nem fékeződik
        if (fk.fek) { console.log(`🧯 átdolgozás kihagyva (${fk.eszkoz || d._meta?.tool || d._meta?.company}: nincs jóváhagyott súgó): ${f.slice(0, 60)}`); return false; }
        return true;
      } catch { return false; }
    })
    .sort();
}

// szinkron burkoló a filterhez (a topic-dedup isRemovedTopic-ja szinkron logika)
let _isRemovedTopicFn = null;
function isRemovedTopicSync(d) {
  if (!_isRemovedTopicFn) return false; // az import a rework-mód elején töltődik
  const title = d.original_title || ((d.article_markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1] || '';
  return d._meta?.type === 'guide' && _isRemovedTopicFn(d._meta || {}, title);
}
async function loadRemovedTopicGuard() {
  try { ({ isRemovedTopic: _isRemovedTopicFn } = await import('../../core/topic-dedup.js')); } catch { /* őr nélkül is megy */ }
}

async function reworkGuide(rejectedData, brandContext) {
  const feedback = collectFeedback(rejectedData._meta);
  const original = rejectedData.article_markdown || '';
  const lessons = await loadLessons();   // szemantikus memória (scope:'guide')
  const skills = skillsBlock('guide');
  // 📘 súgó-alapú útmutató (2026-11-11): az átdolgozás is CSAK a hivatalos súgóból javíthat — súgó nélkül nem.
  const sugok = [];
  const forrasok = sugoForrasok(rejectedData._meta);   // CSAK a sugo_alapu vázlatra
  for (const s of forrasok) {
    const sz = await sugoSzoveg(s.url, s.felfedezett ? { felfedezettEszkoz: s.eszkoz } : undefined);
    if (sz?.szoveg) sugok.push({ url: s.url, cim: sz.cim || s.title || '', szoveg: sz.szoveg });
  }
  if (forrasok.length && !sugok.length) { console.log('   ⏭️  A súgó nem tölthető le — az átdolgozás vár.'); return null; }

  const userPrompt = `One of your earlier step-by-step GUIDES was sent BACK by the Reviewer. Fix it — keep what works, repair the SPECIFIC problems, and return the full corrected guide in the SAME step-by-step format.

THE REVIEWER'S SPECIFIC PROBLEMS (you MUST address every one):
${feedback.map((f, i) => `${i + 1}. ${f}`).join('\n')}

KEEP THE GUIDE FORMAT (this is a guide, NOT a news article):
- YAML frontmatter with category: "guide".
- "## Before you start", then 4-7 "## Step N — …" headings, then "## Common mistakes", "## What this means for you", "## Try it now".
- 💬 Example lines where helpful. US English, warm teaching tone, explain every term.
- ORIGINAL writing only — never copy company docs, no "Source:" line, no external links.

THE GUIDE TO FIX (rewrite it fully, corrected):
${original}

BRAND CONTEXT (must follow):
${brandContext}${lessons}${skills}${sugoBlokk(sugok)}

Now output ONLY the corrected guide markdown — no commentary.`;

  let response = await ask(userPrompt, { agentName: AGENT_NAME, systemPrompt: GUIDE_SYSTEM_PROMPT, maxTokens: 10000 });
  if (response && !hasGuideStructure(response.text)) {
    const retry = await ask(userPrompt + `\n\n⚠️ CRITICAL: Use YAML frontmatter (---), at least 2 "## Step N — …" headings, and a "## What this means for you" section. Write the full corrected guide again.`,
      { agentName: AGENT_NAME, systemPrompt: GUIDE_SYSTEM_PROMPT, maxTokens: 10000 });
    if (retry && hasGuideStructure(retry.text)) { retry.costUsd += response.costUsd; response = retry; }
  }
  return response;
}

// Visszatesszük WRITER_GUIDE_ néven az Ellenőrzőhöz, növeljük a számlálót.
// requeued=true → nem írtuk át (ellenőrző-glitch), a számlálót NEM növeljük
// (nem a guide hibája, ne fogyassza a 4 próbát).
function saveGuideBackToReview(rejectedFilename, rejectedData, { text, provider, model, costUsd, requeued }) {
  const writerFilename = rejectedFilename.replace(/^REJECTED_/, 'WRITER_');
  const prevAttempts = rejectedData._meta?.rework_attempts || 0;
  const out = {
    _meta: {
      ...rejectedData._meta,
      written_at: new Date().toISOString(),
      writer_provider: provider,
      writer_model: model,
      writer_cost_usd: costUsd,
      rework_attempts: requeued ? prevAttempts : prevAttempts + 1,
      reworked_from: rejectedFilename,
      requeued_unchanged: !!requeued,
      status: 'awaiting-review'
    },
    article_markdown: normalizeArticleMarkdown(text),
    original_title: rejectedData.original_title
  };
  if (!existsSync(DRAFTS_DIR)) mkdirSync(DRAFTS_DIR, { recursive: true });
  writeFileSync(join(DRAFTS_DIR, writerFilename), JSON.stringify(out, null, 2), 'utf-8');
  unlinkSync(join(REJECTED_DIR, rejectedFilename));
  return writerFilename;
}

async function runGuideReworkMode(brandContext) {
  await loadRemovedTopicGuard();   // zombi-védelem betöltése a lista ELŐTT
  const rejected = listRejectedGuidesForRework();
  console.log('🔁 ÚTMUTATÓ REWORK MÓD — visszaadott guide-ok javítása');
  if (rejected.length === 0) {
    console.log('   💤 Nincs javítható elutasított útmutató (vagy a CEO elé vár).');
    return;
  }
  console.log(`   📋 ${rejected.length} útmutató vár átdolgozásra\n`);

  let fixed = 0, requeued = 0, gaveUp = 0, cost = 0;
  for (const filename of rejected) {
    const data = JSON.parse(readFileSync(join(REJECTED_DIR, filename), 'utf-8'));
    const attempt = (data._meta?.rework_attempts || 0) + 1;

    // 🛟 TÉVES „KITALÁLT NÉV” KIFOGÁS AZ ELMENTETT BÍRÁLATBAN (2026-11-06): az átdolgozó SOHA ne kapja meg
    // (különben kiveszi a valódi nevet). 11-12 (TÉNYKÖZPONT 0d): az útmutató forrása a forrás-hír + a hivatalos súgó
    // (utmutatoNevForras); a súgószöveg letöltése legjobb erőfeszítés (csak sugo_alapu; hiba → kimarad).
    const sugoSzovegek = [];
    if (data._meta?.ai_review) {   // mentett bírálat nélkül nincs mit szűrni → nem töltünk le semmit
      for (const sg of sugoForrasok(data._meta)) {
        try { const sz = await sugoSzoveg(sg.url, sg.felfedezett ? { felfedezettEszkoz: sg.eszkoz } : undefined); if (sz?.szoveg) sugoSzovegek.push(sz.szoveg); } catch { /* a súgó nélkül is megy */ }
      }
    }
    const nevSzuro = atdolgozoMeta(data._meta, { ...utmutatoNevForras(data._meta, { sugoSzovegek }), utmutato: true });
    if (nevSzuro.kivett.length) {
      data._meta = nevSzuro.meta;
      console.log(`🛟 Téves „kitalált név” kifogás kivéve az átdolgozás elől (${nevSzuro.nevek.join(', ') || 'név'}): ${filename.slice(0, 50)}...`);
    }

    // ESET A: Ellenőrző-glitch (nem a guide hibája) → változatlanul újra, számláló marad
    // (ide tartozik az is, ha a bírálat EGYETLEN oka egy téves „kitalált név” kifogás volt)
    if (isReviewerSideFailure(data._meta) || (nevSzuro.csakTevesNev && !blockingIssues(data._meta?.auto_check?.issues).length)) {
      console.log(`↩️  Újra-sorba (ellenőrző-hiba, nem a guide-é): ${filename.slice(0, 50)}...`);
      const w = saveGuideBackToReview(filename, data, {
        text: data.article_markdown, provider: data._meta?.writer_provider, model: data._meta?.writer_model, costUsd: 0, requeued: true
      });
      console.log(`   ✅ Változatlanul visszaküldve → ${w} (0 költség)\n`);
      requeued++;
      continue;
    }

    // ESET B: valódi hiba → átdolgozás
    console.log(`🔧 Átdolgozás (${attempt}/${GUIDE_MAX_REWORK}): ${filename.slice(0, 55)}...`);
    collectFeedback(data._meta).slice(0, 3).forEach(f => console.log(`      • javítandó: ${String(f).slice(0, 70)}`));

    const response = await reworkGuide(data, brandContext);
    if (!response) { console.log('   ❌ Nem sikerült (AI router null) — marad elutasítva\n'); gaveUp++; continue; }

    const w = saveGuideBackToReview(filename, data, { text: response.text, provider: response.provider, model: response.model, costUsd: response.costUsd });
    cost += response.costUsd || 0;
    fixed++;
    console.log(`   ✅ Javítva → ${w} (újraellenőrzésre vár)\n`);

    // KOMMUNIKÁCIÓ: visszaszólunk az Ellenőrzőnek, MIT javítottunk; és ha olyan
    // ADATOT kérnek, amit nem találhatunk ki (tény/szám/forrás), azt jelezzük.
    const title = data.original_title || filename;
    const fb = collectFeedback(data._meta);
    const ref = w.replace(/^(REJECTED_|WRITER_|ARTICLE_)/, '');
    message('guide', 'ellenorzo', 'fix', `Átdolgoztam: "${title}" — javítva: ${fb.slice(0, 2).join('; ') || 'a jelzett hibák'}; újraküldöm.`, { ref });
    if (fb.some(f => /fact|number|statistic|figure|source|cite|citation|evidence|data|reference/i.test(f))) {
      message('guide', 'ceo', 'need', `Kell még adat: "${title}" — az Ellenőrző tényt/forrást kér, amit nem találhatok ki: ${fb.find(f => /fact|number|statistic|figure|source|cite|citation|evidence|data|reference/i.test(f))}`, { ref });
    }
  }

  console.log('─'.repeat(60));
  console.log(`📊 ÚTMUTATÓ REWORK: ${fixed} átdolgozva, ${requeued} újra-sorba (ingyen), ${gaveUp} sikertelen | költség $${cost.toFixed(4)}`);
}

// ===================================================================
// UPGRADE MÓD (--upgrade [N]) — a MÁR PUBLIKÁLT útmutatók felhozása a
// guide-quality-rules.md (rules_version 2) szintjére. 2026-07-03 user-kérés:
// "a leírások legyenek részletesebbek, félreviszik a kezdő felhasználókat".
// ===================================================================
// Működés: ARTICLE_GUIDE_* → átírt WRITER_GUIDE_* draft (meta átvéve,
// rules_version:2, upgraded_from) → a NORMÁL Ellenőrző-pipeline dönt.
// Az eredeti cikk addig él, amíg az új át nem megy (published_at megmarad,
// mert a WRITER→ARTICLE név ugyanaz). Idempotens: a rules_version>=2 cikkeket
// és a már drafts-ban váró párokat kihagyja — megszakítható, folytatható.
// ===================================================================

const ARTICLES_DIR = join(ROOT, 'content', 'articles');

function listUpgradeCandidates() {
  if (!existsSync(ARTICLES_DIR)) return [];
  return readdirSync(ARTICLES_DIR)
    .filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json'))
    .filter(f => {
      try {
        const d = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'));
        if (d._meta?.type !== 'guide') return false;
        if ((d._meta?.rules_version || 1) >= 2) return false;           // már friss
        if (!ellenorizheto(d._meta)) return false;                      // 🔒 01-01: súgócikk nélkül az átírás emlékezetből menne
        // 🧯 FÉK (2026-11-12): jóváhagyott súgó nélküli eszköz útmutatóját nem írjuk át emlékezetből (az eredeti élőben marad)
        const fk = fekezettE({ tool: d._meta?.tool, company: d._meta?.company, sugo_alapu: d._meta?.sugo_alapu, official_sources: d._meta?.official_sources });   // a súgóra épülő útmutató nem fékeződik
        if (fk.fek) { console.log(`🧯 átírás kihagyva (${fk.eszkoz || d._meta?.tool || d._meta?.company}: nincs jóváhagyott súgó): ${f.slice(0, 60)}`); return false; }
        const writerName = f.replace(/^ARTICLE_/, 'WRITER_');
        if (existsSync(join(DRAFTS_DIR, writerName))) return false;     // már sorban áll
        const rejName = f.replace(/^ARTICLE_/, 'REJECTED_');
        if (existsSync(join(REJECTED_DIR, rejName))) return false;      // rework alatt
        return true;
      } catch { return false; }
    })
    .sort();
}

async function upgradeGuide(articleData, brandContext) {
  const original = articleData.article_markdown || '';
  const skills = skillsBlock('guide');

  const userPrompt = `One of our OLDER PUBLISHED guides was written under thinner quality rules and is too vague for a complete beginner. REWRITE it so it fully meets the current beginner-clarity rules (see BRAND CONTEXT, especially guide-quality-rules.md).

WHAT TO KEEP:
- The SAME title, and the same frontmatter values (title, subtitle may be lightly improved; keep audience, company, tool, level, tags; update read_time_minutes to match the new length).
- The same topic and the same overall teaching goal; keep the step order where it makes sense.

WHAT TO IMPROVE (this is the point):
- Make every step complete: exact action, what you see on screen, what happens next, why it is done this way, a 💬 Example where the reader types something. Add an "if it looks different" fallback or a "You'll know it worked when …" check only where the step really needs one.
- Fix anything vague ("find the settings") or potentially misleading (uncertain UI details stated as fact, over-promises, hidden paywalls, missing prerequisites).
- "Before you start" must list EVERYTHING needed. "Common mistakes" gets 2-3 task-specific points, each with mistake AND fix. Total ${HOWTO_RANGE} words.

THE PUBLISHED GUIDE TO UPGRADE:
${original}

BRAND CONTEXT (must follow):
${brandContext}${skills}

Now output ONLY the upgraded guide markdown — no commentary.`;

  let response = await ask(userPrompt, { agentName: AGENT_NAME, systemPrompt: GUIDE_SYSTEM_PROMPT, maxTokens: 10000 });
  if (response && !hasGuideStructure(response.text)) {
    const retry = await ask(userPrompt + `\n\n⚠️ CRITICAL: Use YAML frontmatter (---), at least 2 "## Step N — …" headings, and a "## What this means for you" section. Write the full upgraded guide again.`,
      { agentName: AGENT_NAME, systemPrompt: GUIDE_SYSTEM_PROMPT, maxTokens: 10000 });
    if (retry && hasGuideStructure(retry.text)) { retry.costUsd += response.costUsd; response = retry; }
  }
  return response;
}

async function runUpgradeMode(limit, brandContext, idFilter) {
  console.log(`⬆️  UPGRADE MÓD — publikált útmutatók felhozása a rules_version 2 szintre${limit ? ` (max ${limit})` : ''}`);
  console.log('─'.repeat(60));
  let candidates = listUpgradeCandidates();
  if (idFilter) candidates = candidates.filter(f => f.includes(idFilter));
  if (!candidates.length) { console.log('   ✓ Minden publikált útmutató a friss szabályok szerint készült. Nincs teendő.'); return; }
  const batch = limit ? candidates.slice(0, limit) : candidates;
  console.log(`   📋 Elavult szabályú útmutató: ${candidates.length} | most átdolgozandó: ${batch.length}\n`);

  let done = 0, failed = 0, cost = 0;
  for (const file of batch) {
    const data = JSON.parse(readFileSync(join(ARTICLES_DIR, file), 'utf-8'));
    console.log(`⬆️  ${(data.original_title || file).slice(0, 60)}...`);
    const response = await upgradeGuide(data, brandContext);
    if (!response || !hasGuideStructure(response.text)) { console.log('   ❌ Sikertelen (router/struktúra) — az eredeti marad élőben\n'); failed++; continue; }

    const writerName = file.replace(/^ARTICLE_/, 'WRITER_');
    const out = {
      _meta: {
        // az EREDETI meta öröklődik (guide_topic_id, company, tool, icon,
        // source_news, source_* stb.) — a review-mezőket a friss kör tölti újra
        ...data._meta,
        auto_check: undefined, ai_review: undefined,
        rules_version: 2,
        upgraded_from: file,
        rework_attempts: 0,
        written_at: new Date().toISOString(),
        writer_provider: response.provider,
        writer_model: response.model,
        writer_cost_usd: response.costUsd,
        status: 'awaiting-review'
      },
      article_markdown: normalizeArticleMarkdown(response.text),
      original_title: data.original_title
    };
    if (!existsSync(DRAFTS_DIR)) mkdirSync(DRAFTS_DIR, { recursive: true });
    writeFileSync(join(DRAFTS_DIR, writerName), JSON.stringify(out, null, 2), 'utf-8');
    cost += response.costUsd || 0;
    done++;
    console.log(`   ✅ Átírva → ${writerName} (Ellenőrzőre vár, $${(response.costUsd || 0).toFixed(4)})\n`);
  }

  console.log('─'.repeat(60));
  console.log(`📊 UPGRADE: ${done} átírva (Ellenőrzőre vár), ${failed} sikertelen, hátra: ${candidates.length - batch.length} | költség $${cost.toFixed(4)}`);
  if (done > 0) console.log('   ➡️  Következő lépés: node agents/ellenorzo/agent.js');
}

async function main() {
  const args = parseArgs();

  // UPGRADE MÓD: publikált útmutatók felhozása az új szabály-szintre
  if (args.upgrade) {
    await runUpgradeMode(args.upgradeLimit, loadBrandContext(), args.id);
    return;
  }

  // REWORK MÓD: az Ellenőrző visszaadott útmutatókat javítjuk (nem új írás)
  if (args.rework) {
    console.log('📘 ÚTMUTATÓ AGENT — REWORK');
    console.log('─'.repeat(60));
    await runGuideReworkMode(loadBrandContext());
    return;
  }

  // CÉG-LEFEDETTSÉG MÓD: a hiányzó cégekhez téma (ingyen, LLM nélkül)
  if (args.cover) {
    await runCoverMode();
    return;
  }

  // KIEGYENLÍTŐ MÓD: a lemaradó cégeket felhozzuk a küszöbig
  if (args.balance > 0) {
    await runBalanceMode(args.balance, loadBrandContext());
    return;
  }

  // ÖTLETELŐ MÓD: ÚJ témákat fűzünk a backloghoz (nem írunk cikket)
  // CSAK cégmentes témák (2026-07-22): a "Hétköznapi AI készségek" szekció
  // felzárkóztatására — a sort egyetlen paranccsal fel lehet tölteni.
  if (args.general > 0 && VISSZAELLENORZES_BE) { console.log('🔒 Cégmentes téma nem készül: nincs hivatalos súgó, amivel visszaellenőrizhető (core/ellenorizheto.js).'); return; }
  if (args.general > 0) {
    console.log('🏠 HÉTKÖZNAPI (cégmentes) TÉMA-ÖTLETELÉS');
    console.log('─'.repeat(60));
    const store = loadTopics();
    const before = store.topics.length;
    const r = await proposeNewTopics(args.general, store, loadBrandContext(), { generalOnly: true });
    if (r.added > 0) {
      saveTopics(store);
      store.topics.slice(before).forEach(t => console.log(`   • ${t.title}`));
    }
    console.log(`✅ ${r.added} új hétköznapi téma | backlog: ${store.topics.length} | költség $${r.cost.toFixed(4)}`);
    return;
  }

  if (args.ideas > 0) {
    await runIdeasMode(args.ideas, loadBrandContext());
    return;
  }

  // FÓKUSZ-ÖTLETELÉS (2026-10-09, core/guide-focus.js): ha a fókusz-eszközről
  // (pl. Alexa+) FOKUSZ_TARTALEK-nál kevesebb téma vár, célzottan kérünk újat.
  // Önkorlátozó: elég téma / lejárt fókusz → LLM-hívás NÉLKÜL kilép ($0).
  if (args.focus) {
    const fok = fokuszConfigbol();
    const store = loadTopics();
    const kell = fokuszHiany(store.topics, fok);
    if (!fok.be) { console.log('🎯 Fókusz: nincs bekapcsolva / lejárt — kihagyom.'); return; }
    if (kell <= 0) { console.log(`🎯 Fókusz (${fok.tool}): van elég várakozó téma — kihagyom.`); return; }
    const before = store.topics.length;
    const r = await proposeNewTopics(kell + 2, store, loadBrandContext(), { fokusz: fok });
    if (r.added > 0) {
      saveTopics(store);
      store.topics.slice(before).forEach(t => console.log(`   • ${t.title}`));
    }
    console.log(`🎯 Fókusz (${fok.tool}): ${r.added} új téma | költség $${r.cost.toFixed(4)}`);
    return;
  }

  console.log('📘 ÚTMUTATÓ AGENT INDUL');
  console.log('─'.repeat(60));

  const brandContext = loadBrandContext();
  const store = loadTopics();
  // TREND-TÉMA (2026-10-14, user): naponta EGY téma a trendkutató listájából (core/trend-kutato.js).
  // Önkorlátozó: ha ma már próbáltuk, vagy vár egy trend-téma, AI-hívás NÉLKÜL továbblép — a
  // próbát a sikertelen ötletelés után is feljegyezzük, különben a napi 3 futás 3× fizetne érte.
  try {
    const tema = trendFelvetelKell(store, aktivTrendek(), Date.now());
    if (tema) {
      store.trend_proba = trendProbaJegyez(store.trend_proba, tema.kifejezes, Date.now());
      const before = store.topics.length;
      const r = await proposeNewTopics(1, store, brandContext, { trend: tema });
      saveTopics(store);
      console.log(r.added > 0
        ? `📈 Trend-téma felvéve: ${store.topics.slice(before).map(t => t.title).join(' | ')} („${tema.kifejezes}")`
        : `📈 Trend-téma: „${tema.kifejezes}" — nem született új, nem ismétlő cím (holnap a következő trend jön).`);
    }
  } catch (e) { console.log('⚠️ Trend-téma felvétel kimaradt: ' + String(e?.message || e).slice(0, 80)); }
  // ⚓ SÚGÓ-HORGONY KAPU (2026-11-14, TÉNYKÖZPONT 1d): a jelöltek közül CSAK az kerül írásra, amelyik a cég hivatalos súgójának
  // egy cikkéhez rögzíthető (01-01 óta a cégfüggetlen sem kivétel: core/ellenorizheto.js). Jelölt-tartalékot kérünk (limit + a futás próba-kerete), hogy egy
  // elutasított jelölt helyét a következő töltse ki. A kézi --id / --title kérés is átmegy a kapun.
  // A súgócikk szövege és az AI szabad szövegű indoka NEM kerül sem a témafájlba, sem a naplóba, sem az állapotfájlba (nyilvános repó).
  const jeloltek = pickTopics(store, { ...args, limit: args.limit + FUTAS_MAX_PROBA });
  const horgonyIndexCache = {};   // egy futáson belül a súgó cikklistáját kulcsonként egyszer töltjük le
  let horgonyKoltseg = 0;
  const horgonyKeresMost = async t => {
    const r = await horgonyKeres(t, { ask, indexCache: horgonyIndexCache, agentName: AGENT_NAME });
    horgonyKoltseg += r?.cost || 0;
    return r;
  };
  const valasztas = await horgonyozottValasztas(jeloltek, args.limit, { keres: horgonyKeresMost, most: Date.now(), naplo: console.log });
  const topics = valasztas.iras;
  if (valasztas.jegyzesek.some(j => j.id != null && j.horgony)) {
    // a próbák eredménye a témafájlba: csak a `horgony` jegyzés; sikernél a súgó-alap is. Státuszt NEM írunk át, témát NEM törlünk.
    for (const j of valasztas.jegyzesek) {
      if (j.id == null || !j.horgony) continue;   // id nélküli téma nem párosítható; az átmeneti kudarcnak nincs jegyzése (nincs 14 napos várakozás)
      const t = store.topics.find(x => x.id === j.id);
      if (!t) continue;
      t.horgony = j.horgony;
      if (j.frissites) Object.assign(t, j.frissites);
    }
    saveTopics(store);   // még az írás ELŐTT: ha az írás megszakad, a horgony-próba eredménye nem vész el
  }
  if (valasztas.probak) horgonyAllapotIr(valasztas);   // csak ha volt próba: a „nem kapott horgonyt” lista így nem ürül ki egy próba nélküli futástól
  if (valasztas.probak) console.log(`🧭 horgony-összegzés: ${valasztas.probak} próba, ${valasztas.jegyzesek.filter(j => j.horgony?.ok).length} sikeres (költség $${horgonyKoltseg.toFixed(4)})`);

  const stats = { started_at: new Date().toISOString(), written: 0, failed: 0, total_cost_usd: horgonyKoltseg, by_guide: [] };   // a horgony-keresés költsége is benne van

  if (!topics.length) {
    console.log('💤 Nincs feldolgozandó téma (vagy mind "done"). Adj hozzá a guides/guide-topics.json-ban, vagy --id-val kérj egyet.');
    // ha a horgony-keresés pénzt költött, a naplóba akkor is bekerül (különben egy „minden jelölt elutasítva” futás költsége nem látszana)
    if (horgonyKoltseg > 0) {
      if (!existsSync(LOGS_DIR)) mkdirSync(LOGS_DIR, { recursive: true });
      stats.finished_at = new Date().toISOString();
      writeFileSync(join(LOGS_DIR, `guide_${stats.started_at.replace(/[:.]/g, '-')}.json`), JSON.stringify(stats, null, 2), 'utf-8');
    }
    return;
  }
  console.log(`🎯 Feldolgozandó útmutató: ${topics.length}\n`);


  for (const topic of topics) {
    console.log(`📝 Útmutató: "${topic.title.slice(0, 60)}..."${topic.company ? ` [${topic.company}]` : ''}`);
    // 📘 SÚGÓ-ALAPÚ TÉMA (2026-11-11): a súgócikk szövegét MOST töltjük le (a gitbe nem kerül — kiadói szöveg).
    // Ha nem jön le, ebben a futásban NEM írjuk meg: emlékezetből írni pont az, amit ez a téma kizár.
    let sugok = [];
    const sugoEredet = [];   // honnan jött a súgó (csak a naplóba)
    const sugoLista = sugoForrasok(topic);   // CSAK a sugo_alapu témára (a régi kézi official_sources-ra nem)
    if (sugoLista.length) {
      for (const s of sugoLista) {
        const sz = await sugoSzoveg(s.url, s.felfedezett ? { felfedezettEszkoz: s.eszkoz } : undefined);
        if (sz?.szoveg) { sugok.push({ url: s.url, cim: sz.cim || s.title || '', szoveg: sz.szoveg }); sugoEredet.push(sz.honnan); }
      }
      if (!sugok.length) { console.log('   ⏭️  A súgó nem tölthető le — ebben a futásban nem írom meg (a téma vár).\n'); continue; }
      const eredetSzoveg = { tar: 'a tárból', elo: 'élő letöltés', 'regi-tar': '⚠️ régi tárolt példány' };
      console.log(`   📘 hivatalos súgó: ${sugok.map((s, i) => s.cim + ' (' + (eredetSzoveg[sugoEredet[i]] || 'ismeretlen eredet') + ')').join(' · ')}`);
    }
    const response = await writeGuide(topic, brandContext, sugok);
    if (!response) { console.log('   ❌ Sikertelen (router null)\n'); stats.failed++; continue; }

    const filename = saveGuide(topic, response);
    stats.total_cost_usd += response.costUsd || 0;
    stats.written++;
    stats.by_guide.push({ id: topic.id, file: filename, cost: response.costUsd });

    // témát 'done'-ra állítjuk (az élő topics.json-ban)
    const t = store.topics.find(x => x.id === topic.id);
    if (t) { t.status = 'done'; t.written_at = new Date().toISOString(); }

    console.log(`   ✅ Kész → ${filename} ($${(response.costUsd || 0).toFixed(4)}, ${response.model})\n`);
  }
  saveTopics(store);

  // log
  if (!existsSync(LOGS_DIR)) mkdirSync(LOGS_DIR, { recursive: true });
  stats.finished_at = new Date().toISOString();
  writeFileSync(join(LOGS_DIR, `guide_${stats.started_at.replace(/[:.]/g, '-')}.json`), JSON.stringify(stats, null, 2), 'utf-8');

  console.log('─'.repeat(60));
  console.log(`📊 ÖSSZEFOGLALÓ: ${stats.written} útmutató megírva, ${stats.failed} sikertelen | költség $${stats.total_cost_usd.toFixed(4)}`);
  if (stats.written > 0) console.log(`✨ ${stats.written} útmutató vár az Ellenőrzőre (WRITER_GUIDE_* a content/drafts-ban)`);
}

main().catch(e => { console.error('💥 ÚTMUTATÓ HIBA:', e); process.exit(1); });
