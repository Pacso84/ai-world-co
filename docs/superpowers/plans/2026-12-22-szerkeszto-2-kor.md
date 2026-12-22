# Kreátor-szerkesztő — 2. kör: darabos vágó + átrendezés + duplázás, zene, képjavítás (munkaterv)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A /video-cutter szerkesztőben a videó darabolható, a darabok egérrel/ujjal tetszőleges sorrendbe húzhatók, duplázhatók, törölhetők; saját zene kerül alá (választott rész, két hangerő, Csak a zene, saját hangszín, ismétlés); a kép javítható (fényerő, élesség, kontraszt, színek, automatikus) — előnézetben és a letöltött MP4-ben azonosan; mindez a `SZERKESZTO_BE` kapcsoló mögött, a teljes ablakos nézettel EGYÜTT élesítve.

**Architecture:** Az időrendi `st.megt` helyett egy rendezett **darab-lista** (`beall.darabok`) az egyetlen igazságforrás; ebből egy tiszta függvény állítja elő a (nem feltétlenül időrendi, ismétlődhető) **lejátszási listát** `[{start,end,k}]`, amit az előnézet, a felirat, a zene és a kódoló egyaránt használ. A tiszta logika új Node-tesztelt modulban (`core/szerkeszto-idovonal.js`, a build `free/vago/szerkeszto-idovonal.js`-ként másolja); zene: Web Audio élőben + `OfflineAudioContext` a letöltésben; kép: WebGL-árnyaló, ugyanaz a modul előnézetben és letöltésben.

**Tech Stack:** Node ESM tesztek (`node core/<név>.test.js`, összesítve `node core/run-tests.js`), böngészőben Mediabunny (`CanvasSink`, `AudioBufferSink`), Web Audio (`AudioBufferSourceNode`, `BiquadFilterNode`, `DynamicsCompressorNode`, `OfflineAudioContext`), WebGL 1, Canvas 2D.

**Spec:** `docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md` (JÓVÁHAGYVA 12-22) — a 12-17-i előzmény-spec (`docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md`) 3. pontja is köt. Az 1. rész munkaterve mintának: `docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md`.

## Global Constraints

