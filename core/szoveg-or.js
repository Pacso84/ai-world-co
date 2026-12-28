// 🧹 SZÖVEG-ŐR a kész cikk- és útmutató-lapokon (2026-12-08, user: „ezek a hibák ne forduljanak elő többet”).
//
// A 12-08-i külső átnézés négy, a látogató szemében „félkésznek” látszó hibát talált; mind a sablonból
// jött, és mind javítva (3a960ddd). Ez az őr a CI-ban, a build UTÁN, a deploy ELŐTT nézi az összes en/hu/es
// cikklapot (core/output-guard.js), és ha bármelyik visszatér, a napi Telegram-riport 🧩 KIMENET-ŐR sorában
// MAGYARUL szól (lapszám + példa). Nem blokkol (a kimenet-őr `|| true`), de nem is néma.
//
//   ARVA_CSILLAG      nyers ** a látható szövegben (kódblokkon kívül) — pl. a 💬 Példa-dobozban (137 lap volt)
//   ARVA_KETTOSPONT   a ✅/🔄 doboz szövege kettősponttal kezdődik („: You see…”) (41 lap volt)
//   TERKEP_SZOKOZEP   az útiterv-címke szó közepén vágva („…action bet…”) (~1200 lap volt)
//   DOBOZ_NYERS_KOD   a 💬 dobozban élő <script>/<!-- --> (12-25: egy cikk közepe eltűnt) vagy nyers [link](…)
//   DOBOZ_IDEZOJEL    a 💬 doboz szövege nyers „>” idézetjellel kezdődik (12-26: 39 útmutató, 110 doboz volt)
//   DOBOZ_DUPLA_KEZDES a ✅ doboz szövege újrakezdi a doboz címét (12-26: 253 es + 30 hu útmutató volt)
//   CIMKE_OSSZEFOLY   a #címkék között nincs szóköz → szövegként „#a#b” (minden angol cikk volt)
//   FORRAS_NYOM       „in the text we have”, „A forrás nem írja…”, nem létező „külön útmutatónk” (12-28)
//   ROSSZ_NYELV       a /hu/ vagy /es/ cikklap szövege más nyelven van (12-28: két spanyol oldal magyarul volt kint)
//
// Tiszta függvény (fájlt nem olvas) → core/szoveg-or.test.js a VALÓDI 12-08-i hibás HTML-darabokkal.

import { forrasNyom } from './forras-nyom.js';
import { masNyelven } from './translation-guard.js';

