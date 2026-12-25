// ===================================================================
// CEO AGENT (Orchestrator)
// ===================================================================
//
// FELADAT:
//   Az AI World HQ "főnöke". Nem ír cikket, nem scraping-el.
//   ÖSSZEKÖTI a 3 dolgozó agentet egy működő pipeline-ná:
//
//     RSS Scraper → Író → Ellenőrző → Publikálás
//
//   + ellenőrzi a napi limit-eket (cikkek max, költség max)
//   + naplót készít minden futtatásról
//   + jelentést készít a felhasználónak (később Telegram-ra is)
//
// FUTTATÁS:
//   node agents/ceo/agent.js              -- teljes pipeline
//   node agents/ceo/agent.js --skip-scrape -- csak Író + Ellenőrző
//   node agents/ceo/agent.js --report      -- csak napi jelentés
//   node agents/ceo/agent.js --dry-run     -- mit csinálnék, nem futtat
//
// FŐ ELV:
//   "A CEO felelős a budget-ért és minőségért — nem a mennyiségért."
// ===================================================================

import '../../core/naplo-takaro.js';
import 'dotenv/config';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { spawn } from 'child_process';
import { addTask, setTaskStatus, notify } from '../../core/ops.js';
import { meteredBlocked, budgetStatus } from '../../core/budget.js';
import { hirIroKeret } from '../../core/hir-keret.js';
import { utmutatoKeret } from '../../core/utmutato-keret.js';   // 📘 11-19: az átdolgozandó régi útmutató is foglal helyet
import { extraTemaMa, extraUtmutato } from '../../core/lefedettseg-extra.js';
import { csalasExtraHir, csalasExtraMaradek, CSALAS_EXTRA_NAPI } from '../../core/csalas-figyelo.js';   // 🛡️ 11-24: napi +1 csalás-hely
import { fekezett } from '../../core/fek.js';   // 🧯 2026-11-12 FÉK: a fékezett téma nem számít várakozónak
import { elerhetoTemaDb } from '../../core/tema-elerheto.js';   // ⚓ 2026-11-24: a parkolt téma sem
import { termekExtraMaradek, termekExtraHir, TERMEK_EXTRA_NAPI, nyitottExtraHely, EXTRA_NYITAS_UTC } from '../../core/hir-elsobbseg.js';   // 📰 11-09: +2 hely termékhírnek

// ===================================================================
// SETUP
// ===================================================================

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..', '..');

const ARTICLES_DIR = join(PROJECT_ROOT, 'content', 'articles');
const REJECTED_DIR = join(PROJECT_ROOT, 'content', 'rejected');
const DRAFTS_DIR = join(PROJECT_ROOT, 'content', 'drafts');
const LOGS_DIR = join(PROJECT_ROOT, 'logs');

const CONFIG_PATH = join(PROJECT_ROOT, 'config.json');
const config = JSON.parse(readFileSync(CONFIG_PATH, 'utf-8'));

const LIMITS = config.limits;

// ── A NAPI KERET EGYETLEN FORRÁSA (2026-08-02) ──────────────────────
// A főnöki asztal a config `daily_api_cost_usd_max` mezőjét (3) mutatta,
// miközben a cég valójában a `daily_budget_usd_hard_cap`-nél (1) áll le.
// A user tehát "$0.00 / $3.00"-t olvasott a vezérlőtáblán egy $1-es
// keretnél, és a lenti costBlocked kapu SOSEM sülhetett volna el, mert a
// budget.js már 1-nél megállítja a fizetős hívásokat.
// Ugyanaz a hiba-fajta, mint a havi keretnél 2026-08-01-én: ha egy értéket
// két helyen számolunk, a kettő előbb-utóbb szétcsúszik — és pont akkor,
// amikor a szám végre számítana. A tényleges leállítás egyébként HELYES
// volt (a hardCapBlocked a budget.js-t kérdezi); csak a KIJELZETT szám és
// a másodlagos kapu hazudott.
const DAY_CAP = (() => {
  try { return budgetStatus().dayHardCap || LIMITS.daily_api_cost_usd_max; }
  catch { return LIMITS.daily_api_cost_usd_max; }
})();
const TODAY = new Date().toISOString().slice(0, 10); // YYYY-MM-DD

// ===================================================================
// PARANCSSORI ARGUMENTUMOK
// ===================================================================

function parseArgs() {
  const args = process.argv.slice(2);
  return {
    skipScrape: args.includes('--skip-scrape'),
    skipWrite: args.includes('--skip-write'),
    skipReview: args.includes('--skip-review'),
    skipRework: args.includes('--skip-rework'),
    skipPairing: args.includes('--skip-pairing'),
    skipGuides: args.includes('--skip-guides'),
    skipDesign: args.includes('--skip-design'),
    skipSeo: args.includes('--skip-seo'),
    skipPublish: args.includes('--skip-publish'),
    skipTranslate: args.includes('--skip-translate'),
    reportOnly: args.includes('--report'),
    dryRun: args.includes('--dry-run'),
    // PUHA IDŐ-KERET (2026-08-03). A GitHub-lépés kemény korlátja 55 perc;
    // ez itt 42-nél már elkezdi kihagyni a NEM KRITIKUS fázisokat, hogy a
    // futás SAJÁT MAGA fejezze be rendben, ne a GitHub vágja el.
    maxMinutes: (() => {
      const i = args.indexOf('--max-minutes');
      return (i >= 0 && +args[i + 1]) ? +args[i + 1] : 42;
    })()
  };
}

// Hány elutasított cikket lehet még visszaadni az Írónak javításra?
// (can_retry !== false ÉS még nem érte el a max átdolgozási kört)
const MAX_REWORK_ATTEMPTS = 2;
function countReworkable() {
  if (!existsSync(REJECTED_DIR)) return 0;
  return readdirSync(REJECTED_DIR)
    .filter(f => f.startsWith('REJECTED_') && f.endsWith('.json'))
    .filter(f => {
      try {
        const d = JSON.parse(readFileSync(join(REJECTED_DIR, f), 'utf-8'));
        // 3 napnál öregebb bukott hír = lejárt, nem számít újraírandónak (iro-val egyezően)
        const age = Date.now() - new Date(d._meta?.rejected_at || d._meta?.written_at || 0).getTime();
        if (age > 72 * 3600e3) return false;
        return d._meta?.type !== 'guide' && d._meta?.can_retry !== false && (d._meta?.rework_attempts || 0) < MAX_REWORK_ATTEMPTS;
      } catch { return false; }
    }).length;
}

