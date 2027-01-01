// ===================================================================
// 🧩 PROMPTÉPÍTŐ-REKLÁM REEL — 2–3 naponta (2026-12-03, user: „jó lenne két-három naponta
//    social médián is felhívni rá a figyelmet!”)
// ===================================================================
// UGYANAZ AZ ÚT, MINT A CSOMAG-REKLÁMÉ (core/packs-reel.js): a napi Reel-sáv egy helyét veszi el
// (aznap a reklám + 1 útmutató-Reel), a Make Reel-forgatókönyvén megy Facebookra. A TikTokra NEM
// (oda csak útmutató-videó mehet — reel-post.js 10-11). Make-keret: nem nő (a helyet veszi el).
//
// 🔁 MINDEN VIDEÓ MÁS CÉLLAL NYIT (a Promptépítő 6 csempéje: e-mail, összefoglaló, magyarázat, terv,
// ötletelés, szövegjavítás) — ugyanaz a videó 2–3 naponta fárasztaná a követőket. A sorszám a
// memory/pb-reel.json `n` mezője.
//
// ⚠️ ÁR NEM JELENHET MEG (feedback-arakat-nem-kozlunk; a teszt őrzi). Az „ingyenes” igaz: a
// Promptépítő a látogató böngészőjében fut, regisztráció nélkül.
// ⚠️ KÉPESSÉGET NEM TALÁLUNK KI: a táblák csak azt mondják, amit az eszköz tényleg tud
// (kérdések → kész, másolható prompt; ChatGPT/Gemini/Claude — az eszköz saját leírása is ezt mondja).
//
// KI: PB_REEL_BE = false (BE 12-03 óta). Mérés: a /prompt-builder BELÉPŐI (traffic-log visits) a posztnapokon.
// ===================================================================
import { tordel } from './short-video.js';
import { AI_JELOLES } from './social-text.js';
import { PROMO_NAP } from './packs-reel.js';

export const PB_REEL_BE = true;   // ✅ BE 12-03 este (user „oké” a mintavideók után)

/** A videó fájlneve (nem cikk-slug) — website/assets/video/shorts/prompt-builder.mp4 */
export const PB_SLUG = 'prompt-builder';

/** Két reklám között legalább ennyi nap: 2,5 → a napi 3 futás miatt felváltva 2 és 3 nap. */
export const PB_SZUNET_NAP = 2.5;

/** Kampány alatt a dátum dönt; ez csak a csúszás utáni torlódást fogja meg (az első videó 01-02-án 12-31 este után ~1,3 nappal jön). */
export const KAMPANY_SZUNET_NAP = 1;

/** Az eszköz oldala — ide visz a leírás linkje. */
export const PB_UT = '/prompt-builder';

// A Promptépítő 6 céljához (core/ingyenes-eszkozok-szoveg.js GOALS) egy-egy nyitó tábla + borító-téma.
export const PB_CELOK = [
  { id: 'email', nagy: 'A hard email to write?', kicsi: 'To your landlord, your boss, a company',
    mond: 'Got a hard email to write? To your landlord, your boss, or a company?',
    tema: /\b(email|e-mail|reply|inbox|letter)\b/i },
  { id: 'summary', nagy: 'Too long to read?', kicsi: 'A long email, an article, a document',
    mond: 'Too long to read? A long email, an article, a document?',
    tema: /\b(summar\w*|article|document|pdf|read)\b/i },
  { id: 'explain', nagy: 'A confusing letter?', kicsi: 'A bill, a term, a form',
    mond: 'Got a confusing letter, a bill, or a term you do not understand?',
    tema: /\b(explain\w*|bill|letter|understand|term)\b/i },
  { id: 'plan', nagy: 'A busy week to plan?', kicsi: 'A trip, a move, a project',
    mond: 'A busy week, a trip, or a project to plan?',
    tema: /\b(plan\w*|trip|travel|week|schedule|calendar)\b/i },
  { id: 'ideas', nagy: 'Stuck for ideas?', kicsi: 'Gifts, names, dinners',
    mond: 'Stuck for ideas? Gifts, names, or what to cook tonight?',
    tema: /\b(idea\w*|gift|brainstorm|dinner|meal|recipe)\b/i },
  { id: 'fix', nagy: 'Want your text to read better?', kicsi: 'Spelling, tone, clarity',
    mond: 'Want your text to read better? Spelling, tone, and clarity?',
    tema: /\b(writ\w*|grammar|spelling|tone|rewrite|proofread)\b/i }
];

const nap = (iso) => (typeof iso === 'string' && iso.length >= 10) ? iso.slice(0, 10) : '';

/**
 * Menjen-e MOST Promptépítő-reklám? Tiszta függvény (a teszt nem fájlokon át kérdez).
 * • kapcsoló BE · • NEM a csomag-reklám napja (vasárnap), és ma nem ment csomag-reklám
 *   (egy napon EGY reklám-Reel) · • ma még nem ment · • eltelt a szünet.
 * 📣 `kampany` = a soros kampány-videó legkorábbi napja (core/vago-reel.js kampanyNap): akkor a DÁTUM dönt; ha egy nap
 *   kimaradt, a csúszó videó után is marad legalább 1 nap.
 * @param {{now?:number, utolso?:string, packsUtolso?:string, be?:boolean, kampany?:string}} o
 */
