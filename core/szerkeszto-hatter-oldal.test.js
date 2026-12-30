// 🖼 Videó-háttércsere — a lap része (2026-12-27). Ingyenes, hálózat nélküli. Terv: docs/superpowers/plans/2026-12-27-video-hatter.md (Task 2)
// KI: a látogató semmit sem kap belőle; BE: a hatter-panel.js minden horga pontosan egyszer, három nyelven.
import assert from 'node:assert/strict';
import { VIDEO_HATTER_BE, szerkesztoHtml, szerkSzoveg, ESZKOZOK, HATTER_ESZKOZ, HATTER_SZIN, HATTER_SZINEK, ESZK_SZIN, ESZK_RA } from './szerkeszto-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';
import { fotoResz } from './foto-oldal.js';
import { kontraszt } from './szerkeszto-mag.js';

let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const NYELVEK = ['en', 'hu', 'es'];
const lap = (ny, videoHatter, foto = null) => szerkesztoHtml(vagoSzoveg(ny), { lp: ny === 'en' ? '' : '/' + ny, videoHatter, foto });
const fotok = ny => [null, fotoResz(ny, { be: true })];
const db = (s, mi) => s.split(mi).length - 1;
const adat = h => JSON.parse(h.match(/id="szSz">([\s\S]*?)<\/script>/)[1]);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const keverd = (a, b, p) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * p + parseInt(b.slice(i, i + 2), 16) * (1 - p)).toString(16).padStart(2, '0')).join('');
const ikonsor = h => h.slice(h.indexOf('id="szIkonsor"')).split('</div>')[0];

console.log('\n🧪 szerkeszto-hatter-oldal');

t('🔛 a kapcsoló BE (user 12-27: „igen, kapcsold be”) — kikapcsolni csak user-döntéssel', () => assert.equal(VIDEO_HATTER_BE, true));

t('🔒 KI: a lapon, a stílusban és a kliens szövegei között sincs nyoma; hat eszköz marad', () => {
  for (const ny of NYELVEK) for (const foto of fotok(ny)) {
    const h = lap(ny, false, foto), sz = vagoSzoveg(ny).videoHatter;
    for (const jel of ['sz-t-hatter', 'data-hatter-sor', 'data-hatter-szin', 'data-k="hatter', 'data-video-hatter', 'sz-hszinek', esc(sz.leiras), esc(sz.igeret), sz.priv]) assert.ok(!h.includes(jel), ny + ': ' + jel);
    assert.equal(adat(h).szerk.eszk.hatter, undefined);
    assert.equal(db(ikonsor(h), 'data-eszk="'), ESZKOZOK.length);
    assert.ok(!szerkSzoveg(vagoSzoveg(ny), foto, false).priv.includes(sz.priv));
  }
});

t('🪝 BE: minden horog pontosan egyszer, a sorok rejtve, a Kép után a hetedik; a fotó móddal együtt is', () => {
  for (const ny of NYELVEK) for (const foto of fotok(ny)) {
    const h = lap(ny, true, foto), p = h.split('<section class="sz-p sz-t-hatter" data-panel="hatter"')[1].split('</section>')[0];
    assert.equal(db(h, 'id="szApp" data-allapot="ures" data-video-hatter="1"'), 1);
    for (const k of ['ero', 'ero-ki', 'szin', 'fajl', 'kepgomb', 'allapot', 'jeloles', 'nincs']) { assert.equal(db(h, `data-k="hatter-${k}"`), 1, ny + ' ' + k); assert.equal(db(p, `data-k="hatter-${k}"`), 1); }
    assert.deepEqual([...p.matchAll(/role="radio" data-opc="(\w+)" aria-checked="(\w+)"/g)].map(m => m.slice(1)), HATTER_ESZKOZ.opc.map(o => [o, String(o === 'ki')]));
    for (const s of ['elmosas', 'szin', 'kep']) assert.equal(db(h, `data-hatter-sor="${s}" hidden`), 1, s);
    assert.deepEqual([...h.matchAll(/data-hatter-szin="([^"]+)" aria-label="[^"]+"/g)].map(m => m[1]), HATTER_SZINEK);
    for (const jel of ['type="range" min="0" max="100" step="1" value="50" data-k="hatter-ero"', 'data-k="hatter-fajl" accept="image/*"', 'data-k="hatter-allapot" role="status" aria-live="polite"', 'data-k="hatter-jeloles" hidden', 'data-k="hatter-nincs" hidden']) assert.ok(p.includes(jel), jel);
    assert.deepEqual([...ikonsor(h).matchAll(/data-eszk="(\w+)"/g)].map(m => m[1]), [...ESZKOZOK.map(e => e.id), 'hatter']);
    assert.deepEqual(Object.keys(adat(h).szerk.eszk.hatter.opc), HATTER_ESZKOZ.opc);
    assert.equal(db(h, '<h1'), 1);
  }
});

