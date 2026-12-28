// core/hirado-kuldes.js — az MI-híradó kiküldésének szövegei és jelölései. Hálózat nélkül.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'fs';
import { fbFelirat, bufferSzoveg, hatravan, automataMehet, hiradoPotlas, BUFFER_MEZO, HIRADO_DIR } from './hirado-kuldes.js';
import { BIO_LINE, AI_JELOLES, THREADS_VIDEO_BE } from './social-text.js';
import { TOROLT } from './torolt-cimek-adat.js';
import { hiradoVideoCsatornak } from './heti-csak-video.js';

let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 hirado-kuldes');

const H = { datum: '2026-10-11', video_slug: 'today-in-ai-2026-10-11', cikk_slug: 'google-vids-new-point-in-time-editing-explained',
  szoveg: 'Today in AI, October 11: Google Vids now shows only what\'s on screen at each moment, so editing videos with captions and logos feels calmer. Our AI news host has the story.' };

t('Facebook: első sor a mobil vágása elé fér, utána a CIKK linkje és az MI-jelölés', () => {
  const f = fbFelirat(H);
  const elso = f.split('\n')[0];
  assert.ok(elso.length <= 125, 'az első sor hosszabb 125-nél: ' + elso.length);
  assert.match(f, /👉 https:\/\/aiworldhq\.com\/article\/google-vids-new-point-in-time-editing-explained/);
  assert.ok(f.endsWith(AI_JELOLES), '🔴 MI-jelölés nélkül menne ki (EU AI Act)');
});

t('TikTok: begépelhető domain (nincs kattintható link), Threads: a cikk linkje', () => {
  const tt = bufferSzoveg(H, 'tiktok');
  assert.ok(tt.includes(BIO_LINE), 'a TikTok-szövegből hiányzik a begépelhető domain');
  assert.ok(!tt.includes('https://'), 'a TikTokra nyers URL menne (nem kattintható)');
  assert.ok(tt.includes(AI_JELOLES));
  assert.match(bufferSzoveg(H, 'threads'), /https:\/\/aiworldhq\.com\/article\/google-vids/);
});

t('jelölés: ami kiment, az nincs a hátralévők között; csak tiktok/threads a Bufferen', () => {
  const mind = { csatornak: ['facebook', 'tiktok', 'threads'] };   // ha a Threads-videó visszajön
  assert.deepEqual(hatravan(H, mind), ['posted_fb', 'posted_tiktok', 'posted_threads']);
  assert.deepEqual(hatravan({ ...H, posted_fb: 'x', posted_tiktok: 'y' }, mind), ['posted_threads']);
  // alapból a csatornák a Threads-videó kapcsolótól függnek (core/heti-csak-video.js)
  assert.deepEqual(hatravan(H), hiradoVideoCsatornak().map(c => ({ facebook: 'posted_fb', tiktok: 'posted_tiktok', threads: 'posted_threads' })[c]));
  if (!THREADS_VIDEO_BE) assert.deepEqual(hatravan({ ...H, posted_fb: 'x', posted_tiktok: 'y' }), [], 'Threads-videó KI → nincs hátralévő');
  assert.deepEqual(Object.keys(BUFFER_MEZO).sort(), ['threads', 'tiktok']);
});

t('📁 minden content/hirado/*.json teljes: dátum, videó, VALÓDI cikk, szöveg', () => {
  const cikkSlugok = new Set(readdirSync(new URL('../content/articles/', import.meta.url))
    .filter(f => f.endsWith('.json'))
    .map(f => { try { return JSON.parse(readFileSync(new URL('../content/articles/' + f, import.meta.url), 'utf-8'))._meta?.slug; } catch { return null; } }));
  for (const f of readdirSync(HIRADO_DIR).filter(x => x.endsWith('.json'))) {
    const h = JSON.parse(readFileSync(new URL('../content/hirado/' + f, import.meta.url), 'utf-8'));
    assert.equal(f, h.datum + '.json', f + ': a fájlnév nem a dátum');
    assert.match(h.video_slug, /^[a-z0-9-]+$/, f + ': hibás video_slug');
    assert.ok(cikkSlugok.has(h.cikk_slug) || Object.hasOwn(TOROLT, h.cikk_slug),   // törölt cikk régi címe átirányít (12-28)
       f + ': 🔴 a cikk nem létezik — halott link menne ki: ' + h.cikk_slug);
    assert.ok(String(h.szoveg || '').length > 20, f + ': nincs szöveg');
  }
});

