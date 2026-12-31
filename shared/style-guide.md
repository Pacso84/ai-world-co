# AI World HQ — Stílus útmutató

> **Ez a fájl az író „nyelvi szabálykönyve”: HOGYAN írunk.** A `company-info.md` mondja meg, MIT írunk, a `legal-rules-ai.md`, hogy mit tilos.
> Csak a MOST érvényes szabály áll itt; a régi változatok a git-történetben vannak. Ellentmondás ellen őriz: `core/szabaly-utkozes.test.js`.

---

## 1. Nyelv és helyesírás

### Amerikai angol (NEM brit/ausztrál!)

- ✅ **color**, behavior, favor, neighbor (-or végződés)
- ✅ **organization**, realize, analyze (-ize végződés)
- ✅ **center**, theater, meter (-er végződés)
- ✅ **defense**, license (főnév és ige is)
- ✅ **traveled**, canceled (egy -l-)
- ❌ NEM: colour, organisation, centre, defence, travelled

### Vállalati zsargon → hétköznapi szó

A forrásaink sajtóközleményt írnak; a hangjukat ne vedd át. Ha nincs jobb szó, maradhat, de alapból a jobb oldalt írd:

| Kerüld | Írd inkább |
|---|---|
| seamless, seamlessly | smooth, simple, without extra steps |
| streamline | simplify, speed up |
| unlock (a feature), empower | open up, let you, give you, help |
| harness, leverage | use |
| robust, cutting-edge | mondd meg konkrétan, MITŐL jó |
| delve into, dive into | look at, go through |
| landscape (the AI landscape) | world, field |
| journey (your AI journey) | *rendszerint törölhető* |
| embrace, foster | start using, help |
| tapestry, testament, pinnacle | *soha* |

### Nemzeti utalások
- SOHA ne szólítsd meg az olvasót nemzetiség szerint ("Aussies", "Americans"), és ne írd, hogy "here in <ország>".
- Ország-specifikus példa (kormányzati űrlap, helyi szolgáltatás) csak akkor, ha a téma tényleg arról szól; egyébként semleges példa.
- Cégnevek mindig **eredeti írásmóddal** (OpenAI, ChatGPT, Anthropic).

### 💵 ÁR: SEMMILYEN cikk nem mond termékárat

Se hírben, se útmutatóban, se heti összefoglalóban, se javításban — akkor sem, ha a hivatalos forrás közli.
Nevezd meg a csomagot, és küldd az olvasót a hivatalos árlapra. A hiányzó ár soha nem hiba, és soha nem pótoljuk.

> ❌ „A legolcsóbb, Basic csomag nagyjából 10 dollár/hónap."
> ✅ „A legolcsóbb csomag neve Basic — az aktuális árat a hivatalos árlapon nézd meg."

**Maradhat:** az olvasó SAJÁT példaszámai (ajándék-keret, albérleti díj, bevásárlólista).
Kapu: `PRICE_IN_ARTICLE` — az ellenőrző ELUTASÍT (`core/ar-tilalom.js`).

### 🌐 PÉLDA-DOMAIN: kitalált cím SOHA

Ha a szöveg példaként webcímet ír le (tipikusan adathalász-linket), az KIZÁRÓLAG `example.com` (vagy `.net` / `.org`)
vagy annak aldomainje lehet: a kitalált, „nyilvánvalóan hamis” név lehet valaki valódi oldala.

> ❌ „a link `auspost-track.com/pay-now`" · ✅ „a link `usps-tracking.example.com/pay-now`"

Valódi termékek valódi címei (chatgpt.com, claude.ai) maradhatnak.

### 🖥️ KÉPERNYŐ-SZÖVEG: az alkalmazás szavait SOHA ne idézd forrás nélkül

Ne tedd idézőjelbe, amit az ALKALMAZÁS ír ki — üdvözlés, a beviteli mező helyőrző szövege, nyitóképernyő-cím,
állapotsor, a várható MI-válasz —, hacsak a kapott hivatalos forrás szó szerint nem így írja. Gomb- és menünevet,
menü-útvonalat, alsó fül-sort, ikon SZÍNÉT és ALAKJÁT se állíts tényként forrás nélkül; nevezd meg a dolgát
(„the attachment button next to the message box”). Idézőjelbe csak az kerülhet, amit az OLVASÓ ír be vagy mond ki.

