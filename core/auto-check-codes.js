// ===================================================================
// AUTO-KAPU KÓDOK — EGY HELYEN, mert három fájlban szétcsúsztak
// ===================================================================
//
// ELŐZMÉNY (2026-08-16, kódellenőrzés): az a tudás, hogy "melyik jelzés
// utasít el", KÉT helyen élt, egymástól függetlenül:
//
//   • agents/ellenorzo/agent.js — négy kód nevesítve (NO_FRONTMATTER,
//     NO_H1, MISSING_SECTION, GUIDE_TOO_SHORT) → csak ezek buktatnak;
//   • agents/iro/agent.js és agents/guide/agent.js — `!issues.length`,
//     vagyis BÁRMELY jelzést komoly bajnak vett.
//
// Amíg MINDEN jelzés kritikus volt, a kettő egyetértett, és a különbség
// láthatatlan maradt. Az első NEM kritikus jelzés (HOWTO_TOO_LONG,
// OPENING_REPETITIVE — 2026-08-16) visszamenőleg elrontotta a feltevést:
// az `isReviewerSideFailure()` `autoOk`-ja hamisra billent, így a bíró
// JSON-hibája után az INGYENES, változatlan visszasorolás helyett
// FIZETŐS AI-újraírás indult — pont a fordítottja annak, amit a jelzés
// szánt ("nem indít fizetős újraírást").
//
// ⚠️ AZ ALAK, AMIT ÉRDEMES MEGJEGYEZNI: nem elírás volt, hanem egy
// IMPLICIT FELTEVÉS (“auto-hiba = komoly baj”), ami három fájllal arrébb
// élt, mint ahol megdőlt. Ugyanaz a minta, mint a core/article-length.js
// tíz kimásolt szószámánál. Ezért él ez EGY helyen, és mindenki innen
// kérdezi — nem mindenki maga dönti el újra.
// ===================================================================

import { HOWTO_RANGE } from './article-length.js';

/**
 * Ezek a kódok AZONNAL elutasítanak, AI-hívás nélkül.
 * Minden más jelzés TANÁCSADÓ: nem buktat, nem indít fizetős újraírást,
 * csak leckét ír a következő íráshoz.
 */
