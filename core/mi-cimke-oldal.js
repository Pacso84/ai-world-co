// ===================================================================
// 🏷️ „KELL-E MI-CÍMKE?” SEGÍTŐ — a lap HTML-je (/ai-label) (2026-12-08)
// ===================================================================
//
// MIÉRT VAN: user 12-08: „a mi címke kikapcsolható legyen az mehet. Csináld!” — a Kreátor-műhely
// 8. lépésének döntéssegítője. Egy kérdés („Mit csinált az MI a posztodban?”) → a három platform
// (Facebook és Instagram · TikTok · YouTube) ítélete egyszerre, indokkal, „hogyan” és „ha kihagyod”
// sorral és a hivatalos forrás linkjével. Szöveg + ítélet-tábla: core/mi-cimke-szoveg.js.
// Terv: docs/superpowers/specs/2026-12-08-mi-cimke-segito-design.md
//
// HOGYAN MŰKÖDIK: a 9×3 kártya a buildben készül; a választás RÁDIÓGOMB + CSS `:checked` — JS NÉLKÜL
// is működik (a Facebook-app belső böngészőjében is). A kis beágyazott ES5-szkript csak annyit tesz,
// hogy választás után keskeny kijelzőn az eredményhez görget. Semmi nem töltődik le, semmi nem tárolódik.
//
// SZABÁLYOK: papírlapos fejléc · egy H1 · EGY hirdetés, az eszköz ALATT · 🧪 próbaverzió-jelzés ·
// ár, összehasonlítás, „lájkolj” nincs · COOP/COEP nincs (AdSense).
// ===================================================================
import { PLATFORMOK, HELYZETEK, ITELET, FORRASOK, ELLENORIZVE } from './mi-cimke-szoveg.js';

/** 🔒 Kapcsoló: a segítő látható-e élesben (lap + sitemap + a műhely 8. lépésének gombja). Csak user-jóváhagyással `true`. */
export const MI_CIMKE_BE = true;   // ✅ 12-09: BE (user az előnézet után: „igen kapcsoljuk de tudod teszt verzió azt kell kiirni”) — a 🧪 próbaverzió-jelzés kötelező (teszt őrzi)

/** A lap útvonala (nyelvi előtag nélkül). */
export const MI_CIMKE_UT = 'ai-label';

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const IKON = { igen: '✅', nem: '➖', kerdeses: '⚠️' };   // user 12-08: a ❔/❓ kérdőjelnek látszott a kijelentés elején („így nem helyes!”) → ⚠️ (bizonytalan szabály)
/** A fejléc papírlapjának valódi példája (a tábla egy sora, nem dísz-ikonsor). */
const PELDA = 'zene';

