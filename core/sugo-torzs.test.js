// A súgócikk TÖRZSE, nem az oldal menüje (2026-12-15). Valódi eset: support.microsoft.com — az oldal olvasható
// szövegének első ~3100 karaktere menü volt (nem <nav>-ban, hanem <div>-ben), ezért a 6000-es keretből a cikk vége
// kimaradt, és a Microsoft-témák „a cikkből nem írható útmutató” ítéletet kaptak.
import assert from 'assert';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { cikkTorzs, SUGO_MAX_KAR, MIN_TORZS } from './sugo-torzs.js';
import { cikkSzoveg } from './elakadas-gen.js';
import { KINYERO, sugoSzoveg, sugoTarIr, sugoTarKulcs } from './sugo-tar.js';
import { sugoBlokk } from './sugo-parositas.js';

let pass = 0, bukott = 0;
async function t(nev, fn) { try { await fn(); pass++; console.log(`  ✓ ${nev}`); } catch (e) { bukott++; console.log(`  ✗ ${nev}\n    ${e.message}`); } }
const valasz = html => async () => ({ ok: true, text: async () => html });

// a Microsoft-oldal szerkezete, saját szöveggel: menü <div>-ben, a cikk a <main>-ben, utána újabb oldalelemek
const MENU = '<div class="sidebar">' + '<a href="#">Menu entry about another product</a> '.repeat(90) + '</div>';
const CIKK = '<h1>Find the notes</h1>' + '<p>Open the meeting chat and pick the summary tab.</p> '.repeat(60) + '<p>UTOLSO-LEPES kept</p>';
const MS = `<html><head><title>Notes | Microsoft Support</title></head><body>${MENU}<main role="main" id="supMainContent">${CIKK}</main><div>Was this helpful LABLEC</div></body></html>`;

await t('Microsoft-szerkezet: a szöveg a cikkel kezdődik, menü és oldalvég nélkül, az utolsó lépés is benne van', async () => {
  const r = await cikkSzoveg('https://support.microsoft.com/x', valasz(MS));
  assert.ok(r.szoveg.startsWith('Find the notes'), r.szoveg.slice(0, 60));
  assert.match(r.szoveg, /UTOLSO-LEPES/);
  assert.doesNotMatch(r.szoveg, /Menu entry|LABLEC/);
});
await t('Google-szerkezet: nincs <main>, az <article> a törzs', () => {
  const sz = cikkTorzs(`<body>${MENU}<article class="article page">${CIKK}</article></body>`);
  assert.ok(sz.startsWith('Find the notes')); assert.doesNotMatch(sz, /Menu entry/);
});
await t('nincs jelölt törzs, vagy a törzs szinte üres (JS-héj) → a régi módon a teljes oldal', () => {
  assert.match(cikkTorzs(`<body><div>${CIKK}</div></body>`), /UTOLSO-LEPES/);
  assert.match(cikkTorzs(`<body><main><p>Loading</p></main><div>${CIKK}</div></body>`), /UTOLSO-LEPES/);
  assert.ok(MIN_TORZS >= 300);
});
await t('a <main> üres, de az <article> jó → az <article>; a „<mainframe>” nem törzs', () => {
  const sz = cikkTorzs(`<body><main></main>${MENU}<article>${CIKK}</article></body>`);
  assert.ok(sz.startsWith('Find the notes'));
  assert.equal(cikkTorzs(''), ''); assert.equal(cikkTorzs(null), '');
});
await t('Claude-szerkezet: attribútumos <title> és &#x27; aposztróf', async () => {
  const r = await cikkSzoveg('https://x', valasz(`<html><head><title data-next-head="">Use incognito chats | Claude Help Center</title></head><body><main><p>Chats that aren&#x27;t saved.</p>${CIKK}</main></body></html>`));
  assert.equal(r.cim, 'Use incognito chats');
  assert.ok(r.szoveg.startsWith("Chats that aren't saved."), r.szoveg.slice(0, 40));
});
await t('rövid szkriptes oldalon a szkriptben álló „</main>” nem téveszt meg', () => {
  const sz = cikkTorzs(`<body><main>${CIKK}</main><script>var a="<main>x</main>"</script>${MENU}</body>`);
  assert.doesNotMatch(sz, /Menu entry/);
});
await t('egy közös hosszkorlát: a kinyerő és az író promptja ugyanannyit enged át', async () => {
  const hosszu = `<main>${'abcdefghi '.repeat(3000)}</main>`;
  const r = await cikkSzoveg('https://x', valasz(hosszu));
  assert.equal(r.szoveg.length, SUGO_MAX_KAR);
  assert.ok(sugoBlokk([{ cim: 'C', url: 'https://x', szoveg: r.szoveg + 'TULLOG' }]).includes(r.szoveg));
  for (const f of ['sugo-horgony.js', 'sugo-parositas.js', 'sugo-tar.js', 'elakadas-gen.js']) {
    const s = readFileSync(new URL(`./${f}`, import.meta.url), 'utf-8');
    assert.doesNotMatch(s, /(slice\(0, |forrasSzoveg\(html, )6000\)/, `${f}: külön 6000-es vágás`);
  }
});

const dir = mkdtempSync(join(tmpdir(), 'sugo-torzs-'));
const U = 'https://support.claude.com/en/articles/1-x';
const metaUt = join(dir, 'support.claude.com', sugoTarKulcs(U) + '.json');
const most = Date.parse('2026-12-15T12:00:00Z');
const regiVerzio = () => { const m = JSON.parse(readFileSync(metaUt, 'utf-8')); delete m.kinyero; writeFileSync(metaUt, JSON.stringify(m)); };
await t('a régi kinyerővel tárolt (menüs) szöveg nem számít frissnek: újra letölti, és NEM jelez kiadói változást', async () => {
  sugoTarIr(U, { cim: 'C', szoveg: 'Régi menüs szöveg. '.repeat(40) }, { dir, most }); regiVerzio();
  const r = await sugoSzoveg(U, { dir, most: most + 1000, fetchFn: valasz(MS) });
  assert.equal(r.honnan, 'elo'); assert.ok(r.szoveg.startsWith('Find the notes'));
  const m = JSON.parse(readFileSync(metaUt, 'utf-8'));
  assert.equal(m.kinyero, KINYERO); assert.equal(m.valtozott, undefined);
  assert.equal((await sugoSzoveg(U, { dir, most: most + 2000, fetchFn: async () => { throw new Error('x'); } })).honnan, 'tar');
});
await t('a régi kinyerős szöveg tartaléknak megmarad, ha a letöltés nem megy', async () => {
  regiVerzio();
  assert.equal((await sugoSzoveg(U, { dir, most: most + 3000, fetchFn: async () => { throw new Error('x'); } })).honnan, 'regi-tar');
});
rmSync(dir, { recursive: true, force: true });
console.log(`\n${pass} OK, ${bukott} hiba`);
if (bukott) process.exit(1);
