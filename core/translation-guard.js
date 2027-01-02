// ===================================================================
// FORDÍTÁS-VÉDELEM — a CÍM oldalán (2026-08-04)
//
// MIÉRT: a fordítónak 2026-07-25 óta van nem-fordítás védelme, de az CSAK a
// TÖRZSET nézi. A cím külön úton jön (TITLE: sor a válaszban), és ha az
// hiányzik vagy angolul jön, a kód NÉMÁN az angolt menti:
//     const title = (tm ? tm[1] : enTitle).trim()   // ← angol fallback
//
// Élesben mérve (611 fordítás): 3 spanyol cím maradt angolul. Magyarban 0.
// Kevés — de a KAPCSOLÓDÓ-CIKK dobozon keresztül EGYETLEN ilyen cím 47
// spanyol oldalon jelenik meg, mert minden ajánló a cikk címét mutatja.
// A napi riport ezt nem látta: a "fordítás-hiány" számláló a fájl MEGLÉTÉT
// méri, nem a tartalmát — a fordítás ott volt, csak a címe angol.
//
// A MÉRCE: szó-átfedés a két cím között. Terméknevek (DeepSeek, Copilot)
// mindkettőben szerepelnek, ezért a küszöb magas. Éles kalibráció:
//   valódi angolul-maradt címek:  100% átfedés
//   valódi spanyol cím termékekkel: 71% és 75%
// → 0.85 tisztán elválasztja a kettőt.
// ===================================================================

const words = s => String(s || '').toLowerCase().match(/\p{L}{3,}/gu) || [];

export const UNTRANSLATED_TITLE_THRESHOLD = 0.85;

/**
 * Angolul maradt-e a lefordított cím?
 * @param {string} enTitle  az eredeti angol cím
 * @param {string} trTitle  a fordító által adott cím
 * @returns {boolean} true, ha a cím lényegében az angol (NE mentsük el)
 */
export function titleLooksUntranslated(enTitle, trTitle) {
  const T = words(trTitle);
  const E = new Set(words(enTitle));
  // Rövid címnél (1-2 érdemi szó) nem ítélünk: ott a terméknév-egyezés
  // önmagában 100%-ot adna. Pl. "Gemini 3 Pro" jogosan azonos.
  if (T.length < 4 || !E.size) return false;
  const overlap = T.filter(w => E.has(w)).length / T.length;
  return overlap >= UNTRANSLATED_TITLE_THRESHOLD;
}

// ===================================================================
// FORDÍTÁS-VÉDELEM — a TÖRZS oldalán (2026-08-10)
//
// A szűrő maga 2026-07-25 óta él a fordítóban: ha a lefordított törzsben túl
// sűrűn állnak angol funkciószavak, a modell nem fordított, és NEM mentünk.
// Itt csak KÖLTÖZIK (tesztelhető helyre) és PONTOSABB lesz.
//
// MIÉRT: a 2026-08-09-i heti összefoglaló magyar fordítása hatszor bukott el
// némán, és a cikk magyarul angolul ment ki. A szűrő a saját URL-jeinket is
// szövegnek vette — a slugjaink pedig angol szavakból állnak:
//     /article/how-people-are-really-using-chatgpt-and-what-that-means
// Élesben mérve a spanyol digesten: 54 angol találat, MIND az URL-ekből;
// a tényleges spanyol prózában NULLA. A spanyol 0.0584-gyel épp elcsúszott
// a küszöb alatt, a magyar (tömörebb, ugyanannyi URL) fölé ment.
//
// Az URL nem próza: egyetlen fordítás sem fordítja le. Ha kivesszük, a mérce
// azt méri, amit mérni akar — és MINDKÉT irányban élesebb lesz, mert a
// nevezőből is kikerül a nem-fordítható zaj.
// ===================================================================

// A küszöb a 2026-07-25-ös éles kalibrációból: jó fordítás ≤0.016,
// angolul-maradt ~0.16. Nem nyúlunk hozzá — csak azt tisztítjuk, amit mér.
export const UNTRANSLATED_BODY_THRESHOLD = 0.06;

