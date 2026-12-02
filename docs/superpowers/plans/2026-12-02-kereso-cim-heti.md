# Heti Bing-mért kereső-cím csiszolás (SEO 4. rész) — végrehajtási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hetente legfeljebb 3 angol cikkoldal, amely a Bingen sokszor megjelenik, de az átlagnál ritkábban kattintanak rá, új `<title>` + meta-leírást kap a valódi Bing-keresőszavakból; 3 hét után visszamérve, rosszabb eredménynél magától visszaáll.

**Architecture:** Tiszta logika a `core/kereso-cim.js`-ben (kiválasztás, értékelés, élő fej, őrszem, riport-sor), a pénzt költő futtató az `agents/kereso-cim/agent.js`-ben (Bing-lekérés, AI-hívás, fájlírás). Az élő kör a cikk `_meta.kereso.korok` tömbjében él; a build és a kimenet-őr EGY függvényt hív (`keresoFejOsszes`), amely a heti kört a 2. rész `_meta.seo` keresőfeje elé teszi. Kapcsoló `KERESO_CIM_BE = false` → bájtra a mostani fej.

**Tech Stack:** Node 24 ESM, `assert/strict` tesztek (`core/*.test.js`, `node core/run-tests.js`), Bing Webmaster JSON API, `core/ai-router.js` `ask()`.

**Spec:** `docs/superpowers/specs/2026-11-25-kereso-cim-design.md` (1–8. pont = 4. rész; 6.9 a 1. részben már kész).

## Global Constraints

- Kapcsoló: `export const KERESO_CIM_BE = false` az első feltöltéskor; bekapcsolás csak user-jóváhagyással, külön commitban.
- Ablak: az utolsó 4 teljes Bing-hét. A Bing-sor `Date` mezője a hét UTOLSÓ napja (a hét = Date−6 nap … Date).
- Jelölt: `/article/<slug>` (nem /hu/, /es/), ablakbeli megjelenés ≥ 100, átl. pozíció ≤ 10, kattintási arány < az angol cikkoldalak ablak-átlaga.
- Rangsor: elveszett kattintás = megj × (átlag − saját arány). Hetente legfeljebb 3 oldal.
- Kizárva: mérés alatt; 12 héten belül visszaállított; 8 héten belül „marad”-ra értékelt; nem élő slug; **ÚJ (12-02 döntés): az oldal mostani keresőfeje még nem élt végig az ablakban** (az ablak első hetének kezdete < `max(_meta.seo.optimised_at, élő kör at)`) — különben egy még le sem mért címet írnánk felül (anti-cél: pörgetés). Mérve 12-02: mind a 6 mai jelölt 11-27–29 között kapott v2-címet → az első valódi csere ~2027-01 eleje.
- Kapuk: `seoKapuk()` (core/seo-kapuk.js — hossz 25–60 / 120–158, ár, összehasonlítás, kattintásvadász, sablon, ígéret, márkanév) + a mostani élő fejjel nem egyezhet; `toUS()` javít. Bukás → 1 újrapróba a hibákkal → a következő jelölt.
- Értékelés: a csere hete után ≥ 3 teljes Bing-hét; ha ott megj < 100, vár, de legfeljebb 6 hétig a csere után. `uj_arany >= alap.arany` → `marad`, különben `visszaallitva`. Pozíció-mozgás > 1,5 → a riport jelzi („a helyezés is változott, az eredmény bizonytalan”).
- NEM változik: H1, cikkszöveg, og:*, twitter:*, JSON-LD, hu/es fej, „Frissítve”, sitemap lastmod (`valodiModositas()` nem nézi a `_meta.kereso`-t).
- Riport magyarul, csak ha történt valami; info-sorban TILOS az „elbukott”/„⚠️” (HIBA_JEL); valódi hiba (Bing-adat nem jött) ⚠️-tel, hetente egyszer.
- Nyilvános napló: csak slug + számok + új cím; kulcs SOHA.
- Költség: ≤ 3 oldal × ≤ 2 hívás / hét; agentName `seo` (Claude Haiku 5.5, a meglévő config-bejegyzés — modellkiosztás nem változik).
- Agentet NEM importálunk; a futtató `agents/kereso-cim/agent.js` (eltérés a spec 6.1 CLI-helyétől: a pénzt költő kód az agents/ alá tartozik, CLAUDE.md).

## Review Focus

