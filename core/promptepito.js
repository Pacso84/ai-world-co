// ===================================================================
// 🧩 PROMPTÉPÍTŐ, ÚJ VÁLTOZAT (2026-12-18, user: „a használhatóságot fejleszteni kéne”)
// ===================================================================
// Képes csempék → helyzethez igazodó, rövid kérdések → kész, bemásolható prompt.
//
// FÁJLOK: core/promptepito-adat.js (kérdések magyarul) · core/promptepito-ford.js (angol, spanyol) ·
// core/promptepito-szoveg.js (gombok, végoldal) · website/assets/pb/*.webp (képek) · style.css `.pbu-`.
//
// A pbMag() TISZTA függvény: a FORRÁSA kerül az oldalba (mint az eszkozMag), így a Node-teszt és a
// böngésző ugyanazt futtatja. ES5: nincs nyílfüggvény, let, sablon-szöveg, hálózati hívás.
// Beírt szöveg SOHA nem kerül URL-be vagy history.state-be.
//
// KI: PB_UJ_BE = false → a régi oldal, bájtra ugyanaz (core/ingyenes-eszkozok.js promptEpitoHtml).
// PB_DOBOZ_UJ_BE = false → a régi útmutató-doboz (core/pb-doboz.js).
// SIKER-MÉRCE: élesítés után 14 nappal a /prompt-builder megtekintés − belépő ≥ 20 (alap: 4).
// ===================================================================

import { CELOK, AJ, KE, FI, FIH } from './promptepito-adat.js';
import { PB_FORD } from './promptepito-ford.js';
import { pbSzoveg } from './promptepito-szoveg.js';
import { eszkozMag, KOZOS_JS, jsonBe, ATADAS_KULCS, ESZKOZ_UTAK } from './ingyenes-eszkozok.js';

export const PB_UJ_BE = true;    // ✅ BE 2026-12-18 (user: „igen, mehet élesbe mindhárom nyelven!”)
export const PB_DOBOZ_UJ_BE = true;   // ✅ BE 2026-12-18 (user)

/** Az adatfájl belső neve → nyilvános azonosító (?cel=…). A régi linkek azonosítói NEM változhatnak. */
export const PB_CEL = { email: 'email', kep: 'image', ossz: 'summary', magy: 'explain', fix: 'fix', otl: 'ideas', terv: 'plan', tan: 'learn', ford: 'translate', vid: 'script', nyi: 'hooks', posz: 'caption', egyeb: 'other' };
/** Kreátor-feladatok: csak a Kreátor-műhellyel együtt (KREATOR_MUHELY_BE). */
const KREATOR = new Set(['vid', 'nyi', 'posz']);
export const PB_KEP_UT = '/assets/pb/';

const csere = (o, f) => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, f(v)]));

/** A böngészőnek szánt adat egy nyelven: minden szöveg lefordítva, az ismétlődő kérdések egyszer. */
export function pbAdat(ny, { kreator = true } = {}) {
  const i = ny === 'es' ? 1 : 0;
  const t = s => {
    if (s == null || s === '') return undefined;
    if (ny === 'hu') return s;
    const p = PB_FORD[s];
    if (!p) throw new Error(`Promptépítő: nincs ${ny} fordítás: „${s}”`);
    return p[i];
  };
  const ui = pbSzoveg(ny), kerdesek = [], hol = new Map();
  const kerd = k => {
    const o = { id: k.id, c: t(k.c), q: t(k.q), s: t(k.s), ph: t(k.ph) };
    if (ui.rov && ui.rov[o.c]) o.r = ui.rov[o.c];
    if (k.hosszu) o.h = 1;
    if (k.szoveg) o.sz = 1;
    if (k.phk) o.phk = csere(k.phk, t);
    if (k.phq) o.phq = k.phq;
    if (k.v) o.v = k.v.map(x => (x[3] ? [t(x[0]), t(x[1]), x[2], t(x[3])] : [t(x[0]), t(x[1]), x[2]]));
    const kulcs = JSON.stringify(o);
    if (!hol.has(kulcs)) { hol.set(kulcs, kerdesek.length); kerdesek.push(JSON.parse(kulcs)); }
    return hol.get(kulcs);
  };
  const fin = l => l.map(f => (f[2] ? [t(f[0]), t(f[1]), f[2]] : [t(f[0]), t(f[1])]));
  const cel = {};
  for (const [id, c] of Object.entries(CELOK)) {
    if (!kreator && KREATOR.has(id)) continue;
    const o = { n: t(c.n), d: t(c.d), im: c.im, kezd: t(c.kezd), veg: t(c.veg), k: c.k.map(kerd), fi: fin(FI[id]), aj: AJ[id] || {}, ke: csere(KE[id], l => l.map(t)) };
    if (c.ag) o.ag = csere(c.ag, l => l.map(kerd));
    if (FIH[id]) o.fih = csere(FIH[id], fin);
    for (const m of ['kezdk', 'vegk', 'vegcs', 'megj', 'ures']) if (c[m]) o[m] = csere(c[m], t);
    cel[PB_CEL[id]] = o;
  }
  return { ui, cel, q: kerdesek, rend: Object.keys(cel).filter(x => x !== 'other'), kep: PB_KEP_UT };
}

