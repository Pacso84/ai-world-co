# Kreátor-műhely + böngészős videóvágó (csendvágás + felirat) — terv

Dátum: 2026-12-04 · Állapot: JÓVÁHAGYVA (user, 12-04: „igen!” + megosztás-gomb) · Kutatás: `memoria/reports/Kreátor-eszközök kutatás (2026-12-04).md`

## 1. Miért (a user szavaival)

- „csináljunk influenszereknek segítő oldalt MI-vel! ez most úgyis trend!”
- A user az „AI a Mindennapokban” YouTube-csatornán látta Irist, az MI-vágót (Szabolcs Marveen-ügynöke; alapja az
  OpenMontage). Iris a nyers felvételből kivágja az újrakezdéseket/töltelékszavakat és feliratoz.
- „…így tudnak teljes videót csinálni! Ez egy teljes átfogó anyag lenne!” → egy ÚTVONAL az ötlettől a kész posztig.
- Választás: „Egy hasonló, egyszerűbb vágót az oldalra, ami böngészőben fut, mindenkinek, telepítés nélkül:
  csendvágás + felirat” + OpenMontage-útmutató haladóknak + a listázott többi eszköz.
- A-út (user: „a”): MINDEN a látogató gépén fut — semmit nem töltünk fel, nincs napi keret, nincs szerver-módosítás.
- „nem akarok szerepelni!” → házon belüli vágó a saját Reeljeinkhez KIMARAD (a Reeljeink gép-gyártottak, a
  szavanként szinkron felirat már bennük van: `core/motion-reel.js`).

## 2. A teljes program (részekre bontva — EZ a terv csak az 1. részt részletezi)

1. **Kreátor-műhely oldal + böngészős vágó (csendvágás + beégetett felirat)** ← EZ A TERV
2. OpenMontage-útmutató haladóknak (a meglévő útmutató-gyárral; új hivatalos forrás = a GitHub-README → user-jóváhagyás)
3. További eszközök egyenként, külön tervvel: zajszűrő (GTCRN), „Kell-e MI-címke?” segítő, kreátor-sablonok a
   Promptépítőben, 9:16 átvágó (MediaPipe), felolvasó (Kokoro/Piper + EU 50(2) jelölés), saját hang (Pocket TTS,
   csak EN/ES, előtte telefonos próba)
4. Kreátoros útmutatók (MI-címke FB/IG/TikTok/YouTube, saját hang ElevenLabsben stb.) — új források user-jóváhagyással

## 3. Célok, nem-célok, anti-célok

**Célok**
- A látogató egy telefonon vagy gépen lévő rövid videót kiválaszt → az eszköz kivágja a hallgatásokat és
  szavanként kiemelt feliratot éget bele → letölti az MP4-et (és kérésre a .srt-t).
- Semmi nem hagyja el a gépet (a modell- és könyvtár-letöltésen kívül nincs hálózati forgalom) — ez az eszköz fő ígérete.
- 3 nyelven (en / hu / es), a felirat nyelve: automatikus / magyar / angol / spanyol.
- A műhely-oldal végigvezet egy teljes rövid videón (9 lépés), és oda köti a vágót + a meglévő Promptépítőt.

**Nem-célok (ebben a részben)**
- 9:16 átvágás, zajszűrés, felolvasás, hangklón, MI-címke segítő (későbbi részek).
- Töltelékszó-vágás („um”, „ööö”) — a Whisper gyakran ki sem írja őket → 2. fázis.
- Szövegből vágás (mondat törlése → vágás) — 2. fázis, ugyanarra az átiratra épül.
- Szerver, fiók, feltöltés, tárolás, napi keret, Workers AI.
- Házon belüli Reel-vágó.

**Anti-célok (attól is kudarc, ha „működik”)**
- Telefonon némán elakad vagy összeomlik, jelzés nélkül.
- Percekig nincs látható haladás.
- A Facebook-appon belüli böngészőben (a forgalom ~82%-a!) nem indul, és nem mondja meg, mit tegyen a látogató.
- A hirdetés nem jelenik meg / a lap a hirdetést megtörő fejlécet kap (COOP/COEP).
- „Feltöltés nélküli” ígéret, ami nem igaz (bármi megy ki a modell-letöltésen kívül).
- Hibás felirat, amit a látogató nem tud javítani letöltés előtt.

