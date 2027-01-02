// ===================================================================
// FORDÍTÓ AGENT (translator) — a publikált cikkek/útmutatók fordítása
// ===================================================================
//
// Minden publikált ARTICLE_* markdownját lefordítja a cél-nyelvekre, és
// GYORSÍTÓTÁRAZZA (content/translations/<ARTICLE...>.json = { hu:"md", es:"md", ... }).
// Idempotens: csak a HIÁNYZÓ (még le nem fordított) párokat fordítja, ezért
// minden futáskor az új cikkekkel halad. A build.js innen veszi a fordításokat;
// ami még nincs lefordítva, ott angol fallback megy.
//
// FUTTATÁS:
//   node agents/translator/agent.js               -- max LIMIT pár/futás
//   node agents/translator/agent.js --limit 30
//   node agents/translator/agent.js --lang hu     -- csak egy nyelv
//   node agents/translator/agent.js --force       -- meglévőket is újrafordít
//   node agents/translator/agent.js --concurrency 4  -- egyszerre hány cikk (alap: 4)
//
// CÉL-NYELVEK: magyar + nagy világnyelvek (angol a FORRÁS, azt nem fordítjuk).
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import {
  titleLooksUntranslated, bodyLooksUntranslated, masNyelven,
  FAIL, shouldRetryTranslation, retryTokenFrame, RETRY_WAIT_MS, looksLikePromptLeak,
  idegenIrasBeszivargas, hozzatoldottSajat, kimaradtBekezdes
  , angolValasztKer, cimbolEltuntNev, elveszettGombok, tobbszavasGombok, funkcioNevek, modNevek, menuUtak, forditottArany, mindenkinekTulzas, angolBirtokos
} from '../../core/translation-guard.js';
import { rosszSzopar, szoparTiltja, szoparokPrompt, kettosNevuto, eltuntSugocim } from '../../core/fordito-szoparok.js';   // 12-31: ismert félrefordítások
import { looksTruncated, translationTooShort } from '../../core/truncation-guard.js';
import { applyFixes } from '../../core/hu-proofread.js';
import { huAllandoJavit } from '../../core/hu-allando-hibak.js';   // 🇭🇺 12-31: jogosítványtábla → rendszámtábla
import { loadStore as loadHuStore } from '../../core/hu-review.js';
import { orderForTranslation, pruneFails } from '../../core/translation-queue.js';
import { fileHandback, sourceDefect } from '../../core/handback.js';
import { remember } from '../../core/memory-manager.js';
import { peldaDomainJavit } from '../../core/example-domain.js';
import { forditasEgyezik } from '../../core/csalas-sablon.js';   // 🛡️ 11-24 csalás-példablokk kapu
import { SZOTAR, szotarBetolt, hianyzoForditasok, valaszFeldolgoz } from '../../core/trend-forditas.js';
import { angolDarabok, csere, gepJavithatja, javitoPrompt, ujjlenyomat, valaszFeldolgoz as valaszJavito, MAX_FUTASONKENT as JAVITO_MAX } from '../../core/forditas-javito.js';
import { meteredBlocked } from '../../core/budget.js';   // 🔎 a kemény költségkeret ELŐZETES ellenőrzése (ugyanaz, mint az ai-router paid-only ága)
import { SEO_HUES_BE } from '../../core/seo-kapuk.js';   // 🔎 SEO 3. rész: hu/es keresőcím kapcsoló (BE 2026-11-30, user-jóváhagyás)
import {
  jeloltek as seoJeloltek, seoForditasKor, szotarBetolt as seoSzotarBetolt, SZOTAR_UT as SEO_SZOTAR_UT,
  orszemBetolt, orszemIr, orszemKikapcsolva, orszemKimaradt, orszemHiba, elsoCikkek, mintaSorok, keretSzunet
} from '../../core/seo-forditas.js';
import { forgalom30 } from '../../core/seo-iro.js';
import { cimTag } from '../../core/title-tag.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const ARTICLES_DIR = join(ROOT, 'content', 'articles');
const TRANS_DIR = join(ROOT, 'content', 'translations');
const AGENT_NAME = 'translator';

// Bukás-számláló (2026-07-13, cég-hierarchia): ne próbálkozzunk némán a
// végtelenségig — 2 bukás UGYANARRA a (cikk, nyelv) párra ÉS hibás forrás
// → visszaadás az Írónak (a modell-hiba NEM ok, az magától rendeződik).
const FAILS_PATH = join(ROOT, 'memory', 'translation-failures.json');
function loadFails() { try { return JSON.parse(readFileSync(FAILS_PATH, 'utf-8')); } catch { return {}; } }
function saveFails(f) { writeFileSync(FAILS_PATH, JSON.stringify(f, null, 2), 'utf-8'); }

// Cél-nyelvek (kód → emberi név az LLM-promptnak). Az 'en' a forrás.
// 2026-07-31: a NÉMET és a FRANCIA kivezetve. Nyolc hét alatt NULLA látogató
// jött róluk, miközben együtt 1158 oldalt jelentettek — a honlap 40%-át —, és
// terhelték a Google feltérképezési keretét (1546 oldalunk "feltérképezve, de
// nincs indexelve"). A meglévő fordítások a lemezen MARADNAK, csak újat nem
// gyártunk: a döntés visszafordítható, elég ide visszaírni a két nyelvet.
// Megtakarítás: a fordítási költség fele, kb. 11 dollár havonta.
export const LANGS = {
  hu: 'Hungarian',
  es: 'Spanish'
};

function parseArgs() {
  const a = process.argv.slice(2);
  // maxMinutes: FALI-ÓRA keret. A darabszám-limit (80) mellé kell, mert egy nagy
  // backfillnél a 80 pár átlépheti a CI 12 perces plafonját (fizetős→ingyenes
  // esésnél lassabb a fordítás) → timeout → piros X → részleges fordítás → gyűlik.
  // 9 perc: a fordító tiszta kilépéssel megáll, marad ~3 perc egy lassú utolsó
  // fordításnak is a 12-es plafonig; a maradékot a következő futás viszi.
  // concurrency: hány cikken dolgozunk EGYSZERRE (2026-07-27). 4 sáv a mért
  // ~30-80 mp/fordítás mellett ~4x átbocsátást ad, így egy futás friss termése
  // (36-52 fordítás) belefér az időkeretbe — nem csúszik át a következő futásra.
  const p = { limit: 16, force: false, lang: null, maxMinutes: 9, concurrency: 4, minta: false, seoMinta: 10, ki: null, seoKi: false };
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '--limit' && a[i + 1]) p.limit = parseInt(a[++i], 10) || 16;
    else if (a[i] === '--force') p.force = true;
    else if (a[i] === '--lang' && a[i + 1]) p.lang = a[++i];
    else if (a[i] === '--max-minutes' && a[i + 1]) p.maxMinutes = parseFloat(a[++i]) || 9;
    else if (a[i] === '--concurrency' && a[i + 1]) p.concurrency = Math.max(1, parseInt(a[++i], 10) || 4);
    // 🔎 MINTA-MÓD (SEO 3. rész): a legolvasottabb N cikk hu+es keresőcím-mintája, a szótárat/őrszemet NEM írja
    else if (a[i] === '--seo-minta') { p.minta = true; if (a[i + 1] && /^\d+$/.test(a[i + 1])) p.seoMinta = Math.max(1, parseInt(a[++i], 10)); }
    else if (a[i] === '--ki' && a[i + 1]) p.ki = a[++i];
    // --seo-ki: a hu/es keresőcím-mellékkör kimarad. A Telegram „fordíts” parancs adja (ceo/instruct.js): az a CI-től
    // független csoportban fut, és két egyidejű író a szótárat (content/seo-forditas.json) összeveszhetné (parkolt review M7, 12-07).
    else if (a[i] === '--seo-ki') p.seoKi = true;
  }
  return p;
}

