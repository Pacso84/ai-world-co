// ===================================================================
// ✂️ VIDEÓVÁGÓ-REKLÁM REEL — a Promptépítő-Reel sávjában, FELVÁLTVA (2026-12-16)
// ===================================================================
// MIÉRT: a /video-cutter 12-07 óta él, de 12-03…12-15 között 0 látogatója volt; a Promptépítő 16-ot kapott, miután Reel
// hirdette (előtte 0). User 12-16: „oké csináld!”. Terv: docs/superpowers/specs/2026-12-16-vago-reel-design.md
//
// UGYANAZ A SÁV, NINCS TÖBB POSZT: a core/pb-reel.js ütemezése (pbReelKell), számlálója (memory/pb-reel.json `n`) és
// küldője marad; a reklamReel(n) mondja meg, melyik eszköz jön: PÁROS n = Promptépítő, PÁRATLAN n = Videóvágó.
//
// ⚠️ CSAK VALÓDI KÉPESSÉG (core/videovago-szoveg.js): csendvágás, MI-felirat javítható szavakkal, zajszűrés, MP4-letöltés,
//    a videó nem hagyja el az eszközt, legfeljebb 3 perc, béta. Ár, lájk/megosztás-kérés TILOS (a teszt őrzi).
// 🎬 12-28: a vágó a Kreátor-műhelybe költözött (/video-cutter → 301 /creators) → a Reel az új nevet, címet és képet mutatja.
//    A VAGO_SLUG csak a videó belső fájlneve, marad.
// KI: VAGO_REEL_BE = false → minden sorszám a Promptépítőé, mint 12-16 előtt.
// ===================================================================
import { tordel } from './short-video.js';
import { AI_JELOLES } from './social-text.js';
import { demoKepUtak, demoTablak } from './reel-demo.js';
import { PB_CELOK, PB_SLUG, PB_UT, pbCel, pbKartyak, pbKepUtak, pbTemak, pbCaption } from './pb-reel.js';

export const VAGO_REEL_BE = true;   // ✅ BE 2026-12-16 (user a három mintavideó után: „legyen!”) — KI: false

/** A videó fájlneve (website/assets/video/shorts/video-cutter.mp4) és az eszköz oldala. */
export const VAGO_SLUG = 'video-cutter';
export const VAGO_REEL_UT = '/creators';

const ZARO = { nagy: 'aiworldhq.com\n/creators', kicsi: 'Free · stays on your device', kep: 'oldal', kesz: true,
  mond: 'It is free, and your video never leaves your device. Find it in the Creator Workshop, at aiworldhq dot com.' };
const VAGAS = { nagy: 'Cut the silences', kicsi: 'It finds the pauses for you', kep: 'vagva',
  mond: 'Our free video editor finds the pauses and trims them for you.' };
const FELIRAT = { nagy: 'Add captions', kicsi: 'Written by AI, easy to fix', kep: 'felirat',
  mond: 'It writes the captions too. Tap any word to fix it.' };

/** Három nyitás, hogy ne ugyanaz a videó menjen újra (egy nyitás ~2 hetente ismétlődik). */
export const VAGO_CELOK = [
  { id: 'csend', tablak: [{ nagy: 'Too many pauses in your video?', kicsi: 'Trimming them by hand is slow', kep: 'csend',
    mond: 'Too many long pauses in your video?' }, VAGAS, FELIRAT, ZARO] },
  { id: 'felirat', tablak: [{ nagy: 'No captions on your video?', kicsi: 'Typing them by hand is slow', kep: 'nincsfelirat',
    mond: 'No captions on your video yet?' }, { ...FELIRAT, mond: 'Our free video editor writes them for you. Tap any word to fix it.' },
    { ...VAGAS, mond: 'It finds the long pauses too, and trims them.' }, ZARO] },
  { id: 'zaj', tablak: [{ nagy: 'Noisy sound in your video?', kicsi: 'A fan, a hum, the street', kep: 'zaj',
    mond: 'Noisy sound in your video? A fan, a hum, or the street?' },
    { nagy: 'Clean up the audio', kicsi: 'Turns down background noise', kep: 'tiszta', mond: 'Our free video editor turns down the background noise.' },
    { ...FELIRAT, nagy: 'Trim pauses, add captions', mond: 'It trims the pauses and writes the captions too.' }, ZARO] }
];

/** A soron következő nyitás (i körbejár a háromon). */
export function vagoCel(i = 0) {
  const db = VAGO_CELOK.length;
  return VAGO_CELOK[((Math.floor(Number(i) || 0) % db) + db) % db];
}

export function vagoKartyak(i = 0) {
  const c = vagoCel(i);
  return { cel: c.id, cards: c.tablak.map(k => ({ cimke: '', nagy: k.kesz ? k.nagy : tordel(k.nagy), kicsi: k.kicsi, mond: k.mond })) };
}

/** A táblák háttere: saját ábrák + az eszköz oldala (website/assets/promo/vago/). Bármelyik hiányzik → null (tartalék: borítók). */
export function vagoKepUtak({ ROOT, join, existsSync, i = 0 }) {
  const ut = vagoCel(i).tablak.map(k => join(ROOT, 'website', 'assets', 'promo', 'vago', k.kep + '.jpg'));
  return ut.every(u => existsSync(u)) ? ut : null;
}

