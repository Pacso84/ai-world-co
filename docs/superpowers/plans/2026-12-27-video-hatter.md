# Videó-háttércsere — munkaterv

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 🖼 Háttér eszköz a videószerkesztőben (elmosás / szín / saját kép az ember mögött), kapcsoló mögött.
**Architecture:** tiszta döntések `core/szerkeszto-hatter.js`-ben (Node-teszt), felismerés `hatter-maszk.js`-ben, WebGL-összerakás
`hatter-rajz.js`-ben; az előnézet és a letöltés ugyanazt a kettőt hívja. A panel a `kep-panel.js` mintáját követi.
**Tech Stack:** ES-modulok build nélkül, WebGL 1, @mediapipe/tasks-vision 0.10.35, mediabunny.
**Spec:** docs/superpowers/specs/2026-12-27-video-hatter-design.md

## Global Constraints
- `VIDEO_HATTER_BE=false`: a lap bájtra a mai. BE csak a user előnézet utáni „igen”-jére.
- 0.10.35 rögzítve; 0 külső kérés; nagy fájlok: `/assets/free/hatter-lib/` (NEM a verziózott free/vago), fájlonként ≤ 25 MiB.
- Nagy modell csak ha a kicsi videókártyával ≤ 15 ms; a nagy > 60 ms vagy hiba → marad a kicsi; videókártya nélkül soha.
- hu/es lapon nincs angol mondat; ár, összehasonlítás, gyártónév a gombokon nincs.

## Review Focus
- Vágásnál a másik jelenet maszkja nem kísérthet (simítás újraindul) → 1. feladat teszt.
- Nincs ember a képen → a teljes kép háttér lesz, üzenettel, nem hibával → 1. és 2. feladat.
- Két ember, a kisebbik nem tűnhet el a foltszűréstől → 1. feladat teszt.
- „Ki”-re váltás vagy új fájl letöltés közben → a késve érkező felismerő nem kapcsolhat vissza semmit → 2. feladat.
- Videókártya-kiesés letöltés közben → érthető hiba, nem eredeti hátterű videó → 3. feladat.

### Task 1: Motor (döntések + maszk + összerakás)
**Files:** Create `core/szerkeszto-hatter.js`, `core/szerkeszto-hatter.test.js`, `website/assets/free/vago/hatter-maszk.js`,
`website/assets/free/vago/hatter-rajz.js`, `website/assets/free/hatter-lib/*`; Modify `core/videovago-lib.js` (VAGO_LIB, VAGO_VENDOR), VERSIONS.txt
**Produces:** `HATTER_ALAP {mod:'ki',ero:50,szin:'#2f7d86'}` · `hatterUres(h)` · `nagyKell({gpu,kicsiMs})` · `nagyMarad(ms)` ·
`foltSzur(m,w,h)` (helyben; az ember aránya 0…1) · `maszkSimit(elozo,uj,ugras)` · `kitoltes(kw,kh,w,h) → {x,y,w,h}` · `mp4Megjegyzes(felirat,hatter)` ·
`maszkoloLetrehoz({halad,jel,minta}) → {modell, maszk(forras,ugras) → {m,kis,arany}, lezar()}` ·
`hatterRajzLetrehoz(w,h) → {rajzol(forras,maszk,hatter,kep) → vászon|null, lezar()} | null`
- [ ] Tesztek a fenti tiszta függvényekre (küszöbök, két ember, folt, vágás, megjegyzés) → bukik → megírás → zöld
- [ ] Vendor-fájlok SHA-256 lenyomattal, adatküldés-őr, ≤ 25 MiB
- [ ] Próba mozgó klipen (gép): elmosás rácsminta nélkül, villogás, képek megnézve; ha csúnya → STOP, user
- [ ] Commit

### Task 2: Panel + előnézet
**Files:** Create `website/assets/free/vago/hatter-panel.js`; Modify `core/szerkeszto-oldal.js` (kapcsoló, eszköz, ikon, szín, panel),
`core/videovago-szoveg.js` (3 nyelv), `szerkeszto.js`, `elonezet.js`; Test `core/szerkeszto-hatter-oldal.test.js`
**Produces:** `VIDEO_HATTER_BE` · `beall.hatter` · `hatterPanelLetrehoz(app,S,st,cb) → {valaszt,frissit,lezar,elo(),kesz(),torol(),ujVideo()}`
- [ ] Oldalteszt: KI → bájtra a mai lap; BE → 7. eszköz 3 nyelven, letöltés-méret, figyelmeztetés
- [ ] Előnézet: kocka → maszk → képjavítás → háttér → felirat; ◫ kihagyja; ugrásnál a simítás újraindul
- [ ] Késve érkező felismerő eldobása (sorszám) → böngészős próba → commit

### Task 3: Letöltés + jelölés
**Files:** Modify `kodolo.js` (`extra.hatter`, csak a `racs`-os úton; `Error('NINCS_HATTER')`), `szerkeszto.js` (renderKulcs, renderExtra, hibaszöveg)
- [ ] MP4-megjegyzés, `/privacy` és ígéret-szöveg, licenc-sor
- [ ] Böngészős próba: letöltött kocka = előnézet, nincs fekete kocka, 0 külső kérés → commit

### Task 4: Átnézés és előnézet
- [ ] Minden teszt, build-próba scratchpad-másolatban + kimenet-őr; gép, 390 px, Redmi → a user „igen”-je → kapcsoló BE
