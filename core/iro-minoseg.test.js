// ✍️ Író-minőség (2026-12-28): üres hírből nem lesz cikk, kitalált mondat nem marad, a „valódi válasz” tényleg valódi.
import assert from 'assert/strict';
import { readFileSync } from 'fs';
import { elegForras, hirHaszon, probaJeloltek, probaAgent, modellNev, valaszKivonat, valaszKifogas, valodiProba, mondatTorles, kitalalasVago, csakTorolt, forrasbanVan, logoUtalas, tisztaVagas, uresSzakasz, haszonBlokk } from './iro-minoseg.js';

let bukott = 0;
const t = async (nev, fn) => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).slice(0, 400)); } };
const js = o => async () => ({ text: JSON.stringify(o), costUsd: 0.001, model: 'openai/gpt-5.6-luna' });
const dob = async () => { throw new Error('hálózat'); };
const src = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

await t('🔑 forrás nélkül nem írunk (a valódi 19, 68 és 149 karakteres esetek)', () => {
  for (const n of [0, 19, 68, 149]) assert.equal(elegForras('x'.repeat(n)), false);
  assert.equal(elegForras(' \n '.repeat(500)), false);
  assert.equal(elegForras('x'.repeat(693)), true);
});
await t('hír-haszon: skip → nem írjuk, write → haszon a promptba, hiba → nyitva bukik', async () => {
  const be = { cim: 'OpenAI Toronto', szoveg: 'x'.repeat(500) };
  const s = await hirHaszon({ ...be, ask: js({ verdict: 'skip', reason: 'office' }) });
  assert.equal(s.ir, false); assert.equal(s.ok, 'office');
  const w = await hirHaszon({ ...be, ask: js({ verdict: 'write', gain: 'You can turn it off.' }) });
  assert.ok(w.ir && haszonBlokk(w.haszon).includes('You can turn it off.'));
  for (const ask of [dob, async () => null, js({ x: 1 })]) assert.equal((await hirHaszon({ ...be, ask })).ir, true);
  assert.equal((await hirHaszon({ ...be, ask: js({ verdict: 'skip' }), be: false })).ir, true);
});

const MD = `---
title: "T"
---

# T

> **In short:** Paste your facts and ask.

Maria's blender arrived with a cracked jar, and she was too annoyed to write. Suppose yours did too.

## Step 1 — Write

Write four lines. Leaving out the date is the most common reason a reply takes long.

💬 Example: "Write a short, polite complaint email to [store name] about a [product name]."

Send it.

## What this means for you

- **Drafts:** Most people save an hour.
- Check each fact.
`;
await t('🔑 kitalálás-vágó: a valódi próbaírás hibái (kitalált szereplő, „the most common reason”) kikerülnek, semmi más nem változik', async () => {
  const rossz = ["Maria's blender arrived with a cracked jar, and she was too annoyed to write.", 'Leaving out the date is the most common reason a reply takes long.', 'Most people save an hour.'];
  const r = await kitalalasVago({ md: MD, ask: js({ invented: rossz.map(s => ({ s, why: 'x' })) }) });
  assert.equal(r.torolt.length, 3); assert.equal(r.vissza.length, 0);
  for (const s of rossz) assert.ok(!r.md.includes(s));
  assert.ok(r.md.includes('\nSuppose yours did too.\n') && r.md.includes('Write four lines.') && r.md.includes('- Check each fact.'));
  assert.ok(!r.md.includes('**Drafts:**'), 'üres listacímke maradt');
  // csak törölni tud: minden megmaradt szó az eredetiből való
  assert.ok(r.md.split('\n').filter(Boolean).every(s => MD.includes(s.trim())));
});
await t('🔑 ha a hiba a Röviden-dobozban van, túl sok, vagy üres szakasz maradna → vissza az írónak, a szöveg érintetlen', async () => {
  const a = await kitalalasVago({ md: MD, ask: js({ invented: [{ s: 'Paste your facts and ask.', why: 'x' }] }) });
  assert.ok(a.vissza.length === 1 && a.md === MD);
  const sok = Array.from({ length: 9 }, (_, i) => `Invented sentence number ${i} here.`);
  assert.ok((await kitalalasVago({ md: MD + '\n' + sok.join(' '), ask: js({ invented: sok.map(s => ({ s })) }) })).vissza.length);
  const u = '# T\n\nBevezető mondat ide.\n\n## Egy\n\nOnly this invented sentence.\n\n## Kettő\n\nJó.\n';
  assert.ok((await kitalalasVago({ md: u, ask: js({ invented: [{ s: 'Only this invented sentence.' }] }) })).vissza.length);
  assert.equal(uresSzakasz('## A\n\nszöveg\n\n## B\n\nszöveg\n'), false);
});
await t('a vágó nem létező mondatra, hibára nem változtat; címet és 💬 sort nem töröl', async () => {
  for (const ask of [dob, async () => null, js({ invented: [] }), js({ invented: [{ s: 'Nincs ilyen mondat a cikkben.' }] })]) assert.equal((await kitalalasVago({ md: MD, ask })).md, MD);
  assert.equal(mondatTorles(MD, ['Write a short, polite complaint email to [store name]']).torolt.length, 0);
});

