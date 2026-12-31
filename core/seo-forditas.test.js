// ===================================================================
// TESZT — hu/es keresőcím: kapcsoló, ujjlenyomat, kapuk, érvényes bejegyzés (core/seo-forditas.js)
// Ingyenes, hálózat nélkül. Spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md (0.3)
// ===================================================================
import assert from 'assert/strict';
import { fileURLToPath } from 'url';
import { readFileSync, readdirSync } from 'fs';
import { dirname, join } from 'path';
import { tmpdir } from 'os';
import { mkdtempSync } from 'fs';
import { SEO_HUES_BE } from './seo-kapuk.js';
import { hibaSorok } from './report-lines.js';
import {
  HUES_CIM_MIN, HUES_CIM_MAX, HUES_LEIRAS_MIN, HUES_LEIRAS_MAX,
  ujjlenyomat, markaHianyzik, duplikaltCim, seoForditasKapuk, ervenyesBejegyzes, szotarBetolt, SZOTAR_UT, keresoForditott,
  MAX_PAR, CSOMAG, PARHUZAM, KOR_MS, TARTALEK_MS, CSOMAG_MIN_MS, keretSzunet, jeloltek, csomagPrompt, csomagValasz, seoForditasKor,
  legfeljebbKimarad, ORSZEM_UT, orszemBetolt, orszemIr, seoForditasRiportSor, frissNyelvek, orszemKikapcsolva, orszemKimaradt, orszemHiba, elsoCikkek, mintaSorok
} from './seo-forditas.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = (nev, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
// Aszinkron teszt: az ígéretek a fájl végén bevárva.
const ig = [];
const ta = (nev, fn) => ig.push((async () => {
  try { await fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
})());
console.log('🧪 SEO hu/es keresőcím (seo-forditas)\n');

t('kapcsoló BE (user-jóváhagyás 2026-11-30)', () => assert.equal(SEO_HUES_BE, true));
t('⏱️ „up to 24 hours” → „24 órán át bírja” (Muse Charm, 12-31): a felső határ nem maradhat le', () => {
  const en = 'Meta says its battery lasts up to 24 hours.';
  assert.deepEqual(legfeljebbKimarad(en, 'A Meta szerint 24 órán át bírja az akkumulátora.', 'hu'), ['24']);
  assert.deepEqual(legfeljebbKimarad(en, 'A Meta szerint akár 24 órán át bírja.', 'hu'), []);
  assert.deepEqual(legfeljebbKimarad(en, 'La batería dura 24 horas.', 'es'), ['24']);
  assert.deepEqual(legfeljebbKimarad(en, 'La batería dura hasta 24 horas.', 'es'), []);
});
t('határok: 25–60 / 110–160', () => assert.deepEqual([HUES_CIM_MIN, HUES_CIM_MAX, HUES_LEIRAS_MIN, HUES_LEIRAS_MAX], [25, 60, 110, 160]));
t('SZOTAR_UT a content/seo-forditas.json', () => assert.equal(SZOTAR_UT, join(ROOT, 'content', 'seo-forditas.json')));
t('ujjlenyomat: 12 hex, determinisztikus, a pár bármely részére érzékeny', () => {
  const a = ujjlenyomat('How to Spot AI-Generated Content Creators', 'Learn five quick checks …');
  assert.match(a, /^[0-9a-f]{12}$/);
  assert.equal(a, ujjlenyomat('How to Spot AI-Generated Content Creators', 'Learn five quick checks …'));
  assert.notEqual(a, ujjlenyomat('How to Spot AI-Generated Content Creators', 'Learn six quick checks …'));
  assert.notEqual(a, ujjlenyomat('How to Spot AI-Generated Content Creator', 'Learn five quick checks …'));
});
const EN = { cim: 'How to Manage Gemini Memory and Forget Details', leiras: 'Learn how to manage what Gemini remembers by deleting chat history and editing instructions in the settings you already use.' };
const HU_JO = { cim: 'Mit jegyez meg rólad a Gemini, és hogyan töröld', leiras: 'Megmutatjuk, hogyan nézheted meg és törölheted, mit jegyez meg rólad a Gemini: csevegési előzmények és egyéni utasítások a beállításokban.' };
t('jó magyar pár átmegy', () => assert.deepEqual(seoForditasKapuk({ ...HU_JO, enCim: EN.cim, enLeiras: EN.leiras, nyelv: 'hu', nevek: ['Gemini'] }), []));
t('hu ragozott márkanév elfogadva: Geminiben, Claude-dal, Canvával, ChatGPT-vel', () => {
  assert.deepEqual(markaHianyzik('Emlékek törlése a Geminiben', 'Gemini Memory', 'hu', ['Gemini']), []);
  assert.deepEqual(markaHianyzik('Képek a Claude-dal', 'Claude Images', 'hu', ['Claude']), []);
  assert.deepEqual(markaHianyzik('Plakát a Canvával', 'Canva Poster', 'hu', ['Canva']), []);
  assert.deepEqual(markaHianyzik('Levél a ChatGPT-vel', 'ChatGPT Letter', 'hu', ['ChatGPT']), []);
});
t('12-30: a gyártó által lefordított terméknév is jó (Google Photos → Google Fotók / Google Fotos)', () => {
  const en = 'Google Photos Magic Eraser: Remove Distractions', nevek = ['Google Photos'];
  assert.deepEqual(markaHianyzik('Google Fotók Varázsradír: tüntesd el, ami zavar', en, 'hu', nevek), []);
  assert.deepEqual(markaHianyzik('Borrador mágico de Google Fotos: quita lo que sobra', en, 'es', nevek), []);
  assert.deepEqual(markaHianyzik('Varázsradír: tüntesd el, ami zavar', en, 'hu', nevek), ['Google Photos']);
  assert.deepEqual(markaHianyzik('Google Fotos: tüntesd el, ami zavar', en, 'hu', nevek), ['Google Photos']);
});
t('hiányzó márkanév → MARKANEV (hu és es)', () => {
  assert.deepEqual(markaHianyzik('Emlékek törlése az MI-ben', 'Gemini Memory', 'hu', ['Gemini']), ['Gemini']);
  assert.deepEqual(markaHianyzik('Recuerdos en Geminis', 'Gemini Memory', 'es', ['Gemini']), ['Gemini']);
  assert.deepEqual(markaHianyzik('Recuerdos en Gemini', 'Gemini Memory', 'es', ['Gemini']), []);
});
t('a hosszabb név fedi a rövidebbet (GitHub Copilot ⊃ Copilot)', () =>
  assert.deepEqual(markaHianyzik('Kódírás a GitHub Copilottal', 'Code with GitHub Copilot', 'hu', ['GitHub Copilot', 'Copilot']), []));
t('hossz-kapuk: 61 kar. cím, 109 és 161 kar. leírás bukik', () => {
  const k = (cim, leiras) => seoForditasKapuk({ cim, leiras, enCim: EN.cim, enLeiras: EN.leiras, nyelv: 'hu', nevek: [] }).map(h => h.split(':')[0]);
  assert.ok(k('x'.repeat(61), HU_JO.leiras).includes('CIM_HOSSZ'));
  assert.ok(k(HU_JO.cim, 'y'.repeat(109)).includes('LEIRAS_HOSSZ'));
  assert.ok(k(HU_JO.cim, 'y'.repeat(161)).includes('LEIRAS_HOSSZ'));
});
t('angolul maradt pár → ANGOL', () => assert.ok(seoForditasKapuk({ cim: EN.cim, leiras: EN.leiras, enCim: EN.cim, enLeiras: EN.leiras, nyelv: 'es', nevek: ['Gemini'] }).some(h => h.startsWith('ANGOL'))));
t('összehasonlítás a lap nyelvén → OSSZEHASONLITAS', () => {
  const k = (cim, nyelv) => seoForditasKapuk({ cim, leiras: HU_JO.leiras, enCim: EN.cim, enLeiras: EN.leiras, nyelv, nevek: [] });
  assert.ok(k('A legjobb módja a Gemini-emlékek törlésének', 'hu').some(h => h.startsWith('OSSZEHASONLITAS')));
  assert.ok(k('La mejor forma de borrar recuerdos de Gemini', 'es').some(h => h.startsWith('OSSZEHASONLITAS')));
});
t('felkiáltójel és ár bukik', () => {
  const k = (cim, leiras) => seoForditasKapuk({ cim, leiras, enCim: EN.cim, enLeiras: EN.leiras, nyelv: 'hu', nevek: [] }).map(h => h.split(':')[0]);
  assert.ok(k('Töröld a Gemini emlékeit most!', HU_JO.leiras).includes('KATTINTASVADASZ'));
  assert.ok(k(HU_JO.cim, HU_JO.leiras.slice(0, 100) + ' havi 20 dollárért.').includes('AR'));
});
const kodokHu = (cim, leiras = HU_JO.leiras, nyelv = 'hu') =>
  seoForditasKapuk({ cim, leiras, enCim: EN.cim, enLeiras: EN.leiras, nyelv, nevek: [] }).map(h => h.split(':')[0]);
t('AR: nem ár a „10 európai…” és az „5 europeos…” (nincs szóhatár-hamis találat)', () => {
  assert.ok(!kodokHu('10 európai szabály a mesterséges intelligenciáról').includes('AR'));
  assert.ok(!kodokHu('5 europeos usan la inteligencia artificial hoy', HU_JO.leiras, 'es').includes('AR'));
});
t('AR: valódi árak bukik (hu és es formák)', () => {
  const arLeiras = ut => (HU_JO.leiras.slice(0, 95) + ' ' + ut + '.');
  for (const ut of ['havi 20 dollárért', '10 euróért', '5000 Ft-ért', '20 USD', '$20', '20 dólares', '5 euros al mes'])
    assert.ok(kodokHu(HU_JO.cim, arLeiras(ut)).includes('AR'), ut);
});
t('spanyol leírásban ár → AR (kapu-szinten)', () => {
  const l = 'Descubre cómo ver y borrar lo que Gemini recuerda de ti: historial de chats e instrucciones, por solo 20 dólares al mes.';
  assert.ok(kodokHu('Qué recuerda Gemini de ti y cómo borrarlo', l, 'es').includes('AR'));
});
t('spanyol összehasonlítás: comparaciones, alternativo/alternativas bukik; mejoras/mejorar nem', () => {
  for (const cim of ['Comparaciones de recuerdos de Gemini', 'Un método alternativo para borrar Gemini', 'Alternativas para borrar Gemini'])
    assert.ok(kodokHu(cim, HU_JO.leiras, 'es').includes('OSSZEHASONLITAS'), cim);
  for (const cim of ['Mejoras en los recuerdos de Gemini hoy', 'Cómo mejorar los recuerdos de Gemini hoy'])
    assert.ok(!kodokHu(cim, HU_JO.leiras, 'es').includes('OSSZEHASONLITAS'), cim);
});
t('összehasonlítás-rés (parkolt M3): versus, top N, #1, kontra, „X frente a Y” bukik', () => {
  for (const cim of ['Gemini versus ChatGPT az emlékek törlésében', 'Gemini kontra ChatGPT: az emlékek törlése', 'Top 5 mód a Gemini-emlékek törlésére', 'A #1 mód a Gemini-emlékek törlésére'])
    assert.ok(kodokHu(cim).includes('OSSZEHASONLITAS'), cim);
  for (const cim of ['Gemini versus ChatGPT para borrar recuerdos', 'Gemini frente a ChatGPT para borrar recuerdos', 'Top 5 formas de borrar recuerdos de Gemini', 'TOP 3 formas de borrar recuerdos', 'La MEJOR forma de borrar recuerdos de Gemini'])
    assert.ok(kodokHu(cim, HU_JO.leiras, 'es').includes('OSSZEHASONLITAS'), cim);
});
t('összehasonlítás-rés: ártalmatlan szavak NEM buknak (feladat-ige compara/comparar, frente a tu…, comparte, kontraszt, topográfia) — 12-02: 3 élő es cím ilyen', () => {
  for (const cim of ['Comparte tus recuerdos de Gemini con tu familia', 'Cómo compartir un chat de Gemini con otra persona', 'Compara documentos con Z.ai y detecta cambios', 'Comprueba cada habilidad frente a tu currículum', 'Compara el resultado con tu foto original hoy'])
    assert.ok(!kodokHu(cim, HU_JO.leiras, 'es').includes('OSSZEHASONLITAS'), cim);
  for (const cim of ['Kontraszt állítása a Gemini képeinél egyszerűen', 'Topográfiai térkép készítése a Gemini segítségével'])
    assert.ok(!kodokHu(cim).includes('OSSZEHASONLITAS'), cim);
});
t('a „VS Code” terméknév nem összehasonlítás (12-30: a kapu a GitHub Copilot-útmutatók hu/es címét dobta vissza)', () => {
  assert.ok(!kodokHu('GitHub Copilot a VS Code-ban: első lépések').includes('OSSZEHASONLITAS'));
  assert.ok(!kodokHu('Primeros pasos con GitHub Copilot en VS Code', HU_JO.leiras, 'es').includes('OSSZEHASONLITAS'));
  assert.ok(kodokHu('Gemini vs. ChatGPT: az emlékek törlése').includes('OSSZEHASONLITAS'));
  assert.ok(kodokHu('Gemini vs ChatGPT para borrar recuerdos', HU_JO.leiras, 'es').includes('OSSZEHASONLITAS'));
});
t('SZIVARGAS: a prompt-szivárgás kapu-szinten bukik', () => {
  assert.ok(kodokHu(HU_JO.cim, HU_JO.leiras + ' Respond in EXACTLY this format.').includes('SZIVARGAS'));
  assert.ok(!kodokHu(HU_JO.cim).includes('SZIVARGAS'));
});
t('ervenyesBejegyzes: egyező ujj → pár; eltérő ujj / hiány → null', () => {
  const en = { seo_title: EN.cim, meta_description: EN.leiras };
  const sz = { s1: { hu: { ...HU_JO, ujj: ujjlenyomat(EN.cim, EN.leiras), at: '2026-11-29T20:00:00Z' } } };
  assert.deepEqual(ervenyesBejegyzes(sz, 's1', 'hu', en), { cim: HU_JO.cim, leiras: HU_JO.leiras });
  assert.equal(ervenyesBejegyzes(sz, 's1', 'hu', { ...en, seo_title: 'Other Title For Gemini Memory' }), null);
  assert.equal(ervenyesBejegyzes(sz, 's1', 'es', en), null);
  assert.equal(ervenyesBejegyzes({}, 's1', 'hu', en), null);
});
t('ervenyesBejegyzes: nem szöveg / hosszon kívüli cím vagy leírás → null (a lap a régi fejet kapja)', () => {
  const en = { seo_title: EN.cim, meta_description: EN.leiras };
  const ujj = ujjlenyomat(EN.cim, EN.leiras);
  const be = o => ervenyesBejegyzes({ s1: { hu: { ...HU_JO, ujj, ...o } } }, 's1', 'hu', en);
  assert.deepEqual(be({}), { cim: HU_JO.cim, leiras: HU_JO.leiras });
  for (const o of [{ cim: 42 }, { cim: { a: 1 } }, { cim: ['x'] }, { leiras: 7 }, { leiras: true }, { leiras: ['a'] },
    { cim: 'x' }, { cim: 'x'.repeat(HUES_CIM_MAX + 1) }, { leiras: 'y' }, { leiras: 'y'.repeat(HUES_LEIRAS_MAX + 1) }])
    assert.equal(be(o), null, JSON.stringify(o));
  assert.ok(be({ cim: 'x'.repeat(HUES_CIM_MIN), leiras: 'y'.repeat(HUES_LEIRAS_MIN) }), 'az alsó határérték még jó');
  assert.ok(be({ cim: 'x'.repeat(HUES_CIM_MAX), leiras: 'y'.repeat(HUES_LEIRAS_MAX) }), 'a felső határérték még jó');
});
t('KARAKTER: sortörés, tab, <, >, backtick, *, #, |, HTML-entitás bukik; a sima szöveg (és az & önmagában) nem', () => {
  for (const [mit, cim, leiras] of [
    ['sortörés', HU_JO.cim + '\n', HU_JO.leiras], ['tab', HU_JO.cim, HU_JO.leiras.replace(' ', '\t')],
    ['<', HU_JO.cim.replace('Gemini', '<b>Gemini'), HU_JO.leiras], ['>', HU_JO.cim, HU_JO.leiras.replace(':', ' > ')],
    ['backtick', HU_JO.cim.replace('Gemini', '`Gemini`'), HU_JO.leiras], ['*', HU_JO.cim, HU_JO.leiras.replace('Megmutatjuk', '**Megmutatjuk**')],
    ['#', HU_JO.cim, HU_JO.leiras.replace('Megmutatjuk', '# Megmutatjuk')], ['|', HU_JO.cim + ' | Gemini', HU_JO.leiras],
    ['&amp;', HU_JO.cim, HU_JO.leiras.replace('és', '&amp;')], ['&#39;', HU_JO.cim, HU_JO.leiras.replace('hogyan', 'hogy&#39;an')],
    ['&nbsp;', HU_JO.cim.replace(' ', '&nbsp;'), HU_JO.leiras], ['&#x27;', HU_JO.cim, HU_JO.leiras.replace('hogyan', 'hogy&#x27;an')]])
    assert.ok(kodokHu(cim, leiras).includes('KARAKTER'), mit);
  assert.ok(!kodokHu(HU_JO.cim).includes('KARAKTER'));
  assert.ok(!kodokHu('Q&A a Gemini emlékeiről: így töröld őket', HU_JO.leiras).includes('KARAKTER'), 'önmagában álló & nem entitás');
  // 12-07 (parkolt review): „R&D;” / „AT&T;” — egybetűs „entitás” nincs, ez sima szöveg (a &lt; és &gt; kétbetűs, az marad tiltott)
  assert.ok(!kodokHu(HU_JO.cim, HU_JO.leiras.replace('Megmutatjuk', 'Az R&D; csapat megmutatja')).includes('KARAKTER'), 'R&D; nem entitás');
  assert.ok(!kodokHu(HU_JO.cim, HU_JO.leiras.replace('Megmutatjuk', 'Az AT&T; ügyfeleinek megmutatjuk')).includes('KARAKTER'), 'AT&T; nem entitás');
  assert.ok(kodokHu(HU_JO.cim, HU_JO.leiras.replace('Megmutatjuk', '&lt;Megmutatjuk')).includes('KARAKTER'), '&lt; entitás');
});
t('szotarBetolt: hiányzó fájl → {}', () => assert.deepEqual(szotarBetolt(join(ROOT, 'nincs-ilyen.json')), {}));

// ===================================================================
// 2. FELADAT — jelöltek, csomag-prompt, válasz-feldolgozás, mellékkör (injektált ask)
// ===================================================================
t('CSOMAG_MIN_MS: új csomag csak ha legalább 10 perc marad a fordító határidejéig', () => assert.equal(CSOMAG_MIN_MS, 600000));
t('konstansok: 150 pár, 10-es csomag, 3 párhuzamos, 3 perc kör, 90 mp tartalék', () =>
  assert.deepEqual([MAX_PAR, CSOMAG, PARHUZAM, KOR_MS, TARTALEK_MS], [150, 10, 3, 180000, 90000]));

// VALÓDI cikk: a Google Meet-cikk élő v2-es angol keresőfejjel + a valódi hu/es fordítása
const MEET_SLUG2 = 'how-to-find-your-google-meet-recordings-transcripts-and-notes';
const meetFajl2 = readdirSync(join(ROOT, 'content', 'articles')).find(f => {
  try { return JSON.parse(readFileSync(join(ROOT, 'content', 'articles', f), 'utf-8'))._meta?.slug === MEET_SLUG2; } catch { return false; }
});
const MEET2 = JSON.parse(readFileSync(join(ROOT, 'content', 'articles', meetFajl2), 'utf-8'));
const MEET_TR = JSON.parse(readFileSync(join(ROOT, 'content', 'translations', meetFajl2), 'utf-8'));
const MD2 = MEET2.article_markdown;
const EN_CIM = MEET2._meta.seo.seo_title, EN_LEIRAS = MEET2._meta.seo.meta_description;
const UJJ = ujjlenyomat(EN_CIM, EN_LEIRAS);
const cikk = (file, slug, o = {}) => ({ file, cikkMd: o.cikkMd !== undefined ? o.cikkMd : MD2, meta: { ...MEET2._meta, slug, ...o.meta } });
const FM_IDEZETES = '---\ntitle: "Cím idézőjelben"\nsubtitle: "Alcím idézőjelben, vesszővel."\ncategory: "guide"\n---\nTörzs.';
const FM_IDEZETLEN = '---\ntitle: Cím idézőjel nélkül\nsubtitle: Alcím idézőjel nélkül\n---\nTörzs.';
const FM_HIANY = '---\ncategory: "guide"\n---\nTörzs.';
const TR = { A: MEET_TR, B: { hu: MEET_TR.hu }, C: MEET_TR, D: { hu: '', es: '   ' }, E: MEET_TR, F: MEET_TR,
  G: { hu: FM_IDEZETES, es: FM_IDEZETLEN }, H: { hu: FM_HIANY, es: 'Nincs frontmatter, csak törzs.' } };
const forditasok = f => TR[f] || {};
const jel = o => jeloltek({ cikkek: [], forditasok, szotar: {}, bukott: {}, forgalom: new Map(), ...o });
const kulcs = l => l.map(x => `${x.slug}|${x.nyelv}`);

t('jeloltek: csak élő angol fej + meglévő nyelvi fordítás; érvényes bejegyzés és bukás kizár', () => {
  const cikkek = [
    cikk('A', 'a'),                                   // hu + es fordítás
    cikk('B', 'b'),                                   // csak hu fordítás
    cikk('C', 'c', { meta: { seo: { ...MEET2._meta.seo, megtartva: true } } }),  // megtartva → nincs fej
    cikk('D', 'd'),                                   // üres fordítások
    cikk('E', 'e', { meta: { seo: { ...MEET2._meta.seo, v: 1 } } }),             // nem v2
    cikk('F', 'f', { cikkMd: 'Teljesen más szöveg macskákról.' })                // az angol ígéret a mostani szövegen bukik
  ];
  const l = jel({ cikkek });
  assert.deepEqual(kulcs(l), ['a|hu', 'a|es', 'b|hu']);
  const fmSor = (md, k) => md.match(new RegExp('^' + k + ': "(.*)"$', 'm'))[1];
  assert.deepEqual(l[0], { slug: 'a', nyelv: 'hu', enCim: EN_CIM, enLeiras: EN_LEIRAS, ujj: UJJ, oldalCim: fmSor(MEET_TR.hu, 'title'), oldalAlcim: fmSor(MEET_TR.hu, 'subtitle') });
  assert.ok(l[0].oldalCim.length > 10 && l[0].oldalAlcim.length > 10, 'a valódi fordítás címe/alcíme tényleg beolvasva');
  // a valódi fordítás tényleg létezik (a teszt nem üres adaton fut)
  assert.ok(typeof MEET_TR.hu === 'string' && MEET_TR.hu.length > 100 && typeof MEET_TR.es === 'string' && MEET_TR.es.length > 100);
  // cikk A hu érvényes szótárban → csak es
  const sz = { a: { hu: { ...HU_JO, ujj: UJJ, at: 't' } } };
  assert.deepEqual(kulcs(jel({ cikkek, szotar: sz })), ['a|es', 'b|hu']);
  // régi ujjú szótár-bejegyzés nem számít érvényesnek → újra jelölt
  const regi = { a: { hu: { ...HU_JO, ujj: 'regiujjlenyom', at: 't' } } };
  assert.deepEqual(kulcs(jel({ cikkek, szotar: regi })), ['a|hu', 'a|es', 'b|hu']);
  // bukott['a|es'] = aktuális ujj → nincs jelölt; régi ujjal újra jelölt
  assert.deepEqual(kulcs(jel({ cikkek, bukott: { 'a|es': UJJ } })), ['a|hu', 'b|hu']);
  assert.deepEqual(kulcs(jel({ cikkek, bukott: { 'a|es': 'regiujjlenyom' } })), ['a|hu', 'a|es', 'b|hu']);
  // csak az egyik nyelv kérve
  assert.deepEqual(kulcs(jel({ cikkek, nyelvek: ['es'] })), ['a|es']);
});
t('jeloltek: forgalom szerinti sorrend, egyenlőnél frissebb elöl; hu és es páros ugyanabban a sorrendben', () => {
  const cikkek = [
    cikk('A', 'regi', { meta: { published_at: '2026-07-01T00:00:00.000Z' } }),
    cikk('A', 'uj', { meta: { published_at: '2026-08-01T00:00:00.000Z' } }),
    cikk('A', 'nepszeru', { meta: { published_at: '2026-06-01T00:00:00.000Z' } }),
    cikk('A', 'nulla', { meta: { published_at: '2026-09-01T00:00:00.000Z' } })
  ];
  const forgalom = new Map([['regi', 5], ['uj', 5], ['nepszeru', 40]]);
  assert.deepEqual(kulcs(jel({ cikkek, forgalom })), [
    'nepszeru|hu', 'nepszeru|es', 'uj|hu', 'uj|es', 'regi|hu', 'regi|es', 'nulla|hu', 'nulla|es'
  ]);
  // forgalom nélkül (üres Map) csak a frissesség dönt
  assert.deepEqual(kulcs(jel({ cikkek, nyelvek: ['hu'] })), ['nulla|hu', 'uj|hu', 'regi|hu', 'nepszeru|hu']);
});
t('jeloltek: be=false → [] (kikapcsolt angol fej)', () => {
  const cikkek = [cikk('A', 'a')];
  assert.equal(jel({ cikkek }).length, 2);
  assert.deepEqual(jel({ cikkek, be: false }), []);
});

t('jeloltek: oldalCim/oldalAlcim a nyelvi fordítás frontmatterjéből (idézőjeles és idézőjel nélküli); hiányzó → ""', () => {
  const l = jel({ cikkek: [cikk('G', 'g'), cikk('H', 'h')] });
  const k = (slug, nyelv) => l.find(x => x.slug === slug && x.nyelv === nyelv);
  assert.equal(k('g', 'hu').oldalCim, 'Cím idézőjelben');
  assert.equal(k('g', 'hu').oldalAlcim, 'Alcím idézőjelben, vesszővel.');
  assert.equal(k('g', 'es').oldalCim, 'Cím idézőjel nélkül');
  assert.equal(k('g', 'es').oldalAlcim, 'Alcím idézőjel nélkül');
  assert.equal(k('h', 'hu').oldalCim, '');
  assert.equal(k('h', 'hu').oldalAlcim, '');
  assert.equal(k('h', 'es').oldalCim, '');
  assert.equal(k('h', 'es').oldalAlcim, '');
});

t('csomagValasz: tiszta, ```json-be csomagolt és szöveggel körülvett tömb', () => {
  assert.deepEqual(csomagValasz('[{"i":1,"title":"A","description":"B"}]', 1), [{ cim: 'A', leiras: 'B' }]);
  assert.deepEqual(csomagValasz('Here:\n```json\n[{"i":2,"title":"C","description":"D"},{"i":1,"title":"A","description":"B"}]\n```', 2), [{ cim: 'A', leiras: 'B' }, { cim: 'C', leiras: 'D' }]);
  assert.deepEqual(csomagValasz('Sure! Result: [{"i":1,"title":"A [x]","description":"B"}] Hope that helps.', 1), [{ cim: 'A [x]', leiras: 'B' }]);
});
t('csomagValasz: hiányzó / ismeretlen / duplikált i → null az adott helyen; nem JSON → null', () => {
  assert.deepEqual(csomagValasz('[{"i":1,"title":"A","description":"B"},{"i":9,"title":"X","description":"Y"}]', 2), [{ cim: 'A', leiras: 'B' }, null]);
  assert.equal(csomagValasz('sorry, I cannot', 2), null);
  // duplikált i: nem tudni, melyik a jó → mindkettő kimarad
  assert.deepEqual(csomagValasz('[{"i":1,"title":"A","description":"B"},{"i":1,"title":"C","description":"D"},{"i":2,"title":"E","description":"F"}]', 2), [null, { cim: 'E', leiras: 'F' }]);
  // hiányzó mező / üres szöveg / nem objektum elem kimarad
  assert.deepEqual(csomagValasz('[{"i":1,"title":"A"},{"i":2,"title":"  ","description":"F"},7,{"i":3,"title":"G","description":"H"}]', 3), [null, null, { cim: 'G', leiras: 'H' }]);
  assert.equal(csomagValasz('{"i":1,"title":"A","description":"B"}', 1), null);
  assert.equal(csomagValasz('', 1), null);
  assert.equal(csomagValasz(undefined, 1), null);
});
t('csomagPrompt: nyelvnév, hossz-sávok, JSON-alak, tiltások benne', () => {
  const p = csomagPrompt([{ enCim: 'X', enLeiras: 'Y' }], 'es');
  for (const s of ['Spanish', '25', '60', '110', '160', '"i"', 'price', '!']) assert.ok(p.includes(s), s);
  assert.ok(p.includes('"title":"X"') && p.includes('"description":"Y"'), 'az angol pár JSON-ban benne van');
  const h = csomagPrompt([{ enCim: 'X', enLeiras: 'Y' }, { enCim: 'Z', enLeiras: 'W' }], 'hu');
  assert.ok(h.includes('Hungarian') && !h.includes('Spanish'));
  assert.ok(h.includes('"i":2'), 'a tételek 1-től számozva');
  assert.ok(/suffix/i.test(h), 'hu: magyar toldalék megengedett');
});
t('csomagPrompt: page_title/page_subtitle csak ha van; a szabálysor mindig benne', () => {
  const tetelek = [{ enCim: 'X', enLeiras: 'Y', oldalCim: 'Oldal címe', oldalAlcim: 'Oldal alcíme' }, { enCim: 'Z', enLeiras: 'W', oldalCim: '', oldalAlcim: '' }, { enCim: 'Q', enLeiras: 'R', oldalCim: 'Csak cím' }];
  const p = csomagPrompt(tetelek, 'hu');
  const items = JSON.parse(p.split('Items:\n')[1].split('\n')[0]);
  assert.deepEqual(items[0], { i: 1, title: 'X', description: 'Y', page_title: 'Oldal címe', page_subtitle: 'Oldal alcíme' });
  assert.deepEqual(items[1], { i: 2, title: 'Z', description: 'W' });
  assert.deepEqual(items[2], { i: 3, title: 'Q', description: 'R', page_title: 'Csak cím' });
  const szabaly = "- page_title and page_subtitle are this page's existing Hungarian title and subtitle. Keep their meaning and terminology; when the English wording is ambiguous, follow the meaning shown there. Do not copy them verbatim if they break the length rules.";
  assert.ok(p.includes(szabaly), 'hu szabálysor');
  assert.ok(csomagPrompt([{ enCim: 'X', enLeiras: 'Y' }], 'es').includes(szabaly.replace('Hungarian', 'Spanish')), 'es szabálysor');
});

// --- seoForditasKor -------------------------------------------------
const nevek = ['Google Meet'];
const HU = { cim: 'Hol találod a Google Meet felvételeit és jegyzeteit', leiras: 'A Google Meet a felvételeket, az átiratokat és a Gemini-jegyzeteket a szervező Google Drive-jában, a Meet Recordings mappában tárolja. Itt megtalálod őket.' };
const ES = { cim: 'Dónde encontrar las grabaciones y notas de Google Meet', leiras: 'Google Meet guarda las grabaciones, las transcripciones y las notas de Gemini en el Google Drive del organizador, en la carpeta Meet Recordings.' };
t('a teszt-szövegek (hu/es) átmennek a kapukon', () => {
  assert.deepEqual(seoForditasKapuk({ ...HU, enCim: EN_CIM, enLeiras: EN_LEIRAS, nyelv: 'hu', nevek }), []);
  assert.deepEqual(seoForditasKapuk({ ...ES, enCim: EN_CIM, enLeiras: EN_LEIRAS, nyelv: 'es', nevek }), []);
});
const elem = (slug, nyelv) => ({ slug, nyelv, enCim: EN_CIM, enLeiras: EN_LEIRAS, ujj: UJJ });
const JSON_TOMB = (...p) => JSON.stringify(p.map((x, i) => ({ i: i + 1, title: x.cim, description: x.leiras })));
const ANGOL = { cim: EN_CIM, leiras: EN_LEIRAS };
const MA = new Date('2026-11-29T20:00:00.000Z').getTime();
const kor = o => seoForditasKor({ jeloltLista: [], szotar: {}, orszemElozo: {}, huJavito: s => s, most: () => MA, ...o });
/** Az „Items:” után következő sor a tételek JSON-ja: hány tételt kaptunk. */
const tetelDb = prompt => JSON.parse(prompt.split('Items:\n')[1].split('\n')[0]).length;
/** Hamis ask: a válaszát a prompt alapján adja; a hívásokat naplózza. */
const hamisAsk = valasz => {
  const hivasok = [];
  const ask = async (prompt, opts) => { hivasok.push({ prompt, opts }); return valasz(prompt, hivasok.length); };
  return { ask, hivasok };
};

ta('seoForditasKor: jó elem a szótárba, rossz elem 1 újrapróba után bukott-ba, olvashatatlan válasz hiba (nem bukás)', async () => {
  const { ask, hivasok } = hamisAsk(prompt => {
    if (prompt.includes('Previous attempt was rejected')) return { text: JSON_TOMB(ANGOL), costUsd: 0.001 };   // újrapróba: angolul maradt
    if (prompt.includes('Spanish')) return { text: 'nem json', costUsd: 0.001 };                              // es csomag: olvashatatlan
    return { text: JSON_TOMB(HU, ANGOL), costUsd: 0.002 };                                                    // hu csomag: [jó, angolul maradt]
  });
  const lista = [elem('slug1', 'hu'), elem('slug2', 'hu'), elem('slug3', 'es')];
  const r = await kor({ jeloltLista: lista, ask });
  assert.equal(r.orszem.kesz, 1);
  assert.equal(r.orszem.visszatartva, 1);
  assert.equal(r.orszem.hiba, 1);
  assert.equal(r.orszem.maradt, 1);
  assert.deepEqual(r.orszem.bukott, { 'slug2|hu': UJJ });
  assert.deepEqual(Object.keys(r.szotar), ['slug1']);
  assert.deepEqual(r.szotar.slug1.hu, { cim: HU.cim, leiras: HU.leiras, ujj: UJJ, at: '2026-11-29T20:00:00.000Z' });
  assert.equal(r.szotar.slug3, undefined, 'az olvashatatlan válasz elemei nincsenek a szótárban');
  assert.ok(!('slug3|es' in r.orszem.bukott), 'és nincsenek bukottként sem');
  assert.equal(hivasok.length, 3, 'hu csomag + 1 újrapróba + es csomag');
  const ujra = hivasok.find(h => h.prompt.includes('Previous attempt was rejected'));
  assert.ok(ujra.prompt.includes('ANGOL:'), 'az újrapróba a hibaszövegeket kapja');
  assert.ok(!ujra.prompt.includes('"i":2'), 'az újrapróba egy elemű csomag');
  assert.equal(hivasok[0].opts.maxTokens, 1500 + 250 * 2);
  assert.ok(Math.abs(r.koltseg - 0.004) < 1e-9, 'költség: 0,002 + 0,001 + 0,001');
  assert.ok(Math.abs(r.orszem.koltseg - 0.004) < 1e-9);
});
ta('seoForditasKor (parkolt M8): másik lap AZONOS nyelvű címe → DUPLIKALT_CIM, újrapróba; a saját régi címe nem ütközés', async () => {
  // 12-02 élő eset: két kézírás-útmutató ugyanazt az es címet kapta („Convierte notas manuscritas en texto editable”).
  const MAS = { cim: 'Hol vannak a Meet felvételei és jegyzetei a Drive-ban', leiras: HU.leiras };
  const { ask, hivasok } = hamisAsk(prompt => prompt.includes('Previous attempt was rejected')
    ? { text: JSON_TOMB(MAS), costUsd: 0 } : { text: JSON_TOMB(HU), costUsd: 0 });
  const szotar = { masik: { hu: { cim: HU.cim.toUpperCase(), leiras: 'x', ujj: 'abc', at: 'r' } } };
  const r = await kor({ jeloltLista: [elem('s', 'hu')], ask, szotar });
  assert.equal(r.orszem.kesz, 1);
  assert.equal(r.szotar.s.hu.cim, MAS.cim, 'az újrapróba másik címe került be');
  const ujra = hivasok.find(h => h.prompt.includes('Previous attempt was rejected'));
  assert.ok(ujra && ujra.prompt.includes('DUPLIKALT_CIM'), 'az újrapróba megkapja az ütközés okát');
  // A lap SAJÁT régi bejegyzése (ugyanaz a slug) nem ütközés.
  const r2 = await kor({ jeloltLista: [elem('s', 'hu')], ask: hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 })).ask, szotar: { s: { hu: { cim: HU.cim, leiras: 'régi', ujj: 'regi', at: 'r' } } } });
  assert.equal(r2.szotar.s.hu.cim, HU.cim);
});
ta('seoForditasKor (M8): egy csomagon belül két lap ugyanazt a címet kapja → a második újrapróbára megy', async () => {
  const MAS = { cim: 'Hol vannak a Meet felvételei és jegyzetei a Drive-ban', leiras: HU.leiras };
  const { ask } = hamisAsk(prompt => prompt.includes('Previous attempt was rejected')
    ? { text: JSON_TOMB(MAS), costUsd: 0 } : { text: JSON_TOMB(HU, HU), costUsd: 0 });
  const r = await kor({ jeloltLista: [elem('a', 'hu'), elem('b', 'hu')], ask });
  assert.equal(r.orszem.kesz, 2);
  assert.notEqual(r.szotar.a.hu.cim, r.szotar.b.hu.cim);
});
t('duplikaltCim: kis/nagybetű és szóköz-tűrő, más nyelv nem számít', () => {
  const sz = { x: { hu: { cim: 'Kézzel írt jegyzet  AI-val' }, es: { cim: 'Notas a mano' } } };
  assert.equal(duplikaltCim(sz, 'y', 'hu', 'kézzel írt jegyzet ai-val'), 'x');
  assert.equal(duplikaltCim(sz, 'x', 'hu', 'Kézzel írt jegyzet AI-val'), null, 'saját slug');
  assert.equal(duplikaltCim(sz, 'y', 'es', 'Kézzel írt jegyzet AI-val'), null, 'más nyelv');
});
ta('seoForditasKor: az újrapróba sikere is a szótárba kerül (nem bukás)', async () => {
  const { ask } = hamisAsk(prompt => prompt.includes('Previous attempt was rejected')
    ? { text: JSON_TOMB(HU), costUsd: 0 } : { text: JSON_TOMB(ANGOL), costUsd: 0 });
  const r = await kor({ jeloltLista: [elem('s', 'hu')], ask });
  assert.equal(r.orszem.kesz, 1);
  assert.equal(r.orszem.visszatartva, 0);
  assert.deepEqual(r.orszem.bukott, {});
  assert.equal(r.szotar.s.hu.cim, HU.cim);
});
ta('seoForditasKor: kivétel az ask-ban nem dönti el a kört, az elemek nem bukottak', async () => {
  let n = 0;
  const ask = async prompt => {
    n++;
    if (prompt.includes('Spanish')) throw new Error('hálózati hiba');
    return { text: JSON_TOMB(HU), costUsd: 0.001 };
  };
  const r = await kor({ jeloltLista: [elem('h', 'hu'), elem('e', 'es')], ask });
  assert.equal(r.orszem.kesz, 1);
  assert.equal(r.orszem.hiba, 1);
  assert.equal(r.orszem.visszatartva, 0);
  assert.deepEqual(r.orszem.bukott, {});
  assert.equal(r.szotar.e, undefined);
  assert.equal(n, 2);
});
ta('seoForditasKor: hiányzó elem a válaszban nem bukás (csak most marad ki)', async () => {
  const { ask } = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));   // 2 elemet kértünk, 1 jött
  const r = await kor({ jeloltLista: [elem('a', 'hu'), elem('b', 'hu')], ask });
  assert.equal(r.orszem.kesz, 1);
  assert.equal(r.orszem.maradt, 1);
  assert.deepEqual(r.orszem.bukott, {});
  assert.equal(r.szotar.b, undefined);
});
ta('seoForditasKor: huJavito lefut a hu elemre (cím + leírás), es-re nem', async () => {
  const hivott = [];
  const huJavito = s => { hivott.push(s); return s.replace('Hol találod', 'Hol leled'); };
  const { ask } = hamisAsk(prompt => ({ text: prompt.includes('Spanish') ? JSON_TOMB(ES) : JSON_TOMB(HU), costUsd: 0 }));
  const r = await kor({ jeloltLista: [elem('h', 'hu'), elem('e', 'es')], ask, huJavito });
  assert.deepEqual(hivott, [HU.cim, HU.leiras]);
  assert.equal(r.szotar.h.hu.cim, HU.cim.replace('Hol találod', 'Hol leled'));
  assert.equal(r.szotar.e.es.cim, ES.cim);
  assert.equal(r.szotar.e.es.leiras, ES.leiras);
});
ta('seoForditasKor: huJavito kivétele → az eredeti szöveg marad', async () => {
  const { ask } = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));
  const r = await kor({ jeloltLista: [elem('h', 'hu')], ask, huJavito: () => { throw new Error('javító hiba'); } });
  assert.equal(r.orszem.kesz, 1);
  assert.equal(r.szotar.h.hu.cim, HU.cim);
});
ta('seoForditasKor: a javított szöveget is átvizsgálják a kapuk (javító által rontott pár bukik)', async () => {
  const { ask } = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));
  const r = await kor({ jeloltLista: [elem('h', 'hu')], ask, huJavito: s => s + '!' });
  assert.equal(r.orszem.kesz, 0);
  assert.equal(r.orszem.visszatartva, 1);
  assert.deepEqual(r.orszem.bukott, { 'h|hu': UJJ });
});
ta('seoForditasKor: határidő — lejárt időnél egy hívás sem indul, orszem.maradt = jelöltszám', async () => {
  const { ask, hivasok } = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));
  const lista = [elem('a', 'hu'), elem('b', 'es')];
  const r = await kor({ jeloltLista: lista, ask, hatarido: MA });                   // a tartalék miatt már késő
  assert.equal(hivasok.length, 0);
  assert.equal(r.orszem.maradt, 2);
  assert.equal(r.orszem.kesz + r.orszem.visszatartva + r.orszem.hiba, 0);
  assert.deepEqual(r.szotar, {});
  // épp a tartalékon: még késő; fölötte: indul
  const k1 = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));
  await kor({ jeloltLista: [elem('a', 'hu')], ask: k1.ask, hatarido: MA + TARTALEK_MS });
  assert.equal(k1.hivasok.length, 0, 'hatarido - TARTALEK_MS == most() → nem indul');
  const k2 = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));
  await kor({ jeloltLista: [elem('a', 'hu')], ask: k2.ask, hatarido: MA + CSOMAG_MIN_MS });
  assert.equal(k2.hivasok.length, 1, 'pontosan 10 perc marad → indul');
});
ta('seoForditasKor: M1 — a csomag (és az újrapróba) csak akkor indul, ha a határidőig legalább CSOMAG_MIN_MS marad', async () => {
  const k = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));
  const r = await kor({ jeloltLista: [elem('a', 'hu')], ask: k.ask, hatarido: MA + CSOMAG_MIN_MS - 1 });   // a tartalékon túl van, de 10 percnél kevesebb
  assert.equal(k.hivasok.length, 0, '9:59 marad → nem indul');
  assert.equal(r.orszem.maradt, 1);
  assert.equal(r.orszem.hiba, 0);
  // az újrapróba ugyanezt a határt kapja: a csomag-hívás után 10 percnél kevesebb marad → nincs újrapróba
  let ido = MA;
  const hivasok = [];
  const ask = async prompt => { hivasok.push(prompt); ido += 60000; return { text: JSON_TOMB(ANGOL, ANGOL), costUsd: 0 }; };
  const r2 = await kor({ jeloltLista: [elem('a', 'hu'), elem('b', 'hu')], ask, most: () => ido, hatarido: MA + CSOMAG_MIN_MS + 30000 });
  assert.equal(hivasok.length, 1, 'a csomag elindult (10:30 maradt), az újrapróba már nem (9:30)');
  assert.equal(r2.orszem.visszatartva, 0);
  assert.deepEqual(r2.orszem.bukott, {});
});
ta('seoForditasKor: utolsoHaladas — kész elemnél a mai nap, üres körben az előző marad (régi őrszemnél a kesz>0 nap)', async () => {
  const k = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0 }));
  const r = await kor({ jeloltLista: [elem('a', 'hu')], ask: k.ask, orszemElozo: { nap: '2026-11-20', kesz: 0, utolsoHaladas: '2026-11-18' } });
  assert.equal(r.orszem.kesz, 1);
  assert.equal(r.orszem.utolsoHaladas, new Date(MA).toISOString().slice(0, 10));
  const ures = await kor({ jeloltLista: [elem('a', 'hu')], ask: hamisAsk(() => ({ text: '', costUsd: 0 })).ask, hatarido: MA, orszemElozo: { nap: '2026-11-20', kesz: 0, utolsoHaladas: '2026-11-18' } });
  assert.equal(ures.orszem.utolsoHaladas, '2026-11-18', 'nem indult csomag → a régi marad');
  const regiOrszem = await kor({ jeloltLista: [elem('a', 'hu')], ask: hamisAsk(() => ({ text: '', costUsd: 0 })).ask, hatarido: MA, orszemElozo: { nap: '2026-11-20', kesz: 12 } });
  assert.equal(regiOrszem.orszem.utolsoHaladas, '2026-11-20', 'mező nélküli régi őrszem: a kesz>0 nap számít');
});
ta('seoForditasKor: a kör saját 3 perces kerete — új csomag a KOR_MS után nem indul', async () => {
  let ido = MA;
  const hivasok = [];
  const ask = async () => { hivasok.push(1); ido += KOR_MS + 1; return { text: JSON_TOMB(HU), costUsd: 0 }; };
  const lista = Array.from({ length: 40 }, (_, i) => elem('s' + i, 'hu'));          // 4 csomag lenne
  const r = await kor({ jeloltLista: lista, ask, most: () => ido });
  assert.equal(hivasok.length, 1, 'az első csomag után lejárt a kör kerete');
  assert.equal(r.orszem.maradt, 40 - r.orszem.kesz - r.orszem.visszatartva);
  assert.ok(r.orszem.maradt >= 30);
});
ta('seoForditasKor: újrapróba előtt idő-ellenőrzés — a csomag-hívás után lejárt keretnél nincs újrapróba, az elemek nem bukottak', async () => {
  let ido = MA;
  const hivasok = [];
  const ask = async prompt => { hivasok.push(prompt); ido += KOR_MS + 1; return { text: JSON_TOMB(ANGOL, ANGOL), costUsd: 0.002 }; };   // mindkét elem angolul maradt
  const r = await kor({ jeloltLista: [elem('a', 'hu'), elem('b', 'hu')], ask, most: () => ido });
  assert.equal(hivasok.length, 1, 'csak a csomag-hívás volt, újrapróba nincs');
  assert.ok(!hivasok.some(p => p.includes('Previous attempt was rejected')));
  assert.equal(r.orszem.visszatartva, 0);
  assert.equal(r.orszem.kesz, 0);
  assert.equal(r.orszem.hiba, 0);
  assert.deepEqual(r.orszem.bukott, {});
  assert.deepEqual(r.szotar, {});
  assert.equal(r.orszem.maradt, 2, 'az elemek a maradt-ban vannak, jövő futásban újra sorra kerülnek');
});
ta('seoForditasKor: legfeljebb PARHUZAM (3) csomag egyszerre, és 10-es csomagok nyelvenként', async () => {
  let bent = 0, csucs = 0;
  const csomagok = [];
  const ask = async prompt => {
    bent++; csucs = Math.max(csucs, bent);
    csomagok.push({ nyelv: prompt.includes('Spanish') ? 'es' : 'hu', db: tetelDb(prompt) });
    await new Promise(r => setTimeout(r, 15));
    bent--;
    return { text: '[]', costUsd: 0 };
  };
  const lista = [];
  for (let i = 0; i < 25; i++) lista.push(elem('h' + i, 'hu'));
  for (let i = 0; i < 12; i++) lista.push(elem('e' + i, 'es'));
  const r = await kor({ jeloltLista: lista, ask });
  assert.equal(csucs, PARHUZAM);
  assert.deepEqual(csomagok.map(c => c.db).sort((a, b) => b - a), [10, 10, 10, 5, 2]);
  assert.deepEqual(csomagok.filter(c => c.nyelv === 'es').map(c => c.db).sort((a, b) => b - a), [10, 2]);
  assert.equal(r.orszem.hiba, 5, 'a [] válasz nulla értelmezhető elem → csomag-hiba (nem bukás)');
  assert.deepEqual(r.orszem.bukott, {});
});
ta('seoForditasKor: max=2 → legfeljebb 2 pár készül', async () => {
  const { ask, hivasok } = hamisAsk(() => ({ text: JSON_TOMB(HU, { ...HU, cim: 'Hol vannak a Meet felvételei és jegyzetei a Drive-ban' }), costUsd: 0 }));
  const lista = ['a', 'b', 'c', 'd', 'e'].map(s => elem(s, 'hu'));
  const r = await kor({ jeloltLista: lista, ask, max: 2 });
  assert.deepEqual(Object.keys(r.szotar), ['a', 'b']);
  assert.equal(r.orszem.kesz, 2);
  assert.equal(r.orszem.maradt, 3);
  assert.equal(hivasok.length, 1);
  assert.equal(tetelDb(hivasok[0].prompt), 2);
});
ta('seoForditasKor: azonos napon az őrszem számai összeadódnak, másnap újraindulnak; bukott megmarad', async () => {
  const { ask } = hamisAsk(() => ({ text: JSON_TOMB(HU), costUsd: 0.5 }));
  const elozo = { at: 'x', nap: '2026-11-29', kesz: 5, visszatartva: 2, hiba: 3, koltseg: 1, bukott: { 'regi|hu': 'abc' }, kikapcsolva: true, kimaradt: 'time', maradt: 99 };
  const ma = await kor({ jeloltLista: [elem('uj', 'hu')], ask, orszemElozo: elozo });
  assert.deepEqual([ma.orszem.kesz, ma.orszem.visszatartva, ma.orszem.hiba], [6, 2, 3]);
  assert.ok(Math.abs(ma.orszem.koltseg - 1.5) < 1e-9);
  assert.ok(Math.abs(ma.koltseg - 0.5) < 1e-9, 'a visszaadott koltseg a mostani futásé');
  assert.equal(ma.orszem.nap, '2026-11-29');
  assert.equal(ma.orszem.at, '2026-11-29T20:00:00.000Z');
  assert.equal(ma.orszem.maradt, 0, 'a maradt a mostani futás számából jön');
  assert.deepEqual(ma.orszem.bukott, { 'regi|hu': 'abc' });
  assert.ok(!('kikapcsolva' in ma.orszem) && !('kimaradt' in ma.orszem), 'a régi kikapcsolva/kimaradt jelzés nem öröklődik');
  const holnap = await seoForditasKor({ jeloltLista: [elem('uj2', 'hu')], szotar: {}, orszemElozo: elozo, ask, huJavito: s => s, most: () => MA + 86400000 });
  assert.deepEqual([holnap.orszem.kesz, holnap.orszem.visszatartva, holnap.orszem.hiba], [1, 0, 0]);
  assert.ok(Math.abs(holnap.orszem.koltseg - 0.5) < 1e-9);
  assert.equal(holnap.orszem.nap, '2026-11-30');
  assert.deepEqual(holnap.orszem.bukott, { 'regi|hu': 'abc' });
  // a bemeneti szótár nem módosul
  const sz = { mar: { hu: { cim: 'c', leiras: 'l', ujj: 'u', at: 't' } } };
  const r = await kor({ jeloltLista: [elem('uj3', 'hu')], ask, szotar: sz });
  assert.deepEqual(Object.keys(sz), ['mar']);
  assert.deepEqual(Object.keys(r.szotar).sort(), ['mar', 'uj3']);
});
ta('seoForditasKor: hu és es ugyanarra a slugra egy szótár-bejegyzésbe kerül', async () => {
  const { ask } = hamisAsk(prompt => ({ text: prompt.includes('Spanish') ? JSON_TOMB(ES) : JSON_TOMB(HU), costUsd: 0 }));
  const r = await kor({ jeloltLista: [elem('s', 'hu'), elem('s', 'es')], ask });
  assert.deepEqual(Object.keys(r.szotar.s).sort(), ['es', 'hu']);
});
ta('seoForditasKor: üres jelölt-lista → nincs hívás, őrszem nullákkal', async () => {
  const { ask, hivasok } = hamisAsk(() => ({ text: '[]', costUsd: 0 }));
  const r = await kor({ jeloltLista: [], ask });
  assert.equal(hivasok.length, 0);
  assert.deepEqual([r.orszem.kesz, r.orszem.visszatartva, r.orszem.hiba, r.orszem.maradt], [0, 0, 0, 0]);
});

