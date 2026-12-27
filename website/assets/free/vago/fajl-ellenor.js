// 📂 Szerkesztőablak — a kiválasztott videó ellenőrzése, mielőtt bármi nehéz indulna (2026-12-25; a szerkeszto.js-ből kiemelve).
// MIÉRT VAN: hibás, túl hosszú vagy ezen a gépen lejátszhatatlan fájlnál a látogató azonnal megtudja, mi a baj, és a nyitott munkája megmarad.
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import { hossz as videoHossz, hianyos } from './olvaso.js';
import { korlatEllenor } from './mag.js';

/** A hossz, és hogy a böngésző dekódolni tudja-e a képsávot — mielőtt bármi nehéz indulna. Az olvashatatlan hang nem akadály (12-27): a videó
 *  hang nélkül szerkeszthető, a látogató jelzést kap róla. */
async function fajlVizsgal(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error('NINCS_VIDEO');
    const hossz = await videoHossz(input);
    return { hossz, dekodolhato: await video.canDecode(), hianyos: await hianyos(input, file, hossz) };
  } finally {
    try { if (typeof input.dispose === 'function') input.dispose(); } catch (e) { /* nem kritikus */ }
  }
}

/** A fájl hibája szövegként; üres = rendben (ilyenkor `hossz` a videó hossza; `hianyos`: félbeszakadt fájl, csak eddig van meg). `hibak`: a lap hibaszövegei (S.vago.hibak). */
export async function fajlHiba(file, hibak) {
  if (!korlatEllenor(0, file.size).ok) return { hiba: hibak.nagy };
  let v;
  try { v = await fajlVizsgal(file); } catch (e) { return { hiba: hibak.nemVideo }; }
  if (!(v.hossz > 0)) return { hiba: hibak.nemVideo };
  if (!korlatEllenor(v.hossz, file.size).ok) return { hiba: hibak.hosszu };
  if (!v.dekodolhato) return { hiba: hibak.kodek };   // pl. HEVC hardveres dekóder nélkül
  return { hiba: '', hossz: v.hossz, hianyos: v.hianyos };
}
