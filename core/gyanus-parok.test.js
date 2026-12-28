// Futtatás: node core/gyanus-parok.test.js — offline, $0, valódi címekkel.
import { strict as assert } from 'assert';
import { readFileSync } from 'fs';
import { gyanusParok, gyanusUzenet, MAX_LISTA } from './gyanus-parok.js';
import { osszevonasiTerv } from './utmutato-osszevonas.js';

const u = (slug, cim, tool = '', olv = 1) => ({ slug, cim, tool, olv, torzs: slug });
const DS = u('ds', 'Practice Job Interview Questions with DeepSeek', 'DeepSeek', 15);
const QW = u('qw', 'Practice job interview questions with Qwen before the real interview', 'Qwen', 19);
const MAS = u('mas', 'Create a birthday card with Canva', 'Canva');
const lista = [DS, QW, MAS, u('g1', "Getting started with Kimi: a beginner's guide", 'Kimi'), u('g2', "Getting started with Lumo: a beginner's guide", 'Lumo')];
assert.equal(osszevonasiTerv(lista).length, 0, 'a szigorú automata ezt nem vonja össze');
const p = gyanusParok(lista);
assert.deepEqual(p.map(x => [x.a.slug, x.b.slug]), [['ds', 'qw']], 'a listának pont ezt az egy párt kell mutatnia');
assert.equal(gyanusParok(lista, [['qw', 'ds']]).length, 0, 'a „maradhat” pár (bármilyen sorrendben) ne jöjjön vissza');
p[0].a.cimHu = 'Állásinterjú_gyakorlása *DeepSeekkel*';
const sz = gyanusUzenet(p);
assert.match(sz, /1\. Állásinterjúgyakorlása DeepSeekkel \(15 olvasó\)/, 'magyar cím, Markdown-jel nélkül (különben a Telegram elutasítja)');
assert.match(sz, /semmit nem vontam össze/);
assert.match(gyanusUzenet([]), /nincs gyanús pár/);
assert.match(gyanusUzenet(Array(MAX_LISTA + 3).fill(p[0])), /még 3 pár/);
const src = readFileSync(new URL('./utmutato-osszevonas.js', import.meta.url), 'utf-8');
const g = src.slice(src.indexOf('async function gyanusLista'), src.indexOf('async function fut('));
assert.ok(!/unlinkSync|HIST/.test(g), 'a lista nem törölhet és nem irányíthat át');
assert.ok(g.indexOf('if (!r?.ok)') > 0 && g.indexOf('if (!r?.ok)') < g.indexOf('naplo.gyanusAt ='), 'sikertelen küldés után nem jelölheti késznek');
console.log('✅ gyanus-parok.test: rendben');
