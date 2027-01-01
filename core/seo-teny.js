// ===================================================================
// KERESŐLEÍRÁS ↔ CIKK (2026-12-31, user: „a cikkeink a SEO-ra is legyenek optimalizálva” + „mindenre legyen szabály”)
//
// A 26 kézzel átnézett cikk keresőcíméből és leírásából három hibatípus jött ki, és 148 cikk szövege a SEO elkészülte
// UTÁN változott, vagyis a keresőben látszó szöveg elmaradhatott a javított cikktől. Ez a modul a cím+leírás tényeit nézi:
//   SEO_FORRAS     „The source cites 2560 × 1440…” — az olvasó nem tudja, mi az a forrás; a cég nevét kell írni
//   SEO_LEJART     „Google is adding … on August 26, 2026” — a nap elmúlt, a mondat mégis jövőt ígér
//   SEO_HAMAROSAN  „API access is coming soon” — a leírás hónapokig kint van
//   SEO_CSOMAG     „Paid ChatGPT plans can …” — a cikk szerint a Go (szintén fizetős) kimarad
//   SEO_KI_MONDTA  „Google says its Gemini Omni model …” — a cikk szerint a Zapier mondta, nem a Google (2027-01-01)
//   SEO_SZAM       a leírás száma nincs (már) a cikkben
// Két helyen fut: az SEO-író kapujában (core/seo-kapuk.js seoKapuk) és a buildnél (keresoFej) — ott a hibás pár
// helyett a cikk saját címe és leírása megy ki.
// ===================================================================
const HONAP = 'January|February|March|April|May|June|July|August|September|October|November|December';
const SZAMSZO = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

/** @returns {string[]} „KÓD: magyarázat” sorok; üres = rendben */
export function seoTenyHibak(cim, leiras, cikkMd, most = new Date()) {
  const l = `${cim || ''}\n${leiras || ''}`, hibak = [];
  if (/\bthe source (?:cites?|says?|notes?|lists?|states?|describes?|gives?|mentions?)\b/i.test(l)) hibak.push('SEO_FORRAS: „the source” helyett a cég nevét írd');
  const nap = [...l.matchAll(new RegExp(`\\b(?:${HONAP}) \\d{1,2}, 20\\d\\d`, 'g'))].map(m => new Date(m[0]));
  if (nap.some(d => d < most) && /\b(?:will|(?:is|are) (?:adding|coming|launching|rolling out)|plans? to)\b/.test(l)) hibak.push('SEO_LEJART: a dátum elmúlt, a mondat mégis jövőben beszél');
  if (/\bcoming soon\b|\bwill soon\b/i.test(l)) hibak.push('SEO_HAMAROSAN: a leírás hónapokig kint van, a „soon” elavul');
  if (/\bpaid (?:ChatGPT )?plans?\b/i.test(l) && /\bFree and Go\b/.test(String(cikkMd || ''))) hibak.push('SEO_CSOMAG: a Go is fizetős, mégsem kapja meg — a csomagokat nevezd meg');
  // a „X says” alanya a cikkben is mondjon valamit: says / according to X / X's announcement
  const md = String(cikkMd || ''), esc = x => x.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
  for (const [, ki] of l.matchAll(/(?<![\w’'] )\b([A-Z][\w.]*(?: [A-Z][\w.]*)?) says\b/g)) {
    const n = esc(ki);
    if (md && new RegExp('\\b' + n + '\\b').test(md) && !new RegExp('\\b' + n + '\\b(?:[’\']s)?[^.,\\n]{0,40}\\b(?:says?|said|announce\\w*|describ\\w+|explain\\w*|post|blog|writes?|lists?|notes?|reports?|claims?|states?|calls?|gives?|recommends?|suggests?|points?|help|guide|docs|page|introduc\\w+|adds?)\\b|\\b(?:according to|from|by) ' + n + '\\b', 'i').test(md)) hibak.push('SEO_KI_MONDTA: a leírás szerint „' + ki + ' says”, a cikkben viszont nem ' + ki + ' állítja');
  }
  const c = String(cikkMd || '').toLowerCase().replace(/[*_`]/g, '');
  const hiany = (l.match(/\d+(?:[.,]\d+)*/g) || []).filter(x => !c.includes(x) && !c.includes(x.replace(/,/g, '')) && !(SZAMSZO[+x] && new RegExp(`\\b${SZAMSZO[+x]}\\b`).test(c)));
  if (cikkMd && hiany.length) hibak.push(`SEO_SZAM: ez a szám nincs a cikkben: ${[...new Set(hiany)].join(', ')}`);
  return hibak;
}
export default { seoTenyHibak };
