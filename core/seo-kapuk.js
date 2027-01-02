// ===================================================================
// SEO KERESŐCÍM-KAPUK (2026-11-25) — spec: docs/superpowers/specs/2026-11-25-kereso-cim-design.md
// ===================================================================
// MIÉRT: az SEO-agent július óta minden cikkre írt meta-leírást, de egy sem jutott
// ki (a build `seo.description`-t olvasott, az agent `meta_description`-t írt).
// User 11-25: „azért volt a seo agent! nem azért hogy tippeket adjon!”
//
// Ez a modul az EGY igazság arról, hogy egy keresőcím + leírás kimehet-e:
//   - seoKapuk(): az AI javaslatát ellenőrzi (hossz, ár, összehasonlítás,
//     kattintásvadászat, sablon, ígéret-fedezet) — bukásnál a hibák visszamennek az AI-nak;
//   - keresoFej(): a build ezzel dönti el, mi kerül a <title>-be és a meta-leírásba
//     (csak angol oldal, csak élő v2-es, és a MOSTANI szövegen újraellenőrzött ígérettel);
//   - SEO_ELES_BE: a kapcsoló — false-nál a build a régi viselkedést adja (egy mozdulat vissza).
// ===================================================================

import { idoigeretTorzs } from './utmutato-allitas.js';
import { NYELVEK, tevedesekASzovegben } from './ismert-tevedesek.js';
import { vanAr } from './ar-tilalom.js';
import { eszkozNevek } from './forras-tema.js';
import { cimTag } from './title-tag.js';
import { seoTenyHibak } from './seo-teny.js';   // 12-31: a keresőleírás tényei a cikkhez mérve

/** A KAPCSOLÓ. 1. rész: KI (a user a 10 minta jóváhagyása után kapcsolja be — 2. rész). */
// 2. rész ÉLES 2026-11-26 (user a 10 minta után: „rádbízom! … minél több olvasót vonzzon”). Vissza: false.
export const SEO_ELES_BE = true;

/** 3. rész (hu/es keresőcím): ÉLES 2026-11-30 (user-jóváhagyás a 10+10 minta után). Vissza: false. */
export const SEO_HUES_BE = true;

export const CIM_MIN = 25;
export const CIM_MAX = 60;
export const LEIRAS_MIN = 120;
export const LEIRAS_MAX = 158;

