// core/szoveg-or.js — a 12-08-i négy élő hiba VALÓDI HTML-darabjaival (hibás → lelet; javított → csend). Hálózat nélküli.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lapSzovegHibak, szovegOrEllenorzes } from './szoveg-or.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let hiba = 0;
const t = (nev, fn) => { try { fn(); console.log('  ✅ ' + nev); } catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + e.message); } };
console.log('\n🧪 szoveg-or (nyers **, árva kettőspont, útiterv-vágás, összeragadt címkék)');

const lap = belso => `<html><body><nav>**menü**</nav><article class="article guide">${belso}</article></body></html>`;
// 12-08-i élő darabok (ai-made-simple, create-a-smart-home…, how-to-add-an-ai-step-to-your-zapier-workflow)
const ROSSZ_PELDA = '<div class="g-prompt"><span class="g-prompt__lbl">💬 Example</span><span class="g-prompt__box">Type **chatgpt.com** or **gemini.google.com** into your browser\'s address bar.</span></div>';
const JO_PELDA = '<div class="g-prompt"><span class="g-prompt__lbl">💬 Example</span><span class="g-prompt__box">Type <strong>chatgpt.com</strong> into your browser\'s address bar.</span></div>';
const ROSSZ_OK1 = '<div class="g-ok"><span class="g-ok__lbl">✅ You\'ll know it worked when</span><p><strong>:</strong> You see a clear, simple screen.</p></div>';
const ROSSZ_OK2 = '<div class="g-ok"><span class="g-ok__lbl">✅ Sabrás que funcionó cuando</span><p>: Veas la pantalla principal &quot;Inicio&quot;.</p></div>';
const JO_OK = '<div class="g-ok"><span class="g-ok__lbl">✅ You\'ll know it worked when</span><p>You see a clear, simple screen.</p></div>';
const terkep = lbl => `<nav class="g-map"><a class="g-map__node" href="#step-1"><span class="g-map__lbl">${lbl}</span></a></nav>`
  + '<h3 class="g-step__h">Add the AI by Zapier action between your trigger and your final step</h3>';
const ROSSZ_CIMKE = '<div class="article__tags"><span class="minitag">#image-generation</span><span class="minitag">#picsart</span></div>';
const JO_CIMKE = '<div class="article__tags"><span class="minitag">#image-generation</span> <span class="minitag">#picsart</span></div>';