// ⚠️ A 2026-08-17-i HÁROM ÚJ JELZÉS (UI_CLAIMS_UNSOURCED, PRICE_CLAIM_UNSOURCED,
// ACCESS_NOT_SELF_SERVE) SZÁNDÉKOSAN NINCS ITT. A user szabálya erre az
// osztályra: „tanuljon, de ne utasítson el" — a forrás nélküli felület-leírás
// nem szerkezeti hiba, hanem szokás, és a szokást lecke javítja, nem elutasítás.
// Az elutasítás FIZETŐS újraírást indít; egy 19%-on tüzelő kapu havonta több
// tucat ilyet hozna. Aki ezt a listát bővíteni akarja velük, előbb számolja ki
// az árát.
//
// PRICE_IN_ARTICLE (2026-11-01, user: „árakat nem közlünk!” → „igen mindenre!”): EZ elutasít.
// Nem szokás, hanem user-tilalom; a felismerő (core/ar-tilalom.js) a 822 élő cikkből 7-en szólt,
// vagyis ~1% — az újraírás ára elhanyagolható, a kimenő ár viszont szabályszegés.
export const BLOCKING_CODES = Object.freeze([
  'NO_FRONTMATTER',
  'NO_H1',
  'MISSING_SECTION',
  'GUIDE_TOO_SHORT',
  'PRICE_IN_ARTICLE',
  // KNOWN_FALSE_CLAIM (2026-11-04, user: „jó lenne, ha nem fordulnának elő ezek a hibák még egyszer!”): hivatalos
  // forrással CÁFOLT állítás (core/ismert-tevedesek.js — régi cím, átnevezett csomag, hamis Apple-feltétel, kitalált
  // név…). A korpuszon a 11-04-i javítás után 0 találat → csak az ÚJ hibánál tüzel; az átdolgozás a „Fix:” részt kapja.
  'KNOWN_FALSE_CLAIM',
  // SOURCE_TOPIC_MISMATCH (2026-11-10, user: „szeretném, hogy többször ne forduljanak elő ezek a hibák!”): a HÍR
  // olyan eszközről szól, amit a hivatalos forrása meg sem említ (core/forras-tema.js). Hat ilyen régi cikket
  // kellett levenni (Jamf-hír → ChatGPT-hangmód útmutató…). Valódi forrásokon mérve: 18 magyarázó + 39 friss
  // hír közül egyforrásúnál 0 találat → az újraírás ára elhanyagolható, a forrás nélküli cikk hitelesség-hiba.
  'SOURCE_TOPIC_MISMATCH',
  // UI_NOT_IN_SOURCE (2026-11-10, ugyanaz a kérés): a hír 2+ magabiztos gomb-/menünevet állít, ami a teljes
  // forrásszövegben nincs (core/forras-tema.js) → a lépések emlékezetből íródtak. Mérve: 65 jó hírből 0.
  'UI_NOT_IN_SOURCE',
  // WRONG_ANNOUNCER / FALSE_UNKNOWN (2026-12-28, user: „ezeknek a hibáknak is kell szabály!”): a hír rossz céget
  // nevez meg bejelentőként, vagy azt írja, hogy valamit nem közöltek, pedig a forrásban ott van
  // (core/forras-hamis-hiany.js). 18 régi cikkből 14-et kellett újraírni. Mérve: 377 élő hírből 2 jelzés.
  'WRONG_ANNOUNCER',
  'FALSE_UNKNOWN',
  // 2026-12-31 (user: „ami hiba van, mindenre legyen szabály”): a forrás-összevetés 3. adagjának hibatípusai
  // (core/forras-allitas.js). Mérve: 714 élő cikkből csak a valódi hibások jeleztek.
  'SILENCE_OVERCLAIM',
  'SHARE_OF_REQUESTS',
  'THIRD_PARTY_PLAN',
  'COUNT_TOO_NARROW',
  'EXAMPLE_INCOMPLETE',
  'SCOPE_WIDER',
  'CLAIM_BY_OTHER',    // 12-31, 4. adag: két cégnek tulajdonított állítás, letagadott külső mérés
  'ACCESS_TOO_WIDE',   // 12-31, 4. adag: a Keresőben csak előfizetőknek jár
  'DUPLICATE_LABEL',   // 12-31, 5. adag: kétszer álló „If you already use it” pont
  // MANY_UNKNOWNS (2026-12-29, user: „kellenek szabályok is, hogy ne forduljanak elő még egyszer!”): 3+ mondat csak azt írja,
  // mi nem ismert (Skydive: 9). Mérve: 379 élő hírből 0 jelzés a javítás után (core/hiany-halmozas.js).
  'MANY_UNKNOWNS',
  // PLAN_NOT_NAMED (2026-12-29, ugyanaz a kérés): a forrás csomaghoz köti a funkciót, a cikk nem szól róla
  // (core/csomag-hiany.js). Mérve: 66 élő Google Workspace-cikkből 4 (javítva).
  'PLAN_NOT_NAMED',
  // GUIDE_UI_NOT_IN_HELP (2026-11-11, hír-elsőbbség 3. rész, user: „CSAK hivatalos súgóból”): a HIVATALOS
  // SÚGÓCIKKBŐL írt útmutató 2+ magabiztos gomb-/menünevet állít, ami a súgóban nincs (core/sugo-parositas.js).
  'GUIDE_UI_NOT_IN_HELP',
  // GUIDE_UI_NO_HELP (2026-11-12, TÉNYKÖZPONT 0c): olyan útmutató, aminek az eszközéhez nincs (vagy csak részleges)
  // hivatalos súgó, vagy cégfüggetlen, mégis 2+ magabiztos gomb-/menünevet állít (core/guide-claims.js).
  'GUIDE_UI_NO_HELP',
  // GUIDE_NO_OFFICIAL_SOURCE (2027-01-01, user: „ne kerüljön ki, ha nem lehet visszaellenőrizni”): az útmutató mögött nincs
  // jóváhagyott hivatalos súgócikk (core/ellenorizheto.js). Átdolgozásra sem megy.
  'GUIDE_NO_OFFICIAL_SOURCE',
  // SCAM_TEMPLATE_MISSING / SCAM_EXAMPLE_UNSAFE (2026-11-24, csalás-figyelő 7. rész — core/csalas-sablon.js): CSAK
  // csalás-hírnél (_meta.csalas) fut. Hiányos sablonnal a kép nem rajzolható, nem biztonságos példával (valódi cég,
  // nem example.com link, nem 555-01xx szám) pedig egy valódi céget vagy számot mutatnánk csalónak.
  'SCAM_TEMPLATE_MISSING',
  'SCAM_EXAMPLE_UNSAFE',
  // FOREIGN_SCRIPT (2026-12-20): kínai/japán/koreai írásjel az angol szövegben (core/idegen-iras.js). ~900 cikkből 1 élő
  // eset volt → az újraírás ára elhanyagolható, a látogatónak viszont feltűnő hiba.
  'FOREIGN_SCRIPT'
]);