const ent = s => String(s ?? '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const szoveg = h => ent(String(h ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Egy lap hibái: { csillag, kettospont, terkep, cimke } — mindegyik az első példa szövege vagy ''. */
export function lapSzovegHibak(h) {
  const html = String(h ?? '');
  const cikk = (html.match(/<article\b[\s\S]*?<\/article>/) || [''])[0];
  const ki = { csillag: '', kettospont: '', terkep: '', cimke: '', doboz: '', idezojel: '', dupla: '' };
  if (!cikk) return ki;
  // 1. árva ** — kód, űrlap, szkript nélkül
  const lathato = szoveg(cikk.replace(/<(pre|code|textarea|script|style)\b[\s\S]*?<\/\1>/g, ' '));
  const cs = lathato.match(/.{0,30}\*\*.{0,30}/);
  if (cs) ki.csillag = cs[0].trim();
  // 1c. az író munkapéldányára utaló mondat (a másolható 💬 doboz és az idézet nélkül)
  const nyom = forrasNyom(szoveg(cikk.replace(/<(pre|code|textarea|script|style|blockquote)\b[\s\S]*?<\/\1>/g, ' ').replace(/class="g-prompt__box">[\s\S]*?<\/span>/g, '>')));
  if (nyom) ki.forras = nyom;
  const lapNyelv = (html.match(/<html[^>]*\blang="(hu|es)/) || [])[1];
  const mas = lapNyelv && masNyelven((cikk.match(/<(?:p|li)\b[^>]*>[\s\S]*?<\/(?:p|li)>/g) || []).join(' '), lapNyelv);
  if (mas) ki.nyelv = `${lapNyelv} oldal ${mas} szöveggel`;
  // 1a. nyers „>” idézetjel a 💬 doboz elején
  const ij = cikk.match(/class="g-prompt__box">\s*(&gt;\s[\s\S]{0,80})/);
  if (ij) ki.idezojel = szoveg(ij[1]);
  // 1b. a 💬 dobozban élő HTML (a példakód lefutna / eltűnne) vagy nyers markdown-link
  for (const m of cikk.matchAll(/class="g-prompt__box">([\s\S]{0,4000}?)<\/span>(?:<button|<\/div>)/g)) {
    const h2 = m[1].match(/<(?:script|style|iframe|!--)[\s\S]{0,60}/i) || m[1].replace(/<code>[\s\S]*?<\/code>/g, '').match(/\[[^\]\n]{1,80}\]\(https?:[^)]{0,60}/);
    if (h2) { ki.doboz = h2[0].trim(); break; }
  }
  if (!ki.doboz) ki.doboz = (cikk.match(/&lt;(?:div|span) class=&quot;g-prompt[\s\S]{0,60}/) || lathato.match(/```.{0,40}/) || [''])[0];   // a saját dobozunk kódként / félbevágott kódblokk
  // 2. doboz-szöveg kettősponttal kezdődik
  const kp = cikk.match(/class="g-(?:ok|diff)__lbl">[^<]*<\/span>\s*(?:<p>\s*)?(?:<strong>\s*)?:[\s\S]{0,60}/);
  if (kp) ki.kettospont = szoveg(kp[0].replace(/^[^>]*>/, ''));
  // 2b. a ✅ doboz szövege megismétli a doboz címét („Sabrás que funcionó cuando Sabrás que ha funcionado cuando…”)
  for (const m of cikk.matchAll(/class="g-ok__lbl">[^<]*<\/span>([\s\S]{0,300})/g)) {
    const sz = szoveg(m[1].replace(/<[^>]*$/, ''));
    if (/^(?:you['’]ll know (?:it|this|that)\b|sabrás (?:que|si) |akkor (?:tudod|fogod tudni|látod|sikerült|csinál)|(?:onnan |abból )?(?:tudod|tudhatod), hogy (?:sikerült|működ))/i.test(sz)) { ki.dupla = sz; break; }
  }
  // 3. útiterv-címke szó közepén: a „…” előtti rész után a lépéscímben NEM szóköz jön
  const cimkek = [...cikk.matchAll(/class="g-map__lbl">([\s\S]*?)<\/span>/g)].map(m => szoveg(m[1]));
  const lepesek = [...cikk.matchAll(/class="g-step__h"[^>]*>([\s\S]*?)<\/h[2-4]>/g)].map(m => szoveg(m[1]));
  cimkek.forEach((c, i) => {
    if (ki.terkep || !c.endsWith('…') || !lepesek[i]) return;
    const eleje = c.slice(0, -1);
    const kov = lepesek[i].startsWith(eleje) ? lepesek[i].charAt(eleje.length) : ' ';
    if (kov && /[\p{L}\p{N}]/u.test(kov) && !eleje.endsWith('-')) ki.terkep = c;   // „naptár-…” = kötőjelnél, jó
  });
  // 4. összeragadt címkék
  if (/<\/span><span class="minitag">/.test(cikk)) ki.cimke = (cikk.match(/class="article__tags">[\s\S]{0,80}/) || [''])[0].replace(/<[^>]+>/g, '');
  return ki;
}

const NEVEK = {
  csillag: ['ARVA_CSILLAG', 'lapon nyers „**” csillag látszik a szövegben'],
  kettospont: ['ARVA_KETTOSPONT', 'lapon kettősponttal kezdődik a ✅/🔄 doboz szövege'],
  terkep: ['TERKEP_SZOKOZEP', 'útmutatóban szó közepén van elvágva az útiterv-címke'],
  doboz: ['DOBOZ_NYERS_KOD', 'útmutatóban a 💬 dobozban élő HTML-kód vagy nyers link van'],
  idezojel: ['DOBOZ_IDEZOJEL', 'útmutatóban nyers „>” jellel kezdődik a 💬 doboz szövege'],
  dupla: ['DOBOZ_DUPLA_KEZDES', 'útmutatóban a ✅ doboz szövege megismétli a doboz címét'],
  forras: ['FORRAS_NYOM', 'lapon az író munkaanyagára utaló mondat van'],
  nyelv: ['ROSSZ_NYELV', 'lap szövege nem a lap nyelvén van'],
  cimke: ['CIMKE_OSSZEFOLY', 'cikkben szóköz nélkül ragadnak össze a #címkék'],
};

/** @param {{f:string,h:string}[]} lapok  @returns {object[]} kimenet-őr leletek (üres = rendben) */
export function szovegOrEllenorzes(lapok) {
  const gyujt = { csillag: [], kettospont: [], terkep: [], cimke: [], doboz: [], idezojel: [], dupla: [], forras: [], nyelv: [] };
  for (const { f, h } of lapok || []) {
    const k = lapSzovegHibak(h);
    for (const t of Object.keys(gyujt)) if (k[t]) gyujt[t].push({ f, pelda: k[t] });
  }
  return Object.entries(gyujt).filter(([, v]) => v.length).map(([t, v]) => ({
    code: NEVEK[t][0],
    uzenet: `🧹 ${v.length} ${NEVEK[t][1]} — pl. ${v[0].f.replace(/\.html$/, '')}: „${v[0].pelda.slice(0, 60)}”`,
    db: v.length,
    pelda: v.slice(0, 10).map(x => x.f),
  }));
}
