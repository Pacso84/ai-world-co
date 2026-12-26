// ===================================================================
// AZ ÚTMUTATÓ-LÉPÉS RÉSZEKRE BONTÁSA — „prezentáció" nézethez (2026-09-27)
// ===================================================================
//
// MIÉRT: a user „képes, prezentációszerű" útmutatót kért („hasonlítson egy
// prezentációhoz, hogy követhetőbb legyen"). Az útmutató-szöveg MÁR
// tartalmazza a diákhoz kellő részeket — csak egy bekezdés-folyamban:
//   • a teendő, • „ha másképp néz ki…" tartalék, • 💬 minta,
//   • „You'll know it worked when…" siker-ellenőrzés.
// Mérve (09-27): a siker-mondat EN 100%, ES 98%, HU 58% (a fordítás tízféle
// alakban mondja — ezért a bő magyar minta), a „ha másképp" EN 36%.
//
// Ez a modul a lépés MARKDOWN-jából kiemeli a siker- és a tartalék-mondatot,
// hogy a honlap külön dobozba tehesse. Tiszta függvény; a szöveg NEM változik,
// csak a helye. Ha nincs találat, a lépés érintetlen (a régi nézet).
// ===================================================================

export const SIKER_RX = {
  en: /you['’]ll know (?:it|this|that)(?:['’]s| has| is)? (?:worked|working|done|right)|you know it worked when|you['’]ll know you['’]re done/i,
  hu: /akkor (?:tudod|fogod tudni|látod), hogy (?:sikerült|működ|jól|kész)|akkor (?:csináltad|csináltod) jól|akkor (?:lesz sikeres|jártál sikerrel|működik|jó|lesz rendben|sikerült)(?:,)? ha|tudod, hogy sikerült|onnan tudod|abból tudod|tudni fogod, hogy/i,
  es: /sabrás que|lo has conseguido cuando|sabrás si (?:ha )?funcion/i
};

export const MASKEPP_RX = {
  en: /\bif (?:it|yours|your screen|the screen|the (?:app|button|menu|option)|things?) (?:looks?|is) different|\bif you (?:can['’]t|don['’]t|do not|cannot) (?:see|find)/i,
  hu: /\bha (?:nálad )?(?:másképp|máshogy|más(?:képp)?) (?:néz ki|jelenik meg)|\bha nem (?:látod|találod)/i,
  es: /\bsi (?:se ve|lo ves|tu pantalla se ve) (?:distint|diferent)|\bsi no (?:ves|encuentras)/i
};

