// ===================================================================
// 🧩 PROMPTÉPÍTŐ-DOBOZ AZ ÚTMUTATÓKBAN (2026-12-03, user: „lehet hogy nem hívtuk fel rá a figyelmet”)
// ===================================================================
// MÉRVE 10-21 → 12-02: a Promptépítő 16 megnyitás, ebből 12 kívülről (11 a 10-24-i FB-poszt napján).
// A lépések UTÁNI apró sor (g-tovabb, 10-23 óta minden útmutatóban) ~5500 útmutató-megnyitásból
// ~4 kattintást hozott. A medián olvasó a cikk feléig jut, az a sor a lap alsó harmadában van.
//
// PRÓBA: feltűnő doboz az ELSŐ 💬 példás lépés végén (a ✅/🔄 doboz után, a „Következő lépés”
// előtt) — ott, ahol az olvasó épp egy példapromptot lát. 251 asszisztens-útmutatóból 170-ben ez az
// 1. lépés. MI-ASSZISZTENS-útmutatóban (core/eszkoz-lap.js → /tools) + a „prompt” slugú általános
// útmutatóban: a Promptépítő SZÖVEGES kérést épít (e-mail, összefoglaló, terv…), képhez/videóhoz/zenéhez
// nem — ezért a kép/videó/zene/hang témájú útmutató kimarad (NEM_SZOVEG_RX).
//
// MÉRÉS: a traffic-log megtekintés − belépő = belső kattintás (alap: ~4 / 6 hét). Kiértékelés ~12-18:
// legalább ~10× → a figyelem volt a gond, érdemes fejleszteni; alig változik → lezárjuk.
// KI: PB_DOBOZ_BE = false (a teszt őrzi, hogy kikapcsolva SEHOL nincs doboz).
// ===================================================================

import { utmutatoLapja } from './eszkoz-lap.js';

export const PB_DOBOZ_BE = true;

// Asszisztens, de a Promptépítő kimenete nem illik hozzá: kódolás, hangvezérlés, készülék-funkciók.
export const KIZART_ESZKOZOK = new Set(['GitHub Copilot', 'MiniMax Code', 'Alexa+', 'Apple Intelligence']);

const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// A Promptépítő SZÖVEGES kérést épít: kép/fotó/videó/zene/hang témájú útmutatóba nem illik (a slug angol, minden nyelven ugyanaz).
export const NEM_SZOVEG_RX = /(?:^|-)(?:image|images|photo|photos|picture|pictures|video|videos|art|drawing|music|song|songs|voice|background|logo)(?:-|$)/i;
const PROMPT_RX = /(?:^|-)prompts?(?:-|$)/i;

/**
 * Kap-e az útmutató dobozt? (g: { tool, company, slug })
 * • MI-asszisztens útmutató (core/eszkoz-lap.js → /tools), kivéve KIZART_ESZKOZOK;
 * • eszköz nélküli ÁLTALÁNOS útmutató, ha a slugjában ott a „prompt” (pl. „how to write a clear prompt…”);
 * • egyik sem, ha a téma kép/videó/zene/hang (NEM_SZOVEG_RX).
 */
export function pbDobozKell(g, be = PB_DOBOZ_BE) {
  if (!be || !g) return false;
  const slug = String(g.slug || '');
  if (NEM_SZOVEG_RX.test(slug)) return false;
  const nev = String(g.tool || g.company || '').trim();
  if (KIZART_ESZKOZOK.has(nev)) return false;
  const lap = utmutatoLapja(g);
  if (lap === 'tools') return true;
  return lap === 'guides' && PROMPT_RX.test(slug);
}

/**
 * A doboz HTML-je. sz = eszkozSzoveg(LANG).pb (cta + ing + eroSzint), href = '../prompt-builder'.
 * A bal oldali „épülő prompt” rajz a Promptépítő saját elemeiből áll (összetevők + prompt-erő),
 * hogy az olvasó lássa, mit kap — nem díszítés.
 */