// ── 3. feladat: keresoForditott — a build/őr közös döntése ──
const enSeo3 = { seo_title: EN.cim, meta_description: EN.leiras };
const sz3 = { s1: { hu: { ...HU_JO, ujj: ujjlenyomat(EN.cim, EN.leiras), at: '2026-11-29T20:00:00Z' } } };
const ALAP3 = { enKereso: { cim: 'x', leiras: 'y' }, enSeo: enSeo3, slug: 's1', nyelv: 'hu', szotar: sz3, vanForditas: true, be: true };
t('keresoForditott: minden feltétel → pár; bármelyik hiányzik → null', () => {
  assert.deepEqual(keresoForditott(ALAP3), { cim: HU_JO.cim, leiras: HU_JO.leiras });
  for (const k of [{ be: false }, { enKereso: null }, { vanForditas: false }, { nyelv: 'en' }, { slug: 'nincs' }, { enSeo: { ...enSeo3, seo_title: 'Changed English Title For Gemini' } }])
    assert.equal(keresoForditott({ ...ALAP3, ...k }), null, JSON.stringify(k));
});
t('keresoForditott: az alapértelmezés a SEO_HUES_BE kapcsolót követi (BE → pár; a be:false kifejezetten null)', () => {
  const { be, ...r } = ALAP3;
  assert.deepEqual(keresoForditott(r), SEO_HUES_BE ? { cim: HU_JO.cim, leiras: HU_JO.leiras } : null);
  assert.deepEqual(keresoForditott(r), { cim: HU_JO.cim, leiras: HU_JO.leiras }, 'a kapcsoló BE → a build a szótár párját adja');
  assert.equal(keresoForditott({ ...r, be: false }), null);
});