## 4. Megkötések (projekt-szabályok)

- **COOP/COEP TILOS** (AdSense) → nincs SharedArrayBuffer → az ONNX/WASM 1 szálon fut; WebGPU, ha van.
- Oldalanként EGY hirdetés (az eszköz ALATT, mint a Promptépítőnél). Auto ads KI.
- Egy H1 / lap; papírlapos fejléc (`core/lap-hero.js`); AOS tilos; nem angol oldalon nincs angol mondat
  (`core/sablon-nyelv.test.js`); árakat nem közlünk; összehasonlítás tilos („jobb, mint a CapCut” NEM).
- EU AI Act jelölés minden felületen: „A feliratot MI készíti — letöltés előtt ellenőrizd.”
- Helyben build/deploy SOHA — a CI épít; build-próba csak scratchpad-másolatban + `node core/output-guard.js`.
- Régi iOS-es Facebook-böngésző: a betöltő szkriptben nincs modern szintaxis (lásd `eszkozMag` megjegyzése),
  a nehéz modulokat csak a képesség-ellenőrzés UTÁN töltjük.
- Licencek: Mediabunny (MPL-2.0), @huggingface/transformers (Apache-2.0), Whisper-modell (MIT/Apache), opcionálisan
  Silero VAD (MIT). NC/AGPL/GPL TILOS a kliens-kódban. A licenc-megjegyzések az oldalon (lábjegyzet) megjelennek.
- Cloudflare Pages: fájlonként max 25 MiB → a modell a Hugging Face-ről jön (CORS-os CDN), a könyvtárak saját
  tárhelyen (`website/assets/free/…`).
- Kapcsoló a `core/` oldalon (`KREATOR_MUHELY_BE`, alap: false) + teszt; élesítés csak a user előnézete után.

## 5. Megközelítések (amik szóba jöttek)

| | Leírás | Mellette | Ellene |
|---|---|---|---|
| **A ✅ (választott)** | Whisper a böngészőben (transformers.js), vágás/kódolás Mediabunny-val | $0, nincs keret, semmi nem megy fel, nincs szerver-módosítás | régebbi telefonon lassú, ~41–77 MB első letöltés |
| B | Hangsáv a Workerre → Workers AI Whisper | gyors, pontos | ~240 hangperc/nap közös keret (a beágyazással osztozik), „nem töltünk fel” ígéret elvész, kézi Worker-deploy |
| C | A + „Gyorsabban” gomb B-vel | mindkét előny | dupla munka |
| (elvetve) | Kész szerkesztő (OpenReel, Timeline Studio, OpenCut) átvétele | sok funkció | COOP/COEP-et állítanak be, asztali, óriási; OpenCut újraírás alatt |
| (elvetve) | ffmpeg.wasm motor | ismert | GPL core, ~31 MB, mobilon memóriazabáló |

User döntése: **A** (12-04). Ha a telefonos mérés elfogadhatatlan, a C később hozzáadható.

## 6. Felépítés

### 6.1 Oldalak
- `/creators` (+ `/hu/creators`, `/es/creators`): **Kreátor-műhely** — papírlapos fejléc, 9 lépéses útvonal:
  1 Ötlet + forgatókönyv → Promptépítő · 2 Felvétel (rövid, gyakorlati tippek a lapon) · 3 Hang tisztítása (tipp; később
  zajszűrő) · 4 Vágás → **Videóvágó** · 5 Felirat → **Videóvágó** · 6 Álló formátum (tipp; később 9:16) · 7 Narráció
  (tipp; később felolvasó) · 8 MI-címke (rövid, forrásolt tudnivaló; később segítő) · 9 Posztolás (tipp) +
  „Haladóknak” doboz (később: OpenMontage-útmutató).
  A még nem kész lépések HELYÉN valódi, rövid, hasznos szöveg áll (nem „hamarosan” — vékony tartalom = AdSense-kockázat).
  A lépések szövegében NINCS ár, NINCS összehasonlítás, NINCS kitalált felületleírás külső appról.
- `/video-cutter` (+ hu, es): **az eszköz**, a meglévő `fx-` eszköz-stílusban (a Promptépítő vizuális nyelve).
- Belépési pontok: a Prompt-tár tetején lévő 🧰 eszközsáv (`eszkozSavHtml`), a `/more-tools` lap, a műhely-oldal,
  és a meglévő videós útmutatók (belső link). Új főmenü-pont NEM (a menü user-döntés).
