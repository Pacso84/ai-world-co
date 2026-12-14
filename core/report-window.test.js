// ===================================================================
// TESZT — napi jelentés időablaka
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
// A miértet lásd a core/report-window.js fejlécében (a 2026-08-27-i
// KIMARADT napi jelentés: mind a négy futás a sávon kívülre esett).
// ===================================================================

import assert from 'assert/strict';
import { shouldSendReport, KEZDES_ORA, VEGE_ORA, riportNap, riportFejlec } from './report-window.js';
import { readFileSync } from 'fs';
import { TURELEM_ORA } from './pipeline-watchdog.js';

const MA = '2026-08-27';
const TEGNAP = '2026-08-26';

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ✅ ' + name); };

console.log('🧪 napi jelentés — időablak\n');

t('A VALÓDI ESET: a 2026-08-27-i négy futás közül a 16:07-es MEHETETT VOLNA', () => {
  // Ez a teszt a hibát rögzíti. A régi sáv (7-15) mind a négyet kizárta,
  // és aznap nem ment ki jelentés — pedig 9 hír + 5 útmutató megjelent.
  const orak = [4, 5, 16, 18];          // 04:20, 05:37, 16:07, 18:29 UTC
  const mehet = orak.filter(h => shouldSendReport({ hour: h, lastSent: TEGNAP, today: MA }).send);
  // 2026-09-06: az ablak 07 → 05 UTC-re tágult, ezért az 05:37-es futás IS átmegy.
  // Ez épp a lényeg: aznap az 05:37-es volt az első futás, ami vihette volna a
  // jelentést (utólag kiderült, hogy az nem kimaradt slot volt, hanem 5,6 órát
  // késett). A 04:20-as marad kizárva — hajnalban tényleg ne ébresszen.
  // 2026-11-10 (téli idő, ablak 06–22 UTC): az 05:37-es most hajnalnak számít
  // (06:37 magyar idő) — pont ilyen futás küldte ki 11-10-én 06:33-kor a jelentést.
  assert.deepEqual(mehet, [16, 18], 'a délutáni futásoknak át kell menniük');
});

t('a hajnali futás NEM ébreszt', () => {
  // 2026-09-06: a határ 07 → 05 UTC. Hajnal = 00-04 UTC (02:00-06:59 magyar
  // nyári idő). Az 5 és a 6 MOST MÁR átmegy — ez a user döntése („7:00-tól").
  for (let h = 0; h < KEZDES_ORA; h++) {   // télen 0–5, nyáron 0–4
    const r = shouldSendReport({ hour: h, lastSent: TEGNAP, today: MA });
    assert.equal(r.send, false, h + 'h átment');
    assert.ok(r.reason.includes('hajnal'), r.reason);
  }
});

t('a késő esti futás sem', () => {
  for (let h = VEGE_ORA + 1; h <= 23; h++) {   // télen 23, nyáron 22–23
    assert.equal(shouldSendReport({ hour: h, lastSent: TEGNAP, today: MA }).send, false, h + 'h átment');
  }
});

t('a sávon belül minden óra mehet', () => {
  for (let h = KEZDES_ORA; h <= VEGE_ORA; h++) {
    assert.equal(shouldSendReport({ hour: h, lastSent: TEGNAP, today: MA }).send, true, h + 'h elakadt');
  }
});

t('épp a két határon', () => {
  assert.equal(shouldSendReport({ hour: KEZDES_ORA - 1, lastSent: TEGNAP, today: MA }).send, false);
  assert.equal(shouldSendReport({ hour: KEZDES_ORA, lastSent: TEGNAP, today: MA }).send, true);
  assert.equal(shouldSendReport({ hour: VEGE_ORA, lastSent: TEGNAP, today: MA }).send, true);
  assert.equal(shouldSendReport({ hour: VEGE_ORA + 1, lastSent: TEGNAP, today: MA }).send, false);
});

