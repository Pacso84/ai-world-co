// 🪟 Szerkesztőablak — a vezérlő (szerkeszto.js) és az idősáv (idosav.js) tesztjei (2026-12-19, Task 6). Ingyenes, hálózat nélküli.
// MIÉRT: a user 12-17: a régi vágó „bántja a szememet”, kezdőknek nem használható → szerkesztőablak.
// Terv: docs/superpowers/plans/2026-12-17-kreator-szerkeszto-1-resz.md (Task 6)
// Két fajta őr: (1) forráskód-ellenőrzés; (2) a két modul TÉNYLEGES futtatása a valódi lap (szerkesztoHtml) elemeiből
// épített apró ál-DOM-ban, ál-kódolóval és kézzel léptetett időzítővel — így a „csak az utolsó állapot fájlja tölthető le”
// és az „új fájl munka közben” viselkedést minden CI-futás ellenőrzi, nem csak a kézi böngészős próba.
import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { szerkesztoHtml, ESZKOZOK } from './szerkeszto-oldal.js';
import { vagoSzoveg } from './videovago-szoveg.js';
import { tengelyBol } from './szerkeszto-idovonal.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const VAGO = join(ROOT, 'website/assets/free/vago');
const olvas = f => readFileSync(join(VAGO, f), 'utf-8').replace(/\r\n/g, '\n');
const VEZ = olvas('szerkeszto.js'), ELO = olvas('elonezet.js'), IDO = olvas('idosav.js'), FEL = olvas('felirat.js');
const PAN = olvas('hangpanel.js'), EQ = olvas('eq.js'), TN = olvas('teljes-nezet.js');
const DAR = olvas('darabok.js'), BEL = olvas('belyegkep.js'), EBR = olvas('ebren.js'), VAL = olvas('valaszto.js');
const ZP = olvas('zene-panel.js'), HLG = olvas('hallgato.js'), ZENE = olvas('zene.js');
const HP = olvas('hatter-panel.js');
const SP = olvas('serult-panel.js');
const KP = olvas('kep-panel.js'), KJ = olvas('kepjavito.js');
const kodja = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');   // megjegyzések nélkül
const V = kodja(VEZ + '\n' + ELO + '\n' + FEL + '\n' + PAN + '\n' + TN + '\n' + DAR + '\n' + ZP + '\n' + HLG + '\n' + KP + '\n' + SP);   // a vezérlő és a részei együtt
const fv = nev => {   // egy felső szintű függvény törzse (a sor eleji záró kapcsosig)
  const i = V.search(new RegExp('^(async )?function ' + nev + '\\(', 'm'));
  assert.ok(i >= 0, 'nincs ilyen függvény: ' + nev);
  return V.slice(i, V.indexOf('}\n\n', i) + 1);
};
let hiba = 0, sor = Promise.resolve();   // sorban futnak: az ál-DOM a globalThis-en ül
const CSAK = process.env.CSAK;   // fejlesztéshez: CSAK=<névrészlet> node core/szerkeszto-vezerlo.test.js (a teljes fájl ~35 mp)
const [RESZ, RESZDB] = (process.env.RESZ || '0/1').split('/').map(Number);   // RESZ=0/4 … 3/4: négy külön folyamatban is futtatható; nélküle minden próba fut
let sorszam = 0;
const t = (nev, fn) => {
  if (CSAK && !nev.includes(CSAK)) return;
  if (sorszam++ % RESZDB !== RESZ) return;
  sor = sor.then(async () => {
    try { await fn(); console.log('  ✅ ' + nev); }
    catch (e) { hiba++; console.log('  ❌ ' + nev + '\n     ' + (e.stack || e.message).replace(/data:text[^\s)]*?(:\d+:\d+)/g, '(modul)$1').split('\n').slice(0, 8).join('\n     ')); }
  });
};

console.log('\n🧪 szerkeszto-vezerlo');
const SZ = vagoSzoveg('hu');
const LAP = szerkesztoHtml(SZ, { lp: '/hu', hirdetes: '<div class="ad">X</div>' }), ALAP = LAP;
const HLAP = szerkesztoHtml(SZ, { lp: '/hu', hirdetes: '', videoHatter: true });   // 🖼 bekapcsolt háttércserével

// ===== 1. forráskód =====
t('📦 a szerkeszto.js a magból és az idősávból épül; semmit nem tárol, nincs Node-import', () => {
  assert.ok(/import \{[^}]*\bletoltesGomb\b[^}]*\} from '\.\/szerkeszto-mag\.js'/.test(VEZ), './szerkeszto-mag.js');
  assert.ok(/import \{[^}]*\bidosavLetrehoz\b[^}]*\} from '\.\/idosav\.js'/.test(VEZ), './idosav.js');
  for (const s of [VEZ, ELO, IDO, FEL, PAN, TN, DAR, BEL, EBR, ZP, HLG, KP, KJ, SP]) {
    assert.equal(/localStorage|sessionStorage|indexedDB/.test(s), false, 'tárolás');
    assert.equal(/from 'node:|from 'fs'|require\(/.test(s), false, 'Node-import');
  }
});

