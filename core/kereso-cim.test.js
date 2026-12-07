// ===================================================================
// TESZT — heti Bing-mért kereső-cím csiszolás (core/kereso-cim.js, SEO 4. rész). Ingyenes, hálózat nélkül.
// A számok a 2026-12-02-i valódi Bing GetPageStats-ból (4 hét: 10-31 … 11-27).
// ===================================================================
import assert from 'assert/strict';
import { readdirSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  KERESO_CIM_BE, ablak, oldalStat, eloKor, eloFejKezdete, jeloltek, ertekel, szovegUjj, keresoFejOsszes,
  korEllenorzes, ujKor, bingKeresesek, isoHet, orszem, riportSor, hetEredmeny, BING_CIMKE, keresoFriss, kevertKeresesek,
} from './kereso-cim.js';
import { keresoFej } from './seo-kapuk.js';

let pass = 0, bukott = 0;
const t = (nev, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 Kereső-cím (SEO 4. rész)\n');

const U = 'https://aiworldhq.com/article/';
const het = iso => `/Date(${Date.parse(iso + 'T00:00:00Z')})/`;
const sor = (slug, iso, megj, katt, poz = 5, elo = U) =>
  ({ Query: elo + slug, Date: het(iso), Impressions: megj, Clicks: katt, AvgImpressionPosition: poz, AvgClickPosition: -1 });
const NAP = 86400000;
const MOST = Date.parse('2026-12-02T20:00:00Z');

const MEET = 'how-to-find-your-google-meet-recordings-transcripts-and-notes';
const HF = 'try-free-ai-demos-in-your-browser-with-hugging-face-spaces';
const TEAMS = 'automate-meeting-note-taking-with-microsoft-copilot-in-teams';
const SD = 'how-to-run-stable-diffusion-on-your-computer-without-the-tech-headache';
const SOROK = [
  sor(MEET, '2026-11-13', 1795, 32, 5.0),
  sor(HF, '2026-11-20', 1191, 15, 6.2),
  sor(TEAMS, '2026-11-27', 319, 3, 7.8),
  sor(SD, '2026-11-06', 1466, 128, 5.2),
  sor('kicsi', '2026-11-20', 40, 10, 3),
  sor('messze-hatul', '2026-11-20', 500, 2, 11),
  sor(MEET, '2026-10-23', 9000, 0, 5),                  // az ablakon KÍVÜL (5. hét) — nem számít
  sor(MEET, '2026-11-20', 1, 0, 5, 'https://aiworldhq.com/hu/article/'),   // /hu/ — nem angol cikkoldal
];
const regiFej = { seo: { v: 2, optimised_at: '2026-10-01T00:00:00Z' } };
const cikk = (slug, meta = regiFej) => ({ slug, meta: { slug, ...meta } });
const CIKKEK = [MEET, HF, TEAMS, SD, 'kicsi', 'messze-hatul'].map(s => cikk(s));

t('a kapcsoló BE (user-jóváhagyás 2026-12-02)', () => assert.equal(KERESO_CIM_BE, true));

t('ablak: az utolsó 4 Bing-hét, a hét = hét-vége − 6 nap', () => {
  const a = ablak(SOROK);
  assert.deepEqual(a.hetVegek.map(x => new Date(x).toISOString().slice(0, 10)), ['2026-11-06', '2026-11-13', '2026-11-20', '2026-11-27']);
  assert.equal(new Date(a.tol).toISOString(), '2026-10-31T00:00:00.000Z');
  assert.equal(new Date(a.ig).toISOString(), '2026-11-27T00:00:00.000Z');
});

t('oldalStat: .html és záró / ugyanaz a slug; /hu/ és ablakon kívüli sor kimarad', () => {
  const sorok = [sor('x', '2026-11-27', 100, 2, 4), sor('x.html', '2026-11-20', 100, 4, 6), sor('x/', '2026-11-13', 0, 0, -1), ...SOROK];
  const m = oldalStat(sorok, ablak(sorok));
  assert.deepEqual(m.get('x'), { megj: 200, katt: 6, poz: 5 });
  assert.equal(m.get(MEET).megj, 1795);
});

t('jeloltek (12-02 valódi számai): Meet, HF Spaces, Teams — elveszett kattintás szerint', () => {
  const j = jeloltek(SOROK, CIKKEK, { most: MOST });
  assert.deepEqual(j.map(x => x.slug), [MEET, HF, TEAMS]);
  assert.ok(j[0].elveszett > j[1].elveszett && j[1].elveszett > j[2].elveszett);
  assert.equal(j[0].megj, 1795); assert.equal(j[0].katt, 32); assert.equal(j[2].poz, 7.8);
});

t('jeloltek: a még le nem mért (az ablaknál fiatalabb) élő fej NEM jelölt', () => {
  const cikkek = CIKKEK.map(c => c.slug === MEET ? cikk(MEET, { seo: { v: 2, optimised_at: '2026-11-27T05:58:49Z' } }) : c);
  assert.deepEqual(jeloltek(SOROK, cikkek, { most: MOST }).map(x => x.slug), [HF, TEAMS]);
  // csak a helyi előnézethez (--dry --nem-var-fejre): a fiatal fej is jelölt lehet
  assert.deepEqual(jeloltek(SOROK, cikkek, { most: MOST, fiatalFejIs: true }).map(x => x.slug), [MEET, HF, TEAMS]);
});

const kor = (statusz, at, extra = {}) => ({ cim: 'C', leiras: 'L', at, statusz, ...extra });
const ert = napja => ({ ertekeles: { at: new Date(MOST - napja * NAP).toISOString() } });
const kizar = (korok) => jeloltek(SOROK, CIKKEK.map(c => c.slug === HF ? cikk(HF, { ...regiFej, kereso: { korok } }) : c), { most: MOST }).map(x => x.slug).includes(HF);

t('kizárás: mérés alatt álló oldal', () => assert.equal(kizar([kor('meres', '2026-09-01T00:00:00Z')]), false));
t('kizárás: 12 héten belül visszaállított igen, 13 hete nem', () => {
  assert.equal(kizar([kor('visszaallitva', '2026-08-01T00:00:00Z', ert(77))]), false);
  assert.equal(kizar([kor('visszaallitva', '2026-08-01T00:00:00Z', ert(91))]), true);
});
t('kizárás: 8 héten belül „marad” igen; érvénytelen kör nem zár ki', () => {
  assert.equal(kizar([kor('marad', '2026-09-01T00:00:00Z', ert(49))]), false);
  assert.equal(kizar([kor('ervenytelen', '2026-09-01T00:00:00Z')]), true);
});
t('kizárás: nem élő slug (nincs a cikkek között)', () => {
  assert.equal(jeloltek(SOROK, CIKKEK.filter(c => c.slug !== HF), { most: MOST }).some(x => x.slug === HF), false);
});

t('eloKor: a visszaállított utáni élő kör a korábbi „marad”', () => {
  const A = kor('marad', '2026-09-01T00:00:00Z'), B = kor('visszaallitva', '2026-10-01T00:00:00Z');
  assert.equal(eloKor({ korok: [A, B] }), A);
  assert.equal(eloKor({ korok: [] }), null);
  assert.equal(eloKor(undefined), null);
  assert.equal(eloKor({ korok: [A, kor('meres_nelkul', '2026-10-01T00:00:00Z')] }).statusz, 'meres_nelkul');
});

t('eloFejKezdete: a 2. rész fej-ideje és az élő kör ideje közül a későbbi', () => {
  assert.equal(eloFejKezdete({ seo: { optimised_at: '2026-11-27T05:00:00Z' } }), Date.parse('2026-11-27T05:00:00Z'));
  assert.equal(eloFejKezdete({ seo: { optimised_at: '2026-11-27T05:00:00Z' }, kereso: { korok: [kor('meres', '2026-12-01T00:00:00Z')] } }), Date.parse('2026-12-01T00:00:00Z'));
  assert.equal(eloFejKezdete({}), 0);
});

// ── ÉRTÉKELÉS: csere 11-01 10:00 → teljes hetek utána: 11-13, 11-20, 11-27 (a 11-06-i hét 10-31-én kezdődött)
const CSERE = kor('meres', '2026-11-01T10:00:00Z', { alap: { megj: 1000, katt: 20, arany: 0.02, poz: 5 } });
const hetek = (megjPerHet, kattPerHet, poz = 5, vegek = ['2026-11-06', '2026-11-13', '2026-11-20', '2026-11-27']) =>
  vegek.map(v => sor(MEET, v, megjPerHet, kattPerHet, poz));
const ertekelMeet = (sorok, most = MOST) => ertekel({ ...CSERE }, sorok.map(s => s), { most, slug: MEET });

t('ertekel: 3 teljes hét, jobb arány → marad', () => {
  const r = ertekelMeet(hetek(100, 4));
  assert.equal(r.dontes, 'marad');
  assert.equal(r.ertekeles.megj, 300); assert.equal(r.ertekeles.katt, 12);
  assert.equal(r.ertekeles.tol, '2026-11-07'); assert.equal(r.ertekeles.ig, '2026-11-27');
});
t('ertekel: rosszabb arány → visszaallitva', () => assert.equal(ertekelMeet(hetek(100, 1)).dontes, 'visszaallitva'));
t('ertekel: csak 2 teljes hét → var', () => assert.equal(ertekelMeet(hetek(100, 4, 5, ['2026-11-06', '2026-11-13', '2026-11-20'])).dontes, 'var'));
t('ertekel: kevés megjelenés (< 100), csere óta < 6 hét → var', () => assert.equal(ertekelMeet(hetek(25, 1)).dontes, 'var'));
t('ertekel: kevés megjelenés, de csere óta > 6 hét → a meglévő adatból dönt', () => {
  assert.equal(ertekelMeet(hetek(25, 1), Date.parse('2026-12-20T00:00:00Z')).dontes, 'marad');
});
t('ertekel: a helyezés > 1,5 helyet mozdult → a riport-ok jelzi', () => {
  assert.match(ertekelMeet(hetek(100, 4, 7)).ertekeles.ok, /a helyezés is változott/);
  assert.doesNotMatch(ertekelMeet(hetek(100, 4, 6)).ertekeles.ok || '', /helyezés/);
});

t('szovegUjj: CRLF/LF mindegy, 12 hex', () => {
  assert.match(szovegUjj('a\nb'), /^[0-9a-f]{12}$/);
  assert.equal(szovegUjj('a\r\nb'), szovegUjj('a\nb'));
  assert.notEqual(szovegUjj('a\nb'), szovegUjj('a\nc'));
});

// ── 2. FELADAT: az angol oldal keresőfeje EGY függvényből (build + kimenet-őr)
const FEJ_MD = 'Where to find Google Meet recordings, transcripts and notes in Google Drive after a meeting.';
const fejMeta = korok => ({ seo: { v: 2, eles: true, seo_title: 'Where to Find Google Meet Recordings and Notes', meta_description: 'x'.repeat(130) }, kereso: { korok } });
const JO = kor('meres', '2026-12-01T00:00:00Z', { cim: 'Find Google Meet Recordings in Google Drive', leiras: 'L1' });

t('keresoFejOsszes: kapcsoló KI → pontosan a 2. rész keresoFej-e (valódi cikkeken)', () => {
  const D = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'articles');
  const fajlok = readdirSync(D).filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json')).slice(0, 60);
  for (const f of fajlok) {
    const d = JSON.parse(readFileSync(join(D, f), 'utf-8'));
    const md = String(d.article_markdown || '');
    assert.deepEqual(keresoFejOsszes(d._meta, { lang: 'en', cikkMd: md }), keresoFej(d._meta, { lang: 'en', cikkMd: md }), f);
  }
  assert.deepEqual(keresoFejOsszes(fejMeta([JO]), { lang: 'en', cikkMd: FEJ_MD, be: false }), keresoFej(fejMeta([JO]), { lang: 'en', cikkMd: FEJ_MD }));
});
t('keresoFejOsszes: BE + élő kör → a heti kör címe és leírása', () => {
  assert.deepEqual(keresoFejOsszes(fejMeta([JO]), { lang: 'en', cikkMd: FEJ_MD, be: true }), { cim: JO.cim, leiras: 'L1' });
});
t('keresoFejOsszes: nem angol oldal → a heti kör nem számít', () => {
  assert.deepEqual(keresoFejOsszes(fejMeta([JO]), { lang: 'hu', cikkMd: FEJ_MD, be: true }), keresoFej(fejMeta([JO]), { lang: 'hu', cikkMd: FEJ_MD }));
});
t('keresoFejOsszes: az élő kör már nem fedezett (cikk átírva) → az előző élő kör, ha az sincs → 2. rész', () => {
  const regi = kor('marad', '2026-10-01T00:00:00Z', { cim: 'Google Meet Recordings and Notes in Drive', leiras: 'L0' });
  const rossz = kor('meres', '2026-12-01T00:00:00Z', { cim: 'Google Meet Recordings in Microsoft Teams', leiras: 'L2' });
  assert.deepEqual(keresoFejOsszes(fejMeta([regi, rossz]), { lang: 'en', cikkMd: FEJ_MD, be: true }), { cim: regi.cim, leiras: 'L0' });
  assert.deepEqual(keresoFejOsszes(fejMeta([rossz]), { lang: 'en', cikkMd: FEJ_MD, be: true }), keresoFej(fejMeta([rossz]), { lang: 'en', cikkMd: FEJ_MD }));
});

