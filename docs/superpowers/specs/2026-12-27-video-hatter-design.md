# Videó-háttércsere a szerkesztőben — terv (2026-12-27)

Alap: `2026-12-17-kreator-szerkeszto-design.md` 6.3 (jóváhagyva 12-17). Ez a doksi azt pontosítja a 12-27-i mérés után.
Mérés: `memoria/reports/video-hatter-kapu/EREDMENY.md` (asztali + valódi telefon).

## 1. Miért és kinek
A user a videóban is háttércserét kért (12-17). Célközönség: kezdő, aki telefonnal vagy webkamerával magát veszi fel, és
rendetlen vagy zavaró a háttere. Siker: bekapcsolja, azonnal látja, letölti; magyarázat és feltöltés nélkül.

**Cél:** az ember mögötti háttér elmosása, egy színre vagy saját képre cserélése, élő előnézettel, ugyanígy a kész MP4-ben.
**Nem cél:** tárgy vagy állat körbevágása; tárgytörlés videóból; mozgó (videó) háttér; átlátszó videó; kézi maszk-ecset.
**Anti-cél:** technikai választás a látogatónak („melyik modell?”); letöltés kérés nélkül; csendben elrontott videó.

## 2. Megközelítések
| Út | Előny | Hátrány |
|---|---|---|
| 1. Csak a kicsi felismerő (0,25 MB) | gyors, mindenhol fut | foltok az ember körül, félig megtartott tárgyak |
| **2. Nagy (16,4 MB), tartaléknak a kicsi — USER VÁLASZTÁSA 12-27** | tisztább szélek, a szerkesztő magától dönt | nagyobb első letöltés |
| 3. MODNet kockánként (a fotó mód modellje) | legszebb haj | kb. 1,1 mp kockánként → 1 perc videó kb. 33 perc: kiesett |

## 3. Amit a látogató lát
Új eszköz a „Kép” után: **🖼 Háttér** (saját rovatszín, mini-előkép, ikon — a meglévő eszközök mintájára), alapból **Ki**.

    🖼 Háttér                         [ Ki | Elmosás | Szín | Saját kép ]
    Elmosás:    Erősség  ───●────
    Szín:       ● ● ● ● ● ●  [ egyéni ]
    Saját kép:  [ Kép kiválasztása ]   (kitölti a képet, a felesleg középről levágva)
    Csak emberrel működik jól. A kézben tartott tárgy eltűnhet.
    Első alkalommal 4–19 MB-ot tölt le (telefonon általában 4), utána gyorsabb.

- Mért letöltés tömörítve: nagy modell 15,1 + motor 3,4 = 18,5 MB; csak a kicsivel 3,6 MB (a build ellenőrizze újra).
- Bekapcsoláskor „Letöltés… X%”, majd az álló kocka azonnal frissül. Addig az eredeti kép látszik.
- ◫ alatt az eredeti háttér látszik; ↶ ↷ működik; a „Ki” megjegyzi a beállításokat (mint a Kép eszköznél).
- Ha a mintakockákon nincs ember: „Nem találtam embert a videóban.” A beállítás marad, a látogató dönt.
- Letöltés előtt becslés, ha 1 percnél hosszabb lesz: „Kb. N perc, hagyd nyitva ezt a lapot.”
- A fotó módéval egyező figyelmeztetés: ha valódi emberről vagy eseményről szól, jelölje a posztban.
- 3 nyelv; hu/es lapon nincs angol mondat; a gyártó neve nem jelenik meg a gombokon (csak a licenc-sorban).

## 4. Működés
- **Motor:** `@mediapipe/tasks-vision` **0.10.35 rögzítve** (az 1.x használati adatot küld), változatlan fájlok saját tárhelyről
  (`website/assets/free/vago/lib/mediapipe/`: bundle, wasm-betöltő, wasm, két modell, LICENSE, NOTICE). A nagy fájlok
  a NEM verziózott `/assets/free/vago/lib/…` címről jönnek, hogy egy kódfrissítés miatt ne töltődjenek le újra.
- **Választás (12-27, a telefonos mérés után):** MINDIG a kicsi modell töltődik először, és kb. 10 próbakockán mérjük. Ha videókártyával
  a középérték ≤ 15 ms (asztali gép: 9, Redmi: 26), akkor a nagy is letöltődik és átveszi a helyét; ha az hibázik vagy 60 ms felett
  van, marad a kicsi. Így a telefon nem tölt le 15 MB-ot feleslegesen. A nagyot videókártya nélkül SOHA nem futtatjuk.
  A döntés az oldal bezárásáig érvényes.
