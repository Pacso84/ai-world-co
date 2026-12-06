# Kreátor-sablonok a Promptépítőben — munkaterv (2026-12-06)

**Spec:** docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md — 2. fejezet, 3. pont („kreátor-sablonok a Promptépítőben”). A user a teljes programot 12-04-én jóváhagyta („MINDHÁRMAT”); 12-06: „folytassuk a munkát, amint minden kész, teszteljük”.

**Cél:** a meglévő Promptépítőben (/prompt-builder, core/ingyenes-eszkozok.js) egy második célkártya-csoport „Videókészítőknek” címmel, 3 sablonnal; a Kreátor-műhely 1. lépése a Promptépítőt rögtön a forgatókönyv-sablonnal nyitja (`?cel=script`). Minden a `KREATOR_MUHELY_BE` kapcsoló mögött (core/videovago-oldal.js, ma `false`) — a user a teljes műhellyel együtt teszteli és hagyja jóvá.

## Global Constraints
- A kapcsoló KI állapotában a Promptépítő lap kimenete bájtra azonos a mostanival (teszttel).
- Ár NINCS; összehasonlítás NINCS; lájk/megosztás/feliratkozás kérése a sablonokban NINCS (a zárómondat „természetes”, nem felhívás); platformszabály/platformfelület-leírás NINCS.
- hu/es lapon NINCS angol mondat. A sablonok kulcsai mindhárom nyelven azonosak.
- A meglévő 6 cél (`goals`) változatlan, és a `p.goals` tömböt NEM bővítjük (a pb-reel / pb-doboz / pb-buffer olvashatja) — a kreátor-célok külön kulcson: `kreatorGoals`, a csoport címe `kreatorH`.
- A lap JS-e ES5 (nincs `=>`, `let`, `?.`) — mint a meglévő promptépítő-szkript.
- Teszt-kimenet fájlba; helyben build SOHA (build-próba csak scratchpad „buildpro…” mappában); `npm run router-smoke` TILOS.

### Task 1: Kreátor-sablonok + `?cel=` mélylink (kapcsoló mögött)

**Files:**
- Modify: `core/ingyenes-eszkozok-szoveg.js` — `GOALS_KREATOR` (en/hu/es, lent szó szerint) + a `pb` szövegekbe `kreatorGoals: GOALS_KREATOR.<lang>` és `kreatorH`.
- Modify: `core/ingyenes-eszkozok.js` — `promptEpitoHtml(sz, { lp, hirdetes, kreator = false })`: ha `kreator`, a meglévő `.fx-goals` csoport ALATT egy második csoport (`<p class="fx-goals-h" id="pbKreatorH">` + `<div class="fx-goals fx-goals--kreator" role="group" aria-labelledby="pbKreatorH">`, ugyanaz a gomb-jelölés). A szkript: a kattintás-kezelő MINDEN `.fx-goals` csoporton működjön (ma `querySelector('.fx-goals')` — egyetlen csoport), az `aria-pressed` minden csoport gombjain egyszerre frissüljön; a cél-keresés a `goals` ÉS (ha van) a `kreatorGoals` listában. Mélylink: betöltéskor ha `location.search`-ben `cel=<id>` van, és az id egy kirajzolt gomb `data-goal`-ja → annak a gombnak a `click()`-je + `scrollIntoView({block:'center'})`; ismeretlen id → semmi. Az `adat.pb`-be `kreatorGoals` csak `kreator` esetén kerül.
- Modify: `website/build.js` — a Promptépítő lap építése `promptEpitoHtml(..., { ..., kreator: KREATOR_MUHELY_BE })`; a műhely-lap `pbHref`-je `${LP}/prompt-builder?cel=script` (a pontos Promptépítő-útvonal a buildből: `ESZKOZ_UTAK.pb`).
- Test: `core/ingyenes-eszkozok.test.js` bővítése.

