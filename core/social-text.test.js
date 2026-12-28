// ===================================================================
// TESZT — poszt-szöveg csatornánként (karakterkorlát, link, csonkítás)
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
// ===================================================================

import assert from 'assert/strict';
import { composePost, stripUrl, followCta, CHANNELS, BIO_LINE, AI_JELOLES } from './social-text.js';

const URL = 'https://aiworldhq.com/article/getting-started-with-deepseek-for-everyday-help';

// --- stripUrl: a link kiszedése a szövegtörzsből ---------------------
// A social agent a linket BELEÍRJA a szövegbe; mi külön sorba tesszük,
// különben kétszer szerepelne.
assert.equal(
  stripUrl('Worth a look. ' + URL + ' #AIHelp', URL),
  'Worth a look. #AIHelp',
  'a link helyén ne maradjon dupla szóköz');

assert.equal(stripUrl('Nincs benne link.', URL), 'Nincs benne link.');
assert.equal(stripUrl('', URL), '', 'üres szöveg nem borul fel');

// --- X: a link FIX 23 karakter, bármilyen hosszú is -------------------
// Ez nem becslés: az X minden linket t.co-ra rövidít, és 23-nak számol.
{
  const short = 'Rövid poszt.';
  const r = composePost({ text: short, url: URL, channel: 'x' });
  assert.ok(r.body.includes(short), 'a rövid szöveg érintetlen');
  assert.ok(r.body.endsWith(URL), 'a link a végén áll');
  assert.equal(r.weight, short.length + 2 + 23, 'a súly a 23-as linkkel számol');
  assert.ok(r.weight <= CHANNELS.x.limit);
}

// --- X: hosszú szöveg csonkítása -------------------------------------
{
  const long = 'szó '.repeat(120).trim();          // 479 karakter
  const r = composePost({ text: long, url: URL, channel: 'x' });
  assert.ok(r.weight <= CHANNELS.x.limit, 'belefér a 280-ba: ' + r.weight);
  assert.ok(r.body.includes('…'), 'a csonkítást jelezzük');
  assert.ok(r.body.endsWith(URL), 'a link csonkítás után is megvan');
  // SZÓHATÁRON vágunk — félbevágott szó olvashatatlan és bizalomromboló.
  // A pontos megfogalmazás: a "…" nélküli rész az eredeti szöveg PREFIXE, és
  // ott ér véget, ahol az eredetiben szóköz (vagy a szöveg vége) következik.
  // (A regexes \b itt nem használható: az ASCII-alapú, az "ó" nem szóhatár.)
  const textPart = r.body.split('\n\n')[0];
  const kept = textPart.slice(0, -1);
  assert.ok(long.startsWith(kept), 'a megtartott rész az eredeti eleje');
  assert.ok(long[kept.length] === undefined || long[kept.length] === ' ',
    'a vágás pontosan szóhatáron van, nem szó közepén');
}

// --- Threads: 500 karakter, a link VALÓDI hossza számít ---------------
{
  const r = composePost({ text: 'Rövid.', url: URL, channel: 'threads' });
  // A súly a teljes szöveg valós hossza (urlWeight: null) — a link egészében benne van, az MI-jelöléssel együtt.
  assert.equal(r.weight, r.body.length, 'a Threads a link teljes hosszát számolja');
  assert.ok(r.body.includes(URL) && r.body.startsWith('Rövid.'));
  assert.equal(CHANNELS.threads.limit, 500);
}

// --- Threads: az MI-jelölés a szövegben (EU AI Act, review I2, 2026-10-15) ---
{
  assert.equal(CHANNELS.threads.aiLabel, true, 'a Threads posztjai is kapják a jelölést');
  const r = composePost({ text: 'Rövid.', url: URL, channel: 'threads' });
  assert.ok(r.body.includes(AI_JELOLES), 'a Threads link-poszt hordozza az MI-jelölést');
  assert.ok(r.body.endsWith(AI_JELOLES));
  assert.ok(r.weight <= 500, 'belefér 500-ba: ' + r.weight);
  const h = composePost({ text: 'szó '.repeat(300), url: URL, channel: 'threads' });
  assert.ok(h.body.includes(AI_JELOLES) && h.body.includes(URL), 'hosszú szövegnél sem esik ki a link és a jelölés');
  assert.ok(h.weight <= 500, 'hosszúnál is belefér 500-ba: ' + h.weight);
}

