// A CIKK SZÖVEGÉBEN lévő saját linkek a lap nyelvére (12-25). A heti összefoglaló teljes angol URL-t ír be, a fordítás átveszi —
// a magyar és spanyol heti cikk 186 linkje az angol cikkre vitt; a régebbi .html végű alak átirányítással jutott célba.
const LINK = /\]\((?:https?:\/\/aiworldhq\.com)?\/article\/([a-z0-9-]+)(?:\.html)?(#[^)\s]*)?\)/g;

/** Markdown → markdown. Csak élő cikkre mutató linkhez nyúl (a többit az átirányítások viszik). */
export function torzsLinkek(md, lang, elo) {
  const lp = lang === 'en' ? '' : '/' + lang;
  return String(md ?? '').replace(LINK, (m, slug, horgony = '') => (lang === 'en' || (elo && elo.has(slug)) ? `](https://aiworldhq.com${lp}/article/${slug}${horgony})` : m));
}