/** A "KÓD: emberi szöveg" alakú jelzésből a puszta kód. */
export function issueCode(issue) {
  const s = String(issue == null ? '' : issue).trim();
  const i = s.indexOf(':');
  return (i > 0 ? s.slice(0, i) : s).trim();
}

/** Elutasít-e ez a jelzés? */
export function isBlocking(issue) {
  return BLOCKING_CODES.includes(issueCode(issue));
}

/** Csak az elutasító jelzések. */
export function blockingIssues(issues) {
  return (Array.isArray(issues) ? issues : []).filter(isBlocking);
}

/** Csak a tanácsadó (nem elutasító) jelzések. */
export function advisoryIssues(issues) {
  return (Array.isArray(issues) ? issues : []).filter(i => !isBlocking(i));
}

/**
 * A napló „📐 Auto check:” sorának címkéje.
 * (2026-11-19, user: „igen”) Eddig a puszta tanács (HOWTO_TOO_LONG, OPENING_REPETITIVE) is
 * „❌ N probléma” lett → az állapot-összesítő hibának vette, pedig a cikk szabályosan kiment.
 * ❌ CSAK elutasító jelzésre; a tanács 💡.
 */
export function autoCheckCimke(passed, issues) {
  const lista = Array.isArray(issues) ? issues : [];
  if (passed && lista.length === 0) return '✅ OK';
  const blokk = blockingIssues(lista).length;
  const tanacs = lista.length - blokk;
  if (blokk === 0) return tanacs ? `💡 ${tanacs} tanács (nem blokkol)` : '✅ OK';
  return `❌ ${blokk} probléma` + (tanacs ? ` + 💡 ${tanacs} tanács` : '');
}

