// ===================================================================
// 🔁 BUFFER-PÓTLÁS — ami a Buffernél elbukott, magától újra kimegy (2026-12-19)
// ===================================================================
// MI TÖRTÉNT: a Buffer átvette a 4 hajnali képes TikTok-posztot (createPost sikeres → „elküldve” jelölés), majd a
// TikTok visszadobta őket („The request parameter type is incorrect” — a Buffer és a TikTok közti hiba). A jelölés
// miatt soha többé nem mentek volna ki. Ugyanígy veszett el 11-25-én 5 Threads-poszt (lejárt hozzáférés).
// User: „írd meg és élesítsd az automatikus pótlást! De ez a hiba ne legyen többet!”, majd „csináld meg a pótlást
// a videókra és a Threadsre is”.
//
// HOGYAN: minden futás a sorok összeállítása ELŐTT megkérdezi a Buffert; ha egy friss cikk posztja `error`,
// levesszük a jelölést → a rendes sor (a saját napi/futásonkénti plafonjával) újra viszi.
// • DUPLA POSZT NINCS: csak akkor pótolunk, ha a cikk MINDEN ismert Buffer-posztja BIZTOSAN elbukott, és a
//   legutóbbi küldés azonosítója ott van a listában (különben nem tudjuk, mi lett vele).
// • BIZONYTALAN BUKÁS (időtúllépés, hálózat, ismeretlen állapot — 10-19-én egy TikTok-videónál „timeout of 30000ms
//   exceeded”): a poszt ettől még megjelenhetett → magától NEM küldjük újra, a riport ⚠️-vel szól.
// • ÜZEMZAVARNÁL (a fajta legutóbbi lezárt posztja elbukott) futásonként EGY próbaposzt megy; a többi csak akkor,
//   ha az tényleg megjelent — különben minden futás újabb hibás posztokat gyártana.
// • BUKAS_MAX bukás után egy cikket feladunk (a kép/szöveg hibás lehet), és a riport ⚠️-vel szól.
// • VIDEÓ: a videófájl csak a saját napján van kint (a shorts/ mappa gitignore-olt) → a visszavett videót a Reel-
//   gyártás (core/reel-post.js prepareVideoPotlas) újra elkészíti, a következő futás küldi. Addig fotóként sem megy.
//
// A poszter nem importálható (valódi posztot küldene) → minden döntés itt van, teszttel.
// ===================================================================
import { jelolMezo } from './social-mark.js';

export const BUKAS_MAX = 5;
const van = (n, tipus) => Array.isArray(n?.assets) && n.assets.some(a => a?.__typename === tipus);

/** mezo = az „elküldve” jelölés · masik = ha ez is jelölt, a cikk más formában már kint van */
export const FAJTAK = {
  foto: { nev: 'TikTok-kép', mezo: 'posted_tiktok_photo', id: 'tiktok_foto_buffer_id', bukas: 'tiktok_foto_bukas', masik: 'posted_tiktok', sajat: n => van(n, 'ImageAsset') },
  video: { nev: 'TikTok-videó', mezo: 'posted_tiktok', id: 'tiktok_video_buffer_id', bukas: 'tiktok_video_bukas', masik: 'posted_tiktok_photo', sajat: n => van(n, 'VideoAsset') },
  threads: { nev: 'Threads-poszt', mezo: 'posted_threads', id: 'threads_buffer_id', bukas: 'threads_bukas', masik: '', sajat: n => !van(n, 'VideoAsset') }
};
export const CSATORNA_FAJTAI = { tiktok: ['video', 'foto'], threads: ['threads'] };
/** Melyik fajta jelölőmezője ez? ('posted_x', 'posted_threads_video' → undefined: arra nincs pótlás) */
export const fajtaMezobol = mezo => Object.keys(FAJTAK).find(f => FAJTAK[f].mezo === mezo);

const EGYEZES_HOSSZ = 60, EGYEZES_MIN = 30;
const sima = s => String(s || '').replace(/\s+/g, ' ').trim();
const bukasok = (x, f) => Number(x?.post?.[FAJTAK[f].bukas]) || 0;
// 'skipped-stale' / 'skipped-heti-video' NEM küldés → csak az időbélyeg számít elküldöttnek
const elkuldve = (x, f) => /^\d{4}-\d{2}-\d{2}T/.test(String(x?.post?.[FAJTAK[f].mezo] || ''));
const masikKint = (x, f) => !!(FAJTAK[f].masik && x?.post?.[FAJTAK[f].masik]);

const BIZONYTALAN = /time[sd]?[ -]?out|ECONN|ENOTFOUND|EPIPE|socket|network|abort|unknown|unexpected|went wrong|try again|internal|\b50\d\b/i;

/** BIZTOS bukás? Csak akkor, ha a hálózat megmondta az okát, és az nem időtúllépés-féle (ott a poszt megjelenhetett). */
export function biztosBukas(node) {
  if (node?.status !== 'error') return false;
  const ok = sima(node.error?.rawError || node.error?.message);
  return !!ok && !BIZONYTALAN.test(ok);
}

