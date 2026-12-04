# Kreátor-műhely + böngészős videóvágó — megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/video-cutter` (csendvágás + szavanként kiemelt, beégetett felirat + MP4/SRT letöltés + megosztás, minden a látogató böngészőjében) és `/creators` (9 lépéses Kreátor-műhely) 3 nyelven, kapcsoló mögött.

**Architecture:** A számítás TISZTA függvényei egy böngészőben ÉS Node-ban is futó ES-modulban vannak (`core/videovago-mag.js`, a build `mag.js`-ként másolja ki). A böngészős motor (`website/assets/free/vago/`) Mediabunny-val bont/kódol, transformers.js Whisperrel ír át (Web Workerben, 1 szál / WebGPU), canvasra rajzolja a feliratot. A lapokat a `website/build.js` generálja a meglévő eszközoldal-mintával (`buildPromptBuilderPage`), `KREATOR_MUHELY_BE` kapcsolóval.

**Tech Stack:** Node ≥20 ESM, `mediabunny` (MPL-2.0), `@huggingface/transformers` (Apache-2.0; onnxruntime-web), Whisper `onnx-community/whisper-{base,tiny}_timestamped`, WebCodecs, Web Share API.

**Spec:** `docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md`

## Global Constraints

- COOP/COEP fejléc TILOS (AdSense) → ONNX `numThreads = 1`; WebGPU, ha `navigator.gpu` van.
- Oldalanként EGY hirdetés, az eszköz ALATT (`hirdetesBlokk(HIRDETES, LANG)`); Auto ads KI.
- Egy H1 / lap; papírlapos fejléc; AOS tilos; hu/es lapon NINCS angol mondat; ár NINCS; összehasonlítás NINCS; „lájkot/megosztást kérni” TILOS (a megosztás-gomb csak lehetőség).
- EU AI Act felület-jelölés: „A feliratot MI készíti — letöltés előtt ellenőrizd.” (hu) / „Captions are made by AI — check them before you download.” (en) / „Los subtítulos los crea una IA: revísalos antes de descargar.” (es).
- Az ígéret szó szerint: „A videód nem hagyja el a gépedet.” / „Your video never leaves your device.” / „Tu vídeo nunca sale de tu dispositivo.”
- Korlát: max 180 s és 300 MiB bemenet; kimenet max 1080p (a hosszabbik oldal ≤ 1920).
- Modell: alap `whisper-base_timestamped`, tartalék `whisper-tiny_timestamped`, a Hugging Face-ről; könyvtárak saját tárhelyről (`/assets/free/vago/lib/`), nagy fájl NEM megy gitbe (npm → build másol). Pages-korlát: fájlonként ≤ 25 MiB.
- MP4-metaadat megjegyzés: `Captions generated with AI · aiworldhq.com`. Beégetett vízjel NINCS.
- Semmi nem tárolódik (localStorage/IndexedDB/szerver) a modell böngésző-gyorsítótárán kívül.
- Régi iOS-es FB-böngésző: a lapba ágyazott betöltő ES5 (nincs `=>`, `let`, `?.`); a modulok csak a képesség-ellenőrzés után töltődnek (`import()`).
- Kapcsoló: `KREATOR_MUHELY_BE` a `core/videovago-oldal.js`-ben, alap `false`; élesítés csak a user előnézet utáni „igen”-jével.
- Helyben deploy SOHA; build-próba csak scratchpad-másolatban + `node core/output-guard.js`; a teszt-kimenet fájlba (`node core/run-tests.js > …`).

## Review Focus

1. **Beszéd nélküli videó** (csak zene/csend) → nem omlik össze; „Nem találtam beszédet” üzenet, a vágás és a letöltés működik felirat nélkül. → Task 1 (`sorokba([])`, `csendek` csupa-csend) + Task 5 kézi próba.
2. **Túl hosszú / túl nagy fájl** → a nehéz letöltés ELŐTT elutasítja, érthető üzenettel. → Task 1 `korlatEllenor`.
3. **WebCodecs nélküli böngésző (FB-app belső böngészője)** → nem néma hiba, hanem „Nyisd meg a böngészőben” teendő. → Task 1 `kepessegek` + Task 5.
4. **Álló telefonvideó forgatás-metaadattal** → a kimenet NEM fordul el. → Task 3 kézi próba (álló Android-felvétel).
5. **60 fps / változó képkocka-sebességű telefonvideó, sok vágással** → a hang és kép szinkronban marad a vágások után. → Task 3 kézi próba + Task 1 `atszamol` határesetek.

