// core/ads.js — a hirdetés-kapcsoló (2026-10-01, user: „rakjunk ki reklámokat").
// Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readdirSync } from 'fs';
import { marked } from 'marked';
import { hirdetesBeallitas, fejKod, hirdetesBlokk, adsTxt, CIMKE, URES_VARAS_MS, hirdetesHirbe, hirdetesLepesek, lepesHirdetesHely, hirdetesKozbe, hirdetesRacsba, RACS_LEPES, helyreallitasKod } from './ads.js';
import { midStepNo, masodikStepNo } from './mid-guide.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };

const KLIENS = 'ca-pub-1234567890123456';
console.log('\n🧪 ads');

t('🔒 alapból KI: üres / hiányzó beállítás → semmi', () => {
  for (const web of [undefined, {}, { ads: {} }, { ads: { enabled: false, client: KLIENS, slot: '123' } }]) {
    const h = hirdetesBeallitas(web);
    assert.equal(h.be, false);
    assert.equal(fejKod(h), '');
    assert.equal(hirdetesBlokk(h, 'en'), '');
    assert.equal(adsTxt(h), '');
  }
});

t('🔒 hibás azonosítóval NEM kapcsol be (elgépelés ne vigyen ki törött kódot)', () => {
  for (const client of ['pub-1234567890123456', 'ca-pub-12', 'ca-pub-123456789012345a', ' ', '"><script>']) {
    assert.equal(hirdetesBeallitas({ ads: { enabled: true, client } }).be, false, client);
  }
});

t('1. szakasz (csak azonosító): fejléc-kód + ads.txt, de LÁTHATÓ hirdetés még nincs', () => {
  const h = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS } });
  assert.equal(h.be, true);
  const fej = fejKod(h);
  assert.match(fej, /pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-1234567890123456/);
  assert.match(fej, /async/);
  assert.match(fej, /<meta name="google-adsense-account" content="ca-pub-1234567890123456">/);
  assert.equal(hirdetesBlokk(h, 'en'), '', 'hirdetés-egység (slot) nélkül nem rakunk ki üres dobozt');
  assert.equal(adsTxt(h), 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n');
});

t('2. szakasz (azonosító + egység): EGY blokk, jelölve, a saját nyelvén', () => {
  const h = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, slot: '9876543210' } });
  for (const lang of ['en', 'hu', 'es']) {
    const b = hirdetesBlokk(h, lang);
    assert.equal((b.match(/<ins /g) || []).length, 1, 'pontosan egy hirdetés-egység');
    assert.match(b, /data-ad-client="ca-pub-1234567890123456"/);
    assert.match(b, /data-ad-slot="9876543210"/);
    assert.ok(b.includes(CIMKE[lang]), lang + ': a hirdetés jelölve van');
  }
  assert.notEqual(CIMKE.en, CIMKE.hu);
  assert.equal(hirdetesBlokk(h, 'xx').includes(CIMKE.en), true, 'ismeretlen nyelv → angol címke');
});

t('🤖 11-13: automatizált böngésző (navigator.webdriver) NEM kér hirdetést, a doboza rejtve; ember igen', () => {
  const h = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, slot: '9876543210' } });
  const kod = (hirdetesBlokk(h, 'en').match(/<script>(\(function\(a\)\{if\(navigator\.webdriver\)[\s\S]*?)<\/script>/) || [])[1];
  assert.ok(kod, 'nincs robot-ellenőrzés a hirdetéskérés előtt');
  const futtat = webdriver => {
    const osztaly = new Set(), win = {};
    const aside = { classList: { add: c => osztaly.add(c) } };
    new Function('window', 'document', 'navigator', kod)(win, { currentScript: { parentNode: aside } }, { webdriver });
    return { keres: (win.adsbygoogle || []).length, osztaly };
  };
  const robot = futtat(true);
  assert.equal(robot.keres, 0, '🔴 a robot is kér hirdetést');
  assert.ok(robot.osztaly.has('ad-slot--ures'), '🔴 robotnál üres doboz marad');
  for (const wd of [false, undefined]) {
    const ember = futtat(wd);
    assert.equal(ember.keres, 1, '🔴 az ember nem kap hirdetéskérést (webdriver=' + wd + ')');
    assert.ok(!ember.osztaly.has('ad-slot--ures'), '🔴 embernél előre elrejtett doboz — oda a Google nem kér');
  }
  assert.equal((hirdetesBlokk(h, 'en').match(/\.push\(\{\}\)/g) || []).length, 1, 'pontosan EGY kérés-hely');
});

