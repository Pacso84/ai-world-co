// core/guide-prune.js — a 60 napja olvasatlan útmutatók törlés-döntése (2026-10-14, user:
// „ha 60 napig nem volt olvasó, minek tartjuk!"). Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import {
  SITE, CSONKA_SOR, MAX_BECSULT, pruneBeallitas, latogatasok, lefedettseg, torlendok,
  linkAlakok, linkekKi, toroltListaFrissit, toroltUrlek, maiToroltDb, toroltHalottak
} from './guide-prune.js';
import { CSALAS_UTMUTATOK } from './csalas-oldal.js';

let pass = 0;
const t = (n, f) => { f(); pass++; console.log('  ✅ ' + n); };
console.log('🧪 guide-prune\n');

const NAP = 864e5;
const MOST = Date.parse('2026-10-14T12:00:00Z');
const d = n => new Date(MOST - n * NAP).toISOString().slice(0, 10);
// Teljes, 70 napos napló: minden napon 1 „zaj" sor, a megadott slugok látogatásaival.
const naplo = (latogatott = {}) => {
  const days = {};
  for (let i = 1; i <= 70; i++) days[d(i)] = [{ path: '/', visits: 5, views: 6 }, { path: '/article/zaj-hir', visits: 1, views: 1 }];
  for (const [path, nap] of Object.entries(latogatott)) days[d(nap)].push({ path, visits: 1, views: 1 });
  return days;
};
const ut = (slug, korNap) => ({ file: `ARTICLE_GUIDE_${slug}.json`, slug, published_at: new Date(MOST - korNap * NAP).toISOString() });

t('beállítás: alap 60 nap / 25 db; csak a kifejezett false kapcsol ki; 30 nap alá nem engedünk', () => {
  assert.deepEqual(pruneBeallitas({}), { be: true, napok: 60, max: 25 });
  assert.deepEqual(pruneBeallitas({ content: { guide_prune: { enabled: false } } }).be, false);
  assert.equal(pruneBeallitas({ content: { guide_prune: { days: 6 } } }).napok, 60, '🔴 egy elgépelt 6 nap tömeges törlést indítana');
  assert.equal(pruneBeallitas({ content: { guide_prune: { days: 90, max_per_run: 10 } } }).napok, 90);
  assert.equal(pruneBeallitas({ content: { guide_prune: { max_per_run: 5000 } } }).max, 100);
});

t('látogatás: a 3 nyelvi útvonal együtt számít, az ablakon kívüli nap nem', () => {
  const days = naplo({ '/hu/article/a': 3, '/es/article/b': 10, '/article/c': 65 });
  const v = latogatasok(days, d(1), 60);
  assert.equal(v.get('a'), 1);
  assert.equal(v.get('b'), 1);
  assert.equal(v.get('c'), undefined, 'a 65 napja volt látogatás az ablakon kívül esik');
});

t('🛡️ látogatás: a csalás-hír teljes oldala (/scams/<slug>) is a hír olvasója; a /scams gyűjtő nem cikk', () => {
  const days = naplo({ '/scams/csalas-a': 3, '/hu/scams/csalas-a': 4, '/article/csalas-a': 5, '/scams': 2, '/es/scams': 2 });
  const v = latogatasok(days, d(1), 60);
  assert.equal(v.get('csalas-a'), 3, 'a /scams/<slug> és az /article/<slug> látogatása együtt számít');   // 3 sor × 1 látogatás
  assert.deepEqual([...v.keys()].sort(), ['csalas-a', 'zaj-hir'], 'a /scams gyűjtőoldal nem cikk');
});

t('🔴 lefedettség-kapu: hiányzó nap, üres nap, elavult vagy üres napló → NINCS törlés', () => {
  assert.equal(lefedettseg(naplo(), MOST, 60).ok, true);
  const lyukas = naplo(); delete lyukas[d(30)];
  assert.equal(lefedettseg(lyukas, MOST, 60).ok, false);
  assert.match(lefedettseg(lyukas, MOST, 60).ok_ok, /hiányzó nap/);
  const ures = naplo(); ures[d(10)] = [];
  assert.equal(lefedettseg(ures, MOST, 60).ok, false);
  const regi = {}; for (const [k, v] of Object.entries(naplo())) if (k <= d(5)) regi[k] = v;
  assert.match(lefedettseg(regi, MOST, 60).ok_ok, /elavult/);
  assert.equal(lefedettseg({}, MOST, 60).ok, false);
  assert.equal(lefedettseg(null, MOST, 60).ok, false);
});