---

### Task 1: A tiszta számítási mag (`core/videovago-mag.js`)

**Files:**
- Create: `core/videovago-mag.js`
- Test: `core/videovago-mag.test.js` (a `core/ingyenes-eszkozok.test.js` mintája: `t(nev, fn)`, `hiba` számláló, `process.exit(hiba ? 1 : 0)`)

**Interfaces:**
- Produces (minden export tiszta, DOM- és Node-API nélkül, ES2017 — böngészőben is fut):
  - `ERO_FOKOK = { enyhe: { minCsendS: 0.8, eltolasDb: 6 }, kozepes: { minCsendS: 0.55, eltolasDb: 8 }, eros: { minCsendS: 0.35, eltolasDb: 10 } }`
  - `RAHAGYAS_S = 0.12`, `MIN_MEGTART_S = 0.15`, `MAX_HOSSZ_S = 180`, `MAX_BAJT = 300 * 1024 * 1024`
  - `rmsAblakok(pcm: Float32Array, sampleRate: number, ablakS = 0.02): Float32Array`
  - `csendek(rms: Float32Array, ablakS: number, ero: 'enyhe'|'kozepes'|'eros'): {start:number,end:number}[]` — zajpadló = az ablakok dB-értékének 10. percentilise; küszöb = padló + `eltolasDb`; csend = küszöb alatti, legalább `minCsendS` hosszú szakasz.
  - `megtartott(csendLista, hosszS: number, rahagyasS = RAHAGYAS_S): {start,end}[]` — a csendek komplementere, mindkét szélén `rahagyasS` ráhagyással, egymásba érők összevonva, `MIN_MEGTART_S`-nél rövidebbek eldobva; ha nincs csend → `[{start:0,end:hosszS}]`.
  - `atszamol(t: number, megt): number|null` — eredeti idő → vágott idővonal; kivágott részbe esőre `null`.
  - `szavakAt(szavak: {w:string,start:number,end:number}[], megt): same[]` — a teljesen kivágott szó kimarad; a részben kivágott a megmaradt szélre szorul.
  - `sorokba(szavak, maxKar = 42): {start:number,end:number,szavak:{w,start,end}[]}[]` — mondatvégi írásjelnél (`.!?`) vagy `maxKar` elérésekor új sor; 0,8 s-nál nagyobb szünetnél is új sor.
  - `srt(sorok): string` — `1\n00:00:01,250 --> 00:00:03,000\nszöveg\n\n` formátum.
  - `aktivIndex(sor, t: number): number` — a `t`-ben elhangzó szó indexe a soron belül, különben -1.
  - `korlatEllenor(hosszS: number, bajt: number): { ok: true } | { ok: false, kod: 'HOSSZ'|'MERET' }`
  - `kepessegek(g: object): string[]` — a hiányzó képességek nevei a `['VideoDecoder','VideoEncoder','AudioDecoder','AudioEncoder','WebAssembly','Worker']` közül (`g` = `globalThis` a böngészőben, teszten sima objektum).