// ── A LAP SAJÁT KINÉZETE ─────────────────────────────────────────────────────
// A közös `fx-` osztályok (fejléc, papírlap, számozott sáv, jelvény) a style.css-ből jönnek.
// A választás CSS-e a HELYZETEK-ből készül (helyzetenként 3 szabály) — ezért függvény.
const css = () => `
.mc-page { max-width: 920px; margin-inline: auto; }
.mc-lap { margin: 18px 0; }
.mc-radio { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
.mc-valaszto { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
.mc-csempe { display: flex; align-items: center; min-height: 64px; padding: 12px 14px; border: 2px solid var(--line, #ddd); border-radius: 14px; background: var(--card, #fff); color: var(--ink, #1c1c1c); font-size: 15.5px; font-weight: 700; line-height: 1.35; cursor: pointer; }
.mc-csempe:hover { border-color: var(--line-strong, #bbb); }
.mc-ered { display: none; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; }
.mc-valassz { margin: 0; padding: 14px 16px; border: 2px dashed var(--line-strong, #bbb); border-radius: 14px; font-size: 16px; font-weight: 600; color: var(--ink-soft, #6f6a60); }
/* 🎨 12-09 dizájn-átnézés: az ÍTÉLET a kártya legerősebb eleme (színezett sáv), a többi csendes. */
.mc-kartya { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 16px 18px; border: 1px solid var(--line, #ddd); border-radius: 14px; background: var(--card, #fff); scroll-margin-top: 84px; }
#mcS1, #mcEredmeny { scroll-margin-top: 72px; }
.mc-kartya h3 { margin: 0; font-family: 'Schibsted Grotesk', sans-serif; font-size: 18px; font-weight: 800; color: var(--ink, #1c1c1c); }
.mc-kartya .mc-itelet { display: flex; align-items: center; gap: 8px; margin: 2px 0 4px; padding: 10px 12px; border-radius: 10px; font-size: 19px; font-weight: 800; line-height: 1.25; color: var(--ink, #1c1c1c); background: var(--paper-2, #eae3d6); }
.mc-kartya .mc-itelet--igen, .mc-osszegzo .mc-o--igen { background: color-mix(in srgb, var(--accent, #5f8a76) 20%, var(--card, #fff)); }
.mc-kartya .mc-itelet--kerdeses, .mc-osszegzo .mc-o--kerdeses { background: color-mix(in srgb, var(--c-creative, #b08a3e) 20%, var(--card, #fff)); }
.mc-kartya p { margin: 0; font-size: 15.5px; line-height: 1.55; color: var(--ink, #1c1c1c); }
.mc-kartya h4 { margin: 8px 0 0; font-size: 15px; font-weight: 800; color: var(--ink, #1c1c1c); }
.mc-kartya a { margin-top: auto; padding-top: 6px; font-size: 14.5px; font-weight: 700; color: var(--mc-link); }
.mc-page { --mc-link: color-mix(in srgb, var(--accent, #5f8a76) 65%, var(--ink, #1c1c1c)); }
.mc-valasztas { grid-column: 1 / -1; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 16px; margin: 0; font-size: 16px; line-height: 1.45; color: var(--ink, #1c1c1c); }
.mc-valasztas a { display: inline-block; padding: 6px 0; font-size: 15px; font-weight: 700; color: var(--mc-link); white-space: nowrap; }
.mc-osszegzo { grid-column: 1 / -1; display: none; gap: 8px; }
.mc-osszegzo a { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; min-height: 48px; padding: 10px 12px; border-radius: 10px; background: var(--paper-2, #eae3d6); color: var(--ink, #1c1c1c); font-size: 15px; font-weight: 700; text-decoration: none; }
.mc-osszegzo i { font-style: normal; font-weight: 800; white-space: nowrap; }
.mc-tipp { margin: 16px 0 0; }
.mc-lab { margin: 26px 0 8px; font-size: 14px; line-height: 1.6; color: var(--ink-soft, #6f6a60); }
.mc-lab a { color: inherit; }
.mc-sor { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 10px; margin: 10px 0; padding: 8px 10px; border-radius: 10px; background: var(--paper-2, #f3f3ef); font-size: 14px; font-weight: 700; }
.mc-sor i { font-style: normal; font-size: 13px; white-space: nowrap; }
@media (max-width: 760px) { .mc-valaszto { grid-template-columns: repeat(2, minmax(0, 1fr)); } .mc-ered { grid-template-columns: 1fr; } .mc-osszegzo { display: grid; } }
@media (max-width: 420px) { .mc-valaszto { grid-template-columns: 1fr; } }
${HELYZETEK.map(h => `#mcH-${h}:checked ~ .mc-l2 .mc-ered--${h} { display: grid; }
#mcH-${h}:checked ~ .mc-l1 label[for="mcH-${h}"] { border-color: var(--accent, #5f8a76); background: color-mix(in srgb, var(--accent, #5f8a76) 14%, var(--card, #fff)); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent, #5f8a76) 30%, transparent); }
#mcH-${h}:focus-visible ~ .mc-l1 label[for="mcH-${h}"] { outline: 2px solid var(--ink, #1c1c1c); outline-offset: 2px; }`).join('\n')}
.mc-radio:checked ~ .mc-l2 .mc-valassz { display: none; }
`;

// Választás után keskeny kijelzőn az eredményhez görget (ES5; enélkül is működik a lap).
const GORGET = `(function () {
  var cel = document.getElementById('mcEredmeny');
  var r = document.querySelectorAll('.mc-radio');
  for (var i = 0; i < r.length; i++) r[i].onchange = function () {
    if (cel && window.innerWidth < 760 && cel.scrollIntoView) cel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
})();`;

/** A fejléc papírlapja: egy valódi példa (PELDA helyzet) a három platform ítéletével. */
function lap(sz) {
  return `<div class="fx-akta" aria-hidden="true">
      <span class="fx-akta-fej"><span class="fx-akta-ai">AI</span>${esc(sz.lapCim)}: ${esc(sz.helyzet[PELDA])}</span>
      ${PLATFORMOK.map(p => `<div class="mc-sor"><span>${esc(sz.platform[p])}</span><i>${IKON[ITELET[PELDA][p]]} ${esc(sz.itelet[ITELET[PELDA][p]])}</i></div>`).join('\n      ')}
    </div>`;
}

function kartya(sz, h, p) {
  const it = ITELET[h][p];
  const tobb = it !== 'nem' ? `
        <h4>${esc(sz.hogyanCim)}</h4><p>${esc(sz.hogyan[p])}</p>
        <h4>${esc(sz.haCim)}</h4><p>${esc(sz.ha[p])}</p>` : '';
  return `<article class="mc-kartya mc-kartya--${it}" id="mcK-${h}-${p}">
        <h3>${esc(sz.platform[p])}</h3>
        <p class="mc-itelet mc-itelet--${it}">${IKON[it]} ${esc(sz.itelet[it])}</p>
        <p>${esc(sz.ok[h][p])}</p>${tobb}
        <a href="${esc(FORRASOK[p])}" target="_blank" rel="noopener">${esc(sz.forras)} ↗</a>
      </article>`;
}

/** 🎨 12-09: az eredmény eleje — mit választottál (+ vissza a választóhoz), mobilon a 3 ítélet egy pillantásra. */
function fejresz(sz, h) {
  const sorok = PLATFORMOK.map(p => {
    const it = ITELET[h][p];
    return `<a class="mc-o--${it}" href="#mcK-${h}-${p}"><span>${esc(sz.platform[p])}</span><i>${IKON[it]} ${esc(sz.itelet[it])}</i></a>`;
  });
  return `<p class="mc-valasztas"><span>${esc(sz.lapCim)}: <strong>${esc(sz.helyzet[h])}</strong></span><a href="#mcS1">${esc(sz.masik)}</a></p>
      <nav class="mc-osszegzo" aria-label="${esc(sz.s2)}">
        ${sorok.join('\n        ')}
      </nav>`;
}

/**
 * A /ai-label lap törzse (a pageShell <main>-jébe).
 * @param {object} sz  miCimkeSzoveg(lang)
 * @param {{lp?: string, hirdetes?: string, muhelyHref?: string}} [opts]
 *   lp: nyelvi előtag; hirdetes: a kész hirdetés-blokk; muhelyHref: a Kreátor-műhely útvonala (vissza-link)
 */
export function miCimkeHtml(sz, { lp = '', hirdetes = '', muhelyHref = '' } = {}) {
  const datum = new Date(ELLENORIZVE + 'T12:00:00Z').toLocaleDateString(sz.datum, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  return `<style id="mcCss">${css()}</style>
<div class="fx-page mc-page">
  ${muhelyHref ? `<a class="fx-vissza-link" href="${esc(muhelyHref)}">← ${esc(sz.back)}</a>` : ''}
  <section class="fx-top">
    <div class="fx-top-t">
      <p class="fx-badges"><span class="fx-badge"><span aria-hidden="true">📘</span> ${esc(sz.badge)}</span><span class="fx-beta">🧪 ${esc(sz.beta)}</span></p>
      <h1 class="fx-h1">${esc(sz.h1)}</h1>
      <p class="fx-lead">${esc(sz.lead)}</p>
    </div>
    ${lap(sz)}
  </section>
  <div class="mc-eszkoz">
    ${HELYZETEK.map(h => `<input type="radio" class="mc-radio" name="mcHelyzet" id="mcH-${h}" value="${h}">`).join('\n    ')}
    <section class="fx-lap mc-lap mc-l1" aria-labelledby="mcS1">
      <div class="fx-lap-fej"><h2 class="fx-lap-h" id="mcS1"><span class="fx-num">1</span>${esc(sz.s1)}</h2></div>
      <div class="mc-valaszto">
        ${HELYZETEK.map(h => `<label class="mc-csempe" for="mcH-${h}">${esc(sz.helyzet[h])}</label>`).join('\n        ')}
      </div>
    </section>
    <section class="fx-lap mc-lap mc-l2" id="mcEredmeny" aria-labelledby="mcS2" aria-live="polite">
      <div class="fx-lap-fej"><h2 class="fx-lap-h" id="mcS2"><span class="fx-num">2</span>${esc(sz.s2)}</h2></div>
      <p class="mc-valassz">${esc(sz.valassz)}</p>
      ${HELYZETEK.map(h => `<div class="mc-ered mc-ered--${h}">
      ${fejresz(sz, h)}
      ${PLATFORMOK.map(p => kartya(sz, h, p)).join('\n      ')}
      </div>`).join('\n      ')}
      <p class="fx-warn mc-tipp"><span aria-hidden="true">💡</span> ${esc(sz.tipp)}</p>
    </section>
  </div>
  ${hirdetes}
  <p class="mc-lab">${esc(sz.ellenorizve(datum))} ${PLATFORMOK.map(p => `<a href="${esc(FORRASOK[p])}" target="_blank" rel="noopener">${esc(sz.platform[p])}</a>`).join(' · ')}</p>
</div>
<script>${GORGET}</script>`;
}