**GOALS_KREATOR (szó szerint):**
```js
const GOALS_KREATOR = {
  en: [
    { id: 'script', label: '🎬 Short video script', desc: '30–60 seconds, ready to read', feladat: 'Write a script for a [30–60]-second video about [topic]. Start with one sentence that makes people stay in the first 2 seconds, then give the main point, and end with one natural closing line.', formatum: 'short lines I can read out loud, one sentence per line', hangnem: 'friendly and natural', hossz: 'short (under 150 words)' },
    { id: 'hooks', label: '🪝 Opening lines', desc: 'The first 2 seconds', feladat: "Give me 5 different opening sentences for a short video about [topic]. Each must be one short sentence that makes people want to keep watching, without exaggerating or promising something the video doesn't deliver.", formatum: 'a numbered list' },
    { id: 'caption', label: '📝 Post text', desc: 'Caption + title ideas', feladat: 'Write a short post text for my video about [topic]: 2–3 sentences on what the viewer will get, then 3 title ideas.', formatum: 'the post text, then the 3 titles as a list', hangnem: 'friendly and natural' }
  ],
  hu: [
    { id: 'script', label: '🎬 Videó-forgatókönyv', desc: '30–60 mp, felolvasható', feladat: 'Írj forgatókönyvet egy [30–60] másodperces videóhoz erről: [téma]. Kezdd egy olyan mondattal, ami az első 2 másodpercben ott tartja a nézőt, aztán jöjjön a lényeg, és zárd egy természetes mondattal.', formatum: 'rövid, hangosan felolvasható sorok, soronként egy mondat', hangnem: 'barátságos, természetes', hossz: 'rövid (150 szó alatt)' },
    { id: 'hooks', label: '🪝 Nyitómondatok', desc: 'Az első 2 másodperc', feladat: 'Adj 5 különböző nyitómondatot egy rövid videóhoz erről: [téma]. Mindegyik legyen egyetlen rövid mondat, ami miatt a néző tovább nézi — túlzás és olyan ígéret nélkül, amit a videó nem teljesít.', formatum: 'számozott lista' },
    { id: 'caption', label: '📝 Poszt-szöveg', desc: 'Leírás + címötletek', feladat: 'Írj rövid poszt-szöveget a videómhoz erről: [téma]. 2–3 mondatban írd le, mit kap a néző, alatta adj 3 címötletet.', formatum: 'a poszt-szöveg, alatta a 3 cím listában', hangnem: 'barátságos, természetes' }
  ],
  es: [
    { id: 'script', label: '🎬 Guion de vídeo', desc: '30–60 segundos, para leer', feladat: 'Escribe un guion para un vídeo de [30–60] segundos sobre [tema]. Empieza con una frase que haga que la gente se quede en los primeros 2 segundos, luego da la idea principal y termina con una frase de cierre natural.', formatum: 'frases cortas para leer en voz alta, una por línea', hangnem: 'cercano y natural', hossz: 'corto (menos de 150 palabras)' },
    { id: 'hooks', label: '🪝 Frases de inicio', desc: 'Los primeros 2 segundos', feladat: 'Dame 5 frases de inicio distintas para un vídeo corto sobre [tema]. Cada una debe ser una sola frase corta que invite a seguir mirando, sin exagerar ni prometer algo que el vídeo no cumple.', formatum: 'una lista numerada' },
    { id: 'caption', label: '📝 Texto del post', desc: 'Descripción + ideas de título', feladat: 'Escribe un texto corto para publicar mi vídeo sobre [tema]: 2–3 frases sobre lo que obtendrá quien lo vea y después 3 ideas de título.', formatum: 'el texto del post y debajo los 3 títulos en una lista', hangnem: 'cercano y natural' }
  ]
};
```
**kreatorH:** en `'For video creators'` · hu `'Videókészítőknek'` · es `'Para creadores de vídeo'`.

- [ ] **Step 1: Bukó tesztek** (`core/ingyenes-eszkozok.test.js`):
  - `promptEpitoHtml(sz)` (kreator nélkül) === a mostani kimenet (a meglévő tesztek + egy kifejezett „nincs fx-goals--kreator, nincs kreatorGoals a JSON-ban”).
  - `kreator: true` mellett mindhárom nyelven: pontosan 3 `data-goal` a kreátor-csoportban (`script`, `hooks`, `caption`), a csoportcím a nyelv `kreatorH`-ja, a 6 alapcél változatlan.
  - a 3 nyelv kreátor-céljainak id-listája azonos; hu/es `feladat`/`label`/`desc` egyike sem azonos az angollal; egyik sem tartalmaz árat (`core/ar-tilalom.js` mintája, ha van exportált ellenőrző) és nem tartalmaz lájk/megosztás/feliratkozás-kérést (en: like|share|subscribe|follow; hu: lájk|oszd meg|iratkozz|kövess; es: me gusta|comparte|suscríbete|sígueme).
  - a beágyazott szkriptben nincs `=>`, `let `, `?.`, és van `cel=` mélylink-kezelés; a kattintás-kezelés nem `querySelector('.fx-goals')`-hez kötött (több csoport).
  - a build forrásában a `kreator:` paraméter `KREATOR_MUHELY_BE`-ből jön, és a műhely `pbHref`-je `?cel=script`-tel végződik.
- [ ] **Step 2:** FAIL → **Step 3:** megvalósítás → **Step 4:** teljes tesztsor zöld (fájlba).
- [ ] **Step 5: Böngészős próba** a scratchpad build-másolatban (kapcsoló BE csak ott, `buildpro-sablon` mappa, helyi szerver): `/hu/prompt-builder?cel=script` → a forgatókönyv-gomb `aria-pressed=true`, a feladat-mező kitöltve, az első `[...]` kijelölve; egy alapcélra kattintva a kreátor-gomb `aria-pressed=false` lesz; ismeretlen `?cel=xyz` → nincs hiba a konzolban; 390 px-en nincs vízszintes túlcsordulás.
- [ ] **Step 6:** Commit `feat(pb): kreátor-sablonok a Promptépítőben + ?cel= mélylink (KREATOR_MUHELY_BE mögött)`; pull --rebase; push.
