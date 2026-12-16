# Videóvágó-Reel a Promptépítő-Reel sávjában — rövid terv (2026-12-16)

**Miért:** a /video-cutter és a /creators 12-07 óta él, de 12-03…12-15 között 0 látogatója volt; a Promptépítő ugyanebben
az időben 16-ot kapott, miután Reel kezdte hirdetni (előtte 0). User 12-16: „oké csináld! ha szerinted ez így jó akkor oké!”

**Cél:** a vágó oldala kapjon belépőket. **Nem cél:** több poszt, új ütemező, új Make-forgatókönyv.

**Megközelítések:** A) a Promptépítő-Reel sávja felváltva a két eszközé (VÁLASZTVA) · B) főoldali kártya (a belépők >90%-a
cikkre érkezik) · C) nagyobb doboz a videós útmutatókban (már van alul link; 35 belső kattintás / 14 nap az egész oldalon).

**Hogyan**
- `core/vago-reel.js`: 3 nyitás (hosszú csendek · nincs felirat · zajos hang), 4 tábla, ~15 mp; saját háttérképek: website/assets/promo/vago/.
- `core/pb-reel.js` a sáv gazdája: `reelTema(n)` — páros sorszám Promptépítő, páratlan Videóvágó. Egy `n` számláló, egy szünet, egy jelölés.
- Kapcsoló: `VAGO_REEL_BE` (alapból KI → minden a régi). Élesítés a mintavideó user-jóváhagyása után.
- Csatornák: Facebook (Make), TikTok (videó), Threads (link) — a mostani út, ugyanaz a küldő.

**Szabályok:** csak valódi képesség (core/videovago-szoveg.js), „beta” a leírásban, ár nincs, lájk/megosztás-kérés nincs, MI-jelölés kötelező.

**Siker:** 2–3 hét múlva a /video-cutter + /creators BELÉPŐI (traffic-log); ha ~0 marad → VAGO_REEL_BE=false, a sáv vissza a Promptépítőé.
