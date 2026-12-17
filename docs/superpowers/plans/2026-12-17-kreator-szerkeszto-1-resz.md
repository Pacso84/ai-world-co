# Kreátor-szerkesztő — 1. rész: szerkesztőablak + videó mód + Hangszín (munkaterv)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A /video-cutter lap új, Flow-felépítésű szerkesztőablakot kap (ikonos eszközök „Ki · …” választóval, középen mindig a videó, idősáv, állapotsor, telefonon alsó ikonsor + felcsúszó lap) a mostani videós funkciókkal + Hangszín (EQ) — a `SZERKESZTO_BE` kapcsoló mögött; KI = a mostani lap változatlanul.

**Architecture:** A régi lap (`core/videovago-oldal.js` `vagoHtml` + `website/assets/free/vago/vago.js`) ÉRINTETLEN marad, amíg a user az előnézet után „igen”-t nem mond. Az új lap: `core/szerkeszto-oldal.js` (HTML+CSS, statikus panelek) + `website/assets/free/vago/szerkeszto.js` (vezérlő) + `idosav.js` + `eq.js`; a tiszta logika `core/szerkeszto-mag.js`-ben (Node-teszt; a build `free/vago/szerkeszto-mag.js`-ként másolja, mint a `mag.js`-t). A meglévő `hang.js`, `kodolo.js`, `felirat-rajz.js`, `felismero-worker.js`, `mentes.js`, `mag.js` újrahasznosul (a kodolo/felirat-rajz visszafelé kompatibilisen bővül).

**Tech Stack:** Node ESM tesztek (`node core/<név>.test.js`, összesítve `node core/run-tests.js`), böngészőben Mediabunny, transformers.js (worker), Web Audio (BiquadFilterNode, OfflineAudioContext), Canvas 2D.

**Spec:** `docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md` (JÓVÁHAGYVA 12-17) — 1. rész = 5., 6.1, 8., 9.1, 10. pont. Előzmény-terv: `docs/superpowers/specs/2026-12-04-kreator-muhely-vago-design.md`.

## Global Constraints

- COOP/COEP TILOS; nincs SharedArrayBuffer; a beágyazott betöltő ES5 (nincs `=>`, `let`, `const`, `?.`, sablonszöveg) — a `videovago-oldal.test.js` mintájára tesztelve.
- Oldalanként EGY H1 és EGY hirdetés; a hirdetés a szerkesztőablak UTÁN (nem a munkaterületben).
- hu/es szövegben NINCS angol mondat (kivétel: MP4, SRT, Whisper, Mediabunny, transformers.js, licencnevek); hu tegező; árak, összehasonlítás, „lájkolj/oszd meg” kérés NINCS.
- MI-jelölés szó szerint marad: en „Captions are made by AI — check them before you download.” · hu „A feliratot MI készíti — letöltés előtt ellenőrizd.” (+ es a meglévő `vago.ai`); ígéret: a meglévő `vago.promise`.
- Szerkesztő-színek: világos akcentus **#43705d** (fehér betű 5,65:1), világos halvány szöveg **#6b6454**; sötét módban (`[data-theme="dark"]`) halvány **#9a9388**, akcentus-szöveg **#7fb39b**; minden szöveg-/háttérpár ≥ 4,5:1 (teszt).
- Minden érintési cél ≥ 44 px; telefon-töréspont: < 1024 px; mérce 390 px.
- Semmi nem töltődik le kérés nélkül: alapból CSAK a csendvágás BE (közepes); Felirat, Zajszűrés, Hangszín KI.
- Semmit nem tárolunk (se localStorage, se IndexedDB) — a rávezető sáv laponként egyszer látszik.
- Kapcsoló: `SZERKESZTO_BE = false` a `core/szerkeszto-oldal.js`-ben, teszttel; BE csak a user előnézet utáni „igen”-jére (Task 9).
- Helyben build/deploy SOHA; build-próba csak scratchpad-másolatban + `node core/output-guard.js`. `node core/run-tests.js` kimenete FÁJLBA.
- Commit-üzenet vége: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; push a main-re (a CI épít) — előtte `git pull --rebase`.

## Review Focus

1. **Gyors egymás utáni beállítás-váltás** (Csend Enyhe→Erős→Ki 1 mp alatt, közben fut a renderelés): a régi renderelés leáll, a Letöltés csak a LEGUTOLSÓ állapot kész fájljánál aktív — teszt: Task 1 `letoltesGomb` + Task 6 kulcs-összevetés (`renderKulcs` tartalmazza az EQ-t és a feliratmódot).
2. **Visszavonás egy futó felismerés alatt** (Felirat BE → ↶): a felismerés leáll, a Felirat „Ki”, a gomb nem marad „Várj…”-on — teszt: Task 1 `tortenet*` + Task 7 böngészős lépés.
3. **Hang nélküli videó / nincs beszéd**: a csendvágás és a felirat jelzi (`hibak.nincsHang` / `nincsBeszed`), a Letöltés működik — Task 6/7 böngészős lépés.
4. **Fekvő (16:9) videó telefonon**: a videó a lap nyitásakor sem lóg ki, a felcsúszó lap mellett is látszik — Task 5 CSS-teszt (`max-height` + `object-fit`) + Task 9 előnézet.
5. **EQ + zajszűrés együtt**: a letöltött hang = a hallott (a tisztított hangon fut az EQ) — Task 3 `renderel` sorrend-teszt (forráskód-ellenőrzés) + Task 8 böngészős lépés.

---

