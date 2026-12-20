// 🪟 Szerkesztőablak — az új /video-cutter lap HTML + CSS tesztjei (2026-12-17, Task 5). Ingyenes, hálózat nélküli.
// MIÉRT: a user 12-17: a régi vágó „bántja a szememet”, kezdőknek nem használható → szerkesztőablak; a lap a
// SZERKESZTO_BE kapcsoló mögött áll (KI = a régi lap változatlanul). A Task 6–8 vezérlője a DOM-szerződésre épül.
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 5)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { SZERKESZTO_BE, SZERK_VEZERLO, ESZKOZOK, szerkesztoHtml } from './szerkeszto-oldal.js';
import { vagoHtml, betoltoJs } from './videovago-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';
import { kontraszt, EQ_MAX_DB } from './szerkeszto-mag.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const jobb = [];
const t = (nev, fn) => { jobb.push((async () => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } })()); };

const HIRDETES = '<div class="ad">X</div>';
const NYELVEK = ['en', 'hu', 'es'];
const lap = ny => szerkesztoHtml(vagoSzoveg(ny), { lp: ny === 'en' ? '' : '/' + ny, hirdetes: HIRDETES });
const LAP = Object.fromEntries(NYELVEK.map(ny => [ny, lap(ny)]));
const html = LAP.en;
const db = (re, s = html) => (s.match(re) || []).length;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// a beágyazott, NEM modul és NEM JSON szkript: a `<script>` attribútum nélkül
const betolto = s => [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const css = s => (s.match(/<style id="szCss">([\s\S]*?)<\/style>/) || [, ''])[1];

/** Az `id="…"` elem teljes HTML-je (kiegyensúlyozott nyitó/záró tag-számlálással). */
function elem(s, id) {
  const i = s.indexOf('id="' + id + '"');
  if (i < 0) return null;
  const nyit = s.lastIndexOf('<', i);
  const tag = s.slice(nyit + 1).match(/^[a-z0-9]+/i)[0];
  const re = new RegExp('<(/?)' + tag + '(?=[\\s>])', 'gi');
  re.lastIndex = nyit;
  let mely = 0, m;
  while ((m = re.exec(s))) {
    mely += m[1] ? -1 : 1;
    if (mely === 0) return { start: nyit, end: s.indexOf('>', m.index) + 1, html: s.slice(nyit, s.indexOf('>', m.index) + 1) };
  }
  return null;
}
/** A látható szöveg + a felolvasott attribútumok (aria-label, title, alt, placeholder) — stílus és szkript nélkül. */
function lathato(s) {
  const attr = [...s.matchAll(/\s(?:aria-label|title|alt|placeholder)="([^"]*)"/g)].map(m => m[1]);
  const torzs = s.replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
  return (torzs + ' ' + attr.join(' ')).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ');
}

// A Task 6–8 vezérlője ezekre az azonosítókra épül — mind PONTOSAN egyszer (brief: DOM-szerződés).
const SZERZODES = ['szApp', 'szFajl', 'szValassz', 'szUjFajl', 'szUjFajlKerdes', 'szNev', 'szLetolt', 'szMegoszt', 'szSugo', 'szSugoPanel',
  'szRav', 'szVaszon', 'szVissza', 'szElore', 'szElotte', 'szPlay', 'szIdo', 'szAllapot', 'szAllapotSav', 'szIdosav', 'szEszkozok', 'szIkonsor',
  'szPanel', 'szMondatok', 'szStilus', 'szHely', 'szNyelv', 'szSrt', 'szMeret', 'szZajEredeti', 'szZajSzurt', 'szEqSajat', 'szInAppLetolt',
  'szHuzd', 'vgHiany', 'vgInApp', 'vgInAppTovabb', 'szSz'];

console.log('\n🧪 szerkeszto-oldal');

t('🔒 a kapcsoló KI (BE csak a user előnézet utáni „igen”-jére, Task 9); a vezérlő útvonala és az eszközlista a terv szerinti', () => {
  assert.equal(SZERKESZTO_BE, false);
  assert.equal(SZERK_VEZERLO, '/assets/free/vago/szerkeszto.js');
  assert.deepEqual(ESZKOZOK, [
    { id: 'csend', alap: 'kozepes', opc: ['ki', 'enyhe', 'kozepes', 'eros'] },
    { id: 'felirat', alap: 'ki', opc: ['ki', 'beegetve', 'srt'] },
    { id: 'zaj', alap: 'ki', opc: ['ki', 'be'] },
    { id: 'eq', alap: 'ki', opc: ['ki', 'tiszta', 'mely', 'sajat'] }
  ]);
});

t('🏷️ pontosan 1 H1 és 1 hirdetés mindhárom nyelven; a hirdetés a #szApp záró tagje UTÁN (nem a munkaterületben)', () => {
  for (const ny of NYELVEK) {
    const h = LAP[ny];
    assert.equal(db(/<h1[\s>]/g, h), 1, ny + ' H1');
    assert.equal(db(/class="ad"/g, h), 1, ny + ' hirdetés');
    const app = elem(h, 'szApp');
    assert.ok(app, ny + ' #szApp');
    assert.ok(h.indexOf(HIRDETES) >= app.end, ny + ': a hirdetés a #szApp után áll');
    assert.equal(app.html.includes('class="ad"'), false, ny + ': hirdetés a munkaterületben');
    assert.ok(h.indexOf('<h1') < app.start, ny + ': a fejléc a szerkesztőablak előtt');
  }
});

t('🧩 a DOM-szerződés minden azonosítója pontosan egyszer (3 nyelven)', () => {
  for (const ny of NYELVEK) for (const id of SZERZODES) assert.equal(db(new RegExp('id="' + id + '"', 'g'), LAP[ny]), 1, ny + ': #' + id);
});

t('🧩 a szerződés részletei: állapot, fájlválasztó, állapotsor, rejtett elemek', () => {
  assert.ok(/<div[^>]*id="szApp"[^>]*data-allapot="ures"/.test(html), '#szApp data-allapot="ures" induláskor');
  assert.ok(/<input[^>]*type="file"[^>]*id="szFajl"[^>]*accept="video\/\*"|<input[^>]*id="szFajl"[^>]*type="file"[^>]*accept="video\/\*"/.test(html), '#szFajl input[type=file] accept="video/*"');
  assert.ok(/<button[^>]*id="szValassz"/.test(html), '#szValassz gomb');
  const all = html.match(/<[^>]*id="szAllapot"[^>]*>/)[0];
  assert.ok(all.includes('role="status"') && all.includes('aria-live="polite"'), '#szAllapot role=status aria-live=polite');
  assert.ok(/<[^>]*id="szAllapotSav"[^>]*role="progressbar"/.test(html), '#szAllapotSav role=progressbar');
  assert.ok(/<canvas[^>]*id="szVaszon"/.test(html), '#szVaszon canvas');
  for (const id of ['szUjFajlKerdes', 'szMegoszt', 'szInAppLetolt', 'szSugoPanel', 'szRav', 'vgHiany', 'vgInApp'])
    assert.ok(new RegExp('<[^>]*id="' + id + '"[^>]*\\shidden').test(html), '#' + id + ' alapból rejtett');
  assert.ok(elem(html, 'szInAppLetolt').html.includes(esc(vagoSzoveg('en').szerk.inAppLetolt)), '#szInAppLetolt szövege');
  assert.ok(elem(html, 'szHuzd').html.includes('id="szValassz"'), 'a nagy gomb az üres színpadon (#szHuzd) áll');
  // a régi betöltő a #vgApp-ot rejti hiányzó képességnél → a szerkesztőablak a #vgApp-on BELÜL
  const vgApp = elem(html, 'vgApp');
  assert.ok(vgApp && vgApp.html.includes('id="szApp"'), 'a #szApp a #vgApp burokban');
  assert.ok(/<button[^>]*id="szLetolt"[^>]*disabled/.test(html), 'a Letöltés fájl nélkül tiltva');
});

t('🧰 minden eszközhöz pontosan 2 button[data-eszk] (lista + ikonsor), látható felirattal + aria-label-lel + ikonnal, 3 nyelven', () => {
  for (const ny of NYELVEK) {
    const h = LAP[ny], e = vagoSzoveg(ny).szerk.eszk;
    for (const { id, alap } of ESZKOZOK) {
      const gombok = [...h.matchAll(new RegExp('<button[^>]*data-eszk="' + id + '"[^>]*>([\\s\\S]*?)</button>', 'g'))];
      assert.equal(gombok.length, 2, ny + ' ' + id + ': 2 gomb');
      for (const g of gombok) {
        const nyito = g[0].slice(0, g[0].indexOf('>') + 1);
        assert.ok(nyito.includes('aria-label="' + esc(e[id].nev) + '"'), ny + ' ' + id + ': aria-label');
        assert.ok(lathato(g[1]).includes(e[id].nev), ny + ' ' + id + ': látható felirat');
        assert.ok(/<svg[^>]*aria-hidden="true"/.test(g[1]) && g[1].includes('currentColor'), ny + ' ' + id + ': vonalas SVG-ikon');
        assert.ok(/class="sz-allapot"[^>]*>([^<]+)</.test(g[1]), ny + ' ' + id + ': .sz-allapot szöveg');
        assert.equal(g[1].match(/class="sz-allapot"[^>]*>([^<]+)</)[1], esc(e[id].opc[alap]), ny + ' ' + id + ': az alapállapot szövege');
      }
    }
    assert.ok(elem(h, 'szEszkozok').html.includes('data-eszk="csend"') && elem(h, 'szIkonsor').html.includes('data-eszk="csend"'), ny + ': lista + ikonsor');
  }
});

t('🎛️ panelenként a választósor: role=radiogroup, a gombok role=radio + data-opc az ESZKOZOK szerint, csak az alap aria-checked', () => {
  const panel = elem(html, 'szPanel').html;
  for (const { id, alap, opc } of ESZKOZOK) {
    const sec = panel.match(new RegExp('<section[^>]*data-panel="' + id + '"[\\s\\S]*?</section>'));
    assert.ok(sec, 'section[data-panel=' + id + ']');
    const val = sec[0].match(/<div[^>]*class="sz-valaszto"[^>]*role="radiogroup"[\s\S]*?<\/div>/);
    assert.ok(val, id + ': div.sz-valaszto[role=radiogroup]');
    const gomb = [...val[0].matchAll(/<button[^>]*role="radio"[^>]*data-opc="([^"]+)"[^>]*aria-checked="(true|false)"/g)];
    assert.deepEqual(gomb.map(g => g[1]), opc, id + ': opciók sorrendben');
    assert.deepEqual(gomb.filter(g => g[2] === 'true').map(g => g[1]), [alap], id + ': csak az alap kijelölt');
  }
  // alapból CSAK a csendvágás BE — semmi nem töltődik le kérés nélkül
  assert.deepEqual(ESZKOZOK.filter(e => e.alap !== 'ki').map(e => e.id), ['csend']);
});

t('💬 a Felirat panel: 3 fül, mondatlista, 3 stílus, 3 hely (lent/kozep/fent), nyelv-select, .srt, méret-sor', () => {
  const sec = elem(html, 'szPanel').html.match(/<section[^>]*data-panel="felirat"[\s\S]*?<\/section>/)[0];
  assert.deepEqual([...sec.matchAll(/<button[^>]*data-ful="([^"]+)"/g)].map(m => m[1]), ['szoveg', 'kinezet', 'nyelv']);
  for (const id of ['szMondatok', 'szStilus', 'szHely', 'szNyelv', 'szSrt', 'szMeret']) assert.ok(sec.includes('id="' + id + '"'), '#' + id + ' a Felirat panelben');
  assert.deepEqual([...elem(html, 'szStilus').html.matchAll(/data-stilus="([^"]+)"/g)].map(m => m[1]), ['klasszikus', 'doboz', 'nagy']);
  assert.deepEqual([...elem(html, 'szHely').html.matchAll(/data-hely="([^"]+)"/g)].map(m => m[1]), ['lent', 'kozep', 'fent']);
  assert.ok(/<select[^>]*id="szNyelv"/.test(html), '#szNyelv select');
  for (const v of ['auto', 'en', 'hu', 'es']) assert.ok(elem(html, 'szNyelv').html.includes('value="' + v + '"'), 'nyelv: ' + v);
});

t('🎧 a Zaj és a Hangszín panel: meghallgató gombok; 5 csúszka -12…+12 dB, 1-es lépés', () => {
  const zaj = elem(html, 'szPanel').html.match(/<section[^>]*data-panel="zaj"[\s\S]*?<\/section>/)[0];
  assert.ok(zaj.includes('id="szZajEredeti"') && zaj.includes('id="szZajSzurt"'));
  const eq = elem(html, 'szEqSajat').html;
  const r = [...eq.matchAll(/<input[^>]*type="range"[^>]*>/g)].map(m => m[0]);
  assert.equal(r.length, 5, '5 csúszka');
  for (const c of r) {
    assert.ok(c.includes('min="-' + EQ_MAX_DB + '"') && c.includes('max="' + EQ_MAX_DB + '"') && c.includes('step="1"'), 'tartomány: ' + c);
    assert.ok(/aria-label="[^"]+"/.test(c), 'csúszka felirata');
  }
});

// A régi lap betöltőjével azonos vm-próba (a videovago-oldal.test.js mintája)
function betoltoFuttat(kod, { hianyzik = null, ua = 'Mozilla/5.0 Chrome/131.0' } = {}) {
  const elemek = { vgHiany: { hidden: true, textContent: '', getAttribute: () => 'Betöltési hiba' }, vgApp: { hidden: false }, vgInApp: { hidden: true }, vgInAppTovabb: { onclick: null } };
  const win = { WebAssembly: {}, Worker: function () {}, VideoDecoder: function () {}, VideoEncoder: function () {}, AudioDecoder: function () {}, AudioEncoder: function () {}, navigator: { userAgent: ua } };
  if (hianyzik) delete win[hianyzik];
  const importok = [];
  const g = { window: win, document: { getElementById: id => elemek[id] }, Promise,
    Function: function () { return function (u) { importok.push(u); return new Promise(() => {}); }; }, console, setTimeout };
  g.self = g.globalThis = g;
  Object.assign(g, win);
  if (hianyzik) delete g[hianyzik];
  vm.runInNewContext(kod, g);
  return { elemek, importok };
}
t('🕰️ a beágyazott betöltő ES5 (nincs =>, let, const, ?., sablonszöveg), és a SZERK_VEZERLO-t tölti', () => {
  for (const ny of NYELVEK) {
    const b = betolto(LAP[ny]);
    assert.equal(b.length, 1, ny + ': egy beágyazott betöltő');
    const kod = b[0];
    assert.equal(kod.includes('=>'), false, '=>');
    assert.equal(/\blet\s/.test(kod), false, 'let');
    assert.equal(/\bconst\s/.test(kod), false, 'const');
    assert.equal(kod.includes('?.'), false, '?.');
    assert.equal(kod.includes('`'), false, 'sablon-szöveg');
    assert.doesNotThrow(() => new vm.Script(kod), 'érvényes szkript');
    assert.equal(kod, betoltoJs(SZERK_VEZERLO), ny + ': a közös betöltő');
    assert.equal(db(/<script[^>]*type="module"/g, LAP[ny]), 0, 'modult csak az import() tölt, a képesség-ellenőrzés után');
  }
  const r = betoltoFuttat(betolto(html)[0]);
  assert.deepEqual(r.importok, [SZERK_VEZERLO], 'a szerkesztő vezérlőjét tölti');
  const h = betoltoFuttat(betolto(html)[0], { hianyzik: 'VideoEncoder' });
  assert.equal(h.elemek.vgHiany.hidden, false, 'hiányzó képesség → #vgHiany');
  assert.equal(h.elemek.vgApp.hidden, true, 'hiányzó képesség → a szerkesztő rejtve');
  assert.equal(h.importok.length, 0);
  const fb = betoltoFuttat(betolto(html)[0], { ua: 'Mozilla/5.0 [FB_IAB/FB4A;FBAV/490.0.0.40.108;]' });
  assert.equal(fb.elemek.vgInApp.hidden, false, 'FB-app → a „nyisd meg a böngésződben” doboz');
  fb.elemek.vgInAppTovabb.onclick();
  assert.deepEqual(fb.importok, [SZERK_VEZERLO], 'a gomb után betölt');
});

t('♻️ a régi lap: a vagoHtml ugyanazt a betöltőt kapja a régi vezérlővel (betoltoJs kiemelés)', () => {
  const regi = vagoHtml(vagoSzoveg('en'), { lp: '', hirdetes: HIRDETES });
  assert.ok(regi.includes('<script>' + betoltoJs('/assets/free/vago/vago.js') + '</script>'));
  assert.equal(regi.includes('szerkeszto.js'), false);
  assert.equal(regi.includes('id="szApp"'), false);
});

t('🎨 a CSS: telefon-töréspont 1023 px, 100svh, max-height: 45%, asztali rács; nincs #5f8a76 / --accent a szerkesztő gombjain', () => {
  for (const ny of NYELVEK) assert.equal(db(/<style id="szCss">/g, LAP[ny]), 1, ny + ': egy beágyazott stíluslap');
  const c = css(html);
  assert.ok(c.includes('@media (max-width: 1023px)'), 'töréspont');
  assert.ok(c.includes('100svh'), '100svh');
  assert.ok(c.includes('max-height: 45%'), 'a felcsúszó lap legfeljebb 45%');
  assert.ok(c.includes('grid-template-columns: 240px 1fr 320px') && c.includes('grid-template-rows: 60px 1fr 168px'), 'asztali rács');
  assert.ok(c.includes('min(78vh, 760px)'), 'asztali magasság');
  assert.equal(/#5f8a76/i.test(c), false, 'a halvány #5f8a76 (fehér betűvel 3,9:1) tilos');
  assert.equal(/var\(--accent\b/.test(c), false, 'a lap --accent-je (#5f8a76) helyett a szerkesztő saját akcentusa');
  assert.ok(c.includes('#43705d') && c.includes('#6b6454'), 'a világos akcentus és halvány szöveg');
  assert.ok(/\[data-theme="dark"\] \.sz-[^{]*\{[^}]*#9a9388/.test(c) && /\[data-theme="dark"\] \.sz-[^{]*\{[^}]*#7fb39b/.test(c), 'sötét mód: [data-theme="dark"] .sz-… halvány + akcentus-szöveg');
  assert.ok(/max-width: 100%/.test(c) && /max-height: 100%/.test(c) && /object-fit: contain/.test(c), 'a canvas kifér');
  assert.ok(/min-height: 44px/.test(c), 'érintési cél ≥ 44 px');
});

/** A telefonos media query törzse (megjegyzések nélkül), és egy szabály deklarációi benne, pontos szelektor szerint. */
function telefonCss() {
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, '');
  const i = c.indexOf('@media (max-width: 1023px) {');
  let mely = 0;
  for (let j = c.indexOf('{', i); j < c.length; j++) {
    if (c[j] === '{') mely++;
    else if (c[j] === '}' && --mely === 0) return { torzs: c.slice(c.indexOf('{', i) + 1, j), kivul: c.slice(0, i) + c.slice(j + 1) };
  }
  throw new Error('nincs telefonos media query');
}
const szabaly = (c, szelektor) => [...c.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => m[1].split(',').some(x => x.trim() === szelektor)).map(m => m[2]).join(' ');

// 🐛 12-19 (átnézés): telefonon a magyar Hangszín panel „Ki” gombja 44 px-nél keskenyebb volt.
t('👆 a választógombok magassága ÉS szélessége is ≥ 44 px', () => {
  const v = szabaly(css(html).replace(/\/\*[\s\S]*?\*\//g, ''), '.sz-valaszto button');
  assert.ok(/min-height: 44px/.test(v) && /min-width: 44px/.test(v), v);
});

// 🐛 12-19 (átnézés, Chrome-ban mérve): 390×660-on nyitott lapnál a .sz-szinpad a saját tartalma ALÁ zsugorodott
// (min-height: 0), a tartalma kilógott, és az idősáv a ▶ gombra festett (a közepén az elementFromPoint = #szIdosav).
t('🎚️ minden csúszkának látható dB-értéke van (a felolvasó a csúszkától kapja); telefonon 44 px magas, és a Hz nem veszi el a helyét', () => {
  for (const ny of NYELVEK) {
    const eq = elem(LAP[ny], 'szEqSajat').html;
    assert.equal(db(/<b class="sz-eq-db" aria-hidden="true">0 dB<\/b>/g, eq), 5, ny);
  }
  const { torzs } = telefonCss();
  assert.ok(/height: 44px/.test(szabaly(torzs, '.sz-eq-sav input')));
  assert.ok(/display: none/.test(szabaly(torzs, '.sz-eq-sav small')));
  assert.ok(css(html).includes('.sz-hallgat button[aria-pressed="true"]'), 'látszik, melyik részlet szól');
});

t('📱 telefonon a színpad nem mehet a tartalma alá (a ▶ mindig szabad): csak a panel zsugorodik és görget', () => {
  const { torzs } = telefonCss();
  const szinpad = szabaly(torzs, '.sz-szinpad');
  assert.ok(/min-height: min-content/.test(szinpad), '.sz-szinpad { min-height: min-content } a telefonos blokkban');
  assert.equal(/min-height: 0/.test(szinpad), false, 'a színpad nem zsugorodhat nullára');
  assert.ok(/min-height: 120px/.test(szabaly(torzs, '.sz-video')), 'a videó legalább 120 px');
  const panel = szabaly(torzs, '.sz-panel');
  assert.ok(/flex: 0 1 auto/.test(panel) && /max-height: 45%/.test(panel), 'a panel zsugorodik, legfeljebb 45%');
  const alap = szabaly(telefonCss().kivul, '.sz-panel');
  assert.ok(/min-height: 0/.test(alap) && /overflow: auto/.test(alap), 'a panel görgethető');
  for (const s of ['.sz-idosav', '.sz-ikonsor', '.sz-fej']) assert.ok(/flex: none/.test(szabaly(torzs, s)), s + ' nem zsugorodik');
  for (const s of ['.sz-kerdes', '.sz-sugo']) assert.ok(/position: absolute/.test(szabaly(torzs, s)), s + ' a színpad fölött lebeg (a sorban állva kitolná az ikonsort)');
});

t('📱 kevés helynél a rávezető sáv enged (nyitott lapnál, alacsony kijelzőn), fekvő telefonon a szerkesztő nem megy 560 px alá', () => {
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/@media \(max-width: 1023px\) and \(max-height: 760px\) \{\s*#szApp:has\(#szPanel\[data-lap="nyitott"\]\) \.sz-rav \{ display: none; \}\s*\}/.test(c), 'nyitott lapnál a .sz-rav rejtve');
  const kesz = szabaly(telefonCss().torzs, '#szApp[data-allapot="kesz"]');
  assert.ok(/height: 100svh/.test(kesz) && /min-height: 560px/.test(kesz), 'legalább 560 px (alatta a lap görög, az ikonsor nem vágódik le)');
});

// 🐛 12-19 (átnézés): a kész szerkesztő z-index: 95-je a NYITOTT telefonos menüt is eltakarta (.navbar z-index: 90).
t('📱 a nyitott telefonos menü a szerkesztő fölött van (.navbar.navbar--open), csak a telefonos blokkban', () => {
  const { torzs, kivul } = telefonCss();
  const z = s => Number((s.match(/z-index: (\d+)/) || [])[1]);
  const app = z(szabaly(torzs, '#szApp[data-allapot="kesz"]')), menu = z(szabaly(torzs, '.navbar.navbar--open'));
  assert.ok(menu > app, `nyitott menü (${menu}) > szerkesztő (${app})`);
  assert.equal(kivul.includes('.navbar'), false, 'asztalon a fejléchez nem nyúl');
  // a szerkesztő a CSUKOTT fejléc fölött marad; a kereső-réteg (200) mindkettő fölött; a nyitott állapot osztálya a közös kódé
  const stilus = readFileSync(join(ROOT, 'website', 'assets', 'style.css'), 'utf-8');
  const fejlec = Number(stilus.match(/\.navbar \{[^}]*?z-index: (\d+)/)[1]);
  assert.ok(app > fejlec, `szerkesztő (${app}) > csukott fejléc (${fejlec})`);
  assert.ok(menu < Number(stilus.match(/\.search-overlay \{[^}]*?z-index: (\d+)/)[1]), 'a kereső-réteg alatt');
  assert.ok(readFileSync(join(ROOT, 'website', 'assets', 'app.js'), 'utf-8').includes("navbar.classList.toggle('navbar--open'"), 'a menü nyitott osztálya: navbar--open');
});

t('🌗 a szerkesztő színpárjai ≥ 4,5:1 (WCAG AA), világos és sötét módban', () => {
  const VIL = { card: '#fbf9f4', paper: '#f2ede4' }, SOT = { card: '#201d16', paper: '#17150f', p2: '#262219' };
  const parok = [
    ['fehér betű az akcentuson', '#ffffff', '#43705d'],
    ['akcentus-szöveg a kártyán (kijelölt opció)', '#43705d', VIL.card],
    ['akcentus-szöveg a papíron', '#43705d', VIL.paper],
    ['halvány szöveg a kártyán', '#6b6454', VIL.card],
    ['halvány szöveg a papíron', '#6b6454', VIL.paper],
    ['halvány szöveg a paper-2-n', '#6b6454', '#eae3d6'],
    ['felirat-csempe', '#ffffff', '#1b1b1b'],
    ...Object.entries(SOT).flatMap(([n, b]) => [['sötét halvány / ' + n, '#9a9388', b], ['sötét akcentus-szöveg / ' + n, '#7fb39b', b]])
  ];
  for (const [nev, a, b] of parok) assert.ok(kontraszt(a, b) >= 4.5, `${nev}: ${kontraszt(a, b).toFixed(2)}:1`);
  // a világos akcentus-szöveg a paper-2-n csak 4,43:1 → ott a CSS nem használhatja
  assert.equal(/background: var\(--paper-2\)[^}]*color: var\(--sz-akc-szoveg\)/.test(css(html)), false);
});

t('🌐 hu/es lapon nincs angol mondat (a videovago-oldal.test.js kivétel-listájával), és egyetlen angol szerk-szöveg sem szivárog át', () => {
  const KIVETEL = ['MP4', 'SRT', 'Whisper', 'Mediabunny', 'transformers.js', 'MPL-2.0', 'Apache-2.0', 'MIT'];
  const TILTOTT_ANGOL = /\b(the|your|and|video cutter|download|captions|share)\b/i;
  const kivetelNelkul = s => KIVETEL.reduce((a, k) => a.split(k).join(''), s);
  const levelek = (o, ut = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object') ? levelek(v, ut + k + '.') : (typeof v === 'string' ? [[ut + k, v]] : []));
  const enLevel = levelek(vagoSzoveg('en').szerk).map(([, v]) => v).filter(v => /\p{L}{3}/u.test(v) && !/^\{/.test(v));
  for (const ny of ['hu', 'es']) {
    const h = LAP[ny];
    const szoveg = kivetelNelkul(lathato(h));
    const m = szoveg.match(TILTOTT_ANGOL);
    assert.equal(m, null, ny + ': angol szó a lapon: „' + (m && szoveg.slice(Math.max(0, m.index - 40), m.index + 40)) + '”');
    const json = JSON.parse(h.match(/<script type="application\/json" id="szSz">([\s\S]*?)<\/script>/)[1]);
    for (const [ut, v] of levelek(json)) assert.equal(TILTOTT_ANGOL.test(kivetelNelkul(v)), false, ny + ' #szSz ' + ut + ': „' + v + '”');
    const sajat = new Set(levelek(vagoSzoveg(ny).szerk).map(([, v]) => v));
    // egész szóként (a „Text” a spanyol „Texto”-ban nem találat)
    const egeszSzo = v => new RegExp('(?<![\\p{L}])' + v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'u');
    for (const v of enLevel) if (!sajat.has(v)) assert.equal(egeszSzo(v).test(lathato(h)), false, ny + ': angol szerk-szöveg a lapon: „' + v + '”');
  }
});

t('📜 az MI-jelölés és az ígéret szó szerint; nincs ár, összehasonlítás, lájk-kérés, COOP/COEP, tárolás', () => {
  for (const ny of NYELVEK) {
    const h = LAP[ny], v = vagoSzoveg(ny).vago;
    assert.ok(h.includes(esc(v.ai)), ny + ' MI-jelölés: ' + v.ai);
    assert.ok(h.includes(esc(v.promise)), ny + ' ígéret');
    assert.equal(/Cross-Origin-/i.test(h), false, ny + ': COOP/COEP');
    assert.equal(/localStorage|sessionStorage|indexedDB/.test(h), false, ny + ': tárolás');
    const l = lathato(h);
    assert.equal(/[$€£]|\bUSD\b|price|precio|(?<![\p{L}])ár(?![\p{L}])/u.test(l), false, ny + ': ár');
    assert.equal(/\b(better than|vs\.?|versus|jobb mint|mejor que)\b/i.test(l), false, ny + ': összehasonlítás');
    assert.equal(/like and share|please share|lájkol|sígueme/i.test(l), false, ny + ': lájk-kérés');
  }
  assert.ok(LAP.en.includes('Captions are made by AI — check them before you download.'));
  assert.ok(LAP.hu.includes('A feliratot MI készíti — letöltés előtt ellenőrizd.'));
});

t('🧾 a #szSz JSON: érvényes, nincs benne nyers „<”, benne a szerk-szövegek és a vezérlőnek kellő vago-részek', () => {
  for (const ny of NYELVEK) {
    const nyers = LAP[ny].match(/<script type="application\/json" id="szSz">([\s\S]*?)<\/script>/)[1];
    assert.equal(nyers.includes('<'), false, ny + ': nyers < a JSON-ban');
    const j = JSON.parse(nyers);
    const sz = vagoSzoveg(ny);
    assert.deepEqual(j.szerk, sz.szerk, ny + ': a teljes szerk');
    assert.equal(j.szerk.eszk.eq.hibaHossz, sz.szerk.eszk.eq.hibaHossz, ny + ': EQ-hibaüzenet (Task 8)');
    for (const x of [j.szerk.eloHang, j.szerk.eszk.zaj.hallgatHiba]) assert.ok(x && x.length > 20, ny + ': az előnézet hanghibáinak szövege');
    for (const k of ['fazis', 'hibak', 'nyelvAlap', 'modellInfo', 'nincsMegoszt', 'srt', 'tartsd', 'vagdKi']) assert.deepEqual(j.vago[k], sz.vago[k], ny + ': vago.' + k);
    assert.equal(j.lp, ny === 'en' ? '' : '/' + ny);
  }
});

t('🎚️ a hangszín kimaradásának szövege bekapcsolt Zajnál is igaz: „hangszín nélkül”, nem „eredeti hanggal” (a fájl a szűrt hangot kapja)', () => {
  const nelkul = { en: /without/, hu: /hangszín nélkül/, es: /\bsin\b/ };
  for (const ny of NYELVEK) for (const k of ['hibaHossz', 'hibaHiba']) {
    const x = vagoSzoveg(ny).szerk.eszk.eq[k];
    assert.ok(nelkul[ny].test(x), ny + ' ' + k + ': ' + x); assert.equal(/original|eredeti/i.test(x), false, ny + ' ' + k);
  }
});

t('🔣 a futás közben kitöltendő helyőrzők ({p}, {n}, {a}, {b}, {mb}) nem látszanak nyersen a lapon', () => {
  for (const ny of NYELVEK) assert.equal(/\{(p|n|a|b|mb)\}/.test(lathato(LAP[ny])), false, ny);
});

t('🔢 a rávezető sáv lépései a szövegből (szám benne van) — nincs külön számjelvény', () => {
  for (const ny of NYELVEK) {
    const rav = elem(LAP[ny], 'szRav').html, sz = vagoSzoveg(ny).szerk;
    for (const k of ['rav1', 'rav2', 'rav3', 'ravBezar']) assert.ok(rav.includes(esc(sz[k])), ny + ' ' + k);
    assert.equal(/fx-num|sz-szam/.test(rav), false, ny + ': külön számjelvény');
  }
});

// ===== a build-bekötés (forrás-vizsgálat, mint a videovago-oldal.test.js) =====
const BUILD = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8').replace(/\r\n/g, '\n');
t('🔌 a build: SZERKESZTO_BE ? szerkesztoHtml : vagoHtml, a cím/meta/név BE esetén a sz.szerk-ből', () => {
  assert.ok(/import \{[^}]*SZERKESZTO_BE[^}]*szerkesztoHtml[^}]*\} from '\.\.\/core\/szerkeszto-oldal\.js'|import \{[^}]*szerkesztoHtml[^}]*SZERKESZTO_BE[^}]*\} from '\.\.\/core\/szerkeszto-oldal\.js'/.test(BUILD), 'import');
  const fv = BUILD.slice(BUILD.indexOf('function buildVideoCutterPage()'), BUILD.indexOf('function buildCreatorsPage()'));
  assert.ok(fv.length > 0, 'buildVideoCutterPage');
  assert.ok(/SZERKESZTO_BE\s*\?\s*szerkesztoHtml\(sz,/.test(fv) && /:\s*vagoHtml\(sz,/.test(fv), 'a kapcsoló választ a két lap között');
  assert.ok(/SZERKESZTO_BE\s*\?\s*sz\.szerk\.title/.test(fv) && /SZERKESZTO_BE\s*\?\s*sz\.szerk\.meta/.test(fv), 'cím + meta a sz.szerk-ből');
  assert.ok(/eszkozJsonLd\(nev,/.test(fv) && /SZERKESZTO_BE\s*\?[^\n]*sz\.szerk/.test(fv), 'a JSON-LD név is');
});

await Promise.all(jobb);
if (hiba) { console.log(`\n❌ szerkeszto-oldal.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-oldal.test: mind rendben');
