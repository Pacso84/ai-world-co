// ===================================================================
// UGYANAZ A FELADAT, MÁS ESZKÖZ — ISMÉTLÉS-ŐR ÚTMUTATÓKHOZ (2026-12-28)
// ===================================================================
// A user kérésére 11 ismétlődő útmutatót vontunk össze (pl. „Practice Job Interview Questions with DeepSeek”
// ↔ „… with Qwen”, három autós útiterv, két heti vacsoraterv). A téma-őr (core/topic-dedup.js) a TELJES címet
// méri az eszköz nevével együtt, ezért a más eszközre írt, de azonos feladatú útmutató átment rajta.
//
// Itt az eszköznév és a töltelékszó kiesik a címből, és csak a FELADAT szavai számítanak.
// Mérve 12-28-án: a 11 összevont párból 8-at megfog; a 371 élő útmutatóból 8 ilyen pár maradt, és egy
// kivételével (udvarias kérés ↔ udvarias nem) tényleg közeli téma; a 71 várakozó témából 4 ismétlés.
// Lazább küszöbbel (3 szó, 0,33) 10-et fogna, de a várakozó témák ötödét is — az már jó témát is elvinne.
//
// KIVÉTEL: az „első lépések” útmutató (Getting started with …) eszközönként valóban más.
// Ez csak az ÚJ témát állítja meg; meglévő cikket nem von össze és nem töröl. AI-hívás nincs, $0.
// ===================================================================
import { readFileSync, readdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { tokenek } from './utmutato-osszevonas.js';
import { utmutatoE } from './guide-kind.js';

/** Kapcsoló: false → a régi működés (csak a teljes címet mérő őr dolgozik). */
export const FELADAT_OR_BE = true;
export const MIN_KOZOS = 3;
export const MIN_ARANY = 0.43;

const TOVABBI_ESZKOZ = new Set(['lumo', 'kimi', 'cursor', 'runway', 'elevenlabs', 'apple', 'siri', 'minimax', 'alibaba']);
const ELSO_LEPESEK = /\b(?:getting|get) started\b/i;
// ROKON SZÓ + TÖLTELÉK (2027-01-01): a „Weekend Trip Itinerary You Can Actually Follow” átment a „Weekend Getaway
// Itinerary with Any AI Assistant” mellett, mert a trip ≠ getaway, az „actually follow” pedig hígította az arányt.
// Mérve: a 291 élő útmutatóból 6 közeli párt jelöl (mind valódi), a 64 váró témából egyet.
const ROKON = { getaway: 'trip', vacation: 'trip', journey: 'trip', travel: 'trip' };
const TOLTELEK = new Set(['actually', 'follow', 'really', 'before', 'without', 'instead', 'they', 'their', 'them', 'when', 'what', 'every', 'just', 'let', 'plain', 'english']);
const feladatSzavai = cim => new Set([...tokenek(cim)].map(w => ROKON[w] || w).filter(w => !TOVABBI_ESZKOZ.has(w) && !TOLTELEK.has(w)));

/** A legközelebbi meglévő cím, amely UGYANARRÓL a feladatról szól ({title, score, by:'feladat'}), vagy null. */
export function azonosFeladat(cim, meglevok, { be = FELADAT_OR_BE } = {}) {
  if (!be || !cim || ELSO_LEPESEK.test(cim)) return null;
  const a = feladatSzavai(cim);
  if (a.size < MIN_KOZOS) return null;
  let legjobb = null;
  for (const m of meglevok || []) {
    if (!m || ELSO_LEPESEK.test(m)) continue;
    const b = feladatSzavai(m);
    let k = 0; for (const x of a) if (b.has(x)) k++;
    const arany = k / (a.size + b.size - k || 1);
    if (k >= MIN_KOZOS && arany >= MIN_ARANY && (!legjobb || arany > legjobb.score)) legjobb = { title: m, score: arany, by: 'feladat' };
  }
  return legjobb;
}

/**
 * VISSZAKÜLDÖTT ÚTMUTATÓ (2027-01-01): az átdolgozó sor eddig nem nézte az ismétlést, ezért egy 12-25-i téma az őr
 * bevezetése után is kiment. Visszaadja a már élő cikk címét, vagy null-t. A tulajdonos által KÉRT téma mehet.
 */
export function visszakuldottIsmetles(d, cimek, topics = [], opts) {
  const cim = ((d?.article_markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1] || d?.original_title || '';
  const id = d?._meta?.guide_topic_id;
  if (id && (topics || []).some(t => t?.id === id && t.priority === 'requested')) return null;
  return azonosFeladat(cim, cimek, opts)?.title || null;
}

/** Az élő útmutatók címei (hír nem). */
export function eloUtmutatoCimek(dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'articles')) {
  if (!existsSync(dir)) return [];
  const ki = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    try {
      const j = JSON.parse(readFileSync(join(dir, f), 'utf-8'));
      if (!utmutatoE(f, j)) continue;
      const c = ((j.article_markdown || '').match(/^title:\s*["']?(.+?)["']?\s*$/m) || [])[1];
      if (c) ki.push(c);
    } catch { /* sérült fájl */ }
  }
  return ki;
}

/** A várakozó témák szűrése: ami már megírt feladat, kimarad. A tulajdonos által KÉRT téma mindig mehet. */
export function feladatSzuro(topics, cimek, opts) {
  const kihagyva = [];
  const mehet = (topics || []).filter(t => {
    if (!t || t.status === 'done' || t.priority === 'requested') return true;
    const r = azonosFeladat(t.title, cimek, opts);
    if (r) kihagyva.push({ tema: t.title, meglevo: r.title });
    return !r;
  });
  return { mehet, kihagyva };
}
