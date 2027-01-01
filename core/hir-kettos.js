// ===================================================================
// KETTŐS HÍREK ŐRE — ugyanabból a forrásból kint lévő két hír magától eggyé válik (2026-12-15)
// ===================================================================
// User (12-15): „valamit csinálj, hogy ne ismétlődjön meg ez a hiba!”
//
// MI TÖRTÉNT: 12-07-én két egymás után futó CI-futás ugyanazt a két hírt (Google–Kaggle, Brave Search) is megírta: a
// második az INDÍTÁSKORI állapotot töltötte le, ezért az író forrás-zára (core/source-lock.js) nem látta az első futás
// cikkeit, a záró `git pull --rebase` pedig mindkettőt megtartotta. Egy hétig álltak kint, a Bing jelezte.
//   1. réteg: source-lock.js — amiről van cikk, azt az író nem írja meg újra;
//   2. réteg: minden repóba író workflow a friss main-t tölti le (core/ci-checkout-friss.test.js);
//   3. réteg: EZ — ha bármilyen más úton mégis kettő lesz (összefésülés, kézi mentés), a következő build ELŐTT eggyé válik.
//
// KETTŐS = ugyanaz a FŐ forrás-cím (a source-lock.js normalizálásával) ÉS vele ugyanaz az eredeti hír-cím vagy a teljes
// forráslista. A forráslista önmagában kevés: a második Kaggle-cikkhez az író 4 idegen hírt is csatolt (éles adaton derült
// ki). Csak a fő forrás közös → lehet önálló összevont cikk: nem töröl, jelzi. A heti összefoglaló forrása a saját oldalunk
// → kimarad. Megfogalmazás-hasonlóságból szándékosan nem törlünk.
// Marad az olvasottabb, azonosnál a korábbi; a másik a core/levetel.js-en át lekerül (törölt címek listája), a rá mutató hivatkozások átkötve, az
// IndexNow bejelenti (content/osszevonas-naplo.json), Telegram-üzenet megy. A levett fájl a content/withdrawn mappából visszahozható.
// Csalás-hírhez (saját /scams lap) és MAX_FUTAS-nál több párhoz nem nyúl, csak jelzi — az utóbbi már hibás adatra utal.
//
// Futtatás: KIZÁRÓLAG a CI (auto.yml, a build ELŐTT): node core/hir-kettos.js --auto · helyben csak --dry. $0, nincs AI.
// ===================================================================
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { normalizeSourceUrl, normalizeSourceTitle, isOwnDomain, MIN_TITLE_KEY_LEN } from './source-lock.js';
import { utmutatoE } from './guide-kind.js';
import { frissPoszt } from './friss-poszt.js';
import { levetel } from './levetel.js';   // 01-01: átirányítás 12-31 óta nincs → a levétel egy helyen

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** Egy futásban legfeljebb ennyi összevonás; több pár = valószínűleg hibás adat → kézi átnézés. */
export const MAX_FUTAS = 5;

const forrasok = (x) => [...new Set((x.linkek || []).filter((l) => l && !isOwnDomain(l)).map(normalizeSourceUrl).filter(Boolean))];
/** Azonos fő forrású két hír ugyanaz a hír-e: egyező eredeti cím vagy egyező teljes forráslista. */
function ugyanaz(a, b) {
  const ca = normalizeSourceTitle(a.eredeti);
  if (ca.length >= MIN_TITLE_KEY_LEN && ca === normalizeSourceTitle(b.eredeti)) return true;
  return forrasok(a).sort().join('|') === forrasok(b).sort().join('|');
}

/** @returns {{terv: {from, to}[], kezi: object[][]}}  terv = összevonható párok · kezi = ember nézze meg */
export function kettosTerv(hirek) {
  const cs = new Map();
  for (const x of hirek || []) {
    const k = forrasok(x)[0];   // a fő forrás az első (source_link)
    if (k && x.slug) cs.set(k, [...(cs.get(k) || []), x]);
  }
  const parok = [], kezi = [];
  for (const csoport of cs.values()) {
    if (csoport.length < 2) continue;
    if (csoport.some((x) => x.csalas)) { kezi.push(csoport); continue; }
    const [to, ...tobbi] = [...csoport].sort((a, b) => !!b.friss - !!a.friss || (b.olv || 0) - (a.olv || 0) || String(a.pub || '').localeCompare(String(b.pub || '')));
    for (const from of tobbi) { if (from.friss && ugyanaz(from, to)) continue;   // friss poszt mutat rá: 14 nap múlva kerül sorra
      if (ugyanaz(from, to)) parok.push({ from, to }); else kezi.push([to, from]); }
  }
  if (parok.length > MAX_FUTAS) return { terv: [], kezi: [...kezi, ...parok.map((p) => [p.to, p.from])] };
  return { terv: parok, kezi };
}