/** Az útmutató-doboz hat csempéje (core/pb-doboz.js). Csak a feladat neve és a választás sorszáma kerül a linkbe. */
const DOBOZ_CELOK = ['email', 'image', 'summary', 'explain', 'plan', 'learn'];
export function pbDobozAdat(ny, fajta) {
  const D = pbAdat(ny), b = D.ui.box;
  const l = fajta === 'goals' ? DOBOZ_CELOK.map(id => ({ n: D.cel[id].n, im: D.cel[id].im, q: '?cel=' + id }))
    : D.q[D.cel[fajta].k[0]].v.slice(0, 6).map((x, i) => ({ n: x[0], im: x[2], q: `?cel=${fajta}&v=${i}` }));
  return { kicker: b.kicker, h: b[fajta], p: b.p, more: b.more, meta: b.meta, kep: D.kep, l };
}

/** Tiszta mag: állapot + képernyők. S = { cel, i, egy, jav, szerk, t: { <cel>: { v, fin, kezi, regi } } }. */
export function pbMag() {
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function trim(s) { return String(s).replace(/^\s+|\s+$/g, ''); }
  function uj(egy) { return { cel: null, i: 0, egy: !!egy, jav: false, szerk: false, t: {} }; }
  // a feladatonkénti tár: feladatváltáskor semmi nem szivárog át, visszalépéskor semmi nem vész el
  function tar(S) { if (!S.t[S.cel]) S.t[S.cel] = { v: {}, fin: [], kezi: null, regi: null }; return S.t[S.cel]; }
  function hely(S) { var a = tar(S).v.mi; return a && a.i != null ? a.i : -1; }
  // a helyzet (az első kérdés válasza) dönti el a többi kérdést, a kezdést, a zárást és az ajánlást
  function cel(D, S) {
    var c = D.cel[S.cel], h = hely(S);
    function x(n) { return c[n] ? c[n][h] : undefined; }
    var k = [c.k[0]].concat((c.ag && c.ag[h]) || c.k.slice(1)).map(function (n) { return D.q[n]; });
    return { n: c.n, k: k, kezd: x('kezdk') || c.kezd, veg: x('vegcs') || c.veg + (x('vegk') ? ' ' + x('vegk') : ''), megj: x('megj'), ures: x('ures'), fin: x('fih') || c.fi };
  }
  function ajanl(D, S, k) { var a = D.cel[S.cel].aj[k.id]; if (a == null) return -1; if (typeof a === 'number') return a; a = a[hely(S)]; return a == null ? -1 : a; }
  function kezdet(D, S, k) { if (k.id !== 'le' && k.id !== 'te') return []; var t = D.cel[S.cel].ke || {}; return t[hely(S)] || t._ || []; }
  // az üresen hagyott „Mikor:” sor nem válasz
  function tiszta(D, S, k, s) {
    if (k.sz) return trim(s);
    var z = kezdet(D, S, k).map(trim);
    return s.split('\n').map(trim).filter(function (x) { return x && z.indexOf(x) < 0; }).join('\n');
  }
  function ertek(D, S, k, n) { var a = tar(S).v[k.id]; if (!a) return ''; if (a.s != null) return tiszta(D, S, k, a.s); return k.v && k.v[a.i] ? k.v[a.i][n == null ? 1 : n] : ''; }
  function db(D, S) { return cel(D, S).k.filter(function (k) { return ertek(D, S, k); }).length; }
  function szint(D, S) { var d = db(D, S), n = cel(D, S).k.length; return !d ? 0 : d === n ? 4 : Math.min(3, Math.max(1, Math.round(d / n * 4))); }
  function pont(e) { return /[.!?…\]]$/.test(e) ? '' : '.'; }
  function epit(D, S) {
    var c = cel(D, S), sor = [c.kezd], sz = null;
    c.k.forEach(function (k) {
      if (k.sz) { sz = k; return; }
      var e = ertek(D, S, k) || (k.id === 'le' ? c.ures : '');
      if (!e) return;
      sor.push(k.c + ':' + (e.indexOf('\n') >= 0 ? '\n- ' + e.split('\n').join('\n- ') : ' ' + e + pont(e)));
    });
    sor.push(c.veg);
    tar(S).fin.forEach(function (i) { if (c.fin[i]) sor.push(c.fin[i][1]); });
    if (sz) { var b = ertek(D, S, sz); sor.push(D.ui.textL + '\n' + (b ? '"""\n' + b + '\n"""' : D.ui.textPh)); }
    return sor.join('\n');
  }
  function prompt(D, S) { var k = tar(S).kezi; return k != null ? k : epit(D, S); }
  function van(D, S) { return db(D, S) > 0 || tar(S).kezi != null; }
  /** Amit az olvasó maga írt be — csak ebben keresünk személyes adatot (a gyári választásokban soha). */
  function sajat(D, S) {
    var t = tar(S), ki = [];
    if (t.kezi != null) return t.kezi;
    cel(D, S).k.forEach(function (k) { var a = t.v[k.id]; if (a && a.s != null) ki.push(a.s); });
    return ki.join('\n');
  }

  // ---- állapotváltások ----
  // változott egy válasz: a kézi átírást félretesszük, hogy a prompt ne legyen elavult, de a munka se vesszen el
  function valtozott(S) { var t = tar(S); if (t.kezi != null) { t.regi = t.kezi; t.kezi = null; } }
  function keres(D, S, id) { var r = null; cel(D, S).k.forEach(function (k) { if (k.id === id) r = k; }); return r; }
  function valaszt(D, S, id, i) {
    var t = tar(S), a = t.v[id], k = keres(D, S, id); if (!k || !k.v || !k.v[i]) return;
    if (S.egy && a && a.i === i) delete t.v[id]; else t.v[id] = { i: i };
    if (id === 'mi') t.fin = [];
    valtozott(S);
  }
  function beir(D, S, id, s) {
    var t = tar(S), volt = t.v[id];
    if (trim(s)) t.v[id] = { s: s }; else if (volt && volt.s != null) delete t.v[id];
    if (id === 'mi' && volt && volt.i != null) t.fin = [];
    valtozott(S);
  }
  function finom(D, S, i) {
    var t = tar(S), f = cel(D, S).fin, be = t.fin.indexOf(i) < 0;
    function ki(x) { t.fin = t.fin.filter(function (y) { return y !== x; }); if (t.kezi != null) t.kezi = t.kezi.replace('\n' + f[x][1], '').replace(f[x][1], ''); }
    if (!f[i]) return false;
    if (!be) { ki(i); return false; }
    if (f[i][2]) t.fin.slice().forEach(function (x) { if (f[x] && f[x][2] === f[i][2]) ki(x); });
    t.fin = t.fin.concat([i]).sort(function (a, b) { return a - b; });
    if (t.kezi != null) t.kezi = t.kezi.replace(/\s+$/, '') + '\n' + f[i][1];
    return true;
  }
  function kovetkezo(D, S) {
    var c = cel(D, S), ures = -1;
    // a helyzet változott: a még meg nem válaszolt első kérdéshez megyünk, nem a végére
    if (S.jav && S.i === 0) c.k.some(function (k, n) { if (!ertek(D, S, k)) { ures = n; return true; } return false; });
    S.i = ures > 0 ? ures : Math.min(S.jav ? Math.max(S.jav, S.i + 1) : S.i + 1, c.k.length); S.jav = false; S.szerk = false;
  }
  function kihagy(D, S) { var t = tar(S), id = cel(D, S).k[S.i].id; if (t.v[id]) { delete t.v[id]; if (id === 'mi') t.fin = []; valtozott(S); } kovetkezo(D, S); }
  function ugrik(S, n) { var c = S.jav || S.i; S.jav = n < c ? c : false; S.i = n; S.szerk = false; }
  function kezd(D, S, id) { if (!Object.prototype.hasOwnProperty.call(D.cel, id)) return false; S.cel = id; S.i = 0; S.jav = false; S.szerk = false; return true; }
  /** ?cel=email&v=2 → a feladat, az első kérdés megválaszolva. Ismeretlen érték: false vagy az első kérdés. */
  function melylink(D, S, q) {
    function p(n) { var m = new RegExp('[?&]' + n + '=([^&#]*)').exec(q || ''); if (!m) return ''; try { return decodeURIComponent(m[1]); } catch (e) { return ''; } }
    if (!kezd(D, S, p('cel')) || S.cel === 'other') { S.cel = null; return false; }
    var v = p('v'), k = cel(D, S).k[0];
    if (/^\d{1,2}$/.test(v) && k.v && k.v[+v]) { tar(S).v.mi = { i: +v }; S.i = 1; }
    return true;
  }

  // ---- képernyők ----
  // a főcím nyitó címkéje két darabban: a kimenet-őr (H1_NEM_EGY) és egy gyenge elemző a szkript szövegét is számolná
  var FO = '<' + 'h1', FOV = '</' + 'h1>';
  var PIPA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function kep(D, n, alt, siet) { return '<img src="' + D.kep + n + '.webp" alt="' + esc(alt) + '" width="480" height="320"' + (siet ? '' : ' loading="lazy"') + ' decoding="async">'; }
  function csempe(D, attr, im, t, d, be, aj, siet) {
    return '<button type="button" class="pbu-ch" ' + attr + (be == null ? '' : ' aria-pressed="' + !!be + '"') + '><span class="pbu-kp" aria-hidden="true">' + kep(D, im, t.replace(/\u00ad/g, ''), siet) + '</span>'
      + (aj ? '<i class="pbu-aj">' + esc(D.ui.aj) + '</i>' : '') + '<b>' + esc(t) + '</b>' + (d ? '<small>' + esc(d) + '</small>' : '') + '</button>';
  }
  function kezdo(D, S) {
    var u = D.ui;
    return FO + ' class="pbu-h1" tabindex="-1" id="pbuCim">' + esc(u.h1) + FOV + '<p class="pbu-lead">' + esc(u.lead) + '</p>'
      + '<div class="pbu-racs pbu-celok">' + D.rend.map(function (id, n) { var c = D.cel[id]; return csempe(D, 'data-cel="' + id + '"', c.im, c.n, c.d, null, false, n < 6); }).join('') + '</div>'
      + '<div class="pbu-masik"><label for="pbuMas">' + esc(u.other) + '</label><div class="pbu-valasz"><input type="text" id="pbuMas" placeholder="' + esc(u.otherPh) + '" enterkeyhint="next" autocomplete="off"><button type="button" class="pbu-gomb" id="pbuMasGo" disabled>' + esc(u.next) + '</button></div></div>'
      + '<div class="pbu-mod" role="group" aria-label="' + esc(u.modeH) + '"><button type="button" data-egy="0" aria-pressed="' + !S.egy + '"><b>' + esc(u.step[0]) + '</b><small>' + esc(u.step[1]) + '</small></button><button type="button" data-egy="1" aria-pressed="' + !!S.egy + '"><b>' + esc(u.all[0]) + '</b><small>' + esc(u.all[1]) + '</small></button></div>';
  }
  function mini(D, S, k, most, n) { var a = tar(S).v[k.id]; return '<span class="pbu-mini' + (most ? ' pbu-most' : '') + '" aria-hidden="true">' + (!ertek(D, S, k) ? (n || '') : a.i != null ? kep(D, k.v[a.i][2], k.v[a.i][0], true) : PIPA) + '</span>'; }
  function lepesek(D, S) {
    var k = cel(D, S).k, u = D.ui;
    return '<ol class="pbu-lep" id="pbuLep" style="--n:' + k.length + '">' + k.map(function (x, n) {
      return '<li><button type="button" data-ug="' + n + '"' + (n === S.i ? ' aria-current="step"' : '') + ' aria-label="' + esc(u.stepA.replace('{n}', n + 1).replace('{c}', x.c) + (ertek(D, S, x) ? ', ' + u.stepOk : '')) + '">' + mini(D, S, x, n === S.i, n + 1) + '<span class="pbu-nev">' + esc(x.r || x.c) + '</span></button></li>';
    }).join('') + '</ol>';
  }
  function ero(D, S) {
    var n = szint(D, S), i, s = '';
    for (i = 1; i < 5; i++) s += '<i' + (i <= n ? ' class="pbu-v"' : '') + '></i>';
    return '<div class="pbu-ero">' + esc(D.ui.str) + ' <span aria-hidden="true">' + s + '</span> <b>' + esc(D.ui.lev[n]) + '</b></div>';
  }
  function epul(D, S) {
    var c = cel(D, S);
    return '<b>' + esc(c.kezd) + '</b>\n' + c.k.map(function (k) { var e = ertek(D, S, k); return e ? esc(k.c) + ': <mark>' + esc(e.length > 160 ? e.slice(0, 160) + '…' : e) + '</mark>' : '<span class="pbu-u">' + esc(k.c) + ': …</span>'; }).join('\n');
  }
  function kerd(D, S, k, n, tov) {
    var u = D.ui, t = tar(S), a = t.v[k.id], s = a && a.s != null ? a.s : '', pv = t.v[k.phq || 'mi'], ph = (k.phk && pv && pv.i != null && k.phk[pv.i]) || k.ph || '';
    var cim = S.egy ? 'pbuK' + n : 'pbuCim', T = S.egy ? 'h2' : 'h1', ke = kezdet(D, S, k), aj = ajanl(D, S, k);
    var h = '<div class="pbu-kerd" data-k="' + n + '" data-id="' + k.id + '"><' + T + ' class="pbu-q" tabindex="-1" id="' + cim + '">' + esc(k.q) + '</' + T + '>' + (k.s ? '<p class="pbu-sug">' + esc(k.s) + '</p>' : '');
    if (k.h) {
      h += '<textarea class="pbu-sajat" aria-labelledby="' + cim + '" placeholder="' + esc((k.sz ? '' : u.ex) + ph) + '">' + esc(s) + '</textarea>'
        + (ke.length ? '<div class="pbu-seg"><span>' + esc(u.seg) + '</span><div class="pbu-pill">' + ke.map(function (x) { return '<button type="button" data-ke="' + esc(x) + '"' + (s.indexOf(trim(x)) >= 0 ? ' hidden' : '') + '>' + esc(trim(x)) + '</button>'; }).join('') + '</div></div>' : '')
        + (tov ? '<div class="pbu-valasz pbu-ny">' + tov + '</div>' : '');
    } else {
      h += '<div class="pbu-racs pbu-o' + (k.v.length % 4 ? 3 : 4) + '">' + k.v.map(function (x, i) { return csempe(D, 'data-v="' + i + '"', x[2], x[0], x[3], !!a && a.i === i, aj === i, n === S.i); }).join('') + '</div>'
        + '<div class="pbu-valasz"><input type="text" class="pbu-sajat" aria-label="' + esc(u.ownA + ': ' + k.q) + '" placeholder="' + esc(u.own) + '" value="' + esc(s) + '" enterkeyhint="next" autocomplete="off">' + (tov || '') + '</div>';
    }
    return h + '</div>';
  }
  function kerdes(D, S) {
    var u = D.ui, c = cel(D, S), k = c.k[S.i], kesz = S.i === c.k.length - 1 || (S.jav && S.i > 0), bal;
    if (S.egy) bal = '<div class="pbu-fej"><button type="button" class="pbu-link" id="pbuVissza">← ' + esc(u.back) + '</button><button type="button" class="pbu-link" data-egy="0">' + esc(u.toStep) + '</button></div>' + FO + ' class="pbu-h1 pbu-kis" tabindex="-1" id="pbuCim">' + esc(c.n) + FOV
      + c.k.map(function (x, n) { return kerd(D, S, x, n); }).join('') + '<button type="button" class="pbu-gomb pbu-nagy" id="pbuMind">' + esc(u.allDone) + '</button>';
    else bal = '<div class="pbu-fej"><button type="button" class="pbu-link" id="pbuVissza">← ' + esc(u.back) + '</button><button type="button" class="pbu-link" id="pbuKihagy">' + esc(u.skip) + '</button></div>' + lepesek(D, S)
      + '<div class="pbu-be">' + kerd(D, S, k, S.i, '<button type="button" class="pbu-gomb" id="pbuTov"' + (ertek(D, S, k) ? '' : ' disabled') + '>' + esc(kesz ? u.done : u.next) + '</button>') + '</div>';
    return '<div class="pbu-ket"><div>' + bal + '</div><aside class="pbu-ept"><h2 class="pbu-h3">' + esc(u.build) + '</h2><div class="pbu-bub" id="pbuEpul">' + epul(D, S) + '</div><div id="pbuEro">' + ero(D, S) + '</div></aside></div>';
  }
  /** o: { lp, pii } — pii: a talált személyes adatok felsorolása (kész mondat) vagy ''. */
  function veg(D, S, o) {
    var u = D.ui, c = cel(D, S), t = tar(S), n = db(D, S), v = van(D, S);
    return '<div class="pbu-ket pbu-vege"><div class="pbu-be">' + FO + ' class="pbu-q" tabindex="-1" id="pbuCim">' + esc(n === c.k.length ? u.endFull : v ? u.endPart : u.endNone) + FOV + ero(D, S)
      + (S.szerk ? '<textarea id="pbuSzerk" aria-label="' + esc(u.editA) + '">' + esc(prompt(D, S)) + '</textarea>' : '<div class="pbu-bub pbu-kesz" id="pbuKesz">' + esc(prompt(D, S)) + '</div>')
      + '<div class="pbu-alatt"><button type="button" class="pbu-link" id="pbuAtir">' + esc(S.szerk ? u.editOk : u.edit) + '</button>' + (t.kezi != null && !S.szerk ? '<button type="button" class="pbu-link" id="pbuUjra">' + esc(u.orig) + '</button>' : '') + '</div>'
      + (t.regi != null ? '<p class="pbu-jelz">' + esc(u.changed) + ' <button type="button" class="pbu-link" id="pbuRegi">' + esc(u.bring) + '</button></p>' : '')
      + '<div id="pbuPii">' + pii(o) + '</div>'
      + '<button type="button" class="pbu-gomb pbu-nagy" id="pbuMasol" data-l="' + esc(u.copy) + '"' + (v ? '' : ' disabled') + '><span class="fx-btn-l">' + esc(u.copy) + '</span></button><p class="pbu-allap" id="pbuAllap" role="status"></p>'
      + (c.megj ? '<p class="pbu-megj">' + c.megj + '</p>' : '')
      + '<details class="pbu-hogy"' + (S.egy ? '' : ' open') + '><summary>' + esc(u.how) + '</summary><ol>' + u.hows.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol><p>' + esc(u.none) + ' <a href="' + esc((o && o.lp) || '') + '/tools">' + esc(u.noneL) + '</a></p></details></div>'
      + '<aside class="pbu-ept"><h2 class="pbu-h3">' + esc(u.ref) + '</h2><p class="pbu-sug">' + esc(u.refP) + '</p><div class="pbu-pill">' + c.fin.map(function (f, i) { return '<button type="button" data-fin="' + i + '" aria-pressed="' + (t.fin.indexOf(i) >= 0) + '">' + esc(f[0]) + '</button>'; }).join('') + '</div>'
      + '<h2 class="pbu-h3 pbu-m2">' + esc(u.ans) + '</h2><ul class="pbu-osz">' + c.k.map(function (k, i) { var e = ertek(D, S, k, 0); return '<li><button type="button" data-ug="' + i + '">' + mini(D, S, k) + '<span><small>' + esc(k.c) + '</small><span class="pbu-sz">' + esc(e || u.skipped) + '</span></span><em>' + esc(e ? u.change : u.add) + '</em></button></li>'; }).join('') + '</ul><button type="button" class="pbu-gomb pbu-m" id="pbuUj">' + esc(u.fresh) + '</button></aside></div>';
  }
  function pii(o) { return o && o.pii ? '<div class="fx-pii"><p>' + esc(o.pii) + '</p><button type="button" class="fx-btn fx-btn--masod" id="pbuPiiB"><span class="fx-btn-l">🛡️ ' + esc(o.piiBtn) + '</span></button></div>' : ''; }
  function kepernyo(D, S, o) { return !S.cel ? kezdo(D, S) : S.i < cel(D, S).k.length ? kerdes(D, S) : veg(D, S, o); }

  return { uj: uj, tar: tar, cel: cel, ertek: ertek, db: db, epit: epit, prompt: prompt, van: van, sajat: sajat, valaszt: valaszt, beir: beir, finom: finom, kovetkezo: kovetkezo, kihagy: kihagy, ugrik: ugrik, kezd: kezd, melylink: melylink,
    kezdet: kezdet, ajanl: ajanl, kezdo: kezdo, kerdes: kerdes, veg: veg, pii: pii, kepernyo: kepernyo, lepesek: lepesek, ero: ero, epul: epul };
}

