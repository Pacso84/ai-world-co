# Promptépítő átalakítása — terv (2026-12-18)

**Állapot:** user-jóváhagyásra vár. Építés csak utána. Előnézet (jóváhagyott irány): `.superpowers/brainstorm/promptepito-elonezet/`.

## Miért

- User 12-18: „inkább át kéne nézni és a használhatóságot fejleszteni kéne, mint feladni” · „csak több lehetőség legyen és kisebbek legyenek a csempék” · „kezdőknek és haladóknak” · „márkafüggetlenek vagyunk”.
- Mérés 12-03…12-17: az útmutató-dobozból ~900 megnyitásra 4 belső kattintás (22 megtekintés − 18 belépő).
- A mai oldal egyszerre hét mezőt mutat, a doboz pedig csak egy gomb: nem látszik, mit kap az olvasó.

## Cél

1. Aki megnyitja, gépelés nélkül is kap egy használható promptot (koppintás, 4 rövid kérdés).
2. A haladó egy lapon végez, finomhangol, kézzel átír.
3. Az útmutató-dobozban az első választás helyben megtehető.

**Nem cél:** MI-hívás a szerverünkről · fiók, mentés · új menüpont · új Reel vagy poszt · a Biztonságos bemásolás átalakítása.
**Kudarc lenne:** ha a mostani linkek eltörnek, ha személyes szöveg URL-be vagy naplóba kerül, ha angol mondat marad a hu/es oldalon.

## Megközelítések

- **A) Új modul, kapcsoló mögött, a mostani címen (VÁLASZTVA).** `/prompt-builder`, `/hu/…`, `/es/…`; a régi felület a kódban marad. Hiba esetén egy sorral visszaáll, a linkek és a keresőbeli cím megmarad.
- B) A mostani `promptEpitoHtml` átírása helyben. Kevesebb kód, de nincs visszaút, és a régi tesztekkel ütközik.
- C) Külön új cím, a régi mellett. Két párhuzamos eszköz, a látogatók megoszlanak, a mérés zavaros.

## Mit lát a látogató

**Kezdőlap:** 12 kis képes csempe (telefonon 3, gépen 6 egy sorban): e-mail · kép · összefoglalás · egyszerű magyarázat · szövegjavítás · ötletelés · terv · tanulás · fordítás · videó-forgatókönyv · nyitómondatok · posztszöveg. Alatta „Egyik sem? Írd le” mező és a két mód: **Lépésenként** (alap) / **Minden egy lapon**.

**Kérdések:** célonként 4; képes válasz vagy saját szöveg, mind kihagyható. Fent lépéssor a választott képekkel, vissza lehet ugrani.

**Végoldal:** kész prompt · prompt-erő · **Prompt másolása** · „Mit csináljak vele?” 3 lépésben · Finomítsd tovább (6 kapcsoló) · Átírom kézzel · a válaszok módosíthatók.

**Ami a mostaniból megmarad**
- Személyesadat-figyelmeztetés + „Elrejtem a Biztonságos bemásolással” gomb (a meglévő `eszkozMag().keres`, átadás `sessionStorage`-ben, SOHA nem URL-ben). Az előnézetből ez hiányzik, az élő változatban a végoldalra kerül.
- „Béta” jelzés, link a Prompt-tárra, oldalanként EGY hirdetés (az eszköz alatt).
- Az oldal fejléce és betűi a honlapéi; az előnézet fekete sávja csak az előnézeté.

**Márkafüggetlen:** az eszközben, az oldal leírásában és a dobozban nincs terméknév; helyette „AI-asszisztens” / „AI assistant” / „asistente de IA”. Akinek nincs még, a `/tools` oldalra kap linket. A magyar oldalon „AI” áll az előnézet „MI” szava helyett, mert a honlap ezt használja.

## Útmutató-doboz

Hely: a mostani (az első példapromptos lépés után). Három változat, JavaScript nélkül, sima linkekkel:

| Útmutató | A doboz kérdése | Hány (12-18-i számolás) |
|---|---|---|
| levél, e-mail témájú | „Mit szeretnél elérni?” – 6 csempe + „Mind a 12” | ~20 |
| minden más asszisztens-útmutató | „Mihez kell prompt?” – 6 feladat + „Mind a 12” | ~168 |
| kép témájú (eddig nem kapott, mert nem volt képes cél) | „Milyen stílusban?” – 6 stílus + „Mind a 12” | +~42 |

Hat csempe, hogy telefonon ne tolja el a cikket. A link `?cel=email&v=2` alakú: csak a feladat és a választás sorszáma, szöveg soha. Videó, zene, hang témájú útmutató továbbra sem kap dobozt.

