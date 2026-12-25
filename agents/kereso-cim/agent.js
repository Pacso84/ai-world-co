// ===================================================================
// KERESŐ-CÍM — HETI BING-MÉRT CSISZOLÁS, FUTTATÓ (SEO 4. rész, 2026-12-02)
// spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md · terv: docs/superpowers/plans/2026-12-02-kereso-cim-heti.md
// ===================================================================
// A logika (kiválasztás, értékelés, élő fej, őrszem) a core/kereso-cim.js-ben; itt csak a Bing-lekérés,
// az AI-hívás és a cikk-fájl írása. A cikk szövege, H1, og:*, hu/es, „Frissítve” NEM változik.
//
//   node agents/kereso-cim/agent.js --heti [--perc 3]      CI: hetente egyszer dolgozik (ISO-hét), MINDEN futásban őrszemet ír
//   node agents/kereso-cim/agent.js --dry [--no-ai]        helyben: valódi Bing-adat, ≤3 jelölt, fájlt NEM ír
//   node agents/kereso-cim/agent.js --dry --nem-var-fejre  előnézet: a még le nem mért (fiatal) fejű oldal is jelölt
//
// KI: core/kereso-cim.js KERESO_CIM_BE=false → a heti futás semmit nem csinál (csak „kikapcsolva” őrszem).
// A naplóba csak slug + számok + az új cím kerül (a repó és az Actions-napló NYILVÁNOS) — kulcs soha.
// ===================================================================

import '../../core/naplo-takaro.js';
import 'dotenv/config';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ask } from '../../core/ai-router.js';
import { seoKapuk, cimEgyediKapu } from '../../core/seo-kapuk.js';
import { seoBemenet, seoPrompt, seoValasz, javaslatMagok, hasznosKeresesek } from '../../core/seo-iro.js';
import { googleJavaslatok } from '../../core/trend-kutato.js';
import { toUS } from '../../core/us-spelling.js';
import {
  KERESO_CIM_BE, HETI_MAX, BING_CIMKE, ablak, jeloltek, ertekel, eloKor, korEllenorzes, ujKor,
  bingKeresesek, keresoFejOsszes, isoHet, orszem, kevertKeresesek, hetEredmeny,
} from '../../core/kereso-cim.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..', '..');
const ARTICLES_DIR = join(ROOT, 'content', 'articles');
const ORSZEM_UT = join(ROOT, 'memory', 'kereso-cim.json');
const AGENT_NAME = 'seo';                 // a meglévő config-bejegyzés (Claude Haiku 5.5) — modellkiosztás nem változik
const SITE = 'https://aiworldhq.com/';
const BING = 'https://ssl.bing.com/webmaster/api.svc/json/';
const SYSTEM = 'You are a careful SEO editor. You only state facts that are in the article. You answer with JSON only.';

const argv = process.argv.slice(2);
const ertek = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : undefined; };
const DRY = argv.includes('--dry');
const HETI = argv.includes('--heti');
const NO_AI = argv.includes('--no-ai');
const FIATAL_IS = DRY && argv.includes('--nem-var-fejre');
const PERC = ertek('--perc') ? Math.max(1, Number(ertek('--perc')) || 0) : 0;
const INDULAS = Date.now();

const olvas = p => { try { return JSON.parse(readFileSync(p, 'utf-8')); } catch { return null; } };
const torzsBol = md => String(md || '').replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n?/, '');
const pct = x => (100 * x).toFixed(1) + '%';

function orszemIr(f) {
  if (DRY) return;
  try { writeFileSync(ORSZEM_UT, JSON.stringify(orszem(olvas(ORSZEM_UT), { nap: new Date().toISOString().slice(0, 10), het: isoHet(), ...f }), null, 2) + '\n', 'utf-8'); }
  catch (e) { console.log('⚠️ őrszem-írás hiba: ' + String(e.message).slice(0, 80)); }
}

/** Az élő angol cikkek (a csalás-hírek kimaradnak: a teljes /scams lap fejét a build szándékosan nem cseréli). */
function cikkek() {
  if (!existsSync(ARTICLES_DIR)) return [];
  return readdirSync(ARTICLES_DIR).filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json'))
    .map(f => ({ path: join(ARTICLES_DIR, f), data: olvas(join(ARTICLES_DIR, f)) }))
    .filter(c => c.data?._meta?.status === 'published' && c.data._meta.slug && !c.data._meta.csalas)
    .map(c => ({ ...c, slug: c.data._meta.slug, meta: c.data._meta, md: torzsBol(c.data.article_markdown) }));
}

function ir(c) {
  if (DRY) return;
  writeFileSync(c.path, JSON.stringify(c.data, null, 2), 'utf-8');
}

async function bing(metodus, params) {
  const q = new URLSearchParams({ siteUrl: SITE, ...params, apikey: process.env.BING_WM_API_KEY });
  const r = await fetch(`${BING}${metodus}?${q}`, { signal: AbortSignal.timeout(30000) });
  const j = await r.json().catch(() => null);
  if (!r.ok || !Array.isArray(j?.d)) throw new Error(`${metodus}: HTTP ${r.status}`);
  return j.d;
}

