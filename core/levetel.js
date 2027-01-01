// ===================================================================
// EGY CIKK LEVÉTELE — EGY HELYEN (2027-01-01)
// ===================================================================
// User (12-31): „az összes átirányítást tüntessük el”; (01-01): „de örülnék, ha nem lenne duplikáció”.
//
// MI VOLT A HIBA: a két összevonó automata (core/hir-kettos.js, core/utmutato-osszevonas.js) a régi átirányítás-listába
// (slug-history.json) írta a megszűnt címet. 12-31 óta onnan nem készül átirányítás → a régi cím sima 404 lett volna, a
// cím nem került az ismétlés-őr listájára (újra megíródhatott), a Telegram-üzenet pedig nem létező átirányítást ígért.
//
// SZABÁLY: cikk CSAK ezen a függvényen át kerül le géppel. Amit megtesz:
//   1. a cikk és a fordítása a content/withdrawn mappába kerül (visszahozható);
//   2. a cím a törölt címek listájára (410-es válasz + nem íródik újra), a rá mutató régi bejegyzések átkötve;
//   3. a témája „removed”, a keresőcím-fordítása és az elakadás-doboza törölve;
//   4. a többi cikk ráhivatkozó linkje a megmaradó cikkre mutat.
// Hálózat és AI nincs. A hívó dönt, mi kerül le; ez a modul csak végrehajt.
// ===================================================================
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, renameSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { utmutatoE } from './guide-kind.js';
import { frissPoszt } from './friss-poszt.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const olv = p => JSON.parse(readFileSync(p, 'utf-8'));
/** Írás a fájl meglévő sorvégével és záró üres sorával. */
function irSzoveg(p, uj) {
  const regi = existsSync(p) ? readFileSync(p, 'utf-8') : '\n';
  let s = uj.replace(/\r\n/g, '\n').replace(/\n+$/, '') + (/\n$/.test(regi) ? '\n' : '');
  if (regi.includes('\r\n')) s = s.replace(/\n/g, '\r\n');
  if (s !== regi) writeFileSync(p, s, 'utf-8');
}
const irJson = (p, o) => irSzoveg(p, JSON.stringify(o, null, 2));

/** A törölt címek adatfájlja → { fej, lista }; értelmezhetetlen fájlnál hibát dob (inkább ne vegyünk le semmit). */
export function toroltAdat(szoveg) {
  const s = String(szoveg).replace(/\r\n/g, '\n');
  const m = s.match(/^([\s\S]*?export const TOROLT = )(\{[\s\S]*\});\s*$/);
  if (!m) throw new Error('a torolt-cimek-adat.js nem értelmezhető');
  return { fej: m[1], lista: JSON.parse(m[2]) };
}

/**
 * Levesz egy élő cikket. `utod` = a megmaradó cikk slugja (vagy null).
 * @returns {{slug:string, cim:string, fajl:string}}
 */
export function levetel({ root = ROOT, slug, utod = null, utodFajl = null }) {
  const AD = join(root, 'content', 'articles');
  const cikkek = readdirSync(AD).filter(f => f.endsWith('.json'));
  const fajl = cikkek.find(f => { try { return olv(join(AD, f))._meta?.slug === slug; } catch { return false; } });
  if (!fajl) throw new Error('nincs ilyen élő cikk: ' + slug);
  if (utod === slug) throw new Error('a cikk nem lehet a saját utódja: ' + slug);
  const j = olv(join(AD, fajl));
  const cim = ((String(j.article_markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1]) || slug;

  if (frissPoszt(j._meta)) console.warn(`⚠️ FRISS POSZT MUTAT RÁ: ${slug} — a Facebook-poszt linkjét át kell írni, különben 410-re visz`);

  // 1. a címlista ELŐBB íródik ki: félbeszakadt futásból se maradjon gazdátlan cím
  const tp = join(root, 'core', 'torolt-cimek-adat.js');
  const { fej, lista } = toroltAdat(readFileSync(tp, 'utf-8'));
  const hova = utod ? 'article/' + utod : utmutatoE(fajl, j) ? 'guides' : 'archive';
  for (const x of Object.values(lista)) if (x.hova === 'article/' + slug) x.hova = hova;
  lista[slug] = { cim, hova };
  irSzoveg(tp, fej + JSON.stringify(lista, null, 1) + ';\n');
  const hp = join(root, 'content', 'slug-history.json');
  if (existsSync(hp)) {
    const h = olv(hp);
    for (const k of Object.keys(h)) if (h[k] === slug) { if (utod) h[k] = utod; else delete h[k]; }
    irJson(hp, h);
  }

  // 2. a fájlok félre
  for (const [honnan, ide] of [['articles', 'withdrawn'], ['translations', 'withdrawn/translations']]) {
    const p = join(root, 'content', honnan, fajl), d = join(root, 'content', ide);
    if (existsSync(p)) { mkdirSync(d, { recursive: true }); renameSync(p, join(d, fajl)); }
  }
  for (const d of ['elakadas', 'kitoltheto']) { const p = join(root, 'content', d, slug + '.json'); if (existsSync(p)) unlinkSync(p); }

  // 3. téma + keresőcím
  const gp = join(root, 'guides', 'guide-topics.json');
  if (existsSync(gp)) {
    const g = olv(gp), id = j._meta?.guide_topic_id;
    for (const t of g.topics || []) if (id && t.id === id) t.status = 'removed';
    irJson(gp, g);
  }
  const sp = join(root, 'content', 'seo-forditas.json');
  if (existsSync(sp)) { const s = olv(sp); if (s[slug]) { delete s[slug]; irJson(sp, s); } }

  // 4. hivatkozások a megmaradóra
  if (utod) {
    const rx = new RegExp(`/article/${slug}(?![\\w-])`, 'g');
    const helyek = [gp];
    for (const d of ['articles', 'translations']) { const dir = join(root, 'content', d); if (existsSync(dir)) helyek.push(...readdirSync(dir).filter(f => f.endsWith('.json')).map(f => join(dir, f))); }
    for (const p of helyek) {
      if (!existsSync(p)) continue;
      const regi = readFileSync(p, 'utf-8');
      let uj = regi.replace(rx, `/article/${utod}`);
      if (utodFajl) uj = uj.replaceAll(fajl, utodFajl);
      if (uj !== regi) writeFileSync(p, uj, 'utf-8');
    }
  }
  return { slug, cim, fajl };
}

export default { levetel, toroltAdat };
