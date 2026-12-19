// ===================================================================
// 🧩 PROMPTÉPÍTŐ-REKLÁM → TIKTOK + THREADS (Buffer) — 2026-12-03, user: „de minden hova menjen ki”
// ===================================================================
// A Facebook Reelt a reel-post.js küldi (Make). Ez a modul ugyanazt a videót a Bufferen át:
//   • TikTok: VIDEÓ (a link ott nem kattintható → a címet begépelhetően írjuk ki; a videó záró
//     táblája is mutatja) + „AI-generált” jelölés (a buffer-api teszi rá);
//   • Threads: LINK-POSZT (a Threads-videó KI — core/social-text.js THREADS_VIDEO_BE: a Meta 11-05 óta
//     minden videót elutasít). Ha egyszer visszakapcsol, itt is videó megy.
// A heti MI-híradó küldőjének (core/hirado-kuldes.js) bevált mintája: napi plafon a config szerint,
// csatornánkénti jelölés → ugyanaz a videó (sorszám) egy csatornára SOSEM megy ki kétszer
// (memory/pb-reel.json `buffer`). SOHA nem dob: a Facebook-ág eredményét nem ronthatja el.
// ===================================================================
import { readFileSync, writeFileSync } from 'node:fs';
import { reklamReel } from './vago-reel.js';   // ✂️ 12-16: a sáv felváltva a Promptépítőé és a Videóvágóé
import { kuldUjraprobaval } from './buffer-ujraproba.js';
import { composePost, AI_JELOLES, THREADS_VIDEO_BE } from './social-text.js';
import { kulonPotolhato } from './buffer-potlas.js';
import { join } from 'node:path';

const SITE = 'https://aiworldhq.com';

/** A csatorna szövege. TikTok: begépelhető cím; Threads: kattintható link (composePost, 500 karakteren belül). */
export function pbBufferSzoveg(csatorna, n = 0, opts = {}) {
  const { torzs, ut } = reklamReel(n, opts);
  if (csatorna === 'tiktok') return `${torzs}\n\nTry it free: aiworldhq.com${ut}\n\n${AI_JELOLES}`;
  if (csatorna === 'threads') {
    const p = composePost({ text: torzs, url: SITE + ut, channel: 'threads' });
    return p ? p.body : '';
  }
  return '';
}

/** A memory/pb-reel.json olvasása (hiány/hiba → {}). */
export function pbMemOlvas(ut) {
  try { const m = JSON.parse(readFileSync(ut, 'utf-8')); return m && typeof m === 'object' ? m : {}; } catch { return {}; }
}

/** Összefésülő írás: a többi mezőt (last, n, cel, buffer) megtartja. */
export function pbMemIr(ut, frissit) {
  try { writeFileSync(ut, JSON.stringify({ ...pbMemOlvas(ut), ...frissit }, null, 2), 'utf-8'); } catch { /* a jelölés hibája ne rontsa el a küldést */ }
}

/**
 * TikTok + Threads kiküldés. api = { lekerSzervezet, lekerCsatornak, lekerPosztok, createPost, capFor, allowedNow, countSentToday }
 * (a hívó adja — így a teszt hálózat nélkül fut). Visszaad: { [csatorna]: 'kiment' | 'már kint' | 'plafon' | 'hiba: …' | 'próba' }.
 */
export async function pbBufferKuld({ memUt, video, n = 0, dry = false, token = '', config = {}, api, naplo = console.log, alvas, csak = null }) {
  const ki = {};
  if (!token) { naplo('   ⏭️  Nincs BUFFER_ACCESS_TOKEN — TikTok/Threads kimarad.'); return ki; }
  try {
    const opts = { token };
    const org = await api.lekerSzervezet(opts);
    if (org.error) { naplo('   ❌ Buffer-szervezet: ' + org.error); return ki; }
    const cs = await api.lekerCsatornak(org.id, opts);
    if (cs.error) { naplo('   ❌ Buffer-csatornák: ' + cs.error); return ki; }
    for (const c of cs.csatornak.filter(c => !c.isDisconnected && !c.isLocked)) {
      const kulcs = String(c.service).toLowerCase();
      if (kulcs !== 'tiktok' && kulcs !== 'threads') continue;
      if (csak && !csak.includes(kulcs)) continue;
      const mem = pbMemOlvas(memUt);
      if (mem.buffer && mem.buffer[kulcs] === n) { ki[kulcs] = 'már kint'; naplo(`   💤 ${kulcs}: ez a videó már kiment`); continue; }
      const plafon = api.capFor(config, kulcs);
      if (plafon !== null && plafon !== undefined) {
        const p = await api.lekerPosztok({ organizationId: org.id, channelId: c.id }, opts);
        const maiDb = p.error ? null : api.countSentToday(p.nodes);
        if (api.allowedNow({ sentToday: maiDb, dailyCap: plafon, runLimit: 1 }) <= 0 && !dry) {
          ki[kulcs] = 'plafon'; naplo(`   💤 ${kulcs}: a napi plafon (${plafon}) betelt — kimarad`); continue;
        }
      }
      const text = pbBufferSzoveg(kulcs, n);
      if (!text) { ki[kulcs] = 'hiba: a szöveg nem fér ki'; continue; }
      const vid = (kulcs === 'tiktok' || (kulcs === 'threads' && THREADS_VIDEO_BE)) ? video : '';
      if (dry) { ki[kulcs] = 'próba'; naplo(`   🧪 ${kulcs} (${vid ? 'videó' : 'link-poszt'}) — próba, nem küldtem el:\n` + text.replace(/^/gm, '      │ ')); continue; }
      const r = await kuldUjraprobaval(() => api.createPost({ channelId: c.id, channelKey: kulcs, text, video: vid || undefined }, opts), { naplo, alvas });
      if (r.error) { ki[kulcs] = 'hiba: ' + r.error; naplo(`   ❌ ${kulcs}: ${r.error}`); continue; }
      const m = pbMemOlvas(memUt);
      pbMemIr(memUt, { buffer: { ...(m.buffer || {}), [kulcs]: n },
        // a pótláshoz (pbBufferPotlas): melyik Buffer-poszt ez, és mikor ment
        buffer_id: { ...(m.buffer_id || {}), [kulcs]: r.data?.id || '' }, buffer_at: { ...(m.buffer_at || {}), [kulcs]: new Date().toISOString() } });
      ki[kulcs] = 'kiment'; naplo(`   ✅ ${kulcs}: kiküldve (${vid ? 'videó' : 'link-poszt'})`);
    }
  } catch (e) { naplo('   ❌ Buffer: ' + String(e?.message || e).slice(0, 200)); }
  return ki;
}