/** A napi riport sora — csendes, ha nincs kézi teendő (az összevonásról külön üzenet megy). */
export function riportSor(o) {
  const p = (o?.problems || []).filter((x) => x.code === 'KETTOS_HIR');
  return p.length ? `⚠️ KETTŐS HÍR: ${p.length} azonos forrású pár, kézi átnézés kell — ${p.slice(0, 3).map((x) => x.slugok.join(' = ')).join(' · ')}` : '';
}

const json = (p) => JSON.parse(readFileSync(p, 'utf-8'));
const ir = (p, o) => writeFileSync(p, JSON.stringify(o, null, 2) + '\n', 'utf-8');

function olvasottsag(root) {
  const ki = new Map();
  try {
    for (const sorok of Object.values(json(join(root, 'memory', 'traffic-log.json')).days || {})) for (const r of sorok) {
      const m = String(r.path).match(/\/article\/([^/?#.]+)/); if (m) ki.set(m[1], (ki.get(m[1]) || 0) + (r.visits || 0));
    }
  } catch { /* nincs napló — ekkor a korábbi cikk marad */ }
  return ki;
}

export async function fut({ root = ROOT, dry = false, kuld } = {}) {
  const cikkDir = join(root, 'content', 'articles');
  const olv = olvasottsag(root), hirek = [], temak = new Set();
  const fajlok = readdirSync(cikkDir).filter((f) => f.endsWith('.json'));
  for (const f of fajlok) {
    let j; try { j = json(join(cikkDir, f)); } catch { continue; }
    const m = j._meta || {};
    if (utmutatoE(f, j)) { if (m.guide_topic_id) temak.add(m.guide_topic_id); continue; }
    const cim = (String(j.article_markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1] || m.slug;
    hirek.push({ f, slug: m.slug, cim, eredeti: j.original_title, linkek: [m.source_link, ...(m.source_links || [])], pub: m.published_at, olv: olv.get(m.slug) || 0, csalas: !!m.csalas || m.type === 'csalas', tema: m.related_guide_topic, friss: frissPoszt(m) });
  }
  const { terv, kezi } = kettosTerv(hirek);
  console.log(`🔁 kettős hírek: ${hirek.length} hír átnézve · ${terv.length} összevonás · ${kezi.length} kézi${dry ? ' (PRÓBA — semmit nem írok)' : ''}`);
  for (const x of terv) console.log(`   ${x.from.slug} (${x.from.olv} olv)  →  ${x.to.slug} (${x.to.olv} olv)`);
  if (dry) return;

  const at = new Date().toISOString();
  if (terv.length) {
    const naploP = join(root, 'content', 'osszevonas-naplo.json');
    const naplo = existsSync(naploP) ? json(naploP) : { tortenet: [] };
    for (const { from, to } of terv) {
      naplo.tortenet.push({ at, from: from.slug, to: to.slug, from_cim: from.cim, to_cim: to.cim });
    }
    naplo.tortenet = naplo.tortenet.slice(-200);   // a naplo.utolso a HETI útmutató-összevonásé — nem nyúlunk hozzá
    ir(naploP, naplo);
    for (const { from, to } of terv) {
      levetel({ root, slug: from.slug, utod: to.slug, utodFajl: to.f });
      // a hír útmutató-kapcsolata: ha a megmaradóé nem létező útmutatóra mutat, de a töröltté igen, azt visszük át
      if (from.tema && temak.has(from.tema) && !temak.has(to.tema)) {
        const p = join(cikkDir, to.f), j = json(p); j._meta.related_guide_topic = to.tema = from.tema; ir(p, j);
      }
    }
  }
  writeFileSync(join(root, 'memory', 'hir-kettos-guard.json'), JSON.stringify({
    at, nezve: hirek.length,
    osszevonva: terv.map((x) => ({ from: x.from.slug, to: x.to.slug })),
    problems: kezi.map((c) => ({ code: 'KETTOS_HIR', slugok: c.map((x) => x.slug) })),
  }, null, 2) + '\n', 'utf-8');
  if (terv.length) {
    const kuldo = kuld || (await import('./telegram.js')).sendMessage;
    await kuldo(`🔁 Kettős hír: ${terv.length} ismétlés levéve (ugyanaz a forrás), az olvasottabb maradt.\n`
      + terv.map((x) => `• ${x.from.cim} → ${x.to.cim}`).join('\n')
      + '\nHa valamelyik nem tetszik, szólj Claude-nak: visszahozható.');
  }
}

const kozvetlen = process.argv[1] && process.argv[1].endsWith('hir-kettos.js');
if (kozvetlen && (process.argv.includes('--auto') || process.argv.includes('--dry'))) {
  fut({ dry: process.argv.includes('--dry') }).catch((e) => { console.log('⚠️ kettős-hír őr hiba: ' + e.message); });
}
