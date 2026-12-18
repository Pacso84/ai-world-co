// core/promptepito.test.js — 🧩 az új Promptépítő (2026-12-18). Ingyenes, hálózat nélküli.
// Minden feladat × minden helyzet × mindhárom nyelv × mindkét mód: a pbMag() ugyanaz a kód, mint az oldalon.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PB_CEL, PB_KEP_UT, pbAdat, pbMag, pbKliens, promptEpitoUjHtml } from './promptepito.js';
import { CELOK, FI, FIH, KE } from './promptepito-adat.js';
import { PB_FORD } from './promptepito-ford.js';
import { PB_SZ } from './promptepito-szoveg.js';
import { ESZKOZ_SZ } from './ingyenes-eszkozok-szoveg.js';
import { eszkozMag } from './ingyenes-eszkozok.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const NYELV = ['en', 'hu', 'es'];
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

const M = pbMag();
const ADAT = Object.fromEntries(NYELV.map(ny => [ny, pbAdat(ny)]));

/** Végigmegy minden feladat minden helyzetén; f(D, S, id, helyzet). */
function mind(ny, egy, f) {
  const D = ADAT[ny]; let n = 0;
  for (const id of Object.keys(D.cel)) {
    const elso = D.q[D.cel[id].k[0]], db = elso.v ? elso.v.length : 1;
    for (let h = 0; h < db; h++) { const S = M.uj(egy); M.kezd(D, S, id); f(D, S, id, h); n++; }
  }
  return n;
}
/** Kitölt mindent: a választós kérdésnél az ajánlottat (vagy az elsőt), a szövegesnél a saját szöveget. */
function kitolt(D, S, h) {
  for (let i = 0; i < M.cel(D, S).k.length; i++) {
    S.i = i; const k = M.cel(D, S).k[i], aj = M.ajanl(D, S, k);
    if (k.h) M.beir(D, S, k.id, 'sajat szoveg ' + i); else M.valaszt(D, S, k.id, i === 0 ? h : Math.max(0, aj));
  }
}

t('12 feladat + saját, a kreátor nélküli változatban 9 + saját', () => {
  for (const ny of NYELV) { assert.equal(ADAT[ny].rend.length, 12); assert.ok(ADAT[ny].cel.other); }
  const k = pbAdat('en', { kreator: false });
  assert.equal(k.rend.length, 9); assert.ok(!k.cel.script && !k.cel.hooks && !k.cel.caption);
  assert.deepEqual(Object.keys(PB_CEL).sort(), Object.keys(CELOK).sort(), 'minden belső feladatnak van nyilvános neve');
});

