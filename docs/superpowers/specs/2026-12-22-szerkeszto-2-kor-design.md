# Kreátor-szerkesztő, 2. kör: kézi vágó + átrendezés, zene, képjavítás (2026-12-22)

> Előzmény: `docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md` (1. rész: keret, csendvágás, felirat,
> zajszűrés, hangszín; teljes ablakos nézet 12-21). A 2026-12-17-i terv 3. pontjának összes megkötése itt is érvényes.
> ✅ JÓVÁHAGYVA 12-22 (user: „amúgy mehet!” — az 5. és 6. döntést felülírta: duplázás VAN, zene-ismétlés felajánlva).
> Állapot 12-22: az 1. rész + teljes nézet kész, pusholva, `SZERKESZTO_BE = false` (`core/szerkeszto-oldal.js:44`).

## 1. Miért (a user szavaival)

- 12-21 este, vágó: „legyen egy vágó rész is ahol össze tudja vágni a videóját! pl amik nem kellenek kivehesse belőle!
  esetleg át is teheti ha gondolja! pl ha a végén van olyan amit az elejére szeretne rakni vagy az elejét a végére és
  ezek kombinációi!” — 12-22: „darabolás és a darabokat saját izlése szerint össze tudja illeszteni esetleg törölni” ·
  „a sorrendbe rakás úgy nézzen ki, hogy egy hosszú egyenes és ezt lehessen feldarabolni és egérrel helyezgetni, ez
  felhasználóbarátabb megoldás!”
- 12-21 este, zene: saját zene a videó alá; ha a zene hosszabb (3 perc vs 30 mp videó), ő választja ki a részt —
  „elindítja a zenét ott ahol akarja és azt a részt tudja berakni”; a videó saját hangja és a zene hangereje külön.
  12-22: „ha csak a zenét szeretné, hogy szóljon, akkor csak az szóljon!” · „lehessen állítani a hangot a zenének és
  a videónak külön! így eldöntheti, melyik hogyan szóljon!” · a zenének is saját hangszín (user „B”).
- 12-21 este, kép: „még lehessen javítani a videón, ha esetleg nem sikerült valamiért túl jól! élesíthessen rajta,
  világosabbá tehesse vagy sötétebbé!”
- 12-21: „a zene is legyen kész! egybe töltsük fel!” → **az élesítés EGYBEN**: teljes nézet + vágó + zene + kép.

A cél ugyanaz, mint az 1. résznél: egy kezdő a saját videóját egy helyen, a böngészőben, magyarázat nélkül rendbe
tudja tenni, és letölti.

## 2. Célok, nem-célok, anti-célok

**Célok**
1. A videó egy hosszú csíkként látszik; feldarabolható; a darabok egérrel (telefonon ujjal) tetszőleges sorrendbe
   húzhatók; darab törölhető.
2. Saját zene a videó alá, a dal tetszőleges, videóhossznyi részével; külön hangerő a videónak és a zenének;
   „csak a zene” mód; a zenének saját hangszín.
3. Képjavítás: fényerő, élesség, kontraszt, színek; automatikus javítás gomb.
4. Ami az előnézetben látszik/hallatszik, az van a letöltött MP4-ben (mint eddig).
5. Minden lépés visszavonható (↶ ↷), mint az 1. részben.

**Nem-célok (ebben a körben)**
- Több sáv, átmenetek (áttűnés), szöveg-/képrétegek, gyorsítás/lassítás, több zene egymás után.
- Zene-könyvtár (beépített dalok) — csak a látogató saját fájlja.
- Akadásmentes előnézet a darabhatárokon (lásd 4. pont, 2. út — később ráépíthető).
- Fotó mód / videó-háttér (a 12-17-i terv 2–3. része, külön).

**Anti-célok (akkor is kudarc, ha technikailag működik)**
- Kezdőnek áttekinthetetlen (profi vágóprogram-érzés, sok kis gomb).
- A letöltött videó eltér az előnézettől (csúszó felirat, máshol induló zene, más szín).
- Feltöltés bárhova: a videó és a zene a gépen marad.
- Torzító, recsegő hang a keveréstől.
- A régi lap (kapcsoló KI) bármilyen változása.