t('🪪 a vezérlő minden azonosítója a lapon van (a szerkesztoHtml kimenetéből)', () => {
  const lapon = new Set([...LAP.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  const kert = [...V.matchAll(/(?:\$|getElementById)\('([^']+)'\)/g)].map(m => m[1]);
  assert.ok(kert.length > 20, 'a vezérlő $(\'…\')-tal kéri az elemeket: ' + kert.length);
  for (const id of kert) assert.ok(lapon.has(id), 'nincs a lapon: #' + id);
});

t('🔑 a renderKulcs-ban minden benne van, ami a kész fájlt megváltoztatja', () => {
  const k = fv('renderKulcs');
  for (const r of ['st.lista', 'sorok', 'stilus', 'hely', 'eq', 'tiszta', 'zene.kulcs()', 'kep.kesz()', 'hatter.kulcs()']) assert.ok(k.toLowerCase().includes(r), r);
});

t('✂️ a vezérlő, az előnézet és a felirat a darab-listán dolgozik (st.megt megszűnt; az előnézet nem számol vissza a forrásidőből)', () => {
  for (const [nev, s] of [['szerkeszto.js', VEZ], ['elonezet.js', ELO], ['felirat.js', FEL], ['darabok.js', DAR]]) {
    assert.equal(/\bst\.megt\b|\bmegt:|\bmegtartott\(/.test(kodja(s)), false, nev + ': st.megt');
    assert.ok(/import \{[^}]+\} from '\.\/szerkeszto-idovonal\.js'/.test(s), nev + ': ./szerkeszto-idovonal.js');
  }
  assert.equal(/\batszamol\b/.test(ELO + VEZ + FEL), false, 'duplázott darabnál a forrásidő → kész idő nem egyértelmű');
  assert.ok(/darabok: null/.test(fv('ujBeall')), 'amíg nem vágtak: null');
  assert.ok(/visszavont: \[\]/.test(fv('beallitas')) && /darabok/.test(fv('beallitas')), 'erősség-váltás: minden darab visszavontja ürül');
  assert.ok(/listaHossz\(st\.lista\)/.test(fv('vagottHossz')), 'vagottHossz');
  assert.ok(/renderel\(st\.file, st\.lista,/.test(fv('renderMenet')), 'a kódoló a lejátszási listát kapja');
  assert.ok(/szavakListan\([^;]*st\.hosszS\)/.test(kodja(FEL)), 'a szavak a videó teljes hosszával');
});

t('⬇️ a letöltés gomb felirata a letoltesGomb-ból jön, a helyőrzők kitöltve', () => {
  const f = fv('letoltesFrissit');
  assert.ok(/letoltesGomb\(\{/.test(f) && /S\.szerk\.varj/.test(f) && /S\.szerk\.keszul/.test(f) && /S\.szerk\.letolt/.test(f));
  assert.ok(/tolt\(/.test(f), 'a {p} a tolt()-tel');
});

t('◫ az #szElotte pointercancel-re is elenged; a beforeunload a vanVissza-hoz kötve', () => {
  assert.ok(V.includes("el.elotte.addEventListener('pointerdown'"), 'pointerdown');
  assert.ok(/'pointerup', 'pointercancel'[^\n]*el\.elotte\.addEventListener/.test(V), 'pointerup + pointercancel');
  const i = V.indexOf("'beforeunload'");
  assert.ok(i > 0 && /if \(vanVissza\(st\.tort\)\)/.test(V.slice(i, i + 160)), 'beforeunload');
});

t('🧠 felismerő worker CSAK a felirat.js-ben, egy helyen indul, a felirat-kampóból; az alap csak a csendvágás', () => {
  const db = s => (s.match(/new Worker\(/g) || []).length;
  assert.equal(db(V), 1); assert.equal(db(kodja(FEL)), 1, 'a felirat.js-ben');
  assert.ok(/felirat\.kell\(/.test(fv('alkalmaz')) && /zajKell\(\)/.test(fv('alkalmaz')), 'az alkalmaz() kampói');
  assert.ok(/MODELL_MB\[/.test(FEL), 'a letöltés mérete a MODELL_MB-ből');
  fv('zajKell');
  const alap = fv('ujBeall');
  for (const e of ESZKOZOK) assert.ok(alap.includes(['zene', 'kep'].includes(e.id) ? `${e.id}: { mod: '${e.alap}'` : `${e.id}: '${e.alap}'`), 'alap: ' + e.id + ' = ' + e.alap);
});

// ===== 2. ál-DOM (csak annyi, amennyit a két modul használ) =====
// Csak valódi koppintás / billentyű kezelőjében engedélyezett a hang — a csúszka `input`-ja, a videó `play`-e és a háttérmunkák vége nem az.
const GESZTUSOK = new Set(['click', 'pointerdown', 'pointerup', 'keydown']);
let gesztus = false;
const kebab = k => 'data-' + String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
class Elem {
  constructor(tag) {
    this.tagName = tag.toUpperCase(); this.attr = {}; this.gyerek = []; this.szulo = null; this.szov = ''; this.figy = {};
    this.style = { setProperty(n, x) { this[n] = String(x); } }; this.files = []; this.clientWidth = 440; this.scrollTop = 0;
    const en = this;
    this.dataset = new Proxy({}, {
      get: (_, k) => en.attr[kebab(k)], set: (_, k, v) => { en.attr[kebab(k)] = String(v); return true; },
      deleteProperty: (_, k) => { delete en.attr[kebab(k)]; return true; }
    });
  }
  get id() { return this.attr.id; }
  set id(v) { this.attr.id = v; }
  get hidden() { return 'hidden' in this.attr; }
  set hidden(v) { this.toggleAttribute('hidden', !!v); }
  get disabled() { return 'disabled' in this.attr; }
  set disabled(v) { this.toggleAttribute('disabled', !!v); }
  get className() { return this.attr.class || ''; }
  set className(v) { this.attr.class = v; }
  get textContent() { return this.szov + this.gyerek.map(g => g.textContent).join(''); }
  set textContent(v) { this.gyerek = []; this.szov = String(v); }
  get innerHTML() { return this.html || ''; }
  set innerHTML(v) { this.gyerek = []; this.html = v; }
  insertBefore(g, elott) {
    g.remove();
    const i = elott ? this.gyerek.indexOf(elott) : this.gyerek.length;
    if (i < 0) throw new Error('ál-DOM: insertBefore idegen elem elé');
    g.szulo = this; this.gyerek.splice(i, 0, g);
    return g;
  }
  get children() { return this.gyerek; }
  get parentElement() { return this.szulo; }
  get firstElementChild() { return this.gyerek[0] || null; }
  getAttribute(n) { return n in this.attr ? this.attr[n] : null; }
  setAttribute(n, v) { this.attr[n] = String(v); }
  removeAttribute(n) { delete this.attr[n]; }
  hasAttribute(n) { return n in this.attr; }
  toggleAttribute(n, be) { if (be) this.attr[n] = ''; else delete this.attr[n]; }
  append(...g) { for (const x of g) { x.szulo = this; this.gyerek.push(x); } }
  appendChild(g) { this.append(g); return g; }
  remove() { if (this.szulo) this.szulo.gyerek = this.szulo.gyerek.filter(x => x !== this); this.szulo = null; }
  replaceChildren(...g) { this.gyerek = []; this.szov = ''; this.append(...g); }
  mind() { return this.gyerek.flatMap(g => [g, ...g.mind()]); }
  matches(s) {
    return s === '*' || s.split(',').some(r => {
      const m = r.trim().match(/^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/i);
      if (!m) throw new Error('ál-DOM: ismeretlen szelektor ' + r);
      return (!m[1] || this.tagName === m[1].toUpperCase())
        && m[2].split('.').filter(Boolean).every(c => this.className.split(' ').includes(c))
        && [...m[3].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)].every(a => a[1] in this.attr && (a[2] === undefined || this.attr[a[1]] === a[2]));
    });
  }
  querySelectorAll(s) { return this.mind().filter(e => e.matches(s)); }
  querySelector(s) { return this.querySelectorAll(s)[0] || null; }
  closest(s) { for (let e = this; e; e = e.szulo) if (e.matches(s)) return e; return null; }
  contains(x) { for (let e = x; e; e = e.szulo) if (e === this) return true; return false; }
  addEventListener(n, f) { (this.figy[n] = this.figy[n] || []).push(f); }
  removeEventListener(n, f) { this.figy[n] = (this.figy[n] || []).filter(x => x !== f); }
  esemeny(n, ad = {}) {
    const e = Object.assign({ type: n, target: this, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.all = true; } }, ad);
    const kulso = gesztus;
    gesztus = GESZTUSOK.has(n);
    try { for (let x = this; x && !e.all; x = x.szulo) for (const f of x.figy[n] || []) f.call(x, e); } finally { gesztus = kulso; }
    return e;
  }
  click() { if (!this.disabled) this.esemeny('click', { detail: 1 }); }
  focus() { if (globalThis.__v) globalThis.__v.fokusz = this; }   // document.activeElement (teljes nézet: Esc szövegmezőben)
  scrollIntoView() { this.gorgetve = true; }
  setPointerCapture() {}
  getBoundingClientRect() {   // a nagyított, görgetett idősáv is: képpontban megadott szélesség, a szülő görgetése
    const width = /px$/.test(this.style.width || '') ? parseFloat(this.style.width) : 440, left = -((this.szulo && this.szulo.scrollLeft) || 0);
    return { left, width, right: left + width };
  }
  getContext(mod) { return mod === 'webgl' ? (globalThis.__v.nincsGl ? null : { getExtension: () => null }) : { fillRect() {}, drawImage() {} }; }
  play() { const allt = this.paused; this.paused = false; if (allt) { this.esemeny('play'); this.esemeny('playing'); } return Promise.resolve(); }
  pause() { const ment = !this.paused; this.paused = true; if (ment) this.esemeny('pause'); }
  load() { this.paused = true; this.currentTime = 0; }
}

/** A valódi lap HTML-jéből elemfa (stílus és szkript nélkül; a beágyazott JSON külön elemként). */
function lapDom(LAP = ALAP) {
  const gyoker = new Elem('body');
  const h = LAP.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script>[\s\S]*?<\/script>/g, '');
  const json = h.match(/<script type="application\/json" id="szSz">([\s\S]*?)<\/script>/)[1];
  const URES = new Set(['input', 'br', 'img']);
  const nyers = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  let itt = gyoker;
  for (const m of h.replace(/<script[\s\S]*?<\/script>/g, '').matchAll(/<(\/?)([a-z0-9]+)((?:\s[^<>]*?)?)(\/?)>|([^<]+)/gi)) {
    if (m[5] !== undefined) {
      if (m[5].trim()) { const e = new Elem('span'); e.szov = nyers(m[5]); itt.append(e); }
      continue;
    }
    if (m[1]) { itt = itt.szulo || itt; continue; }
    const e = new Elem(m[2]);
    for (const a of (m[3] || '').matchAll(/([\w-]+)(?:="([^"]*)")?/g)) e.attr[a[1]] = nyers(a[2] || '');
    itt.append(e);
    if (!URES.has(m[2].toLowerCase()) && !m[4]) itt = e;
  }
  const s = new Elem('script');
  s.attr.id = 'szSz'; s.szov = json;
  gyoker.append(s);
  return gyoker;
}

// ál Web Audio: a csomópontok kötéseit tartja számon, így a teszt megkérdezheti, MI SZÓL most (szol)
class AlPuffer {
  constructor({ length, numberOfChannels, sampleRate }) {
    if (globalThis.__v.rossz === 'puffer') throw new Error('puffer');
    Object.assign(this, { length, numberOfChannels, sampleRate, adat: new Float32Array(length) });
  }
  copyToChannel(p) { this.adat.set(p); }
  getChannelData() { return this.adat; }
}
class AlCsomo {
  constructor(tipus) { this.tipus = tipus; this.ki = new Set(); this.gain = { value: tipus === 'biquad' ? 0 : 1 }; this.frequency = { value: 0 }; this.Q = { value: 0 }; }
  connect(x) { this.ki.add(x); return x; }
  disconnect() { this.ki.clear(); }
  start(mikor = 0, tol = 0) { this.fut = true; this.tol = tol; }
  stop() { this.fut = false; }
}
// v.rossz: melyik lépés dob hibát ('ctx' | 'szuro' | 'forras' | 'puffer')
const alCtx = v => class {
  constructor() { if (v.rossz === 'ctx') throw new Error('ctx'); Object.assign(this, { state: 'suspended', currentTime: 0, destination: new AlCsomo('cel'), forrasok: [] }); v.ctxk.push(this); }
  createBiquadFilter() { if (v.rossz === 'szuro') throw new Error('szuro'); return new AlCsomo('biquad'); }
  createGain() { return new AlCsomo('gain'); }
  createBufferSource() { const n = new AlCsomo('puffer'); this.forrasok.push(n); return n; }
  createMediaElementSource(m) {
    if (v.rossz === 'forras') throw new Error('forras');
    if (m.foglalt) throw Object.assign(new Error('InvalidStateError'), { name: 'InvalidStateError' });
    m.foglalt = true;
    const n = new AlCsomo('video'); n.elem = m; this.forrasok.push(n); return n;
  }
  // mint a szigorú böngésző (iPhone): gesztuson kívül hiába kérik, nem indul; v.lassu: az indulás időbe telik (v.indulj())
  resume() {
    if (!gesztus || v.makacs) return new Promise(() => {});
    const indul = () => { this.state = 'running'; if (this.onstatechange) this.onstatechange(); };
    if (v.lassu) return new Promise(ok => { v.indulj = () => { indul(); ok(); }; });
    indul(); return Promise.resolve();
  }
  async suspend() { this.state = 'suspended'; if (this.onstatechange) this.onstatechange(); }
  async close() { this.state = 'closed'; }
};
/** Ami most HALLHATÓ: minden futó forrás, aminek nem néma útja van a kimenetig; `db` = az úton lévő szűrők értékei. */
function szol(v) {
  const ki = [], vid = v.video;
  if (vid && !vid.paused) { vid.currentTime += 1e-6; vid.esemeny('timeupdate'); }   // a kép halad egy kicsit
  if (vid && !vid.paused && !vid.foglalt) ki.push({ mi: 'video', db: [] });   // a lánc előtt az elem magától szól
  for (const c of v.ctxk) for (const n of c.forrasok) {
    if (c.state !== 'running') continue;   // álló kontextusból semmi nem hallatszik (az átirányított videó sem)
    if (n.tipus === 'video' ? n.elem.paused : !n.fut) continue;
    const ut = (cs, db) => {
      for (const x of cs.ki) {
        if (x === c.destination) ki.push(n.tipus === 'video' ? { mi: 'video', db } : { mi: 'puffer', db, hz: n.buffer.sampleRate, hossz: n.buffer.length / n.buffer.sampleRate, elso: n.buffer.adat[0], tol: Math.round(n.tol * 1000) / 1000 });
        else if (x.tipus === 'biquad') ut(x, db.concat(x.gain.value));
        else if (x.gain.value !== 0) ut(x, db);
      }
    };
    ut(n, []);
  }
  return ki;
}

// a tesztek végén visszaállítjuk; a modul saját időzítőit kézzel léptetjük (v.lep)
const VALODI = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
const nyugszik = async () => { for (let i = 0; i < 3; i++) await new Promise(r => setImmediate(r)); };
let peldany = 0;
const adat = s => 'data:text/javascript;charset=utf-8,' + encodeURIComponent(s + '\n//' + peldany);
const corebol = f => pathToFileURL(join(ROOT, 'core', f)).href;

/** A szerkeszto.js friss példánya az ál-lapon. Vissza: fogantyúk az ál-kódolóhoz, az időzítőkhöz, az idősávhoz.
 *  `atir`: a forrás módosítása futtatás előtt (pl. egy Task 7–8-as kampó ál-törzse). */
async function indit({ ua = 'Mozilla/5.0 Chrome/150', mobil = false, gpu = false, kepernyo = null, allapot = null, idosav = false, nincsGl = false, csendAlap = 'kozepes', lap, atir = (s) => s } = {}) {
  peldany++;
  const v = { body: lapDom(lap), motorok: [], hatterRajz: [], maszkok: [], idok: [], renderek: [], mentesek: [], ido: [], hang: [], teljes: [], tisztit: [], ctxk: [], keretek: [], dalok: [], kevero: null, mintak: [], arnyalat: [20, 60, 40, 70], kj: { epit: [], rajzol: [], zart: 0, eredmeny: () => ({ javitott: true }) }, nincsGl, dok: {}, videok: 0, workerek: [], url: 0, zarak: 0, ablak: {}, canShare: () => true };
  const media = { matches: mobil, figy: [], addEventListener(n, f) { if (n === 'change') media.figy.push(f); } };
  // a teljes nézet a (min-width: 1024px)-et nézi (mint a CSS-e); tört szélességnél (zoom) egyik lekérdezés sem igaz
  const asztalM = { matches: !mobil, figy: [], addEventListener(n, f) { if (n === 'change') asztalM.figy.push(f); } };
  v.toresValt = (tel, asz) => {
    media.matches = tel; asztalM.matches = asz;
    media.figy.forEach(f => f({ matches: tel })); asztalM.figy.forEach(f => f({ matches: asz }));
  };
  v.telefonValt = be => v.toresValt(be, !be);   // az 1024 px-es töréspont átlépése
  v.$ = id => v.body.mind().find(e => e.id === id);
  // teljes nézet (12-21): böngésző-történet (a popstate, mint a böngészőben, a back() UTÁN, aszinkron jön), <html>, Fullscreen API.
  // kepernyo: 'api' (requestFullscreen) | 'webkit' (csak a régi Safari-előtag) | null (iPhone: nincs, a ⛶ rejtve)
  const tort = { lista: [allapot], i: 0, hivas: [], elhagyta: false };   // allapot: a lap betöltésekor már meglévő history.state
  v.tort = tort;
  v.bongeszoVissza = async () => { tort.i--; v.ablak.popstate({ state: tort.lista[tort.i] }); await nyugszik(); };
  v.html = new Elem('html');
  v.kepernyoHivas = [];
  if (kepernyo) {
    const szp = v.body.querySelector('.sz-szinpad');
    szp[kepernyo === 'api' ? 'requestFullscreen' : 'webkitRequestFullscreen'] = function () { v.kepernyoHivas.push(['be', this, kepernyo]); return v.kepernyoTilt ? Promise.reject(new Error('not granted')) : Promise.resolve(); };
  }
  v.kepernyoValt = async elem => {   // a böngésző belépett / kilépett a teljes képernyőből
    globalThis.document[kepernyo === 'webkit' ? 'webkitFullscreenElement' : 'fullscreenElement'] = elem;
    (v.dok[kepernyo === 'webkit' ? 'webkitfullscreenchange' : 'fullscreenchange'] || []).forEach(f => f({}));
    await nyugszik();
  };
  v.billentyu = key => {   // a dokumentumra érkező billentyű (a fókuszban lévő elem a v.fokusz)
    const e = { key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
    const f = v.dok.keydown || [];   // a befogó (capture) figyelők futnak előbb, mint a böngészőben
    [...f.filter(x => x.befogo), ...f.filter(x => !x.befogo)].forEach(x => x(e));
    return e;
  };
  v.ker = s => v.body.querySelector(s);
  Object.assign(globalThis, {
    __v: v,
    document: {
      body: v.body, head: v.body, documentElement: v.html, get activeElement() { return v.fokusz || v.body; },
      fullscreenEnabled: kepernyo === 'api' ? true : undefined, webkitFullscreenEnabled: kepernyo === 'webkit' ? true : undefined,
      fullscreenElement: null, webkitFullscreenElement: null,
      exitFullscreen: kepernyo === 'api' ? () => { v.kepernyoHivas.push(['ki', 'api']); return Promise.resolve(); } : undefined,
      webkitExitFullscreen: kepernyo === 'webkit' ? () => { v.kepernyoHivas.push(['ki', 'webkit']); } : undefined,
      visibilityState: 'visible', getElementById: v.$, addEventListener(n, f, befogo) { if (befogo === true) f.befogo = true; (v.dok[n] = v.dok[n] || []).push(f); },
      querySelectorAll: s => v.body.querySelectorAll(s), querySelector: s => v.body.querySelector(s),
      createElement: tag => {
        const e = new Elem(tag);
        if (tag === 'video') { Object.assign(e, { paused: true, currentTime: 0, videoWidth: 720, videoHeight: 1280 }); v.video = e; v.videok++; }
        return e;
      }
    },
    window: globalThis,
    history: {
      get state() { return tort.lista[tort.i]; },
      pushState(st) { tort.lista.splice(tort.i + 1, Infinity, st); tort.i++; tort.hivas.push('push'); },
      back() { tort.hivas.push('back'); setImmediate(() => { if (tort.i > 0) { tort.i--; v.ablak.popstate({ state: tort.lista[tort.i] }); } else tort.elhagyta = true; }); }   // az első bejegyzésről: a LAP elhagyása
    },
    Worker: class {   // ál-felismerő: a teszt küldi az üzeneteit
      constructor(url, o) { Object.assign(this, { url, o, el: true }); v.workerek.push(this); }
      postMessage(m) { this.be = m; }
      terminate() { this.el = false; }
    },
    AudioContext: alCtx(v), AudioBuffer: AlPuffer,
    matchMedia: q => (q === '(min-width: 1024px)' ? asztalM : media),
    requestAnimationFrame: f => v.keretek.push(f), cancelAnimationFrame: id => { if (id) v.keretek[id - 1] = null; },
    addEventListener: (n, f) => { v.ablak[n] = f; },
    setTimeout: (f, ms) => v.idok.push({ f, ms }),
    clearTimeout: id => { if (id) v.idok[id - 1].f = null; }
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    userAgent: ua, gpu: gpu ? { requestAdapter: async () => ({}) } : undefined, canShare: a => v.canShare(a), share: async () => {},
    wakeLock: { request: async () => { v.zarak++; return { addEventListener() {}, release: async () => { v.zarak--; } }; } }
  } });
  URL.createObjectURL = () => 'blob:x' + (++v.url);
  URL.revokeObjectURL = () => { v.url--; };
  const csere = {
    './mag.js': corebol('videovago-mag.js'),
    './szerkeszto-mag.js': corebol('szerkeszto-mag.js'),
    './szerkeszto-hatter.js': corebol('szerkeszto-hatter.js'),
    './szerkeszto-idovonal.js': corebol('szerkeszto-idovonal.js'),
    './idosav.js': adat(`export const mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
      export const serultIdo = (a, b) => mmss(a) + '–' + mmss(Math.max(Math.floor(a) + 1, Math.ceil(b - 0.1)));
      export const hullamUt = (h) => 'M' + h.length;
      export function idosavLetrehoz(gy, cb) { __v.cb = cb; return { frissit(a) { __v.ido.push(a); }, fej(k, t) { __v.fej = [k, t]; }, szel() { return 440; }, lattat(k, f) { __v.lattat = [k, f]; } }; }`),
    './belyegkep.js': adat('export function belyegLetrehoz() { return { keszit() {}, kepek() { return new Map(); }, torol() {} }; }'),
    './hang.js': adat(`export const MINTA_HZ = 16000;
      export function hangKinyer(f, o) { return new Promise((ok, bukik) => (o && o.teljes ? __v.teljes : __v.hang).push({ f, ok, bukik })); }
      export function tisztit(pcm, hz, jel, onHalad) {
        return new Promise((ok, bukik) => {
          __v.tisztit.push({ pcm, hz, jel, onHalad, ok, bukik });
          jel.addEventListener('abort', () => { if (!__v.nemAllLe) bukik(Object.assign(new Error('MEGSZAKITVA'), { name: 'AbortError' })); });
        }); }`),
    './kodolo.js': adat(`export function renderel(file, megt, sorok, stilus, onHalad, jel, tiszta, extra) {
      return new Promise((ok, bukik) => {
        __v.renderek.push({ file, megt, sorok, stilus, onHalad, jel, tiszta, extra, ok, bukik });
        jel.addEventListener('abort', () => { if (!__v.nemAllLe) bukik(Object.assign(new Error('MEGSZAKITVA'), { name: 'AbortError' })); });
      }); }`),
    './olvaso.js': adat(`export const hossz = (i) => i.computeDuration(); export const hianyos = async (i) => !!i.f.hianyos; export const egyKocka = async (s, o, t) => { __v.mintak.push(t); if (__v.mintaVar) await __v.mintaVar; if (__v.rossz === 'minta') throw new Error('minta');
      const { width: w, height: h } = o, a = __v.arnyalat; return { width: w, height: h, getContext: () => ({ getImageData: () => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : a[(i >> 2) % a.length])) }) }) }; };`),   // a VALÓDI: szerkeszto-olvaso.test.js
    './szamlalo.js': adat('export function szamol(j) { (__v.jelek = __v.jelek || []).push(j); }'),
    './mentes.js': adat('export function mentes(blob, nev) { __v.mentesek.push({ blob, nev }); }'),
    './felirat-rajz.js': adat('export function feliratRajzol() {}'),
    './lib/mediabunny.min.mjs': adat(`export const ALL_FORMATS = []; export class BlobSource { constructor(f) { this.f = f; } }
      export class Input { constructor(o) { this.f = o.source.f; }
        async getPrimaryVideoTrack() { await this.f.vizsgalat; if (this.f.rossz) throw new Error('x'); return this.f.nincsVideo ? null : { canDecode: async () => !this.f.kodek, getDisplayWidth: async () => 720, getDisplayHeight: async () => 1280, getFirstTimestamp: async () => 0 }; }
        async computeDuration() { return this.f.hossz; } async getPrimaryAudioTrack() { return null; } dispose() {} }`)
  };
  const importok = s => s.replace(/from '(\.[^']+)'/g, (m, u) => {
    if (!csere[u]) throw new Error('a teszt nem ismeri ezt az importot: ' + u);
    return 'from ' + JSON.stringify(csere[u]);
  });
  if (idosav) csere['./idosav.js'] = adat(importok(IDO));   // a VALÓDI idősáv, húzással
  // a VALÓDI zene.js (hangszín-értékek, korlátok, leírás), de a betöltés vége a teszté, a keverő pedig csak feljegyzi, mit kért tőle az előnézet
  csere['./zene.js'] = adat(`export * from ${JSON.stringify(adat(importok(ZENE)))};
    export function zeneBetolt(f) { return new Promise((ok, bukik) => __v.dalok.push({ f, ok, bukik })); }
    export function zeneEloLetrehoz(ctx, kimenet) {
      if (__v.rossz === 'kevero') throw new Error('kevero');
      const be = ctx.createGain(); be.connect(kimenet);
      const k = __v.kevero = { be, hiv: [], beall: null };
      const m = (nev) => (...x) => { if (__v.rossz === nev) throw new Error(nev); k.hiv.push([nev, ...x]); if (nev === 'beallit') k.beall = x; };
      return { videoBemenet: be, beallit: m('beallit'), indit: m('indit'), megall: m('megall'), ugras: m('ugras'), lezar: m('lezar') };
    }`);
  // a VALÓDI statisztika, ál-videókártyával
  csere['./kepjavito.js'] = adat(`export * from ${JSON.stringify(adat(KJ))};
    export function kepjavitoLetrehoz(w, h) { if (__v.nincsGl) return null; const k = __v.kj; if (w !== 16) k.epit.push([w, h]);
      return { rajzol(f, a) { k.rajzol.push(a); return k.eredmeny(); }, lezar() { if (w !== 16) k.zart++; } }; }`);
  csere['./kep-panel.js'] = adat(importok(KP));
  // a VALÓDI háttér-panel; a felismerő betöltésének végét a teszt mondja meg, a maszkot és az összerakást csak feljegyzi
  const alMaszk = adat(`export const maszkoloLetrehoz = (o) => new Promise((ok, bukik) => __v.motorok.push({ o, ok, bukik }));`), alRajz = adat(`export const hatterRajzLetrehoz = (w, h) => ({ rajzol: (f, m, b, k) => { __v.hatterRajz.push({ w, h, m, b, k }); return __v.rossz === 'hatter' ? null : {}; }, lezar() {} });`);
  Object.assign(csere, { './hatter-maszk.js': alMaszk, './hatter-rajz.js': alRajz });
  csere['./hatter-panel.js'] = adat(importok(HP));
  csere['./serult-panel.js'] = adat(importok(SP));
  csere['./fajl-ellenor.js'] = adat(importok(olvas('fajl-ellenor.js')));
  csere['./hallgato.js'] = adat(importok(HLG));
  csere['./darabok.js'] = adat(importok(DAR));
  csere['./ebren.js'] = adat(EBR);
  csere['./valaszto.js'] = adat(VAL);
  csere['./lehuzas.js'] = adat(olvas('lehuzas.js'));
  csere['./eq.js'] = adat(importok(EQ));   // a VALÓDI lánc, ál Web Audióval
  csere['./elonezet.js'] = adat(importok(ELO));
  csere['./hangpanel.js'] = adat(importok(PAN));
  csere['./zene-panel.js'] = adat(importok(ZP));
  csere['./ablak-nezet.js'] = adat(olvas('ablak-nezet.js'));
  csere['./teljes-nezet.js'] = adat(importok(TN));
  const CIM = "new URL('./felismero-worker.js', import.meta.url)";   // data:-modulban nincs mihez viszonyítani
  assert.ok(FEL.includes(CIM), 'a worker a modul mellől jön');
  csere['./felirat.js'] = adat(importok(FEL.replace(CIM, "'felismero-worker.js'")));
  assert.equal(VEZ.split("return { csend: 'ki',").length, 2);
  // a próbák nagy része a csendvágásra épül: ott bekapcsolva indul (a látogatónál 12-25 óta KI; ezt a csendAlap: 'ki' próba nézi)
  await import(adat(importok(atir(VEZ.replace("return { csend: 'ki',", `return { csend: '${csendAlap}',`)))));
  v.lep = async (max = 5000) => {   // az élő (nem törölt) időzítők lefuttatása; a felismerés perces korlátai csak külön kérésre
    for (const i of v.idok.filter(x => x.f && x.ms <= max)) { const f = i.f; i.f = null; f(); }
    await nyugszik();
  };
  v.kepkocka = () => v.keretek.splice(0, Infinity, ...v.keretek.map(() => null)).forEach(f => f && f(0));   // egy képernyő-frissítés
  v.valaszt = async f => { v.$('szFajl').files = [f]; v.$('szFajl').esemeny('change'); await nyugszik(); };
  v.panel = id => v.body.querySelectorAll('section').find(s => s.dataset.panel === id);
  v.opc = (id, o) => v.panel(id).querySelector(`[data-opc="${o}"]`).click();
  v.letolt = () => ({ felirat: v.$('szLetolt').querySelector('.sz-gomb-l').textContent, tilt: v.$('szLetolt').disabled });
  v.allapot = () => v.$('szAllapot').textContent;
  v.allapotP = () => (v.allapot() + ' ' + v.$('szSzazalek').textContent).trim();   // a látható sor: a százalék külön elemben (nem felolvasott)
  v.ugras = t => { const h = tengelyBol(t, v.ido.at(-1).darabok); v.cb.ugras(h.k, h.forras); };   // koppintás az idősáv tengelyén
  v.nyil = t => { const h = tengelyBol(t, v.ido.at(-1).darabok); v.cb.ugras(h.k, h.forras, true); };   // a lejátszófej billentyűi
  return v;
}

/** A szándékos hibák console.warn-ja ne szemetelje a kimenetet, de pontosan a várt figyelmeztetések jöjjenek. */
async function figyelmeztetesek(vart, fn) {
  const eredeti = console.warn, jott = [];
  console.warn = (...x) => jott.push(x.map(y => (y && y.message) || String(y)).join(' '));
  try { await fn(); } finally { console.warn = eredeti; }
  assert.deepEqual(jott, vart, 'a konzol figyelmeztetései');
}

const fajl = (nev, ad = {}) => Object.assign(new File(['x'], nev, { type: 'video/mp4' }), { hossz: 6 }, ad);
/** 6 s „beszéd”: 1,5–2,5 s és 4–5 s csend (halk zajpadlóval) + egy 0,45 s-os szünet, amit csak az „Erős” vág ki. */
function beszed() {
  const pcm = new Float32Array(6 * 16000);
  for (let i = 0; i < pcm.length; i++) {
    const s = i / 16000, csend = (s > 1.5 && s < 2.5) || (s > 4 && s < 5) || (s > 3 && s < 3.45);
    pcm[i] = (csend ? 0.0003 : 0.5) * Math.sin(i * 0.2);
  }
  return { pcm, sampleRate: 16000, hosszS: 6 };
}
const kesz = async (v, i, tartalom = 'kesz') => { v.renderek[i].ok(new Blob([tartalom])); await nyugszik(); };
/** A készítés kétszer egymás után elbukik: az elsőnél magától újraindul, a látogató csak a másodikat látja. */
const ketBukas = (v, uzenet) => figyelmeztetesek(Array(2).fill('[szerkeszto] renderelés: ' + uzenet), async () => {
  const n = v.renderek.length;
  v.renderek.at(-1).bukik(new Error(uzenet)); await nyugszik(); await v.lep();
  assert.equal(v.renderek.length, n + 1, 'magától újraindul');
  v.renderek.at(-1).bukik(new Error(uzenet)); await nyugszik(); await v.lep();
  assert.equal(v.renderek.length, n + 1, 'harmadszor már nem');
});
async function betoltve(opc) {
  const v = await indit(opc);
  await v.valaszt(fajl('elso.mp4'));
  v.hang[0].ok(beszed());
  await nyugszik();
  return v;
}
const LETOLTES = { felirat: 'Letöltés', tilt: false }, LETOLTES_TILTVA = { felirat: 'Letöltés', tilt: true };

t('🎬 fájl → kész állapot azonnal, csendek az idősávon, haladás a gombon, majd letölthető', async () => {
  const v = await indit();
  assert.deepEqual(v.letolt(), LETOLTES_TILTVA);
  await v.valaszt(fajl('sajat.video.mp4'));
  assert.equal(v.$('szApp').dataset.allapot, 'kesz', 'az előnézet a hangelemzés ELŐTT látszik');
  assert.ok(v.video && v.url === 1, 'előnézeti videó');
  assert.equal(v.$('szNev').textContent, 'sajat.video.mp4');
  assert.equal(v.$('szRav').hidden, false, 'rávezető');
  assert.equal(v.allapot(), SZ.vago.fazis.hang);
  assert.equal(v.zarak, 1, 'ébren tartás munka közben');
  v.hang[0].ok(beszed()); await nyugszik();
  assert.equal(v.ido.at(-1).cs.length, 2, 'két csend az idősávon');
  assert.ok(v.ido.at(-1).hullam.some(x => x > 0.3), 'hullámforma');
  assert.equal(v.ker('[data-info="csend"]').textContent, '2 rész kivágva · 0:06 → 0:04');
  assert.deepEqual(v.letolt(), { felirat: 'Készül… 0%', tilt: true });
  await v.lep();
  assert.equal(v.renderek.length, 1);
  assert.equal(v.renderek[0].megt.length, 3);
  assert.equal(v.renderek[0].extra.hely, 'lent');
  v.renderek[0].onHalad(0.4);
  assert.equal(v.letolt().felirat, 'Készül… 40%');
  assert.equal(v.allapotP(), SZ.vago.fazis.render + ' 40%');
  assert.equal(v.$('szMegoszt').hidden, true);
  await kesz(v, 0);
  assert.deepEqual(v.letolt(), LETOLTES);
  assert.equal(v.allapot(), 'Kész');
  assert.equal(v.$('szMegoszt').hidden, false);
  assert.equal(v.zarak, 0, 'kész: a képernyő-zár elengedve');
  v.$('szLetolt').click();
  assert.equal(v.mentesek[0].nev, 'sajat.video-cut.mp4');
  assert.deepEqual([...new Set(v.jelek)], ['video:nyit', 'video:kesz'], 'a névtelen számláló a megnyitást és a letöltést jelzi');
  v.ablak.beforeunload({ preventDefault() { assert.fail('szerkesztés nélkül nem kérdez'); } });
});

t('⏱️ Erős → Ki → Közepes gyorsan: a futó renderelés leáll, csak az utolsó állapot fájlja tölthető le', async () => {
  const v = await betoltve(); await v.lep();
  v.opc('csend', 'eros');
  assert.equal(v.renderek[0].jel.aborted, true, 'az elavult renderelés megszakítva');
  await nyugszik(); await v.lep();
  assert.equal(v.renderek.length, 2);
  assert.equal(v.renderek[1].megt.length, 4);
  v.nemAllLe = true;   // a legrosszabb eset: a kódoló a leállítás után is végigfut
  v.opc('csend', 'ki'); v.opc('csend', 'kozepes');
  assert.equal(v.letolt().tilt, true);
  await v.lep();
  assert.equal(v.renderek.length, 2, 'egyszerre csak egy renderelés (telefon-memória)');
  await kesz(v, 1, 'elavult');
  assert.equal(v.letolt().tilt, true, 'az elavult eredmény eldobva');
  assert.equal(v.renderek.length, 3, 'a köztes „Ki” állapotra nem indult renderelés');
  assert.equal(v.renderek[2].megt.length, 3, 'a Közepes vágásai');
  await kesz(v, 2, 'utolso');
  v.$('szLetolt').click();
  assert.equal(await v.mentesek[0].blob.text(), 'utolso');
  v.opc('csend', 'ki');
  assert.equal(v.letolt().tilt, true);
  v.opc('csend', 'kozepes');
  assert.equal(v.letolt().tilt, false, 'visszaváltva a kész fájl állapotára nem renderel újra');
  await v.lep();
  assert.equal(v.renderek.length, 3);
});

t('✂️ csík-koppintás → visszakerül, ↶ → újra kivágva, ↷ → megint bent; erősség-váltás nullázza, ↶ visszahozza', async () => {
  const v = await betoltve(); await v.lep();
  const vissza = () => [...v.ido.at(-1).darabok[0].visszavont];
  assert.equal(v.$('szVissza').disabled, true);
  v.cb.vagasValt(0, 0);
  assert.deepEqual(vissza(), [0]);
  await nyugszik(); await v.lep();
  assert.equal(v.renderek.at(-1).megt.length, 2);
  const kerdez = { preventDefault() { this.ker = true; } };
  v.ablak.beforeunload(kerdez);
  assert.equal(kerdez.ker, true, 'szerkesztés után a böngésző rákérdez');
  v.$('szVissza').click();
  assert.deepEqual(vissza(), []);
  assert.equal(v.$('szVissza').disabled, true);
  assert.equal(v.$('szElore').disabled, false);
  v.$('szElore').click();
  assert.deepEqual(vissza(), [0]);
  v.opc('csend', 'eros');
  assert.deepEqual(vissza(), [], 'más erősségnél más a csendek sorszáma');
  v.$('szVissza').click();
  assert.deepEqual(vissza(), [0]);
  assert.equal(v.ker('button[data-eszk="csend"]').querySelector('.sz-allapot').textContent, 'Közepes');
});

t('📂 új fájl elemzés és renderelés közben: a régi eredmény nem szivárog át, a régi előnézet felszabadul', async () => {
  const v = await indit();
  await v.valaszt(fajl('regi.mp4'));
  await v.valaszt(fajl('uj.mp4', { hossz: 3 }));
  assert.equal(v.url, 1, 'a régi előnézet URL-je visszavonva');
  v.hang[0].ok(beszed()); await nyugszik();   // a RÉGI fájl hangja most fut be
  assert.equal(v.ido.at(-1).hosszS, 3);
  assert.equal(v.ido.at(-1).cs.length, 0);
  assert.equal(v.allapot(), SZ.vago.fazis.hang, 'az új fájl elemzése még fut');
  v.hang[1].ok({ pcm: new Float32Array(3 * 16000).fill(0.4), sampleRate: 16000, hosszS: 3 });
  await nyugszik(); await v.lep();
  assert.equal(v.renderek.length, 1);
  assert.equal(v.renderek[0].file.name, 'uj.mp4');
  v.nemAllLe = true;
  await v.valaszt(fajl('harmadik.mp4'));
  assert.equal(v.renderek[0].jel.aborted, true);
  await kesz(v, 0, 'uj');
  assert.equal(v.letolt().tilt, true);
  assert.equal(v.zarak, 1);
});

t('❓ Új fájl: szerkesztés nélkül kérdés nélkül; szerkesztés után oldalon belüli kérdés, Igen → választó; a régi munka csak az új fájllal cserélődik', async () => {
  const v = await betoltve();
  let valaszto = 0;
  v.$('szFajl').addEventListener('click', () => valaszto++);
  v.$('szUjFajl').click();
  assert.equal(valaszto, 1);
  assert.equal(v.$('szApp').dataset.allapot, 'kesz', 'a választó bezárása után megmarad a videó');
  v.opc('csend', 'enyhe');
  v.$('szUjFajl').click();
  assert.equal(v.$('szUjFajlKerdes').hidden, false);
  assert.equal(valaszto, 1);
  v.ker('[data-valasz="nem"]').click();
  assert.equal(v.$('szUjFajlKerdes').hidden, true);
  assert.equal(v.fokusz, v.$('szUjFajl'), 'a „Nem” gomb eltűnt: a fókusz oda megy, ahonnan a kérdés jött');
  assert.equal(v.$('szApp').dataset.allapot, 'kesz');
  v.$('szUjFajl').click(); v.ker('[data-valasz="igen"]').click();
  await nyugszik();
  assert.equal(valaszto, 2);
  // 12-21 (végső átnézés, M1): a választó Mégse gombja után (nincs change) a régi munka érintetlen — régen az „Igen” előbb mindent törölt
  assert.equal(v.$('szUjFajlKerdes').hidden, true);
  assert.equal(v.$('szApp').dataset.allapot, 'kesz', 'Mégse: a videó nyitva marad');
  assert.equal(v.$('szNev').textContent, 'elso.mp4');
  assert.equal(v.url, 1, 'a régi előnézet nincs felszabadítva');
  assert.equal(v.$('szVissza').disabled, false, 'a történet megmaradt');
  assert.equal(v.ker('button[data-eszk="csend"]').querySelector('.sz-allapot').textContent, 'Enyhe', 'a beállítás megmaradt');
  v.$('szVissza').click();
  assert.equal(v.ker('button[data-eszk="csend"]').querySelector('.sz-allapot').textContent, 'Közepes', 'a ↶ is működik');
  v.$('szElore').click();
  // az új fájl kiválasztva: CSAK ekkor cserélődik a munka (alapbeállítások, üres történet)
  await v.valaszt(fajl('b.mp4'));
  assert.equal(v.$('szNev').textContent, 'b.mp4');
  assert.equal(v.url, 1);
  assert.equal(v.$('szVissza').disabled, true);
  assert.equal(v.ker('button[data-eszk="csend"]').querySelector('.sz-allapot').textContent, 'Közepes', 'az alapbeállítások');
  assert.equal(v.$('szRav').hidden, false);
  v.$('szRav').querySelector('[data-bezar]').click();
  await v.valaszt(fajl('c.mp4'));
  assert.equal(v.$('szRav').hidden, true, 'bezárva marad');
  // a kezdő (üres) állapotban nincs rávezető és letöltés
  const u = await indit();
  assert.equal(u.$('szRav').hidden, true, 'üres állapotban nincs rávezető');
  assert.deepEqual(u.letolt(), LETOLTES_TILTVA);
  await u.lep(); assert.equal(u.renderek.length, 0);
});

t('🚫 hibák az állapotsorban, sosem néma: túl hosszú, túl nagy, nem videó, ismeretlen kodek, elemzési és renderelési hiba', async () => {
  const H = SZ.vago.hibak;
  const nagy = Object.defineProperty(fajl('d.mp4'), 'size', { value: 400 * 1024 * 1024 });
  const esetek = [[fajl('a.mp4', { hossz: 181 }), H.hosszu], [fajl('b.mp4', { rossz: true }), H.nemVideo],
    [fajl('b2.mp4', { nincsVideo: true }), H.nemVideo], [fajl('c.mov', { kodek: true }), H.kodek], [nagy, H.nagy]];
  for (const [f, szoveg] of esetek) {
    const v = await indit();
    assert.equal(v.ker('.sz-allapotsor').hasAttribute('data-uzenet'), false, 'üzenet nélkül nincs üres állapotsor');
    await v.valaszt(f);
    assert.equal(v.allapot(), szoveg, f.name);
    assert.equal(v.$('szApp').dataset.allapot, 'ures');
    assert.ok(v.ker('.sz-allapotsor').hasAttribute('data-uzenet'), 'üres állapotban is látszik');
    assert.equal(v.url, 0); assert.equal(v.zarak, 0);
  }
  const v = await indit();
  await v.valaszt(fajl('e.mp4'));
  await figyelmeztetesek(['[szerkeszto] hang: x'], async () => { v.hang[0].bukik(new Error('x')); await nyugszik(); });
  assert.equal(v.allapot(), H.hiba);
  assert.equal(v.zarak, 0);
  const r = await betoltve(); await r.lep();
  await ketBukas(r, 'kódoló');
  assert.equal(r.allapot(), H.hiba);
  r.opc('csend', 'ki'); await r.lep(); await kesz(r, 2);
  assert.equal(r.allapot(), 'Kész', 'a következő próba után a hiba eltűnik');
});

t('🎨 a hibasor üres állapotban is látszik: a lap CSS-e csak az ÜZENET NÉLKÜLI állapotsort rejti', () => {
  assert.ok(LAP.includes('#szApp[data-allapot="ures"] .sz-allapotsor:not([data-uzenet])'), 'a data-uzenet kivétel');
  assert.equal(/\[data-allapot="ures"\] \.sz-allapotsor\s*[,{]/.test(LAP), false);
});

t('🔇 hang nélküli videó: a nincsHang szöveg az állapotsorban, a letöltés működik', async () => {
  const v = await indit();
  await v.valaszt(fajl('nema.mp4'));
  v.hang[0].ok({ pcm: new Float32Array(0), sampleRate: 16000, hosszS: 6 }); await nyugszik(); await v.lep();
  assert.deepEqual(v.renderek[0].megt, [{ start: 0, end: 6, k: 0 }]);
  await kesz(v, 0);
  assert.equal(v.allapot(), SZ.szerk.hangJelzes.nincs);
  assert.deepEqual(v.letolt(), LETOLTES);
  await v.valaszt(fajl('rossz.mp4', { rossz: true }));
  assert.equal(v.allapot(), SZ.vago.hibak.nemVideo, 'az elutasított fájl hibája egyedül (a kettő együtt telefonon 4-5 sor)');
  v.opc('csend', 'ki');
  assert.equal(v.allapot(), SZ.szerk.hangJelzes.nincs, 'a következő lépésnél a nyitott videó jelzése jön vissza');
});

t('🔊 olvashatatlan hang, nem menthető hang, sérült rész: mindegyikről szól, egyszer, és a videó letölthető', async () => {
  const J = SZ.szerk.hangJelzes, v = await indit();
  await v.valaszt(fajl('ac3.mp4')); v.hang[0].ok({ pcm: new Float32Array(0), sampleRate: 16000, hosszS: 6, olvashatatlan: true }); await nyugszik(); await v.lep();
  v.renderek[0].extra.jelez('hangNelkul'); v.renderek[0].extra.jelez('serult', 'hang', { tol: 0, ig: 6 }); await kesz(v, 0);
  assert.equal(v.$('szSerultVag').hidden, true); assert.equal(v.allapot(), J.nemOlvas); assert.deepEqual(v.letolt(), LETOLTES);
  const w = await betoltve(); await w.lep();
  w.renderek[0].extra.jelez('hangNelkul'); w.renderek[0].extra.jelez('serult', 'hang', { tol: 0.2, ig: 0.7 }); w.renderek[0].extra.jelez('serult', 'kep', { tol: 0.3, ig: 0.9 }); await kesz(w, 0);
  assert.equal(w.allapot(), J.nemMentheto + ' Sérült rész: 0:00–0:01.'); assert.deepEqual(w.letolt(), LETOLTES);
  w.opc('csend', 'ki'); await w.lep(); await kesz(w, 1); assert.equal(w.allapot(), 'Kész', 'a második készítés végig olvasta: pillanatnyi hiba volt');
});

// 12-27: a látogató eddig csak annyit tudott meg, hogy „a fájl egy része sérült”: nem látta, hol, és nem tudott mit kezdeni vele
t('⚠️ sérült rész: azonnal látszik az idősávon, az állapotsor az idejét írja; a gomb egy lépésben kivágja, ↶ visszahozza', async () => {
  const v = await betoltve({ csendAlap: 'ki' }), g = v.$('szSerultVag'), S = SZ.szerk.serult; await v.lep();
  assert.equal(g.hidden, true); assert.deepEqual(v.ido.at(-1).serult, []);
  v.renderek[0].extra.jelez('serult', 'kep', { tol: 2.2, ig: 3 });
  assert.deepEqual(v.ido.at(-1).serult, [{ k: 0, start: 2.2, end: 3 }], 'még a készítés közben'); assert.equal(g.hidden, false); assert.equal(g.textContent, S.gomb);
  assert.ok(!/Sérült/.test(v.allapot()), 'a haladást nem takarja el');
  v.renderek[0].extra.jelez('serult', 'hang', { tol: 5, ig: Infinity }); await kesz(v, 0);
  assert.equal(v.allapot(), 'Sérült részek: 0:02–0:03, 0:05–0:06.'); assert.equal(g.textContent, S.gombok); assert.deepEqual(v.letolt(), LETOLTES);
  g.click();
  assert.deepEqual(v.ido.at(-1).darabok.map((d) => [d.start, d.end]), [[0, 2.2], [3, 5]]); assert.equal(new Set(v.ido.at(-1).darabok.map((d) => d.id)).size, 2);
  assert.deepEqual(v.ido.at(-1).serult, []); assert.equal(g.hidden, true); assert.deepEqual(v.lattat, [0, true], 'a fókusz nem vész el');
  await v.lep(); assert.deepEqual(v.renderek[1].megt.map((x) => [x.start, x.end]), [[0, 2.2], [3, 5]]); await kesz(v, 1); assert.equal(v.allapot(), 'Kész');
  v.$('szVissza').click(); assert.equal(v.ido.at(-1).serult.length, 2); assert.equal(g.hidden, false); assert.equal(v.$('szVissza').disabled, true, 'egyetlen lépés volt');
  await v.valaszt(fajl('b.mp4')); assert.deepEqual(v.ido.at(-1).serult, [], 'új videónál tiszta lap');
});

t('⚠️ a hang sérülése az elemzésből derül ki (zajszűrésnél a kódoló nem olvassa); az idő az idősávé, háromnál több rész rövidítve; ha minden sérült, nincs gomb', async () => {
  const v = await indit({ csendAlap: 'ki' }), be = async (i, serult) => { await v.valaszt(fajl(i + '.mp4')); v.hang[i].ok({ ...beszed(), serult }); await nyugszik(); await v.lep(); await kesz(v, v.renderek.length - 1); };
  await be(0, [{ start: 1, end: 1.4 }]); assert.equal(v.allapot(), 'Sérült rész: 0:01–0:02.');
  v.ugras(3); v.$('szVag').click(); v.cb.mozgat(1, 0); await nyugszik(); await v.lep(); await kesz(v, v.renderek.length - 1);
  assert.equal(v.allapot(), 'Sérült rész: 0:04–0:05.', 'átrendezés után ott, ahol a csíkon van');
  await be(1, [0.5, 1.5, 2.5, 3.5, 4.5].map((start) => ({ start, end: start + 0.5 }))); assert.equal(v.allapot(), 'Sérült részek: 0:00–0:01, 0:01–0:02, 0:02–0:03 és még 2.');
  await be(2, [{ start: 0, end: 6 }]); assert.equal(v.allapot(), 'Sérült rész: 0:00–0:06.'); assert.equal(v.$('szSerultVag').hidden, true);
});

t('✂️ félbeszakadt fájl: kiírja, meddig van meg, és szerkeszthető; ép fájlnál nem szól', async () => {
  const v = await betoltve(); assert.ok(!/hiányos/.test(v.allapot()));
  await v.valaszt(fajl('csonka.mp4', { hianyos: true, hossz: 42.6 })); assert.equal(v.allapot(), 'Ez a fájl hiányos: 0:42-ig van meg belőle.');
  v.hang[1].ok({ ...beszed(), hosszS: 42.6 }); await nyugszik(); await v.lep(); await kesz(v, v.renderek.length - 1); assert.equal(v.allapot(), 'Ez a fájl hiányos: 0:42-ig van meg belőle.'); assert.deepEqual(v.letolt(), LETOLTES);
  await v.valaszt(fajl('ep.mp4')); assert.ok(!/hiányos/.test(v.allapot()));
});

t('⚠️ az idősávon (valódi idosav.js) a sérült rész a darabján ül, felolvasható, koppintást nem fog el, és a közeli jelek nem fedik egymást', async () => {
  const v = await indit({ csendAlap: 'ki', idosav: true }); await v.valaszt(fajl('a.mp4')); v.hang[0].ok({ ...beszed(), serult: [{ start: 3, end: 3.3 }, { start: 3.4, end: 3.5 }] }); await nyugszik();
  const l = v.body.querySelectorAll('.ids-serult'); assert.equal(l.length, 2); assert.equal(l[0].getAttribute('role'), 'img'); assert.equal(l[0].getAttribute('aria-label'), 'Sérült rész: 0:03–0:04.');
  assert.ok(l[0].szulo.className.includes('ids-darab')); assert.ok(Math.abs(parseFloat(l[0].style.left) / parseFloat(l[0].style.width) - 10) < 0.01); assert.equal(l.map((x) => x.querySelectorAll('i').length).join(), '1,0');
  assert.ok(/\.ids-serult \{[^}]*pointer-events: none/.test(IDO)); v.$('szSerultVag').click(); assert.equal(v.body.querySelectorAll('.ids-serult').length, 0);
});

t('🔊 a böngészőnek ismeretlen hang (AC-3, AMR): az előnézet a saját dekódolónk hangját adja, a ◫ alatt is; a kész fájl nem ebből készül; új fájlnál eltűnik', async () => {
  const v = await indit(), elo = { csatornak: [new Float32Array(288000).fill(0.4), new Float32Array(288000).fill(0.4)], sampleRate: 48000 };
  await v.valaszt(fajl('ac3.mp4')); v.hang[0].ok(Object.assign(beszed(), { elo })); await nyugszik();
  assert.notEqual(v.allapot(), SZ.szerk.hangJelzes.nemOlvas, 'a hang megvan: nincs mire figyelmeztetni');
  const sajat = (h, mi) => { assert.deepEqual(h.map(x => [x.mi, x.hz, x.elso]), [['puffer', 48000, Math.fround(0.4)]], mi); return h[0].db; };
  jatszik(v); v.ctxk[0].currentTime += 0.05; await v.lep(100);   // a hangóra elindult
  assert.deepEqual(sajat(szol(v), 'lejátszás'), [0, 0, 0, 0, 0], 'beállított Zaj és Hangszín nélkül is szól');
  assert.equal(v.ctxk[0].forrasok.at(-1).buffer.numberOfChannels, 2, 'sztereó marad');
  v.opc('eq', 'mely'); assert.ok(sajat(szol(v), 'hangszínnel').some(Boolean));
  v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 }); assert.deepEqual(sajat(szol(v), '◫'), [0, 0, 0, 0, 0], 'a ◫ alatt az eredeti: hangszín nélkül, de nem némán');
  v.$('szElotte').esemeny('pointerup'); assert.ok(sajat(szol(v), '◫ után').some(Boolean));
  v.$('szZajEredeti').click(); const r = szol(v); assert.deepEqual(r.map(x => [x.hz, x.hossz, x.elso]), [[48000, 5, Math.fround(0.4)]], 'az „Eredeti hang” is ebből, teljes minőségben');
  await v.lep(); assert.equal(v.renderek.at(-1).tiszta, null, 'a kész fájl a kódolóban, az eredeti sztereó hangból készül');
  await v.valaszt(fajl('sima.mp4')); v.hang[1].ok(beszed()); await nyugszik(); jatszik(v); assert.deepEqual(szol(v).map(x => x.mi), ['video']);
});

t('🔊 saját dekódolós hangnál a kép megvárja a hangkimenet ébredését (12-27: az első ~1 mp néma volt); a szünet közben is szünet; sima videó nem vár', async () => {
  const v = await indit(), elo = { csatornak: [new Float32Array(288000).fill(0.4)], sampleRate: 48000 };
  await v.valaszt(fajl('dts.mkv')); v.hang[0].ok(Object.assign(beszed(), { elo })); await nyugszik(); v.video.esemeny('loadedmetadata');
  v.$('szPlay').click(); await v.lep(100); assert.equal(v.video.paused, true, 'a hangóra még áll');
  const c = v.ctxk[0]; c.state = 'running'; await v.lep(100); assert.equal(v.video.paused, true, 'a running még nem hang');
  c.currentTime += 0.05; await v.lep(100); assert.equal(v.video.paused, false); v.$('szPlay').click(); assert.equal(v.video.paused, true);
  v.$('szPlay').click(); await nyugszik(); assert.equal(v.video.paused, false, 'másodszorra már nincs mire várni');
  await v.valaszt(fajl('sima.mp4')); v.hang[1].ok(beszed()); await nyugszik(); v.video.esemeny('loadedmetadata'); v.$('szPlay').click(); assert.equal(v.video.paused, false);
});

t('🖼️ tekerés után a később megjelenő új kocka is kirajzolódik (a seeked néha előbb jön); húzásnál egyszer, lejátszás közben nem', async () => {
  const el = [], P = Elem.prototype;
  P.requestVideoFrameCallback = f => el.push(f); P.cancelVideoFrameCallback = i => { if (i) el[i - 1] = null; };
  try {
    const v = await betoltve(), vid = v.video; let kep = 0;
    v.$('szVaszon').getContext = () => ({ fillRect() {}, drawImage() { kep++; } }); vid.videoWidth = 640; vid.videoHeight = 360; vid.readyState = 4; vid.esemeny('loadedmetadata');
    vid.esemeny('seeking'); vid.esemeny('seeking'); vid.esemeny('seeked'); kep = 0;
    assert.equal(el.filter(Boolean).length, 1); el.at(-1)(); assert.equal(kep, 1, 'az új kocka kint van');
    vid.esemeny('seeking'); vid.paused = false; kep = 0; el.at(-1)(); assert.equal(kep, 0);
  } finally { delete P.requestVideoFrameCallback; delete P.cancelVideoFrameCallback; }
});

t('🔁 egyszeri készítési hiba: magától újraindul, a látogató nem lát hibát; új videónál újra jár az ingyen próba', async () => {
  const v = await betoltve(); await v.lep();
  const bukik = () => figyelmeztetesek(['[szerkeszto] renderelés: kódoló'], async () => { v.renderek.at(-1).bukik(new Error('kódoló')); await nyugszik(); });
  await bukik(); assert.equal(v.allapotP(), SZ.vago.fazis.render + ' 0%'); assert.equal(v.letolt().tilt, true);
  await v.lep(); assert.equal(v.renderek.length, 2); await kesz(v, 1); assert.equal(v.allapot(), 'Kész'); assert.deepEqual(v.letolt(), LETOLTES);
  await v.valaszt(fajl('b.mp4')); v.hang[1].ok(beszed()); await nyugszik(); await v.lep(); await bukik(); await v.lep(); assert.equal(v.renderek.length, 4);
});

// 12-27: „…a videó nem készült el. … Letöltheted így is.” — a kettő együtt ellentmondás volt
t('🔇 hang nélküli videó, és a készítés nem sikerül: csak a hiba látszik, nem ígéri, hogy így is letölthető', async () => {
  const v = await indit();
  await v.valaszt(fajl('nema.mp4')); v.hang[0].ok({ pcm: new Float32Array(0), sampleRate: 16000, hosszS: 6 }); await nyugszik(); await v.lep();
  await ketBukas(v, 'NINCS_HATTER');
  assert.equal(v.allapot(), SZ.videoHatter.hibaKesz);
  v.$('szLetolt').click(); await v.lep(); await kesz(v, 2); assert.equal(v.allapot(), SZ.szerk.hangJelzes.nincs, 'ha elkészült, a jelzés visszajön'); assert.deepEqual(v.letolt(), LETOLTES);
});

t('🖱️ behúzás: az első videó megy; más típus → nemVideo, a nyitott videó megmarad; szerkesztés után rákérdez', async () => {
  const v = await indit(), app = v.$('szApp'), kep = new File(['x'], 'k.png', { type: 'image/png' });
  const huz = async (n, files) => { const e = app.esemeny(n, { dataTransfer: { types: ['Files'], files }, relatedTarget: null }); await nyugszik(); return e; };
  assert.equal((await huz('dragover', [])).defaultPrevented, true);
  assert.ok(v.$('szHuzd').hasAttribute('data-huzas') && app.hasAttribute('data-huzas'), 'nyitott videónál a #szApp-on látszik');
  assert.ok(/#szApp\[data-allapot="kesz"\]\[data-huzas\]/.test(LAP), 'van hozzá CSS');
  await huz('drop', [kep]);
  assert.equal(v.allapot(), SZ.vago.hibak.nemVideo);
  assert.equal(v.$('szHuzd').hasAttribute('data-huzas') || app.hasAttribute('data-huzas'), false);
  await huz('drop', [kep, fajl('huzott.mp4')]);
  assert.equal(v.$('szNev').textContent, 'huzott.mp4');
  v.hang[0].ok(beszed()); await nyugszik();
  await huz('drop', [kep]);
  assert.equal(app.dataset.allapot, 'kesz');
  assert.equal(v.allapot(), SZ.vago.hibak.nemVideo);
  v.opc('csend', 'ki');
  assert.notEqual(v.allapot(), SZ.vago.hibak.nemVideo, 'a következő lépésnél eltűnik');
  await huz('drop', [fajl('masik.mp4')]);
  assert.equal(v.$('szUjFajlKerdes').hidden, false);
  assert.equal(v.$('szNev').textContent, 'huzott.mp4');
  v.ker('[data-valasz="igen"]').click(); await nyugszik();
  assert.equal(v.$('szNev').textContent, 'masik.mp4');
});

t('◫ nyomva tartva az eredeti fut (vágás-átugrás nélkül), elengedéskor minden visszaáll; ugrás kivágott részre', async () => {
  const v = await betoltve(), e = v.$('szElotte'), vid = v.video;
  vid.esemeny('loadedmetadata'); vid.currentTime = 1;
  e.esemeny('pointerdown', { button: 0, pointerId: 1 });
  assert.equal(vid.paused, false, 'az eredeti fut');
  assert.equal(e.getAttribute('aria-pressed'), 'true');
  vid.currentTime = 2; vid.esemeny('seeked');
  assert.equal(vid.currentTime, 2, 'a kivágott rész is látszik');
  assert.equal(v.$('szIdo').textContent, '0:02 / 0:06');
  e.esemeny('pointercancel');
  assert.equal(vid.paused, true);
  assert.equal(vid.currentTime, 1, 'oda áll vissza, ahol volt');
  assert.equal(e.getAttribute('aria-pressed'), 'false');
  assert.equal(v.$('szIdo').textContent, '0:01 / 0:04');
  e.esemeny('keydown', { key: ' ' });
  assert.equal(vid.paused, false);
  e.esemeny('keyup', { key: ' ' });
  assert.equal(vid.paused, true);
  v.ugras(2);
  assert.ok(vid.currentTime > 2.3 && vid.currentTime < 2.5, 'kivágott részre → a következő megtartott eleje: ' + vid.currentTime);
  v.nyil(2);
  assert.ok(vid.currentTime > 1 && vid.currentTime < 1.7, 'visszafelé → az előző megtartott vége: ' + vid.currentTime);
});

// ===== 12-23, 2. kör: a lejátszási lista nem időrendi, és ismétlődhet =====
/** A lap úgy, mintha már vágtak volna: a darabok a kezdő beállításban (a gombjaik a 3. lépésben jönnek), és kézzel léptetett képkockák. */
async function darabolva(darabok, opc = {}) {
  const kezdo = 'darabok: null';
  assert.equal(VEZ.split(kezdo).length, 2);
  const v = await betoltve(Object.assign({}, opc, { atir: s => s.replace(kezdo, 'darabok: ' + JSON.stringify(darabok)).replace('const st = {', 'const st = globalThis.__v.st = {') }));
  let kovetkezo = null;
  globalThis.requestAnimationFrame = f => { kovetkezo = f; return 1; };
  globalThis.cancelAnimationFrame = () => { kovetkezo = null; };
  v.video.esemeny('loadedmetadata');
  v.kocka = t => { if (t !== undefined) v.video.currentTime = t; const f = kovetkezo; kovetkezo = null; if (f) f(); };
  return v;
}
const drb = (id, start, end, visszavont = []) => ({ id, start, end, visszavont });
const kb = (a, b, uzenet) => assert.ok(Math.abs(a - b) < 0.05, (uzenet || '') + ' ' + a + ' ≠ ' + b);

t('🔀 átrendezett és duplázott lista: az előnézet a lista INDEXÉT követi (visszafelé is ugrik), az óra végig nő, a végén az elejére áll', async () => {
  // beszéd: 0–1,5 · 2,5–4 (benne 3–3,45 rövid szünet) · 5–6; sorrend: 3–6, 0–2, majd megint 0–2
  const v = await darabolva([drb('b', 3, 6), drb('a', 0, 2), drb('c', 0, 2)]), vid = v.video, ora = () => v.$('szIdo').textContent;
  await v.lep();
  const l = v.renderek[0].megt;
  assert.deepEqual(l.map(x => x.k), [0, 0, 1, 2]);
  [[3, 4.12], [4.88, 6], [0, 1.62], [0, 1.62]].forEach(([a, b], i) => { kb(l[i].start, a); kb(l[i].end, b); });
  kb(vid.currentTime, 3, 'az első darab elején áll');
  assert.equal(ora(), '0:00 / 0:05');
  v.$('szPlay').click();
  v.kocka(4); assert.equal(vid.currentTime, 4); assert.equal(ora(), '0:01 / 0:05');
  v.kocka(4.2); assert.equal(vid.currentTime, l[1].start, 'csendugrás a darabon belül');
  v.kocka(5.5); assert.equal(ora(), '0:01 / 0:05');
  v.kocka(6); assert.equal(vid.currentTime, 0, 'visszafelé ugrik a következő darabra'); assert.equal(vid.paused, false);
  assert.equal(ora(), '0:02 / 0:05');
  v.kocka(1); assert.equal(ora(), '0:03 / 0:05', 'az első példány');
  v.kocka(1.7); assert.equal(vid.currentTime, 0, 'a darab záró csendjéből a másolat elejére');
  v.kocka(1); assert.equal(ora(), '0:04 / 0:05', 'ugyanaz a forrásidő, a MÁSODIK példány');
  v.kocka(1.7);
  assert.equal(vid.paused, true, 'a lista végén megáll');
  assert.equal(vid.currentTime, 3, 'és az elejére áll');
  assert.equal(ora(), '0:00 / 0:05');
});

t('🔀 ha a nem utolsó darab a videó végéig ér, a böngésző „ended”-je után a következő darab jön; a lista végén megáll', async () => {
  const v = await darabolva([drb('b', 5, 6), drb('a', 0, 1)]), vid = v.video;
  const vege = () => { Object.assign(vid, { currentTime: 6, paused: true, ended: true }); vid.esemeny('pause'); vid.esemeny('ended'); };
  Object.defineProperty(vid, 'currentTime', { get() { return this.ct || 0; }, set(x) { this.ct = x; this.ended = false; } });
  vid.currentTime = 5;
  v.$('szPlay').click();
  vege();
  assert.equal(vid.currentTime, 0); assert.equal(vid.paused, false, 'tovább megy');
  assert.equal(v.$('szPlay').getAttribute('aria-label'), SZ.szerk.pause);
  v.kocka(0.5); assert.equal(v.$('szIdo').textContent, '0:01 / 0:02');
  vid.esemeny('ended');   // későn érkező esemény: közben már máshol tart
  assert.equal(vid.paused, false); assert.equal(vid.currentTime, 0.5);
  vege();
  assert.equal(vid.paused, true, 'az utolsó darab után vége');
  assert.equal(vid.currentTime, 5, 'és a lista elejére áll'); assert.equal(v.$('szIdo').textContent, '0:00 / 0:02');
  // vágatlanul is: a képkocka-lépés és az „ended” versenye ne döntse el, hogy a végén vagy az elején áll
  const u = await darabolva(null); u.$('szPlay').click();
  Object.assign(u.video, { currentTime: 6, paused: true, ended: true }); u.video.esemeny('pause'); u.video.esemeny('ended');
  assert.equal(u.video.currentTime, 0); assert.equal(u.$('szPlay').getAttribute('aria-label'), SZ.szerk.play);
});

t('🖼️ ugrás közben (amíg a kocka nem kész) az utolsó kép marad a vásznon, nincs fekete villanás; a „seeked” rajzol', async () => {
  const v = await darabolva([drb('b', 3, 4), drb('a', 0, 1)]), vid = v.video, rajz = [];
  // a vászon saját rajzoló-környezete: a következő loadedmetadata-nál kerül be
  v.$('szVaszon').getContext = () => ({ fillRect() { rajz.push('fekete'); }, drawImage() { rajz.push('kep'); } });
  vid.esemeny('loadedmetadata');
  v.$('szPlay').click(); v.kocka(3.5);
  assert.ok(rajz.includes('kep')); rajz.length = 0;
  vid.seeking = true; v.kocka(4);
  assert.equal(vid.currentTime, 4, 'folyamatban lévő ugrásnál nem lép még egyet');
  vid.seeking = false; v.kocka();
  assert.equal(vid.currentTime, 0);
  rajz.length = 0; vid.seeking = true; v.kocka(); v.kocka();
  assert.deepEqual(rajz, []);
  vid.esemeny('seeked');   // húzás közben már a következő ugrás is folyhat: a kész kocka akkor is látszik
  assert.deepEqual(rajz, ['fekete', 'kep']);
  vid.seeking = false; vid.readyState = 1; rajz.length = 0; v.kocka(0.2);
  assert.deepEqual(rajz, [], 'adatra vár: marad a kép');
  assert.equal(v.$('szIdo').textContent, '0:01 / 0:02', 'az óra közben is jár');
});

t('🔀 ugrás az idősávról darabokkal: a tengely a darabok sorrendje; záró csendben a következő darab, a lista végén az utolsó szakasz vége', async () => {
  const v = await darabolva([drb('a', 0, 2), drb('n', 1.7, 2.3), drb('c', 0, 2)]), vid = v.video;   // a középső darab végig csend
  v.ugras(1); assert.equal(vid.currentTime, 1);
  v.nyil(1.9);   // az első darab záró csendje: a néma darabot is átlépi
  assert.equal(vid.currentTime, 0); assert.equal(v.$('szIdo').textContent, '0:00 / 0:03');
  vid.esemeny('seeked'); assert.equal(v.$('szIdo').textContent, '0:01 / 0:03', 'a másolat eleje');
  v.ugras(2.2);   // visszafelé, a néma darabra → az előző szakasz vége
  kb(vid.currentTime, 1.57); vid.esemeny('seeked'); assert.equal(v.$('szIdo').textContent, '0:01 / 0:03');
  v.ugras(3.6); kb(vid.currentTime, 1); vid.esemeny('seeked');
  assert.equal(v.$('szIdo').textContent, '0:02 / 0:03');
  v.ugras(99); kb(vid.currentTime, 1.57, 'a végén túl');
});

t('🎯 csendre koppintva a fej a KOPPINTOTT darabban marad (a „Vágás itt” arra vonatkozik); az irány-szabály csak a nyilaké', async () => {
  const v = await darabolva([drb('a', 0, 1.7), drb('b', 1.7, 6)]), vid = v.video;   // a b csenddel kezdődik
  const kezd = v.st.lista.find(x => x.k === 1).start; assert.ok(kezd > 2);
  const hol = () => [v.fej[0], Math.round(vid.currentTime * 100) / 100];
  v.ugras(4); vid.esemeny('seeked'); v.ugras(2); vid.esemeny('seeked');
  assert.deepEqual(hol(), [1, Math.round(kezd * 100) / 100], 'visszafelé koppintva is a b első lejátszható kockája');
  v.ugras(4); vid.esemeny('seeked'); v.nyil(2); vid.esemeny('seeked');
  assert.equal(v.fej[0], 0, 'a ← átjut a vágáson'); assert.ok(vid.currentTime < 1.7);
  const z = await darabolva([drb('a', 0, 2), drb('b', 2.6, 6)]);   // az a csenddel végződik
  z.ugras(1.9); z.video.esemeny('seeked');
  const veg = z.st.lista.filter(x => x.k === 0).at(-1).end; assert.equal(z.fej[0], 0); kb(z.video.currentTime, veg - 0.05);
  z.ugras(1); z.video.esemeny('seeked'); z.nyil(1.9); z.video.esemeny('seeked'); assert.equal(z.fej[0], 1, 'a → továbbmegy');
});

t('🔀 beállítás-váltásnál a fej a SAJÁT darabjában marad (a másolatban), és a csend-erősség minden darab visszavontját üríti', async () => {
  const v = await darabolva([drb('a', 0, 3, [0]), drb('c', 0, 3)]), vid = v.video, ora = () => v.$('szIdo').textContent;
  await v.lep();
  assert.deepEqual(v.renderek.at(-1).megt.map(x => x.k), [0, 1, 1], 'az első darabban a csend visszatéve');
  v.ugras(4); vid.esemeny('seeked');
  kb(vid.currentTime, 1); assert.equal(ora(), '0:04 / 0:05');
  v.opc('eq', 'mely'); assert.equal(vid.currentTime, 1); assert.equal(ora(), '0:04 / 0:05');
  v.cb.vagasValt(0, 0); await nyugszik(); await v.lep();
  assert.deepEqual(v.renderek.at(-1).megt.map(x => x.k), [0, 0, 1, 1], 'a csík-koppintás a darabon át');
  v.$('szVissza').click();
  v.opc('csend', 'eros'); await nyugszik(); await v.lep();
  assert.deepEqual(v.renderek.at(-1).megt.map(x => x.k), [0, 0, 1, 1]);
  v.opc('csend', 'ki'); await nyugszik(); await v.lep();
  assert.deepEqual(v.renderek.at(-1).megt, [{ start: 0, end: 3, k: 0 }, { start: 0, end: 3, k: 1 }]);
  v.$('szVissza').click(); v.$('szVissza').click(); await nyugszik(); await v.lep();
  assert.deepEqual(v.renderek.at(-1).megt.map(x => x.k), [0, 1, 1], '↶ a visszatett csendet is visszahozza');
});

t('🔀 ha a darabok a fej alatt változnak: áthelyezve vele megy, összevonva a helyén marad, törölve a helyére kerülő darab jön', async () => {
  const v = await darabolva([drb('a', 0, 1), drb('b', 1, 3), drb('c', 3, 6)]), vid = v.video, ora = () => v.$('szIdo').textContent;
  let be = false;
  const csere = darabok => { v.st.beall = Object.assign({}, v.st.beall, { darabok }); be = !be; v.opc('eq', be ? 'mely' : 'ki'); };
  v.ugras(3.5); assert.equal(vid.currentTime, 3.5);
  csere([drb('c', 3, 6), drb('a', 0, 1), drb('b', 1, 3)]);
  assert.equal(vid.currentTime, 3.5); assert.equal(ora(), '0:00 / 0:04', 'az első helyre került darabbal ment');
  csere([drb('a', 0, 6)]);
  assert.equal(vid.currentTime, 3.5, 'összevonva marad'); assert.equal(ora(), '0:02 / 0:04');
  csere([drb('a', 0, 1), drb('b', 5, 6)]);
  assert.equal(vid.currentTime, 5, 'a saját darabjában nincs több, a következő jön');
  csere([drb('a', 0, 1)]);
  assert.equal(vid.currentTime, 0);
});

t('🕶️ háttérben lévő lapon a videó túlfuthat a vágásokon: visszatérve onnan megy tovább, ahol tart (mint eddig)', async () => {
  const v = await darabolva(null), vid = v.video;
  v.$('szPlay').click(); v.kocka(1); v.kocka(5.3);
  assert.equal(vid.currentTime, 5.3); assert.equal(v.$('szIdo').textContent, '0:03 / 0:04');
  assert.equal(vid.paused, false);
});

t('🤫 csupa csend: a lejátszási lista nem üres (a teljes videó, ill. a teljes darabok maradnak)', async () => {
  for (const [darabok, vart] of [[null, [{ start: 0, end: 6, k: 0 }]], [[drb('b', 4, 5), drb('a', 1.5, 2.5)], [{ start: 4, end: 5, k: 0 }, { start: 1.5, end: 2.5, k: 1 }]]]) {
    const v = await indit({ atir: s => s.replace('darabok: null', 'darabok: ' + JSON.stringify(darabok)) });
    await v.valaszt(fajl('nema.mp4'));
    v.hang[0].ok({ pcm: new Float32Array(6 * 16000), sampleRate: 16000, hosszS: 6 }); await nyugszik(); await v.lep();
    assert.deepEqual(v.renderek[0].megt, vart);
  }
});

t('🤫 csak néma rész marad: nem vág, és a felület sem mond kivágást (12-27: „1 rész kivágva”, a csík csíkozott, a fájlban mégis benne volt)', async () => {
  const v = await darabolva([drb('a', 1.9, 2.2)]); v.opc('csend', 'kozepes'); await v.lep();
  assert.equal(v.panel('csend').querySelector('[data-info="csend"]').textContent, SZ.szerk.csakCsend);
  assert.deepEqual(v.renderek.at(-1).megt, [{ start: 1.9, end: 2.2, k: 0 }]); assert.equal(v.ido.at(-1).cs.length, 0);
});

t('🔀 felirat duplázott, átrendezett darabokkal: a sor mindkét példányban a helyén, külön koppintható; a javítás mindkettőben él', async () => {
  const v = await darabolva([drb('b', 3, 6), drb('a', 0, 2), drb('c', 0, 2)]);
  v.opc('felirat', 'beegetve'); await nyugszik();
  await szoBe(v, 0, [{ w: 'Helo', start: 0.2, end: 0.6 }, { w: 'vilag', start: 0.6, end: 1.2 }, { w: 'Szia', start: 5.1, end: 5.6 }]);
  await v.lep();
  const r = () => v.renderek.at(-1), idok = () => r().sorok.map(s => s.start);
  assert.deepEqual(kepen(r()), ['Szia', 'Helo vilag', 'Helo vilag'], 'darabhatáron új sor, a lejátszás sorrendjében');
  [1.34, 2.44, 4.06].forEach((x, i) => kb(idok()[i], x));
  assert.equal(sorGombok(v).length, 3, 'a két példány két külön sor');
  atir(v, 2, 'Hello szep vilag'); await nyugszik(); await v.lep();
  assert.deepEqual(kepen(r()), ['Szia', 'Hello szep vilag', 'Hello szep vilag']);
  for (const s of r().sorok) s.szavak.forEach((x, i) => assert.ok(x.end > x.start && (!i || x.start >= s.szavak[i - 1].end - 1e-9), x.w + ' ' + x.start + '–' + x.end));
  kb(idok()[1], 2.44, 'a javított sor a helyén marad'); kb(idok()[2], 4.06);
  const forras = v.ido.at(-1).szavak.filter(x => x.w !== 'Szia');
  assert.ok(forras.every(x => x.start >= 0.2 - 1e-6 && x.end <= 1.2 + 1e-6), 'a javítás forrásideje a saját darabjában');
});

t('✂️ sorrendtartó kettévágás a mondat közepén: a mondat egy sor marad, és a lejátszás ugrás nélkül folytatódik', async () => {
  const v = await darabolva([drb('a', 0, 0.8), drb('b', 0.8, 6)]), vid = v.video;
  v.opc('felirat', 'beegetve'); await nyugszik();
  await szoBe(v, 0, [{ w: 'Egy', start: 0.2, end: 0.6 }, { w: 'mondat', start: 0.9, end: 1.3 }]);
  await v.lep();
  assert.deepEqual(kepen(v.renderek.at(-1)), ['Egy mondat']);
  v.$('szPlay').click(); v.kocka(0.81);
  assert.equal(vid.currentTime, 0.81, 'folytonos határon nincs tekerés');
  atir(v, 0, 'Egy hosszabb szep mondat'); await nyugszik(); await v.lep();
  assert.deepEqual(kepen(v.renderek.at(-1)), ['Egy hosszabb szep mondat']);
});

// ===== 12-24, 2. kör, Task 3: a darabos csík (vágás, duplázás, törlés, sorrend) =====
const CSIK = SZ.szerk.csik;
/** Betöltött, elemzett videó, kézzel léptethető előnézettel; `v.fejre(t)`: a lejátszófej a tengely t. mp-ére. */
async function vaghato(opc = {}) {
  const v = await darabolva(null, opc);
  v.fejre = t => { v.ugras(t); v.video.esemeny('seeked'); };
  v.darabok = () => v.st.beall.darabok && v.st.beall.darabok.map(d => [d.start, d.end].map(x => Math.round(x * 1000) / 1000));
  v.tilt = () => ['szVag', 'szDuplaz', 'szTorol', 'szBalra', 'szJobbra'].map(id => (v.$(id).disabled ? 0 : 1)).join('');
  v.info = () => v.ker('[data-info="csend"]').textContent;
  return v;
}

t('✂️ Vágás itt: a fej helyén kettévág, a fej a helyén marad; a darab szélén tiltva; ↶ egy lépés; a kész videó ugyanaz', async () => {
  const v = await vaghato(); await v.lep();
  assert.equal(v.tilt(), '00000', 'a videó elején nincs mit elvágni, nincs kijelölés');
  v.fejre(0.1); assert.equal(v.$('szVag').disabled, true, 'túl közel a szélhez');
  v.fejre(1); assert.equal(v.$('szVag').disabled, false);
  v.$('szVag').click();
  assert.deepEqual(v.darabok(), [[0, 1], [1, 6]]);
  assert.equal(v.video.currentTime, 1); assert.deepEqual(v.fej, [1, 1], 'a fej az új darab elején, ugyanott');
  assert.equal(v.$('szVag').disabled, true, 'a vágás helyén nincs mit még egyszer elvágni');
  assert.equal(v.$('szIdo').textContent, '0:01 / 0:04');
  v.fejre(3.7); v.$('szVag').click();
  assert.deepEqual(v.darabok(), [[0, 1], [1, 3.7], [3.7, 6]]);
  assert.equal(new Set(v.st.beall.darabok.map(d => d.id)).size, 3);
  v.$('szVissza').click(); assert.deepEqual(v.darabok(), [[0, 1], [1, 6]]);
  assert.equal(v.video.currentTime, 3.7, 'visszavonva a fej marad, ahol volt'); assert.equal(v.fej[0], 1);
  v.$('szElore').click(); assert.equal(v.video.currentTime, 3.7); assert.equal(v.fej[0], 2, 'újra elvágva is');
  v.$('szVissza').click(); v.$('szVissza').click();
  assert.equal(v.darabok(), null); assert.equal(v.$('szVissza').disabled, true);
});

t('⧉ 🗑 kijelölt darab: duplázás (a másolat a csendjeit viszi, utána független), törlés; az utolsó darab nem törölhető', async () => {
  const v = await vaghato();
  v.cb.kijelol(0);
  assert.equal(v.ido.at(-1).kijelolt, 0); assert.equal(v.tilt(), '01000', 'egy darab: duplázható, de nem törölhető');
  assert.equal(v.$('szVissza').disabled, true, 'a kijelölés nem lépés');
  v.cb.torol(0); assert.equal(v.darabok(), null, 'billentyűről sem törölhető az utolsó');
  v.cb.vagasValt(0, 0);
  v.$('szDuplaz').click();
  assert.deepEqual(v.darabok(), [[0, 6], [0, 6]]);
  assert.deepEqual(v.st.beall.darabok.map(d => d.visszavont), [[0], [0]]);
  assert.equal(v.ido.at(-1).kijelolt, 1, 'a másolat a kijelölt: onnan húzható');
  v.cb.vagasValt(1, 0);
  assert.deepEqual(v.st.beall.darabok.map(d => d.visszavont), [[0], []], 'a két példány csendjei függetlenek');
  await nyugszik(); await v.lep();
  assert.deepEqual(v.renderek.at(-1).megt.map(x => x.k), [0, 0, 1, 1, 1]);
  assert.equal(v.info(), '3 rész kivágva · 0:12 → 0:09');
  v.$('szTorol').click();
  assert.deepEqual(v.darabok(), [[0, 6]]); assert.equal(v.ido.at(-1).kijelolt, null);
  assert.deepEqual(v.lattat, [0, true], 'billentyűzettel a megmaradt szomszédon folytatható');
  assert.equal(v.tilt(), '00000');
});

t('↔️ húzás elengedése és a ◀ ▶: egy-egy lépés a beallitas-on át; a mozgatás közben (pointermove) semmi nem íródik; a kijelölés vele megy', async () => {
  const v = await vaghato({ idosav: true, mobil: true });
  const kattint = t => { const e = v.ker('.ids-ter'); e.esemeny('click', { detail: 1, clientX: t / 6 * 440 }); v.video.esemeny('seeked'); };
  kattint(1); v.$('szVag').click(); kattint(3.7); v.$('szVag').click();
  assert.deepEqual(v.darabok(), [[0, 1], [1, 3.7], [3.7, 6]]);
  const resz = () => v.body.querySelectorAll('.ids-darab'), ter = v.ker('.ids-ter'), mult = () => v.st.tort.mult.length;
  const huz = (n, x) => ter.esemeny(n, { pointerId: 1, clientX: x, button: 0, buttons: 1 });
  const m0 = mult();
  resz()[2].esemeny('pointerdown', { pointerId: 1, clientX: 400, button: 0, buttons: 1 });
  huz('pointermove', 300); huz('pointermove', 100); huz('pointermove', 10);
  assert.equal(mult(), m0, 'húzás közben nincs lépés'); assert.deepEqual(v.darabok()[0], [0, 1]);
  huz('pointerup', 10);
  assert.equal(mult(), m0 + 1, 'az elengedés EGY lépés');
  assert.deepEqual(v.darabok(), [[3.7, 6], [0, 1], [1, 3.7]]);
  assert.equal(resz()[0].getAttribute('aria-selected'), 'true', 'az áthúzott darab a kijelölt');
  assert.equal(v.$('szBalra').disabled, true); assert.equal(v.$('szJobbra').disabled, false);
  v.$('szJobbra').click(); assert.deepEqual(v.darabok(), [[0, 1], [3.7, 6], [1, 3.7]]); assert.equal(mult(), m0 + 2);
  v.$('szJobbra').click(); assert.equal(v.$('szJobbra').disabled, true);
  v.$('szBalra').click(); assert.equal(mult(), m0 + 4);
  await nyugszik(); await v.lep();
  assert.deepEqual(v.renderek.at(-1).megt.map(x => x.k)[0], 0); kb(v.renderek.at(-1).megt[1].start, 3.7);
  for (let i = 0; i < 4; i++) v.$('szVissza').click();
  assert.deepEqual(v.darabok(), [[0, 1], [1, 3.7], [3.7, 6]], 'minden mozgatás külön visszavonható');
  const f = DAR.match(/function mozgat\([\s\S]*?\n  \}/)[0]; assert.ok(/lep\(/.test(f)); assert.ok(/beallitas\(\{ darabok/.test(DAR));
});

t('🗑 törölt darab után a fej a HELYÉRE lépő darabra kerül, nem az eredeti másolatára', async () => {
  const v = await vaghato();
  v.fejre(1.2); v.$('szVag').click();                       // [0–1,2] [1,2–6]
  v.cb.kijelol(0); v.$('szDuplaz').click();                  // [0–1,2] [másolat] [1,2–6]
  v.fejre(1.7); assert.deepEqual([v.fej[0], Math.round(v.fej[1] * 10)], [1, 5], 'a fej a másolatban, 0,5-nél');
  v.$('szTorol').click();
  assert.equal(v.fej[0], 1); kb(v.video.currentTime, 1.2, 'a következő darab eleje');
  // az utolsó darab törlése: a megmaradt utolsóra
  v.cb.kijelol(1); v.$('szTorol').click();
  assert.equal(v.fej[0], 0); assert.equal(v.video.currentTime, 0);
});

t('⏪ külső visszatekerés (rendszer médiavezérlő) kivágott részre vagy más darabba: lejátszva nem szól kivágott rész', async () => {
  const v = await vaghato(), vid = v.video;
  v.fejre(3); v.$('szPlay').click(); v.kocka(3);
  v.kocka(2); assert.ok(vid.currentTime > 2.3 && vid.currentTime < 2.5, 'a csendből a következő szakasz elejére: ' + vid.currentTime);
  v.kocka(1); assert.equal(vid.currentTime, 1, 'megtartott részre: ott megy tovább'); v.kocka(1.2); assert.equal(v.$('szIdo').textContent, '0:01 / 0:04');
  const u = await darabolva([drb('b', 3.5, 6), drb('a', 0, 1)]);
  u.$('szPlay').click(); u.kocka(3.8);
  u.kocka(2); assert.equal(u.video.currentTime, 3.5, 'a darabon kívülre: a darabja elejére');
  assert.equal(u.video.paused, false);
});

t('🤫 vagasValt(k, i): nem létező csendre / darabra nincs üres ↶-lépés; a „n rész kivágva” darabonként számol', async () => {
  const v = await vaghato();
  assert.equal(v.info(), '2 rész kivágva · 0:06 → 0:04');
  for (const [k, i] of [[0, 9], [3, 0], [-1, 0], [0, -1]]) v.cb.vagasValt(k, i);
  assert.equal(v.$('szVissza').disabled, true);
  v.fejre(3); v.$('szVag').click();
  assert.equal(v.info(), '2 rész kivágva · 0:06 → 0:04', 'a vágás a csendek számát nem változtatja');
  v.cb.vagasValt(1, 0);   // az első csend nem a második darabé
  assert.equal(v.st.tort.mult.length, 1);
  v.cb.vagasValt(1, 1); assert.equal(v.info(), '1 rész kivágva · 0:06 → 0:05');
  v.cb.kijelol(0); v.$('szDuplaz').click(); assert.equal(v.info(), '2 rész kivágva · 0:09 → 0:07');
  v.opc('csend', 'ki'); assert.equal(v.info(), '');
});

t('💡 a Csendek panel csak több résznél és meglévő csendnél írja ki, hogy előbb a részt kell kijelölni', async () => {
  const v = await vaghato(), h = () => v.$('szCsendTipp').hidden;
  assert.equal(h(), true, 'egy résznél a csík azonnal vált');
  v.fejre(3); v.$('szVag').click(); assert.equal(h(), false);
  v.opc('csend', 'ki'); assert.equal(h(), true);
});

t('⏱️ „Kész hossz” a csík mellett: a kivágott csendekkel együtt is; csendvágás nélkül csak a kész hossz; fájl nélkül üres', async () => {
  const u = await indit(); assert.equal(u.$('szKeszHossz').textContent, '');
  const v = await vaghato(), k = () => v.$('szKeszHossz').textContent;
  assert.equal(k(), 'Kész hossz: 0:04 (a kivágott csendekkel együtt 0:06)');
  v.cb.kijelol(0); v.$('szDuplaz').click(); assert.equal(k(), 'Kész hossz: 0:09 (a kivágott csendekkel együtt 0:12)');
  v.opc('csend', 'ki'); assert.equal(k(), 'Kész hossz: 0:12');
});

t('🔒 amíg a hang elemzése fut, a csík nem szerkeszthető; hibánál és hang nélküli videónál igen; a pontosított hossz a ↶ ↷ régi állapotaiban is', async () => {
  const v = await indit({ atir: s => s.replace('const st = {', 'const st = globalThis.__v.st = {') });
  await v.valaszt(fajl('e.mp4')); v.video.esemeny('loadedmetadata');
  v.ugras(3); v.cb.kijelol(0);
  const T = () => ['szVag', 'szDuplaz'].map(id => v.$(id).disabled);
  assert.deepEqual(T(), [true, true]); assert.equal(v.ido.at(-1).huzhato, false);
  v.cb.mozgat(0, 1); v.cb.torol(0); v.$('szVag').esemeny('click'); assert.equal(v.st.beall.darabok, null);
  await figyelmeztetesek(['[szerkeszto] hang: x'], async () => { v.hang[0].bukik(new Error('x')); await nyugszik(); });
  assert.deepEqual(T(), [false, false], 'elemzési hibánál vágható');
  v.$('szVag').click(); v.ugras(4); v.$('szVag').click(); v.cb.mozgat(2, 0);
  assert.deepEqual(v.st.beall.darabok.map(d => [d.start, d.end]), [[4, 6], [0, 3], [3, 4]]);
  assert.equal(v.hang.length, 1, 'a vágás nem indítja újra az elemzést (közben tiltva lenne)');
  v.$('szVissza').click(); assert.equal(v.hang.length, 1);
  v.$('szLetolt').click(); assert.equal(v.hang.length, 2, 'a Letöltés az újrapróba');
  assert.equal(v.$('szDuplaz').disabled, true); assert.equal(v.ido.at(-1).huzhato, false, 'az újrapróba alatt megint tiltva');
  v.hang[1].ok(Object.assign(beszed(), { hosszS: 6.2 })); await nyugszik();
  const veg = () => Math.max(...v.st.beall.darabok.map(d => d.end));
  assert.equal(veg(), 6.2); v.$('szElore').click(); assert.equal(veg(), 6.2, '↷'); assert.equal(v.st.beall.darabok[0].end, 6.2);
  v.$('szVissza').click(); v.$('szVissza').click(); assert.equal(veg(), 6.2, '↶'); assert.equal(v.st.beall.darabok.length, 2);
  // hang nélküli videó
  const n = await indit({ atir: s => s.replace('const st = {', 'const st = globalThis.__v.st = {') });
  await n.valaszt(fajl('nema.mp4')); n.hang[0].ok({ pcm: new Float32Array(0), sampleRate: 16000, hosszS: 6 }); await nyugszik();
  n.video.esemeny('loadedmetadata'); n.ugras(2); n.$('szVag').click(); n.cb.mozgat(1, 0); await nyugszik(); await n.lep();
  assert.deepEqual(n.renderek.at(-1).megt, [{ start: 2, end: 6, k: 0 }, { start: 0, end: 2, k: 1 }]);
});

t('🔁 elemzési hiba + vágás után a Csendek erőssége (és minden más opció) újraindítja az elemzést; a vágás és a ↶ nem', async () => {
  for (const opc of [w => w.opc('csend', 'eros'), w => w.opc('csend', 'kozepes'), w => w.opc('felirat', 'beegetve')]) {
    const v = await indit({ atir: s => s.replace('const st = {', 'const st = globalThis.__v.st = {') });
    await v.valaszt(fajl('e.mp4')); v.video.esemeny('loadedmetadata');
    await figyelmeztetesek(['[szerkeszto] hang: x'], async () => { v.hang[0].bukik(new Error('x')); await nyugszik(); });
    v.ugras(3); v.$('szVag').click(); v.$('szVissza').click(); v.$('szElore').click();
    assert.equal(v.hang.length, 1); assert.equal(v.st.beall.darabok.length, 2);
    opc(v); assert.equal(v.hang.length, 2, 'az elemzés újraindul');
  }
});

t('📂 új fájlnál a kijelölés és a darabok eltűnnek; a súgósor a helyzethez igazodik', async () => {
  const v = await vaghato(), tipp = () => (v.$('szCsikTipp').hidden ? '' : v.$('szCsikTipp').textContent);
  assert.equal(tipp(), CSIK.tippVag);
  v.fejre(1); v.$('szVag').click(); v.cb.kijelol(1); assert.equal(tipp(), CSIK.tippEger);
  v.telefonValt(true); assert.equal(tipp(), CSIK.tippUjj, 'telefonon: tartsd nyomva');
  v.cb.mozgat(1, 0); assert.equal(tipp(), '', 'aki már rendezett, annak telefonon nem foglalja a helyet');
  await v.valaszt(fajl('b.mp4'));
  assert.equal(v.ido.at(-1).kijelolt, null); assert.equal(v.st.beall.darabok, null); assert.equal(v.tilt(), '00000');
});

t('◫ az eredeti közben a fej azon a darabon jár, amelyikben a mutatott kocka van', async () => {
  const v = await darabolva([drb('b', 3, 6), drb('a', 0, 2)]);
  v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 });
  v.kocka(1); assert.deepEqual(v.fej, [1, 1]);
  v.kocka(5); assert.deepEqual(v.fej, [0, 5]);
  v.$('szElotte').esemeny('pointerup'); assert.deepEqual(v.fej, [0, 3]);
});
t('◫ lejátszás közben, több részen átfutva: elengedve onnan megy tovább, ahol a kép jár (12-27: 5,0-ról 2,1-re ugrott vissza)', async () => {
  for (const [d, mp] of [[[drb('a', 0, 2), drb('b', 2, 3), drb('c', 3, 6)], 5], [[drb('b', 3, 6), drb('a', 0, 2), drb('c', 2, 3)], 2.5]]) {
    const v = await darabolva(d); v.$('szPlay').click(); v.kocka(d[0].start + 0.5);
    v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 }); v.kocka(mp);
    v.$('szElotte').esemeny('pointerup'); v.kepkocka(); assert.equal(v.video.currentTime, mp); assert.equal(v.video.paused, false);
  }
});

// ===== 12-19, az átnézés utáni javító kör =====
t('⏯️ ha a böngésző maga állítja meg (vagy folytatja) a videót, a Lejátszás gomb követi', async () => {
  const v = await betoltve(), nev = () => v.$('szPlay').getAttribute('aria-label'), vid = v.video;
  vid.esemeny('loadedmetadata');
  v.$('szPlay').click();
  assert.equal(nev(), SZ.szerk.pause);
  vid.paused = true; vid.esemeny('pause');            // pl. bejövő hívás, kihúzott fülhallgató
  assert.equal(nev(), SZ.szerk.play, 'nem ragad be');
  vid.paused = false; vid.esemeny('play');            // a fülhallgató gombja folytatja
  assert.equal(nev(), SZ.szerk.pause);
  vid.esemeny('pause');                               // egy korábbi megállítás későn érkező eseménye, miközben már megy
  assert.equal(nev(), SZ.szerk.pause, 'a késői esemény nem állítja meg');
  assert.equal(vid.paused, false);
});

t('📂 elutasított fájl nem zárja be a nyitott videót; a vizsgálat alatt azonnal van állapotszöveg', async () => {
  const H = SZ.vago.hibak, v = await betoltve(), regi = v.video;
  await v.lep(); await kesz(v, 0, 'regi');
  v.cb.vagasValt(0, 0); await v.lep(); await kesz(v, 1, 'szerkesztett');
  const jelez = {}, kapu = new Promise(r => { jelez.kesz = r; });
  await v.valaszt(fajl('rossz.mp4', { rossz: true, vizsgalat: kapu }));
  assert.equal(v.allapot(), SZ.vago.fazis.hang, 'a vizsgálat alatt sem néma');
  assert.equal(v.$('szNev').textContent, 'elso.mp4', 'a régi munka a vizsgálat végéig nyitva');
  jelez.kesz(); await nyugszik();
  assert.equal(v.allapot(), H.nemVideo);
  assert.equal(v.$('szApp').dataset.allapot, 'kesz');
  assert.equal(v.$('szNev').textContent, 'elso.mp4');
  assert.equal(v.video, regi); assert.equal(v.url, 1);
  assert.deepEqual([...v.ido.at(-1).darabok[0].visszavont], [0], 'a szerkesztés megmaradt');
  assert.equal(v.$('szVissza').disabled, false);
  assert.deepEqual(v.letolt(), LETOLTES);
  v.$('szLetolt').click();
  assert.equal(await v.mentesek[0].blob.text(), 'szerkesztett');
  // behúzva, „Igen” után is előbb vizsgál
  v.$('szApp').esemeny('drop', { dataTransfer: { types: ['Files'], files: [fajl('hosszu.mp4', { hossz: 181 })] } });
  v.ker('[data-valasz="igen"]').click(); await nyugszik();
  assert.equal(v.$('szUjFajlKerdes').hidden, true);
  assert.equal(v.allapot(), H.hosszu);
  assert.equal(v.$('szNev').textContent, 'elso.mp4');
  // üres állapotban is azonnal; két gyors választásból a KÉSŐBBI győz, akkor is, ha az elsőt lassabb vizsgálni
  const u = await indit(), lassu = {}, k2 = new Promise(r => { lassu.kesz = r; });
  await u.valaszt(fajl('lassu.mp4', { vizsgalat: k2 }));
  assert.equal(u.allapot(), SZ.vago.fazis.hang);
  assert.ok(u.ker('.sz-allapotsor').hasAttribute('data-uzenet'));
  await u.valaszt(fajl('gyors.mp4'));
  lassu.kesz(); await nyugszik();
  assert.equal(u.$('szNev').textContent, 'gyors.mp4');
  assert.equal(u.hang.length, 1);
});

t('🔁 „Próbáld újra”: hiba után a Letöltés gomb és az opció újraválasztása is újraindítja (fájl-újraválasztás nélkül)', async () => {
  const H = SZ.vago.hibak, v = await betoltve(); await v.lep();
  await ketBukas(v, 'kódoló');
  assert.equal(v.allapot(), H.hiba);
  assert.deepEqual(v.letolt(), LETOLTES, 'hibánál a gomb az újrapróba');
  v.$('szLetolt').click();
  assert.equal(v.mentesek.length, 0);
  assert.deepEqual(v.letolt(), { felirat: 'Készül… 0%', tilt: true });
  assert.equal(v.allapotP(), SZ.vago.fazis.render + ' 0%', 'a hibaszöveg eltűnik');
  await v.lep();
  assert.equal(v.renderek.length, 3);
  await ketBukas(v, 'kódoló');
  v.opc('csend', 'kozepes');   // ugyanaz az opció
  await v.lep();
  assert.equal(v.renderek.length, 5);
  assert.equal(v.$('szVissza').disabled, true, 'az újrapróba nem történet-lépés');
  await kesz(v, 4);
  assert.equal(v.allapot(), 'Kész');
  v.opc('csend', 'kozepes'); await v.lep();
  assert.equal(v.renderek.length, 5, 'hiba nélkül az újraválasztás semmit nem indít');
  for (const ujra of [w => w.$('szLetolt').click(), w => w.opc('csend', 'kozepes'), w => w.opc('csend', 'eros')]) {
    const w = await indit();
    await w.valaszt(fajl('e.mp4'));
    await figyelmeztetesek(['[szerkeszto] hang: x'], async () => { w.hang[0].bukik(new Error('x')); await nyugszik(); });
    assert.deepEqual(w.letolt(), LETOLTES);
    ujra(w);
    assert.equal(w.hang.length, 2, 'az elemzés újraindul');
    assert.equal(w.allapot(), SZ.vago.fazis.hang);
    assert.equal(w.letolt().tilt, true);
    w.hang[1].ok(beszed()); await nyugszik(); await w.lep();
    assert.equal(w.renderek.length, 1);
  }
});

t('🪤 amíg a zajszűrés dolgozik, a szűretlen kész fájl nem tölthető le — akkor sem, ha a kampó nem jelez munkát', async () => {
  let cserelt = 0;
  const v = await indit({ atir: s => s.replace(/^function zajKell\(\) \{[\s\S]*?^\}/m, () => { cserelt++; return "function zajKell() { return st.beall.zaj === 'be' && !__v.szurve; }"; }) });
  assert.equal(cserelt, 1);
  await v.valaszt(fajl('a.mp4')); v.hang[0].ok(beszed()); await nyugszik(); await v.lep(); await kesz(v, 0, 'szuretlen');
  assert.deepEqual(v.letolt(), LETOLTES);
  v.opc('zaj', 'be');
  assert.equal(v.letolt().tilt, true, 'a szűretlen fájl nem letölthető');
  assert.equal(v.$('szMegoszt').hidden, true);
  assert.notEqual(v.allapot(), 'Kész');
  v.$('szLetolt').esemeny('click', { detail: 1 });   // a letiltást megkerülve sem
  assert.equal(v.mentesek.length, 0);
  v.opc('zaj', 'ki');
  assert.deepEqual(v.letolt(), LETOLTES);
});

t('⛓️ egy váratlan kivétel a renderelés végén nem állítja le a későbbi rendereléseket', async () => {
  const v = await betoltve(); await v.lep();
  v.canShare = () => { throw new Error('canShare'); };
  await figyelmeztetesek(['[szerkeszto] renderelés-lánc: canShare'], () => kesz(v, 0));
  v.canShare = () => true;
  v.opc('csend', 'eros'); await v.lep();
  assert.equal(v.renderek.length, 2);
  await kesz(v, 1);
  assert.deepEqual(v.letolt(), LETOLTES);
});

t('🕰️ az 1024 px-es váltásnál az óra és a fej ott marad, ahol a videó áll', async () => {
  const v = await betoltve(), vid = v.video;
  vid.esemeny('loadedmetadata'); vid.currentTime = 3; vid.esemeny('seeked');
  const ora = v.$('szIdo').textContent;
  assert.notEqual(ora.slice(0, 4), '0:00');
  v.telefonValt(true);
  assert.equal(v.ido.at(-1).mobil, true);
  assert.equal(v.$('szIdo').textContent, ora);
});

t('📱 telefon: az ikon nyitja/zárja a lapot, odagörget, lehúzás zár; FB-appban látszik a letöltés-sor; asztalon panelt vált', async () => {
  const v = await indit({ mobil: true, ua: 'Mozilla/5.0 [FBAN/FBIOS;FBAV/1]' });
  assert.equal(v.$('szInAppLetolt').hidden, false);
  await v.valaszt(fajl('a.mp4'));
  assert.equal(v.$('szApp').gorgetve, true);
  const ikon = id => v.$('szIkonsor').querySelector(`[data-eszk="${id}"]`), p = v.$('szPanel'), nyitva = id => ikon(id).getAttribute('aria-expanded');
  assert.equal(p.dataset.lap, 'zart');
  ikon('eq').click();
  assert.deepEqual([p.dataset.lap, nyitva('eq')], ['nyitott', 'true']);
  ikon('csend').click();
  assert.deepEqual([p.dataset.lap, nyitva('eq'), nyitva('csend')], ['nyitott', 'false', 'true']);
  ikon('csend').click();
  assert.deepEqual([p.dataset.lap, nyitva('csend')], ['zart', 'false']);
  ikon('csend').click();
  p.esemeny('touchstart', { touches: [{ clientX: 50, clientY: 400 }] });
  p.esemeny('touchmove', { touches: [{ clientX: 52, clientY: 480 }], cancelable: true });
  p.esemeny('touchend');
  assert.equal(p.dataset.lap, 'zart', 'lehúzás zár');
  const asztal = await indit();
  assert.equal(asztal.$('szInAppLetolt').hidden, true);
  asztal.$('szEszkozok').querySelector('[data-eszk="zaj"]').click();
  assert.deepEqual(asztal.body.querySelectorAll('section').filter(s => s.dataset.panel && !s.hidden).map(s => s.dataset.panel), ['zaj']);
});

// ===== 💬 Task 7: felirat (2026-12-20) =====
/** Két mondat az 1,5–2,5 s-os csend két oldalán (a beszed() hangjához). */
const SZAVAK = [['Helo', 0.1, 0.5], ['világ.', 0.5, 1], ['Ez', 2.7, 2.9], ['jó.', 3.5, 3.9]].map(([w, start, end]) => ({ w, start, end }));
const szoBe = async (v, i, szavak = SZAVAK) => { v.workerek[i].onmessage({ data: { tipus: 'kesz', szavak } }); await nyugszik(); };
const halad = (v, i, fazis, szazalek) => v.workerek[i].onmessage({ data: { tipus: 'halad', fazis, szazalek } });
const sorGombok = v => v.$('szMondatok').querySelectorAll('button').filter(g => !g.hidden);
const mondatok = v => sorGombok(v).map(g => g.textContent);
const mezo = v => v.$('szMondatok').querySelector('textarea');
/** Egy mondat átírása a lapon: koppintás, gépelés, kilépés a mezőből. */
const atir = (v, i, szoveg) => { sorGombok(v)[i].click(); mezo(v).value = szoveg; mezo(v).esemeny('blur'); };
const kepen = r => r.sorok.map(s => s.szavak.map(x => x.w).join(' '));
const nyelvre = async (v, ny) => { v.$('szNyelv').value = ny; v.$('szNyelv').esemeny('change'); await nyugszik(); };
async function feliratos(mod = 'beegetve', opc) {   // a felirat nélküli videó már kész, a felismerés elindult
  const v = await betoltve(opc); await v.lep(); await kesz(v, 0, 'felirat nelkul');
  v.opc('felirat', mod); await nyugszik();
  return v;
}
const FEL_SZ = SZ.szerk.eszk.felirat;

t('💬 felirat: a méret a bekapcsolás ELŐTT látszik (telefon 40, asztal 200 MB), worker csak bekapcsoláskor indul', async () => {
  for (const [opc, modell, eszkoz] of [[{ gpu: true }, 'base', undefined], [{}, 'tiny', undefined], [{ gpu: true, ua: 'Mozilla/5.0 (Linux; Android 14) Mobile' }, 'tiny', 'wasm']]) {
    const v = await indit(opc); await nyugszik();
    assert.equal(v.$('szMeret').textContent, FEL_SZ.meret.replace('{mb}', modell === 'base' ? '200' : '40'));
    v.opc('felirat', 'beegetve');   // még fájl előtt, majd az elemzés alatt sem indul
    await v.valaszt(fajl('a.mp4'));
    assert.equal(v.workerek.length, 0);
    v.hang[0].ok(beszed()); await nyugszik();
    assert.equal(v.workerek.length, 1);
    const b = v.workerek[0].be;
    assert.deepEqual([b.tipus, b.nyelv, b.modell, b.eszkoz, b.pcm.length], ['indit', 'hu', modell, eszkoz, 96000]);
    assert.equal(v.workerek[0].o.type, 'module');
  }
});

t('💬 felirat: haladás az állapotsorban és a gombon, addig nincs letöltés és renderelés; kész → mondatok, idősáv, kép', async () => {
  const v = await feliratos();
  assert.deepEqual(v.letolt(), { felirat: 'Várj, készül… 0%', tilt: true });
  halad(v, 0, 'letoltes', 35);
  assert.equal(v.allapotP(), SZ.vago.fazis.modell + ' 35%');
  halad(v, 0, 'atiras', 60);
  assert.equal(v.allapotP(), SZ.vago.fazis.felirat + ' 60%');
  assert.equal(v.letolt().felirat, 'Várj, készül… 60%');
  await v.lep();
  assert.equal(v.renderek.length, 1, 'amíg ír, nem renderel');
  assert.equal(v.$('szMondatok').querySelector('.sz-ures').hidden, false);
  assert.equal(v.$('szSrt').hidden, true);
  await szoBe(v, 0);
  assert.equal(v.workerek[0].el, false, 'a worker leállt');
  assert.deepEqual(mondatok(v), ['0:00Helo világ.', '0:01Ez jó.'], 'idő a VÁGOTT videóban + szöveg');
  assert.equal(v.$('szMondatok').querySelector('.sz-ures').hidden, true);
  assert.deepEqual(v.ido.at(-1).szavak.map(x => [x.w, x.start]), [['Helo', 0.1], ['világ.', 0.5], ['Ez', 2.7], ['jó.', 3.5]], 'az idősávon az eredeti idő');
  await v.lep();
  assert.deepEqual(kepen(v.renderek[1]), ['Helo világ.', 'Ez jó.']);
  await kesz(v, 1);
  assert.deepEqual(v.letolt(), LETOLTES);
  assert.equal(v.$('szSrt').hidden, false, 'beleégetve is letölthető a .srt');
  assert.equal(v.$('szMeret').hidden, true, 'a modell már lejött: a méret-sor helye a mondatoké');
  v.opc('felirat', 'ki');
  assert.equal(v.ido.at(-1).szavak.length, 0); assert.deepEqual(mondatok(v), []); assert.equal(v.$('szSrt').hidden, true);
  v.opc('felirat', 'beegetve'); await nyugszik();
  assert.equal(v.workerek.length, 1, 'visszakapcsolva nem ír újra');
  assert.equal(mondatok(v).length, 2);
});

t('💬 „Csak .srt”: a felismerés alatt is letölthető az MP4, a kódoló üres sorokat kap, a .srt letölthető', async () => {
  const v = await feliratos('srt');
  halad(v, 0, 'letoltes', 10);
  assert.deepEqual(v.letolt(), LETOLTES, 'a friss MP4 nem várja a feliratot');
  assert.equal(v.allapotP(), SZ.vago.fazis.modell + ' 10%');
  assert.deepEqual([v.$('szSrt').hidden, v.$('szSrt').disabled], [false, true]);
  await szoBe(v, 0); await v.lep();
  assert.equal(v.renderek.length, 1, 'a .srt miatt nem kódol újra');
  assert.equal(v.$('szSrt').disabled, false);
  atir(v, 0, 'Helló világ.');
  v.$('szSrt').click();
  assert.equal(v.mentesek[0].nev, 'elso-cut.srt', 'a felirat neve egyezik a videóéval: a lejátszó csak így találja meg');
  const srt = await v.mentesek[0].blob.text();
  assert.ok(srt.startsWith('1\n00:00:00,') && srt.includes('Helló világ.') && srt.includes('Ez jó.'), 'a javított szöveg: ' + srt);
  v.opc('csend', 'ki'); await v.lep();   // az MP4 tényleg felirat nélküli marad, ha újra is kódol
  assert.deepEqual(v.renderek[1].sorok, []);
  v.opc('felirat', 'beegetve'); await v.lep();
  assert.deepEqual(kepen(v.renderek.at(-1)), ['Helló világ.', 'Ez jó.']);
});

t('♻️ a fájlt nem érintő felirat-beállítás nem indít új kódolást (Ki, szavak nélkül, Csak .srt); beleégetve igen', async () => {
  const allit = v => { v.ker('[data-stilus="nagy"]').click(); v.ker('[data-hely="fent"]').click(); };
  const v = await betoltve(); await v.lep();
  allit(v); await nyelvre(v, 'en'); await v.lep();
  assert.equal(v.renderek.length, 1); assert.equal(v.renderek[0].jel.aborted, false, 'a futó kódolás sem áll le');
  assert.deepEqual(['nagy', 'klasszikus'].map(k => v.ker('[data-stilus="' + k + '"]').getAttribute('aria-pressed')), ['true', 'false']);
  assert.equal(v.ker('[data-hely="fent"]').getAttribute('aria-pressed'), 'true');
  await kesz(v, 0);
  v.opc('felirat', 'srt'); await nyugszik(); await szoBe(v, 0);
  v.ker('[data-stilus="doboz"]').click(); v.ker('[data-hely="kozep"]').click(); atir(v, 0, 'Más.'); await v.lep();
  assert.equal(v.renderek.length, 1); assert.deepEqual(v.letolt(), LETOLTES);
  v.opc('felirat', 'beegetve'); await v.lep();
  assert.deepEqual([v.renderek[1].stilus, v.renderek[1].extra.hely], ['doboz', 'kozep']);
  await kesz(v, 1); allit(v); await v.lep();
  assert.deepEqual([v.renderek.at(-1).stilus, v.renderek.at(-1).extra.hely], ['nagy', 'fent']);
  for (let i = 0; i < 3; i++) v.$('szVissza').click();
  assert.equal(v.ker('[data-stilus="doboz"]').getAttribute('aria-pressed'), 'true', 'a ↶ a gombokat is visszaállítja');
});

t('✏️ mondat javítása: egy mentés = egy lépés (↶ ↷); Esc és változatlan szöveg = semmi; üresen kimarad; több szó is mehet', async () => {
  const v = await feliratos(); await szoBe(v, 0); await v.lep(); await kesz(v, 1);
  sorGombok(v)[0].click();
  assert.equal(mezo(v).value, 'Helo világ.');
  assert.ok(mezo(v).getAttribute('aria-label'));
  mezo(v).value = 'eldobva'; mezo(v).esemeny('keydown', { key: 'Escape' });
  assert.equal(mezo(v), null); assert.equal(mondatok(v)[0], '0:00Helo világ.');
  atir(v, 0, '  Helo   világ. '); await v.lep();
  assert.equal(v.renderek.length, 2, 'változatlan szöveg nem lépés');
  v.$('szVissza').click();
  assert.equal(v.ker('button[data-eszk="felirat"]').querySelector('.sz-allapot').textContent, 'Ki', 'a ↶ a bekapcsolást vonja vissza, nem egy üres lépést');
  v.$('szElore').click();
  sorGombok(v)[0].click(); mezo(v).value = 'Helló szép új világ.';
  mezo(v).esemeny('keydown', { key: 'Enter' });
  assert.equal(mezo(v), null);
  assert.equal(mondatok(v)[0], '0:00Helló szép új világ.');
  const szavak = v.ido.at(-1).szavak;
  assert.deepEqual(szavak.map(x => x.w), ['Helló', 'szép', 'új', 'világ.', 'Ez', 'jó.']);
  assert.ok(szavak[0].start === 0.1 && Math.abs(szavak[3].end - 1) < 1e-9, 'a mondat a saját idejében marad');
  atir(v, 1, '');
  assert.deepEqual(mondatok(v), ['0:00Helló szép új világ.']);
  v.$('szVissza').click();
  assert.deepEqual(mondatok(v), ['0:00Helló szép új világ.', '0:01Ez jó.']);
  v.$('szVissza').click();
  assert.equal(mondatok(v)[0], '0:00Helo világ.');
  v.$('szElore').click(); await v.lep();
  assert.deepEqual(kepen(v.renderek.at(-1)), ['Helló szép új világ.', 'Ez jó.']);
  atir(v, 0, 'Egy. Kettő. Három.');   // egy mondatból három sor lesz; a közepe külön is javítható, a másik kettő marad
  assert.deepEqual(mondatok(v).map(x => x.slice(4)), ['Egy.', 'Kettő.', 'Három.', 'Ez jó.']);
  atir(v, 1, 'Két.');
  assert.deepEqual(mondatok(v).map(x => x.slice(4)), ['Egy.', 'Két.', 'Három.', 'Ez jó.']);
});

t('✏️ nyitott mező: más munka vége nem dobja el a gépelést; a ↶ az újonnan elmentett szöveget vonja vissza; a sorok elemei maradnak', async () => {
  const v = await feliratos('beegetve', { atir: s => s + '\n__v.ujra = alkalmaz;' }); await szoBe(v, 0); await v.lep();
  const gombok = sorGombok(v);
  gombok[0].click(); const be = mezo(v); be.value = 'félkész';
  await kesz(v, 1); v.ujra();   // pl. a zajszűrés vége (Task 8)
  assert.equal(mezo(v), be); assert.equal(be.value, 'félkész');
  be.esemeny('blur');           // a másik sorra koppintás: előbb ment…
  assert.equal(sorGombok(v)[1], gombok[1], '…de a megkoppintott sor eleme ugyanaz marad, így a koppintás célba ér');
  v.$('szVissza').click();
  assert.equal(mondatok(v)[0], '0:00Helo világ.');
});

t('🖱️ az idősáv szavára koppintva a Felirat panel Szöveg füle és a szó mondata nyílik; kivágott szónál a legközelebbi', async () => {
  const v = await feliratos(); await szoBe(v, 0, SZAVAK.concat({ w: 'kivágott', start: 4.3, end: 4.6 }));
  v.ker('[data-ful="nyelv"]').click();
  assert.deepEqual(['szoveg', 'nyelv'].map(k => [v.$('szFul-' + k).hidden, v.ker('[data-ful="' + k + '"]').getAttribute('aria-selected')]), [[true, 'false'], [false, 'true']]);
  v.cb.szoKattint(3);
  assert.equal(v.panel('felirat').hidden, false); assert.equal(v.$('szFul-szoveg').hidden, false);
  assert.equal(mezo(v).value, 'Ez jó.');
  mezo(v).esemeny('keydown', { key: 'Escape' });
  v.cb.szoKattint(4);
  assert.equal(mezo(v).value, 'Ez jó.');
});

t('🌐 nyelvváltás: a futó felismerés leáll, új indul; a javítás nem kerül a másik nyelv szavaira; ↶ a régi szavakat hozza, javítva', async () => {
  const v = await feliratos();
  await nyelvre(v, 'en');
  assert.equal(v.workerek[0].el, false); assert.equal(v.workerek[1].be.nyelv, 'en');
  v.workerek[0].onmessage({ data: { tipus: 'kesz', szavak: SZAVAK } }); await nyugszik();
  assert.deepEqual(mondatok(v), [], 'a leállított felismerés eredménye eldobva');
  await szoBe(v, 1, [{ w: 'Helo.', start: 0.1, end: 0.6 }]);
  atir(v, 0, 'Hello.');
  await nyelvre(v, 'es');
  assert.equal(v.workerek.length, 3); assert.deepEqual(mondatok(v), []);
  await szoBe(v, 2, [{ w: 'Hola.', start: 0.1, end: 0.6 }]);
  assert.deepEqual(mondatok(v), ['0:00Hola.'], 'az angol javítás nem kerül a spanyol szóra');
  v.$('szVissza').click(); await nyugszik();
  assert.equal(v.$('szNyelv').value, 'en'); assert.deepEqual(mondatok(v), ['0:00Hello.']);
  for (let i = 0; i < 2; i++) v.$('szVissza').click();
  await nyugszik();
  assert.equal(v.$('szNyelv').value, 'hu');
  assert.equal(v.workerek.length, 4, 'ennek nincs meg a felismerése → újraindul'); assert.equal(v.workerek[3].be.nyelv, 'hu');
  assert.deepEqual(mondatok(v), []);
  assert.equal(v.letolt().tilt, true);
});

t('🛑 felismerés közben ↶ vagy „Ki” → a worker leáll, a kész felirat nélküli videó azonnal letölthető', async () => {
  for (const allj of [v => v.$('szVissza').click(), v => v.opc('felirat', 'ki')]) {
    const v = await feliratos(); halad(v, 0, 'atiras', 40);
    allj(v);
    assert.equal(v.workerek[0].el, false);
    assert.deepEqual(v.letolt(), LETOLTES); assert.equal(v.allapot(), 'Kész'); assert.equal(v.zarak, 0);
    await szoBe(v, 0); await v.lep(5 * 60000);
    assert.deepEqual(mondatok(v), []); assert.equal(v.renderek.length, 1);
  }
  // még a modell kiválasztása közben (a worker el sem indult)
  const w = await betoltve({ gpu: true }); await w.lep();
  w.opc('felirat', 'beegetve'); w.opc('felirat', 'ki'); await nyugszik();
  assert.equal(w.workerek.length, 0);
});

t('📂 új fájl felismerés közben és után: a régi szavak, javítások nem jutnak át', async () => {
  const v = await feliratos();
  await v.valaszt(fajl('uj.mp4'));
  assert.equal(v.workerek[0].el, false);
  await szoBe(v, 0);
  assert.deepEqual(mondatok(v), []);
  v.hang[1].ok(beszed()); await nyugszik();
  assert.equal(v.workerek.length, 1, 'az új fájlnál a felirat megint Ki');
  v.opc('felirat', 'beegetve'); await nyugszik(); await szoBe(v, 1); atir(v, 0, 'Javítva.');
  await v.valaszt(fajl('harmadik.mp4')); v.hang[2].ok(beszed()); await nyugszik();
  assert.deepEqual(mondatok(v), []);
  v.opc('felirat', 'beegetve'); await nyugszik();
  assert.equal(v.workerek.length, 3, 'az új videót újra kell írni');
  await szoBe(v, 2);
  assert.equal(mondatok(v)[0], '0:00Helo világ.');
});

t('🔁 felismerési hiba (üzenet, worker-hiba, 4 perc csend, 15 perc): a Letöltés gomb és ugyanaz az opció újraindít, „Ki” → azonnal letölthető', async () => {
  const bukik = [['x', w => w.onmessage({ data: { tipus: 'hiba', uzenet: 'x' } })], ['y', w => w.onerror({ message: 'y' })], ['IDOTULLEPES', (w, v) => v.lep(4 * 60000)]];
  for (const [nev, fn] of bukik) {
    const v = await feliratos();
    const elront = i => figyelmeztetesek(['[szerkeszto] felirat: ' + nev], async () => { await fn(v.workerek[i], v); await nyugszik(); });
    await elront(0);
    assert.equal(v.workerek[0].el, false);
    assert.equal(v.allapot(), FEL_SZ.hiba);
    assert.deepEqual(v.letolt(), LETOLTES, 'a gomb az újrapróba');
    assert.equal(v.$('szMegoszt').hidden, true);
    v.$('szLetolt').click(); await nyugszik();
    assert.equal(v.mentesek.length, 0, 'felirat nélküli videót nem ad beleégetett helyett');
    assert.equal(v.workerek.length, 2); assert.equal(v.allapot(), SZ.vago.fazis.modell);
    await elront(1);
    v.opc('felirat', 'beegetve'); await nyugszik();
    assert.equal(v.workerek.length, 3);
    await elront(2);
    v.opc('felirat', 'ki');
    assert.equal(v.allapot(), 'Kész');
    v.$('szLetolt').click();
    assert.equal(await v.mentesek[0].blob.text(), 'felirat nelkul');
    assert.equal(v.workerek.length, 3); assert.equal(v.renderek.length, 1);
  }
  // a 15 perces felső korlát akkor is fog, ha közben jön haladás; „Csak .srt” módban a hiba nem veszi el az MP4-et
  const v = await feliratos('srt'); halad(v, 0, 'atiras', 1);
  assert.equal(v.idok.filter(x => x.f && x.ms === 4 * 60000).length, 1, 'a haladás újraindítja a csend-korlátot');
  assert.equal(v.idok.filter(x => x.f && x.ms === 15 * 60000).length, 1);
  v.workerek[0].onerror({}); await figyelmeztetesek(['[szerkeszto] felirat: worker-hiba'], nyugszik);
  assert.equal(v.allapot(), FEL_SZ.hiba);
  v.$('szLetolt').click();
  assert.equal(v.mentesek[0].nev, 'elso-cut.mp4');
  v.opc('felirat', 'srt'); await nyugszik();
  assert.equal(v.workerek.length, 2);
});

t('🔇 beszéd nélküli videó → nincsBeszed, a videó letölthető, nem próbálja újra; hang nélkülinél worker sem indul', async () => {
  const v = await feliratos(); await szoBe(v, 0, [{ w: '[Music]', start: 0, end: 3 }]);
  assert.equal(v.allapot(), SZ.szerk.eszk.felirat.nincsBeszed);
  assert.deepEqual(v.letolt(), LETOLTES); assert.deepEqual(mondatok(v), []);
  v.opc('csend', 'eros'); await v.lep(); await kesz(v, 1);
  assert.equal(v.workerek.length, 1);
  v.opc('felirat', 'ki');
  assert.equal(v.allapot(), 'Kész');
  const n = await indit();
  await n.valaszt(fajl('nema.mp4')); n.hang[0].ok({ pcm: new Float32Array(0), sampleRate: 16000, hosszS: 6 }); await nyugszik();
  n.opc('felirat', 'beegetve'); await nyugszik(); await n.lep(); await kesz(n, 0);
  assert.equal(n.workerek.length, 0);
  assert.equal(n.allapot(), SZ.szerk.hangJelzes.nincs); assert.deepEqual(n.letolt(), LETOLTES);
});

// ===== 12-20, a Task 7 átnézése utáni javító kör =====
const osszes = v => mondatok(v).map(x => x.replace(/^\d+:\d\d/, '')).join(' ');
/** Gépelés a nyitott mezőbe úgy, hogy a mezőt semmi nem hagyja el (iOS Safari: a gomb nem veszi el a fókuszt → nincs blur). */
const gepel = (v, i, szoveg) => { sorGombok(v)[i].click(); mezo(v).value = szoveg; };

t('🐛 a beírt szavak a kivágott szünetet átfogó sorban sem vesznek el: egy és két javítás után, és a csendvágás átállításakor sem', async () => {
  const alapok = [
    [['Helo', 0.9, 1.3], ['vilag.', 1.3, 2.7]],                                     // egy szó vége átnyúlik a szüneten
    [['Helo', 0.2, 1.3], ['kedves', 2.6, 2.9], ['vilag.', 3.5, 3.9]],
    [['Egy', 1.4, 2.5], ['ketto', 2.5, 3.5], ['harom', 3.5, 5.1]]];
  const x = (m, b) => Array.from({ length: m }, (_, i) => b + i).join(' ');
  let eset = 0; const rossz = [];
  const nez = (v, vart, hol) => { eset++; if (osszes(v) !== vart) rossz.push(hol + ': „' + osszes(v) + '” ≠ „' + vart + '”'); };
  for (const [ai, alap] of alapok.entries()) {
    const uj = async () => { const v = await feliratos(); await szoBe(v, 0, alap.map(([w, start, end]) => ({ w, start, end }))); return v; };
    const v = await uj();
    const fokozatok = (vart, hol) => ['eros', 'enyhe', 'ki'].forEach(o => { v.opc('csend', o); nez(v, vart, hol + ' ' + o); v.$('szVissza').click(); });
    if (!ai) { atir(v, 0, 'Helo nagyon szep vilag.'); nez(v, 'Helo nagyon szep vilag.', 'az átnézés példája'); v.$('szVissza').click(); }
    for (let m = 1; m <= 8; m++) {
      const elso = osszes(v);
      atir(v, 0, x(m, 'a')); nez(v, x(m, 'a'), ai + '/' + m); fokozatok(x(m, 'a'), ai + '/' + m);
      for (let n = 1; n <= 8; n++) {
        const tobbi = mondatok(v).slice(1).map(s => s.replace(/^\d+:\d\d/, ''));
        const vart = [x(n, 'b'), ...tobbi].join(' ');
        atir(v, 0, x(n, 'b')); nez(v, vart, ai + '/' + m + '/' + n); fokozatok(vart, ai + '/' + m + '/' + n);
        v.$('szVissza').click();
      }
      v.$('szVissza').click();
      nez(v, elso, 'visszavonva');
    }
    // Erős fokozaton vagy vágás nélkül javítva, utána minden más fokozat (kevesebb és több vágás)
    for (const [jel, honnan, m] of [['c', 'eros', 6], ['d', 'eros', 12], ['e', 'ki', 6], ['f', 'ki', 12]]) {
      const v = await uj();
      v.opc('csend', honnan); atir(v, 0, x(m, jel));
      for (const o of ['kozepes', 'enyhe', 'eros', 'ki']) {
        v.opc('csend', o); eset++;
        const van = osszes(v).split(' ').filter(w => w[0] === jel).join(' ');
        if (van !== x(m, jel)) rossz.push(ai + ' ' + honnan + '→' + o + ': „' + van + '” ≠ „' + x(m, jel) + '”');
      }
    }
  }
  assert.deepEqual(rossz.slice(0, 4), [], rossz.length + ' / ' + eset + ' esetben veszett el szó');
});

t('🐛 a beírt szavak ideje a megtartott részekre oszlik (nem a kivágott szünetre); a változatlan szó megtartja az eredeti idejét', async () => {
  const v = await feliratos();
  await szoBe(v, 0, [{ w: 'Helo', start: 0.9, end: 1.3 }, { w: 'vilag.', start: 1.3, end: 2.7 }]);
  atir(v, 0, 'Helo a b c d e f g.');
  const { szavak, cs } = v.ido.at(-1);
  assert.deepEqual([szavak[0].w, szavak[0].start, szavak[0].end], ['Helo', 0.9, 1.3]);
  szavak.forEach((sz, i) => {
    assert.ok(!cs.some(c => sz.start >= c.start + 0.12 && sz.end <= c.end - 0.12), sz.w + ' a kivágott szünetben: ' + sz.start + '–' + sz.end);
    assert.ok(!i || sz.start >= szavak[i - 1].end - 1e-9, sz.w + ' sorrendben');
  });
});

t('🐛 blur NÉLKÜL sem vész el a beírt szöveg: minden más gomb előbb ment, és az EGY lépés; a késői blur nem ment újra', async () => {
  const ide = {
    'másik sor': v => sorGombok(v)[0].click(),
    'stílus': v => v.ker('[data-stilus="nagy"]').click(), 'hely': v => v.ker('[data-hely="fent"]').click(),
    'felirat-opció': v => v.opc('felirat', 'srt'), 'ugyanaz az opció': v => v.opc('felirat', 'beegetve'), 'másik eszköz opciója': v => v.opc('csend', 'eros'),
    'csík': v => v.cb.vagasValt(0, 0), 'fül': v => v.ker('[data-ful="nyelv"]').click(),
    'eszközváltás': v => v.$('szEszkozok').querySelector('[data-eszk="zaj"]').click(), 'új fájl': v => { v.$('szUjFajl').click(); v.ker('[data-valasz="nem"]').click(); },
    'idősáv szava': v => v.cb.szoKattint(2), 'ablak bezárása': v => v.ablak.beforeunload({ preventDefault() {} })
  };
  const rossz = [];
  for (const [nev, fn] of Object.entries(ide)) {
    const v = await feliratos(); await szoBe(v, 0); await v.lep(); await kesz(v, 1);
    gepel(v, 0, 'Beírt mondat.'); const be = mezo(v);
    fn(v);
    const van = v.ido.at(-1).szavak.map(x => x.w).join(' ');   // még a blur ELŐTT
    be.esemeny('blur');
    if (van !== 'Beírt mondat. Ez jó.') { rossz.push(nev + ': „' + van + '”'); continue; }
    if (mezo(v)) mezo(v).esemeny('keydown', { key: 'Escape' });
    const onallo = ['stílus', 'hely', 'felirat-opció', 'másik eszköz opciója', 'csík'].includes(nev);   // ezek maguk is lépések
    for (let i = 0; i < (onallo ? 2 : 1); i++) v.$('szVissza').click();
    if (mondatok(v)[0] !== '0:00Helo világ.') rossz.push(nev + ': nem egy lépés, ↶ után „' + mondatok(v)[0] + '”');
    if (v.ker('button[data-eszk="felirat"]').querySelector('.sz-allapot').textContent !== 'Beleégetve') rossz.push(nev + ': a ↶ túl sokat vont vissza');
  }
  assert.deepEqual(rossz, []);
});

t('🐛 blur NÉLKÜL: a Letöltés, a Megosztás és a .srt sem a régi szöveget adja; a ↶ a most beírtat vonja vissza, a ↷ visszahozza', async () => {
  const uj = async () => { const v = await feliratos(); await szoBe(v, 0); await v.lep(); await kesz(v, 1, 'regi'); gepel(v, 0, 'Beírt mondat.'); return v; };
  const v = await uj();
  v.$('szLetolt').click();
  assert.equal(v.mentesek.length, 0, 'a régi szövegű MP4 nem megy ki');
  assert.equal(v.letolt().tilt, true);
  await v.lep(); assert.deepEqual(kepen(v.renderek.at(-1)), ['Beírt mondat.', 'Ez jó.']);
  await kesz(v, 2, 'uj'); v.$('szLetolt').click();
  assert.equal(await v.mentesek[0].blob.text(), 'uj');
  const m = await uj(); let megosztva = 0; navigator.share = async () => { megosztva++; };
  m.$('szMegoszt').click();
  assert.equal(megosztva, 0); assert.equal(mondatok(m)[0], '0:00Beírt mondat.');
  const s = await uj(); s.$('szSrt').click();
  assert.ok((await s.mentesek[0].blob.text()).includes('Beírt mondat.'));
  const h = await uj(); h.$('szVissza').click();
  assert.equal(mondatok(h)[0], '0:00Helo világ.'); assert.equal(mezo(h), null);
  h.$('szElore').click();
  assert.equal(mondatok(h)[0], '0:00Beírt mondat.');
  h.$('szVissza').click(); gepel(h, 0, 'Még egyszer.'); h.$('szElore').click();   // van mit visszahozni, de a frissen beírt szöveg az erősebb
  assert.equal(mondatok(h)[0], '0:00Még egyszer.');
});

t('📱 blur NÉLKÜL: a lap becsukása (ikon, lehúzás) is ment', async () => {
  for (const csuk of [v => v.$('szIkonsor').querySelector('[data-eszk="felirat"]').click(), v => {
    const p = v.$('szPanel');
    p.esemeny('touchstart', { touches: [{ clientX: 50, clientY: 400 }] }); p.esemeny('touchmove', { touches: [{ clientX: 52, clientY: 480 }], cancelable: true }); p.esemeny('touchend');
  }]) {
    const v = await feliratos('beegetve', { mobil: true }); await szoBe(v, 0);
    v.$('szIkonsor').querySelector('[data-eszk="felirat"]').click();
    gepel(v, 0, 'Beírt mondat.'); csuk(v);
    assert.equal(v.$('szPanel').dataset.lap, 'zart');
    assert.equal(mondatok(v)[0], '0:00Beírt mondat.');
  }
});

t('🐛 ha a mentés összeolvasztja a megkoppintott sort az előzővel, a szavait tartalmazó új sor nyílik (blurrel és anélkül is)', async () => {
  const szavak = [['Helo', 0.1, 0.4], ['te.', 0.4, 0.7], ['Ez', 0.7, 0.9], ['jó.', 0.9, 1.2]].map(([w, start, end]) => ({ w, start, end }));
  const uj = async () => { const v = await feliratos(); await szoBe(v, 0, szavak); gepel(v, 0, 'Helo te'); return v; };   // a pont kitörölve
  const a = await uj(); sorGombok(a)[0].click();   // a második sor gombja (az elsőé rejtve): blur nélkül a kattintás ment
  assert.equal(mezo(a) && mezo(a).value, 'Helo te Ez jó.');
  const b = await uj(), g = sorGombok(b)[0];       // Chrome: lenyomás → blur → a sor eltűnik → kattintás már nem jön, csak a felengedés
  g.esemeny('mousedown', { button: 0 }); mezo(b).esemeny('blur');
  assert.deepEqual(mondatok(b), ['0:00Helo te Ez jó.']);
  b.ablak.mouseup({});
  assert.equal(mezo(b) && mezo(b).value, 'Helo te Ez jó.');
  mezo(b).esemeny('keydown', { key: 'Escape' }); b.ablak.mouseup({});
  assert.equal(mezo(b), null, 'egy későbbi felengedés nem nyit semmit');
});

t('🖱️ az idősáv szó-dobozai nem fogják meg az egeret: mentéskor újrarajzolódnak, és a lenyomott elem eltűnésével a kattintás elveszne', () => {
  const szabaly = IDO.match(/^\.ids-szo \{[^}]*\}/m)[0];
  assert.ok(/pointer-events: none/.test(szabaly), szabaly);
});

t('📝 a felirat-hiba szövege nem állít okot (időtúllépésnél sem a modell letöltése a hibás), három nyelven', () => {
  for (const ny of ['en', 'hu', 'es']) assert.equal(/model|download|betöltőd|letöltőd|carg/i.test(vagoSzoveg(ny).szerk.eszk.felirat.hiba), false, ny);
});

// ===== 🎵 zene (2026-12-24, 2. kör, Task 4): a user 12-21-én: saját zene a videó alá, „elindítja a zenét ott ahol akarja és azt a részt tudja berakni”;
// a két hangerő külön; 12-22-én: „az ismétlés lehetőségét fel kell ajánlani” =====
const ZT = SZ.szerk.eszk.zene;
const dal = (nev, hossz) => ({ nev, buffer: { duration: hossz, length: hossz * 1000, sampleRate: 1000, adat: [0.3] }, hullam: new Array(400).fill(0.5) });
const zf = (nev = 'dal.mp3') => new File(['z'], nev, { type: 'audio/mpeg' });
const Z = (v, nev) => v.panel('zene').querySelector(`[data-z="${nev}"]`);
const zbe = v => v.st.beall.zene;
const zvalaszt = async (v, f = zf()) => { Z(v, 'fajl').files = [f]; Z(v, 'fajl').esemeny('change'); await nyugszik(); };
const zkesz = async (v, d, i = v.dalok.length - 1) => { v.dalok[i].ok(d); await nyugszik(); };
const zcsuszka = (v, nev, ...x) => x.forEach(y => { Z(v, nev).value = String(y); Z(v, nev).esemeny('input'); });
const lathato = (e) => { for (let x = e; x; x = x.szulo) if (x.hidden) return false; return true; };
const ZST = { atir: s => s.replace('const st = {', 'const st = __v.st = {') };
/** Kész videó (4,2 mp-re vágva) + egy `hossz` mp-es, betöltött dal. */
async function zenes(hossz = 180, opc = {}) {
  const v = await betoltve(Object.assign({}, ZST, opc)); await v.lep(); await kesz(v, 0);
  v.video.esemeny('loadedmetadata');
  await zvalaszt(v); await zkesz(v, dal('dal.mp3', hossz));
  return v;
}

t('🎵 rövid, nem kerek hosszú dal: a végére tolva is marad 1 mp belőle, és az Ismétlés nem tűnik el (12-27: 3,07 mp-es dalnál némán kikapcsolt)', async () => {
  for (const hossz of [3.07, 3.04, 2.96]) {
    const v = await zenes(hossz); Z(v, 'ablak').esemeny('keydown', { key: 'End' });
    assert.ok(hossz - zbe(v).kezdS >= 1, hossz + ' mp-ből innen: ' + zbe(v).kezdS); assert.ok(hossz - zbe(v).kezdS < 1.1);
  }
});
t('🎵 dal videó előtt: nem írja ki, hogy „0:00–0:00”; és a felület nem állít valótlant (nincs „kivágtuk” kikapcsolt vágásnál)', async () => {
  const v = await indit(ZST); await v.lep(); await zvalaszt(v); await zkesz(v, dal('dal.mp3', 60));
  assert.equal(Z(v, 'resz').textContent, '');
  assert.doesNotMatch(SZ.szerk.eszk.felirat.nincsBeszed, /kivágtuk|csend/i); assert.doesNotMatch(SZ.szerk.eszk.zaj.hiba, /eszközön/i);
});

t('🎵 dal nélkül a panel csak a választót mutatja, a „Be” is azt nyitja; betöltve bekapcsol: EGY lépés, új kódolás; a dal puffere nincs a történetben', async () => {
  const v = await betoltve(ZST); await v.lep(); await kesz(v, 0);
  let nyitva = 0; Z(v, 'fajl').click = () => { nyitva++; };
  assert.deepEqual(['ures', 'dal', 'be'].map(n => lathato(Z(v, n)) || !Z(v, n).hidden), [true, false, false]);
  v.opc('zene', 'be'); assert.equal(nyitva, 1); assert.equal(zbe(v).mod, 'ki', 'dal nélkül nem kapcsol be'); assert.equal(v.$('szVissza').disabled, true);
  Z(v, 'valassz').click(); assert.equal(nyitva, 2);
  await zvalaszt(v); assert.equal(Z(v, 'uzenet').textContent, ZT.tolt); assert.deepEqual(v.letolt(), LETOLTES, 'a betöltés nem tartja fel a kész videót');
  await zkesz(v, dal('dal.mp3', 192));
  assert.deepEqual(zbe(v), { mod: 'be', kezdS: 0, hangero: 40, videoHangero: 100, csakZene: false, ismetles: false, eq: 'ki', eqSajat: [0, 0, 0, 0, 0] });
  assert.equal(JSON.stringify(v.st.tort).includes('duration'), false); assert.equal(v.st.zeneDal.buffer.duration, 192);
  assert.deepEqual(['ures', 'dal', 'be'].map(n => !Z(v, n).hidden), [false, true, true]); assert.equal(Z(v, 'uzenet').textContent, '');
  assert.equal(Z(v, 'nev').textContent, 'dal.mp3'); assert.equal(Z(v, 'hossz').textContent, '3:12');
  for (const g of v.body.querySelectorAll('button[data-eszk="zene"]')) assert.ok(g.hasAttribute('data-be') && g.querySelector('.sz-allapot').textContent === ZT.opc.be);
  assert.equal(v.letolt().tilt, true, 'a zene nélküli fájl már nem a beállított'); await v.lep(); assert.equal(v.renderek.length, 2);
  await kesz(v, 1); v.$('szVissza').click(); assert.equal(zbe(v).mod, 'ki'); assert.equal(v.$('szVissza').disabled, true, 'egy lépés volt');
  assert.equal(Z(v, 'dal').hidden, false, 'a dal megmarad: a „Be” választó nélkül visszakapcsolja');
  v.opc('zene', 'be'); assert.equal(zbe(v).mod, 'be'); assert.deepEqual(v.letolt(), LETOLTES, 'ugyanaz a beállítás: nem kódol újra');
});

t('🎚️ a két hangerő húzás közben élőben hallatszik, lépés és kódolás nélkül; elengedve EGY lépés, amit egy ↶ visszavon', async () => {
  const v = await zenes(); await v.lep(); await kesz(v, 1); jatszik(v);
  zcsuszka(v, 'hangero', 50, 60, 70);
  assert.equal(v.kevero.beall[0].hangero, 70, 'élőben'); assert.equal(Z(v, 'hangeroKi').textContent, '70%'); assert.equal(Z(v, 'hangero').getAttribute('aria-valuetext'), '70%');
  assert.equal(zbe(v).hangero, 40, 'még nincs a történetben'); await v.lep(); assert.equal(v.renderek.length, 2);
  Z(v, 'hangero').esemeny('change'); assert.equal(zbe(v).hangero, 70); await v.lep(); assert.equal(v.renderek.length, 3);
  zcsuszka(v, 'videoHangero', 20); assert.equal(v.kevero.beall[0].videoHangero, 20); Z(v, 'videoHangero').esemeny('change');
  v.$('szVissza').click(); assert.deepEqual([zbe(v).videoHangero, zbe(v).hangero, String(Z(v, 'videoHangero').value), v.kevero.beall[0].videoHangero], [100, 70, '100', 100]);
  v.$('szVissza').click(); assert.equal(zbe(v).hangero, 40); v.$('szElore').click(); assert.equal(zbe(v).hangero, 70, '↷');
  await v.lep(); if (v.$('szLetolt').disabled) await kesz(v, v.renderek.length - 1);
  zcsuszka(v, 'hangero', 5); v.$('szLetolt').click(); assert.equal(zbe(v).hangero, 5, 'a Letöltés előbb lezárja a húzást'); assert.equal(v.mentesek.length, 0);
});

t('🪟 a dal ablaka: hossza a kész videóé; húzva EGY lépés, megszakítva visszaáll; mellé koppintva odaugrik; billentyűkkel is; a dal végébe lóghat, magától nem tolódik', async () => {
  const v = await zenes(100), a = Z(v, 'ablak'), h = Z(v, 'hullam'), x = t => t * 4.4;   // a sáv 440 px = 100 mp
  const m = (tipus, px, ad = {}) => h.esemeny(tipus, Object.assign({ pointerId: 1, clientX: px, button: 0, buttons: tipus === 'pointerup' ? 0 : 1 }, ad));
  const kesz = v.st.lista.reduce((o, x) => o + x.end - x.start, 0); assert.ok(kesz > 4 && Math.abs(parseFloat(a.style.width) - kesz) < 0.01, a.style.width + ' / ' + kesz); assert.equal(a.style.left, '0%');
  m('pointerdown', x(2)); m('pointermove', x(12)); m('pointermove', x(32));
  assert.equal(a.style.left, '30%', 'a fogás helye megmarad'); assert.equal(zbe(v).kezdS, 0); m('pointerup', x(32));
  assert.equal(zbe(v).kezdS, 30); assert.equal(a.getAttribute('aria-valuenow'), '30'); assert.ok(a.getAttribute('aria-valuetext').startsWith('0:30'));
  assert.ok(Z(v, 'resz').textContent.includes('0:30'));
  m('pointerdown', x(31)); m('pointermove', x(60)); m('pointercancel', x(60)); assert.deepEqual([zbe(v).kezdS, a.style.left], [30, '30%'], 'a lap görgetése lett belőle');
  m('pointerdown', x(70)); m('pointerup', x(70)); assert.equal(zbe(v).kezdS, 70, 'mellé koppintva onnan');
  a.esemeny('keydown', { key: 'ArrowLeft' }); assert.equal(zbe(v).kezdS, 69); a.esemeny('keydown', { key: 'PageUp' }); assert.equal(zbe(v).kezdS, 79);
  a.esemeny('keydown', { key: 'End' }); assert.equal(zbe(v).kezdS, 99, 'legalább 1 mp maradjon a dalból'); assert.equal(a.style.width, '1%');
  v.opc('csend', 'ki'); assert.equal(zbe(v).kezdS, 99, 'a videó hosszabb lett: a kezdőpont a látogatóé');
  a.esemeny('keydown', { key: 'Home' }); assert.equal(a.style.width, '6%', 'az ablak követi a videó hosszát');
  for (let i = 0; i < 7; i++) v.$('szVissza').click();
  assert.deepEqual([zbe(v).kezdS, zbe(v).mod], [0, 'be'], 'minden mozdulat egy lépés volt');
});

t('👂 a dal meghallgatása az ablaktól; „Innen kezdődjön” csak közben; a videó és a dal soha nem szól együtt; az ablakot arrébb téve onnan folytatja', async () => {
  const v = await zenes(100), g = Z(v, 'hallgat'), i = Z(v, 'innen');
  assert.equal(i.disabled, true); v.$('szElotte'); jatszik(v); Z(v, 'ablak').esemeny('keydown', { key: 'PageUp' });
  g.click(); assert.equal(v.video.paused, true); assert.deepEqual(szol(v).map(x => [x.mi, x.hossz, x.tol]), [['puffer', 100, 10]]);
  assert.equal(g.querySelector('.sz-gomb-l').textContent, ZT.leall); assert.equal(i.disabled, false);
  const c = v.ctxk.at(-1); c.currentTime += 23.44; c.outputLatency = 0.2; i.click();
  assert.equal(zbe(v).kezdS, 33.2, 'ahol a látogató épp hallja'); assert.equal(szol(v).length, 1, 'közben tovább szól');
  Z(v, 'ablak').esemeny('keydown', { key: 'Home' }); assert.deepEqual(szol(v).map(x => x.tol), [0], 'az új helyről');
  g.click(); assert.deepEqual(szol(v), []); assert.equal(g.querySelector('.sz-gomb-l').textContent, ZT.hallgat); assert.equal(i.disabled, true);
  g.click(); v.$('szPlay').click(); assert.deepEqual(szol(v).map(x => x.mi), ['video'], 'a ▶ elhallgattatja'); v.$('szPlay').click();
  g.click(); v.$('szEszkozok').querySelector('[data-eszk="csend"]').click(); assert.deepEqual(szol(v), [], 'panelváltás');
  g.click(); await v.valaszt(fajl('b.mp4')); assert.deepEqual(szol(v), [], 'új videó');
});

t('🔇 „Csak a zene”: a Zajszűrés és a Hangszín halvány, nem kapcsolható, egy mondat mondja, miért; a csúszka értéke megmarad; ↶ mindent visszaad', async () => {
  const v = await zenes(); zcsuszka(v, 'videoHangero', 80); Z(v, 'videoHangero').esemeny('change');
  const nema = () => ['zaj', 'eq'].map(id => [...v.body.querySelectorAll(`button[data-eszk="${id}"]`), v.panel(id).querySelector('.sz-valaszto')].every(e => e.getAttribute('aria-disabled') === 'true') && !v.panel(id).querySelector('.sz-hatastalan').hidden);
  assert.deepEqual(nema(), [false, false]); assert.equal(Z(v, 'csakZene').getAttribute('aria-checked'), 'false');
  Z(v, 'csakZene').click(); assert.deepEqual(nema(), [true, true]); assert.equal(Z(v, 'csakZene').getAttribute('aria-checked'), 'true');
  assert.deepEqual([zbe(v).csakZene, zbe(v).videoHangero], [true, 80]); assert.equal(Z(v, 'videoHangero').disabled, true);
  v.opc('zaj', 'be'); v.opc('eq', 'mely'); assert.deepEqual([v.st.beall.zaj, v.st.beall.eq], ['ki', 'ki']);
  v.$('szEszkozok').querySelector('[data-eszk="zaj"]').click(); assert.equal(v.panel('zaj').hidden, false, 'a panel nyílik: ott a mondat');
  v.opc('felirat', 'srt'); assert.equal(v.st.beall.felirat, 'srt', 'a felirat marad'); v.$('szVissza').click();
  v.$('szVissza').click(); assert.deepEqual(nema(), [false, false]); v.opc('eq', 'mely'); assert.equal(v.st.beall.eq, 'mely');
  Z(v, 'csakZene').click(); v.opc('zene', 'ki'); assert.deepEqual(nema(), [false, false], 'zene nélkül a videó szól');
});

t('🔇 hang nélküli videónál a „Videó hangja” és a „Csak a zene” nem látszik; a zene hangereje igen', async () => {
  const v = await indit(ZST);
  await v.valaszt(fajl('nema.mp4')); v.hang[0].ok({ pcm: new Float32Array(0), sampleRate: 16000, hosszS: 6 }); await nyugszik();
  await zvalaszt(v); await zkesz(v, dal('d', 60));
  assert.deepEqual(['videoSor', 'csakZene', 'hangero'].map(n => lathato(Z(v, n)) || !Z(v, n).hidden), [false, false, true]);
  v.video.esemeny('loadedmetadata'); jatszik(v); assert.equal(v.ctxk.length, 1, 'a zenéhez hangkimenet kell');
  const u = await zenes(); assert.deepEqual(['videoSor', 'csakZene'].map(n => Z(u, n).hidden), [false, false]);
});

t('🔁 az ismétlés csak akkor látszik, ha a dal a kezdőponttól rövidebb a videónál; az idősáv 🎵 sávja a szakaszokat a tengelyre teszi', async () => {
  const v = await zenes(180); assert.equal(Z(v, 'ismetlesDoboz').hidden, true);
  assert.deepEqual(v.ido.at(-1).zene.map(s => [s.a, s.b].map(x => Math.round(x * 100) / 100)), [[0, 6]], 'végig, a kivágott csendek fölött is');
  await zvalaszt(v); await zkesz(v, dal('rovid', 3)); assert.equal(Z(v, 'ismetlesDoboz').hidden, false);
  const egy = v.ido.at(-1).zene; assert.equal(egy.length, 1); assert.ok(egy[0].b > 3 && egy[0].b < 6, 'a dal 3 mp-e a kész időben; a tengelyen a közben kivágott csenddel hosszabb: ' + egy[0].b);
  assert.deepEqual(egy[0].pontok.map(p => p.ero), [0, 1, 1, 0]);
  Z(v, 'ismetles').click(); assert.equal(zbe(v).ismetles, true); assert.ok(v.ido.at(-1).zene.length > 1); assert.equal(v.ido.at(-1).zene.at(-1).b, 6);
  await v.lep(); const n = v.renderek.length; await kesz(v, n - 1); v.opc('zene', 'ki'); assert.deepEqual(v.ido.at(-1).zene, []);
});

t('🎚️ a zene hangszíne: saját választó és csúszkák, a videó Hangszínét nem érinti', async () => {
  const v = await zenes(), g = o => Z(v, 'eq').querySelector(`[data-opc="${o}"]`), cs = i => Z(v, 'eqSajat').querySelector(`[data-sav="${i}"]`); jatszik(v);
  assert.equal(g('ki').getAttribute('aria-checked'), 'true'); assert.equal(Z(v, 'eqSajat').hidden, true);
  g('halk').click(); assert.deepEqual([zbe(v).eq, v.st.beall.eq, zbe(v).mod], ['halk', 'ki', 'be']); assert.equal(g('halk').getAttribute('aria-checked'), 'true');
  assert.equal(v.panel('zene').querySelector('.sz-valaszto').querySelector('[data-opc="be"]').getAttribute('aria-checked'), 'true', 'a fő választó marad');
  g('sajat').click(); assert.equal(Z(v, 'eqSajat').hidden, false); cs(1).value = '-6'; cs(1).esemeny('input');
  assert.deepEqual(v.kevero.beall[0].eqSajat, [0, -6, 0, 0, 0]); assert.deepEqual(zbe(v).eqSajat, [0, 0, 0, 0, 0]); assert.equal(Z(v, 'eqSajat').querySelectorAll('.sz-eq-db')[1].textContent, '−6 dB');
  cs(1).esemeny('change'); assert.deepEqual(zbe(v).eqSajat, [0, -6, 0, 0, 0]); assert.deepEqual(v.st.beall.eqSajat, [0, 0, 0, 0, 0]);
  v.$('szVissza').click(); assert.equal(String(cs(1).value), '0');
});

t('🏁 gyorsan egymás után választott két dalnál az utolsó nyer; a hibás vagy túl nagy fájl nem veszi el a betöltöttet, és szöveg mondja, mi a baj', async () => {
  const v = await betoltve(ZST); await zvalaszt(v, zf('a.mp3')); await zvalaszt(v, zf('b.mp3'));
  await zkesz(v, dal('b.mp3', 50), 1); await zkesz(v, dal('a.mp3', 60), 0); assert.equal(v.st.zeneDal.nev, 'b.mp3');
  for (const [ok, sz] of [['ZENE_KORLAT', ZT.hibaKorlat], ['ZENE_DEKOD', ZT.hibaDekod]]) {
    await zvalaszt(v, zf('rossz')); v.dalok.at(-1).bukik(new Error(ok)); await nyugszik();
    const u = Z(v, 'uzenet').textContent; assert.equal(u, sz.replace('{perc}', 6).replace('{mb}', 20)); assert.equal(/[{}]/.test(u), false);
    assert.deepEqual([v.st.zeneDal.nev, zbe(v).mod], ['b.mp3', 'be']);
  }
  assert.ok(/6/.test(Z(v, 'korlat').textContent) && /20 MB/.test(Z(v, 'korlat').textContent), 'a korlát előre látszik');
});

t('🔄 Csere: az új dal az elejétől szól, a ↶ sem hoz vissza a régihez tartozó kezdőpontot; Eltávolítás: „Ki”, a ↶ nem kapcsol be dal nélkül', async () => {
  const v = await zenes(100); Z(v, 'ablak').esemeny('keydown', { key: 'PageUp' }); zcsuszka(v, 'hangero', 90); Z(v, 'hangero').esemeny('change');
  await v.lep(); await kesz(v, v.renderek.length - 1);
  await zvalaszt(v); await zkesz(v, dal('dal.mp3', 100)); assert.deepEqual([zbe(v).kezdS, zbe(v).hangero, zbe(v).mod], [0, 90, 'be']);
  assert.equal(v.letolt().tilt, true, 'azonos nevű és hosszú dal is másik dal');
  v.$('szVissza').click(); assert.deepEqual([zbe(v).kezdS, zbe(v).hangero], [0, 40]); v.$('szElore').click();
  Z(v, 'torol').click(); assert.equal(v.st.zeneDal, null); assert.equal(zbe(v).mod, 'ki'); assert.equal(Z(v, 'ures').hidden, false);
  while (!v.$('szVissza').disabled) { v.$('szVissza').click(); assert.equal(zbe(v).mod, 'ki'); }
});

t('📂 új videónál a dal és a hangerők is eltűnnek (a keverőből is), a félbehagyott betöltés nem érkezik meg; az első videó ELŐTT választott zene megmarad', async () => {
  const v = await zenes(); zcsuszka(v, 'videoHangero', 10); Z(v, 'videoHangero').esemeny('change'); jatszik(v);
  await zvalaszt(v, zf('keso.mp3')); await v.valaszt(fajl('b.mp4'));
  assert.equal(v.st.zeneDal, null); assert.deepEqual([zbe(v).mod, zbe(v).videoHangero], ['ki', 100]); assert.deepEqual(v.kevero.beall.slice(0, 2).map(x => x && x.mod), ['ki', null]);
  assert.ok(v.kevero.hiv.some(([n, a, b, c]) => n === 'beallit' && a === null && b === null && c === 0), 'a régi puffer elengedve');
  await zkesz(v, dal('keso.mp3', 60)); assert.equal(v.st.zeneDal, null); assert.equal(Z(v, 'uzenet').textContent, '');
  const w = await indit(ZST); await zvalaszt(w); await zkesz(w, dal('elore.mp3', 60)); await w.valaszt(fajl('a.mp4'));
  assert.deepEqual([w.st.zeneDal.nev, zbe(w).mod], ['elore.mp3', 'be']);
});

t('▶️ élőben: a videó minden kockájánál a KÉSZ idő megy a keverőnek (átrendezve is folytonos); álló kép jelezve; szünetnél, ◫ alatt és a végén elhallgat; tekerésnél ugrik', async () => {
  const v = await zenes(), hiv = (nev) => v.kevero.hiv.filter(x => x[0] === nev), utolso = () => hiv('indit').at(-1); jatszik(v);
  assert.equal(v.ctxk.length, 1, 'a ▶ koppintása építi a hangláncot'); assert.deepEqual([v.kevero.beall[0].mod, v.kevero.beall[1].nev], ['be', 'dal.mp3']); assert.ok(Math.abs(v.kevero.beall[2] - 4.48) < 0.05, 'a kész hossz: ' + v.kevero.beall[2]);
  v.video.currentTime = 1; v.kepkocka(); assert.deepEqual(utolso(), ['indit', 1, false]);
  const s1 = v.st.lista[1]; v.video.currentTime = s1.start + 0.5; v.st.lista.length; v.video.currentTime = v.st.lista[0].end + 0.01; v.kepkocka();
  assert.equal(v.video.currentTime, s1.start, 'átugrotta a csendet'); assert.ok(Math.abs(utolso()[1] - v.st.lista[0].end) < 1e-6, 'a kész idő folytonos');
  v.video.seeking = true; v.kepkocka(); assert.equal(utolso()[2], true); v.video.seeking = false; v.video.readyState = 2; v.kepkocka(); assert.equal(utolso()[2], true); v.video.readyState = 4; v.kepkocka(); assert.equal(utolso()[2], false);
  v.ugras(3); assert.equal(hiv('ugras').length, 1);
  let n = hiv('indit').length; const m = hiv('megall').length;
  v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 }); assert.ok(hiv('megall').length > m); v.kepkocka(); v.kepkocka(); assert.equal(hiv('indit').length, n, '◫ alatt nincs zene');
  v.$('szElotte').esemeny('pointerup'); v.kepkocka(); assert.equal(hiv('indit').length, n + 1, 'elengedve folytatja');
  n = hiv('megall').length; v.$('szPlay').click(); assert.ok(hiv('megall').length > n, 'szünet'); n = hiv('indit').length; v.kepkocka(); assert.equal(hiv('indit').length, n);
  jatszik(v); n = hiv('megall').length; v.video.currentTime = 5.999; v.kepkocka(); v.video.currentTime = 6; v.kepkocka(); assert.equal(v.video.paused, true); assert.ok(hiv('megall').length > n, 'a videó vége');
});

t('📢 ha a zene az előnézetben nem tud szólni (nincs gesztus vagy keverő), az állapotsor kiírja, és a videó a saját hangján megy tovább', async () => {
  const v = await betoltve(ZST); v.video.esemeny('loadedmetadata'); v.video.play(); await zvalaszt(v); await zkesz(v, dal('d', 60)); await v.lep();
  assert.equal(v.ctxk.length, 0); assert.equal(v.allapot(), ELO_HANG); assert.deepEqual(szol(v).map(x => x.mi), ['video']);
  v.$('szSugo').click(); await nyugszik(); assert.notEqual(v.allapot(), ELO_HANG);
  for (const rossz of ['kevero', 'beallit', 'indit']) await figyelmeztetesek(['[eq] zene: ' + rossz], async () => {
    const w = await zenes(); w.rossz = rossz; jatszik(w); await nyugszik(); w.video.currentTime = 1; w.kepkocka(); w.kepkocka();
    assert.equal(w.allapot(), ELO_HANG, rossz); assert.deepEqual(szol(w).map(x => x.mi), ['video'], rossz); assert.ok(w.keretek.some(Boolean), rossz + ': a kép fut tovább');
  });
  const e = await betoltve(ZST); jatszik(e); Z(e, 'valassz').click(); assert.equal(e.ctxk.length, 1, 'a választó megnyitása játszó videónál már előkészíti a hangot');
});

t('🖱️ hangfájl behúzása a zenéhez megy és a Zene panel nyílik; videó továbbra is új videó', async () => {
  const v = await betoltve(ZST), huz = async (files, cel = v.$('szApp')) => { cel.esemeny('drop', { dataTransfer: { types: ['Files'], files } }); await nyugszik(); };
  await huz([zf('huzott.mp3')]); assert.equal(v.dalok.length, 1); assert.equal(v.panel('zene').hidden, false); assert.notEqual(v.allapot(), SZ.vago.hibak.nemVideo);
  await huz([new File(['x'], 'ismeretlen.opus', { type: '' })], Z(v, 'ures')); assert.equal(v.dalok.length, 2, 'a panelre ejtve típus nélkül is');
  await huz([fajl('uj.mp4')], Z(v, 'ures')); assert.equal(v.dalok.length, 2); assert.equal(v.$('szNev').textContent, 'uj.mp4');
});

t('📏 az idősáv 🎵 sávja: csak zenével látszik, a szakaszok a helyükön, a határ jelölve, felolvasható', async () => {
  const p = (a, b) => ({ a, b, pontok: [{ t: a, ero: 0 }, { t: a + 1, ero: 1 }, { t: b - 1, ero: 1 }, { t: b, ero: 0 }] });
  const { gy, s, a } = await idosavval({ zene: [] }), sor = gy.querySelector('.ids-sor--zene'), ids = gy.querySelector('.ids');
  assert.deepEqual([sor.hidden, ids.hasAttribute('data-zene')], [true, false]);
  s.frissit(Object.assign({}, a, { zene: [p(0, 23), p(22, 44)] }));
  assert.deepEqual([sor.hidden, ids.hasAttribute('data-zene')], [false, true]); assert.ok(sor.className.includes('sz-t-zene'), 'az eszköz színében');
  assert.equal((sor.innerHTML + sor.children.map(x => x.innerHTML).join('')).match(/<path /g).length, 2);
  assert.deepEqual(gy.querySelectorAll('.ids-zhatar').map(x => parseFloat(x.style.left).toFixed(1)), [(22.5 / 44 * 100).toFixed(1)]);
  assert.equal(sor.getAttribute('role'), 'img'); assert.equal(sor.getAttribute('aria-label'), 'Zene');
});

// ===== 🎵🌗 zene és kép a KÉSZ fájlban (2026-12-25, Task 5–6b) =====
t('🎵 a letöltés a zenét kapja, a kész hosszal; a kimaradt zene az állapotsorban áll, és az újra megnyomott „Be” újrapróbálja', async () => {
  const v = await zenes(180); await v.lep(); const r = () => v.renderek.at(-1), x = r().extra.zene;
  assert.equal(x.buffer, v.st.zeneDal.buffer); assert.deepEqual(x.gain, { video: 1, zene: 0.4 }); const h = v.st.lista.reduce((o, s) => o + s.end - s.start, 0); assert.ok(Math.abs(x.szakaszok.at(-1).cel + x.szakaszok.at(-1).hossz - h) < 1e-6);
  r().extra.zeneHiba('hiba'); const n = v.renderek.length; await kesz(v, n - 1); assert.equal(v.allapot(), ZT.hibaKesz); assert.deepEqual(v.letolt(), LETOLTES, 'a videó zene nélkül is letölthető');
  v.opc('zene', 'be'); await v.lep(); assert.equal(v.renderek.length, n + 1, 'újrapróba'); await kesz(v, n); assert.notEqual(v.allapot(), ZT.hibaKesz);
  v.opc('zene', 'ki'); await v.lep(); assert.equal(r().extra.zene, null);
});

const KT = SZ.szerk.eszk.kep, K = (v, n) => v.panel('kep').querySelector(`[data-k="${n}"]`), kbe = v => v.st.beall.kep;
const NULLAK = { fenyero: 0, kontraszt: 0, szinek: 0, elesseg: 0 };
async function kepes(opc = {}) { const v = await betoltve(Object.assign({}, ZST, opc)); await v.lep(); await kesz(v, 0); v.video.readyState = 4; v.video.esemeny('loadedmetadata'); return v; }
const kcsuszka = (v, nev, ...x) => x.forEach(y => { K(v, nev).value = String(y); K(v, nev).esemeny('input'); });

t('🌗 Kép: kikapcsolva a videókártyához senki nem nyúl; „Automatikus”: a kész videó 10/50/90 %-áról mér, EGY lépés, új kódolás ugyanazokkal az értékekkel', async () => {
  const v = await kepes(); assert.equal(K(v, 'be').hidden, true); assert.deepEqual([v.kj.epit, v.kj.rajzol, v.renderek[0].extra.kep], [[], [], null]);
  v.opc('kep', 'auto'); assert.equal(K(v, 'uzenet').textContent, KT.meri); assert.equal(kbe(v).mod, 'ki', 'csak a mérés után vált'); await nyugszik(); await nyugszik();
  assert.equal(v.mintak.length, 3); for (const x of v.mintak) assert.ok(v.st.lista.some(s => x >= s.start && x < s.end), 'kivágott részről nem mér: ' + x);
  const k = kbe(v); assert.equal(k.mod, 'auto'); assert.ok(k.fenyero > 10, 'a sötét videó világosodik: ' + k.fenyero); assert.equal(K(v, 'uzenet').textContent, ''); assert.equal(K(v, 'be').hidden, false);
  assert.equal(K(v, 'fenyeroKi').textContent, '+' + k.fenyero); assert.equal(K(v, 'fenyero').value, String(k.fenyero));
  const { mod, ...negy } = k; assert.deepEqual(v.kj.rajzol.at(-1), negy, 'az előnézetben'); assert.deepEqual(v.kj.epit, [[720, 1280]], 'asztalon az előnézet 1280-ig megy');
  await v.lep(); assert.deepEqual(v.renderek.at(-1).extra.kep, negy, 'a fájlban ugyanaz');
  v.$('szVissza').click(); assert.equal(kbe(v).mod, 'ki'); assert.equal(v.$('szVissza').disabled, true, 'egy lépés volt');
});

t('🎚️ Kép: a csúszka húzás közben élőben látszik, lépés és kódolás nélkül; elengedve EGY lépés és „Saját”; „Ki” megőrzi az értéket, de a kép érintetlen; ↺ nulláz', async () => {
  const v = await kepes(); v.opc('kep', 'sajat'); await v.lep(); assert.equal(v.renderek.length, 1, 'csupa 0: ugyanaz a fájl');
  kcsuszka(v, 'elesseg', 20, 40, 60); assert.equal(v.kj.rajzol.at(-1).elesseg, 60, 'álló videón is'); assert.equal(K(v, 'elessegKi').textContent, '60'); assert.equal(kbe(v).elesseg, 0); await v.lep(); assert.equal(v.renderek.length, 1);
  K(v, 'elesseg').esemeny('change'); assert.equal(kbe(v).elesseg, 60); await v.lep(); assert.equal(v.renderek.length, 2); await kesz(v, 1);
  kcsuszka(v, 'fenyero', -15); assert.equal(K(v, 'fenyeroKi').textContent, '−15'); K(v, 'fenyero').esemeny('change');
  v.opc('kep', 'ki'); assert.equal(kbe(v).fenyero, -15); assert.equal(K(v, 'be').hidden, true); const n = v.kj.rajzol.length; v.telefonValt(true); assert.equal(v.kj.rajzol.length, n, 'kikapcsolva nem rajzol'); v.telefonValt(false);
  v.opc('kep', 'sajat'); await v.lep(); assert.deepEqual(v.renderek.at(-1).extra.kep, { ...NULLAK, elesseg: 60, fenyero: -15 });
  assert.equal(K(v, 'alap').disabled, false); K(v, 'alap').click(); assert.deepEqual(kbe(v), { mod: 'sajat', ...NULLAK }); assert.equal(K(v, 'alap').disabled, true); v.$('szVissza').click(); assert.equal(kbe(v).elesseg, 60);
});

t('🏁 Kép: a mérés közben elmozdított csúszka, másik választás vagy új videó nyer; hibás mérésnél és jó képnél a panel megmondja, mi történt', async () => {
  const lassan = v => { let ok; v.mintaVar = new Promise(x => { ok = x; }); return async () => { v.mintaVar = null; ok(); await nyugszik(); await nyugszik(); }; };
  let v = await kepes(), jon = lassan(v); v.opc('kep', 'auto'); kcsuszka(v, 'szinek', 12); K(v, 'szinek').esemeny('change'); await jon(); assert.deepEqual(kbe(v), { mod: 'sajat', ...NULLAK, szinek: 12 }); assert.equal(K(v, 'uzenet').textContent, '');
  jon = lassan(v); v.opc('kep', 'auto'); v.opc('kep', 'ki'); await jon(); assert.equal(kbe(v).mod, 'ki');
  jon = lassan(v); v.opc('kep', 'auto'); await v.valaszt(fajl('b.mp4')); await jon(); assert.deepEqual(kbe(v), { mod: 'ki', ...NULLAK }); assert.equal(K(v, 'uzenet').textContent, '');
  await figyelmeztetesek(['[szerkeszto] kép: minta'], async () => { v = await kepes(); v.rossz = 'minta'; v.opc('kep', 'auto'); await nyugszik(); await nyugszik(); assert.equal(K(v, 'uzenet').textContent, KT.hibaAuto); assert.equal(kbe(v).mod, 'ki'); });
  v = await kepes(); v.arnyalat = [0]; v.opc('kep', 'auto'); await nyugszik(); await nyugszik(); assert.equal(K(v, 'uzenet').textContent, KT.nincsMit); assert.equal(kbe(v).mod, 'auto'); await v.lep(); assert.equal(v.renderek.length, 1, 'nem kódol újra');
});

t('📂 Kép: a videó ELŐTT kért „Automatikus” a videó megnyitásakor mér, és nem kerül a ↶ alá', async () => {
  const v = await indit(ZST); v.opc('kep', 'auto'); assert.equal(v.mintak.length, 0); assert.equal(kbe(v).mod, 'auto');
  await v.valaszt(fajl('a.mp4')); await nyugszik(); await nyugszik(); assert.equal(v.mintak.length, 3); assert.ok(kbe(v).fenyero > 10); assert.equal(v.$('szVissza').disabled, true);
});

t('◫ Kép: nyomva tartva az eredeti látszik; ha a videókártya kiesik, az álló kocka később újrarajzolódik; új videónál felszabadul', async () => {
  const v = await kepes(); v.opc('kep', 'sajat'); kcsuszka(v, 'fenyero', 40); K(v, 'fenyero').esemeny('change');
  let n = v.kj.rajzol.length; v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 }); v.kepkocka(); assert.equal(v.kj.rajzol.length, n); v.$('szElotte').esemeny('pointerup'); assert.ok(v.kj.rajzol.length > n);
  v.kj.eredmeny = () => null; v.telefonValt(true); v.kj.eredmeny = () => ({}); n = v.kj.rajzol.length; await v.lep(600); assert.equal(v.kj.rajzol.length, n + 1);
  await v.valaszt(fajl('b.mp4')); assert.equal(v.kj.zart, v.kj.epit.length);
});

