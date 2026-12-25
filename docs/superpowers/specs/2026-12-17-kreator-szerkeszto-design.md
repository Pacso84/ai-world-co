# Kreátor-szerkesztő (videó + fotó, szerkesztőablakos felület) — terv

Dátum: 2026-12-17 · Állapot: JÓVÁHAGYVA (user, 12-17: „csináljuk! bízok benned!”) — v2 (3 agent-ellenőrzés beépítve: építő, licenc-kutatás, kezdőbarát-kritika) · Előzmény: `2026-12-04-kreator-muhely-vago-design.md`
(a mostani /video-cutter terve — minden ott rögzített megkötés érvényes, ha itt nincs másként).
Vázlat (a user látta 12-17-én): `.superpowers/brainstorm/1182-1797529670/content/vago-felepites.html`.

## 1. Miért (a user szavaival)

- „nekem nem tetszik ez a video készítő oldal! Bántja a szememet szeretném hogy felhasználó barát legyen!”
- „úgy működjön mint egy videó szerkesztő ablakban lehessen látni a videót! Hangnál equalizer stb.... De minden
  funkciót ki lehessen választani. A mostani nem felhasználó barát és kezdők szerintem nem is tudják használni!”
- Képernyőkép-minta: a Google Flow felülete (sötét munkaterület, bal oldali ikonos menü, középen a „húzd ide” felület,
  felül ikonsor, jobb oldali panel). „a lehetőségek ikonok legyenek!” · „ne a szín vigyen el hanem a felépítése!”
- „jó lenne kép szerkesztő funkció is bele! ami külön ki tudja venni a rétegeket és ezeket lehessen módosítani,
  eltávolítani! Hátteret kivenni másikat berakni és ötleteljünk új funkciókon is!”
- Fotón és videóban is: „mindkettőben csináld meg!” · Út: „a” (egy szerkesztő, ami a fájlhoz igazodik).

**A mostani lap baja** (Claude elemzése): hosszú, görgetős űrlap — előbb vakon beállítasz mindent (lenyíló listák),
megnyomod az „Indítás”-t, és a videót csak a feldolgozás UTÁN látod. A kezdő nem érti, mit kapcsol be mi.

## 2. Célok, nem-célok, anti-célok

**Célok**
- Egy szerkesztőablak a /video-cutter címen: a behúzott fájl (videó VAGY fotó) azonnal látszik középen; minden funkció
  egy ikonos eszköz, külön be/ki kapcsolható; a hatása azonnal látszik/hallatszik; a letöltés egy gomb.
- Kezdő is elboldogul: alapból értelmes beállítások, semmit nem KELL piszkálni a letöltéshez; minden eszköznek
  egy mondatos magyarázata a paneljén.
- Telefonon (a forgalom ~82%-a FB-ról, telefonon) és asztalon is kézre áll.
- Fotón: rétegekre bontás (ember / háttér / kattintással kijelölt tárgy), rétegenként elrejt / töröl / módosít;
  háttér kivétele és cseréje. Videóban: háttércsere (csak ember előtt).
- Minden a látogató gépén fut, mint eddig: a videó/kép nem megy fel sehova.

**Nem-célok**
- Tetszőleges TÁRGY törlése MOZGÓ VIDEÓBÓL (kockánkénti követés + kitöltés → szerver/GPU kellene) — a usernek
  12-17-én elmondva; csak fotón.
- Több klip egymás után fűzése, átmenetek, többsávos idővonal (ez már „profi” szerkesztő — kezdőnek nem kell).
- Fiók, mentés a felhőbe, megosztható projekt.
- Arcelmosás, képélesítés (11-07 ELVETVE — `memoria/elvetett-otletek.md`).
- Általános (nem emberi) háttér-eltávolítás egy gombbal (BiRefNet_lite fp16 = 109 MB → telefonra túl nagy).
  Helyette: kattints a tárgyra (SlimSAM), ami marad.

**Anti-célok (attól is kudarc, ha „működik”)**
- Bonyolultabb lesz, mint a mostani: a kezdő nem találja a letöltést, vagy nem érti, mi van bekapcsolva.
- Telefonon zsúfolt, apró gombok (< 44 px), vagy a videó nem fér ki.
- Nehéz modellek letöltése a látogató kérése nélkül (pl. a SAM betöltődik, pedig csak vágni akart).
- Néma elakadás / összeomlás jelzés nélkül; percekig nincs látható haladás.
- A Facebook-appon belüli böngészőben nem indul, és nem mondja meg, mit tegyen.
- A meglévő, működő videós funkciók (csendvágás, felirat, zajszűrés, MP4/SRT, megosztás) bármelyike elveszik.