## 3. Megkötések

A 12-17-i terv 3. pontja mind (COOP/COEP tilos, 1 hirdetés a munkaterületen kívül, 1 H1, nem angol lapon nincs
angol mondat, árak/összehasonlítás tilos, licenc csak MIT/Apache/MPL/BSD, helyben build/deploy soha, kill-switch a
`core/`-ban teszttel, „ne gagyi” + Chrome-előnézet asztal + 390 px). Továbbá:
- `MAX_HOSSZ_S = 180` (core/videovago-mag.js) marad a videóra. A zenefájlra külön korlát (lásd 6.6).
- Minden szöveg 3 nyelven (en/hu/es), a meglévő szövegmodulban.
- Érintési cél ≥ 44 px; nem-szöveges elem kontrasztja ≥ 3:1, szöveg ≥ 4,5:1 (világos és sötét módban is mérve,
  mint az 1. részben a `kontraszt()` teszttel).
- Kapcsolók: az új rész is a `SZERKESZTO_BE` alatt él (nincs külön kapcsoló — egyben élesedik). Ha az építő egy
  részt külön kikapcsolhatóvá akar tenni (pl. hiba esetére), az belső konstans lehet, a user felé egy kapcsoló van.

## 4. Megközelítések

| | Leírás | Mellette | Ellene |
|---|---|---|---|
| **1. ✅ (Claude; a user a hogyant rábízta)** | Közös idővonal: a rendezett **darab-lista** váltja a megtartott-szakasz listát (`st.megt`); előnézet a meglévő egy rejtett `<video>`-val, ugrásokkal; zene Web Audio-val élőben + `OfflineAudioContext` a letöltésben; képjavítás WebGL-árnyalóval, ugyanaz a kód előnézetben és letöltésben | egy igazságforrás → felirat/zene/kép nem csúszhat el; a meglévő kódra épül; WebGL telefonon is gyors, az élesítés (konvolúció) is megoldható | a darabhatáron az előnézetben pillanatnyi akadás (ma is van a csendvágásnál); a `megt`-re épülő függvények átírása |
| 2. | Mint az 1., de az előnézet két videóelemet váltogat az akadásmentes ugráshoz | sima előnézet | ~25%-kal több munka; a hangszín (`createMediaElementSource`) elemenként egyszer köthető → iPhone-on kockázatos |
| 3. | Átrendezés után a darabok előre lerenderelése egy köztes fájlba | egyszerű előnézet | minden húzás után perces várakozás → kezdőnek használhatatlan |

Kép-feldolgozásra mérlegelve: `CanvasRenderingContext2D.filter` (fényerő/kontraszt/telítettség) — egyszerű, de
élesítést nem tud, és a Safari-támogatása bizonytalan → elvetve; kézi `getImageData`-pixelmunka — telefonon 720p-n
élesítéssel lassú → elvetve.

## 5. A felület

### 5.1 Vágó (az idősáv „Videó” sora alakul át — nem új eszköz)

```
 ┌──────────────┐┌──────────────────┐┌──────────┐
 │ ▣▣▣ 1        ││ ▣▣▣▣▣ 2          ││ ▣▣▣ 3    │   ← egy hosszú csík, darabonként képkockák
 └──────────────┘└──────────────────┘└──────────┘
           ▲ lejátszófej          [✂ Vágás itt]  [⧉ Duplázás]  [🗑 Törlés]   (↶ ↷ a felső sávban, mint eddig)
```
- **Indulás:** a betöltött videó EGY darab (az egész). A csík a darabokat a KÉSZ SORRENDJÜKBEN mutatja, egymás mellett.
- **Tengely (user 12-22: „A”):** a darab szélessége a csendekkel EGYÜTT számolt hossz (a darab eredeti tartománya); a
  kivágott csendek a darabon belül csíkozva látszanak és koppintásra visszatehetők (mint ma). A vonalzó ezt a tengelyt
  mutatja; a kész hossz szövegként: „Kész hossz: 0:31 (a kivágott csendekkel együtt 0:42)”. A lejátszófej lejátszáskor
  átugorja a csíkozott részeket (mint ma). A Hang és a Felirat sor UGYANEZT a tengelyt használja (egymás alatt
  egyeznek).
