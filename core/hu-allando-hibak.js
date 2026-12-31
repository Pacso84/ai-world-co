// 🇭🇺 ÁLLANDÓ MAGYAR FORDÍTÁSI HIBÁK (2026-12-31, átnézés). A helyesírás-ellenőrző (core/hu-spellcheck.js) csak a NEM
// LÉTEZŐ szót fogja meg; a „jogosítványtábla” (license plate) szabályos összetételnek látszik, a rossz névelő pedig
// két jó szó. Ide csak olyan csere való, ami minden mondatban helyes. Ingyenes, a fordító mentés előtt futtatja.
const CSEREK = [
  [/jogosítványtábl/g, 'rendszámtábl'],
  [/Jogosítványtábl/g, 'Rendszámtábl'],
  // „A ElevenLabs”, „a AI” (6. adag, 5 élő lap): magánhangzóval kezdődő nevek előtt „az”
  [/(?<!\p{L})([Aa]) (?=(?:\*\*)?(?:ElevenLabs|ElevenCreative|OpenAI|Anthropic|Apple|Amazon|Adobe|Alexa|Android|Outlook|Excel|Instagram|Opus|AI)(?!\p{L}))/gu, '$1z '],
  [/[\u00AD\u200B\uFEFF]/g, ''],   // láthatatlan elválasztójel a szó közepén: a keresés nem találja meg a szót
  [/([Rr])eferencia[- ]kép/g, '$1eferenciakép'],
  [/([Bb])rief-fel/g, '$1rieffel'],
  [/(?<!\p{L})([Aa])z (tárgyak|képek|videók|fájlok|szövegek|lépések)(?!\p{L})/gu, '$1 $2'],
  // „mint a „itt…””: idézőjel után magánhangzó → „az”. Az u/ü kimarad: az angol „use” elé „a” kell.
  [/(?<!\p{L})([Aa]) „(?=[aáeéiíoóöő]\p{Ll})/gu, '$1z „']
];

/** @returns {{text: string, db: number}} */
export function huAllandoJavit(szoveg) {
  let db = 0, text = String(szoveg ?? '');
  for (const [re, uj] of CSEREK) text = text.replace(re, (...m) => { db++; return uj.replace(/\$(\d)/g, (_, n) => m[+n]); });
  return { text, db };
}
