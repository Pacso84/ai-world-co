// ===================================================================
// ELLENŐRZŐ AGENT (Reviewer Agent)
// ===================================================================
//
// FELADAT:
//   1. Felveszi a WRITER_* fájlokat (Író által megírt cikkek)
//   2. KÉT lépésben ellenőrzi:
//      a) AUTOMATA: struktúra, frontmatter, kötelező szekciók
//      b) AI ÍTÉLET: tartalom, brand, tényellenőrzés (Gemini Pro)
//   3. Döntés:
//      ✅ PASS → mozgatás content/articles/ (publikálható)
//      ❌ FAIL → mozgatás content/rejected/ (vissza Íróhoz)
//
// FUTTATÁS:
//   node agents/ellenorzo/agent.js                     -- mind feldolgozandó
//   node agents/ellenorzo/agent.js --limit 3           -- csak 3
//   node agents/ellenorzo/agent.js --file <filename>   -- konkrét
//
// FŐ ELV:
//   "Inkább elutasít egy gyengét, mint hogy publikáljon."
//   Az olvasói bizalom mindennél fontosabb.
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, renameSync, unlinkSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import { remember } from '../../core/memory-manager.js';
import { ALLANDO, biraloLeckek, tartosLecke } from '../../core/lecke-rend.js';
import { truthGate, logGate } from '../../core/truth-gate.js';
import { message, resolveNeed } from '../../core/ops.js';
import { lengthIssue, HOWTO_MIN, HOWTO_MAX, GATE_MAX } from '../../core/article-length.js';
import { repetitionIssue, firstParagraph, frissNyitasokMappabol, nyitasJavito, WINDOW as OPENING_WINDOW } from '../../core/opening-variety.js';
import { blockingIssues, advisoryIssues, lessonFor, autoCheckCimke, issueCode } from '../../core/auto-check-codes.js';
import { ismeretlenPromptForma } from '../../core/prompt-library.js';
import { guideClaimIssues, sugoNelkuliFeluletJelzes, SUGO_NELKULI_FELULET_BE } from '../../core/guide-claims.js';
import { forrasSzint } from '../../core/forras-szint.js';   // 🧯 11-12 (0c): melyik eszköznek van hivatalos súgója
import { arJelzes } from '../../core/ar-tilalom.js';
import { tevedesJelzes } from '../../core/ismert-tevedesek.js';
import { biraloForrasInfo, tevesNevKifogas, nevJavitoMegjegyzes, utmutatoNevForras } from '../../core/biralo-forrasinfo.js';
import { nemLetezoIdezetKifogas, idezetJavitoMegjegyzes, biraloKulcsok } from '../../core/biralo-idezet.js';   // 🛟 12-03: kifogás a cikkben nem szereplő szövegre
import { cikkForrasSzovege, cikkKivonat } from '../../core/forras-cache.js';
import { hetiForras } from '../../core/heti-forras.js';   // 📰 2026-12-20 a heti cikk forrása: a belinkelt saját cikkeink
import { idegenIrasJelzes } from '../../core/idegen-iras.js';   // 🈲 2026-12-20 kínai/japán/koreai írásjel az angol cikkben
import { forrasHirJelzesek } from '../../core/forras-tema.js';   // 11-10: a hír a forrásáról szóljon (eszköz + gombnevek)
import { csalasHir } from '../../core/csalas-figyelo.js';   // 🛡️ 11-24 csalás-figyelő 7. rész
import { csalasSzerkezetHiba, peldaBlokk, peldaBiztonsag, peldaBlokkNelkul, csalasBiroKiegeszites } from '../../core/csalas-sablon.js';
import { utmutatoJelzesek } from '../../core/utmutato-allitas.js';   // 📘 01-01: a kézi összevetés útmutató-hibái
import { sugoUtmutatoJelzes, sugoForrasok } from '../../core/sugo-parositas.js';   // 📘 11-11: súgó-alapú útmutató a súgón mérve
import { sugoSzoveg } from '../../core/sugo-tar.js';
import { megjelenhet, NINCS_FORRAS_JELZES } from '../../core/ellenorizheto.js';   // 🔒 01-01: ami nem ellenőrizhető vissza, nem jelenik meg
import { publikalasMeta, foglaltSlugok } from '../../core/publish-meta.js';
import { findBritish } from '../../core/us-spelling.js';
import { skillsBlock } from '../../core/skills.js';
import { ellentmondasJavito } from '../../core/ellentmondas.js';   // ⚖️ 12-28
import { kapuHibak } from '../../core/javitas-kapu.js';   // 🚪 12-31: gépi javítás után újra minden szabály
import { duplikacioOr } from '../../core/duplikacio-or.js';   // 🧬 01-01: egy témáról egy cikk
import { valodiProba, kitalalasVago } from '../../core/iro-minoseg.js';   // ✍️ 12-28

// ===================================================================
// SETUP
// ===================================================================

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..', '..');

const DRAFTS_DIR = join(PROJECT_ROOT, 'content', 'drafts');
const ARTICLES_DIR = join(PROJECT_ROOT, 'content', 'articles');
const REJECTED_DIR = join(PROJECT_ROOT, 'content', 'rejected');
const LOGS_DIR = join(PROJECT_ROOT, 'logs');
const SHARED_DIR = join(PROJECT_ROOT, 'shared');
// TANULÁS: az Ellenőrző ide írja a leckéket, az Író ezeket olvassa
const LESSONS_PATH = join(PROJECT_ROOT, 'agents', 'iro', 'lessons.json');

const AGENT_NAME = 'ellenorzo';

// Minimum elfogadható összpontszám (1-10)
// 2026-07-22 (user-döntés: "kevesebb cikk, de minőségiek!"): 7 → 8.
// 215 valós bírálat eloszlása alapján állítva: 9 pont 111 db, 8 pont 41 db,
// 7 pont mindössze 11 db — vagyis a 8-as küszöb PONTOSAN az "épphogy megfelelt"
// sávot vágja le (a cikkek ~5%-át), a gyártást nem fojtja meg.
const MIN_PASSING_SCORE = 8;

// ===================================================================
// PARANCSSORI ARGUMENTUMOK
// ===================================================================

function parseArgs() {
  const args = process.argv.slice(2);
  const parsed = { limit: null, file: null };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--limit' && args[i + 1]) {
      parsed.limit = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === '--file' && args[i + 1]) {
      parsed.file = args[i + 1];
      i++;
    }
  }
  return parsed;
}

// ===================================================================
// BRAND TUDÁS BETÖLTÉS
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
// WRITER FÁJLOK LISTÁZÁSA
// ===================================================================

function listAwaitingReview(filter = null) {
  if (!existsSync(DRAFTS_DIR)) return [];
  const allFiles = readdirSync(DRAFTS_DIR);
  const writers = allFiles.filter(f => f.startsWith('WRITER_') && f.endsWith('.json'));
  if (filter) return writers.filter(f => f === filter);
  return writers.sort();
}

// ===================================================================
// FRISS NYITÁSOK — FUTÁSONKÉNT EGYSZER (2026-08-16, kódellenőrzés)
// ===================================================================
// A nyitómondat-kapunak látnia kell a legutóbbi cikkek kezdését. Ez a lista
// minden draftnál UGYANAZ, az első változat mégis DRAFTONKÉNT olvasta be és
// parse-olta mind a 725 cikket (~6,5 MB, ~100 ms) — méghozzá az "ingyenes"
// auto-kapuban, ami épp azért van, hogy ne kerüljön semmibe.
//
// ⚠️ AMI KÉZENFEKVŐ LENNE, DE NEM MŰKÖDIK: a fájlnévre rendezés és onnan a
// 20 legújabb. Az ARTICLE_GUIDE_* fájlok neve SLUG, nem időbélyeg, tehát nem
// hordoz sorrendet. Az mtime sem járható: a CI friss checkoutot csinál, ott
// minden fájl mtime-ja azonos. Marad a valódi megoldás: egyszer olvassuk be.
//
// Csak a NYITÓ BEKEZDÉST tartjuk meg, nem a teljes markdownt — ennyi kell az
// ujjlenyomathoz, és a gyorsítótár így néhány kB, nem 6,5 MB.
let frissNyitasokCache = null;

function frissNyitasok() {
  if (frissNyitasokCache) return frissNyitasokCache;
  // 2026-12-08: ugyanaz a beolvasó, amiből az író a nyitó-szabályt kapja (core/opening-variety.js);
  // hiba → [] (nem ítélünk, de nem is bukunk)
  frissNyitasokCache = frissNyitasokMappabol(ARTICLES_DIR, { readdirSync, readFileSync, join }, OPENING_WINDOW);
  return frissNyitasokCache;
}

/**
 * Az ÉPP MOST publikált cikk kezdése is számítson a következő draftnál.
 * Enélkül a gyorsítótár azt jelentené, hogy egy futáson belül három egyforma
 * kezdés simán átmegy — pont az, amit a kapu meg akar fogni.
 */
function jegyezdAKezdest(articleMarkdown) {
  if (!frissNyitasokCache) return;      // még be sem olvastuk — az olvasás úgyis látni fogja
  const nyitas = firstParagraph(articleMarkdown);
  if (nyitas) frissNyitasokCache.unshift(nyitas);   // frissek elöl
}

// ===================================================================
// 1. SZINT: AUTOMATA STRUKTÚRA ELLENŐRZÉS (ingyenes!)
// ===================================================================