// 40 szó alatt a hányados zajos: néhány terméknév is átbillentheti.
// A fordító amúgy is eldobja a 80 karakternél rövidebb törzset.
const MIN_WORDS = 40;

const EN_FUNCTION_WORDS = /\b(the|and|with|your|you|for|this|that|what|when|from|will|can|how|are)\b/gi;

/**
 * Kiveszi a szövegből azt, amit egyetlen fordítás sem fordít le: URL-eket,
 * képútvonalakat, kódot. A link SZÖVEGE bent marad — az fordítandó tartalom,
 * és ha kivennénk, egy angolul hagyott linkgyűjtemény átcsúszna a szűrőn.
 */
export function stripNonProse(md) {
  return String(md || '')
    .replace(/```[\s\S]*?```/g, ' ')                          // kódblokk
    .replace(/`[^`\n]*`/g, ' ')                               // soron belüli kód
    .replace(/\]\([^)]*\)/g, '] ')                            // [szöveg](CÉL) → a cél megy
    .replace(/^\s*\[[^\]]*\]:\s*\S+$/gm, ' ')                 // referencia-link definíció
    .replace(/https?:\/\/\S+/g, ' ')                          // csupasz URL
    .replace(/\/\S*\.(?:jpg|jpeg|png|webp|svg|gif)\b/gi, ' ') // képútvonal
    .replace(/<[^>]+>/g, ' ');                                // beágyazott HTML
}

/**
 * Angolul maradt-e a lefordított TÖRZS?
 * @param {string} body  a fordító által adott törzsszöveg (frontmatter nélkül)
 * @returns {boolean} true, ha a modell nem fordított (NE mentsük el)
 */
export function bodyLooksUntranslated(body) {
  const proza = stripNonProse(body);
  const szavak = proza.split(/\s+/).filter(Boolean);
  if (szavak.length < MIN_WORDS) return false;
  const talalat = (proza.match(EN_FUNCTION_WORDS) || []).length;
  return talalat / szavak.length > UNTRANSLATED_BODY_THRESHOLD;
}

// ===================================================================
// AZONNALI ÚJRAPRÓBA (2026-08-13)
// ===================================================================
//
// 2026-08-13 hajnalban két friss cikk magyar fordítása elbukott, és a magyar
// oldalra ANGOL szöveg került. Ugyanabból a forrásból a SPANYOL hibátlanul
// lefordult — a forrás tehát ép volt. Kézzel újrafuttatva MINDKETTŐ elsőre
// sikerült ($0,0219). A bukás átmeneti volt; a rendszer mégis 8 órán át
// (a következő ütemezett futásig) angol szöveget tartott kint.
//
// A MECHANIZMUS a saját naplónkból: ugyanabban a futásban, ugyanazzal a
// modellel az egyik cikk 3 629, a másik 14 039 kimeneti tokent használt —
// pedig a magyar szöveg ~3 000-et igényel. A többi GONDOLKODÁS, a 16 000-es
// kereten belül. Ha az kicsit többet visz, a fordítás csonkul. Ez a memóriában
// rögzített jelenség: a reasoning-off zászló NEM megbízható (ugyanazon a
// prompton 0 vs 1323 token). Ezért az újrapróba EMELT kerettel megy.
//
// MIÉRT NEM MINDEN BUKÁST PRÓBÁLUNK ÚJRA: ha a FORRÁSNAK nincs frontmatter-e,
// az újrapróba pontosan ugyanúgy elbukik — az csak pénz. A többi ok a modell
// pillanatnyi viselkedése, azon az újrapróba segít.
// ===================================================================

// ROSSZ CÉLNYELV (2026-12-28): két SPANYOL oldal hetekig MAGYARUL volt kint (Bee Frontier, AWS Quick), mert a
// nyelv-őr csak az angolul maradt szöveget ismerte fel. Itt a célnyelv kötőszavainak kell a leggyakoribbnak lennie.
const NYELV_SZAVAK = {
  hu: /(?<![\p{L}])(?:és|hogy|nem|egy|vagy|szerint|amikor|csak|ha|az)(?![\p{L}])/giu,
  es: /(?<![\p{L}])(?:que|los|las|para|con|una|del|por|el|es)(?![\p{L}])/giu,
  en: /(?<![\p{L}])(?:the|and|with|that|for|your|from|this|you|of)(?![\p{L}])/giu
};
/** Más nyelven van a törzs, mint amire kértük? → a felismert nyelv kódja, különben ''. */
export function masNyelven(md, lang) {
  if (!NYELV_SZAVAK[lang]) return '';
  const proza = stripNonProse(md).replace(/^---[\s\S]*?\n---/, ' ').replace(/^>\s*💬.*$/gm, ' ');
  if (proza.split(/\s+/).filter(Boolean).length < MIN_WORDS) return '';
  const db = Object.fromEntries(Object.entries(NYELV_SZAVAK).map(([k, r]) => [k, (proza.match(r) || []).length]));
  const [elso, n] = Object.entries(db).sort((a, b) => b[1] - a[1])[0];
  return elso !== lang && n >= 8 && n > db[lang] * 2 ? elso : '';
}

/** A fordítás elbukásának okai. A napló ÉS az újrapróba-döntés ezt használja. */
export const FAIL = {
  NO_FRONTMATTER: 'a forrásnak nincs frontmatter-e',
  NO_RESPONSE: 'a modell nem adott szöveget',
  TOO_SHORT: 'gyanúsan rövid törzs',
  TRUNCATED: 'csonkult fordítás (kifutott a keretből)',
  ENGLISH_BODY: 'a törzs angolul maradt',
  ENGLISH_TITLE: 'a cím angolul maradt',
  WRONG_LANGUAGE: 'a törzs nem a kért nyelven készült',
  PROMPT_LEAK: 'a válasz a promptot vagy a modell gondolkodását tartalmazza',
  OWN_GUIDE: 'a fordítás „a mi útmutatónkat” említi, az angol eredeti nem',
  ENGLISH_ASK: 'a lefordított példakérés angol választ kér az olvasó nyelve helyett',
  NAME_IN_TITLE: 'a címből eltűnt (köznévként lefordítva) a termék neve',
  UI_LABEL: 'a gomb- és menünevek eredeti (angol) alakja eltűnt a fordításból',
  WRONG_FOLD: 'fordított arány: „háromszorosára csökkent” (növekedést mond), helyesen harmadára',
  FOR_EVERYONE: 'a „generally available” kifejezésből „mindenki számára elérhető” lett, pedig csomaghoz vagy szervezethez kötött',
  ENGLISH_POSSESSIVE: 'angol birtokos rag (’s) maradt egy cégnéven a fordításban',
  WORD_PAIR: 'ismert félrefordítás (core/fordito-szoparok.js)',
  DOUBLE_POSTPOSITION: 'kétszer álló magyar névutó („kérésen keresztülük”)',
  HELP_TITLE: 'a megnevezett súgócikk eredeti címe eltűnt a fordításból',
  FOREIGN_SCRIPT: 'kínai/japán/koreai írásjel szivárgott a fordításba',
  MISSING_PARAGRAPH: 'a fordításból kimaradt egy bekezdés vagy listaelem',
  // 🛡️ 2026-11-24 (csalás-figyelő 7. rész): a csalás-hír példaüzenete széttört, megváltozott benne egy
  // kitalált domain/telefonszám, vagy angolul maradt (core/csalas-sablon.js forditasEgyezik)
  SCAM_BLOCK: 'a csalás-példaüzenet széttört, megváltozott benne egy cím/szám, vagy angolul maradt'
};

// ===================================================================
// IDEGEN ÍRÁS-BESZIVÁRGÁS (2026-11-07, user: „az 53 régi csonka szöveg újraírása — csináljuk!”)
// ===================================================================
// A csonka-javítás közben derült ki: 1658 élő fordításból 42-ben kínai/japán
// írásjel ült egy spanyol/magyar mondat KÖZEPÉN — az angol eredetiben egyikben
// sem volt ilyen. Élő példák: „es un帮手 perfectamente capaz”, „használd a saját
// 判断od”, „Akkor cしんáltad jól”. A modell (többnyelvű) egy-egy szót a „saját”
// nyelvén gondolt el, és úgy hagyta. Egyik meglévő kapu sem kérdezte, milyen
// ÍRÁSRENDSZERBŐL áll a szöveg.
// A mérce: a fordításban olyan CJK-írásjel, ami az eredetiben NINCS. Ha az angol
// cikk maga tartalmaz japánt (pl. nyelvtanulós prompt), azok az írásjelek
// megengedettek. Kalibrálva az összes élő páron: 42 találat, mind valódi.
const CJK_RE = /[぀-ヿ㐀-鿿가-힯豈-﫿]/g;

/**
 * A fordításba beszivárgott, az eredetiben nem szereplő CJK-írásjelek.
 * @returns {string[]} egyedi írásjelek; üres tömb = rendben
 */
export function idegenIrasBeszivargas(eredeti, forditas) {
  const forras = new Set(String(eredeti || '').match(CJK_RE) || []);
  return [...new Set((String(forditas || '').match(CJK_RE) || []).filter(c => !forras.has(c)))];
}

// HOZZÁTOLDOTT SAJÁT ÚTMUTATÓ (2026-12-28, user: „ezek a hibák ne forduljanek elő”): az angol „A separate guide …"
// (a Picsarté volt) magyarul „Egy külön útmutatónk…" lett — nem létező saját anyagot ígért. Mérve 1530 élő
// fordításon: 0 téves találat.
const SAJAT_UTMUTATO = /(?<!\p{L})(?:útmutatónk|cikkünk|leírásunk|oktatóanyagunk)\p{L}*|(?<!\p{L})nuestr[ao]s? (?:propi[ao]s? )?(?:guías?|artículos?|tutorial(?:es)?)(?!\p{L})/iu;
export function hozzatoldottSajat(eredeti, forditas) {
  if (/\b(?:our|ours|we|us|AI World)\b/i.test(String(eredeti || ''))) return '';
  return (String(forditas || '').match(SAJAT_UTMUTATO) || [''])[0];
}

// TERMÉKNÉV A CÍMBEN (2026-12-31, forrás-összevetés): „Shopping Through Instinct” → „Vásárlás ösztönösen”, „Comprar por instinto” —
// az Instinct egy asszisztens neve. Csak arra a névre ítél, amelyről az ANGOL cikk maga mondja ki, hogy termék („Instinct, a personal
// AI assistant”); a név ragozható (Alexa → Alexát), ezért az utolsó betű eltérhet.
// Többszavas névre (Guided Learning, Google Search) nem ítél: annak egyik szava lehet jogosan lefordítva.
const TERMEK_MEGHATAROZAS = /(?<![\p{L}]|\p{Lu}[\p{L}\p{N}]* )([A-Z][A-Za-z0-9]{3,})(?:\*\*)?(?:,| is) an? (?:[\p{L}\p{N}'’-]+ ){0,4}(?:assistant|app|tool|service|model|platform|chatbot|company|program|website)(?![\p{L}])/gu;
export function cimbolEltuntNev(enCim, enTorzs, cim) {
  for (const [, nev] of String(enTorzs || '').matchAll(TERMEK_MEGHATAROZAS)) {
    if (/^(?:What|Which|Where|When|This|That|There|Here)$/.test(nev)) continue; // „What is a large language model?” — kérdőszó, nem termék (2027-01-02)
    if (!new RegExp('\\b' + nev + '\\b').test(String(enCim || ''))) continue;
    if (!String(cim || '').toLowerCase().includes(nev.slice(0, -1).toLowerCase())) return nev;
  }
  return '';
}

// GOMB- ÉS MENÜNEVEK (2026-12-31): a Picsart „Add dish” gombja csak „Fogás hozzáadása” néven állt a magyar lapon — ilyen feliratú gomb
// nem biztos, hogy van, az olvasó hiába keresi. Szabály: az eredeti név félkövéren marad, mögötte zárójelben a jelentése.
const GOMB = /\b(?:tap|click|choose|select|open|tick|press)\s+(?:the\s+|on\s+)?\*\*([A-Z][^*\n]{1,40})\*\*/gi;
const GOMB_IDEZET = /\b(?:tap|click|choose|select|press)\s+(?:the\s+|on\s+)?["“]([A-Z][^"”\n]{1,40}?)[.,]?["”]/g;
const GOMB_NEVEVEL = /["“]([A-Z][^"”\n]{1,40}?)[.,]?["”] (?:option|button|menu|setting|toggle|switch|tab)\b/g;   // a "Manage service" option
/** Többszavas, saját nevű gombok (12-31, 5. adag): „Share screen”, „Sign up with Claude” — ezekből egy sem veszhet el; a „Send”, „Google app” leírás. */
export const tobbszavasGombok = eredeti => [...new Set([GOMB, GOMB_IDEZET, GOMB_NEVEVEL].flatMap(r => [...String(eredeti || '').matchAll(r)].map(m => m[1].replace(/[.,:]$/, ''))))].filter(n => /^[\p{L}'’&]+(?: [\p{L}'’&]+)+$/u.test(n) && !/\b(?:app|icon|button|menu|tab)$/i.test(n));
/** FELSOROLT FUNKCIÓNEVEK (12-31, 7. adag): „**Dress Your Elf**”, „**Toy Workshop**”, „**Story Creator**” → csak „Öltöztesd fel a manódat”…,
 *  az olvasó az angol oldalon nem ismeri fel. Olyan felsorolás kezdő nevei, ahol MINDEN pont Nagy Kezdőbetűs név. */
const FUNKCIO_NEV = /^[A-Z][\w'’&-]*(?: [A-Z\d][\w'’&.-]*)+$/;
export const funkcioNevek = eredeti => String(eredeti || '').split(/\n\s*\n/).flatMap(b => { const c = [...b.matchAll(/^\s*[-*] \*\*([^*\n]+?)[:.]?\*\*/gm)].map(m => m[1]); return c.length >= 3 && c.every(x => FUNKCIO_NEV.test(x)) ? c : []; });
/** Megszámolt bővítmények és módok nevei (8. adag): „Google lists three plugins at launch:”, „Microsoft separates two modes:” → a lista kezdő nevei. */
const SZAMOLT_LISTA = /\b(?:two|three|four|five|six) (?:\w+ )?(?:plugins|modes)\b[^\n]*:\s*\n\s*\n((?:\s*[-*] [^\n]+\n?)+)/gi;
export const modNevek = eredeti => [...String(eredeti || '').matchAll(SZAMOLT_LISTA)].flatMap(b => [...b[1].matchAll(/^\s*[-*] \*\*([^*\n]+?)[:.]?\*\*/gm)].map(m => m[1]));
/** Félkövér nélküli menüút (9. adag): „Select Extensions and skills, then Manage skills” → mindkét név kell. */
const MENU_UT = /\b(?:select|choose|tap|click|open) ([A-Z][\w ]{2,30}?), then ([A-Z][\w ]{2,30}?)(?=[.,\n])/gi;
export const menuUtak = eredeti => [...String(eredeti || '').matchAll(MENU_UT)].flatMap(m => [m[1], m[2]]).filter(n => /^[A-Z]\S* \S/.test(n));   // az egyszavas (More, Settings) a helyi nyelvű felületen le van fordítva
/** Szabványok neve: az olvasó ezzel a névvel találja meg a jelzést a képen vagy az eszközben. */
const SZABVANYNEVEK = ['Content Credentials'];
/** Az angol lépésekben megnevezett, a fordításból hiányzó gombok: bármelyik többszavas, vagy ha legalább 3 gomb van, és a fele elveszett. */
export function elveszettGombok(eredeti, forditas) {
  const nevek = [...new Set([...String(eredeti || '').matchAll(GOMB)].map(m => m[1].replace(/[.,:]$/, '')))];
  const hiany = nevek.filter(n => !String(forditas || '').includes(n));
  const tobb = tobbszavasGombok(eredeti).filter(n => !String(forditas || '').toLowerCase().includes(n.toLowerCase()));
  const funkcio = funkcioNevek(eredeti).filter(n => !String(forditas || '').toLowerCase().includes(n.toLowerCase()));   // egy-egy lehet leírás, három már a lista
  const mod = modNevek(eredeti), modHiany = mod.filter(n => !String(forditas || '').toLowerCase().includes(n.toLowerCase()));
  if (mod.length >= 2 && modHiany.length * 2 > mod.length) tobb.push(...modHiany);
  for (const n of [...menuUtak(eredeti), ...SZABVANYNEVEK.filter(x => String(eredeti || '').includes(x))]) if (!String(forditas || '').toLowerCase().includes(n.toLowerCase())) tobb.push(n);
  return [...new Set([...tobb, ...(funkcio.length >= 3 ? funkcio : []), ...(nevek.length >= 3 && hiany.length * 2 >= nevek.length ? hiany : [])])];
}

// SZÓHASZNÁLATI TÉVEDÉSEK (2026-12-31, forrás-összevetés 2. adag), mindhárom élő lapon állt:
//   „cut … by nearly 3 times” → „közel háromszorosára csökkentette”, „redujo casi 3 veces” (helyesen: harmadára, a un tercio);
//   „generally available” (csomaghoz kötött) → „mindenki számára elérhető”, „disponible para todos”;
//   „Anthropic's Claude Opus” → spanyolul is „Anthropic's Claude Opus”.
const SZORZO = '(?:két|három|négy|öt|hat|hét|nyolc|kilenc|tíz|\\d+[- ]?)(?:szeresére|szorosára|szörösére)';
const FORDITOTT_ARANY = new RegExp(`${SZORZO}\\s+(?:csökken|mérsékel)|(?:csökken|mérsékel)\\p{L}*\\s+(?:\\p{L}+\\s+){0,2}${SZORZO}|(?:redu[jc]|dismin)\\p{L}*\\s+(?:casi\\s+|unas\\s+)?(?:dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|\\d+)\\s+veces`, 'iu');
export const forditottArany = forditas => (String(forditas || '').match(FORDITOTT_ARANY) || [''])[0];
const MINDENKINEK = /(?:mindenki|bárki) számára (?:már |is )?elérhető|disponibles? para (?:todos(?! (?:los|sus|nuestros))|todo el mundo|cualquiera)/iu;
export function mindenkinekTulzas(eredeti, forditas) {
  if (!/generally available|general availability/i.test(String(eredeti || '')) || /(?:for|to) (?:everyone|everybody|all|anyone)\b/i.test(String(eredeti))) return '';
  return (String(forditas || '').match(MINDENKINEK) || [''])[0];
}
const ANGOL_BIRTOKOS = /(?<![\p{L}])(?:Anthropic|OpenAI|Google|DeepMind|Microsoft|GitHub|Meta|Apple|Amazon|Picsart|Nvidia|NVIDIA|Adobe|Mistral|Perplexity|ElevenLabs|Zapier|Claude|ChatGPT|Gemini|Copilot|Alexa|Kimi|Grok)['’]s(?![\p{L}])/u;
/** Idézetben és félkövér gombnévben (eredeti cím, „What's New”) jogos. */
export const angolBirtokos = forditas => (String(forditas || '').replace(/["„“«][^"”»\n]*["”»]|\*\*[^*\n]*\*\*|`[^`\n]*`/g, ' ').match(ANGOL_BIRTOKOS) || [''])[0];

