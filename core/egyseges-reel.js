// ===================================================================
// 🎬 EGYSÉGES REEL — MINDEN videónk EGY arculattal, mozgóképként (2026-12-27)
// ===================================================================
// MIÉRT: a user kérése: „de kértem hogy motion dizájn legyen mindegyik, de több dizájnnal készül minden!”.
// 12-27-ig 5 út ment ki: útmutató (papír-motion), csalás (sötét motion), csomag-, Promptépítő- és Videóvágó-reklám
// (régi, ÁLLÓ táblák), hiba esetén szintén a régi. Mérve: a néző ~2 mp-nél elmegy, mert az első ~6 mp-ben áll a kép.
//
// EGY ELRENDEZÉS, minden videófajtára:
//   fejléc (márka + „AI” jel, EU AI Act) → nagy címsor → ABLAK. Az ablak tartalma:
//     • csevego — a cikk VALÓDI bemásolható kérése gépelődik be az első kockától, majd a válasz váza kitöltődik
//     • lista   — ha nincs rövid kérés: a cikk első 3 lépése, soronként kigyulladva
//     • kep     — reklám és csalás: a saját képernyőképek / az üzenet-kártya, úszó mozgással, becsúszó váltással
//   zárás: a cím egy sötét gombon.
// ⚠️ A válasz CSAK VÁZ (csíkok): kitalált MI-választ nem mutatunk valódiként.
//
// Tiszta rajz-logika (SVG-szöveg); a hang, a kockák és az ffmpeg a core/motion-reel.js renderMotionReel-jében.
// ===================================================================
import { BETU_CSALAD } from './video-font.js';
import { horogCimbol, horogSzeles, nagybetusHorog, W, H, SAV_FELSO } from './short-video.js';
import { promptokCikkbol, FOLYTATAS } from './prompt-library.js';
import { fm } from './frontmatter.js';
import { VILAG_BE } from './reel-forgatas.js';