/** A DOM-réteg: eseményt köt, kirajzol, a telefon „Vissza” gombját kezeli. Az oldalba a FORRÁSA kerül. */
export function pbKliens(M, E, D, O, masol) {
  var app = document.getElementById('pbuApp'), S = M.uj(false), ido = 0, mely = 0;
  function $(i) { return document.getElementById(i); }
  function mind(q, f, hol) { Array.prototype.forEach.call((hol || app).querySelectorAll(q), f); }
  function piiSzoveg() {
    if (!S.cel) return '';
    var n = [];
    E.keres(M.sajat(D, S)).forEach(function (t) { if (t.tipus === 'sajat') return; var x = (O.labels[t.tipus] || t.tipus).toLowerCase(); if (n.indexOf(x) < 0) n.push(x); });
    return n.length ? O.pii.replace('{list}', n.join(', ')) : '';
  }
  function o() { return { lp: O.lp, pii: piiSzoveg(), piiBtn: O.piiBtn }; }
  function rajzol(fokusz) {
    app.innerHTML = M.kepernyo(D, S, o());
    if (fokusz) { var c = $('pbuCim'); if (c) c.focus({ preventScroll: true }); var r = app.getBoundingClientRect(); if (r.top < 0 || r.top > window.innerHeight * 0.6) app.scrollIntoView({ block: 'start' }); }
  }
  // új képernyő = új lépés a böngésző előzményeiben; CSAK a feladat neve és a sorszám kerül bele, szöveg soha
  function lep(f) { f(); mely++; try { history.pushState({ pb: { cel: S.cel, i: S.i, m: mely } }, ''); } catch (e) {} rajzol(true); }
  function vissza() { if (mely > 0) { history.back(); return; } if (S.i && !S.egy) S.i--; else S.cel = null; S.jav = false; rajzol(true); }
  window.addEventListener('popstate', function (e) {
    var p = e.state && e.state.pb; clearTimeout(ido); S.jav = false; S.szerk = false; mely = p ? p.m : 0;
    if (p && p.cel && D.cel[p.cel]) { S.cel = p.cel; S.i = Math.min(p.i, M.cel(D, S).k.length); } else if (indulo && D.cel[indulo.cel]) { S.cel = indulo.cel; S.i = indulo.i; } else { S.cel = null; S.i = 0; }
    rajzol(true);
  });
  function frissit() {
    mind('[data-k]', function (d) {
      var id = d.getAttribute('data-id'), a = M.tar(S).v[id], t = d.querySelector('textarea');
      mind('[data-v]', function (b) { b.setAttribute('aria-pressed', String(!!a && a.i === +b.getAttribute('data-v'))); }, d);
      mind('[data-ke]', function (b) { b.hidden = t.value.indexOf(b.getAttribute('data-ke').replace(/\s+$/, '')) >= 0; }, d);
      var g = d.querySelector('.pbu-seg'); if (g) g.hidden = !g.querySelector('[data-ke]:not([hidden])');
    });
    var k = M.cel(D, S).k[S.i], b = $('pbuTov'); if (b && k) b.disabled = !M.ertek(D, S, k);
    if ($('pbuEro')) $('pbuEro').innerHTML = M.ero(D, S);
    if ($('pbuEpul')) $('pbuEpul').innerHTML = M.epul(D, S);
    if ($('pbuLep')) $('pbuLep').outerHTML = M.lepesek(D, S);
  }
  function tovabb() { lep(function () { M.kovetkezo(D, S); }); }
  function irt(t) { M.beir(D, S, t.parentNode.closest('[data-k]').getAttribute('data-id'), t.value); frissit(); }
  function masFeladat() { var t = $('pbuMas').value; if (!/\S/.test(t)) return; lep(function () { M.kezd(D, S, 'other'); M.tar(S).v = {}; M.beir(D, S, 'te', t); if (!S.egy) S.i = 1; }); }
  function allapot(t) { if ($('pbuAllap')) $('pbuAllap').textContent = t; }
  app.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || b.disabled) return;
    function d(n) { return b.getAttribute('data-' + n); }
    clearTimeout(ido);
    if (d('cel')) lep(function () { M.kezd(D, S, d('cel')); });
    else if (d('egy')) {
      S.egy = d('egy') === '1';
      if (S.cel) { rajzol(true); return; }
      mind('[data-egy]', function (x) { x.setAttribute('aria-pressed', String((x.getAttribute('data-egy') === '1') === S.egy)); });
    } else if (d('v') != null) {
      var w = b.closest('[data-k]'), id = w.getAttribute('data-id'), v = d('v');
      w.querySelector('.pbu-sajat').value = ''; M.valaszt(D, S, id, +v);
      if (S.egy && id === 'mi') { var y = window.pageYOffset; rajzol(); window.scrollTo(0, y); app.querySelector('[data-id="mi"] [data-v="' + v + '"]').focus({ preventScroll: true }); return; }
      frissit(); if (!S.egy) ido = setTimeout(tovabb, 260);
    } else if (d('ke')) {
      var t = b.closest('[data-k]').querySelector('textarea'); t.value = (/\S/.test(t.value) ? t.value.replace(/\s+$/, '') + '\n' : '') + d('ke');
      t.focus(); t.setSelectionRange(t.value.length, t.value.length); irt(t);
    } else if (d('ug') != null) {
      var n = +d('ug'); lep(function () { M.ugrik(S, n); });
      if (S.egy && $('pbuK' + n)) { $('pbuK' + n).focus({ preventScroll: true }); $('pbuK' + n).scrollIntoView({ block: 'start' }); }
    } else if (d('fin') != null) {
      var be = M.finom(D, S, +d('fin')), tar = M.tar(S);
      mind('[data-fin]', function (x) { x.setAttribute('aria-pressed', String(tar.fin.indexOf(+x.getAttribute('data-fin')) >= 0)); });
      if ($('pbuKesz')) $('pbuKesz').textContent = M.prompt(D, S); if ($('pbuSzerk')) $('pbuSzerk').value = M.prompt(D, S);
      allapot(be ? D.ui.added : D.ui.removed);
    } else if (b.id === 'pbuAtir') { S.szerk = !S.szerk; M.tar(S).regi = null; rajzol(); (S.szerk ? $('pbuSzerk') : $('pbuAtir')).focus(); }
    else if (b.id === 'pbuUjra') { M.tar(S).kezi = null; rajzol(); $('pbuAtir').focus(); }
    else if (b.id === 'pbuRegi') { M.tar(S).kezi = M.tar(S).regi; M.tar(S).regi = null; rajzol(); $('pbuAtir').focus(); }
    else if (b.id === 'pbuTov') tovabb();
    else if (b.id === 'pbuMind') lep(function () { S.i = M.cel(D, S).k.length; S.jav = false; });
    else if (b.id === 'pbuKihagy') lep(function () { M.kihagy(D, S); });
    else if (b.id === 'pbuVissza') vissza();
    else if (b.id === 'pbuUj') lep(function () { S = M.uj(S.egy); indulo = null; });
    else if (b.id === 'pbuMasGo') masFeladat();
    else if (b.id === 'pbuMasol') { masol(M.prompt(D, S), b, D.ui.copied); allapot(D.ui.copied); }
    else if (b.id === 'pbuPiiB') { try { sessionStorage.setItem(O.kulcs, M.prompt(D, S)); } catch (x) {} location.href = O.spUrl; }
  });
  app.addEventListener('input', function (e) {
    var t = e.target;
    if (/pbu-sajat/.test(t.className)) { clearTimeout(ido); irt(t); }
    else if (t.id === 'pbuMas') $('pbuMasGo').disabled = !/\S/.test(t.value);
    else if (t.id === 'pbuSzerk') { M.tar(S).kezi = t.value === M.epit(D, S) ? null : t.value; $('pbuPii').innerHTML = M.pii(o()); $('pbuMasol').disabled = !/\S/.test(t.value); }
  });
  app.addEventListener('keydown', function (e) {
    var t = e.target; if (e.key !== 'Enter' || t.tagName !== 'INPUT') return;
    if (t.id === 'pbuMas') { e.preventDefault(); masFeladat(); } else if ($('pbuTov') && !$('pbuTov').disabled) { e.preventDefault(); clearTimeout(ido); tovabb(); }
  });
  var indulo = null;
  if (M.melylink(D, S, location.search)) indulo = { cel: S.cel, i: S.i };
  var regi = history.state && history.state.pb;   // frissítés (F5) után: a válaszok elvesztek, a lépés ne legyen üres végoldal
  if (regi) { try { history.replaceState(null, ''); } catch (e) {} }
  if (indulo) rajzol();
}

