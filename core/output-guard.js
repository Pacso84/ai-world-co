// ===================================================================
// KIMENET-ŐR (2026-09-12) — a friss build ellenőrzése, a deploy ELŐTT
// ===================================================================
// MIÉRT: a kiépített lapokat néző ellenőrzések (paritás, szövegbeli linkek,
// „In short"-doboz, közép-doboz) eddig CSAK tesztként léteztek — és kiderült,
// hogy friss kimenetet sehol nem láttak. A CI-ban a tesztek a build ELŐTT
// futnak (a `website/public/` gitignore-os, tehát nincs), helyben pedig egy
// befagyott, napokkal korábbi build van. A „96/96 zöld" így a kimenet-őrökre
// nézve üres igazság volt. Részletek: core/built-output.js.
//
// EZ A LÉPÉS a CI-ban a „Weboldal build" UTÁN fut (`|| true`, a kiadást nem
// állítja meg), és a leletet a `memory/output-guard.json`-ba írja — onnan a
// napi riport olvassa. „Az őrszem csak akkor őr, ha odaszól, ahol a user néz."
//
// A döntések TISZTA függvényekben vannak (kimenetEllenorzes), lemez nélkül,
// így a teszt kitalált és valódi lapokon is futtatja őket.
// ===================================================================

import { paritasElemzes, isUtmutatoLap } from './template-parity.js';

/** A szövegbeli linkek plafonja. A website/build.js GUIDE_LINK_MAX-szal egyezik
 *  (user-döntés: MARAD 2) — a teszt forrásból ellenőrzi az egyezést. */
export const LINK_MAX = 2;
/** Egy útmutatóban legfeljebb ennyi közép-doboz lehet (09-11 óta kettő). */
export const MIDREAD_MAX = 2;

/**
 * @param {{f:string, h:string}[]} lapok  kiépített cikk-lapok (fájlnév + HTML)
 * @returns {{ hir:number, utmutato:number, problems:object[], megjavult:string[] }}
 */
