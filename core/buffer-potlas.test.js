// ===================================================================
// TESZT — Buffer-pótlás: TikTok-fotó, TikTok-videó, Threads (core/buffer-potlas.js)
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
  BUKAS_MAX, FAJTAK, potlando, uzemzavar, potlasSorrend, kezeltHibak, feladott, varakozo, bizonytalanok, biztosBukas,
  allapotKod, videoUjraKell, kulonPotolhato, kulonKezelt, varjKimenetre, visszavesz, sorbaAllit, potlasAllapot, potlasSor
} from './buffer-potlas.js';
import { tiktokFotoSor, maiMarkaDb } from './tiktok-foto.js';
import { hibaSorok } from './report-lines.js';
import { bufferProblemak, bufferSor, irBufferGuard } from './buffer-guard.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = async (nev, fn) => {
  try { await fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 buffer-pótlás\n');

const MOST = Date.parse('2026-12-19T19:41:00Z');
const DROPBOX = 'Dropbox\'s new plugin for ChatGPT lets marketers pull in briefs, brand assets and past campaigns.';
const PICSART = 'Picsart now has native 4K video with sharper motion and better prompt following — the new tools.';
const HELIUM = 'Google\'s new faster, cheaper AI model now appears in the apps you already use every day.';
const it = (slug, facebook, post = {}, isFresh = true) => ({ path: slug + '.json', pubAt: '2026-12-19T01:00:00Z', isFresh, isGuide: false,
  post: { slug, facebook, url: 'https://x/' + slug, posted_at: '2026-12-19T03:53:03Z', posted_tiktok_photo: '2026-12-19T03:53:22.418Z', ...post } });
// A Buffer VALÓDI hibaszövegei (12-19 fotó · 11-25 Threads · 10-19 videó):
const FOTO_HIBA = 'Failed to create media container for tiktok: Failed to post tiktok photos: The request parameter type is incorrect.';
const THREADS_HIBA = 'Error validating access token: The session has been invalidated because the user changed their password or Facebook has changed the session for security reasons.';
const IDOTULLEPES = 'timeout of 30000ms exceeded';
const n = (id, status, text, createdAt, tipus = 'ImageAsset', rawError = FOTO_HIBA) => ({ id, status, text: text + '\n\nAI-assisted', createdAt,
  error: status === 'error' ? { message: 'TikTok is currently experiencing issues with publishing photo posts', rawError } : null, assets: tipus ? [{ __typename: tipus }] : [] });
const potlandoFotok = (l, nodes) => potlando(l, nodes, 'foto'), fotoUzemzavar = nodes => uzemzavar(nodes, 'foto');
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
    visszavesz(x, 'foto');
    const lemez = JSON.parse(readFileSync(x.path, 'utf-8'));
    assert.equal(lemez.posted_tiktok_photo, '');
    assert.equal(lemez.tiktok_foto_buffer_id, '');
    assert.equal(lemez.tiktok_foto_bukas, 1);
    assert.equal(lemez.posted_threads, '2026-12-19T04:00:00Z', 'más csatorna jelölése nem sérülhet');
    assert.equal(tiktokFotoSor([x], { now: MOST, keret: 6 }).sor.length, 1);
    assert.equal(maiMarkaDb([x], 'posted_tiktok_photo', MOST), 0);
    visszavesz(x, 'foto');
    assert.equal(JSON.parse(readFileSync(x.path, 'utf-8')).tiktok_foto_bukas, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

await t(`a sor: a legkevesebbszer elbukott elöl, ${BUKAS_MAX} bukás után feladjuk (a többit nem tartja fel)`, () => {
  const nincs = { posted_tiktok_photo: '' };   // a visszavett jelölés
  const a = it('a', 'a', { ...nincs, tiktok_foto_bukas: 2 }), b = it('b', 'b', nincs), c = it('c', 'c', { ...nincs, tiktok_foto_bukas: BUKAS_MAX }), d = it('d', 'd', nincs);
  assert.deepEqual(slugok(potlasSorrend([a, b, c, d], 'foto')), ['b', 'd', 'a']);
  assert.deepEqual(slugok(feladott([a, b, c, { ...c, isFresh: false }], 'foto')), ['c']);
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
  const kezelt = kezeltHibak([it('dropbox', DROPBOX), it('picsart', PICSART)], valodi, 'foto', MOST);
  assert.equal(kezelt, 2);
  const alap = { tokenVan: true, socialMappa: true, csatornaLekerdezes: 'ok', ismertCsatornak: ['tiktok'], hibak: [] };
  const k = hibas => [{ csatorna: 'tiktok', osszes: 10, hibas, statuszok: { error: hibas } }];
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k(2), potlas: { foto: { kezelt } } }).length, 0);
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k(3), potlas: { foto: { kezelt } } }).length, 1, 'a harmadikat nem kezeli senki');
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k(2) }).length, 1);
  assert.equal(bufferProblemak({ ...alap, kozzetetel: [{ csatorna: 'threads', hibas: 2, statuszok: {} }], potlas: { foto: { kezelt } } }).length, 1, 'a Threads hibáját nem takarhatja');
  assert.match(potlasSor({ potlas: { foto: { var: 4, uzemzavar: true, ujrakuldve: 0, feladva: 0 } } }), /^⏳ .*4 TikTok-kép vár/);
  assert.match(potlasSor({ potlas: { foto: { var: 0, uzemzavar: false, ujrakuldve: 4, feladva: 0 } } }), /^🔁 .*4 korábban elakadt TikTok-kép újraküldve/);
  // 12-24: a jó hír „elbukott” szava miatt a riport zárósora hibának számolta („2 hibajelzés — Egyenleg · Pótlás”)
  assert.equal(hibaSorok([potlasSor({ potlas: { foto: { var: 3, uzemzavar: false, ujrakuldve: 4, feladva: 0 } } })]).length, 0);
  // …a feladott poszt viszont akkor is hiba, ha a jó hír áll előtte (egyetlen, többsoros szövegben)
  assert.equal(hibaSorok(potlasSor({ potlas: { foto: { var: 3, uzemzavar: false, ujrakuldve: 4, feladva: 1 } } }).split('\n')).length, 1);
  assert.match(readFileSync(join(ROOT, 'core', 'daily-report.js'), 'utf-8'), /lines\.push\(\.\.\.potlas\.split\('\\n'\)\)/, 'a riport egy tömbként tolja be → a zárósor nem látja a 2. sor ⚠️-jét');
  assert.match(potlasSor({ potlas: { foto: { var: 0, uzemzavar: false, ujrakuldve: 0, feladva: 1 } } }), /^⚠️ /);
  assert.equal(potlasSor({ potlas: { foto: { var: 0, uzemzavar: false, ujrakuldve: 0, feladva: 0 } } }), '');
  assert.equal(potlasSor({}), '');
  assert.equal(bufferSor({ problems: [] }), '');
});