// ÚTMUTATÓK: a felhasználó kérése szerint SOHA nem adjuk fel — GUIDE_MAX_REWORK
// körig az Útmutató-agent újraírja, utána a FŐNÖK (escalate-guides.js) dönt.
const GUIDE_MAX_REWORK = 4;
function readRejected() {
  if (!existsSync(REJECTED_DIR)) return [];
  return readdirSync(REJECTED_DIR)
    .filter(f => f.startsWith('REJECTED_') && f.endsWith('.json'))
    .map(f => { try { return JSON.parse(readFileSync(join(REJECTED_DIR, f), 'utf-8'))._meta || {}; } catch { return {}; } });
}
// Hány guide írható még újra (4 kör alatt, nincs CEO-döntés)?
function countGuideReworkable({ extraNelkul = false } = {}) {
  // 🧯 FÉK (2026-11-12): a fékezett (jóváhagyott súgó nélküli eszközű) útmutatót az Útmutató-agent nem dolgozza át
  // (listRejectedGuidesForRework), ezért itt sem számolhatjuk — különben a ciklus üresben futna a kör végéig.
  return readRejected().filter(m => m.type === 'guide' && !m.ceo_decision && m.can_retry !== false && (m.rework_attempts || 0) < GUIDE_MAX_REWORK
    && !(extraNelkul && extraUtmutato(m))   // a cég-lefedettség +1 helye nem a rendes keretből megy
    && !fekezett({ tool: m.tool, company: m.company, sugo_alapu: m.sugo_alapu, official_sources: m.official_sources }).fek).length;
}
// Hány guide vár a FŐNÖK végső döntésére (4 kört kimerítette)?
function countGuideEscalatable({ extraNelkul = false } = {}) {
  return readRejected().filter(m => m.type === 'guide' && !m.ceo_decision && (m.rework_attempts || 0) >= GUIDE_MAX_REWORK && !(extraNelkul && extraUtmutato(m))).length;
}
// Hány MEGÍRANDÓ (todo) útmutató-téma van? (a párosító ide tesz új témákat a hírekből)
const GUIDE_TOPICS_PATH = join(PROJECT_ROOT, 'guides', 'guide-topics.json');
// CÉG-LEFEDETTSÉG +1 HELY (2026-11-07): a ma kiosztható coverage-téma, vagy null
function maiExtraTema() {
  try { return extraTemaMa(JSON.parse(readFileSync(GUIDE_TOPICS_PATH, 'utf-8')).topics, TODAY); }
  catch { return null; }
}

function countTodoGuideTopics() {
  // 🧯 a fékezett téma nem „vár” · ⚓ 11-24 élesben: a 14 napra PARKOLT (súgó-horgony nélküli) sem — 29 nyitottból 17 parkolt,
  // a CEO 23-at látott (cél 16) → nem ötletelt → 1 útmutató a 2 helyett (core/tema-elerheto.js)
  try { return elerhetoTemaDb(JSON.parse(readFileSync(GUIDE_TOPICS_PATH, 'utf-8')).topics); }
  catch { return 0; }
}

// ===================================================================
// AGENT FUTTATÁS (child process-ként)
// ===================================================================
// Egy másik Node script futtatása. Visszaadja a kimenetet és exit kódot.
// ===================================================================

// ŐRKUTYA: ha egy lépés ennyi ideig nem fejeződik be, leállítjuk. Egy lógva
// maradt hálózati kapcsolat örökre életben tarthat egy agentet (2026-07-01:
// 6 órás beragadás a felhőben, ~360 ingyen-perc elégetve) — ez a védőháló.
const STEP_TIMEOUT_MS = 30 * 60 * 1000;

function runAgent(agentPath, args = []) {
  return new Promise((resolve) => {
    const fullPath = join(PROJECT_ROOT, agentPath);
    const label = agentPath.split('/')[1] || agentPath;
    console.log(`\n┌─ Indítás: ${agentPath} ${args.join(' ')}`);
    console.log(`│`);

    // Kanban: feladat létrehozása + "doing"
    const taskId = addTask('Run ' + label, { agent: label });
    setTaskStatus(taskId, 'doing');

    const proc = spawn('node', [fullPath, ...args], {
      cwd: PROJECT_ROOT,
      env: process.env,
      stdio: ['inherit', 'pipe', 'pipe']
    });

    const watchdog = setTimeout(() => {
      console.log(`│ ⏱️  IDŐTÚLLÉPÉS (${STEP_TIMEOUT_MS / 60000} perc) — a beragadt lépést leállítom.`);
      notify('alert', `Pipeline lépés időtúllépés: ${label} — leállítva ${STEP_TIMEOUT_MS / 60000} perc után.`, { agent: 'ceo' });
      try { proc.kill('SIGKILL'); } catch { /* már nem él */ }
    }, STEP_TIMEOUT_MS);

    let stdoutBuffer = '';
    let stderrBuffer = '';

    proc.stdout.on('data', (data) => {
      const text = data.toString();
      stdoutBuffer += text;
      text.split('\n').forEach(line => {
        if (line.trim()) console.log(`│ ${line}`);
      });
    });

    proc.stderr.on('data', (data) => {
      const text = data.toString();
      stderrBuffer += text;
      text.split('\n').forEach(line => {
        if (line.trim()) console.log(`│ ⚠️  ${line}`);
      });
    });

    proc.on('close', (code) => {
      clearTimeout(watchdog);
      console.log(`└─ Befejezve, exit code: ${code}\n`);
      setTaskStatus(taskId, 'done');
      // 12-25: összeomlás ≠ „ma nem volt publikálható tartalom” (code null = a mi időtúllépésünk, arról már ment jelzés)
      if (code) notify('alert', `Pipeline lépés összeomlott: ${label} (kilépési kód ${code}) — ${stderrBuffer.trim().split('\n').pop().slice(0, 160)}`, { agent: 'ceo' });
      resolve({ code, stdout: stdoutBuffer, stderr: stderrBuffer });
    });

    proc.on('error', (err) => {
      clearTimeout(watchdog);
      console.log(`└─ HIBA: ${err.message}\n`);
      setTaskStatus(taskId, 'done');
      notify('alert', `Pipeline lépés hiba: ${label} — ${err.message}`, { agent: 'ceo' });
      resolve({ code: -1, error: err.message });
    });
  });
}

// ===================================================================
// NAPI STATISZTIKA
// ===================================================================