- **Egy kocka útja:** eredeti kocka → 256×256 maszk → képjavítás a kockán → háttér összerakása → felirat. A maszk mindig az
  eredeti kockából készül; a képjavítás a saját háttérképet nem változtatja.
- **Összerakás** (új `hatter-rajz.js`, WebGL): a maszk élkövető nagyítása; kis elszigetelt foltok kiszűrése; időbeli simítás a
  villogás ellen, ami vágásnál és ugrásnál ÚJRAINDUL; az elmosás az ember nélküli háttérből készül (nincs árnyék körülötte),
  kétlépcsős Gauss-szűrővel (a próba rácsmintája nem maradhat).
- **Egy közös modul** az előnézetnek és a letöltésnek (mint `kepjavito.js`), hogy a kész videó az előnézetet kövesse.
- **Előnézet:** ha egy kocka nem fér bele, a maszk ritkábban frissül, a videó és a hang nem akad.
- **Hiba:** ha a háttér letöltés közben végleg kiesik, a kész videó nem készül el csendben eredeti háttérrel: érthető hibaüzenet,
  mint a `NINCS_KEPJAVITO` esetén. WebGL nélkül az eszköz látszik, de magyarázattal tiltva.
- Fájlváltásnál és „Ki”-nél a modell memóriája felszabadul (`close()`).

## 5. Adatvédelem, jelölés, licenc
- A kép és a videó nem hagyja el az eszközt. Teszt: a csomagban nincs `odml.pa.googleapis.com` / `mediapipeLogger`; böngészős
  próbában 0 külső kérés. Lenyomat (SHA-256) minden könyvtár- és modellfájlra.
- MP4-megjegyzés: „Background edited with AI · aiworldhq.com”; felirattal együtt mindkét mondat.
- `/privacy` és a lap ígéret-szövege: az új modell a saját oldalunkról töltődik. Licenc: mindkét modell Apache-2.0 (a kicsi 12-17-én,
  a nagy 12-27-én ellenőrizve a hivatalos modellkártyán); a licenc-sor kiegészül.

## 6. Kapcsoló és kódhelyek
`VIDEO_HATTER_BE=false` (core/szerkeszto-oldal.js): kikapcsolva a lap kimenete bájtra a mai. Érintett: `szerkeszto-oldal.js`,
`videovago-szoveg.js`, `szerkeszto-mag.js` (beállítás + üresség-vizsgálat), új `hatter-panel.js` / `hatter-maszk.js` /
`hatter-rajz.js`, bekötés: `szerkeszto.js` (állapot, renderKulcs), `elonezet.js`, `kodolo.js` (csak a rácsos úton).

## 7. Sorrend és elfogadás
0. ✅ **Telefonos kapu, 12-27 (user Redmi):** 1 perces 1080p videó a kicsivel 2,5 perc (≤ 5 → mehet), a naggyal 6,4 perc (telefonon nem).
   Csúcsmemória kb. 470 MB lap + 700 MB videókártya-folyamat.
1. Összerakó + maszk-modul, valódi mozgó felvételen nézve (villogás, haj, kéz). 2. Panel + előnézet. 3. Letöltés + jelölés.
4. Átnézés, közös előnézet a usernek (gép + 390 px + Redmi) → „igen” → kapcsoló BE.
- Tesztek: tiszta függvények Node-ban (modellválasztás, foltszűrés, simítás újraindulása, megjegyzés); oldalteszt 3 nyelven;
  böngészős próba: előnézet ↔ letöltött kocka egyezik, nincs fekete kocka, 0 külső kérés, minden régi teszt zöld.

## 8. Kockázatok
- Mozgó videón a minőség MÉG NINCS mérve (csak állóképből készült klipen). Ha villog: erősebb simítás, különben a user dönt.
- Telefonos memória és iPhone: az iPhone-hoz nincs mérőeszköz (vállalt kockázat, mint eddig).
- A nyilvános tár kb. 28 MB-tal nő (egyszeri).

- A nagy modell kártyája szerint ellenfényben, gyors mozgásnál, zajos képen romlik, és a legsötétebb bőrtónusoknál pontatlanabb
  (68% a 77%-os átlaghoz képest) → a próbafelvételek között legyen ellenfényes, gyors mozgású és sötét bőrű szereplő is.

## 9. Claude döntései (a user felülírhatja)
Az eszköz neve „Háttér”; 6 kész szín + egyéni; a saját kép kitölt és középről vág; a képjavítás nem hat a saját háttérképre;
a modellválasztás nem látszik a felületen; a 15 / 60 ms-os küszöbök a telefonos és asztali mérésből.