- Sitemap + hreflang + IndexNow a meglévő mechanizmussal; `_meta`-szerű rögzített slug.

### 6.2 Az eszköz folyamata (a látogató szemével)
1. **Videó kiválasztása** (fájlválasztó; telefonon a galériából). Korlát: max 3 perc és ~300 MB (memória);
   felette barátságos üzenet.
2. **Képesség-ellenőrzés** a nehéz letöltés ELŐTT: WebCodecs (VideoDecoder/VideoEncoder/AudioEncoder), WebAssembly,
   elég memória-becslés. Ha hiányzik → konkrét teendő („Nyisd meg Chrome-ban/Safariban: ⋯ → Megnyitás böngészőben”),
   NEM néma hiba. (A Facebook-appon belüli böngésző itt a fő kockázat — lásd 9.)
3. **Beállítások** (alapértékkel, nem kötelező piszkálni): vágás erőssége (enyhe / közepes / erős → csendküszöb és
   minimális csendhossz), felirat be/ki, felirat nyelve (auto/hu/en/es), felirat stílusa (2–3 előre tervezett: pl.
   fehér + sárga kiemelés, doboz, nagy középső).
4. **Feldolgozás** látható haladással (lépésenként + százalék):
   a) hangsáv kinyerése (Mediabunny → 16 kHz mono PCM);
   b) csendkeresés (RMS-energia ablakonként; küszöb a zajszinthez igazítva; minimális csend 0,4–0,8 s; a megtartott
      részek szélén 0,1–0,15 s ráhagyás, hogy ne „harapja el” a szavakat);
   c) beszédfelismerés szóidőzítéssel (transformers.js, Whisper `_timestamped`, `return_timestamps: 'word'`;
      WebGPU, ha van; különben WASM 1 szálon). Modell: alap `whisper-base_timestamped` (~77 MB); gyenge eszközön
      vagy a látogató választására `whisper-tiny_timestamped` (~41 MB). A böngésző gyorsítótárazza.
   d) az időbélyegek átszámítása a vágott idővonalra.
5. **Előnézet és javítás**: lejátszható előnézet; a felirat szavai szerkeszthetők (elírás javítása); egy-egy vágás
   visszavonható (megtartom ezt a részt). Ez KÖTELEZŐ, mert a felismerés hibázik.
6. **Kimenet**: MP4 (H.264 + AAC; Mediabunny újrakódolás, a megtartott szakaszok összefűzve, a felirat canvasra rajzolva
   képkockánként), eredeti képarány és felbontás (max 1080p; felette lekicsinyítés). Letöltés: MP4 + opcionálisan .srt.
7. **Megosztás** (user, 12-04 a jóváhagyáskor: „lehessen megosztani más közösségi médiában, ha akarják!”):
   a kész MP4 alatt „📤 Megosztás” gomb → Web Share API fájllal (`navigator.canShare({ files })` → `navigator.share`)
   → a telefon saját megosztó menüje (TikTok, Instagram, Facebook, YouTube, WhatsApp… ami telepítve van); a videó a
   telefonról közvetlenül az appba megy, rajtunk nem halad át. Ha a böngésző nem tudja (asztali gép, FB-appon belüli
   böngésző, régi iOS): a gomb el sem jelenik, a letöltés marad + egy mondat, hogyan töltse fel az appban.
   „Lájkot/megosztást SOHA nem kérünk” szabály: a gomb csak lehetőség, felszólító szöveg nincs. A 0. kapu ezt is
   kipróbálja (Chrome + FB-app).
8. Semmit nem tárolunk (sem localStorage, sem szerver) — az oldal bezárásával minden eltűnik.

### 6.3 Kód-szerkezet (javaslat, a mostani mintát követve)
- `core/videovago.js`: TISZTA függvények, Node-ban tesztelhetően (mint az `eszkozMag`): csendkeresés PCM-ből,
  megtartott szakaszok + ráhagyás, idővonal-átszámítás, szavak sorokba tördelése (max karakter/sor, max 2 sor,
  kiemelés időzítése), SRT-kiírás.
