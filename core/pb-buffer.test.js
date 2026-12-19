// core/pb-buffer.test.js — 🧩 Promptépítő-reklám → TikTok + Threads (Buffer), 2026-12-03. Hálózat nélkül (ál-API).
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { pbBufferSzoveg, pbBufferKuld, pbBufferPotlas, pbMemOlvas, pbMemIr } from './pb-buffer.js';
import { THREADS_VIDEO_BE } from './social-text.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const tasync = [];
const t = (nev, fn) => tasync.push((async () => { try { await fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } }));

const alApi = ({ csatornak = ['tiktok', 'threads', 'facebook'], maiDb = 0, plafon = 12, hibaz = '' } = {}) => {
  const kuldott = [];
  return {
    kuldott,
    api: {
      lekerSzervezet: async () => ({ id: 'org' }),
      lekerCsatornak: async () => ({ csatornak: csatornak.map(s => ({ id: 'c-' + s, service: s })) }),
      lekerPosztok: async () => ({ nodes: [] }),
      countSentToday: () => maiDb,
      capFor: () => plafon,
      allowedNow: ({ sentToday, dailyCap }) => Math.max(0, dailyCap - sentToday),
      createPost: async (a) => { if (hibaz) return { error: hibaz }; kuldott.push(a); return { id: 'p' }; }
    }
  };
};
const ideig = () => { const d = mkdtempSync(join(tmpdir(), 'pbb-')); return { d, ut: join(d, 'pb-reel.json') }; };

t('szövegek: TikTokon begépelhető cím, Threadsen link, mindkettőn MI-jelölés, ár nincs', () => {
  for (let n = 0; n < 6; n++) {
    const tk = pbBufferSzoveg('tiktok', n, { be: false }), th = pbBufferSzoveg('threads', n, { be: false });
    assert.match(tk, /aiworldhq\.com\/prompt-builder/); assert.match(tk, /Written by AI/);
    assert.match(th, /https:\/\/aiworldhq\.com\/prompt-builder/); assert.match(th, /Written by AI/);
    assert.ok(th.length <= 500, 'Threads 500 fölött');
    assert.ok(!/\$|\bprice|\bdollar/i.test(tk + th));
  }
  assert.equal(pbBufferSzoveg('facebook', 0), '');
});

t('TikTokra VIDEÓ, Threadsre link-poszt (amíg a Threads-videó KI), Facebookra semmi (azt a Make viszi)', async () => {
  const { d, ut } = ideig();
  try {
    const { kuldott, api } = alApi();
    const ki = await pbBufferKuld({ memUt: ut, video: 'https://x/v.mp4', n: 2, token: 't', api, naplo: () => {} });
    assert.deepEqual(ki, { tiktok: 'kiment', threads: 'kiment' });
    assert.equal(kuldott.length, 2);
    assert.equal(kuldott.find(k => k.channelKey === 'tiktok').video, 'https://x/v.mp4');
    assert.equal(kuldott.find(k => k.channelKey === 'threads').video, THREADS_VIDEO_BE ? 'https://x/v.mp4' : undefined);
    assert.deepEqual(pbMemOlvas(ut).buffer, { tiktok: 2, threads: 2 });
  } finally { rmSync(d, { recursive: true, force: true }); }
});

t('ugyanaz a videó (sorszám) egy csatornára SOSEM megy ki kétszer; a következő igen', async () => {
  const { d, ut } = ideig();
  try {
    pbMemIr(ut, { last: 'x', n: 3, buffer: { tiktok: 2 } });
    const { kuldott, api } = alApi();
    const ki = await pbBufferKuld({ memUt: ut, video: 'v', n: 2, token: 't', api, naplo: () => {} });
    assert.equal(ki.tiktok, 'már kint'); assert.equal(ki.threads, 'kiment');
    assert.equal(kuldott.length, 1);
    const m = pbMemOlvas(ut);
    assert.equal(m.n, 3, 'a többi mező megmarad'); assert.deepEqual(m.buffer, { tiktok: 2, threads: 2 });
    const ki2 = await pbBufferKuld({ memUt: ut, video: 'v', n: 3, token: 't', api, naplo: () => {} });
    assert.deepEqual(ki2, { tiktok: 'kiment', threads: 'kiment' });
  } finally { rmSync(d, { recursive: true, force: true }); }
});