// ===================================================================
// LECKE-SZÖVEGEK — STABILAK, mert a memória ISMÉTLŐDÉSRE erősödik
// ===================================================================
// A lecke az ÍRÓ PROMPTJÁBA kerül vissza, ezért ANGOL.
//
// ⚠️ MIÉRT NINCS BENNE A KONKRÉT SZÁM: a recordLesson eddig a puszta
// kódot mentette (`MISSING_SECTION`), ami az írónak semmit nem mond. A
// kézenfekvő javítás — mentsük az egész jelzést — viszont ELRONTANÁ a
// memóriát: a "1823 szó" minden cikknél más, tehát minden elutasítás ÚJ
// emléket hozna létre ahelyett, hogy a meglévőt erősítené. (Ugyanez a
// csapda vitte be korábban a "JSON parse error at position 237" sorokat
// accessCount 305-tel.)
// Ezért: a jelzés VÁLTOZÓ része a naplóé, a lecke ÁLLANDÓ és tanítható.
const LESSON_TEXT = Object.freeze({
  HOWTO_TOO_LONG:
    `The guide ran past the length target (${HOWTO_RANGE} words, about 5-7 minutes to read). `
    + 'Cut background, repetition and warm-up — never the steps. The reader is on a phone.',
  HOWTO_TOO_THIN:
    `The title promised steps but the article was too thin (target ${HOWTO_RANGE} words). `
    + 'Give each step its own section: what to do, where, and what happens next — only as far as the official text supports it.',
  HOWTO_NO_STEPS:
    'The title promised steps but the article was one merged block. '
    + 'Use 4-7 numbered sections ("## Step 1 — …"), each doing exactly one thing.',
  OPENING_REPETITIVE:
    // 2026-12-08: a „with a question” tanács a „Have you ever…” sablon felé tolt (mérve: a cikkek fele
    // „If you / Have you / Think about” nyitással indult) → kérdés KI a javaslatból.
    'Recent articles keep opening the same way. Start differently — with a concrete fact '
    + 'or number, or what changed and for whom. Never invent a scene or a person. Do not open by '
    + 'addressing the reader ("If you…", "Have you ever…", "Think about…").',
  // ---------------------------------------------------------------
  // 2026-08-17 — a FORRÁS NÉLKÜLI ÚTMUTATÓ három leckéje.
  // A szöveg SZÁM NÉLKÜL van megírva (nincs benne "4 felirat", "$10"),
  // hogy két különböző cikk UGYANAZT az emléket erősítse, ne kettőt hozzon
  // létre. A konkrét felirat/összeg a jelzésben és a naplóban marad.
  // ---------------------------------------------------------------
  UI_CLAIMS_UNSOURCED:
    'The guide stated specific on-screen labels as hard fact, but it was written with no source, '
    + 'so nothing could check them. Name a button or menu only when the official text given to you names it; '
    + 'otherwise describe the action in plain words.',
  SCREEN_TEXT_QUOTED:
    'The guide put the app\'s own words in quotation marks — a greeting, the placeholder in the message box, '
    + 'a welcome-screen title or a predicted reply — without a source. Readers then look for a sentence that is '
    + 'not on their screen. Describe the screen instead ("an empty chat with a message box at the bottom") and '
    + 'quote only what the reader types or says. Do not describe an icon\'s color or shape unless the source says so.',
  PRICE_CLAIM_UNSOURCED:
    'A guide named a price for a tool. Guides are evergreen but prices are not: trials end, plans are '
    + 'retired, amounts move — and nobody comes back to correct the sentence. Do not print the number at all. '
    + 'Name the plan and send the reader to the official pricing page instead. Two real failures: one guide '
    + 'promised a free trial that had not existed for years, another told readers to buy a product that had '
    + 'already been discontinued.',
  PRICE_IN_ARTICLE:
    'The article printed a product price. We NEVER publish prices — not in news, not in guides, not in summaries — '
    + 'even when the official source states one. Remove every price, fee and dollar amount for a product or plan. '
    + 'Name the plan if it matters and add: "check the official pricing page for current plans". '
    + 'A missing price is never a gap to fill.',
  KNOWN_FALSE_CLAIM:
    'The article repeated an outdated or false product fact that official sources have already corrected '
    + '(old web address, renamed plan, wrong device or OS requirement, invented product name). Your training knowledge '
    + 'is older than these products: take names, addresses, plans and requirements ONLY from the source text you were given.',
  SOURCE_TOPIC_MISMATCH:
    'The article drifted away from its official source: it taught or centered on a tool the source never mentions. '
    + 'A news article must be about what the source announced — the same product, the same company, the same event. '
    + 'You may explain what it means for everyday readers, but never swap in a different tool or write a generic '
    + 'how-to that the source does not support.',
  GUIDE_UI_NOT_IN_HELP:
    'The guide was based on an official help article, but it named buttons, menus or screens that the help article '
    + 'never mentions. In a help-based guide, take every step, button and menu name from the help article only. '
    + 'If the help article does not say where something is, describe it in general terms. Do not add links.',
  GUIDE_UI_NO_HELP:
    'The guide named specific buttons, menus or screens, but there is no official help article for this tool '
    + '(or it is a general guide that is not tied to one app), so those labels could not be checked and may be wrong. '
    + 'Without an official help article, describe the action in plain words and do not name on-screen labels. '
    + 'Tell the reader that the help center of the app itself has the exact steps.',
  GUIDE_NO_OFFICIAL_SOURCE:
    'The guide was not based on an official help article, so nobody could check whether its claims are true. '
    + 'Write a guide only when an official help article is attached, and take the steps and limits from that article.',
  SCAM_TEMPLATE_MISSING:
    "A scam alert must have the five sections (What's happening, Warning signs, How to protect yourself, If it already happened, What this means for you) and one example block in the exact 🧪 format with three [[n|…]] marks and three numbered explanations.",
  SCAM_EXAMPLE_UNSAFE:
    'The example scam message may only use example.com links, 555-01xx phone numbers and no real company, brand or agency names.',
  FOREIGN_SCRIPT:
    'A Chinese, Japanese or Korean word slipped into an English sentence. Write every word in English; '
    + 'an original name in another script is fine only inside quotation marks or parentheses.',
  WRONG_ANNOUNCER:
    'The article credited the wrong company with the announcement. The announcer is the company that published the source. '
    + 'If a tool works WITH YouTube, TikTok or another platform, it is still the publisher\'s tool: name the publisher in the title and the first paragraph.',
  FALSE_UNKNOWN:
    'The article said something was not announced (release date, availability, plans, license), but the source stated it. '
    + 'Search the whole source before writing "the announcement does not say". If the source answers it, write the answer. '
    + 'Prices are the exception: leave the topic out without saying the price is unknown.',
  SILENCE_OVERCLAIM:
    'The article said a whole company "does not say" which plan or account is needed, but only the announcement was read. '
    + 'The help pages often answer it. Leave the sentence out or send readers to the official help pages.',
  SHARE_OF_REQUESTS:
    'A percentage of requests or prompts was turned into a percentage of people. Keep the same subject as the source: "29% of requests", not "29% of creators".',
  THIRD_PARTY_PLAN:
    'Plan rules of another company\'s product were taken from a third-party blog. Leave them out and send readers to the help pages of the company that makes the product.',
  COUNT_TOO_NARROW:
    'The article sounded as if the new items were the only ones ("now offers two models"). When the source mentions many more, write "has added two more".',
  EXAMPLE_INCOMPLETE:
    'An example prompt left out rules or labels that a later step expects in the answer. A reader who copies the prompt must get the promised result, so put every rule and label into it.',
  CLAIM_BY_OTHER:
    'Credit a claim only to the company that made it in the source, and name an outside tester when the source names one.',
  ACCESS_TOO_WIDE:
    'When the source gives a feature to subscribers only in one place (for example AI Mode in Google Search), say so next to that place. '
    + 'Name the plans the source names: "paid plans" is wrong when a paid plan such as Go is left out, and "Education" is wrong when only Education Plus gets it.',
  DUPLICATE_LABEL:
    'The article used the same reader label twice ("If you already use it") or left an editing note such as "(as a second note)" in the text. Use each label once and merge what belongs together.',
  SCOPE_WIDER:
    'The article made a sweeping claim the source does not make ("matters more than ever", "shows where the industry is heading", "works for any task"). Say only what the source supports and name whose data it is.',
  MANY_UNKNOWNS:
    'The article spent three or more sentences on what the announcement does not say. Readers learn nothing from that. '
    + 'Write what the source does say and leave the rest out; with too little material, write a short news piece instead of a how-to.',
  PLAN_NOT_NAMED:
    'The source limits the feature to certain plans, but the article never said so, and readers looked for a button they cannot have. '
    + 'Read the "Availability" part of the source and name the plans in one sentence.',
  UI_NOT_IN_SOURCE:
    'The news article named buttons, menus or screens that its official source never mentions — the steps were written '
    + 'from memory. In a news article, describe only what the source shows. If the source gives no click-by-click steps, '
    + 'do not invent them: say in general terms where the feature lives and that the official help page has the exact steps. '
    + 'Do not add links.',
  ACCESS_NOT_SELF_SERVE:
    'The guide needed company, IT or enterprise access that our reader does not have. We write for everyday people: '
    + 'if a tool has to be switched on by an employer, say so in the opening lines — or pick a tool the reader can '
    + 'sign up for alone.',
  TOO_SHORT:
    'The article was too short to be useful. Use more of the facts the source gives; never invent an example to fill space.',
  TOO_LONG:
    'The article was long enough to need splitting. Keep one article to one job.',
  CLICHE:
    'A banned cliche appeared ("game changer", "in today\'s fast-paced world", …). '
    + 'Say the specific thing that actually happened instead.',
  BRITISH_SPELLING_NAME:
    'A capitalised British spelling appeared. Use US spelling for ordinary words; '
    + 'keep the British form only inside a genuine proper name.',
  GUIDE_TOO_SHORT:
    `The guide was far below the length target (${HOWTO_RANGE} words) and could not teach a beginner.`,
  MISSING_SECTION:
    'The required "## What this means for you" section was missing. Add it with one to three points that follow '
    + 'only from this story. No wrap-up or closing summary after it.',
  // ---------------------------------------------------------------
  // 2026-11-10 — NÉGY KÓD LECKE NÉLKÜL MARADT (user: „mindig írja, hogy makacs hiba!”).
  // A LEDE_TOO_LONG / NO_LEDE 07-29 óta él, de ide soha nem került szövege →
  // az író a puszta kódot kapta „leckének” (semmit nem tanít), és a hiba
  // 20× / 16× ismétlődött. Az őr: auto-check-codes.test.js „MINDEN jelzéskódjához”.
  // ---------------------------------------------------------------
  LEDE_TOO_LONG:
    'The "In short" box right under the title was too long. Keep it to one or two sentences, 45 words at most, '
    + 'that answer the title directly. Move every extra detail, caveat and list into the body below the box.',
  NO_LEDE:
    'The "In short" box was missing. Directly under the H1 title, before any other paragraph, write a blockquote '
    + 'line starting with "> **In short:**" — one or two sentences (45 words at most) that answer the title.',
  LOCAL_URL:
    'A local or private address (localhost, 127.0.0.1 …) was written as a live link. '
    + 'Put example addresses in backticks as plain code, never as a clickable link.',
  MISSING_FIELD:
    'A required frontmatter field was missing. Start the article with the complete YAML frontmatter block '
    + 'and fill in every field the template lists.',
  PROMPT_FORMAT_UNKNOWN:
    'A copy-ready prompt was written in a shape the prompt library cannot read, so it was silently left out. '
    + 'Write every typed prompt as 💬 Example: "…" on one line, or as a 💬 line followed by a fenced code block.',
  NO_H1: 'The article had no H1 title line.',
  NO_FRONTMATTER: 'The article did not start with YAML frontmatter.'
});

