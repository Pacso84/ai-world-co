# AI World HQ — Jogi szabályok

> ⚠️ **A PROMPTOKBA a tömör, angol változat megy**: `shared/legal-rules-ai.md`. Ha itt szabály változik, OTT IS át kell vezetni
> (őr: `core/no-comparison-rules.test.js`, `core/szabaly-utkozes.test.js`).

> **Ez az Ellenőrző-Agent legfontosabb ellenőrzési pontja.**
> Minden cikk megjelenés előtt ezen átmegy.
> Ha bármelyik szabály sérül → automatikus elutasítás, javítás kérése.

> ⚠️ **FIGYELEM**: Ez nem teljes jogi védelem, csak gyakorlati kockázatcsökkentés.
> Komoly esetekben (per, hatósági levél) **ÜGYVÉD KELL**, nem agent.

---

## 1. Jogi keret (amit ismernünk kell)

**KÉT jogrendszer érint minket egyszerre:**

| Hol | Mi | Mire vonatkozik |
|---|---|---|
| 🇺🇸 az OLVASÓINK | **FTC** megtévesztő-reklám szabályok | Hamis/megalapozatlan állítás, rejtett hirdetés |
| 🇺🇸 | **FTC Endorsement Guides** | Ha valaha fizetett ajánlást teszünk közzé, JELÖLNI kell |
| 🇺🇸 | **DMCA** (szerzői jog) | Más szövegének/képének átvétele |
| 🇺🇸 | **COPPA** | 13 év alattiak adatai — nálunk nincs regisztráció, de figyelni kell |
| 🇺🇸 | tagállami rágalmazási jog | Cégekről/emberekről tett valótlan állítás |
| 🇪🇺 az ÜZEMELTETŐ | **GDPR** | A visszajelzés/chat adatai, IP-cím kezelése |
| 🇪🇺 | EU fogyasztóvédelem | Megtévesztő kereskedelmi gyakorlat |

### A mi három fő kockázatunk

1. **Megtévesztő tartalom** (FTC / EU fogyasztóvédelem) — az AI hibás
   állítást ír, az olvasó kárt szenved. Ez a leggyakoribb és legvalósabb
   kockázatunk; a hitelesség-kapu (core/truth-gate.js) pontosan ez ellen véd.
2. **Rágalmazás** — valakiről vagy egy cégről valótlant/sértőt írunk.
3. **Szerzői jog** (DMCA) — más cikkét lemásoljuk vagy közel szó szerint
   átfogalmazzuk.

---

## 2. Tényellenőrzés — KÖTELEZŐ szabályok

### Minden konkrét állításnak **forrása kell**

| Állítás típus | Példa | Mit kell ellenőrizni |
|---|---|---|
| **Számok** | "The new model has a 1M-token context window" | Csak ha a cég hivatalos bejelentésében szerepel |
| **Idézetek** | "Sam Altman said..." | Szó szerint így áll a hivatalos közlésben |
| **Tények** | "Anthropic raised new funding" | A cég hivatalos közlése (első kézből) |
| **Funkciók** | "Claude can now read PDFs" | A hivatalos bejelentés vagy súgó írja |
| **Árak** | — | SEHOL nem közöljük (lásd 3. szakasz) |

### TILOS állítások forrás nélkül

- ❌ "Studies show that..." (melyik study?)
- ❌ "Experts say..." (melyik szakértő?)
- ❌ "It is well known that..." (kinek?)
- ❌ "Recent reports indicate..." (melyik jelentés?)

### Bizonytalanság jelölése
Ha az AI nem 100%-ban biztos egy tényben:
- ✅ "OpenAI has not yet confirmed..." (őszinte)
- ❌ "According to early reports...", "Based on leaked information..." — hírportálra, szóbeszédre, kiszivárgott infóra NEM hivatkozunk

---

## 3. Cégekről / termékekről írás — Veszélyes terület!

### Mit **SZABAD** (biztonságos):

