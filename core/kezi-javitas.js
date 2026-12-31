// ===================================================================
// KÉZI CIKKJAVÍTÁS — SZABÁLY NÉLKÜL NEM ENGED (2026-12-31, user: „ami hiba van, mindenre legyen szabály … vagy ez legyen automatikus”)
//
// node core/kezi-javitas.js <lista.mjs>          próba, semmit nem ír
// node core/kezi-javitas.js <lista.mjs> --ir     kiírja
// A lista: export default [{ slug, note, hibak: ['KÓD'], en: [[régi, új]…], hu: […], es: […], resz?: true }]
//   resz: true = csak fordítás javul, a cikk nincs teljesen összevetve (a _meta nem változik, „Ellenőrizve” nem jár).
// Minden régi szövegnek PONTOSAN egyszer kell szerepelnie; bármi hiba → egyetlen fájl sem változik.
// ===================================================================
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { hianyzoSzabaly } from './hiba-szabalyok.js';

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
    if (!c.resz && !c.note) hibak.push(`${c.slug}: hiányzik a note`);
    for (const m of ['articles', 'translations']) {
      const ut = join(tartalom, m, f);
      if ((m === 'articles' && c.resz) || (m === 'translations' && !existsSync(ut))) continue;
      const nyers = readFileSync(ut, 'utf-8'), j = JSON.parse(nyers), hol = c.slug.slice(0, 40);
      if (m === 'articles') {
        j.article_markdown = csere(j.article_markdown, c.en, hol + ' en', hibak);
        Object.assign(j._meta, { manual_fix_note: `${most.toISOString().slice(0, 10)}: ${c.note}`, fact_checked_at: most.toISOString(), javitott_hibak: c.hibak });
      } else for (const l of ['hu', 'es']) if (c[l]) j[l] = csere(j[l], c[l], `${hol} ${l}`, hibak);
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