- [ ] **Step 1: Írd meg a bukó teszteket** — szintetikus PCM-mel (16 kHz; „beszéd” = 0,3 amplitúdójú szinusz, „csend” = 0,002 amplitúdójú zaj):
  - `csendek`: 1 s beszéd + 1 s csend + 1 s beszéd, `kozepes` → pontosan 1 csend, `start≈1.0`, `end≈2.0` (±0,03).
  - ugyanez 0,4 s csenddel `enyhe` → 0 csend; `eros` → 1 csend.
  - csupa csend 3 s (Review Focus 1) → `megtartott` → `[]` vagy egyetlen elem sem 0,15 s alatt; `sorokba([])` → `[]`; `srt([])` → `''`.
  - csend nélkül → `megtartott(..., 3)` deepEqual `[{start:0,end:3}]`.
  - `megtartott([{start:1,end:2}], 3)` → `[{start:0,end:1.12},{start:1.88,end:3}]`.
  - `atszamol`: a fenti megtartottal `0.5→0.5`, `1.5→null`, `2.0→1.24` (±0,001).
  - `szavakAt`: kivágott szó kimarad; az utolsó szó vége a vágott idővonalon ≤ az össz-megtartott hossz.
  - `sorokba`: 12 rövid szó `maxKar=20` mellett → minden sor szövege ≤ 20 karakter; „Szia. Mi újság?” → 2 sor.
  - `srt`: `[{start:1.25,end:3,szavak:[{w:'Szia'},{w:'világ'}]}]` → `'1\n00:00:01,250 --> 00:00:03,000\nSzia világ\n\n'`.
  - `aktivIndex`: a szó idején belül a helyes index, szavak között -1.
  - `korlatEllenor(181, 1)` → `{ok:false,kod:'HOSSZ'}`; `korlatEllenor(60, 301*1024*1024)` → `{ok:false,kod:'MERET'}`; `korlatEllenor(180, 1)` → `{ok:true}` (Review Focus 2).
  - `kepessegek({WebAssembly:{}, Worker:function(){}})` → tartalmazza `'VideoEncoder'`-t és `'AudioEncoder'`-t (Review Focus 3); teljes objektumra → `[]`.
  - a forrásban nincs `import`, `require`, `document`, `window`, `process` (statikus szövegvizsgálat — böngészőben is futnia kell).
- [ ] **Step 2:** `node core/videovago-mag.test.js` → FAIL (nincs modul).
- [ ] **Step 3:** Valósítsd meg a fenti exportokat a `core/videovago-mag.js`-ben (fejkomment: miért van, user-idézet, spec-hivatkozás — a repó szokása szerint).
- [ ] **Step 4:** `node core/videovago-mag.test.js` → mind ✅; `node core/run-tests.js > "$SCRATCH/teszt.txt"` → az összesítő zöld.
- [ ] **Step 5:** Commit: `feat(vago): tiszta számítási mag — csendkeresés, idővonal, feliratsorok, SRT`

### Task 2: Könyvtárak a buildbe (npm → `/assets/free/vago/lib/`)

**Files:**
- Modify: `package.json` (dependencies: `mediabunny` és `@huggingface/transformers` PONTOS verzióval — `npm view <csomag> version` alapján, `^` nélkül)
- Create: `core/videovago-lib.js`
- Modify: `website/build.js` (a `freeSrc` másolás UTÁN, ~3884. sor: `vagoLibMasol(OUT_ASSETS_DIR)`)
- Test: `core/videovago-lib.test.js`

**Interfaces:**
- Produces: `VAGO_LIB: { from: string, to: string }[]` (`from` a repó gyökeréhez, `to` az `assets/` alá relatív), `vagoLibMasol(outAssetsDir: string): string[]` (a másolt célok listája; hiányzó forrásnál HIBÁT dob — a build álljon meg, ne menjen ki félkész eszköz).
- A lista elemei: `core/videovago-mag.js → free/vago/mag.js`; a Mediabunny böngészős ESM-csomagja → `free/vago/lib/mediabunny.mjs`; a transformers.js böngészős ESM-csomagja → `free/vago/lib/transformers.mjs`; az onnxruntime-web 1 szálon és WebGPU-n használt `.wasm` + `.mjs` párjai → `free/vago/lib/ort/`. A pontos `node_modules` útvonalakat `npm install` után `ls`-sel állapítsd meg, és a fájlnevekkel együtt írd a lib-modul fejkommentjébe.

