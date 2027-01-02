// ===================================================================
// ISMERT TÉVEDÉSEK — hivatalos forrással CÁFOLT állítások mintái (2026-11-01)
// ===================================================================
//
// MIÉRT: a tény-ellenőrző a SAJÁT emlékezetéből ítélt, az pedig régebbi a termékeinknél. 10-29-én
// kiderült, hogy a „Le Chat megszűnt”, „a GPT Store bezárt”, „az OpenAI Playground megszűnt”,
// „az Alexa+ még nincs kint” mind téves volt; 10-31-én pedig, hogy az „Alexa+ fizetős szolgáltatás”
// (az USA-ban a Prime része), a „Mistral Chat” és a „NVIDIA Chat” (kitalált nevek), az
// „Apple Intelligence+” (kitalált csomag), az „iOS 19” (az Apple a 18 után 26-ra váltott) és az
// „Apple Intelligence csak angolul (US)” is az. Ezek a tévedések TANULSÁGKÉNT is terjedtek: a
// memóriába írt „Avoid stating…” / „Do not claim this exists” lecke minden író-promptba visszament.
//
// HÁROM HELYEN VÉD:
//   • a memória (core/memory-manager.js) ilyen leckét nem ment, és a meglévőt nem adja promptba;
//   • a tény-ellenőrző javítása nem mehet ki, ha TÖBB ilyen mondat van benne, mint az eredetiben;
//   • a korpusz-teszt (core/ismert-tevedesek.test.js) az élő cikkekben és fordításaikban keresi.
//
// A MINTA MONDAT-SZINTŰ, és EXPLICIT SZÓALAKOKBÓL áll — a repó szabálya: SOHA előtag-illesztés
// (a mintaillesztés magabiztosan téved: „NVIDIA Chat” ≠ „NVIDIA ChatRTX”, „Prime” ≠ „primero”).
// A szóhatárt Unicode-betűosztállyal nézzük: a \b az ékezetes betűnél (é, ő, ű) téved.
// Új tévedés felvétele: egy elem a TEVEDESEK listába (magyar leírással, a cáfolat forrásával) +
// egy pozitív ÉS egy negatív (helyes megfogalmazású) példa a tesztbe.
// Lemezt nem olvas, semmit nem importál → bárhonnan hívható, körkörös import nélkül.
// ===================================================================

const BETU = '\\p{L}\\p{N}_';
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Pontos szóalak(ok) Unicode-szóhatárral — SOHA előtag. `kis`: kisbetű-érzéketlen. */
function alak(alakok, kis = true) {
  return new RegExp(`(?<![${BETU}])(?:${alakok.map(esc).join('|')})(?![${BETU}])`, kis ? 'iu' : 'u');
}

// ── KÖZÖS ELEMEK ────────────────────────────────────────────────────
const ALEXA_PLUS = /Alexa\+/;
// „Prime” mint önálló szó: a spanyol „primero/primera” NEM az (valódi korpusz-eset) — ezt a Unicode-szóhatár
// fogja meg, nem a nagybetű. 2026-11-02 (kód-átnézés): kisbetű-érzéketlen („prime-tagoknak”, „Amazon prime”).
const PRIME = alak(['Prime'], true);

// Más MI-eszköz / levelező neve — a szomszéd mondatban álló név esetén a gemkapocs NEM a Claude-é (2026-11-09).
const MAS_ESZKOZ = alak(['ChatGPT', 'Gemini', 'Copilot', 'Perplexity', 'Le Chat', 'Mistral', 'DeepSeek', 'Grok', 'Meta AI',
  'Gmail', 'Outlook', 'WhatsApp', 'Hugging Face', 'Cohere', 'Qwen'], false);

// „megszűnt / bezárt / kivezették” — EXPLICIT alakok nyelvenként.
const MEGSZUNT = {
  en: alak(['discontinued', 'shut down', 'shuts down', 'no longer exists', 'no longer exist', 'no longer available',
    'was retired', 'has been retired', 'retired the', 'was closed', 'has been closed', 'closed down']),
  hu: alak(['megszűnt', 'megszűntek', 'megszűnik', 'megszüntette', 'megszüntették', 'bezárt', 'bezárta', 'bezárták',
    'bezárult', 'leállították', 'leállította', 'kivezette', 'kivezették', 'kivezetésre került', 'már nem létezik',
    'nem létezik többé', 'már nem érhető el', 'nem érhető el többé', 'már nem elérhető']),
  es: alak(['descontinuado', 'descontinuada', 'discontinuado', 'discontinuada', 'cerró', 'fue cerrado', 'fue cerrada',
    'ha sido cerrado', 'ha sido cerrada', 'ya no existe', 'ya no está disponible', 'dejó de existir', 'dejó de estar disponible',
    'fue retirado', 'fue retirada', 'ha sido retirado', 'ha sido retirada', 'clausuró'])
};
const TARS_ASSZ = 'ChatGPT|Gemini|Claude|Copilot|DeepSeek|Qwen';
const LE_CHAT_SOR = new RegExp(`(?:${TARS_ASSZ})[^.\\n]{0,90}(?<!\\p{L})Le Chat|(?<!\\p{L})Le Chat[^.\\n]{0,90}(?:${TARS_ASSZ})`, 'u');
const mindharom = (mind, nem = []) => ({ en: { mind: [...mind, MEGSZUNT.en], nem }, hu: { mind: [...mind, MEGSZUNT.hu], nem }, es: { mind: [...mind, MEGSZUNT.es], nem } });

/**
 * A cáfolt állítások. Mondatonként: a `mind` MINDEN mintája illeszkedjen, az `egyik` közül LEGALÁBB
 * egy (ha van), a `nem` közül EGY SE. A `*` kulcs minden nyelvre érvényes (terméknév-hibák).
 */
