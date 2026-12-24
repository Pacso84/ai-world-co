// ===================================================================
// RIPORT-PÓTLÁS (2026-12-24) — kiment-e reggel a napi jelentés?
// ===================================================================
// MI TÖRTÉNT: 2026-12-21-én a jelentés csak 18:28-kor jött meg. A hajnali
// futás (03:37 UTC) a riport-ablak ELŐTT ért véget, a 08 UTC-s ütemezett
// futást a GitHub kihagyta, az őrkutya pedig csak 14 óra csend után pótol.
// Egyik gépezet sem hibázott — csak épp senki nem nézte, hogy a RIPORT
// kiment-e. User (12-24): „mehet a reggeli riport-ellenőrzés!”
//
// A Cloudflare Worker óránkénti köre (minden óra 7. perce) az ablak első
// órájától megnézi; ha nem ment ki, egy RÖVID, csak-riport futást indít
// (.github/workflows/riport-potlas.yml) — cikk, poszt és MI-hívás nélkül.
//
// A DÖNTÉS ITT ÉL, nem a Workerben (ahogy a pipeline-watchdog.js-nél):
// ez hálózat nélkül tesztelhető. ⚠️ Élesíteni `npx wrangler deploy` kell.
// ===================================================================

import { shouldSendReport } from './report-window.js';

/** Két indítás közt ennyi óra: a rövid futás percek alatt kész, ennyi idő bőven elég neki. */
export const RIPORT_SZUNET_ORA = 2;
/** Naponta legfeljebb ennyi rövid futás — ha a dedup mentése bukna el, se jöjjön óránként riport. */
export const RIPORT_NAPI_MAX = 2;

/**
 * Kell-e rövid riport-futás?
 *
 * @param {object} p
 * @param {number} p.now
 * @param {string|null} p.lastSent       memory/daily-report-state.json `last_sent`; null = nem derült ki
 * @param {string|null} p.futasAllapot   az utolsó auto-futás `status`-a (GitHub); null = nem derült ki
 * @param {{nap:string, db:number, at:string}|null} [p.bokes]  az eddigi riport-indítások nyoma
 * @returns {{trigger: boolean, reason: string, bokes?: {nap:string, db:number, at:string}}}
 */
export function riportPotlasKell({ now, lastSent, futasAllapot, bokes = null } = {}) {
  const nem = reason => ({ trigger: false, reason });
  if (typeof now !== 'number' || !Number.isFinite(now)) return nem('ISMERETLEN: érvénytelen időpont');

  const d = new Date(now);
  const nap = d.toISOString().slice(0, 10);
  const ablak = shouldSendReport({ hour: d.getUTCHours(), lastSent, today: nap });
  if (!ablak.send) return nem(ablak.reason);

  // A „NEM TUDOM” itt NEM „IGEN”: vakon indítva második riport mehetne ki.
  if (!lastSent) return nem('ISMERETLEN: nem derült ki, mikor ment utoljára riport');
  if (!futasAllapot) return nem('ISMERETLEN: nem derült ki, fut-e most az automata');

  // Futó/sorban álló automata a végén maga küldi a riportot. Közös várósorban vannak, és a GitHub
  // egy sorban csak EGY várakozót tart meg — a mi indításunk kidobhatná a várakozó teljes futást.
  if (futasAllapot !== 'completed') return nem('most fut az automata (' + futasAllapot + ') — az küldi');

  const mai = bokes?.nap === nap ? bokes : null;
  if (mai) {
    if (mai.db >= RIPORT_NAPI_MAX) return nem('ma már ' + mai.db + ' rövid futás indult — nem próbálom tovább');
    if (now - Date.parse(mai.at) < RIPORT_SZUNET_ORA * 3600e3) return nem('a rövid futás már elindult — várok');
  }
  return {
    trigger: true,
    reason: 'a mai riport még nem ment ki (utolsó: ' + lastSent + ')',
    bokes: { nap, db: (mai?.db || 0) + 1, at: d.toISOString() }
  };
}