- **✂ Vágás itt:** a lejátszófej helyén kettévágja azt a darabot, amelyikben a fej áll. Darab szélén / túl közel a
  szélhez (< `MIN_MEGTART_S`) a gomb letiltva.
- **Kijelölés:** kattintás/koppintás egy darabra → kijelölt (keret + akcentus); `🗑 Törlés` csak kijelölt darabnál
  aktív. Utolsó darab nem törölhető (a videó nem lehet üres).
- **Áthelyezés egérrel:** a darab húzható; húzás közben függőleges beszúrásjelző vonal mutatja az új helyét, a többi
  darab arrébb csúszik (animáció ≤ 150 ms; `prefers-reduced-motion` esetén nincs animáció). Elengedésre a sorrend
  frissül → egy történet-lépés.
- **⧉ Duplázás (user 12-22: „lehessen duplázni, ha akarja”):** a kijelölt darab másolata közvetlenül mögé kerül,
  onnan húzható bárhova; a másolat a darab csendjeit és azok visszatett állapotát is viszi, utána a két példány
  csendjei FÜGGETLENEK. A felirat-szavak mindkét példányban megjelennek; egy szó szövegének javítása (ugyanaz a
  forrás-szó) mindkét példányban érvényes — Claude döntése (a javítás a forrás-szóhoz tartozik).
- **Telefonon (user 12-22: „telefonnál ujjal lehessen rendezni a részeket, pc-n meg egérrel!”):** a fő mód az UJJAL
  húzás, rövid (~300 ms) nyomva tartás után (addig a csík görget; a szélen húzás közben magától görget); ezen felül a kijelölt darab mellett **◀ ▶** gombok
  (eggyel előre/hátra). A csík vízszintesen görgethető, ha nem fér ki.
- **Billentyűzet:** a darabok fókuszálhatók (Tab), Enter = kijelölés, Alt+← / Alt+→ = mozgatás, Delete = törlés;
  `aria-label` a darab sorszámával és hosszával (3 nyelven).
- **Képkockák a darabokon:** darabonként néhány bélyegkép a forrásvideóból (a darab szélessége szerint 1–N),
  háttérben generálva; amíg nincs kész, sima szín.
- **Csendvágás:** a darabokon belül fut tovább — a darabon belül a kivágott csendek csíkozva látszanak, és (mint ma)
  koppintásra visszatehetők. Áthelyezéskor a darab a saját csendjeivel együtt mozog. Ha egy vágás egy csenden belül
  történik, a csend két független csenddé válik (darabonként külön visszatehető) — Claude döntése (builder check).
- **Felirat sor és hangsáv** az idősávon a darabok kész sorrendjében, a fenti tengelyen.

### 5.2 Zene (új, 5. eszköz: „🎵 Zene”)

Panel első sora a meglévő minta szerint: **Ki · Be** (a „Be” csak akkor választható, ha van fájl; fájl nélkül a
panel egy „🎵 Zene kiválasztása” gombot mutat).
```
 dal.mp3  (3:12)                                   [Csere] [Eltávolítás]
 ┌──────────────────────────────────────────────────┐
 │ ▁▃▅▇▅▃▁▂▄▆█▆▄▂▁▃▅[███████████]▅▃▁▂▄▆▇▅▃▂▁▃▅▇▅▃▁ │   ← az egész dal hullámformája
 └──────────────────────────────────────────────────┘
 [▶ Meghallgatom]  [📍 Innen kezdődjön]
 🗣 Videó hangja   ━━━━━━━━━━━●────  80%     🔇 Csak a zene [KI]
 🎵 Zene hangereje ━━━━━━●──────────  40%
 Zene hangszíne:   Ki · Halkabb mély · Élénkebb · Saját
 ⓘ Csak olyan zenét használj, amihez jogod van.
```
- **Ablak:** a dal hangsávján egy kiemelt, húzható ablak; hossza = a kész videó hossza (darabok + csendvágás után),
  és magától igazodik, ha a videó hossza változik.
