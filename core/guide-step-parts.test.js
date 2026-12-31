// ===================================================================
// TESZT — az útmutató-lépés részekre bontása a „prezentáció" nézethez
// (core/guide-step-parts.js). Ingyenes, hálózat nélkül; a valódi
// útmutatókon is végigmegy (csak olvas).
// ===================================================================
import assert from 'assert/strict';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { lepesReszek, dobozSzoveg } from './guide-step-parts.js';
import { utmutatoE } from './guide-kind.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, bukott = 0;
const t = (nev, fn) => {
  try { fn(); pass++; console.log('  ✅ ' + nev); }
  catch (e) { bukott++; console.log('  ❌ ' + nev + '\n     ' + String(e.message).split('\n')[0]); }
};
console.log('🧪 Útmutató-lépés részekre bontása\n');

const EN = `Tap the **microphone icon** at the bottom-right of the chat box. A round circle appears. If you can't see a microphone, look inside the top-right ⋯ menu.

💬 Example: say "What's the weather tomorrow?"

You'll know it worked when your spoken words appear as text on the screen.`;

t('🔑 a siker-mondat és a „ha másképp" mondat kiemelődik, a többi szöveg SZÓ SZERINT marad', () => {
  const r = lepesReszek(EN, 'en');
  assert.equal(r.siker, "You'll know it worked when your spoken words appear as text on the screen.");
  assert.equal(r.maskepp, "If you can't see a microphone, look inside the top-right ⋯ menu.");
  assert.ok(r.fo.includes('Tap the **microphone icon** at the bottom-right of the chat box. A round circle appears.'));
  assert.ok(r.fo.includes('💬 Example: say "What\'s the weather tomorrow?"'), 'a 💬 példa elveszett');
  assert.ok(!/You'll know it worked/.test(r.fo) && !/can't see a microphone/.test(r.fo), 'kettőzés: a kiemelt mondat a fő szövegben is maradt');
});

t('magyar és spanyol alak is', () => {
  assert.match(lepesReszek('Nyisd meg az appot. Akkor csináltad jól, ha megjelenik a kezdőképernyő.', 'hu').siker, /^Akkor csináltad jól/);
  assert.match(lepesReszek('Abre la app. Sabrás que funcionó cuando veas la pantalla de inicio.', 'es').siker, /^Sabrás que funcionó/);
});

t('a doboz szövege nem ismétli a doboz címét (élő kép 09-27)', () => {
  assert.equal(dobozSzoveg("You'll know it worked when you can describe the message.", 'siker', 'en'), 'you can describe the message.');
  assert.equal(dobozSzoveg('If it looks different: in some apps a preview shows.', 'maskepp', 'en'), 'in some apps a preview shows.');
  assert.equal(dobozSzoveg('Akkor tudod, hogy működik, ha zöld lesz a pipa.', 'siker', 'hu'), 'zöld lesz a pipa.');
  assert.equal(dobozSzoveg('Sabrás que funcionó cuando veas la pantalla.', 'siker', 'es'), 'veas la pantalla.');
  assert.equal(dobozSzoveg('Tap send when ready.', 'siker', 'en'), 'Tap send when ready.', 'nem illő mondatot is megcsonkított');
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /dobozSzoveg\(reszek\.siker, 'siker', LANG\)/);
});