/** A poszt állapota a próbaposzthoz: 'error' csak BIZTOS bukásnál, különben 'bizonytalan'; minden más változatlan. */
export const allapotKod = node => (node?.status === 'error' && !biztosBukas(node) ? 'bizonytalan' : node?.status || null);

/** A cikk posztjai a Buffer listájában: a tárolt azonosító VAGY a szöveg eleje szerint. */
function sajatPosztok(x, nodes, f) {
  const id = x.post[FAJTAK[f].id];
  const eleje = sima(x.post.facebook).slice(0, EGYEZES_HOSSZ);
  return nodes.filter(n => FAJTAK[f].sajat(n) && ((id && n.id === id) || (eleje.length >= EGYEZES_MIN && sima(n.text).startsWith(eleje))));
}

/** Elküldöttnek jelölt, friss cikkek, amelyeknek MINDEN posztja (ebből a fajtából) biztosan elbukott a Buffernél. */
export function potlando(items, nodes, f) {
  if (!Array.isArray(items) || !Array.isArray(nodes)) return [];
  return items.filter(x => {
    if (!x?.isFresh || !elkuldve(x, f) || masikKint(x, f)) return false;
    const p = sajatPosztok(x, nodes, f);
    const id = x.post[FAJTAK[f].id];
    if (id && !p.some(n => n.id === id)) return false;   // a legutóbbi küldés sorsa ismeretlen → inkább kimarad, mint dupla
    return p.length > 0 && p.every(biztosBukas);
  });
}

/** Friss, elküldöttnek jelölt cikkek, amelyek elbuktak, de az ok nem biztos → kézzel kell megnézni (48 óráig jelezzük). */
export function bizonytalanok(items, nodes, f, now = Date.now(), ora = 48) {
  const hatar = now - ora * 3600000;
  return items.filter(x => {
    if (!x?.isFresh || !elkuldve(x, f)) return false;
    const p = sajatPosztok(x, nodes, f);
    return p.length > 0 && p.every(n => n.status === 'error') && p.some(n => !biztosBukas(n) && Date.parse(n.createdAt) >= hatar);
  });
}

/** Igaz, ha a fajta LEGUTOLSÓ lezárt (sent/error) posztja elbukott. */
export function uzemzavar(nodes, f) {
  if (!Array.isArray(nodes)) return false;
  const lezart = nodes.filter(n => FAJTAK[f].sajat(n) && (n.status === 'sent' || n.status === 'error'))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return lezart[0]?.status === 'error';
}

/** A sor a pótlás szerint: a legkevesebbszer elbukott elöl (egyébként a sorrend marad), a feladott kimarad. */
export function potlasSorrend(sor, f) {
  return sor.filter(x => bukasok(x, f) < BUKAS_MAX).sort((a, b) => bukasok(a, f) - bukasok(b, f));
}

const kintNincs = (x, f) => x?.isFresh && !x.post?.[FAJTAK[f].mezo] && !masikKint(x, f);
/** Friss cikkek, amelyeknek a jelölését visszavettük, és újraküldésre várnak. */
export const varakozo = (items, f) => items.filter(x => kintNincs(x, f) && bukasok(x, f) > 0 && bukasok(x, f) < BUKAS_MAX);
/** Friss cikkek, amelyeket BUKAS_MAX bukás után már nem próbálunk. */
export const feladott = (items, f) => items.filter(x => kintNincs(x, f) && bukasok(x, f) >= BUKAS_MAX);

/** Kell-e ehhez a cikkhez újra videót gyártani? (a közösségi bejegyzésből; a fájl csak a saját napján van kint) */
export function videoUjraKell(post, publishedAt, now = Date.now(), nap = 7) {
  const kor = now - Date.parse(publishedAt || '');
  return Number.isFinite(kor) && kor <= nap * 864e5 && varakozo([{ isFresh: true, post }], 'video').length > 0;
}

/** Az utolsó `ora` óra elbukott posztjai közül hány tartozik ismert cikkhez (ezeket a pótlás viszi vagy külön jelzi). */
export function kezeltHibak(items, nodes, f, now = Date.now(), ora = 48) {
  // ⚠️ Ugyanaz a 10 legutóbbi poszt, amit a kozzetetelHibak lát (core/buffer-guard.js) — többől számolva egy
  // régebbi hiba levonása elrejtene egy friss, nem kezelt hibát.
  const legutobbi = nodes.slice(0, 10);
  const hatar = now - ora * 3600000;
  const idk = new Set();
  for (const x of items) {
    if (!x?.isFresh || bukasok(x, f) >= BUKAS_MAX) continue;
    for (const n of sajatPosztok(x, legutobbi, f)) if (n.status === 'error' && Date.parse(n.createdAt) >= hatar) idk.add(n.id);
  }
  return idk.size;
}