- **📍 Innen kezdődjön:** a dal meghallgatása közben megnyomva az ablak az aktuális ponttól indul.
- **Elhalkítás:** a zene 1 mp alatt felerősödik és a végén 1 mp alatt elhalkul. Ha a zene a videónál rövidebb (vagy
  az ablak a dal végébe lóg), a dal végén elhalkul, a videó a saját hangjával megy tovább — HACSAK be nincs kapcsolva:
- **🔁 Ismétlés (user 12-22: „az ismétlés lehetőségét fel kell ajánlani”):** kapcsoló a panelen, csak akkor látszik,
  ha a zene (a választott kezdőponttól a dal végéig) rövidebb a kész videónál; alapból KI. Bekapcsolva a zene a dal
  végén ~1 mp-es áttűnéssel a VÁLASZTOTT KEZDŐPONTTÓL újraindul, ameddig a videó tart (Claude döntése: a választott
  részt ismétli, nem a dal elejét; a user felülírhatja). Az idősáv 🎵 sávja az ismétlés határait jelzi.
- **Két hangerő** 0–100%, élőben állítható; **🔇 Csak a zene** = a videó hangja néma (a csúszka értéke megmarad,
  visszakapcsolva visszatér). Ha a videónak nincs hangsávja: a „Videó hangja” csúszka és a Csak a zene nem látszik.
- **Csak a zene alatt** a Zajszűrés és a Hangszín eszköz halvány (nincs mire hatnia), a Felirat marad.
- **Zene hangszíne:** ugyanaz a felépítés, mint a videó Hangszíne (Ki · két kész beállítás · Saját 5 csúszkával,
  ±12 dB). A kész beállítások neve és dB-értéke az építőé (lásd 13.), cél: „a zene ne nyomja el a beszédet” és
  „élénkebb zene”.
- **Korlátozó:** a keverés végén korlátozó (DynamicsCompressor, limiter-beállítással), hogy a két hang együtt se
  vágódjon le / ne recsegjen.
- **Idősáv:** a vágó csíkja alatt egy vékony 🎵 sáv jelzi, hol szól a zene (elhalkulás a szélein).
- **Jogi sor** a panelen 3 nyelven: „Csak olyan zenét használj, amihez jogod van.”

### 5.3 Kép (új, 6. eszköz: „🌗 Kép”)

Panel első sora: **Ki · Automatikus · Saját** (a meglévő minta: az ikon csak a panelt nyitja).
```
 [✨ Automatikus javítás]                 [◫ Eredeti] (nyomva tartva)
 ☀ Fényerő    sötétebb ━━━━━━●━━━━━━ világosabb
 🔍 Élesség              ●━━━━━━━━━━━━━  0
 ◐ Kontraszt   kevesebb ━━━━━━●━━━━━━ több
 🎨 Színek     szürkébb ━━━━━━●━━━━━━ élénkebb
 [↺ Alaphelyzet]
```
- Fényerő, kontraszt, színek: −100…+100 (0 = változatlan); élesség: 0…100.
- **✨ Automatikus javítás:** a videó néhány kockájából (eleje/közepe/vége) fényességi és kontraszt-statisztikát
  számol, és ebből állítja a csúszkákat (élességet csak enyhén); utána kézzel finomítható. Pontos algoritmus: építő
  (cél: sötét videó világosodjon, fakó élénküljön, a jó videón alig változzon).
- **◫ Eredeti** (a meglévő előtte/utána gomb): az eredeti képet és hangot mutatja, amíg nyomva van.
- A beállítás az egész videóra vonatkozik (darabonként külön NEM).