// ── 3. FELADAT: körkezelés, Bing-keresőszavak, őrszem, riport
t('korEllenorzes: az élő kör címe már nem fedezett (cikk átírva) → érvénytelen', () => {
  const k = { korok: [kor('meres', '2026-12-01T00:00:00Z', { cim: 'Google Meet Recordings in Microsoft Teams', szoveg_ujjlenyomat: szovegUjj(FEJ_MD) })] };
  assert.equal(korEllenorzes(k, FEJ_MD, { most: MOST }).valtozott, true);
  assert.equal(k.korok[0].statusz, 'ervenytelen');
  assert.match(k.korok[0].ertekeles.ok, /a cikk változott, a cím már nem fedezett/);
});
t('korEllenorzes: mérés alatt a szöveg változott, a cím még fedezett → meres_nelkul (a cím él, értékelés nincs)', () => {
  const k = { korok: [kor('meres', '2026-12-01T00:00:00Z', { cim: JO.cim, szoveg_ujjlenyomat: 'aaaaaaaaaaaa' })] };
  assert.equal(korEllenorzes(k, FEJ_MD, { most: MOST }).valtozott, true);
  assert.equal(k.korok[0].statusz, 'meres_nelkul');
  assert.match(k.korok[0].ertekeles.ok, /a tartalom is változott, a mérés nem tiszta/);
  assert.equal(korEllenorzes(k, FEJ_MD, { most: MOST }).valtozott, false);          // második futás: nincs új változás
  assert.equal(korEllenorzes(undefined, FEJ_MD, { most: MOST }).valtozott, false);
});
t('ujKor: mérés-státusz, ujjlenyomat, alap', () => {
  const k = ujKor({ cim: 'C', leiras: 'L', alap: { megj: 1 }, cikkMd: FEJ_MD, at: '2026-12-02T00:00:00Z' });
  assert.deepEqual(k, { cim: 'C', leiras: 'L', at: '2026-12-02T00:00:00Z', szoveg_ujjlenyomat: szovegUjj(FEJ_MD), alap: { megj: 1 }, statusz: 'meres' });
});
t('bingKeresesek: ablakbeli összeg, gyakoriság szerint; navigációs, ár és le nem fedett kimarad', () => {
  const q = (query, iso, megj) => ({ Query: query, Date: het(iso), Impressions: megj, Clicks: 0 });
  const sorok = [q('where to find google meet recordings', '2026-11-27', 20), q('where to find google meet recordings', '2026-11-20', 13),
    q('google meet recordings drive', '2026-11-20', 25), q('google meet log in', '2026-11-20', 90), q('google meet price', '2026-11-20', 80),
    q('zoom recordings', '2026-11-20', 70), q('google meet notes', '2026-10-02', 500)];
  assert.deepEqual(bingKeresesek(sorok, ablak(SOROK), FEJ_MD), ['where to find google meet recordings', 'google meet recordings drive']);
});
t('isoHet: 2026-12-02 → 2026-W49; 2027-01-01 → 2026-W53', () => {
  assert.equal(isoHet(Date.parse('2026-12-02T20:00:00Z')), '2026-W49');
  assert.equal(isoHet(Date.parse('2027-01-01T12:00:00Z')), '2026-W53');
});
t('orszem: a hét lefutása lépteti az utolsó hetet; ugyanaznapi „már volt” nem törli a cserét', () => {
  const o1 = orszem(null, { nap: '2026-12-02', het: '2026-W49', eredmeny: 'lefutott', lefutott: true, csere: [{ slug: 's', cim: 'C' }] }, 'A1');
  assert.equal(o1.utolso_het, '2026-W49');
  const o2 = orszem(o1, { nap: '2026-12-02', het: '2026-W49', eredmeny: 'már volt a héten' }, 'A2');
  assert.deepEqual(o2.csere, [{ slug: 's', cim: 'C' }]); assert.equal(o2.at, 'A2'); assert.equal(o2.utolso_het, '2026-W49');
  const o3 = orszem(o2, { nap: '2026-12-03', het: '2026-W49', eredmeny: 'már volt a héten' }, 'A3');
  assert.deepEqual(o3.csere, []);
});
t('orszem: Bing-hiba nem lépteti a hetet, és hetente egyszer jelez', () => {
  const o1 = orszem({ utolso_het: '2026-W48' }, { nap: '2026-12-02', het: '2026-W49', eredmeny: 'Bing-hiba' }, 'A');
  assert.equal(o1.utolso_het, '2026-W48'); assert.equal(o1.hiba_uj, true);
  assert.equal(orszem(o1, { nap: '2026-12-02', het: '2026-W49', eredmeny: 'Bing-hiba' }, 'B').hiba_uj, true);   // aznap még látszik
  assert.equal(orszem(o1, { nap: '2026-12-03', het: '2026-W49', eredmeny: 'Bing-hiba' }, 'C').hiba_uj, false);  // másnap ugyanazon a héten már nem
});
t('hetEredmeny: ha az AI EGYIK jelöltre sem válaszolt, a hét NEM számít lefutottnak (parkolt pont, 12-07)', () => {
  assert.deepEqual(hetEredmeny({ probalt: 3, valaszNelkul: 3, csere: 0 }), { eredmeny: 'AI-hiba', lefutott: false });
  assert.deepEqual(hetEredmeny({ probalt: 3, valaszNelkul: 2, csere: 0 }), { eredmeny: 'lefutott', lefutott: true }, 'egy kapu-bukás = valódi ítélet');
  assert.deepEqual(hetEredmeny({ probalt: 0, valaszNelkul: 0, csere: 0 }), { eredmeny: 'lefutott', lefutott: true }, 'nincs jelölt = lefutott');
  assert.deepEqual(hetEredmeny({ probalt: 2, valaszNelkul: 1, csere: 1 }), { eredmeny: 'lefutott', lefutott: true });
  const o1 = orszem({ utolso_het: '2026-W48' }, { nap: '2026-12-07', het: '2026-W50', ...hetEredmeny({ probalt: 3, valaszNelkul: 3, csere: 0 }) }, 'A');
  assert.equal(o1.utolso_het, '2026-W48', 'a hét nyitva marad → holnap újrapróbálja');
  assert.equal(o1.hiba_uj, true);
  assert.equal(orszem(o1, { nap: '2026-12-08', het: '2026-W50', eredmeny: 'AI-hiba' }, 'B').hiba_uj, false, 'hetente egyszer jelez');
  assert.equal(riportSor(o1, '2026-12-07'), '⚠️ Kereső-cím: az AI egyik jelöltre sem válaszolt — a következő futás újrapróbálja.');
});
t('riportSor: csere, visszamérés, hiba — csak aznap; info-sorban nincs hibajel', () => {
  const ma = '2026-12-02';
  const csere = riportSor({ nap: ma, csere: [{ slug: 's', cim: 'Where to Find Google Meet Recordings' }, { slug: 't', cim: 'X' }] }, ma);
  assert.equal(csere, '🔎 Kereső-cím: 2 oldal új címet kapott a Bing-keresések alapján (pl. „Where to Find Google Meet Recordings”) — 3 hét múlva visszamérem.');
  const ert = riportSor({ nap: ma, csere: [], ertekeles: { marad: [{ slug: 's', regi: 0.021, uj: 0.04 }], vissza: 1, bizonytalan: 1 } }, ma);
  assert.equal(ert, '🔎 Kereső-cím visszamérve: ✅ 1 marad (2,1% → 4,0%) · ↩️ 1 visszaállítva (a régi cím jobban teljesített) · 1 oldalnál a helyezés is változott, az eredmény bizonytalan.');
  for (const s of [csere, ert]) assert.doesNotMatch(s, /elbukott|⚠️/);
  assert.equal(riportSor({ nap: ma, hiba_uj: true, eredmeny: 'Bing-hiba' }, ma), '⚠️ Kereső-cím: a Bing-adat nem jött le — a héten kimaradt.');
  assert.equal(riportSor({ nap: ma, hiba_uj: true, eredmeny: 'Bing-kulcs hiányzik' }, ma), '⚠️ Kereső-cím: a Bing-kulcs (BING_WM_API_KEY) hiányzik — a héten kimaradt.');
  assert.equal(riportSor({ nap: ma, hiba_uj: true, eredmeny: 'futási hiba' }, ma), '⚠️ Kereső-cím: a heti futás hibával leállt — a héten kimaradt (a napló: „Kereső-cím” CI-lépés).');
  assert.equal(riportSor({ nap: '2026-12-01', csere: [{ slug: 's', cim: 'C' }] }, ma), null);
  assert.equal(riportSor({ nap: ma, eredmeny: 'kikapcsolva' }, ma), null);
  assert.equal(riportSor(null, ma), null);
});

