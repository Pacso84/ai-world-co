// ===================================================================
// NYITÓMONDAT-VÁLTOZATOSSÁG — a szokást mérjük, nem a szavakat tiltjuk
// ===================================================================
//
// ELŐZMÉNY (2026-08-16, mérve): a 07-30-i stílusszabály betiltotta az
// „Imagine…" nyitást, és ez MŰKÖDÖTT — 23,6%-ról 0,6%-ra esett. De a helyére
// részben rokon fordulatok léptek:
//     „Picture this…"     3,2% → 4,1%
//     „If you've ever…"   1,1% → 2,4%
//     „You've been/got…"  0,9% → 3,5%
// A 23 pontnyi „Imagine"-ből ~5 pont helyettesítés lett, a többi valódi
// változatosság — vagyis a tiltás nagyrészt bevált, de a MINTA látszik:
// a modell megkerüli a SZÓT, nem a SZOKÁST.
//
// EBBŐL A TANULSÁG: szavakat tiltani végtelen macska-egér játék. Amit mérni
// akarunk, az nem egy konkrét fordulat, hanem hogy a cikkek EGYFORMÁN
// kezdenek-e. Ez a modul azt méri — és így minden JÖVŐBELI divatszót elkap,
// nem csak a maiakat.
//
// ⚠️ A NYITÓMONDAT NEM A CÍMSOR. Az első mérésemben a `# How to…` H1-et
// számoltam nyitómondatnak, és „55× how to" jött ki — értelmetlen eredmény.
// A `firstParagraph()` ezért kihagy minden címsort, idézetet (Röviden-doboz),
// listát, képet és táblázatot: azt adja vissza, amit az olvasó elsőként OLVAS.
// ===================================================================

/** Ennyi legutóbbi cikket nézünk vissza. */
export const WINDOW = 20;
/** Ennyi szóból képezzük a „kezdés" ujjlenyomatát. */
export const SIGNATURE_WORDS = 3;

// ===================================================================
// KETTŐS HÁLÓ — 60 ÉLES CIKKEN KALIBRÁLVA (2026-08-16)
// ===================================================================
// A 3 szavas ujjlenyomat pontos, de kicsúszhat alóla az a modor, aminek a
// HARMADIK szava változik: „Picture this: it's…" és „Picture this: you've…"
// két külön ujjlenyomat, mégis EGY szokás. (Ez a tesztírásnál fogott meg.)
//
// A 2 szavas viszont összemos: a „by the" egyszerre fedi a „by the end"-et és
// a „by the time"-ot — abból hamis riasztás lenne.
//
// Ezért mindkettőt nézzük, KÜLÖN küszöbbel. A számok mérésből jönnek, nem
// tippből — a legutóbbi 20 cikkben:
//     3 szavas: legfeljebb 3× ugyanaz  („by the end" — ez a MAI modrunk)
//     2 szavas: legfeljebb 3× ugyanaz  („by the", „you know")
// A küszöb ennél eggyel megengedőbb, hogy csak a KIRÍVÓ akadjon fenn.
//
// ⚠️ AZ ELSŐ VÁLTOZAT ELRONTOTTA (2026-08-16, kódellenőrzés): MAX_SAME = 2 volt,
// vagyis 3 egyezésnél már riasztott — pontosan annyinál, amennyi a MÉRT
// maximum a változatlan élő anyagon. A modul tehát a saját kalibrációjának
// mondott ellent: az első futásától kezdve riasztott volna olyasmire, amit a
// mérés még normálisnak talált. A "eggyel megengedőbb" mindkét hálóra 3.
export const MAX_SAME = 3;        // 3 szavas egyezésből ennyi fér bele (4-nél szól)
export const MAX_SAME_LOOSE = 3;  // 2 szavas egyezésből ennyi fér bele (4-nél szól)

