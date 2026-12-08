// Útmutató-sablon apró szöveg-javításai (2026-12-08, külső átnézés — user: „ezt is ellenőrizd le”).
//
// 1) PÉLDA-DOBOZ FÉLKÖVÉR: a „💬 Példa” doboz HTML-blokként kerül a markdown elé (website/build.js
//    guideSectionHtml), ezért a benne lévő **szöveg** NEM alakult át — a látogató nyers csillagokat látott
//    (12-08 mérve: ~45 útmutató × 3 nyelv, pl. „Type **chatgpt.com** or …”). Itt alakítjuk <strong>-gá.
//    Csak a ZÁRT, egysoros **…** párt; a magányos csillag marad (nem találgatunk). A Másolás gomb
//    (website/assets/app.js) a szöveget másolja, így a kimásolt prompt csillag nélküli lesz.
// 2) ÚTITERV-CÍMKE: a lépéscím a térképen max. 34 karakter; eddig a 31. karakternél vágtunk, szó közepén
//    („…action bet…”) — szövegként kiolvasva félbevágott mondatnak látszott. Most szóhatáron vágunk.

const FELKOVER = /\*\*(?=\S)([^*\n<>]{1,200}?)(?<=\S)\*\*/g;

/** A doboz (már HTML-biztos) szövegében a zárt **…** párokat <strong>-gá alakítja. */
export function peldaFelkover(html) {
  return String(html ?? '').replace(FELKOVER, '<strong>$1</strong>');
}

/** Útiterv-címke: ha hosszabb `max` karakternél, szóhatáron vág és „…”-t tesz a végére. */
export function terkepCimke(cim, max = 34) {
  const s = String(cim ?? '').trim();
  if (s.length <= max) return s;
  const vag = s.slice(0, max - 1);
  const szokoz = vag.lastIndexOf(' ');
  const eleje = szokoz >= Math.floor(max / 2) ? vag.slice(0, szokoz) : vag;
  return eleje.replace(/[\s,;:–—-]+$/, '') + '…';
}