// --- Threads: ami az X-en nem fér el, itt még elfér -------------------
{
  const mid = 'a'.repeat(300);
  const x = composePost({ text: mid, url: URL, channel: 'x' });
  const th = composePost({ text: mid, url: URL, channel: 'threads' });
  assert.ok(x.truncated, 'az X-en csonkul');
  assert.ok(!th.truncated, 'a Threadsen nem csonkul');
}

// --- a link SOHA nem eshet ki ----------------------------------------
// Ez a legfontosabb: link nélkül a poszt nem hoz látogatót, tehát értelmetlen.
{
  const absurd = 'x'.repeat(5000);
  const r = composePost({ text: absurd, url: URL, channel: 'x' });
  assert.ok(r.body.endsWith(URL), 'link mindig marad');
  assert.ok(r.weight <= CHANNELS.x.limit);
}

// --- ismeretlen csatorna: inkább semmi, mint rossz --------------------
assert.equal(composePost({ text: 'a', url: URL, channel: 'nincs-ilyen' }), null,
  'ismeretlen csatornára nem gyártunk posztot');
assert.equal(composePost({ text: '', url: URL, channel: 'x' }), null,
  'üres szövegből nincs poszt');
assert.equal(composePost({ text: 'a', url: '', channel: 'x' }), null,
  'link nélkül nincs poszt');

// --- követésre hívás: determinisztikus, de váltakozó -----------------
{
  // Ugyanaz a cikk MINDIG ugyanazt kapja — enélkül egy újraposztolás más
  // szöveget adna, és nem lehetne se kiszámítani, se tesztelni.
  assert.equal(followCta('valami-slug'), followCta('valami-slug'), 'ugyanarra a slugra ugyanaz');

  // De a hírfolyamban váltakozzon: három egyforma poszt egymás után gépies.
  const slugs = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'];
  const seen = new Set(slugs.map(followCta));
  assert.ok(seen.size >= 2, '12 cikkre legalább kétféle szöveg jut, nem mindig ugyanaz');

  // Nem lájkvadászat: a Meta a "lájkolj és oszd meg!" felszólítást bünteti.
  for (const s of slugs) {
    const c = followCta(s);
    assert.ok(c.length > 0 && c.length < 80, 'rövid marad: ' + c);
    assert.ok(!/\blike\b|\bshare\b|\btag\b|\bcomment\b/i.test(c),
      'nem kér lájkot/megosztást/címkézést: ' + c);
  }

  assert.equal(followCta(''), followCta(''), 'üres slug sem borul fel');
}