function runAutoCheck(articleMarkdown, type, meta = {}) {
  const issues = [];

  // Van YAML frontmatter? (trimStart: egy vezető sortörés/szóköz NE dobjon HAMIS
  // NO_FRONTMATTER-t egy jó cikkre — 2026-07-24. Az Író már normalizálva ment, ez
  // védőháló a már sorban álló / más ágon készült cikkekre.)
  if (!articleMarkdown.trimStart().startsWith('---')) {
    issues.push('NO_FRONTMATTER: A cikk nem YAML frontmatter-rel kezdődik');
  }

  // RÖVIDEN-DOBOZ (2026-07-29) — a főcím után álló egyenes válasz.
  //
  // MIÉRT MÉRJÜK: a ChatGPT, a Perplexity és a Google kivonat-doboza az oldal
  // TETEJÉT olvassa. Ha ott csak elbeszélő felütés van, mást idéznek helyettünk.
  // A szabály: shared/style-guide.md 2a + iro/guide promptok.
  //
  // NEM AZONNALI ELUTASÍTÁS (szándékosan): ez a lista csak a NO_FRONTMATTER /
  // NO_H1 / MISSING_SECTION / GUIDE_TOO_SHORT hibáknál dob azonnal. Egy friss
  // szabálynál a puha jelzés a helyes: az AI-ellenőrző megkapja visszajelzésként,
  // de egyetlen kész cikket sem lövünk le miatta az első napokban.
  //
  // SZERKEZETRE mérünk, nem a címke szövegére ("In short") — azt a fordító
  // lefordítja, és a nem-angol ágon némán hamis riasztást adna.
  const afterH1 = articleMarkdown.match(/^#\s+.+?$\r?\n+([\s\S]{0,400})/m);
  if (afterH1 && !/^\s*>/.test(afterH1[1])) {
    issues.push('NO_LEDE: Hiányzik a RÖVIDEN-doboz (> **In short:** …) közvetlenül a főcím után — az AI-keresők és a Google kivonat-doboza ezt olvassák (style-guide 2a).');
  } else if (afterH1) {
    const lede = (afterH1[1].match(/^\s*((?:>.*\r?\n?)+)/) || [])[1] || '';
    const words = lede.replace(/[>*]/g, '').trim().split(/\s+/).filter(Boolean).length;
    if (words > 60) {
      issues.push(`LEDE_TOO_LONG: A RÖVIDEN-doboz ${words} szó (max ~45) — ami hosszú, az már nem "röviden".`);
    }
  }

  // SABLON-CÍMKE SZIVÁRGÁS (2026-07-30) — AZONNALI ELUTASÍTÁS.
  //
  // 137 MEGJELENT cikk kezdődött szó szerint így: "**Hook:** You've probably…".
  // A címke az író- és guide-prompt PÉLDÁJÁBÓL másolódott a szövegbe, és kint
  // volt az élő oldalon. Semmi nem hat gépiesebbnek egy olvasónak, mint egy
  // látható sablon-felirat — a user épp "emberibb cikkeket" kért.
  //
  // Ez MISSING_SECTION-ként megy, tehát AZONNAL elutasít, AI-hívás nélkül:
  // olcsó, egyértelmű, és sosem kérdés, hogy hiba-e.
  const LABEL_LEAK = /^[ \t]*\*{0,2}(hook|intro|introduction|body|conclusion|outro|cta)\b[^\n]{0,24}[:.]\*{0,2}/im;
  const leak = articleMarkdown.match(LABEL_LEAK);
  if (leak) {
    issues.push(`MISSING_SECTION: SABLON-CÍMKE a szövegben ("${leak[0].trim().slice(0, 30)}") — ez a prompt utasítása, nem az olvasónak szól. Írd sima mondatként.`);
  }

  // HELYI/PRIVÁT CÍM LINKKÉNT (2026-07-31, Google-audit lelete): egy megjelent
  // útmutatóban kattintható http://localhost:5000 link volt — az író egy
  // README-példamondatot írt, és a renderelő linkké tette. Az olvasónál az
  // ilyen link a SAJÁT gépére mutat (semmit nem nyit meg), a truth-gate
  // link-vadásza pedig nem tudja tesztelni. Példaként EMLÍTENI szabad, de
  // kódformázásban (backtick), nem élő linkként. Puha jelzés az AI-bírónak.
  if (/\]\(https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.)[^)]*\)|(?<!\`)https?:\/\/(localhost|127\.0\.0\.1)[:\/][^\s\`]*(?!\`)/.test(articleMarkdown)) {
    issues.push('LOCAL_URL: helyi/privát cím (localhost, 127.0.0.1…) él linkként a szövegben — példaként backtick-ek közé való, élő linkként a semmibe mutat.');
  }

  // 💬 ISMERETLEN PROMPT-FORMA (2026-12-10, user: „ne csak javítva legyen, hanem többet ne forduljon elő!”):
  // a Prompt-tár és a /trending a 💬-példákból veszi a promptot (core/prompt-library.js promptJeloltek). Ha az
  // író olyan alakban adja, amit egyik forma sem fog meg, a prompt NÉMÁN kimarad — 12-10-én 65 így veszett el.
  // TANÁCSADÓ: nem buktat, csak leckét ír (core/auto-check-codes.js PROMPT_FORMAT_UNKNOWN).
  const ismeretlenForma = ismeretlenPromptForma(articleMarkdown);
  if (ismeretlenForma.length) {
    issues.push(`PROMPT_FORMAT_UNKNOWN: ${ismeretlenForma.length} 💬-példa a Prompt-tár számára felismerhetetlen alakban (pl. „${ismeretlenForma[0].sor.slice(0, 50)}”) — 💬 Example: "…" vagy kódblokk kell.`);
  }

  // Kötelező frontmatter mezők
  const frontmatterMatch = articleMarkdown.match(/^---\n([\s\S]*?)\n---/);
  if (frontmatterMatch) {
    const fm = frontmatterMatch[1];
    const required = ['title:', 'subtitle:', 'category:', 'read_time_minutes:', 'tags:'];
    for (const field of required) {
      if (!fm.includes(field)) {
        issues.push(`MISSING_FIELD: Frontmatter hiányzó mező: ${field.replace(':', '')}`);
      }
    }
  }

  // "What this means for you" szekció KÖTELEZŐ (brand szabály!)
  const hasWhatThisMeans = /what this means for you/i.test(articleMarkdown);
  if (!hasWhatThisMeans) {
    issues.push('MISSING_SECTION: Hiányzik a "What this means for you" szekció (brand szabály!)');
  }

  // Van H1 cím?
  if (!articleMarkdown.match(/^#\s+.+$/m)) {
    issues.push('NO_H1: Nincs H1 (# Cím) a cikkben');
  }

  // Hossz check
  const wordCount = articleMarkdown.split(/\s+/).length;
  if (wordCount < 150) {
    issues.push(`TOO_SHORT: Csak ${wordCount} szó (minimum 200 javasolt)`);
  }
  // GUIDE-oknál a hossz-szabály a core/article-length.js-ben él (EGY helyen) —
  // 550 alatt biztosan túl vékony a kezdőknek → ingyen (AI nélkül) buktatjuk.
  if (type === 'guide' && wordCount < 550) {
    issues.push(`GUIDE_TOO_SHORT: Csak ${wordCount} szó — az útmutató-szabály ${HOWTO_MIN}-${HOWTO_MAX} szó (core/article-length.js)`);
  }
  if (wordCount > 2500) {
    issues.push(`TOO_LONG: ${wordCount} szó — talán szét kéne bontani`);
  }

  // ===================================================================
  // ÍGÉRET-FEDEZET (2026-07-27, user-lelet): "Így próbáld ki az AI-videó-
  // avatárt a telefonodon öt perc alatt" — a user elolvasta és csak
  // nagyvonalakban írt róla. Kiderült: HÍRKÉNT íródott (d-id-news forrás),
  // ezért a 700-1200 szavas útmutató-szabály NEM vonatkozott rá — 657 szó,
  // egyetlen összevont "step-by-step" bekezdés, 0 másolható példa.
  // 107 ilyen hírcikkünk volt a 299-ből (36%): a cím utasítást ígér, a
  // szöveg áttekintést ad. A típus szerinti kapu nem elég — a CÍM ÍGÉRETÉT
  // kell fedezni, bármelyik agent írta.
  // ===================================================================
  const titleLine = (articleMarkdown.match(/^title:\s*"?([^"\n]+)/m) || [])[1] || '';
  const promisesSteps = /^(how to|your first|setting up|set up|step-by-step)\b/i.test(titleLine.trim())
    || /\bin (five|5|four|4|three|3|ten|10) minutes\b/i.test(titleLine)
    || /\bstep[- ]by[- ]step\b/i.test(titleLine);
  // ===================================================================
  // A HOSSZ-KAPU KÖRE — a cím ígérete VAGY a típus (2026-08-16, kódellenőrzés)
  // ===================================================================
  // A hossz MINDKÉT IRÁNYBAN őriz (2026-08-16). Eddig csak lefelé őriztünk, és
  // emiatt a "How to" cikkek 95%-a a felső határ FÖLÖTT volt, észrevétlenül.
  // Ugyanaz az alak, mint a 08-14-i prompt-szivárgásnál: a mérce iránya számít.
  //
  // ⚠️ ÉS A KÖRE IS. Az első változatban a FELSŐ határ a `promisesSteps`
  // címregex mögé került, az ALSÓ viszont a `type === 'guide'` mögé — ugyanarra
  // a fogalomra két különböző feltétel. Mérve: az útmutatóknak csak 32%-a esik
  // a regexbe, így az 52 túl hosszú útmutatóból 33-nak (63%) NEM volt felső
  // határa. Ezért a hossz-kapu köre most: a cím ígér lépéseket VAGY guide.
  //
  // A jelzés TANÁCSADÓ (nem szerepel a core/auto-check-codes.js blokkoló
  // listáján): nem utasít el és nem indít fizetős újraírást — leckét ír az
  // Írónak a következő cikkhez, akkor is, ha ez a cikk átment.
  const hosszKapuAlatt = promisesSteps || type === 'guide';
  if (hosszKapuAlatt) {
    const hossz = lengthIssue(wordCount);
    // A GUIDE_TOO_SHORT (kritikus) ugyanerről szól — ne mondjuk el kétszer.
    const marSzoltARovidrol = issues.some(i => i.startsWith('GUIDE_TOO_SHORT'));
    if (hossz?.code === 'TOO_THIN' && !marSzoltARovidrol) {
      const miert = promisesSteps
        ? `A cím utasítást ígér ("${titleLine.slice(0, 50)}"), de csak ${wordCount} szó`
        : `Útmutató, de csak ${wordCount} szó`;
      issues.push(`HOWTO_TOO_THIN: ${miert} — az ilyen cikk ${HOWTO_MIN}-${HOWTO_MAX} szó (core/article-length.js).`);
    }
    if (hossz?.code === 'TOO_LONG') {
      issues.push(`HOWTO_TOO_LONG: ${wordCount} szó (~${hossz.minutes.toFixed(1)} perc olvasás) — a cél ${HOWTO_MIN}-${HOWTO_MAX} szó, a felső kapu ${GATE_MAX}. A Facebookról érkező mobilolvasó ennyit ritkán olvas végig.`);
    }
  }

  // A LÉPÉS-FEDEZET viszont tényleg a CÍM ígéretéről szól — az marad a regexnél.
  if (promisesSteps) {
    // Lépés-szakaszok: "## Step 3 — …" vagy "## 3. …" vagy "### Step …"
    const stepSections = (articleMarkdown.match(/^#{2,3}\s+(step\s*\d|\d+[.)]\s)/gim) || []).length;
    if (stepSections < 3) {
      issues.push(`HOWTO_NO_STEPS: A cím utasítást ígér, de csak ${stepSections} számozott lépés-szakasz van (kell 4-7, "## Step 1 — …" formában), nem egyetlen összevont bekezdés.`);
    }
  }

  // HELYESÍRÁS — MEGFORDÍTVA 2026-08-02.
  //
  // Ez a kapu eddig az AMERIKAI alakokat jelölte hibának ("color → colour"),
  // mert ausztrál angolt írtunk. A közönség-mérés után (US 300 / AU 0) amerikaira
  // váltottunk — a promptokat átírtam, de EZT A NÉHÁNY SORT majdnem elnéztem.
  // Így minden új, helyesen amerikai cikk hamis hibalistával ment volna az
  // AI-bíróhoz: nem utasította volna el (a spelling nem kritikus hiba), de
  // rontotta volna a pontszámot és fölösleges átdolgozást szült volna — az pedig
  // pénz. TANULSÁG: egy szabály átírásakor a PROMPT csak a fele; a gépi kapukat
  // külön kell megkeresni, mert azok némán dolgoznak.
  // HELYESÍRÁS (2026-08-03 óta MUNKAMEGOSZTÁS):
  //   • a KISBETŰS brit alakot a core/quality-guard.js --fix INGYEN, gépileg
  //     kijavítja a build előtt — ezért itt NEM jelezzük. Ha jeleznénk, az
  //     ellenőrző visszaküldhetné a cikket ÁTDOLGOZÁSRA (fizetős AI-hívás)
  //     egy olyan hiba miatt, amit egy szócsere ingyen megold. Az író ettől
  //     még tanul belőle: a quality-guard tanulságot ír a közös könyvbe,
  //     amit a router MINDEN prompthoz hozzáfűz.
  //   • a NAGYBETŰS alakot viszont a gép SZÁNDÉKOSAN nem bántja (lehet
  //     tulajdonnév: "Centre for AI Safety", "Cohere Summarise"), ezért itt
  //     jelezzük — ez az a döntés, amihez tényleg ítélet kell.
  const capitalBritish = findBritish(articleMarkdown);
  if (capitalBritish.length) {
    issues.push(`BRITISH_SPELLING_NAME: nagybetűs brit alak — ${capitalBritish.join(', ')}. `
      + 'Ha közszó, írd amerikaiul; ha VALÓDI tulajdonnév (szervezet/termék neve), hagyd.');
  }

  // Click-bait klisé szavak
  const clichesForbidden = [
    "you won't believe",
    "game changer",
    "game-changer",
    "in today's fast-paced world",
    "are you ready to",
    "it's no secret"
  ];
  for (const cliche of clichesForbidden) {
    if (articleMarkdown.toLowerCase().includes(cliche)) {
      issues.push(`CLICHE: Tiltott klisé találva: "${cliche}"`);
    }
  }

  // ===================================================================
  // NYITÓMONDAT-MODOR (2026-08-16) — a szokást mérjük, nem szavakat tiltunk
  // ===================================================================
  // A 07-30-i tiltás az „Imagine…" nyitást kiirtotta (23,6% → 0,6%), de
  // részben rokon fordulatok léptek a helyére. A modell a SZÓT kerüli meg,
  // nem a SZOKÁST — szavakat tiltani végtelen macska-egér játék.
  // Ezért azt nézzük, hogy a friss termés EGYFORMÁN kezd-e; így minden
  // JÖVŐBELI divatszó is fennakad, nem csak a mai.
  // NEM kritikus hiba: nem utasít el, csak szól az AI-bírónak és leckét ír.
  try {
    const modor = repetitionIssue(articleMarkdown, frissNyitasok(), { window: OPENING_WINDOW });
    if (modor) {
      issues.push(`OPENING_REPETITIVE: A legutóbbi ${modor.window} cikkből ${modor.count} kezdődik ugyanígy ("${modor.signature}…"). Kezdj másképp — egy konkrét ténnyel, számmal, azzal, hogy mi változott és kinek, vagy egy harmadik személyű apró jelenettel; NE az olvasóhoz intézett kérdéssel vagy „If you…” feltétellel.`);
    }
  } catch { /* ha nem tudjuk beolvasni a friss cikkeket, ettől nem bukik az ellenőrzés */ }

  // ===================================================================
  // FORRÁS NÉLKÜLI ÁLLÍTÁSOK (2026-08-17, user-lelet) — core/guide-claims.js
  // ===================================================================
  // Három élő útmutatóban volt hamis tartalom, MIND ugyanabból a gyökérből:
  // az útmutató forrás nélkül készül, tehát a modell olyan felületet ír le,
  // amit sosem látott (kitalált gombnevek; Discord-gombok a webes leírásban;
  // rég megszűnt ingyenes próba). Mérve: 324/324 (100%) útmutatónak nincs
  // `_meta.source_link`-je, és 155-nek (48%) van konkrét felület-említése.
  //
  // A KAPU MAGÁT SZŰKÍTI: csak akkor szól, ha NINCS használható forráslink.
  // Mérve ez ma pontosan a 324 útmutatót jelenti és a 404 hírből NULLÁT —
  // vagyis ha az útmutatók egyszer forrást kapnak, ez magától elhallgat.
  //
  // MIND A HÁROM TANÁCSADÓ (nincs a BLOCKING_CODES listán): nem utasít el és
  // nem indít fizetős újraírást — leckét ír a következő cikkhez. Tüzelési
  // arány a valós korpuszon (ÚJRAMÉRVE 2026-08-17, két javítás után):
  // UI 62/324 (19%), ár 49/324 (15%), hozzáférés 3/324 (1%);
  // együtt 101/324 (31%), vagyis az útmutatók 69%-a egyetlen jelzést sem kap.
  try {
    issues.push(...guideClaimIssues(articleMarkdown, meta));
  } catch { /* az állítás-kapu hibája SOHA ne buktassa el az ellenőrzést */ }

  // ÁR-TILALOM (2026-11-01, user: „árakat nem közlünk!”) — hír ÉS útmutató, ELUTASÍT
  // (BLOCKING_CODES). A felismerő core/ar-tilalom.js; az olvasói példaszámot békén hagyja.
  try {
    const ar = arJelzes(articleMarkdown);
    if (ar) issues.push(ar);
  } catch { /* a felismerő hibája ne buktassa el az ellenőrzést */ }

  // ISMERT TÉVEDÉS (2026-11-04, user: „jó lenne, ha nem fordulnának elő ezek a hibák még egyszer!”) — ELUTASÍT
  // (BLOCKING_CODES): régi cím (chat.openai.com), átnevezett csomag (ChatGPT Team), hamis Apple-feltétel, kitalált
  // név, „megszűnt” élő termék… A minták és a javítási útmutatás: core/ismert-tevedesek.js. Eddig az új cikk ezekkel
  // is kiment, és csak a kézi átnézés találta meg. Az átdolgozás a jelzés „Fix:” részét kapja.
  try {
    const tev = tevedesJelzes(articleMarkdown, 'en');
    if (tev) issues.push(tev);
  } catch { /* a felismerő hibája ne buktassa el az ellenőrzést */ }

  // 🈲 IDEGEN ÍRÁSJEL (2026-12-20) — ELUTASÍT: „feel less like机器 (machine-made)” (heti vázlat), „hours of活动 time”
  // (élő útmutató). A bíráló látta, mégis átengedte. Idézett eredeti név (dalcím) nem hiba. core/idegen-iras.js
  try {
    const idegen = idegenIrasJelzes(articleMarkdown);
    if (idegen) issues.push(idegen);
  } catch { /* a felismerő hibája ne buktassa el az ellenőrzést */ }

  return { passed: issues.length === 0, issues, wordCount };
}

// ===================================================================
// 2. SZINT: AI ÍTÉLET (Gemini 2.5 Pro - INGYENES 50/nap!)
// ===================================================================

const REVIEWER_SYSTEM_PROMPT = `You are the Reviewer Agent for AI World HQ, an AI news portal for everyday people.

You are the QUALITY GATE. Your job is to decide if an article is good enough to publish.

YOU MUST CHECK:

1. BRAND VOICE: Is it teaching + friendly + explanatory? Does it explain technical terms?
2. AUDIENCE FIT: Is this for everyday people (not developers)? Is the language accessible?
3. US ENGLISH: Are spellings correct (color, organization, center)?
4. NO PROHIBITED CONTENT: No politics, medical/financial advice, celebrities, gambling, military. No comparisons or rankings between companies/products (not better, not worse, not "the best", not "which one to pick"); a company's claims about itself only attributed ("X says…").
5. STRUCTURE: Is there an opening, main content and a "What this means for you" section? A wrap-up, a success check in every step or advice for several reader types is NOT required — never ask for them.
6. FACTUAL ACCURACY: Any obvious hallucinations or invented facts, quotes, names, UI or prices? (Do NOT demand citations or a "Source:" line — our articles have none by design; the official source is checked separately.)
7. NO CLICHÉS: Is the writing fresh? No "game changer", "in today's fast-paced world", etc.
8. RESPECT: Does it avoid putting anyone down? Is it kind and non-judgmental?
9. BEGINNER CLARITY — ONLY for step-by-step guides (category "guide"); for news articles skip this and set clarity_score to null. Mentally walk through the steps AS A COMPLETE BEGINNER on a phone. A guide fails this check if ANY of these appear:
   - a vague action ("find the settings", "open the chat") without saying where to do it or what happens after (a general description such as "in the settings menu" is fine: the writer must NOT name buttons, icons or menus the official source does not name, so never ask for that);
   - no fallback where screens really differ by device or version (never demand one in every step);
   - an uncertain UI detail (menu name, button label, price, limit) stated as hard fact;
   - a promise the tool may not keep, or a paid feature not flagged as possibly paid;
   - a prerequisite that first appears mid-guide instead of in "Before you start";
   - steps so thin (a sentence or two) that the reader is left guessing.
   Score it as clarity_score 1-10: could a smart 70-year-old who never used this tool follow EVERY step without help and without being misled?
10. READER VALUE (this decides the difference between 7, 8 and 9): after reading, does the person know or can they do something SPECIFIC they could not get from the headline alone?
   - 9-10: specific facts, limits, reasons or worked examples in nearly every section; almost nothing could be moved into another article unchanged.
   - 8: clearly useful and specific, with a little general advice.
   - 7 or lower (= FAIL): mostly general statements or advice that would fit any AI article, sections that repeat each other, or an announcement retold without anything the reader can use, check or learn.
   Specific must also mean TRUE: an invented result, number, scene, tested claim or tool behavior is worse than a general sentence — FAIL it under point 6. Never ask the writer to add facts, examples or details that are not in the article or its source; ask to cut or tighten instead.
   When you fail an article for this, name the exact section or sentence that is filler, so the writer can cut or replace it. Being short is never a fault.

Respond with ONLY a single JSON object — no markdown fences, no commentary before or after — in EXACTLY this flat shape:
{"overall_score": <integer 1-10>, "clarity_score": <integer 1-10 for guides, null for news>, "decision": "PASS" or "FAIL", "issues": ["short issue", "short issue"], "verdict": "1-2 sentence reasoning"}

STRICT OUTPUT RULES (important for reliability):
- Output the JSON object and NOTHING else. No \`\`\` fences. No explanation.
- "issues" = at most 4 SHORT strings (one phrase each). Use [] if none. Avoid quotes/newlines inside the strings.
- Do NOT add any other fields (no nested "scores", no "praise").
- Keep "verdict" to one or two short sentences on a single line.

PASS rules: overall_score >= ${MIN_PASSING_SCORE} AND no prohibited content found AND (for guides) clarity_score >= ${MIN_PASSING_SCORE}. FAIL otherwise. When a guide fails on clarity, the "issues" must name the SPECIFIC steps/sentences that are vague or misleading, so the writer can fix them.`;

async function aiReview(articleMarkdown, sourceInfo, brandContext, isBrief = false) {
  // FONTOS: a brandContext-et NEM küldjük el teljes egészében!
  // A REVIEWER_SYSTEM_PROMPT már tartalmazza az összes szabályt.
  // A teljes 30k karakteres kontextus összezavarta a modellt (JSON output csonkolt lett).
  // RÖVIDHÍR-TUDATOSSÁG (2026-07-19): az utolsó esélyes rövidhírt NEM a teljes
  // cikk mélységéhez mérjük — őszinteség+érthetőség számít, a rövidség NEM hiba.
  const briefNote = isBrief ? `

NOTE: This is a LAST-RESORT NEWS BRIEF (deliberately short, ~200-250 words). Judge ONLY honesty, clarity and correct structure. Being short and lacking depth is BY DESIGN here — do NOT fail it for brevity or missing detail. Fail it only for dishonesty, confusion or broken structure.` : '';
  const userPrompt = `Review this article for publication.${briefNote}

SOURCE METADATA:
${sourceInfo}

ARTICLE TO REVIEW:
${articleMarkdown}
${skillsBlock('ellenorzo')}

Now provide your judgment as JSON only (the rules are in your instructions).`;

  // RETRY: max 2 próba a JSON parse hibára (az AI néha hibás JSON-t ad)
  let totalCost = 0;
  let lastError = 'unknown';
  let lastRaw = '';

  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await ask(userPrompt, {
      agentName: AGENT_NAME,
      systemPrompt: REVIEWER_SYSTEM_PROMPT,
      maxTokens: 1500,
      jsonMode: true
    });

    if (!response) { lastError = 'AI router null'; continue; }
    totalCost += response.costUsd || 0;
    lastRaw = response.text || '';

    const parsed = parseReview(lastRaw);
    if (parsed) {
      parsed._aiCost = totalCost;
      parsed._provider = response.provider;
      parsed._model = response.model;
      parsed._attempts = attempt;
      if (parsed._salvaged) console.log(`      🛟 Csonka JSON — mentő parserrel kinyerve (${parsed.decision} ${parsed.overall_score}/10)`);
      return parsed;
    }
    lastError = 'JSON parse + salvage failed';
    if (attempt < 2) console.log(`      ↻ JSON parse hiba — újrapróbálom (${attempt}/2)...`);
  }

  // Ha SOHA nem kaptunk választ (minden provider elesett = infrastruktúra-hiba,
  // nem a cikk hibája!) → NEM utasítjuk el, hanem kihagyjuk: a vázlat megmarad,
  // a következő futás újrapróbálja. (2026-07-07: Google-akadozás miatt jó cikk
  // került az elutasítottak közé.)
  if (lastError === 'AI router null' && !lastRaw) {
    console.log('      ⏭️  Minden provider elérhetetlen — a vázlat MARAD, következő körben újra.');
    return null;
  }

  // Mindkét próba elbukott — naplózzuk a NYERS választ a diagnózishoz
  saveParseFailure(lastRaw, lastError);
  return {
    overall_score: 0,
    decision: 'FAIL',
    issues: [`AI response JSON parse error after retries: ${lastError}`],
    verdict: 'Could not parse AI review (2 attempts)',
    _aiCost: totalCost,
    _parseFailed: true
  };
}

