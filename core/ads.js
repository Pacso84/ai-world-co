// ===================================================================
// HIRDETÉS-KAPCSOLÓ — Google AdSense (2026-10-01)
// ===================================================================
// A user döntése: „senki nem támogat! rakjunk ki reklámokat, jó lenne, ha
// eltartaná magát". Előtte kimérve és a user elé téve: ~1600 oldalmegtekintés/hó
// mellett ~$2–6/hó várható, a Google $100-nál fizet ki. A választott változat
// a LEGKEVÉSBÉ KOCKÁZATOS: EGY hirdetés, a cikk LEGALJÁN, a szöveg után.
//
// ⚠️ MIÉRT CSAK EGY, ÉS MIÉRT ALUL: a forgalom 82%-a Facebook, és a Meta
// visszaveszi az elérést azoktól a linkektől, amelyek hirdetéssel teli
// oldalra visznek. Az automatikus hirdetéseket (Auto ads) az AdSense-ben
// KI kell hagyni — azok annyit raknak ki, amennyit a Google jónak lát.
//
// KÉT SZAKASZ, a config.json `website.ads` blokkjából:
//   1) enabled + client  → fejléc-kód + ads.txt: a Google ebből igazolja az
//      oldalt, de LÁTHATÓ hirdetés még nincs (nincs egység).
//   2) + slot            → a cikkek alján megjelenik az egyetlen egység.
// Hibás azonosító NEM kapcsol be semmit: egy elgépelés ne vigyen ki törött
// kódot 3000 oldalra.
//
// Az azonosító (ca-pub-…) NEM titok: minden hirdetéses oldal HTML-jében
// látszik, ezért mehet a nyilvános configba.
// ===================================================================

import { midStepNo, masodikStepNo } from './mid-guide.js';

const KLIENS_MINTA = /^ca-pub-\d{16}$/;
const SLOT_MINTA = /^\d{6,20}$/;

/** A hirdetés jelölése — az olvasó lássa, hogy ez nem a mi tartalmunk. */
export const CIMKE = { en: 'Advertisement', hu: 'Hirdetés', es: 'Publicidad' };

/** A config.json `website` blokkjából: be van-e kapcsolva, és mivel. */
export function hirdetesBeallitas(web) {
  const a = (web && web.ads) || {};
  const kliens = String(a.client || '').trim();
  const slot = String(a.slot || '').trim();
  const be = a.enabled === true && KLIENS_MINTA.test(kliens);
  // 🙏 HIRDETÉSBLOKKOLÁS-HELYREÁLLÍTÁS (2026-10-30): CSAK `adblock_recovery: true` ÉS bekapcsolt hirdetés mellett.
  return { be, kliens: be ? kliens : '', slot: be && SLOT_MINTA.test(slot) ? slot : '', helyreallitas: be && a.adblock_recovery === true };
}

/** A <head>-be: a Google betöltője + a fiók-igazoló meta (+ kapcsolóval a blokkoló-üzenet betöltője). */
export function fejKod(h) {
  if (!h || !h.be) return '';
  return `<meta name="google-adsense-account" content="${h.kliens}">\n`
    + `  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${h.kliens}" crossorigin="anonymous"></script>`
    + helyreallitasKod(h);
}

// ── 🙏 HIRDETÉSBLOKKOLÓK: a Google HIVATALOS, BEZÁRHATÓ kérése (2026-10-30, user: „rá kéne venni őket… de az olvasói
// élményt ne rontsuk”). AdSense → Adatvédelem és üzenetek → Hirdetésblokkolás-helyreállítás. A blokkoló az
// adsbygoogle.js-t letiltja, ezért ehhez külön betöltő kell (fundingchoicesmessages, ?ers=1) + a „jelen vagyok”
// jelzés. Az üzenet szövegét, a bezárhatóságot és a gyakoriságot az AdSense-fiók adja — NEM fal, a tartalom olvasható.
// Élesítés előtt a kódot az AdSense által adott hivatalos kódrészlettel összevetni.
export function helyreallitasKod(h) {
  if (!h || !h.be || !h.helyreallitas) return '';
  const pub = h.kliens.replace(/^ca-/, '');
  return `\n  <script async src="https://fundingchoicesmessages.google.com/i/${pub}?ers=1"></script>`
    + `<script>(function(){function signalGooglefcPresent(){if(!window.frames['googlefcPresent']){if(document.body){var i=document.createElement('iframe');i.style='width:0;height:0;border:none;z-index:-1000;left:-1000px;top:-1000px;';i.style.display='none';i.name='googlefcPresent';document.body.appendChild(i);}else{setTimeout(signalGooglefcPresent,0);}}}signalGooglefcPresent();})();</script>`;
}