t('🔑 csak a CÍMKE félkövér („**Ha máshogy néz ki:** ha…”) → nincs „****” (élő hiba 12-04, ~190 útmutató)', () => {
  // A user egy külső bírálatból hozta: a /hu/article/how-to-generate-images-with-google-gemini-…
  // dobozában „**** ha nem látod…” állt. A levágás a záró **-t bent hagyta, és elé még egy nyitót tett.
  assert.equal(dobozSzoveg("**You'll know it worked when** the Images page shows a text box.", 'siker', 'en'), 'the Images page shows a text box.');
  assert.equal(dobozSzoveg("**If it looks different:** if you don't see Images, sign in.", 'maskepp', 'en'), "if you don't see Images, sign in.");
  assert.equal(dobozSzoveg('**Ha máshogy néz ki:** ha nem látod a Képek pontot, jelentkezz be.', 'maskepp', 'hu'), 'ha nem látod a Képek pontot, jelentkezz be.');
  assert.equal(dobozSzoveg('**Akkor sikerült, ha** a Képek oldalon megjelennek a sablonok.', 'siker', 'hu'), 'a Képek oldalon megjelennek a sablonok.');
  assert.equal(dobozSzoveg('**Sabrás que funcionó cuando** aparezca la imagen.', 'siker', 'es'), 'aparezca la imagen.');
  assert.equal(dobozSzoveg('**Si se ve distinto:** busca el menú Imágenes.', 'maskepp', 'es'), 'busca el menú Imágenes.');
  // a régi alak (az EGÉSZ mondat félkövér) változatlanul jó marad
  assert.equal(dobozSzoveg('**If it looks different: tap the ⋯ menu.**', 'maskepp', 'en'), '**tap the ⋯ menu.**');
});

t('a címkés („**…:**”) doboz-bekezdés EGÉSZBEN a dobozba kerül, nem szakad le a 2. mondata', () => {
  const md = 'Kattints a Képek pontra.\n\n**Ha máshogy néz ki:** ha nem látod a **Képek** pontot, jelentkezz be. Az is lehet, hogy a funkció még nem érhető el.';
  const r = lepesReszek(md, 'hu');
  assert.equal(r.maskepp, '**Ha máshogy néz ki:** ha nem látod a **Képek** pontot, jelentkezz be. Az is lehet, hogy a funkció még nem érhető el.');
  assert.equal(r.fo, 'Kattints a Képek pontra.');
});

