# Két eszköz-oldal: MI-asszisztensek | Kép, hang, videó és egyéb (2026-12-01)

## Miért
User 12-01: „a 4 új forrást pedig külön kéne rakni az llm modeleket és a másik oldalra az egyébb útmutatókat!” → „A” → „csináld! bízok benned!”.
A /tools csak LLM-asszisztenst mutathat (2026-08-17-i user-szabály); a nem-LLM eszközök útmutatói ma szétszórva vannak
(26 a /guides-on, 6 a /tools-on a Google/Apple/NVIDIA/Alibaba cég alatt).

## Célok
- Új lap: `/more-tools` (+ `/hu/more-tools`, `/es/more-tools`) — a nem-asszisztens ESZKÖZÖK útmutatói.
- A /tools és a /more-tools tetején két fül: „🤖 MI-asszisztensek” | „🎨 Kép, hang, videó és egyéb”; az aktív kiemelve.
- Besorolás az útmutató SAJÁT eszköze szerint: `kindOf(tool)`; üres eszköznél `kindOf(company)`.
- Szétosztás (egy helyen, build.js): cég ÉS eszköz nélkül → /guides · asszisztens → /tools · minden más → /more-tools.
  Invariáns: minden útmutató PONTOSAN egy lapon (őrszem: memory/guide-coverage-guard.json, `more` mező).
- /more-tools szekciói ESZKÖZÖNKÉNT (`#t-<slug>`), fajta-fejléc alatt (kindImage / kindData / kindOther), papírlapos fejléc
  „a nap eszközével”, eszközválasztó csempék, 1 hirdetés.
- Hub-link: 3+ útmutatós nem-asszisztens eszköz a cikkekben a `/more-tools#t-<slug>`-ra visz (asszisztensé marad `/tools#c-<cég>`).
- Sitemap + llms.txt + hreflang az új lapra; en/hu/es; nem angol lapon nincs angol mondat.

## Nem cél
- Menü-változás (az Eszközök menüpont a /tools-ra visz).
- A /tools `#c-<cég>` horgonyainak mozgatása.
- Új fajta (KINDS) bevezetése.

## Megközelítések
1. **Külön statikus lap saját URL-lel, a /tools építőjének mintájára (VÁLASZTOTT)** — user döntötte el (saját URL).
2. Egy lap, JS-fülek — elvetve: nincs saját URL, a keresőnek egy lap, a user saját címet kért.
3. `/tools/<valami>` alcím — elvetve: a `tools.html` mellett egy `tools/` mappa a Cloudflare Pages-en összeakadhat.

## Builderre hagyva
- A fül-sáv pontos CSS-e (a papírlapos dizájnhoz illő, mobilon egy sorban vagy tördelve).
- A lap címe/leírása/meta-szövegei mindhárom nyelven.
