// 🪦 LEVETT CIKK UTÓD NÉLKÜL → GYŰJTŐOLDAL (2026-12-26, user: „vedd le és irányítsd át”).
// A content/slug-history.json csak CIKKRŐL CIKKRE tud irányítani; ha egy levett cikknek nincs tartalmi utódja, a régi címei
// (mindhárom nyelven, .html-lel is) a nyelv saját gyűjtőoldalára mennek. Adat: content/levett-cimek.json { "régi-slug": "guides" }.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const LEVETT_CELOK = ['guides', 'tools', 'glossary'];
export const levettCimek = ROOT => { try { return JSON.parse(readFileSync(join(ROOT, 'content', 'levett-cimek.json'), 'utf-8')); } catch { return {}; } };

/** A _redirects sorai (záró sortöréssel), vagy ''. Ismeretlen cél kimarad — hibás szabály soha nem mehet ki. */
export function levettSzabalyok(ROOT, nyelvek, cimek = levettCimek(ROOT)) {
  return Object.entries(cimek).filter(([slug, cel]) => /^[a-z0-9-]+$/.test(slug) && LEVETT_CELOK.includes(cel))
    .flatMap(([slug, cel]) => nyelvek.flatMap(l => { const lp = l === 'en' ? '' : `/${l}`; return ['', '.html'].map(v => `${lp}/article/${slug}${v} ${lp}/${cel} 301\n`); })).join('');
}
