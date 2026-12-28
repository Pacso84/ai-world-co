// ===================================================================
// SEO AGENT v2 (kereső-optimalizálás) — 2026-11-25
// ===================================================================
//
// MIÉRT ÍRTUK ÁT: a v1 július óta minden cikkre írt meta-leírást, de egy sem jutott ki
// (a build `seo.description`-t olvasott, ez az agent `meta_description`-t írt), a „tippjei”
// (suggestions) pedig csak a naplóba mentek. User 11-25: „azért volt a seo agent! nem azért
// hogy tippeket adjon!” → most a TELJES cikkből ír keresőcímet + leírást, kód-kapukkal,
// és a build TÉNYLEG kiteszi (core/seo-kapuk.js keresoFej, SEO_ELES_BE kapcsoló).
//
// FUTTATÁS:
//   node agents/seo/agent.js                    új cikkek (nincs SEO, vagy 48 órán belül megjelent és még nem v2)
//   node agents/seo/agent.js --atiras 100       tömeges átírás: a legolvasottabb v1-es cikkek (védett-lista kell)
//        … --napi 90                            naponta legfeljebb ennyi régi cikk
//   node agents/seo/agent.js --dry --minta 10 [--slug x] [--ki fajl.json]
//                                               előnézet: régi vs új, cikkfájlt NEM ír
//
// Írt mező: _meta.seo = { keywords, keresesek, seo_title, meta_description, v: 2, eles, kapu_hibak?, megtartva?, optimised_at }
// Spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md (0. szakasz)
// ===================================================================

import 'dotenv/config';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import { notify } from '../../core/ops.js';
import { withBrand, SEO_ELES_BE, cimEgyediKapu } from '../../core/seo-kapuk.js';
import { savokban, egyenkent } from '../../core/savok.js';
import { seoBemenet, forgalom30, atirasSorrend, vedettFriss, seoOrszem } from '../../core/seo-iro.js';
import { seoKor, IRO_VERZIO } from '../../core/seo-kor.js';
import { googleJavaslatok } from '../../core/trend-kutato.js';
import { cimTag } from '../../core/title-tag.js';
import { buildMetaDescription } from '../../core/meta-description.js';
import { toUS } from '../../core/us-spelling.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const ARTICLES_DIR = join(ROOT, 'content', 'articles');
const AGENT_NAME = 'seo';
const argv = process.argv.slice(2);
const ertek = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const DRY = argv.includes('--dry');
const ATIRAS = ertek('--atiras') ? Math.max(0, parseInt(ertek('--atiras'), 10) || 0) : 0;
const NAPI = ertek('--napi') ? Math.max(1, parseInt(ertek('--napi'), 10) || 0) : 0;
const MINTA = ertek('--minta') ? Math.max(1, parseInt(ertek('--minta'), 10) || 10) : 0;
const SLUG = ertek('--slug');
const KI = ertek('--ki');
// --perc N: ennyi perc után nem kezd új cikket (a CI-lépésnek nem jut timeout-minutes — core/ci-timeouts.test.js —,
// ezért a keret itt, belül van; a maradékot a következő futás folytatja).
const PERC = ertek('--perc') ? Math.max(1, Number(ertek('--perc')) || 0) : 0;
const INDULAS = Date.now();
const UJ_ABLAK_ORA = 48;
const SAV_DB = 3;   // 12-28: ennyi cikken dolgozik egyszerre (core/savok.js)

const SYSTEM = 'You are a careful SEO editor. You only state facts that are in the article. You answer with JSON only.';

const olvas = p => { try { return JSON.parse(readFileSync(p, 'utf-8')); } catch { return null; } };
const torzsBol = md => String(md || '').replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n?/, '');

// ── GOOGLE-KERESŐJAVASLATOK (11-26) — ingyenes, kulcs nélküli; 403/429/hálózati hiba vagy
// használhatatlan válasz → a futás HÁTRALEVŐ részében kihagyjuk (nem kopogtatunk tovább),
// a cikk javaslatok nélkül, a régi módon kap címet. A hiba a záró sorba kerül.
const JAVASLAT = { be: true, hiba: '', lekert: 0 };
const CIKK_SZUNET_MS = 1000;
const alszik = ms => new Promise(r => setTimeout(r, ms));

// Sorban (egyenkent): három sáv mellett se kopogtassunk a Google-nél egyszerre.
const javaslat = egyenkent(async magok => {
  if (!JAVASLAT.be) return { talalat: [] };
  if (JAVASLAT.lekert++) await alszik(CIKK_SZUNET_MS);
  const r = await googleJavaslatok(magok, { hatarido: Date.now() + 30000 });
  if (r.hiba) { JAVASLAT.be = false; JAVASLAT.hiba = r.hiba; console.log(`   ⚠️ Google-javaslat kiesett (${r.hiba}) — a futás többi cikke nélküle megy`); }
  return r;
});

