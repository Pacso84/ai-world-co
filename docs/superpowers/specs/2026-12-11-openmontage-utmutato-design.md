# OpenMontage-útmutató (haladóknak) — rövid terv

**Dátum:** 2026-12-11 · **Jóváhagyva:** user, 12-11 („mehet!”) · Előzmény: 2026-12-04-kreator-muhely-vago-design.md (2. pont)

## Cél és miért
A /creators „Haladóknak” doboza (core/videovago-szoveg.js `haladok`) most link nélkül írja, hogy MI-ügynökökkel teljes
videó is készíthető. Kapjon egy valódi, forrásból írt útmutatót, amelyik végigvisz az első videón.
A user 12-04-én mindhármat kérte (böngészős vágó · OpenMontage-útmutató · többi eszköz); a forrást rám bízta.

## Célok / nem célok / anti-célok
- Cél: 1 útmutató, a meglévő útmutató-gyárral (CI), en + hu + es; a doboz linkje rá, 3 nyelven.
- Nem cél: kézzel írt lap; több OpenMontage-útmutató; a fizetős szolgáltatók (FAL, Kling, ElevenLabs…) bemutatása.
- Anti-cél: ár/költségbecslés a szövegben (a README-ben van „~$1–$3” — ÁR-TILALOM); kitalált parancs/menü;
  telefonos olvasónak úgy tálalni, mintha telefonon menne (asztali, fejlesztői szintű eszköz).

## Korlátok
- Forrás: a projekt saját README-je (github.com/calesthio/OpenMontage, AGPL-3.0), gépileg olvasható (12-11: raw 200, 44 KB;
  van README_es.md is). Ugyanaz a minta, mint az Upscayl GitHub-wikije (core/sugo-index.js, 12-01).
- Útmutató csak súgóból (súgó-horgony + hitelességi bíró a súgó szövegével).
- Előfeltételek a README szerint: Python 3.10+, FFmpeg, Node.js, git, MI-kódolóasszisztens (Claude Code, Cursor, Copilot, Windsurf, Codex).

## Megközelítések
1. **Útmutató-gyár + README mint súgóforrás + 1 kézi téma (VÁLASZTVA)** — a meglévő biztosítékok (súgó-horgony, bíró,
   ár-tilalom, fordítás, H1, kimenet-őr) mind érvényesek; kis kódváltozás.
2. Kézzel írt statikus lap a /creators alatt — megkerülné a „csak súgóból” szabályt és a gépi őröket. Elvetve.
3. Csak GitHub-link a dobozban — az olvasót nem viszi el az első videóig. Elvetve.

## A döntött rész
- Új súgóforrás: OpenMontage README (rögzített lista: README.md; ha a gyár igényli, AGENT_GUIDE.md nem kell — a felhasználói út a README).
- 1 téma a guides/guide-topics.json-ba: „az első magyarázó videó OpenMontage-dzsal, fizetős kulcsok nélkül” — a README
  „Quick Start” + „What You Get With Zero API Keys” + „Try These Prompts / Zero keys needed” része.
- A megjelenés után a `haladok` doboz linket kap az útmutatóra (en/hu/es), élesítés előtt előnézet.

## A megvalósítóra hagyva
- A súgó-index pontos forrásformája (`cikkek` rögzített lista vagy GitHub-blob), az eszköz-csip / eszköz-fajta
  (tool-links.json, tool-kinds → /more-tools), a téma mezői a guide-topics.json mintája szerint.
- A doboz-link bekötése: csak ha az útmutató publikált (slug ismert) — addig a doboz változatlan.

---

## ⏸️ DÖNTÉS 12-11 (a jóváhagyás UTÁN, új tények alapján): B — PARKOL
A munkaterv írása közben kiderült:
1. A repó költözött: github.com/calesthio/OpenMontage → **github.com/OpenMontageInc/OpenMontage** (87 ezer ★, AGPL-3.0).
2. A csapat hivatalos webhelye (www.openmontage.video) ma az **OpenMontage Studio**-ról szól: külön, NEM nyílt forrású asztali
   program (Windows/Mac, fejlesztői telepítés nélkül), **privát alfa, várólistával**; a média OpenMontage-kredittel is készülhet.
   A saját GYIK-jük szerint a nyílt forrású OpenMontage „fejlesztőknek szóló eszközkészlet”.
3. A súgóolvasó (core/elakadas-gen.js cikkSzoveg) lapról max. 6000 karaktert vesz ki; a README-ben a Quick Start ~10 800., a
   „Zero API Keys” ~16 300. karakternél kezdődik → a mai kóddal a gyár a lényeget nem látná (szakasz-kivágás kellene).

A user 12-11-én a **B** utat választotta: NEM írunk most útmutatót. Ha a Studio nyilvános lesz (nincs várólista), a hivatalos
útmutatóiból (www.openmontage.video/guides/ — pl. set-up-openmontage-studio, ai-explainer-video; 2,8–4,6 ezer kar., a mai
olvasó gond nélkül kiszedi) írunk egyet — akkor új rövid terv (forrás-jóváhagyás: a webhely /guides/ része; a marketing-jellegű
„…-alternative” lapok NEM forrás — ÖSSZEHASONLÍTÁS TILOS). Addig a /creators „Haladóknak” doboza változatlan.
Havi ellenőrzés: www.openmontage.video/faq/ — „private alpha” / „waitlist” szerepel-e még.
