// ===================================================================
// CÍM-FORDÍTÁS VÉDELEM TESZT — futtatás: node core/translation-guard.test.js
//
// A teszt-esetek NEM kitaláltak: mind a 611 élő fordítás átméréséből valók
// (2026-08-04). A három "angolul maradt" eset az, amit a napi ellenőrzés
// talált; a két "csak úgy néz ki" eset az, amit a mérés HAMISAN jelzett,
// amíg a küszöb 0.7 volt. A teszt tehát egyszerre méri, mit KELL megfogni
// és mit NEM SZABAD.
// ===================================================================
import { strict as assert } from 'assert';
import {
  titleLooksUntranslated,
  bodyLooksUntranslated,
  stripNonProse,
  UNTRANSLATED_BODY_THRESHOLD,
  FAIL,
  shouldRetryTranslation,
  retryTokenFrame,
  RETRY_TOKEN_CAP,
  RETRY_WAIT_MS,
  looksLikePromptLeak,
  idegenIrasBeszivargas
} from './translation-guard.js';
import { readFileSync } from 'fs';

// ── 1) ANGOLUL MARADT — ezeket MEG KELL fognia (élő esetek) ──────────
const UNTRANSLATED = [
  ['What Is a Voice Agent Builder, and Could It Help Your Small Business?',
   'What Is a Voice Agent Builder, and Could It Help Your Small Business?'],
  ['Interactive AI Avatars: What They Are and How You Might Use Them',
   'Interactive AI Avatars: What They Are and How You Might Use Them'],
  // Ez a legalattomosabb: NEM betű szerint azonos (más kisbetűzés, hiányzó
  // "A"), csak ANGOL. Az egyszerű string-egyezés ezt átengedte volna.
  ['Plan a Family Weekend Getaway with DeepSeek: A Step-by-Step Guide',
   'Plan a family weekend getaway with DeepSeek: step-by-step guide']
];
for (const [en, tr] of UNTRANSLATED) {
  assert.equal(titleLooksUntranslated(en, tr), true,
    'angolul maradt címet meg kell fognia: ' + tr.slice(0, 50));
}

// ── 2) VALÓDI FORDÍTÁS — ezeket NEM szabad megfognia ─────────────────
// A két első a mérés HAMIS RIASZTÁSA volt 0.7-es küszöbnél (71% és 75%):
// spanyol mondat, sok terméknévvel.
const TRANSLATED = [
  ['Get started with Microsoft Copilot in Word, Excel and Outlook',
   'Empieza a usar Microsoft Copilot en Word, Excel y Outlook'],
  ['Introduction to Alibaba\'s Qwen chatbot',
   'Introducción al chatbot Qwen de Alibaba'],
  ['How to spot AI-generated scam messages before you click or reply',
   'Cómo detectar mensajes de estafa generados con IA antes de hacer clic o responder'],
  ['Write a polite complaint email to a company with DeepSeek',
   'Escribe un correo de reclamación educado a una empresa con DeepSeek'],
  ['Plan a Family Weekend Getaway with DeepSeek: A Step-by-Step Guide',
   'Planifica una escapada familiar de fin de semana con DeepSeek: guía paso a paso'],
  ['How to practise a job interview out loud with ChatGPT voice mode',
   'Cómo practicar una entrevista de trabajo en voz alta con el modo de voz de ChatGPT']
];
for (const [en, tr] of TRANSLATED) {
  assert.equal(titleLooksUntranslated(en, tr), false,
    'valódi fordítást NEM szabad megfognia: ' + tr.slice(0, 50));
}

// ── 3) RÖVID CÍM — nem ítélünk (a terméknév jogosan azonos) ──────────
{
  assert.equal(titleLooksUntranslated('Gemini 3 Pro', 'Gemini 3 Pro'), false,
    'rövid, terméknév-címnél nem ítélünk');
  assert.equal(titleLooksUntranslated('', 'bármi'), false, 'üres angol címnél nem ítélünk');
  assert.equal(titleLooksUntranslated('valami', ''), false, 'üres fordításnál nem ítélünk');
}

// ── 4) MAGYAR is átmegy (a mérés szerint hu-ban 0 hiba volt) ─────────
{
  assert.equal(titleLooksUntranslated(
    'Turn on two-factor authentication on your phone',
    'Kapcsold be a kétlépcsős azonosítást a telefonodon'), false);
}

