// ===================================================================
// KÉT ŐR A FORRÁSHOZ MÉRVE (2026-12-28, user: „ezeknek a hibáknak is kell szabály!”)
//
// MI TÖRTÉNT: 18 régi hírt vetettünk össze a teljes forrásával; 14-et újra kellett írni. Két hiba ismétlődött:
//   (1) ROSSZ CÉG — a Picsart saját vágóeszközéről „YouTube's new AI…” címmel írtunk; a Picsart neve egyszer sem
//       szerepelt a cikkben. → WRONG_ANNOUNCER: a kiadó cég neve sehol nincs a hírben, ÉS a cikk mást nevez meg
//       bejelentőként („YouTube says”, „YouTube's announcement”). A puszta hiány nem hiba: az általános
//       magyarázókból jogosan marad ki a kiadó neve (mérve: ~100 ilyen élő cikk).
//   (2) HAMIS „NEM KÖZÖLTÉK” — „the announcement does not give a release date… which plans”, miközben a forrás
//       szó szerint írta: „available now for customers on all Dropbox plans”. → FALSE_UNKNOWN.
// Mindkettő elutasít (core/auto-check-codes.js). Forrásszöveg nélkül a (2) nem ítél.
// ===================================================================

const ALTALANOS = new Set(['www', 'blog', 'blogs', 'news', 'newsroom', 'help', 'support', 'docs', 'developer', 'developers', 'research',
  'about', 'com', 'org', 'net', 'gov', 'edu', 'app', 'dev', 'co', 'io', 'ai', 'en', 'us', 'uk', 'eu', 'tech', 'labs', 'press', 'the']);
// ahol a domain nem a cég hétköznapi neve
const MAS_NEV = Object.freeze({ workspaceupdates: ['google'], googleblog: ['google'], x: ['xai', 'grok'], aboutamazon: ['amazon', 'alexa'], githubblog: ['github'], blackforestlabs: ['flux', 'blackforest'],
  bfl: ['flux', 'blackforest'], claude: ['claude', 'anthropic'], anthropic: ['anthropic', 'claude'], withgoogle: ['google'], fb: ['meta', 'facebook'] });
const lapos = s => String(s || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');

/** A kiadó cég lehetséges nevei a forráslink domainjéből; üres = nem ítélhető (Google Hírek-átirányító, hibás link). */
export function kiadoNevek(link) {
  let host = '';
  try { host = new URL(String(link || '').trim()).hostname.toLowerCase(); } catch { return []; }
  if (host === 'news.google.com') return [];
  const out = [];
  for (const r of host.split('.')) {
    const n = lapos(r);
    if (MAS_NEV[n]) out.push(...MAS_NEV[n]);
    else if (n.length >= 3 && !ALTALANOS.has(n)) out.push(n);
  }
  return [...new Set(out)];
}

/** A forráslinkek kiadói közül egyik sincs a cikkben? → a nevük; különben üres lista. */
export function hianyzoKiado(markdown, linkek) {
  const sz = lapos(String(markdown || '').replace(/\]\([^)]*\)/g, ']'));   // a link címe nem számít említésnek
  const cegek = (linkek || []).map(kiadoNevek);
  if (!cegek.length || cegek.some(c => !c.length)) return [];
  return cegek.some(c => c.some(n => sz.includes(n))) ? [] : [...new Set(cegek.flat())];
}

