// ===================================================================
// TESZT — ismert (hivatalos forrással CÁFOLT) tévedések, core/ismert-tevedesek.js (2026-11-01)
// Ingyenes, hálózat nélküli. Három rész:
//   (a) egységtesztek: minden tévedésre pozitív ÉS negatív (helyes megfogalmazású) példa;
//   (b) memória-szűrő: a téves lecke nem menthető, és a meglévő sem jön vissza keresésből / promptból —
//       SAJÁT ideiglenes táron (MEMORY_STORE_PATH), az éles memory/store.json-hoz NEM nyúl;
//   (c) KORPUSZ: az élő cikkek (content/articles) és fordításaik (content/translations hu/es) szövegében
//       0 találat az elvárt. Bukáskor a fájl, a nyelv, a tévedés és a mondat a kimenetben.
// ===================================================================
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TEVEDESEK, NYELVEK, mondatokra, tevedesekASzovegben, tevesLecke, ujTevedesek, tevedesJelzes, ervenyes } from './ismert-tevedesek.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = async (nev, fn) => {
  try { await fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) {
    bukott++;
    // a korpusz-bukásnál a TELJES lista kell (fájl + mondat), nem csak az első sor
    const sorok = String(e && e.message).split('\n');
    console.log('  ❌ ' + nev + '\n     ' + sorok.slice(0, 80).join('\n     ') + (sorok.length > 80 ? `\n     … és még ${sorok.length - 80} sor` : ''));
  }
};
console.log('🧪 Ismert tévedések\n');

// ── (a) EGYSÉGTESZTEK ───────────────────────────────────────────────
const lefedett = new Set();
// `ma`: a lejárattal (TEVEDESEK[].lejar) bíró szabály tesztje rögzített napon fut, különben a lejárat napján elbukna
const van = (id, s, ny, ma) => {
  const ids = tevedesekASzovegben(s, ny, ma).map(x => x.id);
  assert.ok(ids.includes(id), `${id} [${ny}] nem fogta: ${s}`);
  lefedett.add(id);
};
const nincs = (s, ny) => assert.deepEqual(tevedesekASzovegben(s, ny).map(x => x.id), [], `[${ny}] tévesen fogta: ${s}`);

await t('📋 a lista ép: egyedi azonosító, magyar leírás forrással, csak ismert nyelvkulcs', () => {
  const ids = TEVEDESEK.map(x => x.id);
  assert.equal(new Set(ids).size, ids.length, 'ismétlődő azonosító');
  for (const x of TEVEDESEK) {
    assert.match(x.id, /^[a-z0-9-]+$/);
    assert.ok(x.leiras && /[áéíóöőúüű]/.test(x.leiras), x.id + ': nincs magyar leírás');
    assert.match(x.leiras, /\.(com|ai|co|gov|me|org|google)\b/, x.id + ': a leírásból hiányzik a cáfoló hivatalos forrás');
    for (const k of Object.keys(x.nyelvek)) assert.ok(k === '*' || NYELVEK.includes(k), x.id + ': ismeretlen nyelv ' + k);
  }
});

await t('💳 Alexa+ „fizetős” a Prime említése nélkül — fogja; Prime-mal vagy Alexa+ nélkül nem', () => {
  van('alexa-plus-fizetos', 'Alexa+ is a paid subscription tier that adds conversational features.', 'en');
  van('alexa-plus-fizetos', "Some features require Alexa+ (Amazon's paid subscription).", 'en');
  van('alexa-plus-fizetos', 'Alexa+ is a paid add-on for Echo owners.', 'en');
  van('alexa-plus-fizetos', 'Az Alexa+ egy fizetős előfizetéses csomag, amely több funkciót ad.', 'hu');
  van('alexa-plus-fizetos', 'Az Alexa+ az Amazon fizetős szolgáltatása.', 'hu');
  van('alexa-plus-fizetos', 'Alexa+ es un nivel de suscripción de pago.', 'es');
  // a spanyol „Primero” NEM a Prime (élő korpusz-eset): a tévedést ettől még fogni kell
  van('alexa-plus-fizetos', 'Primero, ten en cuenta que Alexa+ es un servicio de pago.', 'es');
  nincs('Alexa+ is included with Prime; without Prime it is a paid subscription at $19.99 a month.', 'en');
  nincs('Alexa+ is free with Amazon Prime and costs $19.99 a month without it.', 'en');
  nincs('Your Echo needs a paid music service such as Spotify Premium.', 'en');
  nincs('Az Alexa+ a Prime-előfizetés része; Prime nélkül fizetős szolgáltatás.', 'hu');
  nincs('Egyes zenei funkciókhoz fizetős előfizetés kell (például Spotify Premium).', 'hu');
  nincs('Alexa+ está incluido con Prime; sin Prime es un servicio de pago.', 'es');
  // 11-21 élő eset (build-a-reusable-alexa-morning-routine…): a terméknév a „paid … tier” közé ékelve
  van('alexa-plus-fizetos', "Depending on your plan and region, some routine features may sit behind a paid Alexa+ tier — check Amazon's current offering if you're unsure.", 'en');
  van('alexa-plus-fizetos', 'Előfizetéstől és régiótól függően egyes rutinfunkciók fizetős Alexa+ csomag mögé eshetnek — ha nem vagy biztos, nézd meg az Amazon aktuális ajánlatát.', 'hu');
  van('alexa-plus-fizetos', 'Según tu plan y tu región, algunas funciones de rutinas pueden estar detrás de una versión de pago de Alexa+: echa un vistazo a la oferta actual de Amazon si tienes dudas.', 'es');
  nincs("In the US, Alexa+ is included with Amazon Prime; without Prime it's a separate paid plan — check Amazon's Alexa+ page if you're unsure which applies to you.", 'en');
  nincs('Az USA-ban az Alexa+ az Amazon Prime része; Prime nélkül külön fizetős csomag — ha nem vagy biztos benne, melyik vonatkozik rád, nézd meg az Amazon Alexa+ oldalát.', 'hu');
  nincs('En EE. UU., Alexa+ está incluida en Amazon Prime; sin Prime es un plan de pago aparte: consulta la página de Alexa+ de Amazon si no sabes cuál es tu caso.', 'es');
});

await t('🐙 11-21: GitHub Copilot „ingyenes próbaidő” — fogja mindhárom nyelven; a Copilot Free-t és a más eszközt nem', () => {
  van('github-copilot-proba', 'GitHub Copilot is a paid feature on most plans. The free trial may offer limited suggestions.', 'en');
  van('github-copilot-proba', 'A GitHub Copilot a legtöbb csomagban fizetős funkció. Az ingyenes próbaverzió korlátozott számú javaslatot ad.', 'hu');
  van('github-copilot-proba', 'GitHub Copilot es una función de pago en la mayoría de los planes. La prueba gratuita puede ofrecer sugerencias limitadas.', 'es');
  nincs('GitHub Copilot has a free plan, Copilot Free, for individual accounts, with a limited monthly allowance; the paid plans raise the limits.', 'en');
  nincs('A GitHub Copilotnak van ingyenes csomagja (Copilot Free) magánszemélyeknek, korlátozott havi kerettel.', 'hu');
  nincs('GitHub Copilot tiene un plan gratuito, Copilot Free, para cuentas personales, con un límite mensual.', 'es');
  // GitHub Copilot nélkül a „free trial” más termékről szól → nem hiba
  nincs('Start the free trial of the editor, then open the settings.', 'en');
  // a „versión de prueba” = béta (11-05 Xcode-hír, élő korpusz-eset) → nem a Copilot próbaideje
  nincs('GitHub Copilot ya está en Xcode. Una beta es una versión de prueba de un programa, publicada antes de la versión final.', 'es');
});

await t('📦 Alexa+ „nincs széles körben kint” — fogja; a széles körű elérhetőséget nem', () => {
  van('alexa-plus-nincs-kint', 'Alexa+ has not been widely released yet, so most users cannot try it.', 'en');
  nincs('Alexa+ is now widely available in the US.', 'en');
});

await t('🏷️ kitalált nevek: „Mistral Chat”, „NVIDIA Chat”, „Apple Intelligence+” — a valódi nevek (Vibe, ChatRTX, Chat with RTX) nem', () => {
  van('mistral-chat-nev', 'Open Mistral Chat and paste your list.', 'en');
  van('mistral-chat-nev', 'Nyisd meg a Mistral Chat alkalmazást.', 'hu');
  van('mistral-chat-nev', 'Abre Mistral Chat y pega tu lista.', 'es');
  nincs("Mistral's assistant is called Vibe (formerly Le Chat).", 'en');
  van('nvidia-chat-nev', 'Download NVIDIA Chat from the website.', 'en');
  van('nvidia-chat-nev', 'Telepítsd az NVIDIA Chat alkalmazást.', 'hu');
  nincs('Download NVIDIA ChatRTX from nvidia.com.', 'en');
  nincs('Nvidia ChatRTX runs locally on your RTX GPU.', 'en');
  nincs('NVIDIA Chat with RTX was renamed ChatRTX in 2024.', 'en');
  van('apple-intelligence-plusz', 'Apple Intelligence+ adds extra features for subscribers.', 'en');
  nincs('Apple Intelligence + Siri: what changed in iOS 18', 'en');
  nincs('Apple Intelligence is free on supported iPhones.', 'en');
});

await t('🆕 11-04-i leletek: régi ChatGPT-/Qwen-cím, ChatGPT „Team”, Apple Intelligence + „iOS 18” / „nem Pro iPhone” — fogja; a helyeset nem', () => {
  // régi címek — a 11-04-én élőben javított mondatokból
  van('chatgpt-regi-cim', 'Go to **chat.openai.com** in your browser, or open the ChatGPT app.', 'en');
  van('chatgpt-regi-cim', '💬 Példa: Látogasd meg a `https://chat.openai.com` oldalt.', 'hu');
  van('chatgpt-regi-cim', 'Una cuenta gratuita de ChatGPT (regístrate en chat.openai.com).', 'es');
  nincs('Go to **chatgpt.com** in your browser, or open the ChatGPT app.', 'en');
  van('qwen-regi-cim', 'Open tongyi.aliyun.com and sign in.', 'en');
  nincs('Open chat.qwen.ai and sign in.', 'en');
  // ChatGPT Team → Business
  van('chatgpt-team-csomag', 'Paid plans (Plus, Pro, Team) still get priority access in ChatGPT.', 'en');
  van('chatgpt-team-csomag', 'Creating one usually needs a paid ChatGPT plan (Plus, Team, or Enterprise).', 'en');
  van('chatgpt-team-csomag', 'If you use ChatGPT at work through a Team, Business, or Enterprise plan, the admin side changed.', 'en');
  van('chatgpt-team-csomag', 'A fizetős előfizetők – mindenki, aki ChatGPT Plus, Pro, Team vagy Enterprise csomagot használ – nem látják.', 'hu');
  van('chatgpt-team-csomag', 'Los suscriptores de ChatGPT Plus, Pro, Team o Enterprise no los verán.', 'es');
  nincs('Paid plans (Plus, Pro, Business) still get priority access in ChatGPT.', 'en');
  nincs('ChatGPT Team was renamed ChatGPT Business in August 2025.', 'en');
  nincs('To use it you need a paid Claude Pro, Max, Team or Enterprise plan. ChatGPT is different.', 'en');
  nincs('Your team plans its week in ChatGPT.', 'en');
  // Apple Intelligence + „iOS 18” (feltételként)
  van('apple-intelligence-ios-18', "You'll need an iPhone running iOS 18 to use Apple Intelligence.", 'en');
  van('apple-intelligence-ios-18', 'Az Apple Intelligence-hez iOS 18 kell.', 'hu');
  van('apple-intelligence-ios-18', 'Para Apple Intelligence necesitas iOS 18 en tu iPhone.', 'es');
  nincs("You'll need an iPhone running iOS 18.1 to use Apple Intelligence.", 'en');
  nincs('Apple Intelligence + Siri: what changed in iOS 18', 'en');
  nincs('You need iOS 18 for the new Photos layout.', 'en');
  // „nem Pro iPhone”
  van('apple-intelligence-nem-pro-iphone', '**Using a non-Pro iPhone model:** Apple Intelligence only works on iPhone 15 Pro and newer models.', 'en');
  van('apple-intelligence-nem-pro-iphone', 'Nem Pro iPhone-modellt használsz: az Apple Intelligence csak az iPhone 15 Pro-n működik.', 'hu');
  van('apple-intelligence-nem-pro-iphone', 'Usar un modelo de iPhone que no sea Pro: Apple Intelligence solo funciona en el iPhone 15 Pro.', 'es');
  nincs("**Using an iPhone that doesn't support Apple Intelligence:** Apple Intelligence only works on iPhone 15 Pro and newer.", 'en');
});

await t('🏷️ 11-05: „NotebookLM” (2026-07-16 óta Gemini Notebook) — fogja; a „korábbi nevén” megjegyzést, az URL-t és az új nevet nem', () => {
  // a 11-05 előtt élő mondatokból
  van('notebooklm-regi-nev', '> **In short:** NotebookLM, Google\'s free AI notebook, can generate spoken audio summaries.', 'en');
  van('notebooklm-regi-nev', "# NotebookLM's Audio Features: What It Can Do and Who It's For", 'en');
  van('notebooklm-regi-nev', 'Töltsd be a három olvasmányodat egy friss NotebookLM-jegyzetfüzetbe.', 'hu');
  van('notebooklm-regi-nev', 'Nyisd meg a NotebookLM-et a böngészőben.', 'hu');
  van('notebooklm-regi-nev', 'Mete tus tres lecturas en un cuaderno nuevo de NotebookLM.', 'es');
  nincs('> **In short:** Gemini Notebook (formerly NotebookLM), Google\'s free AI notebook, can generate audio summaries.', 'en');
  nincs('A Gemini Notebook (korábbi nevén NotebookLM) a Google ingyenes AI-notebookja.', 'hu');
  nincs('Gemini Notebook (antes NotebookLM) puede generar resúmenes en audio.', 'es');
  nincs('Google renamed NotebookLM to Gemini Notebook in July 2026.', 'en');
  nincs('NotebookLM is now Gemini Notebook.', 'en');
  nincs('Read the [study guide](/article/how-to-use-notebooklm-to-study-three-sources) next.', 'en');
  nincs('Open Gemini Notebook and create a notebook.', 'en');
});

await t('🚦 tevedesJelzes(): az ellenőrzőnek KNOWN_FALSE_CLAIM + angol javítási útmutatás; tiszta szövegre null', () => {
  const j = tevedesJelzes('# Title\n\nGo to chat.openai.com and sign in.', 'en');
  assert.match(j, /^KNOWN_FALSE_CLAIM: 1 /);
  assert.match(j, /chatgpt\.com/, 'a javítási útmutatás hiányzik');
  assert.equal(tevedesJelzes('# Title\n\nGo to chatgpt.com and sign in.', 'en'), null);
  assert.equal(tevedesJelzes('', 'en'), null);
  for (const x of TEVEDESEK.filter(e => /^(chatgpt|qwen|apple-intelligence-(ios|nem))/.test(e.id))) assert.ok(x.javitas, x.id + ': nincs angol javitas');
});

await t('🔌 az ellenőrző ELUTASÍT ismert tévedésnél: importálja és meghívja a kaput, a kód blokkoló', async () => {
  const src = readFileSync(join(ROOT, 'agents', 'ellenorzo', 'agent.js'), 'utf-8');
  assert.ok(src.includes("import { tevedesJelzes } from '../../core/ismert-tevedesek.js';"), 'az ellenőrző nem importálja a kaput');
  assert.match(src, /const tev = tevedesJelzes\(articleMarkdown, 'en'\);\s*if \(tev\) issues\.push\(tev\);/, 'az ellenőrző nem hívja meg a kaput');
  const { isBlocking } = await import('./auto-check-codes.js');
  assert.ok(isBlocking(tevedesJelzes('Go to chat.openai.com.', 'en')), 'a KNOWN_FALSE_CLAIM nem blokkol');
});

await t('📱 „iOS 19” — fogja; a 18→26 számozás-váltást magyarázó mondat és az iOS 18.1 nem', () => {
  van('ios-19', 'Update your iPhone to iOS 19 first.', 'en');
  van('ios-19', 'Először frissíts iOS 19-re.', 'hu');
  van('ios-19', 'Actualiza a iOS 19 antes de empezar.', 'es');
  nincs('Apple went from iOS 18 straight to iOS 26, so there is no iOS 19.', 'en');
  nincs('Requires iOS 18.1 or later.', 'en');
  nincs('Works on iOS 190 devices.', 'en');
});

await t('🪦 „megszűnt”: Le Chat / GPT Store / OpenAI Playground — fogja mindhárom nyelven; a használati mondatot és az átnevezést nem', () => {
  van('le-chat-megszunt', 'Mistral discontinued Le Chat earlier this year.', 'en');
  van('le-chat-megszunt', 'A Le Chat megszűnt, ezért mást használj.', 'hu');
  van('le-chat-megszunt', 'Le Chat fue descontinuado, así que usa otra herramienta.', 'es');
  nincs('Le Chat was renamed Vibe; the app was not discontinued.', 'en');
  nincs('Open Le Chat and start a new conversation.', 'en');
  nincs('Abre Le Chat y empieza una conversación.', 'es');
  van('gpt-store-megszunt', 'OpenAI shut down the GPT Store in 2025.', 'en', '2026-11-08');
  van('gpt-store-megszunt', 'A GPT Store bezárt.', 'hu', '2026-11-08');
  van('gpt-store-megszunt', 'La GPT Store cerró en 2025.', 'es', '2026-11-08');
  nincs('Browse the GPT Store to find a custom GPT.', 'en');
  nincs('A GPT Store-ban keress egy egyedi GPT-t.', 'hu');
  van('openai-playground-megszunt', 'OpenAI retired the Playground, so use the API directly.', 'en');
  van('openai-playground-megszunt', 'Az OpenAI megszüntette a Playgroundot.', 'hu');
  van('openai-playground-megszunt', 'El Playground de OpenAI ya no existe.', 'es');
  // a „Playground” önmagában a Picsart AI Playground is lehet
  nincs('Picsart AI Playground was discontinued in some regions.', 'en');
  nincs('Open the OpenAI Playground at platform.openai.com/playground.', 'en');
});

await t('🍎 Apple Intelligence „csak angolul (US)” — fogja (a lépés-mondatot is); a Google-funkció igaz „csak angol” mondatát nem', () => {
  van('apple-intelligence-csak-angol', 'Apple Intelligence only works when your device language is set to English (US).', 'en');
  van('apple-intelligence-csak-angol', 'Turn on Apple Intelligence in Settings.\nTap iPhone Language and select English (US).', 'en');
  van('apple-intelligence-csak-angol', '## Step 2 — Set language to English (US)\nApple Intelligence needs it.', 'en');
  van('apple-intelligence-csak-angol', 'Az Apple Intelligence csak akkor működik, ha a készülék nyelve angol (amerikai).', 'hu');
  van('apple-intelligence-csak-angol', 'Apple Intelligence requiere que el idioma del dispositivo esté configurado en inglés (EE. UU.).', 'es');
  // Apple Intelligence nélküli szöveg: a Gmail „Help me write” valóban csak angolul indult (10-31-i hír)
  nincs('To use Help me write in Gmail, set your language to English (US).', 'en');
  nincs("Google Slides' new feature is only available in English for now.", 'en');
  nincs('A Google Diák új funkciója egyelőre csak angolul érhető el.', 'hu');
  nincs('Apple Intelligence works in many languages, including Hungarian and Spanish.', 'en');
  nincs('Az Apple Intelligence magyarul is elérhető.', 'hu');
});