// ===================================================================
// TÖRZS-OLDAL — 2026-08-10
// ===================================================================
// A 2026-08-09-i heti összefoglaló magyar fordítása HATSZOR bukott el
// némán (memory/translation-failures.json: "…This_Week_in_AI.json|hu": 6),
// és a cikk magyarul ANGOLUL ment ki. A spanyol átment.
//
// OK: a nem-fordítás védelem (2026-07-25) a saját URL-jeinket is beleszámolta
// a szövegbe. A slugjaink angol szavakból állnak:
//     /article/how-people-are-really-using-chatgpt-and-what-that-means
// Élesben mérve a spanyol digesten: 54 angol találat — MIND az URL-ekből,
// a tényleges spanyol prózában NULLA. A spanyol 0.0584-gyel épp elcsúszott
// a 0.06 alatt; a magyar tömörebb (kevesebb szó, ugyanannyi URL), így a
// hányados fölé ment, és a JÓ fordítást dobta el.
//
// A heti összefoglaló a legsérülékenyebb: 10 belső link van benne.
// ===================================================================

// A valódi digest szerkezete: minden hírhez egy kép és egy "teljes cikk" link,
// a linkek célja pedig mindig ANGOL slug — bármelyik nyelven olvassuk.
const DIGEST_LINKEK = `
![Your Teen and AI Chatbots](/assets/images/ai-and-your-teen-what-families-should-know.jpg)
[Olvasd el a teljes cikket](https://aiworldhq.com/article/ai-and-your-teen-what-families-should-know)
![What People Actually Use ChatGPT For](/assets/images/how-people-are-really-using-chatgpt.jpg)
[Olvasd el a teljes cikket](https://aiworldhq.com/article/how-people-are-really-using-chatgpt-and-what-that-means)
![AI Video Tools Are Getting Real](/assets/images/ai-video-generators-like-seedance.jpg)
[Olvasd el a teljes cikket](https://aiworldhq.com/article/ai-video-generators-like-seedance-in-pictures)
`;

// ── 5) A JÓ MAGYAR FORDÍTÁST NEM SZABAD ELDOBNI ──────────────────────
{
  const magyarProza = `
Ezen a héten öt olyan hír történt, ami tényleg számít neked. Nem a szokásos
szakzsargon, hanem az, ami a mindennapjaidra hatással lehet. Végigvesszük,
hogy melyik eszköz mit tud most, és melyiket érdemes kipróbálnod, ha eddig
csak nézelődtél. Az első téma a tinédzserek és a csevegőrobotok kapcsolata,
mert egyre több szülő kérdezi, hogy ez mennyire biztonságos. Utána megnézzük,
mire használják az emberek valójában a mesterséges intelligenciát, és ez
meglepő lehet. A harmadik hír a videókészítő eszközökről szól, amelyek most
értek el oda, hogy hétköznapi felhasználóként is van értelme elindítani őket.
A negyedik téma a munkahelyeket érinti, az ötödik pedig azt, hogyan védheted
meg a saját adataidat. Minden szakaszban megtalálod a teljes cikkre mutató
linket, ha valamelyik téma közelebbről is érdekel téged.
`;
  assert.equal(bodyLooksUntranslated(magyarProza + DIGEST_LINKEK), false,
    'a tiszta magyar próza nem bukhat el a saját URL-jeinktől');
}

// ── 6) A VÉDELEM TOVÁBBRA IS FOG ─────────────────────────────────────
// Enélkül a javítás kinyitná a kaput, amit 2026-07-25-ben pont azért
// zártunk be, mert 10 cikk angolul csúszott a fordítás-helyre.
{
  const angolulMaradt = `
Every week we look at the five stories that matter for you and your family.
This is what you can expect from the tools that are changing how you work.
The first story is about teenagers and chatbots, and what parents should know
when their children are using them. Then we look at what people are really
doing with these assistants, and how that differs from what you would think.
The third story is about video tools that are finally good enough for you to
try at home, and the fourth is about how this will change the work that you do.
` + DIGEST_LINKEK;
  assert.equal(bodyLooksUntranslated(angolulMaradt), true,
    'a valóban angolul maradt törzs továbbra is elbukik');
}

// ── 7) Az URL-kivágás a link SZÖVEGÉT megtartja ──────────────────────
// A link szövege fordítandó tartalom. Ha azt is kivágnánk, egy angolul
// hagyott linkgyűjtemény észrevétlenül átcsúszna a szűrőn.
{
  const t = stripNonProse('Nézd meg [ezt a friss cikket](https://aiworldhq.com/article/how-to-use-ai) ma.');
  assert.ok(t.includes('ezt a friss cikket'), 'a link szövege bent marad');
  assert.ok(!t.includes('how-to-use-ai'), 'a link CÉLJA kikerül');
  assert.ok(!t.includes('https'), 'a csupasz URL is kikerül');
}

