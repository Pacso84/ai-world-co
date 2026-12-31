// ===================================================================
// SZABÁLY-ÜTKÖZÉS ŐR (2026-12-31) — a szabályfájlok, promptok, készségek és leckék ne mondjanak ellent egymásnak
// ===================================================================
// User: „nézzük át a központot és a szabályrendszereinket, hogy ne legyenek benne ütközések, és ami elavult, azt vegyük ki.”
// Minden minta mellett a 12-31-én VALÓBAN megtalált mondat áll: a mérőnek azt fel kell ismernie, különben a 0 találat vakság.
// ===================================================================
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECKE_SZOVEGEK, lessonFor } from './auto-check-codes.js';
import { BIRALO_LECKEK, ALLANDO, tartosLecke, biraloLeckek, leckeTakaritas } from './lecke-rend.js';
import { MEGSZUNT_ESZKOZOK } from './megszunt-eszkozok.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const olvas = p => readFileSync(join(ROOT, p), 'utf-8').replace(/\r\n/g, '\n');
let ok = 0, bukott = 0;
const t = (nev, fn) => { try { fn(); ok++; console.log('  ✅ ' + nev); } catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).slice(0, 400)); } };
console.log('🧪 Szabály-ütközés őr\n');

const promptja = (f, nev) => { const s = olvas(f), i = s.indexOf(`const ${nev} = \``); assert.ok(i >= 0, `${f}: nincs ${nev}`); return s.slice(i, s.indexOf('`;', i)); };
const FORRASOK = {
  'shared/company-info.md': olvas('shared/company-info.md'),
  'shared/style-guide.md': olvas('shared/style-guide.md'),
  'shared/legal-rules-ai.md': olvas('shared/legal-rules-ai.md'),
  'shared/legal-rules.md': olvas('shared/legal-rules.md'),
  'shared/guide-quality-rules.md': olvas('shared/guide-quality-rules.md'),
  'iro-prompt': promptja('agents/iro/agent.js', 'WRITER_SYSTEM_PROMPT'),
  'guide-prompt': promptja('agents/guide/agent.js', 'GUIDE_SYSTEM_PROMPT'),
  'ellenorzo-prompt': promptja('agents/ellenorzo/agent.js', 'REVIEWER_SYSTEM_PROMPT'),
  'skills/skills.json': JSON.parse(olvas('skills/skills.json')).skills.map(k => k.title + ': ' + k.recipe).join('\n'),
  'skills/default-skills.json': JSON.parse(olvas('skills/default-skills.json')).skills.map(k => k.title + ': ' + k.recipe).join('\n'),
  'leckek': [...LECKE_SZOVEGEK, ...BIRALO_LECKEK.map(l => l.szoveg), ...Object.values(ALLANDO)].join('\n')
};