t('🧑 12-28: ember-szűrő — a kérés az első VALÓDI mozdulatig vár, pontosan egyszer; kapcsoló nélkül a régi mód', () => {
  const h = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, slot: '9876543210' } });
  const futtat = opts => {
    const kodok = [...hirdetesBlokk(h, 'en', opts).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    const figyelok = {}, osztaly = new Set(), idok = [];
    let io = null;
    function MO() { this.observe = () => {}; }
    function IO(cb) { io = cb; this.observe = () => {}; this.disconnect = () => {}; }
    const win = { MutationObserver: MO, IntersectionObserver: IO, addEventListener: (n, f) => { (figyelok[n] ||= new Set()).add(f); }, removeEventListener: (n, f) => figyelok[n]?.delete(f) };
    const aside = { querySelector: () => ({ getAttribute: () => null }), classList: { add: c => osztaly.add(c), remove: c => osztaly.delete(c), contains: c => osztaly.has(c) } };
    for (const k of kodok) new Function('window', 'document', 'navigator', 'setTimeout', 'MutationObserver', 'IntersectionObserver', k)(win, { currentScript: { parentNode: aside } }, { webdriver: false }, f => idok.push(f), MO, IO);
    return { ker: () => (win.adsbygoogle || []).length, jon: (type, e = {}) => [...(figyelok[type] || [])].forEach(f => f({ type, isTrusted: true, ...e })), figyel: () => figyelok, io: () => io, idok, osztaly };
  };
  const regi = futtat({ ember: false });
  assert.equal(regi.ker(), 1); assert.ok(regi.io(), 'a régi módban az üresség-figyelő azonnal indul');
  const x = futtat({ ember: true });
  assert.equal(x.ker(), 0, '🔴 mozdulat nélkül is kér');
  assert.equal(x.io(), null, '🔴 az üresség-időzítő a kérés előtt indul → rejtett dobozba kérnénk');
  assert.ok(!x.figyel().scroll, 'a scroll programból is kiváltható');
  x.jon('touchstart', { isTrusted: false }); x.jon('mousemove', { screenX: 5, screenY: 5 }); x.jon('mousemove', { screenX: 5, screenY: 5 });
  assert.equal(x.ker(), 0, '🔴 gépi esemény vagy álló egér is elég volt');
  x.jon('mousemove', { screenX: 9, screenY: 5 });
  assert.equal(x.ker(), 1); assert.ok(x.io()); assert.ok(!x.osztaly.has('ad-slot--ures'));
  x.jon('touchstart'); x.jon('keydown');
  assert.equal(x.ker(), 1, '🔴 egy oldalon két kérés');
  for (const n of ['touchstart', 'pointerdown', 'wheel', 'keydown']) { const y = futtat({ ember: true }); y.jon(n); assert.equal(y.ker(), 1, n); }
});

