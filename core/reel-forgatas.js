// ===================================================================
// 🔁 MELYIK REEL MELYIK KINÉZETET KAPJA? (2026-12-28, user: „mind a hat kinézet felváltva”)
// ===================================================================
// A napló (memory/reel-vilag.json) videónként megjegyzi a kinézetet, mert ugyanazt a videót naponta többször újragyártjuk
// (a shorts/ gitignore-olt) — ha közben mást kapna, a Facebookon és a TikTokon más-más videó lenne ugyanarról.
// Új videó: a legrégebben használt kinézet, de sosem az, ami az előző három videóé volt.
// A színváltozat (paletta) minden újabb használatnál lép: 6 kinézet × 3 szín.
// ===================================================================
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

/** ⛔ KAPCSOLÓ: false → minden Reel újra az egységes ablakos arculatot kapja (core/egyseges-reel.js). */
export const VILAG_BE = true;
export const VILAGOK = ['orias', 'chat', 'cetli', 'figura', 'foto', 'nyugta'];
export const PALETTA_DB = 3;
/** Ennyi előző videó kinézetét kerüli az új: a TikTok-extra később megy a Facebookra, mint ahogy készült, így a sorrend cserélődhet. */
export const KERUL_DB = 3;

export const NAPLO_FAJL = 'reel-vilag.json';
export const NAPLO_MAX = 200;

/** Tiszta választás. `sorok`: [{k, vilag, paletta, at}] időrendben. @returns {{sor: object, uj: boolean}} */
export function valasztVilag(sorok, { kulcs, alkalmas = VILAGOK, at = new Date().toISOString() }) {
  const megvan = sorok.findLast(s => s.k === kulcs);
  if (megvan && alkalmas.includes(megvan.vilag)) return { sor: megvan, uj: false };
  const regiseg = v => sorok.findLastIndex(s => s.vilag === v);
  const sorrend = VILAGOK.filter(v => alkalmas.includes(v)).sort((a, b) => regiseg(a) - regiseg(b));
  if (!sorrend.length) throw new Error('nincs alkalmas Reel-kinézet: ' + kulcs);
  // a legrégebben használt elöl → ha van ≥ 4 alkalmas kinézet, az utolsó három biztosan kimarad
  const vilag = sorrend[0];
  return { sor: { k: kulcs, vilag, paletta: sorok.filter(s => s.vilag === vilag).length % PALETTA_DB, at }, uj: true };
}

/** Fájl-napló a memory/ mappában. Hibás vagy hiányzó fájl → üres sor (a videó akkor is elkészül). */
export function fajlTar(ROOT) {
  const dir = join(ROOT, 'memory'), ut = join(dir, NAPLO_FAJL);
  return {
    olvas: () => { try { const s = JSON.parse(readFileSync(ut, 'utf-8')).sorok; return Array.isArray(s) ? s : []; } catch { return []; } },
    ir: sorok => { mkdirSync(dir, { recursive: true }); writeFileSync(ut, JSON.stringify({ at: new Date().toISOString(), sorok: sorok.slice(-NAPLO_MAX) }, null, 2), 'utf-8'); }
  };
}
/** Memória-napló (teszt, előnézet). */
export const memTar = (sorok = []) => ({ olvas: () => sorok, ir: s => { sorok = s; } });

/** Választ és meg is jegyzi. */
export function kiosztVilag(tar, o) {
  const sorok = tar.olvas(), { sor, uj } = valasztVilag(sorok, o);
  if (uj) tar.ir([...sorok.filter(s => s.k !== o.kulcs), sor]);
  return sor;
}

/** A már kiosztott kinézet (a leírás és a mérés ebből tudja, mit mutat a videó). Nincs → null. */
export const kiosztott = (tar, kulcs) => tar.olvas().findLast(s => s.k === kulcs) || null;