// ── 4. feladat: őrszem, riport-sor, IndexNow-nyelvek, minta-mód (tiszta függvények; a fordító agent NEM importálható) ──
t('ORSZEM_UT a memory/seo-forditas.json; hiányzó fájl → {}', () => {
  assert.equal(ORSZEM_UT, join(ROOT, 'memory', 'seo-forditas.json'));
  assert.deepEqual(orszemBetolt(join(ROOT, 'nincs-ilyen.json')), {});
});
t('orszemIr + orszemBetolt: körbejárás; írási hiba nem dob', () => {
  const ut = join(mkdtempSync(join(tmpdir(), 'seo-orszem-')), 'o.json');
  assert.equal(orszemIr({ nap: '2026-11-29', kesz: 2 }, ut), true);
  assert.deepEqual(orszemBetolt(ut), { nap: '2026-11-29', kesz: 2 });
  assert.equal(orszemIr({ x: 1 }, join(ROOT, 'nincs-ilyen-mappa', 'o.json')), false);
});
t('seoForditasRiportSor: kikapcsolva / üres nap / kész+visszatartva / csak hiba', () => {
  assert.match(seoForditasRiportSor({ kikapcsolva: true, nap: '2026-11-29' }, '2026-11-29'), /kikapcsolva/);
  assert.equal(seoForditasRiportSor({ kikapcsolva: true, nap: '2026-11-29' }, '2026-11-29'), '🔎 Keresőcím hu/es: kikapcsolva (core/seo-kapuk.js SEO_HUES_BE=false)');
  assert.equal(seoForditasRiportSor({ nap: '2026-11-28', maradt: 900 }, '2026-11-29'), '');
  const s = seoForditasRiportSor({ nap: '2026-11-29', kesz: 140, visszatartva: 6, hiba: 0, maradt: 1210 }, '2026-11-29');
  assert.equal(s, '🔎 Keresőcím hu/es: ma 140 lefordítva · 6-et a minőségkapu visszatartott (a régi marad, nincs teendő) · hátra 1210');
  assert.ok(!/elbukott|⚠️/.test(s));
  assert.match(seoForditasRiportSor({ nap: '2026-11-29', kesz: 0, visszatartva: 0, hiba: 2, maradt: 5 }, '2026-11-29'), /^⚠️ /);
});
t('seoForditasRiportSor: nulla nap, hiba+kész nem ⚠️, régi nap sosem „ma”', () => {
  assert.equal(seoForditasRiportSor({ nap: '2026-11-29', kesz: 0, visszatartva: 0, hiba: 0, maradt: 7 }, '2026-11-29'), '');
  assert.equal(seoForditasRiportSor({}, '2026-11-29'), '');
  assert.equal(seoForditasRiportSor(null, '2026-11-29'), '');
  const s = seoForditasRiportSor({ nap: '2026-11-29', kesz: 3, visszatartva: 0, hiba: 1, maradt: 4 }, '2026-11-29');
  assert.equal(s, '🔎 Keresőcím hu/es: ma 3 lefordítva · 1 kérés válasz nélkül · hátra 4');
  assert.equal(seoForditasRiportSor({ nap: '2026-11-28', kesz: 50, visszatartva: 1, hiba: 0, maradt: 0 }, '2026-11-29'), '');
  assert.ok(seoForditasRiportSor({ nap: '2026-11-28', kikapcsolva: true }, '2026-11-29').includes('kikapcsolva'), 'a kikapcsolt állapot napoktól független');
  assert.ok(!/elbukott/.test(seoForditasRiportSor({ nap: '2026-11-29', kesz: 0, visszatartva: 0, hiba: 2, maradt: 5 }, '2026-11-29')));
});
t('seoForditasRiportSor: M1 — 3+ napja nem haladt (az időkeret elfogy) → ⚠️, előtte és kész körnél csend', () => {
  const s = seoForditasRiportSor({ nap: '2026-11-29', kesz: 0, visszatartva: 0, hiba: 0, maradt: 700, utolsoHaladas: '2026-11-26', kimaradt: 'idő' }, '2026-11-29');
  assert.equal(s, '⚠️ 🔎 Keresőcím hu/es: 3 napja nem haladt (utoljára 11-26) — a cikkfordítás elviszi a fordító időkeretét · hátra 700');
  assert.equal(seoForditasRiportSor({ nap: '2026-11-26', kesz: 40, maradt: 700 }, '2026-11-29').slice(0, 2), '⚠️', 'régi őrszem mező nélkül: a kesz>0 nap számít');
  assert.equal(seoForditasRiportSor({ nap: '2026-11-27', kesz: 40, maradt: 700 }, '2026-11-29'), '', '2 nap még belefér');
  assert.equal(seoForditasRiportSor({ nap: '2026-11-20', kesz: 40, maradt: 0 }, '2026-11-29'), '', 'kész kör: nincs mit fordítani');
  assert.match(seoForditasRiportSor({ kimaradt: 'keret', at: '2026-11-29T10:00:00Z', nap: '2026-11-20', kesz: 5, maradt: 9 }, '2026-11-29'), /költségkeret/, 'a keret-szünet elsőbb');
  assert.equal(seoForditasRiportSor({ kikapcsolva: true, nap: '2026-11-20', kesz: 5, maradt: 9 }, '2026-11-29'), '🔎 Keresőcím hu/es: kikapcsolva (core/seo-kapuk.js SEO_HUES_BE=false)');
});
t('frissNyelvek: csak az ablakon belüli at', () => {
  const now = Date.parse('2026-11-29T20:00:00Z');
  assert.deepEqual(frissNyelvek({ hu: { at: '2026-11-29T10:00:00Z' }, es: { at: '2026-11-20T10:00:00Z' } }, now, 48 * 3600e3), ['hu']);
  assert.deepEqual(frissNyelvek(undefined, now, 48 * 3600e3), []);
  assert.deepEqual(frissNyelvek({ hu: { at: '2026-11-29T10:00:00Z' }, es: { at: 'rossz' }, de: { at: '2026-11-29T10:00:00Z' } }, now, 48 * 3600e3), ['hu'], 'csak hu/es, érvénytelen at kimarad');
  assert.deepEqual(frissNyelvek({ hu: { at: '2026-11-29T10:00:00Z' }, es: { at: '2026-11-29T19:00:00Z' } }, now, 48 * 3600e3), ['hu', 'es']);
});
t('keretSzunet: csak a KEMÉNY (hard) keret-blokk szünet; puha / nincs blokk / hiányzó adat nem', () => {
  assert.equal(keretSzunet({ blocked: true, hard: true, reason: 'havi hard cap' }), true);
  assert.equal(keretSzunet({ blocked: true, hard: true, daily: true }), true);
  for (const mb of [{ blocked: true }, { blocked: true, hard: false }, { blocked: false }, { blocked: false, hard: true }, {}, null, undefined])
    assert.equal(keretSzunet(mb), false, JSON.stringify(mb));
});
t('🔌 I1: a fordító agent a keret-szünetet AI-hívás ELŐTT nézi (meteredBlocked → keretSzunet → őrszem kimaradt=keret)', () => {
  const ag = readFileSync(join(ROOT, 'agents', 'translator', 'agent.js'), 'utf-8');
  const fn = ag.slice(ag.indexOf('async function seoParokForditasa'));
  const keret = fn.indexOf('keretSzunet(meteredBlocked())') !== -1 ? fn.indexOf('keretSzunet(meteredBlocked())') : fn.indexOf('keretSzunet(mb)');
  assert.ok(keret > 0, 'keretSzunet a seoParokForditasa-ban');
  assert.match(fn, /meteredBlocked\(\)/);
  assert.match(fn, /orszemKimaradt\(regi, most, 'keret'\)/);
  assert.ok(keret < fn.indexOf('seoForditasKor('), 'a keret-ellenőrzés az első AI-hívás előtt van');
  assert.match(ag, /import \{ meteredBlocked \} from '\.\.\/\.\.\/core\/budget\.js'/);
});
t('orszemKimaradt: az ok megadható (keret); alapból idő', () => {
  const regi = { at: 'x', nap: '2026-11-28', kesz: 5, bukott: { 'a|hu': 'u1' }, kikapcsolva: true };
  assert.equal(orszemKimaradt(regi, MA).kimaradt, 'idő');
  const k = orszemKimaradt(regi, MA, 'keret');
  assert.equal(k.kimaradt, 'keret'); assert.ok(!('kikapcsolva' in k)); assert.deepEqual(k.bukott, { 'a|hu': 'u1' }); assert.equal(k.at, '2026-11-29T20:00:00.000Z');
});
t('seoForditasRiportSor: költségkeret-szünet = sima info-sor, SEM ⚠️, SEM „elbukott” (a hibajelzés-szűrő sem találja)', () => {
  const o = { at: '2026-11-29T20:00:00.000Z', nap: '2026-11-28', kimaradt: 'keret', hiba: 0, kesz: 0, maradt: 15 };
  const s = seoForditasRiportSor(o, '2026-11-29');
  assert.match(s, /^🔎 Keresőcím hu\/es: /);
  assert.match(s, /költségkeret/);
  assert.ok(!/elbukott|⚠️|válasz nélkül/.test(s), s);
  assert.deepEqual(hibaSorok([s]), []);
  assert.equal(seoForditasRiportSor({ ...o, at: '2026-11-28T20:00:00.000Z' }, '2026-11-29'), '', 'régi napi szünet sosem „ma”');
  assert.equal(seoForditasRiportSor({ ...o, kimaradt: 'idő' }, '2026-11-29'), '', 'az időhiány-kimaradás változatlanul néma');
});
t('őrszem-építők: kikapcsolva / kimaradt / hiba', () => {
  const regi = { at: 'x', nap: '2026-11-28', kesz: 5, visszatartva: 1, hiba: 0, maradt: 9, koltseg: 0.01, bukott: { 'a|hu': 'u1' }, kimaradt: 'idő' };
  const k = orszemKikapcsolva(regi, MA);
  assert.equal(k.kikapcsolva, true); assert.equal(k.nap, '2026-11-29'); assert.equal(k.at, '2026-11-29T20:00:00.000Z');
  assert.deepEqual(k.bukott, { 'a|hu': 'u1' }); assert.ok(!('kimaradt' in k));
  const m = orszemKimaradt({ ...regi, kikapcsolva: true }, MA);
  assert.equal(m.kimaradt, 'idő'); assert.ok(!('kikapcsolva' in m)); assert.equal(m.kesz, 5); assert.equal(m.at, '2026-11-29T20:00:00.000Z');
  const h = orszemHiba(regi, MA);
  assert.deepEqual([h.nap, h.hiba, h.kesz, h.visszatartva, h.maradt], ['2026-11-29', 1, 0, 0, 9]);
  assert.deepEqual(h.bukott, { 'a|hu': 'u1' });
  assert.equal(orszemHiba({ ...regi, nap: '2026-11-29', hiba: 2, kesz: 4 }, MA).hiba, 3);
  assert.equal(orszemHiba({ ...regi, nap: '2026-11-29', hiba: 2, kesz: 4 }, MA).kesz, 4);
  assert.equal(orszemKikapcsolva(undefined, MA).kikapcsolva, true);
});
ta('seoForditasKor: részletek (slug, nyelv, cím, leírás, hibák, kész) minden döntött elemről', async () => {
  const { ask } = hamisAsk(prompt => prompt.includes('Previous attempt was rejected')
    ? { text: JSON_TOMB(ANGOL), costUsd: 0 } : { text: JSON_TOMB(HU, ANGOL), costUsd: 0 });
  const r = await kor({ jeloltLista: [elem('s1', 'hu'), elem('s2', 'hu')], ask });
  assert.equal(r.reszletek.length, 2);
  const a = r.reszletek.find(x => x.slug === 's1'), b = r.reszletek.find(x => x.slug === 's2');
  assert.deepEqual([a.nyelv, a.cim, a.leiras, a.kesz, a.hibak], ['hu', HU.cim, HU.leiras, true, []]);
  assert.equal(b.kesz, false);
  assert.ok(b.hibak.some(h => h.startsWith('ANGOL')));
});
t('elsoCikkek: az első N különböző cikk (a lista sorrendjében) összes párja', () => {
  const l = [{ slug: 'a', nyelv: 'hu' }, { slug: 'a', nyelv: 'es' }, { slug: 'b', nyelv: 'hu' }, { slug: 'c', nyelv: 'hu' }, { slug: 'c', nyelv: 'es' }];
  assert.deepEqual(elsoCikkek(l, 2).map(x => `${x.slug}|${x.nyelv}`), ['a|hu', 'a|es', 'b|hu']);
  assert.deepEqual(elsoCikkek(l, 0), []);
  assert.equal(elsoCikkek(l, 10).length, 5);
});
t('mintaSorok: régi + új (vagy null) + hibák + látogatás', () => {
  const lista = [{ slug: 'a', nyelv: 'hu' }, { slug: 'a', nyelv: 'es' }, { slug: 'b', nyelv: 'hu' }];
  const reszletek = [
    { slug: 'a', nyelv: 'hu', cim: 'uj-a-hu', leiras: 'l-a-hu', hibak: [], kesz: true },
    { slug: 'b', nyelv: 'hu', cim: 'x', leiras: 'y', hibak: ['CIM_HOSSZ: rövid'], kesz: false }
  ];
  const regi = (slug, nyelv) => ({ cim: `regi-${slug}-${nyelv}`, leiras: `rl-${slug}-${nyelv}` });
  const s = mintaSorok({ lista, reszletek, regi, forgalom: new Map([['a', 40]]), koltseg: 0.03 });
  assert.equal(s.length, 3);
  assert.deepEqual(s[0], { slug: 'a', latogatas30: 40, nyelv: 'hu', regi: { cim: 'regi-a-hu', leiras: 'rl-a-hu' }, uj: { cim: 'uj-a-hu', leiras: 'l-a-hu' }, hibak: [], koltseg: 0.01 });
  assert.equal(s[1].uj, null); assert.deepEqual(s[1].hibak, ['nincs használható válasz']);
  assert.deepEqual(s[2].uj, { cim: 'x', leiras: 'y' }); assert.deepEqual(s[2].hibak, ['CIM_HOSSZ: rövid']); assert.equal(s[2].latogatas30, 0);
});

await Promise.all(ig);

console.log(`\n${pass} sikeres, ${bukott} bukott`);
process.exitCode = bukott ? 1 : 0;
