# „Kell-e MI-címke?” segítő — rövid terv (2026-12-08)

## Miért
A user 12-07-én rám bízta a Kreátor-műhely következő lépését; 12-08: „a mi címke kikapcsolható legyen az mehet. Csináld!”
Időszerű: a Meta 2026-12-02 óta a jelöletlen, valósághű MI-tartalmat (és esetenként a profilt) kiveheti az ajánlásokból;
a forgalmunk ~82%-a Facebook. A 12-04-i kutatásban az 5. helyen (nincs ingyenes, dedikált versenytárs).

## Cél / nem cél / anti-cél
- Cél: egy kérdés („Mit csinált az MI a posztodban?”) → három platform (Facebook és Instagram · TikTok · YouTube)
  ítélete egyszerre: ✅ kell címke / ➖ nem kell / ❔ a hivatalos oldal nem mondja ki — indokkal, „hogyan jelöld”,
  „ha kihagyod” és forráslinkkel.
- Nem cél: jogi tanácsadás, EU AI Act-elemzés (később, külön forrással), további platformok, OpenMontage (parkol).
- Anti-cél: kitalált felület (gombnév) — ahol nincs olvasható hivatalos lépéssor (Meta), azt kimondjuk, nem találgatunk;
  „valószínűleg” ítélet — ami a forrásban nincs kimondva, az ❔.

## Források (user-jóváhagyás 12-08, gépileg olvasva 12-08)
- YouTube: support.google.com/youtube/answer/14328491 (lista: kell / nem kell; „AI use” az „Attributes” alatt)
- TikTok: tiktok.com/creator-academy/en/article/ai-generated-content-label (kell / nem kell; lépések fotóra, videóra)
- Meta: about.fb.com/news/2024/04/metas-approach-to-labeling-ai-generated-content-and-manipulated-media/ (2026-12-02-i frissítés)
  — a facebook.com/help, help.instagram.com és a transparency.meta.com JS-héj, gépileg nem olvasható.

## Megközelítések
1. **Statikus lap, CSS-es választó (rádiógomb + :checked) — VÁLASZTOTT.** JS nélkül is működik (FB-app belső böngésző),
   nincs letöltés, nincs tárolás; a 9×3 kártya a buildben készül, a választás csak megmutatja.
2. JS-es kérdőív több kérdéssel — több kód, a FB-appban kockázatosabb; a döntéshez egy kérdés elég.
3. Útmutató-cikk a gyárral — nem döntéssegítő, és a cikk-gyár súgó-horgonyos útja más célra van.

## Felépítés
- `core/mi-cimke-szoveg.js` — három nyelv szövege + az ítélet-tábla (helyzet × platform), `ELLENORIZVE` dátum, források.
- `core/mi-cimke-oldal.js` — `MI_CIMKE_BE` (alap: false), `MI_CIMKE_UT = 'ai-label'`, `miCimkeHtml(sz, {lp, hirdetes})`.
- `website/build.js` — a lap, a sitemap-sor és a műhely 8. lépésének gombja CSAK `MI_CIMKE_BE` mellett.
- Szabályok: papírlapos fejléc · 1 H1 · 1 hirdetés az eszköz ALATT · ár, összehasonlítás, „lájkolj” nincs · a nem angol lapon
  nincs angol mondat (a platform angol felületi szavai idézőjelben, „angol felületen” jelzéssel) · 🧪 próbaverzió-jelzés.
- Élesítés: előnézet (helyi build, 390 px) → user „igen” → `MI_CIMKE_BE = true`.
- Karbantartás: a platformok havonta változtatnak → havi újraellenőrzés (teendőlista), a lapon „Ellenőrizve: <dátum>”.