t('a 4 élő hiba mind lelet', () => {
  assert.match(lapSzovegHibak(lap(ROSSZ_PELDA)).csillag, /\*\*chatgpt/);
  assert.ok(lapSzovegHibak(lap(ROSSZ_OK1)).kettospont);
  assert.ok(lapSzovegHibak(lap(ROSSZ_OK2)).kettospont);
  assert.equal(lapSzovegHibak(lap(terkep('Add the AI by Zapier action bet…'))).terkep, 'Add the AI by Zapier action bet…');
  assert.ok(lapSzovegHibak(lap(ROSSZ_CIMKE)).cimke);
});
t('a javított alak csendes (nincs téves riasztás)', () => {
  const k = lapSzovegHibak(lap(JO_PELDA + JO_OK + terkep('Add the AI by Zapier action…') + JO_CIMKE));
  assert.deepEqual(k, { csillag: '', kettospont: '', terkep: '', cimke: '', doboz: '', idezojel: '', dupla: '' });
  // kötőjelnél vágott magyar címke nem lelet
  const huTerkep = '<nav class="g-map"><span class="g-map__lbl">Kapcsold be a naptár-…</span></nav><h3 class="g-step__h">Kapcsold be a naptár-értesítéseket</h3>';
  assert.equal(lapSzovegHibak(lap(huTerkep)).terkep, '');
  // rövid, teljes címke … nélkül
  assert.equal(lapSzovegHibak(lap(terkep('Open the Zap'))).terkep, '');
});
t('kódblokkban / cikken kívül lévő ** nem lelet', () => {
  assert.equal(lapSzovegHibak(lap('<pre><code>print(2 ** 8)</code></pre><p>Szöveg.</p>')).csillag, '');
  assert.equal(lapSzovegHibak(lap('<p>Rendben.</p>')).csillag, '');   // a <nav>**menü**</nav> az <article>-en kívül van
  assert.equal(lapSzovegHibak('<html>nincs cikk **x**</html>').csillag, '');
});
t('összesítés: kód + magyar üzenet + lapszám + példa', () => {
  const p = szovegOrEllenorzes([
    { f: 'article/a.html', h: lap(ROSSZ_PELDA) }, { f: 'es/article/b.html', h: lap(ROSSZ_PELDA + ROSSZ_OK2) }, { f: 'hu/article/c.html', h: lap(JO_PELDA) },
  ]);
  const cs = p.find(x => x.code === 'ARVA_CSILLAG');
  assert.equal(cs.db, 2); assert.match(cs.uzenet, /^🧹 2 lapon nyers „\*\*” csillag/); assert.match(cs.uzenet, /article\/a/);
  assert.equal(p.find(x => x.code === 'ARVA_KETTOSPONT').db, 1);
  assert.deepEqual(szovegOrEllenorzes([{ f: 'article/c.html', h: lap(JO_PELDA) }]), []);
});
t('🔌 a kimenet-őr futtatja (en/hu/es cikk + csalás lapokon), a build javít megjelenítéskor', () => {
  const og = readFileSync(join(ROOT, 'core', 'output-guard.js'), 'utf-8');
  assert.match(og, /szovegOrEllenorzes\(cikkLapok\)/);
  assert.match(og, /\(\?:article\|scams\)/);
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.equal((b.match(/const body = torzsLinkek\(dobozRendez\(csillagSzokoz\(nyersTorzs\)\)/g) || []).length, 2, 'mindkét parseFrontmatter-hívás után (en + hu/es)');
});

t('🔴 12-25: élő <script> / megjegyzés / nyers link a 💬 dobozban → jelez; a kódként kiírt → csend', () => {
  const b = x => ROSSZ_PELDA.replace(/(g-prompt__box">)[\s\S]*?<\/span>/, (m, a) => a + x + '</span>'), h = x => lapSzovegHibak('<article>' + b(x) + '</article>').doboz;
  assert.ok(h('Paste `<script src="https://chatbot.alibabacloud.com/widget.js"></script>` before'));
  assert.ok(h('`<!-- add a free-text box -->`'));
  assert.ok(h('Open [openai/whisper](https://huggingface.co/openai/whisper)'));
  assert.ok(lapSzovegHibak('<article><pre><code>&lt;div class=&quot;g-prompt&quot;&gt;</code></pre></article>').doboz && lapSzovegHibak('<article><p>Ci vediamo stasera? ```</p></article>').doboz);
  assert.ok(!h('Paste <code>&lt;script src=&quot;x&quot;&gt;</code> <a href="https://x.example">x</a>'));
});

t('🔁 12-26: a ✅ doboz újrakezdi a saját címét → jelez (es, hu, en élő darab); a javított → csend', () => {
  const d = (cim, sz) => lapSzovegHibak(lap('<div class="g-ok"><span class="g-ok__lbl">✅ ' + cim + '</span><p>' + sz + '</p></div>')).dupla;
  assert.ok(d('Sabrás que funcionó cuando', 'Sabrás que ha funcionado cuando VS Code ya no te pida iniciar sesión.'));
  assert.ok(d('Akkor sikerült, ha', '<strong>Akkor tudod, hogy sikerült, amikor</strong> a lista megjelenik.'));
  assert.ok(d("You'll know it worked when", '<em>You&#39;ll know it worked when:</em> The AI begins typing a reply.'));
  assert.equal(d('Sabrás que funcionó cuando', 'VS Code ya no te pida iniciar sesión.'), '');
  assert.equal(d('Akkor sikerült, ha', 'a lista megjelenik.'), '');
  assert.equal(szovegOrEllenorzes([{ f: 'es/article/x.html', h: lap('<div class="g-ok"><span class="g-ok__lbl">✅ x</span><p>Sabrás que ha funcionado cuando veas.</p></div>') }])[0].code, 'DOBOZ_DUPLA_KEZDES');
});

t('🌍 12-28: a spanyol lap magyarul → ROSSZ_NYELV; a jó nyelvű → csend', () => {
  const hu = '<p>' + 'Az Amazon szerint az asszisztens akkor is megvásárolhat egy terméket, amikor az ára eléri a beállított összeget, és nem kell hozzá más. '.repeat(4) + '</p>';
  const lapja = l => '<html lang="' + l + '"><body><article class="article">' + hu + '</article></body></html>';
  assert.equal(szovegOrEllenorzes([{ f: 'es/article/bee.html', h: lapja('es') }])[0].code, 'ROSSZ_NYELV');
  assert.equal(szovegOrEllenorzes([{ f: 'hu/article/bee.html', h: lapja('hu') }]).length, 0);
});

if (hiba) { console.log(`\n❌ szoveg-or: ${hiba} hiba`); process.exit(1); }
console.log('✅ szoveg-or: minden eset zöld');