export function kimenetEllenorzes(lapok) {
  const problems = [];
  const par = paritasElemzes(lapok.map(x => x.h));

  if (!par.elegendo) {
    problems.push({ code: 'KEVES_LAP', uzenet: `túl kevés lap az összevetéshez (${par.hir} hír, ${par.utmutato} útmutató)` });
  }
  if (par.ismeretlenHir.length) {
    problems.push({ code: 'PARITAS_CSAK_HIR', uzenet: 'csak a hírben van, az útmutatóban nincs: ' + par.ismeretlenHir.join(', '), elemek: par.ismeretlenHir });
  }
  if (par.ismeretlenUtm.length) {
    problems.push({ code: 'PARITAS_CSAK_UTMUTATO', uzenet: 'nem műfaji elem csak az útmutatóban: ' + par.ismeretlenUtm.join(', '), elemek: par.ismeretlenUtm });
  }
  if (par.ismeretlenTag.length) {
    problems.push({ code: 'PARITAS_TAG', uzenet: 'meg nem magyarázott tag-eltérés: <' + par.ismeretlenTag.join('>, <') + '>', elemek: par.ismeretlenTag });
  }

  const tullepo = [], hubra = [], csupasz = [], tulSokDoboz = [], ugyanaz = [];
  for (const { f, h } of lapok) {
    const linkek = [...String(h).matchAll(/<a class="guide-link" href="([^"]+)"/g)].map(m => m[1]);
    if (linkek.length > LINK_MAX) tullepo.push(f);
    if (!isUtmutatoLap(h)) continue;
    // útmutatóból a /tools gyűjtő mérhetően zsákutca (40 nap: 7 oldalletöltés)
    if (linkek.some(u => /\/tools(#|$)/.test(u))) hubra.push(f);
    // az „In short" doboz csupasz idézetblokként (a 09-12-i javítás előtti állapot)
    const i = h.indexOf('<div class="g-intro">');
    if (i >= 0 && /^\s*<blockquote>/.test(h.slice(i + '<div class="g-intro">'.length))) csupasz.push(f);
    // közép-dobozok száma és célpontja
    const dobozok = [...h.matchAll(/<aside class="midread">([\s\S]*?)<\/aside>/g)];
    if (dobozok.length > MIDREAD_MAX) tulSokDoboz.push(f);
    const celok = dobozok.map(d => (/href="([^"]+)"/.exec(d[1]) || [])[1]).filter(Boolean);
    if (celok.length === 2 && celok[0] === celok[1]) ugyanaz.push(f);
  }
  const jelent = (lista, code, szoveg) => {
    if (lista.length) problems.push({ code, uzenet: `${lista.length} lap: ${szoveg}`, pelda: lista.slice(0, 3) });
  };
  jelent(tullepo, 'LINK_PLAFON', `${LINK_MAX}-nél több szövegbeli link`);
  jelent(hubra, 'UTMUTATO_HUB_LINK', 'útmutatóból a /tools gyűjtőre visz a szövegbeli link');
  jelent(csupasz, 'CSUPASZ_IDEZET', 'az útmutató bevezetője stílus nélküli idézetblokk');
  jelent(tulSokDoboz, 'MIDREAD_TOBB', `${MIDREAD_MAX}-nél több közép-doboz`);
  jelent(ugyanaz, 'MIDREAD_UGYANAZ', 'a két közép-doboz ugyanarra a cikkre mutat');

  return { hir: par.hir, utmutato: par.utmutato, problems, megjavult: par.megjavult };
}

// ------------------------------------------------------------------
// EGY H1 MINDEN LAPON (2026-11-05, Bing: „Az oldalon több <h1> van”, magas; user: „többet ne
// ismétlődjön meg, főleg a főcím hibái!”). A build MINDEN kiépített HTML-lapját nézi (en/hu/es,
// cikk + gyűjtő + menü), nem csak a cikkeket. Kivétel: átirányító lap (meta refresh) és a
// Google tulajdon-igazoló fájl (google*.html). A lelet a lista ELEJÉRE kerül → a Telegram-riport
// első 3 lelete között mindig ott van.
// ------------------------------------------------------------------
export function h1Kivetel(f, h) {
  const nev = String(f).replace(/\\/g, '/').split('/').pop();
  return /^google[0-9a-f]+\.html$/i.test(nev) || (/http-equiv=["']?refresh/i.test(h) && String(h).length < 3000);
}
/** @param {{f:string, h:string}[]} lapok @returns {object|null} H1_NEM_EGY lelet vagy null */
export function h1Ellenorzes(lapok) {
  const rossz = [];
  for (const { f, h } of lapok) {
    if (h1Kivetel(f, h)) continue;
    const n = (String(h).match(/<h1[\s>]/gi) || []).length;
    if (n !== 1) rossz.push(`${f} (${n} H1)`);
  }
  return rossz.length
    ? { code: 'H1_NEM_EGY', uzenet: `🔠 ${rossz.length} lapon nem pontosan 1 főcím (H1) van — Bing-hiba! pl. ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 10), db: rossz.length }
    : null;
}

// ------------------------------------------------------------------
// 🖼️ IMG ALT (2026-11-06): a Bing „<img> ALT nélkül” jelzése a /trending lapon jött (a képek alt=""
// mellett mentek ki). Minden kiépített lapon minden <img>-nek NEM ÜRES alt kell. A <script> tartalma
// nem számít (abban sablon-szöveg lehet, nem kép). Ugyanaz a kivétel, mint a H1-nél.
// ------------------------------------------------------------------
/** @param {{f:string, h:string}[]} lapok @returns {object|null} IMG_ALT_HIANY lelet vagy null */
export function altEllenorzes(lapok) {
  const rossz = [];
  for (const { f, h } of lapok) {
    if (h1Kivetel(f, h)) continue;
    const tiszta = String(h).replace(/<script\b[\s\S]*?<\/script>/gi, '');
    const n = (tiszta.match(/<img\b[^>]*>/gi) || [])
      .filter(m => !/\balt\s*=\s*(?:"[^"]*[^"\s][^"]*"|'[^']*[^'\s][^']*'|[^\s"'>]+)/i.test(m)).length;
    if (n) rossz.push(`${f} (${n} kép)`);
  }
  return rossz.length
    ? { code: 'IMG_ALT_HIANY', uzenet: `🖼️ ${rossz.length} lapon van ALT nélküli (vagy üres ALT-ú) kép — Bing-jelzés! pl. ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 10), db: rossz.length }
    : null;
}

// ------------------------------------------------------------------
// 🔎 SEO-FEJ (2026-11-25): az SEO-agent meta-leírása július óta NEM jutott ki egyetlen oldalra sem
// (a build más mezőnevet olvasott), és minden „működött”. Ez a lánc VÉGÉT nézi: ha egy cikknek élő
// keresőcíme van, a kiépített lap <title>-jében és meta-leírásában pontosan annak kell lennie.
// Az escape a build escapeHtml-jével AZONOS (& < > ").
// ------------------------------------------------------------------
const seoEsc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** @param {{f:string, h:string}[]} lapok @param {Map<string,{titleTag:string, metaDesc:string}>} elvart @returns {object|null} SEO_FEJ_ELTER lelet vagy null */
export function seoFejEllenorzes(lapok, elvart) {
  if (!elvart || !elvart.size) return null;
  const rossz = [];
  for (const { f, h } of lapok) {
    const e = elvart.get(String(f).replace(/\.html$/, ''));
    if (!e) continue;
    const cim = (String(h).match(/<title>([^<]*)<\/title>/) || [])[1];
    const leiras = (String(h).match(/<meta name="description" content="([^"]*)">/) || [])[1];
    if (cim !== seoEsc(e.titleTag) || leiras !== seoEsc(e.metaDesc)) rossz.push(f);
  }
  return rossz.length
    ? { code: 'SEO_FEJ_ELTER', uzenet: `🔎 ${rossz.length} cikkoldalon nem az SEO-agent címe/leírása van kint — a keresőoptimalizálás nem jut ki! pl. ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 10), db: rossz.length }
    : null;
}

// ------------------------------------------------------------------
// CLI — csak közvetlen futtatáskor (a CI-lépés hívja). Importkor nem fut.
// ------------------------------------------------------------------
/** Közvetlenül futtatták-e a modult? Külön függvény, hogy tesztelhető legyen:
 *  ha importkor lefutna, a `process.exit(0)` a TESZTET is zölden lelőné. */
// ------------------------------------------------------------------
// 📘 CSOMAG-SZÁMOK ÉS -NYELV (2026-12-10). Egy külső átnézés a /packs lapon „számszaki ellentmondást” látott:
// a 8 témacsomag összesen 190 útmutató, a gyűjtemény 370 — és a kártyája azt írta: „All eight packs in one file”.
// GYÖKÉROK: a gyűjtemény NEM a nyolc csomag összege (core/ebook-pack.js valogat 'all': a témánkénti DB_MINI
// után körbe-körbe mélyít DB_NAGY-ig), a szöveg viszont egyenlőséget állított. Az őr: ha a gyűjtemény száma ≠ a
// témacsomagok összege, a gyűjtemény-kártya ígérete mondja ki a témánkénti plafont (a DB_MINI számot).
// 2. eset: a magyar útmutatók alján „…(20 útmutató, ingyenes, nyomtatható PDF)” állt magyar címmel, holott
// magyar PDF nincs (a /hu/packs is ezt mondja) → magyar PDF hiányában a hu csomag-sor nevezze meg a nyelvet.
// ------------------------------------------------------------------
/** @param {{f:string, h:string}[]} lapok @param {{dbMini:number, huPdf:boolean}} o @returns {object[]} leletek */
export function csomagEllenorzes(lapok, { dbMini, huPdf = false }) {
  const szam = [], nyelv = [];
  const db = k => Number((/<p class="packs__meta">(\d+)/.exec(k) || [])[1] || 0);
  for (const { f, h } of lapok) {
    if (/^(?:(?:hu|es)\/)?packs\.html$/.test(f)) {
      const kartyak = [...String(h).matchAll(/<article class="packs__item( packs__item--big)?">([\s\S]*?)<\/article>/g)];
      const nagy = kartyak.find(k => k[1]);
      if (!nagy) continue;
      const ossz = kartyak.filter(k => !k[1]).reduce((s, k) => s + db(k[2]), 0);
      const igeret = (/<p class="packs__promise">([\s\S]*?)<\/p>/.exec(nagy[2]) || [])[1] || '';
      if (db(nagy[2]) !== ossz && !new RegExp(`(^|\\D)${dbMini}(\\D|$)`).test(igeret)) szam.push(`${f} (${db(nagy[2])} ≠ ${ossz})`);
    }
    if (!huPdf && f.startsWith('hu/')) {
      const sor = (/<p class="pack-foot">[\s\S]*?<\/p>/.exec(String(h)) || [])[0];
      if (sor && !/angol/i.test(sor)) nyelv.push(f);
    }
  }
  const out = [];
  if (szam.length) out.push({ code: 'CSOMAG_GYUJTEMENY_SZAM', uzenet: `📘 a /packs gyűjtemény-kártyája nem mondja ki, hogy több, mint a témacsomagok összege: ${szam.join(', ')}`, pelda: szam });
  if (nyelv.length) out.push({ code: 'CSOMAG_NYELV_HU', uzenet: `📘 ${nyelv.length} magyar lapon a csomag-sor nem mondja, hogy a PDF angol/spanyol (magyar PDF nincs), pl. ${nyelv.slice(0, 3).join(', ')}`, pelda: nyelv.slice(0, 10), db: nyelv.length });
  return out;
}

// ------------------------------------------------------------------
// 🔥 /trending FEJLÉC (2026-12-10, külső átnézés): a vezetőszöveg „naponta egy” tételt ígért, a lapon viszont
// egy napon 6 „Trending again” elem állt — a régi útmutatók visszatérését a fejléc nem magyarázta. Az őr: ha a
// kész trend-lapon van újra-felkapott elem, a vezetőszöveg (lh-lead) nevezze meg a jelölést.
// ------------------------------------------------------------------
/** @param {{f:string, h:string}[]} lapok @returns {object|null} TREND_FEJLEC_UJRA lelet vagy null */
export function trendFejlecEllenorzes(lapok) {
  const rossz = [];
  const sima = s => String(s).replace(/<[^>]+>/g, '').replace(/&[a-z#0-9]+;/gi, ' ').toLowerCase();
  for (const { f, h } of lapok) {
    if (!/^(?:(?:hu|es)\/)?trending\.html$/.test(f)) continue;
    const jel = (/<p class="tr-again">([\s\S]*?)<\/p>/.exec(h) || [])[1];
    if (!jel) continue;
    const lead = (/<p class="lh-lead"[^>]*>([\s\S]*?)<\/p>/.exec(h) || [])[1] || '';
    if (!sima(lead).includes(sima(jel).trim())) rossz.push(f);
  }
  return rossz.length
    ? { code: 'TREND_FEJLEC_UJRA', uzenet: `🔥 a /trending fejléce nem magyarázza az „újra felkapott” elemeket: ${rossz.join(', ')}`, pelda: rossz }
    : null;
}

// ------------------------------------------------------------------
// 🪟 SZERKESZTŐABLAK ELRENDEZÉSE (2026-12-21, végső átnézés M2; spec docs/superpowers/specs/2026-12-17-kreator-szerkeszto-design.md
// 10. pont: „a szerkesztőablak a fejléc után, a hirdetés UTÁNA (nem a munkaterületben)”). A user 12-17-én kérte a /video-cutter
// szerkesztőablakát; az AdSense-szabály oldalanként EGY hirdetés, és a munkaterületbe tett hirdetés véletlen kattintást hozna.
// Csak a szerkesztőt adó lapon (#szApp — core/szerkeszto-oldal.js szerkesztoHtml, SZERKESZTO_BE ág) fut; a régi lapon nincs mit nézni.
// Hirdetés nélküli lap (kikapcsolt AdSense-beállítás) nem lelet: a szabály a hirdetés HELYÉRŐL és DARABSZÁMÁRÓL szól.
// ------------------------------------------------------------------
/** Az `id="…"` elem határai (kiegyensúlyozott nyitó/záró tag-számlálással); null, ha nincs vagy nem zárul. */
function elemHatar(h, id) {
  const i = h.indexOf(`id="${id}"`);
  if (i < 0) return null;
  const nyit = h.lastIndexOf('<', i);
  const tag = (h.slice(nyit + 1).match(/^[a-z0-9]+/i) || [])[0];
  if (!tag) return null;
  const re = new RegExp('<(/?)' + tag + '(?=[\\s>])', 'gi');
  re.lastIndex = nyit;
  let mely = 0, m;
  while ((m = re.exec(h))) {
    mely += m[1] ? -1 : 1;
    if (mely === 0) return { start: nyit, end: h.indexOf('>', m.index) + 1 };
  }
  return null;
}
/** @param {{f:string, h:string}[]} lapok @returns {object|null} SZERKESZTO_ELRENDEZES lelet vagy null */
export function szerkesztoElrendezesEllenorzes(lapok) {
  const rossz = [];
  for (const { f, h } of lapok) {
    const s = String(h);
    if (!s.includes('id="szApp"')) continue;
    const app = elemHatar(s, 'szApp'), okok = [];
    if (!app) okok.push('a szerkesztőablak nem zárul');
    else {
      const h1 = s.search(/<h1[\s>]/i);
      if (h1 < 0 || h1 > app.start) okok.push('a fejléc (H1) nem a szerkesztőablak előtt áll');
      const hirdetesek = [...s.matchAll(/<ins\b[^>]*\bclass="adsbygoogle\b/gi)].map(m => m.index);
      if (hirdetesek.length > 1) okok.push(`${hirdetesek.length} hirdetés`);
      if (hirdetesek.some(i => i < app.end)) okok.push('hirdetés a szerkesztőablak előtt vagy benne');
    }
    if (okok.length) rossz.push(`${f} (${okok.join('; ')})`);
  }
  return rossz.length
    ? { code: 'SZERKESZTO_ELRENDEZES', uzenet: `🪟 a videószerkesztő lapján rossz a sorrend (fejléc → szerkesztőablak → EGY hirdetés): ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 10), db: rossz.length }
    : null;
}

export function kozvetlenFuttatas(arg) {
  return Boolean(arg) && String(arg).replace(/\\/g, '/').endsWith('core/output-guard.js');
}
if (kozvetlenFuttatas(process.argv[1])) {
  const { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } = await import('fs');
  const { join, dirname } = await import('path');
  const { fileURLToPath } = await import('url');
  const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
  const PUB = join(ROOT, 'website', 'public', 'article');

  let eredmeny;
  if (!existsSync(PUB)) {
    eredmeny = { hir: 0, utmutato: 0, megjavult: [], problems: [{ code: 'NINCS_KIMENET', uzenet: 'nincs kiépített website/public/article mappa' }] };
  } else {
    const lapok = [];
    for (const f of readdirSync(PUB).filter(x => x.endsWith('.html'))) {
      try { lapok.push({ f, h: readFileSync(join(PUB, f), 'utf-8') }); } catch { /* romlott fájl — a többit nézzük */ }
    }
    eredmeny = kimenetEllenorzes(lapok);   // CSAK az angol lapok (a hu/es külön tömbben megy a SEO-fej őrhöz)
    // 🔎 az élő SEO-keresőcímek (ugyanaz a döntés, mint a buildben: core/seo-kapuk.js keresoFej)
    try {
      const { keresoFej, fejCimEsLeiras } = await import('./seo-kapuk.js');
      const { keresoFejOsszes } = await import('./kereso-cim.js');   // SEO 4. rész: az angol fej heti köre (mint a buildben)
      const { keresoForditott, szotarBetolt } = await import('./seo-forditas.js');
      // SEO 3. rész: a hu/es cikklapok is (f = hu/article/<név>.html → kulcs: hu/article/<slug>)
      const seoLapok = [...lapok];
      for (const nyelv of ['hu', 'es']) {
        const mappa = join(ROOT, 'website', 'public', nyelv, 'article');
        if (!existsSync(mappa)) continue;
        for (const f of readdirSync(mappa).filter(x => x.endsWith('.html'))) {
          try { seoLapok.push({ f: `${nyelv}/article/${f}`, h: readFileSync(join(mappa, f), 'utf-8') }); } catch { /* romlott fájl */ }
        }
      }
      const szotar = szotarBetolt();
      const TRANS = join(ROOT, 'content', 'translations');
      const CIKKEK = join(ROOT, 'content', 'articles');
      const elvart = new Map();
      for (const f of readdirSync(CIKKEK).filter(x => x.startsWith('ARTICLE_') && x.endsWith('.json'))) {
        let d; try { d = JSON.parse(readFileSync(join(CIKKEK, f), 'utf-8')); } catch { continue; }
        if (d?._meta?.status !== 'published' || !d._meta.slug) continue;
        const body = String(d.article_markdown || '').replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
        const enFej = keresoFejOsszes(d._meta, { lang: 'en', cikkMd: body });
        if (enFej) elvart.set(d._meta.slug, fejCimEsLeiras({ title: '', description: '', kereso: enFej }));
        const kereso = keresoFej(d._meta, { lang: 'en', cikkMd: body });   // a 2. rész párja — a hu/es ehhez kötött
        // hu/es: ugyanaz a döntés, mint a build localizeArticle-ben (kapcsoló KI → soha nincs elvárt pár)
        if (kereso) {
          let tr = {}; try { tr = JSON.parse(readFileSync(join(TRANS, f), 'utf-8')); } catch { /* nincs fordítás */ }
          for (const nyelv of ['hu', 'es']) {
            const par = keresoForditott({ enKereso: kereso, enSeo: d._meta.seo, slug: d._meta.slug, nyelv, szotar, vanForditas: typeof tr?.[nyelv] === 'string' && tr[nyelv].trim() !== '' });
            if (par) elvart.set(`${nyelv}/article/${d._meta.slug}`, fejCimEsLeiras({ title: '', description: '', kereso: par }));
          }
        }
      }
      const seo = seoFejEllenorzes(seoLapok, elvart);
      if (seo) eredmeny.problems.unshift(seo);
      eredmeny.seoKeresocim = elvart.size;
    } catch (e) { eredmeny.problems.unshift({ code: 'SEO_FEJ_HIBA', uzenet: `🔎 a keresőcím-őr nem futott le: ${String(e.message).slice(0, 120)}` }); }
  }
  // 🔠 egy H1 MINDEN kiépített lapon (nem csak a cikkeken)
  const PUBLIC = join(ROOT, 'website', 'public');
  if (existsSync(PUBLIC)) {
    const { statSync } = await import('fs');
    const minden = [];
    const jar = d => {
      for (const n of readdirSync(d)) {
        const x = join(d, n);
        let st; try { st = statSync(x); } catch { continue; }
        if (st.isDirectory()) { if (n !== 'assets') jar(x); continue; }
        if (!n.endsWith('.html')) continue;
        try { minden.push({ f: x.slice(PUBLIC.length + 1).replace(/\\/g, '/'), h: readFileSync(x, 'utf-8') }); } catch { /* romlott fájl */ }
      }
    };
    jar(PUBLIC);
    const h1 = h1Ellenorzes(minden);
    eredmeny.lapokOsszesen = minden.length;
    if (h1) eredmeny.problems.unshift(h1);
    const alt = altEllenorzes(minden);
    if (alt) eredmeny.problems.unshift(alt);
    const kot = (await import('./kotojel-egyben.js')).kotojelEllenorzes(minden);   // 🔗 2027-01-01: „AI-” / „t” sortörés a magyar főcímben
    if (kot) eredmeny.problems.unshift(kot);
    const lsz = await import('./lepesszam-igeret.js');   // 🔢 2027-01-01: „négylépéses rutin” öt lépéssel
    const lep = lsz.lepesszamEllenorzes(lsz.cikkekLemezrol(ROOT));
    if (lep) eredmeny.problems.unshift(lep);
    const ell = (await import('./ellenorizve.js')).ellenorizveNyelvHiba(minden);   // ✓ 12-31: az „Ellenőrizve” sor a lap nyelvén
    if (ell) eredmeny.problems.unshift(ell);
    const szerk = szerkesztoElrendezesEllenorzes(minden);   // 🪟 12-21: a /video-cutter szerkesztőablaka (csak a SZERKESZTO_BE ágon van mit nézni)
    if (szerk) eredmeny.problems.unshift(szerk);
    // 🧹 12-08: szöveg-őr — nyers **, árva kettőspont, szóközepi útiterv-vágás, összeragadt címkék
    // (minden en/hu/es cikk- és csalás-lapon; core/szoveg-or.js)
    try {
      const { szovegOrEllenorzes } = await import('./szoveg-or.js');
      const cikkLapok = minden.filter(x => /^(?:(?:hu|es)\/)?(?:article|scams)\//.test(x.f));
      eredmeny.szovegOrLap = cikkLapok.length;
      for (const p of szovegOrEllenorzes(cikkLapok)) eredmeny.problems.unshift(p);
    } catch (e) { eredmeny.problems.unshift({ code: 'SZOVEG_OR_HIBA', uzenet: `🧹 a szöveg-őr nem futott le: ${String(e.message).slice(0, 120)}` }); }
    // 📘 12-10: a /packs gyűjtemény-száma és a magyar csomag-sor nyelve (csomagEllenorzes)
    try {
      const { DB_MINI } = await import('./ebook-pack.js');
      const huPdf = existsSync(join(PUBLIC, 'assets', 'free')) && readdirSync(join(PUBLIC, 'assets', 'free')).some(n => /-hu\.pdf$/.test(n));
      for (const p of csomagEllenorzes(minden, { dbMini: DB_MINI, huPdf })) eredmeny.problems.unshift(p);
      const trend = trendFejlecEllenorzes(minden);   // 🔥 12-10
      if (trend) eredmeny.problems.unshift(trend);
    } catch (e) { eredmeny.problems.unshift({ code: 'CSOMAG_OR_HIBA', uzenet: `📘 a csomag-őr nem futott le: ${String(e.message).slice(0, 120)}` }); }
    // 🚪 12-29: kint lévő cikk, amelynek a címéről átirányítás viszi el az olvasót
    try {
      const { elerhetetlenCikkek } = await import('./torolt-cimek.js');
      const { TOROLT } = await import('./torolt-cimek-adat.js');
      const js = p => { try { return JSON.parse(readFileSync(join(ROOT, p), 'utf-8')); } catch { return {}; } };
      const elok = minden.map(x => x.f.match(/^article\/([^/]+)\.html$/)?.[1]).filter(Boolean)
        .filter(s => { const h = minden.find(x => x.f === `article/${s}.html`).h; return !/http-equiv=["']?refresh/i.test(h); });
      const rossz = elerhetetlenCikkek(elok, [TOROLT, js('content/slug-history.json')]);
      if (rossz.length) eredmeny.problems.unshift({ code: 'CIKK_ELERHETETLEN', uzenet: `🚪 ${rossz.length} kint lévő cikk nem nyitható meg, mert a címe átirányít: ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 10), db: rossz.length });
    } catch (e) { eredmeny.problems.unshift({ code: 'ELERHETO_OR_HIBA', uzenet: `🚪 az elérhetőség-őr nem futott le: ${String(e.message).slice(0, 120)}` }); }
    // 🕳️ 12-29: címből írt hír, vagy 3+ „nem közölték” mondat a kint lévő hírekben
    try {
      const { hianyOr } = await import('./hiany-halmozas.js');
      const D = join(ROOT, 'content', 'articles');
      const cikkek = readdirSync(D).filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json')).map(f => { const a = JSON.parse(readFileSync(join(D, f), 'utf-8')); return { meta: a._meta || {}, md: a.article_markdown }; });
      for (const p of hianyOr(cikkek)) eredmeny.problems.unshift(p);
    } catch (e) { eredmeny.problems.unshift({ code: 'HIANY_OR_HIBA', uzenet: `🕳️ a „nem közölték”-őr nem futott le: ${String(e.message).slice(0, 120)}` }); }
    // 📋 12-10: a megjelent útmutatók 💬-példái — ismeretlen alakú prompt némán kimaradna a Prompt-tárból
    try {
      const { promptFormaEllenorzes } = await import('./prompt-forma-or.js');
      const pf = promptFormaEllenorzes(join(ROOT, 'content', 'articles'));
      if (pf) eredmeny.problems.unshift(pf);
    } catch (e) { eredmeny.problems.unshift({ code: 'PROMPT_FORMA_OR_HIBA', uzenet: `📋 a prompt-forma őr nem futott le: ${String(e.message).slice(0, 120)}` }); }
  }

  console.log('🧩 KIMENET-ŐR (a friss buildön)');
  console.log('─'.repeat(60));
  console.log(`   ${eredmeny.hir} hír és ${eredmeny.utmutato} útmutató átnézve` + (eredmeny.lapokOsszesen ? ` · 🔠 H1: ${eredmeny.lapokOsszesen} lap` : ''));
  if (!eredmeny.problems.length) console.log('   ✅ A két cikk-sablon egyezik, nincs kimeneti visszaesés.');
  else for (const p of eredmeny.problems) console.log(`   ⚠️  [${p.code}] ${p.uzenet}`);
  if (eredmeny.megjavult.length) console.log(`   🔔 megjavult, a FOLYAMATBAN listából törölhető: ${eredmeny.megjavult.join(', ')}`);

  try {
    mkdirSync(join(ROOT, 'memory'), { recursive: true });
    writeFileSync(join(ROOT, 'memory', 'output-guard.json'),
      JSON.stringify({ at: new Date().toISOString(), ...eredmeny }, null, 2), 'utf-8');
  } catch { /* a lelet a naplóban akkor is ott van */ }
  process.exit(0);
}
