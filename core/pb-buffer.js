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
export async function pbBufferKuld({ memUt, video, n = 0, dry = false, token = '', config = {}, api, naplo = console.log, alvas }) {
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
      pbMemIr(memUt, { buffer: { ...(pbMemOlvas(memUt).buffer || {}), [kulcs]: n } });
      ki[kulcs] = 'kiment'; naplo(`   ✅ ${kulcs}: kiküldve (${vid ? 'videó' : 'link-poszt'})`);
    }
  } catch (e) { naplo('   ❌ Buffer: ' + String(e?.message || e).slice(0, 200)); }
  return ki;
}

export default { pbBufferSzoveg, pbBufferKuld, pbMemOlvas, pbMemIr };