- [ ] **Step 1: Bukó teszt:** minden `VAGO_LIB.from` létezik; minden fájl ≤ 25 MiB (`statSync`); a `package.json` két új függősége nem kezdődik `^`/`~`-vel; a `website/build.js` forrása hívja a `vagoLibMasol(`-t.
- [ ] **Step 2:** `node core/videovago-lib.test.js` → FAIL.
- [ ] **Step 3:** `npm install mediabunny@<v> @huggingface/transformers@<v> --save-exact`, `core/videovago-lib.js` megírása, build-hívás.
- [ ] **Step 4:** teszt → ✅. **Ha a WebGPU-s ort `.wasm` > 25 MiB:** azt az egy fájlt vedd ki a listából; a motor (Task 3) a `wasmPaths`-ban arra a fájlra rögzített verziójú `https://cdn.jsdelivr.net/npm/onnxruntime-web@<v>/dist/` címet használ; jegyezd fel a spec 9/b 5. pontja alá („bekövetkezett”).
- [ ] **Step 5:** Build-próba scratchpad-másolatban (`cp -r` a repóról, ott `node website/build.js`), ellenőrzés: `public/assets/free/vago/mag.js` és `lib/*` létezik. Commit: `feat(vago): böngészős könyvtárak a buildbe (npm, rögzített verzió)`.

### Task 3: A böngészős motor (hang, felismerő, renderelő)

**Files (mind `website/assets/free/vago/`, ES-modul, böngészőre):**
- Create: `hang.js`, `felismero-worker.js`, `felirat-rajz.js`, `kodolo.js`
- Create (fejlesztői próba, NEM kerül linkre): `fejleszto.html` — fájlválasztó + a négy modul egymás utáni futtatása + eredmény-videó lejátszása; `noindex`.

**Interfaces:**
- Consumes: `mag.js` (Task 1) — `rmsAblakok`, `csendek`, `megtartott`, `szavakAt`, `sorokba`, `aktivIndex`.
- Produces:
  - `hang.js`: `hangKinyer(file: File): Promise<{ pcm: Float32Array, sampleRate: 16000, hosszS: number }>` — Mediabunny `Input` + `BlobSource` → az első hangsáv dekódolása → `OfflineAudioContext` monóra, 16 kHz-re. Hang nélküli videónál `pcm.length === 0` (nem dob).
  - `felismero-worker.js` (module worker) üzenetek: be `{ tipus: 'indit', pcm: Float32Array, nyelv: 'auto'|'hu'|'en'|'es', modell: 'base'|'tiny' }` → ki `{ tipus: 'halad', szazalek: number, fazis: 'letoltes'|'atiras' }`, `{ tipus: 'kesz', szavak: {w,start,end}[], backend: 'webgpu'|'wasm', ms: number }`, `{ tipus: 'hiba', uzenet: string }`. Beállítás: `env.allowLocalModels = false`, `env.backends.onnx.wasm.wasmPaths = '/assets/free/vago/lib/ort/'` (vagy a Task 2 jsDelivr-kivétele), `env.backends.onnx.wasm.numThreads = 1`; pipeline `automatic-speech-recognition`, `return_timestamps: 'word'`, `chunk_length_s: 30`; `device: 'webgpu'`, ha `navigator.gpu` és az adapter elérhető, különben `'wasm'`. Modell-azonosítók: `onnx-community/whisper-base_timestamped`, `onnx-community/whisper-tiny_timestamped`.
  - `felirat-rajz.js`: `FELIRAT_STILUSOK = ['klasszikus', 'doboz', 'nagy']`; `feliratRajzol(ctx: CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D, sor, tVagott: number, stilus, w: number, h: number): void` — legfeljebb 2 sor tördelés, az `aktivIndex` szava kiemelve (klasszikus: fehér + fekete körvonal, kiemelt szó sárga `#FFD400`; doboz: fekete 70%-os doboz, fehér, kiemelt szó zöld `#2BD576`; nagy: középen, nagy betű, kiemelt szó 1,15×). Betűméret a rövidebbik oldal 6%-a; alsó margó a magasság 14%-a (a TikTok/Reels gombsávja fölött).
  - `kodolo.js`: `renderel(file: File, megt: {start,end}[], sorok, stilus, onHalad: (arany: number) => void): Promise<Blob>` — Mediabunny `Input` → videó + hang dekódolás csak a megtartott szakaszokra, időbélyeg-eltolással; képkockánként canvasra rajzol (videókocka + `feliratRajzol`); `Output` + `Mp4OutputFormat` + `CanvasSource` (`avc`) + `AudioBufferSource` (`aac`); a hosszabbik oldal > 1920 → arányos kicsinyítés; a forgatás-metaadatot megőrzi vagy a kockát elforgatva rajzolja (Review Focus 4); MP4-metaadat megjegyzés: `Captions generated with AI · aiworldhq.com`. `sorok = []` esetén felirat nélkül fűz.