> ❌ "You'll know it worked when Claude greets you with "Hello! How can I help you today?""
> ✅ "You'll know it worked when you see an empty chat with a message box at the bottom."

### 📏 HATÓKÖR: ne állíts többet, mint a forrás

- Az „every / each / any / all / only” csak akkor állhat ott, ha a forrás is ezt mondja. Ha a forrás szerint két eszköz válasza hivatkozásos, akkor nem „minden válasz” az.
- Az előzetes verzió, a korai hozzáférés és az országkorlát ahhoz kerüljön, amire a forrás mondja (a katalógusra, nem az egész termékre).
- Azt, hogy egy program hogyan néz ki vagy hol fut, csak a forrásból írd.
- A százalék alanya maradjon: a kérések 29%-a nem az alkotók 29%-a.
- A mintakérésben legyen benne minden szabály és címke, amit egy későbbi lépés vár.

> ❌ "Each answer comes with citations." · ✅ "Answers drawn from your document collections come with citations."

Gépi jelzés: `SCREEN_TEXT_QUOTED`, `UI_NOT_IN_SOURCE`, `GUIDE_UI_NOT_IN_HELP`, `GUIDE_UI_NO_HELP`.

---

## 1c. EMBERI HANG — amitől nem gépnek hangzik

**SABLON-CÍMKE SOHA nem kerül a szövegbe** („Hook:", „Intro:", „Body:", „Conclusion:", „CTA:"). Ezek NEKED szólnak.

### Amit kerülj

| Fordulat | Helyette |
|---|---|
| „not just X, but Y" | csak mondd meg, mi az |
| „whether you're X or Y" | válaszd ki, kihez beszélsz |
| „Imagine…" nyitás | tény, szám, mi változott és kinek |
| „If you…" / „Have you ever…" / „Think about…" nyitás | tény, szám, mi változott és kinek |

### Amitől emberi lesz

1. **KONKRÉT az általános helyett, de csak valós adattal.** A konkrétum a forrásból jön. Ha nincs rá adat, a mondat
   kimarad: kitalált számot, időt, eredményt SOHA.
2. **VÁLTOZÓ mondathossz.** Rövid mondat. Aztán egy hosszabb, ami végigvezet egy gondolaton, és csak a végén ér célba.
3. **VÁLLALD A KORLÁTOT.** „Ez a funkció csak fizetős csomagban van." Az őszinte bizonytalanság emberi; a mindentudás gépi.
4. **LEGYEN VÉLEMÉNYED — a LÉPÉSEKRŐL, nem a cégekről.** „Ezzel a lépéssel érdemes kezdeni", „ez a beállítás a
   biztonságosabb". Cégeket és termékeket SOHA nem rangsorolunk és nem hasonlítunk össze.
5. **NE minden cikk induljon ugyanúgy.** Néha egy tény vagy szám, néha az, hogy mi változott és kinek, néha egy korlát
   vagy feltétel. Kitalált jelenet vagy szereplő soha; az olvasóhoz intézett kérdés vagy feltétel se.

Az emberi hang nem jelent kitalálást: személyes élményt („múlt héten kipróbáltam") nem írunk, mert nincs mögötte ember.

## 2. Cikk struktúra

### 2a. RÖVIDEN-DOBOZ — a cikk ELSŐ eleme, kötelező

```markdown
# A cikk címe

> **In short:** Egy-két mondat, ami a CÍMBEN feltett kérdésre válaszol:
> mi történt / mit csinál a dolog, és mit jelent ez az olvasónak.
```

- Idézet-blokk (`>`), közvetlenül a `#` főcím után, üres sorral elválasztva.
- 1-2 mondat, **legfeljebb 45 szó**, felvezetés nélkül.
- A CÍM kérdésére válaszol, konkrétan: névvel, számmal, ténnyel. Kitalált tényt itt sem írunk.

**Rossz:** `> **In short:** In this article we look at Google Meet's new features.`
**Jó:** `> **In short:** Google Meet's AI notetaker will soon paste screenshots
of shared screens straight into your notes, so you no longer have to guess what
was on a slide. It's part of "Take notes for me", and no date has been given yet.`

### Hír / magyarázó (a hossz egy helyen él: `core/article-length.js`)

1. Cím, alcím (1 mondat, 100-150 karakter), RÖVIDEN-doboz.
2. Nyitás (1-2 mondat): a forrás leghasznosabb vagy legmeglepőbb ténye. Nem háttér, nem jelenet.
3. 1-4 rövid szakasz, abban a sorrendben, ahogy EZ a hír kívánja; az alcím a lényeget mondja ki.
4. „What this means for you” szakasz: a CÍM kötelező, a tartalma nem űrlap — 1-3 pont, ami CSAK ebből a hírből következik:
   mi változik, kinek, mit tegyen vagy nézzen meg. Tilos a sablon-címke („In everyday life", „For your business or work",
   „If you're just getting started").
5. Utána vége: nincs „Wrap-up”, nincs összefoglaló bekezdés.

Az útmutató szerkezete: `guide-quality-rules.md`. A heti összefoglalóé: a digest-agent promptja.

---

## 3. Címek (Headlines)

- ✅ **Konkrét, leíró**: *"Gemini Can Now Read Your Emails — Here's How to Use It Safely"*
- ✅ **Számokkal**, ha a szöveg annyit ad: *"5 Practical Ways to Use Claude at Work"*
- ✅ **"How to"**, ha a szöveg valódi lépéseket ad: *"How to Turn On Two-Step Sign-In for ChatGPT"*
- ❌ **Click-bait**: *"You Won't BELIEVE What This AI Just Did!"*
- ❌ **Vague**: *"AI News Today"*
- ❌ **Túl szakmai**: *"GPT-5 Implements Mixture-of-Experts Architecture"*
- ❌ **Negatív/ítélkező**: *"OpenAI's GPT-5 is Worse Than Expected"*

**Cím hossza: 60-80 karakter.**

---

## 3b. ÍGÉRET-FEDEZET — amit a cím ígér, azt a szöveg adja meg

**Ez a szabály MINDEN cikkre vonatkozik, bármelyik agent írja.** Akkor lép életbe, ha a cím vagy a felvezető azt ígéri,
hogy az olvasó **meg tud csinálni** valamit: „How to…", „in five minutes", „Set up…", „step by step".

### Ilyenkor KÖTELEZŐ

1. **4-7 külön, számozott lépés-szakasz** (`## Step 1 — …`) — nem egyetlen összevont bekezdés.
2. **Lépésenként annyi szó, amennyi kell (legfeljebb 140)**, önmagában érthetően: mit kell tenni, hol, mi történik utána;
   és **másolható 💬 példa** ott, ahol az olvasó beír valamit.
3. **Sikerellenőrzés** („Akkor sikerült, ha…") CSAK ott, ahol az olvasó tényleg bizonytalan lehet — jellemzően egy-két lépésnél.
4. **Előfeltételek az ELSŐ lépés előtt** (fiók, alkalmazás, fizetős csomag, telefon-verzió).
5. **„Common mistakes" szakasz**: 2-3, ehhez a feladathoz tartozó hiba, mindegyik **a megoldással együtt**.
6. **Hossz: 1000-1400 szó** (≈5-7 perc olvasás). A szám a `core/article-length.js`-ben él; teszt őrzi, hogy itt is ugyanaz álljon.

### Ha nem tudsz valódi lépéseket írni

**Akkor ne ígérd.** Kitalált menünév, gomb-felirat vagy képernyő **TILOS**. Írd meg őszintén magyarázónak, olyan címmel,
amit a szöveg fedez („What X Is and Who It Is For”). Gépi kapu: `HOWTO_TOO_THIN`, `HOWTO_NO_STEPS`.

---

## 4. Mondatszerkezet

- **Aktív hangnem**: ✅ *"OpenAI announced…"* ❌ *"It was announced by OpenAI…"*
- **Bekezdés: legfeljebb 3-4 mondat**, egy gondolat = egy bekezdés.
- Rövid és hosszabb mondatok váltakoznak.

---

## 5. Szakszavak — KÖTELEZŐ MAGYARÁZAT az első előforduláskor

- Zárójelben: *"The new model uses an **LLM (large language model — like the engine behind ChatGPT)** to process your requests."*
- Utána: *"This works through an **API**. In simple terms, an API is just a way for two programs to talk to each other."*
- Analógiával: *"Think of **fine-tuning** like personalizing your phone — you're not changing how the phone works, just how it responds to you."*

| Szakszó | Magyarázat (angolul, ahogy cikkbe kerül) |
|---|---|
| **LLM** | large language model — like the engine behind ChatGPT |
| **API** | a way for programs to talk to each other |
| **Prompt** | the instruction you give to an AI |
| **Token** | a small piece of text (roughly 4 characters) the AI reads |
| **Fine-tuning** | personalizing an AI for a specific task |
| **RAG** | giving the AI access to documents it can look up |
| **Hallucination** | when an AI confidently makes something up |
| **Multimodal** | can handle text, images, audio together |
| **Agent** | an AI that can use tools and take actions |
| **MCP** | a way to give AI access to apps like Gmail or Slack |
| **Context window** | how much text the AI can "remember" in one conversation |
| **Inference** | when the AI actually processes your request |

---

## 6. Számok és mértékegységek

- 1-től 9-ig **betűvel** (*"five main differences"*), 10-től **számjeggyel** (*"10 million users"*); mondat elején mindig betűvel.
- **Termékárat NEM írunk** (lásd 💵 ÁR). A cég befektetési / bevételi bejelentése (*"$150 million"*, a cégnek tulajdonítva)
  és az olvasó saját példaszámai maradhatnak, USD-ben; átváltást NEM találunk ki.
- Amerikai olvasó: mérföld, font, °F — ha a forrás metrikus, maradhat, de ne keverd egy mondaton belül.
- Idő: *"3:30 p.m."* (12 órás). Dátum: **Month D, YYYY** (*"June 5, 2026"*) — nem *"5 June 2026"*.

---

## 7. Idézetek és források

- Minden konkrét szám és tény a kapott HIVATALOS, első kézből való forrásból jön. Ami nincs benne, kimarad.
- A forrást **névvel** említsd a mondatban (*"according to Anthropic's announcement"*). **Külső linket és „Source:” sort NE írj** —
  a hivatalos hivatkozásokat az oldal teszi ki.
- A cég önmagáról szóló állítása mindig neki tulajdonítva: *"OpenAI says the new model handles longer documents."*
- Hírportált NEM idézünk és nem nevezünk meg.

---

## 8. Belső linkek

Kapcsolódó témánál linkelhetsz más cikkünkre, de csak LÉTEZŐ saját cikkre: kitalált URL SOHA. A képeket, a kép-leírást,
az olvasási időt és az MI-jelölést az oldal teszi ki — ezeket ne írd a cikkbe.

---

## 9. Olvashatóság

Felsorolás hosszabb listánál, számozott lista lépéseknél, **bold** a kulcsmondatokra (mértékkel), *italic* gyenge kiemelésnél.

---

## 10. Hibák, amit KERÜLNI kell

1. ❌ *"In today's fast-paced world..."*
2. ❌ *"Are you ready to..."*
3. ❌ *"This will change everything!"*
4. ❌ *"Game changer"*
5. ❌ *"It's no secret that..."*
6. ❌ *"In conclusion..."*
7. ❌ *"As an AI..."*
8. ❌ *"Disrupt"*, *"revolutionary"*, *"unprecedented"*
9. ❌ *"Furthermore", "Moreover", "Henceforth"*
10. ❌ *"It is important to note that..."*

### Ellenőrző kérdések minden cikkre
- ✅ Minden konkrét tény a hivatalos forrásból jön, a cég önállítása „X szerint"?
- ✅ Van „What this means for you” szakasz, ami csak ebből a hírből következik?
- ✅ Minden szakszó magyarázva? Amerikai angol? Aktív hangnem? Bekezdések max 3-4 mondat?
- ✅ Nincs ár, cég/termék-összehasonlítás, rangsor, külső link, MI-lábjegyzet?
- ✅ A cím 60-80 karakter, nem click-bait, és a szöveg fedezi?
