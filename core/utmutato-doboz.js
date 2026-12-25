// Útmutató-sablon apró szöveg-javításai (2026-12-08, külső átnézés — user: „ezt is ellenőrizd le”).
//
// 1) PÉLDA-DOBOZ FÉLKÖVÉR: a „💬 Példa” doboz HTML-blokként kerül a markdown elé (website/build.js
//    guideSectionHtml), ezért a benne lévő **szöveg** NEM alakult át — a látogató nyers csillagokat látott
//    (12-08 mérve: ~45 útmutató × 3 nyelv, pl. „Type **chatgpt.com** or …”). Itt alakítjuk <strong>-gá.
//    Csak a ZÁRT, egysoros **…** párt; a magányos csillag marad (nem találgatunk). A Másolás gomb
//    (website/assets/app.js) a szöveget másolja, így a kimásolt prompt csillag nélküli lesz.
// 2) ÚTITERV-CÍMKE: a lépéscím a térképen max. 34 karakter; eddig a 31. karakternél vágtunk, szó közepén
//    („…action bet…”) — szövegként kiolvasva félbevágott mondatnak látszott. Most szóhatáron vágunk.
// 3) SZÓKÖZÖS FÉLKÖVÉR (12-08, user: „ezek a hibák ne forduljanak elő többet”): a fordító néha
//    „** Unos cinco minutos**” / „**szöveg **” alakot ír — a markdown ezt NEM veszi félkövérnek, a
//    látogató nyers csillagot lát. MEGJELENÍTÉSKOR javítjuk (a tárolt szöveg nem változik).
//    ⚠️ 12-08 TANULSÁG (a szöveg-őr kapta el a build-próbán): az első, regex-alapú változat a félkövér ZÁRÓ
//    jelét a következő NYITÓVAL párosította („…ends"**) and select the **"Focus"**” → „the**"Focus"**”, 30 lap).
//    Ezért most SORRENDBEN párosítunk, mint a markdown (1. jel nyit, 2. zár, …); páratlan számú jelnél vagy
//    `kód` jelenlétében a sor érintetlen. Csak akkor javítunk, ha a párnak PONTOSAN AZ EGYIK belső oldalán
//    van szóköz (a fordítói hiba mindig ilyen) — a mindkét oldalán szóközös „5 ** 2 ** 3” marad.

const FELKOVER = /\*\*(?=\S)([^*\n<>]{1,200}?)(?<=\S)\*\*/g;

/** A doboz (már HTML-biztos) szövegében a zárt **…** párokat <strong>-gá alakítja. */
export function peldaFelkover(html) {
  return String(html ?? '').replace(FELKOVER, '<strong>$1</strong>');
}

/**
 * EGYSOROS 💬 doboz: a MÁR ESCAPE-ELT szövegben a sorközi markdown (`kód`, [link](https://…), **félkövér**, *dőlt*) → HTML.
 * 12-25: a doboz szövege escape nélkül került a lapra — a példakódból ÉLŐ <script> lett (egy cikk közepe eltűnt), a
 * <!-- prompt --> pedig láthatatlan megjegyzés; a ` és a *dőlt* 360 lapon nyersen látszott. Tagen belül (kitölthető mező) nem nyúl semmihez.
 */
export function peldaSorkozi(html) {
  const formaz = s => s
    .replace(/\[([^\]\n]{1,160})\]\((https?:\/\/[^\s()"]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(FELKOVER, '<strong>$1</strong>')
    .replace(/(^|[^\p{L}\p{N}*\\])\*(?=[^\s*])([^*\n<>]{1,200}?)(?<=[^\s*])\*(?![\p{L}\p{N}*])/gu, '$1<em>$2</em>');
  return peldaFelkover(String(html ?? '').split(/(<[^>]*>)/).map((r, i) => (i % 2 ? r
    : r.split(/(`[^`\n]+`)/).map((x, k) => (k % 2 ? '<code>' + x.slice(1, -1) + '</code>' : formaz(x))).join(''))).join(''));
}

/**
 * 💬 ÉS KÓDBLOKK (12-25): ha a „💬 Example: "…"” sor a ``` kerítésen BELÜL áll, a dobozunk HTML-je kódként, nyers
 * tagekkel jelent meg (LinkedIn-útmutató, 5 példa × 3 nyelv) → a kerítés lekerül. Ha a „💬 …:” címke + kódblokk üres sor
 * nélkül tapad a szöveghez, a lépés-bontó a kódblokk közepén vágott (látszó ```) → üres sor elé és mögé.
 */
export function dobozRendez(md) {
  return String(md ?? '')
    .replace(/^[ \t]*```[^\n]*\n([ \t]*💬[^\n]*[^\s:*][*]{0,2}[ \t]*)\n[ \t]*```[ \t]*$/gm, '$1')
    .replace(/([^\n])\n([ \t]*💬[^\n]*:\*{0,2}[ \t]*\n```[^\n]*\n(?:(?!```)[^\n]*\n)*```[ \t]*)(?=\n|$)/g, '$1\n\n$2')
    .replace(/^([ \t]*💬[^\n]*:\*{0,2}[ \t]*\n```[^\n]*\n(?:(?!```)[^\n]*\n)*```[ \t]*)\n(?=[^\n])/gm, '$1\n\n');
}

/** Markdown: a nyitó utáni VAGY a záró előtti szóközt kiveszi a **…** párból (kódkerítésen kívül). */
export function csillagSzokoz(md) {
  let kodban = false;
  return String(md ?? '').split('\n').map(sor => {
    if (/^\s*```/.test(sor)) { kodban = !kodban; return sor; }
    if (kodban || !sor.includes('**') || sor.includes('`')) return sor;
    const r = sor.split('**');
    if (r.length < 3 || (r.length - 1) % 2) return sor;
    for (let k = 1; k < r.length; k += 2) {
      const bal = /^[ \t]/.test(r[k]), jobb = /[ \t]$/.test(r[k]);
      if (bal === jobb || !r[k].trim()) continue;
      r[k] = r[k].trim();
    }
    return r.join('**');
  }).join('\n');
}

/** Útiterv-címke: ha hosszabb `max` karakternél, szóhatáron (vagy kötőjelnél) vág és „…”-t tesz a végére. */
export function terkepCimke(cim, max = 34) {
  const s = String(cim ?? '').trim();
  if (s.length <= max) return s;
  const vag = s.slice(0, max - 1);
  // 1. szóköz a második felben · 2. kötőjel a második felben (magyar összetett szó: „naptár-…”, 12-08)
  // · 3. bármely szóköz ≥ 8 karakternél · 4. végső eset: karakteren (egyetlen óriásszó)
  const fel = Math.floor(max / 2);
  const szokoz = vag.lastIndexOf(' '), kotojel = vag.lastIndexOf('-');
  const vegTisztit = x => x.replace(/[\s,;:–—]+$/, '');
  if (szokoz >= fel) return vegTisztit(vag.slice(0, szokoz)) + '…';
  if (kotojel >= fel) return vag.slice(0, kotojel + 1) + '…';
  if (szokoz >= 8) return vegTisztit(vag.slice(0, szokoz)) + '…';
  return vag + '…';
}