- [ ] **Step 1:** A `fejleszto.html`-ben egy gomb lefuttatja a teljes láncot, és kiírja: hangkinyerés ms, csendek száma, átírás ms + backend, renderelés ms, kimenet mérete és hossza.
- [ ] **Step 2: Kézi próba asztali Chrome-ban** (a scratchpad build-másolat `public/` mappája helyi statikus szerverről, `http://localhost`): (a) 60 s-os fekvő videó beszéddel és szünetekkel → kimenet rövidebb, a felirat szinkronban; (b) álló telefonvideó → nem fordul el (Review Focus 4); (c) 60 fps videó sok vágással → a vágások után a száj és a hang együtt mozog (Review Focus 5); (d) csak zenés videó → nincs felirat, nincs hiba (Review Focus 1). A próbavideókat a scratchpadben ffmpeg-gel állítsd elő (vagy a user telefonjáról származó saját felvétel NEM kell — szintetikus/saját generált videó elég).
- [ ] **Step 3:** A DevTools Network fülén: a feldolgozás közben egyetlen kérés sem visz videó-/hangadatot (csak modell- és könyvtár-letöltés GET).
- [ ] **Step 4:** Commit: `feat(vago): böngészős motor — hangkinyerés, Whisper-worker, feliratrajz, MP4-renderelés`

### Task 4: 0. KAPU — telefonos sebességpróba (a user Redmi Note 14 Pro 5G-jén)

**Files:**
- Create: `website/assets/free/vago/proba.html` + `proba.js` (`<meta name="robots" content="noindex,nofollow">`, hirdetés nélkül, linkkel sehonnan; élesben: `https://aiworldhq.com/assets/free/vago/proba.html`). Ez a spec `/lab/vago-proba`-ja: az `/assets/free/` útvonal a meglévő másolással kikerül, sitemapba nem kerül — Claude döntése, a spec 9/b 1. pontjához feljegyezni.

**Interfaces:**
- Consumes: Task 3 mind a négy modulja.

- [ ] **Step 1:** A próba-lap: fájlválasztó + „Mérés indítása” → sorban: `kepessegek(globalThis)`, `navigator.gpu` van-e, `crossOriginIsolated`, `hardwareConcurrency`, `deviceMemory`, User-Agent; hangkinyerés; átírás `tiny`-val, majd `base`-szel (mindkettő ms + backend); renderelés (ms); `navigator.canShare({ files: [kimenet] })`. Végül egy kimásolható szövegdoboz az összes számmal + „Másolás” gomb (a user ezt küldi vissza). Semmit nem küld el.
- [ ] **Step 2:** Tesztek zöldek → push → CI deploy → a `curl -s -o /dev/null -w "%{http_code}" https://aiworldhq.com/assets/free/vago/proba.html` = 200.
- [ ] **Step 3: A user mér** egy saját, ~60 s-os telefonvideóval: (1) Chrome-ban, (2) a linket magának Messengerben elküldve, a Facebook-appból megnyitva. Visszaküldi a két szövegdobozt.
- [ ] **Step 4: DÖNTÉS (a spec 7. pontja):** teljes idő (hang + `base` átírás + renderelés) 60 s-os videóra Chrome-ban ≤ ~180 s → A-út marad, alapmodell `base`; ha csak `tiny`-val fér bele → alapmodell `tiny`; ha úgy sem → a user dönt (C-út / csak asztali ajánlás). FB-appban hiányzó képesség → az 5. task képernyője kezeli; ha a `canShare` hamis → a gomb nem jelenik meg. Az eredményt és a döntést írd a spec végére („0. kapu eredménye”), és a `memoria/teendok-lista.md`-be. Commit: `docs(vago): 0. kapu eredménye`.

### Task 5: Az eszközoldal (`/video-cutter`) — HTML + vezérlő, angolul