t('🚫 Kép: WebGL nélkül az eszköz halvány, a panel megmondja, miért; ha a letöltésnél esik ki, külön üzenet, és a gomb újrapróbál', async () => {
  const v = await kepes({ nincsGl: true }); assert.equal(K(v, 'nincs').hidden, false); for (const g of v.body.querySelectorAll('button[data-eszk="kep"]')) assert.equal(g.getAttribute('aria-disabled'), 'true');
  v.opc('kep', 'auto'); v.opc('kep', 'sajat'); assert.equal(kbe(v).mod, 'ki'); assert.equal(v.mintak.length, 0); assert.deepEqual(v.letolt(), LETOLTES);
  const w = await kepes(); w.opc('kep', 'sajat'); kcsuszka(w, 'fenyero', 40); K(w, 'fenyero').esemeny('change'); await w.lep();
  await ketBukas(w, 'NINCS_KEPJAVITO');
  assert.equal(w.allapot(), KT.hibaKesz); const n = w.renderek.length; w.$('szLetolt').click(); await w.lep(); assert.equal(w.renderek.length, n + 1);
});

// ===== 🖼 Háttér (2026-12-27) =====
const HT = SZ.videoHatter, H = (v, n) => v.panel('hatter').querySelector(`[data-k="hatter-${n}"]`), hbe = v => v.st.beall.hatter;
const hatteres = opc => kepes(Object.assign({ lap: HLAP }, opc));
const alMotor = v => ({ zart: 0, koveto() { const k = { hiv: [] }; v.maszkok.push(k); return { maszk: (f, u) => { if (v.rossz === 'maszk') throw new Error('kiesett'); k.hiv.push(u); return { arany: v.arany ?? 0.3 }; } }; }, lezar() { this.zart++; } });
const hSor = v => v.panel('hatter').querySelectorAll('[data-hatter-sor]').filter(s => !s.hidden).map(s => s.dataset.hatterSor);
async function motorJon(v, i = 0) { const m = alMotor(v); v.motorok[i].ok(m); await nyugszik(); await nyugszik(); return m; }
const betolt = async () => { await nyugszik(); await nyugszik(); await nyugszik(); };