// ── 2026-11-08: KITALÁLT FELÜLET — a pozitív esetek a javítás ELŐTTI élő mondatok (0b903e26~1, 3995fd66~1) ──
const GF = 'Open Google Photos on your phone. ';
await t('🖼️ Google Fotók kitalált fül / menüút / arccsoport — fogja; a súgó szerinti lépést nem', () => {
  van('google-fotok-kitalalt-felulet', GF + 'At the bottom of the screen you’ll see five icons: Photos, Search, Albums, Utilities, and Library.', 'en');
  van('google-fotok-kitalalt-felulet', GF + 'Tap **Library** → **Utilities** → **Album** → name it `Family Summer 2025`.', 'en');
  van('google-fotok-kitalalt-felulet', GF + 'Under **People**, you’ll see headings like **Unknown 1**, **Unknown 2**, and so on.', 'en');
  van('google-fotok-kitalalt-felulet', GF + 'Tap **Add photos** → choose **From your groups** → select the people you want.', 'en');
  van('google-fotok-kitalalt-felulet', 'Nyisd meg a Google Fotók appot. Koppints a **Könyvtár** → **Segédeszközök** → **Album** gombra.', 'hu');
  van('google-fotok-kitalalt-felulet', 'Nyisd meg a Google Fotók appot. A **Személyek** alatt „**Ismeretlen 1**” és hasonló címek jelennek meg.', 'hu');
  van('google-fotok-kitalalt-felulet', 'Abre Google Fotos. Toca **Biblioteca** → **Utilidades** → **Álbum**.', 'es');
  van('google-fotok-kitalalt-felulet', 'Abre Google Fotos. Verás encabezados como **Desconocido 1**, **Desconocido 2**, etc.', 'es');
  nincs(GF + 'Tap **Search**, then tap a face under People & pets and tap **Add a name**.', 'en');
  nincs(GF + 'At the bottom, tap **Collections**, then **Albums**.', 'en');
  // Google Fotók nélküli szövegben a „Library … Utilities” más app (pl. Windows) — nem ez a hiba
  nincs('In the Files app, open Library and then Utilities.', 'en');
});

await t('🟢 Meta AI „zöld csillogó kör / robot-avatár” — fogja; a súgó szerinti gombot és a Gemini-csillagot nem', () => {
  const MA = 'Open WhatsApp and find Meta AI. ';
  van('meta-ai-kitalalt-ikon', MA + 'Look for a circular button, usually green with a small sparkle or star icon, often at the bottom-right.', 'en');
  van('meta-ai-kitalalt-ikon', MA + '**What you see:** A green circle with a sparkle icon, or the "Search" bar.', 'en');
  van('meta-ai-kitalalt-ikon', MA + 'If you don\'t see it, look for a sparkle or four-pointed star icon or check the app\'s top menu.', 'en');
  van('meta-ai-kitalalt-ikon', MA + 'You see "Meta AI" in your results, often with a distinctive robot-like avatar.', 'en');
  van('meta-ai-kitalalt-ikon', 'Nyisd meg a Meta AI-t. **Amit látsz:** Egy zöld kör egy csillogó ikonnal, vagy a "Keresés" sáv.', 'hu');
  van('meta-ai-kitalalt-ikon', 'Nyisd meg a Meta AI-t. Ha nem látod, keress egy csillogó vagy négyágú csillag ikont.', 'hu');
  van('meta-ai-kitalalt-ikon', 'Abre Meta AI. **Lo que verás:** Un círculo verde con un icono de destellos o la barra de **Buscar**.', 'es');
  nincs(MA + 'In Chats, tap the Meta AI button, or search for Meta AI.', 'en');
  nincs('Meta AI and Gemini both work: in Gemini, tap the sparkle icon to start.', 'en');
});

await t('👋 kitalált chatbot-üdvözlés / helyőrző / állapotsor — fogja; a telefonos ügyfélszolgálatot és a leírást nem', () => {
  van('kitalalt-chatbot-udvozles', 'You\'ll know it worked when the screen shows "How can I help today?" with a message box at the bottom.', 'en');
  van('kitalalt-chatbot-udvozles', 'Tapping it opens a screen that says "Welcome to ChatGPT."', 'en');
  van('kitalalt-chatbot-udvozles', 'The app opens to a welcome screen that says "Meet Gemini."', 'en');
  van('kitalalt-chatbot-udvozles', 'You\'ll know it worked when Grok replies with a question like “What’s the first tweet about?”', 'en');
  van('kitalalt-chatbot-udvozles', 'Grok displays a message like "Generating response..." or "Thinking...".', 'en');
  van('kitalalt-chatbot-udvozles', 'In the Copilot panel, you’ll see a text box that says “Ask Copilot anything…”.', 'en');
  van('kitalalt-chatbot-udvozles', 'You’ll see a chat box that says “Ask me anything about this document.”', 'en');
  van('kitalalt-chatbot-udvozles', 'Perplexity shows a spinning icon or a "Generating answer..." message.', 'en');
  van('kitalalt-chatbot-udvozles', 'a Qwen Chat akár egy üzenettel is üdvözölhet, például „Szia, miben segíthetek ma?”', 'hu');
  van('kitalalt-chatbot-udvozles', 'Megjelenik egy üres csevegődoboz valami olyasmi helyőrzővel, mint „Hogyan segíthetek ma?”.', 'hu');
  van('kitalalt-chatbot-udvozles', 'Akkor sikerült, ha Grok „Válasz generálása...” üzenetet mutat.', 'hu');
  van('kitalalt-chatbot-udvozles', 'Qwen Chat podría saludarte con un mensaje tipo "Hola, ¿cómo puedo ayudarte hoy?".', 'es');
  van('kitalalt-chatbot-udvozles', 'Grok muestra un mensaje como "Generando respuesta...".', 'es');
  // valódi korpusz-eset (2026-07-31-i hír): a telefonos ügyfélszolgálat hangja nem képernyőszöveg
  nincs('- Phone support at banks, telcos and airlines — the calm "how can I help you today?" voice is increasingly AI', 'en');
  nincs('You\'ll know it worked when the chat opens with an empty message box at the bottom.', 'en');
  nincs('Gemini\'s answer appears below your message.', 'en');
  nincs('Akkor sikerült, ha megnyílik egy csevegőablak, általában a cég asszisztensének rövid köszöntésével.', 'hu');
  nincs('Meet Gemini 3, our most capable model, announced today.', 'en');
});

await t('⏰ Alexa-rutin kitalált felülete + az „Alexa” szó beírása — fogja; a kimondott parancsot és a helyes beírást nem', () => {
  const AL = 'Open the Alexa app and tap Routines. ';
  van('alexa-rutin-kitalalt-felulet', AL + 'You\'ll know it worked when a screen appears titled "Your Routines".', 'en');
  van('alexa-rutin-kitalalt-felulet', AL + 'Press the **Add trigger** button.', 'en');
  van('alexa-rutin-kitalalt-felulet', AL + 'A field labeled "Enter phrase" opens; type the exact words you want to say.', 'en');
  van('alexa-rutin-kitalalt-felulet', AL + '💬 Example: Type `Alexa, good morning` then tap **Add**.', 'en');
  van('alexa-rutin-kitalalt-felulet', AL + 'Type the exact words you want to say, such as **Alexa, good morning**.', 'en');
  van('alexa-rutin-kitalalt-felulet', 'Nyisd meg az Alexa appot. 💬 Példa: Írd be, hogy `Alexa, jó reggelt`, majd koppints a **Hozzáadás** gombra.', 'hu');
  van('alexa-rutin-kitalalt-felulet', 'Nyisd meg az Alexa appot. Megnyílik egy „Kifejezés megadása" feliratú mező.', 'hu');
  van('alexa-rutin-kitalalt-felulet', 'Abre la app de Alexa. Pulsa el botón **Añadir déclenchee**.', 'es');
  van('alexa-rutin-kitalalt-felulet', 'Abre la app de Alexa. 💬 Ejemplo: Escribe "Alexa, pon la lista para cenar" y confírmala.', 'es');
  // valódi korpusz-esetek: a kimondott parancsban álló ige nem beírás; a „say to Alexa,” nem a beírt mondat
  nincs('Abre la app de Alexa. Di "Alexa, escribe un correo a mi equipo resumiendo la reunión" o "Alexa, redacta un correo corto."', 'es');
  nincs(AL + 'Type the short phrase you\'ll say to Alexa, for example:', 'en');
  nincs(AL + '💬 **Example:** Type "play dinner playlist" and confirm it. Later you\'ll say "Alexa, play dinner playlist".', 'en');
  nincs(AL + 'Type the phrase without the word "Alexa", such as "good morning".', 'en');
  nincs(AL + 'Say "Alexa, good morning" to test it.', 'en');
});

await t('📲 Parancsok kitalált felülete (Untitled Shortcut, Add to Siri, kis kör, ébresztő) — fogja; az Apple-útmutató szerinti lépést nem', () => {
  van('parancsok-kitalalt-felulet', 'A blank shortcut editor appears with “Untitled Shortcut” at the top.', 'en');
  van('parancsok-kitalalt-felulet', 'Below it you’ll see a search bar that says “Type a name or choose an action.”', 'en');
  van('parancsok-kitalalt-felulet', 'You’ll know it worked when the canvas shows a thin horizontal line labeled “Tap to add action”.', 'en');
  van('parancsok-kitalalt-felulet', 'Select it, then drag the small circle on the right side of the **Ask for Input** card onto the next card.', 'en');
  van('parancsok-kitalalt-felulet', 'Go back to the shortcut list, tap the **…** on “Daily Water Check”, then tap **Add to Siri**.', 'en');
  van('parancsok-kitalalt-felulet', '## Step 6 — Add the Apple Intelligence check', 'en');
  van('parancsok-kitalalt-felulet', 'You\'ll know it worked when the alarm rings and Siri automatically opens the shortcut.', 'en');
  van('parancsok-kitalalt-felulet', 'Megjelenik egy üres parancsszerkesztő, felül a „Névtelen parancs" felirattal.', 'hu');
  van('parancsok-kitalalt-felulet', 'Válaszd ki, majd húzd a **Bevitel kérése** kártya jobb oldalán lévő kis kört a következő kártyára.', 'hu');
  van('parancsok-kitalalt-felulet', 'Tudni fogod, hogy sikerült, amikor az ébresztő megszólal, és Siri automatikusan megnyitja a parancsot.', 'hu');
  van('parancsok-kitalalt-felulet', 'Vuelve a la lista de atajos, toca los **…** en "Daily Water Check" y luego toca **Add to Siri**.', 'es');
  van('parancsok-kitalalt-felulet', 'Sabrás que funcionó cuando suene la alarma y Siri abra el atajo automáticamente.', 'es');
  nincs('Tap **New Shortcut** at the top, tap **Rename**, type **Water Check**, and confirm.', 'en');
  nincs('Build a simple daily habit check-in with Siri and Apple Intelligence', 'en');
  nincs('Add a personal automation: when your alarm is stopped, the automation runs the shortcut. (Automation tab)', 'en');
  nincs('From now on you can start it by voice: activate Siri and then say the name of the shortcut.', 'en');
});

await t('🧩 VS Code „alsó előnézeti sáv” — fogja; a böngészős megnyitást nem', () => {
  van('vscode-elonezeti-sav', 'You\'ll know it worked when VS Code colors the tags and the bottom preview bar reads "Sign-up".', 'en');
  van('vscode-elonezeti-sav', 'Akkor kész, ha a VS Code színezi a címkéket, és az alsó előnézeti sávon a „Sign-up" felirat olvasható.', 'hu');
  van('vscode-elonezeti-sav', 'Sabrás que ha funcionado cuando VS Code coloree las etiquetas y la barra inferior de vista previa muestre "Inscripción".', 'es');
  nincs('In VS Code, save the file, then open it in your web browser to see the page.', 'en');
  nincs('The preview bar in Canva shows your design.', 'en');
});

await t('🎙️ ChatGPT: a mikrofon NEM a hang mód (az a Voice ikon) — a javítás előtti mondatokat fogja, a javítottat nem', () => {
  const G = 'In the ChatGPT app, do this. ';
  van('chatgpt-hangmod-mikrofon', G + '## Step 3 — Tap the microphone icon to start voice mode', 'en');
  van('chatgpt-hangmod-mikrofon', G + 'Next time you want hands-free, open any chat and tap the mic again — it remembers your chosen voice.', 'en');
  van('chatgpt-hangmod-mikrofon', G + 'Open the ChatGPT app, tap the microphone once, and ask:', 'en');
  van('chatgpt-hangmod-mikrofon', G + 'If you don\'t see a microphone, open the side menu (look for a button like ☰ or your profile picture) and look for a setting called **"Voice mode"** or **"Voice chat"**.', 'en');
  van('chatgpt-hangmod-mikrofon', 'ChatGPT. ## 3. lépés – Koppints a mikrofon ikonra a hang mód indításához', 'hu');
  van('chatgpt-hangmod-mikrofon', 'ChatGPT. Nyisd meg a ChatGPT appot, koppints egyszer a mikrofonra, és kérdezd meg:', 'hu');
  van('chatgpt-hangmod-mikrofon', 'ChatGPT. ## Paso 3 — Toca el icono del micrófono para activar el modo de voz', 'es');
  van('chatgpt-hangmod-mikrofon', 'ChatGPT. La próxima vez, abre cualquier chat y vuelve a tocar el micro — recuerda la voz que elegiste.', 'es');
  nincs(G + 'In the message bar, tap the **Voice** icon. Don\'t mix it up with the microphone: in ChatGPT the microphone is **Dictation**.', 'en');
  nincs(G + 'Open the ChatGPT app, tap the Voice icon once, and ask:', 'en');
  nincs(G + 'Need a moment of quiet? Tap the **microphone** control on the Voice screen to mute yourself.', 'en');
  nincs('Gemini Live: tap the microphone icon once and start talking.', 'en'); // nem ChatGPT-szöveg
  nincs('ChatGPT. Nyisd meg a ChatGPT appot, koppints egyszer a Voice ikonra, és kérdezd meg:', 'hu');
});

await t('📎 Claude: gemkapocs helyett „+” gomb — csak a Claude-útmutatóban, más eszköz mellett és videóklipnél nem', () => {
  const C = '---\ntool: "Claude"\n---\n';
  van('claude-gemkapocs-ikon', C + 'Click the **paperclip icon** 📎 next to the message box.', 'en');
  van('claude-gemkapocs-ikon', C + 'You\'ll know it worked when you see an empty message box with a **Send** arrow and a small **+** or paperclip-shaped attach icon nearby.', 'en');
  van('claude-gemkapocs-ikon', C + 'Kattints az üzenetmező melletti **gemkapocs ikonra** 📎.', 'hu');
  van('claude-gemkapocs-ikon', C + 'Az üzenetmező közelében keress egy gemkapocsikont vagy egy pluszjelet.', 'hu');
  van('claude-gemkapocs-ikon', C + 'Haz clic en el **icono de clip** junto a la caja de mensaje.', 'es');
  nincs(C + 'Click the **+** button in the lower-left corner of the chat box and choose **Add files or photos**.', 'en');
  nincs(C + 'In ChatGPT, click the paperclip to attach a file.', 'en'); // más eszköz gemkapcsa
  nincs('---\ntool: "ChatGPT"\n---\nLook for a paperclip icon near the message box, like in Claude.', 'en'); // nem Claude-útmutató
  nincs(C + 'Sube tu clip de vídeo y pide a Claude un resumen.', 'es'); // videóklip
});

await t('📸 Apple Intelligence nem élesít homályos fotót — az állító mondatot fogja, a tagadót nem', () => {
  van('apple-intelligence-elesit', 'Discover how your iPhone\'s smart features, powered by Apple Intelligence, can quickly sharpen fuzzy images.', 'en');
  van('apple-intelligence-elesit', '# Clear Up Blurry iPhone Photos with Apple Intelligence', 'en');
  van('apple-intelligence-elesit', 'Az Apple Intelligence másodpercek alatt élesíti a homályos fotóidat.', 'hu');
  van('apple-intelligence-elesit', 'Apple Intelligence enfoca tus fotos borrosas en segundos.', 'es');
  nincs('One honest note before you start: Apple Intelligence does not sharpen a blurry photo.', 'en');
  nincs('Egy őszinte megjegyzés az elején: az Apple Intelligence nem élesíti a homályos fotót.', 'hu');
  nincs('Una aclaración sincera antes de empezar: Apple Intelligence no enfoca una foto borrosa.', 'es');
  nincs('Use the Sharpness slider in Photos to sharpen the image.', 'en'); // nincs Apple Intelligence a mondatban
});

await t('⭐ Gmail: a Gemini nem „csillag ikon” (a csillag a megcsillagozás) — a „Gemini starts…” mondat nem ez', () => {
  const M = 'Open Gmail. ';
  van('gmail-gemini-csillag-ikon', M + 'Open the latest email thread in Gmail, click the Gemini star icon, and hit **Summarize this email**.', 'en');
  van('gmail-gemini-csillag-ikon', M + '**WHAT YOU SEE:** After opening the email, look for a small star‑shaped icon (often with a subtle glow) near the subject line.', 'en');
  van('gmail-gemini-csillag-ikon', 'Gmail. Nyisd meg a legutóbbi email-szálat a Gmailben, kattints a Gemini csillag ikonra.', 'hu');
  van('gmail-gemini-csillag-ikon', 'Gmail. Abre el último hilo de correo en Gmail y pulsa el icono de la estrella de Gemini.', 'es');
  nincs(M + 'Within a few seconds, Gemini starts typing a response.', 'en');
  nincs(M + 'Click **Ask Gemini** at the top right of Gmail.', 'en');
});

await t('💬 WhatsApp Meta AI: nincs „kék buborék csillogással” — a Gemini-mondat és a javított szöveg nem ez', () => {
  // pozitív példa = a 11-09-i javítás előtti élő mondat (plan-your-next-holiday…, en/hu/es)
  van('whatsapp-meta-ai-kek-buborek', '**In WhatsApp**, open the app and look at the very top of the Chats tab for a circular blue icon (a chat bubble with a sparkle) labeled "Meta AI" — tap it once.', 'en');
  van('whatsapp-meta-ai-kek-buborek', '**A WhatsAppban** nyisd meg az appot, és a Csevegések fül tetején keresd a kék kör ikont (egy csevegőbuborék csillagocskával), „Meta AI” felirattal — koppints rá egyszer.', 'hu');
  van('whatsapp-meta-ai-kek-buborek', '**En WhatsApp**, abre la app y mira en la parte superior de la pestaña Chats un icono circular azul (un bocadillo de chat con un destello) etiquetado como «Meta AI» — tócalo una vez.', 'es');
  nincs('**In WhatsApp**, tap the **Meta AI icon** on the Chats tab — a multicolored ring (on some phones it looks pink-and-purple or blue-and-purple).', 'en');
  nincs('**A WhatsAppban** a Csevegések fülön koppints a **Meta AI ikonra** — ez egy többszínű gyűrű (egyes telefonokon rózsaszín-lila vagy kék-lila).', 'hu');
  nincs('Meta AI or Gemini: look for the blue icon with a sparkle.', 'en'); // Gemini-t is említ → nem ez a hiba
});