// ANGOLT KÉRŐ PÉLDAKÉRÉS (2026-12-31, átnézés): „Rewrite … in plain English” magyarul „Írd át … közérthető angol
// nyelvre” lett — a magyar olvasó a bemásolt kérésre ANGOL választ kapna. A „plain English” itt azt jelenti: közérthetően.
const SIMA_ANGOL = /\b(?:plain|simple|clear|everyday) English\b/i;
const ANGOL_KERES = /(?:közérthető|egyszerű|érthető|világos|hétköznapi) angol|inglés (?:sencillo|claro|simple|corriente|llano)/iu;
export function angolValasztKer(eredeti, forditas) {
  if (!SIMA_ANGOL.test(String(eredeti || ''))) return '';
  for (const sor of String(forditas || '').split('\n')) {
    if (/💬|A rendszerünk|Nuestro sistema/.test(sor) && ANGOL_KERES.test(sor)) return sor.match(ANGOL_KERES)[0];
  }
  return '';
}

// ===================================================================
// PROMPT-SZIVÁRGÁS (2026-08-14)
// ===================================================================
//
// Élesben megtörtént: a modell a SAJÁT UTASÍTÁSÁT és a hangos gondolkodását
// mentette el cikk-tartalomként. 2026-06-24 óta EZ volt kint a magyar oldalon
// (ARTICLE_GUIDE_ai-summarise-long):
//    cím  : "Summarize Any Long Document or Article with AI → Hungarian native headline"
//    törzs: "<the full translated body in Markdown>
//            And I need to add the »Röviden:« blockquote after the # title.
//            Let me also double check the brand name rule…"
//
// MIÉRT NEM FOGTA MEG EGYIK MEGLÉVŐ KAPU SEM:
//   • nyelv-őr    : a törzs TÖBBSÉGE valódi magyar volt → alacsony angol sűrűség
//   • cím-őr      : a hozzátoldott "→ Hungarian native headline" HÍGÍTOTTA az
//                   átfedést 6/9 = 0,67-re, a 0,85-ös küszöb ALÁ
//   • csonkulás-őr: a szöveg HOSSZABB lett, nem rövidebb
// Vagyis mindhárom mérce a "túl kevés fordítás" irányra volt élezve; ez a hiba
// a MÁSIK irányból jött: TÖBB szöveg, mint kellett volna.
//
// ⚠️ A MINTÁK SZÁNDÉKOSAN SZŰKEK. A honlapunk AI-ról szól, tehát a "prompt",
// "model", "AI" szavak sűrűn és JOGOSAN szerepelnek a cikkekben — általános
// szóra ütni katasztrófa lenne. Csak olyasmit keresünk, ami a SAJÁT
// rendszer-promptunkból vagy a modell belső monológjából származhat.
//
// KALIBRÁCIÓ: az ÖSSZES élő fordításon lefuttatva (1400 pár) pontosan EGY
// találat volt — a valódi hibás. Nulla hamis pozitív.
// ===================================================================