// --- TIKTOK (2026-10-07): a link NEM kattintható, ezért nem is tesszük ki ---
// Ugyanaz a helyzet, amit az Instagramnál 2026-08-11-én mértünk: a videó
// szövegében a link nem él, egy nyers URL csak helyet foglal és elrontottnak
// látszik. A kattintható link a profilban van (üzleti fiók) → "link in bio".
// És az MI-jelölés a SZÖVEGBEN is ott van (EU AI Act, 2026-09-27) — a TikTok
// saját „AI-generált" kapcsolója mellett (core/buffer-api.js).
{
  const text = 'Így írd meg az első promptodat.';
  const r = composePost({ text, url: URL, channel: 'tiktok' });

  assert.ok(r, 'a TikTok ismert csatorna');
  assert.ok(!r.body.includes(URL), 'a NYERS cikk-URL nem kerül a caption-be');
  assert.ok(!/https?:\/\//.test(r.body), 'semmilyen http(s) link nincs a szövegben');
  assert.ok(r.body.includes(BIO_LINE), 'a záró (domain-)sor viszont ott van');
  // 2026-10-07: SZEMÉLYES fiók — 1000 követő alatt a profilban NINCS link
  // (cég nélkül nem adható meg). A „link in bio" így hamis ígéret lenne;
  // helyette a begépelhető domain. 1000 követő felett visszaállítható.
  assert.ok(!/link in bio/i.test(r.body), 'nem létező bio-linkre hivatkozik');
  assert.ok(r.body.includes('aiworldhq.com'), 'a domain nincs kiírva');
  assert.ok(r.body.includes(AI_JELOLES), 'az MI-jelölés a szövegben is ott van');
  assert.ok(r.body.startsWith(text), 'a mondanivaló marad elöl');
  assert.equal(r.label, 'TikTok');
  assert.equal(r.field, 'posted_tiktok');
  assert.equal(CHANNELS.tiktok.videoOnly, true, 'a TikTok videós sora marad (a fotó-poszt külön photoField-ből megy)');

  // A caption-korlát 2200 — bőven elég, de a csonkítás itt is működjön.
  assert.equal(CHANNELS.tiktok.limit, 2200);
  const hosszu = 'szó '.repeat(900);                     // ~3600 kar
  const h = composePost({ text: hosszu, url: URL, channel: 'tiktok' });
  assert.ok(h.body.length <= 2200, 'a 2200-as korlátot nem lépi túl: ' + h.body.length);
  assert.ok(h.truncated, 'jelzi, hogy csonkított');
  assert.ok(h.body.includes(BIO_LINE), 'csonkításnál SEM eshet ki a bio-sor');
  assert.ok(h.body.endsWith(AI_JELOLES), 'csonkításnál SEM eshet ki az MI-jelölés');
}

// --- INSTAGRAM KIVEZETVE (2026-10-07, user: „az istát töröljük") -----
// A fiók 10-05-én törölve; a csatorna NEM ismert többé — egy véletlen
// visszabekötés a Bufferben sem küldhet rá semmit.
{
  assert.equal(CHANNELS.instagram, undefined, 'az Instagram visszakerült a csatornák közé');
  assert.equal(composePost({ text: 'x', url: URL, channel: 'instagram' }), null);
}

// --- A LINK SOHA nem eshet ki egyik csatornán sem ---------------------
// A poszt egyetlen célja, hogy olvasót hozzon (a TikTokon a bio-n át).
{
  const hosszu = 'szó '.repeat(400);
  for (const ch of Object.keys(CHANNELS)) {
    const r = composePost({ text: hosszu, url: URL, channel: ch });
    assert.ok(r, ch + ': születik poszt');
    const vanUt = r.body.includes(URL) || r.body.includes(BIO_LINE);
    assert.ok(vanUt, ch + ': marad út az olvasónak a cikkhez');
    // ⚠️ A KORLÁTOT a `weight` méri, NEM a body.length: az X minden linket
    // 23 karakternek számol, hiába 78 a miénk. Az első változatom a nyers
    // hosszt nézte, és emiatt HAMISAN bukott el az X-en.
    assert.ok(r.weight <= CHANNELS[ch].limit, ch + ': a csatorna szerint belefér (' + r.weight + ')');
  }
}

// --- A POSZTÍRÓ SZABÁLYA (2026-10-27, user: „mehet! az estiek ezzel menjenek ki!”, „TikTokra, mindenre!”) ----
// Piackutatás: a Facebook a „See more” előtt ~125 karaktert mutat; a 209–219 karakteres szövegeinkben a lényeg és a
// link rejtve volt. Ugyanez a szöveg megy a TikTok-fotóposztra és a Threadsre is (buffer-poster composePost).
{
  const { readFileSync } = await import('fs');
  const src = readFileSync(new globalThis.URL('../agents/social/agent.js', import.meta.url), 'utf-8');   // a fájl saját URL-konstansa eltakarja a beépítettet
  assert.match(src, /At most 150 characters before \{LINK\}/, 'a posztíró rövid szöveget kér');
  assert.match(src, /FIRST sentence must be under 125 characters/, 'a lényeg az első 125 karakterben');
  assert.match(src, /No hashtags/, 'hashtag nem tolja el a mondanivalót');
  assert.doesNotMatch(src, /1-2 friendly sentences/, 'a régi, hosszú szöveget kérő szabály maradt');
}

// --- A POSZTSZÖVEG-GYÁRTÓ FUTÁSONKÉNTI KORLÁTJA (2026-11-11, élesben) ------------------------------------
// A CI `--limit 6`-tal hívta, közben egy futásban 8 cikk jelent meg (6 hír a termékhír-extrával + 2 útmutató)
// → a 2 útmutató szövege csak a KÖVETKEZŐ futásban készült el, így a reggeli Reel szöveg nélkül maradt, és
// nem ment ki TikTokra („a mai Reel cikkéhez nincs poszt-szöveg”). Egy futás legrosszabb esete: 4 hír + 2
// termékhír-extra + 2 útmutató + 1 trend + 1 lefedettségi extra + heti összefoglaló = 11 → a korlát legalább 12.
{
  const { readFileSync } = await import('fs');
  const yml = readFileSync(new globalThis.URL('../.github/workflows/auto.yml', import.meta.url), 'utf-8');
  const m = yml.match(/node agents\/social\/agent\.js --limit (\d+)/);
  assert.ok(m, 'a CI nem hívja a posztszöveg-gyártót');
  assert.ok(Number(m[1]) >= 12, `🔴 a posztszöveg-gyártó futásonként csak ${m[1]} cikket visz — egy futás akár 11-et publikál`);
}

// --- THREADS-VIDEÓ LEÁLLÍTVA (2026-12-02, user: „video megszüntetése”) ---------------------------------------
// A Meta 11-05 óta MINDEN videót elutasít ennél a fióknál (a threads.com saját feltöltője is HTTP 500, a kép 200).
// A kapcsoló KI → a Buffer-poszter nem küld Threads-videót; a link-posztok változatlanul mennek. A TikTok videója marad.
{
  const st = await import('./social-text.js');
  assert.equal(st.THREADS_VIDEO_BE, false, 'a Threads-videó kapcsolója KI (user 12-02)');
  assert.equal(st.videoMezo('threads'), null, 'kikapcsolva a Threadsre nem megy videó');
  assert.equal(st.videoMezo('threads', { be: true }), 'posted_threads_video', 'visszakapcsolva a régi jelölővel megy');
  assert.equal(st.videoMezo('tiktok'), null, 'a TikTok videója a videoOnly-soron megy, nem ezen');
  assert.equal(st.videoMezo('x'), null);
  const { readFileSync } = await import('fs');
  const poster = readFileSync(new globalThis.URL('../agents/social/buffer-poster.js', import.meta.url), 'utf-8');
  assert.ok(/videoMezo\(ch\.key\)/.test(poster) && !/cfg\.videoField/.test(poster),
    '🔴 a Buffer-poszter a kapcsolót megkerülve, közvetlenül a cfg.videoField-et olvassa');
}

// 🔗 12-28: a link szóközzel, pontosan egyszer (valódi kiment posztokból)
{
  const { linkBe } = await import('./social-text.js');
  const U = 'https://aiworldhq.com/article/x';
  assert.equal(linkBe('actual plans — for budgets, workouts, travel, and more.{LINK}', U), 'actual plans — for budgets, workouts, travel, and more. ' + U);
  assert.equal(linkBe("Here's how to get started.", U), "Here's how to get started. " + U, 'link nélkül menne ki');
  assert.equal(linkBe('Try it. {LINK} #YouTube #Shorts', U), 'Try it. ' + U + ' #YouTube #Shorts');
  assert.equal(linkBe('Try it.\n\n{LINK}#AI', U), 'Try it.\n\n' + U + ' #AI');
  assert.equal(linkBe('Guide: {LINK}.', U), 'Guide: ' + U);
  const { readFileSync, readdirSync } = await import('fs');
  const { fileURLToPath } = await import('url');
  const d = fileURLToPath(new globalThis.URL('../content/social/', import.meta.url));
  const rossz = readdirSync(d).filter(f => f.endsWith('.json')).filter(f => { const t = JSON.parse(readFileSync(d + f, 'utf-8')).facebook || ''; return t && (/[^\s(]https?:/.test(t) || !/https?:/.test(t)); });   // üres = pótolt csomag (_potolva)
  assert.deepEqual(rossz, [], '🔴 tapadó vagy hiányzó link a poszt-csomagban');
  assert.ok(readFileSync(fileURLToPath(new globalThis.URL('../agents/social/agent.js', import.meta.url)), 'utf-8').includes('linkBe(p.facebook, url)'));
}

console.log('✅ social-text: minden teszt átment');