t('🖼 Háttér: „Ki”-nél semmi nem töltődik; „Elmosás”: letöltés haladással, addig nincs kódolás; kész → előnézet és fájl ugyanazzal; „Ki” megőrzi a beállítást és felszabadít', async () => {
  const v = await hatteres(); assert.deepEqual([v.motorok.length, hSor(v), H(v, 'jeloles').hidden, v.renderek[0].extra.hatter], [0, [], true, null]);
  v.opc('hatter', 'elmosas'); await betolt(); assert.equal(v.motorok.length, 1); assert.deepEqual(hSor(v), ['elmosas']); assert.equal(H(v, 'jeloles').hidden, false);
  assert.equal(v.allapot(), HT.indul); assert.equal(v.letolt().tilt, true); await v.lep(); assert.equal(v.renderek.length, 1, 'amíg töltődik, nem kódol');
  v.motorok[0].o.halad(0.42); assert.equal(v.allapotP(), HT.indul + ' 42%'); assert.equal(H(v, 'allapot').textContent, 'Letöltés… 42%'); assert.equal(v.letolt().felirat, 'Várj, készül… 42%');
  const m = await motorJon(v); assert.equal(H(v, 'allapot').textContent, ''); assert.deepEqual(v.hatterRajz.at(-1).b, { mod: 'elmosas', ero: 50, szin: '#2f7d86' }, 'az előnézetben');
  await v.lep(); assert.equal(v.renderek.length, 2); assert.deepEqual([v.renderek[1].extra.hatter.hatter.mod, v.renderek[1].extra.hatter.motor === m], ['elmosas', true]); await kesz(v, 1);
  H(v, 'ero').value = '80'; H(v, 'ero').esemeny('input'); assert.equal(v.hatterRajz.at(-1).b.ero, 80, 'húzás közben élőben'); assert.equal(hbe(v).ero, 50); await v.lep(); assert.equal(v.renderek.length, 2);
  H(v, 'ero').esemeny('change'); assert.equal(hbe(v).ero, 80); await v.lep(); assert.equal(v.renderek.length, 3);
  v.opc('hatter', 'ki'); assert.equal(m.zart, 1); assert.equal(hbe(v).ero, 80); await v.lep(); assert.equal(v.renderek.at(-1).extra.hatter, null);
});