- A 12-17-i munkaterv Global Constraints szakasza MIND érvényes (COOP/COEP tilos, ES5 betöltő, 1 H1 + 1 hirdetés az `#szApp` után, hu/es-ben nincs angol mondat, hu tegező, árak/összehasonlítás/lájk-kérés nincs, szerkesztő-színek és ≥ 4,5:1 szövegkontraszt + ≥ 3:1 nem-szöveges kontraszt világosban ÉS sötétben, érintési cél ≥ 44 px, telefon < 1024 px / mérce 390 px, semmi nem tárolódik, semmi nem töltődik le kérés nélkül, helyben build/deploy soha, `run-tests` kimenete fájlba, commit-vég `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, push előtt `git pull --rebase`).
- `SZERKESZTO_BE` marad `false` a Task 8-ig; a régi lap (kapcsoló KI) **bájtra azonos** marad (hash-próba: `.superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/` `regi-hash.mjs` mintája) — minden taskban.
- **Időrendi, egy darabos esetben minden új számítás bájtra azonos a mostanival** (lejátszási lista = `megtartott(...)`, szavak = `javitottakPotlasa(mind, szavakAt(mind, megt), megt)`, kódoló-bemenet) — a meglévő `videovago-*.test.js` és `szerkeszto-*.test.js` változatlanul zöld.
- A `core/szerkeszto-idovonal.js` és a `core/szerkeszto-mag.js` két helyen fut (Node + böngésző): semmit nem importálhat (a teszt szövegesen őrzi, mint a szerkeszto-mag-nál).
- Konstansok a specből: `MIN_MEGTART_S = 0.15`, `RAHAGYAS_S = 0.12` (a `core/videovago-mag.js` értékei — a teszt egyezést ellenőriz), zene elhalkítás **1 s** be és ki, ismétlésnél **~1 s** áttűnés, kép-csúszkák fényerő/kontraszt/színek **−100…+100**, élesség **0…100**, zene és videó hangereje **0–100 %**, zene-hangszín **±12 dB** (`EQ_MAX_DB`), `TORTENET_MAX = 50`.
- Jogi sor a Zene panelen, szó szerint: hu „Csak olyan zenét használj, amihez jogod van.” · en „Only use music you have the rights to.” · es „Usa solo música para la que tengas derechos.”
- Minden új felületi szöveg 3 nyelven a `core/videovago-szoveg.js` `szerk` részében (`S.szerk.*`), a meglévő kulcs-mintával.
- A zene és a videó nem hagyja el a gépet; a feldolgozás alatt nincs kép/videó/hang kimenő kérés.

## Review Focus

1. **Darab áthelyezése után a felirat és a zene a helyén marad** (a végét előre húzza, majd letölti): a letöltött MP4-ben a feliratsor és a zene kezdete pontosan az előnézet szerint — teszt: Task 1 `szavakListan` átrendezett listán + Task 5 `zeneSzakaszok` eltolás; böngészős összevetés Task 5 Step 5.
2. **Duplázott darab + csend visszatétele az egyik példányban**: a másik példány változatlan, a letöltésben is — teszt: Task 1 `darabDuplaz` + `csendValt` függetlenség.
3. **Csend-erősség váltása darabolás után** (Közepes → Erős): a darabok és a sorrend megmarad, a darabonkénti visszatett csendek törlődnek (mint ma a globális `visszavont`) — teszt: Task 2 vezérlő-teszt (`beallitas({csend})` → `darabok[*].visszavont = []`, `darabok` hossza változatlan).
4. **Hang nélküli videó + zene**: a letöltött MP4-nek van hangsávja (a zenéből), a „Videó hangja” csúszka és a Csak a zene nem látszik — teszt: Task 5 forráskód-teszt (a hangsáv `aSav` nélkül is létrejön, ha van zene) + böngészős lépés.
5. **Gyors ↶↷ húzás közben / után futó rendereléssel**: csak a legutolsó állapot fájlja tölthető le — teszt: Task 2 `renderKulcs` tartalmazza a `darabok`-at, Task 4 a `zene`-t, Task 6 a `kep`-et (vezérlő-teszt).

---

### Task 1: Idővonal-mag — `core/szerkeszto-idovonal.js`

**Files:**
- Create: `core/szerkeszto-idovonal.js`, `core/szerkeszto-idovonal.test.js`
- Modify: `core/videovago-lib.js` (`VAGO_LIB` + `{ from: 'core/szerkeszto-idovonal.js', to: 'free/vago/szerkeszto-idovonal.js' }`)

**Interfaces:**
- Produces (minden export tiszta, import nélkül; `Darab = { id: string, start: number, end: number, visszavont: number[] }` eredeti időben; `Szakasz = { start: number, end: number, k: number }` ahol `k` a darab indexe a listában):
  - `darabLista(beall: { darabok: Darab[]|null, visszavont: number[] }, hosszS: number) -> Darab[]` — `darabok` null → `[{ id: 'd0', start: 0, end: hosszS, visszavont: beall.visszavont }]`.
  - `darabVag(darabok, k, forrasT, ujId) -> Darab[]|null` — a `k`. darab kettévágva `forrasT`-nél (mindkét fél örökli a `visszavont`-ot); ha bármelyik fél `< MIN_MEGTART_S` → `null`.
  - `darabTorol(darabok, k) -> Darab[]|null` (utolsó darab → `null`); `darabDuplaz(darabok, k, ujId) -> Darab[]` (a másolat `k+1`-re, saját `visszavont`-másolattal); `darabMozgat(darabok, honnan, hova) -> Darab[]` (a `hova` a beszúrás indexe az elvétel UTÁNI listában).
  - `darabCsendek(darab, cs: {start,end}[]) -> {i: number, start: number, end: number}[]` — a darab tartományára vágott csendek, eredeti indexszel.
  - `csendValt(darabok, k, i) -> Darab[]` — a `k`. darab `visszavont`-jában az `i` ki/be (rendezve).
  - `lejatszasiLista(darabok, cs, rahagyasS = 0.12, minS = 0.15) -> Szakasz[]` — darabonként a darab tartományán belüli megtartott szakaszok (a `megtartott()` algoritmusa, de a ráhagyás a DARAB széleihez vágva), sorban összefűzve.
  - `listaHossz(lista) -> number`; `listaEltolas(lista, i) -> number` (az `i`. szakasz kezdete a kész idővonalon).
  - `tengelyHossz(darabok) -> number` (a darabok teljes hossza, csendekkel); `tengelyBol(t, darabok) -> { k, forras }`; `tengelyre(k, forras, darabok) -> number` — az idősáv tengelye (spec 5.1 „A”: darabszélesség csendekkel együtt).
  - `aktivSzakasz(lista, k, forras) -> number` — a `k`. darabon belül a `forras` időt tartalmazó vagy az utána következő szakasz indexe (−1, ha a darab végén túl).
  - `szavakListan(mind, lista, darabok, fv: { szavakAt, javitottakPotlasa }) -> szó[]` — darab-előfordulásonként: a darabhoz a szavak, amelyek KÖZEPE a darab `[start, end)` tartományában van (az utolsó tartomány végpontja zárt); a darab helyi szakaszaira `fv.javitottakPotlasa(darabSzavai, fv.szavakAt(darabSzavai, helyi), helyi)`, majd a darab kész-idővonali eltolásával; minden kimenő szó kap `elofordulas: k` mezőt; a kimenet kész idő szerint rendezett.

- [ ] **Step 1: Bukó tesztek** a `core/szerkeszto-idovonal.test.js`-ben (a `core/szerkeszto-mag.test.js` `t()`-mintájával), köztük:

```js
import * as V from './videovago-mag.js';
import { javitottakPotlasa } from './szerkeszto-mag.js';
const cs = [{ start: 2, end: 3 }, { start: 6, end: 7.5 }];
t('🟰 egy darab, időrendben = a mostani megtartott() és szavak — bájtra', () => {
  const d = darabLista({ darabok: null, visszavont: [1] }, 10);
  const lista = lejatszasiLista(d, cs);
  const regi = V.megtartott([cs[0]], 10, V.RAHAGYAS_S);
  assert.deepEqual(lista.map(({ start, end }) => ({ start, end })), regi);
  const mind = [{ kulcs: 'a', w: 'hi', start: 0.5, end: 1 }, { kulcs: 'b', w: 'yo', start: 4, end: 4.5 }];
  const ujSz = szavakListan(mind, lista, d, { szavakAt: V.szavakAt, javitottakPotlasa }).map(({ elofordulas, ...x }) => x);
  assert.deepEqual(ujSz, javitottakPotlasa(mind, V.szavakAt(mind, regi), regi));
});
t('✂ vágás, 🗑 törlés, ⧉ duplázás, ↔ mozgatás', () => {
  let d = darabLista({ darabok: null, visszavont: [] }, 10);
  assert.equal(darabVag(d, 0, 0.1, 'x'), null, 'túl közel a szélhez');
  d = darabVag(d, 0, 4, 'd1');                                  // [0–4][4–10]
  d = darabMozgat(d, 1, 0);                                     // [4–10][0–4]
  assert.deepEqual(d.map((x) => [x.start, x.end]), [[4, 10], [0, 4]]);
  d = darabDuplaz(d, 1, 'd2');                                  // [4–10][0–4][0–4]
  assert.equal(d.length, 3); assert.notEqual(d[1].visszavont, d[2].visszavont);
  assert.equal(darabTorol([d[0]], 0), null, 'az utolsó darab nem törölhető');
});
t('🔁 duplázott példányok csendjei függetlenek; a lista nem időrendi és ismétlődik', () => {
  let d = darabDuplaz(darabLista({ darabok: null, visszavont: [] }, 10), 0, 'd1');
  d = csendValt(d, 1, 0);
  assert.deepEqual(d[0].visszavont, []); assert.deepEqual(d[1].visszavont, [0]);
  const l = lejatszasiLista(d, cs);
  assert.ok(l.some((s, i) => i > 0 && s.start < l[i - 1].start), 'visszaugrás a forrásban');
  assert.equal(listaHossz(l), listaHossz(lejatszasiLista([d[0]], cs)) + listaHossz(lejatszasiLista([d[1]], cs)));
});
t('📍 tengely: oda-vissza, darabhatáron; aktív szakasz csendben a következő', () => {
  const d = darabMozgat(darabVag(darabLista({ darabok: null, visszavont: [] }, 10), 0, 4, 'd1'), 1, 0);
  assert.equal(tengelyHossz(d), 10);
  assert.deepEqual(tengelyBol(7, d), { k: 1, forras: 1 });
  assert.equal(tengelyre(1, 1, d), 7);
  const l = lejatszasiLista(d, cs);
  assert.equal(l[aktivSzakasz(l, 1, 2.5)].start >= 2.5 || l[aktivSzakasz(l, 1, 2.5)].end > 2.5, true);
});
t('🎬 a darabhatár a ráhagyást is levágja (nem lóg ki a darabból)', () => {
  const d = darabVag(darabLista({ darabok: null, visszavont: [] }, 10), 0, 6.5, 'd1');   // vágás a 2. csend közepén
  for (const s of lejatszasiLista(d, cs)) assert.ok(s.start >= d[s.k].start && s.end <= d[s.k].end);
});
t('🔒 import nélküli modul; a konstansok egyeznek a videovago-mag-gal', () => { /* readFileSync: nincs `import`/`require`; MIN 0.15, RAHAGYAS 0.12 */ });
```
+ `szavakListan` átrendezett listán: a 2. darab szava a kész idővonal elejére kerül, a darabhatáron átlógó szó csak a közepe szerinti darabban jelenik meg, duplázott darab szava kétszer (két `elofordulas`), a kimenet `start` szerint rendezett.

- [ ] **Step 2:** `node core/szerkeszto-idovonal.test.js` → BUKIK („Cannot find module”).
- [ ] **Step 3:** Írd meg a függvényeket; fejkomment: MIÉRT (user 12-21/12-22, spec-hivatkozás), két helyen fut, nincs import.
- [ ] **Step 4:** `node core/szerkeszto-idovonal.test.js` ✅; `node core/run-tests.js > <scratchpad>/rt1.txt` → 0 bukott.
- [ ] **Step 5: Commit** — „Szerkesztő 2. kör 1/8: idővonal-mag (darabok, lejátszási lista, tengely, szavak)”.

---

### Task 2: A vezérlő átállítása a darab-listára (felület-változás nélkül)

**Files:**
- Modify: `website/assets/free/vago/szerkeszto.js`, `website/assets/free/vago/elonezet.js`, `website/assets/free/vago/felirat.js`
- Modify: `core/szerkeszto-vezerlo.test.js`

**Interfaces:**
- Consumes: Task 1 (`./szerkeszto-idovonal.js`).
- Produces: `ujBeall()` + `darabok: null`; `st.lista: Szakasz[]` (a régi `st.megt` helyett — minden olvasója átállítva; `st.megt` megszűnik); `alkalmaz()` → `st.lista = lejatszasiLista(darabLista(st.beall, st.hosszS), st.cs)` (csend „ki” → `cs = []`); csend-erősség váltásakor a darabok megmaradnak, de minden `visszavont` → `[]` (a mostani szabály darabonként); `renderKulcs()` → az első elem `st.lista` (darab-index nélkül elég: `[start,end]` párok sorban); `vagottHossz()` = `listaHossz(st.lista)`; `renderel(st.file, st.lista, …)` (a kódoló már sorban, szakaszonként dolgozik — változatlan); `felirat.js` szavai `szavakListan(mind, st.lista, darabLista(...), { szavakAt, javitottakPotlasa })`, a szó-javítás forrásidőre `forrasIdo(t, st.lista)` (kész → forrás irányban egyértelmű). Az előnézet (`elonezet.js`) a lejátszási lista **indexét** követi (`akt`): lejátszáskor `currentTime ≥ lista[akt].end` → `akt+1` és ugrás `lista[akt].start`-ra (visszafelé is), a lista végén megáll és az elejére áll; a kész idő = `listaEltolas(lista, akt) + (currentTime − lista[akt].start)`; az `atszamol(currentTime)`-ot az előnézet NEM használja. Új előnézet-API: `ugras(k: number, forras: number)` (az idősáv tengelyéről; kivágott helyre esve `aktivSzakasz`); a régi `ugras(t)` hívói átírva. Darabhatár-ugrásnál az utolsó kocka marad a vásznon (nincs fekete villanás). A csík-koppintás (`vagasValt(i)`) darab nélkül a régi úton (`beall.visszavont`), darabokkal a `csendValt(…, k, i)`-n át.

- [ ] **Step 1: Bukó tesztek** (vezérlő, forráskód-ellenőrzés): a `szerkeszto.js`, `elonezet.js`, `felirat.js` nem hivatkozik `st.megt`-re és `atszamol`-ra (az előnézetben); importálja a `./szerkeszto-idovonal.js`-t; `renderKulcs` szövegében `st.lista`; a csend-erősség ága `visszavont: []`-t ír minden darabra; `renderel(` első két paramétere `st.file, st.lista`.
- [ ] **Step 2:** Tesztek → BUKIK.
- [ ] **Step 3:** Megvalósítás.
- [ ] **Step 4:** Tesztek ✅; `node core/run-tests.js > <scratchpad>/rt2.txt` → 0 bukott; régi lap hash = alap.
- [ ] **Step 5: Böngészős próba** (scratchpad build-próba, kapcsoló BE csak a másolatban; Chrome asztal + 390 px): videó → előnézet, csendugrás, felirat, letöltés PONTOSAN úgy viselkedik, mint az 1. részben (ugyanaz a videó, ugyanaz a kész hossz és MP4-hossz ±1 kocka).
- [ ] **Step 6: Commit** — „Szerkesztő 2. kör 2/8: a vezérlő a darab-listán (felület változatlan)”.

---

### Task 3: Darabos csík az idősávon (✂ ⧉ 🗑, húzás, telefon, billentyűzet)

**Files:**
- Modify: `website/assets/free/vago/idosav.js`, `website/assets/free/vago/szerkeszto.js`
- Modify: `core/szerkeszto-oldal.js` (gombok `#szVag`, `#szDuplaz`, `#szTorol`, telefonon `#szBalra`, `#szJobbra`; „Kész hossz” sor `#szKeszHossz`; CSS), `core/videovago-szoveg.js` (`szerk.csik.*` 3 nyelven)
- Modify: `core/szerkeszto-oldal.test.js`, `core/szerkeszto-vezerlo.test.js`

**Interfaces:**
- Consumes: Task 1 (`darabVag`, `darabTorol`, `darabDuplaz`, `darabMozgat`, `darabCsendek`, `csendValt`, `tengelyHossz`, `tengelyBol`, `tengelyre`), Task 2 (`beallitas({ darabok })`, előnézet `ugras(k, forras)`).
- Produces (`idosav.js`): `idosavLetrehoz(gyoker, cb, szoveg)` — `cb` bővül: `{ ugras(k, forras), vagasValt(k, i), szoKattint(id), kijelol(k), mozgat(honnan, hova) }`; `frissit(a)` — `a` bővül: `{ darabok: Darab[], kijelolt: number|null, kepek: Map<string, ImageBitmap[]> }` (a `hosszS` helyett a tengely `tengelyHossz(darabok)`); `fej(k, forras)`. Mindhárom sor (Videó, Hang, Felirat) ugyanazon a tengelyen: darabonként a forrás-tartomány szelete, a darabok kész sorrendben.
- Viselkedés (spec 5.1, A-tengely): darab = blokk keretben, rajta bélyegképek (háttérben, a forrásvideó rejtett `<video>` + kis vászon, darabonként `max(1, floor(szélesség/56px))`; amíg nincs: sima szín), kijelölés kattintással (akcentus-keret, `aria-selected`); `#szVag` a lejátszófej helyén (`darabVag`; `null` → gomb tiltva); `#szDuplaz`, `#szTorol` csak kijelöltnél (utolsó darabnál a Törlés tiltva); húzás: pointer-események, 6 px küszöb, beszúrásjelző függőleges vonal, a többi darab CSS-transzformmal csúszik (≤ 150 ms, `prefers-reduced-motion` → nincs animáció), elengedésre EGY történet-lépés; **telefonon az UJJAL HÚZÁS a fő rendezési mód, gépen az EGÉRREL húzás (user 12-22: „telefonnál ujjal lehessen rendezni a részeket, pc-n meg egérrel!”)** — telefonon a húzás egy rövid (~300 ms) nyomva tartás után indul (addig a csík görget), húzás közben a csík a szélek közelében magától görget; a `#szBalra`/`#szJobbra` csak tartalék; billentyűzet: Tab a darabokra, Enter kijelöl, Alt+←/→ mozgat, Delete töröl; a darab `aria-label` = sorszám + hossz (3 nyelven); a csíkozott csendek a darabon belül (a `darabCsendek` szerint), koppintásra `vagasValt(k, i)`; `#szKeszHossz`: „Kész hossz: {a} (a kivágott csendekkel együtt {b})”.

- [ ] **Step 1: Bukó tesztek:** oldal-teszt — az 5 új gomb (és a telefonos kettő) megvan, mindnek `aria-label`-je 3 nyelven, hu/es-ben nincs angol, ≥ 44 px, a kijelölés-keret és a beszúrásjel kontrasztja ≥ 3:1 világosban és sötétben (`kontraszt()`); vezérlő-teszt — a húzás elengedése és a ◀▶ egyaránt `beallitas({ darabok })`-t hív (egy lépés), a `pointermove` NEM; `prefers-reduced-motion` kezelve; a `#szTorol` tiltása az egy darabos esetre.
- [ ] **Step 2:** Tesztek → BUKIK.
- [ ] **Step 3:** Megvalósítás.
- [ ] **Step 4:** Tesztek ✅; `node core/run-tests.js > <scratchpad>/rt3.txt` → 0 bukott; régi lap hash = alap.
- [ ] **Step 5: Böngészős próba** (Chrome asztal + 390 px + sötét): 3 vágás → a 3. darab előre húzva → a ⧉ az 1.-re → egy csend visszatéve a másolatban → letöltés: a letöltött MP4 sorrendje, hossza és felirata egyezik az előnézettel; ↶ minden lépést egyenként visszavon; telefonon (390 px, érintés-emulációval) UJJAL húzva rendezhető, a görgetés ≠ húzás, a szélen magától görget, ◀▶ tartalékként működik; billentyűzettel végig kezelhető.
- [ ] **Step 6: Commit** — „Szerkesztő 2. kör 3/8: darabos csík — vágás, duplázás, törlés, húzás”.

---

### Task 4: Zene — betöltés, panel, élő keverés

**Files:**
- Create: `website/assets/free/vago/zene.js`
- Modify: `core/szerkeszto-mag.js` (zene-tiszta függvények), `core/szerkeszto-mag.test.js`
- Modify: `core/szerkeszto-oldal.js` (`ESZKOZOK` + `{ id: 'zene', alap: 'ki', opc: ['ki', 'be'] }`, ikon a 12-21-i D-irány szerint, panel, CSS), `core/videovago-szoveg.js` (`szerk.eszk.zene.*`, jogi sor), `website/assets/free/vago/szerkeszto.js`, `website/assets/free/vago/eq.js` (második lánc-példány), `website/assets/free/vago/elonezet.js`
- Modify: `core/szerkeszto-oldal.test.js`, `core/szerkeszto-vezerlo.test.js`
- Modify: `core/videovago-szoveg.js` `priv.p` (en/hu/es — a /privacy videóvágó-kártyája, spec 7.): a „videód … soha nem töltődik fel” mondat kiegészül a zenével, pl. hu „A videódat és a zenédet a saját eszközöd dolgozza fel, és soha nem töltődnek fel sehova.”, en „Your video and music are processed on your own device and are never uploaded.”, es „Tu vídeo y tu música se procesan en tu propio dispositivo y nunca se suben.” (a mondat többi része változatlan)

**Interfaces:**
- Consumes: Task 2 (előnézet kész ideje és lejátszás-eseményei), `eqParameterek`, `EQ_MAX_DB` (`./szerkeszto-mag.js`), a meglévő `eqElo` lánc (`eq.js`).
- Produces (`core/szerkeszto-mag.js`): `ZENE_HALK_S = 1`; `zeneAblak(dalHossz, videoHossz, kezdS) -> { kezd, veg, hossz }` (a `kezd` SOHA nem tolódik magától; `veg = min(dalHossz, kezd + videoHossz)`); `zeneIsmetelheto(dalHossz, videoHossz, kezdS) -> boolean` (a kezdőponttól a dal vége < videóhossz); `zeneSzakaszok(dalHossz, videoHossz, kezdS, ismetles) -> { cel: number, forras: number, hossz: number }[]` (kész idő → dal ideje; ismétlésnél a dal végén `ZENE_HALK_S` áttűnéssel a `kezdS`-től újra, a videó végéig); `zeneErosites(t, szakaszok) -> number` (0…1 burkoló: 1 s fel az elején, 1 s le a végén és szakaszhatáron); `keveresGain({ videoHangero, zeneHangero, csakZene, vanVideoHang }) -> { video: number, zene: number }` (0–100 → 0…1; `csakZene` vagy `!vanVideoHang` → `video = 0`).
- Produces (beállítás): `beall.zene = { mod: 'ki'|'be', kezdS: number, hangero: number, videoHangero: number, csakZene: boolean, ismetles: boolean, eq: 'ki'|'halk'|'elenk'|'sajat', eqSajat: number[] }` (alap: `mod 'ki'`, `kezdS 0`, `hangero 40`, `videoHangero 100`, `csakZene false`, `ismetles false`, `eq 'ki'`, `eqSajat [0,0,0,0,0]`); a dekódolt dal NEM a történetben: `st.zeneDal = { nev, buffer: AudioBuffer, hullam: number[] } | null`; `renderKulcs()` tartalmazza a `beall.zene`-t és a dal azonosítóját (név + hossz).
- Produces (`zene.js`): `zeneBetolt(file: File) -> Promise<{ nev, buffer, hullam }>` (`decodeAudioData`; hiba → `Error('ZENE_DEKOD')`; túl hosszú/nagy → `Error('ZENE_KORLAT')` — a korlátot az építő méri, kiindulás 20 MB / 10 perc); `zeneEloLetrehoz(ctx, kimenet) -> { beallit(beall, dal, videoHossz), indit(keszIdo), megall(), ugras(keszIdo), lezar() }` — `AudioBufferSourceNode` → zene-EQ (a `eqParameterek` szerint, a zene-kész beállítások dB-értékei az építőé) → gain (×`zeneErosites`) → közös `DynamicsCompressorNode` (korlátozó) → kimenet; a videó hangja a meglévő láncon × `keveresGain().video`; csúszás > 80 ms → újraindítás a helyes pontról.
- Viselkedés (spec 5.2): panel első sora `Ki · Be`; fájl nélkül „🎵 Zene kiválasztása” gomb (`<input type="file" accept="audio/*">` + húzás a panelre); a dal hullámformája + húzható ablak (hossza `zeneAblak().hossz`), `▶ Meghallgatom` (a dal az ablak elejétől), `📍 Innen kezdődjön` (meghallgatás közben); két csúszka élőben (húzás közben szól, elengedéskor EGY történet-lépés), `🔇 Csak a zene`, `🔁 Ismétlés` (csak ha `zeneIsmetelheto`), `Zene hangszíne: Ki · Halkabb mély · Élénkebb · Saját` (Saját → 5 csúszka ±12 dB), `Csere` / `Eltávolítás`, jogi sor; hang nélküli videónál a „Videó hangja” és a Csak a zene rejtve; Csak a zene alatt a Zajszűrés és a Hangszín eszköz halvány (`aria-disabled` + egy mondat); az idősávon a csík alatt vékony 🎵 sáv a `zeneSzakaszok` szerint.

- [ ] **Step 1: Bukó tesztek:** `zeneAblak(180, 31, 170)` → `{ kezd: 170, veg: 180, hossz: 10 }` (nem tolódik); `zeneIsmetelheto(20, 31, 0) === true`, `(180, 31, 0) === false`; `zeneSzakaszok(20, 31, 5, true)` → két szakasz, a második `forras: 5`-tel, a `cel`-ek folytonosak (áttűnéssel átfedve legfeljebb 1 s); ismétlés nélkül egy szakasz; `zeneErosites(0, sz) === 0`, `zeneErosites(1, sz) === 1`, a vége előtt 0,5 s-mal 0,5; `keveresGain({ videoHangero: 80, zeneHangero: 40, csakZene: true, vanVideoHang: true })` → `{ video: 0, zene: 0.4 }`; oldal-teszt: a Zene eszköz ikon + felirat + `aria-label` 3 nyelven, a jogi sor szó szerint 3 nyelven, 6 eszközig a telefonos sor nem görget 360 px-en (CSS-ellenőrzés: rács 6 oszlop, cél ≥ 44 px); vezérlő-teszt: a csúszka `input`-ja NEM, a `change`-e IGEN hív `beallitas`-t; a `renderKulcs` szövegében `zene`; a dal buffere nincs a `beall`-ban; a `priv.p` 3 nyelven említi a zenét.
- [ ] **Step 2:** Tesztek → BUKIK.
- [ ] **Step 3:** Megvalósítás.
- [ ] **Step 4:** Tesztek ✅; `node core/run-tests.js > <scratchpad>/rt4.txt` → 0 bukott; régi lap hash = alap.
- [ ] **Step 5: Böngészős próba** (Chrome asztal + 390 px): 3 perces zene egy 30 mp-es videó alá → ablak húzása és 📍 → előnézetben onnan szól, 1 s felerősödéssel; két csúszka élőben; Csak a zene → a beszéd néma, Zaj/Hangszín halvány; rövid zene + 🔁 → áttűnéssel újraindul; darab áthelyezése után a zene a kész idővonalon folytonos; hang nélküli videó → csak a Zene hangereje látszik; a Hálózat fülön a zenefájl miatt 0 kérés.
- [ ] **Step 6: Commit** — „Szerkesztő 2. kör 4/8: zene — panel, élő keverés, ismétlés, hangszín”.

---

### Task 5: Zene a letöltött videóban

**Files:**
- Modify: `website/assets/free/vago/kodolo.js`, `website/assets/free/vago/zene.js`, `website/assets/free/vago/szerkeszto.js` (`renderExtra()`)
- Modify: `core/szerkeszto-vezerlo.test.js` (vagy új `core/szerkeszto-kodolo.test.js` forráskód-ellenőrzéssel)

**Interfaces:**
- Consumes: Task 4 (`zeneSzakaszok`, `zeneErosites`, `keveresGain`, zene-EQ paraméterek), a meglévő `renderel(..., extra)` + `eqAlkalmaz`.
- Produces: `extra.zene = { buffer: AudioBuffer, szakaszok, gain: { video, zene }, eq: number[]|null } | null`; `zeneKever(videoHang: AudioBuffer|null, hosszS: number, sr: number, zene) -> Promise<AudioBuffer>` (`zene.js`, `OfflineAudioContext`: videóhang × `gain.video` + zene-szakaszok × burkoló × `gain.zene` → zene-EQ → korlátozó); a `renderel` a meglévő `eqGyujto` mintájára a teljes hangot egy pufferbe gyűjti, ha `extra.zene` van, és a lezáráskor (az EQ UTÁN) keveri; ha a videónak nincs hangsávja, de van zene → a kimenet kap hangsávot (az `aSav` nélküli ág bővül), és a hang a zenéből áll. Hibánál az export NEM bukik: a zene nélküli hang megy tovább, `extra.zeneHiba('hiba')` szól (az `extra.eqHiba` mintája).

- [ ] **Step 1: Bukó tesztek** (forráskód + tiszta): a `renderel` `aForras`-t hoz létre `aSav` nélkül is, ha `extra.zene` van; a keverés az EQ UTÁN fut (sorrend a forrásban); a zene-hiba ágon a hang zene nélkül megy tovább; `zeneKever`-hez Node-ban futó tiszta rész: a burkoló- és szakasz-számítás mintaszintű eltolása (`zeneMintak(szakaszok, sr) -> { celMinta, forrasMinta, n }[]` a `core/szerkeszto-mag.js`-be, kumulatív kerekítéssel, mint a `hangSzal`).
- [ ] **Step 2:** Tesztek → BUKIK.
- [ ] **Step 3:** Megvalósítás.
- [ ] **Step 4:** Tesztek ✅; `node core/run-tests.js > <scratchpad>/rt5.txt` → 0 bukott.
- [ ] **Step 5: Böngészős próba:** a Task 4 Step 5 esetei LETÖLTVE: a letöltött MP4-ben a zene ugyanott indul, ugyanolyan hangos, a Csak a zene néma beszéddel, az ismétlés áttűnéssel; darab-átrendezés + zene + felirat együtt → MP4 = előnézet; hang nélküli videó + zene → az MP4-nek van hangja; hangosra állított zene + beszéd → nincs recsegés (a korlátozó dolgozik).
- [ ] **Step 6: Commit** — „Szerkesztő 2. kör 5/8: zene a letöltött videóban”.

---

### Task 6: Képjavítás — előnézet és letöltés

**Files:**
- Create: `website/assets/free/vago/kepjavito.js`
- Modify: `core/szerkeszto-mag.js` (`kepAuto`, `kepUres`), `core/szerkeszto-mag.test.js`
- Modify: `core/szerkeszto-oldal.js` (`ESZKOZOK` + `{ id: 'kep', alap: 'ki', opc: ['ki', 'auto', 'sajat'] }`, ikon, panel, CSS), `core/videovago-szoveg.js` (`szerk.eszk.kep.*`), `website/assets/free/vago/elonezet.js`, `website/assets/free/vago/kodolo.js`, `website/assets/free/vago/szerkeszto.js`
- Modify: `core/szerkeszto-oldal.test.js`, `core/szerkeszto-vezerlo.test.js`

**Interfaces:**
- Produces (`core/szerkeszto-mag.js`): `kepUres(k: {fenyero, kontraszt, szinek, elesseg}) -> boolean` (mind 0); `kepAuto(stat: { atlag: number, szoras: number, telitettseg: number }) -> { fenyero, kontraszt, szinek, elesseg }` (0…1 statisztikából; cél: sötét → világosabb, fakó → élénkebb, jó kép → |érték| ≤ 10; az élesség ≤ 20; minden érték a tartományra vágva).
- Produces (beállítás): `beall.kep = { mod: 'ki'|'auto'|'sajat', fenyero: 0, kontraszt: 0, szinek: 0, elesseg: 0 }`; az `auto` mód a `kepAuto` eredményét írja a csúszkákba (utána kézzel módosítva → `sajat`); `renderKulcs()` tartalmazza.
- Produces (`kepjavito.js`): `kepjavitoLetrehoz(w: number, h: number) -> { rajzol(forras: CanvasImageSource, beall) -> HTMLCanvasElement|OffscreenCanvas, stat(forras) -> {atlag, szoras, telitettseg}, lezar() } | null` — WebGL 1 árnyaló (fényerő, kontraszt, telítettség, élesítés = 3×3 unsharp mask); WebGL hiányában `null`; ugyanaz a modul fut az előnézet rajzolásában és a `renderel` képkocka-útjában (`extra.kep`); `kepUres` esetén az árnyaló kimarad (a kocka bájtra azonos a mostanival).
- Viselkedés (spec 5.3): panel `Ki · Automatikus · Saját`; `✨ Automatikus javítás` (3 kocka: eleje/közepe/vége `stat`-ja átlagolva → `kepAuto`); 4 csúszka élőben (húzás közben látszik, elengedéskor EGY lépés), `↺ Alaphelyzet`; a meglévő `#szElotte` (◫) nyomva az eredeti képet mutatja; WebGL nélkül az eszköz halvány + „Ezen a böngészőn a képjavítás nem érhető el.” (3 nyelven).

- [ ] **Step 1: Bukó tesztek:** `kepUres`; `kepAuto({ atlag: 0.2, szoras: 0.1, telitettseg: 0.1 })` → `fenyero > 0`, `szinek > 0`; `kepAuto({ atlag: 0.5, szoras: 0.22, telitettseg: 0.35 })` → mind |x| ≤ 10; tartományok vágva; oldal-teszt: a Kép eszköz ikon + felirat + `aria-label` 3 nyelven, csúszkák `aria-valuemin/max` a spec szerint; vezérlő-teszt: az előnézet és a `renderel` UGYANAZT a `kepjavitoLetrehoz`-t hívja; `kepUres` esetén nincs WebGL-hívás a kocka-útban; `renderKulcs` szövegében `kep`.
- [ ] **Step 2:** Tesztek → BUKIK.
- [ ] **Step 3:** Megvalósítás.
- [ ] **Step 4:** Tesztek ✅; `node core/run-tests.js > <scratchpad>/rt6.txt` → 0 bukott; régi lap hash = alap.
- [ ] **Step 5: Böngészős próba:** sötét videó → ✨ → világosabb, a letöltött MP4 kockája egyezik az előnézetével (képernyőkép-összevetés ugyanazon a ponton); élesség 60 → látható; ◫ nyomva → eredeti; 390 px: 6 eszközikon görgetés nélkül; WebGL letiltva (`--disable-webgl` Chrome-mal) → az eszköz halvány, a többi működik.
- [ ] **Step 6: Commit** — „Szerkesztő 2. kör 6/8: képjavítás (fényerő, élesség, kontraszt, színek, automatikus)”.

---

### Task 7: Halasztott apró javítások

**Files:**
- Modify: `website/assets/free/vago/teljes-nezet.js` (+ ahol a lelet szerint kell)
- Modify: `core/szerkeszto-vezerlo.test.js`

**Interfaces:**
- Consumes: `.superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/progress.md` „minor (deferred)” sorai.
- Produces: (a) a teljes nézet `elszigetel()` a `#searchOverlay`-t NEM teszi inert-té (Ctrl/Cmd+K a teljes nézetben is használható kereső); (b) a ledger többi halasztott apró lelete közül azok, amelyek a 2. kör által érintett fájlokban vannak és még nyitottak — mindegyikről egy sor a riportban: javítva / szándékosan marad (indokkal).

- [ ] **Step 1: Bukó teszt:** az `elszigetel` belépés után a `#searchOverlay` nem `inert`, a többi takart testvér igen (a meglévő ál-DOM-mal).
- [ ] **Step 2:** → BUKIK. **Step 3:** javítás. **Step 4:** ✅ + `node core/run-tests.js > <scratchpad>/rt7.txt` → 0 bukott.
- [ ] **Step 5: Commit** — „Szerkesztő 2. kör 7/8: halasztott apró javítások (Ctrl+K a teljes nézetben, …)”.

---

### Task 8: Közös előnézet a usernek → „igen” → `SZERKESZTO_BE = true`

**Files:**
- Modify (CSAK a user „igen”-je után): `core/szerkeszto-oldal.js` (`SZERKESZTO_BE = true`), `core/szerkeszto-oldal.test.js` (a kapcsoló-teszt `true`-t vár, komment: dátum + a user szava)
- Modify: `C:/AI work/memoria/teendok-lista.md`

- [ ] **Step 1: Build-próba** `<scratchpad>/buildpro-szerk2/` (a hook csak „buildpro” nevű mappát enged), benne `SZERKESZTO_BE = true`, `node website/build.js` → `node core/output-guard.js` zöld; en/hu/es: 1 H1, 1 hirdetés az `#szApp` után.
- [ ] **Step 2: Előnézet a usernek** helyi szerveren (Chrome 1440 px + 390 px mobil-iframe, en/hu/es, világos + sötét): teljes ablakos nézet (valódi ⛶ asztalon), darabolás → átrendezés → duplázás → törlés, zene (ablak, 📍, két hangerő, Csak a zene, ismétlés, hangszín), képjavítás (✨ + csúszkák), letöltés → a letöltött MP4 = előnézet. A Review Focus 1–5 ugyanitt. Link + képernyőképek + egy „mit próbálj ki” lista a usernek. Változtatás-kérés → vissza a megfelelő taskhoz.
- [ ] **Step 3:** User „igen” → `SZERKESZTO_BE = true` + teszt; `node core/run-tests.js > <scratchpad>/rt8.txt` → 0 bukott.
- [ ] **Step 4: Commit + push** — „Szerkesztő ÉLES: teljes nézet + vágó + zene + kép (user-jóváhagyás <dátum>)”; a következő CI-futás után élőben: /video-cutter, /hu/video-cutter, /es/video-cutter friss lekéréssel a `#szApp`-ot mutatja; a Hálózat fülön a fájlok betöltésekor nincs külső kérés.
- [ ] **Step 5:** Teendőlista + memória: élesítés dátuma (a 01-06-i Videóvágó-Reel mérésnél jelölni), ⏭️ ellenőrzés élesítés után 2 nappal, a régi `vago.js` + `vagoHtml` törlése KÜLÖN tételként (1 hét stabil működés után, user-tudtával); a közös dizájn-kör felajánlása.
