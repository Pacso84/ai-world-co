// core/video-potlas.test.js — 🔁 melyik elbukott TikTok-videót kell újra legyártani? (2026-12-19, core/reel-post.js)
// Ideiglenes mappában, valódi fájl-alakkal; hálózat és videógyártás nélkül.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { potlandoVideoCikkek } from './reel-post.js';

const MOST = Date.parse('2026-12-19T13:46:00Z');
const R = mkdtempSync(join(tmpdir(), 'vpotlas-'));
try {
  mkdirSync(join(R, 'content', 'articles'), { recursive: true }); mkdirSync(join(R, 'content', 'social'), { recursive: true });
  const cikk = (slug, published_at, post) => {
    writeFileSync(join(R, 'content', 'articles', `ARTICLE_${slug}.json`), JSON.stringify({ original_title: slug, article_markdown: '## x', _meta: { slug, published_at, reel_at: published_at } }));
    if (post) writeFileSync(join(R, 'content', 'social', slug + '.json'), JSON.stringify({ slug, facebook: 'x', posted_tiktok: '', ...post }));
  };
  cikk('tegnapi-elbukott', '2026-12-18T04:00:00Z', { tiktok_video_bukas: 1 });
  cikk('kint-van', '2026-12-18T04:00:00Z', { tiktok_video_bukas: 1, posted_tiktok: '2026-12-19T04:00:00Z' });
  cikk('sosem-bukott', '2026-12-18T04:00:00Z', {});
  cikk('regi', '2026-12-09T04:00:00Z', { tiktok_video_bukas: 1 });
  cikk('nincs-poszt', '2026-12-18T04:00:00Z', null);
  assert.deepEqual((await potlandoVideoCikkek(R, join, MOST)).map(c => c.slug), ['tegnapi-elbukott']);
  console.log('✅ video-potlas.test: csak a friss, elbukott, még ki nem ment videó készül újra');
} finally { rmSync(R, { recursive: true, force: true }); }