**Files:**
- Create: `core/videovago-oldal.js` (`KREATOR_MUHELY_BE = false`, `VAGO_UTAK = { vago: 'video-cutter', muhely: 'creators' }`, `vagoHtml(sz, { lp, hirdetes }): string`)
- Create: `core/videovago-szoveg.js` (`vagoSzoveg(lang: 'en'|'hu'|'es')` → `{ vago: {...}, muhely: {...}, priv: { h, p } }`; ebben a taskban az `en` teljes, a `hu`/`es` kulcsok az `en` másolatai — a Task 6 cseréli)
- Create: `website/assets/free/vago/vago.js` (a lap vezérlője, ES-modul)
- Test: `core/videovago-oldal.test.js`

**Interfaces:**
- Consumes: Task 1 (`korlatEllenor`, `kepessegek`, `ERO_FOKOK`, `srt`), Task 3 (`hangKinyer`, worker-üzenetek, `renderel`, `feliratRajzol`, `FELIRAT_STILUSOK`), a Task 4 döntése (alapmodell).
- Produces: `vagoHtml`, `VAGO_UTAK`, `KREATOR_MUHELY_BE`; a DOM-azonosítók: `#vgFajl`, `#vgHiany` (képesség-hiány doboz), `#vgEro`, `#vgFelirat`, `#vgNyelv`, `#vgStilus`, `#vgIndit`, `#vgHalad` (`role="progressbar"`, `aria-valuenow`), `#vgElonezet` (canvas), `#vgSzavak` (szerkeszthető szólista), `#vgLetolt`, `#vgSrt`, `#vgMegoszt`.

A lap felépítése (a Promptépítő `fx-` stílusával): fejléc-hős (badge: „🔒 Your video never leaves your device”, H1, lead) → 1. videó kiválasztása → beállítások (vágás erőssége enyhe/közepes/erős, alap közepes; felirat be/ki, alap be; nyelv auto/hu/en/es, alap: a lap nyelve; stílus 3 csempe) → „Start” → haladás fázisonként („Reading audio…”, „Finding pauses…”, „Downloading the speech model (once, ~77 MB)…”, „Writing captions…”, „Making your video…”) + százalék → előnézet (canvas-lejátszó) + szólista (a szóra koppintva javítható; „🗑️” egy vágás visszavonására a vágás-listában) → „⬇️ Download MP4”, „⬇️ Captions (.srt)”, „📤 Share” (csak ha `navigator.canShare({files})` igaz; `navigator.share({ files: [new File([blob], 'video.mp4', { type: 'video/mp4' })] })`; ha nincs: egy mondat a feltöltésről) → MI-figyelmeztetés → hirdetés → licenc-lábjegyzet (Mediabunny MPL-2.0, transformers.js Apache-2.0, Whisper MIT — linkkel).
Beágyazott ES5 betöltő: `kepessegek`-et (a `mag.js` nélkül, kézzel ugyanazt a listát) ellenőrzi; hiányzó képességnél `#vgHiany` mutatja: „Your browser can't edit video. Open this page in Chrome or Safari: tap ⋯ → Open in browser.”; különben `import('/assets/free/vago/vago.js')`. `korlatEllenor` a fájl kiválasztásakor, a modell-letöltés ELŐTT.

- [ ] **Step 1: Bukó teszt (`core/videovago-oldal.test.js`):** `vagoHtml(vagoSzoveg('en'), { lp: '', hirdetes: '<div class="ad">X</div>' })` → pontosan 1 `<h1`; pontosan 1 `class="ad"`; benne az MI-figyelmeztetés és az ígéret pontos angol szövege; van `#vgMegoszt`, `#vgHiany`, `#vgSrt`; nincs `$`, `USD`, `€`, `Ft`, `price`; nincs `like and share`/`please share`; a beágyazott `<script>` (nem module) szövegében nincs `=>`, `let `, `const `, `?.`; a lap nem tartalmaz `Cross-Origin-Embedder-Policy`/`Cross-Origin-Opener-Policy` szót; a hirdetés a `#vgIndit` UTÁN áll a HTML-ben.
- [ ] **Step 2:** `node core/videovago-oldal.test.js` → FAIL.
- [ ] **Step 3:** `core/videovago-oldal.js`, `core/videovago-szoveg.js` (en), `vago.js` megírása.
- [ ] **Step 4:** teszt ✅ + a scratchpad build-másolatban (a Task 7 előtt a lap kézzel a `fejleszto.html` mellé generálva, vagy a Task 7 kapcsolóját a másolatban `true`-ra állítva) asztali Chrome-próba: a Review Focus 1–3 viselkedés (beszéd nélküli videó üzenete; 181 s-os videó elutasítása letöltés előtt; DevTools-ban `VideoEncoder` törölve → `#vgHiany` látszik).
- [ ] **Step 5:** Commit: `feat(vago): /video-cutter lap és vezérlő (angol)`

