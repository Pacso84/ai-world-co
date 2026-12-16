// Menü + „Kezdd itt” / „Rólunk” összevonás (2026-10-17, user: „a Kezdd itt és a Rólunkat
// nem tudnánk összerakni egybe? így hülyén néz ki! és az első menü legyen a Hírek!” →
// „Rólunk a menü végén”). Forrás-oldali őr: a build helyben NEM futtatható.
// Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { vagoSzoveg } from './videovago-szoveg.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
const csalasSrc = ['csalas-oldal.js', 'packs-text.js'].map(f => readFileSync(join(ROOT, 'core', f), 'utf-8')).join('\n');   // a Csalások és a PDF-pont felirata itt él
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
const sablon = nev => {
  const i = src.indexOf('function ' + nev + '(');
  assert.ok(i >= 0, 'nincs ' + nev + ' a build.js-ben');
  const vege = src.indexOf('\nfunction ', i + 10);
  return src.slice(i, vege > 0 ? vege : src.length);
};
const menu = () => {
  const m = src.match(/<nav class="navbar__nav" id="navMenu">([\s\S]*?)<\/nav>/);
  assert.ok(m, 'nincs főmenü');
  return m[1].split(/\r?\n/).map(s => s.trim()).filter(Boolean);
};

console.log('\n🧪 menu-rolunk');

t('🧭 a főmenü ELSŐ pontja a Hírek, és nincs külön „Kezdd itt”', () => {
  const sorok = menu();
  assert.match(sorok[0], /href="\$\{homePath\}">\$\{T\.news\}</, 'az első menüpont nem a Hírek: ' + sorok[0]);
  assert.ok(!sorok.some(s => s.includes('startPath') || s.includes('nav--star')), '🔴 maradt külön „Kezdd itt” menüpont');
});

t('🧭 a „Rólunk” a menü VÉGÉN van (a feltételes Ko-fi pontok után)', () => {
  const sorok = menu();
  assert.match(sorok.at(-1), /href="\$\{aboutPath\}">\$\{tr\('aboutNav'\)\}</, 'az utolsó menüpont nem a Rólunk: ' + sorok.at(-1));
  assert.equal(sorok.filter(s => s.includes('aboutPath')).length, 1, 'a Rólunk pontosan egyszer');
});