// GOOGLE-KERESŐJAVASLATOK (user 12-02: „de a google trend is benne van?”) — ugyanaz, mint a 2. részben
// (agents/seo/agent.js keresesekLeker): ingyenes, kulcs nélküli; 1–2 mag a cikk kulcsszavaiból / címéből;
// hiba (403/429/hálózat) → a futás hátralevő részében kihagyjuk, a cikk a Bing-szavakkal megy tovább.
const GOOGLE = { be: true, hiba: '', lekert: 0 };
async function googleLeker(c, b, teljesSzoveg) {
  if (!GOOGLE.be) return [];
  const magok = javaslatMagok({ keywords: c.meta.seo?.keywords, cim: b.cim });
  if (!magok.length) return [];
  if (GOOGLE.lekert++) await new Promise(r => setTimeout(r, 1000));
  try {
    const r = await googleJavaslatok(magok, { hatarido: Date.now() + 30000 });
    if (r.hiba) { GOOGLE.be = false; GOOGLE.hiba = r.hiba; return []; }
    return hasznosKeresesek(r.talalat, teljesSzoveg);
  } catch (e) { GOOGLE.be = false; GOOGLE.hiba = String(e.message).slice(0, 60); return []; }
}

/** Új cím + leírás egy oldalra: 1 hívás + legfeljebb 1 újrapróba a kapu-hibákkal. */
async function optimalizal(c, elo, keresesek) {
  const b = seoBemenet(c.data.article_markdown || '');
  let hibak = [], koltseg = 0, utolso = null;
  for (let kor = 1; kor <= 2; kor++) {
    let r;
    try { r = await ask(seoPrompt(b, { hibak, regi: elo, keresesek, keresesCimke: BING_CIMKE }), { agentName: AGENT_NAME, systemPrompt: SYSTEM, maxTokens: 1500, jsonMode: true }); }
    catch (e) { console.log(`   ⚠️ AI-hiba: ${String(e.message).slice(0, 100)}`); return { ok: null, koltseg }; }
    koltseg += r?.costUsd || 0;
    const v = seoValasz(r?.text);
    if (!v) continue;
    const cim = toUS(v.seo_title).text, leiras = toUS(v.meta_description).text;
    hibak = seoKapuk({ cim, leiras, cikkMd: c.md, regiCim: elo.cim, regiLeiras: elo.leiras })
      .concat(cimEgyediKapu(cim, cikkek().filter(x => x.slug !== c.slug).map(x => x.meta.seo?.seo_title).filter(Boolean)));
    utolso = { cim, leiras };
    if (!hibak.length) return { ok: true, cim, leiras, koltseg };
  }
  return { ok: false, ...(utolso || {}), hibak, koltseg };
}