/** Leveszi az „elküldve” jelölést, és számolja a bukást. A lemezre ír és a memóriabeli elemet is frissíti. */
export function visszavesz(x, f) {
  const F = FAJTAK[f], db = bukasok(x, f) + 1;
  jelolMezo(x.path, F.mezo, '', { fallback: x.post });
  jelolMezo(x.path, F.id, '', { fallback: x.post });
  x.post = jelolMezo(x.path, F.bukas, db, { fallback: x.post });
}

/**
 * Üzemzavar miatt most sorra sem került tétel: a várakozók közé kerül. Enélkül a MAI videó másnap már nem „mai”,
 * így videóként soha nem menne ki (a fájl is eltűnik), a Threads-link pedig a frissebbek mögött öregedne ki.
 */
export function sorbaAllit(x, f) {
  if (bukasok(x, f) === 0) x.post = jelolMezo(x.path, FAJTAK[f].bukas, 1, { fallback: x.post });
}

/**
 * Megvárja, hogy a próbaposzt lezáruljon (a Buffer mérve ~1 p 45 mp alatt teszi közzé).
 * @returns {Promise<'sent'|'error'|'bizonytalan'|'sending'>} 'sending' = nem derült ki időben (a következő futás dönt)
 */
export async function varjKimenetre(allapot, { probak = 16, varasMs = 15000, alvas = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  for (let i = 0; i < probak; i++) {
    await alvas(varasMs);
    const s = await Promise.resolve().then(allapot).catch(() => null);
    if (s === 'sent' || s === 'error' || s === 'bizonytalan') return s;
  }
  return 'sending';
}

// ── CIKK NÉLKÜLI POSZTOK: a heti híradó (core/hirado-kuldes.js) és a reklám-Reel (core/pb-buffer.js) ──
// Ezeknek saját jelölőfájljuk van; a döntés ugyanaz: csak biztos bukásnál, legfeljebb BUKAS_MAX-szor.

/** Újra kell-e küldeni? A kezelt posztok azonosítóit a hívó a `buffer_bukott` listába írja (a riport ezeket levonja). */
export const kulonPotolhato = (node, eddigiBukas) => biztosBukas(node) && (Number(eddigiBukas) || 0) < BUKAS_MAX;

/** A `buffer_bukott` azonosítók közül hány van a 10 legutóbbi poszt friss hibái között. */
export function kulonKezelt(idk, nodes, now = Date.now(), ora = 48) {
  const s = new Set(Array.isArray(idk) ? idk : []);
  return nodes.slice(0, 10).filter(n => n.status === 'error' && s.has(n.id) && Date.parse(n.createdAt) >= now - ora * 3600000).length;
}

/** A futás végi állapot az őrfájlnak (memory/buffer-guard.json → riport). */
export function potlasAllapot(items, nodes, f, { ujrakuldve = 0, now = Date.now() } = {}) {
  return {
    var: varakozo(items, f).length + potlando(items, nodes, f).length, uzemzavar: uzemzavar(nodes, f), ujrakuldve,
    feladva: feladott(items, f).length, kezelt: kezeltHibak(items, nodes, f, now),
    bizonytalan: bizonytalanok(items, nodes, f, now).map(x => sima(x.post.facebook).slice(0, 50))
  };
}

/** Hány elbukott posztot visz a pótlás ezen a csatornán? (ennyit a „nézd meg és küldd újra” sor nem számol) */
export function kezeltDb(potlas, csatorna) {
  if (!potlas) return 0;
  return (CSATORNA_FAJTAI[csatorna] || []).reduce((s, f) => s + (Number(potlas[f]?.kezelt) || 0), Number(potlas.kulon?.[csatorna]) || 0);
}

/** A napi riport sora(i); gond és esemény nélkül ''. */
export function potlasSor(guard) {
  const ki = [];
  for (const [f, { nev }] of Object.entries(FAJTAK)) {
    const p = guard?.potlas?.[f];
    if (!p) continue;
    if (p.ujrakuldve > 0) ki.push(`🔁 Pótlás: ${p.ujrakuldve} korábban elbukott ${nev} újraküldve.`);
    if (p.var > 0) {
      ki.push(`⏳ Pótlás: ${p.var} ${nev} vár — `
        + (p.uzemzavar ? 'a hálózat most nem fogadja a Buffertől; minden futás magától újrapróbálja.' : 'a következő futások viszik ki.'));
    }
    if (p.feladva > 0) ki.push(`⚠️ PÓTLÁS: ${p.feladva} ${nev} ${BUKAS_MAX} próba után sem ment ki — ezeket már nem próbáljuk.`);
    if (p.bizonytalan?.length) {
      ki.push(`⚠️ PÓTLÁS: ${p.bizonytalan.length} ${nev} bizonytalan (a Buffer nem kapott biztos választ, lehet, hogy mégis kint van) — `
        + `nézd meg a profilon, mert magától nem megy újra: „${p.bizonytalan[0]}…”`);
    }
  }
  return ki.join('\n');
}
