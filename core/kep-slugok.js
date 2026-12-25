// ===================================================================
// KIK HASZNÁLNAK BORÍTÓKÉPET? (2026-12-12)
// ===================================================================
//
// MIÉRT: a Házmester (core/housekeeping.js) az „árva” borítóképeket törli —
// árva az, ami mögött nincs élő cikk. Az élő cikkeket eddig CSAK a
// content/articles mappából olvasta, a CSALÁS-ARCHÍV (content/csalas-archiv,
// core/csalas-archiv.js, 2026-11-28) cikkei viszont külön mappában laknak, és
// ugyanúgy `website/assets/images/<slug>.jpg` borítót kapnak (core/csalas-kepek.js).
//
// A HIBA (12-12-én a CI-naplóból igazolva): MINDEN futásban
//   🧹 Házmester:      „árva borítókép törölve: 7 db” (mind a 7 csalás-archív kép)
//   🛡️ Csalás-képek:   „7 új kép” — pár lépéssel később újrarajzolta őket
// Az élő oldalon ezért nem látszott, de a képek léte egy másik lépés
// sikerén múlt: ha a csalás-képek lépés egyszer elbukik vagy kikapcsol
// (CSALAS_FIGYELO_BE), a 7 /scams oldal kép nélkül megy ki, és a törlés a
// visszacommittal (git add -A) a repóba is bekerül.
//
// EZÉRT egy helyen gyűjtjük, kinek van borítója: minden új cikk-forrást IDE
// kell felvenni, nem a Házmesterbe. (A housekeeping.js-t teszt nem importálhatja
// — feltétel nélküli main() —, ezért él a logika külön modulban.)
// ===================================================================

import { readdirSync, readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { csalasArchivBetolt } from './csalas-archiv.js';

/** Képfájlok, amikre egy cikk vagy fordítás SZÖVEGE hivatkozik (12-25: a heti összefoglalók képeit a hírrel együtt törölte → 24 törött kép). */
export function szovegKepek(ROOT) {
  const ki = new Set();
  for (const m of ['articles', 'translations']) {
    const d = join(ROOT, 'content', m);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d)) {
      if (!f.endsWith('.json')) continue;
      try { for (const k of readFileSync(join(d, f), 'utf-8').matchAll(/\/assets\/images\/([\w.-]+\.(?:jpg|jpeg|png|webp))/gi)) ki.add(k[1]); } catch { /* olvashatatlan fájl */ }
    }
  }
  return ki;
}

/** Minden slug, amelynek borítóképe lehet: az élő cikkek + a csalás-archív cikkei. */
export function kepetHasznaloSlugok(ROOT, cikkSlugok = []) {
  const ki = new Set(cikkSlugok);
  for (const { data } of csalasArchivBetolt(ROOT)) {
    if (data?._meta?.slug) ki.add(data._meta.slug);
  }
  return ki;
}

/**
 * A képmappa fájlneveiből az árvák (amelyek mögött nincs slug). Tiszta függvény.
 * Csak képfájlt néz (a mappák — pl. csalas/ — és más fájlok kimaradnak).
 */
export function arvaKepek(fajlnevek, slugok, vedett = new Set()) {
  const ki = [];
  for (const f of fajlnevek) {
    const m = String(f).match(/^(.+)\.(jpg|jpeg|png|webp)$/i);
    if (!m) continue;
    if (vedett.has(f)) continue;
    if (slugok.has(m[1])) continue;
    ki.push(f);
  }
  return ki;
}

export default { kepetHasznaloSlugok, arvaKepek };
