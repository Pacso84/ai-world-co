// ===================================================================
// ÉLŐ-ŐRSZEM (live-guard) — kintről befelé nézés, 2026-07-31
// ===================================================================
//
// MIÉRT: a user kérdése — "de ezt hogy nem vettük észre?" — után született.
// A Google-megfelelőségi audit egy óra alatt HÁROM hibát talált (www-duplikáció,
// dupla H1, localhost-link), és mindhárom AZÉRT maradt rejtve hetekig, mert
// minden őrszemünk a SAJÁT GYÁRTOTT FÁJLJAINKAT nézi. A www például nem fájl,
// hanem kiszolgálói beállítás — azt csak úgy lehet észrevenni, ha valaki
// KINTRŐL, a Google szemével kéri le az oldalt. Ezt eddig SENKI nem tette.
//
// EZ AZ ŐRSZEM PONT EZT CSINÁLJA, minden futásban, a deploy UTÁN:
// valódi HTTP-kérésekkel ellenőrzi az ÉLŐ oldalt. Nem a szándékot méri
// (mit generáltunk), hanem a VALÓSÁGOT (mit lát egy látogató és a Google).
//
// A tanulság mögötte: az őrszem a múlt hibái ellen véd, az audit a jövőé —
// ez a fájl az egyszeri audit ISMÉTLŐDŐVÉ tétele.
//
// FUTTATÁS: node core/live-guard.js
// Kilépési kód mindig 0 — a lelet a napi Telegram-riportba megy (🌐).
// ===================================================================

