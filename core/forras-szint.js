// ===================================================================
// FORRÁSSZINT-LEKÉPEZÉS — melyik eszköznek van jóváhagyott hivatalos súgója (TÉNYKÖZPONT 0a, 2026-11-12)
// ===================================================================
//
// MIÉRT: 11-11-i mérés: 345/377 útmutató forrás nélkül, emlékezetből készült → kitalált felületek (gombnevek,
// menüutak). A user 11-12-én jóváhagyta a forrásszinteket és a féket: ha az eszköznek nincs jóváhagyott, gépileg
// olvasható hivatalos súgója, ÚJ eszköz-útmutató nem készül (a régi fennmarad).
// Terv: docs/superpowers/specs/2026-11-12-tenykozpont-design.md (4.1 és 4.2, 0a)
//
// SPEC 4.1 — FORRÁSSZINTEK:
//   TELJES     — felhasználói súgó, lépések/feliratok igazolhatók. Már jóváhagyott: OpenAI, Anthropic, Google (Gemini,
//                Gemini Notebook, Photos), Microsoft, Mistral, Apple, Amazon (core/sugo-index.js ENGEDELY).
//                ÚJ 11-12: xAI Grok (docs.x.ai) · Perplexity (perplexity.ai/help-center) · GitHub Copilot
//                (docs.github.com/en/copilot) · Hugging Face (huggingface.co/docs) · Cohere (docs.cohere.com) ·
//                Duck.ai (duckduckgo.com/duckduckgo-help-pages) · Lumo (proton.me/support/lumo) · Z.ai (docs.z.ai) ·
//                ElevenLabs (elevenlabs.io/docs)
//                ÚJ 11-30 (user-jóváhagyás: „Mind a 8”): Microsoft Word (support.microsoft.com/en-us/word) · Google Docs / Meet / Flow
//                (support.google.com/docs, /meet, /flow) ·
//                Zapier (help.zapier.com, eddig NINCS) · Together AI (docs.together.ai/docs). A puszta „Flow” a CÉG szerint dől el (lásd CEG_SZERINTI).
//                ÚJ 12-10 (user: „keressünk meg nem jelent útmutatóhoz súgókat” → „rád bízom”): Google Vids — a JÓVÁHAGYOTT Docs-súgó
//                saját témaköre (support.google.com/docs/topic/14950067, 32 cikk; a 11-30-i „nincs olvasható súgó” TÉVES volt) ·
//                ElevenCreative — a jóváhagyott elevenlabs.io/docs/eleven-creative/ alatt · ÚJ forrás: Google Family Link
//                (support.google.com/families) · Google Search (support.google.com/websearch). A puszta „Search” is a CÉG szerint dől el
//                (Google → Google Search; Brave → Brave Search, lásd lent).
//                12-10 (2. kör, „keresünk még a maradék 6-hoz is”): Pomelli — Google Labs súgó (support.google.com/labs, 9 cikk, rögzített lista).
//                RÉSZLEGES 12-10: Brave Search — search.brave.com/help (Safe Search) + a Brave hivatalos blogcikke az új no-AI / safe / school
//                keresőoldalakról (brave.com/blog/search-subdomains/); a súgó cikklistája JS-ből jön → rögzített lista, gombnév nélkül.
//                12-10 MÉRVE, továbbra is NINCS: Picsart (Node-lekérésre Cloudflare-ellenőrzés: 403 „Just a moment…”, cf-mitigated: challenge —
//                curl-lel néha átjut, de a robotszűrőt NEM kerüljük meg) · Tabletop (tabletop.google csak JS, Labs-súgócikk nincs) ·
//                Meta Muse Charm (a meta.com/help cikkek szövege JS-ből tölt, a HTML-ben csak a cím van).
//                11-30 javítás: Midjourney és Picsart MÉGIS NINCS — a cikklista letölthető, de a cikkoldal gépi lekérésre 403 (Cloudflare);
//                a forrás-sor és az engedély marad (core/sugo-index.js), a CI súgó-próba (sugo-proba.yml) dönt.
//   RÉSZLEGES  — csak a funkció LÉTEZÉSE igazolható, a felület nem → útmutató gomb-/menü-/ikonnév NÉLKÜL:
//                DeepSeek (api-docs.deepseek.com) · Kimi (platform.kimi.ai/docs + www.kimi.com/en/help) · MiniMax (platform.minimax.io/docs) ·
//                Brave Leo (brave.com/leo)
//                ÚJ 12-01: Suno (help.suno.com) · Ideogram (docs.ideogram.ai) · Recraft (recraft.ai/docs, llms.txt) · Upscayl (GitHub-wiki).
//   NINCS      — gépileg nem olvasható → új eszköz-útmutató NEM készül: Meta AI, Midjourney, Picsart (11-30, Cloudflare 403),
//                Qwen, Alibaba Cloud, Kling, Galaxy Ring, Project Genie (a táblában), továbbá (11-30) Tabletop (12-10 újramérve: Tabletop, Pomelli [csak JS], Meta Muse Charm [JS-ből tölt] ma is NINCS) — nincs
//                olvasható súgó, a táblán kívüliek —, és minden más jóváhagyás nélküli eszköz (a táblán kívüli név is ide esik).
//                ℹ️ A Midjourney/Picsart ENGEDELY-előtagja (core/sugo-index.js) SZÁNDÉKOSAN marad: a CI súgó-próba ezzel méri,
//                olvasható lett-e. Forrásként így sem csúszik át: a cikkoldal 403-at ad (nincs szöveg), és NINCS-szintű
//                eszközről a fék úgysem enged útmutatót (12-07, parkolt review lezárva).
//   CÉGFÜGGETLEN — se eszköz, se cég a frontmatterben („hogyan írj follow-up e-mailt MI-vel”): mehet súgó nélkül,
//                de felületet nem állíthat (ezt az Ellenőrző méri, nem ez a modul).
//
// SZABÁLY: az ESZKÖZ-egyezés erősebb a cégnél (Project Genie / Google → nincs, mert a Genie nem Gemini-súgós);
// a cég csak akkor számít, ha az eszköz üres vagy „-”. Tiszta leképezés, nincs kill-switch, nincs hálózat.
// A már élő eszköznév-illesztést a core/sugo-index.js szolgaltatok() adja — az nem változik; itt a TELJES
// piacra bővített, szintet is mondó párja van.
// ===================================================================