t('🔒 a VALÓDI útmutatókon egyetlen doboz-szöveg sem kezdődik „****”-gal, és nincs párosítatlan **', () => {
  const STEP = /^##\s*(?:(?:step|paso)\s*\d*|\d+\s*\.?\s*l[ée]p[ée]s)/im;
  const AD = join(ROOT, 'content', 'articles'), TD = join(ROOT, 'content', 'translations');
  const rossz = [];
  for (const f of readdirSync(AD).filter(x => x.startsWith('ARTICLE_'))) {
    const d = JSON.parse(readFileSync(join(AD, f), 'utf-8'));
    if (!utmutatoE(f, d)) continue;
    const tr = existsSync(join(TD, f)) ? JSON.parse(readFileSync(join(TD, f), 'utf-8')) : {};
    for (const [ny, md] of [['en', d.article_markdown], ['hu', tr.hu], ['es', tr.es]]) {
      for (const l of String(md || '').split(/\n(?=##\s)/).filter(s => STEP.test(s))) {
        const r = lepesReszek(l.split('\n').slice(1).join('\n'), ny);
        for (const [k, x] of [['siker', r.siker], ['maskepp', r.maskepp]]) {
          if (!x) continue;
          const o = dobozSzoveg(x, k, ny);
          if (/^\*{3,}/.test(o) || ((o.match(/\*\*/g) || []).length % 2)) rossz.push(`${ny} ${f.slice(14, 50)}: ${o.slice(0, 50)}`);
        }
      }
    }
  }
  assert.equal(rossz.length, 0, rossz.length + ' hibás doboz, pl. ' + rossz.slice(0, 3).join(' | '));
});

t('ha nincs ilyen mondat, a lépés ÉRINTETLEN', () => {
  const md = 'Open the app and sign in with your account.';
  assert.deepEqual(lepesReszek(md, 'en'), { fo: md, siker: '', maskepp: '' });
});

t('a 💬 példa-sorban álló „you\'ll know" NEM emelődik ki (a példa-doboz érintetlen)', () => {
  const md = '💬 Example: "Write: you\'ll know it worked when the cake rises."\n\nThen send it.';
  assert.equal(lepesReszek(md, 'en').siker, '');
});

t('🔑 a VALÓDI útmutatókon: siker-kiemelés ≥90% (en/es), ≥85% (hu); egy szó sem vész el', () => {
  const STEP = /^##\s*(?:(?:step|paso)\s*\d*|\d+\s*\.?\s*l[ée]p[ée]s)/im;
  const db = { en: [0, 0], hu: [0, 0], es: [0, 0] };
  let veszett = 0;
  const AD = join(ROOT, 'content', 'articles'), TD = join(ROOT, 'content', 'translations');
  for (const f of readdirSync(AD).filter(x => x.startsWith('ARTICLE_'))) {
    const d = JSON.parse(readFileSync(join(AD, f), 'utf-8'));
    if (!utmutatoE(f, d)) continue;
    const tr = existsSync(join(TD, f)) ? JSON.parse(readFileSync(join(TD, f), 'utf-8')) : {};
    for (const [ny, md] of [['en', d.article_markdown], ['hu', tr.hu], ['es', tr.es]]) {
      for (const l of String(md || '').split(/\n(?=##\s)/).filter(s => STEP.test(s))) {
        const body = l.split('\n').slice(1).join('\n');
        const r = lepesReszek(body, ny);
        db[ny][0]++; if (r.siker) db[ny][1]++;
        const szavak = s => (String(s).match(/[\p{L}\p{N}]+/gu) || []).length;
        if (szavak(r.fo) + szavak(r.siker) + szavak(r.maskepp) !== szavak(body)) veszett++;
      }
    }
  }
  const arany = ny => db[ny][1] / Math.max(1, db[ny][0]);
  assert.ok(db.en[0] > 1000, 'gyanúsan kevés lépés: ' + db.en[0]);
  assert.ok(arany('en') >= 0.9 && arany('es') >= 0.9 && arany('hu') >= 0.85,
    `lefedettség en ${Math.round(arany('en') * 100)}% · hu ${Math.round(arany('hu') * 100)}% · es ${Math.round(arany('es') * 100)}%`);
  assert.equal(veszett, 0, veszett + ' lépésnél szó veszett el vagy kettőződött a bontáskor');
});

t('a honlap TÉNYLEG használja (lépéskártya + feliratok 3 nyelven + Másolás gomb)', () => {
  const b = readFileSync(join(ROOT, 'website', 'build.js'), 'utf-8');
  assert.match(b, /const reszek = lepesReszek\(s\.body, LANG\);/);
  assert.equal((b.match(/stepOf: '/g) || []).length, 3, 'a „Step n of m" felirat nem mind a 3 nyelven van meg');
  // 10-23: a kódblokk-ág MINDIG másolható (masolGomb(true)) — lásd core/kitoltheto-prompt.js
  assert.equal((b.match(/masolGomb\((?:isPrompt|true)\)/g) || []).length, 4, 'a Másolás gomb nem mindkét példa-ágon + a hírek dobozában van (12-31: hirPromptDoboz)');
  const app = readFileSync(join(ROOT, 'website', 'assets', 'app.js'), 'utf-8');
  assert.match(app, /closest\('\.g-copy'\)/);
});

t('12-08: kettősponttal záró félkövér címke → nincs árva „**:**" a doboz elején (en + es, élő példák)', () => {
  assert.equal(dobozSzoveg("**You'll know it worked when:** You see a clear, simple screen with a large empty box.", 'siker', 'en'),
    'You see a clear, simple screen with a large empty box.');
  assert.equal(dobozSzoveg('**Sabrás que funcionó cuando:** aparece la lista con tus tareas de hoy.', 'siker', 'es'),
    'aparece la lista con tus tareas de hoy.');
  assert.equal(dobozSzoveg('**If it looks different:** tap the menu icon at the top left instead.', 'maskepp', 'en'),
    'tap the menu icon at the top left instead.');
  // félkövér nélküli címke kettősponttal (8 en + 3 es élő lap)
  assert.equal(dobozSzoveg("You'll know it worked when: A box or side panel appears where you can type your request.", 'siker', 'en'),
    'A box or side panel appears where you can type your request.');
  assert.equal(dobozSzoveg('Sabrás que funcionó cuando: El botón Install cambie a Manage.', 'siker', 'es'),
    'El botón Install cambie a Manage.');
  // a régi, kettőspont nélküli alak változatlan
  assert.equal(dobozSzoveg("You'll know it worked when the chat box appears at the bottom.", 'siker', 'en'),
    'the chat box appears at the bottom.');
});

t('🔁 12-26: a doboz nem kezdi újra a saját címét („Sabrás que funcionó cuando Sabrás que ha funcionado cuando…”; 253 es + 30 hu élő lap)', () => {
  const es = m => dobozSzoveg(m, 'siker', 'es'), hu = m => dobozSzoveg(m, 'siker', 'hu');
  assert.equal(es('Sabrás que ha funcionado cuando VS Code ya no te pida iniciar sesión.'), 'VS Code ya no te pida iniciar sesión.');
  assert.equal(es('Sabrás que todo ha funcionado cuando veas la lista.'), 'veas la lista.');
  assert.equal(es('Sabrás que lo has hecho bien cuando aparezca el botón.'), 'aparezca el botón.');
  assert.equal(es('Sabrás que ha ido bien cuando recibas el correo.'), 'recibas el correo.');
  assert.equal(es('**Sabrás que ha funcionado cuando:** Veas la pantalla de inicio.'), 'Veas la pantalla de inicio.');
  assert.equal(hu('Akkor tudod, hogy sikerült, amikor a lista megjelenik.'), 'a lista megjelenik.');
  assert.equal(hu('Akkor fogod tudni, hogy működött, ha: Megjelenik egy új ablak.'), 'Megjelenik egy új ablak.');
  assert.equal(hu('Onnan tudod, hogy sikerült, hogy a letöltés elindul.'), 'a letöltés elindul.');
  assert.equal(hu('Onnan tudod, hogy sikerült: Az Ollama ablaka megnyílik.'), 'Az Ollama ablaka megnyílik.');
  assert.equal(hu('Tudod, hogy sikerült, ha látsz egy választ.'), 'látsz egy választ.');
  // ritka alakok: dőlt címke, vessző a cuando után, félkövér címke + kötőszó
  assert.equal(es('*Sabrás que ha funcionado cuando:* La IA empiece a escribir.'), 'La IA empiece a escribir.');
  assert.equal(dobozSzoveg("*You'll know it worked when:* The AI begins typing a reply.", 'siker', 'en'), 'The AI begins typing a reply.');
  assert.equal(es('Sabrás que funcionó cuando, al recargar la página, veas el botón.'), 'al recargar la página, veas el botón.');
  assert.equal(es('Sabrás que lo has logrado cuando aparezca la lista.'), 'aparezca la lista.');
  assert.equal(hu('**Akkor tudod, hogy sikerült,** ha a lista megjelenik.'), 'a lista megjelenik.');
  assert.equal(hu('**Onnan tudhatod, hogy működött, ha:** A lista megjelenik.'), 'A lista megjelenik.');
  // más mondat érintetlen
  assert.equal(es('Sabrás que tu correo tiene el tono adecuado.'), 'Sabrás que tu correo tiene el tono adecuado.');
  // a sorszám pontja nem vágja el a mondatot; a valódi mondatvég igen
  assert.match(lepesReszek('Nyisd meg. Akkor sikerült, ha a 3. pont is látszik a listában. Utána lépj tovább.', 'hu').siker, /3\. pont is látszik a listában\.$/);
  assert.match(lepesReszek("Open it. You'll know it worked when you see step 3. Then continue.", 'en').siker, /step 3\.$/);
});

console.log(`\n${bukott ? '❌' : '✅'} ${pass} sikeres, ${bukott} bukott`);
process.exit(bukott ? 1 : 0);