/** Egy cikk optimalizálása (v3, 12-27): kulcsszavak → Google → 3 jelölt → kapuk → szerkesztő-bíró. A logika: core/seo-kor.js. */
async function optimalizal(data) {
  const md = data.article_markdown || '';
  const b = seoBemenet(md);
  const regi = { cim: cimTag(withBrand(b.cim)), leiras: buildMetaDescription(b.alcim, torzsBol(md)) };
  const r = await seoKor({
    b, cikkMd: torzsBol(md), elozoCim: data._meta?.seo?.eles ? data._meta.seo.seo_title : '', regiLeiras: regi.leiras, foglalt: foglaltCimek(data._meta?.slug), javaslat, javit: s => toUS(s).text,
    kerdez: p => ask(p, { agentName: AGENT_NAME, systemPrompt: SYSTEM, maxTokens: 1500, jsonMode: true })
  });
  return { ...r, regi };
}

function cikkek() {
  if (!existsSync(ARTICLES_DIR)) return [];
  return readdirSync(ARTICLES_DIR).filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json'))
    .map(f => ({ f, path: join(ARTICLES_DIR, f), data: olvas(join(ARTICLES_DIR, f)) }))
    .filter(c => c.data?._meta?.status === 'published' && c.data._meta.slug);
}

/** A TÖBBI cikk keresőcíme (a lemezről: a futás közben írt új címek is benne vannak). */
const foglaltCimek = slug => cikkek().filter(c => c.data._meta.slug !== slug).map(c => c.data._meta.seo?.seo_title).filter(Boolean);

function ir(c, seo) {
  c.data._meta.seo = seo;
  writeFileSync(c.path, JSON.stringify(c.data, null, 2), 'utf-8');
}

let atirasHatra = 0;
const ORSZEM_UT = join(ROOT, 'memory', 'seo-tomeges.json');
/** A tömeges kör őrszeme (a napi riport olvassa: core/daily-report.js → seoRiportSor). */
function orszemIr(f) {
  try { writeFileSync(ORSZEM_UT, JSON.stringify(seoOrszem(olvas(ORSZEM_UT), { nap: new Date().toISOString().slice(0, 10), ...f }), null, 2) + '\n', 'utf-8'); }
  catch (e) { console.log('⚠️ őrszem-írás hiba: ' + String(e.message).slice(0, 80)); }
}