await t('🔊 Alexa-rutin: nincs rutinonkénti hangválasztás (Matthew/Emma) — a javított esti mese-rutin nem ez', () => {
  // pozitív példa = a 11-09-i javítás előtti élő mondat (create-a-soothing-bedtime-story-routine…)
  van('alexa-rutin-hangvalasztas', 'While still on the routine setup screen, scroll down and look for an option called **Alexa\'s Voice** (or sometimes "Speaking Style" or just "Voice").', 'en');
  van('alexa-rutin-hangvalasztas', 'Alexa: Tap `Alexa\'s Voice` and choose `Matthew`.', 'en');
  van('alexa-rutin-hangvalasztas', 'Alexa: válassz egy nyugodt Alexa hangot a rutinhoz, majd mentsd el.', 'hu');
  van('alexa-rutin-hangvalasztas', 'Alexa: elige una voz tranquila de Alexa para la rutina y luego guárdala.', 'es');
  nincs('Alexa: tap **Add an action** again and look for the **custom action**, then tap **Save**.', 'en');
  nincs('Alexa: koppints az **Add an action** gombra, és keresd az **egyéni műveletet**.', 'hu');
});

await t('🎙️ Alexa+: nem hallgatja végig a megbeszélést — a tagadó, javított mondat nem ez', () => {
  // pozitív példa = a 11-09-i javítás előtti élő mondat (use-alexa-as-a-hands-free-meeting-note-taker…)
  van('alexa-megbeszeles-rogzites', '**In short:** Alexa+ can listen to your meeting on an Echo device, capture what was said, and turn the action items you call out into a personal to-do list.', 'en');
  van('alexa-megbeszeles-rogzites', 'Röviden: az Alexa+ az Echón végighallgatja a megbeszélést, és rögzíti, ami elhangzott.', 'hu');
  van('alexa-megbeszeles-rogzites', 'En resumen: Alexa+ puede escuchar tu reunión en un Echo y capturar lo que se dijo.', 'es');
  nincs('**In short:** Alexa+ does not listen to or record your whole meeting — it only hears what you say to it after "Alexa".', 'en');
  nincs('**Röviden:** az Alexa+ nem hallgatja végig és nem rögzíti a teljes megbeszélést — csak azt hallja, amit az „Alexa” szó után neki mondasz.', 'hu');
  nincs('**En resumen:** Alexa+ no escucha ni graba toda tu reunión: solo oye lo que le dices después de «Alexa».', 'es');
  nincs('Zoom can record your meeting and capture what was said.', 'en'); // nem Alexa-szöveg
});

await t('🧭 11-11: Copilot „négymezős ikon” + „Qwen Chat” konzol-widget — fogja mindhárom nyelven; a helyes mondatot, a Windows-logót és a tagadást nem', () => {
  // pozitív példa = a 11-11-i javítás / levétel előtti élő mondat (how-to-triage-and-clean-up-an-overwhelming-inbox-with-copilot; set-up-qwen-chat-for-automated-e-commerce-faqs)
  van('copilot-outlook-negymezos-ikon', 'Look for a button labeled **Copilot** with a small four-pane colorful icon, usually near the top-right of the screen.', 'en');
  van('copilot-outlook-negymezos-ikon', 'Keress egy **Copilot** feliratú gombot, mellette egy kis színes, négymezős ikonnal — általában a képernyő jobb felső sarkában.', 'hu');
  van('copilot-outlook-negymezos-ikon', 'Busca un botón con la etiqueta **Copilot** con un pequeño icono colorido de cuatro paneles, normalmente cerca de la esquina superior derecha de la pantalla.', 'es');
  nincs('Select the **Copilot** button in the upper part of the Outlook window.', 'en');
  nincs('Válaszd az Outlook-ablak felső részén a **Copilot** gombot.', 'hu');
  nincs('Selecciona el botón **Copilot** en la parte superior de la ventana de Outlook.', 'es');
  nincs('Press the Windows key (the four-pane Windows logo icon) and type Copilot.', 'en');
  van('qwen-chat-konzol-widget', 'Look for a prominent search bar or a menu, often labeled "Products & Services" or "Console," and type "Qwen Chat" into it.', 'en');
  van('qwen-chat-konzol-widget', 'Once you\'re on the Qwen Chat service page, you\'ll see an overview or a list of any existing AI projects you might have.', 'en');
  van('qwen-chat-konzol-widget', 'Now it’s time to add the Qwen Chat widget to your shop.', 'en');
  van('qwen-chat-konzol-widget', 'Miután a Qwen Chat szolgáltatási oldalon vagy, látni fogsz egy áttekintést vagy a már meglévő AI projektek listáját.', 'hu');
  van('qwen-chat-konzol-widget', 'Most jött el az ideje, hogy hozzáadd a Qwen Chat widgetet a boltodhoz.', 'hu');
  van('qwen-chat-konzol-widget', 'Busca una barra de búsqueda prominente o un menú, a menudo etiquetado como "Productos y Servicios" o "Consola", y escribe "Qwen Chat" en ella.', 'es');
  van('qwen-chat-konzol-widget', 'Ahora es el momento de añadir el widget de Qwen Chat a tu tienda.', 'es');
  nincs('Open **chat.qwen.ai** in your browser to start using Qwen Chat.', 'en');
  nincs('There is no ready-made Qwen Chat widget for online shops.', 'en');
  nincs('Webshopra kész Qwen Chat widget nincs.', 'hu');
  nincs('No existe un widget de Qwen Chat listo para tiendas en línea.', 'es');
});

await t('🧭 11-11 (6b): Alexa „Household az appban” + Apple „mondatbefejező prediktív írás” — fogja mindhárom nyelven; az újraírt, helyes mondatokat nem', () => {
  // pozitív példa = a 11-11-i újraírás előtti élő mondat (set-up-a-shared-alexa-household-whiteboard…; draft-quick-text-messages-with-apple-intelligence…)
  van('alexa-household-az-appban', 'On your phone, open the **Alexa app**. Scroll down until you see a section called **Your Household** or **Amazon Household**.', 'en');
  van('alexa-household-az-appban', 'If you are using an older Alexa app, you may also find Household settings by going to **More → Settings → Household Profiles** inside the Alexa app itself.', 'en');
  van('alexa-household-az-appban', 'You need **two or more adult profiles linked to the same Amazon Household** in the Alexa app — that\'s how everyone in the family gets permission to write to the same board.', 'en');
  van('alexa-household-az-appban', '## Step 1 — Open the Alexa app and find Household settings', 'en');
  van('alexa-household-az-appban', 'Nyisd meg az **Alexa appot** a telefonodon. Görgess addig, amíg meg nem látod a **Your Household** vagy **Amazon Household** részt.', 'hu');
  van('alexa-household-az-appban', 'Két vagy több felnőtt profilt kell összekapcsolnod ugyanazzal az **Amazon Household** (háztartás) fiókkal az Alexa alkalmazásban.', 'hu');
  van('alexa-household-az-appban', 'Abre la **app de Alexa** en tu teléfono. Desplázate hacia abajo hasta que veas una sección llamada **Tu Household** o **Amazon Household**.', 'es');
  van('alexa-household-az-appban', '## Paso 1 — Abre la app de Alexa y busca los ajustes del Household', 'es');
  nincs('Amazon\'s help names the Amazon Shopping List as the list adults in an Amazon Family share — it doesn\'t say custom lists are shared.', 'en');
  nincs('Open the **Alexa app**, tap **More**, then tap **Lists & Notes**.', 'en');
  nincs('Amazon Household is not managed in the Alexa app.', 'en');
  nincs('Az Amazon Family nem az Alexa appban kezelhető.', 'hu');
  // a buborékos mondat a bekezdésben „Apple Intelligence” nélkül állt — a szabály szovegben-szűrőjét a régi cikk adta:
  // en a régi H1 (önmagában már nem minta), hu a frontmatter `tool:` sora (önmagában szintén nem az)
  van('apple-intelligence-mondatbefejezes', '# Draft quick text messages with Apple Intelligence’s predictive writing\n\nAfter a second or two, you’ll see **predictive suggestions appear above the keyboard** in a row of three light-gray bubbles.', 'en');
  van('apple-intelligence-mondatbefejezes', 'These bubbles are Apple Intelligence’s way of finishing your sentence based on what it thinks you’re likely to say next.', 'en');
  van('apple-intelligence-mondatbefejezes', '# Üzenetek villámgyors megírása az Apple Intelligence prediktív szövegbevitelével', 'hu');
  van('apple-intelligence-mondatbefejezes', 'tool: "Apple Intelligence"\n\nEgy-két másodperc múlva **a billentyűzet felett három világosszürke buborékban** prediktív javaslatok jelennek meg.', 'hu');
  van('apple-intelligence-mondatbefejezes', 'Ezek a buborékok az Apple Intelligence módjai arra, hogy befejezze a mondatodat aszerint, amit szerinte valószínűleg írni szeretnél.', 'hu');
  van('apple-intelligence-mondatbefejezes', '# Redacta mensajes rápidos con la escritura predictiva de Apple Intelligence', 'es');
  nincs('**In short:** Apple Intelligence doesn\'t finish a brand-new message for you as you type the first word.', 'en');
  nincs('With Apple Intelligence, suggested replies appear above the keyboard.', 'en');
  nincs('**Röviden:** Az Apple Intelligence nem fejez be helyetted egy teljesen új üzenetet, amikor beírod az első szót.', 'hu');
  nincs('**En resumen:** Apple Intelligence no termina por ti un mensaje nuevo mientras escribes la primera palabra.', 'es');
});

await t('🤖 12-13: „Grok csak X Premium+-szal” (ISMÉTLŐDŐ) — fogja mindhárom nyelven a valódi élő mondatokat; a javított, ingyenes szintet említő mondatot nem', () => {
  // pozitív példa = a 12-13-i javítás előtti élő mondat (summarise-a-long-news-article-into-key-bullet-points-using-g; en/hu/es)
  van('grok-csak-premium-plus', '- An active X Premium+ subscription, as Grok is only available to subscribers of X\'s highest tier.', 'en');
  van('grok-csak-premium-plus', '- **No Grok access:** Grok is a premium feature, so if you can\'t find it or get an error, ensure your X subscription is the highest tier (X Premium+). The fix is to upgrade your X subscription.', 'en');
  van('grok-csak-premium-plus', '- Aktív X Premium+ előfizetésre van szükséged, mivel Grok csak az X legmagasabb szintű előfizetői számára érhető el.', 'hu');
  van('grok-csak-premium-plus', '- **Nincs Grok hozzáférés:** Grok prémium funkció, így ha nem találod, vagy hibaüzenetet kapsz, győződj meg róla, hogy az X előfizetésed a legmagasabb szintű (X Premium+).', 'hu');
  van('grok-csak-premium-plus', '- Una suscripción activa a X Premium+, ya que Grok solo está disponible para los suscriptores del nivel más alto de X.', 'es');
  van('grok-csak-premium-plus', '- **Sin acceso a Grok:** Grok es una función premium, así que si no puedes encontrarla o recibes un error, asegúrate de que tu suscripción a X sea del nivel más alto (X Premium+).', 'es');
  nincs('- An X account. Grok works on a free X account with limited use; paid X Subscription plans add more.', 'en');
  nincs('Grok is free to try on X; you don\'t need Premium+ to use it.', 'en');
  nincs('If you have X Premium+ today, choose Premium or higher to keep your X Premium+ benefits on Grok.', 'en');
  nincs('Use Premium+ only for the extra creator features.', 'en'); // „szovegben”: Grok nélküli szövegben nem szabály
  nincs('- X-fiók. A Grok ingyenes X-fiókkal is működik, korlátozott használattal.', 'hu');
  nincs('- Una cuenta de X. Grok funciona con una cuenta gratuita de X, con uso limitado.', 'es');
});

await t('📅 LEJÁRAT: a „GPT Store bezárt” 2026-12-11-ig téves, onnan igaz (OpenAI kivezeti az egyedi GPT-ket)', () => {
  const s = 'OpenAI shut down the GPT Store.';
  assert.deepEqual(tevedesekASzovegben(s, 'en', '2026-12-10').map(x => x.id), ['gpt-store-megszunt']);
  assert.deepEqual(tevedesekASzovegben(s, 'en', '2026-12-11'), []);
  assert.deepEqual(tevedesekASzovegben('A GPT Store bezárt.', 'hu', '2027-01-05'), []);
  const lecke = 'Do not claim this exists (may be removed): the GPT Store.';
  assert.equal(tevesLecke(lecke, '2026-12-10'), true, 'dec. 11. előtt a GPT Store-t tagadó lecke téves');
  assert.equal(tevesLecke(lecke, '2026-12-11'), false, 'dec. 11-től a GPT Store-t tagadó lecke helyes');
  // a többi élő termék tiltó leckéje továbbra is téves
  assert.equal(tevesLecke('Do not claim this exists (may be removed): OpenAI Playground.', '2027-01-05'), true);
  for (const x of TEVEDESEK) if (x.lejar) assert.match(x.lejar, /^\d{4}-\d{2}-\d{2}$/, x.id + ': hibás lejárat');
});

await t('🔎 12-28 szeptemberi hírek: idézőjeles =PY-kód, Ray-Ban Meta Audio kamerával (élő hibás mondatok)', () => {
  van('excel-python-idezojeles-kod', `💬 Example: \`=PY("df = xl('A1:D50')")\``, 'en');
  van('excel-python-idezojeles-kod', `   =PY("xl('A1:D500').groupby('Product')['Amount'].mean()")`, 'hu');
  van('ray-ban-meta-audio-kamera', 'The Ray-Ban Meta Audio glasses have open-ear speakers, a microphone, and a tiny camera built into the frame.', 'en');
  van('ray-ban-meta-audio-kamera', 'Ray-Ban Meta Audio: a keretükben van egy nyitott hangszóró, egy mikrofon és egy apró kamera.', 'hu');
  van('ray-ban-meta-audio-kamera', 'Las Ray-Ban Meta Audio incorporan altavoces abiertos, un micrófono y una diminuta cámara integrada en la montura.', 'es');
  van('sora-hasznalhato-eszkoz', 'A new wave of AI video tools (Sora 2 from OpenAI, Veo from Google, Runway, Kling, and others) can now generate picture and sound.', 'en');
  van('sora-hasznalhato-eszkoz', 'Sok generátor, például a Sora, a Veo, a Runway vagy a Pika e-mail-címes regisztrációt kér.', 'hu');
  van('sora-hasznalhato-eszkoz', 'Herramientas de vídeo con IA como Runway, Pika y Sora de OpenAI pueden convertir un logo en un clip.', 'es');
  van('sora-hasznalhato-eszkoz', 'Open Sora and type a short description of your scene.', 'en');
  nincs('OpenAI ended the Sora app on April 26, 2026.', 'en');
  nincs('OpenAI shut down Sora in April 2026; Runway and Veo are still available.', 'en');
  nincs('A Runway sora a táblázatban az ötödik.', 'hu');
  // 2026-12-28: augusztusi hírek a forrásukkal összevetve (élő hibás mondatok)
  van('egyedi-gpt-keszitheto', '- **If you’re a content creator** (blog, newsletter, social): Build a Custom GPT with your style profile.', 'en');
  van('egyedi-gpt-keszitheto', '- **Ha tartalomgyártó vagy** (blog, hírlevél, közösségi média): Készíts egy Custom GPT-t a stílusprofiloddal.', 'hu');
  van('egyedi-gpt-keszitheto', '- **Si creas contenido** (blog, boletín, redes): Crea un GPT personalizado con tu perfil de estilo.', 'es');
  nincs('Custom GPTs were retired in December 2026, so use a ChatGPT project instead.', 'en');
  nincs('Készíts képet a GPT-5.6 modellel.', 'hu');
  van('classroom-nem-ir-rubrikat', "Google Classroom has a rubrics feature for attaching grading criteria to assignments, but Classroom itself doesn't generate rubric drafts with AI.", 'en');
  van('classroom-nem-ir-rubrikat', 'A Google Classroomnak van rubrikafunkciója, de maga a Classroom nem készít AI-val rubrikatervezetet.', 'hu');
  van('classroom-nem-ir-rubrikat', 'Classroom por sí solo no genera borradores de rúbricas con IA.', 'es');
  nincs('Gemini can draft a rubric inside Google Classroom while you create an assignment.', 'en');
  van('vids-nem-gomb-a-diakban', "It is not a button inside Google Slides — it's its own tool.", 'en');
  van('vids-nem-gomb-a-diakban', 'Nem egy gomb a Google Slides-ban – hanem egy önálló eszköz.', 'hu');
  van('vids-nem-gomb-a-diakban', 'No es un botón dentro de Google Slides: es una herramienta aparte.', 'es');
  nincs('A Record option now appears in the right-hand menu of Google Slides.', 'en');
  van('ai-mode-labs-feliratkozas', "If you don't see AI Mode, you may need to opt in through **Google Labs**.", 'en');
  van('ai-mode-labs-feliratkozas', 'Ha nem látod az AI Mode-ot, lehet, hogy a Google Labs-on keresztül kell bekapcsolnod.', 'hu');
  van('ai-mode-labs-feliratkozas', 'Si no ves AI Mode, puede que tengas que activarla desde Google Labs.', 'es');
  nincs('You no longer have to sign up through Google Labs, and AI Mode works in most of the world.', 'en');
  // 2026-12-29: júliusi hírek a forrásukkal összevetve (élő hibás mondatok)
  van('meet-recordings-regi-mappa', "Google Meet saves recordings, transcripts, and Gemini-written notes into the meeting organizer's Google Drive, inside a folder called **Meet Recordings**.", 'en');
  van('meet-recordings-regi-mappa', 'A Google Meet a felvételeket a szervező Google Drive-jába menti, egy **Meet Recordings** nevű mappába.', 'hu');
  van('meet-recordings-regi-mappa', 'Google Meet guarda las grabaciones en Google Drive, dentro de una carpeta llamada **Meet Recordings**.', 'es');
  nincs('Before this change, recordings went into a folder called **Meet Recordings**.', 'en');
  nincs('Google moves that folder into the new Google Meet folder and renames it **Legacy Meet Recordings**.', 'en');
  nincs('A változás előtt a felvételek a **Meet Recordings** mappába kerültek.', 'hu');
  nincs('Antes de este cambio, las grabaciones iban a una carpeta llamada **Meet Recordings**.', 'es');
  van('gmail-nem-jelzi-a-titkos-masolatot', "Gmail has generic Reply All warnings, but they don't specifically flag whether you were BCC'd.", 'en');
  van('gmail-nem-jelzi-a-titkos-masolatot', 'What Gmail does *not* specifically tell you, in that warning, is whether you were added via BCC.', 'en');
  van('gmail-nem-jelzi-a-titkos-masolatot', 'A Gmail figyelmeztetései nem jelzik külön, hogy BCC-ben kaptad a levelet.', 'hu');
  van('gmail-nem-jelzi-a-titkos-masolatot', 'Lo que Gmail *no* te dice específicamente en ese aviso es si te añadieron mediante CCO.', 'es');
  nincs('Gmail shows a banner before you reply to everyone if you were BCC\'d.', 'en');
  van('forms-kviz-nem-olvas-fajlt', "In Google Forms, Gemini can't pull questions from a Google Doc, PDF, or Slide you attach.", 'en');
  van('forms-kviz-nem-olvas-fajlt', 'Google Forms: a Gemini nem tud kérdéseket kinyerni egy Google Docból, PDF-ből vagy diából, amit csatolsz.', 'hu');
  van('forms-kviz-nem-olvas-fajlt', 'En Google Forms, Gemini no puede sacar preguntas de un Google Doc, PDF o Presentaciones que adjuntes.', 'es');
  nincs('In Google Forms, your prompt can reference Docs, Slides or PDFs, and Gemini uses them.', 'en');
  van('docs-kereszthivatkozas-frissites', 'Google Docs: Google says these elements update as you edit, but a quick scan is still worth it.', 'en');
  van('docs-kereszthivatkozas-frissites', 'Google Dokumentumok: A Google szerint ezek az elemek szerkesztés közben automatikusan frissülnek.', 'hu');
  van('docs-kereszthivatkozas-frissites', 'Google Docs: Google dice que estos elementos se actualizan mientras editas.', 'es');
  van('zapier-mcp-kezi-szerver', 'Zapier: on the dashboard, click **+New MCP Server** and choose your AI tool.', 'en');
  van('ollama-wsl-kell', 'On Windows, Ollama needs a recent version of WSL (Windows Subsystem for Linux).', 'en');
  van('ollama-wsl-kell', 'Az Ollama telepítője Windowson kérheti a **WSL** telepítésének vagy frissítésének engedélyezését is.', 'hu');
  van('ollama-wsl-kell', 'En Windows, Ollama necesita una versión moderna de WSL.', 'es');
  nincs('Ollama runs as a regular Windows app and does not need WSL.', 'en');
  // 12-29: egy teljes útmutató épült a HuggingChat nem létező PDF-feltöltésére (a valódi mondatok)
  van('huggingchat-pdf-feltoltes', 'Hugging Face has a free chat tool that reads any PDF you upload and answers plain-English questions about it.', 'en');
  van('huggingchat-pdf-feltoltes', 'A Hugging Face-nek van egy ingyenes chates eszköze, amely beolvas bármilyen feltöltött PDF-et, és hétköznapi nyelven válaszol a kérdéseidre.', 'hu');
  van('huggingchat-pdf-feltoltes', 'Hugging Face tiene una herramienta de chat gratuita que lee cualquier PDF que subas y responde preguntas en español sencillo sobre él.', 'es');
  nincs('HuggingChat does not accept PDF uploads, only text files and images.', 'en');
  van('hf-openai-detector', 'On Hugging Face, click inside it and type **AI text detector** (or **OpenAI detector**), then press Enter.', 'en');
  van('hf-openai-detector', 'A Hugging Face oldalán kattints bele, és írd be, hogy **AI text detector** (vagy **OpenAI detector**), majd nyomj Entert.', 'hu');
  van('hf-openai-detector', 'En Hugging Face, haz clic dentro y escribe **AI text detector** (o **OpenAI detector**) y pulsa Enter.', 'es');
  nincs('On Hugging Face, search for AI text detector and choose a card marked Running.', 'en');
  van('hf-space-kitalalt-jel', 'Hugging Face: pick a Space that mentions English and shows no lock icon.', 'en');
  van('hf-space-kitalalt-jel', 'A Hugging Face oldalán minden kártyán gyakran egy kis rakéta ikon is van, ami az interaktív demót jelzi.', 'hu');
  van('hf-space-kitalalt-jel', 'En Hugging Face, elige un Space que mencione inglés y no tenga ningún icono de candado.', 'es');
  van('hf-space-kitalalt-jel', 'On Hugging Face, click a result that shows a little **gradio** or **streamlit** label.', 'en');
  nincs('On Hugging Face, look for a card marked **Running** or **Running on ZERO**.', 'en');
  nincs('Upload the PDF to your AI assistant and ask for the page number.', 'en');
  // helyes megfogalmazások
  nincs('Type =PY( in a cell, write the code, and press Ctrl+Enter.', 'en');
  nincs('=PY(xl("A1:D500", headers=True)', 'en');
  nincs("The Ray-Ban Meta Audio announcement doesn't mention a camera.", 'en');
  nincs('A Ray-Ban Meta Audio bejelentése nem említ kamerát; egyes Ray-Ban Meta modelleken kamera van.', 'hu');
  nincs('El anuncio de las Ray-Ban Meta Audio no menciona ninguna cámara.', 'es');
});