// ── ÜRES DOBOZ NEM MARADHAT (2026-10-14, user: „csak töltve látszódjon") ──
// Élőben mérve: a személyazonosság-igazolásig a Google 280 px-t lefoglalt, de hirdetést
// nem küldött, így minden cikk alján üres „ADVERTISEMENT” sáv állt. A Google az <ins>
// `data-ad-status` attribútumában jelzi az eredményt („filled” / „unfilled”) — de igazolás
// előtt SEMMIT nem ír, ezért kell az időkorlát is. A dobozt NEM rejtjük el előre: rejtett
// helyre a Google nem kér hirdetést. Csak a címke és a vonal vár a megérkezésre (style.css).
// 10-30: 8 → 20 mp, és CSAK akkor rejt, ha a Google még SEMMIT nem jelzett (nincs data-ad-status). Lassú mobilneten
// a 8 mp után érkező hirdetés rejtett dobozba került → elveszett megjelenés. Az „unfilled” továbbra is AZONNAL rejt.
// ── 🤖 ROBOTNAK NINCS HIRDETÉSKÉRÉS (2026-11-13, user: „rádbízom”) ──
// AdSense 11-06–12: a kérések ~39%-a robotországokból (CN, BR, SG, HK, VN, DE, AR) jött, ~0% kitöltéssel →
// a lefedettség 19,9%. Az automatizált böngésző (`navigator.webdriver === true`, pl. fej nélküli Chrome) nem
// kér hirdetést, a doboza azonnal rejtve. Hirdetést NEM kérni mindig szabályos; ember böngészőjében ez hamis.
/** Ennyi ideig vár a látogató képernyőjén a hirdetésre, mielőtt az üres dobozt elrejti. */
export const URES_VARAS_MS = 20000;

// ── 🧑 CSAK EMBERNEK KÉRÜNK HIRDETÉST (2026-12-28, user: „utána majd folytatjuk”) ──
// MÉRVE (AdSense 12-21–27): 960 oldal, 462 kérés, 32 megjelenés = 6,9%. Chrome 388 kérésből 12 (3%), Safari + Edge +
// Firefox 35-ből 20 (57%) → a „Chrome” zöme Chrome-nak álcázott robot; a navigator.webdriver ezeket nem fogja meg.
// Bekapcsolva a kérés az ELSŐ valódi mozdulatig vár: érintés, kattintás, görgő, billentyű vagy TÉNYLEG elmozduló egér
// (a Chrome betöltéskor álló egérnél is küld egy mousemove-ot → két különböző hely kell). A puszta „scroll” nem elég:
// azt a window.scrollTo is kiváltja, és egy #horgony is.
// SZABÁLY (support.google.com/adsense 1354736, 16737, 9042142, újraolvasva 12-28): a kérés késleltetése nincs tiltva,
// a robotforgalom kiszűrése a mi dolgunk; tilos az elrejtés és a kattintásra terelés — ez egyiket sem teszi: a doboz a
// helyén marad, az üresség-időzítő csak a kérés UTÁN indul (elrejtett dobozba így sosem kérünk).
export const HIRDETES_EMBER_BE = false;   // true = élesben is; false = minden oldalbetöltés azonnal kér (12-28 előtti mód)
const EMBER_KOD = `var k=[],kesz=0,p=null,N=['touchstart','pointerdown','wheel','keydown','mousemove'];`
  + `function el(e){if(kesz||!e.isTrusted)return;if(e.type==='mousemove'){var h=e.screenX+','+e.screenY;if(p===null||p===h){p=h;return;}}`
  + `kesz=1;N.forEach(function(n){window.removeEventListener(n,el,true);});ker();k.forEach(function(f){f();});}`
  + `N.forEach(function(n){window.addEventListener(n,el,{capture:true,passive:true});});if(a)a.adUtan=function(f){kesz?f():k.push(f);};`;

