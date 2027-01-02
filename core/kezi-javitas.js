// ===================================================================
// KÉZI CIKKJAVÍTÁS — SZABÁLY NÉLKÜL NEM ENGED (2026-12-31, user: „ami hiba van, mindenre legyen szabály … vagy ez legyen automatikus”)
//
// node core/kezi-javitas.js <lista.mjs>          próba, semmit nem ír
// node core/kezi-javitas.js <lista.mjs> --ir     kiírja
// A lista: export default [{ slug, note, hibak: ['KÓD'], en: [[régi, új]…], hu: […], es: […], seo, resz?: true }]
//   seo (12-31, kötelező, ha a cikk javul): 'rendben' = elolvastam a keresőcímet és -leírást, egyezik a javított cikkel; vagy
//   csakSeo: true = csak a keresőszöveg javul (a cikk és a „Frissítve” dátum nem).
//   { cim?, leiras? } = az új szöveg, amely a SEO-kapukon is átmegy. A hu/es keresőszöveget a fordító magától újraírja.
//   forrasKi: ['url'] = oda nem illő forrás ki a source_links-ből (az összevonó tévedése).
//   forrasBe: [{url,title}] = az összevetéshez használt hivatalos súgóoldal bekerül az official_sources-ba.
//   apro: true = csak rövidítés (egy sor vagy félmondat ki): a cikk nem „frissült”, ezért a dátumai, a note és a kereső-szöveg nem változnak.
//   resz: true = csak fordítás javul, a cikk nincs teljesen összevetve (a _meta nem változik, „Ellenőrizve” nem jár).
// Minden régi szövegnek PONTOSAN egyszer kell szerepelnie; bármi hiba → egyetlen fájl sem változik.
// ===================================================================
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { hianyzoSzabaly } from './hiba-szabalyok.js';
import { seoKapuk } from './seo-kapuk.js';

const TARTALOM = join(dirname(fileURLToPath(import.meta.url)), '..', 'content');

function csere(szoveg, parok, hol, hibak) {
  let s = String(szoveg || '');
  for (const [regi, uj] of parok || []) {
    const n = s.split(regi).length - 1;
    if (n !== 1) { hibak.push(`${hol}: ${n}× szerepel: ${regi.slice(0, 90)}`); continue; }
    s = s.split(regi).join(uj);
  }
  return s;
}

/** @returns {{ hibak: string[], irando: [string, string][] }} — hiba esetén az irando nem használható. */
export function tervez(lista, { tartalom = TARTALOM, most = new Date() } = {}) {
  const hibak = lista.flatMap(hianyzoSzabaly), irando = [], idx = {};
  for (const f of readdirSync(join(tartalom, 'articles')).filter(f => f.endsWith('.json'))) {
    try { idx[JSON.parse(readFileSync(join(tartalom, 'articles', f), 'utf-8'))._meta.slug] = f; } catch { /* hibás fájl: más őr jelzi */ }
  }
  for (const c of lista) {
    const f = idx[c.slug];
    if (!f) { hibak.push(`${c.slug}: nincs ilyen cikk`); continue; }
    if (c.resz && c.en) hibak.push(`${c.slug}: részleges javítás nem írhat az angolba`);
    if (c.apro && (c.resz || c.csakSeo || c.seo || c.forrasBe || c.forrasKi)) hibak.push(`${c.slug}: az apro tétel csak szöveget rövidíthet`);
    if (c.apro) for (const l of ['en', 'hu', 'es']) for (const [regi, uj] of c[l] || []) if (uj.length >= regi.length) hibak.push(`${c.slug} ${l}: az apro tétel csak rövidíthet: ${uj.slice(0, 60)}`);
    if (!c.resz && !c.apro && !c.csakSeo && !c.note) hibak.push(`${c.slug}: hiányzik a note`);
    if (!c.resz && !c.apro && !(c.seo === 'rendben' || c.seo?.cim || c.seo?.leiras)) hibak.push(`${c.slug}: hiányzik a seo — olvasd el a keresőcímet és -leírást: seo: 'rendben' vagy { cim, leiras }`);
    if (c.csakSeo && (c.en || c.hu || c.es)) hibak.push(`${c.slug}: a csakSeo tétel cikkszöveget nem írhat`);
    for (const m of c.csakSeo ? ['articles'] : ['articles', 'translations']) {
      const ut = join(tartalom, m, f);
      if ((m === 'articles' && c.resz) || (m === 'translations' && !existsSync(ut))) continue;
      const nyers = readFileSync(ut, 'utf-8'), j = JSON.parse(nyers), hol = c.slug.slice(0, 40);
      if (m === 'articles') {
        j.article_markdown = csere(j.article_markdown, c.en, hol + ' en', hibak);
        const s = j._meta.seo;
        if (!c.resz && !c.apro && s?.v === 2 && !s.megtartva && s.eles !== false) {
          if (typeof c.seo === 'object') { if (c.seo.cim) s.seo_title = c.seo.cim; if (c.seo.leiras) s.meta_description = c.seo.leiras; s.optimised_at = most.toISOString(); }
          hibak.push(...seoKapuk({ cim: s.seo_title, leiras: s.meta_description, cikkMd: j.article_markdown }).map(h => `${hol} seo: ${h}`));
        }
        for (const u of c.forrasBe || []) {
          if (!/^https:\/\//.test(u.url || '') || !u.title) { hibak.push(`${hol}: hibás forrás: ${JSON.stringify(u)}`); continue; }
          const l = j._meta.official_sources || [];
          if (!l.some(x => (x.url || x) === u.url)) j._meta.official_sources = [...l, { url: u.url, title: u.title }];
        }
        for (const u of c.forrasKi || []) {
          const l = j._meta.source_links || [];
          if (!l.includes(u) || l.length < 2 || j._meta.source_link === u) hibak.push(`${hol}: nem vehető ki forrás: ${u}`);
          else j._meta.source_links = l.filter(x => x !== u);
        }
        if (!c.csakSeo && !c.apro) Object.assign(j._meta, { manual_fix_note: `${most.toISOString().slice(0, 10)}: ${c.note}`, fact_checked_at: most.toISOString(), javitott_hibak: c.hibak });
      } else for (const l of ['hu', 'es']) if (c[l]?.length) j[l] = csere(j[l], c[l], `${hol} ${l}`, hibak);
      let ki = JSON.stringify(j, null, 2) + (nyers.endsWith('\n') ? '\n' : '');
      if (nyers.includes('\r\n')) ki = ki.replace(/\r?\n/g, '\r\n');
      if (ki !== nyers) irando.push([ut, ki]);
    }
  }
  return { hibak, irando };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { default: lista } = await import(pathToFileURL(process.argv[2]).href);
  const { hibak, irando } = tervez(lista);
  if (hibak.length) { console.log(hibak.map(h => '✗ ' + h).join('\n') + `\n${hibak.length} hiba — semmit nem írtam.`); process.exit(1); }
  const ir = process.argv.includes('--ir');
  if (ir) for (const [u, s] of irando) writeFileSync(u, s);
  console.log(`${lista.length} cikk ${ir ? 'kiírva' : 'rendben (próba)'}`);
}