// „X says / X announced / X's announcement / according to X” — ki a bejelentő a cikk szerint?
const BEJELENTO = /\b(?:[Aa]ccording to ([A-Z][\w.+-]*)|([A-Z][\w.+-]*)(?:['’]s (?:own )?(?:announcement|post|blog)| says| said| announced| has announced))/g;
const NEM_CEG = new Set(['the', 'it', 'he', 'she', 'they', 'this', 'that', 'one', 'who', 'nobody', 'everyone', 'someone']);
/** Ennyi, másnak tulajdonított bejelentéstől szólunk (a YouTube-cikkben 7 volt). */
export const MIN_IDEGEN = 2;

/** A cikk rossz céget nevez meg bejelentőként? → { kiado, idegen } vagy null. */
export function rosszBejelento(markdown, linkek) {
  const kiado = hianyzoKiado(markdown, linkek);
  if (!kiado.length) return null;
  const db = {}, bejelentes = {};
  const torzs = String(markdown || '').replace(/^---[\s\S]*?\n---/, '');
  for (const m of torzs.matchAll(BEJELENTO)) {
    const n = (m[1] || m[2]).replace(/['’.]+$/, '');
    if (!NEM_CEG.has(n.toLowerCase())) { db[n] = (db[n] || 0) + 1; if (/announce|post$|blog$/.test(m[0]) || /^\s*['’]s\s+(?:own\s+)?announcement/.test(torzs.slice(m.index + m[0].length))) bejelentes[n] = true; }
  }
  // „Google says” egy Zapier-magyarázóban rendben; a hiba az, ha az IDEGEN cég a bejelentő
  const [idegen, n] = Object.entries(db).filter(([k]) => bejelentes[k]).sort((a, b) => b[1] - a[1])[0] || [];
  return n >= MIN_IDEGEN ? { kiado, idegen, n } : null;
}

// „Google's official guide says / Google's own guidance walks through” — kinek a hivatalos útmutatójára hivatkozik?
const UTMUTATOJA = /\b([A-Z][\w.+-]*)['’]s (?:(?:own|official|new|latest) )*(?:announcement|guide|guidance|documentation|instructions|walkthrough|tutorial)\b[^.!?\n]{0,25}?\b(?:says?|notes?|describes?|explains?|recommends?|warns?|points? out|walks?|calls?|suggests?|states?)\b|\bAccording to ([A-Z][\w.+-]*)['’]s (?:(?:own|official|new|latest) )*(?:announcement|guide|documentation)\b/g;
/**
 * HAMIS HIVATALOS ÚTMUTATÓ (2026-12-28): a Gemini Canvas-cikk forrása a ZAPIER blogja volt, a szöveg mégis négyszer
 * „Google's official guide”-ra hivatkozott. Jelez, ha az útmutató „gazdája” egyik forráslink kiadója sem, és a
 * forrás sem beszél az illető cég útmutatójáról. → { ceg, kiado, n } vagy null.
 */
export function hamisUtmutato(markdown, linkek, forras) {
  const cegek = (linkek || []).map(kiadoNevek);
  if (!cegek.length || cegek.some(c => !c.length) || !String(forras || '').trim()) return null;
  const db = {};
  for (const m of String(markdown || '').replace(/^---[\s\S]*?\n---/, '').matchAll(UTMUTATOJA)) {
    const nev = m[1] || m[2], n = lapos(nev);
    if (cegek.flat().some(c => c.includes(n) || n.includes(c))) continue;
    if (new RegExp(nev.replace(/[.+]/g, '\\$&') + String.raw`['’]s (?:\w+ ){0,3}(?:announce|guid|documentation|instructions|walkthrough|tutorial)`, 'i').test(forras)) continue;
    db[nev] = (db[nev] || 0) + 1;
  }
  const [ceg, n] = Object.entries(db).sort((a, b) => b[1] - a[1])[0] || [];
  return n >= MIN_IDEGEN ? { ceg, kiado: [...new Set(cegek.flat())], n } : null;
}

const TAGAD = String.raw`(?:does ?n[o'’]t|do ?n[o'’]t|did ?n[o'’]t|has ?n[o'’]t|have ?n[o'’]t|does not|do not|did not|has not|have not|is not|are not|is ?n[o'’]t|are ?n[o'’]t)`;
const ALANY = String.raw`(?:[Aa]nnouncement|[Pp]ost|[Bb]log|[Cc]ompany|[Aa]rticle|[Pp]age|[Dd]etails?|[Ss]ource|It|[A-Z][\w.]*[a-z]\w*)`;
const HIANY = [
  new RegExp(String.raw`\b${ALANY}\b[^.!?]{0,70}\b${TAGAD}\b\s+(?:yet\s+|every\s+|fully\s+)?(?:say|give|name|list|spell|include|specif\w*|mention|announced?|share|publish\w*|cover|published yet|confirmed)\b`),
  /\bno (?:word|details?) (?:yet )?(?:on|about)\b/i, /\bnot (?:yet )?(?:been )?(?:announced|published|confirmed)\b/i, /\bNothing is confirmed\b/i,
  /\b(?:gives?|offers?|includes?|shares?|has) no (?:release date|access|availability)\b/i   // MiniMax M4 (12-31): „gives no release date or access details”, a forrásban: „Available via: API…”
];
// téma: amit a cikk ismeretlennek mond (cikk) ↔ amiből látszik, hogy a forrás megírta (forras)
const TEMAK = [
  { nev: 'elérhetőség', cikk: /\b(?:when\b|release (?:date|schedule)|availab\w+|roll(?:s|ing)? ?out|launch date)/i,
    forras: /\b(?:available (?:now|today|to all|for all|via)|(?:is|are) (?:now|also) (?:generally )?available|now (?:generally )?available|available today|starts? rolling out|rolls out (?:today|to)|starting today|open beta|since launch(?:ing)?|(?:built and|has|have) launched)\b/i },
  { nev: 'csomag', cikk: /\b(?:which (?:plan|account|tier|subscription)s?|plans? or accounts?|which exact subscription|who can use|who gets)/i,
    forras: /\b(?:on|for|to|across) (?:all|every)\b[^.]{0,30}\b(?:plans?|users|tiers)\b|\b(?:Free|Plus|Pro|Business|Enterprise)\b[^.]{0,50}\b(?:plans?|tiers?|subscribers)\b/ },
  { nev: 'ár', cikk: /\b(?:pricing|prices?|costs?)\b/i, forras: /[$€£]\s?\d|\b\d+(?:\.\d+)?\s?\$|\bpriced at\b/i },
  // GitHub Copilot app: „does not name a download page”, a forrásban: „Download the GitHub Copilot app and sign in”
  { nev: 'letöltés', cikk: /\bdownload/i, forras: /\b[Dd]ownload (?:the|our) [^.]{0,40}\bapp\b|\bavailable (?:for|to) download\b/ },
  { nev: 'licenc', cikk: /\blicen[sc]e\b/i, forras: /\b(?:licen[sc]ed under|(?:available|released)(?: to use)? under)\b/i }
];
// Itt NINCS legkisebb forráshossz: a jelzés mindig a forrásban MEGTALÁLT bizonyítékon áll, ez kivonatból is érvényes.

/** Azok a mondatok, amelyek szerint valami „nem derül ki”, pedig a forrásban ott van. */
export function hamisHiany(markdown, forras) {
  const f = String(forras || '').replace(/\s+/g, ' ');
  if (!f.trim()) return [];
  const out = [];
  const torzs = String(markdown || '').replace(/^---[\s\S]*?\n---/, '');
  for (const nyers of torzs.split(/(?<=[.!?])\s+|\n+/)) {
    // „…doesn't spell out the license, though it does say where it is available” → a „though” utáni rész már nem hiány
    const m = nyers.split(/,?\s(?:though|although|but)\s/)[0];
    if (/^\W*If\b/.test(m) || !HIANY.some(r => r.test(m))) continue;   // „If an app you want isn't listed…” = feltétel, nem állítás
    for (const t of TEMAK) {
      const b = t.cikk.test(m) && f.match(t.forras);
      if (b) { out.push({ mondat: m.trim(), tema: t.nev, bizonyitek: f.slice(Math.max(0, b.index - 40), b.index + b[0].length + 40).trim() }); break; }
    }
  }
  return out;
}

/** Az Ellenőrző jelzései egy HÍRRE (az útmutatót és a saját cikket a hívó zárja ki). */
export function hamisHianyJelzesek(markdown, linkek, forras) {
  const out = [], r = rosszBejelento(markdown, linkek), u = hamisUtmutato(markdown, linkek, forras), h = hamisHiany(markdown, forras);
  if (r) out.push(`WRONG_ANNOUNCER: The article credits "${r.idegen}" with the announcement, but it was published by "${r.kiado.join('" / "')}", which the article never names. Fix: name the real publisher and say whose product it is.`);
  if (u) out.push(`WRONG_ANNOUNCER: The article cites "${u.ceg}'s" own/official guide or announcement ${u.n} times, but the source was published by "${u.kiado.join('" / "')}" and mentions no such guide. Fix: attribute these statements to the real publisher or state them without attribution.`);
  if (h.length) out.push('FALSE_UNKNOWN: The article says something is not announced, but the source states it. '
    + h.slice(0, 3).map(x => `"${x.mondat.slice(0, 140)}" ↔ source: "…${x.bizonyitek}…"`).join(' | ') + (h.some(x => x.tema === 'ár') ? ' (Never print the price itself: just drop the sentence.)' : '')
    + (h.some(x => x.tema === 'letöltés') ? ' (Send readers to the official page linked in the source; never invent a URL.)' : ''));
  return out;
}

export default { kiadoNevek, hianyzoKiado, rosszBejelento, hamisUtmutato, hamisHiany, hamisHianyJelzesek };
