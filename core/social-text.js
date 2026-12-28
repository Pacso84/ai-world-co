// ===================================================================
// POSZT-SZÖVEG CSATORNÁNKÉNT — karakterkorlát, link, csonkítás
// ===================================================================
//
// A social agent EGY szöveget ír cikkenként (content/social/<slug>.json →
// `facebook` mező, max ~280 karakter), és a linket BELEÍRJA a szövegbe.
// A Facebookon ez jó, mert ott fénykép-posztot küldünk külön caption-nel.
// A Threadsen és az X-en viszont kemény karakterkorlát van, ezért:
//   1) kiszedjük a linket a törzsből (különben kétszer szerepelne),
//   2) a törzset a korláthoz igazítjuk,
//   3) a linket KÜLÖN SORBAN a végére tesszük — ez SOHA nem eshet ki.
//
// MIÉRT SZENT A LINK: a poszt egyetlen célja, hogy olvasót hozzon. Link
// nélküli poszt elfogyasztja a Make-műveletet és nem ad semmit cserébe.
// ===================================================================

/**
 * A cikk linkje a poszt szövegébe (2026-12-28). A modell a {LINK} jelet 47/446 posztban hozzáragasztotta az előző
 * mondathoz („…and more.https://aiworldhq.com/…”), 6-ban pedig kihagyta → link nélküli poszt ment ki.
 * Mindig PONTOSAN egy link, előtte és utána szóköz vagy sortörés.
 */
export function linkBe(szoveg, url) {
  const [eleje, ...tobbi] = String(szoveg || '').split('{LINK}');
  const vege = tobbi.join(' ').replace(/[ \t]{2,}/g, ' ');
  if (eleje.includes(url) || vege.includes(url)) return (eleje + ' ' + vege).replace(/[ \t]{2,}/g, ' ').replace(/([^\s(])(?=https?:\/\/)/g, '$1 ').trim();
  const bal = eleje.replace(/[ \t]+$/, ''), jobb = /^\s/.test(vege) ? vege.trimEnd() : vege.replace(/^[.,!?;:)]+/, '').trimEnd();
  return bal + (bal && !/\n$/.test(bal) ? ' ' : '') + url + (jobb && !/^\s/.test(jobb) ? ' ' : '') + jobb;
}

export const CHANNELS = {
  // Az X minden linket t.co-ra rövidít, és FIXEN 23 karakternek számol —
  // hiába 78 karakteres a mi URL-ünk. Ha a valódi hosszal számolnánk,
  // fölöslegesen vágnánk le 55 karakternyi mondanivalót.
  x: { limit: 280, urlWeight: 23, field: 'posted_x', label: 'X' },
  // A Threads a link teljes hosszát beleszámolja az 500-ba.
  // `videoField` (2026-10-15, user: „minden közösségi médiában ugyanazok jelenjenek meg"): a napi
  // videók a Threadsre is mennek videó-posztként. KÜLÖN jelölő, mert ugyanennek a cikknek a
  // link-posztja (`posted_threads`) napokkal korábban már kimehetett.
  threads: { limit: 500, urlWeight: null, field: 'posted_threads', label: 'Threads', videoField: 'posted_threads_video',
    // 2026-10-15 (végső review I2): az EU AI Act jelölés a Threads posztokon is (link- és videó-poszt).
    aiLabel: true },
  // ── TIKTOK (2026-10-07, user: „csináljunk egy tiktokot") ────────────
  // Az Instagram HELYÉN (fiók törölve 10-05; 14 nap alatt 4 belépő). Ugyanaz
  // a két szabály, amit ott mérve tanultunk (2026-08-11):
  //   • a link a szövegben NEM KATTINTHATÓ → `linkMode: 'bio'` (a profilban,
  //     üzleti fiókkal van kattintható honlap-link);
  //   • a VIDEÓS SOR (`videoOnly`) a napi Facebook-Reel ugyanazon fájlja, gyártás nélkül.
  //     2026-10-15 (user): ezen túl a Facebookra kiment friss cikkek FOTÓ-posztként is mennek,
  //     napi max 3 (`photoField`, core/tiktok-foto.js). A link-poszt (sima szöveg) továbbra sem.
  // `aiLabel`: az MI-jelölés a SZÖVEGBEN is (EU AI Act, 2026-09-27), a TikTok
  // saját „AI-generált" kapcsolója mellett (core/buffer-api.js).
  tiktok: { limit: 2200, urlWeight: null, field: 'posted_tiktok', label: 'TikTok', linkMode: 'bio', videoOnly: true, aiLabel: true, photoField: 'posted_tiktok_photo' }
};