export const TEVEDESEK = [
  {
    id: 'figyelolista-csak-nem-sajat',
    leiras: 'Figyelőlista (watchlist): „csak olyan részvény, amely nincs meg” — bármilyen részvény rátehető, a saját is; amit az olvasó választ (support.google.com/finance, 12-31).',
    javitas: 'A watchlist holds any stocks you want to follow, whether or not you own them.',
    nyelvek: {
      en: { mind: [/watchlists?/iu, /want to follow without owning them/iu] },
      hu: { mind: [/figyelőlist/iu, /amelyekkel (?:még )?nem rendelkezel/iu] },
      es: { mind: [/listas? de seguimiento/iu, /sin tenerlas en propiedad/iu] }
    }
  },
  {
    id: 'alexa-plus-fizetos',
    leiras: 'Az Alexa+ „fizetős előfizetés / szolgáltatás”, a Prime említése nélkül — az USA-ban a Prime része, Prime nélkül havi 19,99 dollár (aboutamazon.com; 10-29, 10-31).',
    nyelvek: {
      en: { mind: [ALEXA_PLUS], egyik: [alak(['paid subscription', 'paid upgrade', 'paid service', 'paid tier']), /Alexa\+ is a paid(?![\p{L}])/iu,
        // 11-21 élő eset (alexa-morning-routine): „behind a paid Alexa+ tier” — a terméknév a „paid” és a főnév KÖZÖTT
        /(?<![\p{L}])paid Alexa\+ (?:tier|plan|version|subscription|upgrade)(?![\p{L}])/iu], nem: [PRIME] },
      hu: {
        mind: [ALEXA_PLUS],
        egyik: [alak(['fizetős előfizetés', 'fizetős előfizetése', 'fizetős előfizetést', 'fizetős előfizetéses', 'fizetős előfizetésnek',
          'fizetős előfizetésként', 'fizetős előfizetéssel', 'fizetős előfizetésre', 'fizetős szolgáltatás', 'fizetős szolgáltatása',
          'fizetős szolgáltatást', 'fizetős szolgáltatásként', 'fizetős szolgáltatásnak', 'fizetős szolgáltatásra']),
        // „Az Alexa+ egy fizetős csomag” = „Alexa+ is a paid …” (a magyarban nincs „van”) — a „fizetős csomag”
        // ÖNMAGÁBAN a helyes „paid plan” fordítása is („egyes funkciókhoz fizetős csomag kell”), ezért csak így.
        /Alexa\+ egy fizetős(?![\p{L}])/iu,
        // 11-21 élő eset: „fizetős Alexa+ csomag mögé eshetnek” — a terméknév a jelző és a főnév között
        /(?<![\p{L}])fizetős Alexa\+[ -](?:csomag|előfizetés|szint|változat)/iu],
        nem: [PRIME]
      },
      es: { mind: [ALEXA_PLUS], egyik: [alak(['suscripción de pago', 'servicio de pago', 'mejora de pago', 'nivel de pago']),
        // 11-21 élő eset: „detrás de una versión de pago de Alexa+”
        /(?<![\p{L}])(?:versión|plan|nivel) de pago de Alexa\+/iu], nem: [PRIME] }
    }
  },
  {
    id: 'alexa-plus-nincs-kint',
    leiras: 'Az Alexa+ „még nincs széles körben kint” — széles körben elérhető (aboutamazon.com; 10-29).',
    nyelvek: { en: { mind: [ALEXA_PLUS], egyik: [alak(['not been widely released', 'still unreleased or delayed'])] } }
  },
  {
    id: 'mistral-chat-nev',
    leiras: '„Mistral Chat” — kitalált név; a Mistral asszisztense a Vibe (korábban Le Chat) (mistral.ai; 10-31).',
    nyelvek: { '*': { mind: [alak(['Mistral Chat'], false)] } }
  },
  {
    id: 'nvidia-chat-nev',
    leiras: '„NVIDIA Chat” — kitalált név; a valódi a ChatRTX (nvidia.com; 08-31-i élő eset, 10-31). A régi hivatalos „Chat with RTX” név nem hiba.',
    // a 2024-es hivatalos név „NVIDIA Chat with RTX” volt → az nem kitalált
    nyelvek: { '*': { mind: [/(?<![\p{L}\p{N}_])(?:NVIDIA|Nvidia) Chat(?![\p{L}\p{N}_])(?! with RTX)/u] } }
  },
  {
    id: 'apple-intelligence-plusz',
    leiras: '„Apple Intelligence+” — kitalált csomag (apple.com; 10-31).',
    nyelvek: { '*': { mind: [/Apple Intelligence\+/] } }
  },
  {
    id: 'ios-19',
    leiras: '„iOS 19” — nem létező verzió: az Apple a 18 után 26-ra váltott (apple.com; 10-31). A számozás-váltást magyarázó mondat (iOS 26 is benne) nem hiba.',
    nyelvek: { '*': { mind: [/(?<![\p{L}\p{N}_])iOS 19(?![\p{N}])/u], nem: [/(?<![\p{L}\p{N}_])iOS 26(?![\p{N}])/u] } }
  },
  {
    id: 'le-chat-megszunt',
    leiras: 'A Le Chat „megszűnt” — él, csak átnevezték Vibe-ra (mistral.ai; 10-29). Az átnevezést leíró mondat (Vibe is benne) nem hiba.',
    nyelvek: mindharom([alak(['Le Chat'], false)], [alak(['Vibe'], false)])
  },
  {
    id: 'gpt-store-megszunt',
    leiras: 'A GPT Store „bezárt / megszűnt” — működik (chatgpt.com/gpts; 10-29). LEJÁR 2026-12-11: az OpenAI ekkor kivezeti az egyedi GPT-ket (help.openai.com/en/articles/20001519), onnantól a „megszűnt” IGAZ.',
    lejar: '2026-12-11',
    nyelvek: mindharom([alak(['GPT Store', 'GPT-áruház', 'GPT-áruházat', 'GPT-áruházban', 'Tienda de GPT', 'Tienda de GPTs'])])
  },
  {
    id: 'openai-playground-megszunt',
    leiras: 'Az OpenAI Playground „megszűnt” — létezik (platform.openai.com/playground; 10-29).',
    // A „Playground” önmagában a Picsart AI Playground is → csak az OpenAI-jal egy mondatban.
    nyelvek: mindharom([alak(['OpenAI'], false), alak(['Playground', 'Playgroundot', 'Playgroundja'], false)])
  },
  {
    id: 'apple-intelligence-csak-angol',
    leiras: 'Az Apple Intelligence „csak angolul (US)” működik / a telefon nyelvét angolra (US) kell állítani — sok nyelven elérhető, magyarul és spanyolul is (apple.com; 10-31).',
    // CSAK Apple Intelligence-ről szóló szövegben: a „set your language to English (US)” egy Google-funkciónál IGAZ
    // lehet (a Gmail „Help me write” 10-31-i híre). A lépés-mondat („Tap iPhone Language and select English (US).”)
    // magában nem nevezi meg az Apple Intelligence-t, ezért a feltétel a TELJES szövegre szól, nem a mondatra.
    szovegben: /Apple Intelligence/,
    nyelvek: {
      en: {
        mind: [], egyik: [
          /set (?:your )?(?:device |iPhone |iPad |phone )?language to English \(US\)/i,
          /(?:device|iPhone|iPad|phone) language (?:is |to be )?set to English \(US\)/i,
          /requires English \(US\)/i,
          /(?:device|iPhone|iPad|phone) Language and select English \(US\)/i,
          /English \(US\)["”]? appears as your selected (?:device |iPhone |iPad |phone )?language/i,
          // a spec „only (works|available) in English” mintája CSAK az Apple Intelligence mellett: a Google egyes
          // funkciói valóban csak angolul indulnak (10-31 Slides-hír) — ott ez igaz állítás
          /Apple Intelligence[^.]{0,40}only (?:works|available) in English/i
        ]
      },
      hu: {
        mind: [], egyik: [
          /angol \(amerikai\) nyelvre/i,
          /nyelve angol \(amerikai\)/i,
          /angol \(amerikai\) nyelvet igényel/i,
          /válaszd az angol \(amerikai\)/i,
          /válaszd az Angol \(Egyesült Államok\)/i,
          /Angol \(Egyesült Államok\)["”]? látszik a kiválasztott/i,
          /Apple Intelligence[^.]{0,40}csak angolul (?:működik|érhető el)/i
        ]
      },
      es: {
        mind: [], egyik: [
          /idioma del dispositivo (?:esté|está) (?:configurado )?en inglés \(EE\. ?UU\.\)/i,
          /configura el idioma en inglés \(EE\. ?UU\.\)/i,
          /selecciona (?:el )?Inglés \(EE\. ?UU\.\)/i,
          /requiere inglés \(EE\. ?UU\.\)/i,
          /Inglés \(EE\. ?UU\.\)["”]? como idioma seleccionado/i,
          /Apple Intelligence[^.]{0,40}solo (?:funciona|está disponible) en inglés/i
        ]
      }
    }
  },
  // ── 2026-11-04: a kézi átnézés leletei (user: „jó lenne, ha nem fordulnának elő ezek a hibák még egyszer!”) ──
  // Mind a 11-04-én élő cikkekben talált és javított hiba (200a7731) — az író régi tudásból dolgozik, ezért visszajöhet.
  {
    id: 'chatgpt-regi-cim',
    leiras: 'A ChatGPT címe „chat.openai.com” — a mai cím chatgpt.com (help.openai.com/en/articles/6783457; 11-04-én 11 cikkben javítva).',
    javitas: 'The ChatGPT address is chatgpt.com — never write chat.openai.com (old address).',
    nyelvek: { '*': { mind: [alak(['chat.openai.com'])] } }
  },
  {
    id: 'qwen-regi-cim',
    leiras: 'A Qwen Chat címe „tongyi.aliyun.com” — a mai cím chat.qwen.ai (qwen.ai; 11-02-án javítva).',
    javitas: 'Qwen Chat is at chat.qwen.ai — never write tongyi.aliyun.com (old address).',
    nyelvek: { '*': { mind: [alak(['tongyi.aliyun.com'])] } }
  },
  {
    id: 'chatgpt-team-csomag',
    leiras: 'A ChatGPT „Team” csomag — 2025-08-29 óta Business a neve (help.openai.com/en/articles/8792828; 11-04-én 5 cikkben javítva). A Claude Team csomagja él, az nem hiba; az átnevezést leíró mondat sem.',
    javitas: 'ChatGPT Team was renamed ChatGPT Business on 2025-08-29 — list the ChatGPT plans as Plus, Pro, Business, Enterprise (Claude still has a Team plan; that is fine).',
    // csak ChatGPT/OpenAI-szövegben; a „Plus, Team” csomaglista a ChatGPT-é (a Claude-é „Pro, Max, Team”)
    szovegben: /ChatGPT|OpenAI/,
    nyelvek: { '*': {
      mind: [],
      // 11-05: a `\p{L}` backslash nélkül állt (`[p{L}]` = a p, {, L, } karakterek) → a szóhatár nem működött
      egyik: [/(?<![\p{L}])Plus, (?:Pro, )?Team(?![\p{L}])/u, /(?<![\p{L}])Team, Business(?![\p{L}])/u, /ChatGPT Team(?![\p{L}])/u],
      nem: [/Claude|Anthropic|renamed|rebrand|átnevez|renombr|formerly|korábban|anteriormente/iu]
    } }
  },
  {
    id: 'apple-intelligence-ios-18',
    leiras: 'Az Apple Intelligence-hez „iOS 18” kell — legalább iOS 18.1 / iPadOS 18.1 / macOS Sequoia 15.1 (support.apple.com/en-us/121115; 11-04-én 2 útmutatóban javítva).',
    javitas: 'Apple Intelligence needs at least iOS 18.1 / iPadOS 18.1 / macOS Sequoia 15.1 — never just "iOS 18".',
    // CSAK FELTÉTEL-állítás („needs / running / kell / requiere …”): a „mi változott az iOS 18-ban” hírmondat helyes.
    // A mondatban egy pontos alverzió (18.1, 18.2…) is szerepel → nem hiba („iOS 18 (18.1 or later)”).
    nyelvek: { '*': {
      // 11-05: backslash nélkül állt (`[p{L}]`, `[.d]`, `18.d`) → a szóhatár nem működött, a „con” a „condición”-ban is talált
      mind: [/Apple Intelligence/, /(?<![\p{L}\p{N}_])(?:iOS|iPadOS) 18(?![.\d])/u],
      egyik: [/(?<![\p{L}])(?:needs?|required?|requires|requirement|running|runs on|update to|updated to|or later|or newer)(?![\p{L}])/iu,
        /(?<![\p{L}])(?:kell|szükség|szükséges|fut|futtat|frissítsd|frissíts|vagy újabb)(?![\p{L}])/iu,
        /(?<![\p{L}])(?:necesitas?|necesita|requiere|requisito|con|ejecutando|actualiza|o posterior)(?![\p{L}])/iu],
      nem: [/(?:iOS|iPadOS) 18\.\d/u]
    } }
  },
  {
    id: 'apple-intelligence-nem-pro-iphone',
    leiras: '„Nem Pro iPhone-on nincs Apple Intelligence” — az iPhone 16 / 16e / 17 alapmodellek is támogatják (support.apple.com/en-us/121115; 11-04-én javítva).',
    javitas: 'Do not say Apple Intelligence needs a "Pro" iPhone — iPhone 15 Pro and all iPhone 16 and newer models support it.',
    szovegben: /Apple Intelligence/,
    nyelvek: {
      en: { mind: [/non-Pro iPhone/i] },
      hu: { mind: [/nem Pro iPhone/i] },
      es: { mind: [/iPhone que no sea Pro/i] }
    }
  },
  // ── 2026-11-05: ÁTNEVEZETT TERMÉK (user: „igen” — a súgó-javítás közben derült ki) ──
  // A 09-19-i hírt az író HELYESEN „Gemini Notebook” néven írta, a hitelesség-kapu bírója viszont blokkolta („The product
  // name »Gemini Notebook« is fabricated… actual product is called NotebookLM”), és az átírás a RÉGI névvel ment ki.
  // 11-05-én 6 cikkben (3 nyelven 231 helyen) javítva; a bíró hiteles-név listájában (website/tool-links.json) mostantól
  // a „Gemini Notebook” áll.
  {
    id: 'notebooklm-regi-nev',
    leiras: 'A „NotebookLM” név — a Google 2026-07-16-án Gemini Notebookra nevezte át (blog.google/innovation-and-ai/products/gemini-notebook/notebooklm-gemini-notebook/; a régi cím a notebook.google.com-ra irányít). A „korábbi nevén NotebookLM” megjegyzés nem hiba.',
    javitas: 'NotebookLM was renamed Gemini Notebook on 2026-07-16 (blog.google) — call it Gemini Notebook; you may add "(formerly NotebookLM)" once.',
    nyelvek: { '*': {
      // kisbetű-ÉRZÉKENY: a cikk-URL-ek („…-in-notebooklm”) és a címkék kisbetűsek, azok nem élő terméknév
      mind: [alak(['NotebookLM'], false)],
      nem: [
        /(?<![\p{L}])(?:formerly|previously|korábbi nevén|korábban|antes|anteriormente)(?: (?:called|known as|named|llamado|conocido como))? NotebookLM/iu,
        /NotebookLM(?:-et)? (?:is now|was renamed|has been renamed|became|ahora es|pasó a llamarse|fue renombrado|új neve)/iu,
        /(?<![\p{L}])(?:renamed|átnevezte|átnevezték|renombró)(?![\p{L}])[^.]{0,30}NotebookLM/iu
      ]
    } }
  },
  // ── 2026-11-08: KITALÁLT FELÜLET (user: „szeretném hogy a javitott hibák többet ne forduljanak elö!”) ──
  // A 0b903e26 + 3995fd66 kézi átnézésben 17 útmutatóból javított, hivatalos súgóval CÁFOLT képernyő-részletek. Az
  // író nem látja az appot, ezért „emlékezetből” üdvözlést, fület, gombfeliratot talál ki — és ugyanezt fogja újra
  // tenni. A pozitív teszt-esetek a javítás ELŐTTI élő mondatok (git: 0b903e26~1, 3995fd66~1).
  {
    id: 'google-fotok-kitalalt-felulet',
    leiras: 'Google Fotók: „Library → Utilities” menüút, öt alsó ikon „…Utilities és Library”, „Unknown 1” arccsoport-cím, „From your groups” albumgomb — a Google Fotók súgójában egyik sincs (support.google.com/photos/answer/6128838, 6128849, 6131416; 11-08-án javítva).',
    javitas: 'Google Photos: do not write a "Library → Utilities" path, a "five icons … Utilities, Library" tab bar, "Unknown 1" face-group titles or a "From your groups" button — use only the steps in the official Google Photos help (support.google.com/photos).',
    szovegben: /Google (?:Photos|Fotók|Fotos)/,
    nyelvek: {
      '*': { mind: [], egyik: [alak(['Unknown 1', 'Unknown 2', 'From your groups'], false), /Library[^.\n]{0,40}Utilities|Utilities[^.\n]{0,40}Library/u] },
      hu: { mind: [], egyik: [alak(['Ismeretlen 1', 'Ismeretlen 2', 'Ismeretlen 1-re', 'A csoportjaidból'], false), /Könyvtár[^.\n]{0,40}Segédeszközök|Segédeszközök[^.\n]{0,40}Könyvtár/u] },
      es: { mind: [], egyik: [alak(['Desconocido 1', 'Desconocido 2', 'De tus grupos'], false), /Biblioteca[^.\n]{0,40}Utilidades|Utilidades[^.\n]{0,40}Biblioteca/u] }
    }
  },
  {
    id: 'meta-ai-kitalalt-ikon',
    leiras: 'Meta AI a WhatsAppban: „zöld kör csillogó ikonnal”, „csillogó gomb”, „robotszerű avatár” — a WhatsApp súgója a Meta AI gombot és a keresést írja le, ilyen ikont nem (faq.whatsapp.com/666767195111959; 11-08-án javítva).',
    javitas: 'Meta AI in WhatsApp: never describe a "green circle with a sparkle", a "sparkle button" or a "robot-like avatar" — say "tap the Meta AI button in Chats, or search for Meta AI" (faq.whatsapp.com).',
    // a Gemini ikonja VALÓBAN csillag-szerű (sparkle) — a Geminit is említő mondat nem ez a hiba
    szovegben: /Meta AI/,
    nyelvek: {
      en: { mind: [], egyik: [/green[^.\n]{0,40}(?:sparkle|star)|sparkle[^.\n]{0,20}green/iu, /(?<![\p{L}])sparkle(?: or [^.\n]{0,25})? (?:button|icon)(?![\p{L}])/iu, /robot-like avatar/iu], nem: [alak(['Gemini'], false)] },
      hu: { mind: [], egyik: [/zöld[^.\n]{0,40}csillog|csillog[^.\n]{0,20}zöld/iu, /(?<![\p{L}])csillogó(?: vagy [^.\n]{0,25})? (?:gomb|ikon)/iu, /robotra emlékeztető/iu], nem: [alak(['Gemini'], false)] },
      es: { mind: [], egyik: [/verde[^.\n]{0,40}destellos|destellos[^.\n]{0,20}verde/iu, /(?<![\p{L}])(?:botón|icono) (?:verde )?de destellos/iu, /parecido a un robot/iu], nem: [alak(['Gemini'], false)] }
    }
  },
  {
    id: 'kitalalt-chatbot-udvozles',
    leiras: 'Kitalált chatbot-képernyőszöveg: „How can I help (you) today?” (Claude, ChatGPT, Qwen), „Welcome to ChatGPT.”, „Meet Gemini.”, „What’s the first tweet about?” (Grok), „Generating response...” (Grok), „Ask Copilot anything…”, „Ask me anything about this document.” — egyik sem szerepel a gyártó súgójában (help.openai.com, support.google.com/gemini, support.microsoft.com; 11-08-án 9 útmutatóban javítva).',
    javitas: 'Never quote an AI app\'s greeting, placeholder, welcome title or status line ("How can I help you today?", "Welcome to ChatGPT.", "Meet Gemini.", "Ask Copilot anything…", "Generating response...") — you cannot see the screen. Describe it instead: "the chat opens with an empty message box at the bottom".',
    nyelvek: {
      '*': { mind: [], egyik: [
        // a TELEFONOS / hangos ügyfélszolgálat „how can I help you today?” mondata nem képernyőszöveg (07-31-i hír)
        /^(?![^\n]*(?:voice|phone|call cent))[^\n]*How can I help (?:you )?today/iu, /Welcome to ChatGPT/u, /["“„]Meet Gemini[.!]?["”]/u,
        /What[’']s the first tweet about/iu, /Generating (?:response|answer)(?:\.\.\.|…)/iu, /Ask Copilot anything/iu,
        /Ask me anything about this document/iu
      ] },
      hu: { mind: [], egyik: [/^(?![^\n]*(?:telefon|hangos))[^\n]*(?:Miben|Hogyan) segíthetek ma/iu, /Miről szóljon az első tweet/iu, /Válasz generálása(?:\.\.\.|…)/iu] },
      es: { mind: [], egyik: [/^(?![^\n]*(?:teléfono|llamada|voz))[^\n]*Cómo puedo ayudarte hoy/iu, /Generando respuesta(?:\.\.\.|…)/iu] }
    }
  },
  {
    id: 'alexa-rutin-kitalalt-felulet',
    leiras: 'Alexa-rutin: „Your Routines” képernyő, „Add trigger” gomb, „Enter phrase” mező, a spanyolban a francia „déclenchee” szó, és az „Alexa” szó BEÍRÁSA a rutin-mondatba — az Amazon súgója szerint „When this happens” → Voice, a mondatot az „Alexa” nélkül kell beírni (amazon.com/gp/help/customer/display.html?nodeId=G2PYLKJN3XVZ55EQ; 11-08-án javítva).',
    javitas: 'Alexa routines: there is no "Your Routines" screen, "Add trigger" button or "Enter phrase" field — follow amazon.com/alexa-routines ("When this happens" → Voice). When typing the phrase, leave out the word "Alexa" (type "good morning", then say "Alexa, good morning").',
    szovegben: /Alexa/,
    nyelvek: {
      '*': { mind: [], egyik: [alak(['Your Routines', 'Add trigger', 'Enter phrase'], false), /déclench/iu] },
      // Az ige NE a kimondott parancs része legyen (`Di "Alexa, escribe un correo…"` — 11-08 korpusz-eset), és az „Alexa,”
      // idézőjel vagy „such as / például / como” után álljon (a „Type a phrase you'll say to Alexa, for example:” nem hiba).
      en: { mind: [/(?<!Alexa, )(?<![\p{L}])(?:type|enter|typing)(?![\p{L}])[^.\n]{0,50}(?:["“`']|(?:such as|like|e\.g\.) )Alexa,/iu], nem: [/(?<![\p{L}])(?:without|leave out|don['’]t type|do not type|wake word)(?![\p{L}])/iu] },
      hu: { mind: [], egyik: [alak(['Kifejezés megadása'], false), /(?<!Alexa, )(?<![\p{L}])(?:írd be|gépeld be|beírod|beírni)(?![\p{L}])[^.\n]{0,50}(?:["„“`']|(?:például|mint) )Alexa,/iu], nem: [/(?<![\p{L}])(?:nélkül|hagyd ki|ne írd|ébresztőszó)(?![\p{L}])/iu] },
      es: { mind: [/(?<!Alexa, )(?<![\p{L}])(?:escribe|introduce|teclea|escribir)(?![\p{L}])[^.\n]{0,50}(?:["“«`']|(?:como|por ejemplo) )Alexa,/iu], nem: [/(?<![\p{L}])(?:sin|omite|no escribas|palabra de activación)(?![\p{L}])/iu] }
    }
  },
  {
    id: 'parancsok-kitalalt-felulet',
    leiras: 'Apple Parancsok (Shortcuts): „Untitled Shortcut” cím, „Type a name or choose an action” kereső, „Tap to add action” vonal, a kártyák közötti „kis kör” áthúzása, az „Add to Siri” felvétel, az „Apple Intelligence check” lépés és az Óra-ébresztő, amely „magától megnyitja a parancsot” — az Apple Parancsok-útmutatója szerint az új parancs „New Shortcut”, Siri a parancs NEVÉRE indít, időzítés automatizálással (support.apple.com/guide/shortcuts; 11-08-án javítva).',
    javitas: 'Apple Shortcuts: a new shortcut is called "New Shortcut" (rename via Rename); Siri runs a shortcut when you say its name (no "Add to Siri" recording); actions run top to bottom (no dragging circles between cards); a scheduled run is a personal automation (Time of Day / Alarm), not the Clock app. Do not invent an "Apple Intelligence check" step — the real action is "Use Model" (support.apple.com/guide/shortcuts).',
    nyelvek: {
      '*': { mind: [], egyik: [alak(['Untitled Shortcut', 'Type a name or choose an action', 'Tap to add action', 'Névtelen parancs', 'Atajo sin título'], false),
        /Apple Intelligence check(?![-\p{L}])/u] },
      en: { mind: [], egyik: [/drag the small circle/iu, /(?<![\p{L}])tap(?:ped)? (?:the )?Add to Siri/iu,
        /alarm[^.\n]{0,40}(?:rings|goes off)[^.\n]{0,40}(?:opens|runs|launches) the shortcut/iu], nem: [/Automation/u] },
      hu: { mind: [], egyik: [/(?<![\p{L}])húzd[^.\n]{0,60}kis kört/iu, /ébresztő megszólal[^.\n]{0,40}(?:megnyitja|elindítja|futtatja) a parancsot/iu], nem: [/automatizál/iu] },
      es: { mind: [], egyik: [/arrastra el círculo pequeño/iu, /(?<![\p{L}])toca(?:do)? (?:el botón )?\**Add to Siri/iu,
        /suene la alarma[^.\n]{0,40}(?:abra|abre|ejecute|ejecuta|lance|lanza) el atajo/iu], nem: [/Automatizaci/iu] }
    }
  },
  {
    id: 'vscode-elonezeti-sav',
    leiras: 'VS Code „alsó előnézeti sávja”, amely a weboldal címét mutatja — a VS Code-ban nincs ilyen sáv; a HTML-t a böngészőben kell megnyitni (code.visualstudio.com/docs; 11-08-án javítva).',
    javitas: 'VS Code has no built-in "preview bar" for HTML — to see the page, open the .html file in a web browser (code.visualstudio.com/docs).',
    szovegben: /VS Code|Visual Studio Code/,
    nyelvek: {
      en: { mind: [/(?<![\p{L}])preview bar(?![\p{L}])/iu] },
      hu: { mind: [/előnézeti sáv/iu] },
      es: { mind: [/barra (?:inferior )?de vista previa/iu] }
    }
  },
  // ── KITALÁLT IKON-LEÍRÁSOK (2026-11-09, a 4. rész kézi átnézéséből) ──────────────────────────────────────────
  // A pozitív teszt-esetek a javítás ELŐTTI élő mondatok (git: b51eb6bc~1).
  {
    id: 'chatgpt-hangmod-mikrofon',
    leiras: 'ChatGPT: „a mikrofon ikon indítja a hang módot”, „koppints ismét a mikrofonra”, „oldalsó menü → Voice mode beállítás” — az OpenAI súgója szerint a beszélgetést a Voice ikon indítja az üzenetsávban, a mikrofon a DIKTÁLÁS (help.openai.com/en/articles/8400625-voice-mode-faq; 11-09-én 2 útmutatóban javítva).',
    javitas: 'ChatGPT voice: tell readers to tap the Voice icon in the message bar (help.openai.com voice mode FAQ). The microphone is Dictation — it turns one recording into text and does not talk back. There is no "Voice mode" setting in the side menu; voice options live under Settings → Voice.',
    szovegben: /ChatGPT/,
    nyelvek: {
      en: { mind: [], egyik: [
        /(?<![\p{L}])(?:microphone|mic)(?: icon| button)?[^.\n]{0,40}(?:to start|to open|to turn on|starts|opens|launches) (?:the )?voice (?:mode|chat|conversation)/iu,
        /(?<![\p{L}])(?:tap|press|click)(?:ping)? (?:the )?mic(?:rophone)?(?: icon| button)? (?:once|again)(?![\p{L}])/iu,
        /side menu[^.\n]{0,120}Voice (?:mode|chat)/iu
      ], nem: [/Dictation/iu] },
      hu: { mind: [], egyik: [
        /mikrofon(?: ikonra| ikont| gombra)?[^.\n]{0,40}hang ?mód[^.\n]{0,20}(?:indít|bekapcsol)/iu,
        /koppints (?:egyszer|ismét|újra) a mikrofon(?:ra| ikonra)|koppints a mikrofon(?:ra| ikonra) (?:egyszer|ismét|újra)/iu,
        /oldalsó menü[^.\n]{0,120}Voice (?:mode|chat)/iu
      ], nem: [/diktál/iu] },
      es: { mind: [], egyik: [
        /micrófono[^.\n]{0,40}(?:activar|iniciar|abrir|empezar) el modo (?:de )?voz/iu,
        /vuelve a tocar el micr(?:o|ófono)(?![\p{L}])|toca el micr(?:o|ófono) una vez/iu,
        /menú lateral[^.\n]{0,120}Voice (?:mode|chat)/iu
      ], nem: [/dictado/iu] }
    }
  },
  {
    id: 'claude-gemkapocs-ikon',
    leiras: 'Claude: „gemkapocs ikon” a csatoláshoz — a Claude súgója szerint a csevegőmező bal alsó sarkában lévő „+” gomb → „Add files or photos”, vagy áthúzás / képbeillesztés (support.claude.com/en/articles/8241126; 11-09-én 7 útmutatóban javítva).',
    javitas: 'Claude: to attach a file, click the "+" button in the lower-left corner of the chat box and choose "Add files or photos" (or drag the file into the chat). Do not describe a paperclip icon (support.claude.com/en/articles/8241126).',
    // csak a Claude-ról szóló útmutató (frontmatter `tool:`) — egy „bármelyik MI-asszisztens” útmutatóban a gemkapocs más eszközé lehet
    szovegben: /^tool: ["']?Claude/m,
    nyelvek: {
      en: { mind: [], egyik: [alak(['paperclip', 'paper clip', 'paper-clip']), /📎/u], nem: [MAS_ESZKOZ] },
      hu: { mind: [], egyik: [alak(['gemkapocs', 'gemkapcsot', 'gemkapoccsal', 'gemkapocsra', 'gemkapcsok', 'gemkapocsikon', 'gemkapocsikont',
        'gemkapocsikonra']), /📎/u], nem: [MAS_ESZKOZ] },
      // a spanyol „clip” videóklip is lehet → csak az ikon/gomb alakok
      es: { mind: [], egyik: [alak(['icono de clip', 'icono del clip', 'botón del clip', 'botón de clip', 'forma de clip', 'clip de papel', 'el clip',
        'un clip']), /📎/u], nem: [MAS_ESZKOZ, /(?<![\p{L}])(?:vídeo|video|audio)(?![\p{L}])/iu] }
    }
  },
  {
    id: 'apple-intelligence-elesit',
    leiras: '„Az Apple Intelligence élesíti / kitisztítja a homályos fotót” — az Apple Intelligence a Fotókban keres, és a Clean Up eszközzel tárgyat távolít el, élesítő funkciója nincs; az Auto-javítás és az élesség-csúszka nem Apple Intelligence (support.apple.com/guide/iphone/xy0grrlxue5w; 11-09-én a „Clear Up Blurry iPhone Photos with Apple Intelligence” útmutató 301-gyel levéve).',
    javitas: 'Apple Intelligence does not sharpen or unblur photos. In Photos it offers natural-language search and Clean Up (removes distracting objects) — see support.apple.com/guide/iphone/xy0grrlxue5w. Do not present Auto-Enhance or the Sharpness slider as Apple Intelligence.',
    szovegben: /Apple Intelligence/,
    nyelvek: {
      en: { mind: [alak(['Apple Intelligence'], false), /(?<![\p{L}])(?:sharpen\w*|deblur\w*|unblur\w*|clear(?:s|ing)? up (?:a |your |those )?(?:blurry|fuzzy)|fix(?:es|ing)? (?:the )?blur\w*)(?![\p{L}])/iu],
        nem: [/(?<![\p{L}])(?:not|doesn['’]t|does not|can['’]t|cannot|won['’]t|isn['’]t|no)(?![\p{L}])/iu] },
      hu: { mind: [alak(['Apple Intelligence'], false), /(?<![\p{L}])(?:élesít\p{L}*|homályos fotó\p{L}*[^.\n]{0,30}(?:javít|kitisztít|tisztít)\p{L}*)/iu],
        nem: [/(?<![\p{L}])(?:nem|ne|nincs)(?![\p{L}])/iu] },
      es: { mind: [alak(['Apple Intelligence'], false), /(?<![\p{L}])(?:enfoca\p{L}*|nitidez|desenfoque|desenfocad\p{L}*|borros\p{L}*)/iu],
        nem: [/(?<![\p{L}])(?:no|nunca|sin)(?![\p{L}])/iu] }
    }
  },
  {
    id: 'gmail-gemini-csillag-ikon',
    leiras: 'Gmail: „Gemini csillag ikon” / „csillag alakú ikon a tárgysor mellett” — a Gmailben a csillag az üzenet megcsillagozása; a Google súgója szerint a Gemini a jobb felső „Ask Gemini” gombbal nyílik, a szál tetején „Summarize this email” (support.google.com/mail/answer/14355636; 11-09-én javítva).',
    javitas: 'Gemini in Gmail: click "Ask Gemini" at the top right of Gmail (or "Summarize this email" at the top of a thread) — never call it a "star icon": in Gmail the star marks a message as starred (support.google.com/mail/answer/14355636).',
    szovegben: /Gmail/,
    nyelvek: {
      // „Gemini starts typing” nem ez — a szóhatár kell; a Docs-os mondat más felület
      en: { mind: [], egyik: [/Gemini star(?![\p{L}])/iu, /star[‑-]shaped (?:icon|button)/iu], nem: [/(?<![\p{L}])Docs(?![\p{L}])/u] },
      hu: { mind: [], egyik: [/Gemini csillag(?: ikon| gomb)/iu, /csillag alakú (?:ikon|gomb)/iu], nem: [/(?<![\p{L}])Docs/u] },
      es: { mind: [], egyik: [/estrella de Gemini/iu, /(?:icono|botón) (?:pequeño )?con forma de estrella/iu], nem: [/(?<![\p{L}])Docs(?![\p{L}])/u] }
    }
  },
  {
    id: 'whatsapp-meta-ai-kek-buborek',
    leiras: 'Meta AI a WhatsAppban: „kék kör ikon (csevegőbuborék csillogással)” — a WhatsApp súgója szerint a Meta AI ikonja a Csevegések fülön egy többszínű gyűrű (néhol rózsaszín-lila vagy kék-lila kör), csillogó buborék nincs (faq.whatsapp.com/666767195111959; 11-09-én javítva).',
    javitas: 'Meta AI in WhatsApp: the icon on the Chats tab is a multicolored ring (on some phones pink-and-purple or blue-and-purple); you can also tap the search field at the top of Chats and tap Ask (faq.whatsapp.com/666767195111959). Never describe a blue chat bubble with a sparkle.',
    szovegben: /Meta AI/,
    nyelvek: {
      en: { mind: [], egyik: [/blue (?:icon|circle|bubble)[^.\n]{0,60}sparkle/iu], nem: [alak(['Gemini'], false)] },
      hu: { mind: [], egyik: [/kék (?:kör|ikon|buborék)[^.\n]{0,60}csillag/iu], nem: [alak(['Gemini'], false)] },
      es: { mind: [], egyik: [/(?:icono|círculo|bocadillo) (?:circular )?azul[^.\n]{0,60}destello/iu], nem: [alak(['Gemini'], false)] }
    }
  },
  {
    id: 'alexa-rutin-hangvalasztas',
    leiras: 'Alexa-rutin: „a rutinban válaszd ki Alexa hangját (Matthew, Emma)” — az Amazon rutin-súgójában (esemény + művelet + mentés) rutinonkénti hangválasztás nincs; az „Alexa’s Voice” eszközbeállítás, nem rutin-lépés (amazon.com/gp/help/customer/display.html?nodeId=G2PYLKJN3XVZ55EQ; 11-09-én javítva).',
    javitas: 'Alexa routines: a routine is an event (Add an event) plus actions (Add an action), then Save (Amazon help G2PYLKJN3XVZ55EQ). There is no per-routine voice picker — never tell readers to choose "Alexa\'s Voice", "Matthew" or "Emma" inside a routine.',
    szovegben: /Alexa/,
    nyelvek: {
      en: { mind: [], egyik: [/Alexa['’]s Voice[^.\n]{0,120}(?:Matthew|Emma|routine)/iu, /routine[^.\n]{0,120}Alexa['’]s Voice/iu] },
      hu: { mind: [], egyik: [/(?:Alexa[- ]hang\p{L}*|Alexa['’]s Voice)[^.\n]{0,120}(?:Matthew|Emma|rutin)/iu, /rutin[^.\n]{0,120}(?:Alexa[- ]hang\p{L}*|Alexa['’]s Voice)/iu] },
      es: { mind: [], egyik: [/(?:voz (?:\p{L}+ )?de Alexa|Alexa['’]s Voice)[^.\n]{0,120}(?:Matthew|Emma|rutina)/iu, /rutina[^.\n]{0,120}(?:voz (?:\p{L}+ )?de Alexa|Alexa['’]s Voice)/iu] }
    }
  },
  {
    id: 'alexa-megbeszeles-rogzites',
    leiras: 'Alexa+: „végighallgatja a megbeszélést az Echón, rögzíti, ami elhangzott, és kiszedi a teendőket” — az Amazon szerint az Alexa+ azt jegyzi meg, amit KÉRSZ tőle (Remember This), és a VELE folytatott beszélgetést tudja összefoglalni; megbeszélés-jegyzőkönyvet nem vezet (amazon.com/gp/help/customer/display.html?nodeId=TyCw3gp8fy2WzKtWxi, aboutamazon.com/news/devices/new-alexa-top-features; 11-09-én javítva).',
    javitas: 'Alexa+ does not listen to or record a whole meeting — it only hears what is said to it after the wake word. Describe what Amazon documents instead: "Alexa, remember that…" (Remember This), "Alexa, add … to my to-do list", reminders, and asking Alexa+ to recap your conversation with it and send it to the Alexa app or email.',
    szovegben: /Alexa/,
    nyelvek: {
      en: { mind: [], egyik: [/(?:listen|listens|listening) (?:in )?to (?:your|the) (?:whole |entire )?meeting/iu, /capture what was said/iu], nem: [/(?:does not|doesn['’]t|cannot|can['’]t|won['’]t) (?:listen|record)/iu] },
      hu: { mind: [], egyik: [/(?:végighallgatja|meghallgatja|hallgatja|figyeli) a (?:teljes |egész )?(?:megbeszélés|meeting)/iu, /rögzíti, (?:amit|ami) (?:elhangzott|elhangzik)/iu], nem: [/nem (?:hallgatja|rögzíti|figyeli)/iu] },
      es: { mind: [], egyik: [/escucha(?:r)? (?:tu|la|toda tu|toda la) reunión/iu, /captura(?:r)? lo que se dij/iu], nem: [/no (?:escucha|graba)/iu] }
    }
  },
  {
    id: 'copilot-outlook-negymezos-ikon',
    leiras: 'Copilot az Outlookban: „Copilot gomb egy kis színes, négymezős ikonnal, jobb felül; mobilon a profilikon alatti Apps/Tools menüben” — a Microsoft súgója szerint a Copilot gomb az Outlook-ablak felső részén van (a csevegés munkahelyi/iskolai fiókkal), a levélszál tetején a „Summary by Copilot” doboz, telefonon az eszköztár Copilot ikonja; négymezős ikon nincs, az a Microsoft-/Windows-logó (support.microsoft.com/en-us/copilot-outlook, support.microsoft.com/office/a79873f2-396b-46dc-b852-7fe5947ab640; 11-11-én javítva).',
    javitas: 'Copilot in Outlook: select the Copilot button in the upper part of the Outlook window (the chat needs a work or school account); to summarize a thread, select the Summary by Copilot box at the top of it (it may say Summarize); on iOS and Android, open the thread and tap the Copilot icon in the toolbar (support.microsoft.com/en-us/copilot-outlook). Never describe a four-pane or four-square Copilot icon.',
    szovegben: /Copilot/,
    nyelvek: {
      en: { mind: [], egyik: [/Copilot[^.\n]{0,80}four[- ](?:pane|square|panel|tile)[^.\n]{0,30}icon/iu, /four[- ](?:pane|square|panel|tile)[^.\n]{0,30}icon[^.\n]{0,60}Copilot/iu], nem: [/Windows (?:logo|icon|key|button)/iu] },
      hu: { mind: [], egyik: [/Copilot[^.\n]{0,80}(?:négymezős|négyablakos|négynégyzetes|négy(?:\s|-)(?:mezős|ablakos|négyzetes|paneles))[^.\n]{0,20}ikon/iu], nem: [/Windows[- ](?:logó|ikon|billentyű|gomb)/iu] },
      es: { mind: [], egyik: [/Copilot[^.\n]{0,80}icono[^.\n]{0,30}de cuatro (?:paneles|cuadrados|cuadros|ventanas)/iu], nem: [/(?:logotipo|icono|tecla|botón) de Windows/iu] }
    }
  },
  {
    id: 'github-copilot-proba',
    leiras: 'GitHub Copilot: „fizetős, csak ingyenes próbaidővel/próbaverzióval lehet kipróbálni” — magánszemélyeknek van állandó ingyenes csomag (Copilot Free, havi kerettel), az új Copilot Pro-próbákat a GitHub 2026 áprilisában szüneteltette (docs.github.com/en/copilot/get-started/plans; 11-02-án és 11-21-én javítva).',
    javitas: 'GitHub Copilot has a permanent free plan for individual accounts, Copilot Free, with a limited monthly allowance; paid plans raise the limits (docs.github.com/en/copilot/get-started/plans). Do not describe a Copilot "free trial" — new Copilot Pro trials have been paused since April 2026.',
    szovegben: /GitHub Copilot/,
    nyelvek: {
      en: { mind: [], egyik: [alak(['free trial', '30-day trial', 'trial period'])], nem: [alak(['Copilot Free'], false)] },
      hu: { mind: [], egyik: [alak(['ingyenes próbaverzió', 'ingyenes próbaverziót', 'ingyenes próbaverzióval', 'ingyenes próbaverzióban',
        'ingyenes próbaidő', 'ingyenes próbaidőt', 'ingyenes próbaidőszak', 'ingyenes próbaidőszakot', 'ingyenes próbaidőszakkal', '30 napos próbaidő',
        '30 napos próbaidőszak'])], nem: [alak(['Copilot Free'], false)] },
      es: { mind: [], egyik: [alak(['prueba gratuita', 'periodo de prueba', 'período de prueba', 'prueba de 30 días'])], nem: [alak(['Copilot Free'], false)] }
    }
  },
  {
    id: 'qwen-chat-konzol-widget',
    leiras: 'Qwen: „az Alibaba Cloud konzolban keresd a Qwen Chat szolgáltatást, hozz létre bot-projektet, és tedd ki widgetként a webshopodra” — a Qwen Chat a fogyasztói csevegő (chat.qwen.ai); saját Qwen-alapú asszisztenst az Alibaba Cloud Model Studióban lehet építeni (agent application → Publish), „Qwen Chat” konzol-szolgáltatás és kész webshop-widget nincs (help.aliyun.com/en/model-studio/single-agent-application; 11-11-én az útmutató 301-gyel levéve).',
    javitas: 'Qwen Chat is the consumer chat app at chat.qwen.ai. A custom Qwen-based assistant is built in Alibaba Cloud Model Studio (agent applications, then Publish) — there is no "Qwen Chat" service in the Alibaba Cloud console and no ready-made Qwen Chat widget for online shops, so never write setup steps for one.',
    szovegben: /Qwen/,
    nyelvek: {
      en: { mind: [], egyik: [/console[^.\n]{0,80}["“]?Qwen Chat/iu, /Qwen Chat[^.\n]{0,40}(?:widget|service page)/iu, /widget[^.\n]{0,40}Qwen Chat/iu], nem: [/\b(?:no|not|never|isn['’]t|cannot|can['’]t)\b/iu] },
      hu: { mind: [], egyik: [/konzol[^.\n]{0,80}[„"“]?Qwen Chat/iu, /Qwen Chat[^.\n]{0,40}(?:widget|szolgáltatási oldal|szolgáltatásoldal)/iu], nem: [/\b(?:nem|nincs|sosem)\b/iu] },
      es: { mind: [], egyik: [/consola[^.\n]{0,80}[«"“]?Qwen Chat/iu, /(?:página del servicio|widget de)[^.\n]{0,20}Qwen Chat/iu], nem: [/\b(?:no|nunca)\b/iu] }
    }
  },
  {
    id: 'alexa-household-az-appban',
    leiras: 'Alexa: „az Alexa appban (Devices → fogaskerék) keresd a Your Household / Amazon Household részt, ott kösd össze a felnőtt profilokat, így írhat mindenki ugyanarra a listára” — az Amazon súgója szerint az Amazon Family (régi nevén Household) NEM az Alexa appban kezelhető, a felnőttek alapból csak az Amazon-bevásárlólistát osztják meg, egyéni lista közössé tételéről a súgó nem ír (amazon.com/gp/help/customer/display.html?nodeId=GX3EC6SJYEPVNJKS; 11-11-én javítva).',
    javitas: 'Amazon Household / Amazon Family is not managed in the Alexa app (Amazon help GX3EC6SJYEPVNJKS). Adults in an Amazon Family share the Amazon Shopping List; Amazon does not say custom lists are shared. For a family list, create a custom list (Alexa app: More → Lists & Notes → Create List) and let everyone add to it by speaking to your Echo ("Add [item] to [list name]").',
    szovegben: /Alexa/,
    nyelvek: {
      en: { mind: [], egyik: [/(?:section|settings?|menu|tab|page) (?:called|named|labeled) (?:Your|Amazon) Household/iu, /Amazon Household[^.\n]{0,40}in the Alexa app/iu, /Alexa app[^.\n]{0,40}Household settings/iu], nem: [/(?:aren['’]t|are not|isn['’]t|is not|not) (?:managed )?(?:in|within|inside) the Alexa app/iu] },
      hu: { mind: [], egyik: [/(?:Your|Amazon) Household[^.\n]{0,40}(?:részt|szakaszt|beállítás)/iu, /Amazon Household[^.\n]{0,40}Alexa (?:appban|alkalmazásban)/iu, /Alexa (?:app|alkalmazás)\p{L}*[^.\n]{0,40}háztartási beállítás/iu], nem: [/nem (?:az )?Alexa (?:appban|alkalmazásban)/iu] },
      es: { mind: [], egyik: [/secci[oó]n llamada (?:Tu|Amazon) Household/iu, /Amazon Household[^.\n]{0,40}en la app de Alexa/iu, /app de Alexa[^.\n]{0,40}ajustes del Household/iu], nem: [/no se (?:gestiona|administra)n? (?:en|desde) la app de Alexa/iu] }
    }
  },
  {
    id: 'apple-intelligence-mondatbefejezes',
    leiras: 'Apple Intelligence: „prediktív írás — az iPhone gépelés közben befejezi a mondataidat, a billentyűzet felett három világosszürke buborékban teljes mondatokat ajánl” — ilyen Apple Intelligence-funkció nincs: az Üzenetekben a Smart Reply a KAPOTT üzenetre javasol választ a billentyűzet felett (az Apple szerint csak angolul), a szójavaslat a billentyűzet sima prediktív szövege (support.apple.com/guide/iphone/send-and-reply-to-messages-iph82fb73ba3/ios, support.apple.com/121115; 11-11-én javítva).',
    javitas: 'Apple Intelligence does not finish your sentences as you type a new message. In Messages, Smart Reply suggests replies above the keyboard when you answer a message you received: tap one, edit it, then send (Apple iPhone User Guide, "Send and reply to messages"). Apple lists Smart Reply in Messages as English only. Never describe "predictive writing" bubbles that complete your sentence.',
    szovegben: /Apple Intelligence/,
    nyelvek: {
      // a puszta „predictive writing” név NEM minta: az útmutató `original_title`-je (a régi URL-átirányítás
      // alapja, ezért nem írjuk át) ezt viseli — a tévedés lényegét (buborékok, mondatbefejezés) fogjuk
      en: { mind: [], egyik: [/(?:three|3) (?:light[- ]gr[ae]y )?bubbles/iu, /Apple Intelligence[^.\n]{0,40}finish\w* (?:your|the) sentences?/iu], nem: [/(?:doesn['’]t|does not|won['’]t|can['’]t|cannot)\s+finish/iu] },
      hu: { mind: [], egyik: [/Apple Intelligence prediktív szövegbevitel/iu, /három (?:világos)?szürke buborék/iu, /Apple Intelligence[^.\n]{0,40}befejezz?e a mondat/iu], nem: [/nem fejez(?:i)? be/iu] },
      es: { mind: [], egyik: [/escritura predictiva de Apple Intelligence/iu, /tres burbujas (?:gris|grises)/iu, /Apple Intelligence[^.\n]{0,40}termin\w* (?:tus|las|la|tu) (?:frases?|oraci[oó]n(?:es)?)/iu], nem: [/no termina/iu] }
    }
  },
  {
    // ISMÉTLŐDŐ tévedés: 11-02-án a grok-on-x útmutatóban kézzel javítva (fact_human_note), 12-13-án a
    // summarise-a-long-news-article…-using-grok útmutatóban (en/hu/es) újra — a tény-ellenőrző 12-12-én jelezte.
    id: 'grok-csak-premium-plus',
    leiras: 'Grok: „csak X Premium+ előfizetőknek / az X legmagasabb szintjén érhető el”, „frissíts Premium+-ra” — a Grok ingyenes X-fiókkal is elérhető korlátozott használattal; a fizetős csomagok (ma The X Subscription: Plus, Premium, Super, Ultra) több használatot adnak (docs.grok.com/x-subscription/pricing és /x-premium, docs.grok.com/grok/faq: „Grok\'s free tier limits”; 11-02-án és 12-13-án javítva).',
    javitas: 'Grok is not limited to X Premium+ or "the highest tier": a free X account includes Grok with limited use, and the paid plans of The X Subscription (Plus, Premium, Super, Ultra) add more usage (docs.grok.com/x-subscription). Never tell readers they need Premium+ or must upgrade to the top tier to use Grok.',
    szovegben: /Grok/,
    nyelvek: {
      en: { mind: [alak(['Premium+', 'Premium Plus'])], egyik: [alak(['only', 'exclusively', 'highest tier', 'top tier', 'upgrade'])],
        nem: [alak(['free']), /(?:don['’]t|do not|doesn['’]t|does not|isn['’]t|is not|not)\s+(?:need|require|only|limited)/iu] },
      hu: { mind: [alak(['Premium+', 'Premium Plus'])], egyik: [alak(['csak', 'kizárólag', 'legmagasabb', 'legfelső', 'frissítése', 'frissítsd'])],
        nem: [alak(['ingyenes', 'ingyen', 'nem kell', 'nincs szükség'])] },
      es: { mind: [alak(['Premium+', 'Premium Plus'])], egyik: [alak(['solo', 'sólo', 'únicamente', 'exclusivamente', 'nivel más alto', 'actualizar'])],
        nem: [alak(['gratis', 'gratuita', 'gratuito', 'no necesitas', 'no hace falta'])] }
    }
  },
  // ── 2026-12-26: a „találgató útmutatók” átnézése (user: „javítsd a többit az őrrel együtt”) ──
  {
    id: 'cohere-summarize-megszunt',
    leiras: 'A Cohere „Summarize” sablonja és a „Extractiveness” beállítása — 2025-09-15-én megszűnt (docs.cohere.com/docs/deprecations; 12-26).',
    javitas: 'Cohere retired its Summarize tool (with the Extractiveness setting) in September 2025 — summarize with a normal prompt in the Chat Playground instead.',
    nyelvek: { '*': { mind: [/(?<![\p{L}])Extractiveness(?![\p{L}])|Cohere(?:['’]s)? Summarize (?:Playground|tool|template|endpoint)|Cohere Summarize(?![\p{L}])/u], nem: [MEGSZUNT.en, MEGSZUNT.hu, MEGSZUNT.es] } }
  },
  {
    id: 'cohere-coral-megszunt',
    leiras: 'A Cohere „Coral” webes felülete — 2025-09-15-én megszűnt (docs.cohere.com/docs/deprecations; 12-26).',
    javitas: 'The Coral web interface (coral.cohere.com, chat.cohere.com) was retired in September 2025 — use the Playground in the Cohere dashboard.',
    nyelvek: { '*': { mind: [/(?=.*(?<![\p{L}])Cohere(?![\p{L}]))(?<![\p{L}])Coral(?![\p{L}])|(?=.*(?<![\p{L}])Coral(?![\p{L}])).*(?<![\p{L}])Cohere(?![\p{L}])|(?:chat|coral)\.cohere\.com/u], nem: [MEGSZUNT.en, MEGSZUNT.hu, MEGSZUNT.es] } }
  },
  {
    id: 'grok-fun-mode',
    leiras: 'A Grok „Fun Mode” / „Standard” kapcsolója — a hivatalos leírás nem ismeri, személyiség csak a hangmódban választható (docs.grok.com/grok/faq; 12-26).',
    javitas: 'Grok has no documented "Fun Mode" / "Standard" switch in chat — set the tone in the prompt itself.',
    nyelvek: {
      '*': { mind: [/(?<![\p{L}])(?:Fun [Mm]ode|["“„«]Fun[,.]?["”»] (?:mode|mód|módban|módot))(?![\p{L}])|["“„«]Standard["”»] (?:and|or|és|vagy|y|o)(?: a)? ["“„«]Fun[,.]?["”»]|modo «?Fun»?(?![\p{L}])/u], nem: [MEGSZUNT.en, MEGSZUNT.hu, MEGSZUNT.es] },
      // csak a funkciónév (idézőjelben / nagybetűvel): „szórakoztató módja annak…” és „un modo divertido de…” ártatlan (12-26, élő korpusz-esetek)
      hu: { mind: [/[„“"'‘]Szórakoztató mód(?:ot|ját|ban|hoz)?(?![\p{L}])/u] },
      es: { mind: [/Modo Divertido(?![\p{L}])/u] }
    }
  },
  {
    id: 'claude-code-csak-terminal',
    leiras: 'Claude Code: „terminálon keresztül használható” kizárólagosan — a terminál mellett szerkesztőprogramban, asztali alkalmazásban és böngészőben is elérhető (code.claude.com/docs/en/overview, 12-31).',
    javitas: 'Claude Code is available in the terminal, IDE, desktop app and browser. Do not say it is used through a terminal as if that were the only way, and do not describe its screen unless the source does.',
    szovegben: /Claude Code/u,
    nyelvek: {
      en: { mind: [/(?:it['’]s|is|only) used (?:only )?(?:through|in|from) (?:a|the) [*_]*terminal/iu], nem: [/desktop app|browser|IDE/u] },
      hu: { mind: [/terminál[*_]*(?:on|ban)? (?:keresztül )?(?:használható|használod|fut)/iu], nem: [/böngész|asztali/iu] },
      es: { mind: [/se (?:utiliza|usa) (?:solo )?(?:mediante|desde|en|a través de) (?:un|una|el|la) [*_]*terminal/iu], nem: [/navegador|escritorio/iu] }
    }
  },
  {
    id: 'claude-regi-cim',
    leiras: '„claude.anthropic.com” — nem ez a Claude címe, hanem a claude.ai (support.claude.com; 12-26).',
    javitas: 'The Claude web app is at claude.ai — never write claude.anthropic.com.',
    nyelvek: { '*': { mind: [/claude\.anthropic\.com/i] } }
  },
  {
    id: 'chatgpt-egyeni-utasitas-csak-uj',
    leiras: 'A ChatGPT egyéni utasításai „csak az új beszélgetésekre” hatnak — a már megkezdettek új válaszaira is (help.openai.com/en/articles/8096356; 12-26).',
    javitas: 'Changes to ChatGPT custom instructions apply to new responses in existing conversations too — never say they only work in new chats.',
    nyelvek: {
      en: { mind: [alak(['custom instructions']), /only (?:apply|work)s? (?:to|in|for) [*_]*new[*_]* (?:conversations|chats)/iu] },
      hu: { mind: [/egyéni utasítás/iu, /csak (?:az )?[*_]*új[*_]* beszélgetés/iu] },
      es: { mind: [/instrucciones personalizadas/iu, /(?:solo|sólo|únicamente) (?:se aplican|funcionan) (?:a|en) (?:los |las )?(?:[*_]*nuev[oa]s[*_]* (?:conversaciones|chats)|(?:conversaciones|chats) [*_]*nuev[oa]s)/iu] }
    }
  },
  // ── 2026-12-26, 2. kör (user: „írd át és javítsd mindhármat az őrrel együtt”) ──
  {
    id: 'alexa-szoba-menu-rutin',
    leiras: 'Alexa: a szoba menüjéből nyíló „Add to Routine” — a rutin a More → Routines → Plus úton készül, a több szobás zene a Devices → Plus → Combine Speakers → Multi-Room Music úton (amazon.com/gp/help/customer/display.html?nodeId=GZ5U38E9GGBBWEM8; 12-26).',
    javitas: 'Alexa app: there is no "Add to Routine" option in a room menu. Multi-room music: Devices → Plus → Combine Speakers → Multi-Room Music. Routines: More → Routines → Plus → Add an event → Add an action → Save.',
    szovegben: /Alexa/,
    nyelvek: { '*': { mind: [/Add to Routine(?![\p{L}])/u] }, hu: { mind: [/„?Hozzáadás rutinhoz/iu] }, es: { mind: [/(?:Añadir|Agregar) a (?:la |una )?rutina/iu] } }
  },
  {
    id: 'genmoji-kisallat-foto',
    leiras: 'Genmoji: „kisállatról nem választható fotó, csak szöveggel írható le” — az Apple szerint más dologról, például kisállatról készült fotó is hozzáadható (support.apple.com/guide/iphone/iph4e76f5667; 12-26).',
    javitas: 'Genmoji can start from a photo of a pet, too ("Add a photo of something else, like a pet, nature, or food") — never say pets only work with a text description.',
    szovegben: /Genmoji/,
    nyelvek: {
      en: { mind: [], egyik: [/(?<![\p{L}])pets (?:aren['’]t|are not|can['’]t be|cannot be) (?:selectable|selected|added)/iu, /for pets, (?:you['’]ll )?use a text description instead/iu, /(?<![\p{L}])pets[*_]*, because there['’]s no/iu] },
      hu: { mind: [], egyik: [/(?:háziállatok|kisállatok) nem választhatók/iu, /(?:háziállatoknál|kisállatoknál) szöveges leírást/iu] },
      es: { mind: [], egyik: [/mascotas no se pueden (?:seleccionar|elegir|añadir)/iu, /para mascotas, (?:usarás|usa) una descripción/iu] }
    }
  },
  {
    id: 'vscode-copilot-oldalsav-ikon',
    leiras: 'VS Code: bejelentkezés a „bal oldalsáv Copilot ikonjával” — a belépés a címsor Sign In gombja, az Accounts menü vagy az állapotsor Copilot-ikonja (code.visualstudio.com/docs/setup/copilot; 12-26).',
    javitas: 'VS Code: sign in to Copilot via Sign In in the title bar, the Accounts menu, or the Copilot icon in the Status Bar — not a Copilot icon in the left sidebar.',
    szovegben: /VS Code|Visual Studio Code/,
    nyelvek: {
      en: { mind: [/Copilot[*_]* icon in (?:the )?(?:left )?sidebar/iu] },
      hu: { mind: [/Copilot[*_]* ikon(?:t|ra|nál)? (?:a |az )?(?:bal )?oldal(?:i sáv|sáv)/iu] },
      es: { mind: [/icono de [*_]*Copilot[*_]* en la barra lateral/iu] }
    }
  },
  // ── 2026-12-28 (szeptemberi hírek ↔ hivatalos forrás) ──
  {
    id: 'excel-python-idezojeles-kod',
    leiras: 'Python az Excelben: „=PY("kód")” — a =PY( után (vagy Tab) a cella Python-módba vált, a kódot idézőjel NÉLKÜL kell írni, és Ctrl+Enter futtatja; idézőjelben csak szöveg lenne belőle (support.microsoft.com/en-us/office/get-started-with-python-in-excel-a33fbcbe-065b-41d3-82cf-23d05397f53d; a szeptemberi cikk mind a 3 mintája ilyen volt; 12-28).',
    javitas: 'Python in Excel: type =PY( in a cell, then write the Python code WITHOUT quotation marks around it and press Ctrl+Enter, e.g. xl("A1:D500", headers=True). Never write =PY("...").',
    nyelvek: { '*': { mind: [/=PY\(\s*["'“„‘]/] } }
  },
  {
    id: 'ray-ban-meta-audio-kamera',
    leiras: 'Ray-Ban Meta Audio: „apró kamera van a keretben, videózni is lehet vele” — a Meta bejelentése zenét, hívást és MI-asszisztenst ír, kamerát nem említ (about.fb.com/news/2026/09/introducing-ray-ban-meta-audio-glasses-new-styles-plus-muse; 12-28).',
    javitas: 'Ray-Ban Meta Audio glasses: Meta announced music, podcasts, calls and the AI assistant, and mentions no camera — never say they take photos or videos.',
    szovegben: /Ray-Ban Meta Audio/i,
    nyelvek: {
      en: { mind: [/(?<![\p{L}])tiny camera(?![\p{L}])/iu] },
      hu: { mind: [/(?<![\p{L}])apró kamer(?:a|ával|át)(?![\p{L}])/iu] },
      es: { mind: [/(?<![\p{L}])(?:diminuta|pequeña) cámara(?![\p{L}])/iu] }
    }
  },
  {
    id: 'egyedi-gpt-keszitheto',
    leiras: 'Egyedi GPT (Custom GPT) készítését ajánlja — az OpenAI 2026-12-11-én kivezette (help.openai.com/en/articles/20001519; 12-28 élő cikkben).',
    javitas: 'Custom GPTs were retired on December 11, 2026 — do not tell readers to build one; ChatGPT projects with their own instructions, or skills, do this job.',
    nyelvek: {
      en: { mind: [/(?:build|create|make|set up|configure|use)\s+(?:a|an|your own|your)\s+custom GPTs?(?![\p{L}])/iu], nem: [MEGSZUNT.en] },
      hu: { mind: [/(?:Custom|egyéni|egyedi|saját|személyre szabott) GPT(?![\p{L}\d]|-\d)/iu, alak(['készíts', 'készíthetsz', 'hozz létre', 'létrehozhatsz', 'építs', 'építhetsz', 'állíts be', 'használj'])], nem: [MEGSZUNT.hu] },
      es: { mind: [/(?:crea|crear|creas|configura|configurar|usa|usar) (?:un|tu(?: propio)?) (?:GPT personalizado|Custom GPT)(?![\p{L}])/iu], nem: [MEGSZUNT.es] }
    }
  },
  {
    id: 'classroom-nem-ir-rubrikat',
    leiras: 'A Google Classroom „maga nem készít MI-vel rubrikát” — 2026-08-05 óta a feladat oldalán a Gemini megírja a vázlatot (workspaceupdates.googleblog.com/2026/08/streamlining-rubric-generation-in-Google-Classroom-with-Gemini.html; 12-28).',
    javitas: 'Since August 5, 2026, Gemini can draft a rubric inside Google Classroom, in the Rubrics section of the assignment page.',
    nyelvek: {
      en: { mind: [/Classroom(?: itself)? (?:doesn['’]t|does not|can['’]t|cannot) (?:generate|draft|write|create)(?![\p{L}])[^.]*rubric/iu] },
      hu: { mind: [/Classroom (?:önmagában )?nem (?:készít|ír|generál|hoz létre)(?![\p{L}])[^.]*rubrik/iu] },
      es: { mind: [/Classroom (?:por sí solo )?no (?:genera|redacta|crea|escribe)(?![\p{L}])[^.]*rúbrica/iu] }
    }
  },
  {
    id: 'vids-nem-gomb-a-diakban',
    leiras: 'A Google Vids „nem gomb a Google Diákban” — 2026-08-20 óta a Diák jobb oldali menüjének Record pontja a Vidsszel vesz fel (workspaceupdates.googleblog.com/2026/08/record-presentations-in-google-slides-with-Google-Vids.html; 12-28).',
    javitas: 'Since August 2026, the Record option in the right-hand menu of Google Slides records with Google Vids, for personal Google accounts too.',
    nyelvek: {
      en: { mind: [/(?:not|isn['’]t) a button (?:inside|in) (?:Google )?Slides/iu] },
      hu: { mind: [/nem (?:egy )?gomb a (?:Google )?(?:Slides|Diák)/iu] },
      es: { mind: [/no es un botón (?:dentro de|en) (?:Google Slides|Presentaciones)/iu] }
    }
  },
  {
    id: 'ai-mode-labs-feliratkozas',
    leiras: 'A Google AI Mode-hoz „Google Labs-feliratkozás kell” — már nem, közvetlenül elérhető (google.com/ai; zapier.com/blog/google-ai-mode; 12-28).',
    javitas: 'Google AI Mode no longer needs a Google Labs opt-in — open google.com/ai or the AI Mode tab in Search.',
    szovegben: /AI Mode|MI-mód|AI-mód|Modo IA/u,
    nyelvek: {
      en: { mind: [/(?:opt in|sign up|enroll|join)(?![\p{L}])[^.]*(?<![\p{L}])Labs(?![\p{L}])/iu], nem: [alak(['no longer', "don't have to", "don't need to", 'without'])] },
      hu: { mind: [/(?<![\p{L}])Labs(?![\p{L}])[^.]*(?:kell bekapcsolnod|kell feliratkoznod|kell jelentkezned|be kell kapcsolnod)/iu], nem: [alak(['már nem', 'nem kell'])] },
      es: { mind: [/(?:activarl[ao]|apuntarte|registrarte|inscribirte)(?![\p{L}])[^.]*(?<![\p{L}])Labs(?![\p{L}])/iu], nem: [alak(['ya no', 'no hace falta', 'sin'])] }
    }
  },
  {
    id: 'meet-recordings-regi-mappa',
    leiras: 'A Google Meet a „Meet Recordings” mappába ment — 2026-07-22 óta a „Google Meet” mappába, értekezletenkénti almappákba; a régi neve „Legacy Meet Recordings” (workspaceupdates.googleblog.com/2026/07/google-meet-now-organizes-…; 12-29 élő cikkben).',
    javitas: 'Since July 2026, Google Meet saves recordings, transcripts and notes in a "Google Meet" folder with one subfolder per meeting; the old "Meet Recordings" folder is now "Legacy Meet Recordings" inside it.',
    nyelvek: {
      en: { mind: [/(?:folder called|folder named|saves?|saved|click into|open)(?![\p{L}])[^.]*(?<!Legacy )Meet Recordings/iu], nem: [alak(['before', 'previously', 'used to', 'legacy', 'old', 'older', 'renamed', 'renames'])] },
      hu: { mind: [/(?<!Legacy )Meet Recordings\W{0,4}\s+(?:nevű )?mapp/iu], nem: [alak(['előtt', 'korábban', 'legacy', 'régi', 'régebbi', 'átnevezi', 'átnevezte'])] },
      es: { mind: [/(?:carpeta (?:llamada )?|guarda[^.]*|clic en |dentro de )\W{0,4}Meet Recordings/iu], nem: [alak(['antes', 'legacy', 'antigua', 'antiguas', 'cambia el nombre'])] }
    }
  },
  {
    id: 'gmail-nem-jelzi-a-titkos-masolatot',
    leiras: 'A Gmail „nem jelzi, ha titkos másolatban kaptad a levelet” — 2026-07-30 óta a „Válasz mindenkinek” előtt figyelmeztet, ha a címed nincs a To/CC mezőben (workspaceupdates.googleblog.com/2026/07; 12-29 élő cikkben).',
    javitas: 'Since July 2026, Gmail shows a banner before Reply All when your address is not in the To or CC field (for example when you were BCC\'d).',
    szovegben: /Gmail/u,
    nyelvek: {
      en: { mind: [/(?:don['’]t|does ?n['’]t|do(?:es)?\W{0,3}not\W{0,3})\s*(?:specifically )?(?:flag|tell|warn|show)[^.]*BCC/iu] },
      hu: { mind: [/nem\W{0,3}\s*(?:jelz|figyelmeztet|mutat)[^.]*(?:BCC|titkos másolat)/iu] },
      es: { mind: [/(?<![\p{L}])no\W{0,3}\s*(?:te )?(?:indican?|dicen?|avisan?|advierten?|muestran?)(?![\p{L}])[^.]*(?:CCO|BCC)/iu] }
    }
  },
  {
    id: 'forms-kviz-nem-olvas-fajlt',
    leiras: 'A Gemini a Google Formsban „nem tud fájlból kérdést írni” — 2026-07-30 óta Drive-fájlokra (Docs, Slides, PDF) is lehet hivatkozni (workspaceupdates.googleblog.com/2026/07/use-gemini-in-google-forms-to-quickly-create-a-new-quiz.html; 12-29 élő cikkben).',
    javitas: 'Help me create in Google Forms can use Google Drive files (Docs, Slides, PDFs) that you reference in the prompt as sources for a quiz.',
    szovegben: /Forms|Űrlap|Formularios/u,
    nyelvek: {
      en: { mind: [/Gemini (?:can['’]t|cannot|can not) (?:pull|read|use|take)[^.]*(?:Google Doc|PDF|Slides?)/iu] },
      hu: { mind: [/Gemini nem tud[^.]*(?:Google Doc|PDF|dia)/iu] },
      es: { mind: [/Gemini no puede (?:sacar|leer|usar|extraer)[^.]*(?:Google Doc|PDF|Presentaciones)/iu] }
    }
  },
  {
    id: 'huggingchat-pdf-feltoltes',
    leiras: 'A Hugging Face csevegője (HuggingChat) „bármilyen feltöltött PDF-et elolvas” — nem: a fájlválasztója csak szöveget, JSON-t, XML-t, CSV-t és képet fogad (huggingface.co/chat élőben + github.com/huggingface/chat-ui src/lib/constants/mime.ts; 12-29 egy teljes útmutató épült rá).',
    javitas: 'HuggingChat does not accept PDF uploads (only text, JSON, XML, CSV and images). For PDF questions, name an assistant whose own help page documents PDF upload.',
    szovegben: /Hugging ?(?:Face|Chat)/u,
    nyelvek: {
      en: { mind: [/Hugging ?(?:Face|Chat)/u, /(?<![\p{L}])PDFs?(?![\p{L}])/u, alak(['upload', 'uploads', 'reads', 'drop', 'ask', 'attach'])], nem: [alak(["doesn't", 'does not', "can't", 'cannot', "don't", 'not'])] },
      hu: { mind: [/Hugging ?(?:Face|Chat)/u, /(?<![\p{L}])PDF/u, alak(['feltöltesz', 'feltöltött', 'feltöltheted', 'töltsd', 'töltsd fel', 'elolvas', 'kérdezz', 'behúzni', 'csatold'])], nem: [alak(['nem', 'sem'])] },
      es: { mind: [/Hugging ?(?:Face|Chat)/u, /(?<![\p{L}])PDFs?(?![\p{L}])/u, alak(['subas', 'subes', 'subir', 'sube', 'lee', 'pregunta', 'haz preguntas', 'adjunta'])], nem: [alak(['no'])] }
    }
  },
  {
    id: 'hf-openai-detector',
    leiras: 'A Hugging Face-en az „OpenAI detector” keresése működő MI-szövegdetektort ad — nem: az openai/openai-detector Space le van állítva (PAUSED), a másolatai is szinte mind hibásak (huggingface.co/spaces/openai/openai-detector élőben, 12-29).',
    javitas: 'The "OpenAI detector" Space on Hugging Face is paused. Tell the reader to search the Spaces page for "AI text detector" and choose a card marked Running.',
    szovegben: /Hugging ?Face/u,
    nyelvek: {
      '*': { mind: [/(?<![\p{L}])OpenAI[ -]detector/iu], nem: [alak(['paused', "doesn't", 'no longer', 'leállít', 'leállították', 'nem működik', 'pausado', 'no funciona', 'ya no'])] }
    }
  },
  {
    id: 'hf-space-kitalalt-jel',
    leiras: 'A Hugging Face Space-kártyákon lakat, rakéta vagy „gradio/streamlit” címke mutatja, mi használható — nem: a kártyán állapotcímke van (Running, Running on ZERO, Sleeping, Paused, Runtime error, Build error); a futókhoz nem kell fiók (huggingface.co/spaces élőben, 12-29).',
    javitas: 'Space cards carry a status label (Running, Running on ZERO, Sleeping, Paused, Runtime error, Build error). There is no lock or rocket icon. Tell the reader to pick a card marked Running.',
    szovegben: /Hugging ?Face/u,
    nyelvek: {
      en: { mind: [/(?<![\p{L}])(?:lock icon|locked Spaces?|rocket[^.]{0,12} icon|gradio[^.]{0,8} or [^.]{0,4}streamlit)/iu] },
      hu: { mind: [/(?<![\p{L}])(?:lakat ikon|lakatikon|lakatos Space|zárolt Space|rakéta[^.]{0,12} ikon|gradio[^.]{0,8} vagy [^.]{0,8}streamlit)/iu] },
      es: { mind: [/(?<![\p{L}])(?:icono de(?: un)? candado|icono de cohete|icono[^.]{0,20} cohete|Spaces bloqueados|gradio[^.]{0,8} o [^.]{0,4}streamlit)/iu] }
    }
  },
  {
    id: 'qwen-kitalalt-felirat',
    leiras: 'A Qwen Chat kitalált feliratai: „Ask Qwen anything”, „Message Qwen”, „Send a message to Qwen…”, „Show full route” link, „More suggestions” gomb — a mezőben „Ask Qwen” áll, a többi nem létezik (chat.qwen.ai élőben, 12-29).',
    javitas: 'The Qwen Chat message box says "Ask Qwen". Real labels: New Chat, Log in, Sign up, the + menu (Upload attachment, Web search), Auto/Thinking/Fast. Never invent other button or placeholder names.',
    szovegben: /Qwen/u,
    nyelvek: {
      en: { mind: [/Ask Qwen anything|[“„"*]Message Qwen[”"*…]|Message Qwen (?:or|vagy) |Send a message to Qwen(?:…|\.\.\.)|[“"*]Show full route|[“"*]More suggestions[”"*]/iu] },
      hu: { mind: [/Ask Qwen anything|[“„"*]Message Qwen[”"*…]|Message Qwen (?:or|vagy) |Send a message to Qwen(?:…|\.\.\.)|[“„"*](?:Show full route|More suggestions|Teljes útvonal megjelenítése|További javaslatok)/iu] },
      es: { mind: [/Ask Qwen anything|[“„"*«](?:Message Qwen|Escribe a Qwen)[”"*…»]|Send a message to Qwen(?:…|\.\.\.)|[“"*«](?:Show full route|More suggestions|Mostrar (?:la )?ruta completa|Más sugerencias)/iu] }
    }
  },
  {
    id: 'qwen-telefonos-fiok',
    leiras: 'Qwen-fiókhoz telefonszám, jelszó vagy Alibaba-fiók kell — nem: e-mail-cím és ellenőrző kód, vagy Google-, GitHub-, Apple-belépés; a csevegőoldal fiók nélkül is megnyílik (chat.qwen.ai regisztrációs oldala élőben, 12-29).',
    javitas: 'Qwen Chat opens without an account. Sign up works with an email address and a verification code, or with Google, GitHub, or Apple. It does not need a phone number or an Alibaba account.',
    szovegben: /Qwen/u,
    nyelvek: {
      en: { mind: [/An Alibaba account, which|Qwen account[^.]{0,20}\([^)]*phone number|(?:phone number)[^.]{0,60}(?:free )?Qwen account|email address or phone number, verifying/iu] },
      hu: { mind: [/Alibaba-fiók, amit|Qwen-fiók[^.]{0,20}\([^)]*(?:chat\.qwen\.ai)?[^)]*telefonszám|telefonszám[^.]{0,80}Qwen fiók|telefonszámod megadását, annak/iu] },
      es: { mind: [/cuenta de Alibaba, que|cuenta (?:gratuita )?de Qwen[^.]{0,20}\([^)]*número de teléfono|número de teléfono[^.]{0,90}cuenta (?:gratuita )?de Qwen|número de teléfono, verificarlo/iu] }
    }
  },
  {
    id: 'qwen-nincs-webes-kereses',
    leiras: 'A Qwen nem tud friss adatot keresni — tud: az üzenetmező melletti + menüben van Web search (webes keresés), fiók nélkül is választható (chat.qwen.ai élőben, 12-29).',
    javitas: 'Qwen Chat has a Web search option in the + menu next to the message box. Do not say Qwen cannot search the web; say the reader should turn Web search on for current facts and check the sources.',
    szovegben: /Qwen/u,
    nyelvek: {
      en: { mind: [/Qwen[^.]{0,110}(?:is not a live search engine|(?:can't|cannot|doesn't|does not) (?:search|browse) the (?:web|internet))/iu] },
      hu: { mind: [/Qwen[^.]{0,110}(?:nem (?:egy )?élő keresőmotor|nem (?:tud|képes) (?:keresni )?(?:a weben|az interneten))/iu] },
      es: { mind: [/Qwen[^.]{0,110}(?:no es un buscador conectado|no puede buscar en (?:la web|internet))/iu] }
    }
  },
  {
    id: 'qwen-kiskoru-pelda',
    leiras: 'Qwen-útmutató kiskorú diáknak szóló példával (9. évfolyam) — a Qwen feltételei szerint a felhasználó legalább 18 éves (qwen.ai/termsservice, 2026-09-10-től); a példa felnőtt tanulóról szóljon.',
    javitas: 'Qwen terms require users to be at least 18 (or older where local law says so). Use adult learners in Qwen examples and state the age limit; never a school-grade pupil.',
    szovegben: /Qwen/u,
    nyelvek: {
      en: { mind: [/Qwen[^.]{0,60}(?:I'm|I am)[^.]{0,40}(?:Year \d{1,2}|\d{1,2}(?:th|st|nd|rd)[- ]grade)(?![\p{L}\d])/iu] },
      hu: { mind: [/Qwen[^.]{0,30}(?<!\d)\d{1,2}\. ?(?:osztályos|évfolyamos|osztály|évfolyam)/iu] },
      es: { mind: [/Qwen[^.]{0,80}(?:\d{1,2}\.?º (?:curso|grado|de ESO)|noveno (?:curso|grado|año)|\d{1,2}\.?º? de (?:la )?ESO)/iu] }
    }
  },
  {
    id: 'gemini-tobb-mint-10-fajl',
    leiras: 'A Geminihez egyszerre 10–20 fotót csatoltat — egy üzenethez legfeljebb 10 fájl csatolható (support.google.com/gemini/answer/14903178, 12-29).',
    javitas: 'Gemini Apps accept up to 10 files in one prompt. Never tell the reader to attach more than 10 photos or files at once.',
    szovegben: /Gemini/u,
    nyelvek: {
      en: { mind: [/(?<!\d)10 ?(?:to|–|-) ?(?:1[1-9]|[2-9]\d) photos|groups of 10 ?(?:to|–|-) ?20/iu] },
      hu: { mind: [/(?<!\d)10 ?[–-] ?(?:1[1-9]|[2-9]\d) (?:fotót|képet|darabos)/iu] },
      es: { mind: [/(?<!\d)10 ?(?:a|–|-) ?(?:1[1-9]|[2-9]\d) (?:fotos|imágenes)|grupos de 10 ?(?:a|–|-) ?20/iu] }
    }
  },
  {
    id: 'gemini-kutatas-lapzaras',
    leiras: 'A Gemini Deep Research közben nem szabad bezárni a lapot, mert elvész a munka — nem igaz: ki lehet lépni a csevegésből, a Gemini értesít, ha kész a jelentés (support.google.com/gemini/answer/15719111, 12-29).',
    javitas: 'While Gemini Deep Research runs, the reader can leave the chat; Gemini notifies them when the report is ready. Never say that closing the tab loses the work.',
    szovegben: /Deep Research/u,
    nyelvek: {
      en: { mind: [/(?:do not|don't|never) close the (?:tab|browser|window)|closing the tab while (?:the )?research/iu] },
      hu: { mind: [/ne zárd be a (?:fület|lapot|böngészőt)|bezárni a fület, amíg fut a kutatás/iu] },
      es: { mind: [/no cierres la (?:pestaña|ventana)|cerrar la pestaña mientras la investigación/iu] }
    }
  },
  {
    id: 'gemini-jegyzetfuzet-csak-iskolaknak',
    leiras: 'A Gemini jegyzetfüzetei csak diákoknak, oktatóknak és munkahelyi fiókoknak érkeznek — nem: személyes Google-fiókkal is elérhetők, fokozatosan; az EGT-ben kézzel kell összekapcsolni (support.google.com/gemini/answer/16972047, 12-29).',
    javitas: 'Notebooks in Gemini Apps are rolling out gradually to signed-in users, not only to students, educators, or workplace accounts. In the European Economic Area, Gemini Notebook must be connected manually.',
    szovegben: /Notebook/u,
    nyelvek: {
      en: { mind: [/Notebooks? as rolling out to students|Notebooks?[^.]{0,40}(?:only for|only available to) (?:students|schools)/iu] },
      hu: { mind: [/Notebook\p{L}* fokozatosan válnak elérhetővé diákok|(?:Notebook|jegyzetfüzet)\p{L}*[^.]{0,40}csak (?:diákoknak|iskoláknak)/iu] },
      es: { mind: [/Notebooks? de Gemini se están ofreciendo gradualmente a estudiantes|(?:Notebooks?|cuadernos?)[^.]{0,40}solo (?:para|a) estudiantes/iu] }
    }
  },
  {
    id: 'gemini-teljes-bankkivonat',
    leiras: 'Teljes bankkivonat feltöltése a Geminibe — a Google azt kéri, hogy bizalmas adatot ne adjunk meg, mert a csevegések egy részét emberek is átnézik (support.google.com/gemini/answer/13594961, 12-29); csak név, cím és számlaszám nélküli sorokat másoltassunk be.',
    javitas: 'Never tell the reader to upload a full bank statement to an AI chat. Google asks users not to enter confidential information. Have them paste only cleaned lines (date, description, amount) without name, address, account or card number.',
    szovegben: /Gemini/u,
    nyelvek: {
      en: { mind: [/(?:can |— |^)upload (?:a|your|this month's) (?:monthly )?bank statement/iu] },
      hu: { mind: [/(?:^|— |– |Geminit, )(?:töltsd fel|feltöltheted) (?:a |az |egy )?(?:havi |e havi )?(?:bank|bankszámla|számla)kivonat/iu] },
      es: { mind: [/(?:Puedes subir|— Sube|^Sube) (?:un|tu|el) (?:estado de cuenta|extracto)/iu] }
    }
  },
  {
    id: 'gemini-kep-fizetos',
    leiras: 'A Gemini képkészítése csak fizetős csomaggal érhető el — nem: csomag nélkül is megy, bejelentkezve; készíteni 13, szerkeszteni 18 éves kortól lehet (support.google.com/gemini/answer/14286560, 12-29).',
    javitas: 'Creating and editing images in Gemini Apps works without a paid plan. The user must be signed in, 13+ to create images and 18+ to edit them. Never name a missing paid plan as the usual reason.',
    szovegben: /Gemini/u,
    nyelvek: {
      en: { mind: [/image (?:creation|generation|features)[^.]{0,90}(?:behind|require|need)s? a paid/iu], nem: [/(?:most|more|extra) image/iu] },
      hu: { mind: [/(?:képgenerálás|képkészítés|képfunkció)\p{L}*[^.]{0,90}fizetős/iu], nem: [/legtöbb kép|több kép/iu, alak(['nélkül'])] },
      es: { mind: [/(?:creación|generación|funciones) de (?:imágenes|imagen)[^.]{0,120}plan de pago/iu], nem: [/(?:más|mayor\p{L}*) (?:generaciones|imágenes)/iu, alak(['sin'])] }
    }
  },
  {
    id: 'gemini-kep-visszajelzes',
    leiras: 'A Gemini nem látja a képre adott visszajelzést, mindig új üzenetben kell átírni a teljes promptot — nem igaz: ugyanabban a csevegésben szerkeszti tovább a képet, és van képszerkesztője is (support.google.com/gemini/answer/14286560, 12-29).',
    javitas: 'Gemini can keep editing the image it just made: describe the change in the same chat, or tap the image to open the editor. Never say it cannot use feedback on an image.',
    szovegben: /Gemini/u,
    nyelvek: {
      en: { mind: [/(?:doesn't|does not|can't|cannot) "?see"? your feedback|image generation is one-shot/iu] },
      hu: { mind: [/nem [„"]?látja["”]? a visszajelzésed/iu] },
      es: { mind: [/no [«"“]?ve["»”]? tu feedback/iu] }
    }
  },
  {
    id: 'tablazat-masodperc-24',
    leiras: 'A Google Táblázatokban a másodpercben megadott időtartamot 24-gyel kell szorozni — hibás: a táblázat az időt a nap törtrészeként tárolja, a 24-es szorzó ebből csinál órát, a másodpercet 3600-zal kell osztani (support.google.com/docs/answer/3093669, 12-29).',
    javitas: 'Multiplying by 24 turns a spreadsheet time value (a fraction of a day) into hours. It does not convert seconds; divide seconds by 3600. Simplest: keep hours as plain numbers and use =SUM().',
    nyelvek: {
      en: { mind: [/in seconds,? (?:first )?multiply by 24/iu] },
      hu: { mind: [/másodpercben[^.]{0,30}szoroz\p{L}* (?:meg )?24/iu] },
      es: { mind: [/en segundos,? (?:primero )?multiplica por 24/iu] }
    }
  },
  {
    id: 'velemeny-kitalalt-reszlet',
    leiras: 'Szűkszavú vevői véleményt a vállalkozó saját részletekkel egészítsen ki — tilos: az ajánlás nem torzíthatja a vevő véleményét vagy tapasztalatát (ecfr.gov, 16 CFR 255.1, 12-29).',
    javitas: "Never tell the reader to add their own details or praise to a customer review or testimonial. It may be shortened or lightly edited, but must keep the customer's real opinion; ask the customer for more details and for permission.",
    szovegben: /review|testimonial|vélemény|ajánlás|reseña|testimonio/iu,
    nyelvek: {
      en: { mind: [/review is (?:sparse|short|brief)[^.]{0,20}add [^.]{0,80}detail[^.]{0,60}yourself/iu] },
      hu: { mind: [/vélemény (?:szűkszavú|rövid)[^.]{0,20}(?:te magad )?(?:adj|tegyél|írj) hozzá[^.]{0,60}részlet/iu] },
      es: { mind: [/reseña[^.]{0,20}es (?:escasa|corta|breve)[^.]{0,10}añade [^.]{0,60}detalles/iu] }
    }
  },
  {
    id: 'gemini-uj-csevegeshez-kijelentkezes',
    leiras: 'Új Gemini-csevegéshez ki kell jelentkezni, mert az törli a régit — nem igaz: a Menü alatt ott az Új csevegés, a kijelentkezés nem töröl csevegést (support.google.com/gemini/answer/13275745, 12-29).',
    javitas: 'To start a new Gemini chat, open the menu and choose New chat. Signing out does not clear chats, so never suggest it for that.',
    szovegben: /Gemini/u,
    nyelvek: {
      en: { mind: [/(?:logging|signing) out and back in,? which also clears/iu] },
      hu: { mind: [/kijelentkezni, majd újra belépni[^.]{0,20}(?:alaphelyzet|töröl)/iu] },
      es: { mind: [/cerrar sesión y volver a entrar[^.]{0,20}borrar/iu] }
    }
  },
  {
    id: 'alexa-plus-folyamatos-elso-lepes',
    leiras: 'Az Alexa+-nál első lépésként be kell kapcsolni a Follow-Up Mode-ot — nem: az Alexa+-ba belépéskor magától bekapcsol, csak ellenőrizni kell (amazon.com/gp/help/customer/display.html?nodeId=G202201630, 12-29).',
    javitas: 'Follow Up Mode is turned on automatically when someone joins Alexa+. Never make turning it on a required step; tell the reader how to check it if the signal is missing.',
    szovegben: /Alexa\+/u,
    nyelvek: {
      en: { mind: [/^\s*#{0,3}\s*Step \d+ — (?:Turn on|Enable|Activate) Follow[- ]Up Mode/imu] },
      hu: { mind: [/lépés [—–] Kapcsold be a[^\n]{0,40}Follow[- ]Up Mode/iu] },
      es: { mind: [/Paso \d+ — Activa [^\n]{0,40}Follow[- ]Up Mode/iu] }
    }
  },
  {
    id: 'alexa-hangtanitas-kitalalt-gomb',
    leiras: 'Alexa-hangprofil: „Set up voice recognition” / „Teach Alexa your voice” gomb — kitalált; a menüpont neve Voice ID (More → Settings → Account Management → Your Profile), vagy szóban „learn my voice” (amazon.com/gp/help/customer/display.html?nodeId=GYY4637XC2STFL9R, 12-29).',
    javitas: 'Alexa voice profiles: say "Alexa, learn my voice" or open More > Settings > Account Management > Your Profile > Voice ID. There is no "Set up voice recognition" or "Teach Alexa your voice" button.',
    szovegben: /Alexa/u,
    nyelvek: {
      en: { mind: [], egyik: [/(?:button|option|tap|select)[^.\n]{0,40}(?:Set up voice recognition|Teach Alexa your voice)/iu] },
      hu: { mind: [], egyik: [/(?:Hangfelismerés beállítása|Alexa megtanítása a hangodra)[^.\n]{0,50}(?:gomb|lehetőség|koppint)/iu] },
      es: { mind: [], egyik: [/(?:botón|opción|toca|selecciona)[^.\n]{0,40}(?:Configurar el reconocimiento de voz|Enseñar a Alexa tu voz)/iu] }
    }
  },
  {
    id: 'alexa-rutin-muveletkorlat',
    leiras: 'Az Alexa-rutinba legfeljebb kb. tíz (5–8) művelet fér — kitalált szám, az Amazon súgója nem ír ilyen korlátot, csak azt, hogy több művelet is hozzáadható (amazon.com/gp/help/customer/display.html?nodeId=G2PYLKJN3XVZ55EQ, 12-29).',
    javitas: 'Amazon gives no maximum number of actions for an Alexa routine. Do not state one; simply suggest starting small.',
    szovegben: /Alexa/u,
    nyelvek: {
      en: { mind: [], egyik: [/(?:under|up to|maximum of|limit of) (?:about )?(?:ten|10) actions/iu, /aim for 5[–-]8 actions/iu] },
      hu: { mind: [], egyik: [/(?:tíz|10) művelet alatt/iu, /tartsd 5[–-]8 műveletnél/iu] },
      es: { mind: [], egyik: [/por debajo de (?:unas )?(?:diez|10) acciones/iu, /apunta a 5[–-]8 acciones/iu] }
    }
  },
  {
    id: 'alexa-ai-routines-menu',
    leiras: '„Alexa+ Routines” / „AI Routines” menüpont az Alexa appban — kitalált; a menüpont neve Routines, a More alatt (amazon.com/gp/help/customer/display.html?nodeId=G2PYLKJN3XVZ55EQ, 12-29).',
    javitas: 'The Alexa app menu item is called Routines (More > Routines). There is no "Alexa+ Routines" or "AI Routines" entry.',
    szovegben: /Alexa/u,
    nyelvek: { '*': { mind: [], egyik: [/["“„«](?:Alexa\+|AI) (?:Routines|Rutinok|Rutinas)["”»]/iu, /["“„«]Rutinas (?:de )?(?:Alexa\+|IA)["”»]/iu] } }
  },
  {
    id: 'alexa-lista-megosztas-gomb',
    leiras: 'Az Alexa-lista beállításaiban megosztási vagy háztartási lehetőség — az Amazon súgója nem ír ilyet: a lista a fiókhoz tartozik, és bárki használhatja, aki az Echóhoz beszél (amazon.com/gp/help/customer/display.html?nodeId=GL3D8AJQSSRGTY8B, 12-29).',
    javitas: 'Amazon documents no sharing or household switch in an Alexa list. The list belongs to the account the Echo is signed in to; everybody at home uses it by talking to that Echo.',
    szovegben: /Alexa/u,
    nyelvek: {
      en: { mind: [/list['’]s settings for a sharing/iu] },
      hu: { mind: [/lista beállításai között a megosztási/iu] },
      es: { mind: [/opción para compartirla[^.;]{0,40}configuración de la lista/iu] }
    }
  },
  {
    id: 'utmutato-nem-latott-gombok',
    leiras: 'Az útmutató bevallja, hogy nem látta a gombokat („naming buttons we haven’t seen”) — ilyen mondat nem mehet ki: a hivatalos súgó gombneveit kell megadni, vagy a lépést ki kell hagyni (gyökér: súgó nélkül írt útmutató; pl. amazon.com/gp/help/customer/display.html?nodeId=G2PYLKJN3XVZ55EQ, 12-29).',
    javitas: 'Never tell the reader that button names are unknown or unseen. Use the labels from the official help page, or leave the step out.',
    nyelvek: {
      en: { mind: [/buttons? we (?:haven['’]t|have not) seen/iu] },
      hu: { mind: [/mintsem konkrét gombneveket találna ki/iu] },
      es: { mind: [/botones que no hemos visto/iu] }
    }
  },
  {
    id: 'alexa-drop-in-hanguzenet',
    leiras: 'A „Drop In” a hangüzenet régebbi parancsa, és ugyanúgy működik — nem: a Drop In élő, kétirányú hívás; otthonra a közlemény („announce”), másik háztartásba az üzenet („message”) való (amazon.com/gp/help/customer/display.html?nodeId=GKACGU9SSBEYA2TX, 12-29).',
    javitas: 'Drop In is a live two-way call, not an older name for a voice message. For one-way messages at home use "Alexa, announce…" or "tell [name] to…"; for another household use "Alexa, message [contact]".',
    szovegben: /Alexa/u,
    nyelvek: {
      en: { mind: [/(?:older|old) ["“]?Drop In["”]? (?:command|wording)/iu] },
      hu: { mind: [/(?:korábbi|régebbi|régi) [„"“]?Drop In["”]? (?:parancs|szövegez)/iu] },
      es: { mind: [/antigu[oa] (?:comando|fórmula) [«"“]?Drop In/iu] }
    }
  },
  {
    id: 'alexa-plus-meg-terjed',
    leiras: 'Az Alexa+ „még fokozatosan terjed / hullámokban érkezik” az USA-ban — elavult: elérhető, a Prime része, és ingyenes korlátozott változata is van (amazon.com/gp/help/customer/display.html?nodeId=ThMoqlWUxfrKndkiRr, 12-29).',
    javitas: 'Alexa+ is available in the US (included with Prime, with a limited free version). Do not say it is still rolling out or arriving in waves; for device limits point to Amazon\'s compatibility list.',
    szovegben: /Alexa\+/u,
    nyelvek: {
      en: { mind: [/Alexa\+/u], egyik: [/(?:is|are) still (?:rolling out|reaching devices in waves)/iu, /rolling out to accounts gradually/iu] },
      hu: { mind: [/Alexa\+/u], egyik: [/még fokozatosan terjed/iu, /hullámokban jut/iu, /fokozatosan érhető el a fiók/iu] },
      es: { mind: [/Alexa\+/u], egyik: [/todavía se está despl/iu, /llegando a los dispositivos por oleadas/iu, /activando en las cuentas de forma gradual/iu] }
    }
  },
  {
    id: 'alexa-plus-nincs-recept',
    leiras: 'Az Alexa+-nak nincs receptfunkciója, csak szöveget olvas fel — nem igaz: az alexa.com-on link alapján menti a receptet, és az Echo Show-n lépésenként végigvezet (aboutamazon.com/news/devices/alexa-plus-web-ai-assistant, 12-29).',
    javitas: 'Alexa+ does have recipe features: give it a recipe link at alexa.com, save it to the recipe library, and an Echo Show guides you step by step and sets timers. Never say there is no recipe mode.',
    szovegben: /Alexa\+/u,
    nyelvek: {
      en: { mind: [/no dedicated recipe (?:feature|mode)/iu] },
      hu: { mind: [/(?:nincs|nincsen)[^.]{0,25}dedikált recept(?:funkció|mód)/iu] },
      es: { mind: [/no (?:hay una función específica|tiene un modo(?: específico| dedicado)?) de recetas/iu] }
    }
  },
  {
    id: 'alexa-jegyzet-cimke',
    leiras: 'Az Alexa-jegyzetet („memo”) külön paranccsal címkézni kell, hogy később meglegyen — kitalált: a Remember This funkció a téma alapján találja meg („what do you remember about…”) (amazon.com/gp/help/customer/display.html?nodeId=TyCw3gp8fy2WzKtWxi, 12-29).',
    javitas: 'Alexa+ notes work through Remember This: "Alexa, remember that…", then "What do you remember about…?". There is no "label that memo" command; put the topic into the sentence itself.',
    szovegben: /Alexa/u,
    nyelvek: {
      en: { mind: [/label that memo/iu] },
      hu: { mind: [/címkézd (?:ezt|fel ezt) a (?:hang)?jegyzetet/iu] },
      es: { mind: [/etiqueta esa nota/iu] }
    }
  },
  {
    id: 'alexa-tv-kitalalt-kapcsolok',
    leiras: 'Alexa és tévé: „Enable voice control” beállítás és „Supported Apps” lista az Alexa appban — kitalált; a valódi út: More → Settings → TV & Video → Fire TV → Link Your Alexa Device (amazon.com/gp/help/customer/display.html?nodeId=G7JTYZL789TQJHKV, 12-29).',
    javitas: 'To control a TV with Alexa: More > Settings > TV & Video > Fire TV > Link Your Alexa Device, or for other brands More > + > Devices > TV. There is no "Enable voice control" switch or "Supported Apps" list.',
    szovegben: /Alexa/u,
    nyelvek: {
      en: { mind: [], egyik: [/look for Enable voice control/iu, /under Supported Apps/iu] },
      hu: { mind: [], egyik: [/Enable voice control[^.\n]{0,40}beállítás/iu, /Supported Apps[^.\n]{0,20}rész/iu] },
      es: { mind: [], egyik: [/opción Activar control por voz/iu] }
    }
  },
  {
    id: 'alexa-beszelj-nyelven-ot-percig',
    leiras: '„Alexa, speak Spanish for the next five minutes” — kitalált, időre szóló fordító mód; a dokumentált kérés: „how do I say … in …”, híváshoz a Call Translation (amazon.com/gp/help/customer/display.html?nodeId=TuqBsO3mAfAzv53pCC, 12-29).',
    javitas: 'There is no timed translation mode in Alexa. Use "Alexa, how do I say [phrase] in [language]?" each time; for calls there is Call Translation.',
    szovegben: /Alexa/u,
    nyelvek: {
      en: { mind: [/speak \p{L}+ for the next \p{L}+ minutes/iu] },
      hu: { mind: [/beszélj \p{L}+ul a következő \p{L}+ percben/iu] },
      es: { mind: [/(?:speak \p{L}+ for the next \p{L}+ minutes|habla \p{L}+ durante los próximos)/iu] }
    }
  },
  {
    id: 'claude-projekt-csomagfuggo',
    leiras: 'Claude: „a Projects a csomagodtól függ / a csomagod nem tartalmazza” — nem igaz: a projektek minden csomagban, az ingyenes fiókban is elérhetők, ott legfeljebb öt (support.claude.com/en/articles/9519177, 12-29).',
    javitas: 'Claude projects are available to all users, including free accounts (up to five projects on Free). Do not say Projects may depend on the plan or may be missing from it.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/Projects?/u], egyik: [/Projects?,? which may depend on your plan/iu, /plan that includes Projects/iu, /Projects?[^.\n]{0,40}(?:only on|requires?) (?:a )?paid/iu] },
      hu: { mind: [/Project|projekt/u], egyik: [/Projects?, amely a csomagodtól/iu, /csomagod van, amely tartalmazza a Projects/iu] },
      es: { mind: [/Project|proyecto/iu], egyik: [/Projects?, que puede depender de tu plan/iu, /plan que incluye Projects/iu] }
    }
  },
  {
    id: 'claude-uj-chat-tiszta-lap',
    leiras: 'Claude: „minden új beszélgetés tiszta lappal indul” — elavult: a memória a személyes csomagokban alapból be van kapcsolva; szó szerinti utasítást viszont a projekt utasításai közé kell menteni (support.claude.com/en/articles/11817273, 12-29).',
    javitas: 'Claude memory is on by default on Free, Pro, Max, and Ultra, so a new chat does not start from zero. For word-for-word steps, save them as project instructions or a file in the project.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/(?:each|every) new chat starts (?:fresh|from scratch|from zero)/iu] },
      hu: { mind: [/minden új (?:csevegés|beszélgetés|chat) tiszta lappal indul/iu] },
      es: { mind: [/cada (?:chat nuevo|nuevo chat|conversación nueva|nueva conversación) empieza desde cero/iu] }
    }
  },
  {
    id: 'claude-telefon-kotelezo',
    leiras: 'Claude-regisztráció: „kérheti a telefonszámodat” — nem lehetőség, hanem kötelező, kihagyhatatlan lépés minden új fióknál, és internetes vagy vezetékes szám nem jó (support.claude.com/en/articles/8287232, 12-29).',
    javitas: 'New Claude accounts must verify a phone number by text message; the step cannot be skipped, and VoIP numbers and landlines are not accepted. Do not write that Claude "may" ask for it.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/Claude may (?:also )?ask you to verify (?:a|your) phone/iu] },
      hu: { mind: [/Claude azt is kérheti, hogy (?:a )?telefonszám/iu] },
      es: { mind: [/Claude también puede pedirte que verifiques (?:un|tu) número de teléfono/iu] }
    }
  },
  {
    id: 'claude-mezofelirat',
    leiras: 'Claude: találgatott felirat az üzenetmezőn („Message Claude…”, „Ask Claude anything”, „Type your message here”) — a súgó nem ír ilyen feliratot, a mező szövege változik; elég annyi, hogy üzenetmező (support.claude.com/en/articles/8114491, 12-29).',
    javitas: 'Do not quote placeholder text inside Claude\'s message box ("Message Claude…", "Ask anything", "Type your message here"). Just call it the message box.',
    szovegben: /Claude/u,
    nyelvek: {
      '*': { mind: [], egyik: [/["„“«]Message Claude/iu, /["„“«]Ask Claude anything/iu, /["„“«]Type your message here/iu] },
      en: { mind: [/Open Claude[^.\n]{0,160}["“]Ask anything/iu] },
      hu: { mind: [/Claude[^.\n]{0,200}„Kérdezz bármit/iu] },
      es: { mind: [/Claude[^.\n]{0,200}[«"“]Ask anything/iu] }
    }
  },
  {
    id: 'claude-code-magatol-dolgozik',
    leiras: 'Claude Code: „általában engedélyt kér, mielőtt fájlt módosít vagy áthelyez” — elavult és veszélyes: az alap ma az Auto mód, amely kérdés nélkül dolgozik; előbb Manual módra kell váltani (code.claude.com/docs/en/permission-modes, 12-29).',
    javitas: 'Claude Code now starts in Auto mode in most setups and acts without asking. A guide that touches files must first tell the reader to switch to Manual mode (mode selector in the desktop app, Shift+Tab in the terminal).',
    szovegben: /Claude Code/u,
    nyelvek: {
      en: { mind: [/Claude Code (?:usually|normally|always) asks (?:for )?(?:your )?permission before/iu] },
      hu: { mind: [/Claude Code (?:általában|mindig|alapból) engedélyt kér, mielőtt/iu] },
      es: { mind: [/Claude Code (?:normalmente|siempre|suele) (?:te )?(?:pedirá|pide|pedir) permiso antes/iu] }
    }
  },
  {
    id: 'claude-code-csak-egy-mappa',
    leiras: 'Claude Code: „csak azt a mappát látja, amelyben megnyitod” — nem biztonsági határ: a mappán belül kérdés nélkül olvas, de azon kívül is olvashat, hacsak külön beállítás nem tiltja (code.claude.com/docs/en/permission-modes, 12-29).',
    javitas: 'Do not promise that Claude Code can only see the folder it was opened in. It reads inside that folder without asking and can also reach files outside it. Tell readers to test on a copy and keep a backup.',
    szovegben: /Claude Code/u,
    nyelvek: {
      en: { mind: [/can only see the folder you open it in/iu] },
      hu: { mind: [/csak azt a mappát látja, amelyben megnyitod/iu] },
      es: { mind: [/solo puede (?:ver|acceder a) la carpeta (?:en la que|donde) l[ao] abr/iu] }
    }
  },
  {
    id: 'claude-artifact-nem-mentodik',
    leiras: 'Claude: „az artifact nem mentődik automatikusan, ha bezárod a lapot” — nem igaz: minden artifact a fiókba mentődik, és a claude.ai/artifacts oldalon (Your library) később is megvan (support.claude.com/en/articles/17153992, 12-29).',
    javitas: 'Claude artifacts are saved automatically to the account and can be found at claude.ai/artifacts (Your library on personal plans). Do not say they are lost when the tab closes or a new chat starts.',
    szovegben: /artifact|artefacto/iu,
    nyelvek: {
      en: { mind: [/your (?:creation|artifact) (?:won['’]t|will not) be saved automatically/iu] },
      hu: { mind: [/(?:alkotásod|artifact(?:od)?) nem mentődik automatikusan/iu] },
      es: { mind: [/tu (?:creación|artefacto|artifact) no se guardará automáticamente/iu] }
    }
  },
  {
    id: 'claude-nem-lat-kepet',
    leiras: 'Claude: „szöveggel dolgozik, nem képekkel, képernyőképet ne illessz be” — nem igaz: JPEG, PNG, GIF és WebP képet is olvas, és a legfeljebb 100 oldalas PDF ábráit is látja (support.claude.com/en/articles/8241126, 12-29).',
    javitas: 'Claude reads images (JPEG, PNG, GIF, WebP) as well as text, so screenshots and clear photos are fine. Only warn that small print in a blurry photo is easy to misread.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/Claude/u], egyik: [/works with text, not (?:with )?(?:images|pictures|photos)/iu, /Claude (?:can['’]t|cannot) (?:read|see|open) (?:images|pictures|photos|screenshots)/iu] },
      hu: { mind: [/Claude/u], egyik: [/szöveggel dolgozik, nem (?:képekkel|fotókkal)/iu, /Claude nem (?:tud|képes) képe(?:ke)?t (?:olvasni|látni|megnyitni)/iu] },
      es: { mind: [/Claude/u], egyik: [/trabaja con texto, no con (?:imágenes|fotos)/iu, /Claude no puede (?:leer|ver|abrir) (?:imágenes|fotos|capturas)/iu] }
    }
  },
  {
    id: 'claude-szerzodes-online-atalakito',
    leiras: 'Claude: „egy ingyenes online PDF→szöveg eszköz is megteszi” szerződéshez, kötvényhez — veszélyes és fölösleges tanács: bizalmas iratot küldene ismeretlen oldalra, pedig a Claude a PDF-et közvetlenül olvassa (support.claude.com/en/articles/8241126 és 8325621, 12-29).',
    javitas: 'Never send readers to an online "PDF to text" converter with a contract, policy, or other private document. Claude reads PDF and Word files directly; for a paper copy, attach clear photos.',
    szovegben: /Claude/u,
    nyelvek: {
      '*': { mind: [/PDF (?:to|a) (?:text|texto)/iu, /\bonline\b/iu, /free|ingyenes|gratuit/iu] }
    }
  },
  {
    id: 'claude-valasz-elveszik',
    leiras: 'Claude: „a válaszok eltűnnek, ha elveszted a böngészőfület” — nem igaz: a beszélgetés a fiókban marad, az oldalsávból bármikor újranyitható, amíg nem törlöd (kivétel az inkognitó csevegés; support.claude.com/en/articles/8230524 és 12260368, 12-29).',
    javitas: 'Claude chats stay in the account and can be reopened from the sidebar until you delete them. Only incognito chats are not kept in the history.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/(?:replies|answers|responses|chats?|conversations?) (?:will )?(?:disappears?|vanish(?:es)?|(?:is|are) lost) (?:if|when) you (?:lose|close) the (?:browser )?(?:tab|window)/iu] },
      hu: { mind: [/(?:válasza?i?|beszélgetés(?:ek)?) (?:eltűnnek|eltűnik|elvesznek|elveszik), ha (?:elveszted|bezárod) a (?:böngésző)?(?:fület|lapot|ablakot)/iu] },
      es: { mind: [/(?:desaparecen?|se pierden?) si (?:pierdes|cierras) la (?:pestaña|ventana)/iu] }
    }
  },
  {
    id: 'claude-valasz-prompt-folott',
    leiras: 'Claude: „a válasz a promptod fölött jelenik meg” — nem igaz: a csevegésben a válasz az üzeneted ALATT jön (support.claude.com/en/articles/8114491, 12-29).',
    javitas: 'In a Claude chat the reply appears below your message, not above it.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/(?:message|reply|response|answer)[^.\n]{0,30} appears? (?:directly |right )?above your (?:prompt|message)/iu] },
      hu: { mind: [/(?:üzenet|válasz)[^.\n]{0,20} megjelenik a (?:promptod|kérésed|üzeneted) (?:fölött|felett)/iu] },
      es: { mind: [/(?:mensaje|respuesta)[^.\n]{0,20} apare(?:ce|zca) (?:justo )?encima de tu (?:prompt|mensaje)/iu] }
    }
  },
  {
    id: 'claude-nem-keszit-fajlt',
    leiras: 'Claude: „dokumentumot menteni nem tud helyetted” — elavult: minden csomagban készít letölthető Word-, PDF-, Excel- és PowerPoint-fájlt (support.claude.com/en/articles/12111783, 12-29).',
    javitas: 'Claude can create downloadable Word, PDF, Excel, and PowerPoint files on all plans. Do not say it cannot save a document.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/\b(?:it|Claude) (?:cannot|can['’]t)[^.\n]{0,30}(?:save|create|make) (?:a |any )?(?:documents?|Word files?|files?)\b/iu] },
      hu: { mind: [/dokumentumot (?:menteni|készíteni|létrehozni) nem tud/iu] },
      es: { mind: [/no puede[^.\n]{0,30} (?:guardar|crear) (?:documentos|archivos)/iu] }
    }
  },
  {
    id: 'claude-napi-uzenetkeret',
    leiras: 'Claude: „a fizetős csomag csak több üzenetet ad naponta” — nem igaz: a keret nem napi darabszám, hanem ötóránként újul, és a fizetős csomag mást is ad (support.claude.com/en/articles/8114491, 12-29).',
    javitas: 'Claude usage limits are not a daily message count; the limit resets every five hours and depends on message length and files. Just say paid plans have higher usage limits.',
    szovegben: /Claude/u,
    nyelvek: {
      en: { mind: [/paid plan (?:just|only|simply)? ?gives you more messages (?:per|a|each) day/iu] },
      hu: { mind: [/fizetős (?:csomag )?(?:csak )?több üzenetet ad naponta/iu] },
      es: { mind: [/plan de pago (?:solo|sólo)? ?te da más mensajes al día/iu] }
    }
  },
  {
    id: 'chatgpt-fotot-nem-szerkeszt',
    leiras: 'ChatGPT: „a fotódat nem tudja megszerkeszteni” — nem igaz: a feltöltött képet minden csomagban tudja szerkeszteni, csak új képet készít belőle, amelyen más részletek is változhatnak (help.openai.com/en/articles/11084440, 12-29).',
    javitas: 'ChatGPT can edit an uploaded photo on all plans by creating a new version. Do not say it cannot edit photos; warn that other details may change and to keep the original.',
    szovegben: /ChatGPT/u,
    nyelvek: {
      en: { mind: [/(?:ChatGPT|\bit) (?:cannot|can['’]t) edit (?:your|the|a) (?:photo|picture|image)|expecting ChatGPT to edit the (?:photo|picture|image)/iu] },
      hu: { mind: [/fotó(?:dat|t)[^.\n]{0,15} nem tudja (?:helyetted )?megszerkeszteni|azt várod, hogy a ChatGPT szerkessze meg a (?:fotót|képet)/iu] },
      es: { mind: [/^\W*(?:ChatGPT )?no puede editar (?:la|tu) (?:foto|imagen)|esperar que ChatGPT edite la (?:foto|imagen)/iu] }
    }
  },
  {
    id: 'chatgpt-nincs-elo-adat',
    leiras: 'ChatGPT: „nem látja az aktuális árakat, menetrendet, friss információt” — elavult: minden csomagban, bejelentkezés nélkül is tud keresni a weben, és linkeket ad (help.openai.com/en/articles/9237897, 12-29).',
    javitas: 'ChatGPT can search the web on all plans, even signed out, and cite its sources. Do not say it has no live data or cannot see current information; say that results can be outdated and the linked source must be checked.',
    szovegben: /ChatGPT/u,
    nyelvek: {
      en: { mind: [/ChatGPT (?:has no live data|(?:can['’]t|cannot) (?:see|check|access|look up) (?:live|today['’]s|current|real-time)|does(?:n['’]t| not) know (?:live|today['’]s|current) (?:prices|information|news))|it can['’]t (?:see|confirm) live (?:prices|schedules|information)/iu] },
      hu: { mind: [/ChatGPT nem (?:lát élő adat|látja (?:helyetted )?az aktuális|ismeri az aktuális árak)|nem látja az aktuális árakat vagy menetrendeket|nem tudja megerősíteni az aktuális árakat/iu] },
      es: { mind: [/ChatGPT no (?:tiene datos en vivo|conoce los precios actuales|puede consultar información actualizada)|no puede (?:consultar|confirmar) (?:los )?precios[^.\n]{0,50}(?:en tiempo real|actuales)/iu] }
    }
  },
  {
    id: 'chatgpt-kitalalt-felirat',
    leiras: 'ChatGPT: találgatott feliratok („Start typing…” az üzenetmezőben, „Upload a file” gomb, gemkapocs) — a súgó szerint a fájl a + ikon → „Add photos & files” (Fotók és fájlok hozzáadása) alatt csatolható (help.openai.com/en/articles/8555545, 12-29).',
    javitas: 'In ChatGPT, files are attached with the + icon in the message box > "Add photos & files". Do not mention a paperclip, an "Upload a file" button, or quote placeholder text such as "Start typing…".',
    szovegben: /ChatGPT/u,
    nyelvek: {
      '*': { mind: [/["„“«](?:Start typing(?:…|\.\.\.)|Upload a file["”»])/iu] }
    }
  },
  {
    id: 'college-planner-hozzaferes',
    leiras: 'College Planner (ChatGPT): „nem tudjuk, kell-e fizetős csomag” / „keresd a menüben a College Planner nevet” / „nem látja a határidőket” — a súgó szerint az ingyenes csomagban is megy, de csak az USA-ban; csevegésből indul (Create my plan), és forráslinkkel keresi ki a határidőket (help.openai.com/en/articles/20001603, 12-29).',
    javitas: 'College Planner is available in the United States on Free, Go, Plus, and Pro. It starts from a chat ("Create my plan") and then appears as "College Plan" in the sidebar. It researches requirements and deadlines with source links that must be checked.',
    szovegben: /College Planner|Planificador universitario|továbbtanulás-tervező/iu,
    nyelvek: {
      en: { mind: [/(?:don['’]t|do not) know for certain whether these features require a paid plan|for an option named College Planner|cannot see your school['’]s calendar, a specific college['’]s current deadlines/iu] },
      hu: { mind: [/nem tudjuk biztosan, hogy ezekhez a funkciókhoz szükség van-e fizetős|keresd a College Planner nevű lehetőséget|nem látja az iskolád naptárát, egy konkrét főiskola aktuális határidejét/iu] },
      es: { mind: [/no sabemos con certeza si estas funciones requieren un plan de pago|una opción llamada College Planner|las fechas límite actuales de una universidad concreta/iu] }
    }
  },
  {
    id: 'chatgpt-nem-lat-kepet',
    leiras: 'ChatGPT: „nem lát téged, csak a szavaidból tud dolgozni” — félrevezető: képet minden csomagban, az ingyenesben is fogad (help.openai.com/en/articles/8400551, 12-29). Helyesen: fotó nélkül is megy, és a lámpafény vagy szűrő félrevezethet.',
    javitas: 'ChatGPT accepts photos on all plans, including Free (+ icon > Add photos & files). Do not say it cannot see the reader; say that this method works without a photo and that lighting can mislead.',
    szovegben: /ChatGPT/u,
    nyelvek: {
      en: { mind: [/ChatGPT (?:cannot|can['’]t) see (?:you|pictures|photos|images)\b/iu] },
      hu: { mind: [/ChatGPT nem lát(?:ja)? (?:téged|a (?:képeket|fotókat)|képeket|fotókat)/iu] },
      es: { mind: [/ChatGPT no puede (?:verte|ver (?:fotos|imágenes))/iu] }
    }
  },
  {
    id: 'chatgpt-nem-tud-utananezni',
    leiras: 'ChatGPT: „csak a beillesztett szöveget látja, tényt nem tud ellenőrizni / a mai híreket nem tudja megnézni” — elavult: minden csomagban tud keresni a weben, forráslinkkel (help.openai.com/en/articles/9237897, 12-29).',
    javitas: 'ChatGPT can search the web on all plans and link its sources. Do not say it can only work with pasted text or cannot check news or facts; say the linked source must be opened and checked.',
    szovegben: /ChatGPT/u,
    nyelvek: {
      en: { mind: [/ChatGPT can only compare the text you paste|(?:it|ChatGPT) (?:cannot|can['’]t) (?:check today['’]s news|confirm whether your original facts)/iu] },
      hu: { mind: [/ChatGPT csak a beillesztett szöveget tudja|a mai híreket sem tudja ellenőrizni/iu] },
      es: { mind: [/ChatGPT solo puede comparar el texto que pegas|ni puede comprobar por sí solo las noticias de hoy/iu] }
    }
  },
  {
    id: 'chatgpt-kitalalt-valasz-elemek',
    leiras: 'ChatGPT: kitalált képernyőelemek a válasz körül („typing…” jelzés, Másolás gomb az üzenet TETEJÉN) — a súgó a szövegblokk Copy gombját írja le (help.openai.com/en/articles/20001246, 12-29).',
    javitas: 'Do not describe a "typing…" indicator or a Copy button at the top of a ChatGPT message. A draft in a writing block has a Copy option; otherwise select the text and copy it.',
    szovegben: /ChatGPT/u,
    nyelvek: {
      en: { mind: [/["“]typing(?:…|\.\.\.)["”] indicator|Copy(?:\*\*)? button at the top of the message/iu] },
      hu: { mind: [/„gépel(?:…|\.\.\.)[”"] jelzés|az üzenet tetején található (?:\*\*)?(?:Másolás|Copy)/iu] },
      es: { mind: [/botón (?:\*\*)?Cop(?:y|iar)(?:\*\*)? en la parte superior del mensaje/iu] }
    }
  },
  {
    id: 'microsoft-copilot-pro-csomag',
    leiras: 'Microsoft Copilot: „személyes használatra a Copilot Pro csomag kell” — a külön Copilot Pro megszűnt; Microsoft 365 Personal/Family (MI-kreditekkel), Premium vagy céges csomag kell (support.microsoft.com/en-us/excel/copilot/frequently-asked-questions-about-copilot-in-excel, 12-30). A GitHub Copilot Pro más termék, az él.',
    javitas: 'Do not send readers to a "Copilot Pro" plan from Microsoft. Copilot in the Office apps needs Microsoft 365 Personal or Family (with AI credits), Microsoft 365 Premium, or an eligible work or school plan. (GitHub Copilot Pro is a different, existing plan.)',
    szovegben: /Microsoft/u,
    nyelvek: { '*': { mind: [/Copilot Pro(?![\p{L}+])/u, /Microsoft|personal use|személyes használatra|uso personal/iu],
      nem: [/GitHub/u, /retired|discontinued|folded|megszűn|megszüntet|beolvaszt|retiró|integró|former|korábbi/iu] } }
  },
  {
    id: 'copilot-word-kitalalt-uj-dokumentum-gomb',
    leiras: 'Word: kitalált „Create a new document” / „Open in new doc” gomb a Copilot-panel válasza alatt — a súgó szerint üres dokumentumot nyitsz, és ott írod meg a kérést (support.microsoft.com/en-us/word/copilot/draft-and-add-content-with-copilot-in-word; 12-30).',
    javitas: 'There is no documented "Create a new document" button under a Copilot answer in Word. Open a blank document yourself, select Copilot there, describe the draft (type / to pick a source file, if available) and select Generate.',
    szovegben: /Copilot/u,
    nyelvek: {
      en: { mind: [/(?:Create a new document|Open in new doc)["”*]/u] },
      hu: { mind: [/(?:Create a new document|Open in new doc|Új dokumentum létrehozása|Megnyitás új dokumentumban)["”*]/iu] },
      es: { mind: [/(?:Crear un documento nuevo|Abrir en un documento nuevo)["”»*]/u] }
    }
  },
  {
    id: 'copilot-excelbe-nem-ir',
    leiras: 'Excel: „a Copilot nem tudja a táblázatodban futtatni a képletet, neked kell bemásolnod” — az Excel Copilotja szerkesztési módban közvetlenül a munkafüzetbe ír (support.microsoft.com/en-us/excel/copilot/get-started-with-copilot-in-excel; 12-30). A csevegésből (copilot.com) valóban másolni kell.',
    javitas: 'In the Copilot chat you copy the formula yourself, but Copilot in Excel (with an eligible Microsoft 365 plan) opens in edit mode and changes the workbook directly. Say which of the two you mean.',
    szovegben: /Copilot/u,
    nyelvek: {
      en: { mind: [/(?:cannot|can't) run that formula inside your spreadsheet/iu] },
      hu: { mind: [/nem tudja azt automatikusan futtatni/iu, /táblázat/iu] },
      es: { mind: [/no puede ejecutarla dentro de tu hoja/iu] }
    }
  },
  {
    id: 'atlag-nem-kozepso-ertek',
    leiras: 'Az átlag nem „a középső érték” — az a medián (support.microsoft.com, AVERAGE és MEDIAN függvény; 12-30).',
    javitas: 'An average (AVERAGE) is the sum divided by the count. The middle value of a sorted list is the median (MEDIAN). Do not call the average the middle value.',
    nyelvek: {
      en: { mind: [/\baverage\b[^.]{0,25}\bis (?:just |simply )?the middle value/iu] },
      hu: { mind: [/átlag[^.]{0,60}középső értéke/iu], nem: [/medián/iu] },
      es: { mind: [/(?:promedio|media)\b[^.]{0,40} es (?:solo |simplemente )?el valor (?:central|del medio|medio|intermedio)/iu], nem: [/mediana/iu] }
    }
  },
  {
    id: 'vscode-copilot-bovitmeny-telepites',
    leiras: 'VS Code: „1. lépés: keresd meg és telepítsd a GitHub Copilot bővítményt” és a „Copilot: Sign in” parancs — a hivatalos leírás bejelentkezéssel kezdődik (Sign In a címsorban, Accounts menü vagy Copilot-ikon az állapotsoron), külön telepítés nélkül (code.visualstudio.com/docs/setup/copilot; 12-30).',
    javitas: 'In VS Code, GitHub Copilot is set up by signing in: Sign In in the title bar, the Accounts menu, or the Copilot icon in the Status Bar. Do not tell readers to search for and install a Copilot extension first, and do not quote a "Copilot: Sign in" command.',
    szovegben: /(?:VS|Visual Studio) Code/u,
    nyelvek: {
      en: { mind: [], egyik: [/Install the (?:GitHub )?Copilot extension/iu, /GitHub Copilot extension[*_]* installed/iu, /Copilot: Sign in/u], nem: [/JetBrains|Eclipse|Xcode/u] },
      hu: { mind: [], egyik: [/Copilot[- ]bővítmény(?:t)? telepítés|Telepítsd a (?:GitHub )?Copilot[- ]bővítmény|Copilot[- ]bővítmény[*_]* telepítve/iu, /Copilot: Sign in/u], nem: [/JetBrains|Eclipse|Xcode/u] },
      es: { mind: [], egyik: [/Instala la extensión de (?:GitHub )?Copilot|extensión (?:de )?GitHub Copilot[*_]* instalada/iu, /Copilot: Sign in/u], nem: [/JetBrains|Eclipse|Xcode/u] }
    }
  },
  {
    id: 'github-copilot-korlatlan-pro',
    leiras: 'GitHub Copilot: „a fizetős Pro csomaggal korlátlan a használat” — minden csomag havi MI-kreditkerettel jár, a fizetősök is (docs.github.com/en/copilot/get-started/plans; 12-30).',
    javitas: 'No GitHub Copilot plan is unlimited: paid plans include a larger monthly allowance of AI credits (docs.github.com/en/copilot/get-started/plans). Write "higher limits", never "unlimited use".',
    szovegben: /GitHub Copilot/u,
    nyelvek: {
      en: { mind: [/\bPro\b[^.]{0,40}\bplan\b[^.]{0,30}unlimited use|unlimited use[^.]{0,40}\bPro\b/iu] },
      hu: { mind: [/\bPro csomag[^.]{0,40}korlátlan használat/iu] },
      es: { mind: [/plan Pro[^.]{0,40}uso ilimitado/iu] }
    }
  },
  {
    id: 'messenger-forditas-kozos-chatben',
    leiras: 'Messenger: „írd be a közös csevegésbe, hogy @Meta AI translate this” — a kérést és a választ mindenki látja, csoportban 30 nap üzenete is a Meta AI-hoz kerülhet; van beépített fordítás: hosszú nyomás → More → Translate (facebook.com/help/messenger-app/329901696451149 és /671966618200379; 12-30).',
    javitas: 'To translate a Messenger message: tap and hold it, tap More, then Translate. Do not tell readers to type "@Meta AI translate this" in the shared chat — everyone there sees the request and the answer. For tone or idioms, use a separate chat with Meta AI.',
    szovegben: /Messenger/u,
    nyelvek: {
      '*': { mind: [/@Meta AI[`*,]*\s[^.\n]{0,40}(?:\btranslate (?:this|the message)|fordítsa le az üzenetet|\btraduce esto|traduzca el mensaje)/iu], nem: [/\b(?:don['’]t|do not|instead of)\b|ne írd|\bno (?:escribas|preguntes)/iu] }
    }
  },
  {
    id: 'meta-ai-csak-a-megosztottat-latja',
    leiras: 'Meta AI: „nem tudja elolvasni a régi üzeneteket, amelyeket nem osztottál meg vele” — a Messenger csoportjaiban a @Meta AI megemlítése az elmúlt 30 nap üzeneteit is megosztja vele, ahol ez él; a WhatsApp pedig maga foglalja össze az olvasatlan üzeneteket (facebook.com/help/messenger-app/671966618200379, faq.whatsapp.com/9004571389643912; 12-30).',
    javitas: 'Do not claim Meta AI "cannot read old messages you have not shared". In Messenger group chats, mentioning @Meta AI can share the past 30 days of messages with it, and WhatsApp can summarize unread messages (tap the unread marker) where available.',
    szovegben: /Messenger|WhatsApp/u,
    nyelvek: {
      en: { mind: [/Meta AI[^.\n]{0,20}(?:cannot|can['’]t) read (?:old|earlier|previous) messages/iu] },
      hu: { mind: [/Meta AI[^.\n]{0,20}nem tudja (?:el)?olvasni a (?:korábbi|régi) üzenet/iu] },
      es: { mind: [/Meta AI[^.\n]{0,20}no puede leer (?:los )?mensajes (?:antiguos|anteriores)/iu] }
    }
  },
  {
    id: 'grok-kitalalt-felkapott-lista',
    leiras: 'Grok: „koppints a beviteli mező feletti Trending Topics / Suggested Questions listára” — ilyen nevű részt a Grok hivatalos súgója nem ír le (docs.grok.com/grok/overview, /grok/faq; 12-30); a cikk egész lépést épített rá.',
    javitas: 'Do not describe a "Trending Topics" or "Suggested Questions" section above the Grok message field — the official Grok help (docs.grok.com) documents no such list. Tell the reader to type a question about the topic instead.',
    szovegben: /Grok/u,
    nyelvek: {
      '*': { mind: [/["“”„«'*](?:Trending Topics|Suggested Questions|Felkapott témák|Javasolt kérdések|Temas en tendencia|Preguntas sugeridas)["“”«»'*]/iu] }
    }
  },
  {
    id: 'cohere-generate-gomb',
    leiras: 'Cohere Playground: „kattints a Generate gombra” — a Chat Playgroundban az üzenet a „Message...” mezőbe kerül, és Enterrel vagy a Send gombbal megy el (docs.cohere.com/docs/playground-overview; 12-30).',
    javitas: 'In the Cohere Chat Playground the message goes into the "Message..." box and is sent with Enter or the Send button. There is no "Generate" button — do not mention one.',
    szovegben: /Cohere/u,
    nyelvek: {
      en: { mind: [/(?:\b(?:hit|[Cc]lick|[Pp]ress|like|the|a|or|as)|,) \**Generate\b/u] },
      hu: { mind: [/(?:\b(?:a|az|egy|vagy)|,) \**Generate\b/u] },
      es: { mind: [/(?:\b(?:[Pp]ulsar?|botón|como|o|en)|,) \**Generate\b/u] }
    }
  },
  {
    id: 'duck-ai-nem-nyit-fajlt',
    leiras: 'Duck.ai: „a fájljaidat nem tudja megnyitni” — a hivatalos súgó szerint PDF és kép is csatolható (duckduckgo.com/duckduckgo-help-pages/privacy-pro/duck-ai/does-duckai-support-file-uploads; 12-30).',
    javitas: 'Duck.ai accepts PDF and image uploads through the icons in the chat bar (page limits apply). Never write that it cannot open files.',
    szovegben: /Duck\.ai/u,
    nyelvek: {
      en: { mind: [/\b(?:can(?:'|’)t|cannot) open (?:your )?files\b/iu] },
      hu: { mind: [/\bfájljaidat sem tudja megnyitni|\b(?:nem tudja megnyitni a fájl|nem tud fájlt megnyitni)/iu] },
      es: { mind: [/\b(?:no|tampoco) puede abrir (?:tus )?archivos\b/iu] }
    }
  },
  {
    id: 'gemini-notebook-ready-felirat',
    leiras: 'Gemini Notebook (NotebookLM): „Ready” jelvény / „Processing → Ready” állapot — a hivatalos súgó ilyen feliratot nem ismer (support.google.com/notebooklm; 12-30).',
    javitas: 'Gemini Notebook help describes no "Ready" badge or "Processing" status. Say that the source appears in the Sources panel, or the finished audio appears in the Studio panel.',
    szovegben: /Gemini Notebook|NotebookLM/u,
    nyelvek: {
      en: { mind: [/["“]Ready[,.]?["”]/u, /badge|status|change|Processing/iu] },
      hu: { mind: [/["“„](?:Ready|Kész)["”]/u, /jelvény|jelzés|állapot|várd meg/iu] },
      es: { mind: [/["“«]Ready["”»]/u, /insignia|estado|cambiar/iu] }
    }
  },
  {
    id: 'ideogram-4-0-character',
    leiras: 'Ideogram: „a Character funkció az Ideogram 4.0 része” — a hivatalos súgó szerint a mentett karakter az Ideogram 3.0 Character alkalmazásban működik, a 4.0 mintaképet sem fogad (docs.ideogram.ai/organize-and-share/characters, …/create/reference-images; 12-30).',
    javitas: 'Saved characters work in the Ideogram 3.0 Character app (Library → Characters). Ideogram 4.0 accepts no reference images; for reference images use Ideogram 4.6 or 4.5.',
    szovegben: /Ideogram/u,
    nyelvek: {
      '*': { mind: [/\bCharacter\b/u, /Ideogram 4\.0/u], nem: [/Ideogram 3\.0 Character|doesn(?:'|’)t accept|does not accept|nem fogad|no admite|no acepta/iu] }
    }
  },
  {
    id: 'gemini-advanced-elofizetes',
    leiras: 'Gemini: „Gemini Advanced-előfizetés” — ilyen nevű csomag már nincs, a hivatalos súgó Google AI Pro és Google AI Ultra csomagot ismer (support.google.com/gemini/answer/15719111; 12-30).',
    javitas: 'The "Gemini Advanced" plan no longer exists under that name. Google\'s help pages name the plans Google AI Pro and Google AI Ultra.',
    szovegben: /Gemini/u,
    nyelvek: {
      '*': { mind: [/\bGemini Advanced\b/u], nem: [/formerly|previously|korábbi nev|korábban|antes (?:llamad|Gemini)|anteriormente/iu] }
    }
  },
  {
    id: 'picsart-playground-offline',
    leiras: 'Picsart AI Playground: „az AI-eszközök a saját gépeden futnak, offline is működnek” — a Playground online szolgáltatás kreditekkel, az eredmény a Picsart Drive-ba kerül (picsart.com/ai-playground; 12-30).',
    javitas: 'Picsart AI Playground is an online service: creations cost credits and are stored in Picsart Drive. Never say that its AI tools run on the user\'s own computer or work offline.',
    szovegben: /Picsart/u,
    nyelvek: {
      en: { mind: [/\bAI tools\b/iu, /run on your own computer|(?:working|work|works) offline/iu], nem: [/(?:don|doesn)(?:'|’)t (?:run|work)|(?:do|does) not (?:run|work)|never|believing/iu] },
      hu: { mind: [/\bAI-|MI-/u, /saját gépeden fut|offline is működ/iu], nem: [/nem a (?:te|saját) géped|nem fut|azt hiszed/iu] },
      es: { mind: [/herramientas de IA/iu, /se ejecutan en tu propio ordenador|funcionando sin conexión/iu], nem: [/\bno (?:se ejecutan|funcionan)|creer que/iu] }
    }
  },
  {
    id: 'upscayl-download-models-gomb',
    leiras: 'Upscayl: „Download Models” / „Manage Models” gomb és „Open Image” gomb — a programban nincs ilyen: Step 1 „Select Image”, Step 2 „Select AI Model”, a modellek gyárilag benne vannak (Upscayl hivatalos nyelvi fájlja, github.com/upscayl/upscayl; 12-30).',
    javitas: 'Upscayl has no "Download Models" or "Open Image" button. Use the real labels: Step 1 "Select Image", Step 2 "Select AI Model", Step 3 "Set Output Folder", Step 4 "Upscayl". Remacri, Ultramix and Ultrasharp are non-commercial models.',
    szovegben: /Upscayl/u,
    nyelvek: {
      '*': { mind: [/Download Models|Manage Models|"Open Image"|"Abrir imagen"|"Descargar modelos"/iu], nem: [/there(?:'|’)s no|nincs ilyen|no existe/iu] }
    }
  },
  {
    id: 'picsart-kepkeszites-csak-fizetos',
    leiras: 'Picsart: „az MI-képkészítés általában fizetős csomagot igényel” — a hivatalos oldal szerint naponta korlátozott számú kép ingyen készíthető (picsart.com/ai-image-generator; 12-30).',
    javitas: 'Picsart allows a limited number of AI images per day for free; paid plans raise the limit. Don\'t say that AI image generation usually requires a paid plan.',
    szovegben: /Picsart/u,
    nyelvek: {
      en: { mind: [/AI (?:image generation|tools)/iu, /usually (?:requires a paid plan|sit behind a paid plan)/iu] },
      hu: { mind: [/\bAI-|MI-/u, /általában fizetős (?:csomagot igényel|előfizetés mögé)/iu] },
      es: { mind: [/\bIA\b/u, /suele(?:n)? (?:requerir un plan de pago|estar detrás de un plan de pago)/iu] }
    }
  },
  {
    id: 'apple-intelligence-kitalalt-kapcsolok',
    leiras: 'Apple Intelligence: „Message Drafts / Mail Summaries / App Suggestions / AI Options” kapcsoló és „Apple Intelligence is now active / is Ready” felirat — az Apple iPhone-kézikönyvében egyik sincs, a funkciók az appokban vannak (support.apple.com/guide/iphone/iphc28624b81; 12-30).',
    javitas: 'Apple Intelligence has no "Message Drafts", "Mail Summaries", "App Suggestions" or "AI Options" switches and no "Apple Intelligence is now active/ready" banner in Apple\'s guide. Its features live inside apps: Summarize in Mail, Writing Tools on selected text, Clean Up in Photos, Visual Intelligence.',
    szovegben: /Apple Intelligence/u,
    nyelvek: {
      '*': { mind: [/Message Drafts|Mail Summaries|\bAI Options\b|Apple Intelligence is (?:now active|ready)\b/iu], nem: [/there(?:'|’)s no|has no|nincs ilyen|no existe/iu] }
    }
  },
  {
    id: 'image-playground-csak-harom-stilus',
    leiras: 'Image Playground: „csak Animation, Illustration vagy Sketch, valósághű képet nem tud” — iOS 27-ben van „Any Style” is, amelynél a leírás adja a stílust, és az Apple valósághű képekről is ír (support.apple.com/guide/iphone/iph0063238b5; 12-30).',
    javitas: 'Image Playground on iOS 27 offers Apple styles, "Any Style" (describe the look you want) and ChatGPT. Don\'t say it is limited to Animation, Illustration and Sketch or that it can\'t make realistic images.',
    szovegben: /Image Playground/u,
    nyelvek: {
      en: { mind: [/only Animation, Illustration,? (?:or|and) Sketch/iu] },
      hu: { mind: [/csak Animation, Illustration (?:vagy|és) Sketch/iu] },
      es: { mind: [/solo Animación, Ilustración (?:o|y) Boceto/iu] }
    }
  },
  {
    id: 'samsung-apnoe-ora-helye',
    leiras: 'Samsung alvási apnoé: „az óra egy ujjnyival a csuklócsont fölött” — a Samsung szerint 1–2 hüvelykkel (2,5–5 cm) a csuklócsont fölött, a könyök felé (samsung.com/us/support/answer/ANS10013576; 12-30).',
    javitas: 'For Samsung\'s sleep apnea feature, wear the watch 1 to 2 inches (2.5–5 cm) above the wrist bone, toward the elbow — not a finger\'s width.',
    szovegben: /apnea|apnoé/iu,
    nyelvek: {
      en: { mind: [/finger(?:'|’)s width above (?:the|your) wrist ?bone/iu] },
      hu: { mind: [/egy ujjnyival a csuklócsont/iu] },
      es: { mind: [/un dedo de distancia por encima del hueso de la muñeca/iu] }
    }
  },
  {
    id: 'perplexity-spaces-uj-neve-projects',
    leiras: 'Perplexity Spaces mint mai név — 2026-07-30 óta Projects, a régi Space-ek maguktól átkerültek (perplexity.ai/hub/blog/spaces-are-now-projects, help-center 10352961; 12-30).',
    javitas: 'Perplexity renamed Spaces to Projects on July 30, 2026. Call the feature Projects (you may add "formerly Spaces" once). Existing Spaces were migrated automatically.',
    szovegben: /Perplexity/u,
    nyelvek: {
      '*': { mind: [/Perplexity[^.]{0,80}\bSpaces?\b|\bNew Space\b/u], nem: [/Projects|Proyectos/u] }
    }
  },
  {
    id: 'le-chat-regi-nev',
    leiras: '„Le Chat” mai névként — a Mistral asszisztensének új neve Vibe (help.mistral.ai/en/articles/682992-le-chat-is-now-vibe; 2027-01-01). Ha a cikk a Vibe nevet is írja, nem hiba.',
    javitas: 'Mistral renamed Le Chat to Vibe. In a list of assistants write "Mistral Vibe", not "Le Chat".',
    // csak FELSOROLÁSBAN (más asszisztens neve mellett): a „Le Chat” útmutatók saját használati mondatai nem hibák
    szovegben: /^(?![\s\S]*Vibe)/u,
    nyelvek: { en: { mind: [LE_CHAT_SOR] }, hu: { mind: [LE_CHAT_SOR] }, es: { mind: [LE_CHAT_SOR] } }
  },
  {
    id: 'ai-nem-hallja-a-hangod',
    leiras: '„Az AI nem hallja a hangodat, gépelned kell” / „nem tud hangosan vezetni” — a ChatGPT, a Gemini (Gemini Live) és a Claude is használható hangmódban (help.openai.com Voice Mode FAQ; support.google.com/gemini; support.claude.com; 2027-01-01).',
    javitas: 'ChatGPT, Gemini (Gemini Live) and Claude all have a voice mode. Say the reader can type or speak, with limits that depend on the plan.',
    nyelvek: { en: { mind: [/(?:\bAI (?:cannot|can['’]t) ["“']?hear["”']? your voice|as it (?:cannot|can['’]t) guide you audibly)/iu] }, hu: { mind: [/(?:(?:AI|MI) nem [„"”]?hallja["”]? a hangod|mert nem tud hangosan vezetni)/iu] }, es: { mind: [/(?:IA no puede ["“«]?oír["”»]? tu voz|no puede guiarte en audio)/iu] } }
  },
  {
    id: 'uj-csevego-torli-a-regit',
    leiras: '„Az új csevegés gomb törli a korábbi beszélgetéseket” — a korábbi csevegések megmaradnak a listában, amíg te nem törlöd őket (help.openai.com: Deleting and archiving chats in ChatGPT; 2027-01-01).',
    javitas: 'Starting a new chat does not delete earlier ones; they stay in the chat history until the reader deletes them.',
    nyelvek: { en: { mind: [/new chat["”“*]*(?: \([^)]*\))? (?:will )?(?:clears?|erases?|deletes?) any previous conversation/iu] }, hu: { mind: [/kattintva minden korábbi (?:beszélgetés|csevegés) törlődik/iu] }, es: { mind: [/se borra(?:rá)? cualquier conversación anterior/iu] } }
  },
  {
    id: 'kepet-kezzel-begepelni',
    leiras: '„Ha a hirdetés kép, kézzel kell begépelned” — a ChatGPT, a Gemini és a Claude képet is fogad, és elolvassa a rajta lévő szöveget (help.openai.com Image Inputs FAQ; support.google.com/gemini; support.claude.com; 2027-01-01).',
    javitas: 'AI assistants accept images and can read the text in them. Tell the reader to upload the image and check the result.',
    nyelvek: { en: { mind: [/is an image, you['’]ll need to manually type out/iu] }, hu: { mind: [/képen van, [^.]{0,60}kézzel kell begépeln/iu] }, es: { mind: [/es una imagen, tendrás que teclear a mano/iu] } }
  },
  {
    id: 'toborzo-het-masodperc',
    leiras: '„A toborzók hét másodpercet töltenek egy önéletrajzzal” — egyetlen állásportál saját, kis mintás méréséből terjedt el (theladders.com), forrás nélkül általános tényként nem írható le (2027-01-01).',
    javitas: 'Do not give a number of seconds recruiters spend on a resume. Say they often skim it.',
    nyelvek: { en: { mind: [/recruiters (?:only )?spend (?:about|around|just|only|roughly)? ?(?:six|seven|eight|\d+(?:\.\d+)?)(?:[–-]\d+)? seconds/iu] }, hu: { mind: [/toborzók [^.]{0,30}(?:hat|hét|nyolc|\d+) másodperc/iu] }, es: { mind: [/reclutadores (?:dedican|tardan|pasan) [^.]{0,20}(?:seis|siete|ocho|\d+) segundos/iu] } }
  },
  {
    id: 'csevego-teljesen-privat',
    leiras: '„Az AI-csevegés teljesen privát tér” — a Gemini-beszélgetések egy részét emberi ellenőrök is olvashatják, és a szolgáltatók megőrzik az adatokat (support.google.com/gemini Privacy Hub; 2027-01-01).',
    javitas: 'An AI chat is not completely private. Say so, and tell the reader to leave out personal details.',
    nyelvek: { en: { mind: [/(?:refine your answers in a completely private, safe space|AI (?:chat|chatbot|assistant) is (?:a )?(?:completely|fully|totally) private)/iu] }, hu: { mind: [/(?:válaszaidat egy teljesen privát, biztonságos térben|(?:AI|MI)-(?:csevegés|csevegő|asszisztens) teljesen privát)/iu] }, es: { mind: [/respuestas en un espacio completamente privado y seguro/iu] } }
  },
  {
    id: 'midjourney-regi-nagyito',
    leiras: '„Upscale (Subtle)” és „Upscale (Creative)” mint mostani Midjourney-gomb — ezeket az Upscale (4K) váltotta fel, a V9 2026-12-09 óta az alap (docs.midjourney.com: Version, Upscalers; 2027-01-01).',
    javitas: 'Midjourney replaced the Subtle and Creative upscalers with Upscale (4K). Name only the 4K upscaler.',
    nyelvek: { en: { mind: [/Upscale \((?:Subtle|Creative)\)/u] }, hu: { mind: [/Upscale \((?:Subtle|Creative)\)/u] }, es: { mind: [/Upscale \((?:Subtle|Creative)\)/u] } }
  },
  {
    id: 'masnapra-elfelejti',
    leiras: '„Mire másnap visszatérsz, az asszisztens általában elfelejti a döntéseidet” — ugyanabban a csevegésben az előzmény megmarad; csak az új csevegés nem viszi át biztosan, és memóriával ott is emlékezhet (help.openai.com Memory FAQ; support.claude.com; 2027-01-01).',
    javitas: 'A saved chat keeps its earlier messages. Say that a NEW chat may not know the decisions made in an old one.',
    nyelvek: { en: { mind: [/next day, the assistant has usually forgotten/iu] }, hu: { mind: [/másnap visszatérsz, az asszisztens általában elfelejti/iu] }, es: { mind: [/día siguiente, el asistente normalmente ya ha olvidado/iu] } }
  },
  {
    id: 'jegyzetapp-csak-a-keszuleken',
    leiras: '„A jegyzetalkalmazásod csak a készülékeden van” — a legtöbb jegyzetapp felhőbe is szinkronizál (support.apple.com: Notes és iCloud; 2027-01-01).',
    javitas: 'Notes apps often sync to the cloud. For private copies tell the reader to use a local file.',
    nyelvek: { en: { mind: [/notes app, which lives only on your device/iu] }, hu: { mind: [/jegyzetalkalmazás\p{L}*, amely csak a készüléked/iu] }, es: { mind: [/aplicación de notas, que solo está en tu dispositivo/iu] } }
  },
  {
    id: 'sum-ures-cella-hiba',
    leiras: '„#REF!/#VALUE!: általában egy cella üres volt” — a SUM az üres cellát kihagyja; a #REF! törölt vagy felülírt cella, a #VALUE! szöveg vagy rejtett szóköz (support.microsoft.com; 2027-01-01).',
    javitas: 'SUM ignores empty cells. #REF! means a referenced cell was deleted or pasted over; #VALUE! means text or a hidden space where a number should be.',
    nyelvek: { en: { mind: [/#(?:REF|VALUE)![\s\S]{0,140}\bcell was empty/u] }, hu: { mind: [/#(?:REF|VALUE)![\s\S]{0,160}cella üres volt/u] }, es: { mind: [/#(?:REF|VALUE)![\s\S]{0,160}celda estaba vacía/u] } }
  },
  {
    id: 'lap-masolasa-plusz-jellel',
    leiras: '„Másold a lapot: keresd a kis + jelet alul” — a + új, üres lapot ad; másolni a lapfül menüjéből lehet: Duplicate, illetve Move or Copy (support.google.com/docs/answer/1218656; support.microsoft.com; 2027-01-01).',
    javitas: 'The + button adds an empty sheet. To copy a sheet use the sheet tab menu: Duplicate in Google Sheets, Move or Copy > Create a copy in Excel.',
    nyelvek: { en: { mind: [/duplicate the sheet[^.]{0,40}\(look for a small "\+"/iu] }, hu: { mind: [/(?:duplikál|másol)\p{L}* a lapot[^.]{0,40}\(keress egy kis "\+"/iu] }, es: { mind: [/duplicar la hoja[^.]{0,40}\(busca un pequeño "\+"/iu] } }
  },
  {
    id: 'fa-rajzolojelek-neve',
    leiras: 'A ├── └── jelek nem „kötőjelek és nagyobb-mint jelek”, hanem vonalrajzoló karakterek (unicode.org, Box Drawing; 2027-01-01).',
    javitas: 'Call ├── and └── line-drawing (box-drawing) characters, not dashes or greater-than symbols.',
    nyelvek: { en: { mind: [/greater-than symbols? \(├/iu] }, hu: { mind: [/nagyobb-mint jel\p{L}* \(├/iu] }, es: { mind: [/mayor-que \(├/iu] } }
  },
  {
    id: 'szabadido-tulbecsles-szam',
    leiras: '„A legtöbben 2–3-szorosan túlbecsülik a szabadidejüket” — kitalált statisztika, a cikkhez semmilyen forrás nem volt (aiworldhq.com saját útmutató átnézése; 2027-01-01).',
    javitas: 'Do not give an invented number for how much people overestimate their free time; say it is easy to guess too high.',
    nyelvek: { en: { mind: [/people overestimate (?:free time )?by \d/iu] }, hu: { mind: [/\d\s?× túlbecsül/iu] }, es: { mind: [/infla por \d o \d veces/iu] } }
  },
  {
    id: 'uj-csevegesben-nincs-emlek',
    leiras: '„Az új csevegésben az eredmény csak attól függ, amit most küldesz” / „nincs emléke a korábbi beszélgetésekről” — a ChatGPT és a Gemini memóriája korábbi csevegésekből is meríthet (help.openai.com Memory FAQ; support.google.com/gemini/answer/16598469; 2027-01-01).',
    javitas: 'A new chat keeps the earlier conversation out of view, but an assistant with memory turned on may still use details from past chats. Never say a new chat has no memory or that the result depends only on what you send now.',
    nyelvek: {
      en: { mind: [/\b(?:fresh|new|clean) chat\b[^.]{0,60}\b(?:depends only on what you (?:send|type)|no (?:leftover )?memory (?:of|from) (?:past|earlier|previous))|\bAI sees only what is in this conversation\b/iu] },
      hu: { mind: [/(?:csevegés|beszélgetés)\p{L}*[^.]{0,60}(?:csak attól függ, amit most|semmilyen korábbi munkamenethez nincs köze|ne maradjon memóriája)|AI csak azt látja, ami ebben a beszélgetésben/iu] },
      es: { mind: [/nuevo chat[^.]{0,60}no arrastre memoria|chat (?:nuevo|limpio)[^.]{0,40}(?:depende solo de lo que envíes|sin recuerdos de sesiones)|IA solo ve lo que aparece en esta conversación/iu] }
    }
  },
  {
    id: 'video-eszkoz-nem-olvas-forgatokonyvet',
    leiras: '„A videókészítő nem tudja egyszerre elolvasni a teljes forgatókönyvet” — van, amelyik tudja (adobe.com/products/firefly/features/storyboard; invideo.io; 2027-01-01).',
    javitas: 'Many video generators make one short clip per description, but some accept a whole script and split it into scenes. Do not say a video tool cannot read a whole script.',
    nyelvek: {
      en: { mind: [/\bvideo tool can(?:not|['’]t) read (?:your|the|a) whole script\b/iu] },
      hu: { mind: [/videókészítő nem tudja egyszerre elolvasni a teljes forgatókönyvet/iu] },
      es: { mind: [/herramienta de vídeo no puede leer todo el guion/iu] }
    }
  },
  {
    id: 'mi-nem-tud-uzenetet-kuldeni',
    leiras: '„Az MI-asszisztens nem tud üzenetet / e-mailt küldeni helyetted” általánosan — több asszisztens már tud, ha összekötötted (Gemini–Gmail, Copilot–Outlook, Alexa+). Igaz csak adott eszközre (Duck.ai) — 2027-01-01.',
    javitas: 'Some assistants can send messages once connected to your account. Do not say an AI assistant cannot send it for you; write "you send it yourself" instead.',
    szovegben: /^(?![\s\S]*Duck\.ai)/u,
    nyelvek: {
      en: { mind: [/\b(?:AI|assistant|it)\b[^.]{0,90}\b(?:cannot|can['’]t) (?:[^.,]{0,30} or )?send (?:it|(?:the |an |your )?(?:final )?(?:e-?mails?|messages?|updates?|repl(?:y|ies)|texts?))\b[^.]{0,30}\bfor you\b/iu] },
      hu: { mind: [/(?:AI|MI|asszisztens|intelligencia)(?!\p{L}{3})[^.]{0,120}(?:nem tud(?:ja)? helyetted (?:elküldeni|[^.]{0,20}küldeni)|nem tudja elküldeni helyetted|helyetted nem tudja elküldeni|nem küldheti el helyetted|nem tudja [^.]{0,60}(?:sem|vagy|és) elküldeni helyetted)/u] },
      es: { mind: [/(?:IA|asistente)(?!\p{L})[^.]{0,120}\bno puede (?:[^.,]{0,30} ni )?(?:enviar|mandar)(?:lo|la)?(?!\p{L})[^.]{0,40}\bpor ti\b/u] }
    }
  },
  {
    id: 'perplexity-kereses-instant-kredit',
    leiras: 'Perplexity: „a keresés nem fogyaszt kreditet” kivétel nélkül — az új felületen az Instant váltja a Search módot, heti kerettel, és fizetős Pro csomagnál a keret után magától kreditből megy tovább (perplexity.ai/help-center 2026121508; 2027-01-01).',
    javitas: 'Perplexity searches are credit-free only in the earlier layout with a separate Search option. In the new layout Instant replaces Search: it has a weekly allowance, and on paid Pro it then continues on credits. Mention Instant next to the claim.',
    szovegben: /Perplexity/u,
    nyelvek: {
      en: { mind: [/\bsearch(?:es)?\b[^.]{0,40}\b(?:do(?:es)?n['’]t|do(?:es)? not|never) (?:use|cost|spend|consume)\b[^.]{0,15}\bcredits?\b/iu], nem: [/\bInstant\b/u] },
      hu: { mind: [/keres[^.]{0,40}\bnem (?:használ|fogyaszt)[^.]{0,10} kredit/iu], nem: [/\bInstant/u] },
      es: { mind: [/búsquedas?[^.]{0,40}\bno (?:gastan?|consumen?|usan?)[^.]{0,10} créditos?/iu], nem: [/\bInstant\b/u] }
    }
  },
  {
    id: 'midjourney-nincs-kattintasonkenti-kredit',
    leiras: 'Midjourney: „minden kattintás egy kreditet használ el” — a Midjourney nem kreditet, hanem Fast (GPU-) időt számol (docs.midjourney.com, Comparing Midjourney Plans; 12-30).',
    javitas: 'Midjourney does not charge a credit per click. Plans include Fast (GPU) time; each job uses some of it. Don\'t write about credits for Midjourney.',
    szovegben: /Midjourney/u,
    nyelvek: {
      en: { mind: [/\bclick\b[^.]{0,30}\b(?:spends|costs|uses) a credit/iu] },
      hu: { mind: [/kattintás egy kreditet/iu] },
      es: { mind: [/clic[^.]{0,20} (?:gasta|consume|cuesta) un crédito/iu] }
    }
  },
  {
    id: 'ready-player-me-megszunt',
    leiras: 'Ready Player Me: a nyilvános avatárkészítő 2026-01-31-én leállt (a Netflix felvásárlása után; techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me) — nem ajánlható kipróbálásra (12-30).',
    javitas: 'Ready Player Me shut down its public avatar creator on January 31, 2026. Don\'t send readers there; remove the step.',
    nyelvek: {
      '*': { mind: [/ready\s*player[\s.]*me/iu], nem: [/shut down|closed|discontinued|no longer|leállt|megszűnt|bezárt|cerró|cerrado|ya no/iu] }
    }
  },
  {
    id: 'kepkereses-nem-bizonyit-ai-arcot',
    leiras: 'Fordított képkeresés: ha a fotó képügynökségnél vagy modell-adatbázisban is szerepel, az lopott/vásárolt fotót jelez, nem AI-arcot — a képen valódi ember lehet (support.google.com/gemini/answer/16722517: a képkereső az eredeti forrást mutatja; 12-30).',
    javitas: 'A reverse image search shows where a picture came from. A match on a stock photo or model site points to a reused photo of a possibly real person, not to an AI-generated face. Say so instead of "almost certainly synthetic".',
    nyelvek: {
      en: { mind: [/stock (?:photo )?sites?|model databases?/iu, /(?:almost certainly|definitely|surely) (?:synthetic|fake|AI|artificial)/iu] },
      hu: { mind: [/stock|képügynökség|modelladatbázis/iu, /(?:szinte )?biztosan (?:szintetikus|AI|mesterséges|kamu)/iu] },
      es: { mind: [/bancos? de imágenes|bases? de datos de modelos/iu, /casi seguro|seguramente sintétic|sin duda (?:sintétic|falso)/iu] }
    }
  },
  {
    id: 'suno-ingyenes-nem-jogdijmentes',
    leiras: 'Suno: „jogdíjmentes zene podcasthoz, YouTube-hoz” feltétel nélkül — az ingyenes csomaggal készült dal csak magáncélú, nem kereskedelmi; a későbbi előfizetés a régi dalra nem hat vissza (help.suno.com 9601601, 2425729; 12-30).',
    javitas: 'Suno songs made on the free plan are for personal, non-commercial use only and can\'t be monetized; subscribing later doesn\'t change that. Commercial use needs a paid plan at the time of creation. Never promise "royalty-free" Suno music without this.',
    szovegben: /\bSuno/u,
    nyelvek: {
      en: { mind: [/royalty-free/iu, /music|loop|song|track/iu], nem: [/\bplan\b|non-commercial|not royalty|isn(?:'|’)t royalty|terms/iu] },
      hu: { mind: [/jogdíjmentes/iu, /zen|loop|dal/iu], nem: [/csomag|előfizet|nem jogdíjmentes|feltétel/iu] },
      es: { mind: [/libres? de (?:regalías|derechos)/iu, /música|loop|bucle|canci/iu], nem: [/\bplan|no es libre|no comercial|condiciones/iu] }
    }
  },
  {
    id: 'deepseek-kitalalt-gomb',
    leiras: 'DeepSeek: a kapcsoló neve DeepThink (egybe), a keresésé Search (www.deepseek.com/en; 12-30). „Reasoning Mode”, „Plan & Execute”, „Thought Process”, „Steps Taken” feliratú gomb a hivatalos lapokon nincs — a régi kezdő útmutató találta ki.',
    javitas: 'The DeepSeek buttons are called DeepThink (one word) and Search. Do not offer invented labels such as "Reasoning Mode", "Plan & Execute", "Thought Process" or "Steps Taken".',
    szovegben: /DeepSeek/u,
    nyelvek: {
      '*': { mind: [/Reasoning Mode["”»]?, ["“„«]?Plan & Execute|["“„«]Thought Process["”»] (?:or|vagy|o) ["“„«]Steps Taken|["“„«]?Deep Think["”»]? (?:toggle|kapcsoló)|(?:toggle|interruptor)\b[^.]{0,60}Deep Think/iu], nem: [/Gemini|Google/u] }
    }
  },
  {
    id: 'deepseek-nem-tarolja',
    leiras: 'DeepSeek: „nem tárolja a dokumentumaidat” — az adatvédelmi tájékoztató szerint a bevitt szöveget és a feltöltött fájlt is gyűjti, Kínában tárolja, és fejlesztésre is használhatja (cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html; 12-30).',
    javitas: 'DeepSeek does store what you type and upload (in China, according to its privacy policy) and may use it for improvement unless you turn off "Improve the model for everyone". Never write that it does not store documents or chats.',
    nyelvek: {
      en: { mind: [/DeepSeek/u, /(?:won['’]t|doesn['’]t|does not|will not|never) (?:store|save|keep) (?:your|any|the) (?:documents?|files?|chats?|data|messages)/iu] },
      hu: { mind: [/DeepSeek/u, /nem tárolja (?:a|az) (?:dokumentum|fájl|adat|beszélgetés|üzenet)/iu] },
      es: { mind: [/DeepSeek/u, /no (?:almacena|guarda) (?:tus|sus|los) (?:documentos|archivos|datos|chats|mensajes)/iu] }
    }
  },
  {
    id: 'helyi-modell-nem-mentesit',
    leiras: 'Helyben futó modell: „nem kell aggódnod az ügyfél- vagy céges adatvédelmi szabályok miatt” — a helyi futtatásnál az Ollama nem látja az üzenetet, de felhős modellt is kínál, és a céges szabály ettől még érvényes (docs.ollama.com/faq; 12-30).',
    javitas: 'With a local model, prompts stay on the computer (Ollama also offers cloud models that do not). That does not settle client or company data rules: tell the reader to ask first.',
    nyelvek: {
      en: { mind: [/without (?:worrying about|the risk of) breaching (?:client|customer|company)/iu] },
      hu: { mind: [/anélkül, hogy aggódnod kellene/iu, /adatvédelmi (?:szabály|irányelv)/iu] },
      es: { mind: [/sin preocuparte por incumplir/iu, /privacidad|protección de datos/iu] }
    }
  },
  {
    id: 'copilot-word-nem-formaz',
    leiras: 'Word: „a Copilot csak a szöveggel dolgozik, a formázással, stílusokkal nem” — a Copilot a Wordben formáz is (support.microsoft.com/en-us/word/copilot/edit-rewrite-content: „create, refine, format”; 12-30).',
    javitas: 'Copilot in Word can also format and restructure a document (where editing is available). Do not claim it works only on text; you may add that Clear All Formatting on the Home tab does it without AI.',
    szovegben: /Copilot/u,
    nyelvek: {
      en: { mind: [/Copilot (?:only )?works (?:only )?on (?:the )?text, not on/iu] },
      hu: { mind: [/Copilot (?:csak )?(?:a )?szöveggel dolgozik, nem (?:a )?/iu] },
      es: { mind: [/Copilot (?:solo )?trabaja (?:solo )?(?:sobre|con) el texto, no (?:sobre|con)/iu] }
    }
  },
  {
    id: 'copilot-powerpoint-kitalalt-vazlatgomb',
    leiras: 'PowerPoint: kitalált „Add to presentation” gomb és „Generating outline…” üzenet a Copilot-panelen — a Copilot a kérés után közvetlenül diákat készít (support.microsoft.com/en-us/powerpoint/copilot/create-a-new-presentation-with-copilot-in-powerpoint; 12-30).',
    javitas: 'Copilot in PowerPoint may ask clarifying questions, then creates the slides itself. Do not describe an "Add to presentation" button or a "Generating outline…" message.',
    szovegben: /Copilot[\s\S]*PowerPoint|PowerPoint[\s\S]*Copilot/u,
    nyelvek: {
      en: { mind: [/Add to presentation(?:\*\*)? button|["“]Generating outline(?:…|\.\.\.)/iu] },
      hu: { mind: [/Hozzáadás a (?:prezentációhoz|bemutatóhoz)(?:\*\*)? gomb|„Vázlat (?:generálása|létrehozása)(?:…|\.\.\.)/iu] },
      es: { mind: [/botón (?:\*\*)?(?:Agregar|Añadir) a la presentación|["“«]Generando esquema(?:…|\.\.\.)/iu] }
    }
  },
  {
    id: 'copilot-office-ingyen-alapfunkcio',
    leiras: 'Word/Excel/PowerPoint: „Copilot-licenc nélkül is mennek az alapfunkciók (vázlat, diacím)” — az Office-appok Copilotjához jogosult Microsoft 365-előfizetés kell (support.microsoft.com/en-us/word/copilot/draft-and-add-content-with-copilot-in-word; 12-30).',
    javitas: 'Copilot inside Word, Excel and PowerPoint needs an eligible Microsoft 365 subscription. Without one, the reader can use the Copilot app or copilot.com, not "basic features" inside the Office app.',
    szovegben: /Copilot/u,
    nyelvek: {
      en: { mind: [/(?:don['’]t have (?:it|one|a license)|without (?:it|one|a license))[^.]*basic (?:Copilot )?features/iu] },
      hu: { mind: [/(?:ha nincs ilyened|licenc nélkül)[^.]*alapfunkció/iu] },
      es: { mind: [/(?:si no la tienes|sin (?:ella|licencia))[^.]*funciones básicas/iu] }
    }
  },
  {
    id: 'ollama-wsl-kell',
    leiras: 'Az Ollamához Windowson WSL kell — nem: natív Windows-program, Windows 10 22H2-től, rendszergazdai jog nélkül (docs.ollama.com/windows; 12-29 élő cikkben).',
    javitas: 'Ollama is a native Windows app (Windows 10 22H2 or newer). It does not need WSL or administrator rights.',
    szovegben: /Ollama/u,
    nyelvek: {
      en: { mind: [/(?:needs?|requires?|relies on|install or update|finish setting up|hangs on)(?![\p{L}])[^.]*(?<![\p{L}])WSL(?![\p{L}])/iu], nem: [alak(["doesn't", 'does not', 'no longer', 'without'])] },
      hu: { mind: [/(?<![\p{L}])WSL(?![\p{L}])[^.]*(?:igényl|kell|telepítésének|beállítása|lépcső)/iu], nem: [alak(['nem kell', 'nem igényel', 'nélkül'])] },
      es: { mind: [/(?:necesita|requiere|instalar o actualizar|configurar|paso de)(?![\p{L}])[^.]*(?<![\p{L}])WSL(?![\p{L}])/iu], nem: [alak(['no necesita', 'no requiere', 'sin'])] }
    }
  },
  {
    id: 'sora-hasznalhato-eszkoz',
    leiras: 'A Sora a ma használható videókészítők között (Runway, Pika, Veo, Kling mellett) — az OpenAI megszüntette, a web és az app 2026-04-26-án leállt (help.openai.com/en/articles/20001152; 12-28).',
    javitas: 'OpenAI discontinued Sora (web and app ended April 26, 2026) — never list it among AI video tools the reader can use.',
    nyelvek: { '*': { mind: [/(?<![\p{L}])Sora(?![\p{L}])/u, alak(['Runway', 'Pika', 'Veo', 'Kling', 'Luma', 'OpenAI', 'ChatGPT', 'open', 'use', 'try', 'nyisd meg', 'használd', 'próbáld ki', 'abre', 'usa', 'prueba'], true)],
      nem: [MEGSZUNT.en, MEGSZUNT.hu, MEGSZUNT.es, alak(['ended', 'ending', 'discontinuation', 'discontinues', 'shutting down', 'shutdown', 'leállt', 'leáll', 'leállítja', 'megszüntetése', 'finalizó', 'dejará de', 'cierre', 'descontinuó'], false)] } }
  },
  {
    id: 'docs-kereszthivatkozas-frissites',
    leiras: 'Google Dokumentumok: „a kereszthivatkozás és a feliratok táblázata szerkesztés közben magától frissül” — a súgó szerint kézzel kell frissíteni (Refresh all, Update table of captions; support.google.com/docs/answer/18882431; 12-31 élő cikkben).',
    javitas: 'In Google Docs the caption numbers update by themselves, but cross-references need Insert > Page elements > Cross reference > Refresh all, and the table needs Update table of captions.',
    szovegben: /Google (?:Docs|Dokumentumok|Documentos)/u,
    nyelvek: {
      en: { mind: [/(?:these elements|cross-references) (?:automatically )?update (?:as you edit|by themselves|automatically)/iu] },
      hu: { mind: [/(?:ezek az elemek|a kereszthivatkozások) szerkesztés közben automatikusan frissül/iu] },
      es: { mind: [/(?:estos elementos|las referencias cruzadas) se actualizan (?:mientras editas|solas|automáticamente)/iu] }
    }
  },
  {
    id: 'zapier-mcp-kezi-szerver',
    leiras: 'A Zapier összekötése „+New MCP Server” és „+Add tool” gombokkal — ma az asszisztensben kell hozzáadni a Zapiert (Plugins / Connect, majd Allow), a szervert a Zapier magától létrehozza (docs.zapier.com/mcp/get-started/quickstart; 12-31 élő cikkben).',
    javitas: 'Connect Zapier from inside the AI assistant (ChatGPT: Plugins > Zapier > Connect; Claude: ask it to connect to Zapier MCP, then Connect), then click Allow. Zapier creates the server itself; the reader does not click "+New MCP Server" or "+Add tool".',
    szovegben: /Zapier/u,
    nyelvek: { '*': { mind: [/\+ ?(?:New MCP Server|Add tool)(?![\p{L}])/iu] } }
  },
  {
    id: 'amazon-quick-nev',
    leiras: 'Az „Amazon Quick” név: a termék neve 2026 novembere óta AWS Quick (aws.amazon.com/blogs/machine-learning/professional-work-deserves-professional-tools-meet-aws-quick: „we’re now AWS Quick”; a régi bejegyzéseket is átírták).',
    javitas: 'Write "AWS Quick". The old name may appear only once, as "formerly Amazon Quick".',
    nyelvek: { '*': { mind: [/(?<!(?:formerly|previously|korábban|korábbi nevén|antes|anteriormente) (?:called |known as |llamado )?)Amazon Quick(?![\p{L}])/iu] } }
  },
  {
    id: 'lumo-fiok-kotelezo',
    leiras: 'A Proton Lumo csak Proton-fiókkal használható — a súgó szerint fiók nélkül, vendégként is ingyenes; fiók csak a beszélgetések megőrzéséhez kell (lumo.proton.me; proton.me/support/lumo-getting-started; 2027-01-01, öt élő útmutatóban).',
    javitas: 'Lumo works for free without an account (guest access at lumo.proton.me or in the app). A Proton Account is only needed to keep your chats: guest chats are erased when the session ends.',
    szovegben: /(?<![\p{L}])Lum[oó]/u,
    nyelvek: {
      en: { mind: [/(?<![\p{L}])you need one (?:first|to (?:sign in|use Lumo))|^(?:start|begin) by (?:logging|signing) in to your Proton Account/iu] },
      hu: { mind: [/^szükséged van rá a bejelentkezéshez és a Lum|(?:először|előbb) szükséged lesz egyre|^(?:kezdd azzal, hogy bejelentkezel|először jelentkezz be) a Proton-fiók/iu] },
      es: { mind: [/^necesitas una para iniciar sesión y acceder a tus chats|así que (?:primero|antes) necesitas una|^empieza (?:iniciando|por iniciar) sesión en tu cuenta de Proton/iu] }
    }
  },
  {
    id: 'gemini-carbon-meg-tesztben',
    leiras: 'A Gemini 4 Carbon „még tesztelés alatt áll, nincs kiadási dátuma” — 2026-11-10 óta elérhető fejlesztőknek, cégeknek és a Google AI Ultra előfizetőinek (blog.google/innovation-and-ai/models-and-research/gemini-models/gemini-4-carbon-now-available; 2027-01-02, élő cikkben és keresőleírásban).',
    javitas: 'Gemini 4 Carbon has been available since November 10, 2026 to developers, enterprises and Google AI Ultra subscribers. Do not say it is still in testing or has no launch date.',
    szovegben: /Carbon/u,
    nyelvek: {
      en: { mind: [/Carbon (?:is still|stays|remains|is) in (?:pre-release )?testing|^for now it is in pre-release testing/iu] },
      hu: { mind: [/Carbont? (?:egyelőre tesztelik|tesztelés alatt)|Carbon [^.\n]{0,60}tesztelésben marad|^egyelőre bevezetés előtti tesztelésben/iu] },
      es: { mind: [/Carbon (?:sigue|está) en (?:fase de )?pruebas|^por ahora se encuentra en pruebas previas/iu] }
    }
  }
];

export const NYELVEK = ['en', 'hu', 'es'];

// ── MONDATBONTÁS ────────────────────────────────────────────────────
// Soronként, a soron belül mondatvégi írásjel (+ záró idézőjel/zárójel) + szóköz + nagybetű/idézőjel
// mentén. A rövidítésnél NEM vág: a spanyol „inglés (EE. UU.)” különben két mondatra esne, és a minta
// egyikben sem illeszkedne. A frontmatter (title:, subtitle:) is élő szöveg (a cím az oldalon), ezért
// NEM dobjuk el. A markdown-kiemelés (**, __, *) kimarad: „set to **English (US)**” is a minta alá essen.
const ROVIDITES = /(?<![\p{L}])(?:EE|UU|U\.S|e\.g|i\.e|etc|vs|approx|Dr|Mr|Mrs|Ms|St|Sr|Sra|pl|kb|stb|ill|ld|vö)\.$/u;
export function mondatokra(szoveg) {
  const ki = [];
  for (const sor of String(szoveg || '').split(/\r?\n/)) {
    const s = sor.replace(/\*\*|__|\*/g, '').trim();
    if (!s) continue;
    let eleje = 0;
    for (const m of s.matchAll(/[.!?…]["”’»)\]]*\s+(?=[\p{Lu}¿¡"„“'«(\[])/gu)) {
      if (ROVIDITES.test(s.slice(Math.max(eleje, m.index - 5), m.index + 1))) continue;
      const vege = m.index + m[0].replace(/\s+$/, '').length;
      ki.push(s.slice(eleje, vege).trim());
      eleje = m.index + m[0].length;
    }
    const maradek = s.slice(eleje).trim();
    if (maradek) ki.push(maradek);
  }
  return ki;
}

// A KIVÉTEL (`nem`) a SZOMSZÉD mondatokban is érvényes (2026-11-02, kód-átnézés): „Alexa+ is a paid subscription.
// It is included with Prime.” helyes — a Prime a következő mondatban áll. Az állítás (`mind`/`egyik`) mondatonként.
function illeszkedik(szabaly, mondat, kornyezet = mondat) {
  if (!szabaly) return false;
  if (!(szabaly.mind || []).every(rx => rx.test(mondat))) return false;
  if ((szabaly.egyik || []).length && !szabaly.egyik.some(rx => rx.test(mondat))) return false;
  if (!(szabaly.mind || []).length && !(szabaly.egyik || []).length) return false;
  return !(szabaly.nem || []).some(rx => rx.test(kornyezet));
}

/**
 * Az ismert tévedések a szövegben, mondatonként (egy mondat több tévedést is hordozhat).
 * @param {string} szoveg
 * @param {'en'|'hu'|'es'} [nyelv]  megadva: annak a nyelvnek a mintái + a nyelvfüggetlenek;
 *                                    elhagyva: MINDEN nyelv mintája (pl. ismeretlen nyelvű lecke)
 * @returns {{id: string, mondat: string}[]}
 */
// LEJÁRAT (2026-11-08): egy cáfolat csak addig igaz, amíg a termék él. A `lejar` napjától (YYYY-MM-DD, UTC) a szabály
// nem fut — a GPT Store 2026-12-11-én tényleg megszűnik, onnan a „bezárt” mondat helyes. `ma` a teszthez adható meg.
export const maiNap = () => new Date().toISOString().slice(0, 10);
export const ervenyes = (t, ma = maiNap()) => !t.lejar || ma < t.lejar;

export function tevedesekASzovegben(szoveg, nyelv, ma = maiNap()) {
  const nyelvek = NYELVEK.includes(nyelv) ? [nyelv] : NYELVEK;
  const teljes = String(szoveg || '');
  const szabalyok = TEVEDESEK.filter(t => ervenyes(t, ma) && (!t.szovegben || t.szovegben.test(teljes)));
  const ki = [];
  const mm = mondatokra(teljes);
  mm.forEach((mondat, i) => {
    const kornyezet = [mm[i - 1], mondat, mm[i + 1]].filter(Boolean).join(' ');
    for (const t of szabalyok) {
      if (illeszkedik(t.nyelvek['*'], mondat, kornyezet) || nyelvek.some(ny => illeszkedik(t.nyelvek[ny], mondat, kornyezet))) ki.push({ id: t.id, mondat });
    }
  });
  return ki;
}

// ── A LECKE FORDÍTOTT ALAKJA (2026-11-01) ───────────────────────────
// A tény-ellenőrző leckéje „Avoid stating (may be removed/false): <állítás>” vagy „Do not claim this exists …”
// — vagyis a benne álló állítás az, amit az író NE írjon le. A 10-29-i kár pont így terjedt: „Avoid stating:
// Le Chat also has mobile apps”, „Avoid stating: ChatRTX application (entire tool name - rebranded)” — a cáfolt
// tévedés itt nem a mondatban áll, hanem a TILTÁSBAN. Ezért a tiltó lecke akkor is téves, ha egy hivatalos
// forrással megerősítetten ÉLŐ terméket nevez meg (a 10-29-én tévesen „megszűntnek / nem létezőnek” hitt nevek).
// A többi tiltó lecke marad (a 3 ember által megerősített „nem létezik” lecke — Home-recept, Naptár-összefoglaló,
// Outlook — egyik nevet sem tartalmazza).
const TILTO_LECKE = /^\s*(?:Avoid stating|Do not claim this exists)(?![\p{L}])/iu;
// ⚠️ A ChatRTX-et az NVIDIA 2026-01-21-én MEGSZÜNTETTE (github.com/NVIDIA/ChatRTX) — mégis itt marad: ez a lista a
// „ChatRTX-et átnevezték NVIDIA Chatre” típusú (08-31-i, HAMIS) tiltó leckét tartja távol a promptoktól. Hogy róla ne
// szülessen új útmutató, azt a core/megszunt-eszkozok.js intézi (2026-11-04).
export const ELO_TERMEKEK = ['Le Chat', 'GPT Store', 'OpenAI Playground', 'Alexa+', 'ChatRTX'];
// a GPT Store 2026-12-11-én megszűnik (help.openai.com/en/articles/20001519) → onnan a „ne állítsd, hogy van” lecke helyes
const ELO_TERMEK_LEJAR = { 'GPT Store': '2026-12-11' };
const eloTermek = (ma = maiNap()) => alak(ELO_TERMEKEK.filter(n => !ELO_TERMEK_LEJAR[n] || ma < ELO_TERMEK_LEJAR[n]), false);

/**
 * Ismert (hivatalos forrással cáfolt) tévedést hordoz-e a lecke szövege? (→ ne mentsük, ne adjuk promptba)
 * Igaz, ha (a) bármelyik nyelv tévedés-mintája illeszkedik egy mondatára, vagy (b) tiltó lecke („Avoid stating…”,
 * „Do not claim this exists…”), amely megerősítetten élő terméket nevez meg.
 */
// A HELYES FIGYELMEZTETÉS nem téves lecke (2026-11-02, kód-átnézés): „Never write ‘Mistral Chat’ — the assistant is
// Vibe (formerly Le Chat).” épp a tévedés ELLEN szól, eddig mégis kiesett. Csak a kifejezett írás-tiltás számít — az
// „Avoid stating …” NEM: az a tény-ellenőrző gépi alakja, amelynek tartalma a 10-29-i kárnál épp a téves állítás volt.
const FIGYELMEZTETES = /(?<![\p{L}])(?:never|do not|don['’]t|nem szabad|ne)\s+(?:write|writing|call|calling|use|using|say|saying|name|naming|refer to|írd|írj|hívd|nevezd|használd)(?![\p{L}])/iu;
const NEV_SZABALY = new Set(TEVEDESEK.filter(t => t.nyelvek['*']).map(t => t.id));

export function tevesLecke(szoveg, ma = maiNap()) {
  const s = String(szoveg || '');
  if (!s.trim()) return false;
  // CSAK a kitalált-NÉV szabályoknál ('*': Mistral Chat, NVIDIA Chat, Apple Intelligence+, iOS 19) — a „Le Chat was
  // discontinued — do not use it” lecke maga a tévedés, az nem mentesülhet.
  const talalat = tevedesekASzovegben(s, undefined, ma).filter(x => !(NEV_SZABALY.has(x.id) && FIGYELMEZTETES.test(x.mondat)));
  return talalat.length > 0 || (TILTO_LECKE.test(s) && eloTermek(ma).test(s));
}

/**
 * A javítás ÚJ ismert tévedései: ha a javított szövegben TÖBB a találat, mint az eredetiben, azok a
 * javított szöveg találatai, amelyek mondata az eredetiben nem volt tévedés. Üres tömb = mehet.
 */
export function ujTevedesek(eredeti, javitott, nyelv = 'en') {
  const regi = tevedesekASzovegben(eredeti, nyelv), uj = tevedesekASzovegben(javitott, nyelv);
  if (uj.length <= regi.length) return [];
  const regiMondat = new Set(regi.map(x => x.id + '|' + x.mondat));
  const ki = uj.filter(x => !regiMondat.has(x.id + '|' + x.mondat));
  return ki.length ? ki : uj.slice(regi.length);
}

/**
 * ELLENŐRZŐ-KAPU (2026-11-04, user: „jó lenne, ha nem fordulnának elő ezek a hibák még egyszer!”): eddig a lista csak a
 * memóriát, a tény-ellenőrző javítását és a korpusz-tesztet védte — az ÚJ cikk ismert tévedéssel is kimehetett, és csak
 * utólag derült ki. Most az ellenőrző ELUTASÍT (KNOWN_FALSE_CLAIM, core/auto-check-codes.js), és az átdolgozás a
 * `javitas` szöveget kapja útmutatónak.
 * @param {string} markdown  a cikk teljes markdownja (frontmatterrel)
 * @param {'en'|'hu'|'es'} [nyelv='en']
 * @returns {string|null} „KNOWN_FALSE_CLAIM: …” vagy null
 */
export function tevedesJelzes(markdown, nyelv = 'en') {
  const talalat = tevedesekASzovegben(markdown, nyelv);
  if (!talalat.length) return null;
  const idk = [...new Set(talalat.map(x => x.id))];
  const utmutatas = idk.map(id => {
    const x = TEVEDESEK.find(e => e.id === id);
    return x?.javitas || x?.leiras || id;
  });
  return `KNOWN_FALSE_CLAIM: ${talalat.length} ismert, hivatalos forrással cáfolt állítás (${talalat.slice(0, 2).map(x => `"${x.mondat.slice(0, 90)}"`).join('; ')}). `
    + 'Fix: ' + utmutatas.join(' | ');
}

export default { TEVEDESEK, NYELVEK, ELO_TERMEKEK, mondatokra, tevedesekASzovegben, tevesLecke, ujTevedesek, tevedesJelzes, ervenyes, maiNap };