t('🖼 Háttér: szín-gomb és ↶; a színek nem indítanak új letöltést; ◫ alatt az eredeti háttér látszik; tekeréskor a követés újraindul', async () => {
  const v = await hatteres(); v.opc('hatter', 'szin'); await betolt(); await motorJon(v); assert.equal(hSor(v)[0], 'szin');
  const g = v.panel('hatter').querySelector('[data-hatter-szin="#f2c14e"]'); g.click(); assert.equal(hbe(v).szin, '#f2c14e'); assert.equal(g.getAttribute('aria-pressed'), 'true'); assert.equal(v.hatterRajz.at(-1).b.szin, '#f2c14e');
  v.$('szVissza').click(); assert.equal(hbe(v).szin, '#2f7d86'); assert.equal(v.motorok.length, 1);
  const n = v.hatterRajz.length; v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 }); v.kepkocka(); assert.equal(v.hatterRajz.length, n); v.$('szElotte').esemeny('pointerup'); assert.ok(v.hatterRajz.length > n);
  assert.ok(v.maszkok[0].hiv.every(u => u === true), 'álló videón mindig új'); const h = v.maszkok[0].hiv.length; H(v, 'szin').value = '#123456'; H(v, 'szin').esemeny('input'); assert.equal(v.maszkok[0].hiv.length, h, 'ugyanarra a kockára nem számol újra'); assert.equal(v.hatterRajz.at(-1).b.szin, '#123456');
});

t('🏁 Háttér: „Ki” vagy új videó letöltés közben: a későn érkező felismerő bezárul, és nem kapcsol vissza semmit', async () => {
  let v = await hatteres(); v.opc('hatter', 'elmosas'); await betolt(); v.opc('hatter', 'ki'); assert.equal(v.motorok[0].o.jel.aborted, true); let m = await motorJon(v); assert.equal(m.zart, 1); assert.equal(hbe(v).mod, 'ki'); assert.deepEqual(v.letolt(), LETOLTES);
  v = await hatteres(); v.opc('hatter', 'elmosas'); await betolt(); await v.valaszt(fajl('b.mp4')); m = await motorJon(v); assert.equal(m.zart, 1); assert.equal(hbe(v).mod, 'ki');
  v = await indit({ ...ZST, lap: HLAP }); v.opc('hatter', 'elmosas'); await betolt(); assert.equal(v.motorok.length, 0, 'videó előtt nincs mit letölteni'); await v.valaszt(fajl('a.mp4')); await betolt(); assert.equal(v.motorok.length, 1); assert.equal(hbe(v).mod, 'elmosas');
});

t('🚫 Háttér: ha a felismerő nem indul, „Ki”-re áll és megmondja; kiesett letöltésnél nincs csendes eredeti háttér; WebGL nélkül halvány', async () => {
  const v = await hatteres(); v.opc('hatter', 'elmosas'); await betolt();
  await figyelmeztetesek(['[szerkeszto] háttér: LETOLTES 503'], async () => { v.motorok[0].bukik(new Error('LETOLTES 503')); await betolt(); });
  assert.equal(hbe(v).mod, 'ki'); assert.ok(v.allapot().includes(HT.hiba)); await v.lep(); assert.equal(v.renderek.length, 1, 'az eredeti hátterű fájl már kész');
  v.opc('hatter', 'elmosas'); await betolt(); assert.equal(v.motorok.length, 2, 'újra koppintva újrapróbálja'); await motorJon(v, 1); assert.equal(v.allapot().includes(HT.hiba), false); await v.lep();
  const kiesik = () => figyelmeztetesek(['[szerkeszto] renderelés: NINCS_HATTER'], async () => { v.renderek.at(-1).bukik(new Error('NINCS_HATTER')); await betolt(); });
  await kiesik(); assert.equal(v.motorok.length, 3, 'magától új felismerőt tölt'); assert.equal(v.allapot().includes(HT.hibaKesz), false); await motorJon(v, 2); await v.lep();
  await kiesik(); assert.equal(v.motorok.length, 3, 'másodszor már nem'); assert.equal(v.allapot(), HT.hibaKesz); assert.equal(v.letolt().tilt, false, 'a gomb az újrapróba'); const nR = v.renderek.length;
  v.$('szLetolt').click(); await betolt(); assert.equal(v.motorok.length, 4, 'a hibás felismerő helyett új'); await v.lep(); assert.equal(v.renderek.length, nR, 'addig nem kódol (eredeti háttérrel sem)'); await motorJon(v, 3); await v.lep(); v.renderek.at(-1).extra.nincsEmber(); await kesz(v, v.renderek.length - 1); assert.equal(v.allapot(), HT.nincsEmber); assert.deepEqual(v.letolt(), LETOLTES);
  const w = await hatteres({ nincsGl: true }); assert.equal(H(w, 'nincs').hidden, false); w.opc('hatter', 'elmosas'); await betolt(); assert.equal(hbe(w).mod, 'ki'); assert.equal(w.motorok.length, 0);
});

t('🖼 Háttér: a lejátszás közben kiesett felismerő magától újraindul, harmadszorra „Ki” és üzenet; ember nélküli álló kockánál azonnal szól', async () => {
  const v = await hatteres(); v.opc('hatter', 'elmosas'); await betolt(); await motorJon(v); v.arany = 0; v.video.currentTime = 1; v.video.esemeny('seeked'); assert.equal(H(v, 'allapot').textContent, HT.nincsEmber); v.arany = 0.2; v.video.currentTime = 2; v.video.esemeny('seeked'); assert.equal(H(v, 'allapot').textContent, '');
  await figyelmeztetesek(Array(3).fill('[szerkeszto] háttér-előnézet: kiesett'), async () => { for (let i = 1; i <= 3; i++) { v.rossz = 'maszk'; v.video.currentTime += 0.1; v.video.esemeny('seeked'); v.rossz = ''; await v.lep(); await betolt(); if (i < 3) { assert.equal(v.motorok.length, i + 1); await motorJon(v, i); } } });
  assert.equal(hbe(v).mod, 'ki'); assert.ok(v.allapot().includes(HT.hiba)); assert.equal(v.motorok.length, 3);
});

