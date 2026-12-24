// 🖼️ Szerkesztőablak — a darabok bélyegképei az idősávon (2026-12-24, 2. kör, Task 3).
// MIÉRT VAN: a user 12-22-én: „egy hosszú egyenes és ezt lehessen feldarabolni és egérrel helyezgetni” → képek nélkül nem látszana,
// melyik darab micsoda. Spec: docs/superpowers/specs/2026-12-22-szerkeszto-2-kor-design.md (5.1 „Képkockák a darabokon”)
//
// Háttérben, egyesével: egy SAJÁT, rejtett <video>-t teker (az előnézetét nem zavarja), és kis vászonról képet vesz. A kész képek
// forrásidő szerint megmaradnak, ezért vágás, áthelyezés vagy ↶ után nem készülnek újra. Ha a böngésző nem tud tekerni, a darab
// sima színű marad — a szerkesztést ez nem érinti.

const KEP_PX = 56;       // ennyi képpontonként egy kép
const RACS_S = 0.25;     // a kért idők erre a rácsra kerekítve: hasonló darabok ugyanazt a képet használják
const MAGAS_PX = 88;     // a tárolt kép magassága (a csík 44 px, kétszeres felbontású kijelzőre)
const VAR_MS = 4000;     // ennyi után a tekerést feladja…
const MAX_HIBA = 3;      // …és ennyi egymás utáni kudarc után a többit is

/**
 * @param {() => void} szol  új képek készültek el, az idősáv rajzolódjon újra
 * @returns {{keszit(file:File):void, kepek(darabok:object[], szel:number):Map<string, (ImageBitmap|null)[]>, torol():void}}
 *   kepek: darab-id → a képei sorban (null = még nincs kész); ami hiányzik, annak a készítését elindítja. `szel`: a tengely szélessége (px)
 */
export function belyegLetrehoz(szol) {
  let video = null, url = '', vaszon = null, fut = false, hibak = 0;
  let tar = new Map();      // forrásidő (rácsra kerekítve) → ImageBitmap
  let sor = [];             // a hiányzó idők
  let elozo = new Map();    // az utoljára kiadott tömbök: változatlan darab ugyanazt a tömböt kapja

  function keszit(file) {
    torol();
    url = URL.createObjectURL(file);
    video = document.createElement('video');
    Object.assign(video, { muted: true, playsInline: true, preload: 'auto' });
    video.setAttribute('playsinline', '');
    video.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    video.src = url;
    document.body.appendChild(video);
  }

  function torol() {
    if (video) { video.removeAttribute('src'); video.load(); video.remove(); }
    if (url) URL.revokeObjectURL(url);
    tar.forEach((k) => k.close());
    video = null; url = ''; hibak = 0; tar = new Map(); sor = []; elozo = new Map();
  }

  function kepek(darabok, szel) {
    if (!video) return new Map();
    const ossz = darabok.reduce((s, d) => s + d.end - d.start, 0), kell = new Set(), ki = new Map();
    for (const d of darabok) {
      const hossz = d.end - d.start, n = Math.max(1, Math.floor(hossz / ossz * szel / KEP_PX) || 1);
      const idok = Array.from({ length: n }, (_, i) => {
        const t = Math.round((d.start + (i + 0.5) / n * hossz) / RACS_S) * RACS_S;
        return Math.max(d.start, Math.min(d.end - 0.05, t));   // a kerekítés ne a szomszéd darab kockáját hozza
      });
      idok.forEach((t) => { if (!tar.has(t)) kell.add(t); });
      const lista = idok.map((t) => tar.get(t) || null), volt = elozo.get(d.id);
      ki.set(d.id, volt && volt.length === n && volt.every((x, i) => x === lista[i]) ? volt : lista);
    }
    elozo = ki;
    sor = [...kell];
    if (sor.length && !fut) keszulnek(video);
    return ki;
  }

  async function keszulnek(v) {
    fut = true;
    let uj = 0;
    while (video === v && sor.length && hibak < MAX_HIBA) {
      const t = sor.shift();
      if (tar.has(t)) continue;   // a lista készítés közben épült újra
      const kep = await kocka(v, t).catch(() => null);
      if (video !== v) { if (kep) kep.close(); break; }   // közben új fájl jött
      if (!kep) { hibak++; continue; }
      hibak = 0;
      tar.set(t, kep);
      if (++uj % 6 === 0 && sor.length) szol();
    }
    fut = false;
    if (video === v) { if (uj) szol(); } else if (video && sor.length) keszulnek(video);
  }

  async function kocka(v, t) {
    await new Promise((ok, bukik) => {
      const ora = setTimeout(() => vege(bukik), VAR_MS);
      const jo = () => vege(ok), rossz = () => vege(bukik);
      const vege = (f) => { clearTimeout(ora); v.removeEventListener('seeked', jo); v.removeEventListener('error', rossz); f(new Error('belyegkep')); };
      v.addEventListener('seeked', jo);
      v.addEventListener('error', rossz);
      v.currentTime = t;
    });
    if (!v.videoWidth) return null;
    vaszon = vaszon || document.createElement('canvas');
    vaszon.height = MAGAS_PX;
    vaszon.width = Math.max(1, Math.round(MAGAS_PX * v.videoWidth / v.videoHeight));
    vaszon.getContext('2d').drawImage(v, 0, 0, vaszon.width, vaszon.height);
    return createImageBitmap(vaszon);
  }

  return { keszit, kepek, torol };
}
