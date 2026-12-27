// 🪟 Szerkesztőablak — az új /video-cutter lap HTML + CSS tesztjei (2026-12-17, Task 5). Ingyenes, hálózat nélküli.
// MIÉRT: a user 12-17: a régi vágó „bántja a szememet”, kezdőknek nem használható → szerkesztőablak; a lap a
// SZERKESZTO_BE kapcsoló mögött áll (KI = a régi lap változatlanul). A Task 6–8 vezérlője a DOM-szerződésre épül.
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 5)
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { VIDEO_HATTER_BE, SZERKESZTO_BE, SZERK_VEZERLO, ESZKOZOK, ESZK_SZIN, ESZK_RA, SZINPAD, CSIK_SZIN, szerkesztoHtml } from './szerkeszto-oldal.js';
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
  'szHuzd', 'vgHiany', 'vgInApp', 'vgInAppTovabb', 'szSz', 'szTeljesKi', 'szTeljesBe', 'szTeljesKep',   // + a teljes nézet gombjai (12-21)
  'szVag', 'szDuplaz', 'szTorol', 'szBalra', 'szJobbra', 'szCsikTipp', 'szKeszHossz'];   // + a darabos csík (12-24)

console.log('\n🧪 szerkeszto-oldal');

t('🔓 a kapcsoló BE (a user 12-25-i „igen, élesítsd!”-jére; kikapcsolni csak user-döntéssel); a vezérlő útvonala és az eszközlista a terv szerinti', () => {
  assert.equal(SZERKESZTO_BE, true);
  assert.equal(SZERK_VEZERLO, '/assets/free/vago/szerkeszto.js');
  assert.deepEqual(ESZKOZOK, [
    { id: 'csend', alap: 'ki', opc: ['ki', 'enyhe', 'kozepes', 'eros'] },
    { id: 'felirat', alap: 'ki', opc: ['ki', 'beegetve', 'srt'] },
    { id: 'zaj', alap: 'ki', opc: ['ki', 'be'] },
    { id: 'eq', alap: 'ki', opc: ['ki', 'tiszta', 'mely', 'sajat'] },
    { id: 'zene', alap: 'ki', opc: ['ki', 'be'] },
    { id: 'kep', alap: 'ki', opc: ['ki', 'auto', 'sajat'] }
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
  assert.deepEqual(ESZKOZOK.filter(e => e.alap !== 'ki').map(e => e.id), []);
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

t('🎨 a CSS: telefon-töréspont 1023 px, 100svh, max-height: 38%, asztali rács; nincs #5f8a76 / --accent a szerkesztő gombjain', () => {
  for (const ny of NYELVEK) assert.equal(db(/<style id="szCss">/g, LAP[ny]), 1, ny + ': egy beágyazott stíluslap');
  const c = css(html);
  assert.ok(c.includes('@media (max-width: 1023px)'), 'töréspont');
  assert.ok(c.includes('100svh'), '100svh');
  assert.ok(c.includes('max-height: 38%'), 'a felcsúszó lap legfeljebb 38% (12-27, dizájn-kör 2: a videóé a nagyobb rész)');
  assert.ok(c.includes('grid-template-columns: 240px 1fr 320px') && c.includes('grid-template-rows: 60px 1fr 214px'), 'asztali rács');
  assert.ok(c.includes('min(78vh, 760px)'), 'asztali magasság');
  assert.equal(/#5f8a76/i.test(c), false, 'a halvány #5f8a76 (fehér betűvel 3,9:1) tilos');
  assert.equal(/var\(--accent\b/.test(c), false, 'a lap --accent-je (#5f8a76) helyett a szerkesztő saját akcentusa');
  assert.ok(c.includes('#43705d') && c.includes('#6b6454'), 'a világos akcentus és halvány szöveg');
  assert.ok(/\[data-theme="dark"\] \.sz-[^{]*\{[^}]*#9a9388/.test(c) && /\[data-theme="dark"\] \.sz-[^{]*\{[^}]*#7fb39b/.test(c), 'sötét mód: [data-theme="dark"] .sz-… halvány + akcentus-szöveg');
  assert.ok(/\.sz-video canvas \{[^}]*width: 100%; height: 100%; object-fit: contain/.test(c), 'a canvas kifér');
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
  assert.ok(/flex: 0 1 auto/.test(panel) && /max-height: 38%/.test(panel), 'a panel zsugorodik, legfeljebb 38%');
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

// ── DIZÁJN-KÖR 1 (2026-12-21): a user az előnézetre: „az ikonok … nagyon gagyi! kéne jobb dizájn!” → a jóváhagyott „D” minta
// (.superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/dizajn-D-minta.html): új ikon + eszközszín + mini-előkép.
// A minta ikon-rajzai SZÓ SZERINT (a minta-fájl nincs a repóban, ezért itt rögzítve):
const BUILD = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8').replace(/\r\n/g, '\n');
const MINTA_IKON = {
  csend: ['M3 9.5v5M6 7v10M9 10v4', 'M15 8v8M18 10.5v3M21 9v6', 'M12 4v2.2M12 10.9v2.2M12 17.8V20'],
  felirat: ['<rect x="2.8" y="4.5" width="18.4" height="15" rx="3.2"/>', 'M7 12.5h6.5M15.8 12.5H17M7 16h3M12.3 16H17'],
  zaj: ['M3 10.5v3M6.5 8v8M10 5.5v13M13.5 9v6', 'M18.5 3.8l.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z', 'M18 14.5v4'],
  eq: ['M6 3.5v6M6 14.5v6M12 3.5v1.5M12 9.5v11M18 3.5v8.5M18 16.5v4', '<circle cx="6" cy="12" r="2.4"/>', '<circle cx="12" cy="7.2" r="2.4"/>', '<circle cx="18" cy="14.2" r="2.4"/>'],
  zene: ['M9 17.6V6l10.5-2.4v11.7M9 9.9l10.5-2.4', '<circle cx="6.4" cy="17.6" r="2.6"/>', '<circle cx="16.9" cy="15.3" r="2.6"/>'],
  kep: ['<circle cx="12" cy="12" r="4.4"/>', 'M12 7.6a4.4 4.4 0 010 8.8z']   // 12-24 (2. kör): ugyanaz a rács és vonal, saját rajz
};
// …és a mini-előképek jellegzetes részei (a minta .D szakaszából)
const MINTA_KEP = {
  csend: ['class="sz-kep-vag"', 'M8 20v6M13 15v16M18 18v10M23 21v4', 'M51 17v12M56 13v20M61 19v8M66 21v4'],
  felirat: ['<rect x="19" y="26" width="23" height="5" rx="2.5" fill="currentColor"/>', '<rect x="25" y="33" width="24" height="3.6" rx="1.8" fill="currentColor" opacity=".55"/>'],
  zaj: ['M6 21v4M9 18v9M12 20v6M15 16v13M18 19v7M21 17v11M24 20v5M27 18v9M30 21v4', 'M42 21v4M48 14v18M54 18v10M60 12v22M66 20v6', 'M33.5 23h4.5m-2-2.2 2.2 2.2-2.2 2.2'],
  eq: ['<rect x="33" y="12" width="7" height="26" rx="2" opacity=".35"/>', 'M14.5 24C21 14 28 12 36.5 12S50 15 58.5 26'],
  zene: ['M9 14v4M15 10v12M21 13v6M27 8v16M33 12v8M39 14v4M45 9v14M51 12v8M57 14v4M63 11v10', 'M7 40l10-9h40l10 9z'],
  kep: ['<circle cx="16" cy="14" r="4"/>', 'M40 38l11-14 7 8 5-5 5 5v6z', 'M37 7v32']
};
// a régi (gagyinak ítélt) ikonok egy-egy jellegzetes darabja — ezek nem jöhetnek vissza
const REGI_IKON = ['M20 4L8.1 15.9', 'M10 10.5a2 2 0 100 3', 'M3 12h2l2-5 3 10 3-8 2 6 2-3h4', 'M6 4v6M6 14v6M12 4v2M12 10v10'];
const MINTA_SZIN = { csend: ['#a07a2c', '#d2ad62'], felirat: ['#4f6f93', '#8fb0d4'], zaj: ['#7d5d87', '#bb9bc4'], eq: ['#a85c3e', '#dc8f6f'], zene: ['#a24e76', '#dc93b4'], kep: ['#2f7d86', '#74bcc4'] };
/** color-mix(in srgb, a p, b) — a böngésző gamma-kódolt sRGB-keverése, #rrggbb-re kerekítve. */
const keverd = (a, b, p) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * p + parseInt(b.slice(i, i + 2), 16) * (1 - p)).toString(16).padStart(2, '0')).join('');

t('🎨 dizájn 1: minden eszköz a „D” minta szerinti ikont kapja — telefonos ikonsor, panel-fej, bemutató-kártya; a régi rajz sehol, 3 nyelven', () => {
  for (const ny of NYELVEK) {
    const h = LAP[ny];
    for (const { id } of ESZKOZOK) {
      const ib = h.match(new RegExp('<button[^>]*class="sz-ib[^"]*"[^>]*data-eszk="' + id + '"[\\s\\S]*?</button>'))[0];
      const fej = h.match(new RegExp('<h2 class="sz-p-fej" id="szP-' + id + '">[\\s\\S]*?</h2>'))[0];
      const akta = h.match(new RegExp('<li class="sz-t-' + id + '"[^>]*>[\\s\\S]*?</li>'));
      assert.ok(akta, ny + ' ' + id + ': a bemutató-kártya sora az eszköz színosztályával');
      for (const [hol, darab] of [['ikonsor', ib], ['panel-fej', fej], ['bemutató', akta[0]]]) {
        assert.ok(/<svg class="sz-i sz-i--e"[^>]*aria-hidden="true"/.test(darab), `${ny} ${id} ${hol}: eszköz-ikon (.sz-i--e)`);
        for (const d of MINTA_IKON[id]) assert.ok(darab.includes(d), `${ny} ${id} ${hol}: a minta rajza (${d})`);
      }
    }
    for (const r of REGI_IKON) assert.equal(h.includes(r), false, ny + ': a régi ikon-rajz eltűnt (' + r + ')');
  }
  const c = css(html);
  assert.ok(/svg\.sz-i--e \{[^}]*width: 25px; height: 25px; stroke-width: 1\.75;/.test(c), 'az eszköz-ikon 25 px, vonal 1,75 (a minta)');
  assert.ok(/svg\.sz-i \{[^}]*stroke-linecap: round; stroke-linejoin: round;/.test(c), 'kerek végek');
});

t('🖼️ dizájn 1: asztalon a lista-sorban a 80×50-es mini-előkép (nem ikon-négyzet), a ✓ megmaradt; a Csendek csíkozása = az idősáv kivágott része', () => {
  for (const ny of NYELVEK) {
    const lista = elem(LAP[ny], 'szEszkozok').html;
    for (const { id } of ESZKOZOK) {
      const g = lista.match(new RegExp('<button[^>]*data-eszk="' + id + '"[^>]*>([\\s\\S]*?)</button>'));
      assert.ok(/class="sz-eszk sz-t-/.test(g[0]), ny + ' ' + id + ': a sor az eszköz színosztályával');
      assert.ok(g[1].startsWith('<span class="sz-kep">'), ny + ' ' + id + ': mini-előkép a sor elején');
      assert.equal(g[1].includes('class="sz-ik"'), false, ny + ' ' + id + ': nincs ikon-négyzet a listában');
      assert.ok(g[1].includes('<svg class="sz-kep-svg" viewBox="0 0 74 46" aria-hidden="true"'), ny + ' ' + id + ': az előkép SVG-je a minta vásznán');
      for (const d of MINTA_KEP[id]) assert.ok(g[1].includes(d), `${ny} ${id}: az előkép rajza (${d})`);
      assert.ok(/<span class="sz-kep">[\s\S]*<span class="sz-pipa" aria-hidden="true">✓<\/span><\/span>/.test(g[1]), ny + ' ' + id + ': a ✓ (BE jel) az előkép sarkán');
    }
  }
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(/width: 80px; height: 50px;/.test(szabaly(c, '.sz-kep')), 'az előkép 80×50');
  // UGYANAZ a csíkozás, mint az idősáv kivágott részén (idosav.js) — ha ott változik, itt is kell
  const idosav = readFileSync(join(ROOT, 'website', 'assets', 'free', 'vago', 'idosav.js'), 'utf-8');
  const ids = szabaly(idosav.match(/const CSS = `([\s\S]*?)`;/)[1], '.ids-vag i');
  const hatter = s => (s.match(/background: repeating-linear-gradient\([^;]*\);/) || [''])[0];
  assert.ok(hatter(ids), 'az idősáv csíkozása megtalálva');
  assert.equal(hatter(szabaly(c, '.sz-kep-vag')), hatter(ids), 'a csíkozás bájtra egyezik');
  for (const d of ['border: 1px solid var(--line-strong);', 'border-radius: 3px;']) assert.ok(szabaly(c, '.sz-kep-vag').includes(d) && ids.includes(d), 'a keret is egyezik: ' + d);
  // kijelölt sor és BE eszköz: telt eszközszín (a minta .esz[aria-pressed=true] / .be)
  assert.ok(/color: var\(--sz-c\)/.test(szabaly(c, '.sz-eszk[data-be] .sz-kep')) && szabaly(c, '.sz-eszk[aria-expanded="true"] .sz-kep') === szabaly(c, '.sz-eszk[data-be] .sz-kep'), 'BE és kijelölt előkép: telt szín');
  assert.ok(/var\(--sz-c\) 9%/.test(szabaly(c, '.sz-eszk[aria-expanded="true"]')), 'a kijelölt sor az eszköz színével árnyalva');
  assert.ok(/display: grid/.test(szabaly(c, '[data-be] .sz-pipa')), 'a ✓ a BE eszközön látszik');
});

t('🌈 dizájn 1: eszközszínek a minta értékeivel (világos + sötét), CSAK az eszköz saját elemein; az akcentus (Letöltés, ▶) marad', () => {
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [id, [vil, sot]] of Object.entries(MINTA_SZIN)) {
    assert.equal(ESZK_SZIN[id].vil, vil, id + ': világos szín = minta');
    assert.equal(ESZK_SZIN[id].sot, sot, id + ': sötét szín = minta');
    assert.ok(szabaly(c, '.sz-t-' + id).includes('--sz-c: ' + vil + ';'), id + ': .sz-t-' + id + ' világos --sz-c');
    assert.ok(szabaly(c, '[data-theme="dark"] .sz-t-' + id).includes('--sz-c: ' + sot + ';'), id + ': sötét --sz-c');
    for (const ny of NYELVEK) assert.ok(LAP[ny].includes('<section class="sz-p sz-t-' + id + '"'), ny + ' ' + id + ': a panel az eszköz színosztályával');
  }
  assert.deepEqual(Object.keys(ESZK_SZIN), ESZKOZOK.map(e => e.id), 'minden eszköznek van színe');
  // a panel feje: telt csempe az eszköz színében, rajta a „rá” szín (fehér / sötétben sötét)
  assert.ok(/background: var\(--sz-c\); color: var\(--sz-c-ra\)/.test(szabaly(c, '.sz-p-ik')), 'panel-fej: telt színes csempe');
  assert.ok(/width: 42px; height: 42px; border-radius: 12px/.test(szabaly(c, '.sz-p-ik')), 'panel-fej csempe 42 px, 12 px-es sarok (a minta)');
  // a SZÖVEG mindig a szöveg-változatot kapja; a nyers --sz-c csak felületen/ikonon szín
  const szovegben = [...c.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => /(^|[;\s])color: var\(--sz-c\)/.test(m[2])).flatMap(m => m[1].split(',').map(x => x.trim()));
  const IKONON = ['.sz-eszk[aria-expanded="true"] .sz-kep', '.sz-eszk[data-be] .sz-kep', '.sz-ik'];
  for (const s of szovegben) assert.ok(IKONON.includes(s), 'a nyers eszközszín csak ikon/előkép színe lehet, szöveg nem: ' + s);
  // 12-25: telt címke; a --sz-c-ra / --sz-c-szoveg kontrasztját (≥ 4,5:1) lent a ✓ sora számolja
  assert.ok(/background: var\(--sz-c-szoveg\); color: var\(--sz-c-ra\)/.test(szabaly(c, '[data-be] .sz-allapot')), 'a BE eszköz állapota („Közepes”) telt címke');
  assert.ok(c.includes('.sz-ib[aria-expanded="true"]:not([data-be]) .sz-allapot'), 'a megnyitott BE eszköznél ne olvadjon a szöveg a címkébe');
  assert.ok(/color: var\(--sz-c-szoveg\)/.test(szabaly(c, '.sz-valaszto button[aria-checked="true"]')), 'a választó kijelölt gombja az eszköz szöveg-színével');
  assert.ok(/color: var\(--ink\)/.test(szabaly(c, '.sz-valaszto button[data-opc="ki"][aria-checked="true"]')), 'a kijelölt „Ki” marad ink');
  // az akcentus máshol változatlan
  assert.ok(/background: var\(--sz-akc\)/.test(szabaly(c, '.sz-gomb--fo')) && /background: var\(--sz-akc\)/.test(szabaly(c, '.sz-play')), 'Letöltés és ▶: akcentus');
  for (const s of ['.sz-gomb--fo', '.sz-play', '.sz-sav > i', '.sz-fulek button[aria-selected="true"]', '.sz-hely button[aria-pressed="true"]', '.sz-csempe[aria-pressed="true"]']) {
    assert.equal(/--sz-c\b/.test(szabaly(c, s)), false, s + ': nem kap eszközszínt');
  }
});

t('📱 dizájn 1: telefonon az alsó ikonsor a minta ikonjaival; a kijelölt ikon + felirat az eszköz színében (felirat a szöveg-változattal)', () => {
  const tel = css(html).replace(/\/\*[\s\S]*?\*\//g, '').match(/@media \(max-width: 1023px\) \{([\s\S]*?)\n\}/)[1];
  assert.ok(/var\(--sz-c\) 55%/.test(szabaly(tel, '.sz-ib[aria-expanded="true"] .sz-ik')), 'a kijelölt ikon-csempe kerete az eszköz színében');
  const felirat = szabaly(tel, '.sz-ib[aria-expanded="true"] .sz-eszk-sz b');
  assert.ok(/color: var\(--sz-c-szoveg\)/.test(felirat) && felirat === szabaly(tel, '.sz-ib[aria-expanded="true"]:not([data-be]) .sz-allapot'), 'a kijelölt felirat + állapot a szöveg-színben');
  assert.ok(/min-height: 44px/.test(szabaly(tel, '.sz-ib')), 'az ikon-gomb érintési célja ≥ 44 px marad');
  for (const ny of NYELVEK) assert.equal(db(/class="sz-ib sz-t-(csend|felirat|zaj|eq|zene|kep)"/g, elem(LAP[ny], 'szIkonsor').html), ESZKOZOK.length, ny + ': eszközönként egy színes ikon-gomb');
});

t('🌗 dizájn 1: az eszközszínek szöveg-párjai ≥ 4,5:1 minden háttéren (világos + sötét), a telt csempén az ikon ≥ 3:1', () => {
  const VIL = { kártya: '#fbf9f4', 'paper-2': '#eae3d6', papír: '#f2ede4' }, SOT = { kártya: '#201d16', 'paper-2': '#262219', papír: '#17150f' };
  for (const [id, sz] of Object.entries(ESZK_SZIN)) {
    for (const [mod, T, felulet, szoveg, ra] of [['világos', VIL, sz.vil, sz.vilSz, ESZK_RA.vil], ['sötét', SOT, sz.sot, sz.sotSz, ESZK_RA.sot]]) {
      // a szöveg a kártyán (választó, telefonos ikonsor), paper-2-n (lista hover), papíron, és a 9 / 16 %-os árnyalaton (kijelölt sor)
      const hatterek = { ...T, '9% árnyalat': keverd(felulet, T.kártya, 0.09), '16% árnyalat': keverd(felulet, T.kártya, 0.16) };
      for (const [hn, h] of Object.entries(hatterek)) {
        const k = kontraszt(szoveg, h);
        assert.ok(k >= 4.5, `${id} ${mod}: szöveg ${szoveg} / ${hn} ${h} = ${k.toFixed(2)}:1`);
      }
      // a ✓ jel: a szöveg-színű korongon a „rá” szín (szöveg-jel → 4,5)
      assert.ok(kontraszt(ra, szoveg) >= 4.5, `${id} ${mod}: ✓ ${ra} / ${szoveg} = ${kontraszt(ra, szoveg).toFixed(2)}:1`);
      // telt csempén (panel-fej, BE ikon) az ikon nem szöveg: WCAG 1.4.11 → ≥ 3:1
      assert.ok(kontraszt(ra, felulet) >= 3, `${id} ${mod}: ikon ${ra} / csempe ${felulet} = ${kontraszt(ra, felulet).toFixed(2)}:1`);
    }
  }
  // a ✓ korongja a szöveg-változat (nem a nyers felület-szín, ami fehérrel csak 3,95:1 lenne az okkeren)
  assert.ok(/background: var\(--sz-c-szoveg\); color: var\(--sz-c-ra\)/.test(szabaly(css(html), '.sz-pipa')));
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
    const { hatter, ...eszk } = j.szerk.eszk;   // 12-27: a háttércsere szövege csak bekapcsolva megy ki
    assert.equal(!!hatter, VIDEO_HATTER_BE, ny + ': háttér-szöveg');
    assert.deepEqual({ ...j.szerk, eszk, priv: '' }, { ...sz.szerk, priv: '' }, ny + ': a teljes szerk'); assert.ok(j.szerk.priv.startsWith(sz.szerk.priv), ny + ': priv');
    assert.equal(j.szerk.eszk.eq.hibaHiba, sz.szerk.eszk.eq.hibaHiba, ny + ': EQ-hibaüzenet (Task 8)');
    for (const x of [j.szerk.eloHang, j.szerk.eszk.zaj.hallgatHiba]) assert.ok(x && x.length > 20, ny + ': az előnézet hanghibáinak szövege');
    for (const k of ['fazis', 'hibak', 'nyelvAlap', 'modellInfo', 'nincsMegoszt', 'srt', 'tartsd', 'vagdKi']) assert.deepEqual(j.vago[k], sz.vago[k], ny + ': vago.' + k);
    assert.equal(j.lp, ny === 'en' ? '' : '/' + ny);
  }
});

t('🎚️ a hangszín kimaradásának szövege bekapcsolt Zajnál is igaz: „hangszín nélkül”, nem „eredeti hanggal” (a fájl a szűrt hangot kapja)', () => {
  const nelkul = { en: /without/, hu: /hangszín nélkül/, es: /\bsin\b/ };
  for (const ny of NYELVEK) for (const k of ['hibaHiba']) {
    const x = vagoSzoveg(ny).szerk.eszk.eq[k];
    assert.ok(nelkul[ny].test(x), ny + ' ' + k + ': ' + x); assert.equal(/original|eredeti/i.test(x), false, ny + ' ' + k);
  }
});

t('🗣️ szövegek (12-24): letöltünk, nem „mentünk” (nincs szerver); a spanyol lapon egységesen „vídeo”; a magyar lead nem ismétel', () => {
  const T = ny => vagoSzoveg(ny).szerk;
  for (const ny of NYELVEK) assert.equal(/\bsaved\b|mentettük|guardó/.test(JSON.stringify(T(ny))), false, ny);
  const es = JSON.stringify(T('es')).replace(/"video":/g, '');   // a kulcs nem szöveg
  assert.equal(/\bvideos?\b/i.test(es), false, 'a lapon az újrahasznált vago.* „vídeo”-t ír'); assert.ok(/\bvídeo\b/.test(es));
  assert.equal(/pulsad[oa]|a ninguna parte/.test(es), false);
  assert.equal((T('hu').lead.match(/válassz|válaszd/gi) || []).length, 1, T('hu').lead);
  assert.notEqual(T('hu').elore, 'Újra', 'magában nem derül ki, mi történik újra');
  assert.equal(/az eredetiért$/.test(T('hu').elotte), false);
});

t('❓ a kérdés és a súgó a fejléc ALÁ áll, akárhány soros; kis kijelzőn a kérdés alatt a lap enged, a ▶ szabad', () => {
  const { torzs, kivul } = telefonCss();
  for (const s of ['.sz-kerdes', '.sz-sugo']) assert.equal(/top: 57px/.test(szabaly(torzs, s)), false, s + ': nem egysoros fejlécre számol');
  assert.ok(/display: contents/.test(szabaly(kivul, '.sz-lebego')), 'asztalon a rács cellájában marad');
  const l = szabaly(torzs, '.sz-lebego');
  assert.ok(/order: 2/.test(l) && /position: relative/.test(l) && /height: 0/.test(l), 'telefonon a fejléc (order 1) után, helyfoglalás nélkül: ' + l);
  for (const ny of NYELVEK) { const b = LAP[ny].match(/<div class="sz-lebego">([\s\S]*?)<div class="sz-oldal"/)[1]; assert.ok(b.includes('id="szUjFajlKerdes"') && b.includes('id="szSugoPanel"'), ny); }
  assert.ok(/#szApp:has\(#szUjFajlKerdes:not\(\[hidden\]\)\) #szPanel \{ display: none; \}/.test(torzs));
});

t('🔈 a haladás százaléka nem az élő (felolvasott) szövegben van', () => {
  for (const ny of NYELVEK) assert.ok(/<span id="szAllapot" role="status" aria-live="polite"><\/span>\s*<span class="sz-szazalek" id="szSzazalek" aria-hidden="true"><\/span>/.test(LAP[ny]), ny);
});

t('🎨 a bemutató-kártyán a bekapcsolt eszköz (Csendek) csempéje telt: a [data-be] a csempe SZÜLŐJÉN van', () => {
  for (const ny of NYELVEK) {
    const k = LAP[ny].match(/<ul class="sz-akta-sor">[\s\S]*?<\/ul>/)[0];
    for (const e of ESZKOZOK) assert.equal(new RegExp('<li class="sz-t-' + e.id + '" data-be><span class="sz-ik">').test(k), e.alap !== 'ki', ny + ' ' + e.id);
  }
});

t('🌗 a CSS a kiszámolt szöveg-színeket adja ki, és a nem-szöveges jelek (ikon a halvány csempén / előképen) ≥ 3:1, világosban és sötétben', () => {
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, '');
  const arny = (s, tul) => Number(szabaly(c, s).match(new RegExp(tul + ': color-mix\\(in srgb, var\\(--sz-c\\) (\\d+)%, var\\(--card\\)\\)'))[1]) / 100;
  for (const [id, sz] of Object.entries(ESZK_SZIN)) for (const [mod, sel, kartya, f, szo, ra] of [['világos', '.sz-t-' + id, '#fbf9f4', sz.vil, sz.vilSz, ESZK_RA.vil], ['sötét', '[data-theme="dark"] .sz-t-' + id, '#201d16', sz.sot, sz.sotSz, ESZK_RA.sot]]) {
    const ki = szabaly(c, sel);
    assert.ok(ki.includes('--sz-c-szoveg: ' + szo + ';') && ki.includes('--sz-c-ra: ' + ra + ';'), id + ' ' + mod + ': ' + ki);
    for (const [hol, p] of [['telefonos / bemutató csempe', arny('.sz-ik', 'background')], ['BE előkép', arny('.sz-eszk[data-be] .sz-kep', 'background')]]) {
      const k = kontraszt(f, keverd(f, kartya, p)); assert.ok(k >= 3, id + ' ' + mod + ' ' + hol + ': ' + k.toFixed(2) + ':1');
    }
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

// ── TELJES NÉZET (2026-12-21): a user: „jó lenne ha látná a videóját is ne csak telefon nézetbe hanem teljes képen is! mint egy
// rendes szerkesztőben!” (a Google Flow-ra hivatkozva) → asztalon teljes ablak, ✕ / ⤢ a felső sávban, ⛶ a vásznon.
// Brief: .superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/teljes-nezet-brief.md
t('🖥️ teljes nézet a lapon: ✕ a felső sáv BAL szélén, ⤢ a felső sávban, ⛶ a lejátszó sorában — felirattal / aria-label-lel, ikonnal, 3 nyelven', () => {
  const szovegek = [];
  for (const ny of NYELVEK) {
    const l = LAP[ny], sz = vagoSzoveg(ny).szerk;
    const fej = l.slice(l.indexOf('<div class="sz-fej">'), l.indexOf('id="szUjFajlKerdes"'));
    assert.ok(/^<div class="sz-fej">\s*<button[^>]*id="szTeljesKi"/.test(fej), ny + ': a ✕ az első elem a felső sávban');
    for (const [id, k] of [['szTeljesKi', 'teljesKi'], ['szTeljesBe', 'teljesBe']]) {
      const g = elem(l, id).html;
      assert.ok(fej.includes('id="' + id + '"'), ny + ': ' + id + ' a felső sávban');
      assert.ok(g.includes(`aria-label="${esc(sz[k])}"`) && g.includes(`<span class="sz-gomb-l">${esc(sz[k])}</span>`), ny + ': ' + id + ' látható felirat + aria-label');
      assert.ok(/class="sz-gomb sz-gomb--mas sz-teljes-gomb"/.test(g) && /<svg class="sz-i"/.test(g), ny + ': ' + id + ' gomb-stílus (≥ 44 px) + ikon');
    }
    const sarok = l.slice(l.indexOf('<div class="sz-sarok">'), l.indexOf('</div>', l.indexOf('<div class="sz-sarok">')));
    assert.deepEqual([...sarok.matchAll(/id="(sz\w+)"/g)].map(m => m[1]), ['szVissza', 'szElore', 'szElotte'], ny + ': a vásznon ↶ ↷ ◫');
    const kep = elem(l, 'szTeljesKep').html;
    assert.ok(kep.includes(`aria-label="${esc(sz.teljesKep)}"`) && kep.includes(`<span class="sz-gomb-l">${esc(sz.teljesKep)}</span>`) && !/\shidden/.test(kep) && /<svg class="sz-i"/.test(kep), ny + ': ⛶ LÁTHATÓ felirat, ikon');
    const lej = l.slice(l.indexOf('<div class="sz-lejatszo">'), l.indexOf('<aside'));
    assert.deepEqual([...lej.matchAll(/id="(sz\w+)"/g)].map(m => m[1]), ['szPlay', 'szIdo', 'szTekero', 'szTeljesKep'], ny + ': a lejátszó sorában, 12-25 (a user a sarokban lévő puszta ikont nem vette észre)');
    szovegek.push([sz.teljesKi, sz.teljesBe, sz.teljesKep]);
  }
  assert.deepEqual(szovegek[1], ['Vissza az oldalra', 'Teljes nézet', 'Teljes képernyő']);
  for (const i of [0, 1, 2]) assert.equal(new Set(szovegek.map(x => x[i])).size, 3, 'nyelvenként saját szöveg');
});

t('🖥️ a videó kitölti a helyét (a kis felbontású is), a teljes képernyő mindhárom alakja kap tekerősávot (12-25, user: „a videó ablak lehetne nagyobb”)', () => {
  const c = css(html);
  assert.match(c, /\.sz-video canvas \{ position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: contain;/);
  assert.ok(!/\d+cq[wh]\b/.test(c.replace(/\/\*[\s\S]*?\*\//g, '')), 'cqw/cqh TILOS: telefonon nyitott panelnél a videó 0×0 lett (12-25, élesben)');
  for (const s of [':fullscreen', ':-webkit-full-screen', '[data-kepernyo]']) assert.ok(c.includes('#szApp .sz-szinpad' + s + ' .sz-tekero { display: block'), s);
});

/** Az összes `@media (min-width: 1024px)` blokk törzse együtt (megjegyzések nélkül). */
function asztalCss() {
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, '');
  let ki = '', i = -1;
  while ((i = c.indexOf('@media (min-width: 1024px) {', i + 1)) >= 0) {
    let mely = 0;
    for (let j = c.indexOf('{', i); j < c.length; j++) {
      if (c[j] === '{') mely++;
      else if (c[j] === '}' && --mely === 0) { ki += c.slice(c.indexOf('{', i) + 1, j) + '\n'; break; }
    }
  }
  return ki;
}

t('🖥️ teljes nézet CSS: asztalon fix, az egész ablak (100dvh, tartalék 100vh), lekerekítés nélkül, a menüsor fölött / a kereső alatt; teljes szélességű idősáv; görgetés-zár; ✕/⤢ csak asztalon', () => {
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, ''), a = asztalCss();
  const tn = szabaly(a, '#szApp[data-teljes]');
  for (const d of ['position: fixed', 'inset: 0', 'width: 100%', 'min-height: 0', 'margin: 0', 'border-radius: 0']) assert.ok(tn.includes(d + ';'), d);
  assert.ok(/height: 100vh; height: 100dvh;/.test(tn), 'a 100dvh a 100vh tartalék UTÁN (régi böngészőn a vh marad)');
  assert.ok(tn.includes('grid-template-areas: "fej fej fej" "oldal szinpad panel" "ido ido ido"'), 'az idősáv teljes szélességű');
  assert.ok(tn.includes('grid-template-rows: 60px minmax(0, 1fr) 214px'), 'a vászon kapja a maradék helyet');
  const stilus = readFileSync(join(ROOT, 'website', 'assets', 'style.css'), 'utf-8');
  const z = Number(tn.match(/z-index: (\d+)/)[1]);
  assert.ok(z > Number(stilus.match(/\.navbar \{[^}]*?z-index: (\d+)/)[1]), 'a ragadós menüsor fölött: ' + z);
  assert.ok(z > Number(stilus.match(/\.cs-panel\{[^}]*?z-index:(\d+)/)[1]), 'a csevegő fölött');
  assert.ok(z < Number(stilus.match(/\.search-overlay \{[^}]*?z-index: (\d+)/)[1]), 'a kereső-réteg alatt');
  assert.ok(/overflow: hidden/.test(szabaly(a, 'html[data-sz-teljes]')) && /overflow: hidden/.test(szabaly(a, 'html[data-sz-teljes] body')), 'görgetés-zár, csak teljes nézetben');
  // átnézés, Minor 3: a zár CSAK az asztali blokkban — tört szélességnél (zoom) sosem zárolt a lap ✕/⤢ gomb nélkül; a JS ugyanezt nézi
  assert.equal((c.match(/html\[data-sz-teljes\]/g) || []).length, (a.match(/html\[data-sz-teljes\]/g) || []).length, 'nincs zár a min-width: 1024px blokkon kívül');
  const tn2 = readFileSync(join(ROOT, 'website/assets/free/vago/ablak-nezet.js'), 'utf-8');
  assert.ok(tn2.includes("matchMedia('(min-width: 1024px)')") && !/max-width/.test(tn2.replace(/\/\/.*$/gm, '')), 'a vezérlő ugyanazt a lekérdezést nézi, mint a CSS');
  assert.ok(/display: none/.test(szabaly(c, '.sz-teljes-gomb')), 'a ✕/⤢ alapból (telefonon) rejtve');
  assert.ok(/display: inline-flex/.test(szabaly(a, '#szApp[data-allapot="kesz"]:not([data-teljes]) #szTeljesBe')) && /display: inline-flex/.test(szabaly(a, '#szApp[data-teljes] #szTeljesKi')), 'asztalon: ⤢ a kártyán (videóval), ✕ teljes nézetben');
  assert.equal(telefonCss().torzs.includes('data-teljes'), false, 'a telefonos elrendezés nem változik');
  assert.ok(/background: var\(--sz-szinpad\)/.test(szabaly(a, '#szApp[data-teljes] .sz-szinpad')), 'sötét vászon teljes nézetben');
  for (const s of ['.sz-szinpad:fullscreen', '.sz-szinpad:-webkit-full-screen']) assert.ok(/background: var\(--sz-szinpad\)/.test(szabaly(c, s)), 'sötét vászon teljes képernyőn: ' + s);
  assert.ok(/justify-self: center/.test(szabaly(a, '#szApp[data-teljes] .sz-rav')), 'a rávezető sáv kompakt pirula (nem nyúlik a vászon szélességére)');
  assert.ok(/grid-template-areas: "rav rav" "video video" "lej all"/.test(szabaly(a, '#szApp[data-teljes] .sz-szinpad')), 'a ▶ + óra és az állapotsor egy sorban: a videó kapja a maradék helyet');
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{[^\n]*#szApp\[data-teljes\] \{ animation: none; \}/.test(c), 'mozgás-csökkentésnél nincs átmenet');
});

t('🌗 teljes nézet: a sötét vásznon a szöveg és a fókuszkeret ≥ 4,5:1, az akcentusú ▶ ≥ 3:1 — világos és sötét módban; a CSS a SZINPAD értékeit használja', () => {
  for (const [mod, h] of [['világos', SZINPAD.vil], ['sötét', SZINPAD.sot]]) {
    assert.ok(kontraszt(SZINPAD.szoveg, h) >= 4.5, `${mod}: szöveg ${kontraszt(SZINPAD.szoveg, h).toFixed(2)}:1`);
    assert.ok(kontraszt('#43705d', h) >= 3, `${mod}: ▶ ${kontraszt('#43705d', h).toFixed(2)}:1`);
    // átnézés, Minor 4: a haladás-csík kitöltése (nem-szöveges) a saját sávján és a vásznon is ≥ 3:1
    const alap = SZINPAD.csikAlap[h === SZINPAD.vil ? 'vil' : 'sot'];
    for (const [nev, b] of [['sáv', alap], ['vászon', h]]) assert.ok(kontraszt(SZINPAD.csik, b) >= 3, `${mod}: haladás-csík / ${nev} ${kontraszt(SZINPAD.csik, b).toFixed(2)}:1`);
  }
  const c = css(html);
  assert.ok(new RegExp(`\\.sz-page \\{[^}]*--sz-szinpad: ${SZINPAD.vil};[^}]*--sz-szinpad-szoveg: ${SZINPAD.szoveg};`).test(c), 'világos');
  assert.ok(new RegExp(`\\[data-theme="dark"\\] \\.sz-page \\{[^}]*--sz-szinpad: ${SZINPAD.sot};`).test(c), 'sötét');
  const a = asztalCss();
  assert.ok(/background: var\(--sz-szinpad-csik\)/.test(szabaly(a, '#szApp[data-teljes] .sz-szinpad .sz-sav > i')) && /background: var\(--sz-szinpad-csik-alap\)/.test(szabaly(a, '#szApp[data-teljes] .sz-szinpad .sz-sav')), 'a vásznon a csík a SZINPAD színeivel');
  assert.ok(c.includes(`--sz-szinpad-csik: ${SZINPAD.csik};`) && c.includes(`--sz-szinpad-csik-alap: ${SZINPAD.csikAlap.vil};`) && new RegExp(`\\[data-theme="dark"\\] \\.sz-page \\{[^}]*--sz-szinpad-csik-alap: ${SZINPAD.csikAlap.sot};`).test(c), 'csík-változók világos + sötét');
  assert.ok(/outline-color: var\(--sz-szinpad-szoveg\)/.test(szabaly(a, '#szApp[data-teljes] .sz-szinpad button:focus-visible')), 'a sötét vásznon a fókuszkeret világos');
  assert.ok(/color: var\(--ink\)/.test(szabaly(a, '#szApp[data-teljes] .sz-szinpad .sz-rav')), 'a világos kártyán (rávezető) a szöveg sötét marad');
});

// ── DARABOS CSÍK (2026-12-24, 2. kör): a user: „a sorrendbe rakás úgy nézzen ki, hogy egy hosszú egyenes és ezt lehessen feldarabolni és
// egérrel helyezgetni”, „telefonnál ujjal lehessen rendezni a részeket, pc-n meg egérrel!”
t('⚠️ „Sérült rész kivágása”: alapból rejtve, magyarázattal; telefonon saját, 44 px-es sorban; a szövegek mindhárom nyelven, helyőrzővel', () => {
  for (const ny of ['hu', 'en', 'es']) {
    const S = vagoSzoveg(ny), T = S.szerk.serult, h = szerkesztoHtml(S, { lp: ny === 'en' ? '' : '/' + ny, hirdetes: '' }), g = h.match(/<button[^>]*id="szSerultVag"[^>]*>/)[0];
    assert.ok(/ hidden>/.test(g) && g.includes('title="' + T.tipp + '"'), g);
    for (const k of ['egy', 'tobb', 'meg']) assert.ok(T[k].includes('{l}'), ny + ' ' + k); assert.ok(T.meg.includes('{n}') && T.hianyos.includes('{a}'), ny);
    assert.ok(/\.sz-csikg\[hidden\] \{ display: none; \}/.test(h), 'a display: flex mellett is rejtve'); assert.ok(/\.sz-csikg--serult \{ flex: 1 0 100%;[^}]*min-height: 44px/.test(h));
  }
});

const CSIK_GOMBOK = [['szVag', 'vag'], ['szDuplaz', 'duplaz'], ['szTorol', 'torol'], ['szBalra', 'balra'], ['szJobbra', 'jobbra']];
t('✂️ a csík gombjai: látható felirat = aria-label = title, vonalas ikon, alapból tiltva, az idősáv dobozában; 3 nyelven saját szöveg', () => {
  const szovegek = {};
  for (const ny of NYELVEK) {
    const T = vagoSzoveg(ny).szerk.csik;
    szovegek[ny] = T;
    const doboz = LAP[ny].slice(LAP[ny].indexOf('<div class="sz-idosav">'), LAP[ny].indexOf('id="szIkonsor"'));
    for (const [id, k] of CSIK_GOMBOK) {
      const g = elem(LAP[ny], id).html;
      assert.ok(doboz.includes('id="' + id + '"'), ny + ' ' + id + ': az idősáv dobozában');
      assert.ok(T[k] && g.includes('aria-label="' + esc(T[k]) + '"') && g.includes('title="' + esc(T[k]) + '"'), ny + ' ' + id + ': aria-label + title');
      assert.ok(g.includes('<span>' + esc(T[k]) + '</span>'), ny + ' ' + id + ': látható felirat');
      assert.ok(/^<button type="button"[^>]*\sdisabled>/.test(g) && /<svg class="sz-i[^>]*aria-hidden="true"/.test(g), ny + ' ' + id + ': tiltva induláskor, ikonnal');
    }
    assert.ok(/role="group" aria-label="[^"]+"/.test(doboz), ny + ': a gombsor neve');
    assert.equal(T.keszCsend.split('{a}').length + T.keszCsend.split('{b}').length, 4, ny + ': {a} és {b}');
    assert.ok(new RegExp('<p class="sz-mag" id="szCsendTipp" hidden>' + esc(T.csendTipp).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '</p>').test(LAP[ny]), ny + ': a csend visszatételének tippje a Csendek panelen, alapból rejtve');
    assert.ok(T.darab.includes('{n}') && T.darab.includes('{h}'), ny + ': a darab neve sorszám + hossz');
  }
  assert.equal(szovegek.hu.keszCsend, 'Kész hossz: {a} (a kivágott csendekkel együtt {b})');
  for (const k of Object.keys(szovegek.en)) assert.equal(new Set(NYELVEK.map(ny => szovegek[ny][k])).size, 3, 'csik.' + k + ': nyelvenként saját szöveg');
});

t('✂️ a csík gombjai ≥ 44 px (asztal és telefon); a ◀ ▶ csak telefonon; nyitott lapnál alacsony telefonon a gombsor enged', () => {
  const { torzs, kivul } = telefonCss();
  assert.ok(/min-height: 44px/.test(szabaly(kivul, '.sz-csikg')) && /min-width: 44px/.test(szabaly(kivul, '.sz-csikg')));
  const tel = szabaly(torzs, '.sz-csikg');
  for (const m of tel.matchAll(/(?:min-)?(?:height|width): (\d+)px/g)) assert.ok(Number(m[1]) >= 44, tel);
  assert.ok(/display: none/.test(szabaly(kivul, '.sz-csikg--tel')), 'asztalon a húzás a rendezés');
  assert.ok(/display: flex/.test(szabaly(torzs, '.sz-csikg--tel')), 'telefonon tartalék');
  assert.ok(/max-height: 760px\) \{[^@]*#szApp:has\(#szPanel\[data-lap="nyitott"\]\) \.sz-csiksor/.test(css(html)), 'alacsony telefonon nyitott lapnál a lapnak kell a hely');
});

// 🎨 12-27 (dizájn-kör 2): telefonon nyitott panelnél az előnézet csak 68×120 px volt.
t('📱 nyitott panelnél a hely a videóé: a vágógombok elbújnak, a ↶ ↷ ◫ a ▶ sorában; a „Sérült rész kivágása” és a teljes képernyő sarka marad', () => {
  const { torzs, kivul } = telefonCss(), ny = '#szApp:has(#szPanel[data-lap="nyitott"])';
  assert.ok(torzs.includes(ny + ' .sz-csiksor:not(:has(.sz-csikg--serult:not([hidden])))') && torzs.includes(ny + ' .sz-csiksor > :not(.sz-csikg--serult) { display: none; }'));
  assert.ok(torzs.includes(ny + ' .sz-video { min-height: max(120px, 26svh); }'), 'alacsony képernyőn is legalább a negyede a videóé');
  assert.ok(torzs.includes('#szApp .sz-szinpad:not([data-kepernyo]):not(:fullscreen) .sz-sarok { top: auto; bottom: -52px;'), 'csak a szerkesztőben; teljes képernyőn a sarokban');
  assert.ok(/display: none/.test(szabaly(torzs, '.sz-nagyito')) && /display: none/.test(szabaly(kivul, '.sz-p-zar')), 'a nagyítás csak asztalon, a bezáró nyíl csak telefonon');
  const zar = szabaly(torzs, '#szApp .sz-p > .sz-p-zar'); assert.ok(/width: 44px; height: 44px/.test(zar), zar);
});

t('🖥️ keskeny asztali ablakban (1024–1199 px) a ⛶ gomb csak ikon: a spanyol állapotszöveg különben három sorba tör', () => {
  assert.ok(/@media \(min-width: 1024px\) and \(max-width: 1199px\) \{\s*#szApp\[data-teljes\] \.sz-kepgomb \{ width: 44px;[^@]*\.sz-gomb-l \{ display: none; \}/.test(css(html)));
});

t('🔍 a nagyító gombjai és a panel bezáró nyila nyelvenként megnevezve; a cél ≥ 44 px', () => {
  for (const ny of NYELVEK) {
    const s = vagoSzoveg(ny).szerk, l = LAP[ny];
    for (const [id, n] of [['szNagyKi', s.csik.kicsinyit], ['szNagyBe', s.csik.nagyit], ['szNagy', s.csik.nagyitas]]) assert.ok(n && new RegExp('id="' + id + '"[^>]*aria-label="' + esc(n) + '"').test(l), ny + ' ' + id);
    assert.equal(db(/data-lapzar/g, l), db(/<section class="sz-p sz-t-[a-z]+" data-panel=/g, l), ny + ': minden panelen van nyíl');
  }
  assert.ok(/width: 44px; height: 44px/.test(szabaly(css(html), '.sz-nagyito button')));
});

t('🌗 a kijelölés kerete és a beszúrásjelző ≥ 3:1 (nem szöveg) a kártyán, a paper-2-n és a kép nélküli darabon, világosban és sötétben', () => {
  const H = { vil: ['#f2ede4', '#fbf9f4', '#eae3d6'], sot: ['#17150f', '#201d16', '#262219'] };   // papír, kártya, paper-2
  for (const mod of ['vil', 'sot']) {
    for (const h of H[mod]) for (const k of ['kijelol', 'beszur']) assert.ok(kontraszt(CSIK_SZIN[k][mod], h) >= 3, mod + ' ' + k + ' / ' + h + ': ' + kontraszt(CSIK_SZIN[k][mod], h).toFixed(2));
    // a darab saját színétől a keretet egy papírszínű vonal választja el: az a darabbal kontrasztos
    assert.ok(kontraszt(H[mod][0], '#43705d') >= 3, mod + ': elválasztó vonal / darab');
  }
  const c = css(html);
  assert.ok(new RegExp('\\.sz-page \\{[^}]*--sz-kijelol: ' + CSIK_SZIN.kijelol.vil + '; --sz-beszur: ' + CSIK_SZIN.beszur.vil).test(c), 'világos változók');
  assert.ok(new RegExp('\\[data-theme="dark"\\] \\.sz-page \\{[^}]*--sz-kijelol: ' + CSIK_SZIN.kijelol.sot + '; --sz-beszur: ' + CSIK_SZIN.beszur.sot).test(c), 'sötét változók');
  const ids = readFileSync(join(ROOT, 'website/assets/free/vago/idosav.js'), 'utf-8').match(/const CSS = `([\s\S]*?)`;/)[1];
  const keret = szabaly(ids, '.ids-darab[aria-selected="true"]::after');
  assert.ok(/border: 3px solid var\(--sz-kijelol\)/.test(keret) && /inset 0 0 0 \d(\.\d)?px var\(--paper\)/.test(keret), keret);
  assert.ok(/background: var\(--sz-beszur\)/.test(szabaly(ids, '.ids-beszur')));
});

// ── ZENE (2026-12-24, 2. kör, Task 4): a user: saját zene a videó alá, a dal tetszőleges részével, két külön hangerővel ──
t('🎵 a Zene panel: választó, dal-sor, húzható ablak, két hangerő, kapcsolók, hangszín — mind felirattal; a jogi sor szó szerint, 3 nyelven', () => {
  const JOG = { en: 'Only use music you have the rights to.', hu: 'Csak olyan zenét használj, amihez jogod van.', es: 'Usa solo música para la que tengas derechos.' };
  for (const ny of NYELVEK) {
    const sec = elem(LAP[ny], 'szPanel').html.match(/<section[^>]*data-panel="zene"[\s\S]*?<\/section>/)[0], T = vagoSzoveg(ny).szerk.eszk.zene;
    const z = n => { const m = sec.match(new RegExp('<([a-z]+)[^>]*data-z="' + n + '"[^>]*>')); assert.ok(m, ny + ': data-z=' + n); return m[0]; };
    assert.ok(sec.includes(JOG[ny]), ny + ': jogi sor');
    assert.ok(/type="file"/.test(z('fajl')) && /accept="audio\/\*"/.test(z('fajl')) && !/multiple/.test(z('fajl')));
    for (const n of ['uzenet', 'ures', 'valassz', 'korlat', 'dal', 'nev', 'hossz', 'csere', 'torol', 'be', 'hullam', 'ablak', 'fej', 'resz', 'hallgat', 'innen', 'videoSor', 'videoHangero', 'videoHangeroKi', 'hangero', 'hangeroKi', 'csakZene', 'ismetlesDoboz', 'ismetles', 'eq', 'eqSajat']) z(n);
    assert.ok(/role="status"/.test(z('uzenet')) && /role="slider"/.test(z('ablak')) && /tabindex="0"/.test(z('ablak')) && /aria-label="[^"]+"/.test(z('ablak')));
    for (const n of ['csakZene', 'ismetles']) assert.ok(/role="switch"/.test(z(n)) && /aria-checked="false"/.test(z(n)), ny + ' ' + n);
    for (const n of ['videoHangero', 'hangero']) assert.ok(/type="range" min="0" max="100"/.test(z(n)) && /aria-label="[^"]+"/.test(z(n)), ny + ' ' + n);
    for (const n of ['dal', 'be']) assert.ok(/\shidden>/.test(z(n)), 'dal nélkül rejtve: ' + n);
    assert.equal(db(/data-sav="/g, sec), 5); assert.deepEqual([...sec.matchAll(/role="radio" data-opc="([a-z]+)"/g)].map(m => m[1]), ['ki', 'be', 'ki', 'halk', 'elenk', 'sajat']);
    for (const k of ['valassz', 'csere', 'torol', 'hallgat', 'innen', 'videoHangero', 'hangero', 'csakZene', 'ismetles', 'eqCim']) assert.ok(lathato(sec).includes(T[k]), ny + ' látható: ' + k);
    for (const id of ['zaj', 'eq']) { const p = LAP[ny].match(new RegExp('<section[^>]*data-panel="' + id + '"[\\s\\S]*?</section>'))[0]; assert.ok(p.includes('<p class="sz-info sz-hatastalan" hidden>' + esc(T.hatastalan) + '</p>'), ny + ' ' + id); }
    assert.ok(T.hibaKorlat.includes('{perc}') && T.hibaKorlat.includes('{mb}') && T.korlat.includes('{perc}') && T.korlat.includes('{mb}'), 'a szám a zene.js-ből jön, nem a szövegből');
    assert.equal(/\{(perc|mb)\}/.test(lathato(LAP[ny])), false, 'nyers helyőrző a lapon');
    assert.equal(/spotify|youtube|tiktok|suno/i.test(JSON.stringify(T)), false, 'márkanév');
  }
  assert.equal(new Set(NYELVEK.map(ny => vagoSzoveg(ny).szerk.eszk.zene.magyaraz)).size, 3);
});

t('📱 hat eszközig a telefonos ikonsor görgetés nélkül kifér 360 px-en: egyenlő oszlopok, cél ≥ 44 px, rövid feliratok (az állapot szövege helyett a ✓ jel)', () => {
  const { torzs } = telefonCss(), sor = szabaly(torzs, '.sz-ikonsor'), ib = szabaly(torzs, '.sz-ib');
  assert.ok(/display: grid/.test(sor) && /grid-auto-flow: column/.test(sor) && /grid-auto-columns: minmax\(0, 1fr\)/.test(sor), sor); assert.equal(/overflow/.test(sor), false);
  const koz = Number(sor.match(/gap: (\d+)px/)[1]), szel = Number(sor.match(/padding: \d+px (\d+)px/)[1]);
  assert.ok((360 - 2 * szel - 5 * koz) / 6 >= 44, 'hat oszlop 360 px-en'); assert.ok(/min-height: 44px/.test(ib) && /min-width: 0/.test(ib));
  for (const ny of NYELVEK) for (const { id } of ESZKOZOK) {
    const T = vagoSzoveg(ny).szerk.eszk[id], g = elem(LAP[ny], 'szIkonsor').html.match(new RegExp('<button[^>]*data-eszk="' + id + '"[\\s\\S]*?</button>'))[0], r = T.rovid || T.nev;
    assert.ok(r.length <= 10, ny + ' ' + id + ': ' + r); assert.ok(T.nev.toLowerCase().includes(r.toLowerCase()), 'a rövid felirat a teljes név része (hangvezérlés): ' + r);
    if (T.rovid) assert.ok(g.includes('<b class="sz-rovid" aria-hidden="true">' + esc(r) + '</b>') && g.includes('<b class="sz-teljesnev">' + esc(T.nev) + '</b>'), g);
  }
  assert.ok(/@media \(max-width: 480px\) \{/.test(css(html)));
});

t('🔇 „Csak a zene” alatt a hatástalan eszköz halvány; a kapcsoló kerete és a dal ablaka ≥ 3:1, minden cél ≥ 44 px', () => {
  const c = css(html).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const s of ['.sz-eszk[aria-disabled="true"]', '.sz-ib[aria-disabled="true"]', '.sz-valaszto[aria-disabled="true"]']) assert.ok(/opacity: \.\d+/.test(szabaly(c, s)), s);
  for (const s of ['.sz-zkapcs', '.sz-zhullam', '.sz-zcsuszka input']) assert.ok(Number((szabaly(c, s).match(/(?:min-)?height: (\d+)px/) || [])[1]) >= 44, s);
  assert.ok(/border: 2px solid var\(--sz-c\)/.test(szabaly(c, '.sz-zablak')));
  for (const [f, hatterek] of [[ESZK_SZIN.zene.vil, ['#fbf9f4', '#f2ede4', '#eae3d6']], [ESZK_SZIN.zene.sot, ['#201d16', '#17150f', '#262219']]]) for (const h of hatterek) assert.ok(kontraszt(f, h) >= 3, f + ' / ' + h);
  for (const [f, h] of [['#6b6454', '#fbf9f4'], ['#9a9388', '#201d16']]) assert.ok(kontraszt(f, h) >= 3, 'a kikapcsolt kapcsoló kerete');
  assert.ok(/background: var\(--sz-halvany\)/.test(szabaly(c, '.sz-zkapcs i')) && /background: var\(--sz-c\)/.test(szabaly(c, '.sz-zkapcs[aria-checked="true"] i')));
});

t('🌗 a Kép panel: négy csúszka a spec szerinti tartománnyal, felirattal; alaphelyzet, üzenetsor, „nem érhető el” mondat — 3 nyelven', () => {
  for (const ny of NYELVEK) {
    const sec = elem(LAP[ny], 'szPanel').html.match(/<section[^>]*data-panel="kep"[\s\S]*?<\/section>/)[0], T = vagoSzoveg(ny).szerk.eszk.kep;
    const k = n => { const m = sec.match(new RegExp('<([a-z]+)[^>]*data-k="' + n + '"[^>]*>')); assert.ok(m, ny + ': data-k=' + n); return m[0]; };
    for (const [n, min] of [['fenyero', -100], ['elesseg', 0], ['kontraszt', -100], ['szinek', -100]]) {
      assert.ok(k(n).includes(`min="${min}" max="100"`) && k(n).includes(`aria-label="${esc(T[n])}"`), ny + ' ' + n); k(n + 'Ki'); assert.ok(lathato(sec).includes(T[n]));
    }
    assert.ok(/role="status"/.test(k('uzenet')) && /\shidden>/.test(k('be')) && /\shidden>/.test(k('nincs')) && /disabled/.test(k('alap')));
    assert.ok(sec.includes(esc(T.nincs)) && sec.includes(esc(T.tipp)));
  }
});

t('🔒 az adatvédelmi kártya a zenét is említi, de csak a szerkesztővel együtt él; a mondat többi része a régi', () => {
  const Z = { en: ['Your video and music are processed on your own device and are never uploaded.', 'music'], hu: ['A videódat és a zenédet a saját eszközöd dolgozza fel, egyik sem töltődik fel sehova.'], es: ['Tu vídeo y tu música se procesan en tu propio dispositivo y nunca se suben.'] };
  for (const ny of NYELVEK) { const sz = vagoSzoveg(ny), veg = x => x.slice(x.indexOf('. ')); assert.ok(sz.szerk.priv.startsWith(Z[ny][0]), ny); assert.equal(veg(sz.szerk.priv), veg(sz.priv.p), ny); }
  assert.ok(BUILD.includes('SZERKESZTO_BE ? szerkSzoveg(vagoSzoveg(LANG), fotoResz(LANG)).priv : vagoSzoveg(LANG).priv.p'));
});

t('🌗 a fény/szín eszköz neve megmondja, mire való (12-25, a user: „a kép ikonnál a név nem jó”), és a hibaüzenet is ezt a nevet használja', () => {
  const nevek = { en: ['Light & color', 'Light'], hu: ['Fény és szín', 'Fény'], es: ['Luz y color', 'Luz'] };
  for (const ny of NYELVEK) { const k = vagoSzoveg(ny).szerk.eszk.kep; assert.deepEqual([k.nev, k.rovid], nevek[ny]); assert.ok(k.hibaKesz.includes(k.nev), ny); }
});

// ===== a build-bekötés (forrás-vizsgálat, mint a videovago-oldal.test.js) =====
t('🔌 a build: SZERKESZTO_BE ? szerkesztoHtml : vagoHtml, a cím/meta/név BE esetén a sz.szerk-ből', () => {
  assert.ok(/import \{[^}]*SZERKESZTO_BE[^}]*szerkesztoHtml[^}]*\} from '\.\.\/core\/szerkeszto-oldal\.js'|import \{[^}]*szerkesztoHtml[^}]*SZERKESZTO_BE[^}]*\} from '\.\.\/core\/szerkeszto-oldal\.js'/.test(BUILD), 'import');
  const fv = BUILD.slice(BUILD.indexOf('function buildVideoCutterPage()'), BUILD.indexOf('function buildCreatorsPage()'));
  assert.ok(fv.length > 0, 'buildVideoCutterPage');
  assert.ok(/SZERKESZTO_BE\s*\?\s*szerkesztoHtml\(sz,/.test(fv) && /:\s*vagoHtml\(sz,/.test(fv), 'a kapcsoló választ a két lap között');
  assert.ok(/szerk = szerkSzoveg\(sz, foto\)/.test(fv) && /SZERKESZTO_BE\s*\?\s*szerk\.title/.test(fv) && /SZERKESZTO_BE\s*\?\s*szerk\.meta/.test(fv), 'cím + meta a sz.szerk-ből');
  assert.ok(/eszkozJsonLd\(nev,/.test(fv) && /SZERKESZTO_BE\s*\?[^\n]*szerk\.title\.split/.test(fv), 'a JSON-LD név is');
});

await Promise.all(jobb);
if (hiba) { console.log(`\n❌ szerkeszto-oldal.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-oldal.test: mind rendben');