export function pbDobozHtml(sz, href) {
  const c = sz && sz.cta;
  if (!c || !href) return '';
  const ing = sz.ing || {};
  const chips = [ing.feladat, ing.hatter, ing.kinek].filter(Boolean)
    .map(t => `<span class="g-pb__chip">✓ ${esc(t)}</span>`).join('');
  const ero = Array.isArray(sz.eroSzint) ? sz.eroSzint[sz.eroSzint.length - 1] : '';
  return `<div class="g-pb">`
    + `<div class="g-pb__art" aria-hidden="true">${chips}`
    + `<span class="g-pb__meter"><span class="g-pb__bar"><i></i></span>${esc(sz.ero || '')}: <strong>${esc(ero)}</strong></span></div>`
    + `<div class="g-pb__txt"><span class="g-pb__kicker">🧩 ${esc(c.kicker)}</span>`
    + `<strong class="g-pb__h">${esc(c.h)}</strong>`
    + `<span class="g-pb__p">${esc(c.p)}</span>`
    + `<a class="g-pb__btn" href="${esc(href)}">${esc(c.btn)} →</a>`
    + `<span class="g-pb__meta">${esc(c.meta)}</span></div>`
    + `</div>`;
}

// ===================================================================
// ÚJ DOBOZ (2026-12-18, kapcsoló: PB_DOBOZ_UJ_BE a core/promptepito.js-ben)
// ===================================================================
// MÉRVE 12-03 → 12-17: a fenti doboz ~900 megnyitásból 4 kattintást hozott — egy gomb, és nem látszik, mit kap
// az olvasó. Az új dobozban az ELSŐ kérdésre helyben lehet válaszolni: 6 képes csempe, sima link (nincs szkript).
// • LEVÉLÍRÓ útmutató → mit szeretnél elérni (a levél-feladat első kérdése);
// • KÉPKÉSZÍTŐ útmutató → mi legyen a képen (eddig nem kapott dobozt, mert nem volt képes feladat);
// • minden más, ami a régit is megkapta → mihez kell prompt.
// Csak a slug dönt, szándékosan szűken: a „photo” többnyire nem képkészítés (hűtőfotó, szöveg kiolvasása),
// az „inbox/gmail” pedig rendezés, nem levélírás.
const LEVEL_RX = /(?:^|-)e?mails?(?:-|$)/i, LEVELIRO_RX = /(?:^|-)(?:write|writing|draft|reply|replies|rewrite|polish|refund|follow-up)(?:-|$)/i;
const KEP_RX = /(?:^|-)(?:image|images|picture|pictures)(?:-|$)/i, NEM_KEP_RX = /(?:^|-)(?:video|videos|music|song|songs|voice|photo|photos|background|logo)(?:-|$)/i;

/** 'email' | 'image' | 'goals' | '' (= nincs doboz) */
export function pbDobozFajta(g, be = PB_DOBOZ_BE) {
  if (!be || !g) return '';
  const slug = String(g.slug || ''), nev = String(g.tool || g.company || '').trim();
  if (KIZART_ESZKOZOK.has(nev)) return '';
  if (KEP_RX.test(slug) && !NEM_KEP_RX.test(slug)) return 'image';
  if (!pbDobozKell(g, be)) return '';
  return LEVEL_RX.test(slug) && LEVELIRO_RX.test(slug) ? 'email' : 'goals';
}

/** d = pbDobozAdat(LANG, fajta) (core/promptepito.js): { kicker, h, p, more, meta, kep, l: [{ n, im, q }] } */
export function pbDobozUjHtml(d, href) {
  if (!d || !href || !d.l || !d.l.length) return '';
  const csempe = x => `<a class="g-pbu__a" href="${esc(href + x.q)}"><span class="g-pbu__i" aria-hidden="true"><img src="${esc(d.kep + x.im)}.webp" alt="${esc(x.n.replace(/\u00ad/g, ''))}" width="480" height="320" loading="lazy" decoding="async"></span>${esc(x.n)}</a>`;
  return `<div class="g-pbu"><span class="g-pbu__k">🧩 ${esc(d.kicker)}</span><strong class="g-pbu__h">${esc(d.h)}</strong><span class="g-pbu__p">${esc(d.p)}</span>`
    + `<div class="g-pbu__r">${d.l.map(csempe).join('')}</div>`
    + `<a class="g-pbu__m" href="${esc(href)}">${esc(d.more)}</a><span class="g-pbu__l">${esc(d.meta)}</span></div>`;
}

export default { PB_DOBOZ_BE, KIZART_ESZKOZOK, pbDobozKell, pbDobozHtml, pbDobozFajta, pbDobozUjHtml };