// ===================================================================
// ROBUSZTUS REVIEW-PARSER (provider-független)
// ===================================================================
// 1) Szigorú JSON.parse a kinyert {...}-ra.
// 2) Ha az elbukik (pl. Gemini csonka JSON-t adott), MENTŐ regex-kinyerés:
//    a döntéshez elég az overall_score + decision (+ verdict, issues).
// ===================================================================
function parseReview(raw) {
  if (!raw) return null;
  let text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');

  // 1) Szigorú próba
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start !== -1 && end !== -1 && end > start) {
    // 12-03: a modell néha szóközös kulcsot ad („ decision”) → a döntés elveszett volna
    try { return biraloKulcsok(JSON.parse(text.slice(start, end + 1))); } catch { /* megy a mentésre */ }
  }

  // 2) Mentő kinyerés — a két DÖNTŐ mező kell: score + decision
  const scoreM = text.match(/"?overall_score"?\s*[:=]\s*(\d{1,2})/i);
  const decM = text.match(/"?decision"?\s*[:=]\s*"?\s*(PASS|FAIL)/i);
  if (!scoreM && !decM) return null; // tényleg semmi értelmezhető

  const score = scoreM ? parseInt(scoreM[1], 10) : null;
  let decision = decM ? decM[1].toUpperCase() : null;
  // Ha csak az egyik van meg, a másikat a szabályból következtetjük
  if (!decision && score !== null) decision = score >= MIN_PASSING_SCORE ? 'PASS' : 'FAIL';
  if (score === null && decision) return null; // döntés pontszám nélkül nem megbízható → bukás-ág

  const verdM = text.match(/"?verdict"?\s*[:=]\s*"([^"]{0,300})/i);
  const issuesM = text.match(/"?issues"?\s*[:=]\s*\[([^\]]*)\]/i);
  const issues = issuesM
    ? issuesM[1].split(',').map(s => s.replace(/^[\s"]+|[\s"]+$/g, '')).filter(Boolean).slice(0, 4)
    : [];
  const clarM = text.match(/"?clarity_score"?\s*[:=]\s*(\d{1,2})/i);

  return {
    overall_score: score,
    clarity_score: clarM ? parseInt(clarM[1], 10) : null,
    decision,
    issues,
    verdict: verdM ? verdM[1].trim() : 'Salvaged from a partial AI response.',
    _salvaged: true
  };
}

