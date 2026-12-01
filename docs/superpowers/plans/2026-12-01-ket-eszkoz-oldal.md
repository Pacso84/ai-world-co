# Két eszköz-oldal — megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native; user: „csináld! bízok benned!”).

**Goal:** /tools = csak asszisztens-ESZKÖZ útmutatói; új /more-tools = minden más eszközé; két fül mindkét lapon.
**Architecture:** egy tiszta döntő modul (`core/eszkoz-lap.js`) mondja meg, melyik lapra és melyik horgonyra tartozik egy útmutató; a build.js `buildToolsPage` paramétert kap (`mod: 'tools'|'more'`), a szétosztás, a hub-link, a sitemap és az llms.txt ugyanabból a modulból dönt.
**Tech Stack:** Node ESM, saját tesztfuttató (`node core/<x>.test.js`).
**Spec:** docs/superpowers/specs/2026-12-01-ket-eszkoz-oldal-design.md

## Global Constraints
- Ismeretlen eszköz SOHA nem asszisztens (`kindOf` → other).
- `/tools#c-<cégslug>` horgonyok nem mozdulnak; /more-tools horgonya `#t-<eszközslug>` (`companySlug(tool)`).
- Oldalanként pontosan EGY `hirdetesBlokk(` hívás a `buildToolsPage`-ben (core/ads.test.js mintája: `brandRow + hirdetesBlokk(HIRDETES, LANG) + sections`).
- Nem angol lapon nincs angol mondat (core/sablon-nyelv.test.js); en/hu/es szövegek a build.js nyelvi táblájába.
- Helyben build/deploy SOHA; build-próba csak scratchpad „buildpro” másolatban + `node core/output-guard.js`.

## Review Focus
- Útmutató eszköz NÉLKÜL, de asszisztens céggel (pl. Google | -) → /tools, a cég-horgonyra.
- Asszisztens cég, nem-asszisztens eszköz (Google Photos, Upscayl/NVIDIA) → /more-tools, NEM /tools.
- Cég és eszköz nélkül → /guides (változatlan).
- Hub-link nem-asszisztens 3+ útmutatós eszköznél → `/more-tools#t-<slug>`, és ez a horgony TÉNYLEG létezik a lapon.
- Egy útmutató sem marad lap nélkül / két lapon (őrszem `more` mezővel).

---

### Task 1: `core/eszkoz-lap.js` + teszt
**Files:** Create `core/eszkoz-lap.js`, `core/eszkoz-lap.test.js`
**Produces:**
- `utmutatoLapja({company, tool}) → 'guides'|'tools'|'more'` — eszköz van: `kindOf(tool)==='assistant'` → tools, különben more; eszköz nincs, cég van: `kindOf(company)` szerint ugyanígy; egyik sincs → guides.
- `lapKulcs(guide, lap) → string` — tools: a cég (alias: Perplexity AI→Perplexity, Suno→Suno.ai); more: az eszköz, üresnél a cég.
- `MORE_UT = 'more-tools'`.
- [ ] Teszt: a Review Focus első három esete + Midjourney→more + ChatGPT/OpenAI→tools; valódi adat: content/articles minden útmutatója pontosan egy lapra esik, a Google Photos-útmutatók 'more'.
- [ ] Implementáció, teszt zöld, commit.

### Task 2: build.js — szétosztás, két lap, fülek, hub, sitemap, llms
**Files:** Modify `website/build.js` (buildToolsPage ~2099, buildGuideLinks hub ~3165, szétosztás ~3890, írás ~3931, sitemap ~4015, llms ~4118, nyelvi táblák ~273/284/292), `website/assets/style.css` (fül-sáv), `core/ads.test.js` ha kell.
- [ ] Szétosztás `utmutatoLapja`-val: generalGuides / companyGuides / moreGuides; őrszem `more` mezővel és a három összegével.
- [ ] `buildToolsPage(guides, counts, mod='tools')`: csoportkulcs `lapKulcs`; horgony-előtag `c-`/`t-`; glyph more-módban: eszköz-logó → cég-logó → monogram; cím/lead/meta/pagePath/jsonld módonként (`moreTitle`, `moreTag`, `moreMetaDesc`, pagePath `more-tools.html`); fül-sáv (`tabAssistants`, `tabMore`) a fejléc után, aktív `aria-current="page"`.
- [ ] Hub: asszisztens → `/tools#c-<cég>` (mint eddig); 'more' lapú eszköz 3+ útmutatóval → `/more-tools#t-<slug>`.
- [ ] Írás `more-tools.html`; sitemap `${lp}/more-tools`; llms.txt főszakaszába egy sor.
- [ ] Tesztek: `node core/run-tests.js` zöld; build-próba scratchpad-másolatban + output-guard; az élő-előnézet Chrome-ban asztali + 390 px.
- [ ] Commit, push (user jóváhagyta: „csináld!”), CI után élő ellenőrzés cache-busterrel.
