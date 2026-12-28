// Az ellentmondás-javító őrei — a 12-28-án talált VALÓDI hibás mondatokkal. node core/ellentmondas.test.js
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ellentmondasJavito, hangosGondolkodas, javitasHiba, ELLENTMONDAS_BE } from './ellentmondas.js';

let pass = 0;
const t = async (nev, fn) => { await fn(); pass++; console.log('  ✓ ' + nev); };
const FORRAS = "GPT-Live-1.2 is the default voice model for Plus, Pro, Business, and Enterprise users in ChatGPT, and includes live video and screen sharing on iOS and Android. "
  + "GPT-Live-1.2 Quip is the default voice model for Free and Go users in ChatGPT. It brings better intelligence than GPT-Live-1.1 alongside improved audio perception and instruction following to our most accessible plans. We're also launching 15 new voices.";
const ROSSZ = 'The announcement also says GPT-Live-1.2 is the default voice model for Free and Go users.';
const JO = 'The announcement also says GPT-Live-1.2 Quip is the default voice model for Free and Go users.';
const MD = '---\ntitle: "x"\n---\n\n# Cím\n\n' + ROSSZ + ' Check your app.\n';
const valasz = wrong => async () => ({ text: JSON.stringify({ wrong }), costUsd: 0.001 });
const Q = 'GPT-Live-1.2 Quip is the default voice model for Free and Go users in ChatGPT.';

await t('⚖️ igazolt ellentmondás → a mondat a forráshoz igazodik, más nem változik', async () => {
  const r = await ellentmondasJavito({ md: MD, forras: FORRAS, ask: valasz([{ s: ROSSZ, q: Q, fix: JO }]) });
  assert.equal(r.md, MD.replace(ROSSZ, JO)); assert.equal(r.javitott.length, 1); assert.equal(r.vissza.length, 0);
});
await t('⚖️ kitalált bizonyíték, új név/szám, ár → a mondat marad', async () => {
  const q = 'OpenAI confirmed that the Free plan uses an entirely different model now.';
  assert.equal((await ellentmondasJavito({ md: MD, forras: FORRAS, ask: valasz([{ s: ROSSZ, q, fix: JO }]) })).md, MD);
  assert.match(javitasHiba(ROSSZ, 'The announcement also says Gemini Quip is the default voice model for Free and Go users.', FORRAS), /gemini/);
  assert.match(javitasHiba(ROSSZ, 'The announcement also says GPT-Live-1.2 Quip is the default for 40 million Free and Go users.', FORRAS), /40/);
  assert.equal(javitasHiba(ROSSZ, 'It is the default for Free and Go users and costs $20 per month in the app.', FORRAS) !== '', true);
  assert.equal(javitasHiba(ROSSZ, JO, FORRAS), '');
});
await t('⚖️ két igazolt, de nem javítható ellentmondás → vissza az írónak; egy még nem', async () => {
  const m2 = 'Live video is available to everyone on every plan from today.';
  const md = MD + '\n' + m2 + '\n', x = [{ s: ROSSZ, q: Q, fix: ROSSZ + ' Per the source.' }, { s: m2, q: Q, fix: 'Only Claude has live video on 99 plans right now.' }];
  assert.equal((await ellentmondasJavito({ md, forras: FORRAS, ask: valasz(x) })).vissza.length, 2);
  assert.equal((await ellentmondasJavito({ md, forras: FORRAS, ask: valasz(x.slice(0, 1)) })).vissza.length, 0);
});
await t('🧠 Samsung szemüveg: az író hangos gondolkodása → vissza; rendes mondat → csend', async () => {
  const s = "which is roughly the weight of a few sheets of paper stacked up... no, more than that: they're designed to be light enough for all-day wear.";
  assert.ok(hangosGondolkodas(s));
  assert.equal((await ellentmondasJavito({ md: s, forras: '', ask: async () => { throw new Error('nem hívhat'); } })).vissza.length, 1);
  assert.equal(hangosGondolkodas('You hit generate, wait, and get back an image.'), '');
  assert.equal(hangosGondolkodas('💬 Example: "Hmm... no, make it warmer."'), '');
});
await t('🛟 modellhiba vagy kikapcsolás → érintetlen cikk', async () => {
  assert.equal((await ellentmondasJavito({ md: MD, forras: FORRAS, ask: async () => { throw new Error('x'); } })).md, MD);
  assert.equal((await ellentmondasJavito({ md: MD, forras: FORRAS, ask: valasz([{ s: ROSSZ, q: Q, fix: JO }]), be: false })).md, MD);
});
await t('🔌 BEKÖTVE az ellenőrzőbe, a kitalálás-vágó után', () => {
  const a = readFileSync(new URL('../agents/ellenorzo/agent.js', import.meta.url), 'utf-8');
  assert.ok(ELLENTMONDAS_BE && a.indexOf('await ellentmondasJavito(') > a.indexOf('await kitalalasVago('));
  const iro = readFileSync(new URL('../agents/iro/agent.js', import.meta.url), 'utf-8');
  assert.ok(['WHO SAID IT:', 'SAME SCOPE AS THE SOURCE:', 'FINISHED SENTENCES ONLY:'].every(x => iro.includes(x)), 'az író is megkapta a szabályt');
});
const dir = new URL('../content/articles/', import.meta.url);
const rossz = readdirSync(dir).filter(f => f.endsWith('.json')).map(f => JSON.parse(readFileSync(new URL(encodeURIComponent(f), dir), 'utf-8')))
  .filter(j => hangosGondolkodas(j.article_markdown)).map(j => `${j._meta?.slug}: ${hangosGondolkodas(j.article_markdown)}`);
console.log(rossz.length ? '⚠️ hangos gondolkodás élő cikkben: ' + rossz.join(' | ') : '  ✓ élő cikkek: 0 hangos gondolkodás');
console.log(`✅ ellentmondas.test: ${pass} eset rendben`);