export const SZ = { papir: '#f2ede4', ablak: '#fffdf8', tinta: '#1c1a16', zsalya: '#5f8a76', vilagos: '#dfeae4', sarga: '#f5d547', vaz: '#e4ddd0', piros: '#b8442c', halk: '#6b655b' };
export const X = 90, SZ_W = 820;                                   // jobbra a Facebook gombsávja szabad
export const CIM_TETO = 412, CIM_ALJA = 742;                       // a címsor sávja
export const ABLAK = { x: X, y: 770, w: SZ_W, h: 730, fej: 64, r: 34 };   // a fontos rész 1290 fölött (alatta leírás-sáv)
/** Az ablak mérete a jelenet szerint: a lista és az üzenet-kártya alacsonyabb (ne maradjon üres alja). */
export const ablakMeret = j => ({ ...ABLAK, h: j?.fajta === 'lista' ? 552 : j?.egesz ? 600 : ABLAK.h });
export const KERES_MAX = 230;                                      // ennél hosszabb kérés nem olvasható el a videóban
export const HOROG_MAX_SZO = 11;

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const szavak = s => String(s || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
const korlat = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ki3 = x => 1 - Math.pow(1 - korlat(x), 3);
const pont = s => /[.!?]$/.test(s) ? s : s + '.';

// A csevegés betűje: Liberation Sans / Arial félkövér (a CI-ben a Schibsted csak 900-as vastagságban van fent).
// A kettő szélessége azonos — a táblázat a szabványos Arial Bold (1/1000 em), 32…126.
export const TORZS_BETU = "'Liberation Sans', Arial, sans-serif";
const AB = ('278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,'
  + '975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,'
  + '333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584').split(',').map(Number);
export const torzsSzeles = (s, m) => [...String(s)].reduce((a, c) => a + (AB[c.codePointAt(0) - 32] ?? (/[‘’]/.test(c) ? 278 : /[“”]/.test(c) ? 500 : 1000)), 0) / 1000 * m;

// ── SZKRIPT ─────────────────────────────────────────────────────────

/** A videóban mutatható kérés: önálló, elég rövid; a túl hosszúnak az első egész mondatai. Nincs → ''. */
export function reelKeres(md) {
  const mind = promptokCikkbol(md).map(p => p.replace(/\s+/g, ' ').trim()).filter(p => !FOLYTATAS.test(p));
  const jo = mind.find(p => p.length >= 45 && p.length <= KERES_MAX);
  if (jo) return jo;
  for (const p of mind) {
    let ossz = '';
    // mondathatár; az „a.m.”, „U.S.” belső pontja nem az (12-27: a „9 a.m.” miatt értelmetlen szöveg maradt — a teszt fogta meg)
    for (const m of p.split(/(?<=[.!?])(?<!\b\p{L}\.)\s+/u)) { if ((ossz + ' ' + m).length > KERES_MAX - 2) break; ossz = (ossz + ' ' + m).trim(); }
    if (ossz.length >= 45) return ossz + ' …';
  }
  return '';
}

/** Az első képkocka mondata: a cikk FB-kérdése, ha rövid; különben a cím (értelmes határon rövidítve). */
export function reelHorog(md, kerdes = '') {
  const k = String(kerdes || '').trim();
  if (k && szavak(k).length <= HOROG_MAX_SZO) return k;
  let c = nagybetusHorog(horogCimbol(fm(md, 'title') || '').replace(/[.:]\s*$/, '').trim());
  if (szavak(c).length > 8) {
    const e = c.split(/\s(?:and|without|before|using)\s|\s*[:(—–]\s*/i)[0].replace(/[\s,;]+$/, '');
    // „Ask Questions Across a Long PDF” önálló; vesszős felsorolást és 3 szónál rövidebb csonkot nem hagyunk
    if (szavak(e).length >= 3 && !e.includes(',')) c = e;
  }
  return c;
}

/**
 * Útmutató → szegmensek. `lepesRovid` a core/motion-reel.js-ből jön (körkörös import nélkül).
 * @returns {{szegmensek: object[]|null, jelenet: object|null, reason: string}}
 */
export function utmutatoJelenet(md, { kerdes = '', lepesRovid = s => s, forma = '' } = {}) {
  if (typeof md !== 'string' || !md.trim()) return { szegmensek: null, jelenet: null, reason: 'nincs szöveg' };
  const horog = reelHorog(md, kerdes);
  if (!horog) return { szegmensek: null, jelenet: null, reason: 'nincs cím' };
  const keres = forma === 'lista' ? '' : reelKeres(md);   // 12-28: a kinézet dönti el, a kérést vagy a lépéseket mutatja
  if (keres) {
    const sajat = /\[[^\]]+\]/.test(keres);
    return { reason: '', jelenet: { fajta: 'csevego', keres }, szegmensek: [
      { tipus: 'horog', cimke: 'TRY THIS', kep: horog, mond: pont(horog) },
      { tipus: 'lepes', cimke: 'WHAT TO TYPE', kep: 'Ask your AI this', mond: 'Ask your AI this.' },
      ...(sajat ? [{ tipus: 'lepes', cimke: 'MAKE IT YOURS', kep: 'Swap the yellow parts', mond: 'Swap the yellow parts for your own.', sarga: true }] : []),
      { tipus: 'vege', cimke: 'COPY IT FREE', kep: 'Copy this prompt', url: 'aiworldhq.com/prompts', mond: 'Copy it free, at aiworldhq dot com.' }
    ] };
  }
  const lepesek = [...md.matchAll(/^##\s*Step\s*\d+\s*[—–:-]\s*(.+)$/gim)].map(m => lepesRovid(m[1].trim())).slice(0, 3);
  if (lepesek.length < 3) return { szegmensek: null, jelenet: null, reason: `csak ${lepesek.length} lépés` };
  return { reason: '', jelenet: { fajta: 'lista', sorok: lepesek }, szegmensek: [
    { tipus: 'horog', cimke: '3 QUICK STEPS', kep: horog, mond: pont(horog) },
    ...lepesek.map((l, i) => ({ tipus: 'lepes', szam: i + 1, cimke: `STEP ${i + 1} OF 3`, kep: l, mond: pont(l) })),
    { tipus: 'vege', cimke: 'FREE GUIDE', kep: 'See every step', url: 'aiworldhq.com/guides', mond: 'See every step at aiworldhq dot com.' }
  ] };
}

/** Kártyák ({nagy,kicsi,mond}) → ugyanaz az elrendezés képpel. Reklámok ÉS a tartalék is ezt használja. */
export function kartyaJelenet(cards, { kepUtak = null, kepUt = '' } = {}) {
  const n = cards.length;
  const szegmensek = cards.map((c, i) => {
    const nagy = String(c.nagy || c.kerdes || '').replace(/\s*\n\s*/g, ' ').trim();
    const url = i === n - 1 ? (nagy.replace(/\s+/g, '').match(/aiworldhq\.com[\w/-]*/i) || [])[0] : '';
    return { tipus: i === 0 ? 'horog' : i === n - 1 ? 'vege' : 'lepes', cimke: url ? 'FREE' : (c.cimke || ''), mond: c.mond || pont(nagy),
      kep: url ? 'Try it free' : nagy, kicsi: url ? '' : (c.kicsi || ''), ...(url ? { url: url.toLowerCase() } : {}) };
  });
  return { szegmensek, jelenet: { fajta: 'kep', kepek: cards.map((_, i) => (kepUtak && kepUtak[i]) || kepUt || '') } };
}

/** Csomag-reklám (core/packs-reel.js promoKartyak) → lista: a 3 téma soronként gyullad ki, nincs köze-nincs borítófotó. */
export function csomagJelenet(cards) {
  const t = c => String(c.nagy || '').replace(/\s*\n\s*/g, ' ').trim();
  const temak = cards.slice(1, 4);
  return { jelenet: { fajta: 'lista', sorok: temak.map(t) }, szegmensek: [
    { tipus: 'horog', cimke: 'FREE', kep: t(cards[0]), kicsi: cards[0].kicsi || '', mond: cards[0].mond },
    ...temak.map((c, i) => ({ tipus: 'lepes', szam: i + 1, cimke: 'FOR EXAMPLE', kep: t(c), kicsi: c.kicsi || '', mond: c.mond })),
    { tipus: 'vege', cimke: 'FREE TO DOWNLOAD', kep: 'Free PDF packs', url: 'aiworldhq.com/packs', mond: 'Now in free PDF packs, at aiworldhq dot com.' }
  ] };
}

/**
 * 🚪 AZ EGYETLEN KAPU, amin éles Reel készül (core/reel-post.js). Visszaadja a szegmenseket és a jelenetet.
 * Sorrend: csomag-reklám → képes reklám → útmutató (csevegő vagy lista) → a kártyák a borítóval (tartalék).
 */
export function reelJelenet({ cards, md = '', slug = '', kepUtak = null, kepUt = '', kerdes = '', lepesRovid } = {}) {
  if (slug === 'packs' && cards?.length >= 5) return csomagJelenet(cards);
  if (!kepUtak && md) { const u = utmutatoJelenet(md, { kerdes, lepesRovid }); if (u.szegmensek) return u; }
  return kartyaJelenet(cards, { kepUtak, kepUt });
}

/** 🎨 12-28: melyik kinézetekkel készülhet ez a videó? (core/reel-vilagok.js; a csevegéshez kérés, a teljes képhez kép kell) */
export function alkalmasVilagok({ md = '', kepUtak = null, kepUt = '', lepesRovid } = {}) {
  const utmutato = md && !kepUtak, lista = utmutato ? !!utmutatoJelenet(md, { lepesRovid, forma: 'lista' }).szegmensek : true;
  const kep = kepUtak ? kepUtak.length > 0 && kepUtak.every(Boolean) : !!kepUt;
  return [...(lista ? ['orias', 'cetli', 'figura', 'nyugta'] : []), ...(utmutato && reelKeres(md) ? ['chat'] : []), ...(kep && lista ? ['foto'] : [])];
}
/** 🎨 A kiosztott kinézet jelenete ugyanabból a tartalomból. */
export function vilagJelenet({ vilag, paletta = 0 }, { cards, md = '', slug = '', kepUtak = null, kepUt = '', kerdes = '', lepesRovid } = {}) {
  let j;
  if (slug === 'packs' && cards?.length >= 5) j = csomagJelenet(cards);
  else if (!kepUtak && md) j = utmutatoJelenet(md, { kerdes, lepesRovid, forma: vilag === 'chat' ? '' : 'lista' });
  if (!j?.szegmensek) j = kartyaJelenet(cards, { kepUtak, kepUt });
  return { szegmensek: j.szegmensek, jelenet: { ...j.jelenet, vilag, paletta, ...(vilag === 'foto' ? { kepek: kepUtak || [kepUt] } : {}) } };
}

/** 🛡️ Csalás-szkript (core/csalas-reel.js) → ugyanez az elrendezés, piros címkével, az üzenet-kártyával az ablakban. */
export function csalasJelenet(szegmensek, kartyaUt) {
  return { szegmensek: szegmensek.map(s => {
    const url = (String(s.kep).match(/aiworldhq\.com\/\S+/i) || [])[0];
    return url ? { ...s, kep: 'See the full warning', url } : s;
  }), jelenet: { fajta: 'kep', egesz: true, ...(VILAG_BE ? { vilag: 'riaszto' } : {}), szin: SZ.piros, kepek: szegmensek.map(() => kartyaUt) } };
}

// ── CÍMSOR ──────────────────────────────────────────────────────────
function tordel(ws, m) {
  const sorok = [[]]; let sz = 0; const ur = horogSzeles(' ', m) * 1.15;
  ws.forEach((w, i) => { const ww = horogSzeles(w, m), s = sorok.at(-1);
    if (s.length && sz + ur + ww > SZ_W) { sorok.push([i]); sz = ww; } else { sz += (s.length ? ur : 0) + ww; s.push(i); } });
  return sorok;
}
/** A legnagyobb betű, amivel a címsor a sávjába fér. */
export function cimIllesztes(ws, mag) {
  for (let m = 118; m >= 48; m -= 4) {
    const sorok = tordel(ws, m);
    if (sorok.length * m * 1.06 <= mag && !ws.some(w => horogSzeles(w, m) > SZ_W)) return { m, sorok };
  }
  return { m: 48, sorok: tordel(ws, 48), kilog: true };
}
function cimsor(seg, t, lt, szin) {
  const r = [];
  const alul = seg.url ? 130 : seg.kicsi ? 70 : 0;
  const { m, sorok } = cimIllesztes(szavak(seg.kep), CIM_ALJA - CIM_TETO - 40 - alul);
  const horog = seg.tipus === 'horog';
  const be = horog ? 1 : ki3(lt / 0.22);
  if (seg.cimke) r.push(`<text x="${X}" y="${CIM_TETO}" font-size="36" letter-spacing="4" font-family="${BETU_CSALAD}" font-weight="900" fill="${szin}">${esc(seg.cimke)}</text>`);
  const ur = horogSzeles(' ', m) * 1.15;
  let y = CIM_TETO + 34 + m * 0.82;
  for (const s of sorok) {
    let x = X + (1 - be) * 90;
    for (const i of s) {
      const w = seg.szavak[i].w, sz = horogSzeles(w, m), kov = seg.szavak[i + 1];
      const aktiv = t >= seg.szavak[i].t - 0.04 && (!kov || t < kov.t - 0.04) && t < seg.veg - 0.1;
      // sárga szövegkiemelő a kimondott szón — balról jobbra húzva
      if (aktiv || (horog && i === 0 && t < 0.04)) {
        const f = horog && i === 0 && t < 0.04 ? 1 : ki3((t - seg.szavak[i].t + 0.04) / 0.12);
        r.push(`<rect x="${(x - 8).toFixed(1)}" y="${(y - m * 0.8).toFixed(1)}" width="${((sz + 16) * f).toFixed(1)}" height="${(m * 1.02).toFixed(1)}" rx="10" fill="${SZ.sarga}" opacity="${be.toFixed(2)}"/>`);
      }
      r.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${m}" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.tinta}" opacity="${be.toFixed(2)}">${esc(w)}</text>`);
      x += sz + ur;
    }
    y += m * 1.06;
  }
  const vege = y - m * 1.06 + m * 0.24;
  if (seg.kicsi) r.push(`<text x="${X}" y="${(vege + 50).toFixed(1)}" font-size="${torzsSzeles(seg.kicsi, 40) > SZ_W ? 34 : 40}" font-family="${TORZS_BETU}" font-weight="700" fill="${SZ.halk}" opacity="${be.toFixed(2)}">${esc(seg.kicsi)}</text>`);
  if (seg.url) {
    let um = 60; while (um > 30 && horogSzeles(seg.url, um) > SZ_W - 70) um -= 2;
    const f = 0.9 + 0.1 * ki3(lt / 0.25), uy = vege + 26, uw = horogSzeles(seg.url, um) + 70;
    r.push(`<g transform="translate(${X} ${uy.toFixed(1)}) scale(${f.toFixed(3)})"><rect width="${uw.toFixed(1)}" height="100" rx="24" fill="${SZ.tinta}"/>`
      + `<text x="35" y="${(50 + um * 0.35).toFixed(1)}" font-size="${um}" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.papir}">${esc(seg.url)}</text></g>`);
  }
  return r.join('\n');
}

// ── ABLAK-TARTALOM ──────────────────────────────────────────────────
/** A kérés szavai sorokra törve; a [szögletes] részek jelölve (a zárójelen belüli szóköz is). */
export function keresSorok(keres, maxSz = 610, maxMag = 330) {
  let benn = false;
  const ws = szavak(keres).map(w => { if (w.includes('[')) benn = true; const h = benn; if (w.includes(']')) benn = false; return { w, h }; });
  for (let m = 46; m >= 30; m -= 2) {
    const sorok = [[]]; let sz = 0; const ur = torzsSzeles(' ', m);
    for (const x of ws) { const ww = torzsSzeles(x.w, m); if (sorok.at(-1).length && sz + ur + ww > maxSz) { sorok.push([]); sz = 0; } sz += (sorok.at(-1).length ? ur : 0) + ww; sorok.at(-1).push({ ...x, sz: ww }); }
    if (sorok.length * m * 1.3 <= maxMag || m === 30) return { m, sorok, mag: sorok.length * m * 1.3 };
  }
}
function csevego(j, iv, t, seg) {
  const { x, y, w, h, fej } = ABLAK, r = [];
  const { m, sorok, mag } = keresSorok(j.keres);
  const kesz = Math.min(iv.szegmensek[0].veg + 0.4, 3.2);           // gyorsan begépelve: az ablak alja ne álljon üresen
  const osszK = j.keres.length;
  let maradek = Math.round(osszK * korlat(0.25 + 0.75 * (t / kesz)));
  const bx = x + 34, by = y + fej + 28, bw = w - 68 - 76;
  r.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${mag + 46}" rx="30" fill="${SZ.vilagos}"/>`);
  r.push(`<circle cx="${x + w - 64}" cy="${by + mag + 14}" r="32" fill="${SZ.zsalya}"/><text x="${x + w - 64}" y="${by + mag + 23}" text-anchor="middle" font-size="25" font-family="${TORZS_BETU}" font-weight="700" fill="#fff">You</text>`);
  const kiemel = t >= kesz - 0.5;
  sorok.forEach((s, i) => {
    let cx = bx + 30; const alap = by + 23 + m * 1.0 + i * m * 1.3;
    s.forEach((sz, k) => {
      if (maradek > 0) {
        const lat = sz.w.slice(0, maradek);
        if (sz.h) {
          const kov = s[k + 1]?.h && !sz.w.includes(']') ? torzsSzeles(' ', m) : 0;
          const puls = seg.sarga ? 1 : kiemel ? 0.75 : 0.55;
          r.push(`<rect x="${(cx - 4).toFixed(1)}" y="${(alap - m * 0.92).toFixed(1)}" width="${(torzsSzeles(lat, m) + 8 + kov).toFixed(1)}" height="${(m * 1.2).toFixed(1)}" rx="8" fill="${SZ.sarga}" opacity="${puls}"/>`);
        }
        r.push(`<text x="${cx.toFixed(1)}" y="${alap.toFixed(1)}" font-size="${m}" font-family="${TORZS_BETU}" font-weight="700" fill="${SZ.tinta}">${esc(lat)}</text>`);
        maradek -= sz.w.length + 1;
        if (maradek <= 0 && t < kesz) r.push(`<rect x="${(cx + torzsSzeles(lat, m) + 5).toFixed(1)}" y="${(alap - m * 0.85).toFixed(1)}" width="5" height="${m}" fill="${SZ.zsalya}"/>`);
      }
      cx += sz.sz + torzsSzeles(' ', m);
    });
  });
  // a válasz VÁZA: három pötty, aztán soronként kitöltődő csíkok
  const vy = by + mag + 46 + 34, vt = t - kesz - 0.15;
  if (vt > 0) {
    r.push(`<circle cx="${bx + 32}" cy="${vy + 32}" r="32" fill="${SZ.tinta}"/><text x="${bx + 32}" y="${vy + 42}" text-anchor="middle" font-size="27" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.papir}">AI</text>`);
    if (vt < 0.55) for (let i = 0; i < 3; i++) r.push(`<circle cx="${bx + 100 + i * 34}" cy="${(vy + 32 - 9 * Math.max(0, Math.sin(vt * 14 - i))).toFixed(1)}" r="10" fill="${SZ.halk}"/>`);
    else {
      const db = Math.floor((y + h - 24 - vy) / 62);
      [0.92, 0.78, 0.86, 0.6, 0.9, 0.7, 0.82].slice(0, db).forEach((f, i) => {
        const p = ki3((vt - 0.55 - i * 0.22) / 0.45); if (p <= 0) return;
        const sy = vy + 12 + i * 62;
        r.push(`<circle cx="${bx + 104}" cy="${sy + 18}" r="${(15 * p).toFixed(1)}" fill="${SZ.zsalya}"/><path d="M${bx + 97} ${sy + 18}l5 6 10 -11" stroke="#fff" stroke-width="4" fill="none" opacity="${p.toFixed(2)}"/>`);
        r.push(`<rect x="${bx + 136}" y="${sy + 5}" width="${((w - 68 - 150) * f * p).toFixed(1)}" height="26" rx="13" fill="${SZ.vaz}"/>`);
      });
    }
  }
  if (seg.tipus === 'vege') r.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${mag + 46}" rx="30" fill="none" stroke="${SZ.zsalya}" stroke-width="7"/>`);
  return r.join('\n');
}
function lista(j, iv, t, seg) {
  const { x, y, w, fej } = ABLAK, r = [];
  j.sorok.forEach((sor, i) => {
    const sy = y + fej + 24 + i * 152;
    // az első kockán már mindhárom sor látszik (ez a borítókép is); a horog alatt a sárga jelölő végigfut rajtuk
    const p = 1, aktiv = seg.szam === i + 1 || (seg.tipus === 'horog' && Math.floor(t / 0.4) % 3 === i), kesz = seg.tipus === 'vege' || (seg.szam || 0) > i + 1;
    const ex = x + 26 + (1 - p) * 120;
    let m = 44; const maxSz = w - 52 - 150; let ss;
    for (; m >= 28; m -= 2) { ss = ['']; for (const sz of szavak(sor)) { const uj = (ss.at(-1) + ' ' + sz).trim(); if (torzsSzeles(uj, m) > maxSz) ss.push(sz); else ss[ss.length - 1] = uj; } if (ss.length <= 2) break; }
    r.push(`<g opacity="${p.toFixed(2)}"><rect x="${ex.toFixed(1)}" y="${sy}" width="${w - 52}" height="136" rx="26" fill="${aktiv ? SZ.sarga : SZ.vilagos}"/>`
      + `<circle cx="${(ex + 66).toFixed(1)}" cy="${sy + 68}" r="38" fill="${kesz ? SZ.zsalya : SZ.tinta}"/>`
      + (kesz ? `<path d="M${(ex + 48).toFixed(1)} ${sy + 69}l12 14 24 -27" stroke="#fff" stroke-width="8" fill="none"/>` : `<text x="${(ex + 66).toFixed(1)}" y="${sy + 84}" text-anchor="middle" font-size="44" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.papir}">${i + 1}</text>`));
    ss.forEach((l, k) => r.push(`<text x="${(ex + 126).toFixed(1)}" y="${(sy + 68 + m * 0.36 + (k - (ss.length - 1) / 2) * m * 1.18).toFixed(1)}" font-size="${m}" font-family="${TORZS_BETU}" font-weight="700" fill="${SZ.tinta}">${esc(l)}</text>`));
    r.push('</g>');
  });
  return r.join('\n');
}

// ── TELJES KOCKA ────────────────────────────────────────────────────
/** Melyik kép van az ablakban, és mennyire csúszott be. */
export function kepAllas(iv, t) {
  let i = iv.szegmensek.findIndex(s => t < s.veg); if (t >= iv.hangVege) return { i: 0, be: 1, halad: 0, hurok: true };
  if (i < 0) i = iv.szegmensek.length - 1;
  const s = iv.szegmensek[i];
  return { i, be: i ? ki3((t - s.kezd) / 0.3) : 1, halad: korlat((t - s.kezd) / (s.veg - s.kezd)), hurok: false };
}

/** Az alap (papír + ablak); a képek ez FÖLÉ, a felső réteg a képek fölé kerül. */
export function alapSvg(jelenet = {}) {
  const a = ablakMeret(jelenet), szin = jelenet.szin || SZ.zsalya;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" fill="${SZ.papir}"/>`
    + `<rect x="${a.x + 14}" y="${a.y + 14}" width="${a.w}" height="${a.h}" rx="${a.r}" fill="${szin}"/><rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" rx="${a.r}" fill="${SZ.ablak}"/></svg>`;
}
export function felsoSvg(iv, jelenet, t) {
  const hurok = t >= iv.hangVege, tt = hurok ? 0 : t, r = [], a = ablakMeret(jelenet), szin = jelenet.szin || SZ.zsalya;
  const seg = iv.szegmensek.find(s => tt < s.veg) || iv.szegmensek.at(-1);
  const fejY = SAV_FELSO + 56;
  r.push(`<text x="${X}" y="${fejY}" font-size="40" letter-spacing="1" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.tinta}">AI WORLD HQ<tspan fill="${SZ.zsalya}">.</tspan></text>`);
  r.push(`<rect x="${X + SZ_W - 96}" y="${fejY - 40}" width="96" height="54" rx="10" fill="${SZ.tinta}"/><text x="${X + SZ_W - 48}" y="${fejY - 1}" text-anchor="middle" font-size="36" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.papir}">AI</text>`);
  r.push(`<rect x="${X}" y="${fejY + 34}" width="${SZ_W}" height="8" rx="4" fill="${SZ.tinta}" fill-opacity="0.14"/><rect x="${X}" y="${fejY + 34}" width="${(SZ_W * korlat(tt / iv.hangVege)).toFixed(1)}" height="8" rx="4" fill="${szin}"/>`);
  r.push(cimsor(seg, tt, tt - seg.kezd, szin));
  if (jelenet.fajta === 'csevego') r.push(csevego(jelenet, iv, tt, seg));
  if (jelenet.fajta === 'lista') r.push(lista(jelenet, iv, tt, seg));
  // ablak-fejléc + keret (a kép fölött is ez zárja le)
  r.push(`<path d="M${a.x} ${a.y + a.fej}v-${a.fej - a.r}a${a.r} ${a.r} 0 0 1 ${a.r} -${a.r}h${a.w - 2 * a.r}a${a.r} ${a.r} 0 0 1 ${a.r} ${a.r}v${a.fej - a.r}z" fill="${SZ.tinta}"/>`);
  [0, 1, 2].forEach(i => r.push(`<circle cx="${a.x + 40 + i * 32}" cy="${a.y + a.fej / 2}" r="9" fill="${[SZ.sarga, SZ.vilagos, szin][i]}"/>`));
  r.push(`<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" rx="${a.r}" fill="none" stroke="${SZ.tinta}" stroke-width="5"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${r.join('\n')}</svg>`;
}

/** Kocka-készítő: (t) → nyers RGB. A képeket egyszer tölti be. */
export async function egysegesRajzolo(sharp, iv, jelenet) {
  const a = ablakMeret(jelenet), bw = a.w - 6, bh = a.h - a.fej - 4;
  const alap = await sharp(Buffer.from(alapSvg(jelenet))).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const maszk = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${bw}" height="${bh}"><path d="M0 0H${bw}V${bh - a.r}a${a.r} ${a.r} 0 0 1 -${a.r} ${a.r}H${a.r}a${a.r} ${a.r} 0 0 1 -${a.r} -${a.r}z" fill="#fff"/></svg>`);
  const tar = new Map();
  if (jelenet.fajta === 'kep') for (const ut of new Set(jelenet.kepek.filter(Boolean))) {
    const md = await sharp(ut).metadata();
    let kep;
    if (jelenet.egesz) kep = sharp(ut).resize(bw - 40, bh - 24, { fit: 'inside' });                       // az üzenet-kártya mindig egészben, a leírás-sáv fölött
    else if (md.height > md.width) {                                                                    // telefonos képernyőkép: a tartalom tetejétől, az üres papírsáv nélkül
      const v = await sharp(ut).trim({ threshold: 12 }).toBuffer({ resolveWithObject: true });
      kep = sharp(v.data).resize({ width: bw - 36 });
    } else kep = sharp(ut).resize(Math.round(bw * 1.12), Math.round(bh * 1.12), { fit: 'cover', position: 'attention' });
    const k = await kep.flatten({ background: SZ.papir }).png().toBuffer({ resolveWithObject: true });
    tar.set(ut, { adat: k.data, w: k.info.width, h: k.info.height, allo: !jelenet.egesz && md.height > md.width });
  }
  const kepReteg = async (ut, halad, kozel = 0) => {
    const k = tar.get(ut);
    const lap = sharp({ create: { width: bw, height: bh, channels: 4, background: SZ.papir } });
    if (!k) return lap.png().toBuffer();
    let bal, fent, input = k.adat, kw = k.w, kh = k.h;
    if (jelenet.egesz) { // a horog alatt az egész üzenet, utána ráközelít és végigúszik a ①②③ jeleken
      const f = 1 + 0.42 * kozel + 0.03 * halad; kw = Math.round(k.w * f); kh = Math.round(k.h * f); input = await sharp(k.adat).resize(kw, kh).png().toBuffer(); bal = Math.round((bw - kw) / 2); fent = Math.round((bh - kh) / 2 + Math.max(0, kh - bh + 20) * (0.5 - halad) * kozel); }
    else if (k.allo) { bal = 18; fent = k.h > bh - 18 ? 18 - Math.round(Math.min(150, k.h - bh + 36) * halad) : 18 + Math.round(14 * (1 - halad)); }
    else { bal = -Math.round((k.w - bw) * (0.2 + 0.6 * halad)); fent = -Math.round((k.h - bh) * (0.7 - 0.4 * halad)); }
    const l = Math.max(0, -bal), o = Math.max(0, -fent), w = Math.min(kw - l, bw - Math.max(0, bal)), h = Math.min(kh - o, bh - Math.max(0, fent));
    const vag = await sharp(input).extract({ left: l, top: o, width: w, height: h }).png().toBuffer();
    return lap.composite([{ input: vag, left: Math.max(0, bal), top: Math.max(0, fent) }]).png().toBuffer();
  };
  return async t => {
    const retegek = [];
    if (jelenet.fajta === 'kep') {
      const { i, be, halad, hurok } = kepAllas(iv, t);
      const ut = jelenet.kepek[i], elozo = jelenet.kepek[i - 1];
      const v0 = iv.szegmensek[0].veg, v1 = iv.szegmensek.at(-1).kezd;
      let kep = jelenet.egesz
        ? await kepReteg(ut, hurok ? 0 : korlat((t - v0) / (v1 - v0)), hurok ? 0 : ki3((t - v0) / 0.6) * (1 - ki3((t - v1) / 0.5)))
        : await kepReteg(ut, halad);
      if (be < 1 && ut !== elozo) {                                  // becsúszás jobbról az előző fölé
        const l = Math.round(bw * (1 - be));
        const resz = l < bw ? await sharp(kep).extract({ left: 0, top: 0, width: Math.max(1, bw - l), height: bh }).png().toBuffer() : null;
        kep = await sharp(await kepReteg(elozo, 1)).composite(resz ? [{ input: resz, left: Math.min(l, bw - 1), top: 0 }] : []).png().toBuffer();
      }
      kep = await sharp(kep).composite([{ input: maszk, blend: 'dest-in' }]).png().toBuffer();
      retegek.push({ input: kep, left: a.x + 3, top: a.y + a.fej });
    }
    retegek.push({ input: Buffer.from(felsoSvg(iv, jelenet, t)) });
    return sharp(alap.data, { raw: { width: W, height: H, channels: 3 } }).composite(retegek).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  };
}

// ── KÉPES POSZT (1080×1350) — ugyanaz az arculat állóképen ──────────
export const POSZT_KEP = { x: 63, y: 594, w: 940, h: 640 };
export function posztSvg(cim) {
  const PW = 1080, PH = 1350, px = 60, pw = 946, r = [];
  const tiszta = String(cim || '').replace(/^how to\s+/i, ''), c = tiszta.charAt(0).toUpperCase() + tiszta.slice(1), ws = szavak(c);
  let m = 104, sorok;
  for (; m >= 40; m -= 2) {
    sorok = [[]]; let sz = 0; const ur = horogSzeles(' ', m) * 1.15;
    for (const w of ws) { const ww = horogSzeles(w, m); if (sorok.at(-1).length && sz + ur + ww > pw) { sorok.push([]); sz = 0; } sz += (sorok.at(-1).length ? ur : 0) + ww; sorok.at(-1).push(w); }
    if (sorok.length * m * 1.08 <= 350 && !ws.some(w => horogSzeles(w, m) > pw)) break;
  }
  r.push(`<text x="${px}" y="98" font-size="38" letter-spacing="1" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.tinta}">AI WORLD HQ<tspan fill="${SZ.zsalya}">.</tspan></text><rect x="${px + pw - 84}" y="60" width="84" height="50" rx="10" fill="${SZ.tinta}"/><text x="${px + pw - 42}" y="97" text-anchor="middle" font-size="33" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.papir}">AI</text>`);
  let y = 150 + m * 0.82 + (350 - sorok.length * m * 1.08) / 2;
  sorok.forEach((s, i) => {
    let x = px;
    if (i === sorok.length - 1) { const w = horogSzeles(s.join(' '), m); r.push(`<rect x="${px - 10}" y="${(y - m * 0.8).toFixed(1)}" width="${Math.min(pw + 20, w + 24 + (s.length - 1) * m * 0.03).toFixed(1)}" height="${(m * 1.02).toFixed(1)}" rx="10" fill="${SZ.sarga}"/>`); }
    for (const w of s) { r.push(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${m}" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.tinta}">${esc(w)}</text>`); x += horogSzeles(w, m) + horogSzeles(' ', m) * 1.15; }
    y += m * 1.08;
  });
  const ay = 530, ah = 706, fej = 64;
  const also = `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}"><rect width="${PW}" height="${PH}" fill="${SZ.papir}"/><rect x="${px + 14}" y="${ay + 14}" width="${pw}" height="${ah}" rx="34" fill="${SZ.zsalya}"/><rect x="${px}" y="${ay}" width="${pw}" height="${ah}" rx="34" fill="${SZ.ablak}"/></svg>`;
  r.push(`<path d="M${px} ${ay + fej}v-30a34 34 0 0 1 34 -34h${pw - 68}a34 34 0 0 1 34 34v30z" fill="${SZ.tinta}"/>`);
  [SZ.sarga, SZ.vilagos, SZ.zsalya].forEach((f, i) => r.push(`<circle cx="${px + 40 + i * 32}" cy="${ay + 32}" r="9" fill="${f}"/>`));
  r.push(`<rect x="${px}" y="${ay}" width="${pw}" height="${ah}" rx="34" fill="none" stroke="${SZ.tinta}" stroke-width="5"/><text x="${px}" y="1306" font-size="34" font-family="${BETU_CSALAD}" font-weight="900" fill="${SZ.tinta}">aiworldhq.com</text>`);
  return { also, felso: `<svg xmlns="http://www.w3.org/2000/svg" width="${PW}" height="${PH}">${r.join('\n')}</svg>`, m };
}

export default { reelJelenet, csomagJelenet, utmutatoJelenet, kartyaJelenet, csalasJelenet, reelKeres, reelHorog, felsoSvg, egysegesRajzolo };
