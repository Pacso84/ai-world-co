// 📷 A szerkesztőlap kapuőre (2026-12-25): a kiválasztott vagy behúzott KÉP a fotó módba (foto-mod.js), minden más a változatlan
// videós vezérlőhöz (szerkeszto.js) megy. MIÉRT ÍGY: a videós szerkesztő él és jól működik — így egy sorához sem kell nyúlni.
// A figyelők a document ELFOGÓ fázisában ülnek, tehát a szerkeszto.js előtt döntenek. Csak bekapcsolt FOTO_MOD_BE mellett töltődik.
import { kepFajl } from './foto-mag.js';

const $ = (id) => document.getElementById(id);
const videoApp = $('szApp'), fotoApp = $('fmApp');
let foto = null;   // a foto-mod.js csak az első képnél töltődik le

const vissza = Array.from(document.querySelectorAll('[data-fotohoz]'));   // „Vissza a fotóhoz” a videós fejlécben és az üres választóban

function valt(fotora) {
  videoApp.hidden = fotora; fotoApp.hidden = !fotora;
  if (fotora) vissza.forEach((g) => { g.hidden = false; });
}

/** A fotó mód előtérbe: a nyitott videó megmarad (Vissza a videóhoz), de ne szóljon, és a teljes nézete ne zárolja a lapot. */
function fotora() {
  const play = $('szPlay'), S = JSON.parse($('szSz').textContent).szerk;
  if (play.getAttribute('aria-label') === S.pause) play.click();
  if (videoApp.hasAttribute('data-teljes')) $('szTeljesKi').click();
  valt(true);
}
vissza.forEach((g) => g.addEventListener('click', async () => { if (foto) { fotora(); (await foto).folytat(); } }));

async function fotoNyit(file) {
  fotora();
  const mod = await (foto = foto || import('./foto-mod.js'));
  mod.kinal(file, { videoNyit, vissza: () => valt(false), vanVideo: () => videoApp.dataset.allapot === 'kesz' });
}

/** A fotó módban választott videó a videós szerkesztőbe kerül, ugyanazon az úton, mint a behúzott fájl (ott kérdez, ha van mit elveszíteni). */
function videoNyit(file) {
  valt(false);
  const dt = new DataTransfer();
  dt.items.add(file);
  videoApp.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
}

document.addEventListener('change', (e) => {
  if (e.target !== $('szFajl')) return;
  const file = e.target.files && e.target.files[0];
  if (!kepFajl(file)) return;
  e.stopImmediatePropagation();
  fotoNyit(file);
}, true);

document.addEventListener('drop', (e) => {
  if (!videoApp.contains(e.target) || !e.dataTransfer || e.target.closest('[data-panel="hatter"]')) return;   // a Háttér panelre ejtett kép háttér lesz
  const fajlok = Array.from(e.dataTransfer.files), file = fajlok.find(kepFajl);
  if (!file || fajlok.some((f) => f.type.startsWith('video/'))) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  [videoApp, $('szHuzd')].forEach((x) => x.removeAttribute('data-huzas'));
  fotoNyit(file);
}, true);

// a böngésző által visszatöltött korábbi választás: a kép ne a videós ellenőrzésbe fusson
const elozo = $('szFajl').files && $('szFajl').files[0];
if (kepFajl(elozo)) $('szFajl').value = '';
await import('./szerkeszto.js');
if (kepFajl(elozo)) fotoNyit(elozo);
