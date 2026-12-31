// ===================================================================
// „✓ ELLENŐRIZVE” SOR A CIKKFEJLÉCBEN (2026-12-31)
// ===================================================================
// User: „amiket leellenőriztünk cikkeket, akkor írjuk oda, hogy leellenőrizve, és legyen ott az írói álnevem.”
//
// CSAK az a cikk kapja, amit TELJES egészében összevetettünk a hivatalos forrással: ezt az `_meta.ellenorizve_at`
// (ÉÉÉÉ-HH-NN) mondja ki, kézi ellenőrzés után kézzel írjuk be. A gépi kapuk (fact_verified_at, ai_review) NEM ide valók.
// Ha a szöveg az ellenőrzés UTÁN változik (felújító, tény-ellenőrző), vagy gyanú van rajta, a sor magától eltűnik.
//
// ⚠️ A sor azt állítja, amit tettünk („a hivatalos forrás alapján ellenőrizve”), és külön, hogy ki a szerkesztő.
// NEM állítja, hogy ember olvasta el vagy írta: az MI-jelölés mellette marad (EU AI Act, core/ai-disclosure.test.js).
// ===================================================================
//
// JELÖLÉS: node core/ellenorizve.js --jelol <slug> [<slug>…]   → a mai nap kerül a cikkekbe, a sor a következő buildtől kint van.
// ŐR: ha egy cikk feljegyzése (manual_fix_note) forrás szerinti átírást mond, de a jelölés hiányzik, a teszt elbukik.
// ===================================================================
import { readFileSync, writeFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { napja } from './sitemap-lastmod.js';

export const SZERKESZTO = 'Sam Calder';

const SZOVEG = Object.freeze({
  en: { ell: 'Checked against official sources', szerk: 'Editor' },
  hu: { ell: 'Ellenőrizve a hivatalos forrás alapján', szerk: 'Szerkesztő' },
  es: { ell: 'Comprobado con fuentes oficiales', szerk: 'Editor' }
});

/** Az ellenőrzés napja (ÉÉÉÉ-HH-NN), vagy null, ha nincs, gyanús, vagy a szöveg azóta változott. */
export function ellenorizveNap(meta) {
  const m = meta || {};
  const nap = napja(m.ellenorizve_at);
  if (!nap || m.fact_check_flag) return null;
  const kesobbi = [m.published_at, m.howto_upgraded_at, m.fresh_updated_at, m.elakadas_at, m.fact_checked_at].map(napja).filter(Boolean).sort().pop();
  return kesobbi && kesobbi > nap ? null : nap;
}

/** A fejléc-sor HTML-je ('' ha nincs nap). A nap az ellenorizveNap()-ból jön; a dátumot a hívó formázza a lap nyelvén. */
export function ellenorizveSor(nap, nyelv, datum) {
  if (!nap) return '';
  const s = SZOVEG[nyelv] || SZOVEG.en;
  return `<p class="ellenorizve"><span aria-hidden="true">✓</span> ${s.ell} · <time datetime="${nap}">${datum(nap)}</time> · ${s.szerk}: ${SZERKESZTO}</p>`;
}

/** A KÉSZ lapok: a sor a lap nyelvén áll-e (12-31: az első változat a magyar lapra angolul írta ki). Lelet vagy null. */
export function ellenorizveNyelvHiba(lapok) {
  const rossz = [];
  for (const { f, h } of lapok) {
    const sor = String(h).match(/<p class="ellenorizve">[\s\S]*?<\/p>/)?.[0];
    if (!sor) continue;
    const ny = /^(hu|es)\//.exec(f)?.[1] || 'en';
    if (!sor.includes(SZOVEG[ny].ell)) rossz.push(f);
  }
  return rossz.length ? { code: 'ELLENORIZVE_NYELV', uzenet: `✓ ${rossz.length} lapon rossz nyelven áll az „Ellenőrizve” sor, pl. ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 10), db: rossz.length } : null;
}

/** A feljegyzés szerint a TELJES cikket a hivatalos forrás alapján írtuk át (nem csak egy mondatot javítottunk)? */
const TELJES_ATNEZES = /^(\d{4}-)?(\d\d-\d\d:?)?\s*(\d{4}-\d\d-\d\d:?\s*)?(rewritten (from|with honest title)|kézzel átírva|forrásból újraírva|az útmutató a (gyártó )?hivatalos|(a )?hivatalos súgó (alapján|szerint))/i;
export function hianyzoJeloles(meta) {
  const m = meta || {};
  const nap = String(m.manual_fix_note || '').match(/^\d{4}-\d\d-\d\d/)?.[0] || napja(m.fact_checked_at);
  return TELJES_ATNEZES.test(String(m.manual_fix_note || '')) && nap >= '2026-12-28' && !m.ellenorizve_at;
}

function jelol(slugok) {
  const D = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'articles');
  const kell = new Set(slugok), ma = new Date().toISOString().slice(0, 10);
  for (const f of readdirSync(D).filter(x => x.startsWith('ARTICLE_'))) {
    const t = readFileSync(join(D, f), 'utf-8'), j = JSON.parse(t);
    if (!kell.delete(j._meta?.slug)) continue;
    j._meta.ellenorizve_at = ma;
    let ki = JSON.stringify(j, null, 2) + (t.endsWith('\n') ? '\n' : '');
    if (t.includes('\r\n')) ki = ki.replace(/\n/g, '\r\n');
    writeFileSync(join(D, f), ki, 'utf-8');
    console.log(ellenorizveNap(j._meta) ? '✓ ' + j._meta.slug : '⚠️ jelölve, de nem látszik (gyanú vagy későbbi módosítás): ' + j._meta.slug);
  }
  for (const s of kell) { console.log('❌ nincs ilyen cikk: ' + s); process.exitCode = 1; }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const i = process.argv.indexOf('--jelol');
  if (i < 0 || !process.argv[i + 1]) { console.log('Használat: node core/ellenorizve.js --jelol <slug> [<slug>…]'); process.exitCode = 1; }
  else jelol(process.argv.slice(i + 1));
}

export default { SZERKESZTO, ellenorizveNap, ellenorizveSor };