t('🔢 a határok ÉRTÉKE is rögzítve — nem csak a reláció', () => {
  // A fenti teszt ÖNHIVATKOZÓ: a konstansokkal méri a konstansokat, tehát
  // csak rossz relációs jelet fog meg, rossz ÉRTÉKET soha. Kimérve: a
  // VEGE_ORA 21→19-re, a KEZDES_ORA 7→9-re volt állítható úgy, hogy minden
  // teszt zöld maradjon. Ezért kell literál.
  // 2026-09-06, USER-DÖNTÉS: 07–20 → 05–21 UTC (magyar nyári idő 7:00–23:00).
  // MIÉRT TÁGÍTOTTUK: az őrkutya türelme 9,5 → 14 óra lett (a GitHub ütemezője
  // sokkal pontatlanabb, mint 08-27-én: a mért leghosszabb NORMÁL szünet 13,4 óra,
  // ezért havi 9 FÖLÖSLEGES pótfutás indult). A lenti „🔒 az ablak TÁGABB" teszt
  // viszont megköveteli, hogy az ablak nagyobb legyen az őrkutya legnagyobb
  // résénél — 14 órás türelemhez ez 17 órás ablakot kíván.
  // A kettő EGYÜTT mozog: az egyiket a másik nélkül átállítani hibát okoz.
  assert.equal(KEZDES_ORA, 6, '06 UTC = 07:00 magyar TÉLI idő — ne ébresszen korábban (nyáron 5)');
  assert.equal(VEGE_ORA, 22, '22 UTC = 23:59-ig magyar TÉLI idő (a 22-es óra MÉG átmegy; nyáron 21)');

  // A cron három slotja: 00, 08, 16 UTC. A jelentés a 08-as és a 16-os
  // slotból is mehessen, mert bármelyik kimaradhat.
  for (const slot of [8, 16]) {
    assert.equal(shouldSendReport({ hour: slot, lastSent: TEGNAP, today: MA }).send, true,
      'a ' + slot + ':00 UTC cron-slot nem fér bele');
  }
  assert.equal(shouldSendReport({ hour: 0, lastSent: TEGNAP, today: MA }).send, false,
    'a 00:00 UTC slot ne küldjön — az 02:00 magyar idő');
});

// ── amitől NEM szabad elszabadulnia ───────────────────────────────
t('NAPONTA EGYSZER — a dedup a tágabb sávval is tart', () => {
  // EZ a napi egyszeri küldés valódi őre, nem az időablak. A nap
  // mindhárom (ma: négy) futása ugyanabba a sávba eshet.
  for (const h of [7, 12, 16, 18, 21]) {
    const r = shouldSendReport({ hour: h, lastSent: MA, today: MA });
    assert.equal(r.send, false, h + 'h duplikált');
    assert.ok(r.reason.includes('ma már ment'), r.reason);
  }
});

t('a dedup a sorrendben ELŐL van — beszédesebb indok', () => {
  // A régi kód a nap harmadik futásánál is "sávon kívül"-t írt, holott
  // a valódi ok az volt, hogy már ment.
  //
  // ⚠️ AZ ÓRA ITT SÁVON KÍVÜLI (hajnal) — SZÁNDÉKOSAN. Az első változat
  // `hour: 12`-t használt, ami BENNE van az ablakban, így fordított
  // sorrenddel is átment volna: tautológia volt, nem teszt. Csak egy
  // olyan óra dönti el a sorrendet, amit MINDKÉT kapu elutasítana.
  const r = shouldSendReport({ hour: 3, lastSent: MA, today: MA });
  assert.equal(r.send, false);
  assert.ok(r.reason.includes('ma már ment'), 'a dedupnak kell elöl lennie, ez jött: ' + r.reason);
  assert.ok(!r.reason.includes('hajnal'), 'az ablak válaszolt előbb: ' + r.reason);
});

t('🗓️ NAP-KAPU (heti riport): csak vasárnap, de a --force azt is megkerüli', () => {
  // Ez a kapu a core/search-report.js-ből költözött ide, hogy a --force
  // SORRENDJE tesztelhető legyen: ott kézzel írt `!FORCE &&` őrizte, és
  // azt a fájlt nem lehet importálni (feltétel nélkül hívja a main()-t).
  const alap = { hour: 12, lastSent: '2026-W34', today: '2026-W35', onlyOnDay: 0, periodNev: 'ezen a héten' };
  assert.equal(shouldSendReport({ ...alap, day: 0 }).send, true, 'vasárnap mennie kell');
  for (const nap of [1, 2, 3, 4, 5, 6]) {
    const r = shouldSendReport({ ...alap, day: nap });
    assert.equal(r.send, false, nap + '. napon átment');
    assert.ok(r.reason.includes('nem vasárnap'), r.reason);
  }
  // A --force a nap-kaput is megkerüli — pontosan úgy, ahogy a régi
  // `if (FORCE) return true;` tette a guard() legelső soraként.
  assert.equal(shouldSendReport({ ...alap, day: 3, force: true }).send, true, 'a --force elakadt a nap-kapun');
  // ...és a nap-kapu a dedup ELŐTT szól, mint régen.
  const h = shouldSendReport({ ...alap, day: 3, lastSent: '2026-W35' });
  assert.ok(h.reason.includes('nem vasárnap'), h.reason);
  // onlyOnDay nélkül a `day` teljesen közömbös (a napi jelentés útja).
  for (const nap of [0, 1, 5]) {
    assert.equal(shouldSendReport({ hour: 12, lastSent: TEGNAP, today: MA, day: nap }).send, true);
  }
});