// ── 8) Képútvonal és kódblokk sem próza ──────────────────────────────
{
  const t = stripNonProse('Kép: ![alt](/assets/images/what-you-can-do-with-ai.jpg)\n\n```\nconst the = "and";\n```\n');
  assert.ok(!t.includes('/assets/'), 'a képútvonal kikerül');
  assert.ok(!t.includes('const the'), 'a kódblokk kikerül');
}

// ── 9) Rövid szövegre nem ítélünk ────────────────────────────────────
{
  assert.equal(bodyLooksUntranslated('The AI tool that you can use.'), false,
    'rövid szövegnél nincs ítélet');
  assert.equal(bodyLooksUntranslated(''), false, 'üres szöveg nem ítélhető');
  assert.equal(bodyLooksUntranslated(null), false, 'hiányzó szöveg nem ítélhető');
}

// ── 10) A küszöb marad, ahol a 2026-07-25-ös kalibráció hagyta ───────
assert.equal(UNTRANSLATED_BODY_THRESHOLD, 0.06);

// ── 11) AZONNALI ÚJRAPRÓBA (2026-08-13) ──────────────────────────────
// Két friss cikk magyar fordítása elbukott, a magyar oldalra ANGOL került.
// Ugyanabból a forrásból a spanyol lefordult; kézzel újrafuttatva mindkettő
// ELSŐRE sikerült. A bukás átmeneti volt — a rendszer mégis 8 órán át tartott
// kint angol szöveget, mert nem próbálta újra a futáson belül.
{
  // Forrás-hibán az újrapróba nem segít, csak pénz.
  assert.equal(shouldRetryTranslation(FAIL.NO_FRONTMATTER), false,
    'a hiányzó frontmatter a FORRÁS hibája — újrapróba nem javítja');

  // Minden más ok a modell pillanatnyi viselkedése.
  for (const ok of [FAIL.NO_RESPONSE, FAIL.TOO_SHORT, FAIL.TRUNCATED, FAIL.ENGLISH_BODY, FAIL.ENGLISH_TITLE]) {
    assert.equal(shouldRetryTranslation(ok), true, `újrapróbálandó: ${ok}`);
  }

  // Nincs ok = nincs bukás = nincs újrapróba.
  assert.equal(shouldRetryTranslation(null), false);
  assert.equal(shouldRetryTranslation(''), false);
  assert.equal(shouldRetryTranslation(undefined), false);

  // Az emelt keret: 1,5× ráhagyás, kemény plafonnal. A 16000-es alapkeretből
  // 24000 lesz — a mért eset 14039 kimeneti tokent használt a 16000-ből.
  assert.equal(retryTokenFrame(16000), 24000, 'a fordító alapkeretéből 24000');
  assert.equal(retryTokenFrame(8000), 12000, '1,5x a plafon alatt');
  assert.equal(retryTokenFrame(20000), RETRY_TOKEN_CAP, 'a plafont nem lépi túl');
  assert.equal(retryTokenFrame(0), RETRY_TOKEN_CAP, 'rossz bemenetre a plafon');
  assert.equal(retryTokenFrame(null), RETRY_TOKEN_CAP);
  assert.ok(retryTokenFrame(16000) > 16000, 'az újrapróba SOSEM szűkebb kerettel megy');

  // 🛡️ CSALÁS-PÉLDABLOKK (2026-11-24): a széttört/angolul hagyott példablokk saját ok, és újrapróbálható.
  assert.ok(FAIL.SCAM_BLOCK, 'nincs SCAM_BLOCK hibaok');
  assert.equal(shouldRetryTranslation(FAIL.SCAM_BLOCK), true, 'a széttört példablokk újrapróbálható');

  // Az okok emberi szövegek — a naplóba mennek, ott kell érteni őket.
  for (const [kulcs, szoveg] of Object.entries(FAIL)) {
    assert.ok(szoveg.length > 8, `a(z) ${kulcs} indoka mondja is meg, mi történt`);
  }

  // VÁRAKOZÁS az újrapróba előtt (2026-08-14). Az azonnali újrapróba ELSŐ éles
  // próbáján mindkét kísérlet elbukott; órákkal később ugyanaz elsőre sikerült,
  // 1033 kimeneti tokennel — tehát nem a keret volt szűk, hanem a szolgáltatónak
  // volt egy rossz perce. Két másodpercekre lévő hívás ugyanabba fut bele.
  assert.ok(RETRY_WAIT_MS >= 15000, 'legyen érdemi szünet, ne csak formalitás');
  assert.ok(RETRY_WAIT_MS <= 60000, 'de ne egye meg a futás időkeretét (9 perc)');
  // A legrosszabb eset se boruljon: ha egy futásban 4 pár bukik, a várakozás
  // összesen se vigyen el többet a keret negyedénél.
  assert.ok(4 * RETRY_WAIT_MS < 9 * 60 * 1000 / 4, 'négy bukás várakozása is belefér');
}

