// ===================================================================
// TESZT — a letölthető PDF-ek a Cloudflare 25 MiB-os fájlplafonja alatt (2026-12-01)
// ===================================================================
// INGYENES, hálózat nélküli. Fut: node core/run-tests.js
// MIÉRT: a Cloudflare Pages a 25 MiB feletti fájlt nem tölti fel — egyetlen ilyen
// PDF az EGÉSZ deployt megbuktatja. 12-01-i újragyártás: az „all” csomag 17,7 → 22 MB
// (354 → 370 útmutató; plafon DB_NAGY = 400 → ~24 MB). 24 MiB-nál már bukik,
// hogy a gyártás UTÁN, a commit ELŐTT derüljön ki (a PDF-eket helyben gyártjuk).
// Ha bukik: csökkentsd a core/ebook-pack.js DB_NAGY értékét, és gyártsd újra.
// ===================================================================

import assert from 'assert/strict';
import { readdirSync, statSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'website', 'assets', 'free');
const HATAR = 24 * 1024 * 1024;   // a 25 MiB-os plafon alatt 1 MiB biztonsági sáv

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log('  ✅ ' + name); };
console.log('🧪 PDF-méret (Cloudflare-plafon)\n');

t('minden website/assets/free/*.pdf 24 MiB alatt', () => {
  assert.ok(existsSync(DIR), 'nincs website/assets/free');
  const pdfek = readdirSync(DIR).filter(f => f.endsWith('.pdf'));
  assert.ok(pdfek.length > 0, 'egy PDF sincs — a mérés nem mérhet nullát');
  const nagyok = pdfek.map(f => ({ f, b: statSync(join(DIR, f)).size })).filter(x => x.b >= HATAR);
  assert.deepEqual(nagyok.map(x => `${x.f} ${(x.b / 1048576).toFixed(1)} MiB`), [],
    'túl nagy PDF → csökkentsd a DB_NAGY-ot (core/ebook-pack.js) és gyártsd újra');
});

console.log('\n✅ pdf-meret.test: mind a ' + pass + ' eset rendben');
