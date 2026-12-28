// ===================================================================
// SOCIAL AGENT (Facebook + Pinterest poszt-gyártó)
// ===================================================================
//
// FELADAT:
//   Minden PUBLIKÁLT cikkhez/útmutatóhoz posztot ír:
//     • Facebook: 1-2 mondatos, barátságos, link + max 2 hashtag
//   A szöveget a Pinterest-poszter is ebből veszi.
//   Eredmény: content/social/<slug>.json — ezt használják a poszterek.
//   A cikk _meta-ját social:true-ra állítja, hogy ne dolgozzon kétszer.
//
// ── INSTAGRAM KIVEZETVE (2026-07-29, user: "instagramot vegyük ki") ──
//   407 Instagram-szöveg készült el, és EGYETLENEGY sem ment ki soha —
//   nem volt, ami kiküldje. Ráadásul az Instagram gyenge forgalomforrás
//   egy honlapnak: a posztban NEM lehet kattintható link (a saját
//   szövegeink is "Link in bio"-val végződtek). Márkajelenlétnek jó,
//   látogatószerzésnek nem — a cél pedig a forgalom.
//   A már legyártott mezőket is töröltük az adatfájlokból.
//
// FUTTATÁS:
//   node agents/social/agent.js            (csak ahol még nincs poszt)
//   node agents/social/agent.js --all      (mindet újragenerálja)
//   node agents/social/agent.js --limit 5
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import { skillsBlock } from '../../core/skills.js';
import { message } from '../../core/ops.js';
import { linkBe } from '../../core/social-text.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const ARTICLES_DIR = join(ROOT, 'content', 'articles');
const SOCIAL_DIR = join(ROOT, 'content', 'social');
const CONFIG_PATH = join(ROOT, 'config.json');
const AGENT_NAME = 'social';

const ALL = process.argv.includes('--all');
const LIMIT = (() => { const i = process.argv.indexOf('--limit'); return i >= 0 && process.argv[i + 1] ? parseInt(process.argv[i + 1], 10) : 30; })();

function siteUrl() {
  try { return (JSON.parse(readFileSync(CONFIG_PATH, 'utf-8')).company?.website_url || '').replace(/\/$/, ''); } catch { return ''; }
}
function slugify(t) { return (t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); }