t('🌐 a szövegek: azonos kulcsok, nyelvenként saját szöveg, 6 színnév, helyőrzők; nincs ár, gyártónév, összehasonlítás', () => {
  const T = Object.fromEntries(NYELVEK.map(ny => [ny, vagoSzoveg(ny).videoHatter]));
  for (const ny of NYELVEK) {
    assert.deepEqual(Object.keys(T[ny]), Object.keys(T.en), ny);
    assert.equal(new Set(T[ny].szinek).size, HATTER_SZINEK.length);
    assert.ok(T[ny].toltes.includes('{x}') && T[ny].lassu.includes('{n}'));
    assert.ok(T[ny].rovid.length <= 8, 'a telefonos ikonsorban hetedikként is elfér');
    const minden = Object.values(T[ny]).flat().join(' | ');
    assert.ok(!/[$€£]|\bár\b|Google|MediaPipe|better than|jobb mint|mejor que/i.test(minden), ny);
    if (ny !== 'en') assert.ok(!/\b(the|your|and|background|download|picture)\b/i.test(minden), ny + ': angol szó');
    if (ny === 'es') assert.ok(!/\bvideos?\b/i.test(minden), 'es: vídeo');
  }
  for (const k of ['leiras', 'letolt', 'hiba', 'jeloles', 'priv', 'igeret']) assert.equal(new Set(NYELVEK.map(ny => T[ny][k])).size, 3, k);
});

t('📜 BE: az adatvédelmi szöveg, az ígéret és a licencsor is említi (a /privacy a szerkSzoveg.priv-et írja ki)', () => {
  for (const ny of NYELVEK) for (const foto of fotok(ny)) {
    const sz = vagoSzoveg(ny), h = lap(ny, true, foto);
    assert.ok(szerkSzoveg(sz, foto, true).priv.endsWith(sz.videoHatter.priv));
    assert.ok(h.split('class="fx-priv"').some(x => x.split('</p>')[0].includes(esc(sz.videoHatter.igeret))));
    assert.equal(db(h, 'LICENCES.txt'), 1);   // 12-30: a név a licencfájlban (core/szerkeszto-licenc.test.js)
  }
});

t('🌗 az eszközszín szövegként ≥ 4,5:1 minden háttéren, a telt csempén az ikon ≥ 3:1; más eszközé nem ilyen', () => {
  for (const [T, felulet, szoveg, ra] of [[['#fbf9f4', '#eae3d6', '#f2ede4'], HATTER_SZIN.vil, HATTER_SZIN.vilSz, ESZK_RA.vil], [['#201d16', '#262219', '#17150f'], HATTER_SZIN.sot, HATTER_SZIN.sotSz, ESZK_RA.sot]]) {
    for (const h of [...T, keverd(felulet, T[0], 0.09), keverd(felulet, T[0], 0.16)]) assert.ok(kontraszt(szoveg, h) >= 4.5, `${szoveg} / ${h} = ${kontraszt(szoveg, h).toFixed(2)}`);
    assert.ok(kontraszt(ra, szoveg) >= 4.5 && kontraszt(ra, felulet) >= 3, `${ra}: ${kontraszt(ra, szoveg).toFixed(2)} / ${kontraszt(ra, felulet).toFixed(2)}`);
  }
  assert.ok(!Object.values(ESZK_SZIN).some(c => c.vil === HATTER_SZIN.vil));
});

if (hiba) { console.log(`\n❌ szerkeszto-hatter-oldal.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-hatter-oldal.test: mind rendben');
