// ⚖️ A szerkesztő lapján nincs készítőnév (user 12-30), a licencfájl viszont kint van és teljes. Ingyenes, hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { szerkesztoHtml, LICENC_FAJL, licencSzoveg } from './szerkeszto-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';
import { fotoResz } from './foto-oldal.js';
const fajl = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../website', LICENC_FAJL), 'utf-8').replace(/\r/g, '');
assert.equal(fajl, licencSzoveg(), 'a licencfájl elavult: írd újra a licencSzoveg() kimenetével');
for (const n of ['RF-DETR', 'SlimSAM', 'U-2-Net', 'LaMa', 'MODNet', 'MediaPipe', 'FFmpeg', 'Mediabunny', 'Whisper']) assert.ok(fajl.includes(n), n);
for (const ny of ['en', 'hu', 'es']) {
  const h = szerkesztoHtml(vagoSzoveg(ny), { foto: fotoResz(ny, { be: true }) }), lab = h.match(/<p class="sz-lab">.*?<\/p>/)[0];
  assert.ok(lab.includes(LICENC_FAJL), ny + ': a licencfájl hivatkozása'); assert.ok(!/RF-DETR|SlimSAM|U-2-Net|LaMa|MODNet|MediaPipe<|Mediabunny</.test(h), ny + ': készítőnév a lapon');
}
console.log('✅ licencfájl rendben');