async function main() {
  const most = Date.now();
  if (!HETI && !DRY) { console.log('Használat: --heti | --dry [--no-ai] [--nem-var-fejre]'); return; }
  console.log(`🔎 KERESŐ-CÍM (SEO 4. rész) — ${DRY ? 'PRÓBA (fájlt nem ír)' : 'heti futás'} · ${isoHet(most)}`);

  if (!KERESO_CIM_BE && !DRY) { console.log('   kikapcsolva (core/kereso-cim.js KERESO_CIM_BE=false)'); orszemIr({ eredmeny: 'kikapcsolva' }); return; }
  if (!DRY && olvas(ORSZEM_UT)?.utolso_het === isoHet(most)) { console.log('   ezen a héten már lefutott'); orszemIr({ eredmeny: 'már volt a héten' }); return; }
  if (!process.env.BING_WM_API_KEY) { console.log('⚠️ BING_WM_API_KEY hiányzik'); orszemIr({ eredmeny: 'Bing-kulcs hiányzik' }); return; }

  let rows;
  try { rows = await bing('GetPageStats', {}); }
  catch (e) { console.log(`⚠️ Bing-hiba: ${String(e.message).slice(0, 100)} — a hét nem számít lefutottnak`); orszemIr({ eredmeny: 'Bing-hiba' }); return; }
  const a = ablak(rows);
  console.log(`   Bing-ablak: ${new Date(a.tol).toISOString().slice(0, 10)} … ${new Date(a.ig).toISOString().slice(0, 10)} (${a.hetVegek.length} hét)`);

  const lista = cikkek();

  // (1) körök ellenőrzése a MOSTANI szövegen + a lejárt mérések visszamérése
  const ert = { marad: [], vissza: 0, bizonytalan: 0 };
  for (const c of lista) {
    if (!c.meta.kereso?.korok?.length) continue;
    let valtozott = korEllenorzes(c.meta.kereso, c.md, { most }).valtozott;
    const k = eloKor(c.meta.kereso);
    if (k?.statusz === 'meres') {
      const r = ertekel(k, rows, { most, slug: c.slug });
      if (r.dontes !== 'var') {
        k.statusz = r.dontes; k.ertekeles = r.ertekeles; valtozott = true;
        if (r.dontes === 'marad') ert.marad.push({ slug: c.slug, regi: k.alap?.arany || 0, uj: r.ertekeles.arany }); else ert.vissza++;
        if (r.ertekeles.ok) ert.bizonytalan++;
        console.log(`   ${r.dontes === 'marad' ? '✅ marad' : '↩️ visszaállítva'}: ${c.slug} (${pct(k.alap?.arany || 0)} → ${pct(r.ertekeles.arany)})${r.ertekeles.ok ? ' · ' + r.ertekeles.ok : ''}`);
      }
    }
    if (valtozott) ir(c);
  }

  // (2) új jelöltek — legfeljebb HETI_MAX csere; kapu-bukásnál a következő jön
  const jel = jeloltek(rows, lista, { most, fiatalFejIs: FIATAL_IS });
  console.log(`   jelölt: ${jel.length}${jel.length ? '' : ' (nincs olyan oldal, amelynek mért, végig élő feje az átlag alatt kattint)'}`);
  const csere = [];
  let koltseg = 0, probalt = 0, valaszNelkul = 0;
  for (const j of jel) {
    if (csere.length >= HETI_MAX || (DRY && jel.indexOf(j) >= HETI_MAX)) break;
    if (PERC && Date.now() - INDULAS > PERC * 60000) { console.log(`   ⏱️ ${PERC} perces keret letelt`); break; }
    const c = lista.find(x => x.slug === j.slug);
    const b = seoBemenet(c.data.article_markdown || '');
    const elo = keresoFejOsszes(c.meta, { lang: 'en', cikkMd: c.md, be: true }) || { cim: b.cim, leiras: b.alcim };
    let qrows = [];
    try { qrows = await bing('GetPageQueryStats', { page: `${SITE}article/${j.slug}` }); }
    catch (e) { console.log(`   ⚠️ keresőszavak nem jöttek (${String(e.message).slice(0, 60)}) — nélkülük megy`); }
    const teljesSzoveg = [b.cim, b.alcim, c.md].join(' ');
    const bingSzavak = bingKeresesek(qrows, a, teljesSzoveg);
    const googleSzavak = await googleLeker(c, b, teljesSzoveg);
    const keresesek = kevertKeresesek(bingSzavak, googleSzavak);
    console.log(`\n   • ${j.slug}\n     Bing 4 hét: ${j.megj} megjelenés, ${j.katt} kattintás (${pct(j.arany)}), átl. helyezés ${j.poz}`);
    console.log(`     mostani cím:   ${elo.cim}\n     mostani leírás: ${elo.leiras}`);
    console.log(`     Bing-keresések: ${bingSzavak.slice(0, 6).join(' · ') || '—'}`);
    console.log(`     Google-javaslatok: ${googleSzavak.slice(0, 6).join(' · ') || (GOOGLE.hiba ? 'kiesett (' + GOOGLE.hiba + ')' : '—')}`);
    if (NO_AI) continue;
    const r = await optimalizal(c, elo, keresesek);
    probalt++; if (r.ok === null) valaszNelkul++;
    koltseg += r.koltseg;
    if (!r.ok) { console.log(`     ⏭️ nincs új cím (${r.ok === null ? 'válasz nélkül' : 'minőségkapu: ' + (r.hibak || []).map(h => h.split(':')[0]).join(', ')}) — a következő jelölt jön`); continue; }
    console.log(`     ÚJ cím:   ${r.cim}\n     ÚJ leírás: ${r.leiras}`);
    const kor = ujKor({ cim: r.cim, leiras: r.leiras, cikkMd: c.md, at: new Date().toISOString(),
      alap: { tol: new Date(a.tol).toISOString().slice(0, 10), ig: new Date(a.ig).toISOString().slice(0, 10), megj: j.megj, katt: j.katt, arany: j.arany, poz: j.poz } });
    c.meta.kereso = { korok: [...(c.meta.kereso?.korok || []), kor] };
    ir(c);
    csere.push({ slug: j.slug, cim: r.cim });
  }

  console.log(`\n   ✔ ${csere.length} ${DRY ? "javaslat (próba: semmi nem íródott ki)" : "csere"} · visszamérve: ${ert.marad.length} marad, ${ert.vissza} visszaállítva · költés $${koltseg.toFixed(4)}`);
  const he = DRY ? { eredmeny: 'lefutott', lefutott: true } : hetEredmeny({ probalt, valaszNelkul, csere: csere.length });
  if (!he.lefutott) console.log(`   ⚠️ az AI ${probalt} jelöltből egyikre sem válaszolt — a hét nyitva marad, a következő futás újrapróbálja`);
  orszemIr({ ...he, csere, ertekeles: (ert.marad.length || ert.vissza) ? ert : null });
}

main().catch(e => { console.error('💥 KRITIKUS HIBA:', e); try { orszemIr({ eredmeny: 'futási hiba' }); } catch { /* */ } process.exit(0); });
