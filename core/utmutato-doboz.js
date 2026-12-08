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