// ── 12) PROMPT-SZIVÁRGÁS (2026-08-14) ────────────────────────────────
// Élesben megtörtént: a modell a SAJÁT UTASÍTÁSÁT és a hangos gondolkodását
// mentette el cikk-tartalomként, és 2026-06-24 óta ez volt kint a magyar
// oldalon (ARTICLE_GUIDE_ai-summarise-long):
//    cím  : "Summarize Any Long Document or Article with AI → Hungarian native headline"
//    törzs: "<the full translated body in Markdown>\n\nAnd I need to add the
//            »Röviden:« blockquote after the # title. Let me also double check…"
//
// MIÉRT NEM FOGTA MEG EGYIK KAPU SEM:
//   • a nyelv-őr: a törzs TÖBBSÉGE valódi magyar volt → az angol sűrűség alacsony
//   • a cím-őr:   a hozzátoldott "→ Hungarian native headline" HÍGÍTOTTA az
//                 átfedést 6/9 = 0,67-re, a 0,85-ös küszöb ALÁ
//   • a csonkulás-őr: a szöveg HOSSZABB lett, nem rövidebb
//
// KALIBRÁCIÓ: a minták az ÖSSZES élő fordításon lefuttatva (1400 pár) pontosan
// EGY találatot adtak — a valódi hibásat. Nulla hamis pozitív.
{
  assert.equal(looksLikePromptLeak('<the full translated body in Markdown>\n\nValami szöveg.'), true,
    'a rendszer-prompt helykitöltője');
  assert.equal(looksLikePromptLeak('Summarize Any Long Document with AI → Hungarian native headline'), true,
    'a cím-utasítás visszaírva');
  assert.equal(looksLikePromptLeak('Szöveg.\n\nBODY:\n\nMás szöveg.'), true,
    'a kimeneti formátum címkéje a törzsben');
  assert.equal(looksLikePromptLeak('And I need to add the blockquote. Let me also double check the brand name rule.'), true,
    'a modell hangos gondolkodása');

  // NE fogjon meg valódi cikkszöveget. A honlapunk AI-ról szól, tehát a
  // "prompt", "AI", "model" szavak SŰRŰN szerepelnek jogosan — ezekre tilos ütni.
  const valodi = [
    'Írd be a promptot: "Foglald össze ezt a cikket három mondatban." Ez a legjobb kezdés.',
    'A modell néha téved, ezért mindig ellenőrizd a fontos tényeket egy másik forrásból.',
    'Az AI-asszisztensek a következő szót jósolják meg, ezért hangzanak magabiztosnak.',
    'Escribe este prompt: "Resume este artículo en tres frases." Funciona en ChatGPT y Gemini.',
    '## Mit írj a chatbe\n\nMásold be a szöveget, majd kérd meg: foglalja össze pontokba.'
  ];
  for (const v of valodi) {
    assert.equal(looksLikePromptLeak(v), false, 'valódi cikkszöveg NEM szivárgás: ' + v.slice(0, 40));
  }

  assert.equal(looksLikePromptLeak(''), false);
  assert.equal(looksLikePromptLeak(null), false);
  assert.ok(FAIL.PROMPT_LEAK, 'van hozzá indok a naplóhoz');
  assert.equal(shouldRetryTranslation(FAIL.PROMPT_LEAK), true, 'ezt érdemes újrapróbálni — modell-hiba');
}

