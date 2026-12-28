// 🎬 A KREÁTOR-MŰHELY A MAI SZERKESZTŐT MUTATJA (2026-12-28)
// MIÉRT: a szerkesztő 12-17…12-27 között hét eszközt, fotó módot és új nevet kapott, a /creators viszont a régi „Videóvágót”
// ígérte három eszközzel, három nyelven — a user vette észre, egyetlen teszt sem nézte a két lapot EGYÜTT.
import assert from 'assert/strict';
import { readFileSync } from 'fs';
import { vagoSzoveg } from './videovago-szoveg.js';
import { muhelyHtml } from './videovago-oldal.js';
import { muhelySzerkKartya, szerkSzoveg, szerkesztoHtml, SZERKESZTO_BE, esc } from './szerkeszto-oldal.js';
import { fotoResz } from './foto-oldal.js';

let ok = 0, bukott = 0;
const t = (nev, fn) => { try { fn(); ok++; console.log('  ✅ ' + nev); } catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const REGI = /videóvágó|video cutter|cortador de v[ií]deo/i;
const lap = ny => { const sz = vagoSzoveg(ny), href = (ny === 'en' ? '' : '/' + ny) + '/video-cutter';
  return { sz, href, h: muhelyHtml(sz, { vagoHref: href, pbHref: '/pb', szerkKartya: muhelySzerkKartya(sz, fotoResz(ny), { href }) }) }; };

t('a műhely minden eszközt felsorol, ami az élő szerkesztőben van — ugyanazzal a névvel', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const { sz, h, href } = lap(ny), foto = fotoResz(ny), s = szerkSzoveg(sz, foto);
    // a szerkesztő KÉSZ (videós) lapjából olvassuk ki az eszközöket, nem a közös listából; a fotó mód paneljei külön sorban állnak
    const elo = [...new Set([...szerkesztoHtml(sz).matchAll(/<section class="sz-p [^>]*data-panel="([a-z]+)"/g)].map(m => m[1]))];
    const muhely = [...h.matchAll(/<li class="sz-t-[a-z]+" data-eszk="([a-z]+)"/g)].map(m => m[1]);
    assert.ok(elo.length >= 7, ny + ': az élő szerkesztőből csak ' + elo.length + ' eszköz olvasható ki');
    assert.deepEqual(muhely, elo, ny + ': a műhely eszközlistája eltér a szerkesztőétől');
    for (const id of elo) assert.ok(h.includes('</span>' + esc(s.eszk[id].nev) + '</li>'), ny + ': hiányzik a neve: ' + id);
    assert.ok(h.includes('class="fx-btn" href="' + href + '"'), ny + ': nincs gomb a szerkesztőre');
    assert.ok(h.includes(esc(sz.muhely.szerk.foto)), ny + ': a fotó mód nincs megemlítve');
  }
});

t('a régi „Videóvágó” név sehol nincs a műhelyben, a kártyáin és az útmutatók ajánló linkjében', () => {
  for (const ny of ['en', 'hu', 'es']) {
    const { sz, h } = lap(ny);
    for (const [hol, x] of [['lap', h], ['szöveg', JSON.stringify(sz.muhely)], ['ajánló link', sz.vago.tov]]) assert.equal((REGI.exec(x) || [])[0], undefined, ny + ' ' + hol + ': régi név');
  }
});

t('a build átadja a kártyát a műhelynek, és a Rólunk lap is a mai nevet írja', () => {
  const b = readFileSync(new URL('../website/build.js', import.meta.url), 'utf8');
  const f = b.slice(b.indexOf('function buildCreatorsPage'), b.indexOf('function buildAiLabelPage'));
  assert.equal((REGI.exec((b.match(/aboutToolsP: '[^']*'/g) || []).join(' ')) || [])[0], undefined, 'a Rólunk lap a régi nevet írja');
  assert.ok(SZERKESZTO_BE && /szerkKartya: SZERKESZTO_BE \? muhelySzerkKartya\(sz, fotoResz\(LANG\)/.test(f), 'a buildCreatorsPage nem adja át a szerkKartya-t');
});

console.log(`\n${ok} rendben, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