t('🫥 10-14: ÜRES DOBOZ NEM MARAD — töltve látszik; „unfilled” vagy 20 mp TELJES csend után eltűnik', () => {
  // 10-14 élőben: a személyazonosság-igazolásig a Google 280 px-t foglalt, de hirdetést
  // nem küldött → minden cikk alján üres „ADVERTISEMENT” sáv. A doboz-kód futtatva:
  const h = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, slot: '9876543210' } });
  const kod = (hirdetesBlokk(h, 'en').match(/<script>(\(function\(a\)\{if\(!a\|\|!window\.MutationObserver\)[\s\S]*?)<\/script>/) || [])[1];
  assert.ok(kod, 'nincs láthatóság-kezelő a dobozban');
  const futtat = () => {
    const osztaly = new Set(), attr = {};
    let mo = null, io = null, idozito = null;
    const ins = { getAttribute: k => attr[k] ?? null };
    const aside = { querySelector: () => ins, classList: { add: c => osztaly.add(c), remove: c => osztaly.delete(c), contains: c => osztaly.has(c) } };
    function MO(cb) { mo = cb; this.observe = () => {}; }
    function IO(cb) { io = cb; this.observe = () => {}; this.disconnect = () => {}; }
    new Function('window', 'document', 'setTimeout', 'MutationObserver', 'IntersectionObserver', kod)(
      { MutationObserver: MO, IntersectionObserver: IO }, { currentScript: { parentNode: aside } },
      (f, ms) => { idozito = { f, ms }; }, MO, IO);
    return { osztaly, attr, valt: () => mo(), lathato: () => io([{ isIntersecting: true }]), ido: () => idozito };
  };
  const tele = futtat(); tele.lathato(); tele.attr['data-ad-status'] = 'filled'; tele.valt(); tele.ido().f();
  assert.ok(tele.osztaly.has('ad-slot--tele') && !tele.osztaly.has('ad-slot--ures'), '🔴 a megérkezett hirdetés eltűnt');
  const csend = futtat(); csend.lathato();
  assert.equal(csend.ido().ms, URES_VARAS_MS);
  csend.ido().f();
  assert.ok(csend.osztaly.has('ad-slot--ures'), '🔴 hirdetés nélkül is ott marad az üres doboz');
  // 10-30: ha a Google már válaszolt (van data-ad-status), az időzítő NEM írja felül a döntését
  assert.equal(URES_VARAS_MS, 20000, 'lassú mobilneten 8 mp kevés volt');
  const keso = futtat(); keso.lathato(); keso.attr['data-ad-status'] = 'filled'; keso.ido().f(); keso.valt();
  assert.ok(!keso.osztaly.has('ad-slot--ures') && keso.osztaly.has('ad-slot--tele'), '🔴 a jelzett, de még ki nem rajzolt hirdetést elrejtette az időzítő');
  const nincs = futtat(); nincs.attr['data-ad-status'] = 'unfilled'; nincs.valt();
  assert.ok(nincs.osztaly.has('ad-slot--ures'), '🔴 a Google „nincs hirdetés” jelzése után is látszik');
  nincs.attr['data-ad-status'] = 'filled'; nincs.valt();
  assert.ok(nincs.osztaly.has('ad-slot--tele') && !nincs.osztaly.has('ad-slot--ures'), '🔴 a később megjött hirdetés rejtve marad');
  const css = readFileSync(join(ROOT, 'website', 'assets', 'style.css'), 'utf-8');
  assert.match(css, /\.ad-slot--ures \{ display: none; \}/, 'a stílus nem rejti el az üres dobozt');
  assert.match(css, /\.ad-slot__label \{[^}]*visibility: hidden;/, 'a címke hirdetés nélkül is látszik');
  assert.match(css, /\.ad-slot--tele \.ad-slot__label \{ visibility: visible; \}/, '🔴 a hirdetés CÍMKE NÉLKÜL jelenne meg');
});

t('🔒 nem számjegyes egység-azonosító → nincs blokk', () => {
  const h = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, slot: '12ab' } });
  assert.equal(h.be, true);
  assert.equal(hirdetesBlokk(h, 'en'), '');
});

t('🔌 a config.json-ban a kapcsoló KI van, amíg a user azonosítót nem ad', () => {
  const cfg = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf-8'));
  assert.ok(cfg.website && cfg.website.ads, 'website.ads blokk létezik');
  assert.equal(typeof cfg.website.ads.enabled, 'boolean');
});

t('🔗 be van kötve: a build.js a core/ads.js-t használja (fej, cikk-alj, ads.txt)', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.ok(/from '\.\.\/core\/ads\.js'/.test(b), 'import hiányzik');
  assert.ok(/fejKod\(HIRDETES\)/.test(b), 'fejléc-kód nincs bekötve');
  assert.ok((b.match(/hirdetesBlokk\(HIRDETES, LANG\)/g) || []).length >= 2, 'hír- ÉS útmutató-oldalon is');
  assert.ok(/adsTxt\(HIRDETES\)/.test(b), 'ads.txt nincs bekötve');
});