// 12-28, az első éles hír (google-search-s-new-tools-for-your-2027-resolutions-explained): hat IGAZ mondat esett ki.
const GF = 'In the U.S., you can opt in to securely connect Google Wallet to Personal Intelligence in AI Mode in Search (with optional account linking via Plaid) to map out financial milestones, spot ways to trim unnecessary spending. Use Canvas in AI Mode to create a custom training schedule that keeps you on track.';
const G1 = 'Google says you can opt in to connect Google Wallet to Personal Intelligence, a feature that lets AI Mode use information from your connected apps.', G2 = 'You can ask it for a custom training schedule.', G3 = 'Anna, a nurse from Ohio, learned Spanish in six weeks.';
const GMD = `# T\n\n## Money\n\n${G1}\n\nIn the U.S., that connection can help you map savings milestones.\n\n## Workouts\n\n${G2} Google also suggests a playlist. ${G3} Translate has a practice option.\n`;
const ketLepes = checked => async (p, o) => ({ text: JSON.stringify(/Another checker suspects/.test(o.systemPrompt) ? { checked } : { invented: [G1, G2, G3].map(s => ({ s, why: 'x' })) }), costUsd: 0.001 });
const E1 = 'you can opt in to securely connect Google Wallet to Personal Intelligence', E2 = 'Use Canvas in AI Mode to create a custom training schedule';
await t('🔑 a forrásban szereplő mondat MARAD, a félig igazból csak a hozzáköltött rész esik ki, a kitalált kikerül', async () => {
  const r = await kitalalasVago({ md: GMD, forras: GF, ask: ketLepes([{ n: 1, evidence: E1, kept: 'Google says you can opt in to connect Google Wallet to Personal Intelligence.' }, { n: 2, evidence: E2, kept: G2 }, { n: 3, evidence: '', kept: '' }]) });
  assert.ok(r.md.includes('Personal Intelligence.\n\nIn the U.S., that connection') && r.md.includes(G2) && !r.md.includes('Anna'));
  assert.deepEqual([r.torolt.length, r.igazolt.length, r.szukitett.length, r.vissza.length], [1, 1, 1, 0]);
});
await t('🔑 a modell nem csalhat: hamis idézet vagy hozzáírt szó nem ment meg mondatot; lógó utalásnál a cikk visszamegy, érintetlenül', async () => {
  for (const x of [{ n: 1, evidence: 'Google Wallet is the best way to save money', kept: G1 }, { n: 1, evidence: E1, kept: 'Google says you can safely opt in to connect Google Wallet to Personal Intelligence.' }]) {
    const r = await kitalalasVago({ md: GMD, forras: GF, ask: ketLepes([x, { n: 2, evidence: E2, kept: G2 }]) });
    assert.ok(r.vissza.length && r.md === GMD, '„that connection” a semmire utalna');
  }
  assert.ok(logoUtalas(GMD, G1)); assert.ok(!logoUtalas(GMD, G3));
  assert.ok(!csakTorolt('Google does not say when it will reach Europe.', 'Google does say when it will reach Europe.'), 'eltűnt tagadás');
  // valódi csonkítások a 81 híres mérésből
  for (const [a, b] of [
    ['GitHub Copilot is an AI helper that works inside the tools many people use to write and check software.', 'GitHub Copilot is an AI helper that works inside the tools.'],
    ["Those were the most common exclusions in Picsart's marketing data.", "Those were the exclusions in Picsart's marketing data."],
    ['Each generation runs 5 to 20 seconds, and the company says output can reach 4K.', 'Each generation runs 5 to 20 seconds, and output can reach 4K.'],
    ['Asking for specific outfit ideas, plus a reminder about the terrain, saves guests a lot of guessing.', 'Asking for specific outfit ideas, plus a reminder about the terrain.'],
    ['ByteDance notes that Flash does not offer native 4K.', 'Flash does not offer native 4K.'],
  ]) assert.ok(!tisztaVagas(a, b), b);
  for (const [a, b] of [
    [G1, 'Google says you can opt in to connect Google Wallet to Personal Intelligence.'],
    ['Opting in is your choice, and you can review what you connect before you do it.', 'Opting in is your choice.'],
    ['In Gemini, a plugin packages a set of skills (ready-made abilities tuned for one kind of task) and connected apps.', 'In Gemini, a plugin packages a set of skills and connected apps.'],
  ]) assert.ok(tisztaVagas(a, b), b);
  assert.equal(mondatTorles('# T\n\nIt combines two features:\n\n- **Notes**: it records.\n- **Voice**: it types.\n', ['It combines two features:', '- **Notes**: it records.']).torolt.length, 0, 'lista nem csonkulhat');
  assert.ok(forrasbanVan(E2.toUpperCase(), GF) && !forrasbanVan('Canvas', GF));
});