export const SZINT = Object.freeze({ TELJES: 'teljes', RESZLEGES: 'reszleges', NINCS: 'nincs', CEGFUGGETLEN: 'cegfuggetlen' });

const NINCS_OK = 'nincs jóváhagyott hivatalos súgó';

// kanonikus név → { szint, aliasok (kisbetűs eszköznevek), cegek (kisbetűs, .ai / " ai" nélküli cégnevek), kulcsok (core/sugo-index.js FORRASOK-kulcsai; [] = nincs cikklista), sugo (URL-előtagok) }
// A cegek sorrendje számít a „csak cég” keresésnél: az első találat a cég fő terméke.
export const ESZKOZ_SZINT = {
  // ── TELJES: már jóváhagyott (core/sugo-index.js ENGEDELY) ─────────────────────────────────────────
  'ChatGPT':           { szint: SZINT.TELJES, aliasok: ['chatgpt', 'codex', 'sora', 'chatgpt atlas' /* a Codex, a Sora és a ChatGPT Atlas az OpenAI jóváhagyott súgójában (help.openai.com) dokumentált */], cegek: ['openai'], kulcsok: ['openai'], sugo: ['https://help.openai.com/'] },
  'Claude':            { szint: SZINT.TELJES, aliasok: ['claude', 'claude code' /* a Claude Code az Anthropic jóváhagyott súgójában (support.claude.com) dokumentált */], cegek: ['anthropic'], kulcsok: ['claude'], sugo: ['https://support.claude.com/', 'https://support.anthropic.com/'] },
  'Gemini':            { szint: SZINT.TELJES, aliasok: ['gemini', 'gemini live' /* a Gemini Live a jóváhagyott Gemini-súgóban (support.google.com/gemini) dokumentált */], cegek: ['google'], kulcsok: ['gemini'], sugo: ['https://support.google.com/gemini/'] },
  'Gemini Notebook':   { szint: SZINT.TELJES, aliasok: ['gemini notebook', 'notebooklm'], cegek: [], kulcsok: ['notebooklm'], sugo: ['https://support.google.com/gemininotebook/', 'https://support.google.com/notebooklm/'] },
  'Google Photos':     { szint: SZINT.TELJES, aliasok: ['google photos'], cegek: [], kulcsok: ['photos'], sugo: ['https://support.google.com/photos/'] },
  'Microsoft Copilot': { szint: SZINT.TELJES, aliasok: ['microsoft copilot', 'copilot', 'microsoft 365 copilot'], cegek: ['microsoft'], kulcsok: ['microsoft'], sugo: ['https://support.microsoft.com/'] },
  'Le Chat':           { szint: SZINT.TELJES, aliasok: ['le chat', 'le chat (mistral)', 'mistral', 'mistral ai'], cegek: ['mistral'], kulcsok: ['mistral'], sugo: ['https://help.mistral.ai/'] },
  'Apple Intelligence': { szint: SZINT.TELJES, aliasok: ['apple intelligence', 'image playground', 'siri'], cegek: ['apple'], kulcsok: [], sugo: ['https://support.apple.com/'] },
  'Alexa+':            { szint: SZINT.TELJES, aliasok: ['alexa+', 'amazon alexa+', 'alexa', 'amazon alexa'], cegek: ['amazon'], kulcsok: [], sugo: ['https://www.amazon.com/gp/help/'] },

  // ── TELJES: új jóváhagyás 11-12 ─────────────────────────────────────────────────────────────────
  'Grok':              { szint: SZINT.TELJES, aliasok: ['grok', 'grok bot'], cegek: ['xai'], kulcsok: ['grok'], sugo: ['https://docs.grok.com/', 'https://docs.x.ai/'] },   // 12-10: docs.x.ai → docs.grok.com (301)
  'Perplexity':        { szint: SZINT.TELJES, aliasok: ['perplexity', 'perplexity ai'], cegek: ['perplexity'], kulcsok: ['perplexity'], sugo: ['https://www.perplexity.ai/help-center/'] },
  'GitHub Copilot':    { szint: SZINT.TELJES, aliasok: ['github copilot'], cegek: ['github'], kulcsok: ['githubcopilot'], sugo: ['https://docs.github.com/en/copilot/'] },
  'Hugging Face':      { szint: SZINT.TELJES, aliasok: ['hugging face', 'hugging face spaces'], cegek: ['hugging face'], kulcsok: ['huggingface'], sugo: ['https://huggingface.co/docs/'] },
  'Cohere':            { szint: SZINT.TELJES, aliasok: ['cohere'], cegek: ['cohere'], kulcsok: ['cohere'], sugo: ['https://docs.cohere.com/'] },
  'Duck.ai':           { szint: SZINT.TELJES, aliasok: ['duck.ai'], cegek: ['duckduckgo'], kulcsok: ['duckai'], sugo: ['https://duckduckgo.com/duckduckgo-help-pages/'] },
  'Lumo':              { szint: SZINT.TELJES, aliasok: ['lumo'], cegek: ['proton'], kulcsok: ['lumo'], sugo: ['https://proton.me/support/lumo'] },
  'Z.ai':              { szint: SZINT.TELJES, aliasok: ['z.ai'], cegek: ['z'], kulcsok: ['zai'], sugo: ['https://docs.z.ai/'] },
  'ElevenLabs':        { szint: SZINT.TELJES, aliasok: ['elevenlabs', 'scribe', 'scribe v3', 'elevencreative', 'eleven creative'] /* Scribe = az ElevenLabs beszéd-szöveg modellje, az elevenlabs.io/docs leírja; ElevenCreative = az ElevenLabs alkotói felülete, elevenlabs.io/docs/eleven-creative/ (12-10) */, cegek: ['elevenlabs'], kulcsok: ['elevenlabs'], sugo: ['https://elevenlabs.io/docs/'] },

  // ── TELJES: új jóváhagyás 11-30 (user: „Mind a 8”; curl-lel mérve: HTTP 200, a cikkszöveg a HTML-ben van) ─────────
  'Microsoft Word':    { szint: SZINT.TELJES, aliasok: ['word', 'microsoft word'], cegek: [], kulcsok: ['word'], sugo: ['https://support.microsoft.com/en-us/word/'] },
  'Google Docs':       { szint: SZINT.TELJES, aliasok: ['google docs'], cegek: [], kulcsok: ['googledocs'], sugo: ['https://support.google.com/docs/'] },
  'Google Meet':       { szint: SZINT.TELJES, aliasok: ['google meet', 'meet'], cegek: [], kulcsok: ['googlemeet'], sugo: ['https://support.google.com/meet/'] },
  'Google Flow':       { szint: SZINT.TELJES, aliasok: ['google flow'] /* a puszta „flow” NEM alias: CEG_SZERINTI */, cegek: [], kulcsok: ['googleflow'], sugo: ['https://support.google.com/flow/'] },
  'Zapier':            { szint: SZINT.TELJES, aliasok: ['zapier'], cegek: ['zapier'], kulcsok: ['zapier'], sugo: ['https://help.zapier.com/hc/en-us/articles/'] },
  'Together AI':       { szint: SZINT.TELJES, aliasok: ['together ai', 'together'], cegek: ['together'], kulcsok: ['together'], sugo: ['https://docs.together.ai/docs/'] },

  // ── TELJES: 12-10 (user: „rád bízom”; curl-lel mérve: HTTP 200, a cikkszöveg a HTML-ben van) ──────────────────────────
  // Vids: a jóváhagyott Docs-súgó (support.google.com/docs/) témaköre → SAJÁT kulcs, hogy Vids-útmutató ne kapjon Docs-cikket horgonynak
  'Google Vids':       { szint: SZINT.TELJES, aliasok: ['google vids', 'vids'], cegek: [], kulcsok: ['googlevids'], sugo: ['https://support.google.com/docs/'] },
  'Google Family Link': { szint: SZINT.TELJES, aliasok: ['family link', 'google family link', 'ask family link'], cegek: [], kulcsok: ['familylink'], sugo: ['https://support.google.com/families/'] },
  'Pomelli':           { szint: SZINT.TELJES, aliasok: ['pomelli', 'google pomelli'], cegek: [], kulcsok: ['pomelli'], sugo: ['https://support.google.com/labs/'] },
  'Google Search':     { szint: SZINT.TELJES, aliasok: ['google search'] /* a puszta „search” NEM alias: CEG_SZERINTI */, cegek: [], kulcsok: ['googlesearch'], sugo: ['https://support.google.com/websearch/'] },

  // ── RÉSZLEGES: csak a funkció léte igazolható — útmutató felület-név nélkül ────────────────────────
  'DeepSeek':          { szint: SZINT.RESZLEGES, aliasok: ['deepseek', 'deepseek chat'], cegek: ['deepseek'], kulcsok: ['deepseek'], sugo: ['https://api-docs.deepseek.com/'] },
  'Kimi':              { szint: SZINT.RESZLEGES, aliasok: ['kimi'], cegek: ['moonshot'], kulcsok: ['kimi'], sugo: ['https://platform.kimi.ai/docs', 'https://www.kimi.com/en/help'] },
  'MiniMax Code':      { szint: SZINT.RESZLEGES, aliasok: ['minimax code', 'minimax'], cegek: ['minimax'], kulcsok: ['minimax'], sugo: ['https://platform.minimax.io/docs'] },
  'Brave Search':      { szint: SZINT.RESZLEGES, aliasok: ['brave search'] /* a puszta „search” NEM alias: CEG_SZERINTI */, cegek: [], kulcsok: ['bravesearch'], sugo: ['https://search.brave.com/help/', 'https://brave.com/blog/search-subdomains/'] },
  'Brave Leo':         { szint: SZINT.RESZLEGES, aliasok: ['brave leo'], cegek: ['brave'], kulcsok: ['braveleo'], sugo: ['https://brave.com/leo/'] },

  // ── NINCS: ismert, de jóváhagyott súgó nélküli eszközök (a táblán kívüli név is „nincs”) ───────────
  'Meta AI':           { szint: SZINT.NINCS, aliasok: ['meta ai'], cegek: ['meta'], kulcsok: [], sugo: [] },
  // 11-30: a cikklista letölthető, de a cikkoldal gépi lekérésre 403 (Cloudflare) → NINCS, amíg a CI súgó-próba (sugo-proba.yml) mást nem mutat
  // (a FORRASOK-sor és az ENGEDELY-előtag a core/sugo-index.js-ben szándékosan marad, hogy a CI-próba tesztelhesse)
  'Midjourney':        { szint: SZINT.NINCS, aliasok: ['midjourney'], cegek: ['midjourney'], kulcsok: [], sugo: [] },
  'Picsart':           { szint: SZINT.NINCS, aliasok: ['picsart', 'picsart flow', 'picsart ai playground'], cegek: ['picsart'], kulcsok: [], sugo: [] },
  // ── TELJES: új jóváhagyás 12-01 (user: „a 4 új forrást … külön” → „oké”; curl-lel mérve 12-01: a cikkszöveg a HTML-ben van) ──
  'Suno':              { szint: SZINT.TELJES, aliasok: ['suno', 'suno.ai'], cegek: ['suno'], kulcsok: ['suno'], sugo: ['https://help.suno.com/en/articles/'] },
  'Ideogram':          { szint: SZINT.TELJES, aliasok: ['ideogram'], cegek: ['ideogram'], kulcsok: ['ideogram'], sugo: ['https://docs.ideogram.ai/'] },
  'Recraft':           { szint: SZINT.TELJES, aliasok: ['recraft'], cegek: ['recraft'], kulcsok: ['recraft'], sugo: ['https://www.recraft.ai/docs/'] },
  'Upscayl':           { szint: SZINT.TELJES, aliasok: ['upscayl'], cegek: [], kulcsok: ['upscayl'], sugo: ['https://github.com/upscayl/upscayl/wiki/'] },

  'Qwen':              { szint: SZINT.NINCS, aliasok: ['qwen', 'qwen chat'], cegek: ['alibaba'], kulcsok: [], sugo: [] },
  'Alibaba Cloud':     { szint: SZINT.NINCS, aliasok: ['alibaba cloud'], cegek: [], kulcsok: [], sugo: [] },
  'Kling':             { szint: SZINT.NINCS, aliasok: ['kling'], cegek: ['kling'], kulcsok: [], sugo: [] },
  'Galaxy Ring':       { szint: SZINT.NINCS, aliasok: ['galaxy ring'], cegek: [], kulcsok: [], sugo: [] },
  'Project Genie':     { szint: SZINT.NINCS, aliasok: ['project genie'], cegek: [], kulcsok: [], sugo: [] }   // Google Labs — NEM Gemini-súgós
};