/**
 * A cikk ELSŐ VALÓDI BEKEZDÉSE — amit az olvasó elsőként olvas.
 * Kihagyja: címsor (#), idézet/Röviden-doboz (>), lista, kép, táblázat,
 * önálló félkövér sor.
 */
export function firstParagraph(markdown) {
  // A frontmattert le kell vágni: önmagában 400+ karakter lehet.
  const nyers = String(markdown == null ? '' : markdown);
  const m = nyers.match(/^---\n[\s\S]*?\n---\n?([\s\S]*)$/);
  const body = m ? m[1] : nyers;

  for (const blokk of body.split(/\n\s*\n/)) {
    // A VEZETŐ vízszintes vonalat levágjuk: üres sor nélkül gyakran a
    // bekezdéshez tapad, olyankor a blokk `---\nA bekezdés…` alakú, és sem
    // az önálló-vonal, sem a lista-minta nem fogná meg.
    const s = blokk.trim().replace(/^(?:([-*_])\1{2,}[ \t]*\n)+/, '').trim();
    if (!s) continue;
    if (/^#{1,6}\s/.test(s)) continue;          // címsor
    if (/^>/.test(s)) continue;                 // idézet / Röviden-doboz
    // VÍZSZINTES VONAL (2026-08-16, kódellenőrzés): a házi sablon `---`-t tesz
    // a Röviden-doboz és a nyitó bekezdés közé. A lista-minta ezt NEM fogta
    // (nincs utána szóköz), így 725-ből 6 cikknél a "nyitómondat" `---` lett —
    // ott a mérés NÉMÁN kikapcsolt. Egy őr, ami csendben nem őriz, rosszabb a
    // semminél, mert azt hisszük, hogy véd.
    if (/^([-*_])\1{2,}$/.test(s)) continue;    // ---, ***, ___
    if (/^[-*+]\s|^\d+[.)]\s/.test(s)) continue; // lista
    if (/^!\[|^\|/.test(s)) continue;           // kép, táblázat
    if (/^\*\*[^*]+\*\*\s*$/.test(s)) continue; // önálló félkövér sor
    return s.replace(/[*_`]/g, '').trim();
  }
  return '';
}

/**
 * A kezdés ujjlenyomata: az első néhány szó, kisbetűsítve, írásjel nélkül.
 * Üres, ha nincs értelmezhető nyitás — olyankor nem ítélünk.
 */
export function openingSignature(markdownOrText, words = SIGNATURE_WORDS) {
  const s = /^---\n|\n#{1,6}\s|\n\n/.test(String(markdownOrText || ''))
    ? firstParagraph(markdownOrText)
    : String(markdownOrText || '');
  const szavak = s.toLowerCase().replace(/[^a-z0-9'\s]/g, ' ').split(/\s+/).filter(Boolean);
  const n = Math.max(1, Number(words) || SIGNATURE_WORDS);
  if (szavak.length < n) return '';
  return szavak.slice(0, n).join(' ');
}

/**
 * Túl gyakran kezdünk-e így?
 *
 * @param {string} candidate  a most vizsgált cikk markdownja (vagy nyitómondata)
 * @param {string[]} recent   a legutóbbi cikkek markdownjai/nyitómondatai, frissek elöl
 * @param {object} [opts]     { window, maxSame }
 * @returns {{signature:string, count:number, window:number}|null}
 *          null = rendben; egyébként a talált ismétlődés adatai
 */
export function repetitionIssue(candidate, recent, opts = {}) {
  const win = Number(opts.window) || WINDOW;
  const max = Number.isFinite(opts.maxSame) ? opts.maxSame : MAX_SAME;
  const maxLaza = Number.isFinite(opts.maxSameLoose) ? opts.maxSameLoose : MAX_SAME_LOOSE;
  const lista = Array.isArray(recent) ? recent.slice(0, win) : [];

  // Szoros háló: pontos, a 3 szavas egyezésre.
  const sig = openingSignature(candidate, SIGNATURE_WORDS);
  if (sig) {
    let n = 0;
    for (const r of lista) if (openingSignature(r, SIGNATURE_WORDS) === sig) n++;
    if (n > max) return { signature: sig, count: n, window: lista.length, loose: false };
  }

  // Laza háló: azt fogja, aminek a HARMADIK szava változik
  // („Picture this: it's…" / „Picture this: you've…" = egy szokás).
  const sig2 = openingSignature(candidate, 2);
  if (sig2) {
    let n = 0;
    for (const r of lista) if (openingSignature(r, 2) === sig2) n++;
    if (n > maxLaza) return { signature: sig2, count: n, window: lista.length, loose: true };
  }

  return null;   // rendben
}

// ===================================================================
// ELŐRE SZÓLÓ SZABÁLY AZ ÍRÓNAK (2026-12-08, user: „írj rá szabályt”)
// ===================================================================
// MIÉRT: a fenti őr csak UTÓLAG, nem blokkoló tanácsként szólt — a napi
// riport ♻️ sora 33× jelezte 58 nap alatt. MÉRVE 12-08 (utolsó 60 cikk):
// „If you…” 13 · „Have you (ever)…” 9 · „Think about…” 8 = 30/60, a cikkek
// FELE ugyanazzal a három, az olvasóhoz intézett fordulattal indult.
// Ami ténylegesen bevált: az „Imagine…” tiltás az ÍRÓ PROMPTJÁBAN 23,6% →
// 0,6% (2026-07-30). Ezért a szabály most is ELŐRE megy az írónak, két
// rétegben:
//   1. ÁLLANDÓ: a három olvasóhoz intézett nyitó-FORMA (kérdés az olvasóhoz,
//      „ha te…” feltétel, „gondolj bele” felszólítás) — ez a mért SZOKÁS,
//      nem egy szó.
//   2. ÉLŐ: ami a legutóbbi WINDOW cikkben már KOPOTT (2 szavas kezdés
//      ≥ KOPOTT_MIN×) — így a jövőbeli divatszó is magától tiltólistára kerül,
//      és nem kell kézzel követni.
// Az ellenőrző őre (repetitionIssue) MARAD mérőnek: ha a szabály nem hat,
// a riport ♻️ sora mutatja.
/** Ennyiszer már szerepelt kezdés a legutóbbi WINDOW cikkben = kopott. */
export const KOPOTT_MIN = 2;

/** Az olvasóhoz intézett, mérten túlhasznált nyitó-formák (2 szavas ujjlenyomat). */
export const ALLANDO_TILTOTT = ['if you', 'have you', 'think about', 'imagine you', 'picture this'];

/** A legutóbbi `window` publikált cikk nyitóbekezdése (frissek elöl). Hiba → []. */
export function frissNyitasokMappabol(articlesDir, { readdirSync, readFileSync, join }, window = WINDOW) {
  try {
    return readdirSync(articlesDir)
      .filter(f => f.startsWith('ARTICLE_') && f.endsWith('.json'))
      .map(f => {
        try {
          const d = JSON.parse(readFileSync(join(articlesDir, f), 'utf-8'));
          return { pub: d._meta?.published_at || '', md: d.article_markdown || '' };
        } catch { return null; }
      })
      .filter(x => x && x.pub && x.md)
      .sort((a, b) => String(b.pub).localeCompare(String(a.pub)))
      .slice(0, window)
      .map(x => firstParagraph(x.md))
      .filter(Boolean);
  } catch { return []; }
}

/** A most kopott 2 szavas kezdések (gyakoriság szerint), az állandó tiltottak nélkül. */
export function kopottKezdesek(recent, { min = KOPOTT_MIN, window = WINDOW } = {}) {
  const db = new Map();
  for (const r of (Array.isArray(recent) ? recent.slice(0, window) : [])) {
    const s = openingSignature(r, 2);
    if (s) db.set(s, (db.get(s) || 0) + 1);
  }
  return [...db.entries()]
    .filter(([s, n]) => n >= min && !ALLANDO_TILTOTT.includes(s))
    .sort((a, b) => b[1] - a[1])
    .map(([s]) => s);
}

const nagyKezdo = s => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Az író promptjába fűzendő angol szabály-blokk. SOHA nem üres: az állandó
 * rész mindig benne van, az élő lista csak ha van kopott kezdés.
 */
export function nyitasSzabalyBlokk(recent) {
  const kopott = kopottKezdesek(recent);
  const elo = kopott.length
    ? `\n- Also overused in our latest ${WINDOW} articles — do NOT start the opening paragraph with: ${kopott.map(s => `"${nagyKezdo(s)}…"`).join(', ')}.`
    : '';
  return `\n\nOPENING PARAGRAPH — HARD RULE (the first normal paragraph after the "In short" box):
- Do NOT open by addressing the reader with a question or a hypothetical. Banned openings: ${ALLANDO_TILTOTT.map(s => `"${nagyKezdo(s)}…"`).join(', ')}, "Picture a…", "Most people…", "Most of us…", "Many…" (a claim about what people usually do needs a source), and any variant ("If you've ever…", "Have you ever wondered…", "Think about the last time…").${elo}
- Open instead with the most concrete thing you have: what changed and for whom, a specific fact or number from the source, or a short scene told in the third person. Vary it — do not reuse the same first two words as the articles before.`;
}

// ===================================================================
// NYITÓ-KAPU (2026-12-28): a tiltott nyitás NEM jelenik meg
// ===================================================================
// VISSZAMÉRVE 12-20–28 (44 cikk): a szabály 50%-ról 16%-ra vitte le a kopott kezdéseket, a cél 10% volt; és új szokás jött:
// „Most people / Most of us / Most short videos / Many guests” 9×, ami ráadásul forrás nélküli gyakoriság-állítás.
// Ezért a KÓD felismeri, a modell CSAK a nyitó bekezdést írja át, és a KÓD ellenőrzi (nincs új szám, név, link).
// Az ellenőrzőben a kitalálás-vágó ELŐTT fut, tehát az új bekezdést az is átnézi. Hiba vagy rossz válasz → marad az eredeti.
export const NYITAS_KAPU_BE = true;   // ⏪ false = csak a prompt-szabály, mint 12-28 előtt
const TILTOTT_NYITAS = /^["“'‘]?(?:if you(?:['’](?:ve|re|d))?|have you|think (?:about|of)|imagine|picture (?:this|a|an|your|yourself|the)|ever (?:wanted|wished|wondered|tried)|you(?:['’]ve| have| may have) probably|most|many|we['’]ve all|let['’]s face it)\b/i;
/** A nyitó bekezdés tiltott formával indul-e? */
export const tiltottNyitas = md => TILTOTT_NYITAS.test(firstParagraph(md));

const NYITAS_PROMPT = `You rewrite ONLY the opening paragraph of an article. The current one starts with a worn-out formula.

Rules:
- Use only facts that are already in the ARTICLE below. Add no new fact, number, name, scene, person, example or claim about what people usually do.
- Start with the most concrete thing the article has: what changed, what the tool or feature does, or the specific problem it solves. State it directly.
- Do not start with If you, Have you, Think about, Imagine, Picture, Most, Many, Ever, You've probably, or a question.
- Keep the purpose of the old paragraph and lead smoothly into the text that follows it. Same length or shorter, 2 to 4 plain sentences, contractions are fine.
- If the old paragraph says what the reader will learn or be able to do, keep that promise as it is.
- No signpost sentence about the article itself ("The sections below explain…", "Below, we look at…", "This article covers…").
- Do not repeat a sentence that already stands elsewhere in the article.
- Plain text only: no heading, list, link, bold or quotation marks around it.
Reply with ONE JSON object only: {"opening":"…"}`;

/** Kifogás az új nyitásra; üres = jó. */
export function nyitasKifogas(uj, regi, md) {
  const s = String(uj || '').trim(), szoDb = x => String(x).split(/\s+/).filter(Boolean).length;
  if (szoDb(s) < 12 || szoDb(s) > Math.max(75, szoDb(regi) * 1.3)) return 'hossz';
  if (/\n|https?:|[*#[\]|>]/.test(s)) return 'formázás';
  if (TILTOTT_NYITAS.test(s) || /^[^.!]*\?/.test(s)) return 'megint tiltott kezdés';
  if (/\b(?:most|many) (?:of us|people|users|guests|businesses)\b/i.test(s)) return 'forrás nélküli gyakoriság';
  if (/\b(?:the )?sections? below\b|\bbelow,? (?:we|you|I)\b|\bthis article (?:explains|covers|looks)\b/i.test(s) && !/\bbelow\b|this article/i.test(regi)) return 'töltelékmondat';
  const alap = String(md).toLowerCase();
  if ((s.match(/\d[\d.,]*/g) || []).some(n => !alap.includes(n.replace(/[.,]$/, '')))) return 'új szám';
  // nem mondatkezdő nagybetűs szó = név: csak olyan lehet, ami a cikkben is szerepel
  const nevek = [...s.matchAll(/\b[A-Z][\w’'-]+/g)].filter(m => !/(?:^|[.!?:]["”’)]?\s+)$/.test(s.slice(0, m.index))).map(m => m[0].toLowerCase().replace(/['’](?:s|m|ve|ll|d)$/, ''));
  if (nevek.some(n => n !== 'i' && !alap.includes(n))) return 'új név';
  return '';
}

/** @returns {{md:string, atirt:boolean, regi:string, uj:string, ok:string, koltseg:number}} */
export async function nyitasJavito({ md, ask, be = NYITAS_KAPU_BE }) {
  const regi = firstParagraph(md), ki = { md, atirt: false, regi, uj: '', ok: '', koltseg: 0 };
  if (!be || !tiltottNyitas(md)) return ki;
  // a nyers bekezdés (a firstParagraph a formázást leveszi) — csak ha megtalálható és nincs benne link
  const nyers = String(md).split(/\n\s*\n/).map(b => b.trim()).find(b => b.replace(/[*_`]/g, '').trim() === regi);
  if (!nyers || /\]\(|https?:/.test(nyers)) return { ...ki, ok: 'link vagy nem található' };
  try {
    for (let i = 0; i < 2; i++) {
      const ujra = ki.ok ? `\n\nYour last try was refused: "${ki.uj.slice(0, 200)}". Follow the rules exactly.` : '';
      const r = await ask(`OLD OPENING:\n${regi}\n\nARTICLE:\n${md}${ujra}`, { agentName: 'guide', systemPrompt: NYITAS_PROMPT, maxTokens: 600, jsonMode: true, tiszta: true });
      ki.koltseg += r?.costUsd || 0;
      let uj = '';
      try { const t = String(r?.text || ''); uj = String(JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)).opening || '').trim(); } catch { /* rossz válasz */ }
      ki.uj = uj;
      ki.ok = nyitasKifogas(uj, regi, md);
      if (!ki.ok) return { ...ki, atirt: true, md: String(md).replace(nyers, () => uj) };
    }
  } catch (e) { ki.ok = 'hiba: ' + String(e?.message || e).slice(0, 60); }
  return ki;
}

export default {
  firstParagraph, openingSignature, repetitionIssue,
  frissNyitasokMappabol, kopottKezdesek, nyitasSzabalyBlokk,
  WINDOW, MAX_SAME, MAX_SAME_LOOSE, SIGNATURE_WORDS, KOPOTT_MIN, ALLANDO_TILTOTT
};