### 5.4 Telefon
- 6 eszközikon az alsó sávban görgetés nélkül 360 px-en is (≥ 44 px célok). Ha nem fér: az építő a címkéket
  rövidíti / ikon alá kisebb betűvel; az előnézetben a user dönt.
- A vágó csíkja a telefonos „egy sáv” helyén (1. rész 5.1) — a darabok + ◀ ▶ + ✂ + 🗑 elférnek.

## 6. Felépítés (kód)

### 6.1 Az idővonal-modell (a lényeg)
- Ma: `st.megt` = a megtartott szakaszok az eredeti időben, **időrendben**; erre épül `atszamol`, `forrasIdo`,
  `szavakAt` (core/videovago-mag.js), a `renderel` (kodolo.js), az előnézet ugrásai (elonezet.js, vago.js:466) és a
  `javitottakPotlasa` (core/szerkeszto-mag.js).
- Új: `darabok` = rendezett lista, elemenként `{ id, start, end }` (eredeti idő). A darabon belüli csendek a meglévő
  csendlistából és visszavont-halmazból számolódnak, a darab tartományára vágva. A **lejátszási lista** (új tiszta
  függvény a `core/` mag-modulban) = a darabok sorrendjében a darabon belüli megtartott szakaszok összefűzve →
  `[{ start, end }]`, amely **NEM feltétlenül időrendi**.
- A darab-állapot darabonként tartja a csendek visszatett állapotát (a duplázás miatt a globális `st.visszavont`
  index nem elég).
- Az időrendet feltételező függvényeket általánosítani kell a nem időrendi listára (`atszamol`, `forrasIdo`,
  `szavakAt`, `javitottakPotlasa`, a hang-összefűzés, a renderelés), úgy, hogy **időrendi listára az eredmény
  bájtra azonos maradjon a mostanival** (a meglévő tesztek változatlanul zöldek). Ugyanaz a forrásszakasz nem
  szerepelhet kétszer is (⧉ Duplázás) → a forrásidő → kész idő megfeleltetés NEM egyértelmű: a kész időből
  forrásidőbe (`forrasIdo`) mindig egyértelmű; a fordított irányt (`atszamol`) a lejátszás NEM használhatja a
  `video.currentTime`-ból — az előnézet a lejátszási lista aktuális elemének indexét követi.
- A felirat-szavak a kész idővonalra a lejátszási lista szerint kerülnek; egy darabhatáron átlógó szó a vágásnál
  annak a darabnak jut, amelyikben a közepe van (építő pontosíthatja).
- A `darabok` a szerkesztő beállítás-állapotában (`st.beall`) él, így a meglévő történet (↶ ↷, `TORTENET_MAX`)
  automatikusan kezeli; új fájlnál `[{ teljes hossz }]`. A `renderKulcs()` tartalmazza.

### 6.2 Előnézet
- A meglévő egy rejtett `<video>` marad; a lejátszási lista szerint ugrik (visszafelé is). Darabhatáron a
  `currentTime` állítása után a következő kocka megjelenéséig az utolsó kocka marad a vásznon (nem villan fekete).
- A képjavítás a vászonra rajzolás lépésében fut (6.4).

### 6.3 Zene
- Fájl: `<input type="file" accept="audio/*">` (+ húzás a panelre). Dekódolás `decodeAudioData`-val (vagy a meglévő
  Mediabunny `AudioBufferSink`-kel, ha az megbízhatóbb a formátumokra — építő mér). A dekódolt PCM a memóriában, NEM
  a történetben; a történetben csak a beállítások (`zene: { be, kezdS, hangero, videoHangero, csakZene, eq }`) és
  egy fájl-azonosító.
- Élő keverés: a videó hangja a meglévő láncon (zajszűrt hang / EQ, eq.js), a zene `AudioBufferSourceNode` → saját
  EQ-lánc → gain → közös korlátozó → kimenet. A zene a videó KÉSZ idejéhez szinkronizálva indul/áll/ugrik (play,
  pause, lejátszófej-húzás, darabhatár-ugrás); csúszás > ~80 ms esetén újraindítás a helyes pontról.