1. A Bing-adatban az oldal URL-je `.html`-lel vagy záró `/`-rel jön → ugyanaz a slug (a `seo-vedett.js` CIKK regexe), nem két külön oldal.
2. Kör `meres` alatt a cikket átírják (upgrade/tény-ellenőrző) → a build az ígéret-kapun bukó kört NEM mutatja, hanem az előző élő kört / a 2. rész fejét; a heti futás `ervenytelen`-re állítja.
3. Bing-hiba / hiányzó kulcs → a hét NEM számít lefutottnak, az őrszem mégis ír (`at` + eredmény), a riport-hibasor hetente egyszer.
4. Az élő kör `visszaallitva` után egy KORÁBBI `marad` kör él tovább (nem az eredeti cím).
5. Kikapcsolt kapcsolónál a build fej-kimenete bájtra a mostani (`keresoFejOsszes` = `keresoFej`).

---

### Task 1: Tiszta logika — Bing-ablak, jelöltek, élő kör, értékelés

**Files:**
- Create: `core/kereso-cim.js`, `core/kereso-cim.test.js`
- Modify: `core/seo-vedett.js` (a `CIKK` regex és a `datum()` exportálása — egy igazság)

**Interfaces:**
- Produces (core/kereso-cim.js):
  - `KERESO_CIM_BE: boolean` (false)
  - `ablak(rows, hetek = 4) → { tol: number, ig: number, hetVegek: number[] }` — az adatban lévő utolsó `hetek` hét-vége; `tol` = legkorábbi hét-vége − 6 nap (00:00 UTC), `ig` = utolsó hét-vége.
  - `oldalStat(rows, { hetVegek }) → Map<slug, { megj, katt, poz }>` — `poz` megjelenéssel súlyozott `AvgImpressionPosition`.
  - `ELO = ['meres', 'marad', 'meres_nelkul']`; `eloKor(kereso) → kor | null` — a `korok` utolsó ELO státuszú eleme.
  - `eloFejKezdete(meta) → number` — `max(Date.parse(seo.optimised_at) || 0, Date.parse(eloKor(meta.kereso)?.at) || 0)`.
  - `jeloltek(rows, cikkek, { most }) → [{ slug, megj, katt, arany, poz, elveszett }]` — `cikkek` = `[{ slug, meta }]` (élő angol cikkek); a Global Constraints szűrői + rangsor; NEM vágja 3-ra (a futtató lép a következőre kapu-bukásnál).
  - `ertekel(kor, rows, { most }) → { dontes: 'var' | 'marad' | 'visszaallitva', ertekeles?: { tol, ig, megj, katt, arany, poz, at, ok } }`.
  - `szovegUjj(md) → string` — sha1 első 12 hex (CRLF→LF után).
- Consumes: `CIKK`, `datum` a `core/seo-vedett.js`-ből.

- [ ] **Step 1: Failing tesztek** (a seo-vedett.test.js mintájára: `t(nev, fn)`, `sor(slug, iso, megj, katt, poz)`, a 12-02-i valódi számokkal)
  - `ablak`: hét-végék 10-30…11-27 → `hetVegek` az utolsó 4 (11-06, 11-13, 11-20, 11-27), `tol` = 10-31 00:00 UTC.
  - `oldalStat`: `…/article/x.html` és `…/article/x/` ugyanarra a slugra összegződik; /hu/article/ kimarad.
  - `jeloltek` a 12-02-i adattal (Meet 1795/32/poz 5,0 · HF Spaces 1191/15/6,2 · Teams 319/3/7,8 · Stable Diffusion 1466/128 · kicsi 40/10), `optimised_at` 2026-10-01 → sorrend Meet, HF, Teams; Stable Diffusion (átlag feletti) és kicsi (megj < 100) nincs benne; poz 11-es oldal nincs benne.
  - Ugyanez `optimised_at: '2026-11-27T05:58:49Z'`-vel Meetnél → Meet NINCS a jelöltek közt (élő fej túl fiatal).
  - Kizárások: `korok:[{statusz:'meres'}]` → ki; `visszaallitva` 11 hete → ki, 13 hete → be; `marad` 7 hete → ki; `ervenytelen` → be; nem élő slug (nincs a `cikkek`-ben) → ki.
  - `eloKor`: `[marad A, visszaallitva B]` → A; `[]` / undefined → null.
  - `ertekel`: csere 11-01, 3 teljes hét után arány ≥ alap → `marad`; kisebb → `visszaallitva`; csak 2 teljes hét → `var`; 3 hét, megj 80, csere óta 4 hét → `var`; ugyanez csere óta 7 hét → döntés a meglévő adatból; pozíció-mozgás 2 → `ertekeles.ok` tartalmazza: „a helyezés is változott”.