// ── THREADS-VIDEÓ KAPCSOLÓ (2026-12-02, user: „video megszüntetése”) ──────────────────────────────
// 11-05 óta a Meta MINDEN videót elutasít ennél a fióknál: Buffer-hiba „Unable to get media container status
// from Threads: UNKNOWN”, és a threads.com SAJÁT feltöltője is HTTP 500 (bármilyen videóra; a kép 200). A fiók
// állapota tiszta. KI → nincs Threads-videó-poszt; a link-posztok (posted_threads) mennek tovább.
// Visszakapcsolás: true (előtte kézi videó-próba a threads.com-on).
export const THREADS_VIDEO_BE = false;

/** A csatorna videó-poszt jelölője, ha oda videó mehet (a videoOnly-sor, pl. TikTok, nem ezen megy). Különben null. */
export function videoMezo(key, { be = THREADS_VIDEO_BE } = {}) {
  const mezo = CHANNELS[key]?.videoField || null;
  if (!mezo) return null;
  if (key === 'threads' && !be) return null;
  return mezo;
}

const SEP = '\n\n';
const ELLIPSIS = '…';

/**
 * A TikTok-poszt zárósora: a BEGÉPELHETŐ domain.
 *
 * ⚠️ NEM „link in bio" (2026-10-07). A TikTok-fiók SZEMÉLYES: 1000 követő
 * alatt a profilba csak cégbejegyzés igazolásával tehető kattintható link —
 * cégünk nincs. Egy nem létező bio-linkre mutatni hamis ígéret lenne.
 * 1000 követő felett (vagy ha lesz link a profilban) visszaírható:
 * 'Full guide → link in bio · aiworldhq.com'.
 */
export const BIO_LINE = 'Full guide: aiworldhq.com';

// ---------- KÖVETÉSRE HÍVÁS (2026-08-09) ----------
//
// A PROBLÉMA, MÉRVE: az oldalnak 3 követője van, mégis napi ~26 látogatót
// hoz. 3 követő ezt nem tudja előállítani → a teljes elérésünket a Meta
// ajánlómotorja adja, IDEGENEKNEK. Aki így lát minket, először találkozik
// az oldallal, rákattint a linkre, és elhagyja a Facebookot — a lájk és a
// követés ott maradt volna. Egyetlen sor sem hívta eddig követésre.
//
// ⚠️ ŐSZINTÉN A VÁRHATÓ HATÁSRÓL: ez kicsi. Az ajánlott posztból ritkán lesz
// követés, és a követő-építés azt igényelné (idő/pénz), amit a user kizárt.
// Azért érdemes mégis, mert INGYEN van és nem ront semmit.
//
// KOCKÁZAT-KEZELÉS: a hívás a caption VÉGÉRE kerül, a link UTÁN — így nem
// tolja el a mondanivalót, és nem néz ki lájkvadászatnak (a Meta a
// "lájkolj és oszd meg!" típusú felszólítást bünteti; a szolgáltatás-jellegű
// "több tipp itt" nem ilyen). Kikapcsolás: FOLLOW_CTAS = [].
const FOLLOW_CTAS = [
  'More plain-English AI tips: follow AI World HQ.',
  'We post practical AI guides daily — follow AI World HQ.',
  'Follow AI World HQ for everyday AI help, no jargon.'
];

