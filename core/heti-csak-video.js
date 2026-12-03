// ===================================================================
// 📺 A HETI ÖSSZEFOGLALÓ CSAK VIDEÓKÉNT (2026-12-03, user: „a heti összefoglaló kimegy posztba és
//    videóban de jó lenne csak videóban mert ez duplikáció! kivéve ahova nem lehet reel videót feltenni!”)
// ===================================================================
// A vasárnapi heti cikk (this-week-in-ai-…) eddig KÉTSZER ment ki ugyanoda: vasárnap délután sima
// posztként (FB-kép, TikTok-fotó, Threads-link — 11-29: 16:58–16:59), hétfő reggel pedig a heti
// MI-híradó VIDEÓJAKÉNT (core/hirado-kuldes.js: FB Reel + TikTok + Threads — 11-30 05:22).
//
// MOSTANTÓL: ahová a híradó-videó kimegy (Facebook, TikTok), oda a heti cikk sima posztja NEM megy.
// Ahová videó NEM mehet, ott MARAD a poszt:
//   • Threads: a videó KI (THREADS_VIDEO_BE=false, a Meta minden videót elutasít) → a link-poszt marad,
//     és a híradó sem próbál oda videót küldeni; ha a Threads-videó visszajön, megfordul.
//   • minden más csatorna (pl. X), ahová a híradó nem küld: marad.
// A poszt-fájl jelölése 'skipped-heti-video' (mint a 'skipped-reel'), így nem marad a sorban.
// KI: HETI_CSAK_VIDEO_BE = false → minden a régi.
// ===================================================================
import { THREADS_VIDEO_BE } from './social-text.js';

export const HETI_CSAK_VIDEO_BE = true;

/** A heti összefoglaló slugja (ugyanaz, mint core/heti-atdolgozas.js HETI_SLUG — a teszt őrzi). */
export const HETI_SLUG_RX = /^this-week-in-ai-/;

/** Mely csatornákra küld VIDEÓT a heti híradó? (core/hirado-kuldes.js) */
export function hiradoVideoCsatornak({ threadsVideo = THREADS_VIDEO_BE } = {}) {
  return threadsVideo ? ['facebook', 'tiktok', 'threads'] : ['facebook', 'tiktok'];
}

/**
 * Ki kell-e HAGYNI a heti cikk sima posztját ezen a csatornán? (mert oda a híradó-videó megy)
 * @param {string} slug  a cikk slugja
 * @param {string} csatorna  'facebook' | 'tiktok' | 'threads' | 'x' …
 */
export function hetiCsakVideo(slug, csatorna, { be = HETI_CSAK_VIDEO_BE, threadsVideo = THREADS_VIDEO_BE } = {}) {
  if (!be || !HETI_SLUG_RX.test(String(slug || ''))) return false;
  return hiradoVideoCsatornak({ threadsVideo }).includes(String(csatorna || '').toLowerCase());
}

export default { HETI_CSAK_VIDEO_BE, HETI_SLUG_RX, hiradoVideoCsatornak, hetiCsakVideo };
