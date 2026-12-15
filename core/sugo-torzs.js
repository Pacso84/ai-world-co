// ===================================================================
// A SÚGÓCIKK TÖRZSE — menü és oldalvég nélkül (2026-12-15)
//
// MIÉRT: a support.microsoft.com menüje nem <nav>, hanem sima <div>, ezért a forrasSzoveg nem vágta ki. A szöveg első
// ~3100 karaktere menü volt, a 6000-es keretből a cikk lényege kimaradt, és az ellenőrző joggal mondta, hogy „a cikkből
// nem írható útmutató”. Mérés 48 használt súgócikken: a Perplexity, a Together és a MiniMax lapjain a cikk UTÁN is
// 30–75 ezer karakter idegen szöveg áll. A kiadók viszont jelölik a cikket: <main> (Microsoft, Claude) / <article> (Google, OpenAI).
// ===================================================================
import { forrasSzoveg } from './friss-tenyellenorzes.js';

/**
 * Egy súgócikkből legfeljebb ennyi karakter megy tovább — EGY helyen, minden lépésnek (író, ellenőrző, párosító, tár).
 * 6000 volt; a 48 mért cikkből 16 hosszabb nála (pl. a Google Meet jegyzet-cikke), a végük sosem jutott el az íróhoz.
 */
export const SUGO_MAX_KAR = 10000;
/** Ennél rövidebb jelölt törzs nem cikk (JS-héj, „Loading…”) → a teljes oldal jön, mint régen. */
export const MIN_TORZS = 300;

/** A `<tag …>` első nyitása és utolsó zárása közti rész; nincs / hibás → ''. */
function resz(html, tag) {
  const a = html.search(new RegExp(`<${tag}(?=[\\s>])`, 'i'));
  const b = html.toLowerCase().lastIndexOf(`</${tag}>`);
  return a >= 0 && b > a ? html.slice(a, b) : '';
}

/** A súgóoldal olvasható cikkszövege: <main> → <article> → teljes oldal. */
export function cikkTorzs(html, max = SUGO_MAX_KAR) {
  // a szkriptek ELŐBB ki: egy bennük álló „</main>” elcsúsztatná a határt
  const h = String(html || '').replace(/&#x27;/gi, "'").replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|noscript|svg|template)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const tag of ['main', 'article']) {
    const sz = forrasSzoveg(resz(h, tag), max);
    if (sz.length >= MIN_TORZS) return sz;
  }
  return forrasSzoveg(html, max);
}