{
  const { seoPrompt } = await import('./seo-iro.js');
  const b = { cim: 'T', alcim: 'S', roviden: 'R', h2k: [], torzs: 'X' };
  t('seoPrompt: Bing-címke', () => {
    const p = seoPrompt(b, { keresesek: ['where to find google meet recordings'], keresesCimke: BING_CIMKE });
    assert.ok(p.includes(BING_CIMKE)); assert.ok(!p.includes('Google (real autocomplete'));
    assert.ok(seoPrompt(b, { keresesek: ['x'] }).includes('What people type into Google (real autocomplete searches)'));
  });
}

// ── 4. FELADAT: IndexNow — a friss heti kör angol lapját be kell jelenteni (a „Frissítve” nem mozdul)
t('keresoFriss: élő kör az ablakon belül → igen; régebbi / kikapcsolva / nincs kör → nem', () => {
  const ABL = 48 * 3600e3;
  const m = at => ({ kereso: { korok: [kor('meres', at)] } });
  assert.equal(keresoFriss(m(new Date(MOST - 2 * 3600e3).toISOString()), { most: MOST, ablakMs: ABL, be: true }), true);
  assert.equal(keresoFriss(m(new Date(MOST - 3 * 86400e3).toISOString()), { most: MOST, ablakMs: ABL, be: true }), false);
  assert.equal(keresoFriss(m(new Date(MOST - 2 * 3600e3).toISOString()), { most: MOST, ablakMs: ABL, be: false }), false);
  assert.equal(keresoFriss({}, { most: MOST, ablakMs: ABL, be: true }), false);
  // visszaállítás is fej-változás: az előző élő kör marad, de a lap <title>-je megváltozott → be kell jelenteni
  const vissza = { kereso: { korok: [kor('marad', '2026-09-01T00:00:00Z'), kor('visszaallitva', '2026-11-01T00:00:00Z', { ertekeles: { at: new Date(MOST - 3600e3).toISOString() } })] } };
  assert.equal(keresoFriss(vissza, { most: MOST, ablakMs: ABL, be: true }), true);
});
t('indexnow.js: a nem friss cikk angol lapját a friss heti kör bejelenti (csak az angolt)', () => {
  const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'indexnow.js'), 'utf-8');
  assert.match(src, /if \(keresoFriss\(d\._meta, \{ most: now, ablakMs: FRESH_HOURS \* 3600e3 \}\)\) urls\.add\(`\$\{site\}\/article\/\$\{sl\}`\);/);
});