await t('💬 12-29 ChatGPT 2. adag: képet is lát, utána tud nézni, kitalált válasz-elemek (élő hibás mondatok)', () => {
  van('chatgpt-nem-lat-kepet', "The key limit: ChatGPT cannot see you, so its guess is only as good as your description.", 'en');
  van('chatgpt-nem-lat-kepet', "A legfontosabb korlát: a ChatGPT nem lát téged, ezért a tippje csak annyira jó, amennyire pontosan leírod magad.", 'hu');
  van('chatgpt-nem-lat-kepet', "La principal limitación es que ChatGPT no puede verte, así que su estimación depende de la calidad de tu descripción.", 'es');
  van('chatgpt-nem-tud-utananezni', "ChatGPT can only compare the text you paste. It can't confirm whether your original facts are true.", 'en');
  van('chatgpt-nem-tud-utananezni', "ChatGPT can adjust a draft quickly, but it cannot know your real life unless you tell it, and it cannot check today's news on its own unless the tool you are using has that feature.", 'en');
  van('chatgpt-nem-tud-utananezni', "A ChatGPT csak a beillesztett szöveget tudja összehasonlítani.", 'hu');
  van('chatgpt-nem-tud-utananezni', "A ChatGPT nem ismeri a valódi életedet, hacsak el nem mondod neki, és magától a mai híreket sem tudja ellenőrizni.", 'hu');
  van('chatgpt-nem-tud-utananezni', "ChatGPT solo puede comparar el texto que pegas.", 'es');
  van('chatgpt-nem-tud-utananezni', "ChatGPT no puede conocer tu vida real a menos que se la cuentes, ni puede comprobar por sí solo las noticias de hoy.", 'es');
  van('chatgpt-kitalalt-valasz-elemek', "ChatGPT: your paragraph appears in the chat and a \"typing…\" indicator shows up below it.", 'en');
  van('chatgpt-kitalalt-valasz-elemek', "ChatGPT: Copy it with the **Copy** button at the top of the message, then paste into your notes.", 'en');
  van('chatgpt-kitalalt-valasz-elemek', "ChatGPT: a bekezdésed megjelenik a beszélgetésben, és alatta feltűnik a „gépel…” jelzés.", 'hu');
  van('chatgpt-kitalalt-valasz-elemek', "ChatGPT: Másold ki az üzenet tetején található **Másolás** gombbal.", 'hu');
  van('chatgpt-kitalalt-valasz-elemek', "ChatGPT: Cópialo con el botón **Copy** en la parte superior del mensaje.", 'es');
  nincs("ChatGPT can look at photos too, but this method works without sending it a picture of your face. In a writing block, select **Copy**.", 'en');
  nincs("A ChatGPT fotót is meg tud nézni, de ehhez a módszerhez nem kell képet küldened. Szövegblokknál válaszd a **Másolás** lehetőséget.", 'hu');
  nincs("ChatGPT también puede mirar fotos. En un bloque de texto, selecciona **Copiar**.", 'es');
});

await t('💬 12-29 ChatGPT 1. adag: fotószerkesztés, webes keresés, kitalált feliratok, College Planner (élő hibás mondatok)', () => {
  van('chatgpt-fotot-nem-szerkeszt', "You can ask ChatGPT how to brighten a photo. It cannot edit your photo for you, and it can only see a picture if your app lets you attach one.", 'en');
  van('chatgpt-fotot-nem-szerkeszt', "**Expecting ChatGPT to edit the photo.** It can explain the steps, but it can't change the picture on your phone.", 'en');
  van('chatgpt-fotot-nem-szerkeszt', "Kérdezd a ChatGPT-t. A fotódat nem tudja helyetted megszerkeszteni, és csak akkor látja a képet, ha az alkalmazásod lehetővé teszi a csatolását.", 'hu');
  van('chatgpt-fotot-nem-szerkeszt', "Pregunta a ChatGPT. No puede editar la foto por ti y solo podrá ver una imagen si tu aplicación permite adjuntarla.", 'es');
  van('chatgpt-nincs-elo-adat', "Confirm opening hours, travel times, prices and rules with the official source, because ChatGPT can't see live information for you.", 'en');
  van('chatgpt-nincs-elo-adat', "**Forgetting that ChatGPT has no live data.** It can't see today's gas prices, current road closures, or weather.", 'en');
  van('chatgpt-nincs-elo-adat', "A szabályokat mindig ellenőrizd a hivatalos forrásnál, mert a ChatGPT nem látja helyetted az aktuális információkat.", 'hu');
  van('chatgpt-nincs-elo-adat', "**Elfelejteni, hogy a ChatGPT nem lát élő adatokat.** Nem ismeri a mai üzemanyagárakat.", 'hu');
  van('chatgpt-nincs-elo-adat', "Confirma los precios y las normas con la fuente oficial, porque ChatGPT no puede consultar información actualizada por ti.", 'es');
  van('chatgpt-nincs-elo-adat', "**Olvidar que ChatGPT no tiene datos en vivo.** No puede ver los precios de hoy de la gasolina.", 'es');
  van('chatgpt-kitalalt-felirat', "ChatGPT: you'll see a blank conversation window with a faint line that says \"Start typing…\" at the bottom.", 'en');
  van('chatgpt-kitalalt-felirat', "ChatGPT: keress egy **gémkapocs** ikont vagy egy „Upload a file” feliratú gombot a szövegdoboz alatt.", 'hu');
  van('chatgpt-kitalalt-felirat', "ChatGPT: busca el icono del **clip** o un botón con la etiqueta \"Upload a file\" debajo del cuadro de texto.", 'es');
  van('college-planner-hozzaferes', "College Planner. We don't know for certain whether these features require a paid plan.", 'en');
  van('college-planner-hozzaferes', "Az oldalsó menüben vagy a menüikon alatt keresd a **College Planner** nevű lehetőséget.", 'hu');
  van('college-planner-hozzaferes', "Busca en el menú lateral o en el icono de menú una opción llamada **College Planner**.", 'es');
  nincs("ChatGPT can also edit a photo you upload, but then it creates a new image. It can search the web, so check the linked page.", 'en');
  nincs("A feltöltött fotót a ChatGPT maga is meg tudja szerkeszteni. Az eredeti fájlod változatlan marad, a weben pedig rá tud keresni a nyitvatartásra.", 'hu');
  nincs("ChatGPT puede buscar en la web. El Planificador universitario está disponible en Estados Unidos con los planes Free, Go, Plus y Pro.", 'es');
});

await t('💼 12-29 Claude 2. adag: képek, online átalakító, elvesző válasz, válasz helye, fájlkészítés, napi keret (élő hibás mondatok)', () => {
  van('claude-nem-lat-kepet', "Don't paste a screenshot: Claude works with text, not images.", 'en');
  van('claude-nem-lat-kepet', "Képernyőképet ne illessz be: a Claude szöveggel dolgozik, nem képekkel.", 'hu');
  van('claude-nem-lat-kepet', "No pegues una captura: Claude trabaja con texto, no con imágenes.", 'es');
  van('claude-szerzodes-online-atalakito', "Claude needs the text of the policy. If yours doesn't, a free online \"PDF to text\" tool works.", 'en');
  van('claude-szerzodes-online-atalakito', "A Claude-nak a szöveg kell. Ha a tiéden nem megy, egy ingyenes online „PDF to text\" eszköz is megteszi.", 'hu');
  van('claude-szerzodes-online-atalakito', "Claude necesita el texto. Si el tuyo no, una herramienta online gratuita de \"PDF a texto\" funciona.", 'es');
  van('claude-valasz-elveszik', "Claude's replies disappear if you lose the browser tab.", 'en');
  van('claude-valasz-elveszik', "Claude válaszai eltűnnek, ha elveszted a böngészőfület.", 'hu');
  van('claude-valasz-elveszik', "Las respuestas de Claude desaparecen si pierdes la pestaña del navegador.", 'es');
  van('claude-valasz-prompt-folott', "Claude immediately starts typing back a response, and its message appears above your prompt in the chat window, offering a list of initial ideas.", 'en');
  van('claude-valasz-prompt-folott', "A Claude azonnal elkezd gépelni egy választ, és az üzenete megjelenik a promptod fölött a csevegőablakban, egy kezdő ötletlistával.", 'hu');
  van('claude-valasz-prompt-folott', "Claude empiece a escribir su respuesta de inmediato y su mensaje aparezca encima de tu prompt en la ventana de chat.", 'es');
  van('claude-nem-keszit-fajlt', "Claude is a writing assistant; it can create the text, but it cannot send an email or save a document for you.", 'en');
  van('claude-nem-keszit-fajlt', "A Claude szövegíró asszisztensként segít megalkotni a szöveget, de e-mailt küldeni vagy dokumentumot menteni nem tud helyetted.", 'hu');
  van('claude-nem-keszit-fajlt', "Claude puede crear el texto, pero no puede enviar correos ni guardar documentos por ti.", 'es');
  van('claude-napi-uzenetkeret', "Claude: the free plan is enough; a paid plan just gives you more messages per day.", 'en');
  van('claude-napi-uzenetkeret', "Claude: az ingyenes csomag is elég; a fizetős csak több üzenetet ad naponta.", 'hu');
  van('claude-napi-uzenetkeret', "Claude: el plan gratuito es suficiente; un plan de pago solo te da más mensajes al día.", 'es');
  nincs("Claude can read images, so you can attach a photo or paste a screenshot. Its reply appears below your message, and the chat stays in the sidebar.", 'en');
  nincs("A Claude letölthető Word-fájlt is készít. A beszélgetés megmarad az oldalsávban, a PDF-et pedig közvetlenül olvassa, online átalakító nem kell.", 'hu');
  nincs("Claude lee directamente los archivos PDF y Word, así que no hace falta ningún conversor. No puede enviar el correo por ti.", 'es');
});

await t('💼 12-29 Claude 1. adag: projekt az ingyenesben is, memória, telefon, mezőfelirat, Claude Code alapmódja, artifact mentése (élő hibás mondatok)', () => {
  van('claude-projekt-csomagfuggo', "Claude does not store this library for you across chats unless you use a feature such as Projects, which may depend on your plan.", 'en');
  van('claude-projekt-csomagfuggo', "A Claude nem tárolja el neked ezt a könyvtárat a csevegések között, kivéve, ha olyan funkciót használsz, mint a Projects, amely a csomagodtól is függhet.", 'hu');
  van('claude-projekt-csomagfuggo', "Claude no guarda esta biblioteca por ti entre chats, a menos que uses una función como Projects, que puede depender de tu plan.", 'es');
  van('claude-uj-chat-tiszta-lap', "**Expecting Claude to remember your library automatically.** Each new chat starts fresh unless you paste the template again or use a feature like Projects.", 'en');
  van('claude-uj-chat-tiszta-lap', "**Azt várod, hogy a Claude automatikusan emlékezzen a könyvtáradra.** Minden új csevegés tiszta lappal indul, hacsak nem illeszted be újra a sablont.", 'hu');
  van('claude-uj-chat-tiszta-lap', "**Esperar que Claude recuerde tu biblioteca automáticamente.** Cada chat nuevo empieza desde cero, a menos que vuelvas a pegar la plantilla.", 'es');
  van('claude-telefon-kotelezo', "When you first sign up, Claude may also ask you to verify a phone number with a text message.", 'en');
  van('claude-telefon-kotelezo', "Az első regisztrációkor a Claude azt is kérheti, hogy telefonszámodat szöveges üzenettel igazold.", 'hu');
  van('claude-telefon-kotelezo', "Al registrarte por primera vez, Claude también puede pedirte que verifiques un número de teléfono con un mensaje de texto.", 'es');
  van('claude-mezofelirat', "Open Claude and look for a text box, usually near the bottom of the screen, that says something like \"Message\" or \"Ask anything.\"", 'en');
  van('claude-mezofelirat', "Nyisd meg a Claude-ot, és keresd meg a szövegmezőt, amely általában a képernyő alján található, és valami olyasmi szerepel rajta, mint „Üzenet” vagy „Kérdezz bármit”.", 'hu');
  van('claude-mezofelirat', "Abre Claude y busca un cuadro de texto, normalmente cerca de la parte inferior de la pantalla, que diga algo como «Message» o «Ask anything».", 'es');
  van('claude-mezofelirat', "The message box will always be at the very bottom of the chat, usually labeled \"Message Claude...\" or \"Type your message here.\"", 'en');
  van('claude-code-magatol-dolgozik', "Claude Code usually asks for your permission before it edits or moves files, and it may show you each action and wait for a yes.", 'en');
  van('claude-code-magatol-dolgozik', "A Claude Code általában engedélyt kér, mielőtt fájlokat módosítana vagy helyezne át.", 'hu');
  van('claude-code-magatol-dolgozik', "Claude Code normalmente te pedirá permiso antes de editar o mover archivos.", 'es');
  van('figyelolista-csak-nem-sajat', '**custom watchlists** (lists of stocks you want to follow without owning them).', 'en');
  van('claude-code-csak-egy-mappa', "It needs a Claude account with access to Claude Code, and it can only see the folder you open it in.", 'en');
  van('claude-code-csak-egy-mappa', "Ehhez olyan Claude-fiókra van szükséged, amelyben elérhető a Claude Code, és az eszköz csak azt a mappát látja, amelyben megnyitod.", 'hu');
  van('claude-artifact-nem-mentodik', "The Artifacts view shows your work. If you close the browser tab or start a new chat, your creation won't be saved automatically.", 'en');
  van('claude-artifact-nem-mentodik', "Artifact: ha bezárod a böngészőfület, vagy új beszélgetést indítasz, az alkotásod nem mentődik automatikusan.", 'hu');
  van('claude-artifact-nem-mentodik', "Artifacts: si cierras la pestaña del navegador o empiezas un chat nuevo, tu creación no se guardará automáticamente.", 'es');
  nincs("Claude projects are included with free accounts, up to five of them. A new chat follows your saved instructions.", 'en');
  nincs("A Claude Code Manual módban megkérdez, mielőtt fájlt módosít vagy parancsot futtat. Auto módban kérdés nélkül dolgozik.", 'hu');
  nincs("Un artefacto de Claude se guarda automáticamente en tu cuenta. Las cuentas nuevas de Claude tienen que verificar un número de teléfono.", 'es');
});