- `core/videovago-oldal.js`: a `/video-cutter` és a `/creators` HTML-je (3 nyelv), a meglévő `fx-` stílussal.
- `core/videovago-szoveg.js`: minden felület-szöveg 3 nyelven (a `core/ingyenes-eszkozok-szoveg.js` mintájára).
- `website/assets/free/vago/…`: a böngészős motor (betöltő + worker), a Mediabunny és a transformers.js
  rögzített verziójú másolata (nem futásidejű külső CDN a könyvtárakra; a MODELL a Hugging Face-ről jön).
- A beszédfelismerés és a kódolás Web Workerben fut, hogy a lap ne fagyjon le.
- `website/build.js`: a két új lap generálása, a kapcsolóval (`KREATOR_MUHELY_BE`).

### 6.4 Tesztek
- Node-tesztek a tiszta függvényekre (szintetikus PCM-mel: csend/beszéd-szakaszok; határesetek: teljes csend, nincs
  csend, nagyon rövid klip, zajos háttér).
- `core/sablon-nyelv.test.js` lefedi az új lapokat (hu/es lapon nincs angol mondat).
- Kimenet-őr: egy H1, egy hirdetés, nincs ár, nincs COOP/COEP.
- Kézi böngészős próba: asztali Chrome, Android Chrome, iPhone Safari, **Facebook-appon belüli böngésző (Android + iOS)**;
  hálózat-figyelés: a modell- és könyvtár-letöltésen kívül 0 kérés a videó feldolgozása alatt.

## 7. Megvalósítási sorrend és kapuk

0. **Telefonos sebességpróba (kapu)**: egy eldobható próbaoldal (helyi szerveren / előnézetben), amely egy 60 mp-es
   videón méri a whisper-base és a whisper-tiny idejét + a Mediabunny újrakódolást a user telefonján (és ha lehet,
   a Facebook-appon belül). **Döntési szabály:** ha a teljes feldolgozás 1 perces videóra a user telefonján ≤ ~3 perc →
   mehet az A-út; ha lassabb → a user dönt (tiny alapból / C-út).
   **User-döntés 12-05: „jó lenne telefonra és pc-re is”** → a „csak asztali ajánlás” kiesett: a vágó telefonon
   ÉS PC-n is elérhető marad. Ha a telefon a base-zel lassú, a telefon kap kisebb modellt (tiny) és/vagy
   rövidebb hosszkorlátot — a PC (asztali Chrome, mérve 12-05: 53 s-os videó ≈ 31 s) a base-t kapja.
   Képernyőméret: a felület mobilon (390 px) és asztalon is kézre álljon (a Task 8 előnézete mindkettőt nézi).
1. Tiszta függvények + tesztek.
2. Az eszköz (csendvágás → felirat → előnézet/javítás → MP4 + SRT), angolul.
3. hu + es szövegek.
4. Kreátor-műhely oldal.
5. Bekötés (eszközsáv, /more-tools, belső linkek), kapcsoló KI → előnézet a usernek Chrome-ban (+ 390 px mobil) →
   user-jóváhagyás → kapcsoló BE.
6. Utána (külön): bemutató Reel a meglévő Reel-gyárral; mérés 2 hét múlva (`memory/traffic-log.json`).

## 8. Mérés / siker
- 2 hét után: a `/video-cutter` és `/creators` megtekintései + belépői (hu-t a mérésből kizárni, a szokott módon).
- Reális elvárás (piackutatás): eszközönként havi pár tucat – pár száz látogató, csak bemutató Reellel és belső
  linkekkel. Ha ~0 → nem bővítjük tovább a programot, hanem a user dönt.

## 9. Kockázatok
- **Facebook-appon belüli böngésző**: WebCodecs/WebGPU támogatottsága bizonytalan (főleg iOS WKWebView) → a 0. kapuban
  mérni; ha nem megy, a lap első képernyője ezt kezeli („Megnyitás böngészőben”).
- Telefonos memória: hosszú/4K videónál összeomlás → hossz- és méretkorlát, 1080p-re kicsinyítés.
- Whisper magyarul (base) pontatlanabb → a szerkeszthető felirat kötelező; a nyelv kézzel választható.
- iOS 25 és régebbi: hangkódolás hiánya → `@mediabunny/aac-encoder` (MPL-2.0) vagy némítás nélküli másolás.
- Telített piac (Captionly stb.) → a megkülönböztetés: nincs feltöltés + nincs fiók + nincs vízjel + 3 nyelv +
  a műhely-útvonal. Ezt NEM összehasonlításként, hanem tényként írjuk le.