function frontTitle(md) {
  const m = (md || '').match(/title:\s*["']?(.+?)["']?\s*$/m);
  return m ? m[1].trim() : '';
}

const SYS = `You are the social media writer for AI World HQ — AI news & how-to in plain language for everyday people (US English). Write posts that are warm, useful and NOT clickbait or spammy.

Given an article, return the Facebook post. Output ONLY JSON (no markdown, no code fence):
{
  "facebook": "At most 150 characters before {LINK}. The FIRST sentence must be under 125 characters and carry the single most concrete fact of the article (a number, a result, or exactly what the reader can do) — Facebook shows only ~125 characters before 'See more', so the point must be visible there. Optionally one very short second sentence. Do not open with a vague setup ('Most people…', 'Now…', 'Here's what…'). End with the link placeholder {LINK}. No hashtags.",
  "image_idea": "one short sentence describing a simple, tasteful image for the post (no text-in-image)."
}
Rules: US English. Plain language. No ALL CAPS, no 'game-changer'/'revolutionary' hype, no emoji spam (1-3 max). Be specific about the benefit — but ONLY with facts that are in the article; never add a number, price, feature or date the article does not state. Never ask people to like, share, comment or tag. Never compare or rank companies/products (not better, not worse, not "the best"); a company's claims about itself only as "X says…". Never pretend a person tested it (no "I tried").`;

function loadArticles() {
  if (!existsSync(ARTICLES_DIR)) return [];
  const out = [];
  for (const f of readdirSync(ARTICLES_DIR).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
    try {
      const d = JSON.parse(readFileSync(join(ARTICLES_DIR, f), 'utf-8'));
      if (!ALL && d._meta?.social) continue;
      out.push({ file: f, data: d });
    } catch {}
  }
  return out.slice(0, LIMIT);
}

function parseJson(text) {
  if (!text) return null;
  let t = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  if (s === -1 || e === -1) return null;
  try { return JSON.parse(t.slice(s, e + 1)); } catch { return null; }
}

async function main() {
  console.log('📣 SOCIAL AGENT — Facebook + Pinterest poszt-gyártó');
  console.log('─'.repeat(60));
  const items = loadArticles();
  if (!items.length) { console.log('💤 Nincs poszt nélküli cikk (--all az újrageneráláshoz).'); return; }
  console.log(`📝 ${items.length} cikkhez posztot írok\n`);

  if (!existsSync(SOCIAL_DIR)) mkdirSync(SOCIAL_DIR, { recursive: true });
  const base = siteUrl() || 'https://example.com';
  let done = 0, cost = 0;

  for (const it of items) {
    const md = it.data.article_markdown || '';
    const title = it.data.original_title || frontTitle(md) || it.file;
    // ===================================================================
    // A RÖGZÍTETT SLUG AZ IGAZSÁG (2026-07-29) — KÉT HIBA EGY SORBAN
    // ===================================================================
    // 1) A címből számolt slug 60 karakterre vágott, a build viszont 70-re
    //    (és 2026-07-27 óta a RÖGZÍTETT _meta.slug-ot használja). A 10 karakter
    //    különbség miatt 407 közösségi posztból 210 NEM LÉTEZŐ oldalra mutatott
    //    — élőben ellenőrizve: HTTP 404. Minden Facebook-poszt és Pinterest-pin
    //    ezekhez a cikkekhez a semmibe vitte az olvasót.
    // 2) A .html végződést a Cloudflare 308-cal átirányítja. A 07-27-i nagy
    //    kanonikus-javítás minden más kimenetet rendbe tett (sitemap, canonical,
    //    hreflang, IndexNow), de EZ A FÁJL KIMARADT.
    //
    // MIÉRT MARADT REJTVE: a poszt kiment, a webhook 200-at adott, a napi riport
    // "kiküldve"-t írt. Minden réteg sikert jelentett — csak a láncot senki nem
    // követte végig a linkig. Ugyanaz a minta, mint a Pinterest-modul hiányánál.
    const isGuide = it.data._meta?.type === 'guide';
    const slug = it.data._meta?.slug || slugify(frontTitle(md) || title);
    const url = `${base}/article/${slug}`;

    const prompt = `TYPE: ${isGuide ? 'step-by-step guide' : 'news article'}
TITLE: ${title}
EXCERPT: ${md.replace(/[#*>\-]/g, ' ').replace(/\s+/g, ' ').slice(0, 600)}
${skillsBlock('social')}
Write the post. Output the JSON only.`;

    // 1200 token: a "gondolkodó" fallback modelleknek (gemini-2.5-flash) is elég legyen a kimenetre
    const r = await ask(prompt, { agentName: AGENT_NAME, systemPrompt: SYS, maxTokens: 1200, jsonMode: true });
    cost += r?.costUsd || 0;
    const p = parseJson(r?.text);
    // Néhány modell beágyazza (pl. facebook:{post:...}) — string-re normalizáljuk
    const str = v => typeof v === 'string' ? v : (v && (v.post || v.text || v.caption || v.content)) || (v && typeof v === 'object' ? Object.values(v).filter(x => typeof x === 'string').join(' ') : '') || '';
    if (!p || !str(p.facebook)) { console.log(`⚠️  ${title.slice(0, 45)}… — nem sikerült`); continue; }
    p.facebook = str(p.facebook); p.image_idea = str(p.image_idea);

    const fb = linkBe(p.facebook, url);   // szóközzel, és akkor is, ha a modell kihagyta
    const pack = { slug, title, url, type: isGuide ? 'guide' : 'news', facebook: fb, image_idea: p.image_idea || '', generated_at: new Date().toISOString() };
    writeFileSync(join(SOCIAL_DIR, `${slug}.json`), JSON.stringify(pack, null, 2), 'utf-8');

    // a cikket megjelöljük (inkrementális)
    it.data._meta = { ...it.data._meta, social: true, social_at: new Date().toISOString() };
    writeFileSync(join(ARTICLES_DIR, it.file), JSON.stringify(it.data, null, 2), 'utf-8');

    done++;
    console.log(`✅ ${title.slice(0, 50)}…`);
  }

  // ── feed.md KIVEZETVE (2026-08-02) ────────────────────────────────
  // Ez egy ember által olvasható gyűjtemény volt, "kézzel kiposztolható"
  // céllal — abból az időből, amikor még nem volt automata kiküldés. Azóta
  // a Facebook és a Pinterest magától posztol, és a napi Telegram-riport
  // megmondja, mi ment ki. A fájlt SENKI nem olvasta (egyetlen kód sem
  // hivatkozott rá), viszont ÖRÖKKÉ NŐTT: minden futás elé fűzte az újakat
  // és megtartotta a régit — 4936 sor / 300 KB, és a TELJES fájl újraíródott
  // futásonként háromszor, vagyis minden nap ~1 MB-nyi új adat a git-be,
  // amit soha senki nem nézett meg.
  // A gépi (JSON) posztokat ez nem érinti: azok külön fájlban vannak, és
  // azokat használják a poszterek.

  if (done) message('social', 'team', 'info', `${done} közösségi poszt megírva (Facebook)`);
  console.log('\n' + '─'.repeat(60));
  console.log(`📊 ${done} poszt-csomag megírva | költség $${cost.toFixed(4)}`);
  if (!siteUrl() || siteUrl().includes('example.com'))
    console.log(`ℹ️  A linkek a config.company.website_url-t használják — élesítéskor állítsd a valódi domainre.`);
}

main().catch(e => { console.error('💥 SOCIAL HIBA:', e); process.exit(1); });