t('🖼 Háttér: saját kép — választásig nem tölt semmit; a hibás képet megmondja; új videónál a régi kép nem marad', async () => {
  const v = await hatteres(), F = H(v, 'fajl'); let nyilt = 0; F.click = () => { nyilt++; }; v.opc('hatter', 'kep'); await betolt(); assert.deepEqual([nyilt, v.motorok.length, hSor(v), hbe(v).mod, H(v, 'jeloles').hidden], [1, 0, [], 'ki', true], 'bezárt fájlválasztó: nem tűnik cseréltnek');
  const regi = globalThis.createImageBitmap; globalThis.createImageBitmap = async f => { if (f.rossz) throw new Error('kep'); return { width: 800, height: 600, nev: f.name }; };
  try {
    const kepet = async f => { F.files = [f]; F.esemeny('change'); await betolt(); };
    await figyelmeztetesek(['[szerkeszto] háttérkép: kep'], () => kepet({ rossz: true })); assert.equal(H(v, 'allapot').textContent, HT.rosszKep); assert.deepEqual([v.motorok.length, hbe(v).mod], [0, 'ki']);
    await kepet({ name: 'part.jpg' }); assert.equal(v.motorok.length, 1); await motorJon(v); assert.equal(v.hatterRajz.at(-1).k.nev, 'part.jpg'); assert.ok(H(v, 'kepgomb').textContent.includes(HT.mas)); await v.lep(); const n = v.renderek.length;
    await kepet({ name: 'hegy.jpg' }); await v.lep(); assert.equal(v.renderek.length, n + 1, 'másik kép: új fájl'); assert.equal(v.renderek.at(-1).extra.hatter.kep.nev, 'hegy.jpg');
    const kp = { name: 'to.jpg', type: 'image/jpeg' }; H(v, 'kepgomb').esemeny('drop', { dataTransfer: { types: ['Files'], files: [kp] } }); await betolt(); await v.lep();
    assert.equal(v.renderek.at(-1).extra.hatter.kep.nev, 'to.jpg', 'a Háttér panelre ejtett kép háttér lesz (12-27: a fotó módba vitt)');
    await v.valaszt(fajl('b.mp4')); v.opc('hatter', 'kep'); await betolt(); assert.equal(v.motorok.length, 1, 'nincs kép: nincs letöltés'); assert.ok(H(v, 'kepgomb').textContent.includes(HT.valassz));
  } finally { globalThis.createImageBitmap = regi; }
});

t('🖼 álló képnél az új kocka mindig ÚJ maszkot kap, azonos idő és kockaszám mellett is (12-27: a régi kocka kivágása látszott)', async () => {
  const v = await hatteres(); v.opc('hatter', 'szin'); await betolt(); await motorJon(v); v.video.currentTime = 1; v.video.esemeny('seeked');
  const h = v.maszkok.at(-1).hiv, n = h.length; v.video.esemeny('seeked'); assert.equal(h.length, n + 1);
});

// ===== 🎧 Task 8: zajszűrés és hangszín (2026-12-20) =====
const TISZTIT = SZ.vago.fazis.tisztit, ZAJ_HIBA = SZ.szerk.eszk.zaj.hiba, EQ_SZ = SZ.szerk.eszk.eq;
const TELJES = () => ({ pcm: new Float32Array(16), hosszS: 6, teljes: new Float32Array(6 * 48000).fill(0.9) });
const SZURT = () => ({ ok: true, pcm: new Float32Array(6 * 48000).fill(0.2) });
async function zajos(opc) {   // a szűretlen videó kész, a Zaj most lett bekapcsolva (a 48 kHz-es hang kinyerése fut)
  const v = await betoltve(opc); await v.lep(); await kesz(v, 0, 'szuretlen');
  v.$('szVaszon'); v.video.esemeny('loadedmetadata');
  v.opc('zaj', 'be'); await nyugszik();
  return v;
}
const kinyerve = async (v, i = 0) => { v.teljes[i].ok(TELJES()); await nyugszik(); };
const szurve = async (v, i = 0) => { v.tisztit[i].ok(SZURT()); await nyugszik(); };
async function szurt(opc) { const v = await zajos(opc); await kinyerve(v); await szurve(v); return v; }
const zajAll = v => v.panel('zaj').querySelector('[aria-checked="true"]').dataset.opc;
const csuszka = (v, i) => v.$('szEqSajat').querySelector(`[data-sav="${i}"]`);
const huz = (v, i, ...ertekek) => ertekek.forEach(x => { csuszka(v, i).value = String(x); csuszka(v, i).esemeny('input'); });
const elenged = (v, i) => csuszka(v, i).esemeny('change');
const dbSzoveg = v => v.$('szEqSajat').querySelectorAll('.sz-eq-db').map(x => x.textContent);
const jatszik = v => { if (v.video.paused) v.$('szPlay').click(); };

t('🎧 zajszűrés: bekapcsolásra indul, haladás az állapotsorban és a gombon; amíg fut, nincs letöltés és renderelés; kész → a szűrt hang megy a fájlba', async () => {
  const v = await zajos();
  assert.equal(v.teljes.length, 1, 'a 48 kHz-es hang kinyerése');
  assert.equal(v.allapot(), TISZTIT);
  assert.deepEqual(v.letolt(), { felirat: 'Várj, készül… 0%', tilt: true });
  await kinyerve(v);
  assert.equal(v.tisztit[0].hz, 48000); assert.equal(v.tisztit[0].pcm.length, 6 * 48000, 'a teljes minőségű hang, nem a 16 kHz-es');
  v.tisztit[0].onHalad(0.4);
  assert.equal(v.allapotP(), TISZTIT + ' 40%');
  assert.deepEqual(v.letolt(), { felirat: 'Várj, készül… 40%', tilt: true });
  v.$('szLetolt').esemeny('click', { detail: 1 }); assert.equal(v.mentesek.length, 0);
  assert.equal(v.zarak, 1, 'a képernyő ébren');
  await v.lep(); assert.equal(v.renderek.length, 1, 'közben nem kódol');
  await szurve(v); await v.lep();
  assert.equal(v.renderek.length, 2);
  assert.equal(v.renderek[1].tiszta.sampleRate, 48000); assert.equal(v.renderek[1].tiszta.pcm.length, 6 * 48000);
  await kesz(v, 1, 'szurt');
  assert.deepEqual(v.letolt(), LETOLTES); assert.equal(v.allapot(), 'Kész');
  v.opc('zaj', 'ki'); await v.lep();
  assert.equal(v.renderek[2].tiszta, null, 'Ki: az eredeti hang');
  v.opc('zaj', 'be'); await nyugszik(); await v.lep();
  assert.deepEqual([v.teljes.length, v.tisztit.length], [1, 1], 'visszakapcsolva nem számol újra');
  assert.ok(v.renderek.at(-1).tiszta, 'a kész szűrt hang megy');
});

t('🛑 zajszűrés közben „Ki” vagy ↶: megszakad, a szűretlen videó azonnal letölthető; a késői eredmény nem számít', async () => {
  for (const all of [v => v.opc('zaj', 'ki'), v => v.$('szVissza').click()]) {
    const a = await zajos(); all(a); await nyugszik();   // még a kinyerés közben
    assert.deepEqual(a.letolt(), LETOLTES); assert.equal(a.allapot(), 'Kész');
    await kinyerve(a);
    assert.equal(a.tisztit.length, 0, 'a késve kinyert hangon már nem indul szűrés');
    const b = await zajos(); await kinyerve(b); b.nemAllLe = true; all(b); await nyugszik();
    assert.equal(b.tisztit[0].jel.aborted, true);
    assert.deepEqual(b.letolt(), LETOLTES);
    await szurve(b);
    assert.equal(b.$('szZajSzurt').disabled, true, 'az eldobott eredmény nem hallgatható');
    b.opc('zaj', 'be'); await nyugszik();
    assert.equal(b.teljes.length, 2, 'újra bekapcsolva elölről');
    assert.equal(b.letolt().tilt, true);
  }
});

t('♻️ Be → Ki → Be a kinyerés közben: ugyanazt a kinyerést várja meg (az nem állítható le), és egyszer szűr', async () => {
  const v = await zajos(); v.opc('zaj', 'ki'); v.opc('zaj', 'be'); await nyugszik();
  assert.equal(v.teljes.length, 1);
  await kinyerve(v);
  assert.equal(v.tisztit.length, 1);
  await szurve(v); await v.lep();
  assert.ok(v.renderek.at(-1).tiszta);
});

t('📂 új fájl zajszűrés közben és után: a régi szűrt hang nem kerül az új videóra', async () => {
  for (const meddig of ['kinyeres', 'szures', 'kesz']) {
    const v = await zajos(); v.nemAllLe = true;
    if (meddig !== 'kinyeres') await kinyerve(v);
    if (meddig === 'kesz') await szurve(v);
    await v.valaszt(fajl('uj.mp4'));
    if (meddig !== 'kinyeres') assert.equal(v.tisztit[0].jel.aborted, meddig === 'szures', meddig);
    v.hang[1].ok(beszed()); await nyugszik();
    if (meddig === 'kinyeres') await kinyerve(v); if (meddig === 'szures') await szurve(v);
    assert.equal(v.$('szZajSzurt').disabled, true, meddig);
    v.opc('zaj', 'be'); await nyugszik();
    assert.equal(v.teljes.at(-1).f.name, 'uj.mp4', meddig + ': az új fájl hangját szűri');
    assert.equal(v.letolt().tilt, true);
    await v.lep(); assert.equal(v.renderek.some(r => r.file.name === 'uj.mp4' && r.tiszta), false);
  }
});

t('📂 a régi fájl hangjának kinyerése még tart, amikor az újon bekapcsolják a Zajt: az új fájl hangja kell, nem a régié', async () => {
  const v = await zajos(); await v.valaszt(fajl('uj.mp4')); v.hang[1].ok(beszed()); await nyugszik();
  v.opc('zaj', 'be'); await nyugszik();
  assert.deepEqual(v.teljes.map(x => x.f.name), ['elso.mp4', 'uj.mp4']);
  await kinyerve(v, 0); assert.equal(v.tisztit.length, 0, 'a régi fájlé nem megy a szűrőbe');
  await kinyerve(v, 1); await szurve(v); await v.lep();
  assert.equal(v.renderek.at(-1).file.name, 'uj.mp4'); assert.ok(v.renderek.at(-1).tiszta);
});

t('🚫 a zajszűrés hibája: „Ki”-re áll vissza, szöveg az állapotsorban, azonnal letölthető; a ↶ ↷ nem kapcsolja vissza; a „Be” újrapróbál', async () => {
  const hibak = {
    'kinyerés': async v => { v.teljes[0].bukik(new Error('olvasás')); await nyugszik(); },
    'nincs 48 kHz-es hang': async v => { v.teljes[0].ok({ pcm: new Float32Array(9), hosszS: 6 }); await nyugszik(); },
    'néma kimenet': async v => { await kinyerve(v); v.tisztit[0].ok({ ok: false, pcm: null, miert: 'nema' }); await nyugszik(); },
    'kivétel': async v => { await kinyerve(v); v.tisztit[0].bukik(new Error('worklet')); await nyugszik(); }
  };
  const szoveg = { 'kinyerés': 'olvasás', 'nincs 48 kHz-es hang': 'NINCS_TELJES_HANG', 'néma kimenet': 'nema', 'kivétel': 'worklet' };
  for (const [nev, elront] of Object.entries(hibak)) {
    const v = await zajos();
    await figyelmeztetesek(['[szerkeszto] zajszűrés: ' + szoveg[nev]], () => elront(v));
    assert.equal(zajAll(v), 'ki', nev);
    assert.equal(v.allapot(), ZAJ_HIBA, nev);
    assert.deepEqual(v.letolt(), LETOLTES, nev + ': a szűretlen videó azonnal letölthető');
    assert.equal(v.$('szVissza').disabled, true, nev + ': a hibás bekapcsolás nem marad lépés');
    v.opc('zaj', 'be'); await nyugszik();
    assert.equal(v.teljes.length, 2, nev + ': újrapróbál');
    assert.equal(v.allapot(), TISZTIT, nev + ': a hibaszöveg eltűnik');
    await kinyerve(v, 1); await szurve(v, v.tisztit.length - 1); await v.lep();
    assert.ok(v.renderek.at(-1).tiszta, nev);
  }
  // más lépés is volt közben: az megmarad, a ↶ a Zajt nem hozza vissza
  const w = await zajos(); w.opc('csend', 'eros'); w.opc('eq', 'mely'); w.$('szVissza').click();
  await figyelmeztetesek(['[szerkeszto] zajszűrés: olvasás'], () => hibak['kinyerés'](w));
  assert.equal(w.ido.at(-1).cs.length, 3, 'az „Erős” megmaradt');
  for (const g of ['szElore', 'szVissza', 'szVissza']) { w.$(g).click(); await nyugszik(); assert.equal(zajAll(w), 'ki', g); }
  assert.equal(w.ido.at(-1).cs.length, 2); assert.equal(w.$('szVissza').disabled, true);
  assert.equal(w.teljes.length, 1, 'magától nem próbálja újra');
  assert.notEqual(w.allapot(), ZAJ_HIBA, 'a következő lépésnél a jelzés okafogyott');
});

t('🧵 egyszerre egy nehéz munka: zajszűrés és felismerés egymás után; a várakozó is indul, ha a futót kikapcsolják', async () => {
  const v = await indit();
  v.opc('zaj', 'be'); v.opc('felirat', 'beegetve');
  await v.valaszt(fajl('a.mp4')); v.hang[0].ok(beszed()); await nyugszik();
  assert.deepEqual([v.teljes.length, v.workerek.length], [1, 0], 'a rövidebb munka, a zajszűrés az első');
  await kinyerve(v); await szurve(v);
  assert.equal(v.workerek.length, 1, 'utána a felismerés');
  await v.lep(); assert.equal(v.renderek.length, 0, 'a kettő között sem kódol');
  await szoBe(v, 0); await v.lep();
  assert.ok(v.renderek[0].tiszta && v.renderek[0].sorok.length, 'mindkettő a fájlban');
  for (const vege of ['kesz', 'ki']) {
    const w = await feliratos(); w.opc('zaj', 'be'); await nyugszik();   // a futó felismerést nem szakítja meg
    assert.deepEqual([w.teljes.length, w.workerek[0].el], [0, true]);
    assert.equal(w.letolt().tilt, true);
    if (vege === 'kesz') await szoBe(w, 0); else { w.opc('felirat', 'ki'); await nyugszik(); }
    assert.equal(w.teljes.length, 1, vege + ': a zajszűrés elindul');
  }
  const s = await feliratos('srt'); s.opc('zaj', 'be'); await nyugszik(); halad(s, 0, 'atiras', 30);
  assert.deepEqual(s.letolt(), { felirat: 'Várj, készül… 30%', tilt: true }, '„Csak .srt”: a gomb azt mutatja, amire a zajszűrés vár');
  const z = await zajos(); z.opc('felirat', 'beegetve'); await nyugszik();
  assert.equal(z.workerek.length, 0); z.opc('zaj', 'ki'); await nyugszik();
  assert.equal(z.workerek.length, 1, 'a zajszűrés kikapcsolásakor a felismerés indul');
});

t('👂 meghallgatás: 5 s a lejátszófejtől, az eredeti és a szűrt; a videó és a másik részlet elhallgat; újra koppintva leáll', async () => {
  const v = await zajos(), er = v.$('szZajEredeti'), sz = v.$('szZajSzurt');
  assert.deepEqual([er.disabled, sz.disabled], [false, true], 'amíg nincs kész, a szűrt nem hallgatható');
  await kinyerve(v); await szurve(v);
  assert.equal(sz.disabled, false);
  jatszik(v); assert.equal(szol(v).length, 1);
  v.video.currentTime = 0.5; er.click();
  assert.equal(v.video.paused, true, 'a videó megáll');
  let h = szol(v);
  assert.deepEqual(h.map(x => [x.mi, x.hz, x.hossz]), [['puffer', 16000, 5]]);
  assert.equal(h[0].elso, beszed().pcm[8000], 'a fejtől indul');
  assert.equal(er.getAttribute('aria-pressed'), 'true');
  assert.ok(v.ctxk.every(c => c.state === 'running'), 'a hangkimenet él');
  v.video.currentTime = 5.9; sz.click();
  h = szol(v);
  assert.deepEqual(h.map(x => [x.hz, x.hossz, x.elso]), [[48000, 5, Math.fround(0.2)]], 'csak a szűrt szól; a végén is 5 s');
  assert.deepEqual([er, sz].map(g => g.getAttribute('aria-pressed')), ['false', 'true']);
  sz.click(); assert.equal(szol(v).length, 0); assert.equal(sz.getAttribute('aria-pressed'), 'false');
  er.click(); v.ctxk.flatMap(c => c.forrasok).filter(n => n.tipus === 'puffer' && n.fut).forEach(n => { n.fut = false; n.onended(); });
  assert.equal(er.getAttribute('aria-pressed'), 'false', 'a végén a gomb visszaáll');
});

t('🔕 a részletet a lejátszás, a ◫, a panelváltás, a lap becsukása, a lapváltás, az új fájl és az „Új fájl?” → Igen is leállítja: soha nem szól két hang', async () => {
  const okok = {
    'lejátszás': v => v.$('szPlay').click(),
    'a böngésző indítja': v => v.video.play(),
    '◫': v => v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 }),
    'panelváltás': v => v.$('szIkonsor').querySelector('[data-eszk="eq"]').click(),
    'a lap becsukása': v => v.$('szIkonsor').querySelector('[data-eszk="zaj"]').click(),
    'lapváltás': v => { document.visibilityState = 'hidden'; v.dok.visibilitychange.forEach(f => f()); },
    'új fájl': v => v.valaszt(fajl('b.mp4')),
    '„Új fájl?” → Igen (a választó nyílik)': v => { v.$('szUjFajl').click(); v.ker('[data-valasz="igen"]').click(); }
  };
  for (const [nev, ok] of Object.entries(okok)) for (const gomb of ['szZajEredeti', 'szZajSzurt']) {
    const v = await szurt({ mobil: true });
    v.$('szIkonsor').querySelector('[data-eszk="zaj"]').click();
    v.$(gomb).click(); assert.equal(szol(v).length, 1, nev);
    await ok(v); await nyugszik();
    const h = szol(v), kell = ['lejátszás', 'a böngésző indítja', '◫'].includes(nev) ? 1 : 0;
    assert.equal(h.length, kell, nev + ': ' + JSON.stringify(h));
    assert.equal(v.$(gomb).getAttribute('aria-pressed'), 'false', nev);
  }
});

t('🔊 a lejátszásban is az szól, ami a fájlba kerül: kész zajszűrésnél a szűrt hang az EQ-n át; ◫ alatt és „Ki”-nél az eredeti', async () => {
  const v = await szurt(), vid = v.video; v.opc('eq', 'mely');
  vid.currentTime = 1; jatszik(v);
  assert.deepEqual(szol(v).map(x => [x.mi, x.hz, x.tol, x.db]), [['puffer', 48000, 1, [4, 2, 0, -1, -2]]], 'egyetlen hang: a szűrt, a hangszínnel');
  vid.currentTime = 3; vid.esemeny('seeking'); vid.esemeny('seeked');
  assert.equal(szol(v)[0].tol, 3, 'ugrás után onnan szól, ahol a kép áll');
  v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 });
  assert.deepEqual(szol(v), [{ mi: 'video', db: [] }], '◫: az eredeti, szűrők nélkül');
  v.$('szElotte').esemeny('pointerup');
  assert.deepEqual(szol(v).map(x => [x.mi, x.db[0]]), [['puffer', 4]]);
  vid.pause(); assert.equal(szol(v).length, 0, 'a megállított videónál csend');
  jatszik(v); v.opc('zaj', 'ki');
  assert.deepEqual(szol(v), [{ mi: 'video', db: [4, 2, 0, -1, -2] }]);
  v.opc('eq', 'ki'); assert.deepEqual(szol(v), [{ mi: 'video', db: [0, 0, 0, 0, 0] }]);
  const w = await zajos(); jatszik(w); await kinyerve(w);   // lejátszás közben készül el: a ▶ koppintásán előkészített láncon vált át
  assert.equal(w.ctxk.length, 1, 'a ▶ már előkészítette');
  assert.deepEqual(szol(w).map(x => x.mi), ['video']); await szurve(w);
  assert.deepEqual(szol(w).map(x => x.mi), ['puffer']);
});

const CSEND5 = [0, 0, 0, 0, 0];
t('🤫 a hanglánc csak koppintásra épül fel: szigorú böngészőben (iPhone) a játszó videó egyik úton sem némul el', async () => {
  // Zaj „Be” játszó videónál → a szűrés vége → „Saját” első csúszkamozdulata → második fájl → ↶ lejátszás közben
  const v = await betoltve(); jatszik(v);
  assert.equal(v.ctxk.length, 0, 'beállítás nélkül nincs lánc');
  v.opc('zaj', 'be'); await nyugszik();
  assert.deepEqual([v.ctxk.length, v.ctxk[0].state], [1, 'running'], 'a „Be” koppintása előkészíti');
  assert.deepEqual(szol(v).map(x => x.mi), ['video'], 'a szűrés alatt az eredeti szól');
  await kinyerve(v); await szurve(v);
  assert.deepEqual(szol(v).map(x => x.mi), ['puffer'], 'a szűrés végén a szűrt');
  v.opc('zaj', 'ki'); v.opc('eq', 'sajat'); huz(v, 0, 5);
  assert.deepEqual(szol(v), [{ mi: 'video', db: [5, 0, 0, 0, 0] }]);
  elenged(v, 0); await v.valaszt(fajl('b.mp4')); v.hang[1].ok(beszed()); await nyugszik(); jatszik(v);
  assert.deepEqual(szol(v), [{ mi: 'video', db: CSEND5 }], 'második fájl');
  v.opc('eq', 'mely'); v.$('szVissza').click(); assert.deepEqual(szol(v), [{ mi: 'video', db: CSEND5 }], '↶');
  v.$('szElore').click(); assert.deepEqual(szol(v)[0].db, [4, 2, 0, -1, -2], '↷');
  assert.equal(v.ctxk.length, 1);
  // ↶ lejátszás közben, amikor még nincs lánc: a ↶ koppintása építi
  const u = await betoltve(); u.opc('eq', 'mely'); u.opc('eq', 'ki'); jatszik(u); assert.equal(u.ctxk.length, 0);
  u.$('szVissza').click(); assert.deepEqual(szol(u), [{ mi: 'video', db: [4, 2, 0, -1, -2] }]);
  // „Saját” választva, a csúszka `input`-ja már csak a kész láncot állítja
  const s = await betoltve(); jatszik(s); s.opc('eq', 'sajat'); assert.equal(s.ctxk.length, 1, 'a „Saját” koppintása építi, még 0 dB-nél');
  huz(s, 4, 3); assert.deepEqual(szol(s)[0].db, [0, 0, 0, 0, 3]);
});

t('🤫 gesztus nélküli úton (a böngésző indítja a videót) nincs hangkimenet és átirányítás; az eredeti szól, a következő koppintás bekapcsolja', async () => {
  const utak = {
    'a videó play-e': async v => { v.opc('eq', 'mely'); v.video.play(); },
    'a szűrés vége': async v => { v.opc('zaj', 'be'); await nyugszik(); v.video.play(); await kinyerve(v); await szurve(v); },
    'az első csúszkamozdulat': async v => { v.opc('eq', 'sajat'); v.video.play(); huz(v, 0, 5); elenged(v, 0); }
  };
  for (const [nev, ut] of Object.entries(utak)) {
    const v = await betoltve(); await ut(v); await nyugszik();
    assert.equal(v.ctxk.length, 0, nev + ': nincs hangkimenet');
    assert.deepEqual(szol(v), [{ mi: 'video', db: [] }], nev + ': a videó eredeti hangja szól');
    v.$('szSugo').click(); await nyugszik();   // bármelyik koppintás a szerkesztőben
    assert.equal(szol(v).length, 1, nev); assert.notDeepEqual(szol(v), [{ mi: 'video', db: [] }], nev + ': koppintás után a beállított hang');
  }
});

t('🤫 ha a hangkimenet a koppintásra sem indul el (vagy csak később), addig az eredeti hang szól; a következő koppintás újra próbálja', async () => {
  const v = await betoltve(); v.opc('eq', 'mely'); v.makacs = true; jatszik(v); await nyugszik();
  assert.ok(v.ctxk.length && v.ctxk[0].state === 'suspended');
  assert.deepEqual(szol(v), [{ mi: 'video', db: [] }], 'nem némul el');
  v.makacs = false; v.$('szSugo').click(); await nyugszik();
  assert.deepEqual(szol(v), [{ mi: 'video', db: [4, 2, 0, -1, -2] }]); assert.equal(v.ctxk.length, 1);
  // hívás közben a rendszer megszakítja: az első koppintás helyreállítja (nem kell hozzá külön ▶)
  v.ctxk[0].state = 'interrupted'; v.$('szSugo').click(); assert.equal(szol(v).length, 1);
  const w = await betoltve(); w.opc('eq', 'mely'); w.lassu = true; jatszik(w); await nyugszik();
  assert.deepEqual(szol(w), [{ mi: 'video', db: [] }], 'amíg indul');
  w.opc('eq', 'tiszta'); w.indulj(); await nyugszik();
  assert.deepEqual(szol(w), [{ mi: 'video', db: [-4, -1, 0, 3, 2] }], 'elindulva a legutóbbi beállítás');
});

const ELO_HANG = SZ.szerk.eloHang;
t('📢 ha az előnézet nem tudja a beállított hangot adni, az állapotsor kiírja; Ki, új fájl vagy sikeres lánc után eltűnik', async () => {
  assert.ok(ELO_HANG, 'van szöveg');
  for (const rossz of ['ctx', 'szuro', 'forras']) {
    const v = await betoltve(); v.rossz = rossz; v.opc('eq', 'mely'); await nyugszik();
    assert.notEqual(v.allapot(), ELO_HANG, rossz + ': álló videónál még nincs mit jelezni');
    await figyelmeztetesek(['[eq] élő hanglánc: ' + rossz], async () => { jatszik(v); await nyugszik(); });
    assert.equal(v.allapot(), ELO_HANG, rossz);
    assert.deepEqual(szol(v), [{ mi: 'video', db: [] }], rossz + ': az eredeti hang szól, nem csend');
    await v.lep(); assert.deepEqual(v.renderek.at(-1).extra.eq, [4, 2, 0, -1, -2], 'a fájl a beállított hangot kapja');
    await kesz(v, v.renderek.length - 1); assert.equal(v.allapot(), ELO_HANG); assert.deepEqual(v.letolt(), LETOLTES);
    v.opc('eq', 'ki'); assert.notEqual(v.allapot(), ELO_HANG, rossz + ': Ki');
    v.$('szVissza').click(); assert.equal(v.allapot(), ELO_HANG, rossz + ': ↶');
    await v.valaszt(fajl('b.mp4')); v.hang[1].ok(beszed()); await nyugszik();
    assert.ok(!v.allapot().includes(ELO_HANG), rossz + ': új fájl');
    v.opc('eq', 'tiszta'); assert.equal(v.allapot(), ELO_HANG, rossz + ': az új fájlnál is jelez');
    // „Új fájl?” → Igen → a választó Mégséje: a munka és vele a jelzés is marad (12-21, M1); a kiválasztott fájl alapállásban indul
    v.$('szUjFajl').click(); v.ker('[data-valasz="igen"]').click(); assert.equal(v.allapot(), ELO_HANG, rossz + ': Mégse után marad');
    await v.valaszt(fajl('c.mp4')); v.hang[2].ok(beszed()); await nyugszik();
    assert.ok(!v.allapot().includes(ELO_HANG), rossz + ': a kiválasztott új fájl hangszín nélkül indul');
    v.opc('eq', 'tiszta'); assert.equal(v.allapot(), ELO_HANG, rossz + ': a harmadik fájlnál is jelez');
  }
  // a szűrt hang nem fért a memóriába: az eredeti szól (a hangszínnel), szöveggel
  const p = await szurt(); p.opc('eq', 'mely'); p.rossz = 'puffer';
  await figyelmeztetesek(['[eq] a szűrt hang előnézete: puffer'], async () => { jatszik(p); await nyugszik(); });
  assert.equal(p.allapot(), ELO_HANG); assert.deepEqual(szol(p), [{ mi: 'video', db: [4, 2, 0, -1, -2] }]);
  p.opc('zaj', 'ki'); assert.notEqual(p.allapot(), ELO_HANG, 'a hangszín magában rendben szól');
  p.rossz = ''; p.opc('zaj', 'be'); await nyugszik();
  assert.notEqual(p.allapot(), ELO_HANG, 'újra próbálva sikerült'); assert.deepEqual(szol(p).map(x => x.mi), ['puffer']);
});

t('📢 a nem induló hangkimenetet csak lejátszás közben és 1 mp után jelzi (a rendes indulásnál nem villan fel); koppintásra helyreáll', async () => {
  const v = await betoltve(); v.opc('eq', 'mely'); v.makacs = true; jatszik(v); await nyugszik();
  assert.notEqual(v.allapot(), ELO_HANG, 'nem rögtön'); await v.lep(); assert.equal(v.allapot(), ELO_HANG);
  v.video.pause(); assert.notEqual(v.allapot(), ELO_HANG, 'álló videónál nincs mit hallani');
  jatszik(v); await v.lep(); assert.equal(v.allapot(), ELO_HANG);
  v.makacs = false; v.$('szSugo').click(); await nyugszik(); assert.notEqual(v.allapot(), ELO_HANG); assert.deepEqual(szol(v)[0].db, [4, 2, 0, -1, -2]);
  v.ctxk[0].state = 'interrupted'; v.ctxk[0].onstatechange(); await v.lep(); assert.equal(v.allapot(), ELO_HANG, 'lejátszás közben megszakadt');
  const b = await betoltve(); b.opc('eq', 'mely'); b.video.play(); await v.lep(); await b.lep();
  assert.equal(b.allapot(), ELO_HANG, 'a böngésző indította, gesztus nélkül'); b.$('szSugo').click(); await nyugszik(); assert.notEqual(b.allapot(), ELO_HANG);
  const w = await betoltve(); w.opc('eq', 'mely'); w.lassu = true; jatszik(w); w.indulj(); await w.lep(); assert.notEqual(w.allapot(), ELO_HANG, 'időben elindult');
  const k = await betoltve(); k.opc('zaj', 'be'); jatszik(k); await k.lep(); assert.notEqual(k.allapot(), ELO_HANG, 'a szűrés alatt nincs mihez eltérni');
});

// 12-21 (végső átnézés, I1): a createMediaElementSource VÉGLEGES — ha a lánc egyszer felépült, az elem hangja a Zaj és a Hangszín
// „Ki”-je mellett is csak a kontextuson át szól. iPhone-on hívás / appváltás / képernyőzár után a kontextus 'interrupted' vagy
// 'suspended'; a régi kód a koppintásnál a hangKell() miatt nem folytatta, és nem is jelzett → néma videó, csak az újratöltés segített.
t('🤫 megszakítás után a koppintás a Zaj és a Hangszín „Ki”-je mellett is folytatja a kész hangláncot; ha nem indul, az állapotsor szól', async () => {
  for (const allapot of ['interrupted', 'suspended']) {
    const v = await betoltve(); v.opc('eq', 'mely'); jatszik(v); await nyugszik();
    assert.deepEqual(szol(v), [{ mi: 'video', db: [4, 2, 0, -1, -2] }], allapot + ': a lánc felépült');
    v.opc('eq', 'ki'); assert.deepEqual(szol(v), [{ mi: 'video', db: CSEND5 }], allapot + ': „Ki”-nél is a láncon át szól');
    const ctx = v.ctxk[0], eredeti = ctx.resume.bind(ctx);
    let kert = 0; ctx.resume = () => { kert++; return eredeti(); };
    ctx.state = allapot; ctx.onstatechange();
    assert.deepEqual(szol(v), [], allapot + ': a rendszer elnémította');
    v.$('szSugo').click(); await nyugszik();   // bármelyik koppintás a szerkesztőben
    assert.equal(kert, 1, allapot + ': a koppintás folytatja a kontextust');
    assert.equal(ctx.state, 'running', allapot);
    assert.deepEqual(szol(v), [{ mi: 'video', db: CSEND5 }], allapot + ': újra szól');
    // a rendszer a videót is megállította: a ▶ koppintása (a play-esemény maga nem gesztus) is helyreállítja
    ctx.state = allapot; ctx.onstatechange(); v.video.pause();
    v.$('szPlay').click(); await nyugszik();
    assert.deepEqual(szol(v), [{ mi: 'video', db: CSEND5 }], allapot + ': a ▶ után szól');
    assert.equal(v.ctxk.length, 1, allapot + ': nem épül új hangkimenet');
  }
  // ha a kontextus a koppintásra sem indul: nem néma elakadás — 1 mp után az állapotsor kiírja; elindulva eltűnik
  const m = await betoltve(); m.opc('eq', 'mely'); jatszik(m); await nyugszik(); m.opc('eq', 'ki');
  m.makacs = true; m.ctxk[0].state = 'interrupted'; m.ctxk[0].onstatechange();
  m.$('szSugo').click(); await nyugszik();
  assert.notEqual(m.allapot(), ELO_HANG, 'nem rögtön'); await m.lep(); assert.equal(m.allapot(), ELO_HANG, 'lejátszás közben jelez');
  m.video.pause(); assert.notEqual(m.allapot(), ELO_HANG, 'álló videónál nincs mit hallani');
  jatszik(m); await m.lep(); assert.equal(m.allapot(), ELO_HANG);
  m.makacs = false; m.$('szSugo').click(); await nyugszik();
  assert.notEqual(m.allapot(), ELO_HANG, 'elindult'); assert.deepEqual(szol(m), [{ mi: 'video', db: CSEND5 }]);
  // lánc nélkül (soha nem kapcsolták be) továbbra sincs hangkimenet és jelzés: a videó magától szól
  const u = await betoltve(); jatszik(u); u.$('szSugo').click(); await u.lep();
  assert.equal(u.ctxk.length, 0); assert.notEqual(u.allapot(), ELO_HANG); assert.deepEqual(szol(u), [{ mi: 'video', db: [] }]);
});

t('📢 ha a hangszín a fájlból is kimaradt, nem ígéri, hogy a letöltött videóban benne lesz', async () => {
  const v = await betoltve(); v.rossz = 'forras'; v.opc('eq', 'mely');
  await figyelmeztetesek(['[eq] élő hanglánc: forras'], async () => jatszik(v));
  await v.lep(); v.renderek[0].extra.eqHiba('hiba'); await kesz(v, 0);
  assert.equal(v.allapot(), EQ_SZ.hibaHiba);
});

t('👂 ha a részlet nem játszható le, szöveg jelzi, a gomb nem marad benyomva; a következő próbálkozásnál és új fájlnál eltűnik', async () => {
  const HIBA = SZ.szerk.eszk.zaj.hallgatHiba; assert.ok(HIBA, 'van szöveg');
  for (const rossz of ['ctx', 'puffer']) {
    const v = await szurt(); v.rossz = rossz;
    await figyelmeztetesek(['[szerkeszto] részlet: ' + rossz], async () => v.$('szZajSzurt').click());
    assert.equal(v.allapot(), HIBA, rossz); assert.equal(v.$('szZajSzurt').getAttribute('aria-pressed'), 'false'); assert.equal(szol(v).length, 0);
    await nyugszik(); assert.ok(v.ctxk.every(c => c.state === 'suspended'), rossz + ': a sikertelen részlet után a hangkimenet nem marad ébren');
    v.rossz = ''; v.$('szZajSzurt').click();
    assert.notEqual(v.allapot(), HIBA, rossz + ': sikerült'); assert.equal(szol(v).length, 1);
    v.rossz = 'puffer'; await figyelmeztetesek(['[szerkeszto] részlet: puffer'], async () => v.$('szZajEredeti').click());
    assert.equal(v.allapot(), HIBA); assert.equal(szol(v).length, 0, 'a másik részlet sem szól tovább');
    v.rossz = ''; await v.valaszt(fajl('b.mp4')); assert.notEqual(v.allapot(), HIBA, 'új fájl');
  }
});

t('👂 a részlet: a végén a hangkimenet elalszik, újra koppintva felébred; ha nem indul el, a gomb visszaáll és szöveg jelzi', async () => {
  const HIBA = SZ.szerk.eszk.zaj.hallgatHiba, v = await szurt(), er = v.$('szZajEredeti'), sz = v.$('szZajSzurt');
  er.click(); const c = v.ctxk[0]; assert.equal(szol(v).length, 1);
  sz.click(); await nyugszik(); assert.equal(c.state, 'running', 'másik részletre váltva végig ébren'); assert.equal(szol(v).length, 1);
  sz.click(); await nyugszik(); assert.equal(c.state, 'suspended', 'csendben nem fut');
  er.click(); assert.equal(c.state, 'running'); assert.equal(szol(v).length, 1); await v.lep(); assert.notEqual(v.allapot(), HIBA); er.click(); await nyugszik();
  v.makacs = true; er.click(); assert.equal(er.getAttribute('aria-pressed'), 'true');
  await figyelmeztetesek(['[szerkeszto] részlet: a hangkimenet nem indult el'], () => v.lep()); assert.equal(v.allapot(), HIBA, 'nem indult el 1 mp alatt'); assert.equal(er.getAttribute('aria-pressed'), 'false');
  v.makacs = false; er.click(); assert.notEqual(v.allapot(), HIBA); assert.equal(szol(v).length, 1);
});

t('🔋 szünetben a videó hangkimenete is elalszik, a ▶ felébreszti', async () => {
  const v = await betoltve(); v.opc('eq', 'mely'); jatszik(v); await nyugszik(); const c = v.ctxk[0]; assert.equal(c.state, 'running');
  v.$('szPlay').click(); assert.equal(v.video.paused, true); await v.lep(); assert.equal(c.state, 'suspended'); assert.notEqual(v.allapot(), ELO_HANG);
  v.$('szPlay').click(); await nyugszik(); assert.equal(c.state, 'running'); assert.deepEqual(szol(v), [{ mi: 'video', db: [4, 2, 0, -1, -2] }]);
});