- [ ] **Step 2:** `node core/kereso-cim.test.js` → FAIL (nincs modul).
- [ ] **Step 3:** Implementálás a fenti szignatúrákkal; a `seo-vedett.js` `CIKK` + `datum` exportja (a `vedettLista` viselkedése változatlan).
- [ ] **Step 4:** `node core/kereso-cim.test.js` és `node core/seo-vedett.test.js` → mind ✅.
- [ ] **Step 5:** Commit: `kereső-cím (SEO 4. rész) 1/4: Bing-ablak, jelöltek, értékelés — tiszta logika, kapcsoló KI`

### Task 2: Élő fej a buildben és a kimenet-őrben (egy igazság)

**Files:**
- Modify: `core/kereso-cim.js` (+ teszt), `website/build.js:1229`, `core/output-guard.js:169-188`

**Interfaces:**
- Produces: `keresoFejOsszes(meta, { lang, cikkMd, be = KERESO_CIM_BE }) → { cim, leiras } | null` — ha `be && lang === 'en'` és van `eloKor`, amelynek `igeretKapuk(kor.cim, cikkMd)` üres → `{ cim: kor.cim, leiras: kor.leiras }`; ha az élő kör bukik a kapun, a korábbi ELO kört próbálja (visszafelé); ha egyik sem → `keresoFej(meta, { lang, cikkMd })`.
- Consumes: `keresoFej`, `igeretKapuk` (core/seo-kapuk.js), `eloKor` (Task 1).

- [ ] **Step 1: Failing tesztek:** `be:false` → pontosan `keresoFej(...)` eredménye (valódi cikk-JSON-on a `content/articles/`-ból, az első 50 élő angol cikkre `deepStrictEqual`); `be:true`, élő kör → a kör címe; `lang:'hu'` → a `keresoFej` eredménye (null); élő kör ígéret-bukással (a cím egy, a cikkben nem szereplő eszközt említ) + korábbi `marad` kör → a korábbi; egyik sem → `keresoFej`.
- [ ] **Step 2:** FAIL.
- [ ] **Step 3:** Implementálás; build.js 1229. sor: `kereso: keresoFejOsszes(data._meta, { lang: 'en', cikkMd: body })`; output-guard 188. sor ugyanez (import a `./kereso-cim.js`-ből).
- [ ] **Step 4:** Tesztek zöldek; `node core/run-tests.js > <scratchpad>/tesztek.txt` → az összes zöld.
- [ ] **Step 5:** Build-próba scratchpad `buildpro…` másolatban + `node core/output-guard.js` → nincs SEO_FEJ_ELTER; 3 angol cikk `<title>`/description egyezik az élő oldaléval.
- [ ] **Step 6:** Commit: `kereső-cím 2/4: build + kimenet-őr egy függvényből (KI = bájtra a régi fej)`

### Task 3: Heti futtató — Bing, AI, körírás, őrszem, riport

**Files:**
- Create: `agents/kereso-cim/agent.js`
- Modify: `core/kereso-cim.js` (+ teszt): prompt-bemenet, őrszem, riport-sor, körkezelés

**Interfaces:**
- Produces (core): 
  - `korEllenorzes(kereso, cikkMd, { most }) → { valtozott: boolean }` — élő kör, ha `igeretKapuk` bukik → `statusz:'ervenytelen'`, `ertekeles.ok:'a cikk változott, a cím már nem fedezett'`; `meres` kör, ha `szoveg_ujjlenyomat !== szovegUjj(cikkMd)` → `statusz:'meres_nelkul'`, ok: „a tartalom is változott, a mérés nem tiszta” (a cím él tovább, de nincs értékelés; a `meres_nelkul` NEM zár ki a jelöltek közül).
  - `ujKor({ cim, leiras, alap, cikkMd, at }) → kor` (`statusz:'meres'`, `szoveg_ujjlenyomat`).
  - `bingKeresesek(queryRows, { hetVegek }, max = 15) → string[]` — az ablak sorai keresőszóra összegezve, megjelenés szerint csökkenő, `NAVIGACIO_RX` (core/seo-iro.js) szerinti navigációs kiszűrve.
  - `isoHet(most) → 'YYYY-Www'`; `orszem(regi, f, at) → { at, utolso_het, eredmeny, csere:[{slug,cim}], ertekeles:{marad,vissza,var}, hiba_het }`; `riportSor(o, ma) → string | null` — csak aznapi csere/értékelés/hiba: „🔎 Kereső-cím: N oldal új címet kapott a Bing-keresések alapján (pl. „…”) — 3 hét múlva visszamérem.” · „🔎 Kereső-cím visszamérve: ✅ N marad (a% → b%) · ↩️ M visszaállítva.” · „⚠️ Kereső-cím: a Bing-adat nem jött le — a héten kimaradt.” (`hiba_het`-tel hetente egyszer).