const LEAK_PATTERNS = [
  /<the (?:full )?translated body in Markdown>/i,           // a saját helykitöltőnk
  /<the full translated [a-z]+>/i,                          // rokon alakjai
  /→\s*(?:Hungarian|Spanish|German|French|English)\s+native\s+headline/i,
  /^\s*(?:TITLE|SUBTITLE|BODY):\s*$/m,                      // a kimeneti formátum címkéi
  /\b(?:Let me (?:also|now|first|check|double)|I need to add|I should (?:also|check))\b/,
  /\bEXACTLY this format\b/i,
  // 2026-12-30, élő eset (PowerPoint-útmutató, magyar): az alcím „Másolásgátló-barát tipp: a fenti alcím csak a
  // szerkesztőségnek szól, a tényleges oldalon ne jelenjen meg.” volt, a „Röviden” doboz „…csak a fenti
  // TITLE/SUBTITLE mezőkben”. Csak a saját munkánkra utaló, teljes fordulatok — a „mi ne jelenjen meg” jogos szöveg.
  /másolásgátló-barát/i,
  /\bTITLE\s*\/\s*SUBTITLE\b/,
  /(?:cím|szöveg|megjegyzés|mondat) csak a szerkesztőségnek szól/i,
  /(?:az? (?:tényleges |kész )?oldalon|a cikkben) ne (?:jelenjen meg|használd)/i,
  /(?:subtítulo|título|texto|nota) (?:es )?solo para la redacción/i,
  /no debe aparecer en la página/i
];