t('🔴 I4: a 200 sornál nem rövidebb nap csonka lehet (Cloudflare limit: 200) → NINCS törlés', () => {
  assert.equal(CSONKA_SOR, 1000);   // 10-22: a napló NAPI_LIMIT-je (robotszűrő)
  const days = naplo();
  days[d(20)] = Array.from({ length: CSONKA_SOR }, (_, i) => ({ path: `/x${i}`, visits: 1, views: 1 }));
  const lf = lefedettseg(days, MOST, 60);
  assert.equal(lf.ok, false);
  assert.match(lf.ok_ok, /csonka lehet/);
  assert.match(lf.ok_ok, new RegExp(d(20)));
  days[d(20)].pop();
  assert.equal(lefedettseg(days, MOST, 60).ok, true, '199 sor még rendben');
});

t('🔴 10-16 élesben: gyanúsan szegény nap az ablakban (a szokásos sorszám negyede alatt) → NINCS törlés', () => {
  const days = {};
  for (let i = 1; i <= 70; i++) days[d(i)] = Array.from({ length: 40 }, (_, k) => ({ path: '/p' + k, visits: 1, views: 1 }));
  assert.equal(lefedettseg(days, MOST, 60).ok, true);
  days[d(2)] = [{ path: '/article/anthropic-x', visits: 100, views: 100 }];
  const lf = lefedettseg(days, MOST, 60);
  assert.equal(lf.ok, false, '🔴 a sérült napon olvasott útmutató „olvasatlannak" látszana');
  assert.match(lf.ok_ok, /gyanúsan kevés/);
  assert.match(lf.ok_ok, new RegExp(d(2)));
  days[d(2)] = days[d(3)].slice(0, 12);
  assert.equal(lefedettseg(days, MOST, 60).ok, true, 'egy csendesebb nap (a szokásos negyede felett) rendben');
});

t('🔴 11-24 élesben: NÖVEKVŐ forgalom — a régi, csendes, de a maga idejében szokásos nap NEM hibás (a környezetéhez mérjük)', () => {
  // Élő napló 11-24: augusztusban napi 10–20 sor, novemberben 50–250 → a 90 napos medián ~41; a 08-29 (10 sor,
  // szomszédai 12 és 15) a „negyed alatt” mérce miatt 11-22 óta minden futásban megállította a hír-törlést (127 vár).
  const sorok = n => Array.from({ length: n }, (_, k) => ({ path: '/p' + k, visits: 1, views: 1 }));
  const days = {};
  for (let i = 1; i <= 70; i++) days[d(i)] = sorok(i <= 35 ? 60 : 12);
  days[d(50)] = sorok(10);
  assert.equal(lefedettseg(days, MOST, 60).ok, true, '🔴 a régi csendes nap megállítja a törlést');
  // a valódi hibás nap (1 sor) a régi, kis forgalmú szakaszban is megállít
  days[d(50)] = sorok(1);
  const lf = lefedettseg(days, MOST, 60);
  assert.equal(lf.ok, false, 'a régi szakasz hibás napja átcsúszott');
  assert.match(lf.ok_ok, new RegExp(d(50)));
  // és a friss szakaszban is (a 10-16-i eset: 1 sor a szokásos ~60 helyett)
  days[d(50)] = sorok(12);
  days[d(5)] = sorok(1);
  assert.equal(lefedettseg(days, MOST, 60).ok, false, 'a friss hibás nap átcsúszott');
});

t('I1: maiToroltDb — a törölt-lista MA (UTC) bejegyzéseit számolja', () => {
  const lista = [{ slug: 'a', at: new Date(MOST).toISOString() }, { slug: 'b', at: new Date(MOST - 3600e3).toISOString() }, { slug: 'c', at: new Date(MOST - NAP).toISOString() }];
  assert.equal(maiToroltDb(lista, MOST), 2);
  assert.equal(maiToroltDb(null, MOST), 0);
  assert.equal(maiToroltDb({}, MOST), 0);
});