/** Az EGYETLEN hirdetés-egység a cikk aljára — vagy üres, ha nincs egység. */
export function hirdetesBlokk(h, lang, { ember = HIRDETES_EMBER_BE } = {}) {
  if (!h || !h.be || !h.slot) return '';
  const cimke = CIMKE[lang] || CIMKE.en;
  return `<aside class="ad-slot" aria-label="${cimke}">
      <p class="ad-slot__label">${cimke}</p>
      <ins class="adsbygoogle" style="display:block" data-ad-client="${h.kliens}" data-ad-slot="${h.slot}" data-ad-format="auto" data-full-width-responsive="true"></ins>
      <script>(function(a){if(navigator.webdriver){if(a)a.classList.add('ad-slot--ures');return;}${ember ? `function ker(){(window.adsbygoogle=window.adsbygoogle||[]).push({});}${EMBER_KOD}` : '(window.adsbygoogle=window.adsbygoogle||[]).push({});'}})(document.currentScript&&document.currentScript.parentNode);</script>
      <script>(function(a){if(!a||!window.MutationObserver)return;var i=a.querySelector('ins.adsbygoogle');if(!i)return;`
    + `function nez(){var s=i.getAttribute('data-ad-status');if(s==='filled'){a.classList.add('ad-slot--tele');a.classList.remove('ad-slot--ures');}else if(s==='unfilled'){a.classList.add('ad-slot--ures');}}`
    + `new MutationObserver(nez).observe(i,{attributes:true,attributeFilter:['data-ad-status']});nez();`
    + `function var_(){setTimeout(function(){if(!a.classList.contains('ad-slot--tele')&&!i.getAttribute('data-ad-status'))a.classList.add('ad-slot--ures');},${URES_VARAS_MS});}`
    + `function indul(){if(window.IntersectionObserver){var o=new IntersectionObserver(function(e){if(e[0]&&e[0].isIntersecting){o.disconnect();var_();}});o.observe(a);}else var_();}`
    + (ember ? `a.adUtan?a.adUtan(indul):indul();` : `indul();`)
    + `})(document.currentScript&&document.currentScript.parentNode);</script>
    </aside>`;
}

// ── A HIRDETÉS A CIKK KÖZEPÉN (2026-10-16, user: „igen, ha szerinted jó ötlet!") ──────────
// Mérve (AdSense, 10-15): 57 oldalmegtekintésből csak 11 hirdetéskérés (a kitöltés 82%) — a
// cikk aljáig kevesen jutnak el. A darabszám MARAD EGY (lásd a fejlécet: a Meta a hirdetéssel
// TELI oldalakat bünteti, egy szövegközi hirdetést nem), csak a helye kerül feljebb, a ~40%-hoz.
// Ahol nincs alkalmas hely, a hívó a régi helyre, a cikk aljára teszi (`kozepen: false`).
export const KOZEP_CEL = 0.4;          // a látható szöveg ennyiedénél
export const HIR_SAV = [0.2, 0.7];     // hírben: ennél korábban/későbben nem
export const HIR_MIN_SZO = 150;        // rövidebb hírben nincs „közép" — marad alul
const szoszam = s => String(s).replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;

/** Hír: két BEKEZDÉS közé (nem alcím, doboz vagy lista mellé), a ~40%-hoz legközelebb. */
export function hirdetesHirbe(html, blokk) {
  if (!html || !blokk) return { html, kozepen: false };
  const ossz = szoszam(html);
  if (ossz < HIR_MIN_SZO) return { html, kozepen: false };
  let legjobb = null;
  for (const m of html.matchAll(/<\/p>(?=\s*<p[\s>])/gi)) {
    const at = m.index + m[0].length;
    const elotte = szoszam(html.slice(0, at));
    if (elotte < ossz * HIR_SAV[0] || elotte > ossz * HIR_SAV[1]) continue;
    const tav = Math.abs(elotte - ossz * KOZEP_CEL);
    if (!legjobb || tav < legjobb.tav) legjobb = { at, tav };
  }
  if (!legjobb) return { html, kozepen: false };
  return { html: html.slice(0, legjobb.at) + blokk + html.slice(legjobb.at), kozepen: true };
}