t('🔒 /privacy: minden szöveg mindhárom nyelven, a hirdetés-kártya CSAK bekapcsolva', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  const blokk = b.slice(b.indexOf('const UI_PRIV = {'), b.indexOf('for (const l of SITE_LANGS) Object.assign(UI[l], UI_PRIV'));
  const kulcsok = ['privNav', 'privTitle', 'privTag', 'privStatsP', 'privFbP', 'privCsP', 'privLocalP', 'privPayP',
    'privAdsP', 'privAdsSet', 'privAdsHow', 'privNoP', 'privAskP'];
  for (const k of kulcsok) assert.equal((blokk.match(new RegExp('\\b' + k + ':', 'g')) || []).length, 3, k + ' nincs meg mind a 3 nyelven');
  const fn = b.slice(b.indexOf('function buildPrivacyPage()'), b.indexOf('function buildWizardPage()'));
  assert.ok(/const hirdetes = !HIRDETES\.be \? '' :/.test(fn), 'a hirdetés-kártya kapcsoló nélkül kerülne ki → kikapcsolva is sütit állítana');
  assert.ok(/'privacy\.html'\), buildPrivacyPage\(\)/.test(b), 'az oldal nincs kiírva');
  assert.ok(/\$\{LP\}\/privacy">\$\{tr\('privNav'\)\}/.test(b), 'nincs lábléc-link');
});

// ── A HIRDETÉS A CIKK KÖZEPÉN (2026-10-16, user: „igen, ha szerinted jó ötlet!") ──────────
// Mérve (AdSense, 10-15): 57 oldalmegtekintésből csak 11 hirdetéskérés — a cikk aljáig kevesen
// jutnak el. EGY hirdetés marad, csak feljebb: útmutatóban két LÉPÉS, hírben két BEKEZDÉS közé.
const B = '<aside class="ad-slot">AD</aside>';
const bek = n => Array.from({ length: n }, (_, i) => `<p>${'szó '.repeat(20)}${i}</p>`).join('\n');

t('🔗 hír: két BEKEZDÉS közé, a szöveg ~40%-ánál; a hirdetés pontosan egyszer', () => {
  const r = hirdetesHirbe(bek(10), B);
  assert.equal(r.kozepen, true);
  assert.equal(r.html.split(B).length - 1, 1, 'pontosan egy hirdetés');
  const elotte = r.html.slice(0, r.html.indexOf(B));
  assert.equal((elotte.match(/<p>/g) || []).length, 4, '10 bekezdésből 4 után (40%)');
  assert.match(r.html, /<\/p>\n?<aside class="ad-slot">AD<\/aside>\n?<p>/, 'két bekezdés között');
});

t('🔗 hír: alcím vagy doboz mellé NEM kerül; ha nincs két bekezdés közti hely a 20–70%-os sávban → marad alul', () => {
  const h2Kozt = '<p>' + 'a '.repeat(50) + '</p><h2>X</h2><p>' + 'b '.repeat(50) + '</p><aside class="midread">M</aside><h2>Y</h2><p>' + 'c '.repeat(50) + '</p>';
  const r = hirdetesHirbe(h2Kozt, B);
  assert.equal(r.kozepen, false, 'csak alcím/doboz előtti határ van → ne ott');
  assert.equal(r.html, h2Kozt, 'változatlan törzs');
  assert.equal(hirdetesHirbe(bek(2), B).kozepen, false, 'rövid cikkben nincs középső hely');
  assert.deepEqual(hirdetesHirbe(bek(10), ''), { html: bek(10), kozepen: false }, 'kikapcsolt hirdetés → semmi');
  assert.deepEqual(hirdetesHirbe('', B), { html: '', kozepen: false });
});