async function main() {
  console.log('🔍 SEO AGENT v2 INDUL' + (DRY ? ' (előnézet — cikkfájlt nem ír)' : ATIRAS ? ` (tömeges átírás: ${ATIRAS})` : ''));
  console.log('─'.repeat(60));
  const minden = cikkek();
  const vedettJson = olvas(join(ROOT, 'memory', 'seo-vedett.json'));
  const vedett = new Set(vedettJson?.vedett || []);
  const lathato = new Set(vedettJson?.lathato || []);
  const sorAdat = ({ data: { _meta: m } }) => ({ slug: m.slug, v: m.seo?.v, iro: m.seo?.iro, eles: m.seo?.eles, megtartva: m.seo?.megtartva, keresesDb: m.seo?.keresesek?.length || 0 });
  const forgalom = forgalom30(olvas(join(ROOT, 'memory', 'traffic-log.json')) || {});

  let lista, megtartva = [];
  if (DRY) {
    const sor = atirasSorrend(minden.map(sorAdat), forgalom, vedett, lathato).sor;
    const slugok = SLUG ? SLUG.split(',') : sor.slice(0, MINTA || 10);
    lista = slugok.map(s => minden.find(c => c.data._meta.slug === s)).filter(Boolean);
  } else if (ATIRAS) {
    if (!SEO_ELES_BE) { orszemIr({ kikapcsolva: true }); console.log('⏭️  SEO_ELES_BE=false — a tömeges kör nem indul'); return; }
    const r = atirasSorrend(minden.map(sorAdat), forgalom, vedett, lathato);
    if (!vedettFriss(vedettJson)) {
      orszemIr({ kesz: 0, bukott: 0, hiba: 0, maradt: r.sor.length, javaslatHiba: 'nincs friss Bing-védett lista (memory/seo-vedett.json) — a kör áll' });
      console.log('⏭️  nincs friss védett-lista (memory/seo-vedett.json, ≤14 nap) — a tömeges kör nem indul'); return;
    }
    atirasHatra = r.sor.length;
    megtartva = r.megtartva.map(s => minden.find(c => c.data._meta.slug === s)).filter(Boolean);
    // Napi plafon (--napi N): sok kézi futásnál se vigye el a napi költségkeretet.
    const ma = olvas(ORSZEM_UT), maiKesz = ma?.nap === new Date().toISOString().slice(0, 10) ? (Number(ma.kesz) || 0) + (Number(ma.bukott) || 0) : 0;
    lista = r.sor.slice(0, NAPI ? Math.max(0, Math.min(ATIRAS, NAPI - maiKesz)) : ATIRAS).map(s => minden.find(c => c.data._meta.slug === s)).filter(Boolean);
  } else {
    const hatar = new Date(Date.now() - UJ_ABLAK_ORA * 3600000).toISOString();
    lista = minden.filter(c => !c.data._meta.seo || (c.data._meta.seo.v !== 2 && String(c.data._meta.published_at || '') >= hatar));
  }

  for (const c of megtartva) {
    ir(c, { ...(c.data._meta.seo || {}), v: 2, megtartva: true, optimised_at: new Date().toISOString() });
    console.log(`🛡️ védett (a Bingen jól teljesít — nem nyúlunk hozzá): ${c.data._meta.slug}`);
  }

  let kesz = 0, bukott = 0, hiba = 0, koltseg = 0;
  const mintak = [];
  const idoKifutott = await savokban(lista, SAV_DB, async c => {
    const r = await optimalizal(c.data);
    koltseg += r.koltseg || 0;
    console.log(`🔎 ${c.data._meta.slug.slice(0, 70)}`);   // az eredménnyel együtt, hogy a sávok sorai ne keveredjenek
    if (r.ok === null) { hiba++; console.log('   ❌ nem jött érvényes válasz — a következő futás újrapróbálja'); return; }
    // Egy másik sáv közben megkaphatta ugyanezt a címet → ez a cikk a következő futásban új címet kap.
    if (r.ok && !DRY && cimEgyediKapu(r.v.seo_title, foglaltCimek(c.data._meta.slug)).length) { hiba++; console.log('   ↩️ a címet közben egy másik cikk kapta meg — a következő futás újrapróbálja'); return; }
    const regiSeo = c.data._meta.seo || {};
    const seo = {
      keywords: (r.v.keywords?.length ? r.v.keywords : regiSeo.keywords) || [],
      seo_title: r.v.seo_title, meta_description: r.v.meta_description,
      keresesek: r.keresesek || [], ...(r.v.cel ? { cel: r.v.cel } : {}),
      v: 2, iro: IRO_VERZIO, eles: r.ok, ...(r.ok ? {} : { kapu_hibak: r.hibak }),
      optimised_at: new Date().toISOString()
    };
    if (r.ok) { kesz++; console.log(`   ✅ „${seo.seo_title}” (${seo.seo_title.length}) · leírás ${seo.meta_description.length} kar.`); }
    else { bukott++; console.log(`   ⛔ kapun elbukott, a régi marad: ${r.hibak.map(h => h.split(':')[0]).join(', ')}`); }
    if (DRY) mintak.push({ slug: c.data._meta.slug, latogatas30: forgalom.get(c.data._meta.slug) || 0, regi: r.regi, uj: { cim: seo.seo_title, leiras: seo.meta_description }, elozo: { cim: regiSeo.seo_title, leiras: regiSeo.meta_description }, keresesek: seo.keresesek, cel: seo.cel, magok: r.magok, koltseg: r.koltseg, ok: r.ok, hibak: r.hibak || [] });
    // Újraírásnál, ha nem született jobb: a most élő cím marad (csak a kiadás-jelzés frissül, hogy ne kerüljön újra sorra).
    else if (!r.ok && regiSeo.v === 2 && regiSeo.eles) ir(c, { ...regiSeo, iro: IRO_VERZIO });
    else ir(c, seo);
  }, {
    mehet: () => !PERC || Date.now() - INDULAS <= PERC * 60000,
    hiba: (e, c) => { hiba++; console.log(`🔎 ${c.data._meta.slug.slice(0, 70)}\n   ❌ hiba: ${String(e?.message || e).slice(0, 120)}`); }
  });
  if (idoKifutott) console.log(`⏱️ ${PERC} perces keret letelt — ${idoKifutott} cikk a következő futásra marad`);

  if (DRY && KI) writeFileSync(KI, JSON.stringify(mintak, null, 2), 'utf-8');
  console.log('\n' + '─'.repeat(60));
  console.log(`📊 SEO: ${kesz} kész · ${bukott} kapun elbukott (régi marad) · ${megtartva.length} védett · ${hiba} válasz nélkül · költség $${koltseg.toFixed(4)}`);
  if (ATIRAS) orszemIr({ kesz, bukott, hiba, maradt: Math.max(0, atirasHatra - kesz - bukott), javaslatHiba: JAVASLAT.hiba });
  if (ATIRAS) console.log(`🔁 tömeges kör: ${kesz + bukott + hiba} cikk ${Math.round((Date.now() - INDULAS) / 1000)} mp alatt` + (idoKifutott ? ` · ${idoKifutott} maradt (időkeret)` : ''));
  console.log(`🔤 Google-javaslat: ${JAVASLAT.lekert} cikkhez lekérve` + (JAVASLAT.hiba ? ` · ⚠️ kiesett: ${JAVASLAT.hiba}` : ''));
  if (!DRY && kesz + bukott > 0) notify('info', `SEO: ${kesz} cikk új keresőcímet kapott, ${bukott} kapun elbukott.`, { agent: 'seo' });
}

main().catch(e => { console.error('💥 KRITIKUS HIBA:', e); process.exit(1); });
