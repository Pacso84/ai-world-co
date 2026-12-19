// ===================================================================
// 🔁 TIKTOK-FOTÓ PÓTLÁS — ami a Buffernél elbukott, magától újra kimegy (2026-12-19)
// ===================================================================
// MI TÖRTÉNT: a Buffer átvette a 4 hajnali képes posztot (createPost sikeres → `posted_tiktok_photo`
// jelölés), majd a TikTok visszadobta őket („The request parameter type is incorrect” — a Buffer és a TikTok
// közti hiba, status.buffer.com). A jelölés miatt soha többé nem mentek volna ki. User: „írd meg és élesítsd
// az automatikus pótlást! De ez a hiba ne legyen többet!”
//
// HOGYAN: minden futás a fotó-sor ELŐTT megkérdezi a Buffert; ha egy friss cikk fotója `error`, levesszük a
// jelölést → a rendes sor (core/tiktok-foto.js: 7 nap, napi/futásonkénti plafon) újra viszi.
// • DUPLA POSZT NINCS: csak akkor pótolunk, ha a cikk MINDEN ismert Buffer-posztja `error`, és a legutóbbi
//   küldés azonosítója ott van a listában (különben nem tudjuk, mi lett vele).
// • ÜZEMZAVARNÁL (a legutóbbi lezárt fotó elbukott) futásonként EGY próbaposzt megy; a többi csak akkor,
//   ha az tényleg megjelent — különben minden futás 4 újabb hibás posztot gyártana.
// • BUKAS_MAX bukás után egy cikket feladunk (a kép/szöveg hibás lehet), és a riport ⚠️-vel szól.
//
// A poszter nem importálható (valódi posztot küldene) → minden döntés itt van, teszttel.
// ===================================================================
import { jelolMezo } from './social-mark.js';

export const BUKAS_MAX = 5;
export const FOTO_MEZO = 'posted_tiktok_photo';
export const ID_MEZO = 'tiktok_foto_buffer_id';
export const BUKAS_MEZO = 'tiktok_foto_bukas';

const EGYEZES_HOSSZ = 60, EGYEZES_MIN = 30;
const sima = s => String(s || '').replace(/\s+/g, ' ').trim();
const fotoE = n => Array.isArray(n?.assets) && n.assets.some(a => a?.__typename === 'ImageAsset');
const bukasok = x => Number(x?.post?.[BUKAS_MEZO]) || 0;

/** A cikk fotó-posztjai a Buffer listájában: a tárolt azonosító VAGY a szöveg eleje szerint. */
function sajatPosztok(x, nodes) {
  const id = x.post[ID_MEZO];
  const eleje = sima(x.post.facebook).slice(0, EGYEZES_HOSSZ);
  return nodes.filter(n => fotoE(n) && ((id && n.id === id) || (eleje.length >= EGYEZES_MIN && sima(n.text).startsWith(eleje))));
}

/** Elküldöttnek jelölt, friss cikkek, amelyeknek minden fotó-posztja elbukott a Buffernél. */
export function potlandoFotok(items, nodes) {
  if (!Array.isArray(items) || !Array.isArray(nodes)) return [];
  return items.filter(x => {
    if (!x?.isFresh || !x.post?.[FOTO_MEZO] || x.post.posted_tiktok) return false;
    const p = sajatPosztok(x, nodes);
    const id = x.post[ID_MEZO];
    if (id && !p.some(n => n.id === id)) return false;   // a legutóbbi küldés sorsa ismeretlen → inkább kimarad, mint dupla
    return p.length > 0 && p.every(n => n.status === 'error');
  });
}

/** Igaz, ha a LEGUTOLSÓ lezárt (sent/error) fotó-poszt elbukott. */
export function fotoUzemzavar(nodes) {
  if (!Array.isArray(nodes)) return false;
  const lezart = nodes.filter(n => fotoE(n) && (n.status === 'sent' || n.status === 'error'))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return lezart[0]?.status === 'error';
}