- Letöltés (kodolo.js): a kész hangsáv `OfflineAudioContext`-ben: videóhang (meglévő út: tisztított / EQ) × hangerő
  (vagy némítva) + zene-ablak × hangerő × elhalkítás, zene-EQ, korlátozó → `AudioBufferSource`. Ha a videónak nincs
  hangsávja, de van zene: a kimenet a zenéből kap hangsávot (ma `aSav` nélkül nincs hangsáv — ezt az ágat bővíteni).
- Hibánál (pl. dekódolhatatlan fájl) egy mondat a panelen, a videó zene nélkül marad; az export soha nem bukik a
  zene miatt (mint az EQ-hibánál: `extra.eqHiba` minta).

### 6.4 Kép
- Egy WebGL-árnyaló (fényerő, kontraszt, telítettség, élesítés = unsharp mask 3×3 szomszédsággal) egy közös
  modulban; az előnézet és a `renderel` UGYANAZT a modult hívja (előnézetben a látható vászonra, letöltésnél egy
  `OffscreenCanvas`/rejtett vászonra, majd onnan a kódolóba).
- Ha a WebGL nem érhető el: a Kép eszköz halvány, egy mondattal („Ezen a böngészőn a képjavítás nem érhető el”);
  a többi eszköz működik.
- Csupa 0 beállításnál az árnyaló ki van hagyva (a kép bájtra azonos a mostanival).

### 6.5 Fájlok (javaslat, az építő módosíthatja)
- `core/szerkeszto-mag.js` (vagy új `core/szerkeszto-idovonal.js`): darab-műveletek (vágás, törlés, áthelyezés),
  lejátszási lista, általánosított idő-átszámítások, zene-ablak (hossz, kezdés, határok), automatikus képjavítás
  statisztikából — mind tiszta, Node-ban tesztelve.
- `website/assets/free/vago/`: `vago-csik.js` (a darabos csík, húzás, érintés), `zene.js` (betöltés, élő lánc,
  offline keverés), `kepjavito.js` (WebGL), módosul: `idosav.js`, `elonezet.js`, `kodolo.js`, `szerkeszto.js`, `eq.js`
  (második lánc-példány a zenének).
- `core/szerkeszto-oldal.js`: `ESZKOZOK` + 2 bejegyzés (`zene`, `kep`), ikonok (a 12-21-i D-irány: mini-előkép +
  rovatszín + vonalas ikon), panelek, CSS; szövegek 3 nyelven.

### 6.6 Korlátok
- Zenefájl: max ~20 MB / ~10 perc (memória telefonon; a pontos érték az építő mérése után). Túl nagy fájlnál egy
  mondat a panelen.

## 7. MI-jelölés és jogi
- A vágó, a zene és a kép nem MI-funkció → nincs új MI-jelölés. A felirat jelölése marad.
- Zene: a jogi figyelmeztető sor (5.2). A `/privacy` szövege: „a zene nem hagyja el a gépedet” — ha a meglévő
  szakasz általánosan fogalmaz („a videó nem megy sehova”), kiegészíteni „és a zene” szavakkal.

## 8. Sorrend és kapuk
1. Idővonal-modell + vágó (6.1, 6.2, 5.1) — erre épül minden.
2. Zene (5.2, 6.3).
3. Kép (5.3, 6.4).
4. Ctrl+K kereső inert-hibája (12-22-i átnézés halasztott apró lelete) + a 12-17-i terv halasztott apró leletei,
   amennyiben a ledger szerint még nyitottak.
5. Közös előnézet (teljes nézet + vágó + zene + kép; asztal + 390 px + sötét mód) → user „igen” →
   `SZERKESZTO_BE = true` + teszt + push → élőben 3 nyelven megnézve.

