// ===================================================================
// SÁVOK — kevés párhuzamos szálon futó lista + sorban várakozó hívás (2026-12-28, SEO tömeges kör)
// ===================================================================
// A tömeges címkör egyesével haladt (cikkenként ~22 mp modell-várakozás) → a 6 perces keretbe ~16 cikk fért a
// tervezett 45 helyett. Három sáv ugyanannyi idő alatt ~háromszor annyit végez, több költség nélkül cikkenként.

/** A lista feldolgozása legfeljebb `db` elemmel egyszerre. `mehet()` hamis → új elem nem indul (a futók befejeződnek).
 *  @returns {Promise<number>} hány elem maradt el. Egy elem hibája nem állítja meg a többit: `hiba(e, elem)` kapja. */
export async function savokban(lista, db, fn, { mehet = () => true, hiba = () => {} } = {}) {
  let i = 0;
  const sav = async () => {
    while (i < lista.length && mehet()) {
      const elem = lista[i++];
      try { await fn(elem); } catch (e) { hiba(e, elem); }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(db, lista.length)) }, sav));
  return lista.length - i;
}

/** A becsomagolt hívások SOSEM futnak egyszerre: egymás után mennek (pl. a kulcs nélküli Google-javaslat). */
export function egyenkent(fn) {
  let lanc = Promise.resolve();
  return (...a) => {
    const r = lanc.then(() => fn(...a));
    lanc = r.catch(() => {});
    return r;
  };
}
