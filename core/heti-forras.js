// 📰 A HETI ÖSSZEFOGLALÓ VALÓDI FORRÁSA (2026-12-20)
//
// MIÉRT VAN: a heti cikk („This Week in AI: …”, agents/digest) a SAJÁT cikkeinkből készül, a source_link-je ezért
// csak a főoldalunk. A hitelesség-bíró így forrásszöveg nélkül, a régebbi saját tudásához mért: 12-20-án a
// „GPT-Live-1.2” nevet, a Google Vids 186 új hangját és a Snowflake 3 védelmét is kitaláltnak mondta, az átdolgozó
// pedig (szintén forrás nélkül) rossz névre cserélte → 2. blokk → nem lett heti cikk, híradó és hírlevél (11-15 is).
//
// MIT CSINÁL: a vázlatban belinkelt saját cikkek TELJES szövegét adja forrásnak — ezek már átmentek a hitelesség-
// kapun a hivatalos forrásukkal. Ugyanezt kapja a bíró (core/truth-gate.js), a minőségi bíráló
// (core/biralo-forrasinfo.js), a név-kifogás szűrője (agents/ellenorzo) és az átdolgozó (agents/iro).
import { readFileSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { hetiCikkE } from './heti-atdolgozas.js';

const ARTICLES_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'articles');
const CIKK_MAX = 8000;   // cikkenként; a hír 400–700 szó (~5000 karakter), ez csak a kiugrót fogja meg

function alapCikkek() {
  const ki = [];
  for (const f of readdirSync(ARTICLES_DIR)) {
    if (!f.startsWith('ARTICLE_') || !f.endsWith('.json')) continue;
    try { ki.push(JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'))); } catch { /* sérült fájl — kihagyjuk */ }
  }
  return ki;
}

/** A vázlatban belinkelt saját cikkek slugjai, előfordulási sorrendben. */
function linkeltSlugok(md) {
  return [...new Set([...String(md || '').matchAll(/\/article\/([^)\s"'#?]+?)(?:\.html)?(?=[)\s"'#?]|$)/g)].map(m => m[1]))];
}

const tisztaTorzs = md => String(md || '')
  .replace(/^---\n[\s\S]*?\n---\n?/, '')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
  .trim();

/**
 * A heti cikk forrása a belinkelt saját cikkekből; nem heti cikknél vagy ha egyik sincs meg: null. SOHA nem dob.
 * @returns {null|{db:number, originalTitle:string, sourceUrl:string, sourceText:string}}
 */
export function hetiForras(writerData, { hetiCikkek = alapCikkek } = {}) {
  try {
    if (!hetiCikkE(writerData)) return null;
    const slugok = linkeltSlugok(writerData.article_markdown);
    if (!slugok.length) return null;
    const tar = new Map();
    for (const d of hetiCikkek()) if (slugok.includes(d?._meta?.slug)) tar.set(d._meta.slug, d);
    const talalt = slugok.map(s => tar.get(s)).filter(Boolean);
    if (!talalt.length) return null;
    return {
      db: talalt.length,
      originalTitle: talalt.map(d => String(d.original_title || '').trim()).filter(Boolean).join(' | '),
      sourceUrl: String(writerData._meta?.source_link || 'https://aiworldhq.com').trim(),
      sourceText: talalt.map((d, i) =>
        `--- Article ${i + 1} (link: /article/${d._meta.slug}; official announcement: ${String(d._meta.source_link || '').trim()}) ---\n${tisztaTorzs(d.article_markdown).slice(0, CIKK_MAX)}`
      ).join('\n\n')
    };
  } catch { return null; }
}

/**
 * 2026-12-27: az ÍRÓ (agents/digest) is a cikkek teljes szövegét kapja. Előtte csak címet + alcímet látott, és a többit
 * kitalálta (a D-ID-avatár „leolvassa az arckifejezésed”, a Together AI „azonnal mindent töröl”, a Samsung „leírta, milyen
 * adatot gyűjt a tévé” — egyik sincs a cikkeinkben).
 */
export function hetiIroLista(items) {
  return (items || []).map((it, i) =>
    `--- Article ${i + 1}: "${it.title}" — ${it.subtitle} (source: ${it.source}) [link: ${it.url}] ---\n${tisztaTorzs(it.markdown).slice(0, CIKK_MAX)}`
  ).join('\n\n');
}