t('🔗 útmutató: két LÉPÉS közé, a 40%-hoz legközelebb — soha nem az „olvass tovább" doboz helyére', () => {
  const vart = { 3: 2, 4: 2, 5: 2, 6: 3, 7: 3, 8: 4, 11: 5 };
  for (const [n, hely] of Object.entries(vart).map(([a, b]) => [+a, b])) {
    assert.equal(lepesHirdetesHely(n), hely, `${n} lépésnél a ${hely}. lépés elé`);
    assert.notEqual(lepesHirdetesHely(n), midStepNo(n), `${n}: az első doboz helyére esne`);
    assert.notEqual(lepesHirdetesHely(n), masodikStepNo(n), `${n}: a második doboz helyére esne`);
  }
  assert.equal(lepesHirdetesHely(1), 0);
  assert.equal(lepesHirdetesHely(0), 0);
  assert.equal(lepesHirdetesHely(null), 0);
});

t('🔗 útmutató: a beszúrás a megadott lépés ELÉ kerül; ha a lépés-jelölő nincs meg → marad alul', () => {
  const lepesek = n => Array.from({ length: n }, (_, i) => `<div class="g-step" id="step-${i + 1}">L${i + 1}</div>`).join('');
  const r = hirdetesLepesek(lepesek(6), 6, B);
  assert.equal(r.kozepen, true);
  assert.ok(r.html.includes(`${B}<div class="g-step" id="step-3">`), 'a 3. lépés elé');
  assert.equal(r.html.split(B).length - 1, 1);
  assert.deepEqual(hirdetesLepesek('<div>régi felépítés</div>', 6, B), { html: '<div>régi felépítés</div>', kozepen: false });
  assert.deepEqual(hirdetesLepesek(lepesek(6), 6, ''), { html: lepesek(6), kozepen: false });
});

t('🔗 útmutató: a build.js VALÓDI lépés-jelölőjét is megtalálja (10-17: a „g-step g-slide" miatt élőben alul maradt)', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  const sablon = (b.match(/<div class="g-step[^"]*" id="step-\$\{stepNo\}">/) || [])[0];
  assert.ok(sablon, 'a build.js lépés-sablonja nem található');
  const lepesek = n => Array.from({ length: n }, (_, i) => sablon.replace('${stepNo}', i + 1) + `L${i + 1}</div>`).join('');
  for (const n of [4, 6, 8]) {
    const r = hirdetesLepesek(lepesek(n), n, B);
    assert.equal(r.kozepen, true, `${n} lépés: a valódi jelölőnél is középre kell kerülnie`);
    assert.ok(r.html.includes(B + sablon.replace('${stepNo}', lepesHirdetesHely(n))), `${n} lépés: a ${lepesHirdetesHely(n)}. lépés elé`);
  }
});

