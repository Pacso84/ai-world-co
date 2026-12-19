// ===================================================================
// TESZT — TikTok-fotó pótlás (core/tiktok-potlas.js)
// ===================================================================
// INGYENES, hálózat nélküli. Az adatok a 2026-12-19-i VALÓDI eset: a Buffer átvette a 4 képes posztot
// (createPost sikeres → nálunk „elküldve”), majd a TikTok visszadobta őket → örökre kimaradtak volna.
// ===================================================================
import assert from 'assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import {
  BUKAS_MAX, potlandoFotok, fotoUzemzavar, potlasSorrend, kezeltHibak, feladottFotok,
  varjKimenetre, visszavesz, potlasAllapot, potlasSor
} from './tiktok-potlas.js';
import { tiktokFotoSor, maiMarkaDb } from './tiktok-foto.js';
import { bufferProblemak, bufferSor, irBufferGuard } from './buffer-guard.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = async (nev, fn) => {
  try { await fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 tiktok-fotó pótlás\n');

const MOST = Date.parse('2026-12-19T19:41:00Z');
const DROPBOX = 'Dropbox\'s new plugin for ChatGPT lets marketers pull in briefs, brand assets and past campaigns.';
const PICSART = 'Picsart now has native 4K video with sharper motion and better prompt following — the new tools.';
const HELIUM = 'Google\'s new faster, cheaper AI model now appears in the apps you already use every day.';
const it = (slug, facebook, post = {}, isFresh = true) => ({ path: slug + '.json', pubAt: '2026-12-19T01:00:00Z', isFresh, isGuide: false,
  post: { slug, facebook, url: 'https://x/' + slug, posted_at: '2026-12-19T03:53:03Z', posted_tiktok_photo: '2026-12-19T03:53:22.418Z', ...post } });
const n = (id, status, text, createdAt, tipus = 'ImageAsset') => ({ id, status, text: text + '\n\nAI-assisted', createdAt, assets: [{ __typename: tipus }] });
const slugok = l => l.map(x => x.post.slug);

const valodi = [
  n('v1', 'sent', 'There are four settings to check before adding Grok', '2026-12-19T14:00:50.473Z', 'VideoAsset'),
  n('d1', 'error', DROPBOX, '2026-12-19T03:53:21.114Z'),
  n('p1', 'error', PICSART, '2026-12-19T03:53:18.557Z'),
  n('h1', 'sent', HELIUM, '2026-12-18T20:36:34.143Z')
];

await t('🔑 a VALÓDI eset: elküldöttnek jelölt, de a Buffernél elbukott fotó pótlandó; a kiment nem', () => {
  const r = potlandoFotok([it('dropbox', DROPBOX), it('picsart', PICSART), it('helium', HELIUM)], valodi);
  assert.deepEqual(slugok(r), ['dropbox', 'picsart']);
});

await t('🚫 DUPLA POSZT NINCS: ha ugyanaz a szöveg bárhol kiment vagy úton van, nem pótoljuk', () => {
  for (const s of ['sent', 'sending', 'scheduled', 'needs_approval', 'uj_allapot']) {
    assert.deepEqual(potlandoFotok([it('dropbox', DROPBOX)], [n('d2', s, DROPBOX, '2026-12-19T19:00:00Z'), ...valodi]), [], s);
  }
});

await t('🚫 DUPLA POSZT NINCS 2.: az újraküldött poszt azonosítója hiányzik a listából → nem tudjuk, mi lett vele → nem küldjük', () => {
  // 12-19, az eljátszott futás fogta meg: a RÉGI hibás poszt szövege egyezett, az ÚJ (kiment) pedig nem volt a listában.
  assert.deepEqual(potlandoFotok([it('dropbox', DROPBOX, { tiktok_foto_buffer_id: 'uj-ami-nincs-a-listaban' })], valodi), []);
});

await t('a tárolt Buffer-azonosító akkor is talál, ha a szöveg közben változott', () => {
  const x = it('dropbox', 'Egészen más, közben átírt szöveg, ami nem egyezik.', { tiktok_foto_buffer_id: 'd1' });
  assert.deepEqual(slugok(potlandoFotok([x], valodi)), ['dropbox']);
});

await t('nem pótoljuk: régi cikk · videóként már kint · nincs jelölve · a Buffer nem ismeri · rövid szöveg', () => {
  assert.deepEqual(potlandoFotok([
    it('regi', DROPBOX, {}, false), it('videos', DROPBOX, { posted_tiktok: '2026-12-19T05:00:00Z' }),
    it('nincs-jel', DROPBOX, { posted_tiktok_photo: '' }), it('ismeretlen', 'Olyan szöveg, amit a Buffer listája nem tartalmaz sehol sem.'),
    it('rovid', 'Dropbox')
  ], valodi), []);
  assert.deepEqual(potlandoFotok(null, valodi), []);
  assert.deepEqual(potlandoFotok([it('dropbox', DROPBOX)], null), [], 'ismeretlen Buffer-állapotból nem következtetünk');
});

await t('a VIDEÓ hibája nem fotó-hiba', () => {
  assert.deepEqual(potlandoFotok([it('dropbox', DROPBOX)], [n('x', 'error', DROPBOX, '2026-12-19T03:53:21Z', 'VideoAsset')]), []);
});

await t('⏳ üzemzavar: a LEGUTOLSÓ lezárt fotó elbukott (a videók és az úton lévők nem számítanak)', () => {
  assert.equal(fotoUzemzavar(valodi), true);
  assert.equal(fotoUzemzavar([n('u', 'sending', HELIUM, '2026-12-19T19:40:00Z'), ...valodi]), true);
  assert.equal(fotoUzemzavar([n('j', 'sent', HELIUM, '2026-12-19T19:40:00Z'), ...valodi]), false, 'egy sikeres fotó után vége');
  assert.equal(fotoUzemzavar([]), false);
  assert.equal(fotoUzemzavar(null), false);
});

await t('🔑 a visszavett jelölés után a rendes fotó-sor ÚJRA jelöltnek látja, és a mai darabszám is helyes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'potlas-'));
  try {
    const x = it('dropbox', DROPBOX, { posted_threads: '2026-12-19T04:00:00Z', tiktok_foto_buffer_id: 'd1' });
    x.path = join(dir, 'dropbox.json');
    writeFileSync(x.path, JSON.stringify(x.post));
    assert.equal(tiktokFotoSor([x], { now: MOST, keret: 6 }).sor.length, 0, 'a javítás nélkül örökre kimarad');
    visszavesz(x);
    const lemez = JSON.parse(readFileSync(x.path, 'utf-8'));
    assert.equal(lemez.posted_tiktok_photo, '');
    assert.equal(lemez.tiktok_foto_buffer_id, '');
    assert.equal(lemez.tiktok_foto_bukas, 1);
    assert.equal(lemez.posted_threads, '2026-12-19T04:00:00Z', 'más csatorna jelölése nem sérülhet');
    assert.equal(tiktokFotoSor([x], { now: MOST, keret: 6 }).sor.length, 1);
    assert.equal(maiMarkaDb([x], 'posted_tiktok_photo', MOST), 0);
    visszavesz(x);
    assert.equal(JSON.parse(readFileSync(x.path, 'utf-8')).tiktok_foto_bukas, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

await t(`a sor: a legkevesebbszer elbukott elöl, ${BUKAS_MAX} bukás után feladjuk (a többit nem tartja fel)`, () => {
  const nincs = { posted_tiktok_photo: '' };   // a visszavett jelölés
  const a = it('a', 'a', { ...nincs, tiktok_foto_bukas: 2 }), b = it('b', 'b', nincs), c = it('c', 'c', { ...nincs, tiktok_foto_bukas: BUKAS_MAX }), d = it('d', 'd', nincs);
  assert.deepEqual(slugok(potlasSorrend([a, b, c, d])), ['b', 'd', 'a']);
  assert.deepEqual(slugok(feladottFotok([a, b, c, { ...c, isFresh: false }])), ['c']);
});

await t('a próbaposzt kimenetele: sent / error azonnal, különben a végén „sending”; a lekérdezés hibája nem siker', async () => {
  const alvas = async () => {};
  const sorbol = l => async () => l.shift();
  assert.equal(await varjKimenetre(sorbol(['sending', 'sending', 'sent']), { alvas }), 'sent');
  assert.equal(await varjKimenetre(sorbol(['sending', 'error']), { alvas }), 'error');
  assert.equal(await varjKimenetre(async () => null, { alvas, probak: 3 }), 'sending');
  assert.equal(await varjKimenetre(async () => { throw new Error('háló'); }, { alvas, probak: 2 }), 'sending');
});

await t('🔔 riport: amíg a pótlás kezeli, nem ⚠️ „küldd újra”, hanem ⏳ sor; a nem kezelt hiba továbbra is ⚠️', () => {
  const kezelt = kezeltHibak([it('dropbox', DROPBOX), it('picsart', PICSART)], valodi, MOST);
  assert.equal(kezelt, 2);
  const alap = { tokenVan: true, socialMappa: true, csatornaLekerdezes: 'ok', ismertCsatornak: ['tiktok'], hibak: [] };
  const k = hibas => [{ csatorna: 'tiktok', osszes: 10, hibas, statuszok: { error: hibas } }];
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k(2), potlas: { kezelt } }).length, 0);
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k(3), potlas: { kezelt } }).length, 1, 'a harmadikat nem kezeli senki');
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k(2) }).length, 1);
  assert.equal(bufferProblemak({ ...alap, kozzetetel: [{ csatorna: 'threads', hibas: 2, statuszok: {} }], potlas: { kezelt } }).length, 1, 'a Threads hibáját nem takarhatja');
  assert.match(potlasSor({ potlas: { var: 4, uzemzavar: true, ujrakuldve: 0, feladva: 0 } }), /^⏳ .*4 képes poszt vár/);
  assert.match(potlasSor({ potlas: { var: 0, uzemzavar: false, ujrakuldve: 4, feladva: 0 } }), /^🎵 .*4 korábban elbukott képes poszt újraküldve/);
  assert.match(potlasSor({ potlas: { var: 0, uzemzavar: false, ujrakuldve: 0, feladva: 1 } }), /^⚠️ /);
  assert.equal(potlasSor({ potlas: { var: 0, uzemzavar: false, ujrakuldve: 0, feladva: 0 } }), '');
  assert.equal(potlasSor({}), '');
  assert.equal(bufferSor({ problems: [] }), '');
});