## 3. Megkötések (projekt-szabályok)

A 12-04-i terv 4. pontja mind érvényes, kiemelve:
- COOP/COEP TILOS (AdSense) → nincs SharedArrayBuffer → ONNX/WASM 1 szálon, WebGPU ha van.
- Oldalanként EGY hirdetés — a szerkesztőablak ALATT (a munkaterületbe NEM).
- Egy H1 / lap; papírlapos fejléc (`core/lap-hero.js`) → a szerkesztőablak a fejléc ALATT áll (lásd 5.1).
- Nem angol oldalon nincs angol mondat; árakat nem közlünk; összehasonlítás tilos (nem „mint a CapCut”).
- EU AI Act: „A feliratot MI készíti — letöltés előtt nézd át.” + az új MI-funkciókra lásd 7.
- Licenc: csak MIT/Apache/MPL/BSD; NC/GPL/AGPL a kliens-kódban TILOS (RMBG-1.4/2.0 TILOS — „other”/NC).
- Cloudflare Pages fájlonként max 25 MiB; a nagy modellek a Hugging Face-ről jönnek (mint a Whisper).
- Helyben build/deploy SOHA; build-próba csak scratchpad-másolatban + `node core/output-guard.js`.
- Kill-switch a `core/` oldalon, teszttel (a config `enabled` NEM kapcsol ki semmit).
- „Lájkot/megosztást SOHA nem kérünk”; a megosztás gomb csak lehetőség.
- DIZÁJN: „ne gagyi”; előnézet a Chrome-ban (helyi szerver + 390 px mobil-iframe), élesítés csak utána.

## 4. Megközelítések

| | Leírás | Mellette | Ellene |
|---|---|---|---|
| **A ✅ (user, 12-17: „a”)** | EGY szerkesztő a /video-cutter címen; a behúzott fájl típusa dönti el, mely eszközök látszanak | a kezdő egy helyet tanul meg; közös kód (idősáv nélkül a fotó ugyanaz a keret); a Reel-reklám és a belső linkek már ide mutatnak | egy lapon két mód → a kód gondos szétválasztása kell |
| B | Két külön lap (videó- és képszerkesztő), azonos kinézettel | lapként egyszerűbb | két lapra kell látogatót vinni; a külön „extra” lapok mérve ~0 belépőt kapnak |
| C | Kész nyílt forrású szerkesztő átvétele | gyors indulás | 12-04-én megnézve: asztalira készültek, óriásiak, COOP/COEP-et kérnek (hirdetés-tiltó) |

## 5. A felület

### 5.1 Elrendezés (a vázlat szerint; a színek a lap meglévő világos változói — `--paper`, `--card`, `--accent` …,
sötét módban a sötét változók)

A lap tetején a szokott papírlapos fejléc (H1 + egy mondat + 🔒 jelvény + 🧪 próbaverzió) — RÖVIDEBB, mint most, hogy
a szerkesztőablak egy görgetéssel látszódjon. Alatta a **szerkesztőablak** (egy keretes doboz, asztalon ~min(78vh, 760px)
magas), alatta a hirdetés, a licenc-lábjegyzet.

**Asztal (≥ 1024 px):**
```
┌───────────────────────────────────────────────────────────────────────────┐
│ ‹  sajat-video.mp4      [↶][↷][◫ előtte/utána][🔍]           (?) [⬇ Letöltés] │  felső sáv
├────────────┬────────────────────────────────────────────┬─────────────────┤
│ ESZKÖZÖK   │                                            │ [ikon] Eszköz   │
│ ✂ Csend    │            ┌──────────┐                    │ 1 mondat súgó   │
│   Közepes ✓│            │  VIDEÓ / │                    │ [Ki|Enyhe|Köz.|Erős]
│ CC Felirat │            │   FOTÓ   │                    │ csempék/csúszkák │
│   Ki       │            └──────────┘                    │                 │
│ ≋ Zaj  Ki  │  [↶] [◫]  [▶ 0:12 / 0:48]                   │                 │
│ ⫶ Hangszín │  ● Felirat készül 40%  (állapotsor)        │                 │
│ 🔒 ⚠ jelzés│                                            │                 │
│            ├────────────────────────────────────────────┴─────────────────┤
│            │ Videó  ▇▇▇▇▨▨▇▇▇▇▇▨▇▇▇   (▨ = kivágva)        │ lejátszófej    │
│            │ Hang   ılıllılı..ıllı                                         │
│            │ Felirat [ma][megmutatom][hogyan]…                             │
└────────────┴───────────────────────────────────────────────────────────────┘
```
Fotónál az idősáv HELYÉN nincs semmi (a kép kitölti a közepet), a jobb panel tetején a **Rétegek** lista.