## Műszaki rész

- `core/promptepito-szoveg.js`: feladatok, kérdések, válaszok en/hu/es. Az angol az alap, a másik kettő ugyanolyan szerkezetű. Kézzel írom, fordítási költség nincs.
- `core/promptepito.js`: `promptEpitoUjHtml(szoveg, {lp, hirdetes, kreator})`; a prompt-összerakó tiszta függvény, külön tesztelhető. A böngészőben futó kód ES5, hálózati hívás nincs benne.
- `core/pb-doboz.js`: új doboz a régi mellett, `g-` előtagú osztályokkal mindkét cikk-sablonban.
- Kapcsolók: `PB_UJ_BE` (oldal) és `PB_DOBOZ_UJ_BE` (doboz), mindkettő KI állapotban megy fel. A doboz csak bekapcsolt új oldallal él.
- A régi `?cel=` azonosítók maradnak (email, summary, explain, plan, ideas, fix, script, hooks, caption); új: image, learn, translate. A kreátor-oldal `?cel=script` linkje így él tovább. A három videós feladat a `KREATOR_MUHELY_BE` kapcsolóhoz kötött, mint most.
- Képek: 75 saját kép `website/assets/pb/` alatt, kb. 400 px széles WebP, késleltetett betöltéssel; a lap alján „A képek AI-val készültek”.
- A régi felület és tesztjei a sikeres mérésig maradnak, utána külön takarítás.

## Őrök (tesztek)

Minden feladat × mindkét mód × 3 nyelv: van kész prompt, a két mód azonos szöveget ad, nincs `undefined` · a három nyelv szerkezete egyezik · nincs márkanév, ár, lájkkérés, készüléknév · hu/es oldalon nincs angol mondat · minden hivatkozott kép létezik és a build átmásolja · beírt HTML nem fut le · URL-be csak azonosító és sorszám kerül · régi mélylinkek működnek, ismeretlen érték nem okoz hibát · kapcsoló KI → a kimenet bájtra a mostani · oldalanként egy H1 és egy hirdetés.

## Sorrend

1. Motor + angol és magyar szöveg + tesztek. 2. Spanyol szöveg. 3. Útmutató-doboz. 4. Build-próba másolatban, kimenet-őr, megnézés telefon- és gépméretben. 5. **Előnézet a usernek mindhárom nyelven → „igen” → a két kapcsoló BE.** Utána a következő CI-futás teszi ki.

## Siker

Élesítés után 14 nappal, a forgalmi naplóból: `/prompt-builder` megtekintés − belépő (hu és es külön).
- Alap: 4 belső kattintás / 2 hét. **Siker: legalább 20.** 8 alatt: megnézzük, hol akad el, nem levesszük.
- Korlát: azt nem mérjük, hányan jutnak a másolásig, mert az eszköz ígérete szerint semmi nem hagyja el a böngészőt.
- Költség: a működés ingyenes; a képek már megvannak.

## Az én döntéseim (szólj, ha másképp legyen)

6 csempe a dobozban 12 helyett · a képes útmutatók is kapnak dobozt · „AI” szó a magyar oldalon · a terméknevek az oldal keresőbeli leírásából is kikerülnek · a régi felület visszakapcsolható marad.

## Módosítás (12-18 este, a user kérésére): átgondolt kérdések

A felsorolt régi kérdéskészletet ez VÁLTJA FEL. Egyetlen forrás: `.superpowers/brainstorm/promptepito-elonezet/forras/` (`adat-a.js`, `adat-b.js`, `adat-c.js`, `app.js`, `stilus.css`).

- Az első kérdés mindig a helyzet (`mi`), a többi ehhez igazodik (`ag`); feladatonként 4–5 kérdés, 118 helyzet.
- Helyzetenként: saját példa (`phk`), kezdés/zárás (`kezdk`, `vegk`, `vegcs`), megjegyzés (`megj`), „Ajánlott” válasz (`AJ`), koppintható kezdések (`KE`), finomítások (`FI`, `FIH`; a harmadik elem egymást kizáró csoport).
- Rajzolt (SVG) csempe nincs: minden választás papírkép vagy fotó, a tárgyra vágva (`vag.mjs`). Eredetik: `forras/eredeti-kepek/`.
- A prompt-erő arányt mutat (4 vagy 5 kérdésből). Helyzetváltáskor az első megválaszolatlan kérdéshez ugrik.
- Ellenőrzés: `ell.mjs` (adat) + böngészős végigjárás minden helyzeten, mindkét módban; ezt a tesztet át kell vinni a `core/promptepito.test.js`-be.