export function pbReelKell({ now = Date.now(), utolso = '', packsUtolso = '', be = PB_REEL_BE, kampany = '' } = {}) {
  if (!be) return { kell: false, ok: 'kikapcsolva (PB_REEL_BE)' };
  const d = new Date(now);
  const ma = d.toISOString().slice(0, 10);
  if (d.getUTCDay() === PROMO_NAP) return { kell: false, ok: 'ma a csomag-reklám napja van' };
  if (nap(packsUtolso) === ma) return { kell: false, ok: 'ma már ment csomag-reklám' };
  if (nap(utolso) === ma) return { kell: false, ok: 'ma már ment Promptépítő-reklám' };
  if (kampany && ma < kampany) return { kell: false, ok: 'a szerkesztő-kampány következő videója ' + kampany + '-án megy' };
  const szunet = kampany ? KAMPANY_SZUNET_NAP : PB_SZUNET_NAP;
  if (utolso) {
    const eltelt = (now - Date.parse(utolso)) / 86400000;
    // olvashatatlan időbélyeg (NaN) NEM némítja el örökre a csatornát
    if (Number.isFinite(eltelt) && eltelt < szunet) return { kell: false, ok: 'csak ' + eltelt.toFixed(1) + ' nap telt el az előző óta' };
  }
  return { kell: true, ok: '' };
}

/** A soron következő cél (a sorszám körbejár a 6 célon). */
export function pbCel(n = 0) {
  const i = ((Math.floor(Number(n) || 0) % PB_CELOK.length) + PB_CELOK.length) % PB_CELOK.length;
  return PB_CELOK[i];
}

/**
 * A videó táblái: 1 nyitó (a soros cél) + 2 közös + záró (12-27: 6 → 4 tábla, 32 → ~14 mp; a néző 2 mp után dönt). A közös táblák az eszköz VALÓDI működését
 * mondják (core/ingyenes-eszkozok-szoveg.js pb.lead/card): kérdések → kész prompt → másolás.
 */
export function pbKartyak(n = 0) {
  const c = pbCel(n);
  const nyers = [
    { nagy: c.nagy, kicsi: c.kicsi, mond: c.mond },
    { nagy: 'Answer a few quick questions', kicsi: 'What you need, who it is for, the tone',
      mond: 'Answer a few quick questions.' },
    { nagy: 'Get a clear, ready prompt', kicsi: 'Copy it into ChatGPT, Gemini or Claude',
      mond: 'You get a clear prompt, ready to copy.' }
  ];
  const cards = nyers.map(k => ({ cimke: '', nagy: tordel(k.nagy), kicsi: k.kicsi, mond: k.mond }));
  // A záró tábla kézzel tört (tördelő nélkül), hogy a „/prompt-builder” egyben maradjon.
  cards.push({ cimke: '', nagy: 'aiworldhq.com\n/prompt-builder', kicsi: 'Free · no sign-up',
    mond: 'Try it free at aiworldhq dot com.' });
  return { cards, cel: c.id };
}

/**
 * 🖼️ A táblák háttere: a PROMPTÉPÍTŐ SAJÁT képernyői (website/assets/promo/pb/, telefonos képernyőkép
 * 1080×1920 — a 12-03-i első mintában az útmutató-borítók véletlenszerűek voltak: pirulásdoboz, neonspirál).
 * Sorrend: célválasztó (a soros cél kijelölve) → kitöltött kérdések → kész prompt („great”) → az eszköz fejléce. Ha bármelyik hiányzik: null (→ pbTemak tartalék).
 */
export function pbKepUtak({ ROOT, join, existsSync, n = 0 }) {
  const g = pbCel(n).id;
  const dir = join(ROOT, 'website', 'assets', 'promo', 'pb');
  const ut = ['tiles-' + g, 'form-' + g, 'out-' + g, 'hero'].map(f => join(dir, f + '.jpg'));
  return ut.every(u => existsSync(u)) ? ut : null;
}

/** A borító-témák a táblák sorrendjében (a csomag-reklám promoKepUtak-jának adható). */
export function pbTemak(n = 0) {
  const c = pbCel(n);
  return [c.tema, /\b(chatgpt|gemini|claude)\b/i, /\b(prompt\w*|template)\b/i, null];
}

/** A Reel alá kerülő szöveg. A link a poszt egyetlen célja. */
export function pbCaption({ site = 'https://aiworldhq.com', n = 0 } = {}) {
  const c = pbCel(n);
  return `${c.mond} Our free Prompt Builder asks you a few quick questions and turns your answers into a clear prompt you can copy into ChatGPT, Gemini or Claude. No sign-up, and it runs in your browser.`
    + `\n\n👉 ${String(site).replace(/\/$/, '')}${PB_UT}`
    + `\n\n${AI_JELOLES}`;
}

export default { PB_REEL_BE, PB_SLUG, PB_SZUNET_NAP, PB_UT, PB_CELOK, pbReelKell, pbCel, pbKartyak, pbKepUtak, pbTemak, pbCaption };
