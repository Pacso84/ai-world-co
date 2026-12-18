// ===================================================================
// ⏳ BUFFER-KÜLDÉS ÚJRAPRÓBÁVAL — egy helyen, minden küldőnek (2026-12-18)
// ===================================================================
// A Buffer a SAJÁT szervereiről tölti le a videót/képet. Közvetlenül a deploy után nálunk már 200 jön,
// náluk még nem: „Video could not be read from its URL” (10-13 videó, 10-29 kép). A védelem csak a
// buffer-poster.js-ben élt, a külön úton küldő reklám-Reel és heti híradó nem kapta meg → 12-17-én az első
// Videóvágó-Reel nem ment ki TikTokra (23 mp-cel a deploy után ment a kérés).
// Az őr (core/buffer-ujraproba.test.js) minden Buffer-küldést ide kényszerít.
//
// CSAK erre a hibára próbál újra: ilyenkor a Buffer a posztot létre sem hozta. Időtúllépésnél vagy más
// bizonytalan hibánál az újraküldés DUPLA posztot adhatna.
// ===================================================================
export const MEDIA_NEM_OLVASHATO = /could not be read from its URL/i;
export const UJRAPROBA_DB = 2;
export const UJRAPROBA_VARAS_MS = 60000;

/**
 * @param {() => Promise<{data?: object, error?: string}>} kuld egy createPost-hívás
 * @returns a legutolsó próba eredménye (a hibát nem nyeli el)
 */
export async function kuldUjraprobaval(kuld, { alvas = ms => new Promise(r => setTimeout(r, ms)), naplo = console.log } = {}) {
  let r = await kuld();
  for (let ujra = 1; ujra <= UJRAPROBA_DB && r?.error && MEDIA_NEM_OLVASHATO.test(r.error); ujra++) {
    naplo(`   ⏳ a Buffer még nem éri el a videót/képet — ${ujra}. újrapróba ${UJRAPROBA_VARAS_MS / 1000} mp múlva`);
    await alvas(UJRAPROBA_VARAS_MS);
    r = await kuld();
  }
  return r;
}