// Eszköznév: kisbetű, szóközök összevonva, a „+” megmarad. Üres és „-” = nincs megadva.
const eszkozNorm = s => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
// Cégnév: ugyanez, és a végi „.ai” / „ ai” levágva (Perplexity AI, Moonshot AI, Suno.ai, Z.ai).
const cegNorm = s => eszkozNorm(s).replace(/(\.ai| ai)$/, '').trim();
const ures = s => s === '' || s === '-';

// 11-30: ÉRTELMEZÉS CÉG SZERINT — ugyanaz a rövid eszköznév két cégnél két különböző termék (Picsart Flow ≠ Google Flow).
// A puszta „flow” tehát SEMMILYEN sor aliasa; a kanonikus nevet a cég adja: Picsart → Picsart, Google → Google Flow, más/üres cég → nincs.
// 12-10: a puszta „search” ugyanígy — Google → Google Search; Brave → Brave Search (részleges); más vagy üres cég → nincs.
const CEG_SZERINTI = { flow: { picsart: 'Picsart', google: 'Google Flow' }, search: { google: 'Google Search', brave: 'Brave Search' } };

/**
 * Egy útmutató `tool`/`company` párjára: milyen forrásszintje van.
 * Visszaad: { szint, eszkoz (kanonikus név vagy null), ok (rövid magyar indoklás a naplóhoz) }
 */