- Consumes: Task 1–2; `seoBemenet`, `seoPrompt`, `seoValasz` (core/seo-iro.js; a `keresesek` = `bingKeresesek`); `seoKapuk`, `withBrand` (core/seo-kapuk.js); `cimTag`; `toUS`; `ask`.
- Agent CLI: `node agents/kereso-cim/agent.js --heti [--perc 3]` (CI) · `--dry` (valódi Bing, ≤ 3 jelölt, AI-hívással, fájlt NEM ír; kiírja régi ↔ új cím/leírás) · `--dry --no-ai` · `--dry --nem-var-fejre` (csak előnézethez: a „fiatal élő fej” kizárást kihagyja).
- Futás sorrend (`--heti`): (0) `KERESO_CIM_BE` false → őrszem `eredmeny:'kikapcsolva'`, kilép. (1) `utolso_het === isoHet(most)` → `'már volt a héten'`. (2) Kulcs nincs → `'Bing-kulcs hiányzik'`. (3) GetPageStats; hiba → `'Bing-hiba'` (`utolso_het` NEM lép). (4) Minden élő angol cikkre `korEllenorzes`; minden `meres` körre `ertekel` → `marad`/`visszaallitva`. (5) `jeloltek` → sorban, amíg 3 csere nincs: GetPageQueryStats az oldalra → `optimalizal` (1 + 1 újrapróba, `seoKapuk` + a mostani élő fejjel nem egyezhet) → `ujKor` (`alap` = a jelölt ablakbeli számai) → írás a cikk `_meta.kereso.korok`-ba. (6) őrszem `utolso_het` lép, `'lefutott'`. Minden kilépésnél őrszem-írás `memory/kereso-cim.json`.

- [ ] **Step 1: Failing tesztek** a core-függvényekre: `korEllenorzes` két esete; `bingKeresesek` (összegzés, sorrend, `log in` kiszűrve, ablakon kívüli sor kimarad); `isoHet('2026-12-02')` = `'2026-W49'`; `riportSor` három sora + régi nap → null + az info-sorokban nincs „elbukott”/„⚠️”.
- [ ] **Step 2:** FAIL → **Step 3:** core-implementáció → **Step 4:** zöld.
- [ ] **Step 5:** Agent megírása; `node agents/kereso-cim/agent.js --dry --no-ai` → kiírja: ablak, átlag, jelöltek (ma várhatóan 0 a fiatal fej miatt, okkal). `--dry --no-ai --nem-var-fejre` → Meet, HF Spaces, Teams.
- [ ] **Step 6:** Commit: `kereső-cím 3/4: heti futtató (Bing → AI → kör), őrszem + riport-sor`

### Task 4: Bekötés — CI, IndexNow, riport, élő-őrszem

**Files:**
- Modify: `.github/workflows/auto.yml` (új lépés a „SEO — régi cikkek keresőcíme” után, `if: always()`, env: `BING_WM_API_KEY` + a SEO-lépés AI-kulcsai, `run: node agents/kereso-cim/agent.js --heti --perc 3 || true`; magyar fejkomment a többi lépés mintájára), `core/indexnow.js` (angol URL bejelentése, ha az élő kör `at`-je a FRESH_HOURS ablakban — az eddigi `bejelentesIdo` mellé), `core/daily-report.js` (riport-sor a 735. sor után + `'kereso-cim.json': 'kereső-cím (heti)'` a megálló-`at` térképbe), `core/indexnow` teszt + daily-report teszt.

- [ ] **Step 1: Failing tesztek:** indexnow: cikk régi `bejelentesIdo`-val, élő kör `at` 2 órája → az angol URL benne, a hu/es nem; 3 napja → nincs benne. daily-report: a `kereso-cim.json` szerepel a megálló-`at` térképben.
- [ ] **Step 2:** FAIL → **Step 3:** implementálás → **Step 4:** `node core/run-tests.js > <scratchpad>/tesztek.txt` mind zöld (a `ci-timeouts` teszt is: nincs új `timeout-minutes`).
- [ ] **Step 5:** Build-próba másolatban + kimenet-őr (változatlan fej, mert KI).
- [ ] **Step 6:** Commit + push: `kereső-cím 4/4: CI-lépés, IndexNow, riport (kapcsoló KI)`.
- [ ] **Step 7:** Előnézet a usernek: `--dry --nem-var-fejre` (≤ 3 AI-hívás, ~$0,003; utána `git checkout -- core/budget-state.json memory/ai-latency-guard.json`) → régi ↔ új cím/leírás + a mai 4 hetes Bing-számok, magyar magyarázattal; bekapcsolás (`KERESO_CIM_BE = true`, külön commit) csak user-jóváhagyás után. Memória + teendőlista frissítése.
