// core/heti-csak-video.test.js — 📺 a heti összefoglaló csak videóként oda, ahová a híradó-videó megy (2026-12-03).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hetiCsakVideo, hiradoVideoCsatornak, HETI_SLUG_RX, HETI_CSAK_VIDEO_BE } from './heti-csak-video.js';
import { HETI_SLUG } from './heti-atdolgozas.js';
import { THREADS_VIDEO_BE } from './social-text.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const olvas = p => readFileSync(join(ROOT, ...p.split('/')), 'utf-8').replace(/\r\n/g, '\n');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 heti-csak-video');

const HETI = 'this-week-in-ai-november-29-2026';

t('a heti slug-minta ugyanaz, mint a heti-atdolgozas.js-é', () => assert.equal(HETI_SLUG_RX.source, HETI_SLUG.source));
t('BE van kapcsolva (user-kérés 12-03)', () => assert.equal(HETI_CSAK_VIDEO_BE, true));

t('Threads-videó KI: FB + TikTok kimarad, Threads-link MARAD, X marad', () => {
  const o = { threadsVideo: false };
  assert.equal(hetiCsakVideo(HETI, 'facebook', o), true);
  assert.equal(hetiCsakVideo(HETI, 'tiktok', o), true);
  assert.equal(hetiCsakVideo(HETI, 'TikTok', o), true);
  assert.equal(hetiCsakVideo(HETI, 'threads', o), false);
  assert.equal(hetiCsakVideo(HETI, 'x', o), false);
  assert.deepEqual(hiradoVideoCsatornak(o), ['facebook', 'tiktok']);
});

t('Threads-videó BE: a Threads-poszt is kimarad, mert oda is a videó megy', () => {
  assert.equal(hetiCsakVideo(HETI, 'threads', { threadsVideo: true }), true);
  assert.deepEqual(hiradoVideoCsatornak({ threadsVideo: true }), ['facebook', 'tiktok', 'threads']);
});

t('az alapértelmezés a valódi THREADS_VIDEO_BE kapcsolót követi', () => {
  assert.equal(hetiCsakVideo(HETI, 'threads'), THREADS_VIDEO_BE);
});

t('nem heti cikk és kikapcsolt állapot: minden a régi', () => {
  for (const c of ['facebook', 'tiktok', 'threads']) {
    assert.equal(hetiCsakVideo('openai-launches-something', c), false);
    assert.equal(hetiCsakVideo('', c), false);
    assert.equal(hetiCsakVideo(null, c), false);
    assert.equal(hetiCsakVideo(HETI, c, { be: false }), false);
  }
  assert.equal(hetiCsakVideo('news-this-week-in-ai-x', 'facebook'), false, 'csak előtagként illeszt');
});

t('🔌 bekötés: FB-poszter, Buffer-poszter (sor + TikTok-fotó) és a híradó-küldő is használja', () => {
  const fb = olvas('agents/social/poster.js');
  assert.ok(fb.includes("hetiCsakVideo(realSlug(post), 'facebook')"), 'az FB-poszter nem szűr');
  assert.ok(fb.includes("post.posted_fb = 'skipped-heti-video'"), 'az FB-poszter nem jelöl');
  const bp = olvas('agents/social/buffer-poster.js');
  assert.ok(bp.includes("hetiCsakVideo(realSlug(post), field.replace(/^posted_/, ''))"), 'a Buffer-sor nem szűr');
  assert.ok(bp.includes("jelolMezo(path, field, 'skipped-heti-video'"), 'a Buffer-sor nem jelöl');
  assert.ok(bp.includes("hetiCsakVideo(realSlug(post), csatorna)) continue;") && bp.includes("csatorna = 'tiktok'"), 'a TikTok-fotó / pótlás nyersanyag nem szűr');
  const hk = olvas('core/hirado-kuldes.js');
  assert.ok(hk.includes('csatornak = hiradoVideoCsatornak()'), 'a híradó hátralévő-listája nem a kapcsolót követi');
  assert.ok(hk.includes('if (!hiradoVideoCsatornak().includes(kulcs))'), 'a híradó Threadsre is küldene videót');
});

if (hiba) { console.log(`\n❌ heti-csak-video.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ heti-csak-video.test: mind rendben');