t('jelölt: legalább 60 napos ÉS 60 napja 0 olvasó; a legrégebbi előre; futásonként max', () => {
  const cikkek = [ut('olvasott', 100), ut('ures-regi', 120), ut('ures-uj', 30), ut('ures-kozep', 80), ut('datum-nelkul', 0), ut('olvasott2', 90)];
  cikkek[4].published_at = '';
  // 4 régi útmutatóból 2 olvasatlan (50%) — a 60%-os gyanú-kapu alatt marad
  const days = naplo({ '/article/olvasott': 20, '/hu/article/olvasott2': 5 });
  const r = torlendok({ cikkek, days, now: MOST, ablakNap: 60, max: 1 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.jeloltek.map(x => x.slug), ['ures-regi', 'ures-kozep'], '🔴 olvasott, fiatal vagy dátum nélküli útmutató is törlődne');
  assert.deepEqual(r.torlendo.map(x => x.slug), ['ures-regi']);
});

t('🛡️ VÉDETT: a /scams oldal útmutatói (CSALAS_UTMUTATOK) olvasatlanul sem törlődnek (11-30: a phishing-útmutató eltűnt a /scams-ról)', () => {
  const vedettSlug = CSALAS_UTMUTATOK[0];
  const cikkek = [ut(vedettSlug, 120), ut('ures-regi', 120), ut('olvasott', 100), ut('olvasott2', 100)];
  const days = naplo({ '/article/olvasott': 3, '/article/olvasott2': 3 });
  const r = torlendok({ cikkek, days, now: MOST, ablakNap: 60, max: 25 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.jeloltek.map(x => x.slug), ['ures-regi'], '🔴 a /scams-on linkelt útmutató is törlődne');
  const r2 = torlendok({ cikkek, days, now: MOST, ablakNap: 60, max: 25, vedett: new Set() });
  assert.ok(r2.jeloltek.some(x => x.slug === vedettSlug), 'üres védett-listával a szabály a régi');
});

t('🔴 Review Focus 1: ha a naplóban egyetlen cikk-látogatás sincs (útvonal-formátum változott) → nincs törlés', () => {
  const days = {};
  for (let i = 1; i <= 70; i++) days[d(i)] = [{ path: '/guides/valami', visits: 3, views: 3 }];
  const r = torlendok({ cikkek: [ut('a', 100), ut('b', 100)], days, now: MOST, ablakNap: 60, max: 25 });
  assert.equal(r.ok, false);
  assert.match(r.ok_ok, /egyetlen cikk-látogatás/);
});

t('🔴 Review Focus 1: ha a régi útmutatók több mint 60%-a jelölt → gyanús, nincs törlés', () => {
  const cikkek = [ut('a', 100), ut('b', 100), ut('c', 100), ut('d', 100), ut('e', 100)];
  const r = torlendok({ cikkek, days: naplo({ '/article/a': 3 }), now: MOST, ablakNap: 60, max: 25 });
  assert.equal(r.ok, false, '4 az 5-ből (80%) olvasatlan — ez mérési hibára utal');
  assert.match(r.ok_ok, /60%/);
  const rendben = torlendok({ cikkek, days: naplo({ '/article/a': 3, '/article/b': 3, '/article/c': 3 }), now: MOST, ablakNap: 60, max: 25 });
  assert.equal(rendben.ok, true);
  assert.equal(rendben.jeloltek.length, 2);
});

t('linkkivétel: abszolút, relatív és nyelvi alak; a hasonló, hosszabb slug linkje MARAD', () => {
  assert.deepEqual(linkAlakok('x'), [
    `${SITE}/article/x`, '/article/x', `${SITE}/article/x.html`, '/article/x.html',
    `${SITE}/hu/article/x`, '/hu/article/x', `${SITE}/hu/article/x.html`, '/hu/article/x.html',
    `${SITE}/es/article/x`, '/es/article/x', `${SITE}/es/article/x.html`, '/es/article/x.html'
  ]);
  assert.equal(linkekKi('[x](https://aiworldhq.com/article/slug-a.html)', ['slug-a']).md, 'x', 'M2: a .html alak is kiesik');
  const md = 'A [régi](https://aiworldhq.com/article/slug-a) és [rel](/hu/article/slug-a/) meg [más](/article/slug-a-b) link.';
  const r = linkekKi(md, ['slug-a']);
  assert.equal(r.md, 'A régi és rel meg [más](/article/slug-a-b) link.');
  assert.equal(r.db, 2);
  assert.deepEqual(linkekKi('', ['x']), { md: '', db: 0 });
});

t('törölt-lista: új bejegyzés be, 30 napnál régebbi ki; IndexNow csak a 48 órán belülit kéri', () => {
  const regi = [{ slug: 'nagyon-regi', at: new Date(MOST - 40 * NAP).toISOString() }, { slug: 'tegnapi', at: new Date(MOST - NAP).toISOString() }];
  const l = toroltListaFrissit(regi, ['mai'], MOST);
  assert.deepEqual(l.map(x => x.slug), ['tegnapi', 'mai']);
  assert.deepEqual(toroltListaFrissit(null, [], MOST), []);
  const urlek = toroltUrlek([{ slug: 'mai', at: new Date(MOST).toISOString() }, { slug: 'regi', at: new Date(MOST - 3 * NAP).toISOString() }], SITE, ['', '/es'], MOST, 48);
  assert.deepEqual(urlek, [`${SITE}/article/mai`, `${SITE}/es/article/mai`]);
});

// ── BEKÖTÉS (forrás-alapú: a housekeeping.js és az indexnow.js NEM importálható) ──
import { readFileSync } from 'node:fs';
const forras = p => readFileSync(new URL('../' + p, import.meta.url), 'utf-8').replace(/\r\n/g, '\n');

t('🔌 Házmester: a hírtörlés UTÁN, az árva-takarítás ELŐTT fut; a 3 kaput a modul adja', () => {
  const hk = forras('core/housekeeping.js');
  assert.match(hk, /import \{ pruneBeallitas, torlendok, linkekKi, toroltListaFrissit, maiToroltDb, toroltHalottak \} from '\.\/guide-prune\.js';/);
  assert.match(hk, /pruneOldNews\(\);\n\s*pruneUnreadGuides\(\);/, '🔴 a takarító nincs bekötve, vagy rossz helyen fut');
  const fn = hk.slice(hk.indexOf('function pruneUnreadGuides()'), hk.indexOf('function linkekKiMindenhol('));
  assert.ok(fn.length > 100, 'nincs pruneUnreadGuides()');
  assert.match(fn, /torlendok\(\{ cikkek, days, now: Date\.now\(\), ablakNap: b\.napok, max: keret \}\)/);
  assert.match(fn, /const keret = Math\.max\(0, b\.max - maiDb\)/, '🔴 I1: a keret futásonkénti, nem napi');
  assert.match(fn, /const maiDb = maiToroltDb\(lista\)/);
  assert.match(fn, /ma \$\{maiDb \+ r\.torlendo\.length\} db törölve/, 'I1: a riport a nap összesítőjét mutassa');
  assert.match(fn, /if \(!b\.be\) return;/);
  assert.match(fn, /catch \{ report\.push\('⚠️ nézetlen útmutató-törlés kihagyva: a config\.json nem olvasható'\); return; \}/, '🔴 I2: hibás config → a kapcsoló nem nyílhat ki');
  assert.match(fn, /try \{ linkDb = linkekKiMindenhol\(slugok\); \} catch/, 'M3');
  assert.match(fn, /if \(!r\.ok\) \{ report\.push\(`⚠️ nézetlen útmutató-törlés kihagyva: \$\{r\.ok_ok\}`\); return; \}/);
  assert.match(fn, /utmutatoE\(f, d\)/, 'csak útmutató törlődhet');
  assert.match(fn, /lejartCeluakNelkul\(/, 'a rá mutató átirányítások maradnának');
  assert.match(fn, /linkekKiMindenhol\(slugok\)/, 'a többi cikkben halott link maradna');
  assert.match(fn, /toroltListaFrissit\(/, 'az IndexNow nem tudna a törlésről');
  assert.match(fn, /if \(!DRY\)/, 'a --dry próba is törölne');
});

t('🔌 config: content.guide_prune be, 60 nap, 25/futás', () => {
  const cfg = JSON.parse(forras('config.json'));
  assert.deepEqual(pruneBeallitas(cfg), { be: true, napok: 60, max: 25 });
  assert.match(cfg.content.guide_prune._comment, /naponta max_per_run/);
});

t('🔌 IndexNow: a 48 órán belül törölt útmutatókat is bejelenti', () => {
  const ix = forras('core/indexnow.js');
  assert.match(ix, /import \{ toroltUrlek \} from '\.\/guide-prune\.js';/);
  assert.match(ix, /toroltUrlek\(lista, site, LANGS, now, FRESH_HOURS\)/);
});

t('🔴 10-15: a forgalmi napló a törlés ELŐTT frissül (az előző nap olvasója is számít)', () => {
  // Élesben: egy útmutató spanyol változatát 10-14-én 1 ember olvasta, a napló viszont csak
  // a futás VÉGÉN frissült — a 10-15 hajnali törlés még nem látta. User: „csak akkor törlünk
  // útmutatót, ha 60 napig nem olvassa senki!"
  const yml = forras('.github/workflows/auto.yml');
  const naplo = yml.indexOf('- name: Forgalom-napló frissítése a törlés előtt');
  const hazmester = yml.indexOf('- name: Házmester (halott adat takarítása)');
  assert.ok(naplo > 0 && hazmester > naplo, '🔴 a Házmester a friss napló NÉLKÜL dönt a törlésről');
  assert.match(yml.slice(naplo, hazmester), /run: node core\/traffic-log\.js \|\| true/);
  assert.match(yml.slice(naplo, hazmester), /CF_ANALYTICS_TOKEN: \$\{\{ secrets\.CF_ANALYTICS_TOKEN \}\}/, 'kulcs nélkül a lépés üresen fut');
});

t('🧹 UTÓTAKARÍTÁS (10-24, napi riport: 5 halott belső link maradt egy már törölt hírre): a törölt-listák NEM élő slugjai, egyszer', () => {
  const hirek = [{ slug: 'old-news', at: 'x' }, { slug: 'old-news', at: 'y' }, { slug: 'came-back', at: 'x' }];
  const utm = [{ slug: 'old-guide', at: 'x' }, { nincs: 'slug' }];
  assert.deepEqual(toroltHalottak([hirek, utm, null, 'szemét'], new Set(['came-back', 'live'])), ['old-news', 'old-guide']);
  assert.deepEqual(toroltHalottak([], new Set()), []);
});

t('🔌 Házmester: az utótakarítás MINDEN futásban lefut, az élő cikkek újraolvasása UTÁN', () => {
  const hk = forras('core/housekeeping.js');
  const main = hk.slice(hk.indexOf('async function main()'));
  assert.match(main, /\(\{ files, slugs \} = liveArticles\(\)\);\n\s*halottLinkUtotakaritas\(slugs\);/, '🔴 nincs bekötve, vagy az újraolvasás előtt fut');
  const fn = hk.slice(hk.indexOf('function halottLinkUtotakaritas('), hk.indexOf('function halottLinkUtotakaritas(') + 1400);
  assert.match(fn, /toroltHalottak\(\[/);
  assert.match(fn, /torolt-hirek\.json/); assert.match(fn, /torolt-utmutatok\.json/);
  assert.match(fn, /linkekKiMindenhol\(/);
  assert.match(fn, /if \(DRY/, 'a --dry próba is írna');
});

t('🟡 10-26: a becsült (mintavételezett) nap jelen lévőnek számít, a szegény-nap mérce alól kivétel — de legfeljebb MAX_BECSULT', () => {
  const days = {};
  for (let i = 1; i <= 70; i++) days[d(i)] = Array.from({ length: 40 }, (_, k) => ({ path: '/p' + k, visits: 1, views: 1 }));
  const becsult = (n, elso) => [elso, ...Array.from({ length: n - 1 }, (_, k) => ({ path: '/b' + k, visits: 1, views: 1, becsult: true }))];
  // egy becsült nap (a szokásos sorszám negyede felett): régen „hiányzó” → most rendben
  days[d(3)] = becsult(30, { path: '/article/olvasott', visits: 4, views: 4, becsult: true });
  assert.equal(lefedettseg(days, MOST, 60).ok, true);
  // ami a becsült napon olvasott, olvasott marad
  assert.equal(latogatasok(days, d(1), 60).get('olvasott'), 4);
  // 🔴 független átnézés 10-26: a 10-16-i hibás válasz („1 sor, 100 látogató”) becsültként se menjen át
  const jo = days[d(9)];
  days[d(9)] = [{ path: '/', visits: 100, views: 100, becsult: true }];
  assert.match(lefedettseg(days, MOST, 60).ok_ok, /becsült .* gyanúsan kevés/);
  days[d(9)] = becsult(20, { path: '/x', visits: 1, views: 1, becsult: true });
  assert.equal(lefedettseg(days, MOST, 60).ok, true, `${MAX_BECSULT} becsült nap még rendben`);
  days[d(20)] = becsult(20, { path: '/y', visits: 1, views: 1, becsult: true });
  const lf = lefedettseg(days, MOST, 60);
  assert.equal(lf.ok, false, 'a 3. becsült nap → nincs törlés');
  assert.match(lf.ok_ok, /túl sok becsült/);
  // a jelöletlen szegény nap továbbra is megállít
  days[d(20)] = [{ path: '/y', visits: 1, views: 1 }];
  assert.match(lefedettseg(days, MOST, 60).ok_ok, /gyanúsan kevés/);
  void jo;
});

t('12-25: a „Read the full story” sor a törölt cikkel együtt megy, a mondatbeli link szövege marad', () => {
  const U = SITE + '/hu/article/torolt';
  const r = linkekKi(`Szöveg.\n\n**[Olvasd el a teljes sztorit →](${U})**\n\nLásd a [másikat](${U}) is.\n[Read the full story](${SITE}/article/elo)`, ['torolt']);
  assert.ok(!r.md.includes('teljes sztorit') && r.md.includes('Lásd a másikat is.') && r.md.includes('/article/elo'), r.md);
  assert.equal(r.db, 2);
});


console.log('\n✅ guide-prune.test: mind a ' + pass + ' eset rendben');