function loadCache(file) {
  const p = join(TRANS_DIR, file);
  if (!existsSync(p)) return {};
  try { return JSON.parse(readFileSync(p, 'utf-8')); } catch { return {}; }
}
function saveCache(file, data) {
  if (!existsSync(TRANS_DIR)) mkdirSync(TRANS_DIR, { recursive: true });
  // A példa-cím NEM honosítható (ejemplo.com, pelda.hu = létező oldalak) → core/example-domain.js
  for (const k of Object.keys(data)) data[k] = peldaDomainJavit(data[k]);
  writeFileSync(join(TRANS_DIR, file), JSON.stringify(data, null, 2), 'utf-8');
}

const SYSTEM = `You are a professional translator for a friendly AI-news + how-to website for everyday people. Translate faithfully and naturally (warm, clear — not robotic). Do NOT translate brand/product names (ChatGPT, Gemini, Claude, Copilot, etc.) or REAL program code (commands, code with actual syntax, API endpoints, JSON keys, file names). HOWEVER: example prompts and messages that a user would TYPE TO AN AI ASSISTANT are human text — ALWAYS translate them, even when they appear inside quotes, after a 💬 marker, or inside backticks/code fences. In the BODY keep all Markdown intact (## headings, lists, **bold**, emojis, line breaks) and translate only the human text.

"PLAIN ENGLISH" IN A PROMPT means "easy to understand", in the READER'S language. Never make the reader ask for an English
answer: Hungarian "közérthető magyar nyelven", Spanish "en un español sencillo".

THE "IN SHORT" BOX (2026-07-29): every article now opens with a blockquote right
after the # title, like "> **In short:** …". TRANSLATE BOTH THE LABEL AND THE
SENTENCE — the label is human text, not a brand name. Keep the "> " and the bold
markers exactly as they are. Natural local equivalents:
  Hungarian "**Röviden:**" · Spanish "**En resumen:**"
Never leave "In short" in English on a non-English page.

SCAM ALERT EXAMPLE BLOCK (2026-11-24): a scam-alert article may contain a fictional example message — a blockquote
that starts with a line like "> 🧪 [sms]". Keep that first line EXACTLY as it is (the channel word stays English).
Keep every "> " prefix, the 👤 sender line and the 📌 subject line markers. Inside "[[n|…]]" keep the brackets, the
number and the "|" exactly, and translate only the text after "|". NEVER change, translate or localize a web
address, e-mail address or phone number (e.g. "parcel-track.example.com", "+1 (555) 555-0199") — copy them letter
for letter. Translate the message text itself and the 3 numbered explanations under it.

BUTTON AND MENU NAMES: keep the on-screen name exactly as in the English text, in bold, and put its meaning in parentheses after it
the first time: "Tap **Add dish**" → Hungarian "Koppints az **Add dish** (fogás hozzáadása) gombra", Spanish "Toca **Add dish** (añadir
plato)". The reader has to find that name on the screen; a translated name alone may not exist there.

"CUT BY 3 TIMES" / "3X FEWER" means down to a third: Hungarian "harmadára csökkent" (NEVER "háromszorosára csökkent"), Spanish
"se redujo a un tercio" (never "redujo 3 veces"). "GENERALLY AVAILABLE" means officially released, not free for all: Hungarian
"hivatalosan is elérhető", Spanish "ya está disponible de forma general" (never "mindenki számára elérhető" / "para todos").
Never leave an English 's on a company name.

TITLE OF A HELP ARTICLE named in the text: keep the original English title in quotation marks (your own translation of it may follow in
parentheses), because the reader has to find that article.

A PRODUCT NAME THAT IS ALSO AN ORDINARY WORD stays a name, in titles too: the assistant "Instinct" is never "ösztön" or "instinto".

TITLES AND SUBTITLES: never translate word-for-word. Rewrite them as a NATIVE headline a local journalist would write — natural word order, correct grammar, instantly understandable. Watch out for English "your X" in generic statements: in many languages the natural form is the plain definite noun, not a possessive (e.g. Hungarian: "Your Cloud Services" → "a felhőszolgáltatások", NOT "felhőszolgáltatásaid(at)"). If a literal translation sounds odd or ambiguous, rephrase the meaning instead.

READER ADDRESS — MANDATORY, SITE-WIDE CONVENTION (2026-07-14, never mix within one article):
- Hungarian: INFORMAL (tegeződés) throughout — "kattints", "nyisd meg", "hozd létre". NEVER "Ön", "kattintson", "nyissa meg".
- Spanish: INFORMAL "tú" throughout — never "usted".
ADD NOTHING: every statement in the translation must be in the English text. "A guide" is never "our guide"
(NEVER "útmutatónk", "cikkünk", "nuestra guía" unless the English says "our"). Never mention the source text you were given.
PLAIN WORDS over jargon: prefer common local words everyday readers know (e.g. Hungarian: "platform" → "oldal/szolgáltatás", "avatár" → "digitális másolat" where natural). Keep brand names as-is.

Output EXACTLY this format, nothing else (keep the three labels in English, each on its own line):
TITLE: <translated title>
SUBTITLE: <translated subtitle>
BODY:
<the full translated body in Markdown>`;

// Frontmatter szétválasztás + érték-kiolvasás
function splitFrontmatter(md) {
  // trimStart (2026-09-28): a 09-27-i heti összefoglaló "\n\n---"-tal kezdődött → némán
  // nem fordítódott le („nincs frontmatter-e"). A kimenet-ellenőrzés (lent) már eddig is így nézte.
  const m = String(md || '').trimStart().match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  return m ? { fm: m[1], body: m[2] } : null;
}
function fmValue(fm, key) {
  const m = fm.match(new RegExp('^' + key + ':\\s*(.*)$', 'm'));
  return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
}