## 9/b. Az építői ellenőrzés után rögzített döntések (Claude döntése, a user a terv olvasásakor felülírhatja)

1. **A 0. kapu próbaoldala**: a telefonos WebCodecs/WebGPU csak HTTPS-en megy, és a FB-appban csak link nyitható →
   a próbaoldal REJTETT, `noindex`, sitemapből kihagyott útvonalon kerül ki az éles oldalra (`/lab/vago-proba`),
   a szokott módon a CI-n át (helyi deploy nincs). Hirdetés nincs rajta. A mérés után törlődik.
   Telefon(ok): → user-válasz (lásd a 11. pontot).
2. **A /creators lépésszövegei**: az 1. részben a 9 lépés CSAK általános, platformfüggetlen gyakorlati tippeket ad
   (felvétel, fény, hang, rövidség), konkrét platform-felületleírást és platform-szabályt NEM. A 8. lépés (MI-címke)
   csak annyit mond: „a nagy platformok megkövetelhetik az MI-tartalom jelölését — nézd meg a platform súgóját”, a
   részletek a 4. rész jóváhagyott forrásaiból jönnek majd. A szöveg statikus, a `core/videovago-szoveg.js`-ben, 3 nyelven.
3. **MI-jelölés a kimeneten**: a felirat az EU-iránymutatás szerint kivétel (rövid kimenet), és a vágás nem generál
   tartalmat → beégetett jelzés NINCS (a „nincs vízjel” igaz marad). Az MP4 metaadatába egy rejtett megjegyzés
   kerül („Captions generated with AI · aiworldhq.com”), a felületen az MI-figyelmeztetés látható.
4. **Az ígéret pontos szövege**: „A videód nem hagyja el a gépedet” — a VIDEÓ- és HANGADATRA vonatkozik (a lapon
   lévő hirdetés és mérés a szokott módon működik). A hálózati teszt elfogadási feltétele: a feldolgozás alatt egyetlen
   kérés sem visz videó-/hangadatot (kérés-méret + cél ellenőrzése). A `/privacy` kap egy rövid szakaszt: a
   beszédfelismerő modellt a böngésző a Hugging Face-ről tölti le (ők látják az IP-címet), a videó nem megy sehova.
   Jogi szöveg-változás → a `shared/legal-rules-ai.md`-t is meg kell nézni.
5. **Könyvtárak terjesztése**: a nagy fájlok NEM kerülnek a gitbe — rögzített verziójú `npm` függőség, a CI a build
   során másolja a `dist`-be (`/assets/free/vago/`). Ha az ONNX-futtató WebGPU-s wasm-fájlja > 25 MiB: CSAK az a
   fájl jön rögzített verziójú jsDelivr-címről (SRI-hash-sel); ha az sem megy, csak-WASM build. A 0. kapu ezt is méri.

## 10. Az építőre hagyott döntések
- A pontos csendküszöb-értékek és a 3 erősség-fokozat számai (teszttel hangolva).
- A felirat-stílusok pontos kinézete (előnézetben a user látja).
- A worker-felosztás és a haladásjelzés részletei.
- A könyvtárak pontos verziója (rögzítve, licencfájllal együtt).

## 11. A 0. kapu mérőeszköze (user, 12-04: képernyőkép)
- **Redmi Note 14 Pro 5G, Android 16 (HyperOS 3.0.305), 256 GB** — mai középkategória. Mérés: Chrome-ban ÉS a
  Facebook-app belső böngészőjében (a link a user saját FB-üzenetéből / Messengerből nyitva) + asztali Chrome.
- **iPhone nincs** → az iOS (Safari és iOS-es FB-böngésző) MÉRÉS NÉLKÜL marad. Kezelés: a képesség-ellenőrzés iOS-en
  is pontos teendőt ad, ha valami hiányzik; az élesítés után az első hetekben a mérés (traffic-log + hibajelzés-számláló
  a lapon, adat nélkül) mutatja meg, elindul-e iOS-en. Ez ismert, vállalt kockázat.