// A nem értelmezhető NYERS választ kiírjuk, hogy később megnézhessük
function saveParseFailure(raw, err) {
  try {
    if (!existsSync(LOGS_DIR)) mkdirSync(LOGS_DIR, { recursive: true });
    const ts = new Date().toISOString().replace(/[:.]/g, '-');
    writeFileSync(join(LOGS_DIR, `reviewer-parsefail_${ts}.json`),
      JSON.stringify({ error: err, raw_length: (raw || '').length, raw }, null, 2), 'utf-8');
  } catch { /* a naplózás hibája ne döntse el a futást */ }
}

// ===================================================================
// DÖNTÉS ALAPJÁN MOZGATÁS
// ===================================================================

function moveToArticles(writerFilename, writerData, autoCheckResult, aiReviewResult) {
  if (!existsSync(ARTICLES_DIR)) mkdirSync(ARTICLES_DIR, { recursive: true });

  // Új fájlnév: ARTICLE_ prefix (cseréljük a WRITER_-t)
  const articleFilename = writerFilename.replace(/^WRITER_/, 'ARTICLE_');
  const articlePath = join(ARTICLES_DIR, articleFilename);

  // DÁTUM MEGŐRZÉSE: ha ez a cikk MÁR publikálva volt korábban (újra-közzététel,
  // pl. átdolgozás után), tartsuk meg az EREDETI published_at-ot — különben a
  // dátum mindig "mára" ugrana, és a 7 napos archívumban minden egy napnak tűnne.
  // ===================================================================
  // RÖGZÍTETT SLUG (2026-07-28) — a megjelent URL ÖRÖKRE ugyanaz marad.
  // ===================================================================
  // Ugyanaz a logika, mint a published_at-nál: ha a cikk MÁR megjelent, a
  // meglévő slug SÉRTHETETLEN. Enélkül egy cím-átdolgozás némán elköltöztetné
  // az oldalt, és a Google által indexelt régi cím 404 lenne — pontosan ez volt
  // a 2026-07-27-i Search Console-hiba (197 cikket érintett).
  // A SEO-őrszem ELSŐ éles körében kiderült, hogy a visszamenőleges rögzítés
  // csak a MEGLÉVŐ cikkeket fedte le: az újonnan megjelenők slug nélkül jöttek
  // ki (UNPINNED_SLUG, 10 cikk). Ez a sor zárja be a rést a forrásánál.
  // ===================================================================
  // A DÖNTÉS 2026-09-12 ÓTA KÖZÖS: core/publish-meta.js
  // ===================================================================
  // Ugyanezt a három lépést a CEO-felülbírálás útja (agents/ceo/
  // escalate-guides.js) NEM csinálta, és emiatt egy cikk `_meta.slug:
  // undefined`-dal ment ki élesbe. A logika ezért kiköltözött ide, és
  // MINDKÉT publikáló út onnan kéri. A viselkedés VÁLTOZATLAN — a modul
  // pontosan ezt az algoritmust tartalmazza, tesztekkel rögzítve.
  let prev = null;
  try { if (existsSync(articlePath)) prev = JSON.parse(readFileSync(articlePath, 'utf-8')); }
  catch { /* sérült előző fájl → új megjelenésként kezeljük */ }

  const pubMeta = publikalasMeta({ elozo: prev, uj: writerData, fajlnev: articleFilename, foglalt: foglaltSlugok(ARTICLES_DIR, { readdirSync, readFileSync, join }, articleFilename) });
  const publishedAt = pubMeta.publishedAt;
  const pinnedSlug = pubMeta.slug;

  // FORDÍTÁS-INVALIDÁLÁS: ha a cikk SZÖVEGE megváltozott (upgrade/rework
  // utáni újra-publikálás), a régi fordítás-cache elavult → töröljük, a
  // fordító a következő körben újrafordítja. (Enélkül a nem-angol oldalak
  // a RÉGI szöveget mutatnák tovább.)
  if (pubMeta.forditasElavult) {
    const transPath = join(PROJECT_ROOT, 'content', 'translations', articleFilename);
    if (existsSync(transPath)) {
      unlinkSync(transPath);
      console.log('   🌍 Fordítás-cache törölve (a szöveg változott — újrafordítás jön)');
    }
  }

  // Markdown formátumba mentjük a cikket (a meta + az AI review-val együtt)
  const finalArticle = {
    _meta: {
      ...writerData._meta,
      status: 'published',
      published_at: publishedAt,
      slug: pinnedSlug,
      auto_check: autoCheckResult,
      ai_review: aiReviewResult
    },
    article_markdown: writerData.article_markdown,
    original_title: writerData.original_title
  };

  writeFileSync(articlePath, JSON.stringify(finalArticle, null, 2), 'utf-8');

  // Töröljük az eredeti WRITER_ fájlt drafts-ból
  unlinkSync(join(DRAFTS_DIR, writerFilename));

  // KOMMUNIKÁCIÓ: ha átdolgozás után ment át, jelezzük a csapatnak (a kör bezárul),
  // és lezárjuk az ehhez a munkához tartozó nyitott "kell még adat" kéréseket.
  const to = writerData._meta?.type === 'guide' ? 'guide' : 'iro';
  const wasRework = (writerData._meta?.rework_attempts || 0) > 0;
  if (wasRework) {
    message('ellenorzo', to, 'info', `Rendben ✓ átment: "${writerData.original_title}" (${aiReviewResult?.score ?? '?'}/10)`, { ref: baseRef(writerFilename) });
    resolveNeed(baseRef(writerFilename));   // a kör elején nyitott 'need' lezárása
  }

  return articleFilename;
}

// Stabil azonosító a munka teljes életciklusára (REJECTED_/WRITER_/ARTICLE_ → közös alapnév)
function baseRef(filename) {
  return String(filename || '').replace(/^(REJECTED_|WRITER_|ARTICLE_)/, '');
}

// "Hiányos / kell még adat" típusú hibák felismerése a szövegből
function looksIncomplete(text) {
  return /truncat|incomplete|cut[\s-]?off|cuts? off|unfinished|mid-sentence|finish the|complete the (final |last )?section|missing (the )?(section|step|part)|too short|needs? more (detail|info|information|data|context)|add more/i.test(text || '');
}