// MI-JELÖLÉS (2026-09-27, EU AI Act): a képes infografikán már ott volt
// („Written by AI. We label every piece that way."), a poszt- és Reel-
// SZÖVEGEKBŐL viszont hiányzott (a Reel hangja is szintetikus). Egy helyen él,
// hogy a három csatorna (FB-poszt, Reel, csomag-reklám) ugyanazt mondja.
export const AI_JELOLES = '🤖 Written by AI — we label everything we publish.';

// Determinisztikus váltogatás a slug alapján: ugyanaz a cikk mindig ugyanazt
// kapja (kiszámítható és tesztelhető), de a hírfolyamban váltakozik a szöveg
// — három egyforma poszt egymás után gépiesnek látszana.
export function followCta(slug) {
  if (!FOLLOW_CTAS.length) return '';
  let h = 0;
  for (const ch of String(slug || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return FOLLOW_CTAS[h % FOLLOW_CTAS.length];
}

// A link kiszedése a szövegtörzsből. EGY példány: az agents/social/poster.js
// is ezt hívja (2026-09-12 óta; addig beírt másolata volt ott). A bekötést a
// core/social-published.test.js őrzi.
export function stripUrl(text, url) {
  if (!text) return '';
  const bare = url ? String(text).split(url).join('') : String(text);
  return bare.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

// Szóhatáron csonkít, és jelzi a vágást. Félbevágott szó olvashatatlan,
// és azt sugallja, hogy elromlott valami — az pedig bizalmat ront.
//
// EXPORTÁLVA 2026-08-24: a core/reel-post.js-be először LEMÁSOLTAM ezt a
// szabályt, és a két példány AZONNAL eltért — a másolat nem vágta le a záró
// írásjelet. 358 valódi útmutató-alcímen mérve 9 olyan volt, ahol vessző
// maradt volna a „…" előtt. Egy példány van belőle, és ez az.
export function trimToWords(text, max) {
  if (text.length <= max) return text;
  const room = max - ELLIPSIS.length;
  if (room <= 0) return ELLIPSIS.slice(0, Math.max(0, max));
  const cut = text.slice(0, room);
  const lastSpace = cut.lastIndexOf(' ');
  // Ha az első "szó" is hosszabb a keretnél (pl. egy hosszú azonosító),
  // nincs szóhatár — ilyenkor kényszerből karakteren vágunk.
  const body = lastSpace > room * 0.5 ? cut.slice(0, lastSpace) : cut;
  return body.replace(/[\s,;:.!-]+$/, '') + ELLIPSIS;
}

// Egy csatornára kész poszt. null = ne küldjünk semmit.
export function composePost({ text, url, channel }) {
  const cfg = CHANNELS[channel];
  if (!cfg || !url) return null;

  const body = stripUrl(text, url);
  if (!body) return null;

  // A ZÁRÓ RÉSZ csatornafüggő: ahol a link kattintható, oda a link megy;
  // a TikTokon egy nyers URL semmit nem érne (nem kattintható), ezért
  // ott a "link in bio" sor a záradék. Mindkettő SZENT: sosem eshet ki, mert
  // enélkül a poszt nem visz sehová. Az MI-jelölés ugyanígy (ahol kérjük).
  const zaro = cfg.linkMode === 'bio' ? BIO_LINE : String(url);
  const tail = cfg.aiLabel ? zaro + SEP + AI_JELOLES : zaro;
  // A link súlya a csatorna szabálya szerint (X: fix 23, egyébként valós hossz).
  const tailCost = cfg.urlWeight ?? tail.length;
  const room = cfg.limit - SEP.length - tailCost;
  if (room <= 0) return null;                       // ilyen csatornára nem posztolunk

  const fitted = trimToWords(body, room);
  return {
    body: fitted + SEP + tail,
    weight: fitted.length + SEP.length + tailCost,  // ahogy a CSATORNA számolja
    truncated: fitted.length < body.length,
    field: cfg.field,
    label: cfg.label
  };
}