const OSSZEHASONLITAS = /\b(best|vs(?!\s+code\b)\.?|versus|better than|compared|comparison|alternatives?|top \d+)\b|#1\b/i;
const SABLON = /\bour (step-by-step|easy|simple|complete|beginner'?s?|quick)\b|\bwith our guide\b|\bin this guide\b/i;
// 12-27: a leírások 18%-a „Learn how/what…” volt — a keresőben az első szavak számítanak, ott a válasz legyen.
const LEIRAS_NYITO = /^(learn|see how|discover|find out|this (article|guide)|a (step-by-step |practical |beginner'?s )?guide)\b/i;
// 12-27: „How Perplexity Credits Work: Official Guide” — független oldal vagyunk, nem a cég.
const HIVATALOS = /\bofficial (guide|page|site|help|tutorial|instructions?)\b/i;
const VADASZ = /!|you won'?t believe|\bshocking\b|\bsecret\b/i;
const NAGYBETU_KIVETEL = new Set(['AI', 'PDF', 'USB', 'FAQ', 'API', 'GPT', 'CEO', 'HTML', 'CSS', 'RTX', 'NVIDIA', 'IBM',
  'AWS', 'SQL', 'URL', 'MCP', 'LLM', 'LLMS', 'GPU', 'CPU', 'PC', 'TV', 'SMS', 'NPU', 'SEO', 'UK', 'US', 'USA', 'HDR', 'IOS',
  'RSS', 'VPN', 'PIN', 'QR', 'OCR', 'CSV', 'JSON', 'MP3', 'MP4', 'HD', 'HQ', 'DIY', 'ID', 'NBA', 'NFL', 'BBC', 'NASA', 'DALL']);
const TILTOSZO = new Set(['how', 'what', 'your', 'with', 'from', 'that', 'this', 'into', 'when', 'where', 'which', 'guide',
  'using', 'step', 'steps', 'simple', 'easy', 'free', 'more', 'make', 'made', 'help', 'tips', 'ways', 'does', 'have', 'will',
  'they', 'them', 'their', 'about', 'without', 'there', 'here', 'than', 'then', 'just', 'also', 'each', 'every', 'need',
  'know', 'should', 'could', 'would', 'want', 'like', 'some', 'most', 'much', 'many', 'only', 'over', 'after', 'before',
  'while', 'beginner', 'beginners', 'quick', 'quickly', 'better', 'start', 'started', 'getting', 'today', 'home',
  'news']);   // 12-27: a heti összefoglaló címét a „news” miatt dobta el — hírportálon ez nem ígéret

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const szohatarral = (szoveg, szo) => new RegExp('(^|[^a-z0-9])' + esc(szo.toLowerCase()) + '(?![a-z0-9])').test(szoveg);
/** A cikk szövege kisbetűsen, markdown-jelek nélkül (az ígéret-méréshez). */
const tisztaSzoveg = md => String(md || '').toLowerCase().replace(/[*_`#>\[\]()]/g, ' ').replace(/[’]/g, "'");

/** Csak az ígéret-fedezet kapui: a cím ne ígérjen olyat, ami a cikkben nincs. A build is ezt hívja. */
export function igeretKapuk(cim, cikkMd) {
  const hibak = [];
  const c = String(cim || '');
  const sz = tisztaSzoveg(cikkMd);
  const cKis = c.toLowerCase();
  const hianyzoEszkoz = eszkozNevek().filter(n => szohatarral(cKis, n) && !szohatarral(sz, n));
  if (hianyzoEszkoz.length) hibak.push(`IGERET_ESZKOZ: a cím olyan eszközt említ, ami a cikkben nincs (${hianyzoEszkoz.join(', ')})`);
  const szavak = [...new Set((cKis.replace(/[’]/g, "'").match(/[a-z][a-z0-9'-]*/g) || [])
    .map(w => w.replace(/'s$/, '').replace(/^'+|'+$/g, ''))
    .filter(w => w.length >= 4 && !TILTOSZO.has(w)))];
  if (szavak.length) {
    // egyes/többes szám ugyanaz az ígéret (prompt – prompts)
    const hiany = szavak.filter(w => ![w, w + 's', w.replace(/s$/, '')].some(x => szohatarral(sz, x)));
    if ((szavak.length - hiany.length) / szavak.length < 0.8) {
      hibak.push(`IGERET_SZAVAK: a cím szavai közül ezek nincsenek a cikkben: ${hiany.join(', ')} — csak azt ígérd, amit a cikk megad`);
    }
  }
  return hibak;
}

/**
 * Az AI keresőcím-javaslatának összes kapuja.
 * @returns {string[]} „KÓD: magyarázat” sorok; üres = mehet
 */
export function seoKapuk({ cim, leiras, cikkMd, regiCim, regiLeiras } = {}) {
  const hibak = [];
  const c = String(cim || '').trim(), l = String(leiras || '').trim();
  if (c.length < CIM_MIN || c.length > CIM_MAX) hibak.push(`CIM_HOSSZ: a cím ${c.length} karakter (${CIM_MIN}–${CIM_MAX} kell)`);
  if (l.length < LEIRAS_MIN || l.length > LEIRAS_MAX) hibak.push(`LEIRAS_HOSSZ: a leírás ${l.length} karakter (${LEIRAS_MIN}–${LEIRAS_MAX} kell)`);
  const mindketto = `${c}\n${l}`;
  if (vanAr(`title: ${c}\ndescription: ${l}`) || /\b\d[\d,.]*\s*credits?\b/i.test(mindketto)) hibak.push('AR: árat vagy kreditszámot tartalmaz — árat nem közlünk');
  if (OSSZEHASONLITAS.test(mindketto)) hibak.push('OSSZEHASONLITAS: összehasonlító vagy felsőfokú szó (best, vs, compared, alternative, top N) — tilos');
  const nagy = (c.match(/\b[A-Z]{3,}\b/g) || []).filter(w => !NAGYBETU_KIVETEL.has(w));
  if (VADASZ.test(mindketto) || nagy.length) hibak.push(`KATTINTASVADASZ: kattintásvadász elem (${nagy.length ? 'CSUPA NAGY: ' + nagy.join(', ') : 'felkiáltójel / bulvár-kifejezés'})`);
  if (SABLON.test(mindketto)) hibak.push('SABLON: sablonos önreklám („with our guide”, „our step-by-step”) — mondd ki, mit kap az olvasó');
  if (HIVATALOS.test(c)) hibak.push('HIVATALOS: a cím úgy hangzik, mintha a cég hivatalos oldala lennénk — független kiadó vagyunk');
  if (LEIRAS_NYITO.test(l)) hibak.push('LEIRAS_NYITO: sablonos kezdés („Learn how”, „See how”, „Discover”) — a leírás a válasszal vagy a kézzelfogható eredménnyel kezdődjön');
  hibak.push(...igeretKapuk(c, cikkMd));
  hibak.push(...seoTenyHibak(c, l, cikkMd));
  // 2027-01-02: a keresőleírás azt írta, hogy a Gemini 4 Carbon még tesztben van — a lista addig csak a cikk szövegét nézte
  for (const x of idoigeretTorzs(l)) hibak.push(`IDOIGERET: mérés nélküli időígéret — „${x.slice(0, 120)}”`);
  for (const ny of NYELVEK) for (const x of tevedesekASzovegben(`${c}.\n${l}`, ny)) hibak.push(`ISMERT_TEVEDES: ${x.id} — „${x.mondat.slice(0, 120)}”`);
  if (regiCim && c === String(regiCim).trim() && regiLeiras && l === String(regiLeiras).trim()) hibak.push('VALTOZATLAN: ugyanaz, mint a mostani cím és leírás');
  hibak.push(...markaKapu(c, regiCim));
  return hibak;
}

/**
 * MÁRKANÉV-KAPU (11-26): a régi címben szereplő eszköznév (website/tool-links.json + ismert nevek)
 * az új címből sem maradhat ki — az olvasók az eszköz nevére keresnek („hugging face spaces”),
 * név nélkül a cím a keresésben láthatatlan. A hosszabb név fedi a benne lévő rövidebbet
 * („GitHub Copilot” ⊃ „Copilot”), így elég a leghosszabbat megtartani.
 */
export function markaKapu(cim, regiCim, nevek = eszkozNevek()) {
  if (!regiCim) return [];
  const r = String(regiCim).toLowerCase(), c = String(cim || '').toLowerCase();
  const regiben = nevek.filter(n => n && n.length >= 3 && szohatarral(r, n));
  const fo = regiben.filter(n => !regiben.some(m => m !== n && m.length > n.length && szohatarral(m.toLowerCase(), n)));
  const hianyzik = fo.filter(n => !szohatarral(c, n));
  return hianyzik.length ? [`MARKANEV: a régi címben szereplő név kimaradt (${hianyzik.join(', ')}) — az olvasók erre keresnek, maradjon a címben`] : [];
}

/**
 * A buildnek: mi kerüljön a <title>-be és a meta-leírásba ezen a lapon? null = a régi viselkedés.
 * A MOSTANI cikkszövegen újraellenőrzi az ígéretet (ha a cikket azóta átírták — spec 6.6b).
 */
export function keresoFej(meta, { lang, cikkMd, be = SEO_ELES_BE } = {}) {
  const s = meta?.seo;
  if (!be || lang !== 'en' || !s || s.v !== 2 || s.eles === false || s.megtartva) return null;
  if (!s.seo_title || !s.meta_description) return null;
  if (igeretKapuk(s.seo_title, cikkMd).length) return null;
  if (seoTenyHibak(s.seo_title, s.meta_description, cikkMd).length) return null;   // 12-31: javított cikk + régi leírás
  return { cim: s.seo_title, leiras: s.meta_description };
}

/** A build `withBrand`-je egy helyen: „Cím — AI WORLD HQ”, ha belefér; különben a cím magában. */
/** A megjelenő márkanév — a website/build.js SITE.name-mel AZONOS (teszt őrzi). */
export const SITE_NAME = 'AI WORLD HQ';

export function withBrand(t, siteName = SITE_NAME, max = 60) {
  const full = `${t} — ${siteName}`;
  return full.length <= max ? full : t;
}

/** Két cikk ne kapja ugyanazt a keresőcímet (12-25: két pár volt ilyen — a kereső az egyiket eldobja). foglalt: a TÖBBI cikk címei. */
export function cimEgyediKapu(cim, foglalt = []) {
  const n = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return foglalt.some(f => n(f) === n(cim)) ? ['CIM_FOGLALT: egy másik cikkünk már ezt a címet kapta — írj eltérőt, ami ennek a cikknek a sajátosságát mondja'] : [];
}

/** A lap fejléce: keresőcím nélkül a régi (title, description), vele a keresőcím + -leírás. */
export function fejCimEsLeiras({ title, description, kereso }) {
  if (!kereso) return { titleTag: cimTag(title), metaDesc: description };
  return { titleTag: cimTag(withBrand(kereso.cim)), metaDesc: kereso.leiras };
}

export default { SEO_ELES_BE, SEO_HUES_BE, seoKapuk, igeretKapuk, keresoFej, fejCimEsLeiras, withBrand };