## 9. Tesztek és őrök
- Tiszta függvények: vágás (szélén tiltva), törlés (utolsó nem), duplázás (független csend-állapot), áthelyezés minden irányba; lejátszási lista;
  `atszamol`/`forrasIdo`/`szavakAt` nem időrendi listán; **időrendi listán bájtra azonos a régi eredménnyel**;
  zene-ismétlés (határok, áttűnés, csak rövid zenénél látszik); zene-ablak (hossz igazodik; a user által választott kezdőpont SOHA nem tolódik el magától — ha az ablak a dal végébe
  lóg, a zene ott elhalkul, és a videó a saját hangjával megy tovább; rövid zene); keverési paraméterek (Csak a zene = videó-gain 0).
- A meglévő `videovago-*.test.js`, `szerkeszto-*.test.js` zöld; régi lap (kapcsoló KI) bájtra azonos (hash-próba,
  mint eddig `regi-hash.mjs`).
- Oldal-teszt: az új eszközöknek ikon + felirat + aria-label 3 nyelven; hu/es lapon nincs angol mondat; kontraszt-
  párok (új rovatszínek világos/sötét).
- Böngészős próba (Chrome, asztal + 390 px): vágás → áthelyezés → letöltés → a letöltött MP4 sorrendje, a felirat
  helye és a zene kezdete egyezik az előnézettel (kockánként/hallásra ellenőrizve); hálózatfigyelés: a feldolgozás
  alatt nincs kép/videó/hang kimenő kérés.
- Kimenet-őr (`core/output-guard.js`): a meglévő szerkesztő-ellenőrzések; új őr csak akkor, ha a build-kimenetben
  van új ellenőrizhető hiba-forma.

## 10. Kockázatok
- **Időrendet feltételező kód** a vártnál több helyen → az építő `grep`-pel végignézi a `megt` minden használatát.
- **A/V szinkron** az előnézetben ugrásoknál (videó + zene) → tűréshatár + újraszinkron; a letöltés pontos.
- **Memória telefonon** (videó PCM + zene PCM + kockák) → zene-korlát, bélyegképek kis méretben.
- **WebGL a FB-app böngészőjében** bizonytalan → tartalék: Kép eszköz halvány, a többi működik.
- **iOS** mérőeszköz nincs — vállalt kockázat (mint eddig).

## 11. Claude döntései (a user a terv olvasásakor felülírhatja)
1. Egy közös terv a háromra (közös idővonal, egyben élesedik).
2. Az 1. megközelítés (egy videóelem, akadás a darabhatáron az előnézetben elfogadva; a 2. út később ráépíthető).
3. Kép-eszköz panelje: Ki · Automatikus · Saját; a Kontraszt és a Színek csúszka Claude javaslata (a user nem
   kifogásolta).
4. Képjavítás az egész videóra, nem darabonként.
5. Zene panel: Ki · Be; fájl nélkül „Zene kiválasztása” gomb; ablak = kész videóhossz; 1 mp felerősödés/elhalkulás;
   rövid zene a végén elhalkul, VAGY (user 12-22) 🔁 Ismétlés kapcsolóval a választott kezdőponttól újraindul.
6. A vágó nem új eszköz, hanem az idősáv Videó sora alakul át (a darabolás a fő idővonal része).
7. ⧉ Duplázás VAN (user 12-22 felülírta Claude „nincs” javaslatát).
8. (builder check után) Csenden belüli vágás → két független csend; a zene kezdőpontja magától nem tolódik.

## 12. Mérés
- A meglévő /video-cutter mérés folytatódik; az élesítés dátumát a 01-06-i „Videóvágó-Reel hatása” ellenőrzésnél
  jelölni. Új követő nem kerül a lapra.

## 13. Az építőre hagyott döntések
- Pontos ikonrajzok, rovatszínek (a 12-21-i D-irány szerint, kontraszt mérve), térközök.
- A zene kész hangszín-beállításainak neve és dB-értéke (fülre hangolva, ne torzítson).
- Automatikus képjavítás algoritmusa; az árnyaló pontos képletei.
- Bélyegképek száma/mérete; húzás-küszöbök; a telefonos nyomva tartás ideje.
- Dekódolási út a zenéhez (decodeAudioData vs Mediabunny) mérés alapján; a zenefájl pontos korlátja.
- A darab-modell belső formája és a fájlfelosztás.