// ── Google-keresőjavaslatok is (user 12-02: „de a google trend is benne van?”)
t('kevertKeresesek: Bing elöl, utána a Google-javaslatok, ismétlés nélkül, max 15', () => {
  assert.deepEqual(kevertKeresesek(['a b', 'c'], ['c', 'd', 'A B ']), ['a b', 'c', 'd']);
  assert.deepEqual(kevertKeresesek([], ['x']), ['x']);
  assert.equal(kevertKeresesek(Array.from({ length: 12 }, (_, i) => 'b' + i), Array.from({ length: 12 }, (_, i) => 'g' + i)).length, 15);
  assert.deepEqual(kevertKeresesek(undefined, undefined), []);
});
t('BING_CIMKE: mindkét forrást megnevezi (Bing + Google autocomplete)', () => {
  assert.match(BING_CIMKE, /Bing/); assert.match(BING_CIMKE, /Google autocomplete/);
});

// VALÓDI ADAT: minden élő cikk meta-ja feldolgozható (nem omlik össze, ma senkinek nincs körje)
t('valódi cikkek: eloFejKezdete / eloKor minden élő cikken lefut', () => {
  const D = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'articles');
  let n = 0;
  for (const f of readdirSync(D).filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json'))) {
    const m = JSON.parse(readFileSync(join(D, f), 'utf-8'))._meta || {};
    assert.ok(Number.isFinite(eloFejKezdete(m)));
    eloKor(m.kereso); n++;
  }
  assert.ok(n > 500, `csak ${n} cikk`);
});

console.log(`\n${bukott ? '❌' : '✅'} ${pass} rendben, ${bukott} bukott`);
if (bukott) process.exit(1);
