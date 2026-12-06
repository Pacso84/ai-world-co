// 🎬 Videóvágó — egy kész fájl letöltése a böngészőben (2026-12-06). KÜLÖN modul, hogy a vezérlő (vago.js)
// és a telefonos próbalap (proba.js) PONTOSAN ugyanazt az utat használja: a próbalap „Letöltés-próba” gombja
// így azt méri, ami a kész eszközben történik (a Facebook-app belső böngészője a blob-letöltést gyakran elnyeli —
// záró átnézés I1). Semmi nem megy a hálózatra: a blob a böngésző memóriájában van.

/** A blob letöltése `nev` néven (blob-URL + <a download>); a URL egy perc múlva felszabadul. */
export function mentes(blob, nev) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nev;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
