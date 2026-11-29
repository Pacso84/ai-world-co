// ===================================================================
// TESZT — hu/es keresőcím: kapcsoló, ujjlenyomat, kapuk, érvényes bejegyzés (core/seo-forditas.js)
// Ingyenes, hálózat nélkül. Spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md (0.3)
// ===================================================================
import assert from 'assert/strict';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { SEO_HUES_BE } from './seo-kapuk.js';
import {
  HUES_CIM_MIN, HUES_CIM_MAX, HUES_LEIRAS_MIN, HUES_LEIRAS_MAX,
  ujjlenyomat, markaHianyzik, seoForditasKapuk, ervenyesBejegyzes, szotarBetolt, SZOTAR_UT
} from './seo-forditas.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = (nev, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 SEO hu/es keresőcím (seo-forditas)\n');

t('kapcsoló alapból KI', () => assert.equal(SEO_HUES_BE, false));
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
t('szotarBetolt: hiányzó fájl → {}', () => assert.deepEqual(szotarBetolt(join(ROOT, 'nincs-ilyen.json')), {}));

console.log(`\n${pass} sikeres, ${bukott} bukott`);
process.exitCode = bukott ? 1 : 0;