/** A mondat határai a szövegen belül, a találat indexe körül. */
function mondatHatarok(szoveg, idx) {
  let eleje = 0;
  for (let i = idx - 1; i >= 0; i--) {
    if (/[.!?]/.test(szoveg[i]) && /\s/.test(szoveg[i + 1] || '')) { eleje = i + 1; break; }
    // 12-04: a mondatvég után záró idézőjel / ** is állhat („…press release."** You'll know…")
    const zar = /[.!?]/.test(szoveg[i]) && szoveg.slice(i + 1, i + 6).match(/^["'”’»)*]+(?=\s)/);
    if (zar) { eleje = i + 1 + zar[0].length; break; }
    if (szoveg[i] === '\n') { eleje = i + 1; break; }
  }
  let vege = szoveg.length;
  const m = /(?<!\d)[.!?](?=\s|$)|(?<=\d)[.!?](?=\s+[^\s\p{Ll}]|\s*$)|\n\n/gu;   // „a 3. lépés" pontja nem mondatvég (12-26)
  m.lastIndex = idx;
  const t = m.exec(szoveg);
  if (t) vege = t[0] === '\n\n' ? t.index : t.index + 1;
  return [eleje, vege];
}

/** Egy mondat kiemelése: { maradek, kiemelt } vagy null. A 💬 példa-sort nem bontjuk. */
function kiemel(md, rx, { utolso = false } = {}) {
  const s = String(md || '');
  const talalatok = [];
  const g = new RegExp(rx.source, rx.flags.includes('g') ? rx.flags : rx.flags + 'g');
  for (const m of s.matchAll(g)) {
    const sorEleje = s.lastIndexOf('\n', m.index) + 1;
    if (/^[ \t>]*💬/.test(s.slice(sorEleje, m.index))) continue;     // a példa-doboz érintetlen
    if (/```/.test(s.slice(0, m.index)) && (s.slice(0, m.index).match(/```/g) || []).length % 2 === 1) continue; // kódblokkban
    talalatok.push(m.index);
  }
  if (!talalatok.length) return null;
  const idx = utolso ? talalatok[talalatok.length - 1] : talalatok[0];
  let [eleje, vege] = mondatHatarok(s, idx);
  // Címkés doboz-bekezdés („**Ha máshogy néz ki:** … . Az is lehet, …"): a találat a félkövér címkében
  // van → a bekezdés VÉGÉIG tart, különben a 2. mondata árván, szóközzel kezdve a fő szövegben marad (12-04).
  const cm = s.slice(eleje).match(/^\*\*([^*\n]+?)\*\*/);
  if (cm && idx - eleje < cm[0].length) {
    const p = s.indexOf('\n\n', eleje);
    vege = p < 0 ? s.length : p;
  }
  const kiemelt = s.slice(eleje, vege).trim().replace(/^[-*]\s+/, '');
  if (kiemelt.length < 12) return null;
  // Párosítatlan ** (a félkövér a mondaton túl ér) → nem bontunk: a lépés a régi nézetben marad,
  // különben a dobozban és a fő szövegben is félbe vágott félkövér állna (12-04).
  if ((kiemelt.match(/\*\*/g) || []).length % 2) return null;
  const maradek = (s.slice(0, eleje) + ' ' + s.slice(vege)).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').replace(/[ \t]{2,}/g, ' ').trim();
  return { maradek, kiemelt };
}