// ── IDEGEN ÍRÁS-BESZIVÁRGÁS (2026-11-07) — élő esetek a 42-ből ──────────
{
  const en = "Qwen (Alibaba's AI assistant) is a perfectly capable helper for this job.";
  assert.deepEqual(idegenIrasBeszivargas(en, "Qwen (el asistente de IA de Alibaba) es un帮手 perfectamente capaz."), ["帮", "手"]);
  assert.ok(idegenIrasBeszivargas("use your own judgment", "használd a saját判断od").length, "magyar élő eset");
  assert.ok(idegenIrasBeszivargas("You did it right when", "Akkor cしんáltad jól, ha").length, "japán kana is");
  // NEM szabad megfognia: tiszta fordítás, ékezetek, és az eredetiben IS szereplő japán
  assert.deepEqual(idegenIrasBeszivargas("Use the menu.", "Használd a menüt — ő, ű, ñ, ¿qué?"), []);
  assert.deepEqual(idegenIrasBeszivargas("Ask: translate to Japanese: こんにちは", "Pídele: tradúcelo al japonés: こんにちは"), []);
  assert.deepEqual(idegenIrasBeszivargas("", ""), []);
  assert.ok(FAIL.FOREIGN_SCRIPT, "van hozzá indok a naplóhoz");
  assert.equal(shouldRetryTranslation(FAIL.FOREIGN_SCRIPT), true, "modell-hiba → újrapróba");
}

// ── A FORDÍTÓ MINDKÉT ÚTJÁN ott a gát (2026-11-07; tanulság: egy gát minden úton kell) ──
{
  const src = readFileSync(new URL("../agents/translator/agent.js", import.meta.url), "utf-8");
  assert.ok(src.includes("translationTooShort(parts.body, body)"), "a teljes fordítás mentése előtt csonka-mérce");
  assert.ok(src.includes("looksTruncated(body) && !looksTruncated(parts.body)"), "mondat közepén végződő fordítás nem menthető");
  assert.ok(src.includes("FAIL.FOREIGN_SCRIPT"), "teljes fordítás: idegen írás → bukás");
  assert.ok(src.includes("idegenIrasBeszivargas(darabok[i].szoveg, s)"), "fordítás-javító darabjai: idegen írás → kimarad");
}

// ── ROSSZ CÉLNYELV (2026-12-28): két spanyol oldal magyarul volt kint ──
{
  const { masNyelven } = await import('./translation-guard.js');
  const hu = 'A Bee Frontier a viselhető eszköz új generációja. A csuklódon puha szilikonpánttal viselheted, vagy a ruhádra csíptetheted. Az Amazon szerint az asszisztens akkor is megvásárolhat egy terméket, amikor az ára eléri az általad beállított összeget. A bejelentés nem közölte, hogy mikor kezdik szállítani, ezért nézd meg az oldalt, ha érdekel, és csak utána dönts.';
  const es = 'Tienes que instalar el plugin en ChatGPT. Al principio había que escribir el nombre antes de la pregunta. Según la empresa ya no hace falta, porque con el plugin instalado lo muestra solo cuando es relevante para el viaje. Los hoteles del grupo aparecen en un mapa con una lista de servicios por hotel y con los precios para comparar.';
  assert.equal(masNyelven(hu, 'es'), 'hu', 'az élő hiba');
  assert.equal(masNyelven(hu, 'hu'), ''); assert.equal(masNyelven(es, 'es'), ''); assert.equal(masNyelven(es, 'hu'), 'es');
  assert.equal(shouldRetryTranslation(FAIL.WRONG_LANGUAGE), true);
  const dir = new URL('../content/translations/', import.meta.url), { readdirSync } = await import('node:fs');
  const rossz = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const T = JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), 'utf-8'));
    for (const l of ['hu', 'es']) if (T[l] && masNyelven(T[l], l)) rossz.push(l + ' ' + f);
  }
  console.log(rossz.length ? '⚠️ rossz nyelvű élő fordítás: ' + rossz.join(', ') : 'élő fordítások: 0 rossz nyelvű');
  const src = readFileSync(new URL('../agents/translator/agent.js', import.meta.url), 'utf-8');
  assert.ok(src.includes('if (masNyelven(body, kertNyelv)) return { reason: FAIL.WRONG_LANGUAGE'), 'mentés előtt bekötve');
}