t('🤖 AUTOMATA (user 10-19: „mehet ki automatikusan!"): csak friss HETI híradó, amíg van hátra csatorna', () => {
  const ma = Date.parse('2026-10-20T03:00:00Z');
  const uj = { datum: '2026-10-18', video_slug: 'this-week-in-ai-2026-10-18', cikk_slug: 'x' };
  assert.equal(automataMehet(uj, ma).mehet, true);
  assert.equal(automataMehet({ ...uj, posted_fb: 'a', posted_tiktok: 'b', posted_threads: 'c' }, ma).mehet, false, 'kiment híradót újraküldene');
  assert.equal(automataMehet({ ...uj, datum: '2026-10-11', video_slug: 'this-week-in-ai-2026-10-11' }, ma).mehet, false, 'régi híradót küldene');
  assert.equal(automataMehet({ datum: '2026-10-19', video_slug: 'today-in-ai-2026-10-19', cikk_slug: 'x' }, ma).mehet, false, 'nem heti híradót küldene automatán');
  assert.equal(automataMehet(null, ma).mehet, false);
  const yml = readFileSync('.github/workflows/auto.yml', 'utf-8');
  const i = yml.indexOf('node core/hirado-kuldes.js --auto');
  assert.ok(i > 0, 'az auto.yml nem futtatja');
  assert.ok(i > yml.indexOf('wrangler pages deploy'), 'a deploy ELŐTT küldene — a videó még nem élne');
  const lepes = yml.slice(yml.lastIndexOf('- name:', i), i);
  assert.ok(lepes.includes('MAKE_REEL_WEBHOOK_URL') && lepes.includes('BUFFER_ACCESS_TOKEN'), 'hiányzó kulcs');
});

// 🔁 PÓTLÁS (2026-12-19): a Buffernél biztosan elbukott híradó-videó újra küldhető lesz (a t() szinkron → előre futtatjuk)
{
  const ma = Date.parse('2026-12-14T03:00:00Z');
  const alap = { datum: '2026-12-13', video_slug: 'this-week-in-ai-2026-12-13', cikk_slug: 'x', posted_fb: 'a', posted_tiktok: '2026-12-13T14:00:00Z', buffer_id_tiktok: 'b1' };
  const elbukott = { status: 'error', error: { rawError: 'Failed to post tiktok video: The request parameter type is incorrect.' } };
  const eset = async (node, felul = {}) => { const h = { ...alap, ...felul }; return { vissza: await hiradoPotlas(h, async () => node, ma), h }; };
  const a = await eset(elbukott), kint = await eset({ status: 'sent', error: null }), ido = await eset({ status: 'error', error: { rawError: 'timeout of 30000ms exceeded' } });
  const regi = await eset(elbukott, { datum: '2026-12-01' }), feladva = await eset(elbukott, { buffer_bukas_tiktok: 5 }), nincsId = await eset(elbukott, { buffer_id_tiktok: '' }), semmi = await eset(null);
  t('🔁 pótlás: a biztosan elbukott híradó-videó újra küldhető; a kint lévő, bizonytalan, régi, feladott nem', () => {
    assert.deepEqual(a.vissza, ['tiktok']);
    assert.equal(a.h.posted_tiktok, ''); assert.equal(a.h.buffer_bukas_tiktok, 1); assert.deepEqual(a.h.buffer_bukott, ['b1']);
    assert.equal(a.h.posted_fb, 'a', 'a Facebook-jelölés nem sérülhet');
    assert.equal(automataMehet(a.h, ma).mehet, true, 'a visszavett híradót a rendes automata nem küldené újra');
    for (const x of [kint, ido, regi, feladva, nincsId, semmi]) { assert.deepEqual(x.vissza, []); assert.equal(x.h.posted_tiktok, alap.posted_tiktok); }
    const src = readFileSync('core/hirado-kuldes.js', 'utf-8');
    assert.ok(src.indexOf('await hiradoPotlas(h,') > 0 && src.indexOf('await hiradoPotlas(h,') < src.indexOf('const d = automataMehet(h)'), 'a pótlás az automata döntése után futna');
    assert.ok(src.includes('h[ID(kulcs)] = r.data.id'), 'azonosító nélkül nincs mit ellenőrizni');
  });
}

if (hiba) { console.log(`\n❌ hirado-kuldes.test: ${hiba} hiba`); process.exit(1); }
console.log('\n✅ hirado-kuldes.test: mind rendben');