t('betelt napi plafon → kimarad, jelölés nélkül; kulcs nélkül semmi; API-hiba nem dob', async () => {
  const { d, ut } = ideig();
  try {
    const a = alApi({ maiDb: 12, plafon: 12 });
    const ki = await pbBufferKuld({ memUt: ut, video: 'v', n: 0, token: 't', api: a.api, naplo: () => {} });
    assert.equal(ki.tiktok, 'plafon'); assert.equal(a.kuldott.length, 0);
    assert.equal(pbMemOlvas(ut).buffer, undefined);
    assert.deepEqual(await pbBufferKuld({ memUt: ut, video: 'v', n: 0, token: '', api: a.api, naplo: () => {} }), {});
    const b = alApi({ hibaz: 'HTTP 500' });
    const ki3 = await pbBufferKuld({ memUt: ut, video: 'v', n: 0, token: 't', api: b.api, naplo: () => {} });
    assert.match(ki3.tiktok, /^hiba/); assert.equal(pbMemOlvas(ut).buffer, undefined);
    const rossz = { ...a.api, lekerSzervezet: async () => { throw new Error('hálózat'); } };
    assert.deepEqual(await pbBufferKuld({ memUt: ut, video: 'v', n: 0, token: 't', api: rossz, naplo: () => {} }), {});
  } finally { rmSync(d, { recursive: true, force: true }); }
});

t('🔴 12-17 éles eset: a TikTok elsőre „Video could not be read from its URL” → újrapróba, és a jelölés is megvan', async () => {
  const { d, ut } = ideig();
  try {
    const { kuldott, api } = alApi(); const jo = api.createPost; let db = 0; const varasok = [];
    api.createPost = async a => (a.channelKey === 'tiktok' && ++db === 1) ? { error: 'InvalidInputError: Invalid post: Video could not be read from its URL.' } : jo(a);
    const ki = await pbBufferKuld({ memUt: ut, video: 'https://aiworldhq.com/assets/video/shorts/video-cutter.mp4', n: 5, token: 't', api, naplo: () => {}, alvas: async ms => { varasok.push(ms); } });
    assert.deepEqual(ki, { tiktok: 'kiment', threads: 'kiment' }); assert.equal(db, 2); assert.deepEqual(varasok, [60000]);
    assert.equal(kuldott.filter(k => k.channelKey === 'tiktok').length, 1);
    assert.deepEqual(pbMemOlvas(ut).buffer, { tiktok: 5, threads: 5 });
  } finally { rmSync(d, { recursive: true, force: true }); }
});

