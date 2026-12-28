# Hat Reel-kinézet felváltva (2026-12-28)

**Miért:** a user szerint a Facebook-Reelek egyformák, tömegtermék-hatásúak. 12-27 óta minden videó egyetlen elrendezést kapott (core/egyseges-reel.js), előtte csak a papír ment.
**User-döntés:** „igen, mehet mind a hat kinézet felváltva, élesítsd! de mind motion dizájn legyen”.

## Megközelítések
- **A) Hat külön kinézet, naplózott forgatással — VÁLASZTVA.** Más elrendezés, szín és mozgás; 6 × 3 színváltozat.
- B) Egy elrendezés, sok szín: olcsóbb, de a szerkezet ugyanaz marad, így továbbra is egyformának látszik.
- C) Véletlen választás: az újragyártott videó mást kapna, és két szomszéd egyforma lehetne.

## Felépítés
- `core/reel-forgatas.js`: kapcsoló (`VILAG_BE`), kiosztás, napló (`memory/reel-vilag.json`). A legrégebben használt kinézet jön; az előző három kimarad.
- `core/reel-vilagok.js`: orias, chat, cetli, figura, foto, nyugta; a csalás-Reel külön kinézete a riaszto.
- `core/egyseges-reel.js`: a tartalom (kérés / lépések / kártyák); `alkalmasVilagok`, `vilagJelenet`.
- A csevegéshez bemásolható kérés, a teljes képhez borító vagy képernyőkép kell; a figura jelenetei: `shared/reel-figura` (MI-kép, „AI” jel a kockán).
- Hiba esetén: óriásbetűs kinézet a kártyákból.

## Nem cél
A képes posztok és a heti híradó kinézete nem változik.