t('🎚️ hangszín élőben: álló videónál nincs hanglánc, a ▶ (vagy játszó videónál a választó) koppintása építi; azonnal hallatszik; a fájl ugyanazt kapja', async () => {
  const v = await betoltve();
  v.opc('eq', 'tiszta'); await nyugszik();
  assert.equal(v.ctxk.length, 0, 'lejátszás előtt nincs hangkimenet (a böngésző némán hagyná)');
  jatszik(v); await nyugszik();
  assert.equal(v.ctxk.length, 1); assert.equal(v.ctxk[0].state, 'running');
  assert.deepEqual(szol(v), [{ mi: 'video', db: [-4, -1, 0, 3, 2] }]);
  v.opc('eq', 'mely'); assert.deepEqual(szol(v)[0].db, [4, 2, 0, -1, -2], 'lejátszás közben azonnal');
  await v.lep(); assert.deepEqual(v.renderek.at(-1).extra.eq, [4, 2, 0, -1, -2]);
  v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 }); assert.deepEqual(szol(v)[0].db, []);
  v.$('szElotte').esemeny('pointerup'); assert.deepEqual(szol(v)[0].db, [4, 2, 0, -1, -2]);
  v.opc('eq', 'ki'); await nyugszik(); await v.lep(); assert.equal(v.renderek.at(-1).extra.eq, null);
  const u = await betoltve(); jatszik(u); assert.equal(u.ctxk.length, 0, 'hangszín nélkül nincs lánc, a videó magától szól');
  assert.equal(szol(u).length, 1);
  u.opc('eq', 'mely'); assert.deepEqual(szol(u), [{ mi: 'video', db: [4, 2, 0, -1, -2] }], 'lejátszás közben bekapcsolva');
});

t('📂 a második fájlnál is él a hangszín: ugyanaz a videóelem és hangkimenet, hiba nélkül; a ◫ nem ragad be', async () => {
  const v = await betoltve(), elso = v.video; v.opc('eq', 'mely'); jatszik(v);
  v.$('szElotte').esemeny('pointerdown', { button: 0, pointerId: 1 });
  await v.valaszt(fajl('masodik.mp4')); v.hang[1].ok(beszed()); await nyugszik();
  assert.equal(v.video, elso); assert.deepEqual([v.videok, v.url], [1, 1]);
  assert.equal(szol(v).length, 0);
  jatszik(v); assert.deepEqual(szol(v), [{ mi: 'video', db: [0, 0, 0, 0, 0] }], 'az új fájl alapállása: Ki');
  v.opc('eq', 'tiszta'); assert.deepEqual(szol(v), [{ mi: 'video', db: [-4, -1, 0, 3, 2] }]);
  assert.equal(v.ctxk.length, 1);
});

t('🎛️ „Saját”: húzás közben élőben szól és látszik a dB, de nincs lépés és kódolás; elengedve EGY lépés, amit egy ↶ visszavon', async () => {
  const v = await betoltve(); await v.lep(); await kesz(v, 0); jatszik(v);
  assert.equal(v.$('szEqSajat').hidden, true);
  v.opc('eq', 'sajat');
  assert.equal(v.$('szEqSajat').hidden, false);
  assert.deepEqual(dbSzoveg(v), ['0 dB', '0 dB', '0 dB', '0 dB', '0 dB']);
  assert.deepEqual(v.letolt(), LETOLTES, 'csupa 0 dB = „Ki”: nem kódol újra');
  huz(v, 0, 3, 5, 8);
  assert.deepEqual(szol(v)[0].db, [8, 0, 0, 0, 0], 'élőben');
  assert.equal(dbSzoveg(v)[0], '+8 dB'); assert.equal(csuszka(v, 0).getAttribute('aria-valuetext'), '+8 dB');
  await v.lep(); assert.equal(v.renderek.length, 1, 'húzás közben nincs kódolás');
  elenged(v, 0); await v.lep();
  assert.equal(v.renderek.length, 2); assert.deepEqual(v.renderek[1].extra.eq, [8, 0, 0, 0, 0]);
  huz(v, 4, -2, -12); elenged(v, 4);
  assert.equal(dbSzoveg(v)[4], '−12 dB'); assert.deepEqual(szol(v)[0].db, [8, 0, 0, 0, -12]);
  v.$('szVissza').click();
  assert.deepEqual([dbSzoveg(v)[4], String(csuszka(v, 4).value), szol(v)[0].db[4]], ['0 dB', '0', 0], 'egy ↶ az egész húzást');
  v.$('szVissza').click(); assert.deepEqual(szol(v)[0].db, [0, 0, 0, 0, 0]);
  assert.equal(v.$('szEqSajat').hidden, false, 'a „Saját” választása külön lépés');
  v.$('szVissza').click(); assert.equal(v.$('szEqSajat').hidden, true);
});

t('🎛️ húzás közben más munka vége nem ugrasztja vissza a csúszkát; a Letöltés előbb lezárja a húzást; visszahúzva nincs lépés', async () => {
  const v = await zajos(); v.opc('eq', 'sajat'); jatszik(v); huz(v, 1, 6);
  await kinyerve(v); await szurve(v);   // a zajszűrés a húzás közben ér véget
  assert.equal(String(csuszka(v, 1).value), '6'); assert.equal(szol(v)[0].db[1], 6);
  elenged(v, 1); await v.lep(); await kesz(v, v.renderek.length - 1);
  assert.deepEqual(v.letolt(), LETOLTES);
  huz(v, 2, 9); v.$('szLetolt').click();
  assert.equal(v.mentesek.length, 0, 'a régi hangszínű fájl nem megy ki'); assert.equal(v.letolt().tilt, true);
  await v.lep(); assert.deepEqual(v.renderek.at(-1).extra.eq, [0, 6, 9, 0, 0]);
  huz(v, 3, 5, 0);   // visszahúzva az eredetire: a böngésző ilyenkor `change`-et sem küld
  v.$('szVissza').click();
  assert.deepEqual(dbSzoveg(v), ['0 dB', '+6 dB', '0 dB', '0 dB', '0 dB'], 'a ↶ a 9 dB-t vonja vissza, nem egy üres lépést');
});

t('⚠️ ha a kódoló a hangszínt kihagyta, a kész fájl mellett szöveg jelzi; más beállításnál eltűnik; az elavult kódolásé nem számít', async () => {
  for (const [ok, szoveg] of [['hiba', EQ_SZ.hibaHiba]]) {
    const v = await betoltve(); await v.lep(); await kesz(v, 0);
    v.opc('eq', 'mely'); await v.lep();
    v.renderek[1].extra.eqHiba(ok); await kesz(v, 1);
    assert.equal(v.allapot(), szoveg); assert.deepEqual(v.letolt(), LETOLTES);
    v.opc('eq', 'ki'); assert.notEqual(v.allapot(), szoveg);
    v.$('szVissza').click(); assert.equal(v.allapot(), szoveg, 'visszalépve ugyanarra a fájlra újra látszik');
    v.opc('eq', 'tiszta'); await v.lep(); v.nemAllLe = true; v.opc('eq', 'mely');
    v.renderek[2].extra.eqHiba(ok); await kesz(v, 2); await v.lep(); await kesz(v, v.renderek.length - 1);
    assert.equal(v.allapot(), 'Kész', 'az elavult kódolás jelzése nem ragad át');
  }
});

t('🔇 hang nélküli videó: a Zaj nem indít semmit, a videó letölthető, a meghallgató gombok tiltva', async () => {
  const v = await indit();
  await v.valaszt(fajl('nema.mp4')); v.hang[0].ok({ pcm: new Float32Array(0), sampleRate: 16000, hosszS: 6 }); await nyugszik();
  v.opc('zaj', 'be'); await v.lep();
  assert.equal(v.teljes.length, 0); await kesz(v, 0);
  assert.deepEqual(v.letolt(), LETOLTES);
  assert.deepEqual(['szZajEredeti', 'szZajSzurt'].map(id => v.$(id).disabled), [true, true]);
});