function moveToRejected(writerFilename, writerData, autoCheckResult, aiReviewResult, { ujra = true } = {}) {
  if (!existsSync(REJECTED_DIR)) mkdirSync(REJECTED_DIR, { recursive: true });

  const rejectedFilename = writerFilename.replace(/^WRITER_/, 'REJECTED_');
  const rejectedPath = join(REJECTED_DIR, rejectedFilename);

  const rejectedRecord = {
    _meta: {
      ...writerData._meta,
      status: 'rejected',
      rejected_at: new Date().toISOString(),
      auto_check: autoCheckResult,
      ai_review: aiReviewResult,
      reason: aiReviewResult?.verdict || 'Auto-check failed',
      can_retry: ujra  // igaz: az Író-agent később újra megpróbálhatja; forrás nélküli útmutatónál hamis
    },
    article_markdown: writerData.article_markdown,
    original_title: writerData.original_title
  };

  writeFileSync(rejectedPath, JSON.stringify(rejectedRecord, null, 2), 'utf-8');
  unlinkSync(join(DRAFTS_DIR, writerFilename));

  // TANULÁS: feljegyezzük a leckét — a TÍPUSNAK megfelelő scope-ra,
  // hogy a megfelelő agent (Író vagy Útmutató) elő tudja hívni.
  recordLesson(aiReviewResult, autoCheckResult, writerData.original_title, writerData._meta?.type);

  // KOMMUNIKÁCIÓ: az Ellenőrző ELMONDJA a producernek (Író/Útmutató) MI A BAJ,
  // és ha a munka HIÁNYOS / KELL MÉG ADAT, azt külön 'need' üzenetként jelzi.
  const to = writerData._meta?.type === 'guide' ? 'guide' : 'iro';
  const title = writerData.original_title || rejectedFilename;
  const issues = [
    ...(autoCheckResult?.issues || []),
    ...(aiReviewResult?.issues || [])
  ];
  const probText = issues.length ? issues.slice(0, 3).join('; ') : (aiReviewResult?.verdict || 'minőségi kifogás');
  message('ellenorzo', to, 'problem', `Visszaadva javításra: "${title}" — mi a baj: ${probText}`, { ref: baseRef(rejectedFilename) });

  const allText = [aiReviewResult?.verdict, ...issues].join(' ');
  if (looksIncomplete(allText)) {
    message('ellenorzo', to, 'need', `Hiányos / kell még adat: "${title}" — egészítsd ki: ${probText}`, { ref: baseRef(rejectedFilename) });
  }

  return rejectedFilename;
}

// ===================================================================
// TANULÁS: lecke feljegyzése (autonóm visszacsatolás)
// ===================================================================
// FONTOS: a guide-ok hibái 'guide' scope-ra, a cikkeké 'iro' scope-ra
// kerülnek — így a guide-agent loadLessons()-je (scope:'guide') tényleg
// LÁTJA a saját korábbi bukásait, és nem ismétli meg őket. (Automatikus
// tanulás: minden elutasítás → lecke → következő íráskor + rework-nél előjön.)
// A `published: true` az ÁTMENŐ cikk útja (2026-08-16, kódellenőrzés): ilyenkor
// csak a TANÁCSADÓ auto-jelzésekből lesz lecke, AI-ítélet nélkül. Enélkül a
// HOWTO_TOO_LONG és az OPENING_REPETITIVE néma volt: a recordLesson KIZÁRÓLAG
// a moveToRejected()-ből futott, tehát a publikált cikk hibájából senki nem
// tanult — a kapu be volt kötve, de a gyakorlatban nem csinált semmit.
function recordLesson(aiReviewResult, autoCheckResult, title, type, opts = {}) {
  const publikalt = !!opts.published;

  // A jelzés VÁLTOZÓ része (szószám, ujjlenyomat) a naplóé; a LECKE állandó —
  // különben minden elutasítás ÚJ emléket hozna létre a meglévő erősítése
  // helyett. A szöveg a core/auto-check-codes.js-ben él, angolul, mert az
  // Író promptjába kerül vissza.
  const autoIssues = publikalt
    ? advisoryIssues(autoCheckResult?.issues)
    : (autoCheckResult?.issues || []);
  const reasons = autoIssues.map(lessonFor);

  // Átmenő cikknél nincs AI-ítélet, amiből tanulni kéne — az átment.
  if (!publikalt) {
    // 2026-12-31: a bíró szabad szövege NEM lecke (egyetlen cikk hibajegye) — csak az általános megfelelője (core/lecke-rend.js).
    reasons.push(...biraloLeckek([...(aiReviewResult?.issues || []), aiReviewResult?.verdict], type === 'guide' ? 'guide' : 'iro'));
  }

  const scope = type === 'guide' ? 'guide' : 'iro';
  // GÉPI ZAJ-SZŰRŐ (2026-08-03): a technikai hibaüzenet NEM lecke. Korábban
  // "AI response JSON parse error at position 237" típusú sorok kerültek a
  // tanulság-tárba, és SZÁZSZOR olvasódtak vissza az író promptjába
  // (accessCount 305!) — az írót semmire nem tanítják, csak hígítják a
  // valódi leckéket. Az ilyen hibát a napló rögzíti, a memória nem.
  const MACHINE_NOISE = /JSON parse error|Unterminated string|Unexpected token|at position \d+|ReferenceError|TypeError|SyntaxError|ECONN|ETIMEDOUT|AbortError|AI router null/i;
  // A rétegzett MEMÓRIÁBA mentjük (az adott agent innen hívja elő) — minden ok külön emlék
  const tags = publikalt
    ? ['advisory', 'lesson', type === 'guide' ? 'guide' : 'article']
    : ['rejection', 'lesson', type === 'guide' ? 'guide' : 'article'];
  for (const reason of [...new Set(reasons)].slice(0, 4)) {
    if (!reason || MACHINE_NOISE.test(reason) || !tartosLecke({ scope, text: reason })) continue;
    remember(scope, reason, { tags });
  }
}

// ===================================================================
// LOG MENTÉS
// ===================================================================

