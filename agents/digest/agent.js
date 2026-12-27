// ===================================================================
// HETI ÖSSZEFOGLALÓ AGENT — "This Week in AI" cikk vasárnaponként
// ===================================================================
//
// User-ötlet (2026-07-08): a hét 5 legfontosabb saját hírünkből a cég
// magától ír egy összefoglaló cikket — ez a legmegoszthatóbb tartalom,
// és a Google is szereti a rendszeres heti összefoglalókat.
//
// MŰKÖDÉS: vasárnap (UTC) fut, heti dedup-pal. A saját, 7 napon belüli
// híreinkből (útmutatók és korábbi összefoglalók NÉLKÜL) az AI kiválasztja
// az 5 legfontosabbat, és BELSŐ linkekkel megírja a heti körképet.
// A kimenet sima WRITER_ vázlat → a normál Ellenőrző-kapun megy át,
// a fordító + a social posztoló automatikusan viszi tovább.
//
// FUTTATÁS:  node agents/digest/agent.js [--force] [--dry]
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import { digestFuthat, hetKulcs } from '../../core/heti-utemezes.js';   // 🗓️ 2026-11-16 vasárnapi hét-jelző + pótlás
import { hetiIroLista } from '../../core/heti-forras.js';   // 📰 2026-12-27: az író a cikkek teljes szövegéből dolgozik
import { digestLinkJavit } from '../../core/digest-link-javito.js';   // 🔗 2026-12-06: az AI a levágott slugot „kiegészítette” → 404

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const ARTICLES_DIR = join(ROOT, 'content', 'articles');
const DRAFTS_DIR = join(ROOT, 'content', 'drafts');
const STATE_PATH = join(ROOT, 'memory', 'digest-state.json');
const AGENT_NAME = 'digest';

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const DRY = args.includes('--dry');