// A doboz CÍME már kimondja a mondat elejét („✅ You'll know it worked when") —
// a mondatból ezt levágjuk, hogy ne ismételje (09-27, élő kép: „If it looks
// different / If it looks different: …"). Ha a levágás nem biztos, marad az egész.
const SIKER_ELEJE = {
  en: /^(?:\*\*)?you['’]ll know (?:it|this|that)(?:['’]s| has| is)? (?:worked|working|done|right)(?:\s+when\s*:?|:)\s*/i,   // 12-08: „…when: The…" kettőspontja is
  // 12-26 (élő hiba, 253 es + 30 hu útmutató): a „ha funcionado cuando" és az „…, amikor" alakot nem ismerte →
  // „✅ Sabrás que funcionó cuando Sabrás que ha funcionado cuando …". Őr: core/szoveg-or.js DOBOZ_DUPLA_KEZDES.
  // a „…, ha / amikor" utáni rész marad (az „Akkor tudod, hogy működik, ha …" is)
  hu: /^(?:\*\*)?(?:akkor [^.!?:]{0,60}?,?\s+(?:ha|amikor)\s*:?\s+|(?:(?:akkor|onnan|abból) )?(?:tudod|tudhatod|látod|fogod tudni|tudni fogod),? hogy (?:minden )?(?:sikerült|működ[a-zöő]+|jól [a-záéíóöőúüű ]{2,20}|kész(?: vagy)?)(?:,\*{0,2}\s+(?:ha|amikor|hogy)\s*:?\s+|:\s*|\s+$))/i,
  es: /^(?:\*\*)?sabrás (?:que|si) (?:[^.!?:,]{2,45}?,?\*{0,2}\s+cuando\s*[:,]?\s+|(?:todo )?(?:funcion(?:ó|a)|ha funcionado)(?:,?\s+si\s+|:\s*|\s+$))/i
};
const MASKEPP_ELEJE = {
  en: /^(?:\*\*)?if (?:it|yours|your screen|things?) looks? different[:,—–-]?\s*/i,
  hu: /^(?:\*\*)?ha (?:nálad )?(?:másképp|máshogy) néz ki[:,—–-]?\s*/i,
  es: /^(?:\*\*)?si (?:se ve|lo ves) (?:distinto|diferente)[:,—–-]?\s*/i
};
function eleje(mondat, rx) {
  // Dőlt címke („*Sabrás que ha funcionado cuando:* La IA…") = ugyanaz, mint a félkövér (12-26).
  const dolt = String(mondat).match(/^([*_])(?!\1)([^*_\n]{4,80}?)\1(?=\s)/);
  if (dolt && rx.test(dolt[2].replace(/\s*[:,—–-]+$/, '') + ' ')) mondat = `**${dolt[2]}**` + String(mondat).slice(dolt[0].length);
  // 2026-12-04 (élő hiba, ~190 útmutató): ha CSAK A CÍMKE félkövér („**Ha máshogy néz ki:** ha nem
  // látod…"), a régi levágás a záró **-t bent hagyta és elé még egy nyitót tett → „**** ha nem látod".
  // Ilyenkor a teljes félkövér címke a doboz címe: levágjuk a ** párral együtt, a maradék sima szöveg.
  const cimke = String(mondat).match(/^\*\*([^*]+?)\*\*\s*/);
  if (cimke) {
    // 12-08 (élő hiba, 19 en + 11 es útmutató): „**You'll know it worked when:**" — a címke végi kettőspontot a
    // minta nem nyelte el, a tartalék ág „**:** You see…" árva kettőspontot hagyott a doboz elején.
    const lbl = cimke[1].trim().replace(/\s*[:,—–-]+$/, '') + ' ';
    const lm = lbl.match(rx);
    if (lm && lm[0].length >= lbl.length) {
      // a félkövér címke UTÁN álló kötőszó is a doboz címének része („**Akkor tudod, hogy sikerült,** ha a lista…")
      let maradek = String(mondat).slice(cimke[0].length).replace(/^[:,—–-]\s*/, '').trim();
      if (Object.values(SIKER_ELEJE).includes(rx) && !/\s(?:when|ha|amikor|cuando)\s*$/i.test(lbl)) maradek = maradek.replace(/^(?:when|ha|amikor|cuando)\s*[:,]?\s+/i, '');
      return maradek.length < 8 ? mondat : maradek;
    }
  }
  const m = String(mondat).match(rx);
  if (!m) return mondat;
  const maradek = mondat.slice(m[0].length).trim();
  if (maradek.length < 8) return mondat;
  // a nyitó ** párját is rendbe tesszük: ha a levágott részben PÁRATLAN számú ** volt (a nyitó a
  // levágottban, a záró a maradékban), a maradék is azzal kezdődjön. Ha a levágott részben a pár
  // mindkét fele benne volt („**Akkor tudod, hogy sikerült,** ha …"), nem kell (12-04).
  const levagottJel = (m[0].match(/\*\*/g) || []).length;
  return (levagottJel % 2 ? '**' : '') + maradek;
}

/**
 * @param {string} md    a lépés törzse (markdown, a címsor nélkül)
 * @param {string} lang  en | hu | es
 * @returns {{ fo: string, siker: string, maskepp: string }}
 */
export function lepesReszek(md, lang = 'en') {
  let fo = String(md || '');
  let siker = '', maskepp = '';
  const s = kiemel(fo, SIKER_RX[lang] || SIKER_RX.en, { utolso: true });
  if (s) { fo = s.maradek; siker = s.kiemelt; }
  const k = kiemel(fo, MASKEPP_RX[lang] || MASKEPP_RX.en);
  if (k) { fo = k.maradek; maskepp = k.kiemelt; }
  return { fo, siker, maskepp };
}

/** A dobozba kerülő szöveg: a doboz címét ismétlő mondat-eleje nélkül. */
export function dobozSzoveg(mondat, fajta, lang = 'en') {
  const rx = (fajta === 'siker' ? SIKER_ELEJE : MASKEPP_ELEJE)[lang] || (fajta === 'siker' ? SIKER_ELEJE.en : MASKEPP_ELEJE.en);
  return eleje(mondat, rx);
}

export default { lepesReszek, SIKER_RX, MASKEPP_RX };