// ── SZERKESZTŐI MEGJEGYZÉS A SZÖVEGBEN (2026-12-30): egy magyar útmutató alcíme és „Röviden” doboza is ilyen volt ──
{
  for (const v of ['Másolásgátló-barát tipp: a fenti alcím csak a szerkesztőségnek szól, a tényleges oldalon ne jelenjen meg.',
    '> **Röviden:** Másolásgátló-barát alcím – ezt a cikkben ne használd, csak a fenti TITLE/SUBTITLE mezőkben.',
    'Este subtítulo es solo para la redacción.']) assert.equal(looksLikePromptLeak(v), true, 'szivárgás: ' + v);
  for (const v of ['**Nevezd meg, mi ne jelenjen meg.** „Ne legyen plusz ujj, ne legyen torz szöveg”', '**Nombra lo que no debe aparecer.**',
    'Nyisd meg a fordítót, és válaszd ki a nyelvet.']) assert.equal(looksLikePromptLeak(v), false, 'jogos szöveg: ' + v);
  const dir = new URL('../content/translations/', import.meta.url), { readdirSync } = await import('node:fs');
  const rossz = [];
  for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
    const T = JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), 'utf-8'));
    for (const l of ['hu', 'es']) if (typeof T[l] === 'string' && looksLikePromptLeak(T[l])) rossz.push(l + ' ' + f);
  }
  assert.deepEqual(rossz, [], 'élő fordításban a fordító saját megjegyzése látszik');
}

// 🎯 2026-12-31: „in plain English” → a magyar/spanyol olvasó a bemásolt kérésre ANGOL választ kapott volna
{
  const { angolValasztKer } = await import('./translation-guard.js');
  const en = '💬 Example: "Rewrite the text below in plain English at a middle-school reading level."';
  assert.ok(angolValasztKer(en, '💬 Példa: „Írd át az alábbi szöveget közérthető angol nyelvre, egy átlagos középiskolás olvasási szintjén.”'));
  assert.ok(angolValasztKer(en, '💬 Ejemplo: «Reescribe el texto que aparece a continuación en un inglés sencillo»'));
  assert.equal(angolValasztKer(en, '💬 Példa: „Írd át az alábbi szöveget közérthető magyar nyelvre.”'), '');
  assert.equal(angolValasztKer('Works only in English.', '💬 Példa: írj egyszerű angol mondatot'), '', 'nyelvtanulós kérés jogos');
  assert.ok(FAIL.ENGLISH_ASK && shouldRetryTranslation(FAIL.ENGLISH_ASK));
  assert.ok(readFileSync(new URL('../agents/translator/agent.js', import.meta.url), 'utf-8').includes('FAIL.ENGLISH_ASK'), 'nincs bekötve');
  const { readdirSync, existsSync } = await import('node:fs'), rossz = [];
  const T = new URL('../content/translations/', import.meta.url), A = new URL('../content/articles/', import.meta.url);
  for (const f of readdirSync(T).filter(f => f.endsWith('.json') && existsSync(new URL(encodeURIComponent(f), A)))) {
    const t = JSON.parse(readFileSync(new URL(encodeURIComponent(f), T), 'utf-8')), e = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8')).article_markdown;
    for (const l of ['hu', 'es']) if (angolValasztKer(e, t[l])) rossz.push(l + ' ' + f + ' → ' + angolValasztKer(e, t[l]));
  }
  assert.deepEqual(rossz, [], 'élő fordításban angol választ kérő példa');
}

