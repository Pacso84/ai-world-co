// ===================================================================
// TESZT — nyitómondat-változatosság
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
//
// MIÉRT (2026-08-16, mérve): a betiltott „Imagine…" nyitás eltűnt (23,6% →
// 0,6%), de részben rokon fordulatok léptek a helyére („Picture this…",
// „You've been…"). A modell a SZÓT kerüli meg, nem a SZOKÁST — ezért a
// szokást mérjük, így a jövőbeli divatszavak is fennakadnak.
// ===================================================================

import assert from 'assert/strict';
import { readFileSync } from 'fs';
import {
  firstParagraph, openingSignature, repetitionIssue,
  frissNyitasokMappabol, kopottKezdesek, nyitasSzabalyBlokk,
  WINDOW, MAX_SAME, SIGNATURE_WORDS
} from './opening-variety.js';

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ✅ ' + name); };

console.log('🧪 nyitómondat-változatosság\n');

const CIKK = `---
title: "How to Spot a Deepfake"
subtitle: "A short guide"
tags: ["ai-safety"]
---

# How to Spot a Deepfake

> **In short:** check the eyes, the audio and the source.

You have been scrolling for an hour when a familiar face says something odd.
`;

t('⚠️ a nyitómondat NEM a címsor', () => {
  // EZ FOGOTT MEG (2026-08-16): az első mérésem a `# How to…` H1-et vette
  // nyitómondatnak, és „55× how to" jött ki — értelmetlen eredmény.
  const p = firstParagraph(CIKK);
  assert.ok(p.startsWith('You have been scrolling'), 'a valódi első bekezdés jön');
  assert.ok(!/^#/.test(p), 'nem címsor');
  assert.ok(!/In short/.test(p), 'nem a Röviden-doboz');
});

t('a frontmattert levágja', () => {
  // A frontmatter önmagában 400+ karakter lehet — enélkül a mérés a cikk
  // szövegébe bele sem néz. (Ez is megfogott.)
  assert.ok(!firstParagraph(CIKK).includes('title:'));
  assert.equal(firstParagraph('---\na: 1\n---\n\nPlain opening here.'), 'Plain opening here.');
});

t('listát, képet, táblázatot is átlép', () => {
  const md = '# Cím\n\n- első pont\n- második\n\n![kep](a.jpg)\n\n| a | b |\n\nEz az igazi kezdés.';
  assert.equal(firstParagraph(md), 'Ez az igazi kezdés.');
});

t('az ujjlenyomat az első három szó, kisbetűsen', () => {
  assert.equal(openingSignature('Picture this: your inbox is full.'), 'picture this your');
  assert.equal(openingSignature('PICTURE THIS — your inbox!'), 'picture this your');
  assert.equal(SIGNATURE_WORDS, 3);
});

t('túl rövid vagy hiányzó nyitásra NEM ítélünk', () => {
  assert.equal(openingSignature('Hi there'), '', 'két szó kevés');
  assert.equal(openingSignature(''), '');
  assert.equal(openingSignature(null), '');
  assert.equal(repetitionIssue('', ['a b c']), null);
});

t('🔁 a sokadik azonos kezdést jelzi (szoros háló)', () => {
  // A MAI valódi modrunk: "By the end of…" — 60 friss cikkből 7×.
  const uj = 'By the end of this guide you will have a working setup.';
  const regi = [
    'By the end of this article you will know the answer.',
    'By the end of the week you can finish the whole thing.',
    'By the end of today you will have sent the email.',
    'A completely different opening sentence here.'
  ];
  const r = repetitionIssue(uj, regi, { window: 20, maxSame: 2 });
  assert.ok(r, 'három korábbi ugyanígy kezd — ez már modor');
  assert.equal(r.signature, 'by the end');
  assert.equal(r.count, 3);
  assert.equal(r.loose, false);
});

t('🕸️ a LAZA háló fogja, aminek a 3. szava változik', () => {
  // EZ FOGOTT MEG A TESZTÍRÁSNÁL: a "Picture this: it's…" és a
  // "Picture this: you've…" két KÜLÖN 3 szavas ujjlenyomat, mégis EGY szokás.
  // A 3 szavas háló alatt átcsúszna; a 2 szavas elkapja.
  const uj = 'Picture this your inbox is full again today.';
  const regi = [
    'Picture this a cluttered desktop full of files.',
    "Picture this it's late and the report is due.",
    "Picture this you've just opened a long email.",
    'Picture this the phone rings during dinner time.'
  ];
  const szoros = repetitionIssue(uj, regi, { maxSame: 99, maxSameLoose: 99 });
  assert.equal(szoros, null, 'a 3 szavas háló önmagában ezt NEM fogná');
  const r = repetitionIssue(uj, regi, { maxSame: 2, maxSameLoose: 3 });
  assert.ok(r, 'a laza háló viszont igen');
  assert.equal(r.signature, 'picture this');
  assert.equal(r.loose, true);
});

t('a megengedett ismétlődés belefér', () => {
  const uj = 'By the end of this you are done.';
  const regi = ['By the end of the day it works.', 'Something else entirely different here.'];
  assert.equal(repetitionIssue(uj, regi), null, '1 ismétlés még nem modor');
});

t('csak az ABLAKON belülre néz', () => {
  // A régi cikkek kezdése nem érdekes — a mostani termés egyhangúsága számít.
  const uj = 'Picture this: your inbox is full.';
  const regi = [
    'Fresh and different opening one.',
    'Fresh and different opening two.',
    'By the end of old article three.',
    'By the end of old article four.',
    'By the end of old article five.'
  ];
  assert.equal(repetitionIssue(uj, regi, { window: 2, maxSame: 2 }), null,
    'a két legfrissebb más — az ablakon kívüli nem számít');
});

t('MINDEN divatszót elkap, nem csak a maiakat', () => {
  // A lényeg: nincs tiltólista. Bármilyen ÚJ, ismétlődő fordulat fennakad.
  const uj = 'Zorblax the quantum wombat arrives.';
  const regi = Array(4).fill('Zorblax the quantum llama arrives.');
  const r = repetitionIssue(uj, regi);
  assert.ok(r, 'kitalált fordulat is fennakad — nem kell hozzá szótár');
  assert.equal(r.count, 4);
});

t('rossz bemenetre nem esik szét', () => {
  assert.equal(repetitionIssue('Some opening words here', null), null);
  assert.equal(repetitionIssue('Some opening words here', 'nem tömb'), null);
  assert.equal(repetitionIssue(null, []), null);
  assert.equal(repetitionIssue(), null);
});

t('⚖️ a küszöb MEGENGEDŐBB, mint a mért maximum', () => {
  // EZ CSÚSZOTT EL (2026-08-16, kódellenőrzés): MAX_SAME = 2 volt, vagyis már
  // 3 egyezésnél riasztott — pontosan annyinál, amennyi a VÁLTOZATLAN élő
  // anyagon a mért maximum („by the end", 20 cikkes ablakban 3×). A modul
  // tehát a saját kalibrációjának mondott ellent: az első futásától kezdve
  // riasztott volna olyanra, amit a mérés még normálisnak talált.
  const MERT_MAXIMUM = 3;        // 60 éles cikken mérve, 2026-08-16
  assert.ok(MAX_SAME >= MERT_MAXIMUM,
    `a küszöb (${MAX_SAME}) nem lehet szigorúbb a mért maximumnál (${MERT_MAXIMUM})`);

  const uj = 'By the end of this guide you are done.';
  const meg = Array(MERT_MAXIMUM).fill('By the end of the day it works.');
  assert.equal(repetitionIssue(uj, meg), null,
    'a mért maximum még NEM modor — alapértékkel sem riaszthat');

  const mar = [...meg, 'By the end of the week it works too.'];
  assert.ok(repetitionIssue(uj, mar), 'eggyel több viszont már igen');
});

t('a vízszintes vonal NEM nyitómondat', () => {
  // 725-ből 6 cikknél a házi `---` (a Röviden-doboz és a szöveg között) lett
  // a "nyitómondat", és ott a mérés NÉMÁN kikapcsolt (2026-08-16).
  // Egy őr, ami csendben nem őriz, rosszabb a semminél: azt hisszük, véd.
  const kulon = '# Cím\n\n> **In short:** rövid.\n\n---\n\nEz az igazi kezdés itt.';
  assert.equal(firstParagraph(kulon), 'Ez az igazi kezdés itt.', 'önálló vonal');

  const tapadt = '# Cím\n\n> **In short:** rövid.\n\n---\nEz az igazi kezdés itt.';
  assert.equal(firstParagraph(tapadt), 'Ez az igazi kezdés itt.', 'a bekezdéshez tapadó vonal');

  assert.equal(firstParagraph('# Cím\n\n***\n\nCsillagos vonal után jön.'), 'Csillagos vonal után jön.');
  assert.notEqual(openingSignature(kulon), '', 'van értelmezhető ujjlenyomat');
});

// ===================================================================
// ♻️ 2026-12-08 — ELŐRE SZÓLÓ SZABÁLY AZ ÍRÓNAK
// MÉRVE: az utolsó 60 cikkből 30 „If you / Have you / Think about” nyitással
// indult; az utólagos tanács 33× szólt 58 nap alatt, hatás nélkül.
// ===================================================================
t('♻️ a nyitó-szabály MINDIG tiltja a három olvasóhoz intézett formát', () => {
  const b = nyitasSzabalyBlokk([]);
  for (const s of ['"If you…"', '"Have you…"', '"Think about…"']) assert.ok(b.includes(s), s + ' benne van');
  assert.ok(/HARD RULE/.test(b), 'kötelező szabályként megy');
  assert.ok(!/Open instead[^\n]*question/i.test(b),'NEM javasol kérdést (az vitt a „Have you ever…” felé)');
});

t('♻️ az élő lista a KOPOTT kezdést tiltja, a ritkát nem', () => {
  const regi = [
    'Most of us type a question.', 'Most of us never check.', 'Every time you log in.',
    'Have you ever wondered?', 'Have you ever used it?', 'Sheets now speaks 28 more languages.',
  ];
  assert.deepEqual(kopottKezdesek(regi), ['most of'], 'a 2× „most of” kopott; az 1× nem; az állandó nem duplázódik');
  const b = nyitasSzabalyBlokk(regi);
  assert.ok(b.includes('"Most of…"'), 'az élő tilalom bekerül a promptba');
  assert.ok(!b.includes('"Every time…"'), 'az egyszeri kezdés szabad');
  assert.ok(!/overused/.test(nyitasSzabalyBlokk(['Egy.', 'Kettő más.'])), 'kopott nélkül nincs élő sor');
});

t('♻️ a mappa-olvasó a PUBLIKÁLT cikkek nyitását adja, frissek elöl; hibán []', () => {
  const fajlok = {
    'ARTICLE_a.json': { _meta: { published_at: '2026-12-01' }, article_markdown: '# A\n\nRégebbi kezdés itt.' },
    'ARTICLE_b.json': { _meta: { published_at: '2026-12-08' }, article_markdown: '# B\n\n> **In short:** x.\n\nFriss kezdés itt.' },
    'ARTICLE_c.json': { _meta: {}, article_markdown: '# C\n\nNem publikált.' },
    'REJECTED_d.json': { _meta: { published_at: '2026-12-09' }, article_markdown: '# D\n\nElutasított.' },
  };
  const fs = { readdirSync: () => Object.keys(fajlok), readFileSync: p => JSON.stringify(fajlok[p.split('/').pop()]), join: (a, b) => a + '/' + b };
  assert.deepEqual(frissNyitasokMappabol('x', fs), ['Friss kezdés itt.', 'Régebbi kezdés itt.']);
  assert.deepEqual(frissNyitasokMappabol('x', { ...fs, readdirSync: () => { throw new Error('nincs'); } }), []);
});

t('♻️ a hír- ÉS az útmutató-író promptja megkapja a szabályt (forrás-őr)', () => {
  // agent-modult NEM importálunk (feltétel nélküli main()) — a forrásszöveget nézzük.
  for (const f of ['../agents/iro/agent.js', '../agents/guide/agent.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf-8');
    const lecke = src.slice(src.indexOf('async function loadLessons'), src.indexOf('async function loadLessons') + 1200);
    assert.ok(/nyitasSzabalyBlokk\(frissNyitasokMappabol\(/.test(lecke), f + ': a loadLessons fűzi a szabályt');
    assert.ok(/if \(!hits\.length\) return nyitas;/.test(lecke), f + ': lecke nélkül is megy');
  }
});

t('az alapértékek épek', () => {
  assert.ok(WINDOW >= 10 && WINDOW <= 60, 'se túl szűk, se értelmetlenül tág');
  assert.ok(MAX_SAME >= 1, 'egy véletlen egyezés ne riasszon');
});

// ── NYITÓ-KAPU (12-28) — valódi, kiment nyitásokból ──
const { tiltottNyitas, nyitasJavito, nyitasKifogas } = await import('./opening-variety.js');
const REGI = 'Most people who try an AI video generator run into the same problem. The first clip is almost right, so you tweak the prompt and render again, then again, and suddenly the budget is gone.';
const NYCIKK = '---\ntitle: "x"\n---\n\n# How to Make AI Videos Fast\n\n> **In short:** Plan your takes.\n\n' + REGI + '\n\n## Plan\n\nPicsart has two Firegoat models. A clip lasts 4 seconds.\n';
const JO = 'Every re-render of an almost-right clip spends more credits, and the budget can vanish before you have a result you like. Once you plan your takes, the cost becomes predictable.';
const kap = (...v) => { let i = 0; return async () => ({ text: JSON.stringify({ opening: v[Math.min(i++, v.length - 1)] }), costUsd: 0.001 }); };
t('nyitó-kapu: a valódi kopott kezdéseket felismeri, a jókat nem', () => {
  for (const s of ['Have you ever repeated your problem to a chatbot three times?', 'If you have used an AI chatbot and wondered', "Imagine you're texting a friend about a gift", 'Think about a task you repeat every week', "You've probably asked a chatbot to draft an email", 'Picture a 90-page lease', 'Most of us search', 'Many guests scan a QR code']) assert.ok(tiltottNyitas('# T\n\n' + s + ' and more words here.'), s);
  for (const s of ['A forty-page report lands in your inbox at four.', 'Job scams are common, and they often look polite.', 'Google has a newer setting.', 'Almost nobody on Picsart was asking an AI agent.']) assert.ok(!tiltottNyitas('# T\n\n' + s), s);
});
{
  const r = await nyitasJavito({ md: NYCIKK, ask: kap(JO) });
  const kikapcsolva = await nyitasJavito({ md: NYCIKK, ask: kap(JO), be: false });
  const rossz = await nyitasJavito({ md: NYCIKK, ask: kap('Most people waste credits on clips that are almost right, and that is a real problem for them.') });
  const masodik = await nyitasJavito({ md: NYCIKK, ask: kap('Have you wasted credits on clips again and again without any result that you like?', JO) });
  const hiba = await nyitasJavito({ md: NYCIKK, ask: async () => { throw new Error('x'); } });
  t('🔑 nyitó-kapu: CSAK a nyitó bekezdés változik; rossz válasznál, hibánál, kikapcsolva marad az eredeti', () => {
    assert.ok(r.atirt); assert.equal(r.md, NYCIKK.replace(REGI, JO));
    assert.ok(masodik.atirt && masodik.md === r.md, 'a második próba számít');
    for (const x of [kikapcsolva, rossz, hiba]) assert.equal(x.md, NYCIKK);
  });
}
t('🔑 nyitó-kapu: új szám, új név, link, töltelékmondat nem mehet be', () => {
  const k = s => nyitasKifogas(s, REGI, NYCIKK);
  assert.equal(k(JO), '');
  assert.equal(k(JO + ' It saves 40 percent.'), 'új szám');
  assert.equal(k(JO + ' The tool by Adobe helps.'), 'új név');
  assert.equal(k(JO + ' See https://x.example for more.'), 'formázás');
  assert.equal(k(JO + ' The sections below explain how.'), 'töltelékmondat');
});
t('🔌 nyitó-kapu bekötve, a kitalálás-vágó ELŐTT', () => {
  const s = readFileSync(new URL('../agents/ellenorzo/agent.js', import.meta.url), 'utf-8');
  assert.ok(s.indexOf('await nyitasJavito(') > 0 && s.indexOf('await nyitasJavito(') < s.indexOf('await kitalalasVago('));
});

console.log('\n✅ opening-variety.test: mind a ' + pass + ' eset rendben');