t('minden helyzet mindhárom nyelven, mindkét módban: teljes prompt, „kiváló” erő, azonos végeredmény', () => {
  for (const ny of NYELV) {
    const kesz = [[], []];
    for (const egy of [false, true]) {
      const n = mind(ny, egy, (D, S, id, h) => {
        kitolt(D, S, h); const c = M.cel(D, S), p = M.prompt(D, S), hol = `${ny}/${id}/${h}`;
        assert.ok(c.k.length >= (id === 'other' ? 2 : 4) && c.k.length <= 5, `${hol}: ${c.k.length} kérdés`);
        assert.equal(M.db(D, S), c.k.length, hol + ': maradt üres');
        assert.ok(p.startsWith(c.kezd) && p.includes(c.veg), hol + ': nincs eleje vagy vége');
        assert.ok(!/undefined|null(?![a-záéíóöőúüű])|NaN|\[object/.test(p), hol + ': szemét a promptban\n' + p);
        for (const k of c.k) assert.ok(p.includes(k.sz ? D.ui.textL : k.c + ':'), `${hol}: hiányzik a(z) „${k.c}” sor`);
        assert.ok(M.ero(D, S).includes(D.ui.lev[4]), hol);
        assert.equal(c.fin.length, 6, hol + ': 6 finomítás kell');
        S.i = c.k.length; for (const i of [0, c.k.length - 1]) { const s = { ...S, i }; assert.ok(M.kepernyo(D, s, {}).length > 200); }
        assert.ok(M.kepernyo(D, S, { lp: '' }).includes('id="pbuMasol"'), hol + ': nincs másoló gomb');
        kesz[+egy].push(p);
      });
      assert.ok(n >= 115, `${ny}: csak ${n} helyzet`);
    }
    assert.deepEqual(kesz[0], kesz[1], ny + ': a két mód más promptot ad');
  }
});

t('helyzetenként egyedi kérdés-azonosító, címke és kép; az ajánlott válasz létezik', () => {
  for (const ny of NYELV) mind(ny, false, (D, S, id, h) => {
    const elso = M.cel(D, S).k[0]; if (elso.v) M.valaszt(D, S, 'mi', h);
    const k = M.cel(D, S).k, hol = `${ny}/${id}/${h}`;
    for (const m of [x => x.id, x => x.c, x => x.r || x.c]) assert.equal(new Set(k.map(m)).size, k.length, `${hol}: ismétlődő: ${k.map(m)}`);
    for (const q of k) {
      if (!q.v) { assert.ok(q.h, hol + '/' + q.id); continue; }
      assert.ok(q.v.length >= 3, `${hol}/${q.id}: csak ${q.v.length} választás`);
      assert.equal(new Set(q.v.map(x => x[2])).size, q.v.length, `${hol}/${q.id}: ismétlődő kép`);
      assert.equal(new Set(q.v.map(x => x[0])).size, q.v.length, `${hol}/${q.id}: ismétlődő választás`);
      const a = M.ajanl(D, S, q); if (a >= 0) assert.ok(q.v[a], `${hol}/${q.id}: rossz ajánlás ${a}`);
    }
  });
});

t('a fordítás teljes, és nincs benne fölösleges kulcs', () => {
  const kell = new Set(), fel = s => { if (s) kell.add(s); };
  const kerd = k => { [k.c, k.q, k.s, k.ph, ...Object.values(k.phk || {})].forEach(fel); (k.v || []).forEach(x => [x[0], x[1], x[3]].forEach(fel)); };
  for (const [id, c] of Object.entries(CELOK)) {
    [c.n, c.d, c.kezd, c.veg].forEach(fel); c.k.forEach(kerd); Object.values(c.ag || {}).forEach(l => l.forEach(kerd));
    for (const m of ['kezdk', 'vegk', 'vegcs', 'megj', 'ures']) Object.values(c[m] || {}).forEach(fel);
    for (const l of [FI[id], ...Object.values(FIH[id] || {})]) l.forEach(f => { fel(f[0]); fel(f[1]); });
    Object.values(KE[id] || {}).forEach(l => l.forEach(fel));
  }
  assert.deepEqual([...kell].filter(s => !PB_FORD[s]), []);
  assert.deepEqual(Object.keys(PB_FORD).filter(s => !kell.has(s)), []);
});

t('🌐 nem angol oldalon nincs angol szöveg; a felület-szövegek kulcsai azonosak', () => {
  const fa = (o, ut = '') => Object.entries(o).flatMap(([k, v]) => (k === 'rov' ? [] : v && typeof v === 'object' ? fa(v, ut + k + '.') : [[ut + k, v]]));
  const en = Object.fromEntries(fa(PB_SZ.en));
  for (const ny of ['hu', 'es']) {
    const m = fa(PB_SZ[ny]); assert.deepEqual(m.map(x => x[0]), Object.keys(en), ny);
    for (const [k, v] of m) assert.notEqual(v, en[k], `${ny}.${k} angolul maradt`);
  }
  // a hosszabb (3+ szavas) mondat sosem lehet azonos a magyarral vagy az angollal
  for (const [hu, [e, s]] of Object.entries(PB_FORD)) if (hu.trim().split(/\s+/).length > 2) {
    assert.notEqual(e, hu, hu); assert.notEqual(s, hu, hu); assert.notEqual(s, e, hu);
    assert.ok(!/[őűŐŰ]/.test(e + s), 'magyar betű a fordításban: ' + hu);
  }
});

t('rövid lépésnév: csak létező címkéhez, és minden hosszú címkének van', () => {
  for (const ny of NYELV) {
    const c = new Set(ADAT[ny].q.map(q => q.c));
    assert.deepEqual(Object.keys(PB_SZ[ny].rov).filter(x => !c.has(x)), [], ny);
    assert.deepEqual([...c].filter(x => (PB_SZ[ny].rov[x] || x).length > 9), [], ny + ': 360 px-en nem fér ki');
  }
});

t('🏷️ nincs márkanév, ár, készüléknév, lájkkérés; a magyar szöveg AI-t ír, nem MI-t', () => {
  const TILOS = /chatgpt|gemini|claude|copilot|perplexity|midjourney|\bcanva\b|instagram|facebook|tiktok|youtube|whatsapp|iphone|android|samsung|excel\b|\$\s?\d|\d\s?(?:€|Ft\b|USD)|\b(?:like and share|lájkol|dale a me gusta)/i;
  for (const ny of NYELV) { const s = JSON.stringify(ADAT[ny]), m = TILOS.exec(s); assert.ok(!m, `${ny}: „${m && s.slice(Math.max(0, m.index - 40), m.index + 40)}”`); }
  assert.ok(!/\bMI(?:-|\b)/.test(JSON.stringify(ADAT.hu)), 'a magyar szövegben „MI” van „AI” helyett');
});

t('ES5 és hálózatmentes: az oldalba másolt két függvényben nincs nyílfüggvény, let, sablon-szöveg, hívás', () => {
  for (const f of [pbMag, pbKliens]) {
    const s = f.toString().replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
    assert.ok(!/=>|\b(?:let|const|class)\s|`|\bfetch\b|XMLHttpRequest|sendBeacon|localStorage|\bimport\b/.test(s.replace(/'(?:[^'\\]|\\.)*'/g, "''")), f.name);
  }
  // az egyetlen tár a Biztonságos bemásolás átadása; a history-ba csak a feladat neve és sorszám megy
  const k = pbKliens.toString();
  assert.equal((k.match(/sessionStorage/g) || []).length, 1);
  assert.deepEqual(k.match(/pushState\(.*?\)/)[0], "pushState({ pb: { cel: S.cel, i: S.i, m: mely } }, '')");
});

t('oldal: egy H1, 12 csempe, minden képnek van alt, béta-jelzés, egy hirdetés, nincs angol címke', () => {
  for (const ny of NYELV) {
    const h = promptEpitoUjHtml(ny, ESZKOZ_SZ[ny], { lp: ny === 'en' ? '' : '/' + ny, hirdetes: '<ins id="hird"></ins>', kreator: true });
    const test = h.replace(/<script>[\s\S]*<\/script>/, '');
    assert.equal((h.match(/<h1\b/g) || []).length, 1, 'egy főcím, a szkript szövegét is számolva (kimenet-őr: H1_NEM_EGY)'); assert.equal((test.match(/data-cel="/g) || []).length, 12);
    assert.equal((test.match(/id="hird"/g) || []).length, 1); assert.ok(test.includes('🧪 '));
    for (const kep of test.match(/<img [^>]*>/g)) assert.match(kep, / alt="[^"]+"/);
    assert.equal((h.match(/<\/script>/g) || []).length, 1, 'a beágyazott adat lezárja a szkriptet');
    const js = /<script>([\s\S]*)<\/script>/.exec(h)[1]; new Function(js);
    if (ny !== 'en') assert.ok(!/>(?:Back|Next|Skip|Copy prompt|Recommended)</.test(test));
  }
});

t('minden hivatkozott kép létezik, és nincs fölösleges képfájl', () => {
  const kell = new Set(); const D = ADAT.en;
  Object.values(D.cel).forEach(c => c.im && kell.add(c.im)); D.q.forEach(q => (q.v || []).forEach(x => kell.add(x[2])));
  const mappa = join(ROOT, 'website', ...PB_KEP_UT.split('/').filter(Boolean));
  assert.deepEqual([...kell].filter(n => !existsSync(join(mappa, n + '.webp'))), []);
});

t('mélylink: jó érték a 2. kérdésre visz, hibás értékre az első kérdés vagy a kezdőlap', () => {
  const D = ADAT.en, ut = q => { const S = M.uj(false), r = M.melylink(D, S, q); return [r, S.cel, S.i, r ? M.ertek(D, S, M.cel(D, S).k[0], 0) : '']; };
  assert.deepEqual(ut('?cel=email&v=2'), [true, 'email', 1, M.cel(D, Object.assign(M.uj(), { cel: 'email' })).k[0].v[2][0]]);
  assert.deepEqual(ut('?cel=email'), [true, 'email', 0, '']);
  for (const v of ['99', '-1', 'x', '1e1', '%', '<b>']) assert.deepEqual(ut('?cel=email&v=' + v), [true, 'email', 0, ''], v);
  for (const q of ['', '?cel=', '?cel=nincs', '?cel=other', '?cel=__proto__', '?cel=constructor', '?cel=%E0%A4%A', '?utm_source=x']) assert.deepEqual(ut(q), [false, null, 0, ''], q);
});

t('a régi oldal és a Kreátor-műhely mélylinkjei (?cel=…) az újban is élnek', () => {
  const D = ADAT.en, g = ESZKOZ_SZ.en.pb;
  for (const id of [...g.goals, ...(g.kreatorGoals || [])].map(x => x.id)) assert.equal(M.melylink(D, M.uj(false), '?cel=' + id), true, id);
});

t('🔌 bekötés: kapcsoló mögött az oldal, a képek és az eszközsáv kártyája; KI állapotban a régi oldal', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8').replace(/\r\n/g, '\n'), f = b.slice(b.indexOf('function buildPromptBuilderPage('));
  assert.ok(f.indexOf('if (PB_UJ_BE) {') > 0 && f.indexOf('promptEpitoUjHtml(') < f.indexOf('promptEpitoHtml('));
  assert.match(b, /if \(PB_UJ_BE && existsSync\(pbKepek\)\)/); assert.match(b, /return PB_UJ_BE \? \{ \.\.\.sz, pb:/);
});

t('feladatváltáskor semmi nem szivárog át, visszatéréskor semmi nem vész el', () => {
  const D = ADAT.hu, S = M.uj(false);
  M.kezd(D, S, 'email'); kitolt(D, S, 0); const p = M.prompt(D, S);
  M.kezd(D, S, 'plan'); assert.equal(M.db(D, S), 0); assert.ok(!M.prompt(D, S).includes('sajat szoveg'));
  M.kezd(D, S, 'email'); assert.equal(M.prompt(D, S), p);
});

t('választás, kihagyás, kézi átírás, finomítás', () => {
  const D = ADAT.hu, S = M.uj(false); M.kezd(D, S, 'email'); kitolt(D, S, 0);
  assert.equal(M.finom(D, S, 0), true); const f = M.cel(D, S).fin[0][1]; assert.ok(M.prompt(D, S).includes(f));
  M.tar(S).kezi = M.prompt(D, S) + '\nKézi sor'; M.finom(D, S, 0); assert.ok(!M.prompt(D, S).includes(f) && M.prompt(D, S).includes('Kézi sor'));
  // válasz módosítása: a kézi szöveg félre van téve, nem elveszve
  S.i = 1; M.valaszt(D, S, M.cel(D, S).k.find(k => k.v && k.id !== 'mi').id, 1);
  assert.equal(M.tar(S).kezi, null); assert.ok(M.tar(S).regi.includes('Kézi sor'));
  const elotte = M.db(D, S); S.i = 1; M.kihagy(D, S); assert.equal(M.db(D, S), elotte - 1); assert.equal(S.i, 2);
  // az egymást kizáró finomítások (pl. tegező – magázó) közül egyszerre egy él
  for (const ny of NYELV) mind(ny, false, (D2, S2, id, h) => {
    kitolt(D2, S2, h); const fin = M.cel(D2, S2).fin; fin.forEach((_, i) => M.finom(D2, S2, i));
    const cs = M.tar(S2).fin.map(i => fin[i][2]).filter(Boolean); assert.equal(new Set(cs).size, cs.length, `${ny}/${id}/${h}`);
  });
});

t('helyzet módosítása: az első megválaszolatlan kérdéshez visz, nem a végére', () => {
  const D = ADAT.hu; let volt = 0;
  for (const id of D.rend) {
    const S = M.uj(false); M.kezd(D, S, id); kitolt(D, S, 0); S.i = M.cel(D, S).k.length; const db = D.q[D.cel[id].k[0]].v.length;
    for (let h = 1; h < db; h++) { const X = JSON.parse(JSON.stringify(S)); M.ugrik(X, 0); M.valaszt(D, X, 'mi', h); M.kovetkezo(D, X); const k = M.cel(D, X).k; assert.ok(X.i >= k.length || !M.ertek(D, X, k[X.i]), `${id}/${h}`); if (X.i < k.length) volt++; }
  }
  assert.ok(volt > 5, 'egyik feladatnál sem maradt új kérdés?');
});

t('hosszú, idézőjeles és HTML-es beírt szöveg épségben marad és nem törik ki az oldalból', () => {
  const D = ADAT.en, S = M.uj(false); M.kezd(D, S, 'fix'); kitolt(D, S, 0);
  const k = M.cel(D, S).k.find(x => x.sz), nyers = 'He said """stop""" & <img src=x onerror=alert(1)> $& $1 ' + 'x'.repeat(20000);
  assert.ok(k, 'a javításnál nincs beillesztős kérdés'); M.beir(D, S, k.id, nyers);
  assert.ok(M.prompt(D, S).includes(nyers));
  S.i = M.cel(D, S).k.length; for (const szerk of [false, true]) { S.szerk = szerk; assert.ok(!M.kepernyo(D, S, {}).includes('<img src=x')); }
  S.szerk = false; S.i = M.cel(D, S).k.indexOf(k); assert.ok(!M.kepernyo(D, S, {}).includes('<img src=x'));
  assert.ok(!M.epul(D, S).includes('<img src=x'));
});

t('🛡️ személyes adatot csak a beírt szövegben keresünk — a gyári választásokban sosem talál', () => {
  const E = eszkozMag(), talal = s => E.keres(s).filter(x => x.tipus !== 'sajat');
  for (const ny of NYELV) mind(ny, false, (D, S, id, h) => {
    const n = M.cel(D, S).k.length; for (let i = 0; i < n; i++) { const k = M.cel(D, S).k[i]; if (k && k.v) M.valaszt(D, S, k.id, i ? 0 : h); }
    assert.equal(M.sajat(D, S), ''); assert.deepEqual(talal(M.sajat(D, S)), []);
  });
  const S = M.uj(false); M.kezd(ADAT.hu, S, 'email'); M.beir(ADAT.hu, S, 'le', 'Írj neki: anna@example.com');
  assert.ok(talal(M.sajat(ADAT.hu, S)).length === 1);
});

t('az üresen hagyott koppintható sor („Mikor:”) nem számít válasznak', () => {
  for (const ny of NYELV) { const D = ADAT[ny], S = M.uj(false); M.kezd(D, S, 'email'); M.valaszt(D, S, 'mi', 0); const le = M.cel(D, S).k.find(k => k.id === 'le'), ke = M.kezdet(D, S, le); assert.ok(ke.length, ny); M.beir(D, S, 'le', ke.join('\n')); assert.equal(M.ertek(D, S, le), '', ny); }
});

if (hiba) { console.log(`\n❌ promptepito.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ promptepito.test: mind rendben');