**Telefon (< 1024 px; mérce: 390 px):** fájlválasztás után a szerkesztőablak **100svh magas** és a lap magától
odagörget (a fejléc és a hirdetés görgetéssel érhető el, nem takarnak). Felül vékony sáv (**„Új fájl”** gomb —
oldalon belüli megerősítéssel, NEM böngészős felugróval —, fájlnév, ⬇ Letöltés ≥ 44 px), alatta a videó/fotó (a
sarkában ↶ visszavonás és ◫ előtte/utána — ez **nyomva tartva** mutatja az eredetit), alatta az **állapotsor**
(„Felirat készül 40%”, „Kész”), alatta a kis idősáv (EGY sáv: a videó-csík, rajta halványan a hanghullám; lejátszás
gomb ≥ 44 px, idő), legalul az **ikonsor: 5 ikon görgetés nélkül** (Csend · Felirat · Zaj · Hangszín · [3. résztől]
Háttér; ikon + név ≥ 12 px betűvel). Az ikon állapotát **pipás jelvény** mutatja (nem csak szín). Ikonra koppintva
**alulról felcsúszó lap**, legfeljebb a képernyő 45%-a; amíg nyitva van, a videó ZSUGORODIK fölötte (nem takarja
el a lap). A Nyelv és a Felirat kinézete a Felirat lap **fülei** (asztalon is a Felirat panelben, nem külön eszköz).

**Üres állapot** (még nincs fájl): a közép egy **nagy gomb**: „Videó vagy fotó választása” (asztalon mellé: „vagy
húzd ide”), `accept="video/*,image/*"`, alatta 3 apró sor: „✂ csendvágás és felirat videóhoz · 🖼 háttér és
képrészek fotóhoz · 🔒 semmi nem töltődik fel”. Első betöltés után a videó fölött egyszer egy 3 lépéses, bezárható
rávezető sáv: „1 válaszd ki, mit kérsz (ikonok) · 2 nézd meg · 3 töltsd le”.