const vagoTorzs = i => `${vagoCel(i).tablak[0].mond} The free video editor (beta) in our Creator Workshop trims the pauses, cleans up the sound and adds AI captions you can fix word by word. For videos up to 3 minutes. It runs in your browser, so your video never leaves your device.`;

export function vagoCaption({ site = 'https://aiworldhq.com', i = 0 } = {}) {
  return `${vagoTorzs(i)}\n\n👉 ${String(site).replace(/\/$/, '')}${VAGO_REEL_UT}\n\n${AI_JELOLES}`;
}

// ── 📣 EGYHETES KAMPÁNY (user 2027-01-01: „menjen ki 3 naponta egy hétig! Lehet hogy kéne egy kis reklám!”) ──
// A sáv 11–13. videója mind a szerkesztőé, mozgó bemutatóval (core/reel-demo.js), a megadott napokon; utána magától
// visszaáll a Promptépítő ↔ szerkesztő váltás. Az időzítést a pbReelKell kérdezi (kampanyNap). KI: KAMPANY_BE = false.
export const KAMPANY_BE = true;
const MINTA = 'The sample pictures were made with AI, and the edits were done in the editor itself.';
export const KAMPANY = { elso: 11, videok: [
  { nap: '2027-01-02', demo: 'kutya', torzs: 'Messy background in your photo? Tap the subject, take the background out and put a new picture behind it. The free photo editor (beta) in our Creator Workshop runs in your browser, so your photo never leaves your device. ' + MINTA },
  { nap: '2027-01-05', demo: 'video', torzs: 'Too many pauses in your video? The free video editor (beta) in our Creator Workshop finds them and cuts them out, then adds AI captions you can fix word by word. For videos up to 3 minutes. It runs in your browser, so your video never leaves your device.' },
  { nap: '2027-01-08', demo: 'siraly', torzs: 'A bird in your perfect photo? Tap it, erase it, and the editor fills the gap. The free photo editor (beta) in our Creator Workshop runs in your browser, so your photo never leaves your device. ' + MINTA }
] };
const kampanyVideo = (s, be = KAMPANY_BE) => (be && KAMPANY.videok[s - KAMPANY.elso]) || null;
/** A soron következő kampány-videó legkorábbi napja (ÉÉÉÉ-HH-NN), vagy '' ha ez a sorszám nem a kampányé. */
export const kampanyNap = n => (VAGO_REEL_BE && kampanyVideo(Number(n))?.nap) || '';

/**
 * MELYIK ESZKÖZ JÖN? Az egyetlen hely, ahol a sáv megoszlik — a gyártó, a Facebook- és a Buffer-küldő is ezt kérdezi.
 * A Promptépítő célja páros n-nél (n/2 + 2): így a 12-16-ig még nem látott „fix” jön elsőként (n=6), utána sorban a többi.
 */
export function reklamReel(n = 0, { be = VAGO_REEL_BE, kampany = KAMPANY_BE } = {}) {
  const s = Math.max(0, Math.floor(Number(n) || 0));
  const k = be ? kampanyVideo(s, kampany) : null;
  if (k) {
    const cards = demoTablak(k.demo);
    return { eszkoz: 'vago', nev: 'Szerkesztő-bemutató', slug: VAGO_SLUG, ut: VAGO_REEL_UT, cel: 'demo-' + k.demo, demo: k.demo, cards, torzs: k.torzs,
      kepUtak: () => demoKepUtak(k.demo), temak: cards.map(() => /\b(photo\w*|video\w*)\b/i),
      caption: `${k.torzs}\n\n👉 https://aiworldhq.com${VAGO_REEL_UT}\n\n${AI_JELOLES}` };
  }
  if (be && s % 2 === 1) {
    const i = (s - 1) / 2;
    const { cards, cel } = vagoKartyak(i);
    return { eszkoz: 'vago', nev: 'Videóvágó-reklám', slug: VAGO_SLUG, ut: VAGO_REEL_UT, cel, cards, torzs: vagoTorzs(i),
      kepUtak: o => vagoKepUtak({ ...o, i }), temak: cards.map(() => /\b(video\w*|caption\w*)\b/i), caption: vagoCaption({ i }) };
  }
  const p = be ? (s / 2 + 2) % PB_CELOK.length : s;
  const { cards, cel } = pbKartyak(p);
  return { eszkoz: 'pb', nev: 'Promptépítő-reklám', slug: PB_SLUG, ut: PB_UT, cel, cards,
    torzs: `${pbCel(p).mond} Our free Prompt Builder turns a few quick answers into a clear prompt you can copy into ChatGPT, Gemini or Claude. No sign-up, and it runs in your browser.`,
    kepUtak: o => pbKepUtak({ ...o, n: p }), temak: pbTemak(p), caption: pbCaption({ n: p }) };
}

export default { VAGO_REEL_BE, VAGO_SLUG, VAGO_REEL_UT, VAGO_CELOK, vagoCel, vagoKartyak, vagoKepUtak, vagoCaption, reklamReel };