t('a TEGNAPI küldés nem blokkolja a mait', () => {
  assert.equal(shouldSendReport({ hour: 8, lastSent: TEGNAP, today: MA }).send, true);
});

t('⚠️ itt a "NEM TUDOM" = "IGEN" — az őrkutyával SZÁNDÉKOSAN ellentétesen', () => {
  // Ott a vak cselekvés fizetős pipeline-futás; itt egy Telegram-üzenet,
  // amit a dedup naponta egyre fog. A rossz hallgatás a drágább hiba.
  for (const rossz of [null, undefined, NaN, '12', 7.5, -1, 24, {}]) {
    const r = shouldSendReport({ hour: rossz, lastSent: TEGNAP, today: MA });
    assert.equal(r.send, true, String(rossz) + ' némán elnyelte a jelentést');
    assert.ok(r.reason.startsWith('ISMERETLEN'), 'legyen LÁTHATÓ: ' + r.reason);
  }
  // ...de a dedup az ismeretlen óránál is erősebb — nem lesz belőle spam.
  assert.equal(shouldSendReport({ hour: NaN, lastSent: MA, today: MA }).send, false);
});

t('HETI riport: ugyanez a kapu, időszak-kulccsal', () => {
  // A core/search-report.js-ben szó szerint ugyanaz a két sor élt. Ott
  // ROSSZABB a hiba: vasárnap ÉS sávon belül kell futnia, tehát egy
  // kicsúszott vasárnap az EGÉSZ HÉT riportját elviszi.
  const HET = '2026-W35', ELOZO = '2026-W34';
  assert.equal(shouldSendReport({ hour: 16, lastSent: ELOZO, today: HET, periodNev: 'ezen a héten' }).send, true);
  const r = shouldSendReport({ hour: 12, lastSent: HET, today: HET, periodNev: 'ezen a héten' });
  assert.equal(r.send, false);
  assert.ok(r.reason.startsWith('ezen a héten már ment'), r.reason);
});

t('a --force mindent megkerül', () => {
  assert.equal(shouldSendReport({ hour: 3, lastSent: MA, today: MA, force: true }).send, true);
  assert.equal(shouldSendReport({ force: true }).send, true);
});

t('🔒 az ablak TÁGABB az őrkutya legnagyobb résénél', () => {
  // Ez a teszt KÉT MODUL összeillését őrzi, és pont az a fajta összefüggés,
  // ami külön-külön nézve láthatatlan.
  //
  // A pipeline-őrkutya TURELEM_ORA (9,5) után beavatkozik, óránként ellenőriz,
  // tehát két futás közt a legnagyobb rés ≈ 9,5 + 1 óra várakozás + indulás.
  // Ha ez a legnagyobb rés KISEBB, mint a riport-ablak hossza, akkor minden
  // ablakba muszáj beleesnie legalább egy futásnak.
  // ⚠️ AMIT EZ NEM BIZONYÍT — a cím SZÁNDÉKOSAN nem „lehetetlen", mert az
  // erősebb lenne, mint a bizonyíték (a hiba, amit a teszt őriz, épp egy
  // túl magabiztos feltevésből született):
  //   1. ha maga az őrkutya bukik (a dispatch hibázik, és a BOKES_SZUNET_ORA
  //      miatt 4 órát vár az újrapróbával), a rés megnő;
  //   2. a rés a futás INDULÁSÁRÓL szól, a `guard()` viszont a riport-lépésnél
  //      olvas órát, egy 10-23 perces pipeline VÉGÉN — ezt fedi a pipelineOra;
  //   3. job-időtúllépésnél a GitHub az `if: always()` lépéseket is KIHAGYJA
  //      (lásd auto.yml fejléc), tehát olyan futásból nincs riport, ablaktól
  //      függetlenül. Két egymás utáni időtúllépés újra néma napot adhat.
  // A 08-27-i hibát (a GitHub kihagy egy futást, mi jól működünk) kizárja —
  // ennél többet nem állít.
  const ablakOra = VEGE_ORA - KEZDES_ORA + 1;      // 07..20 → 14 óra
  const pipelineOra = 0.5;                         // futás-indulástól a riport-lépésig
  const legnagyobbRes = TURELEM_ORA + 1 + 0.5;     // észlelés + indulás

  assert.ok(legnagyobbRes < ablakOra - pipelineOra,
    'A riport-ablak (' + ablakOra + ' ó, a pipeline hosszát levonva ' + (ablakOra - pipelineOra) +
    ' ó) NEM nagyobb az őrkutya legnagyobb résénél (' + legnagyobbRes + ' ó) — így megint ' +
    'kimaradhat egy jelentés. Ha szűkíted az ablakot vagy növeled a TURELEM_ORA-t, EZT gondold végig.');
});