await t('🔑 a kezelt fotó-hiba nem takarhat el egy VALÓDI videó-hibát (ugyanaz a 10 legutóbbi poszt számít)', () => {
  const ujabb = Array.from({ length: 9 }, (_, i) => n('s' + i, 'sent', 'Egy másik, rendben kiment poszt szövege, ami elég hosszú ' + i, '2026-12-19T18:00:00Z'));
  const lista = [n('vh', 'error', 'Egy elbukott videó', '2026-12-19T19:00:00Z', 'VideoAsset'), ...ujabb, ...valodi];
  assert.equal(kezeltHibak([it('dropbox', DROPBOX)], lista, 'foto', MOST), 0, 'a fotó-hiba már nincs az utolsó 10-ben → nem vonható le');
});

await t('a futás végi állapot: a visszavett ÉS a most elbukott poszt is vár', () => {
  const varo = it('picsart', PICSART, { posted_tiktok_photo: '', tiktok_foto_bukas: 1 });
  const a = potlasAllapot([it('dropbox', DROPBOX), varo, it('helium', HELIUM)], valodi, 'foto', { ujrakuldve: 0, now: MOST });
  assert.deepEqual(a, { var: 2, uzemzavar: true, ujrakuldve: 0, feladva: 0, kezelt: 2, bizonytalan: [] });
});