const escH = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Az oldal <main>-je. sz = eszkozSzoveg(LANG) (béta-jelzés, személyesadat-szövegek, linkek). */
export function promptEpitoUjHtml(ny, sz, { lp = '', hirdetes = '', kreator = false } = {}) {
  const M = pbMag(), D = pbAdat(ny, { kreator });
  const O = { lp, kulcs: ATADAS_KULCS, spUrl: `${lp}/${ESZKOZ_UTAK.sp}`, pii: sz.pb.pii, piiBtn: sz.pb.piiBtn, labels: sz.labels };
  return `<div class="fx-page pbu">
  <a class="fx-vissza-link" href="${lp}/prompts">← ${escH(sz.vissza)}</a>
  <p class="fx-badges pbu-badges"><span class="fx-badge"><span aria-hidden="true">${sz.pb.emoji}</span> ${escH(sz.local)}</span><span class="fx-beta">🧪 ${escH(sz.beta)}</span></p>
  <section id="pbuApp" class="pbu-app" aria-label="${escH(sz.pb.name)}">${M.kezdo(D, M.uj(false))}</section>
  ${hirdetes}
  <p class="fx-more"><a href="${lp}/${ESZKOZ_UTAK.sp}">${sz.sp.emoji} ${escH(sz.sp.name)}</a> · <a href="${lp}/prompts">📋 ${escH(sz.pb.library)}</a></p>
  <p class="pbu-kepek">${escH(D.ui.imgs)}</p>
</div>
<script>
(function(){${KOZOS_JS}
  (${pbKliens.toString()})((${pbMag.toString()})(), (${eszkozMag.toString()})(), ${jsonBe(D)}, ${jsonBe(O)}, masol);
})();
</script>`;
}