{ // TERMÉKNÉV A CÍMBEN + GOMBNEVEK (12-31): a valódi hibás címek, és az összes élő fordítás
  const { cimbolEltuntNev, elveszettGombok } = await import('./translation-guard.js');
  const cim = "Shopping Through Instinct: How Amazon's Alexa for Shopping Now Works in Your Messages", torzs = 'U.S. users of Instinct, a personal AI assistant, can get ideas.';
  assert.equal(cimbolEltuntNev(cim, torzs, 'Vásárlás ösztönösen: így működik most az Amazon Alexa for Shopping'), 'Instinct');
  assert.equal(cimbolEltuntNev(cim, torzs, 'Comprar por instinto: cómo funciona ahora Alexa for Shopping'), 'Instinct');
  assert.equal(cimbolEltuntNev(cim, torzs, 'Vásárlás az Instincten keresztül'), '');
  assert.equal(cimbolEltuntNev('What everyday tasks AI is actually great at', '💬 Example: "What is a large language model? Explain it to a beginner."', 'Milyen mindennapi feladatokban igazán jó az AI'), '');
  const en = 'Tap **Add dish**. Open **Menu settings**. Click **Publish**.';
  assert.equal(elveszettGombok(en, 'Koppints a **Fogás hozzáadása** gombra. Nyisd meg a **Menübeállítások** részt. **Közzététel**').length, 3);
  assert.deepEqual(elveszettGombok(en, 'Koppints az **Add dish** (fogás hozzáadása) gombra, **Menu settings**, **Publish**'), []);
  // 5. adag: egyetlen többszavas gombnév sem veszhet el (a valódi hibás mondatok)
  assert.deepEqual(elveszettGombok('open the + menu and select "Share screen." ChatGPT can', 'nyisd meg a + menüt, és válaszd a „Képernyő megosztása” lehetőséget'), ['Share screen']);
  assert.deepEqual(elveszettGombok('if neither an opt-in option nor a "Manage service" option appears', 'sem a „Szolgáltatás kezelése” opció nem jelenik meg'), ['Manage service']);
  assert.deepEqual(elveszettGombok('choose **Sign up with Claude**, then', 'elige **Registrarte con Claude**; después'), ['Sign up with Claude']);
  assert.deepEqual(elveszettGombok('open the **Gemini app** and tap **Send**', 'nyisd meg a **Gemini alkalmazást**, majd **Küldés**'), []);
  const plug = 'Google lists three plugins at launch:\n\n- **Productivity suite**: a brief.\n- **Travel planning and booking**: help.\n- **Business**: a toolkit.\n';
  assert.deepEqual(elveszettGombok(plug, '- **Hatékonysági csomag**: …\n- **Utazástervezés és foglalás**: …\n- **Üzleti**: …'), ['Productivity suite', 'Travel planning and booking', 'Business']);
  assert.deepEqual(elveszettGombok(plug, '**Productivity suite** (hatékonyság) **Travel planning and booking** (utazás) **Business** (üzlet)'), []);
  assert.deepEqual(elveszettGombok('Microsoft separates two modes:\n\n- **Chat:** answers.\n- **Allow editing:** changes.\n', '- **Csevegés:** …\n- **Szerkesztés engedélyezése:** …'), ['Chat', 'Allow editing']);
  const { menuUtak } = await import('./translation-guard.js');
  assert.deepEqual(menuUtak('2. Select Extensions and skills, then Manage skills.\n'), ['Extensions and skills', 'Manage skills']);
  assert.deepEqual(elveszettGombok('Select Extensions and skills, then Manage skills.', 'Válaszd a Bővítmények és készségek, majd a Készségek kezelése lehetőséget.'), ['Extensions and skills', 'Manage skills']);
  assert.deepEqual(elveszettGombok('It checks **C2PA Content Credentials**.', 'A C2PA tartalom-hitelesítő adatait nézi.'), ['Content Credentials']);
  const { funkcioNevek } = await import('./translation-guard.js');
  const elf = 'Here:\n\n- **Dress Your Elf**: Families design an elf.\n- **Toy Workshop**: Families customize a toy.\n- **Story Creator**: Families fill in the blanks.\n\n## Next';
  assert.deepEqual(funkcioNevek(elf), ['Dress Your Elf', 'Toy Workshop', 'Story Creator']);
  assert.deepEqual(elveszettGombok(elf, '- **Öltöztesd fel a manódat**: …\n- **Játékműhely**: …\n- **Mesekészítő**: …'), ['Dress Your Elf', 'Toy Workshop', 'Story Creator']);
  assert.deepEqual(elveszettGombok(elf, '**Dress Your Elf** (manóöltöztető) **Toy Workshop** (játékműhely) **Story Creator**'), []);
  assert.deepEqual(funkcioNevek('- **Longer clips.** a\n- **Better acting.** b\n- **Draft Mode.** c'), []);
  const { forditottArany, mindenkinekTulzas, angolBirtokos } = await import('./translation-guard.js');
  assert.ok(forditottArany('védelmi intézkedésekkel való kombinálása közel háromszorosára csökkentette a sikeres támadásokat'));
  assert.ok(forditottArany('négyszeresére csökkentik a tokenenkénti KV-gyorsítótárigényt') && forditottArany('redujo casi 3 veces los ataques exitosos') && forditottArany('reducen cuatro veces la necesidad'));
  assert.equal(forditottArany('A hangerőt a felére csökkentheted, illetve a kétszeresére növelheted. Harmadára csökkentette. Se redujo a un tercio.'), '');
  const ga = 'Claude Opus 5.6 is now generally available in GitHub Copilot.';
  assert.ok(mindenkinekTulzas(ga, 'modelljei már mindenki számára elérhetők a GitHub Copilotban') && mindenkinekTulzas(ga, 'ya están disponibles para todos en GitHub Copilot'));
  assert.equal(mindenkinekTulzas(ga, 'ya está disponible para todos los clientes aptos; hivatalosan is elérhető'), '');
  assert.equal(mindenkinekTulzas('It is generally available for everyone.', 'mindenki számára elérhető'), '');
  assert.ok(angolBirtokos("> **En resumen:** Anthropic's Claude Opus 5.6 y Claude Sonnet 5.6 ya están"));
  assert.equal(angolBirtokos("la pestaña **What's New**, el Boston Children's Hospital, «Google's plan»"), '');
  const ag = readFileSync(new URL('../agents/translator/agent.js', import.meta.url), 'utf-8');
  for (const k of ['NAME_IN_TITLE', 'UI_LABEL', 'WRONG_FOLD', 'FOR_EVERYONE', 'ENGLISH_POSSESSIVE']) assert.ok(FAIL[k] && shouldRetryTranslation(FAIL[k]) && ag.includes('FAIL.' + k), k + ' nincs bekötve');
  assert.ok(ag.includes('BUTTON AND MENU NAMES'), 'a fordító nem kapja meg a gombnév-szabályt');
  const { readdirSync, existsSync } = await import('node:fs'), rossz = [];
  const T = new URL('../content/translations/', import.meta.url), A = new URL('../content/articles/', import.meta.url);
  const c = s => (String(s).match(/^title:\s*(.*)$/m) || [])[1] || '';
  for (const f of readdirSync(T).filter(f => f.endsWith('.json') && existsSync(new URL(encodeURIComponent(f), A)))) {
    const t = JSON.parse(readFileSync(new URL(encodeURIComponent(f), T), 'utf-8')), e = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8')).article_markdown;
    for (const l of ['hu', 'es']) { const n = t[l] && cimbolEltuntNev(c(e), e, c(t[l])); if (n) rossz.push(l + ' ' + n + ' ' + f);
      const x = t[l] && (forditottArany(t[l]) || mindenkinekTulzas(e, t[l]) || angolBirtokos(t[l])); if (x) rossz.push(l + ' ' + x + ' ' + f); }
  }
  assert.deepEqual(rossz, [], 'élő fordításban eltűnt terméknév vagy szóhasználati tévedés');
}