await t('az őrfájlba bekerül a pótlás állapota', () => {
  const dir = mkdtempSync(join(tmpdir(), 'potlas-'));
  try {
    const rec = irBufferGuard(dir, join, { potlas: { foto: { var: 4, uzemzavar: true, ujrakuldve: 0, feladva: 0, kezelt: 4 } } });
    assert.deepEqual(rec.potlas, { foto: { var: 4, uzemzavar: true, ujrakuldve: 0, feladva: 0, kezelt: 4 } });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ── VIDEÓ ÉS THREADS (2026-12-19, user: „csináld meg a pótlást a videókra és a Threadsre is”) ──

await t('🔑 BIZTOS vagy BIZONYTALAN bukás? A 3 valódi hibaszöveg + ok nélküli hiba', () => {
  const h = rawError => ({ status: 'error', error: rawError === null ? null : { message: '', rawError } });
  assert.equal(biztosBukas(h(FOTO_HIBA)), true);
  assert.equal(biztosBukas(h(THREADS_HIBA)), true);
  assert.equal(biztosBukas(h(IDOTULLEPES)), false, 'időtúllépés után a poszt megjelenhetett');
  for (const x of ['Unable to get media container status: UNKNOWN', 'Request failed with status code 502', 'socket hang up', 'Something went wrong', '', null]) assert.equal(biztosBukas(h(x)), false, String(x));
  assert.equal(biztosBukas({ status: 'sent', error: null }), false);
  assert.equal(allapotKod(h(FOTO_HIBA)), 'error');
  assert.equal(allapotKod(h(IDOTULLEPES)), 'bizonytalan');
  assert.equal(allapotKod({ status: 'sending' }), 'sending');
  assert.equal(allapotKod(null), null);
});

const vid = (slug, szoveg, post = {}) => it(slug, szoveg, { posted_tiktok_photo: '', posted_tiktok: '2026-12-19T14:00:50Z', ...post });
const thr = (slug, szoveg, post = {}) => it(slug, szoveg, { posted_threads: '2026-11-25T14:00:50Z', ...post });

await t('🎬 VIDEÓ: a visszadobott pótlandó; a kint lévő, az úton lévő és a fotóként is kint lévő nem', () => {
  const V = (s, e) => [n('v9', s, PICSART, '2026-12-19T14:00:50Z', 'VideoAsset', e)];
  assert.deepEqual(slugok(potlando([vid('a', PICSART)], V('error'), 'video')), ['a']);
  assert.deepEqual(potlando([vid('a', PICSART)], V('sent'), 'video'), []);
  assert.deepEqual(potlando([vid('a', PICSART)], V('sending'), 'video'), []);
  assert.deepEqual(potlando([vid('a', PICSART, { posted_tiktok_photo: '2026-12-19T15:00:00Z' })], V('error'), 'video'), []);
  assert.deepEqual(potlando([vid('a', PICSART)], [n('f', 'error', PICSART, '2026-12-19T14:00:50Z')], 'video'), [], 'a fotó hibája nem videó-hiba');
});

await t('🚫 DUPLA VIDEÓ NINCS: a 10-19-i időtúllépést NEM küldjük újra, hanem ⚠️-vel szólunk róla', () => {
  const nodes = [n('v9', 'error', PICSART, '2026-12-19T14:00:50Z', 'VideoAsset', IDOTULLEPES)];
  assert.deepEqual(potlando([vid('a', PICSART)], nodes, 'video'), []);
  assert.deepEqual(slugok(bizonytalanok([vid('a', PICSART)], nodes, 'video', MOST)), ['a']);
  const a = potlasAllapot([vid('a', PICSART)], nodes, 'video', { now: MOST });
  assert.equal(a.var, 0); assert.equal(a.kezelt, 1);
  const sor = potlasSor({ potlas: { video: a } });
  assert.match(sor, /^⚠️ PÓTLÁS: 1 TikTok-videó bizonytalan/); assert.match(sor, /Picsart/);
  // egy biztos + egy bizonytalan bukás együtt: a bizonytalan dönt
  assert.deepEqual(potlando([vid('a', PICSART)], [...nodes, n('v8', 'error', PICSART, '2026-12-19T13:00:00Z', 'VideoAsset')], 'video'), []);
});

await t('🧵 THREADS: a 11-25-i valódi eset (lejárt hozzáférés) pótlandó — képpel és kép nélkül is; a Threads-VIDEÓ hibája nem számít', () => {
  const k = [n('t1', 'error', DROPBOX, '2026-12-19T03:53:21Z', 'ImageAsset', THREADS_HIBA), n('t2', 'error', PICSART, '2026-12-19T03:53:20Z', '', THREADS_HIBA),
    n('t3', 'sent', HELIUM, '2026-12-18T03:53:20Z'), n('t4', 'error', HELIUM, '2026-12-18T04:00:00Z', 'VideoAsset', THREADS_HIBA)];
  assert.deepEqual(slugok(potlando([thr('d', DROPBOX), thr('p', PICSART), thr('h', HELIUM)], k, 'threads')), ['d', 'p']);
  assert.equal(uzemzavar(k, 'threads'), true);
  assert.deepEqual(potlando([thr('d', DROPBOX, { posted_threads: 'skipped-stale' })], k, 'threads'), [], 'a kihagyott cikk nem „elküldött”');
  // a TikTok jelölése a Threads-pótlást nem akadályozza (külön csatorna)
  assert.equal(potlando([thr('d', DROPBOX, { posted_tiktok: '2026-12-19T05:00:00Z' })], k, 'threads').length, 1);
});

await t('visszavétel: csak a saját fajta mezői változnak', () => {
  const dir = mkdtempSync(join(tmpdir(), 'potlas-'));
  try {
    const x = thr('d', DROPBOX, { posted_tiktok: '2026-12-19T05:00:00Z', posted_tiktok_photo: '', threads_buffer_id: 't1' });
    x.path = join(dir, 'd.json'); writeFileSync(x.path, JSON.stringify(x.post));
    visszavesz(x, 'threads');
    const l = JSON.parse(readFileSync(x.path, 'utf-8'));
    assert.equal(l.posted_threads, ''); assert.equal(l.threads_buffer_id, ''); assert.equal(l.threads_bukas, 1);
    assert.equal(l.posted_tiktok, '2026-12-19T05:00:00Z'); assert.equal(l.tiktok_video_bukas, undefined); assert.equal(l.tiktok_foto_bukas, undefined);
    assert.equal(varakozo([x], 'threads').length, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

await t('⏳ üzemzavarban a sorra nem került mai videó is várakozó lesz (másnap már nem „mai” → elveszne); a korábbi számlálót nem növeli', () => {
  const dir = mkdtempSync(join(tmpdir(), 'potlas-'));
  try {
    const x = vid('a', PICSART, { posted_tiktok: '' }); x.path = join(dir, 'a.json'); writeFileSync(x.path, JSON.stringify(x.post));
    assert.equal(varakozo([x], 'video').length, 0);
    sorbaAllit(x, 'video'); sorbaAllit(x, 'video');
    assert.equal(x.post.tiktok_video_bukas, 1); assert.equal(varakozo([x], 'video').length, 1);
    assert.equal(videoUjraKell(JSON.parse(readFileSync(x.path, 'utf-8')), '2026-12-19T04:00:00Z', MOST + 864e5), true);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

await t('🎬 a visszavett videót újra kell gyártani (a fájl másnap már 404) — amíg friss, nincs kint és nincs feladva', () => {
  const p = { posted_tiktok: '', posted_tiktok_photo: '', tiktok_video_bukas: 1 };
  assert.equal(videoUjraKell(p, '2026-12-18T04:00:00Z', MOST), true);
  assert.equal(videoUjraKell(p, '2026-12-10T04:00:00Z', MOST), false, '7 napnál régebbi');
  assert.equal(videoUjraKell({ ...p, posted_tiktok: '2026-12-19T05:00:00Z' }, '2026-12-18T04:00:00Z', MOST), false);
  assert.equal(videoUjraKell({ ...p, posted_tiktok_photo: '2026-12-19T05:00:00Z' }, '2026-12-18T04:00:00Z', MOST), false);
  assert.equal(videoUjraKell({ ...p, tiktok_video_bukas: BUKAS_MAX }, '2026-12-18T04:00:00Z', MOST), false);
  assert.equal(videoUjraKell({ posted_tiktok: '' }, '2026-12-18T04:00:00Z', MOST), false, 'a még sosem küldött videó a rendes soré');
  assert.equal(videoUjraKell(p, '', MOST), false);
});

await t('a fotó-sor kihagyja a videóra váró cikket (különben kétszer lenne kint), a feladottat viszont elviszi', () => {
  const alap = { posted_tiktok: '', posted_tiktok_photo: '' };
  const a = it('a', DROPBOX, { ...alap, tiktok_video_bukas: 1 }), b = it('b', PICSART, { ...alap, tiktok_video_bukas: BUKAS_MAX });
  const kizar = new Set(varakozo([a, b], 'video').map(x => x.path));
  assert.deepEqual(slugok(tiktokFotoSor([a, b], { now: MOST, keret: 6, kizar }).sor), ['b']);
});

await t('🔔 őrszem: a kezelt Threads-hiba nem „küldd újra”; a heti híradó / reklám kezelt hibája sem', () => {
  const alap = { tokenVan: true, socialMappa: true, csatornaLekerdezes: 'ok', ismertCsatornak: ['tiktok', 'threads'], hibak: [] };
  const k = (csatorna, hibas) => [{ csatorna, osszes: 10, hibas, statuszok: { error: hibas } }];
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k('threads', 2), potlas: { threads: { kezelt: 2 } } }).length, 0);
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k('threads', 2), potlas: { foto: { kezelt: 2 }, video: { kezelt: 2 } } }).length, 1);
  assert.equal(bufferProblemak({ ...alap, kozzetetel: k('tiktok', 3), potlas: { foto: { kezelt: 1 }, video: { kezelt: 1 }, kulon: { tiktok: 1 } } }).length, 0);
  assert.equal(kulonKezelt(['d1', 'nincs'], valodi, MOST), 1);
  assert.equal(kulonKezelt(undefined, valodi, MOST), 0);
  // a régi (12-19-i) alakú őrfájl se dobjon hibát
  assert.equal(potlasSor({ potlas: { var: 4, uzemzavar: true } }), '');
});

await t('híradó/reklám: csak biztos bukásnál, legfeljebb BUKAS_MAX-szor', () => {
  const b = n('x', 'error', DROPBOX, '2026-12-19T03:53:21Z', 'VideoAsset'), z = n('x', 'error', DROPBOX, '2026-12-19T03:53:21Z', 'VideoAsset', IDOTULLEPES);
  assert.equal(kulonPotolhato(b, undefined), true);
  assert.equal(kulonPotolhato(b, BUKAS_MAX), false);
  assert.equal(kulonPotolhato(z, 0), false);
  assert.equal(kulonPotolhato(null, 0), false);
});

// A poszter és a riport nem importálható (futna) → a bekötést a forrásból nézzük.
await t('🔌 BEKÖTÉS: a poszter a sorok ELŐTT pótol, üzemzavarnál próbaposztot küld; a gyártó újra elkészíti a videót; a riport kiírja', () => {
  const olvas = (...u) => readFileSync(join(ROOT, ...u), 'utf-8');
  const p = olvas('agents', 'social', 'buffer-poster.js');
  const hivas = p.indexOf('potlando(ny, b.nodes, f)');
  for (const sor of ['cfg.videoOnly ? await videoSor(', 'tiktokFotoSor(fotoNy']) assert.ok(hivas > 0 && p.indexOf(sor) > hivas, 'a pótlás a sor összeállítása után fut: ' + sor);
  assert.match(p, /varjKimenetre\(/);
  assert.match(p, /allapotKod\(/, 'a próbaposzt bizonytalan bukása dupla posztot adna');
  assert.match(p, /jelolMezo\(item\.path, FAJTAK\[fajta\]\.id, r\.data\.id/, 'az azonosító nélkül egy átírt szövegű poszt nem található meg');
  assert.match(p, /potlasAllapot\(/);
  assert.match(p, /if \(all && itemFajta\) \{ sorbaAllit\(item, itemFajta\); continue; \}/);
  assert.match(p, /if \(!DRY\) for \(const x of [^)]+\) visszavesz\(x, f\)/, 'próbafutás nem írhat a fájlokba');
  assert.match(p, /varakozo\(ny, 'video'\)\.map\(x => x\.path\)/, 'a videóra váró cikk fotóként is kimenne');
  for (const f of Object.values(FAJTAK)) assert.ok(olvas('core', 'social-text.js').includes(`'${f.mezo}'`), f.mezo);
  assert.match(olvas('core', 'reel-post.js'), /await prepareVideoPotlas\(ROOT, join\)/);
  assert.match(olvas('core', 'daily-report.js'), /potlasSor\(bufg\)/);
  assert.match(olvas('core', 'buffer-api.js'), /RESZLETES_QUERY =\s*`[^`]*error \{ message rawError \}/, 'a hiba oka nélkül minden bukás bizonytalan');
});

console.log(bukott ? `\n❌ buffer-potlas.test: ${bukott} bukott (${pass} rendben)` : `\n✅ buffer-potlas.test: mind a ${pass} eset rendben`);
process.exit(bukott ? 1 : 0);
