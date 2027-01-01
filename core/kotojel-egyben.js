// 🔗 KÖTŐJEL EGYBEN (2027-01-01): a magyar lapon a rövid ragos/előtagos alak nem törhet ketté a sor végén.
// MIÉRT: élőben „Hogyan használd az AI-” / „t, hogy…” állt a főcímben, telefonon „e-” / „mailben”.
// A böngésző minden kötőjel után törhet; a <span class="ne-tor"> ezt tiltja (style.css), a kimásolt és a keresett szöveg változatlan.
// Hosszú alak („AI-készségek”) SZÁNDÉKOSAN törhet: telefonon nem lóghat ki a lapból.
const MAX = 14;                                   // ennél hosszabb szót nem fogunk össze (360 px-es főcím)
const SZO = /(?<![\p{L}\p{N}.\/@_-])([\p{L}\p{N}][\p{L}\p{N}.+]*)-(\p{L}+)(?![\p{L}\p{N}\/@_-])/gu;
const KIHAGY = /^(script|style|textarea|select|svg|code|pre|title)$/i;

/** Össze kell-e fogni: egybetűs előtag (e-mail) vagy legfeljebb hárombetűs rag (AI-t, AI-val). */
export const egybenKell = (elo, uto) => (elo.length + uto.length + 1 <= MAX) && (uto.length <= 3 || /^\p{L}$/u.test(elo));

const szovegben = (s) => s.replace(SZO, (m, a, b) => egybenKell(a, b) ? `<span class="ne-tor">${m}</span>` : m);

/** A lap <main> részének látható szövegében összefogja a rövid kötőjeles alakokat. Kétszer futtatva sem változtat többet. */
export function kotojelEgyben(html) {
  const s = String(html); const a = s.search(/<main\b/i); const b = s.lastIndexOf('</main>');
  if (a < 0 || b < a) return s;
  let ki = '', zar = '';                          // zar: a kihagyott elem neve, amíg be nem zárul
  for (const d of s.slice(a, b).split(/(<!--[\s\S]*?-->|<[^>]*>)/)) {
    if (d.startsWith('<')) {
      const m = /^<(\/?)([a-z][a-z0-9]*)/i.exec(d); const nev = m ? m[2].toLowerCase() : '';
      if (zar) { if (m && m[1] && nev === zar) zar = ''; }
      else if (m && !m[1] && (KIHAGY.test(nev) || /class="ne-tor"/.test(d))) zar = nev;
      ki += d;
    } else ki += zar ? d : szovegben(d);
  }
  return s.slice(0, a) + ki + s.slice(b);
}

/** Kimenet-őr: a kiépített magyar cikklap főcímében maradt-e kettétörhető rövid alak. */
export function kotojelEllenorzes(lapok) {
  const rossz = [];
  for (const { f, h } of lapok) {
    if (!/(^|\/)hu\/(article|scams)\//.test(String(f).replace(/\\/g, '/'))) continue;
    const h1 = (/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(String(h)) || [])[1] || '';
    const nyers = h1.replace(/<span class="ne-tor">[^<]*<\/span>/g, ' ');
    if ([...nyers.matchAll(SZO)].some(m => egybenKell(m[1], m[2]))) rossz.push(f);
  }
  return rossz.length
    ? { code: 'KOTOJEL_TORES', uzenet: `🔗 ${rossz.length} magyar főcímben kettétörhet a rövid kötőjeles szó (AI-|t). pl. ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 10), db: rossz.length }
    : null;
}