await t('🔊 12-29 Alexa 2. adag: Drop In, „még terjed”, nincs recept, jegyzetcímke, tévékapcsolók, időre szóló fordítás (élő hibás mondatok)', () => {
  van('alexa-drop-in-hanguzenet', "Note: Alexa+ is out — if your Echo doesn't have it yet, the older \"Drop In\" command still works with similar steps.", 'en');
  van('alexa-drop-in-hanguzenet', "Alexa: a régebbi „Drop In\" parancs ugyanúgy működik, és ugyanazokat a neveket használja.", 'hu');
  van('alexa-drop-in-hanguzenet', "Alexa: el antiguo comando \"Drop In\" funciona igual y usa los mismos nombres.", 'es');
  van('alexa-plus-meg-terjed', "Also, Alexa+ features are still reaching devices in waves; if a step doesn't match your screen, wait.", 'en');
  van('alexa-plus-meg-terjed', "An active Alexa+ experience — Amazon says Alexa+ is rolling out to accounts gradually, so confirm it's on.", 'en');
  van('alexa-plus-meg-terjed', "Fontos: az Alexa+ még fokozatosan terjed.", 'hu');
  van('alexa-plus-meg-terjed', "Además, las funciones de Alexa+ siguen llegando a los dispositivos por oleadas.", 'es');
  van('alexa-plus-nincs-recept', "Alexa+ has no dedicated recipe mode.", 'en');
  van('alexa-plus-nincs-recept', "Az Alexa+-nak nincs dedikált receptmódja.", 'hu');
  van('alexa-plus-nincs-recept', "Alexa+: No hay una función específica de recetas: simplemente lee texto en voz alta.", 'es');
  van('alexa-jegyzet-cimke', "💬 Example: say \"Alexa, label that memo birthday party.\"", 'en');
  van('alexa-jegyzet-cimke', "💬 Példa: mondd: „Alexa, címkézd ezt a hangjegyzetet születésnapi bulinak.\"", 'hu');
  van('alexa-jegyzet-cimke', "💬 Ejemplo: di \"Alexa, etiqueta esa nota como fiesta de cumpleaños.\"", 'es');
  van('alexa-tv-kitalalt-kapcsolok', "In the Alexa app, go to **Devices** → choose your TV → look for **Enable voice control** or **Video & TV** settings.", 'en');
  van('alexa-tv-kitalalt-kapcsolok', "Az Alexa appban menj a **Devices** → válaszd ki a tévédet → keresd az **Enable voice control** vagy a **Video & TV** beállítást.", 'hu');
  van('alexa-tv-kitalalt-kapcsolok', "En la app de Alexa, elige tu TV → busca la opción **Activar control por voz** o la configuración de **Video y TV**.", 'es');
  van('alexa-beszelj-nyelven-ot-percig', "💬 Example: \"Alexa, speak Spanish for the next five minutes.\"", 'en');
  van('alexa-beszelj-nyelven-ot-percig', "💬 Példa: \"Alexa, beszélj spanyolul a következő öt percben.\"", 'hu');
  nincs("Alexa+ is included with Prime. Drop In lets you talk to another Echo right away, like an intercom.", 'en');
  nincs("Az Alexa+ a Prime része. A sima Alexa is fordít, Alexa+ nem kell hozzá.", 'hu');
  nincs("Alexa+ guarda lo que dijiste como nota. No necesitas etiquetas ni carpetas.", 'es');
  nincs("Alexa+: Címke és mappa nem kell. Elég, ha a mondatban benne vannak a részletek.", 'hu');
});

await t('🔊 12-29 Alexa-útmutatók: Follow-Up Mode első lépés, kitalált hangtanító gomb, műveletkorlát, „AI Routines”, listamegosztás, „nem látott gombok” (élő hibás mondatok)', () => {
  van('alexa-plus-folyamatos-elso-lepes', "Alexa+ guide.\n\n## Step 1 — Turn on Follow-Up Mode\nAlexa+ is built for conversation.", 'en');
  van('alexa-plus-folyamatos-elso-lepes', "Alexa+\n\n## 1. lépés — Kapcsold be a Követő mód funkciót (Follow-Up Mode)\nAz Alexa+ beszélgetésre készült.", 'hu');
  van('alexa-plus-folyamatos-elso-lepes', "Alexa+\n\n## Paso 1 — Activa el Modo de seguimiento (Follow-Up Mode)\nAlexa+ está pensada para conversar.", 'es');
  van('alexa-hangtanitas-kitalalt-gomb', "Select the profile you just created and look for a button like **Set up voice recognition** or **Teach Alexa your voice**.", 'en');
  van('alexa-hangtanitas-kitalalt-gomb', "Válaszd ki az imént létrehozott profilt, és keresd a **Hangfelismerés beállítása** vagy az **Alexa megtanítása a hangodra** gombhoz hasonló lehetőséget.", 'hu');
  van('alexa-hangtanitas-kitalalt-gomb', "Selecciona el perfil que acabas de crear y busca un botón como **Configurar el reconocimiento de voz** o **Enseñar a Alexa tu voz**.", 'es');
  van('alexa-rutin-muveletkorlat', "Alexa: Keep the total under about ten actions for now.", 'en');
  van('alexa-rutin-muveletkorlat', "Alexa: Most tartsd a teljes hosszt tíz művelet alatt.", 'hu');
  van('alexa-rutin-muveletkorlat', "Alexa: De momento, mantén el total por debajo de unas diez acciones.", 'es');
  van('alexa-ai-routines-menu', "If your app shows \"Alexa+ Routines\", \"AI Routines\" or anything similar instead of plain \"Routines\", that's fine.", 'en');
  van('alexa-ai-routines-menu', "Ha az appod „Alexa+ Rutinok\", „AI Rutinok\" vagy hasonló nevet mutat sima „Rutinok\" helyett, az is jó.", 'hu');
  van('alexa-lista-megosztas-gomb', "Alexa: If your household members can't see the list, look in the list's settings for a sharing or household option; the exact wording varies.", 'en');
  van('alexa-lista-megosztas-gomb', "Alexa: Ha a háztartás többi tagja nem látja a listát, keresd meg a lista beállításai között a megosztási vagy háztartási lehetőséget.", 'hu');
  van('alexa-lista-megosztas-gomb', "Alexa: Si los demás miembros del hogar no pueden ver la lista, busca una opción para compartirla o para el hogar en la configuración de la lista.", 'es');
  van('utmutato-nem-latott-gombok', "App layouts vary by version, so this guide points to where things usually live rather than naming buttons we haven't seen.", 'en');
  van('utmutato-nem-latott-gombok', "Az appok elrendezése verziónként eltérő, ezért ez az útmutató inkább azt mutatja meg, hol szoktak lenni a dolgok, mintsem konkrét gombneveket találna ki.", 'hu');
  van('utmutato-nem-latott-gombok', "Esta guía señala dónde suele estar cada cosa en vez de nombrar botones que no hemos visto.", 'es');
  nincs("## Step 2 — Check Follow Up Mode if there's no signal\nJoining Alexa+ turns Follow Up Mode on. 💬 Example: Alexa, turn on Follow Up Mode.", 'en');
  nincs("Az Alexa+ bekapcsolásakor a Follow Up Mode is bekapcsol. Ha valaki kikapcsolta, elég ennyit mondani.", 'hu');
  nincs("Alexa: tap **More**, then **Settings**, then **Your Profile**, and open **Voice ID**. Start with three actions.", 'en');
  nincs("Alexa: Túl sokat akarsz egyszerre. Három művelettel kezdd.", 'hu');
  nincs("La lista pertenece a la cuenta de Amazon con la que está registrado el Echo. Empieza con tres acciones.", 'es');
});

await t('✨ 12-29 Gemini 2. adag: fizetős képkészítés, „nem látja a visszajelzést”, másodperc×24, kitalált véleményrészlet, kijelentkezés (élő hibás mondatok)', () => {
  van('gemini-kep-fizetos', "- Access to Gemini. Image creation may sit behind a paid Google AI plan on some accounts, so check your plan if the image option is missing.", 'en');
  van('gemini-kep-fizetos', "Hozzáférés a Geminihez. Képgenerálás egyes fiókoknál csak fizetős Google AI-csomaggal érhető el.", 'hu');
  van('gemini-kep-fizetos', "Gemini: La creación de imágenes puede estar incluida solo en un plan de pago de Google AI en algunas cuentas.", 'es');
  van('gemini-kep-visszajelzes', "Gemini generates one strong guess per prompt — it doesn't \"see\" your feedback the way a designer would.", 'en');
  van('gemini-kep-visszajelzes', "A Gemini promptonként egy merész tippet ad — nem „látja\" a visszajelzésedet úgy, mint egy tervező.", 'hu');
  van('gemini-kep-visszajelzes', "Gemini hace una apuesta fuerte por cada prompt: no \"ve\" tu feedback como lo haría un diseñador.", 'es');
  van('tablazat-masodperc-24', "The cell instantly shows the total. If your durations are in seconds, multiply by 24 first.", 'en');
  van('tablazat-masodperc-24', "Ha az időtartamok másodpercben vannak, szorozd meg 24-gyel előbb.", 'hu');
  van('tablazat-masodperc-24', "Si tus duraciones están en segundos, primero multiplica por 24.", 'es');
  van('velemeny-kitalalt-reszlet', "**Fix:** If the initial review is sparse, add a sentence or two of extra detail about the product or service yourself when you first prompt Gemini.", 'en');
  van('velemeny-kitalalt-reszlet', "**Megoldás:** Ha az eredeti vélemény szűkszavú, te magad adj hozzá egy-két mondatnyi extra részletet a termékről vagy szolgáltatásról.", 'hu');
  van('velemeny-kitalalt-reszlet', "**Solución:** Si la reseña inicial es escasa, añade una o dos frases de detalles adicionales sobre el producto o servicio tú mismo.", 'es');
  van('gemini-uj-csevegeshez-kijelentkezes', "Gemini: If you can't find the new-chat button, try logging out and back in, which also clears the slate.", 'en');
  van('gemini-uj-csevegeshez-kijelentkezes', "Gemini: Ha nem találod az új beszélgetés gombot, próbáld meg kijelentkezni, majd újra belépni — ez is alaphelyzetbe állít mindent.", 'hu');
  van('gemini-uj-csevegeshez-kijelentkezes', "Gemini: Si no encuentras el botón de nuevo chat, prueba a cerrar sesión y volver a entrar: también se borrará el historial.", 'es');
  nincs("You can create images in Gemini without a paid plan. Stay in the same chat and describe the change.", 'en');
  nincs("A Geminiben képet előfizetés nélkül is készíthetsz. A képkészítéshez legalább 13 évesnek kell lenned.", 'hu');
  nincs("Puedes crear imágenes en Gemini sin un plan de pago.", 'es');
  nincs("Gemini: Some extras, like the deepest research runs and the most image generations, sit behind a paid plan, but you don't need them on day one.", 'en');
  nincs("Gemini: Egyes extrák, mint a legmélyebb kutatások vagy a legtöbb képgenerálás, fizetős csomag mögé vannak rejtve.", 'hu');
  nincs("If the review is too short, don't fill it up with details of your own. Ask the customer a question instead.", 'en');
  nincs("Ha a vélemény túl rövid, ne a saját részleteiddel töltsd ki. Inkább kérdezz valamit a vevőtől.", 'hu');
  nincs("Si la reseña es muy corta, no la rellenes con detalles tuyos.", 'es');
});

await t('✨ 12-29 Gemini-útmutatók: 10 fájlos korlát, kutatás közbeni lapzárás, jegyzetfüzet, teljes bankkivonat (élő hibás mondatok)', () => {
  van('gemini-tobb-mint-10-fajl', "In Gemini, pick **10 to 20 photos** that feel like they might overlap.", 'en');
  van('gemini-tobb-mint-10-fajl', "A Geminihez válassz **10–20 fotót**, amikről érzed, hogy átfedés lehet köztük.", 'hu');
  van('gemini-tobb-mint-10-fajl', "Para Gemini, elige **10 a 20 fotos** que sientas que pueden solaparse.", 'es');
  van('gemini-kutatas-lapzaras', "Deep Research: **Do not close the tab** while it's running, or you'll lose the work.", 'en');
  van('gemini-kutatas-lapzaras', "Deep Research: **Ne zárd be a fület** futás közben, mert elveszted az eddigi munkát.", 'hu');
  van('gemini-kutatas-lapzaras', "Deep Research: **No cierres la pestaña** mientras se ejecuta o perderás el trabajo.", 'es');
  van('gemini-jegyzetfuzet-csak-iskolaknak', "Google has described Gemini Notebooks as rolling out to students, educators and workplace accounts.", 'en');
  van('gemini-jegyzetfuzet-csak-iskolaknak', "A Google szerint a Gemini Notebookjai fokozatosan válnak elérhetővé diákok, oktatók és munkahelyi fiókok számára.", 'hu');
  van('gemini-jegyzetfuzet-csak-iskolaknak', "Google ha explicado que los Notebooks de Gemini se están ofreciendo gradualmente a estudiantes, docentes y cuentas de trabajo.", 'es');
  van('gemini-teljes-bankkivonat', "You can upload a bank statement into Google's Gemini and ask plain-English questions.", 'en');
  van('gemini-teljes-bankkivonat', "Nyisd meg a Geminit, töltsd fel a havi bankszámlakivonatodat, és másold be ezt az egyetlen utasítást.", 'hu');
  van('gemini-teljes-bankkivonat', "Puedes subir un estado de cuenta a Gemini, de Google, y hacer preguntas en español sencillo.", 'es');
  nincs("Gemini: Don't upload your full bank statement. You can add up to 10 files to one message.", 'en');
  nincs("A Geminibe ne töltsd fel a teljes bankkivonatodat. Egy üzenethez legfeljebb 10 fájlt adhatsz.", 'hu');
  nincs("No subas el extracto completo a Gemini. Puedes añadir hasta 10 archivos a un mensaje.", 'es');
  nincs("Deep Research: You can leave the chat, and Gemini tells you when the report is ready.", 'en');
});

await t('💬 12-29 Qwen-útmutatók: kitalált feliratok, telefonos fiók, „nincs keresés”, kiskorú példa (élő hibás mondatok)', () => {
  van('qwen-kitalalt-felirat', "Open Qwen. You’ll see a clean white page with a big “Ask Qwen anything” box at the bottom.", 'en');
  van('qwen-kitalalt-felirat', "In Qwen, if the directions look too short, look for a “Show full route” link or button inside the reply.", 'en');
  van('qwen-kitalalt-felirat', "It often shows placeholder text like **Message Qwen** or **Ask anything**.", 'en');
  van('qwen-kitalalt-felirat', "Megjelenik egy üres beszélgetődoboz, általában egy „Send a message to Qwen…\" típusú helyőrző szöveggel.", 'hu');
  van('qwen-kitalalt-felirat', "Gyakran látsz benne valami olyasmit, hogy **Message Qwen** vagy **Ask anything**.", 'hu');
  van('qwen-kitalalt-felirat', "Si no aparece la sección, busca un botón “More suggestions” o simplemente pídeselo otra vez a Qwen.", 'es');
  van('qwen-telefonos-fiok', "- A free Qwen account (sign up at chat.qwen.ai with an email or phone number).", 'en');
  van('qwen-telefonos-fiok', "- An Alibaba account, which you can set up for free on the Qwen Chat website.", 'en');
  van('qwen-telefonos-fiok', "- Egy ingyenes Qwen-fiók (regisztrálj a chat.qwen.ai oldalon e-mail-címmel vagy telefonszámmal).", 'hu');
  van('qwen-telefonos-fiok', "- Una cuenta de Alibaba, que puedes crear gratis en la web de Qwen Chat.", 'es');
  van('qwen-nincs-webes-kereses', "Qwen is brilliant at writing, translating, and brainstorm-related tasks, but it is not a live search engine connected to current events.", 'en');
  van('qwen-nincs-webes-kereses', "A Qwen zseniális az írásban, fordításban és ötletelésben, de nem egy élő keresőmotor, ami az aktuális eseményekhez kapcsolódik.", 'hu');
  van('qwen-nincs-webes-kereses', "Qwen es excelente para redactar, traducir y ayudarte a generar ideas, pero no es un buscador conectado en directo con la actualidad.", 'es');
  van('qwen-kiskoru-pelda', "💬 Example: *\"Hi Qwen — I'm studying for a Year 9 biology exam on cell structure.", 'en');
  van('qwen-kiskoru-pelda', "💬 Példa: *„Szia, Qwen — a 9. osztályos biológiavizsgára készülök, a téma a sejtszerkezet.", 'hu');
  van('qwen-kiskoru-pelda', "💬 Ejemplo: *\"Hola, Qwen: estoy preparando un examen de biología de 4.º de la ESO sobre la estructura celular.", 'es');
  nincs("In Qwen, you'll see a message box that says **Ask Qwen**. Click the **+** and choose **Web search**.", 'en');
  nincs("Qwen: replace names, addresses, and phone numbers with placeholders such as [name].", 'en');
  nincs("A Qwen feltételei szerint a korhatár 18 év. Regisztrálhatsz e-mail-címmel és a kapott ellenőrző kóddal.", 'hu');
  nincs("Qwen: puedes usar un correo y un código de verificación, o continuar con Google, GitHub o Apple.", 'es');
});

await t('🕳️ 12-26 találgató útmutatók: megszűnt Cohere-funkciók, Grok Fun Mode, régi Claude-cím, ChatGPT-utasítás (élő hibás mondatok)', () => {
  van('cohere-summarize-megszunt', "Remember, the Cohere Summarize tool processes text you provide; it can't directly open your PDF file itself.", 'en');
  van('cohere-summarize-megszunt', 'Általában találsz beállításokat a „Length”, „Format” és „Extractiveness” számára.', 'hu');
  van('cohere-coral-megszunt', "If Cohere shows you an assistant named Coral or similar, that's the right place too.", 'en');
  van('cohere-coral-megszunt', 'Si Cohere te muestra un asistente llamado Coral o algo parecido, también es el sitio correcto.', 'es');
  van('grok-fun-mode', 'You might also see a toggle or option for different response styles (like "Fun Mode").', 'en');
  van('grok-fun-mode', "WHAT YOU SEE: You'll typically see \"Standard\" and \"Fun\" listed as choices.", 'en');
  van('grok-fun-mode', 'Láthatsz egy kapcsolót is (például "Szórakoztató mód").', 'hu');
  van('grok-fun-mode', 'Gyakran „Standard” vagy „Fun” felirattal van ellátva.', 'hu');
  van('grok-fun-mode', "Prueba el 'Modo Divertido' de Grok.", 'es');
  van('claude-code-csak-terminal', "Claude Code is a version of Claude. It's used through a *terminal*, which is a plain text window where you type commands.", 'en');
  van('claude-code-csak-terminal', 'A Claude Code a Claude egyik változata. Egy *terminálon* keresztül használható – ez egy egyszerű szöveges ablak.', 'hu');
  van('claude-code-csak-terminal', 'Claude Code es una versión de Claude. Se utiliza mediante un *terminal*, una ventana de texto sencilla.', 'es');
  van('claude-regi-cim', 'Open your browser, go to claude.anthropic.com, and click the Log in button.', 'en');
  van('chatgpt-egyeni-utasitas-csak-uj', 'Custom instructions only apply to *new* conversations.', 'en');
  van('chatgpt-egyeni-utasitas-csak-uj', 'Az egyéni utasítások csak az *új* beszélgetésekre érvényesek.', 'hu');
  van('chatgpt-egyeni-utasitas-csak-uj', 'Las instrucciones personalizadas solo se aplican a conversaciones nuevas.', 'es');
  // helyes megfogalmazások
  // 12-26, 2. kör — a cikkekből kivett valódi hibás mondatok
  van('alexa-szoba-menu-rutin', 'In the Alexa app, tap Add to Routine (or the equivalent option in your app version).', 'en');
  van('alexa-szoba-menu-rutin', 'Az Alexa alkalmazásban koppints a **Hozzáadás rutinhoz** lehetőségre.', 'hu');
  van('alexa-szoba-menu-rutin', 'En la app de Alexa, toca **Añadir a rutina**.', 'es');
  van('genmoji-kisallat-foto', "Genmoji: For pets, you'll use a text description instead — see Step 6.", 'en');
  van('genmoji-kisallat-foto', 'Genmoji: A háziállatok nem választhatók ki a Személy fülön.', 'hu');
  van('genmoji-kisallat-foto', 'Genmoji: Las mascotas no se pueden seleccionar en la pestaña Persona.', 'es');
  van('vscode-copilot-oldalsav-ikon', 'In VS Code, look at the Copilot icon in the left sidebar.', 'en');
  van('vscode-copilot-oldalsav-ikon', 'A VS Code-ban keresd meg a **Copilot** ikont a bal oldali sávban.', 'hu');
  van('vscode-copilot-oldalsav-ikon', 'En VS Code, mira el icono de **Copilot** en la barra lateral izquierda.', 'es');
  nincs('In the Alexa app, open More, select Routines, then select Plus.', 'en');
  nincs('Az Alexa alkalmazásban adj hozzá egy műveletet, majd mentsd el a rutint.', 'hu');
  nincs('Genmoji can start from a photo of something else, like a pet, nature, or food.', 'en');
  nincs('A Genmojihoz a kisállatod fotóját is hozzáadhatod.', 'hu');
  nincs('In VS Code, select the Copilot icon in the Status Bar at the bottom.', 'en');
  nincs('A VS Code állapotsorában lévő Copilot ikonnal is bejelentkezhetsz.', 'hu');
  nincs('En VS Code, selecciona el icono de Copilot en la barra de estado.', 'es');
  nincs('Cohere can summarize long text in the Chat Playground.', 'en');
  nincs('Cohere retired the Coral web interface, and coral.cohere.com is no longer available.', 'en');
  nincs('What are the main causes of Coral reef decline since 2000?', 'en');
  nincs('Make learning fun: mode and median are easy to mix up.', 'en');
  nincs('A standard and fun way to practice vocabulary.', 'en');
  nincs('Szórakoztató módja annak, hogy kipróbáld!', 'hu');
  nincs('Es un modo divertido de practicar.', 'es');
  nincs('Go to claude.ai and sign in; the docs are on docs.anthropic.com.', 'en');
  nincs('Your custom instructions apply to new responses, including in existing conversations.', 'en');
});