/**
 * Tanítható lecke egy jelzésből — ÁLLANDÓ szöveg, szám nélkül.
 * Ismeretlen kódra a kód marad (a régi viselkedés), hogy semmi ne vesszen el.
 */
export function lessonFor(issue) {
  const code = issueCode(issue);
  return LESSON_TEXT[code] || code;
}

/**
 * A jelzéskódok MAGYAR neve — a napi Telegram-riporthoz (a user nem olvas
 * angolul, és a kód neki semmit nem mond).
 */
const HU_NEV = Object.freeze({
  LEDE_TOO_LONG: 'túl hosszú a „Röviden” doboz',
  NO_LEDE: 'hiányzik a „Röviden” doboz',
  HOWTO_TOO_LONG: 'túl hosszú útmutató',
  HOWTO_TOO_THIN: 'túl vékony útmutató',
  HOWTO_NO_STEPS: 'az útmutató nincs lépésekre bontva',
  OPENING_REPETITIVE: 'egyforma cikk-kezdések',
  UI_CLAIMS_UNSOURCED: 'forrás nélkül leírt gomb- és menünevek',
  SCREEN_TEXT_QUOTED: 'forrás nélkül idézett képernyő-szöveg',
  PRICE_CLAIM_UNSOURCED: 'ár az útmutatóban',
  PRICE_IN_ARTICLE: 'ár a cikkben',
  KNOWN_FALSE_CLAIM: 'ismert, cáfolt állítás',
  SOURCE_TOPIC_MISMATCH: 'a cikk másról szól, mint a forrása',
  WRONG_ANNOUNCER: 'rossz cég a bejelentő helyén',
  FALSE_UNKNOWN: 'hamis „nem közölték” állítás',
  SILENCE_OVERCLAIM: '„a cég nem írja” állítás, pedig csak a bejegyzést olvastuk',
  SHARE_OF_REQUESTS: 'a kérések arányából az emberek aránya lett',
  THIRD_PARTY_PLAN: 'csomag-állítás külső blog alapján',
  COUNT_TOO_NARROW: 'úgy hangzik, mintha csak ennyi lenne',
  EXAMPLE_INCOMPLETE: 'hiányos mintakérés',
  CLAIM_BY_OTHER: 'más cégnek tulajdonított állítás',
  ACCESS_TOO_WIDE: 'csak előfizetőknek jár, a cikk nem írja',
  SCOPE_WIDER: 'a forrásnál többet állít',
  DUPLICATE_LABEL: 'kétszer szereplő pont',
  MANY_UNKNOWNS: 'túl sok „nem közölték” mondat',
  PLAN_NOT_NAMED: 'a cikk nem írja le, melyik csomag kell hozzá',
  UI_NOT_IN_SOURCE: 'a forrásban nem szereplő gomb- és menünevek',
  SCAM_TEMPLATE_MISSING: 'hiányos csalás-sablon',
  SCAM_EXAMPLE_UNSAFE: 'nem biztonságos csalás-példa',
  FOREIGN_SCRIPT: 'kínai, japán vagy koreai írásjel az angol szövegben',
  GUIDE_UI_NOT_IN_HELP: 'a súgócikkben nem szereplő gomb- és menünevek',
  GUIDE_NO_OFFICIAL_SOURCE: 'nincs hivatalos súgócikk, nem ellenőrizhető vissza',
  GUIDE_UI_NO_HELP: 'súgó nélkül leírt gomb- és menünevek',
  ACCESS_NOT_SELF_SERVE: 'céges hozzáférést igénylő eszköz',
  TOO_SHORT: 'túl rövid cikk',
  TOO_LONG: 'túl hosszú cikk',
  CLICHE: 'közhely a szövegben',
  BRITISH_SPELLING_NAME: 'brit helyesírás',
  GUIDE_TOO_SHORT: 'túl rövid útmutató',
  MISSING_SECTION: 'hiányzó kötelező szakasz',
  MISSING_FIELD: 'hiányzó fejléc-mező',
  LOCAL_URL: 'helyi cím élő linkként',
  PROMPT_FORMAT_UNKNOWN: 'a Prompt-tár számára felismerhetetlen prompt-forma',
  NO_H1: 'hiányzó főcím',
  NO_FRONTMATTER: 'hiányzó fejléc'
});

/** Egy lecke (szövege VAGY puszta kódja) magyar neve — vagy null, ha nem auto-kapu lecke. */
export function leckeNevHu(text) {
  const s = String(text == null ? '' : text).trim();
  if (HU_NEV[s]) return HU_NEV[s];
  for (const [kod, szoveg] of Object.entries(LESSON_TEXT)) if (szoveg === s) return HU_NEV[kod] || null;
  return null;
}

/** Minden kód, amihez van lecke-szöveg (a tár-költöztetéshez és a teszthez). */
/** A lecke-szövegek (core/lecke-rend.js: csak ezek a tartós leckék). */
export const LECKE_SZOVEGEK = Object.freeze(Object.values(LESSON_TEXT));

export const LECKES_KODOK = Object.freeze(Object.keys(LESSON_TEXT));

export default {
  BLOCKING_CODES, issueCode, isBlocking, blockingIssues, advisoryIssues, lessonFor
};