import { writeFileSync, mkdirSync, readFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { TOROLT } from './torolt-cimek-adat.js';
import { RETIRED_LANGS } from './retired-langs.js';
import { osszesModellCim } from './modell-cimek.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const STATE = join(ROOT, 'memory', 'live-guard.json');
const SITE = 'https://aiworldhq.com';

const problems = [];
const add = (code, msg) => problems.push({ code, msg });
const bust = () => `?v=${Math.floor(Math.random() * 1e9)}`;   // a Cloudflare él-gyorsítótár kétszer megvezetett már

async function probe(url, { redirect = 'manual' } = {}) {
  try {
    const r = await fetch(url, { redirect, signal: AbortSignal.timeout(20000) });
    return { status: r.status, location: r.headers.get('location') || '', body: null, r };
  } catch (e) {
    return { status: 0, location: '', error: String(e.message).slice(0, 60) };
  }
}

async function main() {
  console.log('🌐 ÉLŐ-ŐRSZEM (kintről befelé)');
  console.log('─'.repeat(60));

  // ── 1. HOST-DUPLIKÁCIÓK: www és http egyetlen címre tereljen ──────
  // (A www 8 hétig 200-zal szolgált ki mindent — ma javítottuk.)
  const www = await probe(`https://www.aiworldhq.com/${bust()}`);
  if (www.status === 200) add('WWW_DUPLICATE', 'a www.aiworldhq.com 200-zal KISZOLGÁL átirányítás helyett — minden oldal két címen él');
  else if (www.status !== 301 && www.status !== 308) add('WWW_ODD', `www: HTTP ${www.status}${www.error ? ' (' + www.error + ')' : ''}`);

  const http = await probe(`http://aiworldhq.com/${bust()}`);
  if (http.status !== 301 && http.status !== 308) add('HTTP_NO_REDIRECT', `a http:// nem irányít át (HTTP ${http.status})`);

  // A pages.dev "ál-domain" is tereljen (2026-07-31 óta a middleware dolga —
  // a régi _redirects-szabályról kintről mérve derült ki, hogy SOSEM működött)
  const pd = await probe(`https://aiworldco.pages.dev/${bust()}`);
  if (pd.status === 200) add('PAGESDEV_DUPLICATE', 'a pages.dev 200-zal KISZOLGÁL átirányítás helyett — duplikált tartalom');

  // ── 2. A 404 LEGYEN VALÓDI 404 (a soft-404 indexelési méreg) ──────
  const nf = await probe(`${SITE}/article/nincs-ilyen-oldal-elo-orszem-${Date.now()}`);
  if (nf.status !== 404) add('SOFT_404', `nem létező oldal HTTP ${nf.status}-at ad 404 helyett`);

  // 2026-12-31: a törölt cikk címe 410-et ad, átirányítás nélkül.
  const torolt = Object.keys(TOROLT)[0];
  const gone = await probe(`${SITE}/hu/article/${torolt}${bust()}`);
  if (gone.status && gone.status !== 410) add('GONE_NOT_410', `törölt cikk HTTP ${gone.status}-at ad 410 helyett`);

  // ── 3. KIVEZETETT NYELVEK: a /de/ és /fr/ tényleg átirányít-e ─────
  for (const l of RETIRED_LANGS) {
    const p = await probe(`${SITE}/${l}/${bust()}`);
    if (p.status !== 301 && p.status !== 308) add('RETIRED_LANG_ALIVE', `/${l}/ nem irányít át (HTTP ${p.status}) — a kivezetett nyelv él`);
  }

  // ── 4. EGY VALÓDI CIKK, ÚGY, AHOGY A GOOGLE LÁTJA ─────────────────
  // A legfrissebb publikált cikket kérjük le, és a KAPOTT HTML-t nézzük:
  // canonical kiterjesztés nélkül + PONTOSAN 1 H1 + Discover-jelzés.
  // (A dupla H1 nyolc hétig volt kint — a build-oldali őr mellett az élő
  // oldalt is nézzük, mert a kettő között ott a deploy meg a gyorsítótár.)
  // FRISS vs. BEÁLLT (2026-08-01): a legfrissebb cikk ÉPP MOST került ki, és
  // a Cloudflare-nek percek kellenek, hogy a világ minden él-szerverére
  // szétossza. Az őrszem emiatt 404-et mért egy TÖKÉLETESEN élő cikkre, és a
  // napi riport hibát jelentett a usernek — pár perccel később ugyanaz a cím
  // már 200 volt. Ezért KÉT cikket nézünk, más-más céllal:
  //   • BEÁLLT (>60 perce kint): ezen mérjük a HTML-t (canonical/H1/Discover),
  //     mert itt a 404 sosem lehet terjedési késés → a lelet mindig valódi.
  //   • FRISS: csak azt kérdezzük, kint van-e — türelemmel, újrapróbálva.
  // Tanulság: ha egy mérés ismert késleltetésű rendszert néz, a késleltetést
  // a MÉRÉSBE kell beépíteni, különben az őrszem farkast kiált.
  let slug = null, freshSlug = null;
  try {
    const A = join(ROOT, 'content', 'articles');
    const cutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    let newestStable = '', newestAny = '';
    for (const f of readdirSync(A).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
      const d = JSON.parse(readFileSync(join(A, f), 'utf-8'));
      const at = d._meta?.published_at;
      if (!at || !d._meta?.slug) continue;
      if (at > newestAny) { newestAny = at; freshSlug = d._meta.slug; }
      if (at < cutoff && at > newestStable) { newestStable = at; slug = d._meta.slug; }
    }
    if (!slug) slug = freshSlug;   // vadonatúj honlapnál nincs még beállt cikk
  } catch { /* lentebb kezelve */ }

  // A FRISS cikk létezés-próbája.
  //
  // ⚠️ 2026-08-12: a korábbi 3×15 mp (45 mp) HAMIS riasztást adott — a cikk
  // kint volt, csak később. A Cloudflare Pages terjedése MÉRVE 1-2 perc:
  // 2026-08-10-én a feed-javítás után az éles válasz ÖT próbálkozáson át
  // ingadozott (10 → 0 → 10 → 0 → 0), mire stabil lett. Több él-szerver
  // frissül eltérő ütemben, tehát a "még nincs kint" pillanatkép megtévesztő.
  //
  // A hamis riasztás itt drága: a lelet a napi riportba megy, a user pedig
  // kimondott szabálya szerint valós adatot vár ott (2026-08-06).
  const FRESH_TRIES = 6, FRESH_WAIT_MS = 20000;   // max ~100 mp várakozás
  if (freshSlug && freshSlug !== slug) {
    let ok = false;
    for (let i = 0; i < FRESH_TRIES && !ok; i++) {
      if (i) await new Promise(r => setTimeout(r, FRESH_WAIT_MS));
      const p = await probe(`${SITE}/article/${freshSlug}${bust()}`, { redirect: 'follow' });
      ok = p.status === 200;
    }
    const varakozas = Math.round((FRESH_TRIES - 1) * FRESH_WAIT_MS / 1000);
    if (!ok) add('FRESH_ARTICLE_DOWN', `a ma kiadott cikk ${varakozas} mp után sincs kint (${freshSlug.slice(0, 40)})`);
  }

  if (slug) {
    try {
      const r = await fetch(`${SITE}/article/${slug}${bust()}`, { signal: AbortSignal.timeout(20000) });
      if (r.status !== 200) add('ARTICLE_DOWN', `a legfrissebb cikk HTTP ${r.status} (${slug.slice(0, 40)})`);
      else {
        const html = await r.text();
        const canonical = (html.match(/rel="canonical" href="([^"]+)"/) || [])[1] || '';
        if (!canonical) add('NO_CANONICAL_LIVE', 'nincs canonical az élő cikkoldalon');
        else if (canonical.endsWith('.html')) add('CANONICAL_HTML_LIVE', '.html-es canonical az élő oldalon');
        const h1 = (html.match(/<h1[\s>]/g) || []).length;
        if (h1 !== 1) add('H1_COUNT_LIVE', `${h1} H1 az élő cikkoldalon (kell: pontosan 1)`);
        if (!/max-image-preview:\s*large/i.test(html)) add('NO_DISCOVER_LIVE', 'hiányzik a max-image-preview:large az élő oldalról');
        if (/href="http:\/\/(localhost|127\.0\.0\.1)/.test(html)) add('LOCAL_URL_LIVE', 'localhost-link az élő oldalon');
      }
    } catch (e) { add('ARTICLE_UNREACHABLE', `a cikk-próba elhalt: ${String(e.message).slice(0, 50)}`); }
  }

  // ── 5. SITEMAP ÉLŐBEN: elérhető, észszerű méretű, tiszta ──────────
  try {
    const r = await fetch(`${SITE}/sitemap.xml${bust()}`, { signal: AbortSignal.timeout(20000) });
    if (r.status !== 200) add('SITEMAP_DOWN', `sitemap.xml HTTP ${r.status}`);
    else {
      const xml = await r.text();
      const n = (xml.match(/<loc>/g) || []).length;
      if (n < 500) add('SITEMAP_SHRUNK', `csak ${n} URL a sitemapban — gyanúsan kevés`);
      if (/\.html<\/loc>/.test(xml)) add('SITEMAP_HTML_LIVE', '.html-es URL az élő sitemapban');
    }
  } catch (e) { add('SITEMAP_UNREACHABLE', `sitemap-próba elhalt: ${String(e.message).slice(0, 50)}`); }

  // ── 6. A SZERKESZTŐ KÜLSŐ MODELLJEI megvannak-e még (2026-12-30: a kitöltőé 404 lett, a user vette észre) ──
  // Csak a biztos „nincs” számít (404/410/401/403), kétszer kérdezve: egy hálózati zökkenő nem lelet.
  for (const url of osszesModellCim()) {
    const kerdez = async () => (await probe(url, { redirect: 'follow' })).status, nincs = s => [401, 403, 404, 410].includes(s);
    if (nincs(await kerdez())) { await new Promise(r => setTimeout(r, 5000)); if (nincs(await kerdez())) add('MODELL_ELTUNT', `a szerkesztő egyik modellje nem tölthető le: ${url}`); }
  }

  // ── EREDMÉNY ──────────────────────────────────────────────────────
  if (!problems.length) console.log('   ✅ Kintről nézve minden rendben (www/http 301, 404 valódi, cikk ép, sitemap tiszta).');
  else for (const p of problems) console.log(`   ⚠️  [${p.code}] ${p.msg}`);

  try {
    mkdirSync(join(ROOT, 'memory'), { recursive: true });
    writeFileSync(STATE, JSON.stringify({ at: new Date().toISOString(), problems }, null, 2), 'utf-8');
  } catch { /* a lelet a naplóban akkor is ott van */ }
}

main().then(() => process.exit(0)).catch(e => {
  console.error('💥 ÉLŐ-ŐRSZEM HIBA (nem kritikus):', String(e.message).slice(0, 200));
  process.exit(0);
});