/** Ennyi napig pótoljuk az elbukott reklámot (2–3 naponta úgyis jön új). */
export const PB_POTLAS_NAP = 2;

/**
 * 🔁 PÓTLÁS (2026-12-19): ha a reklám a Buffernél BIZTOSAN elbukott, a jelölését levesszük és ugyanazt újraküldjük.
 * A TikTok-videóhoz a fájlnak kint kell lennie (csak a saját napján van) — különben marad a jelölés, és a riport szól.
 * api = mint a pbBufferKuld-nál + lekerAllapot · videoUrl(n) → cím · videoEl(cím) → kint van-e
 */
export async function pbBufferPotlas({ memUt, token = '', config = {}, api, videoUrl, videoEl, now = Date.now(), naplo = console.log, alvas }) {
  const ki = {};
  if (!token) return ki;
  for (const kulcs of ['tiktok', 'threads']) {
    const m = pbMemOlvas(memUt);
    const id = m.buffer_id?.[kulcs], n = m.buffer?.[kulcs];
    if (!id || !Number.isInteger(n) || !(now - Date.parse(m.buffer_at?.[kulcs]) <= PB_POTLAS_NAP * 864e5)) continue;
    const bukas = m.buffer_bukas?.[kulcs]?.n === n ? m.buffer_bukas[kulcs].db : 0;
    if (!kulonPotolhato(await api.lekerAllapot(id, { token }), bukas)) continue;
    const video = videoUrl(n);
    if (kulcs === 'tiktok' && !(await videoEl(video))) { naplo('   ⏳ reklám-pótlás: a videó már nincs kint — a következő reklám viszi tovább'); continue; }
    naplo(`   🔁 reklám-pótlás: a(z) ${kulcs}-poszt elbukott a Buffernél → újraküldöm`);
    pbMemIr(memUt, { buffer: { ...m.buffer, [kulcs]: null }, buffer_id: { ...m.buffer_id, [kulcs]: '' },
      buffer_bukas: { ...(m.buffer_bukas || {}), [kulcs]: { n, db: bukas + 1 } }, buffer_bukott: [...(m.buffer_bukott || []), id].slice(-10) });
    Object.assign(ki, await pbBufferKuld({ memUt, video, n, token, config, api, naplo, alvas, csak: [kulcs] }));
  }
  return ki;
}

/** Az éles futtatás (a core/reel-post.js --send hívja, a napi Reeltől függetlenül). */
export async function pbPotlasFuttat(ROOT) {
  const token = (process.env.BUFFER_ACCESS_TOKEN || '').trim();
  const memUt = join(ROOT, 'memory', 'pb-reel.json');
  if (!token || !pbMemOlvas(memUt).buffer_id) return {};
  const [bapi, ccap, rp] = await Promise.all([import('./buffer-api.js'), import('./channel-cap.js'), import('./reel-post.js')]);
  let config = {}; try { config = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf-8')); } catch { /* */ }
  return pbBufferPotlas({ memUt, token, config, api: { ...bapi, ...ccap }, videoUrl: n => rp.reelVideoUrl(reklamReel(n).slug),
    videoEl: async u => { try { return (await fetch(u, { method: 'HEAD', signal: AbortSignal.timeout(12000) })).status === 200; } catch { return false; } } });
}

export default { pbBufferSzoveg, pbBufferKuld, pbMemOlvas, pbMemIr };