t('az indoklás MINDIG mond valamit', () => {
  // A napló ebből derül ki; a néma "false" nem elég.
  for (const be of [{ hour: 3 }, { hour: 12 }, { hour: 23 }, { hour: 12, lastSent: MA }]) {
    const r = shouldSendReport({ today: MA, lastSent: TEGNAP, ...be });
    assert.ok(typeof r.reason === 'string' && r.reason.length > 5, JSON.stringify(be));
  }
  assert.equal(typeof shouldSendReport().reason, 'string', 'paraméter nélkül sem néma');
});

// ===================================================================
// 📅 A NAPI JELENTÉS A LEZÁRT TEGNAPI NAPRÓL SZÓL (2026-12-14, user-döntés)
// ===================================================================
// User: „ma kaptam jelentést mai dátummal, de nem telt le a nap — akkor hogyan kaptam napi jelentést?”
// A 12-14-i riport 06:15 UTC-kor (07:15 magyar idő) ment ki „Napi jelentés — 2026-12-14” címmel, a
// „ma megjelent” cikkekkel, holott a látogató- és költségszám már akkor is a TEGNAPRÓL szólt.
// User választása: reggel jön, a lezárt tegnapi napról — a cím és a számok is a tegnapé.
t('📅 riportNap = a lezárt TEGNAPI UTC-nap (12-14 reggel → 12-13)', () => {
  assert.equal(riportNap(Date.parse('2026-12-14T06:15:25Z')), '2026-12-13');
  assert.equal(riportNap(Date.parse('2026-12-14T21:59:00Z')), '2026-12-13');
  assert.equal(riportNap(Date.parse('2026-01-01T07:00:00Z')), '2025-12-31');   // év-határ
});
t('📅 a fejléc a riport napját írja, és kimondja, hogy tegnapi, lezárt nap', () => {
  const f = riportFejlec('2026-12-13');
  assert.ok(f.includes('2026-12-13') && /tegnap/.test(f) && /lezárt/.test(f), f);
  assert.ok(!f.includes('2026-12-14'));
});
// 🔌 BEKÖTÉS-ŐR: a daily-report.js-t nem lehet importálni (feltétel nélkül hívja a main()-t), ezért
// forrásszinten nézzük, hogy a fejléc és a napi számlálók a riportNap()-ot használják. A 12-14-i
// hibás alak (`📊 *Napi jelentés — ${today()}*` + published_at === today()) ezen bukik.
t('🔌 a daily-report.js fejléce és napi számlálói a riportNap()-ot használják', () => {
  const src = readFileSync(new URL('./daily-report.js', import.meta.url), 'utf-8').replace(/\r\n/g, '\n');
  assert.ok(!/Napi jelentés — \$\{today\(\)\}/.test(src), 'a fejléc még a MAI dátumot írja');
  assert.ok(/riportFejlec\(RIPORT_NAP\)/.test(src), 'a fejléc nem a riportFejlec(RIPORT_NAP)');
  assert.ok(/const dayStr = RIPORT_NAP;/.test(src), 'az „Új tartalom” nem a riport napját számolja');
  assert.ok(!/Új tartalom ma:/.test(src), 'az „Új tartalom ma” felirat maradt');
  assert.ok(/posted_at\)\.slice\(0, 10\) === RIPORT_NAP/.test(src), 'a FB-poszt-szám nem a riport napjáé');
});

console.log(`\n✅ ${pass} teszt rendben`);