const VALASZ = 'Subject: Damaged lamp, order LH-48213\n\nDear Lumora team,\n\nMy ceramic lamp arrived damaged on March 3. Please provide a replacement within 10 days. I can send photos if they help you.\n\nKind regards,\n[Your Name]';
const lanc = (valasz, note = { usable: true, note: 'It keeps the order number LH-48213 and the ten-day deadline.' }) => async (p, o) =>
  o.tiszta ? { text: valasz, costUsd: 0.001, model: 'openai/gpt-5.6-luna' }
    : /prepare a real test run/.test(o.systemPrompt) ? { text: JSON.stringify({ index: 0, filled: 'Write a short, polite complaint email to Lumora Home Goods about a ceramic lamp.' }), costUsd: 0.001 }
      : { text: JSON.stringify(note), costUsd: 0.001 };
const MOST = new Date('2026-12-28T12:00:00Z');
await t('🔑 valódi próba: a válasz SZÓ SZERINT kerül be, a modell neve és a dátum is, a kérés alá', async () => {
  const r = await valodiProba({ md: MD, ask: lanc(VALASZ), most: MOST });
  assert.ok(r.betett, r.ok);
  for (const s of VALASZ.split('\n').filter(Boolean)) assert.ok(r.md.includes('> ' + s), 'hiányzik: ' + s);
  assert.match(r.md, /GPT-5\.6 Luna model on December 28, 2026/);
  assert.ok(r.md.indexOf('💬 Example') < r.md.indexOf('A real answer') && r.md.indexOf('A real answer') < r.md.indexOf('Send it.'));
  assert.equal((await valodiProba({ md: r.md, ask: lanc(VALASZ) })).betett, false, 'kétszer nem teszi be');
});
await t('🔑 rossz válasz, ismeretlen modell, hiba → a cikk változatlan', async () => {
  const esetek = [lanc('Please paste the letter you want me to explain, and I will go through it line by line with you right away.'), lanc('Rövid.'), lanc(VALASZ + '\nSee https://x.test'), lanc(VALASZ, { usable: false, note: 'It is wrong in several places here.' }), dob, async () => null];
  for (const ask of esetek) { const r = await valodiProba({ md: MD, ask, most: MOST }); assert.equal(r.betett, false); assert.equal(r.md, MD); }
  assert.equal(modellNev('valami/ismeretlen'), '');
});
await t('🎯 12-31: két példa nem mehet ki egyetlen kérésként, és a lista-sorszám sem marad benne', async () => {
  const KET = MD + '\n💬 Example: "From the original text, list only the things the reader must do, in order, with the deadline for each."\n';
  const tervvel = filled => async (p, o) => /prepare a real test run/.test(o.systemPrompt || '') ? { text: JSON.stringify({ index: 0, filled }), costUsd: 0 } : lanc(VALASZ)(p, o);
  const elso = 'Write a short, polite complaint email to Lumora Home Goods about a ceramic lamp.';
  const rossz = await valodiProba({ md: KET, ask: tervvel('0. ' + elso + ' 1. From the original text, list only the things the reader must do, in order, with the deadline for each.'), most: MOST });
  assert.equal(rossz.betett, false); assert.match(rossz.ok, /másik példa/); assert.equal(rossz.md, KET);
  const jo = await valodiProba({ md: KET, ask: tervvel('0. ' + elso), most: MOST });
  assert.ok(jo.betett, jo.ok); assert.ok(jo.md.includes('filled in like this: *Write a short'), 'a sorszám bent maradt');
});
await t('más cég eszközénél nem mutatunk idegen modelltől jövő választ', () => {
  assert.equal(probaAgent({ company: 'Google', tool: 'Gemini' }), null);
  assert.equal(probaAgent({ company: 'xAI', tool: 'Grok' }), null);
  assert.equal(probaAgent({ company: 'Anthropic', tool: 'Claude' }), 'guide');
  assert.equal(probaAgent({}), 'translator');
});
await t('kivonat: egész sorok, a rövidítés jelölve; táblázat és ár nem mutatható', () => {
  const k = valaszKivonat(Array.from({ length: 20 }, () => 'one two three four five six seven eight nine ten').join('\n'));
  assert.ok(k.szo <= 130 && k.rovidult);
  assert.equal(valaszKifogas(valaszKivonat(VALASZ)), '');
  assert.equal(valaszKifogas(valaszKivonat('| a | b |\n|---|---|\n| one two three four five | six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen |')), 'táblázat');
  assert.equal(probaJeloltek(MD).length, 1);
});
await t('🔌 bekötés: író (forrás-zár + szűrő), ellenőrző (vágó a bíró ELŐTT, próba a kapuk UTÁN), tiszta hívás', () => {
  const i = src('agents/iro/agent.js'), e = src('agents/ellenorzo/agent.js');
  assert.ok(i.indexOf('if (!elegForras(forras.osszes))') > 0 && i.indexOf('if (!elegForras(forras.osszes))') < i.indexOf('await hirHaszon('));
  assert.ok(e.indexOf('await kitalalasVago(') > 0 && e.indexOf('await kitalalasVago(') < e.indexOf('let aiReviewResult = await aiReview('));
  assert.ok(e.indexOf('await valodiProba(') > e.indexOf('await truthGate('));
  assert.match(src('core/ai-router.js'), /options\.tiszta \? '' : lessonsBlock/);
});
await t('🔑 a sablon nem jön vissza a promptokba, és a „semmi kitalált” szabály ott van', () => {
  const i = src('agents/iro/agent.js'), g = src('agents/guide/agent.js');
  for (const s of [i, g]) { assert.match(s, /NOTHING INVENTED/); assert.ok(!/^- \*\*In everyday life/m.test(s), 'visszajött a sablon-címke'); }
  assert.ok(!/## Wrap-up\n/.test(i)); assert.ok(!/all SIX parts/i.test(g));
});
console.log(bukott ? `❌ ${bukott} bukott` : '✅ iro-minoseg.test rendben');
process.exit(bukott ? 1 : 0);
