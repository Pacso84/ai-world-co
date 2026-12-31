// ===================================================================
// HIBA → SZABÁLY NYILVÁNTARTÁS (2026-12-31, user: „ami hiba van, mindenre legyen szabály. Ezt jegyezzük fel valahol,
// vagy ez legyen automatikus.”)
//
// Cikket kézzel CSAK a core/kezi-javitas.js javít, és az minden tételnél kér legalább egy kódot innen. Itt csak olyan kód
// állhat, amelynek él az őre (`or`: fájl + a benne keresett név) és a tesztje (`teszt`: fájl + a benne keresett név):
// a core/hiba-szabalyok.test.js minden futásnál megnézi. ÚJ HIBATÍPUS: előbb őr + teszt, utána egy sor ide, végül a javítás.
// ===================================================================
const F = 'core/forras-allitas.js', FT = 'core/forras-allitas.test.js', T = 'core/translation-guard.js', TT = 'core/translation-guard.test.js', P = 'core/fordito-szoparok.js', PT = 'core/fordito-szoparok.test.js', H = 'core/forras-hamis-hiany.js', HT = 'core/forras-hamis-hiany.test.js';
export const HIBA_SZABALYOK = Object.freeze({
  SILENCE_OVERCLAIM: { mi: 'a cikk szerint „a cég nem írja”, pedig csak a bejegyzést olvastuk', or: [F, 'cegHallgat'], teszt: [FT, 'SILENCE_OVERCLAIM'] },
  SHARE_OF_REQUESTS: { mi: 'a kérések arányából az emberek aránya lett', or: [F, 'keresbolEmber'], teszt: [FT, 'SHARE_OF_REQUESTS'] },
  THIRD_PARTY_PLAN: { mi: 'más cég termékének csomagjáról külső blog alapján állít', or: [F, 'idegenCsomag'], teszt: [FT, 'THIRD_PARTY_PLAN'] },
  COUNT_TOO_NARROW: { mi: 'úgy hangzik, mintha csak ennyi lenne, pedig ezek az újak', or: [F, 'szukKinalat'], teszt: [FT, 'COUNT_TOO_NARROW'] },
  EXAMPLE_INCOMPLETE: { mi: 'a mintakérésből hiányzik, amit a későbbi lépés vár', or: [F, 'hianyosMinta'], teszt: [FT, 'EXAMPLE_INCOMPLETE'] },
  SCOPE_WIDER: { mi: 'többet állít, mint a forrás', or: [F, 'tulzas'], teszt: [FT, 'SCOPE_WIDER'] },
  CLAIM_BY_OTHER: { mi: 'olyan cégnek tulajdonít állítást, amely nem mondta, vagy letagadja a külső mérést', or: [F, 'masAllitasa'], teszt: [FT, 'CLAIM_BY_OTHER'] },
  ACCESS_TOO_WIDE: { mi: 'nem írja meg, hogy csak előfizetőknek jár', or: [F, 'keresoMindenkinek'], teszt: [FT, 'ACCESS_TOO_WIDE'] },
  PLANS_TOO_WIDE: { mi: '„fizetős csomagok” / „Education”, pedig nem mindegyik kapja meg', or: [F, 'fizetosMind'], teszt: [FT, 'fizetosMind'] },
  CONDITION_SOFTENED: { mi: 'a forrás szigorú feltétele fellazítva („nagyjából”)', or: [F, 'lazitott'], teszt: [FT, 'lazitott'] },
  HEARS_NOT_SOUNDS: { mi: 'jobb hallásból jobb hangzás lett', or: [F, 'hallasbolHang'], teszt: [FT, 'hallasbolHang'] },
  MAIN_EXAMPLE: { mi: 'egy példából „fő példa” lett', or: [F, 'foPelda'], teszt: [FT, 'foPelda'] },
  BUILT_FOR: { mi: '„rá épül”, pedig a forrás szerint „hozzá készült”', or: [F, 'raEpult'], teszt: [FT, 'raEpult'] },
  DEFAULT_ON: { mi: '„csak ha bekapcsolják”, pedig van, akinél alapból be van kapcsolva', or: [F, 'alapbolBe'], teszt: [FT, 'alapbolBe'] },
  TRAINING_EXCEPTION: { mi: 'az adatkezelési ígéret kivétele kimaradt', or: [F, 'tanitasKivetel'], teszt: [FT, 'tanitasKivetel'] },
  SCREEN_PLACE: { mi: 'a forrásban nem szereplő hely a képernyőn', or: [F, 'kitalaltHely'], teszt: [FT, 'kitalaltHely'] },
  CONTRADICTION: { mi: 'a cikk önmagának vagy a forrásnak ellentmond', or: ['core/ellentmondas.js', 'ellentmondasJavito'], teszt: ['core/ellentmondas.test.js', 'ellentmondasJavito'] },
  REGION_MISSING: { mi: 'kimaradt, hogy egy térségben (EU, EGT, UK) nem érhető el', or: [F, 'kimaradtTerseg'], teszt: [FT, 'kimaradtTerseg'] },
  PERMISSION_MISSING: { mi: 'kimaradt, hogy küldés vagy módosítás előtt engedélyt kér', or: [F, 'elmaradtJovahagyas'], teszt: [FT, 'elmaradtJovahagyas'] },
  ALREADY_LIVE: { mi: '„hamarosan jön”, pedig a forrás szerint már elérhető', or: [F, 'marElerheto'], teszt: [FT, 'marElerheto'] },
  TRAILING_RULE: { mi: 'a cikk végén bent maradt elválasztó vonal', or: ['core/markdown-normalize.js', 'Záró elválasztó'], teszt: ['core/forras-nyom.test.js', 'záró vonal'] },
  FEATURE_NAME: { mi: 'a felsorolt funkciók eredeti neve eltűnt a fordításból', or: [T, 'funkcioNevek'], teszt: [TT, 'funkcioNevek'] },
  INSIDERS_ONLY: { mi: 'még csak a tesztelők kapják, a cikk nem írja', or: [F, 'csakTesztelok'], teszt: [FT, 'csakTesztelok'] },
  PERIOD_WIDER: { mi: 'egy hét adatából egész időszak lett', or: [F, 'tagabbIdoszak'], teszt: [FT, 'tagabbIdoszak'] },
  LIMITS_MISSING: { mi: 'kimaradt, mi nincs benne a mérésben', or: [F, 'kimaradtKorlat'], teszt: [FT, 'kimaradtKorlat'] },
  UNRELATED_SOURCE: { mi: 'az összevonó oda nem illő hírt húzott a cikkhez', or: ['core/cluster-runner.js', 'osszeTartozik'], teszt: ['core/cluster-runner.test.js', 'osszeTartozik'] },
  EN_TYPO: { mi: 'ismert angol elírás', or: ['core/forras-nyom.js', 'a people('], teszt: ['core/forras-nyom.test.js', "a people's name"] },
  LICENSE_MISSING: { mi: 'az összefoglalóból kimaradt, hogy licenc kell hozzá', or: [F, 'licencKell'], teszt: [FT, 'licencKell'] },
  WRONG_RECOMMENDER: { mi: 'nem az a cég ajánlja, akit a cikk ír', or: [F, 'masAjanlja'], teszt: [FT, 'masAjanlja'] },
  INVENTED_REMARK: { mi: 'kitalált megjegyzés az olvasókról', or: [F, 'kitaltOlvasok'], teszt: [FT, 'kitaltOlvasok'] },
  SETTING_PLACE: { mi: 'a forrás nem mondja meg, hol a kapcsoló', or: [F, 'kitalaltBeallitas'], teszt: [FT, 'kitalaltBeallitas'] },
  SELF_TALK: { mi: 'a cikk önmagáról beszél („nem sorol fel árakat”)', or: [F, 'arMegjegyzes'], teszt: [FT, 'arMegjegyzes'] },
  MENU_PATH: { mi: 'a menüút eredeti nevei eltűntek a fordításból', or: [T, 'menuUtak'], teszt: [TT, 'menuUtak'] },
  STANDARD_NAME: { mi: 'a szabvány vagy szolgáltatás eredeti neve eltűnt a fordításból', or: [T, 'SZABVANYNEVEK'], teszt: [TT, 'Content Credentials'] },
  WISH_AS_CONDITION: { mi: 'kívánságból feltétel lett', or: [F, 'kivansagbolFeltetel'], teszt: [FT, 'kivansagbolFeltetel'] },
  INVENTED_SEARCH: { mi: 'kereshetőséget ígér, a forrás nem', or: [F, 'kitalaltKereses'], teszt: [FT, 'kitalaltKereses'] },
  INVENTED_SETTING: { mi: 'nem létező beállítást ajánl', or: [F, 'adottBeallitas'], teszt: [FT, 'adottBeallitas'] },
  PROMISED_RESULT: { mi: 'nem mért eredményt ígér', or: [F, 'igertEredmeny'], teszt: [FT, 'igertEredmeny'] },
  NO_SUPERVISION: { mi: 'azt ígéri, hogy nem kell felügyelet', or: [F, 'felugyeletNelkul'], teszt: [FT, 'felugyeletNelkul'] },
  ANY_LANGUAGE: { mi: 'bármilyen nyelvet ígér a véges lista helyett', or: [F, 'barmelyNyelv'], teszt: [FT, 'barmelyNyelv'] },
  DEFAULT_ON_MISSING: { mi: 'kimaradt, hogy alapból be van kapcsolva', or: [F, 'alapbolBeKimaradt'], teszt: [FT, 'alapbolBeKimaradt'] },
  CONSUMER_PLAN_MISSING: { mi: 'kimaradt, melyik magánfiókos csomag kapja', or: [F, 'maganfiokKimarad'], teszt: [FT, 'maganfiokKimarad'] },
  STANDARD_LENGTH: { mi: 'a normál hosszúból rövidebb lett', or: [F, 'rovidebbJegyzet'], teszt: [FT, 'rovidebbJegyzet'] },
  INVENTED_ADVICE: { mi: 'a forrás nevében kitalált tanács', or: [F, 'kitalaltTanacs'], teszt: [FT, 'kitalaltTanacs'] },
  GUIDE_AS_ANNOUNCEMENT: { mi: 'útmutatót bejelentésnek nevez', or: [F, 'utmutatoBejelentes'], teszt: [FT, 'utmutatoBejelentes'] },
  UNEXPLAINED_IN_WRAPUP: { mi: 'a záró részben bukkan fel egy ismeretlen termék', or: [F, 'zaroUjdonsag'], teszt: [FT, 'zaroUjdonsag'] },
  US_DATA_ONLY: { mi: 'kimaradt, hogy az adat csak amerikai', or: [F, 'csakAmerikaiAdat'], teszt: [FT, 'csakAmerikaiAdat'] },
  API_ONLY: { mi: 'kimaradt, hogy csak az API-ban van', or: [F, 'csakApiban'], teszt: [FT, 'csakApiban'] },
  BADGE_TOO_EARLY: { mi: 'a jelzést a megbeszélés előtt keresteti', or: [F, 'korabbiJelveny'], teszt: [FT, 'korabbiJelveny'] },
  WHO_RECORDS: { mi: 'ki rögzít, holott a forrás csak azt mondja, mit', or: [F, 'kiRogziti'], teszt: [FT, 'kiRogziti'] },
  ALL_ACCOUNTS_MISSING: { mi: 'kimaradt, hogy minden fiók megkapja', or: [F, 'mindenkinekKimarad'], teszt: [FT, 'mindenkinekKimarad'] },
  OPT_OUT_MISSING: { mi: 'kimaradt, hogy ki lehet kapcsolni', or: [F, 'kikapcsolhatoKimarad'], teszt: [FT, 'kikapcsolhatoKimarad'] },
  INVENTED_REPORT: { mi: 'kitalált heti vagy havi összesítő', or: [F, 'kitaltOsszesito'], teszt: [FT, 'kitaltOsszesito'] },
  ATTACK_NEW: { mi: 'újnak mondja a támadást, a forrás nem', or: [F, 'ujTamadas'], teszt: [FT, 'ujTamadas'] },
  INVENTED_LOAD: { mi: 'kitalált ok a várakozásra', or: [F, 'kitaltTerheles'], teszt: [FT, 'kitaltTerheles'] },
  NO_SETUP_PROMISE: { mi: 'kitalált ígéret: nem kell beállítani', or: [F, 'beallitasNelkul'], teszt: [FT, 'beallitasNelkul'] },
  SOMEDAY: { mi: 'majd egyszernek mondja, ami már elérhető', or: [F, 'majdEgyszer'], teszt: [FT, 'majdEgyszer'] },
  INVENTED_COMPARISON: { mi: 'saját hasonlat a cég nevében', or: [F, 'kitaltHasonlat'], teszt: [FT, 'kitaltHasonlat'] },
  GENERATIVE_DROPPED: { mi: 'kimaradt, hogy csak a generatív MI tanítását zárja ki', or: [F, 'generativKimarad'], teszt: [FT, 'generativKimarad'] },
  DUPLICATE_LABEL: { mi: 'kétszer szereplő pont, bent felejtett jegyzet', or: [F, 'kettosCimke'], teszt: [FT, 'kettosCimke'] },
  PLAN_NOT_NAMED: { mi: 'nem írja meg, kinek (melyik csomagnak) jár', or: ['core/csomag-hiany.js', 'csomagHianyJelzes'], teszt: ['core/csomag-hiany.test.js', 'csomagHianyJelzes'] },
  SEO_FACT: { mi: 'a keresőleírás elavult vagy a cikkben nem szereplő tényt mond', or: ['core/seo-teny.js', 'seoTenyHibak'], teszt: ['core/seo-teny.test.js', 'SEO_LEJART'] },
  HU_FIXED: { mi: 'állandó magyar íráshiba, láthatatlan jel', or: ['core/hu-allando-hibak.js', 'huAllandoJavit'], teszt: ['core/hu-allando-hibak.test.js', 'referencia-kép'] },
  WORD_PAIR: { mi: 'ismert félrefordítás', or: [P, 'SZOPAROK'], teszt: [PT, 'rosszSzopar'] },
  DOUBLE_POSTPOSITION: { mi: 'kétszer álló magyar névutó („kérésen keresztülük”)', or: [P, 'kettosNevuto'], teszt: [PT, 'kettosNevuto'] },
  HELP_TITLE: { mi: 'a súgócikk eredeti címe eltűnt a fordításból', or: [P, 'eltuntSugocim'], teszt: [PT, 'eltuntSugocim'] },
  NAME_IN_TITLE: { mi: 'a terméknév köznévként lefordítva', or: [T, 'cimbolEltuntNev'], teszt: [TT, 'cimbolEltuntNev'] },
  UI_LABEL: { mi: 'eltűnt a gomb eredeti neve', or: [T, 'elveszettGombok'], teszt: [TT, 'elveszettGombok'] },
  WRONG_FOLD: { mi: '„háromszorosára csökkent”', or: [T, 'forditottArany'], teszt: [TT, 'forditottArany'] },
  FOR_EVERYONE: { mi: '„generally available” → „mindenki számára”', or: [T, 'mindenkinekTulzas'], teszt: [TT, 'mindenkinekTulzas'] },
  ENGLISH_POSSESSIVE: { mi: 'angol birtokos rag a fordításban', or: [T, 'angolBirtokos'], teszt: [TT, 'angolBirtokos'] },
  KNOWN_FALSE_CLAIM: { mi: 'ismert, cáfolt állítás', or: ['core/ismert-tevedesek.js', 'claude-code-csak-terminal'], teszt: ['core/ismert-tevedesek.test.js', 'Claude Code'] },
  FALSE_UNKNOWN: { mi: 'hamis „nem közölték”', or: [H, 'hamisHiany'], teszt: [HT, 'hamisHiany'] },
  WRONG_ANNOUNCER: { mi: 'rossz cég a bejelentő helyén', or: [H, 'rosszBejelento'], teszt: [HT, 'rosszBejelento'] }
});

/** Mi a baj egy javítási tétel hibakódjaival? Üres lista = rendben. */
export function hianyzoSzabaly(tetel) {
  const k = Array.isArray(tetel?.hibak) ? tetel.hibak : [];
  if (!k.length) return [`${tetel?.slug}: nincs megadva, melyik szabály véd a hiba ellen (hibak: ['KÓD'])`];
  return k.filter(x => !Object.hasOwn(HIBA_SZABALYOK, x)).map(x => `${tetel.slug}: a(z) ${x} hibatípushoz még nincs szabály — előbb őr + teszt, utána javítás`);
}