// Ma publikált tartalom TÍPUS szerint bontva: hír (news) vs útmutató (guide).
// A két sáv KÜLÖN napi keretet kap (lásd config.limits), hogy a hír-keret
// betelése ne akadályozza az útmutató-írást.
function countTodayByType() {
  const out = { news: 0, newsExtra: 0, newsCsalas: 0, guides: 0, guidesExtra: 0 };
  if (!existsSync(ARTICLES_DIR)) return out;
  for (const f of readdirSync(ARTICLES_DIR)) {
    if (!f.endsWith('.json')) continue;
    try {
      const data = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'));
      if ((data._meta?.published_at || '').slice(0, 10) !== TODAY) continue;
      if (data._meta?.type === 'guide') { out.guides++; if (extraUtmutato(data._meta)) out.guidesExtra++; }
      else {
        out.news++;
        if (termekExtraHir(data._meta)) out.newsExtra++;   // 📰 extra termékhír-hely (core/hir-elsobbseg.js)
        // 🛡️ 11-24 a csalás-helyen született hír: a „Hír publikálva ma” számolja (bruttó), a rendes keret NEM (core/csalas-figyelo.js)
        else if (csalasExtraHir(data._meta)) out.newsCsalas++;
      }
    } catch { /* ignore */ }
  }
  return out;
}
function countTodayArticles() {
  const t = countTodayByType();
  return t.news + t.guides;
}

// A TELJES mai költés — a KERETHEZ ezt kell mérni (2026-08-02).
// A lenti calculateTodayCost() CSAK a főnök saját pipeline-jának naplóit
// összegzi; a fordító, a képfelújító, a tény-ellenőrző és a forráskutató
// külön munkafolyamat-lépésként futnak, azok költése ott nem jelenik meg.
// Mérve: a főnök $0,12-t látott, a könyvelés $0,28-at — vagyis a napi
// keretet a valóság FELÉNÉL is kevesebbhez mérte volna, és azt hihette,
// van még hely, amikor már nincs. A keret az EGÉSZ cégre szól, tehát a
// kapunak is az egészet kell néznie.
function trueTodayCost(fallback) {
  try { return budgetStatus().today; } catch { return fallback; }
}

function calculateTodayCost() {
  if (!existsSync(LOGS_DIR)) return 0;
  const files = readdirSync(LOGS_DIR);
  let totalCost = 0;
  for (const f of files) {
    if (!f.endsWith('.json')) continue;
    if (!f.includes(TODAY)) continue;
    try {
      const log = JSON.parse(readFileSync(join(LOGS_DIR, f), 'utf-8'));
      totalCost += log.total_cost_usd || log.ai_cost_usd || 0;
    } catch { /* ignore */ }
  }
  return totalCost;
}

