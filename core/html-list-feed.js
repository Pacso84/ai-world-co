// ===================================================================
// LISTAOLDAL-FORRÁS (`type: 'html-list'`) — 2026-09-26
// ===================================================================
//
// MIÉRT: a MiniMax és a Kimi angol blogja se RSS-t, se hír-sitemapet nem
// ad, de a hivatalos listaoldalukon (minimax.io/blog, kimi.com/blog) a
// bejegyzések linkjei ott vannak a HTML-ben. User: „olyanokat keressen,
// amiket be tudunk kötni" — ÉS: „kell, hogy a forrás hiteles legyen".
//
// HITELESSÉG (a user feltétele):
//   • CSAK a listaoldallal AZONOS domainre mutató link jöhet szóba — más
//     oldalra (hírportál, közösségi média, másik cég) mutatót eldobunk.
//   • A cím/leírás/dátum a cég SAJÁT oldaláról jön (extractPageMeta).
//   • Utána a megszokott út: kulcsszó → AI-relevancia → író → hitelesség-kapu.
//
// DÁTUM: ha az oldalon van valódi dátum, az dönt (a régi kiesik). Ha nincs
// (a Kiminél nincs), akkor az számít újnak, ami ELŐSZÖR jelenik meg a
// listán — ezért az ELSŐ futáskor a dátum nélküli bejegyzéseket csak
// „látottnak" jelöljük (`elsoFutas`), különben a teljes archívum bezúdulna.
//
// Hálózat: CSAK a `fetchFn`-en át. Soha nem dob.
// ===================================================================
import { extractPageMeta, titleFromUrl } from './sitemap-feed.js';
import { nemLatinArany } from './sitemap-discovery.js';

const DAY = 24 * 60 * 60 * 1000;
const host = u => { try { return new URL(u).hostname.replace(/^www\./i, '').toLowerCase(); } catch { return ''; } };

// 🌐 NYELVI ELŐTAG (2026-12-09): a Kimi 12-07 körül a blogcikkeit kimi.com/blog/<cím> helyett kimi.com/en/blog/<cím>
// alatt listázza (a régi cím 302-vel oda visz) → a minta 0 linket talált. Az előtagot (csak valódi nyelvkód: en, zh-cn…)
// a mintaillesztésnél és a „látott”-összevetésnél figyelmen kívül hagyjuk; a hír linkje a VALÓDI (új) cím marad.
const NYELVKOD = /^(en|zh|ja|ko|de|fr|es|pt|it|ru|ar|hi|id|vi|th|tr|nl|pl|sv|uk|he|ms)(-[a-z]{2,4})?$/i;

/** Az URL az első útvonal-szakasz nyelvkódja nélkül (pl. /en/blog/x → /blog/x), záró / nélkül. */
export function nyelvElotagNelkul(url) {
  try {
    const u = new URL(url);
    const reszek = u.pathname.split('/').filter(Boolean);
    if (reszek.length > 1 && NYELVKOD.test(reszek[0])) reszek.shift();
    return `${u.protocol}//${u.host}/${reszek.join('/')}`.replace(/\/+$/, '');
  } catch { return String(url || '').replace(/\/+$/, ''); }
}

/**
 * A hírgyűjtőnek: azok a linkek, amelyek MÁSIK nyelvi alakban (pl. /blog/x ↔ /en/blog/x) már látottak.
 * Ezeket látottnak kell jelölni, különben a dátum nélküli régi bejegyzések (Kimi) új hírként zúdulnának be.
 */
export function latottNyelviValtozat(items, seenLinks) {
  const latott = new Set([...(seenLinks || [])].map(nyelvElotagNelkul));
  if (!latott.size) return [];
  return (items || []).map(i => i && i.link).filter(l => l && !seenLinks.has(l) && latott.has(nyelvElotagNelkul(l)));
}