/**
 * A prompt vagy a modell gondolkodása szivárgott-e a válaszba?
 * @param {string} text a fordító által adott szöveg (cím vagy törzs)
 * @returns {boolean} true → NE mentsük el
 */
export function looksLikePromptLeak(text) {
  const s = String(text || '');
  if (!s) return false;
  return LEAK_PATTERNS.some(re => re.test(s));
}

// KIMARADT BEKEZDÉS (2027-01-02): a spanyol számlareklamációs cikk 4. lépéséből hiányzott a „ha nem tudod, mit kérj” bekezdés — a hossz-kapu
// (35%) ekkorát nem lát. Szakaszonként (## cím) számolja a nem üres sorokat; eltérő szakaszszámra nem ítél. 1066 élő fordításon: 1 valódi
// hiba + 1 szándékosan átdolgozott magyar cikk.
const szakaszSorok = md => String(md || '').replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').split(/\n(?=## )/).map(s => s.split('\n').filter(l => l.trim() && !/^#/.test(l)).length);
export function kimaradtBekezdes(eredeti, forditas) {
  const e = szakaszSorok(eredeti), f = szakaszSorok(forditas);
  return e.length !== f.length ? 0 : e.reduce((a, n, i) => a + Math.max(0, n - f[i]), 0);
}