### Task 6: Magyar + spanyol szövegek és a Kreátor-műhely lap (`/creators`)

**Files:**
- Modify: `core/videovago-szoveg.js` (teljes hu + es; a `muhely` rész mindhárom nyelven)
- Modify: `core/videovago-oldal.js` (`muhelyHtml(sz, { lp, hirdetes, vagoHref: string, pbHref: string }): string`)
- Test: `core/videovago-oldal.test.js` (bővítés)

**Interfaces:**
- Produces: `muhelyHtml`; `vagoSzoveg(lang).muhely.lepesek: { ikon, cim, szoveg, link?: 'vago'|'pb' }[]` — pontosan 9 lépés, a spec 6.1 sorrendjében; a 4. és 5. lépés linkje `vago`, az 1.-é `pb`; + `haladok: { cim, szoveg }` doboz (az OpenMontage-útmutató helye; most link nélkül, „később” szó NÉLKÜL — rövid leírás arról, hogy MI-ügynökökkel teljes videó is készíthető).

Tartalmi szabály a 9 lépéshez (spec 9/b 2.): csak általános, platformfüggetlen gyakorlati tipp (fény, csend a háttérben, közeli mikrofon, rövid mondatok, az első 2 mp-ben a lényeg, álló felvétel, ellenőrzés hang nélkül); konkrét app-menü, platform-szabály, ár, összehasonlítás NINCS. A 8. lépés: „A nagy platformok megkövetelhetik az MI-vel készült tartalom jelölését — nézd meg a platform súgóját, mielőtt posztolsz.” (és en/es megfelelője). Lépésenként 2–4 mondat (nem vékony tartalom).

- [ ] **Step 1: Bukó teszt:** hu és es: minden `vago`/`muhely`/`priv` szöveg-levél eltér az angoltól (kivétel-lista: `MP4`, `SRT`, `Whisper`, `Mediabunny`, `transformers.js`, `MPL-2.0`, `Apache-2.0`, `MIT`), és nem tartalmazza ezek egyikét sem szóhatárral: `the`, `your`, `and`, `video cutter`, `download`, `captions`, `share`; `muhely.lepesek.length === 9`; `muhelyHtml` → 1 H1, 1 hirdetés, a 4. és 5. lépés `href` a `vagoHref`; nincs ár-jel; a 8. lépés tartalmazza a „súgó” / „help” / „ayuda” szót.
- [ ] **Step 2:** FAIL → **Step 3:** szövegek + `muhelyHtml` → **Step 4:** ✅ (`node core/videovago-oldal.test.js`, majd a teljes `run-tests` fájlba).
- [ ] **Step 5:** Commit: `feat(vago): magyar és spanyol szövegek + Kreátor-műhely lap`

### Task 7: Bekötés a buildbe (kapcsoló mögött) + adatvédelem

