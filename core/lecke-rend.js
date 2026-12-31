// ===================================================================
// LECKE-REND — csak TARTÓS szabály lehet lecke (2026-12-31)
// ===================================================================
// User: „nézzük át a szabályrendszereinket, hogy ne legyenek benne ütközések, és ami elavult, azt vegyük ki.”
//
// MÉRVE 12-31: 945 lecke volt a tárban, a zömük egyetlen cikk hibajegye („Step 6 vague…”, „Missing source URL”,
// „Midjourney V8.1 is fabricated”). Ezek minden író-promptba bementek, és
//   • ütköztek az érvényes szabállyal („Missing wrap-up conclusion” ↔ nincs összefoglaló bekezdés),
//   • valódi terméket mondtak kitaláltnak a bíró elavult emlékezetéből,
//   • kiszorították az igazi leckéket.
// GYÖKÉROK: az ellenőrző, a főnök és a tény-ellenőrző az MI szabad szövegét mentette örök szabálynak.
//
// A REND: lecke csak az itt (vagy a LESSON_TEXT-ben) MEGÍRT, állandó mondat lehet. Az MI kifogása vagy besorolható egy
// ilyen általános leckébe, vagy nem lecke — az adott cikknél (elutasítási ok, napló, átdolgozás) úgyis megmarad.
// ===================================================================

import { LECKE_SZOVEGEK } from './auto-check-codes.js';

/** Az AI-bíró kifogásaiból levonható ÁLTALÁNOS leckék (angolul: az író promptjába mennek). */
export const BIRALO_LECKEK = Object.freeze([
  { kod: 'KITALALT', minta: /invent|fabricat|hallucinat|unsupported|not supported|made[- ]up|unverif|not in (the )?source|no source for/i,
    szoveg: 'The reviewer found something invented: a product name, number, screen, result or scene that the source does not contain. Keep only what the source says; leave the rest out.' },
  { kod: 'CSONKA', minta: /truncat|cut[\s-]?off|cuts? off|mid-sentence|unfinished|ends abruptly/i,
    szoveg: 'The article broke off before the end. Finish every sentence and every section; if space runs out, write fewer sections.' },
  { kod: 'HOMALYOS_LEPES', scope: 'guide', minta: /vague|unclear|too thin|left guessing|does(n't| not) (say|explain) (where|how|what)/i,
    szoveg: 'A step was too vague to follow. Say what to do, where to do it and what happens after, as far as the official help supports it.' },
  { kod: 'TOLTELEK', minta: /filler|generic|repetit|repeats|redundan|padding|would fit any/i,
    szoveg: 'The article contained general sentences that would fit any AI story, or said the same thing twice. Cut them; a shorter article is better.' },
  { kod: 'SZAKSZO', minta: /jargon|(term|acronym)s?\b.{0,40}(not |un|without )(explained|defined|explanation)|undefined term|unexplained/i,
    szoveg: 'A technical term was left unexplained. Explain each one in plain words the first time it appears.' },
  { kod: 'OSSZEHASONLITAS', minta: /comparison|compares|ranking|ranks |better than/i,
    szoveg: 'The article compared or ranked companies or products. Describe what each one does and let the reader decide.' }
]);

/** A kódból írt, állandó leckék (a hívók innen veszik — máshol szöveget ne írj). */
export const ALLANDO = Object.freeze({
  HALOTT_LINK: 'Halott vagy kitalált linket írtál cikkbe — linket csak hivatalos, ellenőrzött helyről (tool-links.json) szabad használni.',
  KITALALT_ALLITAS: 'A hitelesség-bíró kitalált állítást fogott (felület/gomb/modellnév/ár) — csak a forrásban igazolt, valóban létező dolgot írj le tényként.',
  HITELESSEG_KAPU: 'Kitalált felületet, linket, terméknevet vagy számot SOHA ne írj le tényként: csak az mehet a cikkbe, ami a hivatalos forrásban benne van.',
  KITALALT_TERMEK: 'Kitalált termék tilos: paperből/vállalati funkcióból ne szülessen fogyasztói app/fiók/URL. Ha nincs valós, megnevezett termék amivel MA elvégezhető a feladat → nem cikk.',
  DUPLA_TEMA: 'Főnöki döntés: duplikált témát nem írunk újra — előbb ellenőrizzük, van-e már cikkünk róla.',
  IDEGEN_SZO: 'Idegen szó helyett hétköznapi magyar/helyi szó a fordításokban (avatár→digitális másolat, platform→oldal) — a márkanevek maradnak.'
});

const KOTOTT = new Set(['iro', 'guide', 'shared']);
const TARTOS = new Set([...LECKE_SZOVEGEK, ...BIRALO_LECKEK.map(l => l.szoveg), ...Object.values(ALLANDO)]);
// Napi darabszámmal frissülő, stabil KULCSÚ emlékeztetők (core/quality-guard.js).
const KULCSOK = new Set(['csempe-szabaly', 'amerikai-helyesiras']);

/** Tartós lecke-e? Csak az író, az útmutató-író és a közös rekesz kötött; a többi agent a saját, kódból írt mondatait menti. */
export function tartosLecke(it) {
  if (!it || !KOTOTT.has(it.scope)) return true;
  return TARTOS.has(String(it.text || '').trim()) || KULCSOK.has(it.kulcs);
}

/** A bíró szabad szövegű kifogásaiból az általános leckék (legfeljebb 2; ami nem sorolható be, az nem lecke). */
export function biraloLeckek(kifogasok, scope) {
  const ki = [];
  for (const k of Array.isArray(kifogasok) ? kifogasok : []) {
    const l = BIRALO_LECKEK.find(x => (!x.scope || x.scope === scope) && x.minta.test(String(k || '')));
    if (l && !ki.includes(l.szoveg)) ki.push(l.szoveg);
  }
  return ki.slice(0, 2);
}

/** Kivezetett rekeszek: egyetlen agent sem olvassa (az archívum a git-történetben megvan). */
const HOLT_SCOPE = /^(archiv-|analyst$|api-expert$|compare$)/;
/** Törölt nyelvek (de, fr) megszólítás-leckéi. */
const HOLT_NYELV = /^\[(fr|de)\]|német=|francia=|de=du|fr=vous/;

/** A tárból a nem tartós, holt vagy ismétlődő elemek ki. Tiszta függvény: { items, torolt }. */
export function leckeTakaritas(items) {
  const lista = Array.isArray(items) ? items : [];
  const latott = new Set();
  const marad = lista.filter(it => {
    if (HOLT_SCOPE.test(it?.scope || '') || HOLT_NYELV.test(it?.text || '') || !tartosLecke(it)) return false;
    const kulcs = it.scope + '|' + (it.kulcs || it.text);
    if (latott.has(kulcs)) return false;
    latott.add(kulcs);
    return true;
  });
  return { items: marad, torolt: lista.length - marad.length };
}

export default { BIRALO_LECKEK, ALLANDO, tartosLecke, biraloLeckek, leckeTakaritas };