### Task 1: Tiszta mag — `core/szerkeszto-mag.js`

**Files:**
- Create: `core/szerkeszto-mag.js`
- Create: `core/szerkeszto-mag.test.js`
- Modify: `core/videovago-lib.js` (a `VAGO_LIB` kap egy sort: `{ from: 'core/szerkeszto-mag.js', to: 'free/vago/szerkeszto-mag.js' }`)

**Interfaces:**
- Produces (minden export tiszta, DOM nélkül):
  - `tortenetUj(allapot: object) -> T` ahol `T = { mult: object[], most: object, jovo: object[] }`; `tortenetLep(t: T, uj: object) -> T` (a `jovo` törlődik, `mult` max `TORTENET_MAX = 50`, a legrégebbi esik ki; azonos (JSON-egyenlő) állapot NEM lép); `tortenetVissza(t) -> T`; `tortenetElore(t) -> T`; `vanVissza(t) -> boolean`; `vanElore(t) -> boolean`.
  - `EQ_SAVOK = [{ tipus: 'lowshelf', f: 120 }, { tipus: 'peaking', f: 400, q: 1 }, { tipus: 'peaking', f: 1200, q: 1 }, { tipus: 'peaking', f: 3500, q: 1 }, { tipus: 'highshelf', f: 9000 }]`; `EQ_KESZ = { tiszta: [-4, -1, 0, 3, 2], mely: [4, 2, 0, -1, -2] }`; `EQ_MAX_DB = 12`.
  - `eqErtekek(mod: 'ki'|'tiszta'|'mely'|'sajat', sajat: number[]) -> number[]|null` (ki → null; sajat → 5 szám ±12-re vágva, NaN → 0).
  - `eqParameterek(dbk: number[]|null) -> {type, frequency, gain, Q?}[]` (null → []).
  - `idoX(t, hosszS, szel) -> number` és `xIdo(x, hosszS, szel) -> number` (0…szel ↔ 0…hosszS, a széleken vágva).
  - `csikCelpontok(cs: {start,end}[], hosszS, szel, minPx = 44) -> {i, x0, x1}[]` — a vékony csík célterülete a közepe körül `minPx`-re bővül, a szomszédok közt középen elvágva (nem fednek át).
  - `hullam(pcm: Float32Array, oszlop: number) -> number[]` — oszloponként a csúcsérték 0…1 (üres pcm → csupa 0).
  - `letoltesGomb({ felismeres: number|null, zaj: number|null, render: number|null, kesz: boolean }) -> { kulcs: 'kesz'|'var'|'keszul', szazalek: number|null }` — `felismeres`/`zaj`: futó munka %-a (null = nem fut) → `var`; különben `render` fut → `keszul`; különben `kesz` → `kesz`; különben `keszul` 0.
  - `kontraszt(a: string, b: string) -> number` (WCAG 2.1, #rrggbb).

- [ ] **Step 1: Írd meg a bukó teszteket** a `core/szerkeszto-mag.test.js`-ben (a `core/videovago-mag.test.js` `t()`-mintájával), köztük:

```js
t('↶ történet: lép, vissza, előre; új lépés törli a jövőt; 50 a plafon', () => {
  let h = tortenetUj({ a: 0 });
  h = tortenetLep(h, { a: 1 }); h = tortenetLep(h, { a: 2 });
  h = tortenetVissza(h); assert.deepEqual(h.most, { a: 1 }); assert.ok(vanElore(h));
  h = tortenetLep(h, { a: 9 }); assert.equal(vanElore(h), false);
  assert.equal(tortenetLep(h, { a: 9 }), h, 'azonos állapot nem lép');
  for (let i = 0; i < 80; i++) h = tortenetLep(h, { a: 100 + i });
  assert.equal(h.mult.length, 50);
  assert.equal(tortenetVissza(tortenetUj({ a: 0 })).most.a, 0, 'üres történetből a vissza nem dob');
});
t('🎚️ EQ: kész beállítás, saját vágva ±12, ki = null, paraméterek', () => {
  assert.equal(eqErtekek('ki', []), null);
  assert.deepEqual(eqErtekek('tiszta'), [-4, -1, 0, 3, 2]);
  assert.deepEqual(eqErtekek('sajat', [20, -30, NaN, 1, 2]), [12, -12, 0, 1, 2]);
  const p = eqParameterek([-4, -1, 0, 3, 2]);
  assert.equal(p.length, 5); assert.equal(p[0].type, 'lowshelf'); assert.equal(p[4].frequency, 9000); assert.equal(p[3].gain, 3);
  assert.deepEqual(eqParameterek(null), []);
});
t('📏 vékony csík célterülete ≥ 44 px, szomszédok nem fednek át', () => {
  const c = csikCelpontok([{ start: 10, end: 10.2 }, { start: 10.5, end: 10.7 }], 60, 390);
  assert.ok(c[0].x1 - c[0].x0 >= 20 && c[0].x1 <= c[1].x0);
  const egy = csikCelpontok([{ start: 30, end: 30.1 }], 60, 390);
  assert.ok(egy[0].x1 - egy[0].x0 >= 44);
});
t('⬇ letöltés-gomb: futó felismerés/zaj = var; render = keszul; kész = kesz', () => {
  assert.equal(letoltesGomb({ felismeres: 40, zaj: null, render: null, kesz: true }).kulcs, 'var');
  assert.equal(letoltesGomb({ felismeres: null, zaj: null, render: 30, kesz: false }).szazalek, 30);
  assert.equal(letoltesGomb({ felismeres: null, zaj: null, render: null, kesz: true }).kulcs, 'kesz');
});
t('🎨 kontraszt: a szerkesztő színei AA', () => {
  assert.ok(kontraszt('#ffffff', '#43705d') >= 4.5);
  assert.ok(kontraszt('#6b6454', '#eae3d6') >= 4.5);
  assert.ok(kontraszt('#9a9388', '#201d16') >= 4.5);
  assert.ok(kontraszt('#5f8a76', '#ffffff') < 4.5, 'a régi akcentus TÉNYLEG nem éri el — a mérce fog');
});
```
+ `idoX/xIdo` oda-vissza és szélvágás; `hullam` üres és ismert pcm-re (pl. `[0, .5, -1, .2]`, 2 oszlop → `[0.5, 1]`).

- [ ] **Step 2:** `node core/szerkeszto-mag.test.js` → BUKIK („Cannot find module”).
- [ ] **Step 3:** Írd meg a függvényeket a fenti szignatúrákkal; a fájl elején MIÉRT-komment (user 12-17, terv-hivatkozás), és hogy a böngészőben `./szerkeszto-mag.js`-ként fut (nincs Node-import benne).
- [ ] **Step 4:** `node core/szerkeszto-mag.test.js` → mind ✅; `node core/videovago-lib.test.js` (ha van; különben `node core/run-tests.js > scratchpad/rt.txt`) zöld.
- [ ] **Step 5: Commit** — `git add core/szerkeszto-mag.js core/szerkeszto-mag.test.js core/videovago-lib.js && git commit -m "Szerkesztő 1/9: tiszta mag (történet, EQ, idősáv, letöltés-gomb, kontraszt)"`

---

### Task 2: Felirat helye (lent / közép / fent)

**Files:**
- Modify: `core/videovago-mag.js` (új export), `core/videovago-mag.test.js`
- Modify: `website/assets/free/vago/felirat-rajz.js` (`feliratRajzol` 7. paraméter)
- Modify: `website/assets/free/vago/kodolo.js` (`renderel` 8. paraméter: `extra = {}`)

**Interfaces:**
- Produces: `feliratAlja(hely: 'lent'|'kozep'|'fent'|undefined, stilus, h, sorDb, sorMag) -> number` — `undefined` = a MOSTANI viselkedés (nagy → közép, más → lent `h*(1-0.14)`); `fent` = `h*0.14 + (sorDb-1)*sorMag`; `kozep` = `h*0.5 + (sorDb-1)*sorMag/2`; `lent` = `h*(1-0.14)`.
- Produces: `feliratRajzol(ctx, sor, t, stilus, w, h, hely?)`; `renderel(file, megt, sorok, stilus, onHalad, jel, tisztaHang, extra?)` ahol `extra = { hely?: string, eq?: number[]|null }` (az `eq` a Task 3-ban él).

- [ ] **Step 1:** Teszt a `videovago-mag.test.js`-be: `feliratAlja(undefined, 'nagy', 1000, 1, 50) === 500`, `feliratAlja(undefined, 'klasszikus', 1000, 2, 50) === 860`, `feliratAlja('fent', 'klasszikus', 1000, 2, 50) === 190`, `feliratAlja('kozep', 'doboz', 1000, 3, 50) === 550`.
- [ ] **Step 2:** `node core/videovago-mag.test.js` → BUKIK.
- [ ] **Step 3:** `feliratAlja` a magba; a `felirat-rajz.js` az `alja` számítását erre cseréli (`hely` paraméter átadva); a `kodolo.js` a `feliratRajzol(..., extra.hely)`-t hívja. A régi `vago.js` hívásai változatlanok (nem adnak `hely`-et → a mostani kinézet).
- [ ] **Step 4:** `node core/videovago-mag.test.js` ✅ és `node core/run-tests.js > <scratchpad>/rt2.txt` → a végén 0 bukott.
- [ ] **Step 5: Commit** — „Szerkesztő 2/9: felirat helye (lent/közép/fent), a régi lap kinézete változatlan”.

---

### Task 3: Hangszín a kész videóban + élő előnézethez — `eq.js`

**Files:**
- Create: `website/assets/free/vago/eq.js`
- Modify: `website/assets/free/vago/kodolo.js` (a hangsáv utófeldolgozása, ha `extra.eq`)
- Create: `core/szerkeszto-eq.test.js` (forráskód-ellenőrzés, mint a `videovago-oldal.test.js` a vezérlőnél)

**Interfaces:**
- Consumes: `eqParameterek` (Task 1, `./szerkeszto-mag.js`).
- Produces: `eqElo(media: HTMLMediaElement) -> { beallit(dbk: number[]|null): void, megkerul(igen: boolean): void, bezar(): void }` — az `AudioContext`-et az ELSŐ `beallit`/lejátszás-gesztusnál hozza létre (`createMediaElementSource` → 5 `BiquadFilterNode` → `destination`); `null` = minden gain 0. `eqRender(buf: AudioBuffer, dbk: number[]) -> Promise<AudioBuffer>` — `OfflineAudioContext` ugyanazzal a lánccal.
- `renderel(..., extra)`: ha `extra.eq` nem üres, a hangsáv (eredeti VAGY a tisztított) darabjai előbb EGY `AudioBuffer`-be gyűlnek, azon fut egyszer az `eqRender` (különben a darabhatárokon kattanna), és 1 s-os szeletekben megy az `aForras`-ba. `extra.eq` nélkül a mostani út, változatlanul.

- [ ] **Step 1:** Bukó teszt `core/szerkeszto-eq.test.js`: az `eq.js` forrása importálja az `eqParameterek`-et a `./szerkeszto-mag.js`-ből, használ `OfflineAudioContext`-et és `createMediaElementSource`-t; a `kodolo.js`-ben az `eqRender` hívás a tisztított-hang ág UTÁN is lefut (regex: az `eqRender` a `hangSzal`/`tisztaHangSzal` közös kimenetén, nem csak az egyik ágon) és `extra.eq` nélkül nem hívódik.
- [ ] **Step 2:** `node core/szerkeszto-eq.test.js` → BUKIK.
- [ ] **Step 3:** Írd meg az `eq.js`-t és a `kodolo.js` bővítését (a két hangszál egy közös `hangKi(buf)` gyűjtőbe ír; EQ nélkül a gyűjtő azonnal továbbad).
- [ ] **Step 4:** `node core/szerkeszto-eq.test.js` ✅; `node core/run-tests.js > <scratchpad>/rt3.txt` → 0 bukott.
- [ ] **Step 5: Commit** — „Szerkesztő 3/9: Hangszín (EQ) — élő lánc + a letöltött hang ugyanazzal a szűrővel”.

---

### Task 4: Szövegek 3 nyelven — `szerk` rész

**Files:**
- Modify: `core/videovago-szoveg.js` (EN/HU/ES `szerk` objektum)
- Modify: `core/videovago-oldal.test.js` (a nyelvi teszt `for (const resz of ['vago', 'muhely', 'priv'])` listájába a `'szerk'`)

**Interfaces:**
- Produces `vagoSzoveg(lang).szerk` kulcsai (a Task 5–8 ezeket használja; a régi `vago.*` szövegek — `fazis`, `hibak`, `promise`, `ai`, `inApp`, `hiany`, `betoltesHiba`, `lic`, `modellInfo`, `nincsMegoszt` — újrahasznosulnak, nem másolódnak):
  `title, h1, lead, meta, ujFajl, ujFajlKerdes, ujFajlIgen, ujFajlNem, valassz, huzd, sor1, sor2, sor3, rávezető: rav1, rav2, rav3, ravBezar, sugo, sugoSzoveg, letolt, varj, keszul, megoszt, srtLetolt, elotte, vissza, elore, play, pause, mitKersz, allapotKesz, csendInfo, ki,`
  `eszk: { csend: { nev, magyaraz, opc: { ki, enyhe, kozepes, eros } }, felirat: { nev, magyaraz, opc: { ki, beegetve, srt }, meret, ful: { szoveg, kinezet, nyelv }, uresMondat, hely: { lent, kozep, fent } }, zaj: { nev, magyaraz, opc: { ki, be }, eredeti, szurve }, eq: { nev, magyaraz, opc: { ki, tiszta, mely, sajat }, savNev: [5 név], sajatTipp } }, inAppLetolt`.
- Rögzített szövegek (szó szerint):
  - en `h1`: „Edit your video right in your browser” · hu: „Szerkeszd a videódat egyenesen a böngészőben” · es: „Edita tu video directamente en tu navegador”. (A „Videó- és fotószerkesztő” név a 2. résszel jön — fotó nélkül nem ígérjük; a spec 13/9 ott él.)
  - hu `valassz`: „Videó választása” · hu `rav1..3`: „1 Válaszd ki, mit kérsz (ikonok)” · „2 Nézd meg” · „3 Töltsd le” · hu `varj`: „Várj, készül… {p}%” · hu `eszk.felirat.meret`: „Első alkalommal kb. {mb} MB-ot tölt le, utána gyorsabb. A videód nem megy sehova.” · hu `inAppLetolt`: „Ha nem töltődik le: ⋯ → Megnyitás Chrome-ban.”
  - hu `eszk.eq.opc`: „Ki · Tisztább beszéd · Mélyebb hang · Saját”; `savNev`: „Mély, Mély-közép, Közép, Magas-közép, Magas”.
- [ ] **Step 1:** A teszt listájába `'szerk'` → `node core/videovago-oldal.test.js` BUKIK (nincs `szerk`).
- [ ] **Step 2:** Írd meg az EN `szerk`-et (amerikai angol, rövid mondatok), majd HU (tegező) és ES (semleges, tú, ¿¡), ugyanazokkal a kulcsokkal.
- [ ] **Step 3:** `node core/videovago-oldal.test.js` ✅ (kulcsegyezés, nincs angol szó, nincs változatlan angol levél); `node core/ar-tilalom.test.js` és `node core/no-comparison-rules.test.js` zöld.
- [ ] **Step 4: Commit** — „Szerkesztő 4/9: a szerkesztő szövegei 3 nyelven”.

---

### Task 5: A lap — `core/szerkeszto-oldal.js` (HTML + CSS, kapcsoló KI) + build-bekötés

**Files:**
- Create: `core/szerkeszto-oldal.js`, `core/szerkeszto-oldal.test.js`
- Modify: `core/videovago-oldal.js` (a `BETOLTO` konstansból `export function betoltoJs(vezerlo: string) -> string`; a `vagoHtml` ugyanazt a kimenetet adja a `VAGO_VEZERLO`-val — a meglévő tesztek változatlanul zöldek)
- Modify: `website/build.js` `buildVideoCutterPage()`: `SZERKESZTO_BE ? szerkesztoHtml(sz, …) : vagoHtml(sz, …)`, a title/meta/jsonld név BE esetén a `sz.szerk`-ből

**Interfaces:**
- Produces: `SZERKESZTO_BE = false`; `SZERK_VEZERLO = '/assets/free/vago/szerkeszto.js'`; `ESZKOZOK = [{ id: 'csend', alap: 'kozepes', opc: ['ki','enyhe','kozepes','eros'] }, { id: 'felirat', alap: 'ki', opc: ['ki','beegetve','srt'] }, { id: 'zaj', alap: 'ki', opc: ['ki','be'] }, { id: 'eq', alap: 'ki', opc: ['ki','tiszta','mely','sajat'] }]`; `szerkesztoHtml(sz, { lp, hirdetes }) -> string`.
- A DOM-szerződés (a Task 6–8 vezérlője ezekre épül; mind pontosan egyszer):
  `#szApp` (a szerkesztőablak, `data-allapot="ures|kesz"`), `#szFajl` (`input[type=file] accept="video/*"`), `#szValassz` (nagy gomb), `#szUjFajl`, `#szUjFajlKerdes` (oldalon belüli megerősítő, `hidden`), `#szNev`, `#szLetolt`, `#szMegoszt` (`hidden`), `#szSugo` + `#szSugoPanel`, `#szRav` (rávezető sáv), `#szVaszon` (canvas), `#szVissza`, `#szElore`, `#szElotte`, `#szPlay`, `#szIdo`, `#szAllapot` (`role=status aria-live=polite`), `#szAllapotSav` (`role=progressbar`), `#szIdosav`, `#szEszkozok` (asztali lista; soronként `button[data-eszk=<id>]` + `.sz-allapot` szöveg), `#szIkonsor` (telefon; ugyanazok `button[data-eszk]`), `#szPanel` (asztal: jobb oszlop; telefon: felcsúszó lap) benne panelenként `section[data-panel=<id>]`, abban `div.sz-valaszto[role=radiogroup]` → `button[role=radio][data-opc=<opc>]`; Felirat panel: fülek `button[data-ful=szoveg|kinezet|nyelv]`, `#szMondatok`, `#szStilus` (`[data-stilus]` × 3), `#szHely` (`[data-hely]` × 3), `#szNyelv` (`select`), `#szSrt`, `#szMeret`; Zaj panel: `#szZajEredeti`, `#szZajSzurt`; EQ panel: `#szEqSajat` (5 `input[type=range] min=-12 max=12 step=1`); `#szInAppLetolt` (a Letöltés mellett, `hidden`; szöveg: `szerk.inAppLetolt`), `#szHuzd` (a színpad üres állapota, `drop` cél); `#vgHiany`, `#vgInApp`, `#vgInAppTovabb` (a régi betöltő miatt ugyanazzal a névvel); `<script type="application/json" id="szSz">` (a vezérlő szövegei: `sz.szerk` + a szükséges `sz.vago.*`).
- Ikonok: saját vonalas SVG (`currentColor`, `aria-hidden`), a vázlat (`.superpowers/brainstorm/1182-1797529670/content/vago-felepites-v2.html`) rajzaiból; minden `button[data-eszk]`-nek látható felirata ÉS `aria-label`-je van.
- CSS (beágyazott `<style id="szCss">`): asztal ≥ 1024 px: rács `240px 1fr 320px` / `60px 1fr 168px` (felső sáv, eszközlista, színpad, panel, idősáv; magasság `min(78vh, 760px)`); < 1024 px: oszlop, `#szApp[data-allapot=kesz]` `height: 100svh`, ikonsor alul (4 ikon görgetés nélkül, `min-height: 44px`, felirat ≥ 12 px), a panel felcsúszó lap `max-height: 45%`, nyitva a színpad zsugorodik (flex), a canvas `max-width:100%; max-height:100%; object-fit: contain`. Színek a Global Constraints szerint, sötét módban `[data-theme="dark"] .sz-…`.

- [ ] **Step 1:** Bukó tesztek a `core/szerkeszto-oldal.test.js`-ben: `SZERKESZTO_BE === false`; 1 H1, 1 hirdetés és a hirdetés a `#szApp` záró tagje UTÁN; a DOM-szerződés minden azonosítója pontosan egyszer; minden `ESZKOZOK` elemhez pontosan 2 `button[data-eszk]` (lista + ikonsor) felirattal + `aria-label`-lel, 3 nyelven; a betöltő ES5 (a `videovago-oldal.test.js` vm/regex-ellenőrzésével) és a `SZERK_VEZERLO`-t tölti; a CSS-ben nincs `#5f8a76` a szerkesztő gombjain, van `100svh`, `max-height: 45%`, `@media (max-width: 1023px)`; nincs `Cross-Origin-` szöveg; hu/es lapon nincs angol mondat (a Task 4 kivétel-listájával); a `<script id="szSz">` JSON-ban nincs nyers `<`.
- [ ] **Step 2:** `node core/szerkeszto-oldal.test.js` → BUKIK.
- [ ] **Step 3:** Írd meg a `betoltoJs` kiemelést, a `szerkesztoHtml`-t, a CSS-t és a build-bekötést.
- [ ] **Step 4:** `node core/szerkeszto-oldal.test.js` ✅, `node core/videovago-oldal.test.js` ✅ (a régi lap bájtra azonos: a Step 3 ELŐTT mentsd a `vagoHtml(vagoSzoveg(l), { lp, hirdetes: 'X' })` kimenetét mindhárom nyelvre a scratchpadbe, utána hasonlítsd össze — eltérés nem lehet); `node core/run-tests.js > <scratchpad>/rt5.txt` → 0 bukott.
- [ ] **Step 5:** Előnézet-szerver a SCRATCHPADBEN (nem a repóban): `<scratchpad>/szerk-elo/szerver.mjs` — a `szerkesztoHtml(vagoSzoveg(lang))`-ot egy minimális `pageShell`-szerű keretbe teszi a `website/assets/style.css`-szel, a `/assets/` a `website/assets/`-ból, a `/assets/free/vago/mag.js` = `core/videovago-mag.js`, a `szerkeszto-mag.js` = `core/szerkeszto-mag.js`, a lib a `website/assets/free/vago/lib/`-ből; port 8766; `?lang=hu|es`. Ellenőrzés: Chrome-ban 1280 px és 390 px (iframe) — a lap a vázlat szerint áll, vízszintes görgetés nincs.
- [ ] **Step 6: Commit** — „Szerkesztő 5/9: az új lap (kapcsoló KI), betöltő kiemelve, build-bekötés”.

---

### Task 6: Vezérlő-keret — `szerkeszto.js` + `idosav.js` (fájl, előnézet, csend, történet, letöltés)

**Files:**
- Create: `website/assets/free/vago/szerkeszto.js`, `website/assets/free/vago/idosav.js`
- Create: `core/szerkeszto-vezerlo.test.js` (forráskód-ellenőrzés)

**Interfaces:**
- Consumes: Task 1 (`./szerkeszto-mag.js`), a meglévő `./mag.js` (`rmsAblakok, csendek, megtartott, atszamol, forrasIdo, korlatEllenor, RAHAGYAS_S`), `./hang.js` (`hangKinyer`), `./kodolo.js` (`renderel`), `./mentes.js`, Task 5 DOM-szerződés.
- Produces (`idosav.js`): `idosavLetrehoz(gyoker: HTMLElement, cb: { ugras(t: number), vagasValt(i: number), szoKattint(id: number) }) -> { frissit(a: { hosszS, cs, visszavont: Set<number>, hullam: number[], szavak: {id,w,start,end}[], mobil: boolean }), fej(t: number) }` — asztalon 3 sor (Videó / Hang / Felirat), telefonon 1 sor (csík + halvány hullám); a csíkok célterülete `csikCelpontok`-ból; billentyűzettel is kezelhető (a csík `button`, `aria-label` = „0:12–0:13 kivágva — koppints, ha maradjon”).
- Produces (`szerkeszto.js` belső állapot, amire a Task 7–8 épít): `st = { file, hosszS, pcm16, rms, cs, szavak, szerk, tiszta, beall: { csend, felirat, stilus, hely, nyelv, zaj, eq, eqSajat, visszavont: number[] } , tort }`; `beallitas(uj: Partial<beall>)` — a `tortenetLep`-en át ír, utána `alkalmaz()`; `alkalmaz()` — a beállításokból újraszámolja a vágásokat (`csendek(st.rms, …, beall.csend)`, `ki` → nincs vágás), frissíti a felületet (választók `aria-checked`, lista-sor állapotszöveg + ✓ jelvény, idősáv), elindítja a szükséges háttérmunkát (Task 7–8 kampók: `feliratKell()`, `zajKell()`), és `renderKer()`; `renderKulcs()` = JSON a `[megt, sorok, stilus, hely, felirat-mód, eq, tiszta?]`-ból; `letoltesFrissit()` a `letoltesGomb`-bal.
- Viselkedés (a spec 5.1–5.3, 6.1 szerint): fájl → `korlatEllenor` + dekódolhatóság (a `vago.js` `fajlVizsgal` mintája) → `#szApp[data-allapot=kesz]`, telefonon `scrollIntoView` → előnézet AZONNAL (a `vago.js` `eloKeszit/eloRajzol/eloLep` mintája, `#szVaszon`) → `hangKinyer(file)` → `hullam` + csendek → háttér-renderelés (a `vago.js` `renderKer/renderMenet` mintája: 900 ms késleltetés, megszakítás). `#szLetolt`: `letoltesGomb` szerinti felirat (`letolt` / `varj` / `keszul`), aktív CSAK friss kész fájlnál; kattintásra `mentes(blob, név + '-cut.mp4')`; utána `#szMegoszt`, ha `navigator.canShare({files})`. `#szVissza/#szElore` a történeten; `#szElotte` NYOMVA TARTVA (`pointerdown`/`pointerup`/`pointercancel`/`keydown Space`) az eredetit mutatja: vágás-átugrás és felirat nélkül (az EQ-megkerülés a Task 8-ban). `#szUjFajl` → `#szUjFajlKerdes` (Igen → `reset()` + fájlválasztó; Nem → bezár), ha nincs szerkesztés, kérdés nélkül. `beforeunload` csak ha `vanVissza(st.tort)`. Wake Lock munka közben (a `vago.js` `ebrenTart` mintája). Asztalon a `#szHuzd`-ra (és az egész `#szApp`-ra) húzott fájl ugyanazt az utat járja, mint a választott (`dragover` `preventDefault` + kiemelés, `drop` → első `video/*` fájl; más típus → `hibak.nemVideo`). FB/Instagram app belső böngészőjében (UA: `FBAN|FBAV|FB_IAB|Instagram`) a `#szInAppLetolt` látszik. Rávezető `#szRav` az első fájl után, bezárható, nem tárolódik. Állapotsor: mi fut + %, vagy `allapotKesz`. Telefonon az ikonra koppintás nyitja/zárja a lapot (újra koppintás vagy lehúzás zár); asztalon a lista-sor a jobb panelt váltja.

- [ ] **Step 1:** Bukó teszt `core/szerkeszto-vezerlo.test.js`: a `szerkeszto.js` importálja a `./szerkeszto-mag.js`-t és a `./idosav.js`-t; nincs benne `localStorage`/`indexedDB`; a `renderKulcs` szövegében szerepel `eq` és `hely`; a `#szLetolt` felirata a `letoltesGomb`-ból jön; az `#szElotte` `pointercancel`-t is kezel; `beforeunload` a `vanVissza`-hoz kötve; a felismerő worker CSAK a `feliratKell()` ágon indul (regex: `new Worker` csak a felirat-függvényben); minden `getElementById` azonosító szerepel a Task 5 DOM-szerződésben (a `szerkesztoHtml` kimenetéből kinyerve).
- [ ] **Step 2:** `node core/szerkeszto-vezerlo.test.js` → BUKIK.
- [ ] **Step 3:** Írd meg az `idosav.js`-t és a `szerkeszto.js` keretét (Felirat/Zaj/EQ panel ebben a taskban még csak választó, munka nélkül: a `feliratKell`/`zajKell` üres kampó, ami `false`-t ad).
- [ ] **Step 4:** `node core/szerkeszto-vezerlo.test.js` ✅; `node core/run-tests.js > <scratchpad>/rt6.txt` → 0 bukott.
- [ ] **Step 5: Böngészős próba** a Task 5 előnézet-szerverén (asztali Chrome + 390 px): (i) videó → azonnal látszik, a csendek csíkozva, a Letöltés „Készül… %” majd „Letöltés”, a letöltött MP4 lejátszható; (ii) Csend Erős → Ki → Közepes 2 mp alatt: csak az utolsó állapot fájlja tölthető le; (iii) csík koppintás → visszakerül, ↶ → újra kivágva; (iv) ◫ nyomva: az eredeti fut; (v) Új fájl szerkesztés után → oldalon belüli kérdés; (vi) hang nélküli videó → `hibak.nincsHang` az állapotsorban, letöltés megy; (vii) 390 px: 4 ikon kifér, a lap ≤ 45%, a videó látszik, nincs vízszintes görgetés; (viii) a Hálózat fülön a fájl betöltésekor 0 kérés huggingface/jsdelivr felé.
- [ ] **Step 6: Commit** — „Szerkesztő 6/9: vezérlő-keret, idősáv, csendvágás, történet, letöltés”.

---

### Task 7: Felirat a szerkesztőben (bekapcsolásra töltődik; mondatlista; kinézet, hely, nyelv; .srt)

**Files:**
- Modify: `website/assets/free/vago/szerkeszto.js`
- Modify: `core/szerkeszto-vezerlo.test.js`

**Interfaces:**
- Consumes: a meglévő `./felismero-worker.js` üzenetei (`{tipus:'indit', pcm, nyelv, modell, eszkoz}` → `halad|kesz|hiba`), `./mag.js` (`beszedSzavak, szavakAt, szavakSzerkesztve, sorokba, srt, aktivSor, alapModell, alapEszkoz, mobilEszkoz, MODELL_MB`), `feliratRajzol(…, hely)` (Task 2).
- Produces: `feliratKell()` → `beall.felirat !== 'ki' && !st.szavak && !futo` → indít; a felismerés a `vago.js` `atir()` mintája (4 perc csend / 15 perc felső korlát, megszakítható). Nyelvváltás → újrafelismerés. Felirat „Ki”-re vagy ↶-ra futás közben → a worker leáll, az állapotsor és a Letöltés gomb visszaáll. `#szMeret` a bekapcsolás ELŐTT is látszik (a `MODELL_MB[modell]`-lel). `#szMondatok`: a `sorokba` sorai, soronként `button` (idő + szöveg) → koppintásra szövegmező a sor szavaival; mentéskor a szavak a `szerk`-be (a szóhatárok szerint; több/kevesebb szó esetén a sor szavai arányosan osztoznak az időn — tiszta függvény: `sorSzerkesztes(sorSzavak, ujSzoveg) -> {id, w}[]` a `core/szerkeszto-mag.js`-be, teszttel). Asztalon az idősáv felirat-sorában a szó koppintása ugyanezt a szerkesztőt nyitja az adott sorra. „Csak .srt” mód: a render NEM égeti be (`sorok = []` a kodolónak), a `#szSrt` gomb látszik. `#szSrt` mindkét módban letölti a `.srt`-t, ha van sor.

- [ ] **Step 1:** Bukó tesztek: `sorSzerkesztes` (`[{id:1,w:'helo',start:0,end:1},{id:2,w:'world',start:1,end:2}]`, „hello there world” → 3 elem, az első kettő `id`-je megmarad, a harmadik a 2. idejéből osztozik; üres szöveg → minden szó `''`) a `szerkeszto-mag.test.js`-ben; a vezérlő-tesztben: a worker indítása a `feliratKell`-ben van, `beegetve` ↔ `srt` módban a kodolónak átadott `sorok` eltér, a felirat-panelen a `#szMeret` a `MODELL_MB`-ből számol.
- [ ] **Step 2:** Tesztek → BUKIK.
- [ ] **Step 3:** Megvalósítás.
- [ ] **Step 4:** Tesztek ✅; `node core/run-tests.js > <scratchpad>/rt7.txt` → 0 bukott.
- [ ] **Step 5: Böngészős próba:** Felirat BE → a méret-sor előtte látszik → modell-letöltés haladással az állapotsorban → mondatok a lapon; egy mondat javítása → az előnézeten és a letöltött MP4-en is; Kinézet NAGY + hely fent → előnézet és MP4 egyezik; Nyelv magyar → újrafelismerés; felismerés közben ↶ → leáll, Letöltés aktív lesz; „Csak .srt” → az MP4-ben nincs felirat, a .srt letölthető; beszéd nélküli videó → `hibak.nincsBeszed`.
- [ ] **Step 6: Commit** — „Szerkesztő 7/9: felirat bekapcsolásra, mondatlistás javítás, kinézet/hely/nyelv, .srt”.

---

### Task 8: Zajszűrés és Hangszín a szerkesztőben

**Files:**
- Modify: `website/assets/free/vago/szerkeszto.js`
- Modify: `core/szerkeszto-vezerlo.test.js`

**Interfaces:**
- Consumes: `hangKinyer(file, { teljes: true })`, `tisztit(pcm, TISZTITO_HZ, jel, onHalad)` (`./hang.js`), `eqElo` (Task 3), `eqErtekek` (Task 1), `renderel(..., extra.eq)`.
- Produces: `zajKell()` → Zaj „Be” és nincs `st.tiszta` → a 48 kHz-es hang kinyerése + `tisztit` (megszakítható, haladás az állapotsorban); hibánál a Zaj visszaáll „Ki”-re és `hibak.tisztitHiba` az állapotsorban. `#szZajEredeti` / `#szZajSzurt`: a lejátszófejtől 5 s-os részlet `AudioBufferSourceNode`-dal (az eredeti a 16 kHz-es `pcm16`-ból, a szűrt a `st.tiszta`-ból; amíg nincs kész, a „Szűrve” gomb tiltva). EQ: a választó → `eqElo.beallit(eqErtekek(mod, eqSajat))`; „Saját” → a 5 csúszka látszik, húzás közben élőben szól, elengedéskor EGY történet-lépés; `#szElotte` nyomva → `eqElo.megkerul(true)`. Az `eqElo` az első lejátszás-gesztusnál jön létre (autoplay-szabály). A render `extra.eq` = `eqErtekek(...)`.

- [ ] **Step 1:** Bukó tesztek: a vezérlőben az `eqElo` CSAK felhasználói eseményből jön létre (regex: a `play`/választó kattintás-kezelőben), a `renderel` hívás 8. paramétere tartalmazza az `eq`-t, a csúszka `input` eseménye NEM, a `change` eseménye IGEN hív `beallitas`-t, a Zaj hibaágon a `beall.zaj` visszaáll `'ki'`-re.
- [ ] **Step 2:** Tesztek → BUKIK.
- [ ] **Step 3:** Megvalósítás.
- [ ] **Step 4:** Tesztek ✅; `node core/run-tests.js > <scratchpad>/rt8.txt` → 0 bukott.
- [ ] **Step 5: Böngészős próba:** Zaj Be → haladás → „▶ Eredeti / ▶ Szűrve” hallhatóan eltér; EQ „Mélyebb hang” → lejátszás közben hallható; ◫ nyomva → EQ nélkül szól; a letöltött MP4 hangja = a hallott (Zaj + EQ együtt is); Saját csúszkák → egy ↶ az egész húzást vonja vissza.
- [ ] **Step 6: Commit** — „Szerkesztő 8/9: zajszűrés meghallgatással, Hangszín élőben és a letöltésben”.

---

### Task 9: Teljes előnézet a usernek → „igen” → `SZERKESZTO_BE = true`

**Files:**
- Modify (CSAK a user „igen”-je után): `core/szerkeszto-oldal.js` (`SZERKESZTO_BE = true`), `core/szerkeszto-oldal.test.js` (a kapcsoló-teszt `true`-t vár, komment: dátum + a user szava)
- Modify: `C:/AI work/memoria/teendok-lista.md` (⏭️ ellenőrzés élesítés után + a 01-06-i Videóvágó-Reel mérésnél az élesítés dátumának jelölése)

- [ ] **Step 1: Build-próba a scratchpadben:** a repó másolata `<scratchpad>/buildpro-szerk/` (a hook csak „buildpro” nevű mappát enged), benne `SZERKESZTO_BE = true`, `node website/build.js` → `node core/output-guard.js` zöld; a `dist/video-cutter.html`, `hu/`, `es/` tartalmazza a `#szApp`-ot, 1 H1, 1 hirdetés az `#szApp` után.
- [ ] **Step 2: Előnézet a usernek** a build-próba kimenetéből helyi szerveren: Chrome 1280 px + 390 px mobil-iframe, en/hu/es; a user-rel végigmenni: fájl → Letöltés 2 koppintással; Felirat; Hangszín. A Review Focus 1–5 pontját ugyanitt kipróbálni. Ha a user kér változtatást: vissza a megfelelő taskhoz.
- [ ] **Step 3:** User „igen” → `SZERKESZTO_BE = true` + teszt; `node core/run-tests.js > <scratchpad>/rt9.txt` → 0 bukott.
- [ ] **Step 4: Commit + push** — „Szerkesztő 9/9: ÉLES (user-jóváhagyás <dátum>)”; a következő CI-futás után élőben: /video-cutter, /hu/video-cutter, /es/video-cutter friss lekéréssel mutatja a `#szApp`-ot; a Hálózat fülön a fájl betöltésekor nincs külső kérés.
- [ ] **Step 5:** Teendőlista + memória frissítése; a régi `vago.js` + `vagoHtml` törlése KÜLÖN feladatként a listára (1 hét stabil működés után, user-tudtával).
