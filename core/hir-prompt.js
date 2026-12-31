// 📋 MÁSOLÁS GOMB A HÍREKBEN (2026-12-31, user: „lehet másolásgomb”): a hírsablon 💬 kérései ugyanazt a dobozt kapják,
// mint az útmutatókéi (website/build.js guideSectionHtml). A kész HTML-en dolgozik, a megjelenítéskor — az RSS a sima szöveget viszi.
// SZIGORÚ: csak az a 💬 sor lesz doboz, amelynek a TELJES tartalma egy idézett vagy kódként írt kérés; a szemléltetés
// (mappanév, menü-útvonal, magyarázat, két kérés egy sorban) bájtra marad. Kikapcsolás: HIR_PROMPT_BE = false.
export const HIR_PROMPT_BE = true;

const ent = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sima = h => ent(h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')).trim();
const szavak = s => s.split(/\s+/).filter(w => /\p{L}/u.test(w)).length;
// nyitó idézőjel → ami belül már nem állhat (különben két kérés folyna egybe); a magyar fordítás gyakran „így zárja"
const IDEZET = [/^"([^"]+)"[.,]?$/, /^“([^“”]+)”[.,]?$/, /^„([^„”"]+)[”"][.,]?$/, /^«([^«»]+)»[.,]?$/];
const PARANCS = /[\\{}|;=]|\w\(|^\s*(?:pip|npm|npx|git|cd|curl|python3?|ollama|docker|brew|sudo|winget|conda)\s|\.(?:py|js|zip|7z|exe|bat|sh)\b/;

/** A kérés szövege (idézőjelek nélkül), ha a darab EGÉSZE az; különben ''. `kod`: kódként írt szöveg is lehet kérés. */
export function egeszKeres(html) {
  const s = sima(html);
  for (const rx of IDEZET) { const m = s.match(rx); if (m) return szavak(m[1]) >= 3 ? m[1].trim() : ''; }
  const k = html.trim().match(/^<code>([^<]*)<\/code>[.,]?$/);
  return k && szavak(s) >= 4 && !PARANCS.test(s) ? ent(k[1]).trim() : '';
}
const CIMKE = /^\s*(?:<(?:strong|em)>\s*)*💬\s*((?:<(?:strong|em)>\s*)*)([^:<"“„«&]{2,70}):\s*((?:<\/(?:strong|em)>\s*)*):?\s*/;
/** Egy bekezdés belseje: { cimke, keres } — `keres` üres, ha csak címke áll benne (a kérés a következő blokk). */
function sor(html) {
  const m = html.match(CIMKE);
  if (m) {
    const maradek = html.slice(m[0].length).trim();
    if (!maradek) return { cimke: m[2].trim(), keres: '' };
    const keres = egeszKeres(maradek);
    return keres ? { cimke: m[2].trim(), keres } : null;
  }
  const n = html.match(/^\s*💬\s*([\s\S]+)$/), keres = n ? egeszKeres(n[1]) : '';
  return keres ? { cimke: '', keres } : null;
}
const KERES_CIMKE = /prompt|copy|paste|kérés|másol|petici|copia|pega|instrucci/i;
const belsok = (h, tag) => [...h.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map(m => m[1]);
/** A csak-címke bekezdést követő blokk kérései; [] = nem egyértelmű. */
function kovetkezo(blokk, cimke) {
  const kod = blokk.match(/^<pre><code(?: class="language-(?:text|prompt|plaintext|txt)")?>([\s\S]*?)<\/code><\/pre>$/);
  if (kod) { const s = ent(kod[1]).trim(); return szavak(s) >= 4 && KERES_CIMKE.test(cimke) && !PARANCS.test(s) ? [IDEZET.reduce((a, rx) => a.replace(rx, '$1'), s)] : []; }
  if (/^<p>/.test(blokk)) { const k = egeszKeres(blokk.slice(3, -4)); return k ? [k] : []; }
  const reszek = belsok(blokk, /^<blockquote>/.test(blokk) ? 'p' : 'li');
  if (!reszek.length || /<(?:ul|ol|pre|table|img)\b/.test(blokk.slice(4))) return [];
  const mind = reszek.map(egeszKeres);
  if (mind.every(Boolean)) return mind;
  if (!/^<blockquote>/.test(blokk)) return [];
  const egyben = reszek.map(sima).join('\n\n'), idezett = egeszKeres(esc(egyben));
  return idezett ? [idezett] : KERES_CIMKE.test(cimke) && !/["“”„«»]/.test(egyben) && szavak(egyben) >= 4 ? [egyben] : [];
}
const KOVETO = String.raw`<p>[\s\S]*?<\/p>|<blockquote>[\s\S]*?<\/blockquote>|<pre>[\s\S]*?<\/pre>|<ul>[\s\S]*?<\/ul>`;

/**
 * A hír kész HTML-jéből a kérések dobozai: { html, dobozok }. A dobozok helyén jel marad, hogy a szótár- és útmutató-linkelő ne
 * nyúljon a másolható szövegbe; a `hirPromptVissza` teszi be őket. `doboz({ cimke, szoveg })` a sablon dolga (`szoveg` NEM escape-elt).
 */
export function hirPromptKiemel(html, doboz, be = HIR_PROMPT_BE) {
  const dobozok = [], s = String(html ?? '');
  if (!be || !s.includes('💬')) return { html: s, dobozok };
  const jel = (lista) => lista.map(x => `<!--hp${dobozok.push(doboz(x)) - 1}-->`).join('\n');
  let ki = s.replace(new RegExp(String.raw`<p>((?:(?!<\/p>)[\s\S])*?💬(?:(?!<\/p>)[\s\S])*?)<\/p>(\s*)(?=(${KOVETO})?)`, 'g'), (m, belso, koz, kov, at) => {
    const sorok = belso.split('\n').map(x => (/💬/.test(x) ? sor(x) : null));
    if (sorok.length > 1 && sorok.every(x => x && x.keres)) return jel(sorok.map(x => ({ cimke: x.cimke, szoveg: x.keres }))) + koz;
    const [elso, ...tobbi] = belso.split('\n'), egy = sor(belso) || (tobbi.length ? sor(elso) : null);
    if (!egy) return m;
    if (egy.keres) return jel([{ cimke: egy.cimke, szoveg: egy.keres }]) + (sor(belso) ? '' : `\n<p>${tobbi.join('\n')}</p>`) + koz;
    if (tobbi.length && !sor(belso)) { const k = egeszKeres(tobbi.join('\n')); return k ? jel([{ cimke: egy.cimke, szoveg: k }]) + koz : m; }
    const k = kov ? kovetkezo(kov, egy.cimke) : [];
    return k.length ? jel(k.map((szoveg, i) => ({ cimke: i ? '' : egy.cimke, szoveg }))) + `<!--hpki${kov.length}-->` + koz : m;
  });
  // a címke utáni blokk már a dobozban van → kivesszük (a hossza a jelben)
  for (let m; (m = ki.match(/<!--hpki(\d+)-->(\s*)/));) ki = ki.slice(0, m.index) + m[2] + ki.slice(m.index + m[0].length + Number(m[1]));
  // felsorolás / idézet, amelynek MINDEN eleme 💬 kérés
  ki = ki.replace(/<ul>\s*((?:<li>\s*(?:<p>)?💬(?:(?!<\/?(?:li|ul|ol)>)[\s\S])*<\/li>\s*)+)<\/ul>/g, (m, elemek) => {
    const l = belsok(elemek, 'li').map(x => sor(x.replace(/^\s*<p>|<\/p>\s*$/g, '')));
    return l.every(x => x && x.keres) ? jel(l.map(x => ({ cimke: x.cimke, szoveg: x.keres }))) : m;
  });
  ki = ki.replace(/<blockquote>\s*((?:<!--hp\d+-->\s*)+)<\/blockquote>/g, '$1');
  return { html: ki, dobozok };
}
export const hirPromptVissza = (html, dobozok) => html.replace(/<!--hp(\d+)-->/g, (m, i) => dobozok[i] ?? '');