await t('🟦 12-30 (2. adag): kitalált Word-gomb, „az Excelbe nem ír”, átlag ≠ középső érték (valódi élő mondatok)', () => {
  const w = 'Use Copilot in Word. ';
  van('copilot-word-kitalalt-uj-dokumentum-gomb', w + 'If you see an option that says **"Create a new document"** or **"Open in new doc"**, use that.', 'en');
  van('copilot-word-kitalalt-uj-dokumentum-gomb', w + 'Si ves una opción que diga **«Crear un documento nuevo»** o **«Abrir en un documento nuevo»**, úsala.', 'es');
  nincs(w + 'Open a blank document, so the report stays untouched. Select Copilot and describe the page.', 'en');
  van('copilot-excelbe-nem-ir', 'Copilot can write a formula for you, but it cannot run that formula inside your spreadsheet automatically.', 'en');
  van('copilot-excelbe-nem-ir', 'A Copilot tud írni neked egy képletet, de nem tudja azt automatikusan futtatni is a táblázatodban — neked kell bemásolnod.', 'hu');
  van('copilot-excelbe-nem-ir', 'Copilot puede escribir una fórmula por ti, pero no puede ejecutarla dentro de tu hoja de cálculo automáticamente.', 'es');
  nincs('In the free chat, you copy the formula into your sheet yourself. Copilot in Excel can change the workbook directly.', 'en');
  van('atlag-nem-kozepso-ertek', 'An **average** is just the middle value of a group of numbers (add them all up, then divide by how many there are).', 'en');
  van('atlag-nem-kozepso-ertek', 'Az **átlag** nem más, mint egy számsor középső értéke (add össze az összeset, majd oszd el azzal, hogy hány van).', 'hu');
  van('atlag-nem-kozepso-ertek', 'Una **media** es simplemente el valor intermedio de un grupo de números.', 'es');
  nincs('AVERAGE adds everything up and divides by the count. MEDIAN finds the middle.', 'en');
  nincs('Az ÁTLAG mindent összead, és elosztja a darabszámmal. A MEDIÁN a középső értéket adja meg.', 'hu');
});

await t('🐙 12-30: GitHub Copilot (4 útmutató): felesleges bővítmény-telepítés és „korlátlan Pro” — a régi cikkek valódi mondatai', () => {
  const v = 'Visual Studio Code is a free editor. ', g = 'GitHub Copilot. ';
  van('vscode-copilot-bovitmeny-telepites', v + '## Step 1 — Install the GitHub Copilot extension', 'en');
  van('vscode-copilot-bovitmeny-telepites', v + '## Step 1 — Install the Copilot extension', 'en');
  van('vscode-copilot-bovitmeny-telepites', v + '- **The GitHub Copilot extension** installed in VS Code, with a Copilot account signed in.', 'en');
  van('vscode-copilot-bovitmeny-telepites', v + 'Then type `Copilot: Sign in` and press Enter.', 'en');
  van('vscode-copilot-bovitmeny-telepites', v + '## 1. lépés — A Copilot bővítmény telepítése', 'hu');
  van('vscode-copilot-bovitmeny-telepites', v + '## 1. lépés — Telepítsd a GitHub Copilot bővítményt', 'hu');
  van('vscode-copilot-bovitmeny-telepites', v + '- **A GitHub Copilot bővítmény** telepítve van a VS Code-ban, és be vagy jelentkezve a Copilot-fiókodba.', 'hu');
  van('vscode-copilot-bovitmeny-telepites', v + '## Paso 1 — Instala la extensión de GitHub Copilot', 'es');
  van('vscode-copilot-bovitmeny-telepites', v + '- **La extensión GitHub Copilot** instalada en VS Code, con una cuenta de Copilot iniciada.', 'es');
  nincs(v + "When the editor offers the Python extension from Microsoft, install it. You'll need it in Step 5.", 'en');
  nincs(v + 'In JetBrains, install the GitHub Copilot extension from the marketplace.', 'en');
  nincs(v + 'Ha felajánlja a Microsoft Python-bővítményét, telepítsd, mert az 5. lépésben kelleni fog.', 'hu');
  van('github-copilot-korlatlan-pro', g + "There's a Free tier with a limited monthly allowance of suggestions and a paid Pro plan for unlimited use.", 'en');
  van('github-copilot-korlatlan-pro', g + 'Use the suggestions wisely on real tasks, or upgrade to a paid Pro plan if you need unlimited use.', 'en');
  van('github-copilot-korlatlan-pro', g + 'Van egy ingyenes csomag (Free) havi korlátozott javaslatszámmal, és egy fizetős Pro csomag korlátlan használattal.', 'hu');
  van('github-copilot-korlatlan-pro', g + 'Hay un plan Free con un número limitado de sugerencias al mes y un plan Pro de pago para uso ilimitado.', 'es');
  nincs(g + 'Paid individual plans such as Copilot Pro include a larger monthly allowance of AI credits.', 'en');
});

await t('💬 12-30: Meta AI (5 útmutató): fordítás a közös csevegésben és „nem látja a régi üzeneteket” — a régi cikkek valódi mondatai', () => {
  const m = 'Messenger, WhatsApp. ';
  van('messenger-forditas-kozos-chatben', m + '**In short:** Open the Messenger chat, mention @Meta AI, and ask it to translate the message.', 'en');
  van('messenger-forditas-kozos-chatben', m + "Pick the most recent chat with a message you can't quite read, and type `@Meta AI translate this to English` followed by the message.", 'en');
  van('messenger-forditas-kozos-chatben', m + '**Röviden:** Nyisd meg a Messenger-csevegést, írd be @Meta AI, és kérd meg, hogy fordítsa le az üzenetet.', 'hu');
  van('messenger-forditas-kozos-chatben', m + 'Elige el chat más reciente con un mensaje que no acabas de entender y escribe `@Meta AI traduce esto al español` seguido del mensaje.', 'es');
  nincs(m + 'Why not simply type @Meta AI in the conversation with your friend? Because your question and the answer would appear there, visible to everyone.', 'en');
  nincs(m + 'Tartsd lenyomva az üzenetet, koppints a Továbbiak, majd a Fordítás elemre. A @Meta AI válaszát a közös csevegésben mindenki látja.', 'hu');
  van('meta-ai-csak-a-megosztottat-latja', m + 'One honest note up front: Meta AI **cannot read old messages you have not shared with it**.', 'en');
  van('meta-ai-csak-a-megosztottat-latja', m + 'Egy őszinte megjegyzés: a Meta AI **nem tudja elolvasni a korábbi üzeneteket, amelyeket nem osztottál meg vele**.', 'hu');
  van('meta-ai-csak-a-megosztottat-latja', m + 'Un aviso: Meta AI **no puede leer mensajes antiguos que no le hayas compartido**.', 'es');
  nincs(m + 'In group chats, mentioning @Meta AI shares the messages from the past 30 days with Meta AI in countries where this feature is available.', 'en');
});

await t('𝕏 12-30: Grok (7 útmutató): kitalált „Trending Topics” / „Suggested Questions” lista — a régi cikk valódi mondatai', () => {
  van('grok-kitalalt-felkapott-lista', 'Grok. **The exact action:** Instead of typing your own question, look for the "Trending Topics" or "Suggested Questions" section, usually located above the chat input box.', 'en');
  van('grok-kitalalt-felkapott-lista', 'Grok. A legegyszerűbb első lépés, ha megnyitod a Grokot, és koppintasz az egyik "Felkapott témák" javaslatra.', 'hu');
  van('grok-kitalalt-felkapott-lista', 'Grok. El primer paso más sencillo es abrir Grok y tocar una de las sugerencias de "Temas en tendencia".', 'es');
  nincs('Use Grok on X to understand trending topics: ask what the discussion is about, then open the sources.', 'en');
  nincs('Válassz egy felkapott témát, amelyet nem értesz, és kérdezd meg a Grokot.', 'hu');
});

await t('🏢 12-30: Cohere (4 útmutató): a Playgroundban nincs „Generate” gomb, az üzenetet az Enter vagy a Send küldi el — a régi cikkek valódi mondatai', () => {
  van('cohere-generate-gomb', 'Cohere. You\'ll know it worked when you see a big empty text box and a button labeled something like **Generate** or **Send**.', 'en');
  van('cohere-generate-gomb', 'Open the Cohere Playground, paste the “Fresh Harvest” prompt from Step 2, hit Generate, and watch the AI give you a ready-to-use email draft.', 'en');
  van('cohere-generate-gomb', 'Cohere. Nyomd meg újra a **Generate** gombot.', 'hu');
  van('cohere-generate-gomb', 'Abre el Playground de Cohere, pega la instrucción del Paso 2, pulsa Generate y mira cómo la IA te da un borrador.', 'es');
  nincs('Cohere. Send it with Enter or the **Send** button. Generate three subject lines.', 'en');
  nincs('Cohere. Enterrel vagy a **Send** (Küldés) gombbal küldöd el.', 'hu');
});

await t('🦆 12-30: Duck.ai fogad fájlt, a Gemini Notebooknak nincs „Ready” jelvénye — a régi cikkek valódi mondatai', () => {
  van('duck-ai-nem-nyit-fajlt', 'Duck.ai. It also can\'t open your files or see your screen unless a feature clearly says it can.', 'en');
  van('duck-ai-nem-nyit-fajlt', 'Duck.ai. A fájljaidat sem tudja megnyitni, és a képernyődet sem látja, hacsak egy funkció kifejezetten nem jelzi, hogy erre képes.', 'hu');
  van('duck-ai-nem-nyit-fajlt', 'Duck.ai. Tampoco puede abrir tus archivos ni ver tu pantalla, a menos que una función indique claramente que puede hacerlo.', 'es');
  nincs('Duck.ai. You can attach a PDF or an image. It can\'t read tables in a PDF.', 'en');
  van('gemini-notebook-ready-felirat', 'Gemini Notebook. You might see a "Processing" status initially, which will change to "Ready" when the AI has finished reading them.', 'en');
  van('gemini-notebook-ready-felirat', 'Gemini Notebook. Kezdetben egy „Processing” (Feldolgozás alatt) állapotot láthatsz, amely „Ready” (Kész) állapotra változik, amikor az AI befejezte az olvasásukat.', 'hu');
  van('gemini-notebook-ready-felirat', 'Gemini Notebook. Inicialmente podrías ver un estado de "Processing" (Procesando), que cambiará a "Ready" (Listo) cuando la IA haya terminado de leerlos.', 'es');
  nincs('Gemini Notebook. You\'ll know it worked when the finished audio appears in the Studio panel.', 'en');
});

await t('🦔 12-30: Ideogram 4.0 nem tud Charactert, „Gemini Advanced” csomag nincs — a régi cikkek valódi mondatai', () => {
  van('ideogram-4-0-character', 'Ideogram\'s Character feature, available in Ideogram 4.0, lets you design a mascot once and reuse that image as a reference.', 'en');
  van('ideogram-4-0-character', '**Nem nézed meg a modellverziót.** A Character az Ideogram 4.0 része.', 'hu');
  van('ideogram-4-0-character', 'Acceso a **Ideogram 4.0**, que es la versión del modelo que incluye la función Character, según el anuncio de Ideogram.', 'es');
  nincs('Ideogram 4.0 doesn\'t accept reference images, so use the Character app.', 'en');
  nincs('Select Use: the **Ideogram 3.0 Character** app opens with your mascot selected.', 'en');
  van('gemini-advanced-elofizetes', 'Some advanced features might perform better or offer more depth with a Gemini Advanced subscription, but the core research principles apply to all versions.', 'en');
  van('gemini-advanced-elofizetes', 'Egyes haladó funkciók Gemini Advanced-előfizetéssel jobban működhetnek, illetve részletesebb eredményt adhatnak.', 'hu');
  van('gemini-advanced-elofizetes', 'Algunas funciones avanzadas pueden funcionar mejor con una suscripción a Gemini Advanced.', 'es');
  nincs('Google AI Pro (formerly Gemini Advanced) has higher limits in Gemini.', 'en');
});

await t('🎨 12-30: Picsart nem offline és nem csak fizetős, az Upscaylben nincs „Download Models” — a régi cikkek valódi mondatai', () => {
  van('picsart-playground-offline', 'Picsart needs a connection for setup. After that, many of the AI tools run on your own computer, so they keep working offline and your images do not have to leave your machine.', 'en');
  van('picsart-playground-offline', 'A Picsart telepítéséhez net kell. Utána az AI-eszközök nagy része a saját gépeden fut, tehát offline is működnek, és a képeid nem hagyják el a számítógépedet.', 'hu');
  van('picsart-playground-offline', 'Picsart necesita conexión para instalarse. Después, muchas de las herramientas de IA se ejecutan en tu propio ordenador, así que siguen funcionando sin conexión.', 'es');
  nincs('The desktop version also needs a connection, because the models don\'t run on your computer.', 'en');
  nincs('Az asztali változathoz is kell net, mert a modellek nem a te gépeden futnak.', 'hu');
  van('upscayl-download-models-gomb', 'Look for a "Download Models" button or an option to manage models in the Upscayl settings.', 'en');
  van('upscayl-download-models-gomb', 'Az Upscayl ablakban általában találsz egy feltűnő "Open Image" (Kép megnyitása) gombot.', 'hu');
  van('upscayl-download-models-gomb', 'En la ventana de Upscayl encontrarás un botón prominente etiquetado como "Abrir imagen".', 'es');
  nincs('In Upscayl, click **Select Image**, or drag the photo into the window.', 'en');
  van('picsart-kepkeszites-csak-fizetos', 'A Picsart account — sign-up is free, but AI image generation usually requires a paid plan.', 'en');
  van('picsart-kepkeszites-csak-fizetos', 'Egy Picsart-fiók – a regisztráció ingyenes, de az AI-képgenerálás általában fizetős csomagot igényel.', 'hu');
  van('picsart-kepkeszites-csak-fizetos', 'Una cuenta de Picsart: registrarte es gratis, pero generar imágenes con IA suele requerir un plan de pago.', 'es');
  nincs('Picsart allows a limited number of AI images a day for free, and more with a paid plan.', 'en');
});

await t('🍏 12-30: Apple Intelligence kitalált kapcsolói, Image Playground stílusai, Samsung-óra helye — a régi cikkek valódi mondatai', () => {
  van('apple-intelligence-kitalalt-kapcsolok', 'You\'ll know it worked when the switch turns green and a brief banner appears saying "Apple Intelligence is now active".', 'en');
  van('apple-intelligence-kitalalt-kapcsolok', 'Apple Intelligence settings: here you\'ll see options for **Message Drafts**, **Mail Summaries**, and **App Suggestions**.', 'en');
  van('apple-intelligence-kitalalt-kapcsolok', 'Akkor tudod, hogy sikerült, ha a kapcsoló felirata valami olyasmi, hogy **Apple Intelligence is Ready** (Apple Intelligence készen áll).', 'hu');
  nincs('Apple Intelligence isn\'t an app but a set of features inside apps you already use.', 'en');
  van('image-playground-csak-harom-stilus', 'Asking Image Playground for a photorealistic image. It cannot do that — only Animation, Illustration, or Sketch.', 'en');
  van('image-playground-csak-harom-stilus', 'Image Playground: ezt nem tudja – csak Animation, Illustration vagy Sketch stílust.', 'hu');
  van('image-playground-csak-harom-stilus', 'Image Playground no puede hacerlo: solo Animación, Ilustración o Boceto.', 'es');
  nincs('In Image Playground, choose one of Apple\'s styles, such as Illustration, or Any Style.', 'en');
  van('samsung-apnoe-ora-helye', 'Sleep apnea: fasten the watch snugly on the wrist, about a finger\'s width above the wrist bone.', 'en');
  van('samsung-apnoe-ora-helye', 'Alvási apnoé: csatold az órát szorosan a csuklódra, körülbelül egy ujjnyival a csuklócsont fölé.', 'hu');
  van('samsung-apnoe-ora-helye', 'Apnea del sueño: ajusta el reloj aproximadamente a un dedo de distancia por encima del hueso de la muñeca.', 'es');
  nincs('Sleep apnea: wear the watch 1 to 2 inches above your wrist bone, toward the elbow.', 'en');
});

