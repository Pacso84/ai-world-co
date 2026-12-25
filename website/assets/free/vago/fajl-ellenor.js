// 📂 Szerkesztőablak — a kiválasztott videó ellenőrzése, mielőtt bármi nehéz indulna (2026-12-25; a szerkeszto.js-ből kiemelve).
// MIÉRT VAN: hibás, túl hosszú vagy ezen a gépen lejátszhatatlan fájlnál a látogató azonnal megtudja, mi a baj, és a nyitott munkája megmarad.
import { Input, BlobSource, ALL_FORMATS } from './lib/mediabunny.min.mjs';
import { korlatEllenor } from './mag.js';

/** A hossz, és hogy a böngésző dekódolni tudja-e a kép- (és ha van, a hang-) sávot — mielőtt bármi nehéz indulna. */
async function fajlVizsgal(file) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error('NINCS_VIDEO');
    const hossz = await input.computeDuration();
    const hang = await input.getPrimaryAudioTrack();
    return { hossz, dekodolhato: (await video.canDecode()) && (!hang || await hang.canDecode()) };
  } finally {
    try { if (typeof input.dispose === 'function') input.dispose(); } catch (e) { /* nem kritikus */ }
  }
}

/** A fájl hibája szövegként; üres = rendben (ilyenkor `hossz` a videó hossza). `hibak`: a lap hibaszövegei (S.vago.hibak). */
export async function fajlHiba(file, hibak) {
  if (!korlatEllenor(0, file.size).ok) return { hiba: hibak.nagy };
  let v;
  try { v = await fajlVizsgal(file); } catch (e) { return { hiba: hibak.nemVideo }; }
  if (!(v.hossz > 0)) return { hiba: hibak.nemVideo };
  if (!korlatEllenor(v.hossz, file.size).ok) return { hiba: hibak.hosszu };
  if (!v.dekodolhato) return { hiba: hibak.kodek };   // pl. HEVC hardveres dekóder nélkül
  return { hiba: '', hossz: v.hossz };
}
