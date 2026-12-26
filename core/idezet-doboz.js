// 💬 A címke ALATTI idézetblokk („💬 **Example:**\n> "Hello…"”) a példa-doboz szövege lesz, a „>” jelek nélkül (2026-12-26).
//
// MIÉRT: a build a címkéhez fűzte a következő sort, a markdown „> ” jelével együtt → a látogató „> "Hello Qwen!…"” szöveget látott
// (39 útmutató, 3 nyelven 110 doboz), és a „>” miatt a prompt nem kapott Másolás gombot. A többsoros idézetnek csak az első sora
// került a dobozba. A kódkerítéses alakot a build (0) szabálya kezeli, azt itt nem bántjuk. Őr: core/szoveg-or.js DOBOZ_IDEZOJEL.
export const SORTORES = '\uE000';   // a dobozon belüli sortörés helye (a build <br>-re cseréli); szövegben nem fordul elő

const MAS_ELEM = /^(?:💬|✅|🔄|```|~~~|#{1,6} |\*\*(?:You'll|If it|Akkor|Ha |Sabrás|Si ))/;

export function idezetDobozba(md) {
  return String(md ?? '').replace(/^([ \t>]*💬[^\n]*:\*{0,2})[ \t]*\n(?:[ \t]*>?[ \t]*\n)*((?:[ \t]*>[ \t]*[^\s>][^\n]*(?:\n|$))+)/gm, (m, cimke, blokk) => {
    const sorok = blokk.replace(/\n$/, '').split('\n').map(s => s.replace(/^[ \t]*>[ \t]?/, '').trimEnd());
    if (MAS_ELEM.test(sorok[0].trim())) return m;
    let n = sorok.findIndex((s, i) => i > 0 && MAS_ELEM.test(s.trim()));
    if (n < 0) n = sorok.length;
    const marad = sorok.slice(n).map(s => '> ' + s).join('\n');
    return cimke + ' ' + sorok.slice(0, n).map(s => s.trim()).join(SORTORES) + '\n' + (marad ? '\n' + marad + '\n' : '');
  });
}