await t('🔎 12-30: Perplexity Spaces → Projects, Midjourney-kredit — a régi cikkek valódi mondatai', () => {
  van('le-chat-regi-nev', 'ChatGPT, Gemini, Claude, Copilot and Le Chat all have a free version.', 'en');
  van('le-chat-regi-nev', 'A lánc ugyanúgy működik ChatGPT-ben, Claude-ban, Gemini-ben, Copilotban vagy Le Chatben.', 'hu');
  nincs('Mistral Vibe was called Le Chat until 2026.', 'en');
  van('uj-csevegesben-nincs-emlek', 'Tap **New chat** or **New conversation** so the AI has no leftover memory from earlier topics.', 'en');
  van('uj-csevegesben-nincs-emlek', 'Koppints az **Új beszélgetés** gombra, hogy az MI-nek ne maradjon memóriája korábbi témákról.', 'hu');
  van('uj-csevegesben-nincs-emlek', 'Toca **Nuevo chat** o **Nueva conversación** para que la IA no arrastre memoria de temas anteriores.', 'es');
  van('ai-nem-hallja-a-hangod', 'The AI cannot "hear" your voice, so you will need to type your answers.', 'en');
  van('ai-nem-hallja-a-hangod', 'If the AI suggests an exercise, you might need to mentally follow along, as it cannot guide you audibly.', 'en');
  van('ai-nem-hallja-a-hangod', 'Az AI nem „hallja" a hangodat, ezért a válaszaidat gépelned kell.', 'hu');
  van('ai-nem-hallja-a-hangod', 'Ha az AI gyakorlatot javasol, fejben kell követned, mert nem tud hangosan vezetni.', 'hu');
  van('ai-nem-hallja-a-hangod', 'La IA no puede "oír" tu voz, así que tendrás que escribir tus respuestas.', 'es');
  van('ai-nem-hallja-a-hangod', 'Es posible que tengas que seguirlo mentalmente, ya que no puede guiarte en audio.', 'es');
  nincs('Choose a quiet place so your device can hear your voice clearly.', 'en');
  van('uj-csevego-torli-a-regit', 'Clicking "New Chat" will clear any previous conversation.', 'en');
  van('uj-csevego-torli-a-regit', 'Clicking "New chat" (or a plus icon) clears any previous conversation and presents a blank prompt field.', 'en');
  van('uj-csevego-torli-a-regit', 'Az „Új beszélgetés" gombra kattintva minden korábbi beszélgetés törlődik.', 'hu');
  van('uj-csevego-torli-a-regit', 'Al pulsar "Nuevo chat" se borrará cualquier conversación anterior.', 'es');
  nincs('Clicking "New Chat" opens an empty chat; your earlier conversations stay in the list.', 'en');
  nincs('Az „Új beszélgetés" gombra kattintva üres beszélgetés nyílik; a korábbiak megmaradnak a listában.', 'hu');
  van('kepet-kezzel-begepelni', 'If the job description is an image, you\'ll need to manually type out the key requirements.', 'en');
  van('kepet-kezzel-begepelni', 'Ha az álláshirdetés képen van, a legfontosabb követelményeket kézzel kell begépelned.', 'hu');
  van('kepet-kezzel-begepelni', 'Si la oferta es una imagen, tendrás que teclear a mano los requisitos clave.', 'es');
  nincs('If the job description is an image, upload the image to the chat instead.', 'en');
  van('toborzo-het-masodperc', 'Recruiters spend about seven seconds scanning a resume before deciding whether to keep reading.', 'en');
  van('toborzo-het-masodperc', 'A toborzók körülbelül hét másodpercet töltenek egy önéletrajz átfutásával, mielőtt eldöntik, hogy érdemes-e tovább olvasniuk.', 'hu');
  van('toborzo-het-masodperc', 'Los reclutadores dedican unos siete segundos a echar un vistazo a un currículum antes de decidir si siguen leyendo.', 'es');
  nincs('Recruiters often skim a résumé in seconds, so the summary should be short.', 'en');
  van('csevego-teljesen-privat', 'You can make mistakes and refine your answers in a completely private, safe space before speaking to a real person.', 'en');
  van('csevego-teljesen-privat', 'Hibázhatsz és csiszolhatod a válaszaidat egy teljesen privát, biztonságos térben, mielőtt egy valódi személlyel beszélnél.', 'hu');
  van('csevego-teljesen-privat', 'Puedes cometer errores y refinar tus respuestas en un espacio completamente privado y seguro antes de hablar con una persona real.', 'es');
  nincs('Just remember that the chat is not fully private.', 'en');
  nincs('Azt azért tartsd észben, hogy a csevegés nem teljesen privát.', 'hu');
  van('midjourney-regi-nagyito', 'Use **Upscale (Subtle)** or **Upscale (Creative)** when you really need a bigger file.', 'en');
  van('midjourney-regi-nagyito', 'Ha tényleg nagyobb fájl kell, használd az **Upscale (Subtle)** vagy az **Upscale (Creative)** gombot.', 'hu');
  van('midjourney-regi-nagyito', 'Usa **Upscale (Subtle)** o **Upscale (Creative)** cuando de verdad necesites un archivo más grande.', 'es');
  nincs('Use **Upscale (4K)**. It replaced the older Subtle and Creative upscalers; **Vary (Subtle)** still exists.', 'en');
  van('masnapra-elfelejti', 'By the time you return the next day, the assistant has usually forgotten the decisions you made.', 'en');
  van('masnapra-elfelejti', 'Mire másnap visszatérsz, az asszisztens általában elfelejti a korábbi döntéseidet.', 'hu');
  van('masnapra-elfelejti', 'Cuando vuelves al día siguiente, el asistente normalmente ya ha olvidado las decisiones que tomaste.', 'es');
  nincs('If you start a new chat the next day, the assistant may not know the decisions you made in the old one.', 'en');
  van('jegyzetapp-csak-a-keszuleken', 'Paste it into your notes app, which lives only on your device.', 'en');
  van('jegyzetapp-csak-a-keszuleken', 'Illeszd be a jegyzetalkalmazásodba, amely csak a készülékeden található.', 'hu');
  van('jegyzetapp-csak-a-keszuleken', 'Pégalo en tu aplicación de notas, que solo está en tu dispositivo.', 'es');
  van('sum-ures-cella-hiba', "If you see #REF! or #VALUE! instead of a number, double-check the formula and the range — usually one cell was empty or the letters don't line up with your data.", 'en');
  van('sum-ures-cella-hiba', 'Ha #REF! vagy #VALUE! jelenik meg szám helyett, ellenőrizd duplán a képletet és a tartományt — általában egy cella üres volt.', 'hu');
  van('sum-ures-cella-hiba', 'Si ves #REF! o #VALUE! en lugar de un número, revisa la fórmula y el rango: normalmente una celda estaba vacía.', 'es');
  nincs('#VALUE! means there is text or a hidden space where a number should be. Empty cells are not a problem for SUM.', 'en');
  van('lap-masolasa-plusz-jellel', 'You can duplicate the sheet for a new month (look for a small "+" at the bottom of the screen).', 'en');
  van('lap-masolasa-plusz-jellel', 'Duplikálhatod a lapot egy új hónaphoz (keress egy kis "+" jelet a képernyő alján).', 'hu');
  van('lap-masolasa-plusz-jellel', 'Puedes duplicar la hoja para un nuevo mes (busca un pequeño "+" en la parte de abajo de la pantalla).', 'es');
  van('fa-rajzolojelek-neve', 'Also use dashes and greater-than symbols (├── └──) instead of dots.', 'en');
  van('fa-rajzolojelek-neve', 'Használj kötőjeleket és nagyobb-mint jeleket (├── └──) a pontok helyett.', 'hu');
  van('fa-rajzolojelek-neve', 'Usa también guiones y símbolos mayor-que (├── └──) en vez de puntos.', 'es');
  van('szabadido-tulbecsles-szam', 'Most people overestimate by 2–3× — write down the realistic number.', 'en');
  van('szabadido-tulbecsles-szam', 'A legtöbben 2-3× túlbecsülik — írd le a reális számot.', 'hu');
  van('szabadido-tulbecsles-szam', 'La mayoría de la gente lo infla por 2 o 3 veces: anota el número realista.', 'es');
  // 2027-01-01: valódi mondatok a friss útmutatókból (új csevegés, videó-forgatókönyv)
  van('uj-csevegesben-nincs-emlek', 'A fresh chat means the result depends only on what you send now.', 'en');
  van('uj-csevegesben-nincs-emlek', 'Tapping it gives you a clean chat with no memory of past sessions.', 'en');
  van('uj-csevegesben-nincs-emlek', 'The AI sees only what is in this conversation, so the facts have to be here.', 'en');
  van('uj-csevegesben-nincs-emlek', 'Új csevegésben az eredmény csak attól függ, amit most elküldesz.', 'hu');
  van('uj-csevegesben-nincs-emlek', 'En un chat nuevo, el resultado depende solo de lo que envíes ahora.', 'es');
  nincs('In a new chat, the earlier conversation is out of view, but an assistant with memory turned on may still use details from past chats.', 'en');
  van('video-eszkoz-nem-olvas-forgatokonyvet', 'The main limit: the video tool cannot read your whole script at once, so each shot must describe everything itself.', 'en');
  van('video-eszkoz-nem-olvas-forgatokonyvet', 'A legfontosabb korlát: a videókészítő nem tudja egyszerre elolvasni a teljes forgatókönyvet, ezért minden jelenetnek önmagában kell leírnia mindent.', 'hu');
  van('video-eszkoz-nem-olvas-forgatokonyvet', 'La principal limitación es que la herramienta de vídeo no puede leer todo el guion de una vez.', 'es');
  nincs('Some tools accept a whole script and split it into scenes for you.', 'en');
  // 2027-01-01: valódi mondatok nyolc útmutatóból
  van('mi-nem-tud-uzenetet-kuldeni', 'The AI cannot send email for you, and it cannot see who is copied or what is attached unless you tell it.', 'en');
  van('mi-nem-tud-uzenetet-kuldeni', 'Az AI nem tud helyetted e-mailt küldeni, és azt sem látja, kit másoltál be.', 'hu');
  van('mi-nem-tud-uzenetet-kuldeni', 'El asistente puede redactar el correo, pero no puede enviarlo por ti ni garantizar una respuesta.', 'es');
  // 2027-01-01: a kreditcikk valódi régi mondatai (az Instant bevezetése óta hiányosak)
  van('perplexity-kereses-instant-kredit', 'Regular Perplexity searches do not use credits.', 'en');
  van('perplexity-kereses-instant-kredit', 'A Perplexity hagyományos keresése nem használ kreditet.', 'hu');
  van('perplexity-kereses-instant-kredit', 'Las búsquedas normales de Perplexity no gastan créditos.', 'es');
  van('perplexity-spaces-uj-neve-projects', 'By the end of this guide, you will know how to use Perplexity Spaces to group your searches, upload files, and keep your projects beautifully organized.', 'en');
  van('perplexity-spaces-uj-neve-projects', 'In Perplexity, these folders are called **Spaces** (formerly known as Collections).', 'en');
  van('perplexity-spaces-uj-neve-projects', 'A Perplexity-ben ezeket a mappákat **Spaces**-nek (korábban Collections) nevezik.', 'hu');
  nincs('Perplexity renamed Spaces to Projects on July 30, 2026, and existing Spaces moved over on their own.', 'en');
  nincs('A Perplexity 2026. július 30-án a Spaces nevét Projectsre változtatta.', 'hu');
  van('midjourney-nincs-kattintasonkenti-kredit', 'Midjourney: every extra click spends a credit and starts a fresh image.', 'en');
  van('midjourney-nincs-kattintasonkenti-kredit', 'Midjourney: minden további kattintás egy kreditet használ fel, és új képet indít.', 'hu');
  van('midjourney-nincs-kattintasonkenti-kredit', 'Midjourney: cada clic extra gasta un crédito y empieza una imagen nueva.', 'es');
  nincs('Midjourney plans include Fast time, and each job uses some of it.', 'en');
});

await t('🧑‍🎤 12-30: AI-influenszer cikk — megszűnt avatárkészítő és téves képkeresési következtetés (a régi cikk valódi mondatai)', () => {
  van('ready-player-me-megszunt', 'Visit a free avatar creator like Ready Player Me (readyplayer.me) in your browser.', 'en');
  van('ready-player-me-megszunt', 'Látogass el egy ingyenes avatárkészítő oldalra, például a Ready Player Me (readyplayer.me) oldalra a böngésződben.', 'hu');
  van('ready-player-me-megszunt', 'Entra en un creador de avatares gratuito como Ready Player Me (readyplayer.me) desde el navegador.', 'es');
  nincs('Ready Player Me shut down its public avatar creator in January 2026.', 'en');
  van('kepkereses-nem-bizonyit-ai-arcot', 'If the same photo shows up on stock sites, model databases or AI-face generators (the kind that show "this person does not exist"), the avatar is almost certainly synthetic.', 'en');
  van('kepkereses-nem-bizonyit-ai-arcot', 'Ha ugyanaz a fotó stockoldalakon, modelladatbázisokban vagy AI-arckészítők oldalain bukkan fel (olyanokon, ahol ez a felirat áll: „ez a személy nem létezik"), az avatár szinte biztosan szintetikus.', 'hu');
  van('kepkereses-nem-bizonyit-ai-arcot', 'Si la misma foto sale en bancos de imágenes, bases de datos de modelos o generadores de caras con IA (del tipo que dicen "esta persona no existe"), el avatar es casi seguro sintético.', 'es');
  nincs('A stock photo site: the picture was probably taken from there, and the person in it may well be real.', 'en');
});

await t('🎵 12-30: Suno — a feltétel nélküli „jogdíjmentes” ígéret (a régi cikk valódi mondatai)', () => {
  van('suno-ingyenes-nem-jogdijmentes', 'This guide uses Suno.ai as an example. By the end of this guide, you\'ll know how to use Artificial Intelligence (AI) to generate unique, royalty-free music loops that perfectly match the mood of your content.', 'en');
  van('suno-ingyenes-nem-jogdijmentes', 'Suno.ai-fiók kell hozzá. AI-val percek alatt készíthetsz egyedi, jogdíjmentes háttérzenét podcastodhoz, YouTube-videódhoz vagy akár egy prezentációhoz.', 'hu');
  van('suno-ingyenes-nem-jogdijmentes', 'Suno.ai: sabrás cómo usar la IA para generar loops de música únicos y libres de regalías.', 'es');
  nincs('In Suno, music made on the free plan is for personal, non-commercial use only.', 'en');
  nincs('Read the terms before you call a Suno track royalty-free music.', 'en');
});

await t('🐋 12-30: DeepSeek (9 útmutató): kitalált gombok és „nem tárolja” — a régi cikkek valódi mondatai', () => {
  const d = 'DeepSeek is an AI assistant. ';
  van('deepseek-kitalalt-gomb', d + 'If it looks different: The toggle might be labeled "Reasoning Mode", "Plan & Execute", or might be hidden under a small settings icon next to the chat box.', 'en');
  van('deepseek-kitalalt-gomb', d + 'You\'ll see a small section appear, often collapsible, labeled something like "Thought Process" or "Steps Taken".', 'en');
  van('deepseek-kitalalt-gomb', d + 'Keep the "Deep Think" toggle on for any task that involves planning, problem-solving, or making decisions.', 'en');
  van('deepseek-kitalalt-gomb', d + 'A kapcsolón az is állhat, hogy „Reasoning Mode", „Plan & Execute", vagy egy kis beállítások ikon alá rejtve található a csevegőmező mellett.', 'hu');
  van('deepseek-kitalalt-gomb', d + 'Megjelenik egy kis szakasz, gyakran összecsukható, valami ilyen felirattal: „Thought Process" vagy „Steps Taken".', 'hu');
  van('deepseek-kitalalt-gomb', d + 'Mantén el interruptor de "Deep Think" activado en cualquier tarea que implique planificar, resolver problemas o tomar decisiones.', 'es');
  nincs(d + 'Near the message box you\'ll find **DeepThink**. With it on, DeepSeek works through the problem before it answers.', 'en');
  nincs(d + 'In the Gemini app, select the "Deep Think" toggle in the prompt bar.', 'en');
  van('deepseek-nem-tarolja', 'DeepSeek is excellent at generating text, but it won\'t store your documents or actively edit files outside its interface.', 'en');
  van('deepseek-nem-tarolja', 'A DeepSeek kiváló szöveget generál, de nem tárolja a dokumentumaidat, és nem szerkeszti őket a felületén kívül.', 'hu');
  van('deepseek-nem-tarolja', 'DeepSeek es excelente generando texto, pero no almacena tus documentos ni edita archivos fuera de su interfaz.', 'es');
  nincs('DeepSeek stores data in China and may use what you enter to improve its technology.', 'en');
  nincs('A DeepSeek Kínában tárolja az adatokat, és azt kéri, hogy érzékeny adatot ne írj be.', 'hu');
  van('helyi-modell-nem-mentesit', 'You can experiment with copywriting, organize messy data, or draft confidential reports without worrying about breaching client privacy policies or company data protection rules, as no information leaves your device.', 'en');
  van('helyi-modell-nem-mentesit', 'Bizalmas jelentéseket készíthetsz anélkül, hogy aggódnod kellene az ügyfél adatvédelmi irányelvek vagy a vállalati adatvédelmi szabályok megsértése miatt, mivel semmilyen információ nem hagyja el az eszközödet.', 'hu');
  van('helyi-modell-nem-mentesit', 'Puedes redactar informes confidenciales sin preocuparte por incumplir las políticas de privacidad del cliente o las normas de protección de datos de la empresa.', 'es');
  nincs('Local use can help with confidentiality, but it doesn\'t settle every rule. Ask your IT department before you install anything.', 'en');
});

await t('🟦 12-30: Microsoft Copilot — Copilot Pro csomag, „nem formáz”, kitalált PowerPoint-gomb, ingyenes alapfunkció (valódi élő mondatok)', () => {
  van('microsoft-copilot-pro-csomag', 'A paid Microsoft 365 subscription that includes Copilot (Copilot Pro for personal use, or Copilot for Microsoft 365 for business).', 'en');
  van('microsoft-copilot-pro-csomag', 'Olyan fizetős Microsoft 365-előfizetés, amely tartalmazza a Copilotot (személyes használatra a Copilot Pro, üzleti használatra pedig a Copilot for Microsoft 365).', 'hu');
  van('microsoft-copilot-pro-csomag', 'Si quieres generar más, echa un vistazo al plan de pago **Microsoft Copilot Pro**.', 'es');
  nincs('For personal use, Microsoft retired the separate Copilot Pro add-on and folded it into **Microsoft 365 Premium**.', 'en');
  nincs('Személyes használatra a Microsoft megszüntette a külön Copilot Pro kiegészítőt.', 'hu');
  nincs('Para uso personal, Microsoft retiró el complemento Copilot Pro y lo integró en **Microsoft 365 Premium**.', 'es');
  nincs('GitHub is owned by Microsoft. GitHub Copilot Pro raises the monthly allowance.', 'en');
  van('copilot-word-nem-formaz', "Copilot works on text, not on Word's visual styles.", 'en');
  van('copilot-word-nem-formaz', 'A Copilot szöveggel dolgozik, nem a Word vizuális stílusaival.', 'hu');
  van('copilot-word-nem-formaz', 'Copilot trabaja sobre el texto, no sobre los estilos visuales de Word.', 'es');
  nincs('Copilot in Word can also format, if editing is available in your version.', 'en');
  const pp = 'Open Copilot in PowerPoint. ';
  van('copilot-powerpoint-kitalalt-vazlatgomb', pp + 'Click the **Add to presentation** button under the outline in the Copilot pane.', 'en');
  van('copilot-powerpoint-kitalalt-vazlatgomb', pp + 'Copilot will process your request and show a message like “Generating outline…” in the pane.', 'en');
  van('copilot-powerpoint-kitalalt-vazlatgomb', pp + 'Kattints a **Hozzáadás a prezentációhoz** gombra a vázlat alatt a Copilot panelen.', 'hu');
  van('copilot-powerpoint-kitalalt-vazlatgomb', pp + 'Haz clic en el botón **Agregar a la presentación** debajo del esquema en el panel de Copilot.', 'es');
  nincs(pp + 'Copilot may ask a few questions, then it creates the slides.', 'en');
  van('copilot-office-ingyen-alapfunkcio', 'Some Copilot features need a license. If you don’t have it, you’ll still be able to use basic Copilot features like generating outlines and slide titles.', 'en');
  van('copilot-office-ingyen-alapfunkcio', 'A Copilothoz licenc kell. Ha nincs ilyened, akkor is használhatod az alapfunkciókat, például a vázlat- és diacím-készítést.', 'hu');
  van('copilot-office-ingyen-alapfunkcio', 'Copilot requiere licencia. Si no la tienes, podrás usar igualmente las funciones básicas, como generar esquemas.', 'es');
  nincs("A free Microsoft account isn't enough for Copilot inside PowerPoint.", 'en');
});

