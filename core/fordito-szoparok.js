// ===================================================================
// FÉLREFORDÍTOTT SZÓPÁROK (2026-12-31, user: „ami hiba van, mindenre legyen szabály”)
//
// Élő fordításban talált félrefordítások: ha az angolban ott a kifejezés, a fordításban a megadott rossz alak TILOS.
// A fordító a mentés előtt ellenőrzi (agents/translator/agent.js), a szabályt a promptjában is megkapja (szoparokPrompt).
// ÚJ HIBA: egy új sor ide (angol minta, nyelv, rossz alak, helyes alak, a valódi hibás mondat) — a teszt magától fut rá.
// ===================================================================
export const SZOPAROK = Object.freeze([
  { en: /\beveryday (?:\w+ )?(?:creators?|users?|people|makers?)\b/i, nev: 'everyday creators', l: 'es', rossz: /quienes (?:crean|usan|hacen|utilizan)[^.\n]{0,20} a diario/i, jo: 'los creadores de a pie', pelda: 'Para quienes crean contenido a diario, una foto puede encargarse' },
  { en: /\bbuilt-in integration\b/i, nev: 'built-in integration', l: 'es', rossz: /integraci[oó]n integrada/i, jo: 'integración ya incorporada', pelda: 'Un conector es una integración integrada' },
  { en: /^(?=[\s\S]*\baccents?\b)(?![\s\S]*\bdialects?\b)/i, nev: 'accent', l: 'hu', csakCim: true, rossz: /tájszólás/i, jo: 'akcentus', pelda: 'ezt jelentik a tájszólások a videóidban' },
  { en: /\brepositor(?:y|ies)\b/i, nev: 'repository', l: 'hu', rossz: /különleges tárhely|tárhely(?:et|re|ben)? klónoz/i, jo: 'repository (kódtár)', pelda: 'Nincs szükséged különleges tárhelyre vagy példafájlokra.' },
  { en: /\bhouse sitter\b/i, nev: 'house sitter', l: 'hu', rossz: /házfelügyelő/i, jo: 'aki vigyáz a lakásodra', pelda: 'mintha egy házfelügyelőnek kulcsot adnál' },
  { en: /\bmost (?:capable|advanced|powerful) (?:\w+ )?models? yet\b/i, nev: 'most capable models yet', l: 'hu', rossz: /leg\p{L}+ (?:\p{L}+ )?modell\p{L}* közé tartozik/iu, jo: 'az eddigi legjobb képességű modelljei', pelda: 'ez a páros az eddigi legfejlettebb modelljei közé tartozik videók' },
  { en: /\bdrafting stage\b/i, nev: 'drafting stage', l: 'hu', rossz: /tervezési szakasz/i, jo: 'a vázlatok készítése', pelda: 'elsősorban a tervezési szakaszhoz való' },
  { en: /\bcontact system\b|\bCRM\b/, nev: 'contact system', l: 'hu', rossz: /kapcsolattartó rendszer/i, jo: 'ügyfélnyilvántartás', pelda: 'kerül be a kapcsolattartó rendszeredbe' },
  { en: /\bthe shots\b/i, nev: 'the shots (video)', l: 'hu', rossz: /a témát, a beállításokat/i, jo: 'a felvételeket', pelda: 'A témát, a beállításokat és azt, hogy mit kell kihagyni' },
  { en: /\bimage prompts?\b/i, nev: 'image prompt', l: 'hu', rossz: /képes utasítás/i, jo: 'a képekhez írt utasítás', pelda: 'hosszabbak a képes utasításoknál' },
  { en: /\brequested clips?\b/i, nev: 'requested clip', l: 'hu', rossz: /igényelt klip/i, jo: 'a kért klip', pelda: 'az igényelt klipek átlagos hossza' },
  { en: /\bending in\b/i, nev: 'a file ending in .md', l: 'hu', rossz: /fájlra végződ/i, jo: '.md végű fájl', pelda: 'található `.md` fájlra végződjön' },
  { en: /\breview the result before you trust\b/i, nev: 'review the result before you trust it', l: 'hu', rossz: /bízd rá csak azután/i, jo: 'ellenőrizd az eredményt, mielőtt megbíznál benne', pelda: 'és bízd rá csak azután, hogy ellenőrizted' },
  { en: /\bcoworker agents?\b/i, nev: 'coworker agents', l: 'hu', rossz: /munkatársaid számára (?:készült|szánt) ügynök/i, jo: 'munkatársként dolgozó ügynökök', pelda: 'Ezek kifejezetten a munkatársaid számára készült ügynökök' },
  { en: /\bcoworker agents?\b/i, nev: 'coworker agents', l: 'es', rossz: /agentes (?:específicos )?para compañeros/i, jo: 'agentes que actúan como un compañero de trabajo más', pelda: 'Son agentes específicos para compañeros de trabajo' },
  { en: /\bexpressive avatars?\b/i, nev: 'expressive avatars', l: 'hu', rossz: /digitális másolat/i, jo: 'kifejező avatárok', pelda: 'a kifejezőbb digitális másolatok természetesebb módot' },
  { en: /\btiming of (?:a|the) voiceover\b/i, nev: 'timing of a voiceover', l: 'es', rossz: /duración de (?:una|la) voz/i, jo: 'el momento en que entra la voz en off', pelda: 'ajustar la duración de una voz en off' },
  { en: /\bjoin(?:ing|s|ed)? (?:OpenAI|Google|Anthropic|Microsoft)\b/, nev: 'joining (a company) for a launch', l: 'hu', rossz: /csatlakozik az? (?:OpenAI|Google|Anthropic|Microsoft)-?ho?[zö]/i, jo: 'részt vesz … bevezetésében', pelda: 'csatlakozik az OpenAI-hoz a ChatGPT for Marketing bevezetésekor' },
  { en: /\bjoin(?:ing|s|ed)? (?:OpenAI|Google|Anthropic|Microsoft)\b/, nev: 'joining (a company) for a launch', l: 'es', rossz: /(?:uniendo|une) a (?:OpenAI|Google|Anthropic|Microsoft)/, jo: 'participa en el lanzamiento de …', pelda: 'Dropbox dice que se está uniendo a OpenAI' },
  { en: /\bfollow-up emails?\b/i, nev: 'follow-up email', l: 'hu', rossz: /utókövető e-mail/i, jo: 'a megbeszélés utáni e-mail', pelda: 'vázlatos jegyzetek átalakítása egy utókövető e-mailé' },
  { en: /\bphotos in the moment\b/i, nev: 'photos in the moment', l: 'hu', rossz: /pillanatnyi fotó/i, jo: 'az adott pillanatban készült fotók', pelda: 'funkcióval pillanatnyi fotókat oszthatsz meg' },
  { en: /\bearlier this year\b/i, nev: 'earlier this year', l: 'hu', rossz: /az év elején/i, jo: 'idén korábban', pelda: 'miután az év elején Androidon is megjelent' },
  { en: /\bearlier this year\b/i, nev: 'earlier this year', l: 'es', rossz: /a principios de (?:este )?año/i, jo: 'hace unos meses', pelda: 'después de debutar en Android a principios de este año' },
  { en: /\bpitch\b/i, nev: 'pitch (a type of video or talk)', l: 'hu', rossz: /bemutatkozó (?:anyag|videó|előadás)/i, jo: 'termék- vagy ötletbemutató (pitch)', pelda: 'összefoglaló, bemutatkozó anyag vagy lépésről lépésre' },
  { en: /\bturn-taking\b/i, nev: 'turn-taking', l: 'es', rossz: /respetar los turnos/i, jo: 'los turnos al hablar', pelda: 'Por qué es importante respetar los turnos' },
  { en: /\b(?:will not|won['’]t|not) drain/i, nev: 'a dishwasher that will not drain', l: 'hu', rossz: /nem ürítő/i, jo: 'amely nem engedi le a vizet', pelda: 'Mutass neki egy nem ürítő mosogatógépet' },
  { en: /\bstay in control\b/i, nev: 'you stay in control', l: 'hu', rossz: /maradsz irányításban/i, jo: 'te irányítasz', pelda: 'Te maradsz irányításban.' },
  { en: /\bcreator platforms?\b/i, nev: 'creator platforms', l: 'hu', rossz: /alkotói oldal/i, jo: 'alkotói platformok', pelda: 'Videós és alkotói oldalaknak, amelyek' },
  { en: /\bon camera\b/i, nev: 'on camera', l: 'hu', rossz: /\p{L}+ni a kamerában/iu, jo: 'a kamera előtt', pelda: 'szeretnének minden nyelven megszólalni a kamerában' },
  { en: /\bshort[- ]dramas?\b/i, nev: 'short drama', l: 'es', rossz: /series cortas/i, jo: 'dramas cortos', pelda: 'Equipos de medios y de series cortas' },
  { en: /\bmid-century\b/i, nev: 'mid-century (design style)', l: 'hu', rossz: /századközepi/i, jo: 'az 1950-es évek letisztult stílusa (mid-century)', pelda: 'stílus és a századközepi minimalizmus' },
  { en: /\bApp\b/, nev: '… App (in a title)', l: 'hu', csakCim: true, rossz: /új Google Finance iOS/, jo: 'a Google Finance új alkalmazása', pelda: 'Mit kínál az új Google Finance iOS-en, és kinek lehet hasznos?' },
  { en: /\bpersonal context\b/i, nev: 'personal context (the user\'s own data)', l: 'hu', rossz: /személyes környezet/i, jo: 'a személyes adataid (üzenetek, e-mailek, fotók)', pelda: 'a Siri AI a személyes környezetedet is figyelembe tudja venni' },
  { en: /\bholiday (?:clips|videos)\b/i, nev: 'holiday clips (December holidays, US English)', l: 'hu', rossz: /nyaral/i, jo: 'ünnepi videók', pelda: 'az iskolai fellépések és a nyaralási felvételek' },
  { en: /\bholiday (?:clips|videos)\b/i, nev: 'holiday clips (December holidays, US English)', l: 'es', rossz: /de vacaciones/i, jo: 'videos de las fiestas', pelda: 'las actuaciones escolares y los clips de vacaciones' },
  { en: /\breference files?\b/i, nev: 'reference file', l: 'hu', rossz: /referenciális f[áa]jl/i, jo: 'referenciafájl', pelda: 'Adj hozzá referenciális fájlokat' },
  { en: /\bAlibaba Cloud's Qwen team\b/, nev: "Alibaba Cloud's Qwen team", l: 'hu', rossz: /Qwen csapatához tartozó/i, jo: 'az Alibaba Cloud Qwen csapata', pelda: 'A Qwen csapatához tartozó Alibaba Cloud HappyWAN modellje' },
  { en: /\bmedian\b/i, nev: 'typical query (the median, not the average)', l: 'hu', rossz: /(?<!\p{L})átlagos,?(?: \S+){0,6} (?:\S+-)?(?:le)?kérdés/iu, jo: 'egy tipikus kérdés', pelda: 'egy átlagos ChatGPT-kérdés nagyon kevés vizet igényel' },
  { en: /\bsmall share of long, demanding\b/i, nev: 'a small share of long, demanding tasks', l: 'hu', rossz: /feladatok egy kis része/i, jo: 'az a néhány hosszú, összetett feladat', pelda: 'a hosszú és összetett feladatok egy kis része sokkal több energiát használ' },
  { en: /\bsmall share of long, demanding\b/i, nev: 'a small share of long, demanding tasks', l: 'es', rossz: /pequeña parte de las tareas/i, jo: 'unas pocas tareas largas y exigentes', pelda: 'una pequeña parte de las tareas largas y exigentes' },
  { en: /\bhuman rights defenders?\b/i, nev: 'human rights defender', l: 'hu', rossz: /emberi jogi jogvéd/i, jo: 'emberijog-védő (később: jogvédő)', pelda: 'Kik az emberi jogi jogvédők?' },
  { en: /\bopted-in\b/i, nev: 'opted-in accounts', l: 'hu', rossz: /bejelentkezett fiók/i, jo: 'a szolgáltatást bekapcsoló fiókok', pelda: 'A bejelentkezett fiókok számára továbbra is' },
  { en: /\bGemini for business\b/i, nev: 'Gemini for business (product name, keep it)', l: 'es', rossz: /Gemini para empresas/i, jo: 'Gemini for business', pelda: 'Gemini para empresas llega a los planes Business' },
  { en: /\b(?:Premium|Standard) seats?\b/i, nev: 'a Premium / Standard seat', l: 'hu', rossz: /(?:Premium|Standard) hely/, jo: 'Premium / Standard felhasználói hely', pelda: 'A ChatGPT Business Premium helyével mindenhol' },
  { en: /\bfor each type\b/i, nev: 'up to 30 seconds for each type', l: 'es', rossz: /segundos cada uno/i, jo: '30 segundos en total de cada tipo', pelda: 'clips de vídeo y audio de hasta 30 segundos cada uno' },
  { en: /\bfor each type\b/i, nev: 'up to 30 seconds for each type', l: 'hu', rossz: /egyenként összesen/i, jo: 'típusonként összesen', pelda: 'valamint egyenként összesen legfeljebb 30 másodpercnyi' },
  { en: /\bplaces? each action\b/i, nev: 'place each action (in a video)', l: 'hu', rossz: /az egyes művelet/i, jo: 'az egyes mozzanatok', pelda: 'megadhatod, mikor történjen az egyes művelet' },
  { en: /\belectricians and mechanics\b/i, nev: 'electricians and mechanics', l: 'hu', rossz: /villanyszerelők és a szerelők/i, jo: 'villanyszerelők és autószerelők', pelda: 'például a villanyszerelők és a szerelők munkája' },
  { en: /\blocal work and personal interests\b/i, nev: "people's local work and personal interests", l: 'es', rossz: /intereses personales de cada lugar/i, jo: 'el trabajo local y los intereses personales de la gente', pelda: 'con el trabajo y los intereses personales de cada lugar' },
  { en: /\b(?:shop, )?job,? or product photos\b/i, nev: 'job photos (photos of your work)', l: 'hu', rossz: /állás-|állásfotó/i, jo: 'a munkádról készült fotók', pelda: 'üzleti, állás- vagy termékfotókból' },
  { en: /\bcatches the eye\b/i, nev: 'catches the eye', l: 'hu', rossz: /megakad(?:nak)? a szemet/i, jo: 'amelyen megakad a szem', pelda: 'ismétlődő videoklipet készíthetsz, amely megakad a szemet' },
  { en: /\byour default\b/i, nev: 'making one your default', l: 'hu', rossz: /beállítása alapértelmezetté tétele/i, jo: 'Hogyan teheted alapértelmezetté?', pelda: '## Egyik beállítása alapértelmezetté tétele' },
  { en: /\bSheets canvas\b/i, nev: 'canvases (in Sheets)', l: 'hu', rossz: /vászn/i, jo: 'canvasok', pelda: 'A vásznak létrehozására és szerkesztésére' },
  { en: /\bmini-?\s?apps?\b/i, nev: 'mini-apps', l: 'es', rossz: /miniprograma/i, jo: 'miniaplicaciones', pelda: 'puede crear miniprogramas interactivos' },
  { en: /\bsit together\b/i, nev: "who should or shouldn't sit together", l: 'es', rossz: /deber[ií]a sentarse junto(?!s)/i, jo: 'quiénes deberían o no deberían sentarse juntos', pelda: 'quién debería o no debería sentarse junto' },
  { en: /\bthree[- ]to[- ]two\b/i, nev: 'roughly three to two', l: 'hu', rossz: /háromszor/i, jo: 'nagyjából másfélszer annyi (3:2)', pelda: 'az emberek nagyjából háromszor annyit kérdeznek' },
  { en: /\bSecret Santa\b/i, nev: 'Secret Santa', l: 'hu', rossz: /Mikulás-ajándékoz/i, jo: 'húzásos ajándékozás (titkos Mikulás)', pelda: 'mint a Mikulás-ajándékozás' },
  { en: /["“*]Capturing\b/, nev: '"Capturing" badge', l: 'hu', rossz: /„Rögzítés folyamatban”/i, jo: '„Capturing” (rögzítés) jelzés', pelda: 'egyértelműbb „Rögzítés folyamatban” jelzést' },
  { en: /["“*]Capturing\b/, nev: '"Capturing" badge', l: 'es', rossz: /«Capturando»/i, jo: '«Capturing» (capturando)', pelda: 'una etiqueta «Capturando» más clara' },
  { en: /\bpricing data\b/i, nev: 'pricing data', l: 'hu', rossz: /(?<!\p{L})áradat/iu, jo: 'árinformációk', pelda: 'a termék- és áradatok alapján' },
  { en: /\bworkflow\b/i, nev: 'run the workflow, then print the posters', l: 'hu', rossz: /nyomtasd ki a munkafolyamat/i, jo: 'futtasd le a munkafolyamatot, és nyomtasd ki a posztereket', pelda: 'futtasd le és nyomtasd ki a munkafolyamatot' },
  { en: /\*\*Panning\*\*/, nev: 'Filter, Noise, Space, Distance, Panning (on-screen names)', l: 'es', rossz: /\*\*(?:Filtro|Ruido|Espacio|Distancia|Panorámica)\*\*/, jo: '**Filter** (filtro)', pelda: '- **Panorámica**: la posición de la voz' },
  { en: /\bwelcome dinner\b/i, nev: 'welcome dinner', l: 'hu', rossz: /daloktól a fogadás alatt/i, jo: 'az üdvözlő vacsora', pelda: 'a halk akusztikus daloktól a fogadás alatt' },
  { en: /\bAsk Family Link\b/, nev: 'Ask Family Link (product name, keep it)', l: 'es', rossz: /Pregunta a Family Link/i, jo: 'Ask Family Link', pelda: 'Pregunta a Family Link: cómo pueden gestionar' },
  { en: /\bAsk Family Link\b/, nev: 'Ask Family Link (product name, keep it)', l: 'hu', rossz: /Kérdezd a Family Link/i, jo: 'Ask Family Link', pelda: 'Kérdezd a Family Linket: így kezelheted' },
  { en: /\b(?:model|Image) in Picsart\b/, nev: "a new model in Picsart (another company's model)", l: 'hu', rossz: /A Picsart (?:új [^.\n]{0,30}modell|Flux)/, jo: 'a Picsartban elérhető új modell', pelda: 'A Picsart új képgeneráló modellje percekről' },
  { en: /\b(?:model|Image) in Picsart\b/, nev: "a new model in Picsart (another company's model)", l: 'es', rossz: /(?:nuevo modelo [^.\n]{0,25}|Flux [\d.]+ Image )de Picsart/, jo: 'nuevo modelo … en Picsart', pelda: 'Un nuevo modelo de imágenes de Picsart busca reducir' },
  { en: /\bTake notes for me\b/i, nev: '"Take notes for me" (Google Meet)', l: 'hu', rossz: /Jegyzetelj helyettem/i, jo: '„Jegyzetelj nekem” (a Google magyar súgója szerint)', pelda: 'a rögzítés és a „Jegyzetelj helyettem” funkció is aktív' },
  { en: /\bin bold type\b/i, nev: 'in bold type', l: 'es', rossz: /en letras grandes/i, jo: 'en negrita', pelda: 'un evento local con la fecha en letras grandes' },
  { en: /\bChatGPT[\s\S]*\bdots?\b/, nev: 'dot / dots (ChatGPT feature name, keep it)', l: 'hu', rossz: /(?<!\p{L})(?:egy|a|A|„) ?pont(?:ok|jai|okat|nak)?(?=[ ”,:?] ?(?:figyel|észreve|olyan|mostant|egy proakt|mire|,|\?))/u, jo: 'dot (dotok, a dotokat)', pelda: 'otthon egy pont észreveheti, ha' },
  { en: /\bwearable/i, nev: 'wearable devices', l: 'es', rossz: /dispositivos portátiles/i, jo: 'dispositivos ponibles (wearables)', pelda: 'en altavoces y dispositivos portátiles' },
  { en: /\bZaps\b/, nev: 'Zaps', l: 'hu', rossz: /Zaps automatizálás/i, jo: 'Zapok', pelda: 'az AI által létrehozott Zaps automatizálások' },
  { en: /\bcompany that makes\b/i, nev: 'a company that makes coding editors such as X', l: 'hu', rossz: /készítő vállalat, mint/i, jo: 'kódszerkesztőket készít, ilyen például az X', pelda: 'olyan kódszerkesztőket készítő vállalat, mint például az IntelliJ IDEA' },
  { en: /\bPicsart['’]?s? Adds Two New\b/i, nev: 'the two models Picsart added', l: 'hu', rossz: /A Picsart két új modellje/, jo: 'a Picsartban elérhető két új modell', pelda: 'A Picsart két új modellje eltérő módon működik' },
  { en: /[\s\S]/, nev: 'a / az névelő idézőjel előtt', l: 'hu', rossz: /(?<!\p{L})[Aa]z „[bcdfghjkmpqtvwz][\p{Ll}]/u, jo: 'mássalhangzó előtt „a”: a „nyitva van…”', pelda: 'az „mit tud?” típusú kereséseké' },
  { en: /\bgift prompts\b/i, nev: 'gift prompts', l: 'hu', rossz: /küldött ajándékötletek/i, jo: 'ajándékötletet kérő üzenetek', pelda: 'A Geminiben küldött ajándékötletek több mint fele' },
  { en: /\blabeled sections\b/i, nev: 'labeled sections', l: 'hu', rossz: /feliratozott rész/i, jo: 'címmel ellátott részek', pelda: 'feliratozott részekre osztják' },
  { en: /\ba headline\b[\s\S]*\bthe address\b/i, nev: 'a headline … the address', l: 'hu', rossz: /(?<!\p{L})címre, a házigazda[^.\n]*, címre/u, jo: 'főcímre, … helyszínre', pelda: 'A rendezvény adataira: címre, a házigazda nevére, dátumra és időpontra, címre, valamint' },
  { en: /[\s\S]/, nev: 'a / az névelő szám előtt', l: 'hu', rossz: /(?<!\p{L})[Aa] (?:5\d*|1(?:\d{3})?)(?!\d)(?![,.–-]\d)/u, jo: 'magánhangzóval kezdődő szám előtt „az”: az 5., az 1080p, az 1990-es', pelda: 'mindenki számára elérhető a 1080p-s videóküldés' },
  { en: /\bBuilders Are Making\b/i, nev: 'what builders are making with it', l: 'hu', rossz: /Hydrogen építői/, jo: 'mit készítenek vele az alkotók', pelda: 'Mit készítenek a Gemini 4 Hydrogen építői' },
  { en: /"agentic"/, nev: 'agentic', l: 'es', rossz: /«agentic»/, jo: '«agénticos»', pelda: 'flujos de trabajo «agentic»' },
  { en: /\bquadrillion\b/i, nev: 'quadrillion = 10^15', l: 'hu', rossz: /milliárd-milliárd|kvadrillió|(?<!\p{L})trillió/iu, jo: 'ezerbillió (10^15)', pelda: 'egymilliárd-milliárd számítást jelent' },
  { en: /\bquadrillion\b/i, nev: 'quadrillion = 10^15', l: 'es', rossz: /cuatrill/i, jo: 'mil billones (10^15)', pelda: 'un cuatrillón de cálculos' },
  { en: /\btrillion\b/i, nev: 'trillion = 10^12', l: 'hu', rossz: /(?<!\p{L})trillió/iu, jo: 'billió (10^12)', pelda: '2,74 trillió paraméter' },
  { en: /\btrillion\b/i, nev: 'trillion = 10^12', l: 'es', rossz: /\btrill(?:ón|ones)\b/i, jo: 'billón / billones (10^12)', pelda: '2,74 trillones de parámetros' },
  { en: /\bFive of the\b/, nev: 'five of the …', l: 'hu', rossz: /[Aa]z öt [^.\n]{0,60} közül öt/, jo: '„közülük öt”: az összes szám nem öt', pelda: 'Az öt ellenőrzött hitelesítő adat közül öt tesztkulcs volt' },
  { en: /\bdownload(?:ed)? some stored\b/i, nev: 'megtörtént letöltés', l: 'hu', rossz: /letölthetett|kerülhettek illetéktelen/, jo: 'megtörtént tény: letöltött, illetéktelenekhez kerültek', pelda: 'egy külső fél letölthetett néhány promptot' },
  { en: /laptop is closed/i, nev: 'laptop is closed', l: 'es', rossz: /portátil está apagado/, jo: 'portátil está cerrado', pelda: 'incluso cuando tu portátil está apagado' },
  { en: /\bchore you repeat\b/i, nev: 'chore (ismétlődő teendő)', l: 'hu', rossz: /házimunk/, jo: 'ismétlődő teendő', pelda: 'Gondolj egy olyan házimunkára' },
  { en: /\bCustomize\b[^.\n]{0,6}Connectors/, nev: 'Customize > Connectors', l: 'hu', rossz: /Testreszabható összekötő/, jo: 'a gomb eredeti neve: Customize > Connectors', pelda: 'a Testreszabható összekötők részén' },
  { en: /\breport on\b/i, nev: 'report on (kimutatás)', l: 'hu', rossz: /jelentheted a/, jo: 'kimutatást kérhetsz róla', pelda: 'jelentheted a Meta-hirdetési kampányokat' },
  { en: /\btired ads\b/i, nev: 'tired ads', l: 'hu', rossz: /[Bb]elefáradás/, jo: 'megunt hirdetések', pelda: 'Belefáradás jeleinek figyelése' },
  { en: /\binline captions?\b/i, nev: 'Inline caption (Google Docs)', l: 'hu', rossz: /[Bb]eágyazott képaláírás|[Ii]nline felirat|\*\*(?:Képaláírásjegyzék|Feliratjegyzék)\*\*/, jo: 'a magyar menü neve: Szövegközi felirat, Feliratok táblázata', pelda: 'a **Beágyazott képaláírás** lehetőséget' },
  { en: /\binline captions?\b/i, nev: 'Inline caption (Google Docs)', l: 'es', rossz: /\*\*(?:Pie de figura integrado|Tabla de pies de figura)\*\*/, jo: 'el menú se llama Leyenda insertada, Tabla de leyendas', pelda: 'a **Pie de figura integrado**' },
  { en: /\bmulti-box\b/i, nev: 'multi-box shipping', l: 'hu', rossz: /több mezőből álló szállítási/, jo: 'több csomagos szállítási árajánlat', pelda: 'egy több mezőből álló szállítási árajánlatba' },
  { en: /\bmulti-box\b/i, nev: 'multi-box shipping', l: 'es', rossz: /envío con varios campos/, jo: 'presupuesto de envío de varios bultos', pelda: 'un presupuesto de envío con varios campos' },
  { en: /\bWho It(?:'|’)s For\b/, nev: 'who it is for', l: 'hu', rossz: /(?:és|,) neked szól/, jo: 'kinek szól', pelda: 'így működik, és neked szól' },
  { en: /\bGemini skills?\b/i, nev: 'Gemini skill', l: 'hu', rossz: /Gemini-képesség/, jo: 'a magyar felületen: készség', pelda: 'megoszthatsz egy Gemini-képességet' },
  { en: /\bGemini skills?\b/i, nev: 'Gemini skill', l: 'es', rossz: /Skills? de Gemini/, jo: 'en la ayuda en español: habilidad', pelda: 'compartir una Skill de Gemini' },
  { en: /\bListen icon\b/, nev: 'Listen (Gemini)', l: 'hu', rossz: /Beszélgetés meghallgatása ikon/, jo: 'a gomb magyar neve: Meghallgatás', pelda: 'A **Beszélgetés meghallgatása ikon** használatakor' },
  { en: /\bPersonal Intelligence\b/, nev: 'Personal Intelligence', l: 'hu', rossz: /[Ss]zemélyes intelligencia/, jo: 'Személyre szabott intelligencia', pelda: 'a Személyes intelligencia beállításaiban' },
  { en: /\bPersonal Intelligence\b/, nev: 'Personal Intelligence', l: 'es', rossz: /[Ii]nteligencia personal(?!iz)/, jo: 'Inteligencia personalizada', pelda: 'los ajustes de Inteligencia personal' },
  { en: /\bMemory [Ss]ummary\b/, nev: 'Memory Summary (Gemini)', l: 'hu', rossz: /Emlékek összefoglaló/, jo: 'Memória-összefoglaló', pelda: 'az Emlékek összefoglalója' },
  { en: /\bMemory [Ss]ummary\b/, nev: 'Memory Summary (Gemini)', l: 'es', rossz: /[Rr]esumen de (?:la )?memoria/, jo: 'Resumen de datos memorizados', pelda: 'el Resumen de memoria' },
  { en: /\bConnected [Aa]pps\b/, nev: 'Connected Apps (Gemini)', l: 'hu', rossz: /Csatlakoztatott alkalmazások|(?<!\p{L})Kapcsolt alkalmazások/u, jo: 'Összekapcsolt alkalmazások', pelda: 'a Kapcsolt alkalmazások résznél' },
  { en: /\bAccessibility Assistant\b/, nev: 'Accessibility Assistant', l: 'hu', rossz: /Kisegítő lehetőségek asszisztens/, jo: 'Akadálymentességi segéd', pelda: 'a Kisegítő lehetőségek asszisztense' },
  { en: /\bCheck Accessibility\b/, nev: 'Check Accessibility', l: 'hu', rossz: /Kisegítő lehetőségek ellenőrzés/, jo: 'Akadálymentesség ellenőrzése', pelda: 'válaszd a Kisegítő lehetőségek ellenőrzése lehetőséget' },
  { en: /\brelight/i, nev: 'relight', l: 'hu', rossz: /átvilágít/, jo: 'a fények átállítása', pelda: 'A Picsart átvilágító sablonjai' },
  { en: /\bAI Mode\b/, nev: 'AI Mode', l: 'hu', rossz: /AI Mode(?! history\*\*)/, jo: 'AI-mód (a Kereső AI-módja); a gomb: **AI Mode history**', pelda: 'a Keresés AI Mode funkciójában' },
  { en: /\bword errors?\b/i, nev: 'word error', l: 'hu', rossz: /szöveghib/, jo: 'szóhiba', pelda: '27%-kal kevesebb szöveghibát vét' },
  { en: /\bopen[- ]sourc(?:e|ing)\b[^.\n]{0,60}\bdataset/i, nev: 'open source (dataset)', l: 'hu', rossz: /nyílt forráskódúvá/, jo: 'nyilvánosan elérhetővé teszi az adatkészletet', pelda: 'hamarosan nyílt forráskódúvá teszi' },
  { en: /\bHelp me write\b/i, nev: 'Help me write (Gmail)', l: 'es', rossz: /Help me write/, jo: 'Ayúdame a escribir', pelda: '- **Help me write** redacta un correo' },
  { en: /^(?![\s\S]*\bSkills in Gemini in Chrome)[\s\S]*?(?:\b(?:Gemini|Workspace)\b[^.\n]{0,60}\bskills?\b|\bskills?\b[^.\n]{0,60}\b(?:Gemini|Workspace)\b)/i, nev: 'skill (Gemini, Workspace)', l: 'es', rossz: /(?<!["\/-]|Share )\b[Ss]kills?\b(?!\.md)|"[Ss]kills?"(?=\s)/, jo: 'en la ayuda en español: habilidad, habilidades', pelda: 'Qué son las Skills en Google Workspace' },
  { en: /\bTake notes for me\b/i, nev: 'Take notes for me (Meet)', l: 'hu', rossz: /Készíts nekem jegyzetek/, jo: 'Jegyzetelj nekem', pelda: 'mint a „Készíts nekem jegyzeteket”' },
  { en: /\bextended rollout\b/i, nev: 'extended rollout', l: 'hu', rossz: /kiterjesztett bevezetés/, jo: 'elhúzódó bevezetés (tovább tart a szokásosnál)', pelda: 'a kiterjesztett bevezetés november 2-án kezdődött' },
  { en: /\bextended rollout\b/i, nev: 'extended rollout', l: 'es', rossz: /(?:despliegue|lanzamiento|implementación) ampliad[oa]/, jo: 'despliegue prolongado', pelda: 'el despliegue ampliado comenzó' },
  { en: /\bcomplexity setting\b/i, nev: 'complexity setting', l: 'hu', rossz: /[Rr]észletességi beállítás/, jo: 'összetettségi beállítás', pelda: 'a részletességi beállítást' },
  { en: /\bpublic preview\b/i, nev: 'public preview', l: 'hu', rossz: /bárki korai hozzáférést/, jo: 'nyilvános előzetes: korai, még változó változat', pelda: 'vagyis bárki korai hozzáférést kaphat' },
  { en: /\bbeing recorded, transcribed\b/i, nev: 'being recorded', l: 'es', rossz: /Gemini esté grabando/, jo: 'cuando la reunión se esté grabando', pelda: 'solo cuando Gemini esté grabando' },
  { en: /\bsystem prompt\b/i, nev: 'system prompt', l: 'hu', rossz: /rendszermutató/, jo: 'rendszerutasítás', pelda: 'rövidítette a rendszermutatót' },
  { en: /\bAlexa for Shopping\b/, nev: 'Alexa for Shopping', l: 'es', rossz: /Alexa para compras/, jo: 'Alexa for Shopping (terméknév, nem fordítjuk)', pelda: 'Alexa para compras ya funciona por mensaje' },
  { en: /\bavatars?\b/i, nev: 'avatar', l: 'hu', rossz: /digitális másolat/i, jo: 'avatár', pelda: 'digitális másolatokkal készített bemutatóvideók' },
  { en: /\bearly safety testing\b/i, nev: 'after early safety testing', l: 'hu', rossz: /feladatok kezdeti biztonsági tesztelése/, jo: 'a kezdeti biztonsági tesztek után (a feladatokra a modell való, nem a teszt)', pelda: 'feladatok kezdeti biztonsági tesztelése után' },
  { en: /\bearly safety testing\b/i, nev: 'after early safety testing', l: 'es', rossz: /pruebas iniciales de seguridad para tareas/, jo: 'tras las primeras pruebas de seguridad; el modelo está pensado para tareas…', pelda: 'pruebas iniciales de seguridad para tareas complejas' },
  { en: /\bworld simulator\b/i, nev: 'world simulator', l: 'hu', rossz: /világ-szimulátor/, jo: 'világszimulátor', pelda: 'a Genie 4 világ-szimulátort' },
  { en: /\bguiding questions|Guided Learning\b/, nev: 'Guided Learning (gombnév)', l: 'es', rossz: /\baprendizaje guiado\b/, jo: 'Aprendizaje guiado (a Google spanyol súgójának neve, nagybetűvel)', pelda: 'el aprendizaje guiado, un modo de estudio' },
  { en: /\blisten(?:s|ing)?\b/i, nev: 'listening (eszköz)', l: 'hu', rossz: /hallgatóz/i, jo: 'figyel, hallgat (a másik szó titokban való kihallgatást jelent)', pelda: 'egy hallgatózó eszköz használatát' },
  { en: /\bhands-free\b/i, nev: 'hands-free', l: 'hu', rossz: /kihangosítva/i, jo: 'kéz nélkül, hanggal', pelda: 'kihangosítva készítsen összefoglalókat' },
  { en: /\bmisalign(?:ed|ment)\b/i, nev: 'misaligned', l: 'hu', rossz: /összehangolatlan/i, jo: 'a készítői szándékától eltérően viselkedő', pelda: 'az összehangolatlan modellekhez' },
  { en: /\bpoint-in-time\b/i, nev: 'point-in-time', l: 'es', rossz: /punto a punto/i, jo: 'edición por instante (solo se ve lo que aparece en ese momento)', pelda: 'la edición punto a punto' },
  { en: /\bunified memory\b/i, nev: 'unified memory', l: 'hu', rossz: /megosztott memóri/i, jo: 'egyesített memória', pelda: 'legfeljebb 128 GB megosztott memóriát' },
  { en: /\bGemini-powered|powered by Gemini\b/i, nev: 'Gemini-powered', l: 'hu', rossz: /Gemini hajtotta|által hajtott/i, jo: 'Geminivel működő', pelda: 'a Gemini hajtotta összegzések' },
  { en: /\bnotebooks?\b/i, nev: 'notebook', l: 'hu', rossz: /AI-jegyzet(?!füzet)|kiosztott jegyzet(?!füzet)/i, jo: 'jegyzetfüzet', pelda: 'a kiosztott jegyzeteket' },
  { en: /\bpost-quantum\b/i, nev: 'post-quantum', l: 'es', rossz: /post-cuántic/i, jo: 'poscuántico', pelda: 'el cifrado post-cuántico' },
  { en: /\bhands-free\b/i, nev: 'hands-free co-writer', l: 'hu', rossz: /kihangosított (?:társ|segít|asszisz)/i, jo: 'szabad kézzel használható', pelda: 'kihangosított társszerzőként' },
  { en: /\bskills\b/i, nev: 'skills', l: 'hu', rossz: /funkciók(?:at)? \(skills\)/i, jo: 'készségek (skills)', pelda: 'a funkciókat (skills) pedig' },
  { en: /\bsearch (?:your notebooks|them)\b/i, nev: 'search your notebooks', l: 'hu', rossz: /keresheted (?:a jegyzetfüzeteidet|őket)/i, jo: 'kereshetsz bennük', pelda: 'keresheted a jegyzetfüzeteidet' },
  { en: /\bGemini\b[\s\S]*\bCustomize\b/, nev: 'Customize (Gemini)', l: 'hu', rossz: /Testreszabás (?:menü|központ|rész|lehetőség)/i, jo: 'Személyre szabás (a Gemini magyar menüneve)', pelda: 'a Testreszabás központja' },
  { en: /\bVideo Overviews?\b/, nev: 'Video Overview', l: 'hu', rossz: /videó-összefoglaló/i, jo: 'videós áttekintés (a Gemini Notebook magyar neve)', pelda: 'bemutatót vagy videó-összefoglalót' },
  { en: /\bcharts?\b[\s\S]{0,40}\bpivot tables?\b/i, nev: 'charts (diagram)', l: 'hu', rossz: /kimutatás\S*,? (?:és )?pivottábl/i, jo: 'diagram (a kimutatás maga a pivottábla)', pelda: 'frissíthető kimutatásokat, pivottáblákat' },
  { en: /\bGoogle Sites\b[\s\S]*\bPublish\b/, nev: 'Publish (Google Sites)', l: 'hu', rossz: /\*\*Publish\*\*/, jo: '**Közzététel** (a Google Sites magyar gombja)', pelda: 'kattints a **Publish** gombra' },
  { en: /\bgrouped by skill\b/i, nev: 'grouped by skill', l: 'es', rossz: /por nivel de habilidad/i, jo: 'agrupados por técnica', pelda: 'agrupados por nivel de habilidad' },
  { en: /\bStudy Mode\b/i, nev: 'Study Mode (ChatGPT)', l: 'es', rossz: /Modo Estudio/, jo: 'Modo de estudio (a ChatGPT spanyol neve)', pelda: 'el Modo Estudio de ChatGPT' },
  { en: /\bpitch\b/i, nev: 'pitch (ajánlat)', l: 'hu', rossz: /eladással vagy pályázással/i, jo: 'eladsz vagy ajánlatot mutatsz be', pelda: 'Ha eladással vagy pályázással foglalkozol' },
  { en: /\bAnyone who\b/i, nev: 'Anyone who', l: 'hu', rossz: /\bAki, aki\b/, jo: 'Aki', pelda: 'Aki, aki valaha nézett már' },
  { en: /\bpage or part of one\b/i, nev: 'a page or part of one', l: 'es', rossz: /una página completa o solo una parte/i, jo: 'la parte visible de la página o una zona', pelda: 'Capturar una página completa o solo una parte' },
  { en: /\btown halls?\b/i, nev: 'town hall (céges)', l: 'hu', rossz: /városi fórum/i, jo: 'céges nagygyűlés', pelda: 'Ha egy céges városi fórumot nézel' },
  { en: /\boverflow menu\b/i, nev: 'overflow menu', l: 'hu', rossz: /túlcsordulás/i, jo: 'a hárompontos menü', pelda: 'a túlcsordulás menüben' },
  { en: /\bbrain-?dump\b/i, nev: 'brain-dump', l: 'es', rossz: /Brainstorming/, jo: 'lluvia de ideas', pelda: 'un Brainstorming largo' },
  { en: /\bstudy notebooks?\b/i, nev: 'study notebook', l: 'hu', rossz: /tanulónapló/i, jo: 'tanulási jegyzetfüzet', pelda: 'egy tanulónaplót nyitsz' },
  { en: /\bflashcards?\b/i, nev: 'flashcards', l: 'hu', rossz: /kártyás tanuló/i, jo: 'tanulókártyák', pelda: 'a kártyás tanuló megnyílik' },
  { en: /\bFire Button\b/, nev: 'Fire Button', l: 'es', rossz: /botón de borrar todo/i, jo: 'Fire Button', pelda: 'con el botón de borrar todo' },
  { en: /\bFire Button\b/, nev: 'Fire Button', l: 'hu', rossz: /tűz[- ]?gomb/i, jo: 'Fire Button', pelda: 'a Tűz gombbal' },
  { en: /\bIncognito chat\W{0,3} label\b/i, nev: 'Incognito chat (felirat)', l: 'hu', rossz: /„Inkognitócsevegés” felirat/i, jo: '„Incognito chat” felirat', pelda: 'az „Inkognitócsevegés” felirat' },
  { en: /\bTime spent\b/, nev: 'Time spent', l: 'hu', rossz: /Munkával töltött idő/i, jo: 'Time spent', pelda: 'a „Munkával töltött idő” diagram' },
  { en: /\bexplicit (?:results?|content|images?)\b|\bexplicit, adult\b/i, nev: 'explicit content', l: 'hu', rossz: /szókimondó/i, jo: 'szexuális vagy erőszakos tartalom', pelda: 'a felnőtteknek szóló, szókimondó vagy' },
  { en: /\bView recap\b/, nev: 'View recap (Teams)', l: 'hu', rossz: /View recap|Load more meetings/, jo: 'Összefoglaló megtekintése', pelda: 'Keresd a View recap nevű linket' },
  { en: /\bView recap\b/, nev: 'View recap (Teams)', l: 'es', rossz: /View recap|Load more meetings/, jo: 'Ver resumen', pelda: 'un enlace llamado View recap' },
  { en: /\bPrioritize\b[\s\S]{0,400}\bOutlook\b/, nev: 'Prioritize (Outlook)', l: 'hu', rossz: /Fontossági sorrend/i, jo: 'Rangsorolás', pelda: 'válaszd a Fontossági sorrend lehetőséget' },
  { en: /\bAlexa, [a-z]/, nev: 'Alexa voice command ("Alexa, add … to my list")', l: 'hu', rossz: /[„"`*]Alexa, (?:\[[^\]\n]*\]|[^”"`*\n\[áéíóöőúüű])*[áéíóöőúüű][^”"`*\n]*/i, jo: 'az Alexa nem tud magyarul: a parancs angolul marad, utána zárójelben a jelentése', pelda: '„Alexa, mi van a bevásárlólistámon?” (Alexa, mi van a bevásárlólistámon?)' }
]);

const cim = s => (String(s || '').match(/^title:\s*(.*)$/m) || [])[1] || '';
/** A fordításban álló tiltott alak, vagy ''. Az en / fordítás a teljes markdown (címmel együtt). */
/** 42. adag: a spanyol lapon angolul maradt a bemásolható példamondat. Csak a teljes egészében angol idézet számít. */
export const angolPelda = s => { for (const m of String(s || '').matchAll(/^💬 (?:Ejemplo|Példa): [^«„"“\n]{0,40}[«„"“]([^»”"\n]+)[»”"]/gmu)) if ((m[1].match(/\b(?:the|this|and|with|from|for|of|my|your|in)\b/gi) || []).length >= 4 && !/(?<!\p{L})(?:de|la|el|que|con|az|egy|és|hogy|meg)(?!\p{L})|[áéíóöőúüűñ]/iu.test(m[1])) return m[1]; return ''; };
/** 48. adag: a fordítás-javító az angolul hagyott parancsot is lefordította, így a zárójelben ugyanaz állt még egyszer. */
export const ketszerUgyanaz = s => { for (const m of String(s || '').matchAll(/[„“"«`]([^„“”"«»`\n]{12,160})[”"»`][*.]{0,3} \(([^)\n]{12,160})\)/g)) { const sz = x => x.toLowerCase().match(/\p{L}{3,}/gu) || [], a = sz(m[1]), b = new Set(sz(m[2])); if (a.length >= 4 && a.filter(x => b.has(x)).length / a.length >= 0.7) return m[0]; } return ''; };
export function rosszSzopar(en, forditas, nyelv) {
  const ku = ketszerUgyanaz(forditas);
  if (ku) return `kétszer ugyanaz, a zárójel felesleges: ${ku.slice(0, 80)}`;
  const alcim = x => (String(x || '').match(/^subtitle:\s*(.*)$/m) || [])[1] || '';   // 12-31: „Vondd be az emlékeidet…”: a fordított cím az alcím másolata volt
  if (cim(forditas) && cim(forditas) === alcim(forditas) && cim(en) !== alcim(en)) return `a cím az alcím másolata → ${cim(en).slice(0, 80)} fordítása`;
  const ap = angolPelda(forditas);
  // az Alexa nem tud magyarul: a magyar lapon a parancs szándékosan angol
  if (ap && !(nyelv === 'hu' && /^Alexa,/.test(ap))) return `angolul maradt példamondat: ${ap.slice(0, 80)}`;
  for (const p of SZOPAROK) {
    if (p.l !== nyelv) continue;
    const e = p.csakCim ? cim(en) : String(en || ''), f = p.csakCim ? cim(forditas) : String(forditas || '');
    const m = e && p.en.test(e) && f.match(p.rossz);
    if (m) return `${m[0]} → ${p.jo}`;
  }
  return '';
}
/** 2027-01-02: két szabály ütközött: a szópár tiltotta azt az angol gombnevet, amit a gomb-szabály megkövetelt → a fordítás sosem ment át. A szópár az erősebb. */
export const szoparTiltja = (en, nev, nyelv) => SZOPAROK.some(p => p.l === nyelv && !p.csakCim && p.en.test(String(en || '')) && p.rossz.test(`**${nev}**`));
/** A promptba csak a cikkben tényleg előforduló kifejezések mennek. */
export const szoparokPrompt = (nyelv, en) => SZOPAROK.filter(p => p.l === nyelv && p.en.test(p.csakCim ? cim(en) : String(en || ''))).map(p => `- "${p.nev}" → "${p.jo}"`).join('\n');

// „minden hetedik videókérésen keresztülük érkezett” — a névutó kétszer; a -on/-en rag után csak „keresztül” állhat
export const kettosNevuto = s => (String(s || '').match(/\p{L}+(?:on|en|ön|án|én) keresztül(?:em|ed|ük|ünk|etek)(?!\p{L})/u) || [''])[0];

// SÚGÓCIKK CÍME: a megnevezett angol cikket az olvasó a címéről találja meg → az eredeti cím maradjon a fordításban is
const SUGOCIM = /\b(?:article|help page|guide),? (?:called |titled |named )?["“]([A-Z][^"”\n]{8,90}?)[.,]?["”]/g;
export const eltuntSugocim = (en, forditas) => [...String(en || '').matchAll(SUGOCIM)].map(m => m[1]).filter(c => !String(forditas || '').includes(c));
