// ===================================================================
// BÍRÁLÓ: NEM LÉTEZŐ IDÉZETRE ÉPÜLŐ KIFOGÁS — KÓD-BIZTOSÍTÉK (2026-12-03)
// ===================================================================
// A Google Docs feliratos útmutatót az ellenőrző minőségi bírálója 7/10-re
// buktatta: „Duplicate "Table Table" in Step 4 and 5: the official feature
// name is "Table of Diagrams"”. A cikkben NINCS „Table Table”, és a hivatalos
// név (a súgó szerint) „Table of captions” — a cikké. A kitalált hiba az
// elutasítás okába és az átdolgozó javítási utasításába is bekerült volna.
//
// SZABÁLY (szűk, hogy valódi kifogást ne nyeljen el):
//   a kifogás azt ÁLLÍTJA, hogy valami BENNE VAN a szövegben
//   (ismétlődés, elírás, „a cikk így nevezi”, „nevezd át X-et”),
//   ÉS van legalább egy idézett szövegrésze,
//   ÉS EGYIK idézett része sincs a cikkben (markdown-jelölés és kis-nagybetű nélkül)
//   → TÉVES.
// Hiány-kifogás („missing "…"”), idézet nélküli kifogás, üres cikk: MARAD.
// Bekötés: agents/ellenorzo/agent.js (a téves „kitalált név” szűrő mellett).
// Teszt: core/biralo-idezet.test.js
// ===================================================================

// „Benne van a szövegben” típusú állítás (a modell angolul bírál)
const JELENLET_RX = /\bduplicat|\brepeat|\brepetition|\btypo|\bmisspel|\bdoubled?\b|\brenam(e|ing)\b|\b(article|guide|text|step\s*\d+|heading|title)\s+(says|states|writes|uses|calls|mentions|refers to|contains|reads|names)\b|\b(written|spelled|labell?ed)\s+as\b/i;

// Idézett részek: "…", “…”, «…», ‘…’ (az egyenes ' kimarad: aposztróf)
const IDEZET_RX = /"([^"]{2,200})"|“([^”]{2,200})”|«([^»]{2,200})»|‘([^’]{2,200})’/g;

function norm(s) {
  return String(s || '')
    .replace(/[*_`]/g, '')
    .replace(/[#>]/g, ' ')
    .replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function idezetek(szoveg) {
  const ki = [];
  for (const m of String(szoveg || '').matchAll(IDEZET_RX)) {
    const q = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? '').trim().replace(/[.,;:!?]+$/, '');
    if (q.length >= 2) ki.push(q);
  }
  return ki;
}

/**
 * A bírálat kifogásait két részre bontja.
 * @returns {{teves:string[], maradt:string[], idezetek:string[], verdictTeves:boolean}}
 */
export function nemLetezoIdezetKifogas(review, cikkMarkdown) {
  const issues = Array.isArray(review?.issues) ? review.issues : [];
  const cikk = norm(cikkMarkdown);
  const nincsBenne = new Set();

  const teves1 = szoveg => {
    const s = String(szoveg || '');
    if (!cikk || !JELENLET_RX.test(s)) return false;
    const q = idezetek(s);
    if (!q.length) return false;
    if (q.some(x => cikk.includes(norm(x)))) return false;
    return q;
  };

  const teves = [], maradt = [];
  for (const i of issues) {
    const q = teves1(i);
    if (q) { teves.push(i); q.forEach(x => nincsBenne.add(x)); }
    else maradt.push(i);
  }
  return {
    teves,
    maradt,
    idezetek: [...nincsBenne],
    verdictTeves: !!teves1(review?.verdict)
  };
}

/** Az újrabírálat promptjához fűzött megjegyzés. */
export function idezetJavitoMegjegyzes(idezetLista) {
  const lista = (idezetLista || []).map(q => `"${q}"`).join(', ');
  return `\n\nCODE CHECK (verified by exact text search): ${lista} does not appear anywhere in the article. ` +
    `A previous review objected to text that is not there. Judge only the text as written; ` +
    `do not report duplicates, typos or wrong names unless you quote words that literally appear in the article.`;
}

/** A modell néha szóközös kulcsot ad („ decision”) → a döntés elveszne. Kulcsok szóköz nélkül. */
export function biraloKulcsok(obj) {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj ?? null;
  const ki = {};
  for (const [k, v] of Object.entries(obj)) ki[String(k).trim()] = v;
  return ki;
}
