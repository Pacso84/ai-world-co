// 🔒 A CI FUTÁSI NAPLÓJA NYILVÁNOS (12-25): a dollárösszegeket és a látogatószámokat kitakarja benne. A pontos számok
// a privát tárban vannak (core/privat-allapot.js). Helyben nem takar. Elég importálni, magától bekapcsol.
import { format } from 'util';

export function takar(s) {
  return String(s)
    .replace(/(-?)\$\s?\d+(?:[.,]\d+)*(?:e-?\d+)?/g, '$•')
    .replace(/\b\d+(?=\s+(?:belépő|látogat|kattintás|megjelenés|feliratkozó))/g, '•')
    .replace(/((?:belépő|látogató|látogatás|egyenleg|feliratkozók)[^\d\n]{0,3}:\s*)\d+(?:[.,]\d+)?/g, '$1•');
}

if (process.env.GITHUB_ACTIONS && !globalThis.__naploTakaro) {
  globalThis.__naploTakaro = true;
  for (const m of ['log', 'info', 'warn', 'error']) {
    const eredeti = console[m].bind(console);
    console[m] = (...a) => eredeti(takar(format(...a)));
  }
}