function countDrafts() {
  if (!existsSync(DRAFTS_DIR)) return { scraper: 0, writer: 0, writerGuides: 0, writerGuidesExtra: 0 };
  const files = readdirSync(DRAFTS_DIR);
  // a cég-lefedettség +1 helyén írt vázlatok NEM foglalják a rendes keretet (core/lefedettseg-extra.js)
  const writerGuidesExtra = files.filter(f => f.startsWith('WRITER_GUIDE_')).filter(f => {
    try { return extraUtmutato(JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8'))._meta); } catch { return false; }
  }).length;
  // 📰 az extra termékhír-helyen írt, még ellenőrzésre váró HÍR-vázlatok sem foglalják a rendes keretet
  const writerNewsExtra = files.filter(f => f.startsWith('WRITER_') && !f.startsWith('WRITER_GUIDE_') && f.endsWith('.json')).filter(f => {
    try { return termekExtraHir(JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8'))._meta); } catch { return false; }
  }).length;
  // 🛡️ 11-24: a csalás-helyen írt, még váró hír-vázlat sem foglal rendes helyet — de a csalás-helyet igen
  const writerNewsCsalas = files.filter(f => f.startsWith('WRITER_') && !f.startsWith('WRITER_GUIDE_') && f.endsWith('.json')).filter(f => {
    try { return csalasExtraHir(JSON.parse(readFileSync(join(DRAFTS_DIR, f), 'utf-8'))._meta); } catch { return false; }
  }).length;
  return {
    writerNewsExtra,
    writerNewsCsalas,
    scraper: files.filter(f => f.endsWith('.json') && !f.startsWith('WRITER_')).length,
    writer: files.filter(f => f.startsWith('WRITER_')).length,
    // A még ELLENŐRZÉSRE VÁRÓ útmutató-vázlatok is a napi keretbe számítanak!
    // (2026-07-07 hiba: a párosító+idle-fill nem látta egymás félkész munkáit
    // → 11 útmutató született a napi 6-os keret ellenére)
    writerGuides: files.filter(f => f.startsWith('WRITER_GUIDE_')).length,
    writerGuidesExtra
  };
}

// ===================================================================
// NAPI JELENTÉS
// ===================================================================

const GUIDES_MAX = LIMITS.daily_guides_max ?? 4;
function generateReport() {
  const byType = countTodayByType();
  const todayArticles = byType.news + byType.guides;
  const todayCost = calculateTodayCost();
  const drafts = countDrafts();
  const rejectedToday = existsSync(REJECTED_DIR)
    ? readdirSync(REJECTED_DIR).filter(f => f.includes(TODAY.replace(/-/g, '-'))).length
    : 0;

  return {
    date: TODAY,
    articles_published_today: todayArticles,
    news_published_today: byType.news,
    guides_published_today: byType.guides,
    drafts_awaiting_writer: drafts.scraper,
    drafts_awaiting_review: drafts.writer,
    rejected_today: rejectedToday,
    total_cost_today_usd: todayCost,                    // a FŐNÖK saját pipeline-ja
    day_cost_all_usd: trueTodayCost(todayCost),          // az EGÉSZ cég (ehhez mérjük a keretet)
    daily_limit_articles: LIMITS.daily_articles_max,
    daily_limit_guides: GUIDES_MAX,
    daily_limit_cost_usd: DAY_CAP,
    cost_remaining_usd: Math.max(0, DAY_CAP - trueTodayCost(todayCost)),
    // HÍR-sáv szabad helyei (a hírírás ezt kapja limitként):
    // 📰 11-09: az extra termékhír-helyen publikáltak NEM számítanak a rendes keretbe (core/hir-elsobbseg.js)
    articles_remaining: Math.max(0, LIMITS.daily_articles_max - (byType.news - byType.newsExtra - byType.newsCsalas)),
    news_extra_today: byType.newsExtra,
    termek_extra_remaining: termekExtraMaradek(byType.newsExtra + drafts.writerNewsExtra),
    // 🛡️ 11-24 napi +1 csalás-hely (kikapcsolt figyelőnél 0): publikált + váró csalás-hír levonódik
    news_csalas_today: byType.newsCsalas,
    csalas_extra_remaining: csalasExtraMaradek(byType.newsCsalas + drafts.writerNewsCsalas),
    // ÚTMUTATÓ-sáv szabad helyei (az idle-fill ezt használja) — a MÁR MEGÍRT,
    // de még ellenőrzésre váró vázlatok IS foglalják a helyet:
    // A cég-lefedettség +1 helyén írtak (2026-11-07) NEM számítanak bele — külön lépés (3i3) kezeli.
    // 📘 11-19 (core/utmutato-keret.js): az ELUTASÍTOTT, de javítható / főnök-döntésre váró útmutató is foglal helyet —
    // különben a helyére új íródik, és délután az átdolgozott régi is kimegy (11-12, 11-17: 3 / 2).
    guides_remaining: utmutatoKeret({
      max: GUIDES_MAX,
      maPublikalt: byType.guides - byType.guidesExtra,
      varoVazlat: drafts.writerGuides - drafts.writerGuidesExtra,
      atdolgozhato: countGuideReworkable({ extraNelkul: true }),
      fonokDontesre: countGuideEscalatable({ extraNelkul: true })
    }),
    guides_extra_today: byType.guidesExtra
  };
}

function printReport(report) {
  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  📊 AI WORLD CO. — NAPI JELENTÉS                          ║');
  console.log('╠══════════════════════════════════════════════════════════╣');
  console.log(`║  Dátum:                ${report.date}                            ║`);
  console.log('║                                                            ║');
  console.log(`║  ✅ Hír publikálva ma: ${String(report.news_published_today).padEnd(3)} / ${LIMITS.daily_articles_max} cikk${report.news_extra_today ? ` (+${report.news_extra_today} termékhír, max ${TERMEK_EXTRA_NAPI})` : ''}${report.news_csalas_today ? ` (+${report.news_csalas_today} csalás-hír, max ${CSALAS_EXTRA_NAPI})` : ''}                       ║`);
  console.log(`║  📘 Útmutató ma:       ${String(report.guides_published_today).padEnd(3)} / ${GUIDES_MAX} útmutató${report.guides_extra_today ? ` (+${report.guides_extra_today} cég-lefedettség)` : ''}                   ║`);
  console.log(`║  ❌ Elutasítva ma:     ${String(report.rejected_today).padEnd(3)} cikk                                ║`);
  console.log(`║  💰 Költség ma:        $${(report.day_cost_all_usd ?? report.total_cost_today_usd).toFixed(4)} / $${DAY_CAP.toFixed(2)} (egész cég)  ║`);
  console.log('║                                                            ║');
  console.log(`║  📥 Draft (Scraper-ből):  ${String(report.drafts_awaiting_writer).padEnd(3)} vár az Íróra                ║`);
  console.log(`║  📝 Draft (Író-ból):      ${String(report.drafts_awaiting_review).padEnd(3)} vár az Ellenőrzőre          ║`);
  console.log('╚══════════════════════════════════════════════════════════╝\n');
}

// ===================================================================
// LIMIT ELLENŐRZÉS
// ===================================================================

// Sávonkénti kapuzás: a KÖLTSÉG kemény stop (valódi pénz), a darabszám-keretek
// külön zárnak — a hír-keret betelése NEM állítja le az útmutató-írást.
function checkLimits(report) {
  // HAVI VÉSZFÉK (2026-07-19, user-döntés: "álljon le"): a monthly hard cap
  // elérésekor a teljes tartalom-gyártás szünetel (nem vált gyenge modellre);
  // hónapfordulón a havi számláló nullázódik → magától újraindul.
  let hardCapBlocked = false, hardCapReason = '';
  try {
    const mb = meteredBlocked();
    if (mb.blocked && mb.hard) { hardCapBlocked = true; hardCapReason = mb.reason; }
  } catch { /* budget-őr hibája ne állítsa meg a döntést */ }
  return {
    hardCapBlocked, hardCapReason,
    costBlocked: (report.day_cost_all_usd ?? report.total_cost_today_usd) >= DAY_CAP,
    // hír-sáv betelt — ÉS az extra termékhír-hely is elfogyott (11-09; addig a scraper + író fut, csak termékhírre)
    // 🛡️ 11-24: és a csalás-hely is (bekapcsolt figyelőnél a scraper a csalás-forrásokért is fut)
    newsBlocked: report.articles_remaining <= 0 && !(report.termek_extra_remaining > 0) && !(report.csalas_extra_remaining > 0),
    guidesBlocked: report.guides_remaining <= 0,     // útmutató-sáv betelt
    lefedettsegExtra: !!maiExtraTema()               // cég-lefedettség +1 hely még esedékes ma (3i3)
  };
}

// ===================================================================
// LOG MENTÉS (CEO session)
// ===================================================================

function saveCeoLog(sessionData) {
  if (!existsSync(LOGS_DIR)) mkdirSync(LOGS_DIR, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logfile = join(LOGS_DIR, `ceo_${timestamp}.json`);
  writeFileSync(logfile, JSON.stringify(sessionData, null, 2), 'utf-8');
  return logfile;
}

// ===================================================================
// FŐ FUTTATÁS
// ===================================================================

async function main() {
  const args = parseArgs();

  // ── PUHA IDŐ-KERET ────────────────────────────────────────────────
  // Éles esetből (2026-08-03, futás 30777726558): a két új forrás (Pixlr,
  // PicsArt) 19 jelöltet adott, a Pipeline 45 percbe futott, és a GitHub
  // MENET KÖZBEN vágta el. Kár nem lett — a tartalom addigra lemezen volt,
  // és a kiadási lánc if:always() —, de a futás "failure" lett, és egy
  // félbevágott lépés bármikor okozhat féllábon álló állapotot.
  //
  // MIT RANGSOROLUNK: a MÁR MEGÍRT tartalom kiadása fontosabb, mint az
  // EXTRA tartalom gyártása. Ezért az idő fogytán a díszítő és a
  // kapacitás-kitöltő fázisok maradnak ki ELŐSZÖR — az írás, ellenőrzés
  // és publikálás soha.
  const startedAt = Date.now();
  const minutesLeft = () => args.maxMinutes - (Date.now() - startedAt) / 60000;
  const haveTime = (needMin, label) => {
    const left = minutesLeft();
    if (left >= needMin) return true;
    console.log(`\n⏱️  IDŐ-KERET: „${label}" KIHAGYVA — ${left.toFixed(1)} perc maradt `
      + `(${needMin} kellene). A már kész tartalom megy tovább, ez a lépés a következő futásé.`);
    return false;
  };

  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║  👔 CEO AGENT — AI World HQ Orchestrator                 ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  const session = {
    started_at: new Date().toISOString(),
    date: TODAY,
    mode: args.dryRun ? 'dry-run' : (args.reportOnly ? 'report-only' : 'full-pipeline'),
    stages: {}
  };

  // 1. ELŐ-JELENTÉS
  const preReport = generateReport();
  printReport(preReport);
  session.pre_report = preReport;

  // Ha csak jelentés kellett
  if (args.reportOnly) {
    console.log('✓ Csak jelentés módban futott. Vége.');
    return;
  }

  // 2. LIMIT ELLENŐRZÉS (sávonként). A KÖLTSÉG kemény stop; a darabszám-keretek
  //    külön zárnak, hogy a hír-keret betelése ne akadályozza az útmutatókat.
  const gate = checkLimits(preReport);
  if (gate.hardCapBlocked) {
    const napi = !!meteredBlocked().daily;
    console.log(napi ? '⛔ NAPI KÖLTSÉGKERET ELÉRVE — a munka holnap magától folytatódik:' : '⛔ HAVI KÖLTSÉGKERET ELÉRVE — a cég a hónap végéig SZÜNETEL (user-döntés 2026-07-19):');
    console.log(`   • ${gate.hardCapReason}`);
    console.log(`   • A kész oldal él és látogatható; ${napi ? 'éjfél (UTC) után' : 'hónapfordulón'} magától újraindulunk.`);
    session.blocked = true;
    session.blockers = [napi ? 'daily-hard-cap' : 'monthly-hard-cap'];
    saveCeoLog(session);
    return;
  }
  if (gate.costBlocked) {
    console.log('🚫 KÖLTSÉG-LIMIT ELÉRVE — a teljes pipeline leáll (valódi pénz):');
    console.log(`   • $${preReport.total_cost_today_usd.toFixed(4)} / $${DAY_CAP}`);
    console.log('\n💡 Holnap újra próbálkozhatunk.');
    session.blocked = true;
    session.blockers = ['cost'];
    saveCeoLog(session);
    return;
  }
  if (gate.newsBlocked && gate.guidesBlocked && !gate.lefedettsegExtra) {
    console.log('🚫 Hír- ÉS útmutató-keret is betelt mára — nincs több teendő.');
    console.log('\n💡 Holnap újra próbálkozhatunk.');
    session.blocked = true;
    session.blockers = ['news+guides'];
    saveCeoLog(session);
    return;
  }
  if (gate.newsBlocked) console.log('ℹ️  Hír-keret betelt — ma már CSAK útmutatókat írunk (idle-fill).');
  if (gate.guidesBlocked) console.log('ℹ️  Útmutató-keret betelt — ma már csak hírekkel foglalkozunk.');

  // 3. DRY RUN ESETÉN
  if (args.dryRun) {
    console.log('🧪 DRY RUN — mit csinálnék (de nem futtatok semmit):');
    if (!args.skipScrape) console.log('   1. RSS Scraper futtatása');
    if (!args.skipWrite) console.log('   2. Író agent futtatása');
    if (!args.skipReview) console.log('   3. Ellenőrző agent futtatása');
    if (!args.skipRework && !args.skipReview) console.log('   3b. Rework: bukott cikkek vissza az Íróhoz → újra-ellenőrzés (ha van)');
    if (!args.skipPairing) console.log('   3g. Hír–útmutató párosítás → új útmutatók írása (ha van funkció-hír)');
    if (!args.skipGuides) console.log('   3j. Idle-fill: maradék kapacitásból útmutatók (ha nincs hír / van token) — üres backlognál előbb ötletelés');
    if (!args.skipDesign) console.log('   4. Designer agent (fejlécképek)');
    if (!args.skipSeo) console.log('   5. SEO agent (meta-leírás, kulcsszavak)');
    if (!args.skipPublish) console.log('   6. Publikáló agent (weboldal build + deploy)');
    console.log('\n✓ Dry run vége.');
    return;
  }

  // 4. PIPELINE FUTTATÁS

  // 4/0a. POSTÁS (2026-07-13, cég-hierarchia): visszaadott munkák kézbesítése
  // a javító-körbe — az Író MÉG EBBEN a futásban felveszi (friss hír nem
  // marad le az oldalról). Spec: docs/superpowers/specs/2026-07-13-*.md
  try {
    const { deliverToIro } = await import('../../core/handback.js');
    deliverToIro({ articlesDir: ARTICLES_DIR, rejectedDir: REJECTED_DIR });
  } catch (e) { console.log('⚠️ postás-hiba (a pipeline megy tovább): ' + e.message.slice(0, 80)); }

  // 4/0b. FŐNÖK-ASZTAL: azonnali döntés minden beragadt ügyről ("mentsd, ne dobd")
  console.log('\n━━━ 0. LÉPÉS: FŐNÖK-ASZTAL ━━━');
  const deskResult = await runAgent('agents/ceo/desk.js');
  session.stages.desk = { exit_code: deskResult.code };

  // 4a. RSS Scraper (csak ha van szabad HÍR-keret — különben felesleges hírt gyűjteni)
  if (!args.skipScrape && !gate.newsBlocked) {
    console.log('\n━━━ 1. LÉPÉS: RSS SCRAPER ━━━');
    const result = await runAgent('agents/rss-scraper/agent.js');
    session.stages.scraper = { exit_code: result.code };
  } else {
    console.log(gate.newsBlocked ? '⏭️  RSS Scraper kihagyva (hír-keret betelt)' : '⏭️  RSS Scraper kihagyva (--skip-scrape)');
  }

  // 4a+. FORRÁS-KUTATÓ (throttled, ~3 naponta) — új, MEGBÍZHATÓ hivatalos
  //      források felfedezése. Önszabályozó: minden futáskor hívjuk, de csak
  //      akkor dolgozik, ha 3+ napja nem futott (--if-stale). A talált
  //      jelölteket NEM kapcsolja be — javaslat, a felhasználó/főnök dönt.
  if (!args.skipScrape) {
    console.log('\n━━━ 1b. LÉPÉS: FORRÁS-KUTATÓ (megbízhatóság-kapu, throttled) ━━━');
    const result = await runAgent('agents/source-scout/agent.js', ['--if-stale', '3']);
    session.stages.source_scout = { exit_code: result.code };
  }

  // 4b. Író (a HÍR-sáv szabad helyeit kapja limitként)
  if (!args.skipWrite && !gate.newsBlocked) {
    console.log('\n━━━ 2. LÉPÉS: ÍRÓ AGENT ━━━');
    // Keret = napi hír-limit − ma publikált − a korábbról váró hír-vázlat − az ebben a futásban
    // átdolgozandó régi elutasított hír (core/hir-keret.js; 11-05: 5/4 lett belőle).
    // A számolás a főnök-asztal UTÁN, közvetlenül az Író előtt — az asztal visszaküldhet munkát.
    const most = generateReport();
    const vazlat = countDrafts();
    const keretAdat = {
      max: LIMITS.daily_articles_max,
      maPublikalt: most.news_published_today - most.news_extra_today - most.news_csalas_today,
      varoVazlat: Math.max(0, vazlat.writer - vazlat.writerGuides - vazlat.writerNewsExtra - vazlat.writerNewsCsalas),
      atdolgozhato: countReworkable()
    };
    const remaining = hirIroKeret(keretAdat);
    const termekExtra = most.termek_extra_remaining || 0;   // 📰 11-09: extra hely CSAK termékhírnek (core/hir-elsobbseg.js)
    const csalasExtra = most.csalas_extra_remaining || 0;   // 🛡️ 11-24: +1 hely CSAK csalás-hírnek (core/csalas-figyelo.js)
    console.log(`   Hír-keret: ${keretAdat.max} − ${keretAdat.maPublikalt} ma publikált − ${keretAdat.varoVazlat} váró vázlat − ${keretAdat.atdolgozhato} átdolgozandó régi = ${remaining} új hír (+ max ${termekExtra} extra termékhír; nyitva ${nyitottExtraHely()}/${TERMEK_EXTRA_NAPI} — ${EXTRA_NYITAS_UTC.join('/')} UTC-től)${csalasExtra ? ` + max ${csalasExtra} csalás-hír` : ''}`);
    if (remaining > 0 || termekExtra > 0 || csalasExtra > 0) {
      const result = await runAgent('agents/iro/agent.js', ['--limit', String(remaining), '--termek-extra', String(termekExtra), '--csalas-extra', String(csalasExtra)]);
      session.stages.writer = { exit_code: result.code, limit_used: remaining, termek_extra: termekExtra, csalas_extra: csalasExtra };
    } else {
      console.log('⏭️  Író kihagyva (a hír-keretet a korábbról váró/átdolgozandó hírek kitöltik)');
      session.stages.writer = { skipped: 'keret-foglalt', limit_used: 0 };
    }
  } else {
    console.log(gate.newsBlocked ? '⏭️  Író kihagyva (hír-keret betelt)' : '⏭️  Író kihagyva (--skip-write)');
  }

  // 4c. Ellenőrző
  if (!args.skipReview) {
    console.log('\n━━━ 3. LÉPÉS: ELLENŐRZŐ AGENT ━━━');
    const result = await runAgent('agents/ellenorzo/agent.js');
    session.stages.reviewer = { exit_code: result.code };
  } else {
    console.log('⏭️  Ellenőrző kihagyva (--skip-review)');
  }

  // 4c+. REWORK KÖR — az Ellenőrző VISSZAADJA a megbukott munkát.
  //      CIKKEK: az Író kijavítja (max MAX_REWORK_ATTEMPTS), majd újra-ellenőrzés.
  //      ÚTMUTATÓK: az Útmutató-agent írja át, és SOHA nem adjuk fel — GUIDE_MAX_REWORK
  //      körig hurkoljuk (újraírás → újra-ellenőrzés), utána a FŐNÖK dönt.
  if (!args.skipRework && !args.skipReview) {
    session.stages.rework = { article: null, guide_rounds: 0, escalated: 0 };

    // --- CIKKEK: csak ha van szabad HÍR-keret (a javított cikk hírként publikál) ---
    const reworkableArticles = gate.newsBlocked ? 0 : countReworkable();
    if (reworkableArticles > 0) {
      console.log(`\n━━━ 3b. LÉPÉS: REWORK (cikkek) — ${reworkableArticles} vissza az Íróhoz ━━━`);
      const fix = await runAgent('agents/iro/agent.js', ['--rework']);
      console.log('\n━━━ 3c. LÉPÉS: ÚJRA-ELLENŐRZÉS ━━━');
      const recheck = await runAgent('agents/ellenorzo/agent.js');
      session.stages.rework.article = { reworkable: reworkableArticles, fix_exit: fix.code, recheck_exit: recheck.code };
    }

    // --- ÚTMUTATÓK: hurok, amíg van mit javítani VAGY el nem fogy a 4 kör ---
    let guideRound = 0;
    while (countGuideReworkable() > 0 && guideRound < GUIDE_MAX_REWORK) {
      guideRound++;
      const n = countGuideReworkable();
      console.log(`\n━━━ 3d. LÉPÉS: ÚTMUTATÓ REWORK — ${guideRound}/${GUIDE_MAX_REWORK}. kör (${n} guide) ━━━`);
      await runAgent('agents/guide/agent.js', ['--rework']);
      console.log('\n━━━ 3e. LÉPÉS: ÚTMUTATÓ ÚJRA-ELLENŐRZÉS ━━━');
      await runAgent('agents/ellenorzo/agent.js');
    }
    session.stages.rework.guide_rounds = guideRound;

    // --- FŐNÖK DÖNTÉS: ami 4 kör után sem ment át, a CEO elé kerül ---
    const escalate = countGuideEscalatable();
    if (escalate > 0) {
      console.log(`\n━━━ 3f. LÉPÉS: FŐNÖK DÖNTÉS — ${escalate} útmutató a 4. próba után ━━━`);
      const boss = await runAgent('agents/ceo/escalate-guides.js');
      session.stages.rework.escalated = escalate;
      session.stages.rework.escalate_exit = boss.code;
    }

    if (reworkableArticles === 0 && guideRound === 0 && escalate === 0)
      console.log('\n✓ Nincs visszaadandó munka (rework kör kihagyva).');
  }

  // 3g. HÍR–ÚTMUTATÓ PÁROSÍTÁS — a frissen jóváhagyott hírekből (ha funkció-hír)
  //     a Párosító guide-témát készít, az Útmutató-agent megírja, az Ellenőrző
  //     ellenőrzi. (A megbukott paired guide-okat a következő futás rework-hurka kezeli.)
  if (!args.skipPairing) {
    console.log('\n━━━ 3g. LÉPÉS: HÍR–ÚTMUTATÓ PÁROSÍTÁS ━━━');
    const pair = await runAgent('agents/pairing/agent.js');
    const newTopics = countTodoGuideTopics();
    session.stages.pairing = { exit_code: pair.code, new_topics: newTopics };
    // A paired útmutatók is az ÚTMUTATÓ-keretből írnak (fresh budget)
    const gbudget = generateReport().guides_remaining;
    const writeN = Math.min(newTopics, gbudget);
    if (newTopics > 0 && writeN > 0) {
      console.log(`\n━━━ 3h. LÉPÉS: ÚTMUTATÓ-ÍRÁS (${writeN} új téma, keret: ${gbudget}) ━━━`);
      const gw = await runAgent('agents/guide/agent.js', ['--limit', String(writeN)]);
      console.log('\n━━━ 3i. LÉPÉS: ÚJ ÚTMUTATÓK ELLENŐRZÉSE ━━━');
      const gr = await runAgent('agents/ellenorzo/agent.js');
      session.stages.pairing.guide_write_exit = gw.code;
      session.stages.pairing.guide_review_exit = gr.code;
    } else if (newTopics > 0) {
      console.log(`   ⏭️  ${newTopics} új téma várólistán — útmutató-keret betelt, az idle-fill/holnap megírja.`);
    } else {
      console.log('   ✓ Nincs új útmutatható hír.');
    }
  }

  // 3j. IDLE-FILL: az ÚTMUTATÓ-keret maradékát kihasználjuk.
  //     A felhasználó kérése: "kellenének még útmutatók — ha nincs új hír
  //     vagy maradt token, használja arra". Az útmutatóknak SAJÁT napi keretük
  //     van (daily_guides_max), így a hír-keret betelése NEM akadályozza őket.
  //     Ha üres a téma-backlog, előbb ÖTLETELÜNK (guide --ideas), hogy SOHA
  //     ne fogyjon ki a téma.
  // Az idle-fill EXTRA tartalmat gyárt a maradék keretből — ez a legelső,
  // ami elmaradhat, ha fogy az idő: a mai termés kiadása fontosabb nála.
  // FÓKUSZ-TÉMÁK PÓTLÁSA (2026-10-09, core/guide-focus.js; 10-10: KIEMELVE az idle-fill
  // elé — az útmutató-keret reggel betelik, és akkor az egész idle-fill blokk kimarad,
  // így a pótlás SOSEM futott volna). Holnapra készít témát, ezért a mai keret nem
  // számít. Önkorlátozó: elég téma / lejárt fókusz → LLM-hívás nélkül kilép (~$0,005/pótlás).
  if (!args.skipGuides && generateReport().cost_remaining_usd > 0.01 && haveTime(3, '3i. FÓKUSZ-TÉMÁK')) {
    await runAgent('agents/guide/agent.js', ['--focus']);
  }
  // CÉG-LEFEDETTSÉG (2026-11-05): a hiányzó (0 útmutatós) cégekhez téma — ingyen, LLM nélkül.
  // Eddig CSAK az idle-fillben futott, ami „Szabad útmutató-slot: 0” miatt 10-30 óta minden
  // futásban kimaradt → a 10-30-án felvett Kimi/Duck.ai/Leo/Lumo/Z.ai/MiniMax soha nem kapott
  // témát. Holnapra tölti a sort, ezért a mai keret nem számít. Teszt: core/ceg-lefedettseg.test.js
  if (!args.skipGuides && haveTime(1, '3i2. CÉG-LEFEDETTSÉG')) {
    await runAgent('agents/guide/agent.js', ['--cover']);
  }
  // 3i3. CÉG-LEFEDETTSÉG +1 HELY (2026-11-07, user: „Napi +1 hely”): naponta EGY extra útmutató
  // a 0 útmutatós cégek coverage-témájából, a rendes 2-es kereten FELÜL (az _meta.extra_slot miatt
  // nem számít bele). Nincs több coverage-téma → magától kimarad. core/lefedettseg-extra.js
  if (!args.skipGuides && generateReport().cost_remaining_usd > 0.01 && haveTime(6, '3i3. CÉG-LEFEDETTSÉG +1')) {
    const extraTema = maiExtraTema();
    if (extraTema) {
      console.log(`
━━━ 3i3. LÉPÉS: CÉG-LEFEDETTSÉG +1 ÚTMUTATÓ — „${extraTema.title}” ━━━`);
      try {
        const store = JSON.parse(readFileSync(GUIDE_TOPICS_PATH, 'utf-8'));
        const t = store.topics.find(x => x.id === extraTema.id);
        t.extra_slot = TODAY;                           // a kiosztás a mai napé (sikertelen írásnál holnap a következő)
        writeFileSync(GUIDE_TOPICS_PATH, JSON.stringify(store, null, 2), 'utf-8');
        const gw = await runAgent('agents/guide/agent.js', ['--id', extraTema.id]);
        const gr = await runAgent('agents/ellenorzo/agent.js');
        session.stages.lefedettseg_extra = { id: extraTema.id, write_exit: gw.code, review_exit: gr.code };
      } catch (e) {
        console.log('   ⚠️ Cég-lefedettség +1 kimaradt: ' + String(e?.message || e).slice(0, 100));
      }
    }
  }

  if (!args.skipGuides && !gate.guidesBlocked && haveTime(8, '3j. IDLE-FILL')) {
    const now = generateReport();                       // FRISS útmutató-keret
    const slots = now.guides_remaining;                 // napi útmutató-limit − ma írt útmutató
    const budgetOk = now.cost_remaining_usd > 0.01;     // van-e még költségkeret
    console.log(`\n━━━ 3j. LÉPÉS: IDLE-FILL (útmutatók a saját keretből) ━━━`);
    console.log(`   Szabad útmutató-slot: ${slots} (ebből lefoglalva: ${countGuideReworkable({ extraNelkul: true }) + countGuideEscalatable({ extraNelkul: true })} átdolgozandó/főnök-döntésre váró régi) | költségkeret: $${now.cost_remaining_usd.toFixed(2)}`);

    if (slots <= 0 || !budgetOk) {
      console.log('   ⏭️  Nincs szabad útmutató-keret vagy költségkeret — kihagyva.');
      session.stages.idle_fill = { slots, skipped: true };
    } else {
      // 1) CÉG-LEFEDETTSÉG: már fent (3i2) fut minden futásban, a slotoktól függetlenül.
      // 2) KIEGYENLÍTÉS: a lemaradó cégeket felhozzuk a küszöbig (önkorlátozó:
      //    ha egy cég eléri a célt a backlogban, már nem ad többet hozzá).
      await runAgent('agents/guide/agent.js', ['--balance', String(slots + 4)]);
      // 3) TÉMA-PUFFER (2026-07-18, user: "az útmutatók sokasodjanak"): nem csak
      //    az aznapi slotokra, hanem egy egészséges PUFFERRE töltünk fel, hogy a
      //    téma-sor SOHA ne ürüljön ki (júl. 15-én csak 4 guide ment a 6 helyett,
      //    mert kifogyott a téma). A közeli-téma-őr közben kiszűri az ismétlést,
      //    ezért kicsit többet kérünk, mint a hiány (a dup-eldobás ne éheztessen).
      const bufferTarget = LIMITS.guide_topic_buffer_target ?? 16;
      const todoNow = countTodoGuideTopics();
      if (todoNow < Math.max(slots, bufferTarget)) {
        const need = Math.max(slots, bufferTarget) - todoNow;
        console.log(`   💡 Téma-puffer feltöltése (van ${todoNow}, cél ${bufferTarget}) — ötletelés…`);
        await runAgent('agents/guide/agent.js', ['--ideas', String(need + 3)]);
      }
      const todo = countTodoGuideTopics();
      const writeN = Math.min(slots, todo);
      if (writeN > 0) {
        console.log(`   ✍️  ${writeN} útmutató írása a maradék kapacitásból…`);
        const gw = await runAgent('agents/guide/agent.js', ['--limit', String(writeN)]);
        const gr = await runAgent('agents/ellenorzo/agent.js');
        session.stages.idle_fill = { slots, wrote: writeN, write_exit: gw.code, review_exit: gr.code };
      } else {
        console.log('   💤 Nincs megírható téma (az ötletelő sem adott újat) — kihagyva.');
        session.stages.idle_fill = { slots, wrote: 0 };
      }
    }
  }

  // 4d. Designer (fejlécképek)
  // A borítókép hiánya nem tartja vissza a cikket: a build ad tartalékot, és
  // a "Borítóképek felújítása" külön lépés utólag pótolja.
  if (!args.skipDesign) {
    if (haveTime(4, '4. DESIGNER')) {
      console.log('\n━━━ 4. LÉPÉS: DESIGNER AGENT ━━━');
      const result = await runAgent('agents/designer/agent.js');
      session.stages.designer = { exit_code: result.code };
    }
  } else {
    console.log('⏭️  Designer kihagyva (--skip-design)');
  }

  // 4e. SEO (meta-leírás, kulcsszavak)
  if (!args.skipSeo) {
    if (haveTime(3, '5. SEO')) {
      console.log('\n━━━ 5. LÉPÉS: SEO AGENT ━━━');
      const result = await runAgent('agents/seo/agent.js');
      session.stages.seo = { exit_code: result.code };
    }
  } else {
    console.log('⏭️  SEO kihagyva (--skip-seo)');
  }

  // 4e+. Honlap-szerkesztő (LAYOUT) — a publikálás ELŐTT fusson, mert a
  //      website/design.json-t írja, amit a build (publisher) beolvas.
  //      Ha kimarad, a build az ELŐZŐ design.json-nal épül — a honlap ép
  //      marad, csak az elrendezés nem frissül ebben a körben.
  if (!args.skipPublish && haveTime(2, '5b. HONLAP-SZERKESZTŐ')) {
    console.log('\n━━━ 5b. LÉPÉS: HONLAP-SZERKESZTŐ AGENT (layout) ━━━');
    const result = await runAgent('agents/designer/web-designer.js');
    session.stages.web_designer = { exit_code: result.code };
  }

  // 5c. FORDÍTÓ — a publikálás (build) ELŐTT fut, hogy az új cikkek lefordítva
  //      kerüljenek ki a /hu /es /de /fr oldalakra. Kötegelt + idempotens:
  //      futásonként max ennyi (article,nyelv) párt fordít, a kész fordításokat
  //      kihagyja, így pár futás alatt utoléri magát. Free Cerebras (Gemini fallback).
  if (!args.skipPublish && !args.skipTranslate) {
    console.log('\n━━━ 5c. LÉPÉS: FORDÍTÓ AGENT (többnyelvűség) ━━━');
    const result = await runAgent('agents/translator/agent.js', ['--limit', '40']);
    session.stages.translator = { exit_code: result.code };
  }

  // 4f. Publikáló (weboldal build + deploy)
  if (!args.skipPublish) {
    console.log('\n━━━ 6. LÉPÉS: PUBLIKÁLÓ AGENT ━━━');
    const result = await runAgent('agents/publisher/agent.js');
    session.stages.publisher = { exit_code: result.code };
  } else {
    console.log('⏭️  Publikáló kihagyva (--skip-publish)');
  }

  // 5. UTÓ-JELENTÉS
  const postReport = generateReport();
  session.post_report = postReport;
  session.finished_at = new Date().toISOString();
  session.duration_seconds = (new Date(session.finished_at) - new Date(session.started_at)) / 1000;

  console.log('\n╔══════════════════════════════════════════════════════════╗');
  console.log('║  ✨ PIPELINE BEFEJEZVE — UTÓ-JELENTÉS                     ║');
  console.log('╚══════════════════════════════════════════════════════════╝');

  printReport(postReport);

  // Mit változott a futtatás közben? (hír + útmutató külön)
  const newsNew = postReport.news_published_today - preReport.news_published_today;
  const guidesNew = postReport.guides_published_today - preReport.guides_published_today;
  const articlesNew = newsNew + guidesNew;
  const costSpent = postReport.total_cost_today_usd - preReport.total_cost_today_usd;

  console.log(`📈 Ebben a futtatásban:`);
  console.log(`   📰 ${newsNew} új hír-cikk publikálva`);
  console.log(`   📘 ${guidesNew} új útmutató publikálva`);
  console.log(`   💸 $${costSpent.toFixed(4)} elköltve`);
  console.log(`   ⏱️  ${session.duration_seconds.toFixed(1)}s teljes időtartam`);

  // 6. CEO log
  const logfile = saveCeoLog(session);
  console.log(`\n📋 Session log: ${logfile}`);

  // 7. Üzenet + ÉRTESÍTÉS (heartbeat) a brand-szabály szerint
  if (articlesNew === 0) {
    console.log('\n💤 Ma nem publikáltunk semmit — ez OK.');
    console.log('   "Üres nap jobb mint gyenge nap." (brand szabály)');
    notify('info', 'Pipeline lefutott — ma nem volt publikálható új tartalom.', { agent: 'ceo' });
  } else {
    console.log(`\n🎉 ${newsNew} hír + ${guidesNew} útmutató élesben!`);
    notify('success', `${newsNew} hír + ${guidesNew} útmutató publikálva (költség: $${costSpent.toFixed(4)}).`, { agent: 'ceo' });
  }
}

// ===================================================================
// INDÍTÁS
// ===================================================================

main().catch(error => {
  console.error('💥 CEO KRITIKUS HIBA:', error);
  process.exit(1);
});
