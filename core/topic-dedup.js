// ===================================================================
// KÖZELI-TÉMA-ŐR (2026-07-18, user: "egy cikk csak egyszer jelenjen,
// ne legyen ismétlés")
//
// A szó szerinti duplikátumot a slug-őr (quality-guard) fogja; EZ a
// JELENTÉS-beli közelséget: "Meeting Notes into Clear Action Plans" ≈
// "Meeting Notes into Action Plans". Új útmutató-téma születése ELŐTT
// hívjuk (pairing / guide --ideas / company-coverage / --balance).
//
// OLCSÓ ÉS GYORS: előbb kulcsszó-előszűrés (csak a néhány gyanús meglévő
// címet tartjuk meg), és CSAK azokat + a jelöltet ágyazzuk be (embedText,
// gemini-embedding-001, INGYEN), cache-elve. Embedding nélkül a Jaccard-
// szó-átfedés a tartalék — így a pipeline sosem akad meg.
// Spec: docs/superpowers/specs/2026-07-18-kozeli-tema-or-design.md
// ===================================================================

import { toroltCimek } from './torolt-cimek.js';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { utmutatoE } from './guide-kind.js';
import { terKuszob } from './cf-embed.js';   // 2026-11-26: a küszöb a vektor TERÉBEN (Cloudflare 512 ≠ Mistral 1024)

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
// ⚠️ TESZT-FELÜLÍRÁS (2026-09-06). A `core/topic-dedup.test.js` 8 dimenziós
// ÁL-VEKTOROKAT használ, és ezek eddig az ÉLES cache-be íródtak (mérve: 2 ilyen
// bejegyzés van benne most). Önmagában ártalmatlan — a dimenzió-őr tévesztésnek
// veszi és újraszámolja —, de 2026-09-06 óta a CI is futtatja a teszteket, tehát
// a szemét MOSTANTÓL minden futásnál keletkezne. Ugyanaz a minta, mint az
// `EMBED_GUARD_PATH`-nál: élesben nincs beállítva.
const CACHE_PATH = process.env.TOPIC_EMBED_CACHE_PATH
  || join(ROOT, 'guides', 'topic-embeddings.json');
// Ugyanaz a teszt-felülírás mint fent: a napló ÉLŐ ÁLLAPOT, a `core/traffic-log.js`
// szabálya vonatkozik rá — helyi/teszt futás nem készíthet elő git-ütközést.
const LOG_PATH = process.env.TOPIC_DEDUP_LOG_PATH
  || join(ROOT, 'memory', 'topic-dedup-log.json');

export const COSINE_THRESHOLD = 0.88;   // efölött = jelentésben közeli
export const JACCARD_THRESHOLD = 0.7;   // embedding-tartalék küszöb
const STOP = new Set(['the', 'and', 'for', 'with', 'your', 'you', 'how', 'from', 'this', 'that', 'into', 'using', 'use', 'about', 'a', 'an', 'to', 'of', 'in', 'on']);