- ✅ **Tényekről írni** (mi a termék, mikor jött ki, mit tud)
- ✅ **Hivatalos infókat** idézni a cég blogjából
- ✅ **Funkciókat bemutatni** ("how to use it")
- ✅ **A cég önmagáról szóló állítását** — de CSAK forrásmegjelöléssel, ugyanabban
  a mondatban: *"MiniMax says its new model is the world's first…"* (2026-09-26)

Saját tapasztalatot („when I tested this...") NEM írunk: a cikkeinket MI írja, nincs mögöttük ember, aki kipróbálta.

### Mit **NEM SZABAD** (kockázatos):

- ❌ **"X cég csaló"** — rágalmazás, perelhető
- ❌ **"Y termék rosszabb mint Z"** — összehasonlító állítás, megalapozatlanul megtévesztő
- ❌ **"X jobb, mint Y" / "a legjobb MI"** — a DICSÉRŐ összehasonlítás is tilos
  (user-szabály 2026-09-26: „nem állítunk olyat, hogy egyik cég jobb, mint a másik")
- ❌ **A cég önmagáról szóló állítása forrás nélkül** ("the world's first…",
  "the most powerful…") — ez a CÉG állítása, nem tény: mindig „X szerint…"
- ❌ **TERMÉKÁR SEHOL** (user-szabály 2026-11-01: „árakat nem közlünk!” → „igen
  mindenre!”): se hírben, se útmutatóban, se heti összefoglalóban, se javításban —
  akkor sem, ha a hivatalos forrás közli. Csomagnév mehet + „az aktuális árat a
  hivatalos árlapon találod”. A hiányzó ár SOHA nem hiba. Gépi őr: `core/ar-tilalom.js`
  (az ellenőrző elutasít, a tény-ellenőrző nem írhat be árat). Az olvasó saját
  példaszámai (költségvetés, fizetés) maradhatnak.
- ❌ **"X cég pénzügyileg bukik"** — befektetési tanácsadás határa
- ❌ **Belső infók** idézése ("a leaked email shows...")
- ❌ **Magánéleti dolgok** CEO-król, alkalmazottakról

### Példa: **JÓ vs ROSSZ** megfogalmazás

> ❌ ROSSZ: *"Claude is better than ChatGPT for coding."*
> ✅ JÓ: *"Claude has specific features designed for code, according to Anthropic. Here's what they can do for you."*

> ❌ ROSSZ: *"OpenAI's recent issues show they're losing direction."*
> ✅ JÓ: *"OpenAI announced [specific change] on [date]. Here's what it means for users."*

---

## 4. Személyekről írás — Rágalmazás veszély!

### Híres emberek (CEO-k, kutatók, stb.)

A `company-info.md` szerint **mi NEM írunk híres emberekről** általában. De ha mégis kell (pl. egy cég CEO-ja bejelent valamit):

#### ✅ SZABAD:
- Hivatalos nyilatkozatait idézni (ahogy a forrásban áll)
- Hivatalos szerepét említeni ("Sam Altman, CEO of OpenAI...")
- Hivatalos cselekedeteit leírni ("Altman announced that...")

#### ❌ NEM SZABAD:
- Magánéleti dolgok ("Altman's relationship...")
- Spekuláció ("Altman likely is planning...")
- Negatív karakterfestés ("the controversial CEO...")
- Pletyka tovább terjesztése ("rumors suggest...")

Olvasói kommentet, X-posztot, magánüzenetet NEM idézünk.

---

## 5. Szerzői jog — Tartalom másolás

### **TILOS** szóról-szóra másolni más cikkből!

#### Hogyan idézzünk helyesen?

**A) Rövid idézet (max 1-2 mondat):**
> *"OpenAI says its new model 'can see, hear and speak'."* — CSAK a cég saját bejelentéséből, a cégnek tulajdonítva; hírportált nem idézünk (első kézből való forrás elve)

**B) Saját szavakkal átfogalmazás (legjobb!):**
> Eredeti: *"OpenAI's revenue grew 50% year-over-year, reaching $5 billion in Q3 2026."*
>
> Mi: *"OpenAI says its business is growing fast: around $5 billion in the third quarter of 2026, up 50% from the year before."*