t('🧭 menü 2 (10-18, user: „nem látom se a Prompt-tárat, se a másikat” → „Mindkettő előre”): Hírek · 🔥 Felkapott · Útmutatók · 📋 Prompt-tár · Eszközök …; Archívum a láblécben', () => {
  const sorok = menu();
  // 2026-10-21: az ingyenes eszközök a Prompt-tár TETEJÉN vannak, nem külön menüpontban (user: „a prompttárral vond össze!”)
  const sorrend = ['${T.news}', "/trending\">🔥 ${tr('trNav')}", '${T.guides}', "/prompts\">📋 ${tr('plNavS')}", '${T.tools}', "${tr('glossNav')}"];
  sorrend.forEach((k, i) => assert.ok(sorok[i] && sorok[i].includes(k), `a(z) ${i + 1}. menüpont nem ez: ${k} (hanem: ${sorok[i]})`));
  // 🛡️ 2026-11-27 (csalás-figyelő, spec 8.6): a „Csalások” közvetlenül a Felkapott után, CSAK a kapcsoló mögött
  assert.match(sorok[1], /\/trending">🔥 \$\{tr\('trNav'\)\}<\/a>\$\{CSALAS_FIGYELO_BE \? `<a href="\$\{LP\}\/scams">🛡️ \$\{tr\('scNav'\)\}<\/a>` : ''\}/, 'a Csalások nem a Felkapott után / nem a kapcsoló mögött');
  assert.ok(!sorok.some(s => s.includes('archivePath')), 'az Archívum még a menüben van');
  assert.match(src, /<a href="\$\{archivePath\}">🗂️ \$\{tr\('archNavS'\)\}<\/a>/, 'az Archívum nincs a láblécben');
  assert.equal((src.match(/plNavS: '/g) || []).length, 3, 'a rövid Prompt-tár menüfelirat nem 3 nyelven');
});

t('🎬 12-16 (user: „én nem látom a kreátor oldalt” → „de a fő menüben legyen”): a Kreátor-műhely a főmenüben, a Prompt-tár után, a kapcsoló mögött, 3 nyelven', () => {
  const sor = menu().find(s => s.includes('/prompts">'));
  assert.match(sor, /plNavS'\)\}<\/a>\$\{KREATOR_MUHELY_BE \? `<a href="\$\{LP\}\/\$\{VAGO_UTAK\.muhely\}">🎬 \$\{escapeHtml\(vagoSzoveg\(LANG\)\.muhely\.menu\)\}<\/a>` : ''\}/, '🔴 a Kreátor-műhely nincs a főmenüben (csak a /more-tools és a /prompts kártyájáról érhető el = senki nem találja meg)');
  const nevek = ['en', 'hu', 'es'].map(l => vagoSzoveg(l).muhely.menu);
  assert.ok(nevek.every(n => n && n.length <= 14), 'hiányzó vagy túl hosszú menüfelirat (a spanyol sor épp elfér): ' + nevek.join(' | '));
  assert.equal(new Set(nevek).size, 3, 'a menüfelirat nincs lefordítva: ' + nevek.join(' | '));
});

// 🔴 2026-12-16: a 11-27-i „Csalások” pont óta a hu/es sor jobbra kilógott a fejlécből, és senki nem vette észre.
// A szélességek Chrome-ban MÉRVE (13,5 px-es betű). Ha egy felirat változik vagy új pont jön: böngészőben újramérni, és ide beírni.
const MERT_MENU = {
  en: { felirat: ['News', 'Trending', 'Scams', 'Guides', 'Prompts', 'Make Videos', 'AI tools', 'Dictionary', 'Free PDFs', 'About us'], px: 609 },
  hu: { felirat: ['Hírek', 'Felkapott', 'Csalások', 'Útmutatók', 'Prompt-tár', 'Videókészítés', 'AI eszközök', 'Kisszótár', 'Ingyenes PDF-ek', 'Rólunk'], px: 721 },
  es: { felirat: ['Noticias', 'Tendencias', 'Estafas', 'Guías', 'Prompts', 'Crear vídeos', 'Herramientas IA', 'Diccionario', 'PDF gratis', 'Quiénes somos'], px: 736 }
};
t('📏 12-16: a főmenü sora MINDHÁROM nyelven elfér a fejlécben (mért szélesség-költségvetés), és minden felirat mérve van', () => {
  const css = readFileSync(join(ROOT, 'website', 'assets', 'style.css'), 'utf-8').replace(/\/\*[\s\S]*?\*\//g, '');
  const szabaly = k => { const i = css.indexOf('\n' + k + ' {'); assert.ok(i >= 0, 'nincs szabály: ' + k); return css.slice(i, css.indexOf('}', i)); };
  const px = (k, rx) => { const m = szabaly(k).match(rx); assert.ok(m, k + ': nem olvasható ' + rx); return Number(m[1]); };
  const doboz = px('.navbar__inner', /max-width:\s*(\d+)px/) - 2 * px('.navbar__inner', /padding:\s*\d+px (\d+)px/);
  const koz = px('.navbar__inner', /gap:\s*(\d+)px/), pontkoz = px('.navbar__nav', /gap:\s*(\d+)px/);
  assert.equal(px('.navbar__nav a', /font-size:\s*([\d.]+)px/), 13.5, 'más a menü betűmérete → mérd újra a MERT_MENU-t');
  assert.equal(px('.navbar__logo', /font-size:\s*([\d.]+)px/), 19, 'más a logó betűmérete → mérd újra (182 px)');
  const pontok = menu().join('\n').match(/<a href/g).length - 1;   // a SUPPORT (Ko-fi) pont ki van kapcsolva
  for (const [l, m] of Object.entries(MERT_MENU)) {
    assert.equal(m.felirat.length, pontok, '🔴 új vagy eltűnt menüpont: mérd újra a sort böngészőben (' + l + ')');
    for (const n of m.felirat) assert.ok(src.includes("'" + n + "'") || vagoSzoveg(l).muhely.menu === n || csalasSrc.includes("'" + n + "'"), `🔴 a(z) „${n}” (${l}) felirat megváltozott → mérd újra`);
    const kell = 182 + 81 + 2 * 38 + 4 * koz + m.px + (pontok - 1) * pontkoz;   // logó + nyelvválasztó + 🔍 + ☾ + közök + menü
    assert.ok(kell <= doboz - 8, `🔴 ${l}: a fejléc sora ${kell} px, a doboz ${doboz} px → jobbra kilóg („elcsúszott”)`);
  }
});

t('🍔 12-16: 761–1420 px között (laptop, tablet) is van menügomb — a web-designer mobil CSS-e nem rejtheti el feltétel nélkül', () => {
  const css = readFileSync(join(ROOT, 'website', 'assets', 'style.css'), 'utf-8');
  assert.match(css, /@media \(max-width: 1420px\) \{[\s\S]{0,200}\.navbar__burger \{ display: flex; \}/, 'a style.css 1420 px alatt nem mutatja a menügombot');
  for (const f of [['agents', 'designer', 'web-designer.js'], ['website', 'design.json']]) {
    let sz = readFileSync(join(ROOT, ...f), 'utf-8');
    sz = f[1] === 'design.json' ? JSON.parse(sz).mobileCss : sz.slice(sz.indexOf('RESPONSIVE_CSS = `') + 18, sz.indexOf('`;', sz.indexOf('RESPONSIVE_CSS = `')));
    const elso = sz.slice(0, sz.indexOf('@media')).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/\.navbar__burger\s*\{[^}]*display:\s*none/.test(elso), '🔴 ' + f.join('/') + ': a menügomb feltétel nélkül rejtve → 761–1420 px között se menüsor, se gomb');
  }
});

t('📄 a Rólunk oldal TETEJÉN a „Kezdd itt” rész, ALATTA a bizalmi kártyák', () => {
  const s = sablon('buildAboutPage');
  // 2026-10-28: az aranyszabály (startS3) a fejléc papírlapjára költözött → a startTitle után, a startS2 ELÉ
  const sorrend = ["tr('startTitle')", "'startS3h'", "'startS2h'", 'href="wizard"', 'href="prompts"', 'startPicks(', "tr('aboutTitle')", '${cards}'];
  assert.ok(s.includes("'aboutTeamH'") && s.includes("'aboutAiH'"), 'eltűnt egy bizalmi kártya');
  const torzs = s.slice(s.indexOf('const body'));
  let elozo = -1;
  for (const k of sorrend) {
    const i = torzs.indexOf(k);
    assert.ok(i >= 0, 'hiányzik a Rólunk oldalról: ' + k);
    assert.ok(i > elozo, 'rossz sorrend: ' + k);
    elozo = i;
  }
});

t('📄 a „Mi ez az oldal?” csak EGYSZER szerepel (aboutWho marad, a startS1 kártya nem)', () => {
  const s = sablon('buildAboutPage');
  assert.ok(s.includes("'aboutWhoH'"), 'eltűnt a „Mi az AI World HQ?” kártya (ebben van a nyelvszám)');
  assert.ok(!s.includes("tr('startS1h')"), '🔴 kétszer kérdezi meg, mi ez az oldal');
});

t('🔗 a Rólunk oldal nem linkel a megszűnt /start-ra', () => {
  assert.ok(!/href="start"/.test(sablon('buildAboutPage')), '🔴 önmagára mutató (átirányított) link maradt');
});

t('🗑️ nincs külön start.html és nincs /start a sitemapban', () => {
  assert.ok(!/function buildStartPage\(/.test(src), 'megmaradt a buildStartPage');
  assert.ok(!/'start\.html'/.test(src), '🔴 még íródik start.html');
  assert.ok(!/\$\{lp\}\/start`/.test(src), '🔴 a /start még a sitemapban van');
});

t('↪️ a régi /start (minden élő nyelven) 301-gyel a Rólunk oldalra visz — a 10-17-i könyvtári levelek erre linkelnek', () => {
  assert.match(src, /const startRules = SITE_LANGS\.map\(l => `\$\{langPrefix\(l\)\}\/start \$\{langPrefix\(l\)\}\/about 301`\)/, 'nincs /start → /about szabály');
  const iras = src.match(/writeFileSync\(join\(OUT_DIR, '_redirects'\), `([^`]*)`/);
  assert.ok(iras && iras[1].includes('${startRules}'), '🔴 a szabály nem kerül be a _redirects-be');
});

t('💬 a chatbot GYIK-ja nem a /start-ra küld', () => {
  assert.ok(!/p: '\/start'/.test(src), "🔴 maradt p: '/start' a kb-ben");
  assert.equal((src.match(/p: '\/about'/g) || []).length >= 3, true, 'a kezdő útmutatós GYIK nem a Rólunk oldalra mutat (3 nyelv)');
});

t('↔️ 10-24 (user: „a felső menü nagyon elcsúszott! nincs középen!”): a fejléc legfeljebb 1280 px — a tartalomhoz (1080) igazodik', () => {
  const css = readFileSync(join(ROOT, 'website', 'assets', 'style.css'), 'utf-8');
  const blokk = css.slice(css.indexOf('.navbar__inner {'), css.indexOf('}', css.indexOf('.navbar__inner {')));
  const mw = Number((blokk.match(/max-width:\s*(\d+)px/) || [])[1]);
  assert.ok(mw > 0 && mw <= 1280, 'a fejléc ' + mw + ' px — 1536 px-es képernyőn messze kilóg a tartalom szélességéből');
  // a 16 px-es közt a 12-16-i szélesség-költségvetés (lent) váltotta: 1200 px-ben a Csalások óta már nem fért el a sor
  // „…az egész jobbra van csúsztatva a sor!” — a menüpontok KÖZÉPEN (mindkét oldalon auto margó), nem a jobb gombokhoz tapadva
  const nav = css.slice(css.indexOf('.navbar__nav {'), css.indexOf('}', css.indexOf('.navbar__nav {')));
  assert.match(nav, /margin:\s*0 auto/, 'a menü a jobb oldalra csúszik (margin-left: auto)');
});

// 🧰 12-08 (külső átnézés): a Rólunk-oldal „Mit találsz nálunk?” kártyája a saját eszközöket sorolja.
// ŐR: csak ÉLŐ eszközt állíthat — ha valaki kikapcsolja a Videóvágót / Csalás-figyelőt, ez a teszt bukik,
// és vele együtt a kártya szövegét is át kell írni (a Rólunk oldal ne ígérjen nem létező eszközt).
t('🧰 „Mit találsz nálunk?” kártya: 3 nyelven, a Rólunk-oldalon, és csak bekapcsolt eszközt nevez meg', () => {
  assert.ok(sablon('buildAboutPage').includes("'aboutToolsH', 'aboutToolsP'"), 'nincs eszköz-kártya a Rólunk oldalon');
  for (const [kulcs, db] of [['aboutToolsH:', 3], ['aboutToolsP:', 3]]) assert.equal((src.match(new RegExp(kulcs, 'g')) || []).length, db, `${kulcs} nem 3 nyelven`);
  const kapcsolo = (f, nev) => new RegExp(`export const ${nev} = true`).test(readFileSync(join(ROOT, 'core', f), 'utf-8'));
  assert.ok(kapcsolo('videovago-oldal.js', 'KREATOR_MUHELY_BE'), 'a Videóvágó KI van kapcsolva → a Rólunk-kártyából (en/hu/es aboutToolsP) vedd ki!');
  assert.ok(kapcsolo('csalas-figyelo.js', 'CSALAS_FIGYELO_BE'), 'a Csalás-figyelő KI van kapcsolva → a Rólunk-kártyából vedd ki!');
  // ár nem lehet benne (core/ar-tilalom.js elve) — csak „free/ingyenes/gratis”
  const p = src.match(/aboutToolsP: '[^']*'/g).join(' ');
  assert.ok(!/[$€£]\s?\d|\d\s?(USD|EUR|Ft)\b/.test(p), 'ár került a kártyába');
});

if (hiba) { console.log(`\n❌ menu-rolunk.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ menu-rolunk.test: mind rendben');