t('🎚️ forráskód: az eqElo egyetlen helyen, az elonezet.js-ben jön létre; a szerkeszto.js 600 sor alatt', () => {
  assert.equal(V.split('eqElo(').length - 1, 1); assert.ok(/= eqElo\(/.test(kodja(ELO)));
  assert.ok(VEZ.split('\n').length < 600, String(VEZ.split('\n').length));
});

/** A VALÓDI idősáv egymagában: `n` = a hívásai sorban ['ugras'|'vagasValt'|…, ...argumentumok]. */
async function idosavval(ad = {}) {
  const idok = [], kepkockak = [];
  globalThis.document = { head: new Elem('head'), getElementById: () => null, createElement: tag => new Elem(tag) };
  globalThis.setTimeout = (f, ms) => idok.push({ f, ms });
  globalThis.clearTimeout = id => { if (id) idok[id - 1].f = null; };
  globalThis.requestAnimationFrame = f => kepkockak.push(f);
  peldany++;
  const { idosavLetrehoz } = await import(adat(IDO.replace(/'\.\/(szerkeszto-[a-z]+\.js)'/g, (m, f) => JSON.stringify(corebol(f))).replace("'./mag.js'", JSON.stringify(corebol('videovago-mag.js')))));
  const gy = new Elem('div'), n = [], T = SZ.szerk;
  const cb = Object.fromEntries(['ugras', 'vagasValt', 'szoKattint', 'kijelol', 'mozgat', 'torol', 'meretezve'].map(k => [k, (...x) => n.push([k, ...x.map(y => (typeof y === 'number' ? Math.round(y * 10) / 10 : y))])]));
  const nagyito = { ki: new Elem('button'), be: new Elem('button'), csuszka: new Elem('input') };
  const s = idosavLetrehoz(gy, cb, Object.assign({ felirat: 'Felirat', zene: 'Zene', ures: '' }, T.csik, T.ido), nagyito);
  const a = Object.assign({ hosszS: 44, darabok: [drb('d0', 0, 44)], kijelolt: null, huzhato: true, cs: [], hullam: [0, 0.5, 1], szavak: [], mobil: false, kepek: new Map(), zene: [] }, ad);
  s.frissit(a);
  const ter = gy.querySelector('.ids-ter'), reszek = () => gy.querySelectorAll('.ids-darab');
  const mutato = (elem, tipus, x, m = {}) => elem.esemeny(tipus, Object.assign({ pointerId: 1, clientX: x, clientY: 0, button: 0, buttons: tipus === 'pointerup' ? 0 : 1 }, m));
  return { gy, n, s, a, nagyito, ter, reszek, mutato, idok, kepkockak, ki: () => n.splice(0), gorgo: gy.querySelector('.ids-gorgo') };
}

t('⏱️ idősáv: a csík felolvasható gomb, koppintásra szól, az elem megmarad; húzás = ugrás, nem koppintás; billentyűk; szavak', async () => {
  const cs = [{ start: 12.3, end: 12.9 }, { start: 20, end: 30 }];
  const { gy, s, a, ter, ki, reszek } = await idosavval({ cs });
  const gombok = () => gy.querySelectorAll('button');
  assert.equal(gombok().length, 2);
  const elso = gombok()[0];
  assert.equal(elso.getAttribute('aria-label'), '0:12–0:13 kivágva — koppints, ha maradjon');
  assert.ok(parseFloat(elso.style.width) >= 44, 'ujjnyi célterület');
  elso.click();
  assert.deepEqual(ki(), [['vagasValt', 0, 0]]);
  s.frissit(Object.assign({}, a, { darabok: [drb('d0', 0, 44, [0])] }));
  assert.equal(gombok()[0], elso, 'ugyanaz az elem (a billentyűzet-fókusz nem vész el)');
  assert.ok(/megtartva/.test(elso.getAttribute('aria-label')));
  ter.esemeny('click', { detail: 1, clientX: 50 });
  assert.deepEqual(ki(), [['ugras', 0, 5]]);
  reszek()[0].esemeny('click', { detail: 1, clientX: 50 });
  assert.deepEqual(ki(), [['kijelol', 0], ['ugras', 0, 5]], 'a darabra koppintás kijelöl ÉS odaugrik');
  // egyetlen darabnál nincs mit rendezni: a húzás a lejátszófejet viszi, mint eddig
  elso.esemeny('pointerdown', { pointerId: 1, clientX: 120, button: 0 });
  ter.esemeny('pointermove', { pointerId: 1, clientX: 200, buttons: 1 });
  ter.esemeny('pointerup', { pointerId: 1, clientX: 200 });
  assert.deepEqual(ki(), [['ugras', 0, 20]]);
  elso.esemeny('click', { detail: 1, clientX: 200 });
  assert.equal(ki().length, 0, 'húzás után a kattintás nem vált vágást');
  // 🐛 12-19 (átnézés, Chrome-ban: 3,99 s → 10,81 s): a sávon KÍVÜL elengedett gomb után nincs pointerup → a puszta egérmozgás tekert
  elso.esemeny('pointerdown', { pointerId: 1, clientX: 120, button: 0 });
  ter.esemeny('pointermove', { pointerId: 1, clientX: 122, buttons: 1 });   // 6 px alatt: még nincs capture, kint engedi el
  ter.esemeny('pointermove', { pointerId: 1, clientX: 200, buttons: 0 });
  ter.esemeny('pointermove', { pointerId: 1, clientX: 300, buttons: 1 });   // és egy máshol kezdett húzás sem folytatja
  assert.deepEqual(ki(), [], 'lenyomott gomb nélkül nem teker');
  s.fej(0, 22);
  const fej = gy.querySelector('.ids-fej');
  assert.equal(fej.style.left, '50%');
  assert.equal(fej.getAttribute('aria-valuetext'), '0:22');
  fej.esemeny('keydown', { key: 'ArrowRight' });
  assert.deepEqual(ki(), [['ugras', 0, 23, true]]);
  s.frissit(Object.assign({}, a, { szavak: [{ id: 7, w: 'helló', start: 5, end: 6 }, { id: 8, w: 'világ', start: 6, end: 7 }] }));
  elso.esemeny('pointerdown', { pointerId: 2, clientX: 66, button: 0 }); ter.esemeny('pointerup', { pointerId: 2, clientX: 66 });
  gy.querySelector('.ids-sor--felirat').esemeny('click', { detail: 1, clientX: 66 });
  assert.deepEqual(ki(), [['szoKattint', 8]]);
  s.frissit(Object.assign({}, a, { hosszS: 0, darabok: [drb('d0', 0, 0)], mobil: true }));
  assert.equal(gombok().length, 0);
  assert.equal(reszek().length, 0, 'fájl nélkül nincs darab');
});

// ===== 🎨 dizájn-kör 2 (2026-12-27): a user a mintarajzra: „kezdheted az új kinézetet a mintarajz szerint” =====
const MONDATOK = 'Hi everyone, welcome back to my kitchen. Today I will show you three ways.'.split(' ').map((w, i) => ({ id: i, w, start: i * 0.4 + (i > 6 ? 5 : 0), end: i * 0.4 + 0.38 + (i > 6 ? 5 : 0) }));

t('💬 az idősáv felirata kis nagyításnál egész mondat (nem töredék), nagyítva szavanként; az elhangzó sárga, egyszerre egy', async () => {
  const { gy, s, a, nagyito, n } = await idosavval({ szavak: MONDATOK });
  const doboz = () => gy.querySelectorAll('.ids-szo'), sarga = () => doboz().filter(e => e.hasAttribute('data-most')).map(e => e.textContent);
  assert.deepEqual(doboz().map(e => e.textContent), ['Hi everyone, welcome back to my kitchen.', 'Today I will show you three ways.']);
  assert.ok(doboz().every(e => /ids-szo--sor/.test(e.className)));
  s.fej(0, 1); assert.deepEqual(sarga(), ['Hi everyone, welcome back to my kitchen.']);
  s.fej(0, 5); assert.deepEqual(sarga(), [], 'szünetben nincs sárga');
  s.fej(0, 8); assert.deepEqual(sarga(), ['Today I will show you three ways.']);
  nagyito.csuszka.value = '100'; nagyito.csuszka.esemeny('input');
  assert.deepEqual(n.splice(0), [['meretezve']], 'friss bélyegképeket kér'); s.frissit(Object.assign({}, a));
  assert.equal(doboz().length, MONDATOK.length, 'nagyítva szavanként');
  assert.ok(sarga().length <= 1, 'újrarajzolás után is legfeljebb egy');
  s.fej(0, 0.9); assert.deepEqual(sarga(), ['welcome']);
});

t('💬 a mondat nem nyúlik át másik darabba, és az apró mondat-töredék az előzőhöz olvad', async () => {
  const { gy, s, a } = await idosavval({ szavak: MONDATOK, darabok: [drb('a', 0, 1.19), drb('b', 1.19, 44)] });
  assert.deepEqual(gy.querySelectorAll('.ids-szo').map(e => e.textContent), ['Hi everyone, welcome', 'back to my kitchen.', 'Today I will show you three ways.']);
  const apro = [{ id: 1, w: 'Ez itt egy hosszabb mondat.', start: 0, end: 9 }, { id: 2, w: 'Igen, persze, hogyne.', start: 9.1, end: 9.6 }];
  s.frissit(Object.assign({}, a, { szavak: apro }));
  assert.deepEqual(gy.querySelectorAll('.ids-szo').map(e => e.textContent), ['Ez itt egy hosszabb mondat. Igen, persze, hogyne.']);
});

t('🔍 idősáv-nagyítás: a két gomb és a csúszka együtt jár, a széleken tilt; a piros vonal a helyén marad; új fájlnál és telefonon 1×', async () => {
  const { s, a, nagyito: g, n, gorgo, ter } = await idosavval({});
  const alap = s.szel(a.darabok), frissul = () => { assert.deepEqual(n.splice(0), [['meretezve']]); };
  assert.deepEqual([g.ki.disabled, g.be.disabled], [true, false]);
  // a valódi hívás meretezve → frissit; itt a cb-t kézzel kötjük vissza
  const push = n.push.bind(n); n.push = (x) => { push(x); if (x[0] === 'meretezve') s.frissit(Object.assign({}, a)); return n.length; };
  s.fej(0, 22); g.be.click(); frissul();
  assert.equal(s.szel(a.darabok), Math.round(alap * 1.6)); assert.equal(g.ki.disabled, false); assert.ok(Number(g.csuszka.value) > 0);
  assert.ok(Math.abs(gorgo.scrollLeft - (alap * 1.6 / 2 - alap / 2)) <= 1, 'a fej a képernyőn nem mozdul');
  for (let i = 0; i < 8; i++) g.be.click();
  n.splice(0); assert.equal(s.szel(a.darabok), alap * 12); assert.deepEqual([g.be.disabled, g.csuszka.value], [true, '100']);
  g.ki.click(); n.splice(0); assert.equal(g.be.disabled, false);
  assert.equal(ter.style.width, s.szel(a.darabok) + 'px');
  s.frissit(Object.assign({}, a, { mobil: true })); assert.equal(s.szel(a.darabok), alap, 'telefonon nincs nagyítás');
  s.frissit(Object.assign({}, a, { hosszS: 0, darabok: [drb('d0', 0, 0)] })); assert.deepEqual([g.csuszka.value, g.ki.disabled], ['0', true], 'új fájl: újra az egész');
});

t('📱 a panel fejében lévő nyíl bezárja a lapot, és a fókusz az eszköz ikonjára kerül', async () => {
  const v = await betoltve(), ikon = v.$('szIkonsor').querySelector('[data-eszk="eq"]');
  ikon.click(); assert.equal(v.$('szPanel').dataset.lap, 'nyitott');
  v.$('szPanel').querySelector('[data-panel="eq"]').querySelector('[data-lapzar]').click();
  assert.equal(v.$('szPanel').dataset.lap, 'zart'); assert.equal(document.activeElement, ikon);
});

t('📍 idősáv darabokkal: mindhárom sor, a fej és a nyilak UGYANAZON a tengelyen; a darab neve sorszám + hossz; a másolat csendje külön', async () => {
  // tengely: b [20–40] = 0–20 · a [0–10] = 20–30 · c = a másolata = 30–40
  const darabok = [drb('b', 20, 40), drb('a', 0, 10), drb('c', 0, 10, [0])];
  const { gy, s, ki, reszek } = await idosavval({ darabok, cs: [{ start: 4, end: 6 }, { start: 30, end: 32 }], kijelolt: 1,
    szavak: [{ id: 1, w: 'elso', start: 1, end: 2 }, { id: 2, w: 'kesobb', start: 25, end: 26 }, { id: 3, w: 'torolt', start: 12, end: 13 }] });
  assert.deepEqual(reszek().map(e => e.getAttribute('aria-label')), ['1. rész, 0:20', '2. rész, 0:10', '3. rész, 0:10']);
  assert.deepEqual(reszek().map(e => e.getAttribute('aria-selected')), ['false', 'true', 'false']);
  assert.ok(reszek().every(e => e.getAttribute('tabindex') === '0' && e.getAttribute('role') === 'gridcell'));
  assert.deepEqual(reszek().map(e => [e.style.left, e.style.width]), [['0%', '50%'], ['50%', '25%'], ['75%', '25%']]);
  assert.deepEqual(gy.querySelectorAll('.ids-hang').map(e => [e.style.left, e.style.width]), [['0%', '50%'], ['50%', '25%'], ['75%', '25%']], 'a hangsáv szeletei a darabok alatt');
  assert.deepEqual(gy.querySelectorAll('.ids-szo').map(e => [e.textContent, e.style.left]), [['kesobb', '12.5%'], ['elso', '52.5%'], ['elso', '77.5%']], 'a szó mindkét példányban; a kimaradt részé nincs');
  assert.deepEqual(gy.querySelectorAll('.ids-arny').map(e => e.style.left), ['25%', '60%'], 'a másolatban visszatett csend nem halványít');
  const g = gy.querySelectorAll('.ids-vag');
  assert.deepEqual(g.map(x => x.getAttribute('aria-label').slice(0, 21)), ['0:10–0:12 kivágva — k', '0:24–0:26 kivágva — k', '0:34–0:36 megtartva —']);
  assert.deepEqual(g.map(x => /kijelöld/.test(x.getAttribute('aria-label'))), [true, false, true], 'a neve azt mondja, ami történik');
  g[1].click(); assert.deepEqual(ki(), [['vagasValt', 1, 0]], 'a kijelölt darabé vált');
  g[2].click(); g[0].click(); assert.deepEqual(ki(), [['kijelol', 2], ['kijelol', 0]], 'a többi előbb kijelöl');
  const fej = gy.querySelector('.ids-fej');
  s.fej(1, 5); assert.equal(fej.style.left, '62.5%');
  s.fej(2, 5); assert.equal(fej.style.left, '87.5%', 'ugyanaz a forrásidő a másolatban');
  assert.equal(fej.getAttribute('aria-valuetext'), '0:35');
  fej.esemeny('keydown', { key: 'PageDown' }); fej.esemeny('keydown', { key: 'Home' }); fej.esemeny('keydown', { key: 'End' });
  s.fej(1, 0.5); fej.esemeny('keydown', { key: 'ArrowLeft' });
  assert.deepEqual(ki(), [['ugras', 2, 0, true], ['ugras', 0, 20, true], ['ugras', 2, 10, true], ['ugras', 0, 39.5, true]], 'a nyilak a tengelyen lépnek, darabhatáron át');
});

t('👆 rövid, csendes darab (46 px, a csík célterülete 44): az 1. koppintás kijelöl, a 2. vált; billentyűzettel is; egy darabnál azonnal vált', async () => {
  const darabok = [drb('a', 0, 28), drb('b', 28, 30), drb('c', 30, 60)];
  const v = await idosavval({ mobil: true, hosszS: 60, darabok, cs: [{ start: 28.6, end: 29.3 }] }), g = v.gy.querySelector('.ids-vag');
  assert.ok(parseFloat(g.style.width) >= 44);
  for (const detail of [1, 0]) {
    v.s.frissit(v.a);
    assert.match(g.getAttribute('aria-label'), /kivágva — koppints, hogy kijelöld a részt$/); assert.equal(g.getAttribute('title'), g.getAttribute('aria-label'));
    g.esemeny('click', { detail }); assert.deepEqual(v.ki(), [['kijelol', 1]]);
    v.s.frissit(Object.assign({}, v.a, { kijelolt: 1 }));
    assert.match(g.getAttribute('aria-label'), /ha maradjon$/);
    g.esemeny('click', { detail }); assert.deepEqual(v.ki(), [['vagasValt', 1, 0]]);
  }
});

t('👆 a csík mellé szánt koppintás a fejé: csak a látható rész (keskeny csíknál 24 px) vált; a kinyúló célterület a fejet viszi, másik darabon ki is jelöl', async () => {
  // 440 px = 44 s → 10 px / mp; csík: 20–20,5 s = 5 px széles, a gomb 44 px (180,5–224,5), a közepe 202,5
  const cs = [{ start: 20, end: 20.5 }, { start: 30, end: 34 }, { start: 0, end: 0.4 }], v = await idosavval({ mobil: true, cs });
  const teljes = x => { x.gorgo.clientWidth = 452; x.s.frissit(x.a); };   // a szegéllyel együtt: a tengely így pontosan 440 px
  teljes(v);
  const g = v.gy.querySelectorAll('.ids-vag'), kopp = (e, x, detail = 1) => { e.esemeny('click', { detail, clientX: x }); return v.ki(); };
  assert.ok(parseFloat(g[0].style.width) >= 44);
  for (const x of [191, 202, 214]) assert.deepEqual(kopp(g[0], x), [['vagasValt', 0, 0]], 'a keskeny csíkon ' + x);
  for (const x of [183, 222]) assert.deepEqual(kopp(g[0], x), [['kijelol', 0], ['ugras', 0, x / 10]], 'mellette ' + x);
  assert.deepEqual(kopp(g[0], 0, 0), [['vagasValt', 0, 0]], 'billentyűről mindig vált');
  assert.deepEqual(kopp(g[1], 339), [['vagasValt', 0, 1]]);
  assert.deepEqual(kopp(g[2], 22), [['vagasValt', 0, 2]], 'a szélső csík gombjának KÖZEPE is vált (a felolvasó oda koppint)');
  const w = await idosavval({ hosszS: 44, darabok: [drb('a', 0, 10), drb('b', 10, 44)], kijelolt: 0, cs: [cs[0]] }); teljes(w); const h = w.gy.querySelector('.ids-vag');
  h.esemeny('click', { detail: 1, clientX: 202 }); assert.deepEqual(w.ki(), [['kijelol', 1]], 'nem kijelölt darab csíkján az első koppintás kijelöl');
  h.esemeny('click', { detail: 1, clientX: 222 }); assert.deepEqual(w.ki(), [['kijelol', 1], ['ugras', 1, 22.2]]);
  // húzás után a kinyúló rész kattintása sem számít koppintásnak
  v.mutato(g[0], 'pointerdown', 183); v.mutato(v.ter, 'pointermove', 222); v.mutato(v.ter, 'pointerup', 222); v.ki();
  assert.deepEqual(kopp(g[0], 222), []);
});

const NYUJTOTT = { mobil: true, hosszS: 60, darabok: [drb('a', 0, 28), drb('b', 28, 30), drb('c', 30, 60)] };   // 1380 px a 440 px-es ablakban
t('🖐️ lejátszás közben a kézzel görgetett csík ott marad; pár mp nyugalom, ugrás vagy nagyítás-váltás után megint a fejet követi', async () => {
  const v = await idosavval(NYUJTOTT), g = v.gorgo, kez = x => { g.scrollLeft = x; g.esemeny('scroll'); };
  v.s.fej(0, 1); v.s.fej(0, 1.1); g.scrollLeft = 0; g.esemeny('scroll');
  kez(800); v.s.fej(0, 1.2); v.s.fej(0, 1.3); assert.equal(g.scrollLeft, 800, 'nem rántja vissza');
  const ora = v.idok.at(-1); assert.ok(ora.f && ora.ms >= 2000 && ora.ms <= 6000, 'később újra követ');
  kez(850); assert.equal(ora.f, null, 'amíg görget, az óra újraindul');
  v.idok.at(-1).f(); v.s.fej(0, 1.4); assert.ok(g.scrollLeft < 50, 'nyugalom után a fejhez áll: ' + g.scrollLeft);
  g.esemeny('scroll'); v.s.fej(2, 58); assert.ok(g.scrollLeft > 700, 'a saját görgetése nem számít kézinek');
  kez(0); v.gy.querySelector('.ids-fej').esemeny('keydown', { key: 'ArrowLeft' }); v.s.fej(2, 57); assert.ok(g.scrollLeft > 700, 'ugrás után azonnal követ');
  kez(0); v.s.frissit(Object.assign({}, v.a, { darabok: [drb('a', 0, 28), drb('b', 28, 29), drb('e', 29, 30), drb('c', 30, 60)] })); assert.ok(g.scrollLeft > 1000, 'nagyítás-váltásnál a fejhez áll');
  kez(0); v.s.lattat(3, false); assert.ok(g.scrollLeft > 700, 'a kért darab mindig odagörget');
});

t('⏩ a széles csíkon a szélső görgetés arányosan gyorsabb: a végétől az elejéig pár mp', async () => {
  const kockak = async (T, a, b) => {
    const v = await idosavval({ mobil: true, hosszS: T, darabok: [drb('a', 0, a), drb('b', a, b), drb('c', b, T)] }), szel = parseFloat(v.ter.style.width);
    v.gorgo.scrollLeft = szel - 440; const ujj = { pointerType: 'touch' }, C = v.reszek()[2];
    v.mutato(C, 'pointerdown', 300, ujj); v.idok.at(-1).f(); v.mutato(v.ter, 'pointermove', 1, ujj);
    let n = 0; while (v.gorgo.scrollLeft > 0 && n < 5000) { v.kepkockak.shift()(); n++; } return [szel, n];
  };
  const [szeles, n] = await kockak(300, 100, 101); assert.ok(szeles > 13000 && n / 60 <= 5, szeles + ' px: ' + n / 60 + ' mp');
  const [keskeny, m] = await kockak(60, 28, 30); assert.ok(m / 60 > 0.8, keskeny + ' px: a rövid csíkon marad a régi, követhető tempó: ' + m / 60);
});

t('🧲 egy darabnál a hossz pontosítása (elemzés vége) nem szakítja meg a fej húzását; új fájl és a darab-húzás igen', async () => {
  const v = await idosavval(); v.mutato(v.ter, 'pointerdown', 10); v.mutato(v.ter, 'pointermove', 100); v.ki();
  v.s.frissit(Object.assign({}, v.a, { hosszS: 44.05, darabok: [drb('d0', 0, 44.05)] }));
  v.mutato(v.ter, 'pointermove', 220); assert.deepEqual(v.ki(), [['ugras', 0, 22]]);
  v.s.frissit(Object.assign({}, v.a, { hosszS: 0, darabok: [drb('d0', 0, 0)] })); v.s.frissit(v.a);
  v.mutato(v.ter, 'pointermove', 300); assert.deepEqual(v.ki(), [], 'új fájl');
});

t('🖼️ átméretezéskor a csík szól, hogy más számú bélyegkép kell (különben szétnyúlnak); ha a szélesség nem változott, nem', async () => {
  const RO = globalThis.ResizeObserver; let szol; globalThis.ResizeObserver = class { constructor(f) { szol = f; } observe() {} };
  try {
    const v = await idosavval(); szol(); assert.deepEqual(v.ki(), []);
    v.gorgo.clientWidth = 900; szol(); assert.deepEqual(v.ki(), [['meretezve']]);
  } finally { globalThis.ResizeObserver = RO; }
  assert.ok(/meretezve: idosavFrissit/.test(VEZ), 'a vezérlő újra kéri a képeket');
});

t('📏 hosszú videó rövid darabja is ≥ 44 px; a tengely legfeljebb 16 384 px, a rajzvásznak együtt sem nagyobbak', async () => {
  for (const [T, d] of [[180, 1], [180, 2], [300, 1], [600, 2]]) {
    const v = await idosavval({ hosszS: T, darabok: [drb('a', 0, 100), drb('b', 100, 100 + d), drb('c', 100 + d, T)] });
    const szel = parseFloat(v.ter.style.width); assert.ok(szel * d / T >= 44, T + '/' + d + ': ' + szel * d / T);
  }
  globalThis.devicePixelRatio = 2;
  try {
    const v = await idosavval({ hosszS: 3600, darabok: [drb('a', 0, 3599), drb('b', 3599, 3600)] });
    assert.equal(parseFloat(v.ter.style.width), 16384);
    const w = v.gy.querySelectorAll('canvas').map(c => c.width); assert.ok(w[0] > 15000 && w.reduce((x, y) => x + y) <= 16385, String(w));
  } finally { delete globalThis.devicePixelRatio; }
});

t('✌️ a második ujj felengedése vagy megszakítása nem fejezi be a húzást', async () => {
  const v = await idosavval({ hosszS: 40, darabok: [drb('a', 0, 20), drb('b', 20, 40)] }), B = v.reszek()[1];
  v.mutato(B, 'pointerdown', 400); v.mutato(v.ter, 'pointermove', 20);
  for (const e of ['pointerup', 'pointercancel']) v.mutato(v.ter, e, 200, { pointerId: 2 });
  v.mutato(v.ter, 'pointermove', 200, { pointerId: 2, buttons: 0 });
  assert.ok(B.hasAttribute('data-fogva')); assert.deepEqual(v.ki(), []);
  v.mutato(v.ter, 'pointerup', 20); assert.deepEqual(v.ki(), [['mozgat', 1, 0]]);
});

t('🧯 ha a lenyomás után, a húzás előtt változnak a darabok (pl. Delete), a mozdítás nem dob és nem mozgat', async () => {
  const uj = () => idosavval({ hosszS: 40, darabok: [drb('a', 0, 20), drb('b', 20, 40)] });
  const v = await uj(); v.mutato(v.reszek()[1], 'pointerdown', 400);
  v.s.frissit(Object.assign({}, v.a, { darabok: [drb('a', 0, 20)] }));
  v.mutato(v.ter, 'pointermove', 100); v.mutato(v.ter, 'pointerup', 100); assert.deepEqual(v.ki(), []);
  const u = await uj(); u.mutato(u.reszek()[1], 'pointerdown', 400, { pointerType: 'touch' });
  u.s.frissit(Object.assign({}, u.a, { huzhato: false }));
  assert.equal(u.idok.at(-1).f, null, 'közben tiltva: a nyomva tartás sem indítja');
  // egy darab: a fej húzása közben jövő frissítés (új lista-objektum, ugyanaz a darab) nem szakít meg
  const e = await idosavval(); e.mutato(e.ter, 'pointerdown', 10); e.mutato(e.ter, 'pointermove', 100);
  e.s.frissit(Object.assign({}, e.a, { darabok: [drb('d0', 0, 44)] })); e.ki();
  e.mutato(e.ter, 'pointermove', 200); assert.deepEqual(e.ki(), [['ugras', 0, 20]]);
});

t('🖱️ húzás egérrel: 6 px alatt koppintás; a többi darab arrébb csúszik, a jelző mutatja a helyet; CSAK az elengedés szól, egyszer', async () => {
  const { n, ki, ter, reszek, mutato, gy } = await idosavval({ hosszS: 40, darabok: [drb('a', 0, 20), drb('b', 20, 30), drb('c', 30, 40)] });   // 220 · 110 · 110 px
  const [A, B, C] = reszek(), jel = gy.querySelector('.ids-beszur');
  assert.equal(jel.hidden, true);
  mutato(C, 'pointerdown', 400); mutato(ter, 'pointermove', 397); mutato(ter, 'pointerup', 397);
  C.esemeny('click', { detail: 1, clientX: 397 });
  assert.deepEqual(ki().map(x => x[0]), ['kijelol', 'ugras'], '6 px alatt: koppintás');
  mutato(C, 'pointerdown', 400); mutato(ter, 'pointermove', 300);
  assert.equal(C.style.transform, 'translateX(-100px)');
  assert.deepEqual([A.style.transform || '', B.style.transform || ''], ['', ''], 'még a saját helyén');
  assert.equal(jel.hidden, true);
  mutato(ter, 'pointermove', 260);
  assert.equal(B.style.transform, 'translateX(110px)', 'a szomszéd arrébb csúszik');
  assert.equal(jel.hidden, false); assert.equal(jel.style.left, '220px');
  mutato(ter, 'pointermove', 50);
  assert.equal(A.style.transform, 'translateX(110px)'); assert.equal(jel.style.left, '0px');
  assert.ok(C.hasAttribute('data-fogva') && gy.querySelector('.ids').hasAttribute('data-mozog'));
  assert.equal(n.length, 0, 'húzás közben semmi nem íródik');
  mutato(ter, 'pointerup', 50);
  assert.deepEqual(ki(), [['mozgat', 2, 0]]);
  assert.ok([A, B, C].every(e => !e.style.transform) && jel.hidden && !C.hasAttribute('data-fogva'));
  C.esemeny('click', { detail: 1, clientX: 50 }); assert.deepEqual(ki(), [], 'a húzást követő kattintás nem koppintás');
  // jobbra: a hova az elvétel UTÁNI lista indexe; a jobb szélén megfogott hosszú darab is eljut a végére
  mutato(A, 'pointerdown', 10); mutato(ter, 'pointermove', 340); mutato(ter, 'pointerup', 340); assert.deepEqual(ki(), [['mozgat', 0, 1]]);
  mutato(A, 'pointerdown', 215); mutato(ter, 'pointermove', 439); mutato(ter, 'pointerup', 439); assert.deepEqual(ki(), [['mozgat', 0, 2]]);
  // megszakítva vagy ugyanoda ejtve: nincs áthelyezés
  mutato(A, 'pointerdown', 10); mutato(ter, 'pointermove', 340); mutato(ter, 'pointercancel', 340); assert.deepEqual(ki(), []);
  assert.equal(B.style.transform || '', '');
  mutato(A, 'pointerdown', 10); mutato(ter, 'pointermove', 60); mutato(ter, 'pointerup', 60); assert.deepEqual(ki(), [['kijelol', 0]]);
  // a vonalzón és a hangsávon az egér a lejátszófejet húzza, darabokkal is
  mutato(gy.querySelector('.ids-sor--hang'), 'pointerdown', 10); mutato(ter, 'pointermove', 330); mutato(ter, 'pointerup', 330);
  assert.deepEqual(ki(), [['ugras', 2, 30]]);
});

t('👆 telefonon: 300 ms nyomva tartás után indul a rendezés, előtte görget / teker; húzás közben az oldal nem görög; a szélen magától görget', async () => {
  const uj = () => idosavval({ mobil: true, hosszS: 40, darabok: [drb('a', 0, 20), drb('b', 20, 30), drb('c', 30, 40)] });
  const ujj = { pointerType: 'touch' };
  const v = await uj(), [A, , C] = v.reszek();
  v.mutato(C, 'pointerdown', 400, ujj);
  assert.equal(v.idok.at(-1).ms, 300);
  const elmozdul = () => v.ter.esemeny('touchmove', { cancelable: true }).defaultPrevented;
  assert.ok(!elmozdul(), 'a nyomva tartás előtt a görgetésé');
  v.idok.at(-1).f();
  assert.ok(C.hasAttribute('data-fogva'), 'a felemelt darab látszik');
  assert.equal(elmozdul(), true, 'rendezés közben nem görög alatta semmi');
  v.mutato(v.ter, 'pointermove', 50, ujj); v.mutato(v.ter, 'pointerup', 50, ujj);
  assert.deepEqual(v.ki(), [['mozgat', 2, 0]]);
  // gyors húzás: nem rendezés; ha minden kifér, a lejátszófej megy (mint eddig)
  v.mutato(A, 'pointerdown', 10, ujj); v.mutato(v.ter, 'pointermove', 110, ujj);
  assert.equal(v.idok.at(-1).f, null, 'az elmozdulás törli a nyomva tartást');
  v.mutato(v.ter, 'pointerup', 110, ujj);
  assert.deepEqual(v.ki(), [['ugras', 0, 10]]);
  v.mutato(A, 'pointerdown', 10, ujj); v.mutato(v.ter, 'pointercancel', 10, ujj);
  assert.equal(v.idok.at(-1).f, null, 'a böngésző görgetése is');
  // rövid darab: a tengely megnyúlik, hogy ujjal elérhető legyen → görgethető, a gyors húzás a böngészőé
  const g = await idosavval({ mobil: true, hosszS: 60, darabok: [drb('a', 0, 28), drb('b', 28, 30), drb('c', 30, 60)] });
  const szel = parseFloat(g.ter.style.width);
  assert.ok(szel > 440 && szel * 2 / 60 >= 44, 'a 2 mp-es darab is ≥ 44 px: ' + szel);
  assert.ok(g.gy.querySelector('.ids').hasAttribute('data-gorog'));
  const [a, b] = g.reszek();
  g.mutato(a, 'pointerdown', 200, ujj); g.mutato(g.ter, 'pointermove', 120, ujj); g.mutato(g.ter, 'pointerup', 120, ujj);
  assert.deepEqual(g.ki(), [], 'görgetés ≠ húzás ≠ tekerés');
  g.gorgo.scrollLeft = 0;
  g.mutato(a, 'pointerdown', 200, ujj); g.idok.at(-1).f();
  g.mutato(g.ter, 'pointermove', 435, ujj);
  for (let i = 0; i < 100; i++) g.kepkockak.shift()();
  assert.ok(g.gorgo.scrollLeft > 300, 'a jobb szélen magától görget: ' + g.gorgo.scrollLeft);
  assert.ok(b.style.transform.startsWith('translateX(-'), 'és közben a cél is követi');
  g.mutato(g.ter, 'pointerup', 435, ujj);
  const k = g.ki(); assert.equal(k.length, 1); assert.equal(k[0][0], 'mozgat');
  const megy = g.gorgo.scrollLeft; g.kepkockak.forEach(f => f()); assert.equal(g.gorgo.scrollLeft, megy, 'elengedés után megáll');
});

t('⌨️ a darab billentyűkkel: Enter kijelöl, Alt+←/→ mozgat (a böngésző „Vissza”-ja nem fut), Delete töröl; a csík gombján a billentyű nem a darabé', async () => {
  const v = await idosavval({ darabok: [drb('a', 0, 20), drb('b', 20, 44)], cs: [{ start: 25, end: 30 }] }), [A, B] = v.reszek();
  B.esemeny('keydown', { key: 'Enter' });
  const e = B.esemeny('keydown', { key: 'ArrowLeft', altKey: true });
  assert.equal(e.defaultPrevented, true, 'Alt+← a böngészőben „Vissza” lenne');
  A.esemeny('keydown', { key: 'ArrowRight', altKey: true });
  B.esemeny('keydown', { key: 'Delete' });
  assert.deepEqual(v.ki(), [['kijelol', 1], ['mozgat', 1, 0], ['mozgat', 0, 1], ['torol', 1]]);
  B.esemeny('keydown', { key: 'ArrowLeft' });
  v.gy.querySelector('.ids-vag').esemeny('keydown', { key: 'Enter' });
  assert.deepEqual(v.ki(), [], 'a csík Enterje a saját kattintása');
  assert.ok(v.gy.querySelectorAll('[id]').some(x => x.id === A.getAttribute('aria-describedby') && x.textContent === SZ.szerk.csik.billentyu), 'a billentyűk leírása');
});

t('🔒 tiltott szerkesztésnél (fut a hangelemzés) nincs húzás; ha a darabok a húzás ALATT változnak, a húzás megszakad', async () => {
  const darabok = [drb('a', 0, 20), drb('b', 20, 40)], v = await idosavval({ hosszS: 40, darabok, huzhato: false });
  v.mutato(v.reszek()[1], 'pointerdown', 400); v.mutato(v.ter, 'pointermove', 20); v.mutato(v.ter, 'pointerup', 20);
  assert.deepEqual(v.ki().map(x => x[0]), ['ugras']);
  const a = Object.assign({}, v.a, { huzhato: true }); v.s.frissit(a);
  v.mutato(v.reszek()[1], 'pointerdown', 400); v.mutato(v.ter, 'pointermove', 20);
  v.s.frissit(Object.assign({}, a, { szavak: [] })); assert.ok(v.reszek()[1].hasAttribute('data-fogva'), 'más frissítés (pl. bélyegkép) nem szakítja meg');
  v.s.frissit(Object.assign({}, a, { darabok: [drb('a', 0, 40)] }));
  v.mutato(v.ter, 'pointerup', 20);
  assert.deepEqual(v.ki(), []); assert.equal(v.reszek().length, 1);
});

t('🎬 idősáv CSS: a csúszás ≤ 150 ms, prefers-reduced-motion alatt nincs animáció; a görgetés és a húzás touch-action-je', () => {
  const css = IDO.match(/const CSS = `([\s\S]*?)`;/)[1];
  const ms = css.match(/\.ids\[data-mozog\] \.ids-darab \{[^}]*transition: transform \.?(\d+)m?s/);
  assert.ok(ms && Number(ms[1].padEnd(3, '0')) <= 150, String(ms));
  assert.ok(/@media \(prefers-reduced-motion: reduce\) \{[^@]*\.ids-darab \{ transition: none; \}/.test(css));
  assert.ok(/\.ids\[data-gorog\] \.ids-ter \{[^}]*touch-action: pan-x pan-y/.test(css));
  assert.ok(/'touchmove'[\s\S]{0,200}passive: false/.test(IDO), 'csak nem passzív figyelő állíthatja meg a görgetést');
});

t('🖼️ bélyegképek: darabonként max(1, floor(szélesség/56 px)) kép a darab saját tartományából; vágás után nem tekeri újra; új fájlnál a régi eldobva', async () => {
  const videok = []; let szolt = 0, url = 0;
  globalThis.document = { body: new Elem('body'), createElement: tag => {
    const e = new Elem(tag);
    if (tag === 'video') { Object.assign(e, { videoWidth: 640, videoHeight: 360, readyState: 4, tekert: [] }); videok.push(e);
      Object.defineProperty(e, 'currentTime', { set(t) { e.tekert.push(t); setImmediate(() => e.esemeny('seeked')); }, get: () => 0 }); }
    return e;
  } };
  globalThis.setTimeout = () => 1; globalThis.clearTimeout = () => {};
  URL.createObjectURL = () => { url++; return 'blob:b'; }; URL.revokeObjectURL = () => { url--; };
  let zart = 0;
  globalThis.createImageBitmap = async () => ({ width: 85, height: 48, close() { zart++; } });
  const { belyegLetrehoz } = await import(adat(BEL + '\n//b')), b = belyegLetrehoz(() => szolt++);
  const kifut = async () => { for (let i = 0; i < 60; i++) await new Promise(r => setImmediate(r)); };
  b.keszit(fajl('a.mp4'));
  const egy = [drb('d0', 0, 40)];
  assert.deepEqual([...b.kepek(egy, 440).keys()], ['d0']);
  assert.deepEqual(b.kepek(egy, 440).get('d0'), Array(7).fill(null), 'amíg nincs kész: üres helyek');
  await kifut();
  assert.equal(videok[0].tekert.length, 7); assert.ok(szolt > 0);
  const kesz1 = b.kepek(egy, 440);
  assert.ok(kesz1.get('d0').every(Boolean));
  assert.equal(b.kepek(egy, 440).get('d0'), kesz1.get('d0'), 'változatlanul ugyanaz a tömb (nem rajzol újra)');
  // [30–40] + [0–30] + egy hajszál: legalább 1 kép, a képek a saját tartományból
  const uj = [drb('x', 30, 40), drb('d0', 0, 30), drb('y', 12, 12.3)], elotte = videok[0].tekert.length;
  const k = b.kepek(uj, 440);
  assert.deepEqual([...k.values()].map(x => x.length), [1, 5, 1]);
  await kifut();
  const t = videok[0].tekert.slice(elotte);
  assert.ok(t.every(x => x >= 0 && x <= 40)); assert.ok(t.some(x => x >= 12 && x <= 12.3), 'a rövid darab a saját kockáját kapja: ' + t);
  assert.ok([...b.kepek(uj, 440).values()].every(l => l.every(Boolean)));
  const db = videok[0].tekert.length; b.kepek(egy, 440); await kifut();
  assert.equal(videok[0].tekert.length, db, '↶ után a kész képekből');
  b.torol(); assert.equal(url, 0); assert.ok(zart >= 7, 'a képek felszabadítva');
  assert.equal(b.kepek(egy, 440).size, 0);
});

t('🔈 a felolvasó a munka nevét egyszer mondja, a százalékot nem: az élő szöveg haladás közben nem változik, a szám külön, aria-hidden elemben', async () => {
  const v = await betoltve(); await v.lep(); v.renderek.at(-1).onHalad(0);
  const r = v.renderek.at(-1), elo = v.$('szAllapot'), lat = []; let irasok = 0;
  const alap = Object.getOwnPropertyDescriptor(Elem.prototype, 'textContent');
  Object.defineProperty(elo, 'textContent', { get() { return alap.get.call(this); }, set(x) { irasok++; alap.set.call(this, x); }, configurable: true });
  for (const p of [0.1, 0.35, 0.6]) { r.onHalad(p); lat.push(v.$('szSzazalek').textContent); }
  assert.deepEqual(lat, ['10%', '35%', '60%']);
  assert.equal(irasok, 0, 'az élő régió nem íródik újra');
  assert.equal(v.allapot(), SZ.vago.fazis.render);
  assert.equal(v.$('szSzazalek').getAttribute('aria-hidden'), 'true');
});

t('⌨️ a választó rádiócsoport: egy Tab-megálló (a kijelölt), nyilakkal / Home / End körbejárható; a nyíl csak a fókuszt viszi (nem indít letöltést), a Szóköz választ', async () => {
  const v = await betoltve(), g = o => v.panel('felirat').querySelector('[data-opc="' + o + '"]');
  const tab = () => ['ki', 'beegetve', 'srt'].map(o => g(o).getAttribute('tabindex'));
  assert.deepEqual(tab(), ['0', '-1', '-1']);
  const nyom = (o, key) => g(o).esemeny('keydown', { key });
  assert.equal(nyom('ki', 'ArrowRight').defaultPrevented, true); assert.equal(v.fokusz, g('beegetve'));
  assert.deepEqual(tab(), ['-1', '0', '-1'], 'a Tab onnan lép tovább, ahol áll');
  nyom('beegetve', 'ArrowDown'); assert.equal(v.fokusz, g('srt'));
  nyom('srt', 'ArrowRight'); assert.equal(v.fokusz, g('ki'), 'körbe');
  nyom('ki', 'ArrowLeft'); assert.equal(v.fokusz, g('srt'));
  nyom('srt', 'Home'); assert.equal(v.fokusz, g('ki')); nyom('ki', 'End'); assert.equal(v.fokusz, g('srt'));
  assert.equal(v.workerek.length, 0, 'a 41–77 MB-os modell nem indult el');
  assert.equal(g('ki').getAttribute('aria-checked'), 'true');
  g('srt').esemeny('focusout', { relatedTarget: null });
  assert.deepEqual(tab(), ['0', '-1', '-1'], 'visszatérve a kijelölten kezd');
  assert.equal(nyom('ki', 'x').defaultPrevented, undefined);
  v.opc('zaj', 'be');
  assert.deepEqual(['ki', 'be'].map(o => v.panel('zaj').querySelector('[data-opc="' + o + '"]').getAttribute('tabindex')), ['-1', '0'], 'választás után a kijelölt');
});

// ===== teljes nézet (2026-12-21) =====
// A user 12-21: „jó lenne ha látná a videóját is ne csak telefon nézetbe hanem teljes képen is! mint egy rendes szerkesztőben!”
// (a Google Flow-ra hivatkozva) → asztalon a betöltéskor teljes ablak; ✕ / Esc / böngésző-Vissza a lapra visz, a munka marad.
// Brief: .superpowers/sdd/2026-12-17-kreator-szerkeszto-1-resz/teljes-nezet-brief.md
const teljesben = v => [v.$('szApp').hasAttribute('data-teljes'), v.html.hasAttribute('data-sz-teljes')];

t('🖥️ teljes nézet: asztalon a betöltéskor magától belép (görgetés-zár + EGY saját history-bejegyzés); új fájlnál nem tesz újat; telefonon és fájl nélkül nem', async () => {
  const ures = await indit();
  ures.$('szTeljesBe').click();
  assert.deepEqual(teljesben(ures), [false, false], 'fájl nélkül nincs mit nagyban mutatni');
  const v = await betoltve();
  assert.deepEqual(teljesben(v), [true, true], 'a szerkesztő kitölti az ablakot, a lap nem görög');
  assert.deepEqual(v.tort.hivas, ['push']);
  assert.ok(typeof v.tort.lista[1].szTeljes === 'string' && v.tort.lista[1].szTeljes.length > 8, 'jelölt bejegyzés a lap-példány tokenjével (a Vissza gomb erre lép ki)');
  await v.valaszt(fajl('masodik.mp4'));
  assert.deepEqual(v.tort.hivas, ['push'], 'teljes nézetben az új fájl nem tesz újabb bejegyzést');
  assert.deepEqual(teljesben(v), [true, true]);
  const tel = await indit({ mobil: true });
  await tel.valaszt(fajl('a.mp4'));
  assert.deepEqual(teljesben(tel), [false, false], 'telefonon a saját teljes magasságú elrendezés marad');
  assert.deepEqual(tel.tort.hivas, []);
});

t('🖥️ ✕, Esc és a böngésző Vissza gombja a kártya-nézetbe visz: a zár feloldva, a munka (videó, beállítás, ↶, renderelés) megmarad; a ⤢ újra belép', async () => {
  const v = await betoltve(); await v.lep();
  v.opc('csend', 'eros'); await nyugszik(); await v.lep();
  const render = v.renderek.at(-1), app = v.$('szApp');
  const munka = () => [app.dataset.allapot, v.$('szNev').textContent, v.$('szVissza').disabled, v.panel('csend').querySelector('[data-opc="eros"]').getAttribute('aria-checked'), render.jel.aborted];
  const MUNKA = ['kesz', 'elso.mp4', false, 'true', false];
  // ✕ Vissza az oldalra
  v.$('szTeljesKi').click();
  assert.deepEqual(teljesben(v), [false, false]);
  assert.deepEqual(v.tort.hivas, ['push', 'back'], 'a saját bejegyzését visszalépteti (nem marad „üres” Vissza)');
  await nyugszik();
  assert.equal(v.tort.i, 0);
  assert.deepEqual(teljesben(v), [false, false], 'a visszaléptetés popstate-je nem csinál semmit');
  assert.deepEqual(munka(), MUNKA);
  assert.equal(app.gorgetve, true, 'a lapon a szerkesztőhöz görget');
  assert.equal(v.fokusz, v.$('szTeljesBe'), 'billentyűzetről a ⤢ gombon folytatja');
  // ⤢ Teljes nézet → Esc
  v.$('szTeljesBe').click();
  assert.deepEqual(teljesben(v), [true, true]);
  assert.deepEqual(v.tort.hivas.at(-1), 'push');
  const e = v.billentyu('Escape');
  assert.equal(e.defaultPrevented, true);
  assert.deepEqual(teljesben(v), [false, false]);
  assert.deepEqual(v.tort.hivas.at(-1), 'back');
  await nyugszik();
  // ⤢ → a böngésző Vissza gombja: kilép, és nem lép vissza még egyet (különben elhagyná a lapot)
  v.$('szTeljesBe').click();
  const n = v.tort.hivas.length;
  await v.bongeszoVissza();
  assert.deepEqual(teljesben(v), [false, false]);
  assert.equal(v.tort.hivas.length, n, 'nincs fölösleges history.back()');
  assert.deepEqual(munka(), MUNKA, 'a munka mindhárom kilépés után megvan');
  await kesz(v, v.renderek.length - 1);
  assert.deepEqual(v.letolt(), LETOLTES, 'a kártya-nézetben is letölthető');
});

t('🖥️ gyors ✕ → ⤢ (→ ✕) a visszalépés közben: a Vissza gomb továbbra is kiléptet (a bejegyzés pótolva), és soha nincs két back() (az a lapot hagyná el)', async () => {
  const v = await betoltve();
  v.$('szTeljesKi').click();
  v.$('szTeljesBe').click();   // a history.back() még nem ért véget
  await nyugszik();
  assert.deepEqual(teljesben(v), [true, true]);
  assert.equal(v.tort.i, 1);
  assert.equal(typeof v.tort.lista[1].szTeljes, 'string', 'a saját token');
  await v.bongeszoVissza();
  assert.deepEqual(teljesben(v), [false, false]);
  const w = await betoltve();
  w.$('szTeljesKi').click(); w.$('szTeljesBe').click(); w.$('szTeljesKi').click();
  await nyugszik();
  assert.deepEqual(w.tort.hivas, ['push', 'back'], 'egyetlen visszalépés');
  assert.deepEqual([w.tort.i, ...teljesben(w)], [0, false, false]);
});

t('⌨️ Esc: a nyitott „Új fájl?” kérdést és a súgót zárja előbb; szövegmezőben, a mező saját Esc-je után és teljes képernyőn nem lép ki; csúszkán igen', async () => {
  const v = await betoltve({ kepernyo: 'api' });
  v.opc('csend', 'eros');
  v.$('szUjFajl').click();
  assert.equal(v.$('szUjFajlKerdes').hidden, false);
  assert.equal(v.billentyu('Escape').defaultPrevented, true);
  assert.equal(v.$('szUjFajlKerdes').hidden, true, 'Esc = „Nem, folytatom”');
  assert.equal(v.fokusz, v.$('szUjFajl'));
  assert.deepEqual(teljesben(v), [true, true]);
  v.$('szSugo').click();
  assert.equal(v.$('szSugoPanel').hidden, false);
  v.billentyu('Escape');
  assert.deepEqual([v.$('szSugoPanel').hidden, v.$('szSugo').getAttribute('aria-expanded'), v.fokusz === v.$('szSugo')], [true, 'false', true]);
  assert.deepEqual(teljesben(v), [true, true]);
  for (const mezo of [new Elem('textarea'), v.$('szNyelv')]) {
    v.fokusz = mezo;
    assert.equal(v.billentyu('Escape').defaultPrevented, false);
    assert.deepEqual(teljesben(v), [true, true], 'szövegmezőben az Esc a mezőé: ' + mezo.tagName);
  }
  v.fokusz = null;
  (v.dok.keydown || []).forEach(f => f({ key: 'Escape', defaultPrevented: true, preventDefault() {} }));
  assert.deepEqual(teljesben(v), [true, true], 'a felirat-mező saját Esc-je (preventDefault) után nem lép ki');
  await v.kepernyoValt(v.ker('.sz-szinpad'));
  v.billentyu('Escape');
  assert.deepEqual(teljesben(v), [true, true], 'teljes képernyőn az Esc a böngészőé');
  await v.kepernyoValt(null);
  v.billentyu('Enter');
  assert.deepEqual(teljesben(v), [true, true]);
  v.fokusz = v.$('szEqSajat').querySelector('input');
  v.billentyu('Escape');
  assert.deepEqual(teljesben(v), [false, false], 'a csúszka nem szövegmező');
});

t('📱 telefon-szélességre váltva kilép (a saját elrendezés jön, a zár feloldva), a fókuszt NEM viszi a rejtett ⤢-re; asztalra vissza nem lép be magától', async () => {
  const v = await betoltve();
  v.fokusz = null;
  v.telefonValt(true);
  assert.deepEqual(teljesben(v), [false, false]);
  assert.notEqual(v.fokusz, v.$('szTeljesBe'), 'telefonon a ⤢ display:none — oda nem mehet a fókusz (átnézés, Minor 6)');
  assert.deepEqual(v.tort.hivas, ['push', 'back']);
  await nyugszik();
  v.telefonValt(false);
  assert.deepEqual(teljesben(v), [false, false]);
  v.$('szTeljesBe').click();
  assert.deepEqual(teljesben(v), [true, true], 'a ⤢-vel igen');
});

t('⛶ a színpadot teszi teljes képernyőre (requestFullscreen, régi Safarin a webkit-előtag); újra koppintva kilép; a felirata követi; API nélkül (iPhone) az ablakot tölti ki', async () => {
  const v = await betoltve({ kepernyo: 'api' });
  const g = v.$('szTeljesKep'), szp = v.ker('.sz-szinpad');
  assert.equal(g.hidden, false);
  g.click();
  assert.deepEqual(v.kepernyoHivas, [['be', szp, 'api']], 'a színpad (videó + felirat + ▶) megy teljes képernyőre');
  await v.kepernyoValt(szp);
  assert.deepEqual([g.getAttribute('aria-label'), g.querySelector('.sz-gomb-l').textContent, v.fokusz], [SZ.szerk.teljesKepKi, SZ.szerk.teljesKepKi, v.$('szPlay')], 'a szóköz lejátsszon, ne kilépjen');
  g.click();
  assert.deepEqual(v.kepernyoHivas.at(-1), ['ki', 'api']);
  await v.kepernyoValt(null);
  assert.equal(g.getAttribute('aria-label'), SZ.szerk.teljesKep);
  v.$('szVaszon').esemeny('dblclick'); assert.deepEqual(v.kepernyoHivas.at(-1), ['be', szp, 'api'], 'dupla kattintás a videón');
  assert.deepEqual(teljesben(v), [true, true], 'a teljes nézet közben megmaradt');
  const x = await betoltve({ kepernyo: 'api' }), xs = x.ker('.sz-szinpad'); x.kepernyoTilt = true;
  x.$('szTeljesKep').click(); await nyugszik(); assert.equal(xs.hasAttribute('data-kepernyo'), true, 'elutasított kérésnél az ablakot tölti ki, nem néma a gomb');
  x.$('szTeljesKep').click(); assert.equal(xs.hasAttribute('data-kepernyo'), false); assert.equal(x.kepernyoHivas.length, 1, 'kilépéskor nem kér újat');
  const w = await indit({ kepernyo: 'webkit', mobil: true });
  await w.valaszt(fajl('a.mp4'));
  const wg = w.$('szTeljesKep');
  assert.equal(wg.hidden, false, 'telefonon is');
  wg.click();
  assert.deepEqual(w.kepernyoHivas, [['be', w.ker('.sz-szinpad'), 'webkit']]);
  await w.kepernyoValt(w.ker('.sz-szinpad'));
  wg.click();
  assert.deepEqual(w.kepernyoHivas.at(-1), ['ki', 'webkit']);
  const ip = await indit({ mobil: true });
  await ip.valaszt(fajl('a.mp4'));
  const ig = ip.$('szTeljesKep'), isz = ip.ker('.sz-szinpad'), ini = ip.$('szPanel'), all = () => [isz.hasAttribute('data-kepernyo'), ini.hasAttribute('inert'), ig.getAttribute('aria-label')];
  assert.equal(ig.hidden, false, '12-25: iPhone-on is van');
  ig.click(); assert.deepEqual(all(), [true, true, SZ.szerk.teljesKepKi]);
  ig.click(); assert.deepEqual(all(), [false, false, SZ.szerk.teljesKep]);
  ig.click(); ip.billentyu('Escape'); assert.deepEqual(all(), [false, false, SZ.szerk.teljesKep], 'Esc is kilép');
});

t('⛶ tekerősáv: a KÉSZ videó idejére ugrik (átrendezett darabokkal is), a szélső értékeken is a listában marad; az óra és a sáv együtt jár', async () => {
  const v = await darabolva([drb('b', 3, 6), drb('a', 0, 2)]), s = v.$('szTekero'), teker = (x) => { s.value = String(x); s.esemeny('input'); v.video.esemeny('seeked'); return v.video.currentTime; };
  const l = v.st.lista, h = l.reduce((o, x) => o + x.end - x.start, 0); assert.ok(Math.abs(Number(s.max) - h) < 1e-6);
  kb(teker(0.5), l[0].start + 0.5); assert.ok(Math.abs(Number(s.value) - 0.5) < 1e-6);
  const utolso = l.at(-1); kb(teker(h - 0.5), utolso.end - 0.5); const veg = teker(h); assert.ok(veg < utolso.end && veg > utolso.start, 'a végén is lejátszható kocka: ' + veg);
  assert.equal(s.getAttribute('aria-valuetext'), v.$('szIdo').textContent);
});

t('⬛ álló videónál a fekete kocka (elfoglalt videókártya) magától újrarajzolódik; a valóban fekete kép pár próba után marad; lejátszás közben nincs vizsgálat', async () => {
  let kepek = 0, jo = true, olvas = 0; const regi = Elem.prototype.getContext;
  Elem.prototype.getContext = () => ({ fillRect() {}, drawImage() {}, getImageData: () => { olvas++; return { data: jo ? [9, 9, 9, 255] : [0, 0, 0, 255] }; } });
  try {
  const v = await darabolva(null); jo = false;
  v.$('szVaszon').getContext = () => ({ fillRect() {}, drawImage() { kepek++; } });
    v.video.readyState = 4; v.video.esemeny('loadedmetadata'); kepek = 0; v.video.esemeny('seeked'); assert.equal(kepek, 1);
    await v.lep(260); assert.equal(kepek, 2, 'újrarajzolta'); jo = true; await v.lep(260); assert.equal(kepek, 3); await v.lep(600); assert.equal(kepek, 3, 'jó képnél megáll');
    jo = false; v.video.esemeny('seeked'); for (let i = 0; i < 12; i++) await v.lep(260); assert.equal(kepek, 4 + 6, 'nem próbálja örökké');
    v.$('szPlay').click(); const n = olvas; v.kocka(1); v.kocka(1.1); assert.equal(olvas, n);
  } finally { Elem.prototype.getContext = regi; }
});

t('✓ betöltés után minden eszköz KI, sehol nincs pipa, a videó vágatlan; a „Közepes” bekapcsolja a csendvágást és a pipát (12-25, user)', async () => {
  const v = await betoltve({ csendAlap: 'ki', atir: s => s.replace('const st = {', 'const st = globalThis.__v.st = {') });
  const be = () => v.body.querySelectorAll('button[data-eszk]').filter(b => b.hasAttribute('data-be')).map(b => b.dataset.eszk);
  const hossz = () => v.st.lista.reduce((o, x) => o + x.end - x.start, 0);
  assert.deepEqual(be(), []); assert.equal(v.st.beall.csend, 'ki'); assert.ok(Math.abs(hossz() - v.st.hosszS) < 1e-6);
  const sor = id => v.panel(id).querySelector('[data-allas]'), A = SZ.szerk.allas;
  v.body.querySelectorAll('button[data-eszk]').find(b => b.dataset.eszk === 'kep').click(); assert.deepEqual(be(), [], 'a megnyitás még nem bekapcsolás'); assert.equal(sor('kep').textContent, A.ki, 'és ezt a panel ki is írja');
  assert.equal(sor('zene').textContent, A.zene);
  v.opc('csend', 'kozepes'); assert.deepEqual([...new Set(be())], ['csend']); assert.ok(hossz() < v.st.hosszS); assert.deepEqual([sor('csend').textContent, sor('csend').hasAttribute('data-be')], [A.be, true]);
  v.opc('csend', 'ki'); assert.deepEqual(be(), []); assert.equal(sor('csend').textContent, A.ki);
});

t('🩹 átnézés (12-25): zene-hiba után zajszűrés alatt nincs fölösleges kódolás; a „Ki” nem kapcsolódik vissza a betöltődő dallal; ↶ után a képmérés nem ír új lépést', async () => {
  const v = await zenes(180); await v.lep(); v.renderek.at(-1).extra.zeneHiba('hiba'); await kesz(v, v.renderek.length - 1);
  const n = v.renderek.length; v.opc('zaj', 'be'); assert.equal(v.st.varni, true); await v.lep(); assert.equal(v.renderek.length, n, 'a szűrés végéig nem kódol');
  const w = await zenes(); await zvalaszt(w, zf('masik.mp3')); w.opc('zene', 'ki'); await zkesz(w, dal('masik.mp3', 60)); assert.equal(zbe(w).mod, 'ki'); assert.equal(Z(w, 'uzenet').textContent, '');
  const k = await kepes(); k.opc('kep', 'sajat'); let ok; k.mintaVar = new Promise(x => { ok = x; }); k.opc('kep', 'auto'); k.$('szVissza').click(); k.mintaVar = null; ok(); await nyugszik(); await nyugszik();
  assert.equal(kbe(k).mod, 'ki'); assert.equal(k.$('szElore').disabled, false, 'a ↷ megmarad'); assert.equal(K(k, 'uzenet').textContent, '');
});

// ── fix kör 1 (12-21, átnézés: review-teljes-report.md) ──
t('🔁 elavult history-jelölő (újratöltés, visszakapott bejegyzés új dokumentumban): friss saját bejegyzés; a ✕ / Esc soha nem hagyja el a lapot; a Vissza kiléptet', async () => {
  for (const kezdo of [{ szTeljes: true }, { szTeljes: 'egy-regi-peldany', mas: 1 }]) {
    const v = await betoltve({ allapot: kezdo });
    assert.deepEqual(v.tort.hivas, ['push'], 'az idegen jelölő nem a miénk → saját bejegyzés');
    assert.notEqual(v.tort.lista[1].szTeljes, kezdo.szTeljes);
    if (kezdo.mas) assert.equal(v.tort.lista[1].mas, 1, 'a lap más állapota megmarad');
    v.$('szTeljesKi').click(); await nyugszik();
    v.$('szTeljesBe').click(); v.billentyu('Escape'); await nyugszik();
    assert.deepEqual([v.tort.i, v.tort.elhagyta, ...teljesben(v)], [0, false, false, false], 'a ✕ és az Esc csak a saját bejegyzést lépteti vissza');
    assert.equal(v.$('szNev').textContent, 'elso.mp4', 'a munka megvan');
    v.$('szTeljesBe').click();
    await v.bongeszoVissza();
    assert.deepEqual([v.tort.i, v.tort.elhagyta, ...teljesben(v)], [0, false, false, false], 'a Vissza gomb kiléptet');
  }
});

t('♿ teljes nézetben a takart lap (menüsor, H1, hirdetés, lábléc…) inert, a fókusz a ✕-re kerül; kilépéskor minden visszaáll (a már eleve inert elem az marad), a fókusz a ⤢-re', async () => {
  const v = await indit();
  const elozoleg = v.ker('.ad');
  elozoleg.setAttribute('inert', '');   // amit nem mi tettünk inert-té, ahhoz nem nyúlunk
  await v.valaszt(fajl('elso.mp4'));
  const app = v.$('szApp');
  const testverek = [];
  for (let e = app; e.parentElement; e = e.parentElement) for (const x of e.parentElement.children) if (x !== e) testverek.push(x);
  assert.ok(testverek.length >= 8 && testverek.includes(v.ker('.fx-top')) && testverek.includes(v.$('szSz')), 'a H1-es fejléc, a hirdetés, a JSON… mind testvér: ' + testverek.length);
  assert.deepEqual(testverek.filter(x => !x.hasAttribute('inert')), [], 'minden takart elem inert');
  assert.equal([app, ...app.mind()].some(x => x.hasAttribute('inert')) || v.$('vgApp').hasAttribute('inert'), false, 'a szerkesztő és ősei nem');
  assert.equal(v.fokusz, v.$('szTeljesKi'), 'magától belépve a fókusz a nézetben');
  v.$('szTeljesKi').click();
  assert.deepEqual(testverek.filter(x => x.hasAttribute('inert')), [elozoleg]);
  assert.equal(v.fokusz, v.$('szTeljesBe'));
  v.$('szTeljesBe').click();
  assert.deepEqual(testverek.filter(x => !x.hasAttribute('inert')), []);
  assert.equal(v.fokusz, v.$('szTeljesKi'), 'a ⤢ után is');
  await v.bongeszoVissza();
  assert.deepEqual(testverek.filter(x => x.hasAttribute('inert')), [elozoleg], 'a Vissza gombbal is feloldva');
  const tel = await indit({ mobil: true });
  await tel.valaszt(fajl('a.mp4'));
  assert.equal(tel.body.mind().some(x => x.hasAttribute('inert')), false, 'telefonon nincs teljes nézet, nincs inert');
});

t('🔎 teljes nézetben a Ctrl+K kereső használható (nem inert); az Esc előbb csak azt zárja, a teljes nézet marad', async () => {
  const v = await indit(), ov = new Elem('div'); ov.id = 'searchOverlay'; ov.hidden = true;
  v.body.append(ov);
  // az oldal saját figyelője (app.js) előbb fut, és a mi figyelőnk idejére a kereső már zárva van
  v.dok.keydown.unshift(e => { if (e.key === 'Escape' && !ov.hidden) ov.hidden = true; });
  await v.valaszt(fajl('elso.mp4'));
  assert.deepEqual(teljesben(v), [true, true]);
  assert.equal(ov.hasAttribute('inert'), false, 'a kereső a szerkesztő fölött nyílik');
  const talalat = new Elem('a'); ov.append(talalat); ov.hidden = false; v.fokusz = talalat;
  v.billentyu('Escape');
  assert.deepEqual([ov.hidden, ...teljesben(v)], [true, true, true], 'az első Esc csak a keresőt zárja');
  v.billentyu('Escape');
  assert.deepEqual(teljesben(v), [false, false], 'a második kilép');
});

t('♿ ami teljes nézet KÖZBEN kerül a lapra: az alatta lévő (csevegő) inert lesz, a fölé rajzolódó (hozzájárulás-ablak) használható marad; kilépéskor minden feloldva, a figyelés leáll', async () => {
  const regi = { M: globalThis.MutationObserver, G: globalThis.getComputedStyle }; let figy = null;
  globalThis.MutationObserver = class { constructor(f) { this.f = f; this.hol = []; figy = this; } observe(e, o) { this.hol.push(e); assert.ok(o.childList && !o.subtree); } disconnect() { this.hol = []; } };
  globalThis.getComputedStyle = e => ({ position: e.pos || 'static', zIndex: String(e.z ?? 'auto') });
  try {
    const v = await betoltve(), app = v.$('szApp');
    for (let e = app.parentElement; e; e = e.parentElement) assert.ok(figy.hol.includes(e), 'minden ős figyelve');
    const jon = e => { v.body.append(e); figy.f([{ addedNodes: [{ nodeType: 3 }, Object.assign(e, { nodeType: 1 })] }]); v.idok.filter(x => x.f && x.ms < 1000 && !x.volt && /felette/.test(String(x.f))).forEach(x => { x.volt = true; x.f(); }); return e; };
    const cseveg = jon(Object.assign(new Elem('div'), { pos: 'fixed', z: 61 })), sav = jon(new Elem('div'));
    const burok = new Elem('div'); burok.append(Object.assign(new Elem('div'), { pos: 'fixed', z: 2147483644 }));
    jon(burok);
    assert.deepEqual([cseveg, sav, burok].map(x => x.hasAttribute('inert')), [true, true, false]);
    v.$('szTeljesKi').click();
    assert.deepEqual([cseveg, sav].map(x => x.hasAttribute('inert')), [false, false]);
    assert.equal(figy.hol.length, 0);
  } finally { globalThis.MutationObserver = regi.M; globalThis.getComputedStyle = regi.G; }
});

t('⎋ a lap más részén (pl. hírlevél-mező, menü) nyomott Esc-hez a szerkesztőnek nincs köze; a szerkesztőben és fókusz nélkül a nyitott kérdést zárja', async () => {
  const v = await betoltve();
  v.$('szTeljesKi').click(); await nyugszik();
  v.opc('csend', 'eros'); v.$('szUjFajl').click();
  const kint = new Elem('button'); v.body.append(kint); v.fokusz = kint;
  assert.equal(v.billentyu('Escape').defaultPrevented, false);
  assert.deepEqual([v.$('szUjFajlKerdes').hidden, v.fokusz === kint], [false, true]);
  v.fokusz = null;   // Safari: a gombra kattintás nem ad fókuszt
  assert.equal(v.billentyu('Escape').defaultPrevented, true);
  assert.equal(v.$('szUjFajlKerdes').hidden, true);
});

t('📏 tört szélességnél (zoom, 1023,5 px: sem telefon, sem asztal) nem lép be és nem zárol; bentről ide méretezve kilép, fókusz-ugrás nélkül', async () => {
  const v = await indit();
  v.toresValt(false, false);
  await v.valaszt(fajl('elso.mp4'));
  v.hang[0].ok(beszed()); await nyugszik();
  assert.deepEqual(teljesben(v), [false, false], 'a CSS teljes nézete (min-width: 1024px) itt nem él → a JS sem lép be');
  assert.deepEqual(v.tort.hivas, []);
  v.toresValt(false, true);
  v.$('szTeljesBe').click();
  assert.deepEqual(teljesben(v), [true, true]);
  v.fokusz = null;
  v.toresValt(false, false);
  assert.deepEqual(teljesben(v), [false, false]);
  assert.equal(v.fokusz, null);
});

await sor;
Object.assign(globalThis, VALODI);
if (hiba) { console.log(`\n❌ szerkeszto-vezerlo.test: ${hiba} hiba`); process.exit(1); }
console.log('✅ szerkeszto-vezerlo.test: ' + (CSAK ? 'CSAK a szűrt tesztek futottak (' + CSAK + ')' : 'mind rendben'));