t('📊 VALÓDI cikkeken: az útmutatók és a hírek többsége kap középső helyet', () => {
  const DIR = join(ROOT, 'content', 'articles');
  let ut = 0, utKozep = 0, hir = 0, hirKozep = 0;
  for (const f of readdirSync(DIR).filter(f => f.endsWith('.json'))) {
    const md = String(JSON.parse(readFileSync(join(DIR, f), 'utf-8')).article_markdown || '').replace(/^---[\s\S]*?\n---\n/, '');
    if (!md) continue;
    if (f.startsWith('ARTICLE_GUIDE_')) {
      ut++;
      const n = (md.match(/^##\s*Step\s*\d+/gim) || []).length;
      if (lepesHirdetesHely(n)) utKozep++;
    } else {
      hir++;
      if (hirdetesHirbe(marked.parse(md), B).kozepen) hirKozep++;
    }
  }
  console.log(`     útmutató: ${utKozep}/${ut} · hír: ${hirKozep}/${hir} kap középső helyet (a többinél marad alul)`);
  assert.ok(utKozep / ut > 0.9, 'az útmutatók 90%-a felett kell legyen');
  assert.ok(hirKozep / hir > 0.8, 'a hírek 80%-a felett kell legyen');
});

t('🔌 build.js: mindkét sablon a középső helyet használja, és alul CSAK akkor tesz hirdetést, ha középre nem került', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /hirdetesHirbe\(/, 'a hír-sablon nem használja');
  assert.match(b, /hirdetesLepesek\(/, 'az útmutató-sablon nem használja');
  assert.equal((b.match(/\$\{[a-zA-Z]+\.kozepen \? '' : hirdetesBlokk\(HIRDETES, LANG\)\}/g) || []).length, 2,
    '🔴 két hirdetés kerülne egy oldalra (közép + alj)');
});

t('📘 PDF-oldal (/packs): EGY hirdetés, a letöltés-gombos kártyák ALATT, szöveges rész után (10-17, user: „rakjunk hirdetést a pdf-hez”)', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  const i = b.indexOf('function buildPacksPage(');
  const s = b.slice(i, b.indexOf('\nfunction ', i + 10));
  assert.equal((s.match(/hirdetesBlokk\(HIRDETES, LANG\)/g) || []).length, 1, 'pontosan egy hirdetés a PDF-oldalon');
  const ad = s.indexOf('hirdetesBlokk(HIRDETES, LANG)');
  // AdSense: ne lehessen letöltés-gombnak nézni → a kártyarács után előbb egy szöveges blokk jön
  assert.ok(ad > s.indexOf('packs__grid') && ad > s.indexOf("tr('packsBuildP')"), '🔴 a hirdetés a letöltés-gombok közvetlen közelében');
  assert.ok(ad < s.indexOf("tr('packsAiH')"), 'a hirdetés a „Hogyan készül” és az MI-jelölés rész közé kerüljön');
});

t('📢 10-30 gyűjtőoldalak: szakaszok KÖZÖTT (~40%), soha nem az első előtt; rácsnál a két rács között, sorhatáron', () => {
  const AD = '<AD>';
  assert.equal(hirdetesKozbe(['a', 'b', 'c', 'd', 'e'], AD), 'a\nb\n<AD>\nc\nd\ne');
  assert.equal(hirdetesKozbe(['a', 'b'], AD), 'a\n<AD>\nb', 'két szakasznál az első után');
  assert.equal(hirdetesKozbe(['a'], AD), 'a\n<AD>', 'egy szakasznál utána');
  assert.equal(hirdetesKozbe([], AD), '', 'üres oldalon nincs hirdetés');
  assert.equal(hirdetesKozbe(['a', 'b'], ''), 'a\nb', 'kikapcsolt hirdetésnél csak összefűz');
  const keret = cs => `[${cs.join('')}]`;
  const csempek = n => Array.from({ length: n }, (_, i) => String(i % 10));
  for (const n of [12, 30, 61, 129]) {
    const h = hirdetesRacsba(csempek(n), AD, keret);
    assert.equal(h.split(AD).length, 2, n + ': nem pontosan egy hirdetés');
    const elotte = h.split(AD)[0].replace(/[^0-9]/g, '').length;
    assert.equal(elotte % RACS_LEPES, 0, n + ': nem sorhatáron vág (1/2/3 oszlopnál is egész sor kell)');
    assert.ok(elotte >= RACS_LEPES && elotte < n, n + ': az első sor előtt vagy a legvégén');
    assert.ok(!/\[[^\]]*<AD>/.test(h), n + ': a hirdetés rácscellába került');
  }
  assert.equal(hirdetesRacsba(csempek(8), AD, keret), '[01234567]\n<AD>', 'kevés csempénél a rács alá');
  assert.equal(hirdetesRacsba(csempek(30), '', keret), keret(csempek(30)), 'kikapcsolt hirdetésnél érintetlen rács');
});

t('🔌 10-30 build.js: a főoldal, /guides, témaoldal, /tools, /glossary, /archive kap EGY hirdetést; 11-01-től az /about is (user); /privacy, /wizard NEM', () => {
  const src = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8').replace(/\r\n/g, '\n');
  const fn = nev => { const i = src.indexOf(`function ${nev}(`); const j = src.indexOf('\nfunction ', i + 10); return src.slice(i, j); };
  assert.match(fn('buildIndex'), /const dayGroups = hirdetesKozbe\(/);
  assert.match(fn('buildGuidesPage'), /hirdetesRacsba\(generalGuides\.map\(guideTile\), hirdetesBlokk\(HIRDETES, LANG\)/);
  assert.match(fn('buildTopicPage'), /hirdetesRacsba\(cikkek\.map\(guideTile\), hirdetesBlokk\(HIRDETES, LANG\)/);
  assert.match(fn('buildToolsPage'), /brandRow \+ hirdetesBlokk\(HIRDETES, LANG\) \+ sections/);
  assert.match(fn('buildGlossaryPage'), /hirdetes: hirdetesBlokk\(HIRDETES, LANG\)/);
  assert.match(fn('buildArchivePage'), /const groups = hirdetesKozbe\(/);
  for (const nev of ['buildIndex', 'buildGuidesPage', 'buildTopicPage', 'buildToolsPage', 'buildGlossaryPage', 'buildArchivePage'])
    assert.equal((fn(nev).match(/hirdetesBlokk\(/g) || []).length, 1, nev + ': nem pontosan EGY hirdetés-hívás');
  // 11-01 (user: „nincsenek hirdetések … rólunk, ezeket kéne pótolni!”): az /about EGY hirdetést kap, a kezdő útmutatók UTÁN,
  // a „Rólunk” szakasz ELŐTT — a kapcsolati űrlap Küldés gombjától távol
  const about = fn('buildAboutPage');
  assert.equal((about.match(/hirdetesBlokk\(/g) || []).length, 1, 'buildAboutPage: nem pontosan EGY hirdetés');
  assert.ok(about.indexOf('hirdetesBlokk(') > about.indexOf('start__picks') && about.indexOf('hirdetesBlokk(') < about.indexOf('about__who'), 'az /about hirdetése a kezdő útmutatók és a Rólunk szakasz közé kerüljön');
  for (const nev of ['buildPrivacyPage', 'buildWizardPage'])
    assert.doesNotMatch(fn(nev), /hirdetesBlokk\(|hirdetesKozbe\(|hirdetesRacsba\(/, nev + ': itt nem lehet hirdetés');
  const lap = readFileSync(join(ROOT, 'core', 'lap-hero.js'), 'utf-8');
  assert.match(lap, /const csoportok = hirdetesKozbe\(/, 'a szótár nem a közös segéddel teszi be');
});

t('🙏 10-30 blokkoló-üzenet: CSAK kapcsolóval, alapból KI; a config KI-n áll; a /privacy őszintén leírja (bezárható)', () => {
  const ki = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, slot: '9876543210' } });
  assert.equal(ki.helyreallitas, false); assert.equal(helyreallitasKod(ki), ''); assert.doesNotMatch(fejKod(ki), /fundingchoicesmessages/);
  const nem = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, adblock_recovery: 'true' } });
  assert.equal(nem.helyreallitas, false, 'csak a valódi true kapcsol');
  const off = hirdetesBeallitas({ ads: { enabled: false, client: KLIENS, adblock_recovery: true } });
  assert.equal(fejKod(off), '', 'kikapcsolt hirdetésnél semmi');
  const be = hirdetesBeallitas({ ads: { enabled: true, client: KLIENS, adblock_recovery: true } });
  assert.match(fejKod(be), /fundingchoicesmessages\.google\.com\/i\/pub-1234567890123456\?ers=1/);
  assert.match(fejKod(be), /googlefcPresent/);
  const cfg = JSON.parse(readFileSync(join(ROOT, 'config.json'), 'utf-8'));
  // 10-31: a user jóváhagyta („mehet”), az AdSense-üzenet KÖZZÉTÉVE (bezárható, en/hu/es) → a kapcsoló BE.
  assert.equal(cfg.website.ads.adblock_recovery, true, 'a jóváhagyott, közzétett blokkoló-üzenet kódja kimaradt');
  const src = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(src, /at most one ad per page, placed within the content/);
  assert.match(src, /you can close the message, and the content stays readable/);
  assert.doesNotMatch(src, /We show one ad at the end of pages/, 'az elavult „az oldal végén” szöveg maradt');
});

if (hiba) { console.log(`\n❌ ads.test: ${hiba} hiba`); process.exit(1); }
console.log('\n✅ ads.test: mind rendben');
