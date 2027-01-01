// ÚTMUTATÓ ↔ SÚGÓ ŐR (2027-01-01, user: „minden egyes hibánál … egy szabály, hogy többet ne forduljon elő”).
// A core/forras-allitas.js szabályai csak HÍRRE futnak. Ezek az élő útmutatók és a hivatalos súgó összevetésekor talált
// VALÓDI hibák szabályai. A forrást igénylő szabály súgószöveg nélkül nem ítél. Ingyenes, MI-hívás nélkül fut:
// agents/ellenorzo (új útmutató) + core/javitas-kapu.js (gépi javítás után). Jelzése SCOPE_WIDER kódú = elutasít.
const torzs = md => String(md || '').replace(/^---[\s\S]*?\n---/, '');
const mondatok = md => torzs(md).split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
const van = (forras, re) => re.test(String(forras || ''));
const mind = (md, re) => mondatok(md).filter(m => re.test(m));

/** { id, mi: magyar leírás, uz: angol utasítás az átdolgozónak, fn(md, súgó) → a hibás mondatok } */
export const UTMUTATO_SZABALYOK = [
  { id: 'sugo-nem-garantal', mi: "a súgó szájába adott mondat: „nem garantálja, hogy minden szám pontos”",
    uz: "The help page does not say this. Give it as advice in your own words (\"It can still get a figure wrong\"), do not credit it to the help center:",
    fn: (md, s) => (!s || van(s, /guarantee/i) ? [] : mind(md, /\bhelp (?:center|page|article)\b[^.]*\b(?:says|notes|states|explains)\b[^.]*\b(?:cannot|can't|does not|doesn't) guarantee\b/i)) },
  { id: 'keppel-teli-pdf', mi: "azt írja, hogy a képekből álló PDF-et nem tudja olvasni, pedig a súgó szerint a képeket is elemzi",
    uz: "The help page says the tool can analyze text AND images in PDFs. Do not say it struggles with pages saved as pictures:",
    fn: (md, s) => (van(s, /analyze both text and images in PDFs/i) ? mind(md, /\bphoto of paper pages\b[^.]*\bstruggle to read\b/i) : []) },
  { id: 'mondat-kesik-video-rovidites', mi: "fordított tanács: ha a mondat túllóg a jeleneten, a videót rövidítteti",
    uz: "Shortening the video makes this worse. Tell the reader to start the audio earlier or shorten the sentence:",
    fn: md => mind(md, /\bsentence (?:finishes|ends|runs)\b[^.]*\bafter the scene\b[^.]*\bshorten the video\b/i) },
  { id: 'rendszergazdas-eszkoz-csaladnak', mi: "családi csoportnak ajánl olyan eszközt, amelyhez szervezeti rendszergazda kell",
    uz: "The help page requires an organization and an admin approval, so a family group cannot do this. Give an example the reader can really use:",
    fn: (md, s) => (van(s, /\badmin(?:istrator)?\b[^.]*\b(?:approves?|needs? to approve)\b/i) ? mind(md, /\bfamily or community groups on Teams\b/i) : []) },
  { id: 'inkognito-ugyanolyan', mi: "az inkognitócsevegést a szokásossal azonosnak írja, pedig nem használja a memóriát és nem készít fájlt",
    uz: "The help page lists differences (no existing memory, no files or code in the new experience). Name them instead of saying it behaves like any other chat:",
    fn: (md, s) => (van(s, /incognito chat won.t use/i) ? mind(md, /\bbehaves like any other chat\b/i) : []) },
  { id: 'torles-vegleges-sugo', mi: "a súgó szájába adja, hogy a törlés végleges, pedig a súgó erről nem ír",
    uz: "The help page does not say that deletion is permanent. Advise the reader to download the file first, in your own words:",
    fn: (md, s) => (!s || van(s, /permanent|can.t be undone|cannot be undone/i) ? [] : mind(md, /\bhelp (?:center|page|article)\b[^.]*\bdescribes deletion as permanent\b/i)) },
  { id: 'zarolt-beallitas-melyik', mi: "azt írja, hogy amit az olvasó átállít, az marad zárolva; valójában az előre beállított értékek vannak zárolva",
    uz: "The preset values are locked (the reader cannot change them), every other setting can still be changed. Say which settings are locked:",
    fn: md => mind(md, /\bSettings you change on (?:these|the) (?:three |two )?sites stay locked\b/i) },
  { id: 'hosszu-beszelgetes-atadas', mi: "egyetlen hosszú beszélgetést ajánl, pedig a súgó szerint a korábbi üzenetek is átkerülnek a másik szolgáltatáshoz",
    uz: "The help page says earlier messages are handed over too. Advise a new chat for each new file instead of one long conversation:",
    fn: (md, s) => (van(s, /up to \d+ user turns/i) ? mind(md, /\bkeep one long conversation\b/i) : []) },
  { id: 'rovid-probamegbeszeles', mi: "rövid megbeszéléssel próbáltatja ki azt, amit a súgó legalább 15 percre ajánl",
    uz: "The help page recommends meetings of at least 15 minutes, so a short test call may give no notes. Tell the reader to plan at least 15 minutes:",
    fn: (md, s) => (van(s, /recommended for meetings of 15 minutes/i) ? mind(md, /\bjoin one short meeting\b/i) : []) },
  { id: 'mac-windows-egyes-valtozat', mi: "„egyes verziókban” áll ott, ahol a súgó pontosan megmondja, hogy Windows vagy Mac",
    uz: "The help page names the system (Windows or Mac) for each path. Name it too instead of \"in some versions\":",
    fn: (md, s) => (van(s, /turn it on in Mac\b/i) ? mind(md, /\bIn some versions\b[^.]*\bWhat.s New\b/i) : []) },
  { id: 'perplexity-fajlmeret', mi: "egyetlen 40 MB-os fájlkorlátot ír, pedig a súgó csomagonként más méretet ad meg",
    uz: "The help page gives a different file size limit per plan (25 MB on Free, 50 MB on Pro and Max). Give the limit for each plan:",
    fn: (md, s) => (van(s, /\b50 ?MB\b/) && !van(s, /\b40 ?MB\b/) ? mind(md, /\b40 ?MB\b/) : []) },
  { id: 'fizetos-csomag-kitalalt', mi: "a súgóra hivatkozva fizetős csomagot ír elő, pedig a súgó ilyet nem ír",
    uz: "The help page does not require a paid plan for this feature. Remove the requirement and list only the conditions the page names:",
    fn: (md, s) => (!s || van(s, /(?:need|require|must have|available (?:to|for|with|on))[^.]{0,80}(?:subscription|subscriber|Google AI (?:Plus|Pro|Ultra|plan))/i) ? [] : mind(md, /\bhelp (?:center|page|article) says\b[^.]*\bneeds? an? [^.]*\bsubscription\b/i)) },
  { id: 'zapier-iranyitopult-epito', mi: "a Zapier AI-szerkesztőjét az irányítópult tetejére teszi, pedig a Zap-szerkesztő tetején van, és Copilot a neve",
    uz: "The Zapier Copilot prompt box is at the top of the Zap editor in a new Classic Zap, not on the dashboard. Use the current name and place:",
    fn: (md, s) => (van(s, /at the top of the Zap editor/i) ? mind(md, /\b(?:top of your dashboard|from your dashboard)\b[^.]*|\bAI-powered Zap builder\b/i) : []) },
  { id: 'gem-letrehozas-megszunt', mi: "Gem létrehozását tanítja, pedig a személyes fiókokból 2026-12-17-én eltűntek a Gemek",
    uz: "Google removed Gems from personal Gemini accounts on December 17, 2026; skills replaced them (Customize, Skills, Create). Describe skills instead:",
    fn: md => mind(md, /\bclick \*{0,2}New Gem\b|\*{0,2}Settings\*{0,2},? then \*{0,2}Gems\b|\bopen your Gems\b/i) },
  { id: 'meet-1080p-mindenkinek', mi: "azt írja, hogy a Google szerint az 1080p-s küldés mindenkinek jár, pedig a súgó felsorolja, mely csomagokkal lehet",
    uz: "The help page lists the editions that can send 1080p video. Say that sending 1080p depends on the plan, and that anyone with a compatible device can receive it:",
    fn: (md, s) => (van(s, /Only these editions can send 1080p/i) ? mind(md, /\b1080p sending is now open to all users\b|\b1080p is (?:on|turned on) by default\b/i) : []) },
  { id: 'gemini-kep-ujrageneralas-modellel', mi: "a kép „újragenerálása fejlettebb modellel” funkciót tanítja, amely a súgóban már nincs benne",
    uz: "The help page no longer describes redoing an image with a more advanced model. Describe the image editor instead (Describe, Restyle, Select, Resize, Erase):",
    fn: (md, s) => (van(s, /\bRestyle\b/) && !van(s, /\bRedo with\b/i) ? mind(md, /\b(?:regenerate|redo) an image using a more advanced model\b/i) : []) },
  { id: 'copilot-notebooks-atnevezve', mi: "Copilot Notebooks néven tanítja a szolgáltatást, és nem említi, hogy az új neve Copilot Workspaces",
    uz: "Microsoft renamed Copilot Notebooks to Copilot Workspaces. Use the new name and mention the old one once:",
    fn: (md, s) => (van(s, /Copilot Notebooks is now Copilot Workspaces/i) && !/Copilot Workspaces/.test(md) ? mind(md, /\bCopilot Notebooks?\b/) : []) },
  { id: 'gemini-modell-ellenorzes-sugo', mi: "a súgóra hivatkozva írja le, hol látszik a választ adó modell vagy az automata választás kapcsolója, pedig a súgóban ilyen nincs",
    uz: "The help page does not describe where to see which model answered, nor a switch for auto model selection. Remove these steps:",
    fn: (md, s) => (!s || van(s, /Show thinking steps|turn auto model selection (?:on|off)/i) ? [] : mind(md, /\bShow thinking steps\b|\bturn auto model selection on or off\b/i)) },
  { id: 'meta-ai-atlatszo-png', mi: "átlátszó PNG-t ígér a Meta AI-tól, pedig a Meta útmutatója csak egyszínű vagy új hátteret mutat",
    uz: "Meta's guide shows plain and new backgrounds only. Do not promise a transparent file from Meta AI:",
    fn: md => (/Meta AI/.test(md) ? mind(md, /\b(?:save|generate|get)s? (?:it as )?an? transparent (?:version|PNG|file)\b/i) : []) },
  { id: 'perplexity-foldgomb-megszunt', mi: "a Perplexity földgömb ikonját és Focus-választóját tanítja, pedig mindkettő megszűnt",
    uz: "The globe icon and the Focus selector are gone. Perplexity picks sources itself; for papers use More, then Academic, or say it in the prompt:",
    fn: (md, s) => (van(s, /globe icon and Web toggle are no longer/i) ? mind(md, /\bglobe icon\b|\bswitch Focus\b/i) : []) },
  { id: 'copilot-leiratkozas-kiemel', mi: "azt írja, hogy a Copilot kiemeli a leiratkozó linket, pedig a súgó ilyet nem ír",
    uz: "The help pages do not say that Copilot shows unsubscribe links. Name only what they list (archive, delete, move, flag, pin, rules):",
    fn: (md, s) => (van(s, /unsubscribe/i) ? [] : mind(md, /\bunsubscribe\b[^.]*\bCopilot (?:usually|often|sometimes)? ?(?:highlights|surfaces|shows)\b|\bCopilot (?:usually|often|sometimes)? ?(?:highlights|surfaces|shows)\b[^.]*\bunsubscribe\b/i)) },
  { id: 'gemini-osszekapcsolas-utvonal', mi: "a profilkép alá teszi a Gemini összekapcsolt alkalmazásait, pedig a Menü → Személyre szabás → Összekötők alatt vannak",
    uz: "In the Gemini app the path is Menu, Customize, Connectors, then Add. Correct the path:",
    fn: (md, s) => (van(s, /Customize\s*\.[^.]*[^.]*\.\s*At the top, (?:tap|click) Connectors/i) ? mind(md, /\bprofile picture(?: or initial)?\b[^.]*\bConnected Apps\b/i) : []) },
  { id: 'android-asszisztens-google-app', mi: "az Android „Digitális asszisztens alkalmazás” pontján a Geminit választatja, pedig ott a Google alkalmazást kell",
    uz: "In the Android setting Digital assistant app the reader must choose the Google app, not Gemini. Gemini is then chosen inside the Google app:",
    fn: (md, s) => (van(s, /Google app is set as your device's default assist app/i) ? mind(md, /\bDigital assistant app\*{0,2} and pick \*{0,2}Gemini\b|\bGemini is selected under \*{0,2}Digital assistant app\b/i) : []) },
  { id: 'csevegescim-mai-datum', mi: "azt írja, hogy az új csevegés címe a mai dátum",
    uz: "A new chat is not titled with the date. Remove this, and name the chat from the sidebar after the first message:",
    fn: md => mind(md, /\b(?:shows|instead of) today's date\b/i) },
  { id: 'm365-family-csak-elofizeto', mi: "a Family csomagot feltételnek írja, de nem szól arról, hogy a Copilot csak az előfizetőé",
    uz: "With Microsoft 365 Family, Copilot works only for the subscription owner, not for other family members. Say so:",
    fn: (md, s) => (van(s, /only available to the subscription holder/i) && !/\b(?:owner|holder|who pays|who bought)\b/i.test(md) ? mind(md, /\bPersonal, Family\b/i) : []) },
  // — ÚJ SZABÁLY IDE —
];

/** @returns {string[]} "SCOPE_WIDER: …" jelzések */
export function utmutatoJelzesek(md, sugo = '') {
  return UTMUTATO_SZABALYOK.flatMap(s => { const l = s.fn(md, sugo); return l.length ? [`SCOPE_WIDER: ${s.uz} ${l.slice(0, 3).map(x => `"${String(x).slice(0, 160)}"`).join(' | ')}`] : []; });
}

export default { UTMUTATO_SZABALYOK, utmutatoJelzesek, mondatok, van, mind };