// Egy cikk fordítása: cím+alcím+törzs LLM-mel, de a FRONTMATTERT MI állítjuk
// össze (az angolból, lecserélt title/subtitle-lel) → a záró --- mindig megvan,
// így a build mindig ki tudja olvasni a fordított címet.
// Az alap token-keret. 16000: a "gondolkodási" tokenek IS ebbe számítanak.
const BASE_TOKENS = 16000;

// A visszatérés MINDIG objektum: sikernél {text, cost}, bukásnál {reason, cost}.
// 2026-08-13-ig hat különböző ok adott csupasz null-t, és a hívó mindet
// ugyanannak látta ("❌ sikertelen / érvénytelen") — amikor élesben elbukott
// két magyar fordítás, UTÓLAG NEM LEHETETT MEGMONDANI, melyik ok volt.
// Az indok most a naplóba is kimegy, és az újrapróba-döntést is ez hozza.
async function translateMarkdown(markdown, langName, { maxTokens = BASE_TOKENS } = {}) {
  const parts = splitFrontmatter(markdown);
  if (!parts) return { reason: FAIL.NO_FRONTMATTER, cost: 0 };
  const enTitle = fmValue(parts.fm, 'title');
  const enSub = fmValue(parts.fm, 'subtitle');

  const nyelv = Object.keys(LANGS).find(k => LANGS[k] === langName) || '';
  const gombok = [...new Set([...tobbszavasGombok(parts.body), ...funkcioNevek(parts.body), ...modNevek(parts.body), ...menuUtak(parts.body)])].filter(g => !szoparTiltja(markdown, g, nyelv));   // 12-31, 5. adag: név szerint is megkapja, mi nem fordítható le
  const szavak = [szoparokPrompt(nyelv, markdown), gombok.length ? `- Button and feature names that must stay in English, letter by letter (meaning in parentheses after them): ${gombok.map(g => `"${g}"`).join(', ')}` : ''].filter(Boolean).join('\n');
  const prompt = `Translate the following into ${langName}. Use the exact output format (TITLE / SUBTITLE / BODY).${szavak ? `\n\nUse these translations:\n${szavak}` : ''}\n\nTITLE: ${enTitle}\nSUBTITLE: ${enSub}\nBODY:\n${parts.body}`;
  // 16000: a gemini-2.5-flash "gondolkodási" tokenjei IS ebbe a keretbe számítanak —
  // 6000-nél a hosszú (1200 szavas) útmutatóknál a látható fordítás csonkult (2026-07-03).
  const r = await ask(prompt, { agentName: AGENT_NAME, systemPrompt: SYSTEM, maxTokens });
  if (!r || !r.text) return { reason: FAIL.NO_RESPONSE, cost: r?.costUsd || 0 };

  const t = r.text;
  const tm = t.match(/TITLE:\s*(.+)/);
  const sm = t.match(/SUBTITLE:\s*(.+)/);
  const bm = t.match(/BODY:\s*\n?([\s\S]*)$/);
  const title = (tm ? tm[1] : enTitle).trim().replace(/^["']|["']$/g, '');
  const sub = (sm ? sm[1] : enSub).trim().replace(/^["']|["']$/g, '');
  const body = (bm ? bm[1] : '').trim();
  if (body.length < 80) return { reason: FAIL.TOO_SHORT, cost: r.costUsd || 0 };
  // CSONKULÁS-VÉDELEM: ha a fordítás gyanúsan rövidebb az angolnál (kifutott
  // a token-keretből), NE mentsük el félbevágva — inkább következő körben újra.
  if (body.length < parts.body.length * 0.35) return { reason: FAIL.TRUNCATED, cost: r.costUsd || 0 };
  // CSONKA-KAPU MENTÉS ELŐTT (2026-11-07). A 0,35-ös küszöb a 38–61%-os fordításokat
  // ÁTENGEDTE (élőben: 11 ilyen, pl. getting-started-cohere es 9 fejezetből 3), a mondat
  // közepén végződőket (10, pl. gemini-images es) pedig semmi nem nézte — a
  // core/truncation-guard.js csak UTÓLAG mért. Most ugyanaz a mérce dönt a mentés előtt;
  // 1658 élő páron 21 találat, mind valódi csonka. Ha az ANGOL maga is így végződik,
  // a fordítás nem hibás (azt az angol cikk javítása gyógyítja).
  if (translationTooShort(parts.body, body) || (looksTruncated(body) && !looksTruncated(parts.body))) {
    return { reason: FAIL.TRUNCATED, cost: r.costUsd || 0 };
  }
  // IDEGEN ÍRÁS (2026-11-07): kínai/japán írásjel egy spanyol/magyar mondat közepén.
  if (idegenIrasBeszivargas(`${enTitle}\n${enSub}\n${parts.body}`, `${title}\n${sub}\n${body}`).length) {
    return { reason: FAIL.FOREIGN_SCRIPT, cost: r.costUsd || 0 };
  }
  // HOZZÁTOLDOTT SAJÁT ÚTMUTATÓ (2026-12-28): „a guide” ≠ „útmutatónk”
  if (kimaradtBekezdes(parts.body, body)) return { reason: FAIL.MISSING_PARAGRAPH, cost: r.costUsd || 0 };
  if (hozzatoldottSajat(parts.body, body)) return { reason: FAIL.OWN_GUIDE, cost: r.costUsd || 0 };
  // ANGOLT KÉRŐ PÉLDAKÉRÉS (2026-12-31): „in plain English” → az olvasó nyelvén
  if (angolValasztKer(parts.body, body)) return { reason: FAIL.ENGLISH_ASK, cost: r.costUsd || 0 };
  // TERMÉKNÉV A CÍMBEN + GOMBNEVEK (2026-12-31, forrás-összevetés)
  if (cimbolEltuntNev(enTitle, parts.body, title)) return { reason: FAIL.NAME_IN_TITLE, cost: r.costUsd || 0 };
  if (elveszettGombok(parts.body, body).some(g => !szoparTiltja(markdown, g, nyelv))) return { reason: FAIL.UI_LABEL, cost: r.costUsd || 0 };
  // SZÓHASZNÁLATI TÉVEDÉSEK (2026-12-31)
  const kesz = `${sub}\n${body}`;
  if (forditottArany(kesz)) return { reason: FAIL.WRONG_FOLD, cost: r.costUsd || 0 };
  if (mindenkinekTulzas(`${enSub}\n${parts.body}`, kesz)) return { reason: FAIL.FOR_EVERYONE, cost: r.costUsd || 0 };
  if (angolBirtokos(kesz)) return { reason: FAIL.ENGLISH_POSSESSIVE, cost: r.costUsd || 0 };
  const szopar = rosszSzopar(markdown, `title: ${title}\n${kesz}`, nyelv);
  if (szopar) console.log(`      ↳ szópár: ${szopar.slice(0, 160)}`);   // 2027-01-02: a naplóból eddig nem derült ki, MELYIK
  if (szopar) return { reason: FAIL.WORD_PAIR, cost: r.costUsd || 0 };
  if (nyelv === 'hu' && kettosNevuto(kesz)) return { reason: FAIL.DOUBLE_POSTPOSITION, cost: r.costUsd || 0 };
  if (eltuntSugocim(parts.body, body).length) return { reason: FAIL.HELP_TITLE, cost: r.costUsd || 0 };
  // NEM-FORDÍTÁS VÉDELEM (2026-07-25): a modell néha visszaadja az ANGOLT (nem
  // fordít) → angol csúszna a fordítás-slotba (10 ilyen es/fr cikk volt). Az angol
  // funkciószó-sűrűség jól elválik: JÓ fordítás ≤0.016, ANGOLUL-MARADT ~0.16.
  // Ilyenkor NEM mentünk (null → következő futás újrapróbálja).
  // 2026-08-10 óta a mérce a core/translation-guard.js-ben lakik, és az URL-eket
  // kihagyja: a saját angol slugjaink miatt a heti összefoglaló magyar fordítása
  // hatszor bukott el némán, és a cikk angolul ment ki.
  if (bodyLooksUntranslated(body)) return { reason: FAIL.ENGLISH_BODY, cost: r.costUsd || 0 };
  // ROSSZ NYELV (2026-12-28): két spanyol oldal magyarul ment ki
  const kertNyelv = Object.keys(LANGS).find(k => LANGS[k] === langName || LANGS[k]?.name === langName);
  if (masNyelven(body, kertNyelv)) return { reason: FAIL.WRONG_LANGUAGE, cost: r.costUsd || 0 };
  // UGYANEZ A CÍMRE (2026-08-04): a fenti védelem csak a TÖRZSET nézte, a cím
  // viszont külön úton jön (TITLE: sor), és ha az hiányzik a válaszból, a
  // fenti `tm ? tm[1] : enTitle` NÉMÁN az angolt menti. Élesben 3 spanyol cím
  // maradt így angolul — és egy ilyen cím a kapcsolódó-cikk dobozokon
  // keresztül 47 spanyol oldalra ült ki. A törzzsel azonos kezelés: nem
  // mentünk, a következő futás újrapróbálja.
  if (titleLooksUntranslated(enTitle, title)) return { reason: FAIL.ENGLISH_TITLE, cost: r.costUsd || 0 };

  // PROMPT-SZIVÁRGÁS (2026-08-14): a modell néha a SAJÁT UTASÍTÁSÁT és a hangos
  // gondolkodását adja vissza tartalomként. Élesben ez 2026-06-24 óta kint volt
  // egy magyar oldalon, és a fenti három kapu MIND átengedte — mert azok a "túl
  // kevés fordítás" irányra vannak élezve, ez a hiba pedig a másikból jött:
  // TÖBB szöveg, mint kellett volna. A címet és a törzset is nézzük.
  if (looksLikePromptLeak(title) || looksLikePromptLeak(sub) || looksLikePromptLeak(body)) {
    return { reason: FAIL.PROMPT_LEAK, cost: r.costUsd || 0 };
  }
  // 🛡️ CSALÁS-PÉLDABLOKK (2026-11-24, csalás-figyelő 7. rész): ha az angol cikkben van „> 🧪 [csatorna]” példaüzenet,
  // a fordításban is épen kell lennie — ugyanaz a csatorna, a 3 jel és a 3 magyarázat, betűre ugyanazok a kitalált
  // domainek/telefonszámok, és a szöveg lefordítva. Példablokk nélküli cikkre mindig igaz (semmi nem változik).
  if (!forditasEgyezik(parts.body, body)) return { reason: FAIL.SCAM_BLOCK, cost: r.costUsd || 0 };

  const fm = parts.fm
    .replace(/^title:\s*.*$/m, `title: "${title.replace(/"/g, '')}"`)
    .replace(/^subtitle:\s*.*$/m, `subtitle: "${sub.replace(/"/g, '')}"`);
  return { text: `---\n${fm}\n---\n\n${body}`, cost: r.costUsd || 0 };
}

function looksValid(md) {
  // Kötelező: nyitó ÉS záró frontmatter delimiter + értelmes hossz
  return md && /^---\n[\s\S]*?\n---/.test(md.trimStart()) && md.length > 160;
}

/**
 * Az angolul maradt darabok javítása a kész fordításokban (core/forditas-javito.js). A legfrissebb
 * cikkek elöl. Amit a modell VÁLTOZATLANUL ad vissza (szándékosan idegen nyelvű: nyelvtanulás, kód),
 * azt a memory/forditas-javitas.json kihagyás-listája megjegyzi → nem kérdezzük újra. Visszaadja a költséget.
 */
async function forditasJavitas(hatarido = Infinity) {
  const NAPLO = join(ROOT, 'memory', 'forditas-javitas.json');
  let naplo = { kihagy: {} };
  try { naplo = { kihagy: {}, ...JSON.parse(readFileSync(NAPLO, 'utf-8')) }; } catch { /* első futás */ }
  const sor = readdirSync(TRANS_DIR).filter(f => f.endsWith('.json') && existsSync(join(ARTICLES_DIR, f)))
    .map(f => { let pub = ''; try { pub = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'))._meta?.published_at || ''; } catch { /* sérült */ } return { f, pub }; })
    .sort((a, b) => String(b.pub).localeCompare(String(a.pub)));
  let koltseg = 0, javitott = 0, darabDb = 0, kihagyva = 0;
  for (const { f } of sor) {
    if (javitott >= JAVITO_MAX) break;
    // a CI-lépés 30 perces: a fordító időkeretén belül maradunk, a maradék a következő futásé
    if (Date.now() > hatarido - 90e3) { console.log('   ⏱️ fordítás-javító: elfogyott az időkeret — a többi a következő futásban'); break; }
    const data = loadCache(f);
    let en = '', meta = {};
    try { const a = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8')); en = a.article_markdown || ''; meta = a._meta || {}; } catch { /* sérült */ }
    if (!gepJavithatja(meta)) continue;   // 🔒 kézzel ellenőrzött cikk: a szándékosan angol példát ne írja át
    let valtozott = false;
    for (const ny of Object.keys(LANGS)) {
      if (javitott >= JAVITO_MAX) break;
      const darabok = angolDarabok(data[ny], ny, en).filter(d => !naplo.kihagy[ujjlenyomat(d.szoveg)]);
      if (!darabok.length) continue;
      javitott++;
      const meret = darabok.reduce((a, d) => a + d.szoveg.length, 0);
      const r = await ask(javitoPrompt(darabok, ny), { agentName: AGENT_NAME, maxTokens: Math.min(12000, 1500 + meret * 3) });
      koltseg += r?.costUsd || 0;
      const ki = valaszJavito(r?.text, darabok.length);
      if (!ki) { console.log(`   ⚠️ fordítás-javító (${ny}): hibás válasz — ${f.slice(0, 48)} (jövő körben újra)`); continue; }
      ki.forEach((s, i) => { if (s.trim() === darabok[i].szoveg.trim()) { naplo.kihagy[ujjlenyomat(darabok[i].szoveg)] = 1; kihagyva++; } });
      // IDEGEN ÍRÁS a javító darabjaiban is (2026-11-07): ugyanaz a gát, mint a teljes fordításnál —
      // a beszivárgott írásjeles darabot nem tesszük be (a régi marad, jövő körben újra kérjük).
      const uj = csere(data[ny], darabok, ki.map((s, i) => (s.trim() === darabok[i].szoveg.trim()
        || idegenIrasBeszivargas(darabok[i].szoveg, s).length ? null : s)));
      if (uj !== data[ny] && looksValid(uj)) { data[ny] = uj; valtozott = true; darabDb += darabok.length; }
    }
    if (valtozott) saveCache(f, data);
  }
  if (javitott) {
    writeFileSync(NAPLO, JSON.stringify(naplo, null, 2) + '\n', 'utf-8');
    console.log(`   🩹 fordítás-javító: ${javitott} cikk-nyelv pár, ${darabDb} angolul maradt darab lefordítva`
      + `${kihagyva ? `, ${kihagyva} szándékosan idegen nyelvű kihagyva` : ''} ($${koltseg.toFixed(4)})`);
  }
  return koltseg;
}

// ===================================================================
// 🔎 SEO 3. RÉSZ — hu/es keresőcím + meta-leírás (core/seo-forditas.js; a döntések ott élnek és ott tesztelve)
// ===================================================================
/** A mellékkör AI-hívása: UGYANAZ az útvonal (ai-router, ugyanaz az agent-név), mint a cikk-fordításé. */
const seoAsk = (prompt, o = {}) => ask(prompt, { agentName: AGENT_NAME, ...o });

function seoOlvas(ut) { try { return JSON.parse(readFileSync(ut, 'utf-8')); } catch { return null; } }

/** A publikált cikkek (_meta.slug-gal): a jelöltek és a minta ebből dolgoznak. cikkMd = a törzs frontmatter nélkül (mint a build). */
function seoCikkek() {
  const ki = [];
  for (const f of readdirSync(ARTICLES_DIR).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
    const d = seoOlvas(join(ARTICLES_DIR, f));
    if (d?._meta?.status !== 'published' || !d._meta.slug) continue;
    ki.push({ file: f, meta: d._meta, cikkMd: String(d.article_markdown || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '') });
  }
  return ki;
}

/** A magyar helyesírás-javítás (a már megítélt szóalakok) — ugyanaz, mint a cikk-fordításnál. */
function seoHuJavito() {
  const store = loadHuStore();
  return s => applyFixes(s, store).text;
}

function seoOrszemIr(o) {
  if (!orszemIr(o)) console.log('   ⚠️ keresőcím-őrszem (memory/seo-forditas.json) írása elmaradt');
}

/**
 * A hu/es keresőcímek mellékköre — MINDEN fordító-futás végén (a fordítás-javító után). Kapcsoló KI → csak őrszem
 * (nincs AI-hívás); a fordító ideje lejárt → kimarad; hibája SOHA nem állítja meg a fordítót. Visszaadja a költséget.
 */
async function seoParokForditasa(hatarido, stopReason) {
  const most = Date.now();
  const regi = orszemBetolt();
  if (!SEO_HUES_BE) { seoOrszemIr(orszemKikapcsolva(regi, most)); return 0; }
  if (stopReason === 'time') {
    seoOrszemIr(orszemKimaradt(regi, most));
    console.log('   ⏱️ keresőcím hu/es: a fordítás ideje lejárt — a mellékkör a következő futásban megy');
    return 0;
  }
  // Betelt kemény keret = TERVEZETT szünet: a paid-only fordító úgyis null-t kapna → nincs AI-hívás, nincs „válasz nélkül” hiba.
  const mb = meteredBlocked();
  if (keretSzunet(mb)) {
    seoOrszemIr(orszemKimaradt(regi, most, 'keret'));
    console.log(`   ⏸️ keresőcím hu/es: költségkeret-szünet (${mb.reason}) — a mellékkör a keret felengedése után megy`);
    return 0;
  }
  try {
    const sz = seoSzotarBetolt();
    const lista = seoJeloltek({
      cikkek: seoCikkek(), forditasok: loadCache, szotar: sz, bukott: regi.bukott || {},
      forgalom: forgalom30(seoOlvas(join(ROOT, 'memory', 'traffic-log.json')) || {})
    });
    const r = await seoForditasKor({ jeloltLista: lista, szotar: sz, orszemElozo: regi, ask: seoAsk, huJavito: seoHuJavito(), hatarido });
    writeFileSync(SEO_SZOTAR_UT, JSON.stringify(r.szotar, null, 2) + '\n', 'utf-8');
    seoOrszemIr(r.orszem);
    const o = r.orszem;
    console.log(`   🔎 keresőcím hu/es: ${o.kesz} lefordítva, ${o.visszatartva} visszatartva, hátra ${o.maradt} ($${r.koltseg.toFixed(4)})`);
    return r.koltseg;
  } catch (e) {
    console.log(`   ⚠️ keresőcím hu/es elmaradt (nem kritikus): ${String(e?.message || e).slice(0, 80)}`);
    seoOrszemIr(orszemHiba(regi, Date.now()));
    return 0;
  }
}

/**
 * --seo-minta N [--ki <út>]: a legolvasottabb N cikk hu+es keresőcím-MINTÁJA (fizetős: hívja a modellt). A kapcsolótól
 * független; a szótárat és az őrszemet NEM írja. Soronként a mostani (régi) és az új pár + a kapu-hibák.
 */
async function mintaMod(args) {
  console.log(`🔎 KERESŐCÍM-MINTA hu/es — a legolvasottabb ${args.seoMinta} cikk (a szótár és az őrszem érintetlen)`);
  const cikkek = seoCikkek();
  const forgalom = forgalom30(seoOlvas(join(ROOT, 'memory', 'traffic-log.json')) || {});
  const lista = elsoCikkek(seoJeloltek({ cikkek, forditasok: loadCache, szotar: {}, bukott: {}, forgalom, be: true }), args.seoMinta);
  const r = await seoForditasKor({ jeloltLista: lista, szotar: {}, orszemElozo: {}, ask: seoAsk, huJavito: seoHuJavito(), max: 2 * args.seoMinta });
  const fajl = new Map(cikkek.map(c => [c.meta.slug, c.file]));
  const regi = (slug, nyelv) => {
    const p = splitFrontmatter(loadCache(fajl.get(slug))[nyelv]);
    return p ? { cim: cimTag(fmValue(p.fm, 'title')), leiras: fmValue(p.fm, 'subtitle') } : { cim: '', leiras: '' };
  };
  const sorok = mintaSorok({ lista, reszletek: r.reszletek, regi, forgalom, koltseg: r.koltseg });
  const json = JSON.stringify(sorok, null, 2) + '\n';
  if (args.ki) { writeFileSync(args.ki, json, 'utf-8'); console.log(`   💾 minta kiírva: ${args.ki}`); }
  else console.log(json);
  const ok = sorok.filter(x => x.uj && !x.hibak.length).length;
  console.log(`📊 ${sorok.length} pár, ebből ${ok} átment a kapukon | összköltség $${r.koltseg.toFixed(4)} | pár/költség $${(sorok.length ? r.koltseg / sorok.length : 0).toFixed(5)}`);
}

/** A trend-keresések hiányzó fordításai (core/trend-forditas.js szótár). Visszaadja a költséget. */
async function trendKeresesekForditasa() {
  const kifejezesek = [];
  for (const f of readdirSync(ARTICLES_DIR).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
    try { const k = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'))._meta?.trend?.kifejezes; if (k) kifejezesek.push(k); } catch { /* rossz fájl */ }
  }
  const szotar = szotarBetolt();
  const hiany = hianyzoForditasok(kifejezesek, szotar, Object.keys(LANGS));
  if (!hiany.length) return 0;
  let koltseg = 0, db = 0;
  for (const [ny, nev] of Object.entries(LANGS)) {
    const lista = hiany.filter(h => h.nyelv === ny).map(h => h.kifejezes);
    if (!lista.length) continue;
    const prompt = `Translate these English web search queries into natural ${nev} search phrases — the way a ${nev}-speaking person would type them into a search engine. Keep brand and product names (Gemini, Grok, ChatGPT, etc.) as they are. Lowercase. Output exactly ${lista.length} lines, one per query, in the same order, nothing else.\n\n`
      + lista.map((k, i) => `${i + 1}. ${k}`).join('\n');
    const r = await ask(prompt, { agentName: AGENT_NAME, maxTokens: 1500 });
    koltseg += r?.costUsd || 0;
    const ki = valaszFeldolgoz(r?.text, lista.length);
    if (!ki) { console.log(`   ⚠️ trend-keresések (${ny}): a válasz nem ${lista.length} sor — jövő körben újra`); continue; }
    lista.forEach((k, i) => { szotar[k] = { ...(szotar[k] || {}), [ny]: ki[i] }; });
    db += lista.length;
  }
  if (db) {
    writeFileSync(SZOTAR, JSON.stringify(szotar, null, 2) + '\n', 'utf-8');
    console.log(`   🔎 trend-keresés lefordítva: ${db} db ($${koltseg.toFixed(5)})`);
  }
  return koltseg;
}

async function main() {
  const args = parseArgs();
  const targetLangs = args.lang ? [args.lang] : Object.keys(LANGS);
  console.log('🌍 FORDÍTÓ AGENT — nyelvek:', targetLangs.join(', '));
  console.log('─'.repeat(60));

  if (!existsSync(ARTICLES_DIR)) { console.log('Nincs cikk.'); return; }
  // PRIORITÁS: a published_at szerint LEGFRISSEBB tartalom fordul először —
  // így a címlapon lévő friss HÍREK minden nyelven hamar megjelennek.
  // (A korábbi fájlnév-rendezés az ARTICLE_GUIDE_* fájlokat vette mindig előre
  // — 'G' > '2026' — ezért a hírek SOSEM kerültek sorra. 2026-07-01 tanulság.)
  //
  // 2026-08-10 óta a KORÁBBAN ELBUKOTT párok és a heti összefoglaló előre
  // kerülnek: a tisztán kor szerinti sorban egy elbukott cikk minden nap
  // hátrébb csúszott, és így ment ki angolul a 08-09-i digest. A rendezés
  // logikája és tesztjei: core/translation-queue.js.
  // A BUKÁS-NAPLÓ TAKARÍTÁSA a rendezés előtt (2026-08-12). A számláló csak
  // sikeres ÚJRAfordításkor törlődik (lentebb) — a már kész pár bejegyzése
  // ezért örökre bent ragad, hiszen a kész fordítást a ciklus KIHAGYJA, a
  // kivezetett nyelvét (de/fr) pedig soha nem próbáljuk újra. Márpedig 2
  // bukásnál VISSZAADJUK a cikket az Írónak: a publikált cikk átkerül
  // rejected/-be és fizetős újraírásra megy. Egy hamis 1-es tehát a következő
  // EGYETLEN átmeneti hibánál (429, timeout) kiváltana egy fölösleges kört.
  //
  // ⚠️ liveLangs = MINDEN élő nyelv, NEM a targetLangs: egy `--lang hu` futás
  // különben letörölné az összes spanyol bukás-nyomot.
  // ⚠️ A "kész" TARTALMI kérdés, nem fájl-létezés (2026-08-10 lecke): a mező
  // üresen is ott lehet, és az angolul hagyott szöveg is kész fordításnak néz ki.
  const { fails: failsNow, removed: takaritott } = pruneFails(loadFails(), {
    liveLangs: Object.keys(LANGS),
    isDone: (file, lang) => {
      const md = loadCache(file)[lang];
      return !!md && looksValid(md) && !bodyLooksUntranslated(md) && !masNyelven(md, lang);
    }
  });
  if (takaritott.length) {
    saveFails(failsNow);
    console.log(`🧹 bukás-napló: ${takaritott.length} elavult bejegyzés törölve — `
      + takaritott.slice(0, 3).map(x => `${x.key.slice(-28)} (${x.reason})`).join(' · '));
  }

  const files = orderForTranslation(
    readdirSync(ARTICLES_DIR)
      .filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json'))
      .map(f => {
        let pub = '', kiemelt = false;
        try {
          const d = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'));
          pub = d._meta?.published_at || '';
          kiemelt = /weekly-digest/.test(d.article_markdown || '');
        } catch { /* skip */ }
        return { file: f, pub, kiemelt };
      }),
    failsNow,
    Object.keys(LANGS)          // csak az ÉLŐ nyelvek bukása sorol előre
  ).map(x => x.file);

  let done = 0, cost = 0, skipped = 0, failed = 0;
  const startedAt = Date.now();
  const maxMs = args.maxMinutes * 60 * 1000;
  let stopReason = null;   // 'limit' | 'time' — az első dolgozó állítja be, a többi látja

  // ===================================================================
  // PÁRHUZAMOS FELDOLGOZÁS (2026-07-27) — a friss cikkek fordítása 8-14 órát
  // késett. Ok: egy futás 9-13 cikket ad ki (= 36-52 fordítás), a soros fordító
  // viszont ~30-80 mp/darab tempóval 27 perc alatt csak ~20-at ért el; a maradék
  // a KÖVETKEZŐ futásra (8 óra!) csúszott, és addig a build angol fallbackot
  // tett ki a hu/es/de/fr oldalakra. A hívások SZÁMA (és a költség) változatlan,
  // csak nem várnak egymásra.
  //
  // MIÉRT FÁJLONKÉNT osztunk, nem (fájl, nyelv) páronként: a fordítás-gyorsítótár
  // fájlonként EGY json ({hu,es,de,fr}), amit a nyelvek között olvasunk-írunk.
  // Ha két dolgozó ugyanannak a cikknek két nyelvét vinné, mindkettő a saját
  // memóriabeli másolatát mentené vissza — a később végző FELÜLÍRNÁ a másik
  // eredményét. Egy fájl = egy dolgozó → a cache-objektum sosem osztott.
  // (A recordSpend és a bukás-számláló ezzel szemben szinkron olvas-ír await
  // nélkül, tehát a Node egyszálú ciklusában oszthatatlan — azok biztonságosak.)
  // ===================================================================
  let cursor = 0;

  async function processFile(file) {
    let data; try { data = JSON.parse(readFileSync(join(ARTICLES_DIR, file), 'utf-8')); } catch { return; }
    const md = data.article_markdown;
    if (!md) return;
    const cache = loadCache(file);

    for (const code of targetLangs) {
      if (!LANGS[code]) continue;
      if (cache[code] && !args.force) { skipped++; continue; }
      if (stopReason) return;
      if (done >= args.limit) { stopReason = 'limit'; return; }
      // IDŐ-KERET: sose kezdjünk új fordítást, ha már túlléptük a keretet — így a
      // lépés a CI plafonja alatt marad, a maradék a következő futásé.
      if (Date.now() - startedAt >= maxMs) { stopReason = 'time'; return; }

      // EGY SOR / fordítás: párhuzamosan a régi "write … majd console.log" páros
      // összekeveredne a dolgozók között, olvashatatlan naplót adva.
      // AZONNALI ÚJRAPRÓBA (2026-08-13). Enélkül egy pillanatnyi modell-hiba
      // a KÖVETKEZŐ ÜTEMEZETT FUTÁSIG (8 óra) angol szöveget tart kint a
      // magyar/spanyol oldalon. Élesben pontosan ez történt: két cikk elbukott,
      // ugyanabból a forrásból a spanyol lefordult, és kézzel újrafuttatva
      // MINDKETTŐ elsőre sikerült. Az újrapróba EMELT kerettel megy: a mért
      // eset 14039 kimeneti tokent evett a 16000-ből (a többi gondolkodás).
      let res = await translateMarkdown(md, LANGS[code], { maxTokens: BASE_TOKENS });
      let retryCost = 0;
      if (res?.reason && shouldRetryTranslation(res.reason)) {
        retryCost = res.cost || 0;
        console.log(`🔁 ${code} ← ${file.slice(0, 40)}… újrapróba ${RETRY_WAIT_MS / 1000} mp múlva, emelt kerettel (${res.reason})`);
        // VÁRAKOZÁS (2026-08-14): az azonnali újrapróba első éles próbáján
        // MINDKÉT kísérlet elbukott, órákkal később viszont elsőre sikerült.
        // A szolgáltatónak rossz perce volt — két másodpercekre lévő hívás
        // ugyanabba fut bele.
        await new Promise(r => setTimeout(r, RETRY_WAIT_MS));
        res = await translateMarkdown(md, LANGS[code], { maxTokens: retryTokenFrame(BASE_TOKENS) });
      }
      // Az ELBUKOTT kísérletet is kifizettük — a futás-riport lássa.
      if (retryCost) cost += retryCost;

      if (res?.text && looksValid(res.text)) {
        let szoveg = res.text.trim();
        // MAGYAR HELYESÍRÁS-JAVÍTÁS (2026-08-20). A már MEGÍTÉLT hibás
        // szóalakokat itt cseréljük ki — ingyen, AI nélkül, idempotensen.
        // MIÉRT JAVÍTUNK ÉS NEM BUKTATUNK: a bukás újrapróbát jelent, és ha az
        // is elbukik, ANGOL szöveg marad kint a magyar oldalon. Az rosszabb.
        if (code === 'hu') {
          szoveg = huAllandoJavit(szoveg).text;
          try {
            const r = applyFixes(szoveg, loadHuStore());
            if (r.fixed.length) {
              szoveg = r.text;
              console.log(`   🔧 hu helyesírás: ${r.fixed.map(x => x.word + '→' + x.correct).join(', ')}`);
            }
          } catch { /* a javítás sosem akadályozhatja meg a mentést */ }
        }
        cache[code] = szoveg;
        saveCache(file, cache);
        cost += res.cost; done++;
        // sikerült → a bukás-számláló törlődik erre a párra
        const fails = loadFails();
        if (fails[`${file}|${code}`]) { delete fails[`${file}|${code}`]; saveFails(fails); }
        console.log(`🔤 ${code} ← ${file.slice(0, 48)}… ✅ ($${res.cost.toFixed(4)})`);
      } else {
        failed++;
        const fails = loadFails();
        const key = `${file}|${code}`;
        fails[key] = (fails[key] || 0) + 1;
        saveFails(fails);
        const defect = sourceDefect(md);
        if (fails[key] >= 2 && defect) {
          // Hibás FORRÁS: nem a modell hibája — visszaadás az Írónak, hogy ne
          // égessünk pénzt reménytelen újrapróbákra (user 2026-07-13).
          const r = fileHandback({ from: AGENT_NAME, to: 'iro', ref: file, reason: `fordítás 2x bukott (${code}) — forrás-hiba: ${defect}`, hint: 'Javítsd a cikk szerkezetét (H1 főcím + teljes törzs), a tartalmi mondanivalót őrizd meg.' });
          if (r.ok) {
            remember(AGENT_NAME, `Ha a forrás-cikk hibás (${defect}), NEM újrapróbálni kell, hanem visszaadni az Írónak.`);
            delete fails[key]; saveFails(fails);
            console.log(`🔤 ${code} ← ${file.slice(0, 48)}… ↩️  visszaadva az Írónak (${defect})`);
          } else { console.log(`🔤 ${code} ← ${file.slice(0, 48)}… ❌ ${res?.reason || "ismeretlen ok"}`); }
        } else {
          console.log(`🔤 ${code} ← ${file.slice(0, 48)}… ❌ ${res?.reason || "ismeretlen ok"}`);
        }
      }
    }
  }

  async function worker() {
    while (!stopReason) {
      const file = files[cursor++];
      if (!file) return;
      await processFile(file);
    }
  }

  const lanes = Math.max(1, Math.min(args.concurrency, files.length || 1));
  console.log(`⚙️  párhuzamos sávok: ${lanes} | limit: ${args.limit} | időkeret: ${args.maxMinutes} perc`);
  await Promise.all(Array.from({ length: lanes }, () => worker()));

  // 🔎 A FELKAPOTT OLDAL KERESÉSEI (2026-10-20, user: „a magyarban vannak angol mondatok!”) —
  // a trend-útmutatók keresés-kifejezését is lefordítjuk (core/trend-forditas.js). Rövid, olcsó
  // hívás; a hibája nem állítja meg a fordítót — a nem angol oldalon a keresés addig kimarad.
  // Az ÁTLAGOS FORDÍTÁSI ÁR (memory/translation-cost.json) csak a cikk-fordításokból számol: a mellékkörök (trend,
  // javító, keresőcím) költsége nem cikk-fordítás, és felhúzná az átlagot (parkolt review M6, 12-07).
  const cikkForditasKoltseg = cost;
  try { cost += await trendKeresesekForditasa(); } catch (e) { console.log(`   ⚠️ trend-keresések fordítása elmaradt (nem kritikus): ${String(e?.message || e).slice(0, 80)}`); }
  // 🩹 FORDÍTÁS-JAVÍTÓ (2026-10-20, user: „nem minden magyar”) — az angolul maradt darabok
  // (prompt, bekezdés, cím…) utólagos fordítása, futásonként legfeljebb MAX_FUTASONKENT cikk.
  try { cost += await forditasJavitas(startedAt + maxMs); } catch (e) { console.log(`   ⚠️ fordítás-javító elmaradt (nem kritikus): ${String(e?.message || e).slice(0, 80)}`); }
  // 🔎 SEO 3. RÉSZ: hu/es keresőcím-mellékkör (kapcsoló KI → csak őrszem; időhiánynál kimarad; hibája nem állítja meg a fordítót)
  if (args.seoKi) console.log('   ⏭️ keresőcím hu/es: --seo-ki (Telegram-parancs) — a mellékkör a CI-futásban megy');
  else try { cost += await seoParokForditasa(startedAt + maxMs, stopReason); } catch (e) { console.log(`   ⚠️ keresőcím hu/es elmaradt (nem kritikus): ${String(e?.message || e).slice(0, 80)}`); }

  if (stopReason === 'limit') console.log(`\n⏸️  Elértem a futás-limitet (${args.limit}). A többit a következő futás fordítja.`);
  if (stopReason === 'time') console.log(`\n⏱️  Elértem az idő-keretet (${args.maxMinutes} perc). A többit a következő futás fordítja.`);

  console.log('\n' + '─'.repeat(60));
  console.log(`📊 Fordítva: ${done} | már megvolt: ${skipped} | sikertelen: ${failed} | költség $${cost.toFixed(4)}`);

  // MAKACS BUKÁS — hangosan (2026-08-10). A 08-09-i heti összefoglaló HATSZOR
  // bukott el egymás után, és ez sehol nem tűnt fel: a számláló csendben nőtt
  // a memory/translation-failures.json-ban, a cikk meg angolul ment ki.
  // Egy pár, ami háromnál többször elbukott, már nem véletlen — ott a szűrő
  // vagy a forrás hibás, és emberi szem kell rá.
  try {
    const makacs = Object.entries(loadFails())
      // Csak ÉLŐ nyelvre figyelmeztetünk: a de/fr számlálója ott maradt a
      // kivezetés után, és mivel nem próbáljuk újra, örökké villogna.
      .filter(([k, n]) => n >= 3 && LANGS[k.slice(k.lastIndexOf('|') + 1)])
      .sort((a, b) => b[1] - a[1]);
    if (makacs.length) {
      console.log(`\n⚠️  MAKACS FORDÍTÁS-BUKÁS — ${makacs.length} pár, itt emberi szem kell:`);
      for (const [kulcs, n] of makacs.slice(0, 5)) {
        const i = kulcs.lastIndexOf('|');
        console.log(`     ${n}× ${kulcs.slice(i + 1)} ← ${kulcs.slice(0, i).slice(0, 64)}`);
      }
      console.log('     (ezek a következő futásban ELÖL lesznek — core/translation-queue.js)');
    }
  } catch { /* a jelzés hibája ne állítsa meg a fordítást */ }

  // ── EGY FORDÍTÁS ÁRA — gördülő átlag (2026-08-01) ─────────────────
  // MIÉRT: a user kérdezte, miért ugrott a napi költés $0,60-ról $2,51-re.
  // Ok: egy tömeges cikkjavítás (137 szivárgó sablon-címke) TÖRÖLTE 136 cikk
  // fordítás-gyorsítótárát — helyesen, mert az angol szöveg megváltozott —,
  // ezzel 544 újrafordítást indítva. SEMMI nem jelezte ezt előre.
  // Ez a fájl teszi lehetővé, hogy a napi riport a hátralékból ELŐRE
  // megmondja a várható költséget. Mért érték: ~$0,004/fordítás.
  // Miért gördülő átlag és nem beégetett szám: a modell-árak és a cikkhossz
  // változnak; egy beégetett konstans némán elavulna, és pont akkor
  // hazudna, amikor számítana. (Lásd a havi keret esetét ugyanezen a napon.)
  if (done > 0) {
    try {
      const P = join(__dirname, '..', '..', 'memory', 'translation-cost.json');
      let s = { runs: [] };
      try { s = JSON.parse(readFileSync(P, 'utf-8')); } catch { /* első futás */ }
      s.runs.push({ at: new Date().toISOString(), n: done, usd: Number(cikkForditasKoltseg.toFixed(6)) });
      s.runs = s.runs.slice(-20);                       // csak a legutóbbi 20 futás
      const n = s.runs.reduce((a, r) => a + r.n, 0);
      const u = s.runs.reduce((a, r) => a + r.usd, 0);
      s.avg_usd_per_translation = n ? Number((u / n).toFixed(6)) : null;
      s._comment = 'Gördülő átlag egy fordítás árára (utolsó 20 futás). A core/daily-report.js ebből jelzi előre a hátralék várható költségét.';
      writeFileSync(P, JSON.stringify(s, null, 2), 'utf-8');
      console.log(`   💵 egy fordítás átlagos ára: $${s.avg_usd_per_translation.toFixed(5)} (utolsó ${s.runs.length} futás)`);
    } catch { /* a könyvelés hibája ne állítsa meg a fordítást */ }
  }
}

// A minta-mód a main() ELŐTT ágazik: --seo-minta mellett a teljes fordítás SOHA nem indul.
const ARGS = parseArgs();
(ARGS.minta ? mintaMod(ARGS) : main()).catch(e => { console.error('💥 FORDÍTÓ HIBA:', e); process.exit(1); });
