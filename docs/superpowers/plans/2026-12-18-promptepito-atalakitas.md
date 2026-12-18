# Promptépítő átalakítása — munkaterv

> **Végrehajtás:** superpowers:executing-plans, egy munkamenetben, `promptepito-uj` ágon, külön worktree-ben. A lépések jelölőnégyzetesek.

**Cél:** képes csempés, kérdésenkénti Promptépítő en/hu/es nyelven a mostani címen, kapcsoló mögött, új útmutató-dobozzal.

**Felépítés:** a nyelvfüggetlen szerkezet és minden képernyő egy tiszta, ES5-ös függvényben él (`pbMag`), amelynek FORRÁSA kerül az oldalba (mint az `eszkozMag`), így a Node-teszt és a böngésző ugyanazt futtatja. A DOM-réteg (`pbKliens`) csak eseményt köt. A szöveg külön fájl, nyelvenként azonos szerkezettel.

**Spec:** `docs/superpowers/specs/2026-12-18-promptepito-atalakitas-design.md`

## Globális megkötések

- Böngészőkód: ES5 (nincs `=>`, `let`, `?.`, sablon-szöveg), nincs hálózati hívás.
- URL-be és `history.state`-be csak feladat-azonosító és sorszám kerül, beírt szöveg soha.
- Az eszközben, a leírásában és a dobozban nincs terméknév, ár, készüléknév, lájkkérés.
- hu/es oldalon nincs angol mondat; magyarul „AI”, nem „MI”.
- `PB_UJ_BE=false` → a `/prompt-builder` és az útmutatók kimenete bájtra a mostani.
- Egy H1, egy hirdetés; minden `<img>` nem üres alttal (kimenet-őr IMG_ALT_HIANY).
- Régi `?cel=` azonosítók: email, summary, explain, plan, ideas, fix, script, hooks, caption.

## Átnézési fókusz (mindegyikre teszt a saját feladatában)

1. A telefon „Vissza” gombja kérdés közben → az előző kérdés, megmaradt válaszokkal (2. feladat).
2. Nagyon hosszú vagy `"""`-t tartalmazó beillesztett szöveg → csonkítatlan prompt, az élő nézet rövidít (1. feladat).
3. Hibás mélylink (`?cel=xx&v=99`, `%E0%A4%A`) → kezdőlap, hiba nélkül (1–2. feladat).
4. Feladatváltás félúton → az előző feladat válasza nem szivárog át (1. feladat).
5. Saját szövegben személyes adat → figyelmeztetés; gyári választásokra soha (1. feladat).

## Feladatok

### 1. Motor és szöveg
**Fájlok:** `core/promptepito-szoveg.js` (`PB_SZ = {en,hu,es}`), `core/promptepito.js` (`PB_UJ_BE`, `PB_DOBOZ_UJ_BE`, `pbMag()`), teszt: `core/promptepito.test.js`.
**Felület:** `pbMag()` → `{ SZERK, uj(o), kerdesek(T,S), epit(T,S), kezdo(T,S), kerdes(T,S), veg(T,S,pii), valaszt, beir, finom, kovetkezo, kihagy, ugrik, melylink(T,cel,v,kreator) }`.
- [ ] Teszt: 12 feladat + saját × 3 nyelv × mindkét mód → kész, azonos prompt, nincs `undefined`; azonos szerkezet; tiltott szavak; átnézési fókusz 2–5.
- [ ] Bukik (nincs modul) → megírás → zöld → commit.

### 2. Oldal
**Fájlok:** `core/promptepito.js` (`promptEpitoUjHtml(T, sz, {lp, hirdetes, kreator})`, `pbKliens`), `core/ingyenes-eszkozok.js` (KOZOS_JS, jsonBe, ATADAS_KULCS exportja), `website/build.js` (buildPromptBuilderPage, képmásolás, /prompts kártya), `website/assets/style.css` (`.pbu-`), `website/assets/pb/*.webp`.
- [ ] Teszt: ES5, nincs fetch, egy H1, egy hirdetés, alt mindenhol, képek léteznek és átmásolódnak, kapcsoló KI → régi függvény; a „Vissza” gomb élőben, böngészőben.
- [ ] Bukik → megírás → zöld → commit.

### 3. Útmutató-doboz
**Fájlok:** `core/pb-doboz.js` (`pbDobozFajta(g)` → `'email'|'image'|'goals'|''`, `pbDobozUjHtml(T, href, fajta)`), `website/build.js` buildGuidePage, stílus; teszt: `core/pb-doboz.test.js`.
- [ ] Teszt: a három fajta valódi slugokkal, 6 csempe + 1 link, csak `g-` osztály, linkek érvényes mélylinkek, KI → a régi doboz.
- [ ] Bukik → megírás → zöld → commit.

### 4. Ellenőrzés és bemutató
- [ ] Teljes tesztkészlet; build-próba scratchpad-másolatban BE kapcsolóval + `node core/output-guard.js`; megnézés 360/390 px-en és gépen, 3 nyelven, sötét módban.
- [ ] Előnézet a usernek → „igen” után a két kapcsoló BE → push.

## Módosítás (12-18 este, a user kérésére): átgondolt kérdések

A felsorolt régi kérdéskészletet ez VÁLTJA FEL. Egyetlen forrás: `.superpowers/brainstorm/promptepito-elonezet/forras/` (`adat-a.js`, `adat-b.js`, `adat-c.js`, `app.js`, `stilus.css`).

- Az első kérdés mindig a helyzet (`mi`), a többi ehhez igazodik (`ag`); feladatonként 4–5 kérdés, 118 helyzet.
- Helyzetenként: saját példa (`phk`), kezdés/zárás (`kezdk`, `vegk`, `vegcs`), megjegyzés (`megj`), „Ajánlott” válasz (`AJ`), koppintható kezdések (`KE`), finomítások (`FI`, `FIH`; a harmadik elem egymást kizáró csoport).
- Rajzolt (SVG) csempe nincs: minden választás papírkép vagy fotó, a tárgyra vágva (`vag.mjs`). Eredetik: `forras/eredeti-kepek/`.
- A prompt-erő arányt mutat (4 vagy 5 kérdésből). Helyzetváltáskor az első megválaszolatlan kérdéshez ugrik.
- Ellenőrzés: `ell.mjs` (adat) + böngészős végigjárás minden helyzeten, mindkét módban; ezt a tesztet át kell vinni a `core/promptepito.test.js`-be.