**Színek, kontraszt (kötelező):** a mostani `--accent` (#5f8a76) fehér szöveggel csak ~3,9:1, a `--muted` (#8b8373)
~3,6:1 → a szerkesztőben a gombokhoz és a halvány szövegekhez sötétebb árnyalat kell (≥ 4,5:1, AA), sötét módban
is mérve. Minden szín változóból (a felirat-csempék #1b1b1b-je, a lejátszófej piros, a gombfej fehér is) → sötét
módban is jó. Minden érintési cél ≥ 44 px (a kivágott csíkok ujjnyi célterülettel, ha vékonyak).

### 5.2 Ikonok
Saját, egyszínű vonalas SVG-ikonok (a vázlatban rajzoltak mintájára, `currentColor`), NEM emoji és NEM külső
ikon-könyvtár (a user 10-21-i kérése: semmi ne utaljon szerzőre). Minden ikon mellett felirat (asztalon a listában,
telefonon az ikon alatt) — csak ikon nem elég a kezdőnek. `aria-label` + `title`.

### 5.3 Közös viselkedés
- **Be/ki a panel első sorában** (kezdőbarát-kritika, 12-17): az ikon / a lista-sor CSAK a panelt nyitja, állapotot
  SOHA nem vált. A panel első sora egy választósor, aminek első eleme a „Ki”: pl. **Ki · Enyhe · Közepes · Erős**,
  **Ki · Tisztább beszéd · Mélyebb hang · Saját**, **Ki · Beleégetve · Csak .srt**. Sorba ágyazott kapcsoló NINCS
  (két érintési cél egy sorban összezavarja a kezdőt). A lista-sorban / az ikon alatt az állapot SZÖVEGGEL
  („Közepes”, „Ki”) és pipás jelvénnyel látszik.
- **Mindig látható állapotsor** a videó alatt (asztalon és telefonon): mi fut, hány százalék, mi kész. A
  **Letöltés gomb** az állapotát mutatja: „⬇ Letöltés” → ha valami még készül: „Várj, készül… 40%” (letiltva, de
  egy mondat: „a felirat még készül”) → kódolás alatt haladás.
- **FB-appon belül**: a mostani #vgInApp doboz megmarad; a Letöltés gomb mellett ott egy sor: „Ha nem töltődik le:
  ⋯ → Megnyitás Chrome-ban”.
- **Azonnali előnézet:** amit gyorsan lehet, élőben (EQ, felirat-kinézet, háttér-szín/elmosás fotón); ami lassú
  (felirat-felismerés, zajszűrés, rétegek), az a panelen haladásjelzővel fut, a lap közben használható, és ha kész,
  az előnézet frissül. Nehéz modell CSAK akkor töltődik, ha a látogató bekapcsolja az eszközt (a panelen előtte egy
  sor: „Első használatkor kb. X MB-ot tölt le, utána gyorsabb”).
- **Előtte/utána** gomb a felső sávban (videónál az eredeti hang/kép, fotónál az eredeti kép, amíg nyomva tartja /
  bekapcsolja).
- **Visszavonás / újra** (↶ ↷): minden szerkesztési lépés (kapcsoló, beállítás, szó-javítás, vágás visszatétele,
  réteg-művelet) egy lépés a történetben; legalább 30 lépés.
- **Letöltés**: egy gomb; videó → MP4 (+ a menüben: „csak a felirat (.srt)”); fotó → PNG (átlátszó háttérrel, ha
  a háttér ki van véve) vagy JPG. A kész fájl után a Megosztás gomb (Web Share API, mint most).
- **Súgó (?)**: rövid panel: mi micsoda, 3 lépésben („1 húzd be · 2 kapcsold, amit kérsz · 3 töltsd le”).
- Semmit nem tárolunk (mint most) — a lap bezárásával minden eltűnik. Ha van szerkesztés és a látogató elnavigálna:
  a böngésző „biztosan elhagyod?” kérdése (beforeunload).

## 6. Eszközök

### 6.1 Videó mód (1. rész — a mostani funkciók új formában + EQ)

| Ikon / eszköz | Alap | Panel | Megjegyzés |
|---|---|---|---|
| ✂ Csendek kivágása | BE, közepes | **Ki · Enyhe · Közepes · Erős**; „3 rész kivágva · 1:05 → 0:48” | a meglévő `core/videovago-mag.js` (RMS) — gyors, NEM kell hozzá a Whisper → a fájl betöltése után másodpercek alatt látszik az idősávon |
| CC Felirat | **KI** (12-17: nehéz modell csak kérésre) | első sor: **Ki · Beleégetve · Csak .srt**; alatta egy sor: „Első alkalommal kb. 41 MB-ot (telefon) / 77 MB-ot (gép) tölt le, utána gyorsabb”. Fülek: **Szöveg** (mondatlista, koppintásra szerkeszthető — telefonon EZ a javítás helye) · **Kinézet** (Klasszikus / Doboz / NAGY; helye lent / közép / fent; élő előnézet) · **Nyelv** (Automatikus / Magyar / Angol / Spanyol) | Whisper (mint most); a felismerés a bekapcsoláskor indul, haladás az állapotsorban és a panelen; asztalon a szavak az idősáv felirat-sorában is javíthatók |
| ≋ Zajszűrés | KI | **Ki · Be**; „▶ Eredeti / ▶ Szűrve” meghallgató gombok | meglévő GTCRN (`hang.js tisztit`), bekapcsoláskor fut |
| ⫶ Hangszín (EQ) | KI | **Ki · Tisztább beszéd · Mélyebb hang · Saját**; „Saját”-nál 5 csúszka (Mély … Magas, ±12 dB) | Web Audio `BiquadFilterNode` lánc élőben; a letöltésnél ugyanez `OfflineAudioContext`-tel a kódolás előtt → a hallott = a letöltött |

Alapbeállítással (csak a csendvágás BE) a fájl behúzása után **2 koppintás a letöltés** (Letöltés → kész fájl),
és SEMMILYEN modell nem töltődik le kérés nélkül.

**Idősáv (asztal; telefonon lásd 5.1 — egy sáv):** vonalzó; **Videó** sáv (megtartott részek tömören, kivágottak csíkosan — kattintva/koppintva visszateszi,
ez a mostani „vágások listája” helyett); **Hang** sáv (hullámforma a PCM-ből, a kivágott rész halványan);
**Felirat** sáv (szó-buborékok, a kiemelt szó sárga). Lejátszófej húzható; kattintásra ugrik. Asztalon nagyítás.

### 6.2 Fotó mód (2. rész)

**Kezdőbarát nyelv (12-17):** a felületen NEM „réteg”, hanem **„Részek a képen”**; a részek kis **bélyegképpel** és
értelmes névvel („Ember”, „Háttér”, „Kijelölt rész 1” — a bélyegkép mutatja, mi az).

**A fő mozdulat: koppints a képre.** Fotó betöltése után egyszer egy tipp a képen: „Koppints arra, amit külön akarsz
kezelni.” A képre koppintás MINDIG kijelöl (első koppintáskor kérdez: „Első alkalommal kb. 14 MB-ot tölt le” → OK).
A kijelölés körvonallal látszik, mellette egy **művelet-sáv**: **Eltüntetés · Mozgatás · Fény · Háttér mögé**.
Pontosítás: „**Hozzáad | Elvesz**” választó, majd újabb koppintások.

**A részek listája MINDIG látszik (user, 12-25: „mutassa a rétegeket!”, „ki lehessen szedni a hátteret is!”):** nem csak
koppintás után telik meg. „Részek megkeresése” gomb → a gép magától felkínálja a talált részeket bélyegképpel; a
„Háttér” az első perctől külön sor, saját **Kivétel** gombbal. Soronként: be/ki (látszik-e), Eltüntetés, Fény, törlés a
listából; két rész összevonható. Mérés 12-25: a fő tárgyakat megtalálja, de darabol és hátteret is részként ad → az
automatikus találat csak JAVASLAT, a koppintás + Hozzáad/Elvesz + ecset pontosítja; a háttér kivétele a
kiválasztott fő részekből számol, SOHA nem az összes automatikus találatból.

| Ikon / eszköz | Panel | Modell (csak az első használatkor töltődik) |
|---|---|---|
| ◧ Részek a képen | bélyegképes lista; soronként: Eltüntetés · Fény (csúszkák: Fényerő, Kontraszt, Telítettség, Elmosás) | — |
| 👆 Kijelölés koppintással | a képre koppintás (lásd fent) | SlimSAM (Apache-2.0; `Xenova/slimsam-77-uniform` quantized: 8,9 + 4,9 MB; transformers.js, `numThreads = 1`) |
| 👤 Ember kijelölése | egy gomb: „Ember kijelölése egy koppintással” — CSAK gombra fut (nem minden fotónál) | MODNet (Apache-2.0 kód és súly; `Xenova/modnet` quantized 6,6 MB; csak portré) |
| 🖼 Háttér | **Ki · Kivétel (átlátszó) · Szín · Elmosás · Saját kép**. Előfeltétel: legyen kijelölt fő téma — ha nincs, a panel felajánlja: „Ember a képen? → Ember kijelölése” vagy „Koppints a fő témára” | a háttér-maszk = 1 − (kijelölt részek uniója) |
| 🪄 Eltüntetés | a kijelölt rész eltűnik, a helyét a gép kitölti | MI-GAN `migan_pipeline_v2.onnx` (MIT kód + MIT súly `LICENSE-WEIGHTS`; a hivatalos README erre a fájlra mutat: huggingface.co/andraniksargsyan/migan, a cikk első szerzője) — 26,8 MiB → a HF CDN-ről, RÖGZÍTETT commit-hash-sel + SHA-256 ellenőrzéssel. ⚠️ NE az lxfater/inpaint-web másolatából (GPL-3.0), és onnan kódot se. |

**Mi látszik egy rész helyén (építői kérdés, Claude döntése 12-17):** a kezdőnek EGY fogalom van: **Eltüntetés** = a
rész eltűnik, a helyét az MI-GAN kitölti (külön „elrejtés” / „törlés” nincs — a visszavonás hozza vissza).
**Mozgatás** = a rész új helyre kerül, az EREDETI helyét szintén az MI-GAN tölti ki (egyszer, az első mozdításkor;
az eredmény megmarad, amíg a rész maszkja nem változik). **Háttér-csere/kivétel** = a kijelölt részek elöl maradnak,
mögöttük az új háttér; kitöltés NEM kell. Nagy területnél a szerzők ajánlása szerint a kitöltés darabokban fut
(a felület haladást mutat). A belső forma: az eredeti kép + részenként egy alfa-maszk + a kitöltött háttér-kép;
a kimenet ezek összerakása. Méretkorlát: a hosszabbik oldal max 2048 px (felette arányos kicsinyítés, jelezve).

**Ha az MI-GAN a 0. kapuban mégis elbukik** (sebesség, memória, letöltés): az Eltüntetés és a Mozgatás kimarad, a
Kijelölés + Háttér + Fény marad — a 2. rész nem áll meg (Claude döntése).

### 6.3 Háttér videóban (3. rész)
- 🖼 Háttér eszköz videó módban: **Elmosás · Szín · Saját kép** — csak ember mögül (a panel ezt kimondja).
- Modell: MediaPipe Image Segmenter `selfie_segmenter` (Apache-2.0 modell-kártya; ~0,25 MB).
- ⚠️ **TELEMETRIA (licenc-kutatás 12-17):** a `@mediapipe/tasks-vision` 1.0.0-tól (1.4.0-ig mind) 60 mp-enként
  használati adatot küld a Google-nek (`odml.pa.googleapis.com/v1/log`) — ez ütközik a „semmi nem hagyja el a gépet”
  ígérettel. **Döntés (Claude):** a **0.10.35** rögzítve (2026-04, Apache-2.0, nincs benne naplózó; wasm ~11 MB),
  a modell + wasm SAJÁT tárhelyről (`/assets/free/vago/lib/mediapipe/`, LICENSE + NOTICE mellékelve). Teszt: a csomag
  fájljaiban nincs `odml.pa.googleapis.com` / `mediapipeLogger`; a böngészős hálózat-próbában 0 kérés a Google felé.
  Frissíteni csak úgy szabad, ha ez a teszt zöld marad.
- Előnézet: élőben a canvasra (kisebb felbontáson, ha kell); letöltéskor kockánként a renderelés közben
  (a meglévő `kodolo.js renderel` kap egy kocka-szűrő lépést). Ha lassú: a haladás látszik, és a panel előre jelzi
  („1 perces videónál kb. X perc”).

### 6.4 Új funkciók (4. rész — EGYENKÉNT, mindegyik külön user-döntéssel; ez a terv nem építi meg őket)
A usernek 12-17-én felsorolt jelöltek (mind böngészőben, ingyen): „ööö”-k és újrakezdések kivágása · vágás a
szövegből (mondat törlése a feliratból → kikerül a videóból) · fekvőből álló 9:16, az arcot követve · hangerő-
kiegyenlítés · háttérzene, ami beszéd alatt lehalkul · borítókép a videó egy kockájából, címmel · gyorsítás/lassítás.
A szerkesztőablak úgy épül, hogy egy új eszköz = egy új bejegyzés az eszköz-listában (ikon, név, alapállapot, panel,
feldolgozó) — a keret nem változik.

## 7. MI-jelölés és jogi szöveg
- Videó: marad a mostani (felirat-figyelmeztetés a felületen + MP4-metaadat `MI_MEGJEGYZES`). Ha a háttércsere
  be van kapcsolva, a metaadat-megjegyzés bővül: „Background edited with AI · aiworldhq.com”.
- Fotó: ha bármely MI-eszköz (ember/tárgy kijelölés, törlés, háttér) változtatott a képen → PNG `tEXt` / JPG
  megjegyzés-mező: „Edited with AI · aiworldhq.com” (gépileg olvasható jelzés, EU AI Act 50(2) szellemében), és a
  felületen egy sor: „⚠️ A képet MI-eszközzel módosítottad — ha valódi emberről vagy eseményről szól, jelöld a
  posztban.” Beégetett, látható vízjel NINCS (a „nincs vízjel” ígéret marad).
- A tárgytörlés panelén egy sor: „Más fotójáról ne töröld le a vízjelet vagy a szerzői jelzést.” (12-04-i kutatás:
  vízjel-eltávolítás tilos).
- `/privacy`: a meglévő szakasz kiegészül — a kép-modelleket (SlimSAM, MODNet, MI-GAN) a böngésző a Hugging Face-ről
  tölti le (ők látják az IP-címet); a WebGPU-s futtató-fájl a jsDelivrről jöhet (lásd 8.); a MediaPipe saját
  tárhelyről jön; a kép/videó nem megy sehova. A `shared/legal-rules-ai.md`-t is nézni.

## 8. Felépítés (kód)

- **URL marad** `/video-cutter` (+ /hu, /es) — a Videóvágó-Reel (`core/vago-reel.js`), a /creators és a belső linkek
  ide mutatnak. A név és a H1 bővül, hogy a fotó is benne legyen (Claude döntése, a user felülírhatja): angolul
  „Video & Photo Editor”, magyarul „Videó- és fotószerkesztő”, spanyolul „Editor de video y foto”; a H1 egy mondat
  arról, mit tud (csend, felirat, háttér) és hogy minden a böngészőben fut.
- `core/videovago-oldal.js`: az új keret HTML + CSS-e (a régi 3 lépéses űrlap helyén); `core/videovago-szoveg.js`:
  minden új szöveg 3 nyelven.
- `website/assets/free/vago/`: a vezérlő szétbontva — `szerkeszto.js` (keret: eszköz-lista, panelek, történet,
  kapcsolók, telefonos lap), `idosav.js` (idősáv rajz + érintés), `video-mod.js` (a mostani `vago.js` logikája
  eszközökre bontva), `foto-mod.js` (rétegek, maszkok, összerakás), `eq.js`, majd a 2–3. részben a modellek
  betöltői workerben (`reteg-worker.js`, `hatter-worker.js`). A mostani `hang.js`, `kodolo.js`, `felirat-rajz.js`,
  `felismero-worker.js` megmarad.
- Tiszta függvények Node-ban tesztelve (`core/videovago-mag.js` mintájára, új: `core/szerkeszto-mag.js`):
  történet (visszavonás/újra), EQ-beállítás → szűrő-paraméterek, maszk-műveletek (unió, invertálás, elmosás széle),
  réteg-összerakás sorrendje, idősáv-koordináta ↔ idő átszámítás.
- A régi BETOLTO (ES5 képesség-ellenőrzés + FB-app doboz) megmarad. Fotó módhoz a WebCodecs NEM kell → ha a
  WebCodecs hiányzik, a fotó mód akkor is működjön (a videós eszközök szürkén, magyarázattal).
- **Futtató (onnxruntime-web, MIT):** a sima wasm (~14 MiB) saját tárhelyről; a WebGPU-s build (`*.jsep.wasm`
  ~28 MiB) a Pages 25 MiB-os határa fölött van → rögzített verziójú jsDelivr-címről SRI-hash-sel (mint a 12-04-i terv
  9/b.5-ben). WebGPU csak `navigator.gpu` + `requestAdapter()` sikeres ellenőrzése után; különben wasm, 1 szálon.
  A FB-app saját WebView-jának WebGPU-járól nincs nyilvános adat → a wasm-út MINDIG működjön.
- Kapcsolók (`core/` + teszt): `SZERKESZTO_BE` (1. rész: az új keret; KI = a mostani lap változatlanul),
  `FOTO_MOD_BE` (2.), `VIDEO_HATTER_BE` (3.). Mindegyik KI-ből indul; élesítés előnézet + user „igen” után.

## 9. Sorrend és kapuk

0. **Kapu (2. és 3. rész előtt):** eldobható mérő-oldal a user Redmi Note 14 Pro-ján (Chrome + FB-app) és asztali
   Chrome-on: SlimSAM kódolás + egy kijelölés, MODNet, MI-GAN egy 1024 px-es fotón; MediaPipe kockánként 720p-n.
   Döntési szabály: fotón egy művelet ≤ ~10 s a telefonon → mehet; videó-háttér 1 perces videóra ≤ ~5 perc → mehet;
   különben a user dönt (pl. csak asztalon / kisebb felbontás). Az MI-GAN eredete/licence 12-17-én IGAZOLVA
   (licenc-kutatás); a kapu a sebességét és a memóriát méri. A FB-appban a letöltés (blob) is kipróbálandó.
1. **1. rész — új keret + videó mód + EQ** → előnézet (asztal + 390 px) → user „igen” → `SZERKESZTO_BE=true`.
2. **2. rész — fotó mód** (rétegek, ember, tárgy, törlés, háttér, módosítás) → előnézet → user „igen” → BE.
3. **3. rész — háttér videóban** → előnézet → user „igen” → BE.
4. **4. rész** — új funkciók egyenként, mindegyik előtt user-döntés.
Minden rész után: a /creators lépésszövegei és a Videóvágó-Reel szövege igazodik (ha új képességet hirdetünk).

## 10. Tesztek és őrök
- Node: `core/szerkeszto-mag.js` tiszta függvényei; a meglévő `videovago-*.test.js` zöld marad.
- `core/videovago-oldal.test.js` bővül: egy H1, ES5 betöltő, minden eszköznek van ikonja + felirata + aria-labelje
  3 nyelven, hu/es lapon nincs angol mondat, nincs COOP/COEP, kapcsoló KI → a régi lap.
- Kimenet-őr: a szerkesztőablak a fejléc után, a hirdetés UTÁNA (nem a munkaterületben).
- Böngészős próba (előnézet): asztali Chrome, Android Chrome (user Redmi), FB-app belső böngésző; hálózatfigyelés:
  a feldolgozás alatt egyetlen kérés sem visz kép-/videó-/hangadatot.
- Elfogadás „kezdőbarát” szempontból (a user szemével, az előnézetben): fájl behúzása → 2 kattintással letöltés
  alapbeállításokkal, magyarázat nélkül is.

## 11. Mérés
- A mostani mérés folytatódik (`memory/traffic-log.json`, /video-cutter megtekintés − belépő; a /hu kizárva).
  A 01-06-i „Videóvágó-Reel hatása” ellenőrzés ezt a lapot nézi — az új keret élesítésének dátumát a mérésnél jelölni.
- A lapon egy névtelen számláló (adat nélkül): melyik eszközt kapcsolták be / sikerült-e a letöltés — CSAK ha a
  meglévő mérés ezt már tudja; új követő NEM kerül a lapra (építő nézze meg, ha nincs: kimarad).

## 12. Kockázatok
- **Memória telefonon** (SAM + MI-GAN + a kép egyszerre) → modellek egyenként töltve, használat után felszabadítva;
  2048 px-es korlát.
- **FB-app belső böngésző**: WebGPU/WebCodecs bizonytalan — a fotó mód WebCodecs nélkül is menjen; a 0. kapu méri.
- **iOS** nincs mérőeszköz (iPhone nincs) — vállalt kockázat, mint 12-04-én.
- **A bonyolultság visszacsúszik** (anti-cél): minden új eszköz csak a keretbe illeszkedve, alapból KI.

## 13. Az ellenőrzések után Claude döntései (12-17; a user a terv olvasásakor felülírhatja)
1. A Felirat alapból KI, a letöltési méret a bekapcsolás előtt látszik (építő + kritika: a terv ellentmondott magának).
2. Kapcsoló helyett a panel első sora „Ki · …” választó; a lista-sor/ikon csak panelt nyit.
3. Telefonon 5 ikon görgetés nélkül; a Nyelv és a Kinézet a Felirat fülei; a felcsúszó lap ≤ 45%, a videó zsugorodik.
4. Telefonon a felirat javítása a Felirat lap mondatlistájában.
5. „Részek a képen” (nem „réteg”), bélyegképpel; koppintás = kijelölés; egyetlen „Eltüntetés” fogalom MI-GAN kitöltéssel.
6. A MODNet csak gombra fut; a háttér-eszköz kijelölt fő témát kér.
7. MediaPipe 0.10.35 rögzítve (az 1.x telemetriája miatt), saját tárhelyről.
8. MI-GAN a HF-ről rögzített commit-hash + SHA-256; ha a 0. kapuban bukik, az Eltüntetés/Mozgatás kimarad, a 2. rész megy.
9. A név: „Video & Photo Editor” / „Videó- és fotószerkesztő” / „Editor de video y foto”, az URL marad /video-cutter.
10. Kontraszt: a szerkesztőben akcentus **#43705d** (fehér betűvel 5,65:1, papíron 4,85:1) és halvány szöveg
    **#6b6454** (kártyán 5,58:1, papíron 5,04:1, paper-2-n 4,60:1) — mérve 12-17; sötét módban külön mérni.
    Minden érintési cél ≥ 44 px.

## 14. Az építőre hagyott döntések
- Pontos ikonrajzok, térközök, a telefonos lap magassága (az előnézetben a user látja).
- Az EQ kész beállításainak dB-értékei (fülre hangolva, a „Tisztább beszéd” ne torzítson).
- Worker-felosztás, modell-kvantálás (quantized / fp16) a 0. kapu mérése szerint.
- A történet (visszavonás) belső formája.