/** A listaoldal HTML-jéből az AZONOS domainű, mintára illő linkek (sorrendtartó, egyedi). */
export function listaLinkek(html, listUrl, pathInclude) {
  const rx = pathInclude ? new RegExp(pathInclude, 'i') : null;
  const sajat = host(listUrl);
  const lista = nyelvElotagNelkul(String(listUrl || '').replace(/[?#].*$/, ''));
  const ki = [];
  const volt = new Set();
  for (const m of String(html || '').matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    let abs;
    try { abs = new URL(m[1], listUrl).href.replace(/[?#].*$/, ''); } catch { continue; }
    if (host(abs) !== sajat) continue;                    // CSAK a cég saját domainje
    const elotagNelkul = nyelvElotagNelkul(abs);
    if (elotagNelkul === lista) continue;                  // maga a listaoldal (bármely nyelvi alakja) nem hír
    if (rx && !rx.test(abs) && !rx.test(elotagNelkul)) continue;
    const kulcs = abs.replace(/\/+$/, '');
    if (volt.has(kulcs)) continue;
    volt.add(kulcs);
    ki.push(abs);
  }
  return ki;
}

async function szoveg(url, fetchFn) {
  const r = await fetchFn(url, {
    signal: AbortSignal.timeout(20000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; AIWorldBot/1.0; +https://aiworldhq.com)' }
  });
  if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status));
  return r.text();
}

/**
 * A hírgyűjtő belépője: RSS-szerű elemek a listaoldalról.
 * @returns {Promise<{ok:boolean, items:Array<{title,link,contentSnippet,pubDate}>, stale:number, error?:string}>}
 */
export async function fetchHtmlListFeed(source, { fetchFn = fetch, limit = 10 } = {}) {
  try {
    const html = await szoveg(source.url, fetchFn);
    const linkek = listaLinkek(html, source.url, source.path_include);
    if (!linkek.length) {
      // 🩺 2026-12-09: a hibaüzenet mutasson mintát a lap saját linkjeiből — a riportból/naplóból így kiderül,
      // mire változott a cikkek címe (a Kiminél 2 napig csak annyi látszott: „nincs illeszkedő link”).
      const minta = listaLinkek(html, source.url, null).map(u => { try { return new URL(u).pathname; } catch { return u; } });
      const kulcs = (() => { try { return new URL(source.url).pathname.split('/').filter(Boolean).pop() || ''; } catch { return ''; } })();
      const elol = kulcs ? [...minta.filter(p => p.includes(kulcs)), ...minta.filter(p => !p.includes(kulcs))] : minta;
      const pelda = elol.slice(0, 3).join(', ');
      return { ok: false, items: [], stale: 0, error: 'a listaoldalon nincs illeszkedő link' + (pelda ? ` (saját linkek pl.: ${pelda})` : ' (a lapon nincs saját link)') };
    }
    const cutoff = Date.now() - (source.max_age_days ?? 30) * DAY;
    const items = [];
    let stale = 0;
    for (let i = 0; i < linkek.length && i < limit * 2 && items.length < limit; i += 4) {
      const metas = await Promise.all(linkek.slice(i, i + 4).map(async (link) => {
        try { return { link, meta: extractPageMeta(await szoveg(link, fetchFn)) }; }
        catch { return { link, meta: null }; }
      }));
      for (const { link, meta } of metas) {
        if (items.length >= limit || !meta) continue;
        const d = meta.date || null;
        if (d && Date.parse(d) < cutoff) { stale++; continue; }
        items.push({ title: meta.title || titleFromUrl(link), link, contentSnippet: meta.snippet || '', pubDate: d });
      }
    }
    return { ok: true, items, stale };
  } catch (e) {
    return { ok: false, items: [], stale: 0, error: String((e && e.message) || e).slice(0, 120) };
  }
}

/**
 * Első futás: a DÁTUM NÉLKÜLI bejegyzések csak alapállapotnak számítanak
 * (látottnak jelöljük, nem lesz belőlük cikk). Utána minden új link hír.
 * @returns {{ uj: Array, alap: Array }}
 */
export function elsoFutas(items, seenLinks) {
  const lista = items || [];
  if (seenLinks && seenLinks.size > 0) return { uj: lista, alap: [] };
  return { uj: lista.filter(i => i.pubDate), alap: lista.filter(i => !i.pubDate) };
}

/**
 * A forrás-kutatónak: van-e a domainnek beköthető listaoldala (/blog, /news)?
 * Csak DÁTUMOS bejegyzésekkel ad javaslatot — a frissességet mérni kell.
 */
export async function discoverHtmlListFeed(domain, { fetchFn = fetch, maxAgeDays = 365, limit = 8 } = {}) {
  try {
    const base = String(domain || '').replace(/\/+$/, '');
    if (!/^https:\/\//.test(base)) return null;
    const h = host(base).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    for (const ut of ['/blog', '/news', '/newsroom', '/updates']) {
      const path_include = `${h}/${ut.slice(1)}/[^/?#]+/?$`;
      const r = await fetchHtmlListFeed({ url: base + ut, path_include, max_age_days: maxAgeDays }, { fetchFn, limit });
      if (!r.ok) continue;
      const datumos = r.items.filter(i => i.pubDate);
      if (datumos.length < 3) continue;
      if (nemLatinArany(datumos) >= 0.5) continue;        // angolul írunk (09-26: kimi.com/news csak kínai)
      return {
        type: 'html-list',
        url: base + ut,
        path_include,
        feed: { title: host(base), link: base, items: datumos.map(i => ({ title: i.title, contentSnippet: i.contentSnippet, isoDate: i.pubDate, link: i.link })) }
      };
    }
    return null;
  } catch {
    return null;
  }
}