**C) Adatok / statisztikák:**
> Tényadatok **NEM szerzői joggal védettek**, csak az kifejezés mód.
> Tehát: "OpenAI revenue was $5B" — ezt szabadon írhatjuk, **a céghez kötve** („OpenAI says…"). Külső linket a cikkbe nem írunk.

#### Képek és vizuálok

- ❌ Más cég képét **engedély nélkül NEM** használjuk
- ✅ **Saját generált képek** — OK
- ✅ **Hivatalos press kit** képek (cég megengedi) — OK linkkel
- ✅ **CC0 / Public Domain** képek — OK (az Unsplash NEM CC0: saját licence van)
- ❌ **Képernyőkép más cikkéből / alkalmazásából** — nem használjuk

---

## 6. Affiliate és szponzor — NINCS

- Affiliate link, szponzorált cikk, támogatás-gomb és bolt NINCS (user-döntés; főkapcsoló: `core/affiliate.js` PARTNER_LINK_BE = false).
- A cikkíró SOHA nem ír partnerlinket vagy termékajánlást, és nem ígér ilyet.
- Ha a user egyszer bevezeti: az FTC Endorsement Guides és az EU szabályai szerint a fizetett ajánlást a cikk elején,
  egyértelműen jelölni kell — a jelölés szövegét AKKOR írjuk meg.

---

## 7. AI által írt — Transzparencia szabályok

### 2026-ban ez világszerte fejlődő terület (US és EU egyaránt). Mi proaktívak vagyunk:

- ✅ **Minden cikknél**: az OLDAL automatikusan jelöli, hogy MI írta (EU AI Act) — a cikk szövegébe az író NE írjon lábjegyzetet, és ne sugalljon emberi szerkesztést.
- ✅ **About oldalon**: részletes leírás hogyan dolgoznak az agentek
- ✅ **Forrás**: csak hivatalos, első kézből való; a szöveg a céget nevezi meg, a hivatkozást az oldal kezeli, nem az író

### Miért fontos?
- Az AI-tartalom jelölése egyre szigorúbb elvárás (US állami törvények, platform-szabályok)
- Az **EU AI Act** KÖZVETLENÜL vonatkozik ránk: az üzemeltető EU-ban van
- Az **olvasói bizalom** alapja

---

## 8. Felhasználói adatok — GDPR (az üzemeltető EU-ban van)

### Amink VAN, és mit kezel

| Mi | Adat | Hogyan |
|---|---|---|
| **Cloudflare Web Analytics** | oldalletöltés, ország, hivatkozó | süti NÉLKÜL, nem személyazonosít |
| **👍/👎 visszajelzés** | szavazat + cikk-azonosító | névtelen |
| **Heti hírlevél** (Kit, 2026-10-30-tól) | e-mail-cím | önkéntes feliratkozás, minden levélben leiratkozás |
| **Ügyfélszolgálat** (chat / űrlap / support@) | amit a látogató ír + **hashelt** IP | az IP csak a napi limit miatt, hasítva |

### Amink NINCS (és ez tudatos)

- Nincs regisztráció, nincs felhasználói fiók
- Nincs komment szekció
- Nincs Google Analytics
- **Hirdetés (2026-10-01-től, kapcsolóval — `config.json` website.ads, `core/ads.js`)**: Google AdSense,
  oldalanként legfeljebb EGY jelölt egység a tartalom között. Bekapcsolva a Google SÜTIT használ → az EGT/UK/CH
  látogatóknak a Google saját, tanúsított süti-ablaka kell (AdSense → Privacy & messaging),
  és a `/privacy` oldal hirdetés-szakasza. Kikapcsolva: nincs süti, nincs süti-ablak.

### Amire figyelni kell (GDPR)

- A chatben a látogató **véletlenül is írhat személyes adatot** — ezt nem
  hasznosítjuk, nem adjuk tovább
- **Adattörlési kérés**: a support@ címen kérhető, teljesíteni kell
- A hírlevélnél (és ha valaha LESZ regisztráció): adatvédelmi tájékoztató,
  kifejezett hozzájárulás és leiratkozási lehetőség KÖTELEZŐ (GDPR + a
  US-oldalon a CAN-SPAM)

---

## 9. AI hallucináció — A LEGNAGYOBB kockázat!

### Mi a hallucináció?
Az AI **magabiztosan kitalál** dolgokat — pl. nem létező idézetet, hamis számot, nem létező papírt idéz.

### Ez **megtévesztő tartalom** — FTC-ügy az olvasóink, EU-ügy a mi oldalunkon!

### Ellenőrző-Agent **kötelező** ellenőrzései:

1. ✅ **Minden szám / százalék** — forrásban tényleg ott van?
2. ✅ **Minden idézet** — szóról-szóra megegyezik a forrással?
3. ✅ **Minden név** — tényleg ezt a személyt nevezi a forrás?
4. ✅ **Minden URL** — működik, a megfelelő oldalra vezet?
5. ✅ **Minden dátum** — egyezik a forrással?

### Ha nem ellenőrizhető → **NEM publikálunk**!

---

## 10. Kritikus témák — extra óvatosság

### Ezek a témák **EXTRA ellenőrzést** igényelnek:

| Téma | Miért veszélyes | Mit csinálunk |
|---|---|---|
| **Új cég bejelentés** | Lehet hamis hír / spekuláció | Csak a cég SAJÁT, hivatalos közlése alapján |
| **Tőzsdei mozgás** | Pénzügyi tanácsnak tűnhet | Csak tény, nincs "buy/sell" javaslat |
| **Biztonság/hack** | Hamis riasztás kár | Hivatalos megerősítés kell |
| **Konkurens kritizálás** | Defamation | Ne csináljuk |
| **AI baleset / hiba** | Spekuláció veszélyes | Csak amit az érintett cég hivatalosan közöl |

---

## 11. Ellenőrző-Agent ellenőrzőlista (cikkenként!)

Minden cikkre az Ellenőrző-Agent **kötelezően** lefuttatja:

### ✅ Tartalmi ellenőrzések:
- [ ] Minden konkrét szám/idézet forrással alátámasztva?
- [ ] Minden (saját oldalra mutató) link működik?
- [ ] Nincs spekulatív / "úgy hallom" állítás?
- [ ] Nincs összehasonlítás vagy rangsor cégek/termékek között (se negatív, se pozitív)?
- [ ] A cég önmagáról szóló állítása „X szerint" formában áll?
- [ ] Nincs híres személyről pletyka?
- [ ] Nincs orvosi / pénzügyi / jogi tanács?
- [ ] Amerikai angol használva? (color/organize/center — NEM colour/organise/centre)

### ✅ Jelölések:
- [ ] Nincs ár, affiliate link, termékajánlás, külső link vagy „Source:” sor?
- [ ] Nincs a szövegben MI-lábjegyzet (az oldal teszi ki)?

### ✅ Brand:
- [ ] Tanító + barátságos + magyarázó hangnem?
- [ ] Minden szakszó magyarázva?
- [ ] „What this means for you” szakasz megvan, és csak ebből a hírből következik?
- [ ] Nem ítélkező / nem lejárató?

### ❌ Ha bármelyik FAILED → vissza Íróhoz módosításra!

---

## 12. Eszkalációs útvonal

### Mikor szól az agent a felhasználónak (neked!)?

| Helyzet | Mit csinál az agent |
|---|---|
| **Hivatalos panasz email** érkezik | Telegram értesítés azonnal |
| **Jogi felszólítás** (cease and desist) | Telegram + cikk **azonnali eltávolítása** |
| **Tartalom-vita** olvasóval | Telegram értesítés, te döntesz |
| **Bizonytalan jogi helyzet** | Telegram, NEM publikál addig |
| **Új törvény hírek** | Telegram összefoglaló |

---

*Készült: 2026-06-04, AI World HQ + Claude.*
*Ezt a fájlt évente felül kell vizsgálni (vagy ha új törvény jön).*