// KIMARADT BEKEZDÉS (2027-01-02): a valódi hibás szakasz (billing-complaint, 4. lépés, es)
{
  const { kimaradtBekezdes } = await import('./translation-guard.js');
  const en = "Intro.\n\n## Step 4 — Ask for one specific resolution\nNow make one clear ask.\n\nIf you're not sure what to ask for, the safest default is a **refund of the specific amount in question**.\n\n💬 Example: refund.\n";
  assert.equal(kimaradtBekezdes(en, 'Intro.\n\n## Paso 4: pide una solución específica\nAhora haz una sola petición clara.\n\n💬 Ejemplo: reembolso.\n'), 1);
  assert.equal(kimaradtBekezdes(en, 'Intro.\n\n## Paso 4\nAhora haz una sola petición clara.\n\nSi no sabes qué pedir, pide el reembolso.\n\n💬 Ejemplo: reembolso.\n'), 0);
  const ag = readFileSync(new URL('../agents/translator/agent.js', import.meta.url), 'utf-8');
  assert.ok(FAIL.MISSING_PARAGRAPH && shouldRetryTranslation(FAIL.MISSING_PARAGRAPH) && ag.includes('FAIL.MISSING_PARAGRAPH'), 'nincs bekötve');
  // szándékos: a magyar cikk a magyar felülethez van igazítva (ott nincs „Help me write”)
  const SZANDEKOS = ['hu use-gemini-in-gmail-to-draft-replies-that-still-sound-like-you'];
  const { readdirSync, existsSync } = await import('node:fs'), rossz = [];
  const T = new URL('../content/translations/', import.meta.url), A = new URL('../content/articles/', import.meta.url);
  for (const f of readdirSync(T).filter(f => f.endsWith('.json') && existsSync(new URL(encodeURIComponent(f), A)))) {
    const t = JSON.parse(readFileSync(new URL(encodeURIComponent(f), T), 'utf-8')), a = JSON.parse(readFileSync(new URL(encodeURIComponent(f), A), 'utf-8'));
    for (const l of ['hu', 'es']) { const k = l + ' ' + a._meta?.slug; if (t[l] && !SZANDEKOS.includes(k) && kimaradtBekezdes(a.article_markdown, t[l])) rossz.push(k); }
  }
  assert.deepEqual(rossz, [], 'élő fordításból kimaradt egy bekezdés');
}

console.log('✅ translation-guard.test: minden átment');
