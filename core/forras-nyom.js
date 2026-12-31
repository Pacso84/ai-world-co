// 🔎 FORRÁS-NYOM (2026-12-28): az író munkapéldányára utaló mondatok nem maradhatnak a cikkben.
//
// Az új író első cikkében (Picsart, homályos videó) ez állt: „A separate guide on removing grain from video covers
// that." — a Picsart saját útmutatójáról szólt, link nélkül; a magyar fordítás „külön útmutatónk"-at írt belőle, pedig
// nekünk ilyen nincs. Régebbi cikkekben: „in the text we have", „The source does not say…", „I can't see your screen".
//
// forrasNyomTisztit: angol markdown, kód-oldali, $0. Az író kimenetén (core/markdown-normalize.js, még a fordítás
// ELŐTT) és a quality-guard --fix körében fut. forrasNyom: a kész en/hu/es lap szövegén keres (core/szoveg-or.js).
// A „The announcement does not say…" hírben jogos, azt NEM bántjuk — útmutatónál az író promptja kéri másképp.

const SZABALYOK = [
  // puszta továbbküldés link nélkül („… covers that.") — a „shows how to…" marad, arra a folytatás épülhet
  [/(^|[.!?] +)(?:A separate|Another|A different) (?:guide|tutorial|article|post)\b[^.!?\n\[\]]* covers (?:that|this|it)\.(?= |$)/gm, '$1'],
  // 12-31: „a product name, a people's name” (Gemini Transcribe)
  [/\ba people(['’]s name)\b/g, 'a person$1'],
  [/ in the (?:text|excerpt|source text) (?:that )?we have\b/g, ''],
  [/\bThe source (does not|doesn['’]t) (say|mention|specify|state|list|name|explain|give)\b/g, 'The company $1 $2'],
  [/, and I (?:can['’]t|cannot) see your screen, so /g, ', so '],
];

/** @returns {{text:string, fixed:string[]}} */
export function forrasNyomTisztit(md) {
  const fixed = [];
  const text = String(md ?? '').split(/(^```[\s\S]*?^```)/m).map((resz, i) => i % 2 ? resz : resz.split('\n').map(sor => {
    if (/^\s*(?:>|💬|#)/u.test(sor)) return sor;   // másolható prompt, cím
    let uj = sor;
    for (const [re, csere] of SZABALYOK) uj = uj.replace(re, (...a) => { fixed.push(a[0].trim().slice(0, 80)); return csere.replace(/\$(\d)/g, (_, n) => a[+n] ?? ''); });
    return uj === sor ? sor : uj.trimEnd();
  }).join('\n')).join('');
  return { text: fixed.length ? text : String(md ?? ''), fixed };
}

const LAP_JELEK = [
  /\b(?:A separate|Another|A different) (?:guide|tutorial|article|post)\b[^.!?]{0,120} covers (?:that|this|it)\./,
  /\bin the (?:text|excerpt|source text) (?:that )?we have\b/,
  /\bThe source (?:does not|doesn['’]t) (?:say|mention|specify|state|list|name|explain|give)\b/,
  /\bI (?:can['’]t|cannot) see your screen\b/,
  // 12-28: címből írt cikkek (Perplexity-kreditek, -modellek; xAI-dokumentáció) — bevallják, hogy nem volt forrásuk
  /\b(?:official )?material we (?:have|worked from)\b/i, /\b(?:page|post|announcement)['’]s title or summary\b/i, /\bso I can['’]t walk you through\b/,
  /Egy külön útmutatónk\b/, /\bAz általunk (?:látott|ismert) szöveg\b/, /\bA forrás nem (?:írja|említi|közli)\b/, /\bén pedig nem látom a képernyőd/,
  /\ben el texto que tenemos\b/, /\bLa fuente no (?:indica|menciona|dice|especifica)\b/, /\byo no puedo ver tu pantalla\b/,
];

/** Az első árulkodó részlet a látható szövegben, vagy ''. */
export function forrasNyom(szoveg) {
  for (const re of LAP_JELEK) { const m = String(szoveg ?? '').match(re); if (m) return m[0]; }
  return '';
}