await t('🔑 a kezelt fotó-hiba nem takarhat el egy VALÓDI videó-hibát (ugyanaz a 10 legutóbbi poszt számít)', () => {
  const ujabb = Array.from({ length: 9 }, (_, i) => n('s' + i, 'sent', 'Egy másik, rendben kiment poszt szövege, ami elég hosszú ' + i, '2026-12-19T18:00:00Z'));
  const lista = [n('vh', 'error', 'Egy elbukott videó', '2026-12-19T19:00:00Z', 'VideoAsset'), ...ujabb, ...valodi];
  assert.equal(kezeltHibak([it('dropbox', DROPBOX)], lista, MOST), 0, 'a fotó-hiba már nincs az utolsó 10-ben → nem vonható le');
});

await t('a futás végi állapot: a visszavett ÉS a most elbukott poszt is vár', () => {
  const varo = it('picsart', PICSART, { posted_tiktok_photo: '', tiktok_foto_bukas: 1 });
  const a = potlasAllapot([it('dropbox', DROPBOX), varo, it('helium', HELIUM)], valodi, { ujrakuldve: 0, now: MOST });
  assert.deepEqual(a, { var: 2, uzemzavar: true, ujrakuldve: 0, feladva: 0, kezelt: 2 });
});

await t('az őrfájlba bekerül a pótlás állapota', () => {
  const dir = mkdtempSync(join(tmpdir(), 'potlas-'));
  try {
    const rec = irBufferGuard(dir, join, { potlas: { var: 4, uzemzavar: true, ujrakuldve: 0, feladva: 0, kezelt: 4 } });
    assert.deepEqual(rec.potlas, { var: 4, uzemzavar: true, ujrakuldve: 0, feladva: 0, kezelt: 4 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// A poszter és a riport nem importálható (futna) → a bekötést a forrásból nézzük.
await t('🔌 BEKÖTÉS: a poszter a fotó-sor ELŐTT pótol, üzemzavarnál egy próbaposztot küld; a riport kiírja a sort', () => {
  const p = readFileSync(join(ROOT, 'agents', 'social', 'buffer-poster.js'), 'utf-8');
  const hivas = p.indexOf('potlandoFotok('), sor = p.indexOf('tiktokFotoSor(fotoNy');
  assert.ok(hivas > 0 && sor > hivas, 'a pótlás a fotó-sor összeállítása után fut → a visszavett poszt csak a következő futásban menne');
  assert.match(p, /varjKimenetre\(/);
  assert.match(p, /jelolMezo\(item\.path, ID_MEZO, r\.data\.id/, 'az azonosító nélkül egy átírt szövegű poszt nem található meg');
  assert.match(p, /potlasAllapot\(/);
  assert.match(p, /if \(!DRY\) for \(const x of [^)]+\) visszavesz\(x\)/, 'próbafutás nem írhat a fájlokba');
  const r = readFileSync(join(ROOT, 'core', 'daily-report.js'), 'utf-8');
  assert.match(r, /potlasSor\(bufg\)/);
});

console.log(bukott ? `\n❌ tiktok-potlas.test: ${bukott} bukott (${pass} rendben)` : `\n✅ tiktok-potlas.test: mind a ${pass} eset rendben`);
process.exit(bukott ? 1 : 0);