/** A fotó-sor a pótlás szerint: a legkevesebbszer elbukott elöl (egyébként a sorrend marad), a feladott kimarad. */
export function potlasSorrend(sor) {
  return sor.filter(x => bukasok(x) < BUKAS_MAX).sort((a, b) => bukasok(a) - bukasok(b));
}

/** Friss cikkek, amelyeket BUKAS_MAX bukás után már nem próbálunk. */
export function feladottFotok(items) {
  return items.filter(x => x?.isFresh && !x.post?.[FOTO_MEZO] && !x.post?.posted_tiktok && bukasok(x) >= BUKAS_MAX);
}

/** Az utolsó `ora` óra elbukott fotói közül hány tartozik ismert cikkhez (ezeket a pótlás viszi). */
export function kezeltHibak(items, nodes, now = Date.now(), ora = 48) {
  // ⚠️ Ugyanaz a 10 legutóbbi poszt, amit a kozzetetelHibak lát (core/buffer-guard.js) — többől számolva egy
  // régebbi fotó-hiba levonása elrejtene egy friss videó-hibát.
  const legutobbi = nodes.slice(0, 10);
  const hatar = now - ora * 3600000;
  const idk = new Set();
  for (const x of items) {
    if (!x?.isFresh || bukasok(x) >= BUKAS_MAX) continue;
    for (const n of sajatPosztok(x, legutobbi)) if (n.status === 'error' && Date.parse(n.createdAt) >= hatar) idk.add(n.id);
  }
  return idk.size;
}

/** Leveszi az „elküldve” jelölést, és számolja a bukást. A lemezre ír és a memóriabeli elemet is frissíti. */
export function visszavesz(x) {
  const db = bukasok(x) + 1;
  jelolMezo(x.path, FOTO_MEZO, '', { fallback: x.post });
  jelolMezo(x.path, ID_MEZO, '', { fallback: x.post });
  x.post = jelolMezo(x.path, BUKAS_MEZO, db, { fallback: x.post });
}

/**
 * Megvárja, hogy a próbaposzt lezáruljon (a Buffer mérve ~1 p 45 mp alatt teszi közzé).
 * @returns {Promise<'sent'|'error'|'sending'>} 'sending' = nem derült ki időben (a következő futás dönt)
 */
export async function varjKimenetre(allapot, { probak = 16, varasMs = 15000, alvas = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  for (let i = 0; i < probak; i++) {
    await alvas(varasMs);
    const s = await Promise.resolve().then(allapot).catch(() => null);
    if (s === 'sent' || s === 'error') return s;
  }
  return 'sending';
}

/** A futás végi állapot az őrfájlnak (memory/buffer-guard.json → riport). */
export function potlasAllapot(items, nodes, { ujrakuldve = 0, now = Date.now() } = {}) {
  const visszavett = items.filter(x => x?.isFresh && !x.post?.[FOTO_MEZO] && !x.post?.posted_tiktok && bukasok(x) > 0 && bukasok(x) < BUKAS_MAX);
  return {
    var: visszavett.length + potlandoFotok(items, nodes).length, uzemzavar: fotoUzemzavar(nodes),
    ujrakuldve, feladva: feladottFotok(items).length, kezelt: kezeltHibak(items, nodes, now)
  };
}

/** A napi riport sora(i); gond és esemény nélkül ''. */
export function potlasSor(guard) {
  const p = guard?.potlas;
  if (!p) return '';
  const ki = [];
  if (p.ujrakuldve > 0) ki.push(`🎵 TikTok-pótlás: ${p.ujrakuldve} korábban elbukott képes poszt újraküldve.`);
  if (p.var > 0) {
    ki.push(`⏳ TikTok-pótlás: ${p.var} képes poszt vár — `
      + (p.uzemzavar ? 'a TikTok most nem fogadja a képeket a Buffertől; minden futás magától újrapróbálja.' : 'a következő futások viszik ki.'));
  }
  if (p.feladva > 0) ki.push(`⚠️ TIKTOK-PÓTLÁS: ${p.feladva} képes poszt ${BUKAS_MAX} próba után sem ment ki — ezeket már nem próbáljuk.`);
  return ki.join('\n');
}