function words(t) {
  return new Set(String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 2 && !STOP.has(w)));
}
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0; for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}
function cosine(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) { dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; }
  return (na && nb) ? dot / (Math.sqrt(na) * Math.sqrt(nb)) : 0;
}
export function normTitle(t) {
  return String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function loadCache() { try { return JSON.parse(readFileSync(CACHE_PATH, 'utf-8')); } catch { return {}; } }
function saveCache(c) { try { writeFileSync(CACHE_PATH, JSON.stringify(c, null, 0), 'utf-8'); } catch { /* cache-hiba nem kritikus */ } }

// A jelölt címet összeveti a meglévőkkel. embedFn injektálható (teszthez).
// Visszaad: { duplicate:boolean, closest:{title,score,by}|null }
export async function isNearDuplicateTitle(candidate, existingTitles, opts = {}) {
  const { embedFn, cosineThreshold = COSINE_THRESHOLD, jaccardThreshold = JACCARD_THRESHOLD } = opts;
  const cand = String(candidate || '').trim();
  if (!cand || !existingTitles?.length) return { duplicate: false, closest: null };

  // 0) UGYANAZ A FELADAT MÁS ESZKÖZZEL (12-28, core/feladat-ismetles.js) — csak útmutató-témánál (a hír-író nem kéri).
  if (opts.feladat) {
    const { azonosFeladat } = await import('./feladat-ismetles.js');
    const r = azonosFeladat(cand, existingTitles);
    if (r) return { duplicate: true, closest: r };
  }

  const cw = words(cand);
  // 1) KULCSSZÓ-ELŐSZŰRÉS: csak a legalább 2 jelentős szót osztó címek gyanúsak
  const suspects = [];
  for (const t of existingTitles) {
    if (normTitle(t) === normTitle(cand)) return { duplicate: true, closest: { title: t, score: 1, by: 'exact' } };
    const tw = words(t);
    let overlap = 0; for (const w of cw) if (tw.has(w)) overlap++;
    if (overlap >= 2) suspects.push({ title: t, tw, jac: jaccard(cw, tw) });
  }
  if (!suspects.length) return { duplicate: false, closest: null };

  // 2) EMBEDDING (ha van): a jelöltet + a gyanúsakat beágyazzuk (cache-elve).
  // A HÍVÓ szándéka számít: undefined = töltsd be az élest; null = NINCS
  // embedding (Jaccard-tartalék) — a teszt így tud tisztán offline maradni.
  let embed = embedFn;
  if (embed === undefined) { try { ({ embedText: embed } = await import('./ai-router.js')); } catch { embed = null; } }

  if (embed) {
    const cache = loadCache();
    // ⚠️ SZOLGÁLTATÓ-VÁLTÁS UTÁN A RÉGI GYORSÍTÓTÁR MÉRGEZŐ (2026-08-25).
    // A Google 768, a Mistral 1024 dimenziós vektort ad, és a kettő KÜLÖN
    // TÉR — összehasonlítani őket értelmetlen. A cosine() eltérő hosszra
    // 0-t ad vissza, tehát a régi bejegyzések NÉMÁN „nem hasonló"-t
    // mondanának mindenre: pontosan az a fajta csendes vakság, ami miatt
    // ez az egész javítás készül. Ezért a rossz méretű bejegyzés
    // gyorsítótár-tévesztésnek számít, és újra beágyazzuk.
    const vecFor = async (title, dim = 0) => {
      const key = normTitle(title);
      const c = cache[key];
      if (Array.isArray(c) && c.length && (!dim || c.length === dim)) return c;
      const v = await embed(title);
      if (v) cache[key] = v;
      return v;
    };
    // ⚠️ A JELÖLTET MINDIG FRISSEN ÁGYAZZUK BE, gyorsítótár nélkül. Az ő
    // vektorának hossza mondja meg, MI A MOSTANI szolgáltató tere — és
    // csak ehhez szabad mérni a többit. Az első javításom csak a gyanúsak
    // dimenzióját ellenőrizte, a jelöltét nem: így a jelölt a RÉGI (768
    // dimenziós Google) gyorsítótárból jött, a párja meg frissen 1024-gyel,
    // és a cosine() 0.000-t adott két majdnem azonos címre. Egy plusz
    // beágyazás hívásonként — ez az ára annak, hogy ne hazudjon a szám.
    const cv = await embed(cand);
    if (cv) cache[normTitle(cand)] = cv;
    if (cv) {
      // ⚠️ A SIKERTELEN BEÁGYAZÁS NEM NULLA HASONLÓSÁG (2026-08-25, élesben
      // megfogva). Korábban itt `sv ? cosine(cv, sv) : 0` állt: ha egy cím
      // beágyazása elhasalt (pl. sebességkorlát), a kód 0-t adott, vagyis
      // „egyáltalán nem hasonlít". Mérve: két majdnem azonos cím kapott
      // 0.000-t, és átment a kapun. A „NEM TUDOM" nem lehet „NEM".
      //
      // Most az ilyen gyanús a SAJÁT tartalék-skáláján (Jaccard) kap
      // ítéletet, és minden gyanúsat a hozzá tartozó küszöbhöz mérünk —
      // a két pontszám KÜLÖN SKÁLA, összehasonlítani őket értelmetlen volna.
      let best = null, hianyzo = 0, talalat = false;
      for (const s of suspects) {
        const sv = await vecFor(s.title, cv.length);
        const beagyazott = !!sv;
        if (!beagyazott) hianyzo++;
        const score = beagyazott ? cosine(cv, sv) : s.jac;
        // A cosineThreshold Mistral-skálán érkezik; az új (512 dim) térben a mért táblával átváltjuk.
        const kuszob = beagyazott ? terKuszob(cosineThreshold, cv.length) : jaccardThreshold;
        if (score >= kuszob) talalat = true;
        // a JELENTÉSHEZ azt tartjuk meg, amelyik a saját küszöbéhez képest
        // a legközelebb jár — így a riportban összemérhető marad
        const arany = kuszob > 0 ? score / kuszob : 0;
        if (!best || arany > best._arany) {
          best = { title: s.title, score, by: beagyazott ? 'embedding' : 'jaccard-tartalék', _arany: arany };
        }
      }
      saveCache(cache);
      if (best) delete best._arany;
      return { duplicate: talalat, closest: best, unresolved: hianyzo };
    }
  }

  // 3) TARTALÉK (nincs embedding): Jaccard-szó-átfedés
  let best = null;
  for (const s of suspects) if (!best || s.jac > best.score) best = { title: s.title, score: s.jac, by: 'jaccard' };
  return { duplicate: !!(best && best.score >= jaccardThreshold), closest: best };
}

// A projekt ÖSSZES meglévő útmutató-címe: kész guide-ok frontmatter title +
// a guide-topics.json témái (done + todo). Ez a duplikáció-referencia.
export function allExistingGuideTitles() {
  const titles = new Set();
  try {
    const t = JSON.parse(readFileSync(join(ROOT, 'guides', 'guide-topics.json'), 'utf-8'));
    for (const x of t.topics || []) if (x.title) titles.add(x.title);
  } catch { /* nincs témalista */ }
  try {
    const dir = join(ROOT, 'content', 'articles');
    if (existsSync(dir)) for (const f of readdirSync(dir).filter(x => x.endsWith('.json'))) {
      try {
        const d = JSON.parse(readFileSync(join(dir, f), 'utf-8'));
        // Közös szabály (2026-09-16). Itt a téves „hír" azt jelenti, hogy a
        // cikk címe KIMARAD a téma-ismétlés listájából — vagyis ugyanarról
        // még egyszer írnánk. A témaismétlés a usernek már feltűnt egyszer.
        if (!utmutatoE(f, d)) continue;
        const m = (d.article_markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m);
        if (m) titles.add(m[1]);
      } catch { /* egy hibás fájl ne állítsa meg */ }
    }
  } catch { /* nincs cikk-mappa */ }
  for (const c of toroltCimek()) titles.add(c);   // 🧹 12-28: a végleg törölt cikkek témáját se írjuk meg újra
  return [...titles];
}

// LEVETT TÉMA? (2026-07-19, SkillOpt-zombi tanulsága): amit audit/kézi
// döntés levett (guide-topics status:'removed'), azt SEM a rework, SEM az
// Ellenőrző nem élesztheti újra — a rejected-ben maradt példány különben
// addig fogalmazódik át, míg átcsúszik a kapun (3. próbára megtörtént!).
export function isRemovedTopic(meta = {}, title = '') {
  // 🧹 12-29: a végleg törölt cikkek címlistája is számít — a 'removed' jelölést a téma megírása 'done'-ra írta át, ezért nem fogott.
  const c = normTitle(title || meta.title || '');
  if (c && toroltCimek().some(x => normTitle(x) === c)) return true;
  try {
    const t = JSON.parse(readFileSync(join(ROOT, 'guides', 'guide-topics.json'), 'utf-8'));
    const removed = (t.topics || []).filter(x => x.status === 'removed');
    if (!removed.length) return false;
    const id = meta.guide_topic_id || '';
    const nt = normTitle(title || meta.title || '');
    return removed.some(x => (id && x.id === id) || (nt && normTitle(x.title) === nt));
  } catch { return false; }
}

// ===================================================================
// 🔎 A NAPLÓ MONDJA MEG, MIVEL DÖNTÖTT (2026-09-06)
// ===================================================================
// A projekt egyik legdrágább leckéje: „a beágyazás HÓNAPOKIG halott volt, az őr
// némán Jaccardra váltott — 15 ismétlésből 1-et fogott, és ZÖLDNEK látszott."
//
// Az `isNearDuplicateTitle` PONTOSAN TUDJA, melyik módszer döntött
// (`closest.by`) és hány gyanús maradt beágyazatlan (`unresolved`) — a három
// hívóhely mégis eldobta mindkettőt: csak `source/rejected/closest/score` ment
// a naplóba. Egy vizsgálatnak ezért 37 döntést kellett VISSZASZÁMOLNIA, hogy
// kiderüljön, működött-e egyáltalán a beágyazás. Ez a mező ingyen van, és
// KÖZVETLEN bizonyíték.
//
// A `by` MINDIG kimegy — ismeretlen esetben `null`-ként. A hiányzó kulcs
// ugyanúgy néz ki, mint az egészség; egy kiírt `null` nem.
// Az `unresolved` viszont CSAK a beágyazott ágon értelmes: a Jaccard-ágon nem
// volt mit beágyazni, ott a `0` hazugság volna.
//
// @param {string} source   'guide-ideas' | 'guide-balance' | 'pairing'
// @param {string} rejected a kiszűrt cím
// @param {{closest?:{title?:string,score?:number,by?:string},unresolved?:number}} near
export function dedupBejegyzes(source, rejected, near) {
  const c = near?.closest || null;
  const e = {
    source,
    rejected: String(rejected || '').slice(0, 80),
    closest: c?.title ? String(c.title).slice(0, 80) : undefined,
    score: +(Number(c?.score) || 0).toFixed(3),
    by: c?.by || null
  };
  if (Number.isFinite(Number(near?.unresolved))) e.unresolved = Number(near.unresolved);
  return e;
}

// Napló a napi riporthoz (nap-kulcsos, 14 nap)
export function logDedup(entry) {
  let log = {};
  try { log = JSON.parse(readFileSync(LOG_PATH, 'utf-8')); } catch { /* első futás */ }
  const day = new Date().toISOString().slice(0, 10);
  log[day] = [...(log[day] || []), { at: new Date().toISOString(), ...entry }];
  const keep = Object.keys(log).sort().slice(-14);
  try { writeFileSync(LOG_PATH, JSON.stringify(Object.fromEntries(keep.map(k => [k, log[k]])), null, 2), 'utf-8'); } catch { /* nem kritikus */ }
}