// [mi az ütközés, minta, a 12-31-én talált hibás mondat]
const TILTOTT = [
  ['a hírlevél él, a szabály mégis tagadja', /NO newsletter|nincs hírlevél|hírlevél[^.\n]{0,40}(megszűnt|kivezett)|NINCS\*\*:[^\n]*hírlevél/i, 'We run NO sponsored posts and NO newsletter — never mention'],
  ['összefoglaló bekezdést kér, pedig nincs', /useful wrap-up|\/ wrap-up"?\)|Konklúzió \+ következő lépés|must always leave with a next step/i, 'and a useful wrap-up with a next step.'],
  ['külső linket kér, pedig nem írunk', /mögött \*\*link a forrásra|link to the help article|\[link a forrásra\]|DE link a forrásra|named, linked source|public statements, with a link/i, '- Minden tényállítás mögött **link a forrásra**'],
  ['jelenetes nyitást kér, pedig kitalált jelenet tilos', /third-person scene|normal daily moment/i, "or a short third-person scene. Do not open by"],
  ['olvasótípusokra bontott tanácsot kér', /tailored to the audience|personal, business, or both/i, 'practical advice tailored to the audience you chose (personal, business, or both)'],
  ['a súgó tartalmát is tiltja, pedig abból kell dolgozni', /(copy|copying),? (or )?paraphrase (or quote )?(any company's documentation|a company's help)/i, "DO NOT copy, paraphrase or quote any company's documentation, help pages"],
  ['a felület saját megnézését kéri, amit az író nem tud', /open the official page and read the interface/i, 'Open the official page and read the interface, or write it'],
  ['korai/kiszivárgott hírre hivatkozást enged', /✅ "According to early reports/i, '- ✅ "According to early reports..." (jelzi hogy lehet pontatlan)'],
  ['kiadói (nem létező) affiliate-szöveget ad', /This article contains affiliate links|brought to you (by|in partnership)/i, '*"This article contains affiliate links."*'],
  ['ausztrál közönségre szól', /ausztrál (hang|célközön|angol(?!t))|Aussie readers|G'day/i, 'egyedi, ausztrál hangnemu angol cikket ir'],
  ['a tanácsadó ár-kódot nevezi meg az elutasító helyett', /Kapu: `PRICE_CLAIM_UNSOURCED`/, 'Kapu: `PRICE_CLAIM_UNSOURCED` (tanácsadó — leckét ír, nem utasít el).']
];

t('🔑 a mérő felismeri a 12-31-én talált hibás mondatokat', () => {
  for (const [nev, rx, minta] of TILTOTT) assert.match(minta, rx, 'vak minta: ' + nev);
});

for (const [nev, rx] of TILTOTT) t('nincs olyan szabály, ami ' + nev, () => {
  const rossz = Object.entries(FORRASOK).filter(([, s]) => rx.test(s)).map(([k, s]) => `${k}: „${s.match(rx)[0]}”`);
  assert.deepEqual(rossz, []);
});

t('a cím hossza mindenhol ugyanaz (60-80)', () => {
  for (const k of ['shared/style-guide.md']) {
    const m = [...FORRASOK[k].matchAll(/(\d{2,3})-(\d{2,3}) karakter/g)].map(x => x[0]).filter(x => x !== '100-150 karakter');   // 100-150 = alcím
    assert.ok(m.length >= 1); assert.deepEqual([...new Set(m)], ['60-80 karakter']);
  }
  for (const f of ['agents/iro/agent.js', 'agents/guide/agent.js']) assert.match(olvas(f), /60-80/, f + ': nincs meg a 60-80');
});

t('megszűnt eszköz nem áll példaként a közös szabályokban és készségekben', () => {
  assert.ok(MEGSZUNT_ESZKOZOK.length >= 3);
  for (const [k, s] of Object.entries(FORRASOK)) {
    if (k === 'guide-prompt') continue;                    // ott épp a tiltásuk áll (sablonból)
    for (const e of MEGSZUNT_ESZKOZOK) assert.ok(!s.toLowerCase().includes(e.nev.toLowerCase()), `${k}: ${e.nev}`);
  }
});

t('a kivezetett agenteknek nincs kódja, beállítása és készsége', () => {
  const cfg = JSON.parse(olvas('config.json'));
  for (const a of ['compare', 'analyst', 'api-expert']) {
    assert.ok(!existsSync(join(ROOT, 'agents', a, 'agent.js')), a + ': még van kódja');
    assert.ok(!cfg.agents[a], a + ': még van beállítása');
    for (const f of ['skills/skills.json', 'skills/default-skills.json']) assert.ok(!JSON.parse(olvas(f)).skills.some(k => k.scope === a), `${f}: ${a}`);
  }
});

t('a két készség-fájl ugyanazt mondja (az alap ne hozza vissza a régit)', () => {
  const kulcs = f => JSON.parse(olvas(f)).skills.map(k => `${k.scope}|${k.title}|${k.recipe}`).sort();
  const elo = new Set(kulcs('skills/skills.json'));
  assert.deepEqual(kulcs('skills/default-skills.json').filter(k => !elo.has(k)), []);
});

t('a bíró szabad szövege nem lesz lecke, csak az általános megfelelője', () => {
  // Valódi kifogások a 12-31-i tárból.
  assert.deepEqual(biraloLeckek(['Missing wrap-up conclusion', 'Missing source URL', 'Salvaged from a partial AI response.'], 'iro'), []);
  assert.deepEqual(biraloLeckek(['Article text is cut off at the very end'], 'iro'), [BIRALO_LECKEK.find(l => l.kod === 'CSONKA').szoveg]);
  assert.deepEqual(biraloLeckek(['Step 2 UI label vague'], 'guide'), [BIRALO_LECKEK.find(l => l.kod === 'HOMALYOS_LEPES').szoveg]);
  assert.deepEqual(biraloLeckek(['Step 2 UI label vague'], 'iro'), [], 'lépés-lecke nem megy a hír-írónak');
  assert.deepEqual(biraloLeckek([undefined, null, ''], 'iro'), []);
});

t('a takarítás az egyszeri és elavult leckéket kiveszi, a tartósat meghagyja', () => {
  const tartos = { scope: 'iro', text: lessonFor('NO_LEDE: x') };
  const r = leckeTakaritas([tartos, { ...tartos },
    { scope: 'guide', text: 'Step 3 doesn’t explain where to find hardware selector' },
    { scope: 'shared', text: 'Hitelesség-kapu blokk: Midjourney V8.1 is fabricated', kulcs: 'hitelesseg-kapu' },
    { scope: 'shared', text: 'Csempe-szabály emlékeztető: …', kulcs: 'csempe-szabaly' },
    { scope: 'archiv-iro', text: 'x' }, { scope: 'translator', text: '[fr] Megszólítás-törés' },
    { scope: 'designer', text: 'Tiles and cards must form even rows.' }]);
  assert.equal(r.torolt, 5); assert.deepEqual(r.items.map(i => i.scope), ['iro', 'shared', 'designer']);
});

t('🔑 az ÉLŐ tárban csak tartós lecke van', () => {
  const st = JSON.parse(olvas('memory/store.json'));
  assert.ok(st.items.length >= 10, 'gyanúsan üres tár');
  const rossz = st.items.filter(i => !tartosLecke(i)).map(i => `${i.scope}: ${i.text.slice(0, 80)}`);
  assert.deepEqual(rossz, []);
});

t('az agentek nem mentenek szabad szöveget az író rekeszeibe', () => {
  for (const f of ['agents/ellenorzo/agent.js', 'agents/ceo/desk.js', 'agents/ceo/escalate-guides.js', 'agents/fact-check/agent.js']) {
    const s = olvas(f);
    assert.ok(!/remember\(\s*['"](shared|iro|guide)['"]\s*,\s*[`'"]/.test(s), f + ': beégetett vagy összerakott lecke — a core/lecke-rend.js-be való');
    assert.ok(!/remember\([^)\n]*\b(verdict|\.lesson|\.reason)\b/.test(s), f + ': az MI szabad szövegét menti');
  }
  assert.match(olvas('core/housekeeping.js'), /^\s*leckeRend\(\);$/m, 'a házmester nem takarít');
});

console.log(`\n${bukott ? '❌' : '✅'} ${ok} sikeres, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