/**
 * Útmutató: hányadik LÉPÉS ELÉ kerüljön (0 = sehova)? A ~40%-hoz legközelebbi lépés-határ, de
 * SOHA nem az „olvass tovább" doboz(ok) helye (core/mid-guide.js) — két doboz egymás mellett
 * tolakodó. Egész számokkal mér (5·(j−1) vs 2·n), hogy a döntetlen ne a lebegőpontos zajon dőljön el.
 * 3→2 (3 lépésnél nincs doboz), 4→2, 5→2, 6→3, 7→3, 8→4, 11→5.
 */
export function lepesHirdetesHely(stepCount) {
  if (!Number.isInteger(stepCount) || stepCount < 2) return 0;
  const tilos = new Set([midStepNo(stepCount), masodikStepNo(stepCount)]);
  let legjobb = 0, legjobbTav = Infinity;
  for (let j = 2; j <= stepCount; j++) {
    if (tilos.has(j)) continue;
    const tav = Math.abs(5 * (j - 1) - 2 * stepCount);
    if (tav < legjobbTav) { legjobb = j; legjobbTav = tav; }
  }
  return legjobb;
}

/** Útmutató: a hirdetés a kiválasztott lépés ELÉ. Ha a lépés-jelölő nincs meg → nem tippelünk. */
export function hirdetesLepesek(blocksHtml, stepCount, blokk) {
  if (!blocksHtml || !blokk) return { html: blocksHtml, kozepen: false };
  const j = lepesHirdetesHely(stepCount);
  // Az osztály-lista változhat (élőben „g-step g-slide") → a lépés-azonosítóra illesztünk.
  const at = j ? blocksHtml.search(new RegExp(`<div class="g-step(?: [^"]*)?" id="step-${j}"`)) : -1;
  if (at < 0) return { html: blocksHtml, kozepen: false };
  return { html: blocksHtml.slice(0, at) + blokk + blocksHtml.slice(at), kozepen: true };
}

// ── GYŰJTŐOLDALAK (2026-10-30, user: „nem minden hirdetés-ablak van fent… de az olvasói élményt ne rontsuk”) ──
// A főoldal (a legtöbb belépő), /guides, a témaoldalak, /glossary, /tools és /archive eddig hirdetés NÉLKÜL
// ment. Itt is EGY hirdetés, egy természetes szünetben (két szakasz / két csempe-blokk közé), soha nem az
// első szakasz előtt. /privacy, /wizard, 404: szándékosan NINCS. (/about 11-01 óta EGYET kap, a kezdő útmutatók
// után — user: „nincs hirdetés … rólunk”, e4408a62.)
/** Szakaszok közé, a ~40%-nál; legalább egy szakasz ELŐTTE. Egy szakasznál utána. Üres blokk → csak összefűz. */
export function hirdetesKozbe(darabok, blokk) {
  const d = (darabok || []).filter(Boolean);
  if (!blokk || !d.length) return d.join('\n');
  if (d.length === 1) return d[0] + '\n' + blokk;
  const i = Math.min(d.length - 1, Math.max(1, Math.round(d.length * KOZEP_CEL)));
  return [...d.slice(0, i), blokk, ...d.slice(i)].join('\n');
}

export const RACS_LEPES = 6;   // a csemperács ennyi többszörösénél vágható (1, 2 és 3 oszlopnál is sorhatár)
/** Csemperács kettévágva, a hirdetés a két rács KÖZÉ (nem rácscellába). Kevés csempénél a rács alá. */
export function hirdetesRacsba(csempek, blokk, keret) {
  const c = csempek || [];
  if (!blokk) return keret(c);
  if (c.length < RACS_LEPES * 2) return keret(c) + '\n' + blokk;
  const i = Math.max(RACS_LEPES, Math.min(c.length - RACS_LEPES, Math.round(c.length * KOZEP_CEL / RACS_LEPES) * RACS_LEPES));
  return keret(c.slice(0, i)) + '\n' + blokk + '\n' + keret(c.slice(i));
}

/** Az ads.txt tartalma (a Google hivatalos sora; az f08c… a Google állandó azonosítója). */
export function adsTxt(h) {
  if (!h || !h.be) return '';
  return `google.com, ${h.kliens.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`;
}
