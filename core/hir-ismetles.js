// ===================================================================
// UGYANARRÓL SZÓLÓ HÍR — CÍM SZERINTI ŐR (2026-12-28)
// ===================================================================
// User (12-28): „ezekre is kell szabály, hogy ne legyen ilyen hiba többet!”
//
// MI TÖRTÉNT: „What Gemini in Google Meet Actually Does for You Right Now” (09-01) és „Gemini in Google Meet: What It
// Actually Does (and What It Doesn't)” (09-05) négy hónapig állt kint egymás mellett. Mindkettő egy-egy KONKRÉT hírnek
// indult, a bíró visszadobta, és az ÁTDOLGOZÁS csinált belőlük általános „mit tud a Gemini a Meetben” cikket. Az
// ismétlés-őr csak az első íráskor futott, az átdolgozás után nem; a heti gyanús-lista pedig csak útmutatót nézett.
//   1. az átdolgozott hír is átmegy az ismétlés-őrön (agents/iro/agent.js, runReworkMode);
//   2. az átdolgozó promptja tiltja, hogy a konkrét hírből általános termékbemutató legyen;
//   3. az őr beágyazás nélkül is fog: EZ a modul ($0, AI nélkül);
//   4. a kint lévő hasonló híreket a heti Telegram-lista mutatja (core/gyanus-parok.js).
//
// A MÉRCE: a címből kiesnek a töltelékszavak („what”, „actually”, „right now”…), a TERMÉKNÉV viszont BENNE MARAD (a
// hírnél az a tárgy — ezért nem jó ide a feladat-ismetles.js, amely kiveszi). Mérve 377 élő híren 12-28-án: a Meet-pár
// 1,00; a következő legközelebbi 0,57 (két külön MiniMax-hír). 0,8-nál: 1 találat, 0 téves. (0,75 kevés: a „Gemini in Google Meet Now Translates…” egyetlen új szóval valódi fejlemény.)
// ===================================================================

/** Ennyi közös tárgyszó és ekkora átfedés fölött a cikk NEM jelenik meg. */
export const MIN_KOZOS_SZO = 3;
export const AZONOS_ARANY = 0.8;
/** A heti listához (csak jelzés): cím-átfedés + szövegátfedés összege. */
export const GYANU_OSSZEG = 0.65;

const TOLTELEK = new Set(('a an the to for with in on of and or your you how use using any into from by at is it its that this one get gets '
  + 'make what why when who here heres doesn does do did can will are be more most just now new actually really means mean explained explain '
  + 'ai if not no about up out our their them they than but so as has have every everyday people person need know guide plain simple right latest')
  .split(' '));

/** A szöveg tárgyszavai: verziószám („5.2”) egyben marad, a termék neve is benne van. */
export const targySzavak = s => new Set(String(s || '').toLowerCase().replace(/[’']s(?![a-z])/g, '').replace(/[^a-z0-9.+ ]+/g, ' ')
  .split(/\s+/).map(w => w.replace(/^\.+|\.+$/g, '')).filter(w => w.length > 1 && !TOLTELEK.has(w))
  .map(w => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w)));

function atfedes(a, b) {
  let k = 0; for (const x of a) if (b.has(x)) k++;
  return { k, arany: k / (a.size + b.size - k || 1) };
}

/** A meglévő cím, amely UGYANARRÓL szól ({title, score, by:'targy'}), vagy null. */
export function azonosTargy(cim, meglevok) {
  const a = targySzavak(cim);
  if (a.size < MIN_KOZOS_SZO || /^this week in ai\b/i.test(String(cim).trim())) return null;
  let legjobb = null;
  for (const m of meglevok || []) {
    if (!m || /^this week in ai\b/i.test(String(m).trim())) continue;
    const { k, arany } = atfedes(a, targySzavak(m));
    if (k >= MIN_KOZOS_SZO && arany >= AZONOS_ARANY && (!legjobb || arany > legjobb.score)) legjobb = { title: m, score: arany, by: 'targy' };
  }
  return legjobb;
}

/** Kint lévő hasonló hírek a heti listához: [{a, b, pont}] — csak jelzés, semmit nem töröl. `torzs` = a TELJES szöveg. */
export function hasonloHirek(hirek, maradhat = []) {
  const kulcs = (a, b) => [a, b].sort().join('|');
  const kihagy = new Set((Array.isArray(maradhat) ? maradhat : []).map(p => kulcs(p[0], p[1])));
  const l = (hirek || []).filter(x => x?.slug && !/^this-week-in-ai-/.test(x.slug)).map(x => ({ x, c: targySzavak(x.cim), t: targySzavak(x.torzs) }));
  const ki = [];
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
    const c = atfedes(l[i].c, l[j].c);
    if (c.k < 2 || kihagy.has(kulcs(l[i].x.slug, l[j].x.slug))) continue;
    const pont = c.arany + atfedes(l[i].t, l[j].t).arany;
    if (pont >= GYANU_OSSZEG) ki.push({ a: l[i].x, b: l[j].x, pont });
  }
  return ki.sort((p, q) => q.pont - p.pont);
}