t('🔁 PÓTLÁS: a Buffernél biztosan elbukott reklám újra kimegy; ami kint van, bizonytalan vagy régi, az nem', async () => {
  const FOTO = 'Failed to post tiktok photos: The request parameter type is incorrect.';
  const futtat = async ({ allapot, at = new Date().toISOString(), videoVan = true, bukas }) => {
    const { d, ut } = ideig();
    try {
      pbMemIr(ut, { last: 'x', n: 6, buffer: { tiktok: 5, threads: 5 }, buffer_id: { tiktok: 'tk1', threads: 'th1' }, buffer_at: { tiktok: at, threads: at }, ...(bukas ? { buffer_bukas: bukas } : {}) });
      const { kuldott, api } = alApi(); api.lekerAllapot = async id => allapot[id] || null;
      api.createPost = (jo => async a => { await jo(a); return { data: { id: 'uj-' + a.channelKey } }; })(api.createPost);
      const ki = await pbBufferPotlas({ memUt: ut, token: 't', api, videoUrl: n => 'https://x/' + n + '.mp4', videoEl: async () => videoVan, naplo: () => {} });
      return { ki, kuldott, mem: pbMemOlvas(ut) };
    } finally { rmSync(d, { recursive: true, force: true }); }
  };
  const hiba = { status: 'error', error: { rawError: FOTO } }, sent = { status: 'sent', error: null };
  const a = await futtat({ allapot: { tk1: hiba, th1: sent } });
  assert.deepEqual(a.ki, { tiktok: 'kiment' }); assert.equal(a.kuldott.length, 1); assert.equal(a.kuldott[0].video, 'https://x/5.mp4');
  assert.deepEqual(a.mem.buffer, { tiktok: 5, threads: 5 }); assert.equal(a.mem.buffer_id.tiktok, 'uj-tiktok'); assert.deepEqual(a.mem.buffer_bukott, ['tk1']); assert.equal(a.mem.n, 6);
  assert.deepEqual((await futtat({ allapot: { tk1: hiba, th1: hiba } })).ki, { tiktok: 'kiment', threads: 'kiment' });
  assert.deepEqual((await futtat({ allapot: { tk1: hiba }, videoVan: false })).kuldott, [], 'nincs kint a videó → nem küldünk 404-es címet');
  assert.deepEqual((await futtat({ allapot: { tk1: { status: 'error', error: { rawError: 'timeout of 30000ms exceeded' } } } })).kuldott, [], 'bizonytalan → dupla lehetne');
  assert.deepEqual((await futtat({ allapot: { tk1: hiba }, at: '2026-12-01T00:00:00Z' })).kuldott, [], 'régi reklám');
  assert.deepEqual((await futtat({ allapot: { tk1: hiba }, bukas: { tiktok: { n: 5, db: 5 } } })).kuldott, [], '5 bukás után feladjuk');
  assert.equal((await futtat({ allapot: { tk1: hiba }, bukas: { tiktok: { n: 3, db: 5 } } })).kuldott.length, 1, 'egy másik reklám bukásai nem számítanak');
  assert.deepEqual((await futtat({ allapot: {} })).kuldott, [], 'ismeretlen állapot');
});

t('próba (dry): semmit nem küld, nem jelöl', async () => {
  const { d, ut } = ideig();
  try {
    const { kuldott, api } = alApi();
    const ki = await pbBufferKuld({ memUt: ut, video: 'v', n: 0, token: 't', api, dry: true, naplo: () => {} });
    assert.deepEqual(ki, { tiktok: 'próba', threads: 'próba' }); assert.equal(kuldott.length, 0);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

t('🔌 bekötés: a reel-post pb-küldése hívja a Buffer-ágat; a CI-lépés megkapja a BUFFER_ACCESS_TOKEN-t', () => {
  const rp = readFileSync(join(ROOT, 'core', 'reel-post.js'), 'utf-8');
  const ag = rp.slice(rp.indexOf("if (pending?.kind === 'pb')"), rp.indexOf("if (!pending?.file)"));
  assert.ok(ag.includes('pbB.pbBufferKuld('), 'nincs Buffer-hívás');
  assert.ok(rp.indexOf('.pbPotlasFuttat(ROOT)') > 0 && rp.indexOf('.pbPotlasFuttat(ROOT)') < rp.indexOf("Reel: nincs előkészített videó"), 'a reklám-pótlás csak új Reelnél futna');
  assert.ok(ag.includes('...regi, last:'), 'a Facebook-jelölés felülírná a Buffer-jelölést');
  const yml = readFileSync(join(ROOT, '.github', 'workflows', 'auto.yml'), 'utf-8').replace(/\r\n/g, '\n');
  const lepes = yml.slice(yml.indexOf('- name: Reel — kiküldés (a deploy UTÁN)'), yml.indexOf('run: node core/reel-post.js --send'));
  assert.ok(lepes.includes('BUFFER_ACCESS_TOKEN: ${{ secrets.BUFFER_ACCESS_TOKEN }}'), 'a küldő lépés nem kapja meg a Buffer-kulcsot');
});

for (const f of tasync) await f();
if (hiba) { console.log(`\n❌ pb-buffer.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ pb-buffer.test: mind rendben');
