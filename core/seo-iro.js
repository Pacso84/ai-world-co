// ===================================================================
// SEO-AGENT v2 — tiszta logika (2026-11-25) — spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md (0.)
// ===================================================================
// User 11-25: „jó lenne optimalizálni az összes mindent amit írtunk! azért volt a seo agent!
// nem azért hogy tippeket adjon!” → az agent a TELJES cikkből (nem 700 karakterből) ír
// keresőcímet + meta-leírást; a kapukat a core/seo-kapuk.js adja. Itt: a prompt, a válasz
// értelmezése és a tömeges átírás sorrendje. Az agents/seo/agent.js csak összeköt.
// ===================================================================

import { normal, szavak, OSSZEHASONLITAS_RX, TENY_RX, TILTOTT_RX } from './trend-kutato.js';

const NAP = 86400000;
export const VEDETT_MAX_KOR_NAP = 14;
export const TORZS_MAX = 2500;

const sima = s => String(s || '')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/[*_`#>]/g, '')
  .replace(/\s+/g, ' ')
  .trim();

/** A cikk SEO-szempontból fontos részei a markdownból. */
export function seoBemenet(markdown) {
  const md = String(markdown || '').replace(/\r\n/g, '\n');
  const fm = (md.match(/^---\n([\s\S]*?)\n---\n?/) || [])[1] || '';
  const mezo = k => ((fm.match(new RegExp(`^${k}:\\s*(.*)$`, 'm')) || [])[1] || '').trim().replace(/^["']|["']$/g, '');
  const body = md.replace(/^---\n[\s\S]*?\n---\n?/, '');
  const roviden = sima((body.match(/^>\s*\*\*In short:\*\*\s*(.+)$/m) || [])[1] || '');
  const h2k = [...body.matchAll(/^##\s+(.+)$/gm)].map(m => sima(m[1]));
  const torzs = sima(body.replace(/^#\s+.+$/m, '').replace(/^>\s*\*\*In short:\*\*.*$/m, '')).slice(0, TORZS_MAX);
  return { cim: mezo('title'), alcim: mezo('subtitle'), roviden, h2k, torzs };
}

// ── GOOGLE-KERESŐJAVASLATOK (user 11-25: „de a google trends is kéne. nem?” → „igen”) ──
// A Trends API zárt alfa → helyette a Google automatikus kiegészítése (suggestqueries), amit a
// core/trend-kutato.js googleJavaslatok() már ingyen használ. Cikkenként 1–2 rövid „mag” megy ki,
// a visszajött valódi keresésekből CSAK az marad, amit a cikk TÉNYLEG lefed (minden tartalmas
// szava benne van a cikkben) — különben a cím olyat ígérne, amit a szöveg nem ad (style-guide §3b).
export const MAG_MAX_SZO = 4;
export const KERESES_MAX = 8;

/** Cikkenként legfeljebb 2 lekérdezés-mag: a 2 legrövidebb régi kulcsszó (≤4 szó), ennek híján a cím eleje. */
export function javaslatMagok({ keywords = [], cim = '' } = {}) {
  const lat = new Set(), ki = [];
  for (const k of (Array.isArray(keywords) ? keywords : []).map(normal).filter(Boolean)) {
    if (k.split(' ').length > MAG_MAX_SZO || lat.has(k)) continue;
    lat.add(k); ki.push(k);
  }
  ki.sort((a, b) => a.length - b.length);
  if (ki.length) return ki.slice(0, 2);
  const c = normal(String(cim).replace(/^\s*how\s+to\s+/i, '')).replace(/[^a-z0-9+\-' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return c ? [c.split(' ').slice(0, MAG_MAX_SZO).join(' ')] : [];
}

// Navigációs / helyi keresés (letöltés, belépés, „near me”, egyetlen betűpár mint az „lm”): nem a cikk
// témája, a címbe nem való. 11-26 mintában mérve: „qwen chat download”, „weekend getaways near me”, „gemini notes lm”.
export const NAVIGACIO_RX = /\b(download\w*|apk|log ?in|sign ?(in|up)|near me)\b|\s(?!(ai|go|do|me|up|in|on|to|it|is|us|tv|pc|my|of|or|an|as|at|be|by|no|so|we|uk|id|os)$)[a-z]{2}$/i;

/** Egy szó szerepel-e a cikk szóhalmazában (egyes/többes szám tűréssel). */
const lefedett = (w, h) => h.has(w) || h.has(w + 's') || h.has(w + 'es')
  || (w.endsWith('es') && h.has(w.slice(0, -2))) || (w.endsWith('s') && h.has(w.slice(0, -1)));

/** A Google-javaslatokból a cikkhez illő valódi keresések: lefedett, nem ár/összehasonlítás/tiltott, ismétlés nélkül, max 8. */
export function hasznosKeresesek(talalat, cikkSzoveg, max = KERESES_MAX) {
  const h = new Set(normal(cikkSzoveg).replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(Boolean));
  const lat = new Set(), ki = [];
  for (const t of talalat || []) {
    const k = normal(t?.kifejezes);
    if (!k || lat.has(k)) continue;
    lat.add(k);
    if (OSSZEHASONLITAS_RX.test(k) || TENY_RX.test(k) || TILTOTT_RX.test(k) || NAVIGACIO_RX.test(k)) continue;
    const sz = [...szavak(k)];
    if (!sz.length || !sz.every(w => lefedett(w, h))) continue;
    ki.push(k);
    if (ki.length >= max) break;
  }
  return ki;
}

/** Az utolsó 30 nap látogatása angol cikkoldalanként (memory/traffic-log.json `days`). */
export function forgalom30(trafficLog, most = Date.now()) {
  const tol = new Date(most - 30 * NAP).toISOString().slice(0, 10);
  const ki = new Map();
  for (const [nap, sorok] of Object.entries(trafficLog?.days || {})) {
    if (nap < tol || !Array.isArray(sorok)) continue;
    for (const r of sorok) {
      const m = /^\/article\/([^/?#]+?)(?:\.html)?$/.exec(String(r?.path || ''));
      if (m) ki.set(m[1], (ki.get(m[1]) || 0) + (Number(r.visits) || 0));
    }
  }
  return ki;
}

/** A SEO-író mostani kiadása: az ennél régebbivel írt címek a tömeges körben újra sorra kerülnek (12-27: v3 — core/seo-kor.js). */
export const IRO_VERZIO = 3;

/**
 * A tömeges átírás sorrendje: a még v<2 cikkek ÉS a régi íróval készültek (iro < IRO_VERZIO); elöl, amelyik valódi
 * keresés nélkül vagy bukott címmel maradt, azon belül a 30 napos látogatás szerint. `lathato`: amit a Bing most mutat —
 * azokhoz a mért heti kör nyúl (agents/kereso-cim), itt kimaradnak. A védett v1-es cikk megtartva; a már megtartott marad.
 */
export function atirasSorrend(cikkek, forgalom, vedett, lathato = new Set()) {
  const jeloltek = (cikkek || []).filter(c => c && c.slug && (c.v !== 2
    || (!c.megtartva && (Number(c.iro) || 0) < IRO_VERZIO && !vedett?.has(c.slug) && !lathato.has(c.slug))));
  const gyenge = c => (c.v !== 2 || c.eles === false || !c.keresesDb ? 1 : 0);
  const megtartva = jeloltek.filter(c => vedett?.has(c.slug)).map(c => c.slug);
  const sor = jeloltek.filter(c => !vedett?.has(c.slug))
    .sort((x, y) => gyenge(y) - gyenge(x) || (forgalom?.get(y.slug) || 0) - (forgalom?.get(x.slug) || 0))
    .map(c => c.slug);
  return { sor, megtartva };
}

/** Friss-e a védett-lista (memory/seo-vedett.json)? Elavult listával a tömeges kör NEM indul. */
export function vedettFriss(vedettJson, most = Date.now()) {
  const at = Date.parse(vedettJson?.at || '');
  return Number.isFinite(at) && (most - at) <= VEDETT_MAX_KOR_NAP * NAP;
}

// ── TÖMEGES KÖR ŐRSZEME (11-26) — „feltételes ágban ülő lépés = néma halál”: a CI-lépés MINDEN
// futásban ír (memory/seo-tomeges.json), a napi riport ebből mondja meg, halad-e a kör. ──

/** Az őrszem új állapota: ugyanazon a napon a számok összeadódnak, új napon újraindulnak. */
export function seoOrszem(regi, f, at = new Date().toISOString()) {
  const uj = regi && regi.nap === f.nap && !regi.kikapcsolva;
  const n = k => (uj ? Number(regi[k]) || 0 : 0) + (Number(f[k]) || 0);
  if (f.kikapcsolva) return { at, nap: f.nap, kikapcsolva: true };
  return { at, nap: f.nap, kesz: n('kesz'), bukott: n('bukott'), hiba: n('hiba'), maradt: Number(f.maradt) || 0,
    futas: (uj ? Number(regi.futas) || 0 : 0) + 1, javaslatHiba: f.javaslatHiba || '' };
}

/** A napi Telegram-riport sora ('' = nincs mit mondani: a kör kész, és ma nem volt munka). */
export function seoRiportSor(e, ma) {
  if (!e) return '';
  if (e.kikapcsolva) return '🔎 SEO tömeges kör: kikapcsolva (core/seo-kapuk.js SEO_ELES_BE=false)';
  if (e.nap !== ma) return (Number(e.maradt) || 0) > 0 ? `⚠️ 🔎 SEO tömeges kör: ma nem futott (utolsó: ${e.nap}, hátra ${e.maradt} régi cikk)` : '';
  const kesz = Number(e.kesz) || 0, bukott = Number(e.bukott) || 0, hiba = Number(e.hiba) || 0;
  if (!kesz && !bukott && !hiba) return '';
  // 11-28: a kapu-visszatartás NEM hiba (az „elbukott” szó a report-lines.js HIBA_JEL miatt riasztott) → semleges szó;
  // a válasz nélküli hívás viszont valódi baj → ⚠️ elöl, így a zárósor is felsorolja.
  return (hiba ? '⚠️ ' : '') + `🔎 SEO: ma ${kesz} régi cikk új keresőcímet kapott`
    + (bukott ? ` · ${bukott} új címet a minőségkapu visszatartott (a régi cím marad, nincs teendő)` : '')
    + (hiba ? ` · ${hiba} válasz nélkül` : '') + ` · hátra ${Number(e.maradt) || 0}`
    + (e.javaslatHiba ? ` · ⚠️ Google-javaslat kiesett: ${String(e.javaslatHiba).slice(0, 60)}` : '');
}

export default { seoBemenet, forgalom30, atirasSorrend, vedettFriss, javaslatMagok, hasznosKeresesek, seoOrszem, seoRiportSor };