await t('Amazon Quick: a mostani név AWS Quick, a régi csak „formerly” után állhat (12-31)', () => {
  van('amazon-quick-nev', 'Amazon says its Amazon Quick agents have moved from answering questions to taking actions.', 'en');
  van('amazon-quick-nev', 'Az Amazon Quick új AI-jóváhagyási funkciói', 'hu');
  van('amazon-quick-nev', 'Amazon Quick puede aprobar acciones rutinarias.', 'es');
  nincs('AWS Quick (formerly Amazon Quick) is an AI workspace for teams.', 'en');
});

await t('🦙 Proton Lumo: fiók nélkül is használható (2027-01-01, öt élő útmutató)', () => {
  van('lumo-fiok-kotelezo', 'Open Lumo in your browser.\nA Proton Account. You need one to sign in and reach your chats with Lumo.', 'en');
  van('lumo-fiok-kotelezo', 'Start by logging in to your Proton Account, then open Lumo from wherever Proton makes it available to you.', 'en');
  van('lumo-fiok-kotelezo', 'Szükséged van rá a bejelentkezéshez és a Lumóval folytatott beszélgetéseid eléréséhez.', 'hu');
  van('lumo-fiok-kotelezo', 'Kezdd azzal, hogy bejelentkezel a Proton-fiókodba, majd nyisd meg a Lumót.', 'hu');
  van('gemini-carbon-meg-tesztben', 'Google released Gemini 4 Argon in October 2026 while Gemini 4 Carbon stays in pre-release testing with the U.S. government.', 'en');
  van('gemini-carbon-meg-tesztben', 'Gemini 4 Carbon was announced later. For now it is in pre-release testing with the U.S. government.', 'en');
  van('gemini-carbon-meg-tesztben', 'Nem minden érhető el még mindenkinek: a Gemini 4 Carbont egyelőre tesztelik.', 'hu');
  van('gemini-carbon-meg-tesztben', 'A Gemini 4 Argon megjelent, a Carbon tesztelés alatt', 'hu');
  van('gemini-carbon-meg-tesztben', 'A Google kiadta a Gemini 4 Argont, miközben a Gemini 4 Carbon az amerikai kormánnyal végzett tesztelésben marad.', 'hu');
  van('gemini-carbon-meg-tesztben', 'No todo está abierto a todo el mundo: Gemini 4 Carbon sigue en pruebas.', 'es');
  assert.equal(tevedesekASzovegben('In October, Gemini 4 Carbon was still in testing. It has been available since November 10, 2026.', 'en').filter(x => x.id === 'gemini-carbon-meg-tesztben').length, 0);
  van('lumo-fiok-kotelezo', 'Empieza iniciando sesión en tu cuenta de Proton y, después, abre Lumo.', 'es');
  nincs('Proton says you can use Lumo for free without an account. If you want to come back to a chat later, sign in with a Proton Account first.', 'en');
  nincs('A Lumo fiók nélkül is ingyen használható. Ha később vissza szeretnél térni egy beszélgetéshez, előbb jelentkezz be egy Proton-fiókkal.', 'hu');
  nincs('Puedes usar Lumo gratis sin cuenta. Si quieres volver a un chat, inicia sesión antes con una cuenta de Proton.', 'es');
});

await t('🧾 minden tévedésnek van legalább egy pozitív példája ebben a tesztben', () => {
  // a lejárt szabályt (ervenyes = false) a pozitív példája sem fogja → az nem hiány
  const hiany = TEVEDESEK.filter(x => ervenyes(x)).map(x => x.id).filter(id => !lefedett.has(id));
  assert.deepEqual(hiany, [], 'pozitív példa nélküli tévedés: ' + hiany.join(', '));
});

await t('✂️ mondatbontás: az „EE. UU.” és a „U.S.” nem vág; a záró idézőjel utáni mondat külön; a ** kiemelés kimarad', () => {
  assert.deepEqual(mondatokra('Configura el idioma en inglés (EE. UU.). Ve a Ajustes ahora.'),
    ['Configura el idioma en inglés (EE. UU.).', 'Ve a Ajustes ahora.']);
  assert.deepEqual(mondatokra('Say "Alexa, good morning." Alexa+ is a paid subscription tier.'),
    ['Say "Alexa, good morning."', 'Alexa+ is a paid subscription tier.']);
  assert.deepEqual(mondatokra('Set your device language to **English (US)**.\n\nNext line.'),
    ['Set your device language to English (US).', 'Next line.']);
  assert.equal(mondatokra('It works in the U.S. Today it is free.').length, 1, 'a U.S. rövidítés után nem vágunk (kis kár: két mondat egyben)');
  assert.deepEqual(mondatokra(''), []);
  assert.deepEqual(mondatokra(null), []);
});

await t('🛡️ ujTevedesek: csak az ÚJ tévedés állítja meg a javítást (a meglévő, változatlan vagy eltávolított nem)', () => {
  const eredeti = 'Open Le Chat and paste your notes.\nIt summarizes them in seconds.';
  const rossz = 'Mistral discontinued Le Chat, so use another assistant.\nIt summarizes them in seconds.';
  const uj = ujTevedesek(eredeti, rossz, 'en');
  assert.equal(uj.length, 1);
  assert.equal(uj[0].id, 'le-chat-megszunt');
  assert.match(uj[0].mondat, /discontinued Le Chat/);
  // a már meglévő tévedést a javítás nem rontja → mehet (a javítás nem felel a régi hibáért)
  const regiHiba = 'Download NVIDIA Chat from the website.\nIt runs locally.';
  assert.deepEqual(ujTevedesek(regiHiba, regiHiba + '\nIt needs an RTX GPU.', 'en'), []);
  // a javítás KIVESZI a tévedést → mehet
  assert.deepEqual(ujTevedesek(regiHiba, 'Download NVIDIA ChatRTX from the website.\nIt runs locally.', 'en'), []);
  assert.deepEqual(ujTevedesek('', '', 'en'), []);
});

await t('🧠 tevesLecke: a cáfolt állítást hordozó és a megerősítetten élő terméket tiltó lecke téves; a többi nem', () => {
  for (const s of [
    'Avoid stating (may be removed/false): Le Chat also has mobile apps; either path works fine',
    'Avoid stating (may be removed/false): ChatRTX application (entire tool name - rebranded)',
    'Avoid stating (may be removed/false): "Le Chat" as a listed example of available AI assistants',
    "Avoid stating (may be removed/false): The guide treats 'Alexa+' as a free feature, but Alexa+ is actually Amazon's paid subscription service (roughly $19.99/month).",
    'Mistral discontinued Le Chat in 2025, so do not recommend it.',
    'Do not claim this exists (may be removed): the GPT Store, which OpenAI shut down.'
  ]) assert.equal(tevesLecke(s, '2026-11-08'), true, 'átengedte: ' + s.slice(0, 70));
  for (const s of [
    // az ember által megerősített „nem létezik” leckék (2026-10-29) MARADNAK
    "Do not claim this exists (may be removed): Apple Calendar does not have an AI summarization feature with a 'Summarize' button.",
    'Do not claim this exists (may be removed): The entire guide describes a feature that does not exist. Apple Intelligence is not integrated into the Home app.',
    'Use US spelling: color, organize, center.',
    'Le Chat was renamed Vibe; mention both names the first time.',
    // 2026-11-02 (kód-átnézés): a kitalált név ELLENI figyelmeztetés helyes lecke — eddig kiesett
    'Never write "Mistral Chat" — the assistant is Vibe (formerly Le Chat).',
    "Don't call it NVIDIA Chat: the app is ChatRTX.",
    'Ne írd, hogy Mistral Chat — a neve Vibe.',
    '', null
  ]) assert.equal(tevesLecke(s), false, 'kiszűrte: ' + String(s).slice(0, 70));
  // …de a tiltás-forma NEM menti a nem-név tévedést, és az „Avoid stating” sem a kitalált nevet
  assert.equal(tevesLecke('Le Chat was discontinued — do not use it.'), true);
  assert.equal(tevesLecke('Avoid stating: Mistral Chat is the app name.'), true);
  assert.equal(tevesLecke('Use Mistral Chat for drafts.'), true);
});

await t('🅿️ Prime-kivétel: a SZOMSZÉD mondatban és kisbetűvel is számít; a „primero” nem Prime (kód-átnézés 11-02)', () => {
  nincs('Alexa+ is a paid subscription. It is included with Prime at no extra cost.', 'en');
  nincs('Alexa+ is included with Prime. Without it, Alexa+ is a paid subscription.', 'en');
  nincs('Az Alexa+ fizetős szolgáltatás, prime-tagoknak ingyenes.', 'hu');
  van('alexa-plus-fizetos', 'Alexa+ is a paid subscription.', 'en');
  van('alexa-plus-fizetos', 'Usa el primero. Alexa+ es una suscripción de pago.', 'es');
  van('alexa-plus-fizetos', 'Alexa+ is a paid subscription.\nIt has new voices.\nIt is included with Prime.', 'en');
});

// ── (b) MEMÓRIA-SZŰRŐ — saját ideiglenes táron ────────────────────
// ⚠️ A környezeti változókat a DINAMIKUS import ELŐTT kell beállítani: a tár útvonala a modul betöltésekor dől el
// (lásd core/lessons-block.test.js — ott az első változat épp emiatt írt az éles tárba).
const MUNKA = join(tmpdir(), 'aiworld-ismert-tevedesek-teszt-' + process.pid);
mkdirSync(MUNKA, { recursive: true });
process.env.MEMORY_STORE_PATH = join(MUNKA, 'store.json');
process.env.MEMORY_EMBED_CACHE_PATH = join(MUNKA, 'memory-embeddings.json');
process.env.SEMANTIC_GUARD_PATH = join(MUNKA, 'semantic-guard.json');
const JELOLO = 'ZZTESZT-ismert-tevedes';
const most = new Date().toISOString();
const elem = (id, scope, text) => ({ id, scope, text, tags: [], created: most, lastAccessed: most, accessCount: 0, salience: 1, tier: 'hot' });
// a régi (szűrő előtti) tár: benne egy téves és egy jó lecke ugyanabban a scope-ban
writeFileSync(process.env.MEMORY_STORE_PATH, JSON.stringify({ _meta: {}, items: [
  elem('m1', 'zzteszt-agent', `Avoid stating (may be removed/false): Le Chat also has mobile apps (${JELOLO}-regi)`),
  elem('m2', 'zzteszt-agent', `Le Chat chat tip: paste the article text when the link does not load (${JELOLO}-jo)`),
  elem('m3', 'shared', `Mistral discontinued Le Chat, avoid it (${JELOLO}-shared)`)
] }, null, 2));

try {
  const mm = await import('./memory-manager.js');

  await t('💾 remember(): a téves leckét nem menti, a jót igen', () => {
    mm.remember('zzteszt-agent', `Avoid stating (may be removed/false): ChatRTX application (${JELOLO}-uj)`);
    mm.remember('zzteszt-agent', `Alexa+ is a paid subscription service (${JELOLO}-uj2)`);
    mm.remember('zzteszt-agent', `Use the official product name from the source (${JELOLO}-uj-jo)`);
    const items = JSON.parse(readFileSync(process.env.MEMORY_STORE_PATH, 'utf-8')).items.map(i => i.text);
    assert.ok(!items.some(x => x.includes(JELOLO + '-uj)') || x.includes(JELOLO + '-uj2')), 'a téves lecke bekerült a tárba');
    assert.ok(items.some(x => x.includes(JELOLO + '-uj-jo')), 'a jó lecke nem került be');
  });

  await t('🔎 recall() / list() / lessonsBlock(): a tárban már bent lévő téves lecke sem jön vissza', () => {
    const r = mm.recall('Le Chat mobile apps article', { scope: 'zzteszt-agent' }).map(x => x.text);
    assert.ok(r.some(x => x.includes(JELOLO + '-jo')), 'a jó lecke sem jött vissza (rossz a teszt)');
    assert.ok(!r.some(x => x.includes(JELOLO + '-regi')), 'recall() visszaadta a téves leckét');
    const l = mm.list({ scope: 'zzteszt-agent', limit: 50 }).map(x => x.text);
    assert.ok(!l.some(x => x.includes(JELOLO + '-regi')), 'list() visszaadta a téves leckét');
    assert.ok(!mm.list({ scope: 'shared', limit: 50 }).some(x => x.text.includes(JELOLO + '-shared')), 'list(shared) visszaadta a téves leckét');
    const blokk = mm.lessonsBlock('zzteszt-agent');
    assert.ok(blokk.includes(JELOLO + '-jo'), 'a jó lecke hiányzik a prompt-blokkból (rossz a teszt)');
    assert.ok(!blokk.includes(JELOLO + '-regi') && !blokk.includes(JELOLO + '-shared'), 'a téves lecke bekerült a promptba');
  });

  await t('🧭 recallSemantic(): a téves lecke a szemantikus keresésből sem jön vissza (ál-beágyazóval, hálózat nélkül)', async () => {
    const KULCSOK = ['le chat', 'mobile', 'article', 'link', 'product', 'name'];
    const embedFn = async s => { const x = String(s || '').toLowerCase(); const v = KULCSOK.map(k => (x.includes(k) ? 1 : 0)); v.push(0.01); return v; };
    const r = (await mm.recallSemantic('Le Chat mobile article link', { scope: 'zzteszt-agent', embedFn, provider: 'teszt' })).map(x => x.text);
    assert.ok(r.some(x => x.includes(JELOLO + '-jo')), 'a jó lecke sem jött vissza (rossz a teszt)');
    assert.ok(!r.some(x => x.includes(JELOLO + '-regi')), 'recallSemantic() visszaadta a téves leckét');
  });

  await t('🔌 a memory-manager minden úton szűr (mentés, kulcsszavas és szemantikus keresés, lista) — a név-tagadó szűrő mellett', () => {
    const src = readFileSync(join(ROOT, 'core', 'memory-manager.js'), 'utf-8');
    assert.match(src, /import \{ tevesLecke \} from '\.\/ismert-tevedesek\.js'/);
    assert.match(src, /if \(tevesLecke\(norm\)\) return;/, 'a mentés nem szűr');
    assert.ok((src.match(/!tevesLecke\(it\.text\)/g) || []).length >= 3, 'recall / recallSemantic / list közül valamelyik nem szűr');
    // a régi szűrő (core/lesson-filter.test.js) érintetlen
    assert.match(src, /if \(nevTagadoLecke\(norm\)\) return;/);
    assert.ok((src.match(/!nevTagadoLecke\(it\.text\)/g) || []).length >= 3);
  });
} finally {
  try { rmSync(MUNKA, { recursive: true, force: true }); } catch { /* takarítás nem kritikus */ }
}

await t('🔒 az éles memória érintetlen: a teszt jelölője nincs az éles tárban', () => {
  const eles = join(ROOT, 'memory', 'store.json');
  if (!existsSync(eles)) return;
  // bájt-összevetés helyett jelölő: a koordinátor / a CI közben jogosan írhatja az éles tárat
  assert.ok(!readFileSync(eles, 'utf-8').includes(JELOLO), '🔴 A TESZT AZ ÉLES memory/store.json-BA ÍRT!');
});

// ── (c) KORPUSZ: az élő cikkekben és fordításaikban 0 ismert tévedés ──
await t('🔎 KORPUSZ: a keresőben látszó címekben és leírásokban (en/hu/es) sincs ismert tévedés', async () => {
  const { seoKapuk } = await import('./seo-kapuk.js');
  assert.ok(seoKapuk({ cim: 'Gemini 4 Argon Released, Carbon in Testing', leiras: 'Google released Gemini 4 Argon in October 2026 while Gemini 4 Carbon stays in pre-release testing with the U.S. government, with no launch date given.', cikkMd: '' }).some(h => h.startsWith('ISMERT_TEVEDES')));
  const ADIR = join(ROOT, 'content', 'articles'), rossz = [];
  let db = 0;
  const nez = (ny, hol, cim, leiras) => { db++; for (const x of tevedesekASzovegben((cim || '') + '.\n' + (leiras || ''), ny)) rossz.push(hol + ' [' + ny + '] ' + x.id + ': „' + x.mondat.slice(0, 160) + '”'); };
  for (const f of readdirSync(ADIR).filter(x => x.endsWith('.json'))) { const s = JSON.parse(readFileSync(join(ADIR, f), 'utf-8'))._meta?.seo; if (s?.meta_description) nez('en', f, s.seo_title, s.meta_description); }
  for (const [slug, x] of Object.entries(JSON.parse(readFileSync(join(ROOT, 'content', 'seo-forditas.json'), 'utf-8')))) for (const ny of ['hu', 'es']) if (x[ny]?.leiras) nez(ny, slug, x[ny].cim, x[ny].leiras);
  assert.ok(db > 300, 'gyanúsan kevés keresőszöveg: ' + db);
  assert.deepEqual(rossz, []);
});

await t('📚 KORPUSZ: az élő cikkekben és fordításaikban (en/hu/es) nincs ismert tévedés', () => {
  const ADIR = join(ROOT, 'content', 'articles'), TDIR = join(ROOT, 'content', 'translations');
  const talalat = [];
  let cikk = 0;
  for (const f of readdirSync(ADIR).filter(x => x.endsWith('.json')).sort()) {
    const a = JSON.parse(readFileSync(join(ADIR, f), 'utf-8'));
    cikk++;
    // a _meta nem élő szöveg; minden más szöveges mező angol. Az original_title a SZÜLETÉSI cím: a régi link átirányítása
    // épül rá, ezért nem írjuk át; olvasó csak akkor látja, ha a cikknek nincs saját címe (12-30: Perplexity Spaces → Projects)
    const vanCime = /^---\r?\n[\s\S]*?^title:\s*\S/m.test(a.article_markdown || '');
    const darabok = Object.entries(a).filter(([k, v]) => k !== '_meta' && !(k === 'original_title' && vanCime) && typeof v === 'string').map(([, v]) => ['en', v]);
    if (existsSync(join(TDIR, f))) {
      const tr = JSON.parse(readFileSync(join(TDIR, f), 'utf-8'));
      for (const ny of ['hu', 'es']) if (typeof tr[ny] === 'string') darabok.push([ny, tr[ny]]);
    }
    for (const [ny, s] of darabok) for (const x of tevedesekASzovegben(s, ny)) talalat.push(`${f} [${ny}] ${x.id}: „${x.mondat.slice(0, 160)}”`);
  }
  assert.ok(cikk > 100, 'gyanúsan kevés cikk: ' + cikk);
  assert.equal(talalat.length, 0, `${talalat.length} ismert tévedés az élő szövegben:\n` + talalat.join('\n'));
});

t('Zapier: a régi „+New MCP Server” menü tévedés, a mostani út nem (12-31)', () => {
  assert.ok(tevedesekASzovegben('Zapier calls it the MCP dashboard. On the dashboard, click **+New MCP Server**.', 'en').some(x => x.id === 'zapier-mcp-kezi-szerver'));
  assert.equal(tevedesekASzovegben('In ChatGPT, open **Plugins**, select the Zapier plugin and click **Connect**.', 'en').length, 0);
});

console.log(`\n${bukott ? '❌' : '✅'} ismert-tevedesek.test: ${pass} sikeres, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