let SITE_URL = 'https://aiworldhq.com';
try { SITE_URL = (JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf-8')).company.website_url || SITE_URL).replace(/\/$/, ''); } catch { /* marad az alap */ }

function slugify(t) { return (t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 70); }

// ÜTEMEZÉS (2026-11-16, core/heti-utemezes.js): vasárnap fut; egyszeri pótlás a digest-state `potlas_nap` mezőjével.
// A „kész” jelző a legutóbbi VASÁRNAP hete — egy hétfői pótlás így nem nyeli el a következő vasárnapot.
function guard() {
  if (FORCE) return true;
  let s = {}; try { s = JSON.parse(readFileSync(STATE_PATH, 'utf-8')); } catch { /* első futás */ }
  const d = digestFuthat(s);
  if (!d.fut) { console.log(`⏭️  Heti összefoglaló: ${d.ok} — kihagyom.`); return false; }
  if (d.potlas) console.log(`   🩹 Heti összefoglaló PÓTLÁS: ${d.ok}`);
  return true;
}

// A hét saját hírei (7 nap, hír-típus, korábbi összefoglalók nélkül)
function collectWeek() {
  const now = Date.now();
  const items = [];
  if (!existsSync(ARTICLES_DIR)) return items;
  for (const f of readdirSync(ARTICLES_DIR).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
    try {
      const d = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'));
      if (d._meta?.type === 'guide') continue;
      if (d._meta?.source_id === 'aiworld-editorial') continue;     // 2026-11-16: saját szerkesztőségi cikk nem hír (a 11-15-i elrontott heti cikk sem)
      const pub = new Date(d._meta?.published_at || 0).getTime();
      if (now - pub > 7 * 24 * 3600e3) continue;
      const md = d.article_markdown || '';
      if (/weekly-digest/.test(md.slice(0, 600))) continue;         // ne önmagából főzzön
      const title = (md.match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1] || d.original_title || '';
      const subtitle = (md.match(/^subtitle:\s*["']?(.+?)["']?\s*$/m) || [])[1] || '';
      if (!title) continue;
      items.push({
        title, subtitle,
        markdown: md,
        // A RÖGZÍTETT slug a kanonikus cím (09-26): a címből képzett slug ~11%-ban
        // eltér tőle → halott link. A .html nélküli alak a kanonikus.
        url: `${SITE_URL}/article/${d._meta?.slug || slugify(title)}`,
        source: d._meta?.source_name || '',
        publishedAt: d._meta?.published_at || ''
      });
    } catch { /* kihagyjuk */ }
  }
  items.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || ''));
  return items.slice(0, 12);
}

const SYSTEM_PROMPT = `You are the Weekly Digest Writer for AI World HQ (aiworldhq.com), a site that explains AI news for everyday people. (Primary audience: the United States — but written so ANYONE, anywhere can read it; never address readers by nationality and never say "here in <country>".) Plain, warm, jargon-free English. Every technical word explained on first use. Honest: use only facts stated in the article texts you are given — no features, reasons, exceptions, numbers or predictions of your own — and keep each limit or exception the article states. Never state a price, fee or dollar amount for any product or plan (we never publish prices), and never say a price is "not yet known".`;

// HITELESSÉG-JAVÍTÓ (2026-07-26): az AI néha elrontja a SAJÁT domainünket a
// belső linkekben (pl. "aiworldhq..com", "aiworldhq. com") — a slug/útvonal
// HELYES, csak a domain sérül. Ezt a hitelesség-kapu tévesen "kitalált linknek"
// veszi és a KÉSZ heti összefoglalót örökre a rejected-be dobja. Itt a sérült
// domaint visszaállítjuk a helyes SITE_URL-re, és biztosítjuk a read_time_minutes
// mezőt (az AI néha kihagyja) — hogy a valóban jó összefoglaló ne akadjon el.
function repairDigest(md) {
  if (!md) return md;
  let out = md.replace(/https?:\/\/aiworldhq[.\s]+com/gi, SITE_URL);   // domain-typo javítás
  const fm = out.match(/^---\n([\s\S]*?)\n---/);
  if (fm && !/^\s*read_time_minutes:/m.test(fm[1])) {
    out = out.replace(/^(category:.*)$/m, '$1\nread_time_minutes: 4');
  }
  return out;
}

// KÉP-GAZDAGÍTÓ (2026-07-26): a heti összefoglaló önmagában kopár volt (csak
// szöveg + linkek). Minden sztori-szekció ELÉ beszúrjuk a hivatkozott cikk
// borítóképét (kattintható → a cikkre), így magazinszerűbb. Nyelvfüggetlen:
// bármilyen [szöveg](…/article/<slug>.html) linkre illeszkedik, ezért a
// lefordított digestekben is működik (ahol a link-szöveg más nyelvű). Csak ha
// tényleg van kép a slughoz (különben a szekció marad szöveges).
function enrichWithImages(md) {
  if (!md) return md;
  const IMG_SRC = join(ROOT, 'website', 'assets', 'images');
  return md.replace(
    /(^##[^\n]+)\n\n([\s\S]*?)\n\n(\[[^\]]+\]\((https?:\/\/[^)]+\/article\/([^)\s]+?)(?:\.html)?)\))/gm,
    (full, heading, body, link, url, slug) => {
      if (!existsSync(join(IMG_SRC, slug + '.jpg'))) return full;
      const alt = heading.replace(/^##\s+/, '').replace(/["\[\]]/g, '').trim();
      return `${heading}\n\n[![${alt}](/assets/images/${slug}.jpg)](${url})\n\n${body}\n\n${link}`;
    }
  );
}

// 🔗 LINK-JAVÍTÁS (2026-12-06): a cikk-linkeket az ÁTADOTT címekhez igazítja (core/digest-link-javito.js).
function linkJavit(md, items) {
  const r = digestLinkJavit(md, items);
  for (const j of r.javitott) console.log(`   🔗 Belső link javítva: ${j.rossz} → ${j.jo}`);
  for (const x of r.ismeretlen) console.log(`   ⚠️ Nem átadott cikk-link maradt a heti cikkben: /article/${x}`);
  return r.md;
}

function buildPrompt(items, exactTitle, dateStr) {
  const list = hetiIroLista(items);
  return `Below are this week's articles from our own site. Pick the FIVE most important for everyday readers (variety matters: different companies/topics), then write our weekly roundup article.

THIS WEEK'S ARTICLES (full text — the only facts you may use):
${list}

REQUIREMENTS:
- Start with YAML frontmatter EXACTLY like this (keep the exact title):
---
title: "${exactTitle}"
subtitle: "<one friendly sentence: what this week brought in AI, for normal people>"
category: "ai-news"
audience: "both"
read_time_minutes: 4
tags: ["weekly-digest"]
---
- Immediately after the closing "---" of the frontmatter, repeat the title as an H1 markdown heading on its own line: # ${exactTitle}
- Right after the H1, a one-line summary box on its own line: > **In short:** <1-2 plain sentences naming this week's five stories>
- Then a warm 2-3 sentence intro (what kind of week it was).
- Then the 5 picks, each as a NUMBERED "## 1. <short catchy heading>" … "## 5. <short catchy heading>" section with 2-4 sentences: WHAT happened and WHY a normal person should care. Every claim, including the heading, must be stated in that article's text; attribute company claims ("Samsung says"). End each section with a markdown link to OUR article, exactly in this form: [Read the full story](<the link I gave you>).
- Use ONLY the links I provided above — never invent URLs.
- Finish with a "## What this means for you" section (3-4 sentences, practical takeaway for the week).
- 700-1000 words total. Output the markdown only — no commentary.
- Today's date for context: ${dateStr}.`;
}

function selfCheck(text) {
  if (!text) return false;
  const hasFm = text.trimStart().startsWith('---');
  const hasH1 = /^#\s+.+$/m.test(text);              // az Ellenőrző auto-check NO_H1 kapuja!
  const hasImpact = /what this means for you/i.test(text);
  const internalLinks = (text.match(/\]\((https?:\/\/[^)]*\/article\/[^)]+)\)/g) || []).length;
  return hasFm && hasH1 && hasImpact && internalLinks >= 3;
}

async function main() {
  console.log('🗞️  HETI ÖSSZEFOGLALÓ AGENT INDUL');
  console.log('─'.repeat(60));
  if (!guard()) return;

  const items = collectWeek();
  if (items.length < 4) { console.log(`⏭️  Csak ${items.length} friss hír van — összefoglalóhoz kevés (min 4). Kihagyom.`); return; }
  console.log(`   📋 A hét hírei: ${items.length} cikk — az AI 5-öt választ.`);

  const d = new Date();
  const dateStr = d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const exactTitle = `This Week in AI: The 5 Stories That Matter (${dateStr})`;
  const prompt = buildPrompt(items, exactTitle, dateStr);

  let response = await ask(prompt, { agentName: AGENT_NAME, systemPrompt: SYSTEM_PROMPT, maxTokens: 3000 });
  if (response) response.text = linkJavit(repairDigest(response.text), items);   // sérült belső linkek + hiányzó mezők javítása
  if (response && !selfCheck(response.text)) {
    console.log('   ↻ Hiányos szerkezet (frontmatter / záró szekció / belső linkek) — újrapróbálom nyomatékkal...');
    const retry = await ask(prompt + `\n\n⚠️ CRITICAL: You MUST include (1) the YAML frontmatter, (2) an H1 heading line "# ${exactTitle}" right after the frontmatter, (3) at least 5 [Read the full story](...) links from the provided list, and (4) a "## What this means for you" H2 section. Write the complete article again.`,
      { agentName: AGENT_NAME, systemPrompt: SYSTEM_PROMPT, maxTokens: 3000 });
    if (retry) retry.text = linkJavit(repairDigest(retry.text), items);
    if (retry && selfCheck(retry.text)) { retry.costUsd += response.costUsd; response = retry; }
  }
  if (!response || !selfCheck(response.text)) {
    console.log('💥 Nem sikerült jó összefoglalót írni — marad jövő hétre.');
    // Bukás-számláló (2026-07-13): 2 egymást követő bukás a Főnök-asztalra kerül
    try {
      let st = {}; try { st = JSON.parse(readFileSync(STATE_PATH, 'utf-8')); } catch { /* első futás */ }
      st.consecutive_failures = (st.consecutive_failures || 0) + 1;
      writeFileSync(STATE_PATH, JSON.stringify(st, null, 2), 'utf-8');
      const { remember } = await import('../../core/memory-manager.js');
      remember(AGENT_NAME, 'A heti összefoglaló önellenőrzésen bukott — a H1-et és a kötelező szekciókat már az első vázlatban ki kell kényszeríteni.');
    } catch { /* a számláló nem kritikus */ }
    return;
  }

  if (DRY) {
    console.log('\n===== PRÓBA (nem mentem el) =====\n' + response.text.slice(0, 1500) + '\n... (levágva)');
    console.log(`\n💰 Költség: $${response.costUsd.toFixed(4)} | ${response.provider}/${response.model}`);
    return;
  }

  response.text = enrichWithImages(response.text);   // sztori-borítóképek beszúrása (magazinszerűbb, kevésbé kopár)

  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `WRITER_${ts}_aiworld-editorial_This_Week_in_AI.json`;
  const out = {
    _meta: {
      written_at: new Date().toISOString(),
      writer_provider: response.provider,
      writer_model: response.model,
      writer_cost_usd: response.costUsd,
      original_draft: null,
      source_id: 'aiworld-editorial',
      source_name: 'AI World HQ (AI-written weekly roundup)',   // 09-27: az „Editorial" emberi szerkesztőséget sugallt
      source_link: SITE_URL,
      status: 'awaiting-review'
    },
    article_markdown: response.text.trimStart(),   // a selfCheck trimStart-tal nézi; a fordító nem (09-27: "\n\n---")
    original_title: exactTitle
  };
  writeFileSync(join(DRAFTS_DIR, filename), JSON.stringify(out, null, 2), 'utf-8');
  try { writeFileSync(STATE_PATH, JSON.stringify({ last_week: hetKulcs(), created_at: new Date().toISOString(), consecutive_failures: 0 }, null, 2), 'utf-8'); } catch { /* nem kritikus */ }
  console.log(`✅ Heti összefoglaló vázlat kész → ${filename} (az Ellenőrző kapuja következik) | $${response.costUsd.toFixed(4)}`);
}

main().then(() => process.exit(0)).catch(e => { console.error('💥 DIGEST HIBA:', e); process.exit(1); });