**Files:**
- Modify: `website/build.js` — import a `core/videovago-oldal.js`-ből és a `core/videovago-szoveg.js`-ből; `buildVideoCutterPage()` és `buildCreatorsPage()` a `buildPromptBuilderPage` (~3448. sor) mintájára (`pageShell`, `noIntro: true`, `jsonld: eszkozJsonLd(...)` — a műhelynél `@type: 'WebPage'`); írás a ~3998. sor után CSAK `KREATOR_MUHELY_BE` esetén; sitemap a ~4085. sor után CSAK `KREATOR_MUHELY_BE` és nem noindex nyelv esetén; a `buildPrivacyPage` `cards` listájába egy kártya (`kartya('🎬', ...)` a `vagoSzoveg(LANG).priv` szövegével) CSAK `KREATOR_MUHELY_BE` esetén.
- Modify: `core/ingyenes-eszkozok.js` — `eszkozSavHtml`: egy harmadik csempe a `/creators`-re, CSAK ha a hívó átadja (`opts.muhelyHref`); a build `KREATOR_MUHELY_BE` esetén adja át.
- Modify: a `/more-tools` lap teteje (`core/eszkoz-lap.js` / a build megfelelő része): egy kártya a `/creators`-re, ugyanazzal a feltétellel.
- Modify: a videós útmutatók (`a.tool` a videó/hang-eszközök közül — a `core/eszkoz-lap.js` „more” besorolása szerint) cikk-lábjegyzetében egy belső link a `/video-cutter`-re (`g-tovabb` nav, a `tovPb` link mintájára), CSAK `KREATOR_MUHELY_BE` esetén.
- Test: `core/videovago-oldal.test.js` (bővítés) + a meglévő `core/ingyenes-eszkozok.test.js` zöld marad.

**Interfaces:**
- Consumes: Task 5–6 exportjai; Task 2 `vagoLibMasol`.

Adatvédelmi szöveg (en; hu/es a Task 6 stílusában): „Video cutter: your video is processed on your own device and is never uploaded. The first time you use it, your browser downloads a speech-recognition model from Hugging Face, which can see your IP address, like any website you visit.”

- [ ] **Step 1: Bukó teszt (forrás-vizsgálat a `sablon-nyelv.test.js` mintájára):** a `website/build.js`-ben a `video-cutter`/`creators` írása, a sitemap-sor és a privacy-kártya mind `KREATOR_MUHELY_BE` feltétel mögött áll; `KREATOR_MUHELY_BE === false` (amíg a user nem hagyja jóvá).
- [ ] **Step 2:** FAIL → **Step 3:** bekötés → **Step 4:** teljes tesztsor zöld (fájlba).
- [ ] **Step 5: Build-próba** a scratchpad-másolatban kétszer: (a) kapcsoló KI → nincs `video-cutter.html`, `creators.html`, nincs sitemap-sor, a privacy változatlan; (b) a másolatban kapcsoló BE → mindhárom nyelven létrejön a két lap, `node core/output-guard.js` zöld (H1_NEM_EGY nincs), sitemapban a 2×3 URL.
- [ ] **Step 6:** Commit: `feat(vago): build-bekötés KREATOR_MUHELY_BE kapcsoló mögött (KI) + adatvédelmi kártya`; push (a kapcsoló KI → élesben nem látszik semmi; a tesztek a CI-ben futnak).

### Task 8: Előnézet a usernek → jóváhagyás → élesítés

- [ ] **Step 1:** A scratchpad-másolat (kapcsoló BE) `public/` mappája helyi szerverről; Chrome-ban a user elé: `/creators`, `/video-cutter`, `/hu/creators`, `/hu/video-cutter` asztali nézetben ÉS 390 px-es mobil-iframe-ben (a repó szokott `elonezet.html` mintája). A user egy saját videóval végigpróbálja a vágót.
- [ ] **Step 2:** A user „igen”-je után: `KREATOR_MUHELY_BE = true` + a Task 7 tesztjének elvárása `true`-ra; commit `feat(vago): Kreátor-műhely + videóvágó ÉLES (user-jóváhagyás 2026-12-..)`; push.
- [ ] **Step 3:** A CI-futás után élőben: `curl -s -o /dev/null -w "%{http_code}" https://aiworldhq.com/video-cutter` = 200 (és `/hu/…`, `/es/…`, `/creators`); `curl -s https://aiworldhq.com/hu/video-cutter | grep -c "<h1"` = 1; a sitemapban benne van.
- [ ] **Step 4:** A próba-lap törlése (`proba.html`, `proba.js`, `fejleszto.html`) külön commitban.
- [ ] **Step 5:** `memoria/teendok-lista.md`: ⏭️ +14 nap mérés (`memory/traffic-log.json`: `/video-cutter`, `/creators`, es; a hu kizárva) + a következő rész (OpenMontage-útmutató forrás-jóváhagyás, bemutató Reel) a 🗳️ alá.