function saveRunLog(stats) {
  if (!existsSync(LOGS_DIR)) mkdirSync(LOGS_DIR, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logfile = join(LOGS_DIR, `reviewer_${timestamp}.json`);
  writeFileSync(logfile, JSON.stringify(stats, null, 2), 'utf-8');
}

// ===================================================================
// FŐ FUTTATÁS
// ===================================================================

async function main() {
  const args = parseArgs();

  console.log('👁️  ELLENŐRZŐ AGENT INDUL');
  console.log('─'.repeat(60));

  // 1. Brand kontextus
  const brandContext = loadBrandContext();
  console.log(`📚 Brand kontextus betöltve (${brandContext.length} karakter)`);

  // 2. Cikkek listázása amik várnak
  const writers = listAwaitingReview(args.file);

  if (writers.length === 0) {
    console.log('💤 Nincs WRITER_* fájl ami várja az ellenőrzést.');
    console.log('   (Futtasd először az Írót: node agents/iro/agent.js)');
    return;
  }

  const toReview = args.limit ? writers.slice(0, args.limit) : writers;
  console.log(`📋 ${writers.length} cikk vár ellenőrzésre`);
  console.log(`🎯 Most ellenőrzendő: ${toReview.length}\n`);

  // 3. Statisztika
  const stats = {
    started_at: new Date().toISOString(),
    total: toReview.length,
    passed: 0,
    failed: 0,
    auto_check_failed: 0,
    ai_review_failed: 0,
    total_cost_usd: 0,
    by_article: []
  };

  // 4. Egyenként ellenőrizzük
  for (const writerFilename of toReview) {
    console.log(`🔍 Ellenőrzés: ${writerFilename.slice(0, 60)}...`);

    const writerPath = join(DRAFTS_DIR, writerFilename);
    const writerData = JSON.parse(readFileSync(writerPath, 'utf-8'));
    let markdown = writerData.article_markdown;

    // ZOMBI-VÉDELEM (2026-07-19, SkillOpt-tanulság): LEVETT témájú guide SOHA
    // nem publikálható újra — bármilyen úton került is ide, töröljük.
    try {
      const { isRemovedTopic } = await import('../../core/topic-dedup.js');
      const wTitle = writerData.original_title || ((markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1] || '';
      if (writerData._meta?.type === 'guide' && isRemovedTopic(writerData._meta || {}, wTitle)) {
        unlinkSync(writerPath);
        console.log('   🧟 LEVETT TÉMA — nem publikálható, piszkozat törölve.\n');
        stats.removed_topic_dropped = (stats.removed_topic_dropped || 0) + 1;
        continue;
      }
    } catch { /* őr-hiba nem állítja meg az ellenőrzést */ }

    // 🔒 VISSZAELLENŐRZÉS-KAPU (2027-01-01, core/ellenorizheto.js): hivatalos súgócikk nélküli útmutató nem jelenik meg,
    // és átdolgozásra sem megy (az átírás nem pótolja a forrást). Minden fizetős lépés ELŐTT dől el.
    if (megjelenhet(writerData._meta, 1, writerFilename).kod === 'NINCS_FORRAS') {
      const nev = moveToRejected(writerFilename, writerData, { passed: false, issues: [NINCS_FORRAS_JELZES] },
        { decision: 'FAIL', verdict: NINCS_FORRAS_JELZES, skipped_ai: true }, { ujra: false });
      console.log(`   🔒 NEM JELENIK MEG: nincs hozzá hivatalos súgócikk, ezért nem ellenőrizhető vissza → ${nev}\n`);
      stats.failed++; stats.auto_check_failed++;
      stats.by_article.push({ writer: writerFilename, decision: 'FAIL', reason: 'nem ellenőrizhető vissza', skipped_ai: true });
      continue;
    }

    // 4a. Auto check (ingyenes)
    const autoCheckResult = runAutoCheck(markdown, writerData._meta?.type, writerData._meta || {});
    // 🛡️ CSALÁS-HÍR (2026-11-24, csalás-figyelő 7. rész): a sablon és a példaüzenet kapui (mindkettő elutasít), és a
    // forrás-kapuk + az AI-bíró a példaüzenet NÉLKÜLI szöveget kapják (a kitalált üzenet nem tényállítás). Az igazság-
    // kapu ugyanezt maga teszi (core/truth-gate.js). Nem csalás-hírnél semmi nem változik.
    const csalasE = csalasHir(writerData._meta);
    let vizsgaltMd = csalasE ? peldaBlokkNelkul(markdown) : markdown;
    if (csalasE) {
      const szerkezet = csalasSzerkezetHiba(markdown);
      if (szerkezet.length) { autoCheckResult.issues.push(`SCAM_TEMPLATE_MISSING: ${szerkezet.join('; ')}`); autoCheckResult.passed = false; }
      const biztonsag = peldaBlokk(markdown) ? peldaBiztonsag(peldaBlokk(markdown)) : [];
      if (biztonsag.length) { autoCheckResult.issues.push(`SCAM_EXAMPLE_UNSAFE: ${biztonsag.join('; ')}`); autoCheckResult.passed = false; }
      console.log(`   🛡️ csalás-sablon: ${szerkezet.length || biztonsag.length ? '❌ ' + [...szerkezet, ...biztonsag].join('; ').slice(0, 140) : '✅ az 5 fejezet és a biztonságos példa rendben'}`);
    }
    // 🧭 FORRÁS ↔ TÉMA ŐR (2026-11-10, user: „többször ne forduljanak elő ezek a hibák!”): hat régi HÍR a
    // forrásától független útmutató volt (Jamf-hír → ChatGPT-hangmód). Ha a cikk olyan eszközről szól, amit a
    // TELJES forrásszöveg sehol nem említ → SOURCE_TOPIC_MISMATCH; ha 2+ magabiztos gomb-/menünév nincs a
    // forrásban → UI_NOT_IN_SOURCE (mindkettő elutasít; az átdolgozó a leckét kapja).
    // Forrásszöveg nélkül / kivonatból NEM ítél. Szabályok és mérés: core/forras-tema.js.
    try {
      const forrasJelzesek = forrasHirJelzesek({ ...writerData, article_markdown: vizsgaltMd }, cikkForrasSzovege(writerData._meta) || '');
      if (forrasJelzesek.length) { autoCheckResult.issues.push(...forrasJelzesek); autoCheckResult.passed = false; }
    } catch { /* őr-hiba nem állítja meg az ellenőrzést */ }
    // 📘 SÚGÓ-ALAPÚ ÚTMUTATÓ (2026-11-11, hír-elsőbbség 3. rész): a gomb-/menüneveket a HIVATALOS súgócikken
    // mérjük (core/sugo-parositas.js) — 2+ hiányzó → GUIDE_UI_NOT_IN_HELP (elutasít). Súgó nélkül nem ítél.
    // A letöltött súgószövegek EGY helyen: a súgó-mérés és (11-12, TÉNYKÖZPONT 0d) a „kitalált név” gát is ezt használja.
    let szovegek = [];
    try {
      const sugoLista = sugoForrasok(writerData._meta);   // CSAK a sugo_alapu útmutatóra (a régi kézi forráslistára nem)
      if (sugoLista.length) {
        const eredetek = [];   // honnan jött a súgó (csak a naplóba)
        for (const s of sugoLista) { const sz = await sugoSzoveg(s.url, s.felfedezett ? { felfedezettEszkoz: s.eszkoz } : undefined); if (sz?.szoveg) { szovegek.push(sz.szoveg); eredetek.push(sz.honnan); } }
        const eredetSzoveg = { tar: 'a tárból', elo: 'élő letöltés', 'regi-tar': '⚠️ régi tárolt példány' };
        const eredet = eredetek.length ? ' (' + [...new Set(eredetek.map(h => eredetSzoveg[h] || 'ismeretlen eredet'))].join(', ') + ')' : '';
        const j = sugoUtmutatoJelzes(markdown, szovegek.join('\n\n'));
        console.log(`   📘 súgó-mérés: ${szovegek.length ? (j ? '❌ ' + j.slice(0, 120) : '✅ a gombnevek a súgóban vannak') + eredet : '⏭️ a súgó nem tölthető le — nem ítél'}`);
        if (j) { autoCheckResult.issues.push(j); autoCheckResult.passed = false; }
      }
    } catch { /* őr-hiba nem állítja meg az ellenőrzést */ }
    // 🔒 van súgócikke, de a szövege most nem olvasható: mérés nélkül nem megy ki, a vázlat a következő futásra vár
    const kiadhato = megjelenhet(writerData._meta, szovegek.length, writerFilename);
    if (!kiadhato.kimehet) {
      console.log(`   ⏸️  VISSZATARTVA: ${kiadhato.ok} — a következő futás újrapróbálja\n`);
      stats.truth_held = (stats.truth_held || 0) + 1;
      stats.by_article.push({ writer: writerFilename, decision: 'SKIPPED', reason: kiadhato.ok });
      continue;
    }
    // 📘 ÚTMUTATÓ ↔ SÚGÓ (2027-01-01): az élő útmutatókban talált hibák szabályai (core/utmutato-allitas.js)
    try {
      if (writerData._meta?.type === 'guide') {
        const j = utmutatoJelzesek(markdown, szovegek.join('\n\n'));
        if (j.length) { autoCheckResult.issues.push(...j); autoCheckResult.passed = false; }
      }
    } catch { /* őr-hiba nem állítja meg az ellenőrzést */ }
    // 🧯 SÚGÓ NÉLKÜL NINCS GOMBNÉV (2026-11-12, TÉNYKÖZPONT 0c): ha az útmutató eszközéhez nincs (vagy csak részleges)
    // hivatalos súgó, vagy cégfüggetlen, akkor 2+ magabiztos gomb-/menünév → GUIDE_UI_NO_HELP (elutasít). A teljes
    // súgós eszközt és a letöltött súgószöveggel mérhetőt NEM ítéli (azt a fenti súgó-mérés teszi). Csak útmutatóra.
    try {
      if (writerData._meta?.type === 'guide' && !SUGO_NELKULI_FELULET_BE) {
        console.log('   ⏸️ súgó nélküli felület-mérés: kikapcsolva');
      } else if (writerData._meta?.type === 'guide' && sugoForrasok(writerData._meta).length > 0) {
        // súgóra épülő útmutató, amelynek a súgó-letöltése nem sikerült: a GUIDE_UI_NOT_IN_HELP sem ítél ilyenkor,
        // és a súgó nélküli mérce itt hamis riasztás lenne (az útmutatónak VAN jóváhagyott súgója)
        console.log('   ⏭️ súgó nélküli felület-mérés: az útmutató jóváhagyott súgóra épül — nem ítél');
      } else if (writerData._meta?.type === 'guide') {
        // eszköz és cég: a cikk fejlécéből, mint az útmutató-kapuknál; ha ott nincs, a _meta-ból
        const fmKulcs = k => { const x = (markdown.match(/^---\n([\s\S]*?)\n---/) || [])[1]?.match(new RegExp('^' + k + ':\\s*(.*)$', 'm')); return x ? x[1].trim().replace(/^["']|["']$/g, '') : ''; };
        const tool = fmKulcs('tool') || writerData._meta?.tool || '';
        const company = fmKulcs('company') || writerData._meta?.company || '';
        const j = sugoNelkuliFeluletJelzes(markdown, { szint: forrasSzint(tool, company).szint, vanSugoSzoveg: szovegek.length > 0 });
        console.log(`   🧯 súgó nélküli felület-mérés: ${j ? '❌ ' + j.slice(0, 120) : '✅ nincs konkrét gombnév'}`);
        if (j) { autoCheckResult.issues.push(j); autoCheckResult.passed = false; }
      }
    } catch { /* őr-hiba nem állítja meg az ellenőrzést */ }
    console.log(`   📐 Auto check: ${autoCheckCimke(autoCheckResult.passed, autoCheckResult.issues)}`);
    if (!autoCheckResult.passed) {
      autoCheckResult.issues.slice(0, 3).forEach(i => console.log(`      • ${i}`));
    }

    // Ha az auto check elbukik komoly hibákkal, nem is hívunk AI-t (spórolunk).
    // A LISTA a core/auto-check-codes.js-ben él — EGY helyen, mert az Író és az
    // Útmutató is ugyanezt kérdezi, és korábban másképp válaszolt (2026-08-16).
    const criticalAutoFailures = blockingIssues(autoCheckResult.issues);

    if (criticalAutoFailures.length > 0) {
      // Azonnal elutasítjuk, nem hívunk AI-t
      const rejectedName = moveToRejected(writerFilename, writerData, autoCheckResult, {
        decision: 'FAIL',
        verdict: 'Critical auto-check failures: ' + criticalAutoFailures.join('; '),
        skipped_ai: true
      });
      console.log(`   ❌ ELUTASÍTVA (auto): ${rejectedName}\n`);
      stats.failed++;
      stats.auto_check_failed++;
      stats.by_article.push({
        writer: writerFilename,
        decision: 'FAIL',
        reason: 'auto-check critical',
        skipped_ai: true
      });
      continue;
    }

    // 🚪 ZÁRÓKAPU (2026-12-31, user: „hibásan így ne menjenek ki a cikkek”): a lenti gépi javítók átírják a szöveget,
    // ezért utánuk MINDEN kódos szabály újra lefut (core/javitas-kapu.js) — ingyenes.
    const erkezett = markdown;
    const zaroHibak = md => {
      const sugoJel = szovegek.length ? sugoUtmutatoJelzes(md, szovegek.join('\n\n')) : null;
      return [...new Set([...blockingIssues(runAutoCheck(md, writerData._meta?.type, writerData._meta || {}).issues),
        ...kapuHibak(md, writerData, cikkForrasSzovege(writerData._meta) || ''), ...blockingIssues(sugoJel ? [sugoJel] : [])])];
    };
    // Ha a kitalálás-vizsgálat nem tudott lefutni (nincs / olvashatatlan válasz): egyszer újra, utána a vázlat a következő futásra vár.
    const ketszer = async fn => { const a = await fn(); if (!a.hiba) return a; const b = await fn(); return { ...b, koltseg: (a.koltseg || 0) + (b.koltseg || 0) }; };
    const visszatart = mi => {
      console.log(`   ⏸️  VISSZATARTVA: a(z) ${mi} nem tudott lefutni — átnézés nélkül nem megy ki, a következő futás újrapróbálja\n`);
      stats.truth_held = (stats.truth_held || 0) + 1;
      stats.by_article.push({ writer: writerFilename, decision: 'SKIPPED', reason: mi + ' nem futott le' });
    };

    // ✍️ KITALÁLÁS-VÁGÓ (2026-12-28, core/iro-minoseg.js): a nem igazolható mondatokat a KÓD törli; ha túl sok, a cikk visszamegy.
    // A csalás-hírnek (kitalált példaüzenet a sablon része) és a heti cikknek saját kapuja van.
    if (!csalasE && !hetiForras(writerData)) {
      // ♻️ NYITÓ-KAPU (12-28, core/opening-variety.js): kopott kezdésnél csak a nyitó bekezdés íródik át; a vágó ezt is átnézi
      const ny = await nyitasJavito({ md: markdown, ask });
      stats.total_cost_usd += ny.koltseg;
      if (ny.atirt) {
        markdown = vizsgaltMd = writerData.article_markdown = ny.md;
        console.log(`   ♻️ nyitás átírva: „${ny.regi.slice(0, 80)}…” → „${ny.uj.slice(0, 120)}…”`);
      } else if (ny.ok) console.log(`   ♻️ nyitás: maradt az eredeti (${ny.ok})`);
      const vago = await ketszer(async () => await kitalalasVago({ md: markdown, forras: writerData._meta?.type === 'guide' ? szovegek.join('\n\n') : (cikkForrasSzovege(writerData._meta) || cikkKivonat(writerData._meta) || ''), ask }));
      stats.total_cost_usd += vago.koltseg;
      if (vago.hiba) { visszatart('kitalálás-vágó'); continue; }
      if (vago.vissza.length) {
        const rejectedName = moveToRejected(writerFilename, writerData, autoCheckResult, { decision: 'FAIL', overall_score: 5, issues: vago.vissza, verdict: 'Kitalált vagy nem igazolható mondatok: ' + vago.vissza.length });
        console.log(`   ✂️ VISSZA AZ ÍRÓNAK — ${vago.vissza.length} nem igazolható mondat: ${vago.vissza[0].slice(0, 140)} → ${rejectedName}\n`);
        stats.failed++;
        stats.by_article.push({ writer: writerFilename, rejected: rejectedName, decision: 'FAIL', reason: 'kitalalas', cost_usd: vago.koltseg });
        continue;
      }
      (vago.igazolt || []).forEach(m => console.log(`   ✂️ marad (a forrás igazolja): ${m.slice(0, 140)}`));
      (vago.szukitett || []).forEach(x => console.log(`   ✂️ szűkítve: ${x.volt.slice(0, 200)} → ${x.lett.slice(0, 200)}`));
      if (vago.md !== markdown) markdown = vizsgaltMd = writerData.article_markdown = vago.md;
      if (vago.torolt.length) {
        stats.kitalalas_vagva = (stats.kitalalas_vagva || 0) + vago.torolt.length;
        vago.torolt.forEach(m => console.log(`   ✂️ kivágva (nem igazolható): ${m.slice(0, 140)}`));
      } else console.log('   ✂️ kitalálás-vágó: nincs kivágandó mondat');
      // ⚖️ ELLENTMONDÁS-JAVÍTÓ (12-28, core/ellentmondas.js): amit a cikk MÁSKÉPP mond, mint a forrása. Útmutatónál csak az író
      // hangos gondolkodását keresi (a súgóhoz mérést a hitelesség-bíró végzi).
      const em = await ketszer(async () => await ellentmondasJavito({ md: markdown, forras: writerData._meta?.type === 'guide' ? '' : (cikkForrasSzovege(writerData._meta) || ''), ask }));
      stats.total_cost_usd += em.koltseg;
      if (em.hiba) { visszatart('ellentmondás-javító'); continue; }
      em.maradt.forEach(x => console.log(`   ⚖️ nem javítva (${x.ok}): ${x.s.slice(0, 140)}`));
      if (em.vissza.length) {
        const rejectedName = moveToRejected(writerFilename, writerData, autoCheckResult, { decision: 'FAIL', overall_score: 5, issues: em.vissza, verdict: 'Ellentmond a forrásának: ' + em.vissza.length });
        console.log(`   ⚖️ VISSZA AZ ÍRÓNAK — ${em.vissza[0].slice(0, 200)} → ${rejectedName}\n`);
        stats.failed++;
        stats.by_article.push({ writer: writerFilename, rejected: rejectedName, decision: 'FAIL', reason: 'ellentmondas', cost_usd: em.koltseg });
        continue;
      }
      if (em.javitott.length) {
        markdown = vizsgaltMd = writerData.article_markdown = em.md;
        em.javitott.forEach(x => console.log(`   ⚖️ a forráshoz igazítva: ${x.volt.slice(0, 200)} → ${x.lett.slice(0, 200)}`));
      } else console.log('   ⚖️ ellentmondás-javító: a cikk egyezik a forrásával');
      if (markdown !== erkezett) {
        const zaro = zaroHibak(markdown);
        console.log(`   🚪 zárókapu a gépi javítás után: ${zaro.length ? '❌ ' + zaro[0].slice(0, 160) : '✅ minden szabály rendben'}`);
        if (zaro.length) {
          const rejectedName = moveToRejected(writerFilename, writerData, { ...autoCheckResult, passed: false, issues: zaro }, { decision: 'FAIL', overall_score: 5, issues: zaro, verdict: 'A gépi javítás után szabályt sért: ' + zaro.join('; '), skipped_ai: true });
          stats.failed++;
          stats.by_article.push({ writer: writerFilename, rejected: rejectedName, decision: 'FAIL', reason: 'zarokapu' });
          continue;
        }
      }
    }

    // 4b. AI review (Gemini Pro ingyenes 50/nap)
    // 2026-11-06: hiteles névlista + mai dátum + „a forrás címében szereplő név VALÓDI”
    // (a Gemini Omni 1.2 Flash hírt „kitalált név” miatt utasította el) — core/biralo-forrasinfo.js
    // 🛡️ csalás-hírnél a bíró a jeleket és a lépéseket a forráshoz + a kézzel ellenőrzött tárhoz méri (core/csalas-sablon.js)
    const sourceInfo = biraloForrasInfo(writerData) + (csalasE ? csalasBiroKiegeszites(writerData._meta.csalas.csatorna) : '');

    let aiReviewResult = await aiReview(vizsgaltMd, sourceInfo, brandContext, writerData._meta?.brief_attempt === true);

    // 🛟 TÉVES „KITALÁLT NÉV” KIFOGÁS — KÓD-BIZTOSÍTÉK (2026-11-06, user: „a hibák ne forduljanak többet elő”).
    // A bíró MÉGIS kitaláltnak mondhatja a hivatalos forrásban álló / hiteles listás nevet (Gemini Omni 1.2 Flash,
    // Gemini Notebook, Claude Opus 5.5…). Ilyenkor: egyszer újrabírálat javító megjegyzéssel, és a téves kifogás
    // SEHOVA nem jut tovább (elutasítás oka, átdolgozó „Fix:”-e, memória-lecke). Szabályok: core/biralo-forrasinfo.js.
    if (aiReviewResult) {
      // 11-12 (0d): útmutatónál a source_link üres → a forrás-hír és a letöltött súgó igazolja a nevet.
      // Hírnél a régi összeállítás, változatlanul.
      const nevForras = writerData._meta?.type === 'guide'
        ? utmutatoNevForras(writerData._meta, { sugoSzovegek: szovegek })
        : hetiForras(writerData) || {
          originalTitle: writerData.original_title || '',
          sourceUrl: String(writerData._meta?.source_link || '').trim(),
          sourceText: String(cikkForrasSzovege(writerData._meta) || cikkKivonat(writerData._meta) || '')
        };
      // C2: az útmutató-szabályok (névlista-megfogalmazás + idézőjel nélküli név) CSAK útmutatónál; hírnél opció nélkül, a régi viselkedés.
      const nevOpt = writerData._meta?.type === 'guide' ? { utmutato: true } : {};
      const elso = tevesNevKifogas(aiReviewResult, nevForras, nevOpt);
      if (elso.nevek.length) {
        console.log(`   🛟 Téves „kitalált név” kifogás (a név a hivatalos forrásban / hiteles listán van): ${elso.nevek.join(', ')} → újrabírálat`);
        const ujra = await aiReview(vizsgaltMd, sourceInfo + nevJavitoMegjegyzes(elso.nevek), brandContext, writerData._meta?.brief_attempt === true);
        // az első bírálat költsége (a lenti közös sor csak a VÉGSŐ bírálatét adja hozzá)
        if (ujra) stats.total_cost_usd += aiReviewResult._aiCost || 0;
        let vegso = ujra || aiReviewResult;
        const masodik = tevesNevKifogas(vegso, nevForras, nevOpt);
        const kivett = [...elso.teves, ...(ujra ? masodik.teves : [])];
        vegso.issues = ujra ? masodik.maradt : elso.maradt;
        if (masodik.verdictTeves || (!ujra && elso.verdictTeves)) {
          vegso.verdict = vegso.issues.length ? 'Remaining issues: ' + vegso.issues.join('; ') : 'Only a wrong "invented name" objection — overruled by code (the name is in the official source).';
        }
        // Ha a FAIL-nak a téves név-kifogáson kívül NINCS más oka, nem buktatjuk: a hitelesség-kapu (teljes
        // forrásszöveggel) úgyis átnézi publikálás előtt. Az érthetőségi kaput ez NEM érinti.
        if (vegso.decision !== 'PASS' && !vegso.issues.length) {
          vegso.decision = 'PASS';
          vegso.overall_score = Math.max(Number(vegso.overall_score) || 0, MIN_PASSING_SCORE);
          vegso.nev_felulbiralva_pass = true;
        }
        vegso.nev_felulbiralva = { nevek: elso.nevek, kivett_kifogasok: kivett };
        aiReviewResult = vegso;
        (stats.nev_felulbiralva = stats.nev_felulbiralva || []).push({ file: writerFilename, cim: writerData.original_title || '', nevek: elso.nevek, ujrabiralat: !!ujra, dontes: vegso.decision });
      }
    }

    // 🛟 NEM LÉTEZŐ IDÉZETRE ÉPÜLŐ KIFOGÁS — KÓD-BIZTOSÍTÉK (2026-12-03, user: „B legyen”).
    // A Docs feliratos útmutatót a bíráló 7/10-re buktatta: „Duplicate "Table Table" in Step 4 and 5” —
    // a cikkben NINCS ilyen. Ha a kifogás azt állítja, hogy valami BENNE VAN a szövegben, de egyik idézett
    // része sincs a cikkben: egyszer újrabírálat javító megjegyzéssel, és a téves kifogás SEHOVA nem jut
    // tovább (elutasítás oka, átdolgozó, memória-lecke). Szabályok + teszt: core/biralo-idezet.js.
    if (aiReviewResult) {
      const elsoQ = nemLetezoIdezetKifogas(aiReviewResult, vizsgaltMd);
      if (elsoQ.teves.length || elsoQ.verdictTeves) {
        console.log(`   🛟 Téves kifogás — az idézett szöveg nincs a cikkben: ${elsoQ.idezetek.map(q => `"${q}"`).join(', ') || '(verdikt)'} → újrabírálat`);
        const ujra = await aiReview(vizsgaltMd, sourceInfo + idezetJavitoMegjegyzes(elsoQ.idezetek), brandContext, writerData._meta?.brief_attempt === true);
        if (ujra) stats.total_cost_usd += aiReviewResult._aiCost || 0;   // az első bírálat költsége
        const vegso = ujra || aiReviewResult;
        const masodikQ = nemLetezoIdezetKifogas(vegso, vizsgaltMd);
        const kivett = [...elsoQ.teves, ...(ujra ? masodikQ.teves : [])];
        vegso.issues = ujra ? masodikQ.maradt : elsoQ.maradt;
        if (ujra ? masodikQ.verdictTeves : elsoQ.verdictTeves) {
          vegso.verdict = vegso.issues.length ? 'Remaining issues: ' + vegso.issues.join('; ') : 'Only objections to text that is not in the article — overruled by code.';
        }
        // Ha a FAIL-nak a téves kifogáson kívül NINCS más oka, nem buktatjuk (a hitelesség-kapu úgyis átnézi).
        // Az érthetőségi kaput ez NEM érinti.
        if (vegso.decision !== 'PASS' && !vegso.issues.length) {
          vegso.decision = 'PASS';
          vegso.overall_score = Math.max(Number(vegso.overall_score) || 0, MIN_PASSING_SCORE);
          vegso.idezet_felulbiralva_pass = true;
        }
        vegso.idezet_felulbiralva = { idezetek: elsoQ.idezetek, kivett_kifogasok: kivett };
        aiReviewResult = vegso;
        (stats.idezet_felulbiralva = stats.idezet_felulbiralva || []).push({ file: writerFilename, cim: writerData.original_title || '', idezetek: elsoQ.idezetek, ujrabiralat: !!ujra, dontes: vegso.decision });
      }
    }

    if (!aiReviewResult) {
      console.log(`   ⚠️  AI review failed — megőrizzük újra próbáláshoz\n`);
      stats.ai_review_failed++;
      stats.by_article.push({
        writer: writerFilename,
        decision: 'SKIPPED',
        reason: 'AI router returned null'
      });
      continue;
    }

    stats.total_cost_usd += aiReviewResult._aiCost || 0;

    const clarityInfo = aiReviewResult.clarity_score != null ? `, érthetőség: ${aiReviewResult.clarity_score}/10` : '';
    console.log(`   🤖 AI ítélet: ${aiReviewResult.decision} (score: ${aiReviewResult.overall_score}/10${clarityInfo})`);
    if (aiReviewResult.verdict) console.log(`      💭 ${aiReviewResult.verdict}`);

    // 4c. Döntés alapján mozgatás
    // KEZDŐ-ÉRTHETŐSÉGI KAPU (guide-oknál): a clarity_score is legyen >= MIN_PASSING_SCORE
    // (12-25-ig a prompt 7-et mondott, a kód 8-at kért: a bíráló PASS-t adott, a cikk mégis bukott, konkrét kifogás nélkül).
    // Ha a modell nem adott clarity_score-t, NEM buktatunk (parse-variancia
    // ne büntessen) — a fő kapu az overall + decision marad.
    const clarityOk = writerData._meta?.type !== 'guide'
      || aiReviewResult.clarity_score == null
      || aiReviewResult.clarity_score >= MIN_PASSING_SCORE;
    // 2026-07-22 audit: ez eddig CSAK akkor fűzte be az érthetőség-indokot, ha a
    // bíráló nulla egyéb kifogást írt. Csakhogy ez a kapu pont az ELLENTMONDÓ
    // válaszra való (PASS + jó összpontszám, de gyenge clarity) — ilyenkor a bíráló
    // gyakran írt 1-2 apró, MÁS kifogást, így a VALÓDI elutasítási ok (érthetőség)
    // sosem jutott el az átdolgozóhoz: a guide a rossz visszajelzés alapján javított,
    // körbe-körbe, amíg el nem fogytak a próbái. Most mindig befűzzük.
    if (!clarityOk) {
      const clarityIssue = `Beginner clarity too low (${aiReviewResult.clarity_score}/10): steps are vague or could mislead a first-time user`;
      aiReviewResult.issues = [clarityIssue, ...(aiReviewResult.issues || [])];
    }
    const finalPass = aiReviewResult.decision === 'PASS' && aiReviewResult.overall_score >= MIN_PASSING_SCORE && clarityOk;

    // HITELESSÉG-KAPU (2026-07-16, user: "ne legyen hallucináció publikálva"):
    // a minőségben átment cikk UTOLSÓ szűrője — halott/kitalált link vagy az
    // AI-bíró által fogott kitalált állítás = NEM publikálódik. AI-hiba = HOLD:
    // a piszkozat marad, a következő futás újrapróbálja.
    if (finalPass) {
      // 📘 12-02: súgó-alapú útmutatónál a bíró a fent letöltött hivatalos súgót is látja (core/truth-gate.js)
      const gate = await truthGate(writerData, { ask, sugoSzovegek: szovegek });
      stats.total_cost_usd += gate.cost || 0;
      if (!gate.pass && gate.hold) {
        console.log(`   ⏸️  VISSZATARTVA (hitelesség-bíró nem elérhető): ${gate.blockers[0] || ''}\n`);
        stats.truth_held = (stats.truth_held || 0) + 1;
        logGate({ file: writerFilename, action: 'hold', reasons: gate.blockers, confidence: gate.confidence });
        continue; // marad a drafts-ban
      }
      if (!gate.pass) {
        aiReviewResult.decision = 'FAIL';
        aiReviewResult.issues = gate.blockers.slice(0, 4);
        aiReviewResult.verdict = 'Hitelesség-kapu blokkolta: ' + (gate.blockers[0] || '').slice(0, 200);
        const rejectedName = moveToRejected(writerFilename, writerData, autoCheckResult, aiReviewResult);
        console.log(`   🛡️  HITELESSÉG-BLOKK: ${rejectedName} — ${gate.blockers[0]?.slice(0, 90)}\n`);
        stats.truth_blocked = (stats.truth_blocked || 0) + 1;
        logGate({ file: writerFilename, action: 'block', reasons: gate.blockers, confidence: gate.confidence });
        // Lecke a KÖZÖSBE (mindenki lássa) + a SZERZŐ saját rekeszébe STABIL
        // szöveggel (2026-07-16, user: "külön memóriája... ne essenek bele
        // mindig ugyanabba a hibába") — ismétlődéskor erősödik, nem duplikálódik.
        // A közös lecke szövegébe VÁLTOZÓ adat (az adott cikk állítása) kerül,
        // ezért ott a `kulcs` adja a dedupot — lásd a hívás fölötti leletet.
        try {
          // 🔑 STABIL KULCS (2026-09-06, mérés). A fenti komment azt állította,
          // hogy „ismétlődéskor erősödik, nem duplikálódik" — a SZERZŐI hívásra
          // (állandó szöveg) igaz volt, EBBE a sorba viszont a cikk konkrét
          // állítása van beleírva, tehát MINDEN blokk ÚJ emléket gyártott.
          // Élesben mérve: a 130 `shared` emlékből 89 (68%) innen származó,
          // egyszeri eset-napló. Mivel a `lessonsBlock()` csak a legfelső
          // NÉGY `shared` emléket fűzi minden agent minden promptjába, és a
          // rangsor gyakorlatilag frissesség, ezek a naplók a decay 08-30-i
          // újraélesztése óta a négy hely 56%-át vitték (az utolsó négy napon
          // 3-at a 4-ből) — kiszorítva a tartós leckéket.
          // A kulccsal a lecke EGY helyet foglal, a példa pedig mindig friss.
          // 2026-12-31: a konkrét állítás a naplóban marad, a közös lecke állandó mondat (core/lecke-rend.js).
          remember('shared', ALLANDO.HITELESSEG_KAPU);
          const authorScope = writerData._meta?.type === 'guide' ? 'guide' : 'iro';
          const isLink = (gate.blockers[0] || '').startsWith('Halott');
          remember(authorScope, isLink ? ALLANDO.HALOTT_LINK : ALLANDO.KITALALT_ALLITAS,
            { tags: ['truth-gate'] });
        } catch { /* lecke-hiba nem állít meg */ }
        continue;
      }
      if (gate.warnings.length) console.log(`   ⚠️  kapu-figyelmeztetés (nem blokkol): ${gate.warnings[0].slice(0, 90)}`);
      // 🧬 DUPLIKÁCIÓ-ŐR (2027-01-01, user: „csak akkor, ha összevonja az újat a régivel, vagy törli a régit!”): a teljes szöveg
      // dönt. Összevonásnál az új szó szerinti részei a régi cikkbe kerülnek, és ez a vázlat nem jelenik meg külön.
      let dup = null;
      try {
        const kodok = m => blockingIssues(runAutoCheck(m, writerData._meta?.type, writerData._meta || {}).issues);
        dup = await duplikacioOr({
          data: writerData, fajlnev: writerFilename.replace(/^WRITER_/, 'ARTICLE_'), ask,
          hibak: (m, regi) => { const volt = new Set(kodok(regi).map(issueCode)); return kodok(m).filter(h => !volt.has(issueCode(h))); }
        });
      } catch (e) { console.log('   ⚠️ duplikáció-őr hiba: ' + e.message); }
      if (dup) {
        stats.total_cost_usd += dup.koltseg;
        if (dup.sor) console.log('   ' + dup.sor);
        if (!dup.kimehet) {
          if (dup.kesz) { unlinkSync(writerPath); stats.osszevonva = (stats.osszevonva || 0) + 1; }
          stats.by_article.push({ writer: writerFilename, decision: dup.kesz ? 'MERGED' : 'SKIPPED', reason: dup.sor, cost_usd: dup.koltseg });
          continue;
        }
      }
      // ✍️ VALÓDI PRÓBA (2026-12-28, core/iro-minoseg.js): az útmutató egyik példakérését lefuttatjuk, a kapott választ KÓD teszi be.
      // Itt, a kapuk UTÁN: így egy átdolgozás már nem írhatja át a valódi választ. Hiba esetén a cikk próba nélkül megy ki.
      if (writerData._meta?.type === 'guide') {
        const proba = await valodiProba({ md: writerData.article_markdown, meta: writerData._meta, ask });
        stats.total_cost_usd += proba.koltseg;
        const probaHiba = proba.betett ? zaroHibak(proba.md) : [];   // 🚪 12-31: a betett válasz sem sérthet szabályt
        if (probaHiba.length) { proba.betett = false; proba.ok = 'szabályt sértene — ' + probaHiba[0].slice(0, 120); }
        if (proba.betett) { writerData.article_markdown = proba.md; writerData._meta.valodi_proba = proba.meta; stats.valodi_proba = (stats.valodi_proba || 0) + 1; }
        console.log(proba.betett ? `   🧪 valódi próba betéve (${proba.meta.model})` : `   🧪 valódi próba nélkül: ${proba.ok}`);
      }
      const articleName = moveToArticles(writerFilename, writerData, autoCheckResult, aiReviewResult);
      console.log(`   ✅ PUBLIKÁLVA: ${articleName}`);
      if (dup?.tett === 'regiLe') {
        try { dup.utana(JSON.parse(readFileSync(join(ARTICLES_DIR, articleName), 'utf-8'))._meta.slug, articleName); }
        catch (e) { console.log('   ⚠️ a régi cikk levétele nem sikerült: ' + e.message); }
      }

      // ===================================================================
      // TANULÁS ÁTMENŐ CIKKNÉL IS (2026-08-16, user-döntés)
      // ===================================================================
      // A tanácsadó jelzések (túl hosszú, egyforma kezdés) SZÁNDÉKOSAN nem
      // utasítanak el — a user döntése: "tanuljon, de ne utasítson el".
      // Eddig viszont a recordLesson CSAK a moveToRejected()-ből futott, így
      // az átmenő cikk jelzése nyomtalanul elveszett: a kapu be volt kötve,
      // és mégsem csinált semmit (52/321 útmutató, mérve).
      //
      // ⚠️ MIÉRT NEM AZ AI-BÍRÓNAK ADJUK ODA: a bíró PASS/FAIL-t mond. Ha elé
      // tennénk, hogy "ez a cikk túl hosszú", levihetné a pontszámot 7 alá —
      // abból elutasítás, abból FIZETŐS újraírás lenne. Épp az, amit a user
      // elvetett. A lecke-könyv ingyenes, és a KÖVETKEZŐ cikket javítja.
      const tanacsok = advisoryIssues(autoCheckResult.issues);
      if (tanacsok.length) {
        try {
          recordLesson(null, autoCheckResult, writerData.original_title, writerData._meta?.type, { published: true });
          console.log(`   📎 lecke a következő cikkhez: ${tanacsok.map(i => i.split(':')[0]).join(', ')}`);
        } catch { /* a lecke-hiba SOHA ne állítsa meg a publikálást */ }
      }
      // A frissen publikált kezdés számítson a következő draftnál is.
      jegyezdAKezdest(markdown);
      console.log('');
      stats.passed++;
      stats.by_article.push({
        writer: writerFilename,
        article: articleName,
        decision: 'PASS',
        score: aiReviewResult.overall_score,
        cost_usd: aiReviewResult._aiCost
      });
    } else {
      const rejectedName = moveToRejected(writerFilename, writerData, autoCheckResult, aiReviewResult);
      console.log(`   ❌ ELUTASÍTVA: ${rejectedName}\n`);
      stats.failed++;
      stats.by_article.push({
        writer: writerFilename,
        rejected: rejectedName,
        decision: 'FAIL',
        score: aiReviewResult.overall_score,
        cost_usd: aiReviewResult._aiCost
      });
    }
  }

  // 5. Log mentés
  stats.finished_at = new Date().toISOString();
  stats.duration_seconds = (new Date(stats.finished_at) - new Date(stats.started_at)) / 1000;
  saveRunLog(stats);

  // 6. Összefoglaló
  console.log('─'.repeat(60));
  console.log('📊 ÖSSZEFOGLALÓ:');
  console.log(`   Ellenőrzött: ${stats.total}`);
  console.log(`   ✅ Publikálva: ${stats.passed}`);
  console.log(`   ❌ Elutasítva: ${stats.failed}`);
  if (stats.truth_blocked) console.log(`   🛡️  Hitelesség-blokk: ${stats.truth_blocked}`);
  if (stats.truth_held) console.log(`   ⏸️  Visszatartva (bíró nem elérhető): ${stats.truth_held}`);
  console.log(`      • Auto-check fail: ${stats.auto_check_failed}`);
  console.log(`      • AI fail: ${stats.failed - stats.auto_check_failed}`);
  console.log(`   AI költség: $${stats.total_cost_usd.toFixed(4)}`);
  console.log(`   Időtartam: ${stats.duration_seconds.toFixed(1)}s`);
  console.log('─'.repeat(60));

  const passRate = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(0) : 0;
  console.log(`\n📈 Sikerességi arány: ${passRate}% (cél: 70-90%)`);

  if (stats.passed > 0) {
    console.log(`✨ ${stats.passed} cikk vár publikálásra a content/articles/-ban`);
  }
  if (stats.failed > 0) {
    console.log(`📝 ${stats.failed} cikk visszakerült rejected/-be (újraírható)`);
  }
}

// ===================================================================
// INDÍTÁS
// ===================================================================

main().catch(error => {
  console.error('💥 KRITIKUS HIBA:', error);
  process.exit(1);
});