/** Érdemes-e AZONNAL, ugyanabban a futásban újrapróbálni? */
export function shouldRetryTranslation(reason) {
  return !!reason && reason !== FAIL.NO_FRONTMATTER;
}

// VÁRAKOZÁS AZ ÚJRAPRÓBA ELŐTT (2026-08-14) — mérésre javítva.
//
// A 08-13-án bevezetett újrapróba AZONNAL futott. Az első éles próbája
// (08-14 01:42, egy spanyol pár) MEGBUKOTT: mindkét kísérlet elhasalt. Néhány
// órával később ugyanaz a fordítás elsőre sikerült, mindössze 1033 kimeneti
// tokennel — tehát NEM a keret volt szűk, hanem a szolgáltatónak volt egy
// rossz pillanata, ami két másodpercekre lévő hívást is átfogott.
//
// ⚠️ ŐSZINTÉN: nem tudom, meddig tartott a kiesés, tehát azt sem tudom
// bizonyítani, hogy 25 másodperc elég lett volna. Azt viszont tudom, hogy egy
// szünet SEMMIVEL nem rosszabb a nullánál, és az ára elhanyagolható (4 sávból
// egy áll, napi 1-2 bukásnál). A biztos háló továbbra is a sor: a bukott pár
// a következő futásban ELSŐKÉNT megy.
export const RETRY_WAIT_MS = 25000;

/** Az újrapróba kerete: 1,5× ráhagyás, kemény plafonnal. */
export const RETRY_TOKEN_CAP = 24000;
export function retryTokenFrame(base) {
  const n = Number(base);
  if (!Number.isFinite(n) || n <= 0) return RETRY_TOKEN_CAP;
  return Math.min(Math.round(n * 1.5), RETRY_TOKEN_CAP);
}

export default {
  titleLooksUntranslated, UNTRANSLATED_TITLE_THRESHOLD,
  bodyLooksUntranslated, masNyelven, stripNonProse, UNTRANSLATED_BODY_THRESHOLD,
  FAIL, shouldRetryTranslation, retryTokenFrame, RETRY_TOKEN_CAP, RETRY_WAIT_MS, looksLikePromptLeak
};