export function forrasSzint(tool, company) {
  const t = eszkozNorm(tool), c = cegNorm(company);
  const tVan = !ures(t), cVan = !ures(c);
  if (!tVan && !cVan) return { szint: SZINT.CEGFUGGETLEN, eszkoz: null, ok: 'nincs eszköz és cég megadva (cégfüggetlen útmutató)' };

  const talalat = nev => {
    const e = ESZKOZ_SZINT[nev];
    return {
      szint: e.szint, eszkoz: nev,
      ok: e.szint === SZINT.NINCS ? NINCS_OK
        : (e.szint === SZINT.TELJES ? 'teljes hivatalos súgó: ' : 'részleges hivatalos forrás: ') + e.sugo.join(', ')
    };
  };

  if (tVan) {
    // többértelmű rövid név: a cég dönt (a cég nélküli vagy más cégű eset „nincs”, mint a táblán kívüli név)
    if (CEG_SZERINTI[t]) { const k = CEG_SZERINTI[t][c]; return k ? talalat(k) : { szint: SZINT.NINCS, eszkoz: null, ok: NINCS_OK }; }
    // az eszköz-egyezés erősebb a cégnél: ismeretlen eszköz ismert cégnél is „nincs”
    const nev = Object.keys(ESZKOZ_SZINT).find(n => ESZKOZ_SZINT[n].aliasok.includes(t));
    return nev ? talalat(nev) : { szint: SZINT.NINCS, eszkoz: null, ok: NINCS_OK };
  }
  const nev = Object.keys(ESZKOZ_SZINT).find(n => ESZKOZ_SZINT[n].cegek.includes(c));
  return nev ? talalat(nev) : { szint: SZINT.NINCS, eszkoz: null, ok: NINCS_OK };
}

/**
 * Egy útmutató `tool`/`company` párjára: mely súgó-kulcs(ok) (core/sugo-index.js FORRASOK) tartoznak az eszközéhez.
 * A keresést a forrasSzint() végzi (nincs külön illesztés); csak TELJES vagy RÉSZLEGES szintnél van kulcs,
 * „nincs” és cégfüggetlen esetben üres lista. Másolatot ad vissza, a táblát nem lehet véletlenül átírni.
 * A sugo-index.js-t SZÁNDÉKOSAN nem importáljuk: nincs körkörös függés (a tábla-épséget a teszt őrzi).
 */
export function sugoKulcsok(tool, company) {
  const r = forrasSzint(tool, company);
  if (r.szint !== SZINT.TELJES && r.szint !== SZINT.RESZLEGES) return [];
  return r.eszkoz ? [...ESZKOZ_SZINT[r.eszkoz].kulcsok] : [];
}

export default { SZINT, forrasSzint, sugoKulcsok, ESZKOZ_SZINT };
