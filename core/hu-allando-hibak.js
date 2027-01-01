// 🇭🇺 ÁLLANDÓ MAGYAR FORDÍTÁSI HIBÁK (2026-12-31, átnézés). A helyesírás-ellenőrző (core/hu-spellcheck.js) csak a NEM
// LÉTEZŐ szót fogja meg; a „jogosítványtábla” (license plate) szabályos összetételnek látszik, a rossz névelő pedig
// két jó szó. Ide csak olyan csere való, ami minden mondatban helyes. Ingyenes, a fordító mentés előtt futtatja.
const CSEREK = [
  [/jogosítványtábl/g, 'rendszámtábl'],
  [/Jogosítványtábl/g, 'Rendszámtábl'],
  // „A ElevenLabs”, „a AI” (6. adag, 5 élő lap): magánhangzóval kezdődő nevek előtt „az”
  [/(?<!\p{L})([Aa]) (?=(?:\*\*)?(?:ElevenLabs|ElevenCreative|OpenAI|Anthropic|Apple|Amazon|Adobe|Alexa|Android|Outlook|Excel|Instagram|Opus|AI)(?!\p{L}))/gu, '$1z '],
  // „Adj az uploaded fájlnak” (7. adag): lefordítatlanul maradt angol igenév magyar névelő és magyar szó között
  [/(?<!\p{L})([Aa])z uploaded (?=\p{Ll})/gu, '$1 feltöltött '],
  [/(?<!\p{L})([Aa]|[Ee]gy) (?:downloaded) (?=\p{Ll})/gu, '$1 letöltött '],
  [/(?<!\p{L})([Aa]|[Ee]gy) (?:generated) (?=\p{Ll})/gu, '$1 generált '],
  [/(?<!\p{L})([Aa]|[Ee]gy) (?:selected) (?=\p{Ll})/gu, '$1 kiválasztott '],
  [/[\u00AD\u200B\uFEFF]/g, ''],   // láthatatlan elválasztójel a szó közepén: a keresés nem találja meg a szót
  [/([Rr])eferencia[- ]kép/g, '$1eferenciakép'],
  [/([Bb])rief-fel/g, '$1rieffel'],
  [/(?<!\p{L})([Aa])z (tárgyak|képek|videók|fájlok|szövegek|lépések)(?!\p{L})/gu, '$1 $2'],
  // „A útmutató”, „a **Eszközök**”, „a „ugyanazon” (18. adag, 25 élő lap): magánhangzó előtt „az”. Kimarad, amit [j] / [v]
  // hanggal ejtünk (Use, Usage, OneDrive), az „A és B” felsorolás és az „az A opció” betűjel.
  [/(?<!\p{L}|-|(?<!\p{L})[Aa]z (?:\*\*)?)([Aa]) (?=(?:\*\*|„|\*\*„|„\*\*)?(?!(?:[Éé]s|[Ii]s|[Aa]z?|[Ee]z|[Őő]k?)(?!\p{L})|[Oo]n(?:e|ce)|[Uu]s[ae]|[Uu]ni|[Uu]til|[Uu]\p{Lu})[aáeéiíoóöőuúüűAÁEÉIÍOÓÖŐUÚÜŰ]\p{L})/gu, '$1z '],
  // „Válaszd az „Megnyitás új lapon””, „Az „Magyarázd el”” (19. adag, 5 élő lap): mássalhangzó előtt „a”. A „legyen az „X”” mutató
  // névmás; az X/Y és a betűzött rövidítés (MI, SQL) kimarad.
  [/(?<!\p{L}|legyen )([Aa])z ((?:\*\*)?„(?:\*\*)?|\*\*)(?=[BCDFGHJKLMNPQRSTVWZ][aáeéiíoóöőuúüűhlr]\p{Ll})/gu, '$1 $2'],
  // „videóban szereplőetlen rossz dátum” (20. adag): összeragadt „szereplő egyetlen”
  [/(?<=\p{L}{3}[őó])etlen(?!\p{L})/gu, ' egyetlen'],
  // „egy rövid videó lépésről lépésre végigvezetheted őket” (21. adag): az alany a videó, nem az olvasó
  [/((?:videó|útmutató|asszisztens) (?:lépésről lépésre )?)végigvezetheted (őket|az ügyfeleket)/giu, '$1végigvezetheti $2'],
  // „amelyet felis mersz” (41. adag): kettévágott szó, a helyesírás-ellenőrző két létező szónak látja
  [/(?<!\p{L})([Ff])elis mer(?=\p{L})/gu, '$1elismer'],
  // 42. adag: egybeírandó összetételek és a rossz névelő
  [/(?<!\p{L})([Pp])róba keresés/gu, '$1róbakeresés'],
  [/(?<!\p{L})([Hh])áttér-információ/gu, '$1áttérinformáció'],
  [/(?<!\p{L})([Ee])nergia-megtakarítás/gu, '$1nergiamegtakarítás'],
  [/(?<!\p{L})([Aa])z legördülő/gu, '$1 legördülő'],
  // „rövid, udvarias e-mailé a …” (57. adag): -vá/-vé rag „e-mail” után „e-maillé”; birtokjelként („az e-mailé”) marad
  [/(?<=(?:udvarias|rendezett|rövid|kész|hivatalos|barátságos) )([Ee])-mailé(?!\p{L})/gu, '$1-maillé'],
  // 64. adag: „Küld el.” felszólításként (a „valaki küld el valamit” marad); „78 000 dollár-t”; „mesterséges intelligens asszisztens”
  [/(?<=(?:^|[.!?”"*:] |, (?:és |majd )?|(?<!\p{L})és ))([Kk])üld el(?=[.!,])/gmu, '$1üldd el'],
  [/(?<=\d )dollár-(t|ban|ból|nál)(?!\p{L})/gu, 'dollár$1'],
  [/(?<=\d )dollár-r[őó]l(?!\p{L})/gu, 'dollárról'],
  [/(?<=\d )dollár-r[ea](?!\p{L})/gu, 'dollárra'],
  [/(?<!\p{L})[Mm]esterséges intelligens asszisztens/gu, 'MI-asszisztens'],
  // „mint a „itt…””: idézőjel után magánhangzó → „az”. Az u/ü kimarad: az angol „use” elé „a” kell.
  [/(?<!\p{L})([Aa]) „(?=[aáeéiíoóöő]\p{Ll})/gu, '$1z „']
];

/** @returns {{text: string, db: number}} */
export function huAllandoJavit(szoveg) {
  let db = 0, text = String(szoveg ?? '');
  for (const [re, uj] of CSEREK) text = text.replace(re, (...m) => { db++; return uj.replace(/\$(\d)/g, (_, n) => m[+n]); });
  return { text, db };
}
