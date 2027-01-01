// ===================================================================
// ÁLLÍTÁS ↔ FORRÁS ŐR (2026-12-31, user: „ami hiba van, mindenre legyen szabály, vagy ez legyen automatikus”)
//
// A hivatalos forrással való összevetés 3. adagjában talált, élő cikkekben álló hibatípusok. Mindegyik elutasít
// (core/auto-check-codes.js), a teszt a VALÓDI hibás mondatokkal fut; nyilvántartás: core/hiba-szabalyok.js.
//   SILENCE_OVERCLAIM  „GitHub does not say which plan the app requires” — csak a bejegyzést olvastuk, a súgó megírja.
//   SHARE_OF_REQUESTS  „Some creators went further: 29% combined…” — a 29% a KÉRÉSEK aránya, nem az embereké.
//   THIRD_PARTY_PLAN   a Zapier blogja alapján állítottuk, hogy a Claude bővítményeihez fizetős csomag kell (nem kell).
//   COUNT_TOO_NARROW   „Picsart now offers two AI video models” — a forrás szerint 150+ van, ez a két ÚJ.
//   EXAMPLE_INCOMPLETE a mintakérésből hiányoztak a címkék, amelyeket a következő lépés eredményként várt.
//   CLAIM_BY_OTHER     „Dropbox and OpenAI have made claims about speed” — csak a Dropbox mondta; vagy „nem független mérés”,
//                      miközben a forrás külső mérőt (Artificial Analysis) idéz.
//   ACCESS_TOO_WIDE    „you may see it in Google Search” — a forrás szerint ott csak az AI Pro- és Ultra-előfizetők kapják.
//   DUPLICATE_LABEL    két „If you already use it” pont, a másodikban „(as a second note)” — bent felejtett szerkesztői jegyzet.
//   SCOPE_WIDER        „matters more than ever”, „tells you where AI video work is heading” — a forrásban nincs ilyen.
// ===================================================================
import { kiadoNevek } from './forras-hamis-hiany.js';

const torzs = md => String(md || '').replace(/^---[\s\S]*?\n---/, '');
const mondatok = md => torzs(md).split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
const CEG = '(?:GitHub|Google|OpenAI|Anthropic|Microsoft|Meta|Apple|Amazon|Picsart|Zapier|Adobe|ElevenLabs|Perplexity|Mistral|MiniMax|Moonshot|xAI|Nvidia|NVIDIA|Samsung|Canva|Salesforce)';

// A cég egésze „nem mondja” ≠ a bejegyzés nem mondja: az előbbihez az összes súgólapját ismerni kellene.
const HALLGAT = new RegExp(String.raw`(?<!['’]s )\b${CEG} (?:(?:does not|doesn['’]t|did not|didn['’]t) (?:\w+ly )?(?:say|list|state|specify|mention|explain|spell out|name|give|confirm|publish|disclose|share (?:which|what|whether|how|when|any|details?))|has not said|hasn['’]t said)\b[^.]*\b(?:plans?|accounts?|subscriptions?|tiers?|countr(?:y|ies)|regions?|languages?)\b`);
export const cegHallgat = md => mondatok(md).filter(m => HALLGAT.test(m));

const EMBER = /\b(?:creators?|people|users|marketers|businesses|teachers|students|developers)\b/i;
const KERES = /\b(?:requests?|prompts?|briefs?|generations?|clips?|videos? (?:requests?|prompts?))\b/i;
/** Százalék, amelyet a cikk emberekre mond, a forrás viszont csak kérésekre. */
export function keresbolEmber(md, forras) {
  const f = String(forras || '').replace(/\s+/g, ' '), out = [];
  if (!f) return out;
  const fm = f.split(/(?<=[.!?])\s+/);
  for (const m of mondatok(md)) for (const x of m.matchAll(/(\d+(?:\.\d+)?)\s?%/g)) {
    const elott = m.slice(0, x.index);
    if (!EMBER.test(elott) || KERES.test(elott)) continue;
    // a „29% went further…” mondat alanya az előző mondatban van → azzal együtt nézzük
    const hely = fm.map((s, i) => (new RegExp(String.raw`(?<![\d.])${x[1].replace('.', '\\.')}\s?%`).test(s) ? (fm[i - 1] || '') + ' ' + s : '')).filter(Boolean);
    if (hely.length && hely.every(s => KERES.test(s) && !/\b(?:of|among) [^.%]{0,30}\b(?:creators|people|users|marketers|developers|teachers|students)\b|\bcreators who\b|%[^.]{0,25}\b(?:creators|people|users|marketers|developers|teachers|students)\b/i.test(s))) { out.push(m); break; }
  }
  return out;
}

const TERMEK_CEG = Object.freeze({ claude: ['claude', 'anthropic'], chatgpt: ['openai', 'chatgpt'], gemini: ['google'], copilot: ['github', 'microsoft'], perplexity: ['perplexity'], grok: ['xai', 'grok'] });
const CSOMAG = /(?<!not )\b(?:requires?|needs?|only|available|included?|allows?|limited)\b[^.]*\b(?:paid|free|all|every|Pro|Plus|Team|Enterprise) (?:[a-z]+ )?plans?\b/;
/** Más cég termékének csomagjáról mond tényt, úgy, hogy a termék gazdája nincs a források közt, és a mondat sem rá hivatkozik. */
export function idegenCsomag(md, linkek) {
  const kiadok = (linkek || []).map(kiadoNevek);
  if (!kiadok.length || kiadok.some(k => !k.length)) return [];
  const van = kiadok.flat();
  return mondatok(md).filter(m => {
    const t = m.match(/\b(Claude|ChatGPT|Gemini|Copilot|Perplexity|Grok)\b/);
    if (!t || !CSOMAG.test(m)) return false;
    const gazda = TERMEK_CEG[t[1].toLowerCase()];
    if (van.some(v => String(md).toLowerCase().includes(v + ' ' + t[1].toLowerCase()))) return false;   // „Zapier Copilot”: a kiadó saját terméke
    return !gazda.some(g => van.includes(g)) && !/\b(?:Anthropic|OpenAI|Google|GitHub|Microsoft|xAI|Perplexity)['’]s (?:own |official )?(?:help|support|documentation|pricing)/.test(m);
  });
}

const SZAM = { two: 2, three: 3, four: 4, five: 5, six: 6 };
/** „X now offers two AI video models”, miközben a forrás sokkal több modellt említ. */
export function szukKinalat(md, forras) {
  const nagy = Math.max(0, ...[...String(forras || '').matchAll(/\b(\d{2,4})\+?\s(?:other |more )?(?:[\w-]+ ){0,2}(?:models?|voices|apps|templates|connectors)\b/g)].map(m => +m[1]));
  return mondatok(md).filter(m => { const x = m.match(/\bnow (?:offers?|has) (two|three|four|five|six) (?!new\b|more\b|additional\b|other\b)(?:[\w-]+ ){0,3}(?:models|voices|apps|templates|connectors)\b/); return x && nagy > SZAM[x[1]] * 3; });
}

/** Az eredményként várt, idézőjeles címkék, amelyek az utasításfájlt létrehozó 💬 mintakérésben nem szerepelnek. */
export function hianyosMinta(md) {
  const t = torzs(md), minta = [...t.matchAll(/^.*💬.*$/gm)].map(m => m[0]).filter(s => /\bwith (?:these|the following) (?:instructions|rules)\b/i.test(s));
  if (!minta.length) return [];
  const vart = [...t.replace(/^.*💬.*$/gm, '').matchAll(/\b(?:should|must|will) (?:answer|reply|return|say|print) ["“]([^"”\n]{2,40}?)[.,]?["”]/g)].map(m => m[1]);
  return [...new Set(vart)].filter(v => !minta.some(s => s.includes(v)));
}

const TULZAS = /\bmatters? more than ever\b|\b(?:tells?|shows?) you where [^.]{3,50} (?:is|are) (?:heading|going)\b|\bwords matter less than\b|\bfor any (?:repeated|repetitive) [\w ]{0,20}tasks?\b|\bmore than you might (?:think|expect)\b|\bmore (?:\w+ ){1,4}than most (?:new |other |AI )|\b(?:clearer|better|fuller|sharper) (?:\w+ )?than most\b|\bfindings in mind\b[^.]*\bsince they come from\b|\b(?:quickest|fastest|easiest|simplest) of the (?:two|three|four|five|six)\b|\bare the most common candidates\b|\bthat (?:habit|step|change) alone will\b|\bis the (?:fastest|quickest) way to (?:learn|see)\b|\bstill protects you if\b/i;
export const tulzas = (md, forras) => mondatok(md).filter(m => { const x = m.match(TULZAS); return x && !String(forras || '').toLowerCase().includes(x[0].toLowerCase()); });

const KOZOS = new RegExp(String.raw`\b(${CEG.slice(3, -1)}|Dropbox) and (${CEG.slice(3, -1)}|Dropbox) (?:both )?(?:say|said|claim|promise|describe|have (?:said|made (?:\w+ )?claims?))\b`);
/** Két cégnek tulajdonít állítást, pedig a források közt az egyik nem szerepel kiadóként; vagy letagadja a külső mérést. */
export function masAllitasa(md, linkek, forras) {
  const kiadok = (linkek || []).map(kiadoNevek), van = kiadok.flat();
  const tudjuk = kiadok.length && kiadok.every(k => k.length);
  const kulso = /\bArtificial Analysis\b|\bindependent(?:ly)? (?:benchmark|tested|evaluated|testing)/i.test(String(forras || ''));
  return mondatok(md).filter(m => {
    const x = m.match(KOZOS);
    if (x && tudjuk && [x[1], x[2]].some(c => !van.includes(c.toLowerCase()) && !(TERMEK_CEG_ALIAS[c.toLowerCase()] || []).some(a => van.includes(a)))) return true;
    return kulso && /\b(?:own claims|own (?:results|numbers|figures)),? (?:and )?not (?:an )?independent\b/i.test(m);
  });
}
const TERMEK_CEG_ALIAS = Object.freeze({ meta: ['fb', 'facebook', 'whatsapp', 'instagram'], microsoft: ['github', 'windows', 'azure'], amazon: ['aws', 'aboutamazon'], google: ['googleblog', 'deepmind', 'withgoogle', 'youtube'], openai: ['chatgpt'], anthropic: ['claude'], bytedance: ['seed'] });

const KERESO_CSOMAG = /\b(?:AI (?:Pro|Ultra|Plus)[^.]{0,40}subscribers? in AI Mode|AI Mode in (?:Google )?Search if you[^.]{0,20} (?:AI Pro|AI Ultra|subscriber))/;
/** A Keresőben csak előfizetőknek jár, a cikk mégis csomag nélkül ajánlja. */
export function keresoMindenkinek(md, forras) {
  const f = String(forras || '').replace(/\s+/g, ' ');
  if (!KERESO_CSOMAG.test(f) || /\bAI (?:Pro|Ultra)\b/.test(torzs(md))) return [];
  return mondatok(md).filter(m => /\bGoogle Search\b/.test(m)).slice(0, 1);
}

// 5. adag (12-31). „available for paid ChatGPT plans”: a Go is fizetős csomag, a forrás mégis az ingyenessel együtt zárja ki.
const FIZETOS = /\bpaid (?:ChatGPT )?(?:plans?|subscribers?|users)\b/i;
export const fizetosMind = (md, forras) => (/\bFree and Go\b|\bGo and Free\b/.test(String(forras || '')) ? mondatok(md).filter(m => FIZETOS.test(m) && !/\bPlus\b/.test(m)) : []);
/** „Education” csomagnév nélkül, miközben a forrás Availability része csak az Education Plust sorolja. */
export function oktatasMind(md, forras) {
  const r = (String(forras || '').match(/\bAvailability\b[^]{0,500}/) || [''])[0];
  if (!/\bEducation Plus\b/.test(r) || /\bEducation (?:Fundamentals|Standard)\b|Fundamentals|Education: [^:]*Standard/.test(r)) return [];
  return mondatok(md).filter(m => /\bBusiness\b[^.]*\bEducation\b(?! Plus)/.test(m) && !/\bEducation Plus\b/.test(m));
}
/** Szigorú feltétel fellazítva: „roughly the original length”, a forrásban „keep their original length”. */
export const lazitott = (md, forras) => mondatok(md).filter(m => {
  const x = m.match(/\b(?:roughly|about|nearly|approximately|more or less) (?:the|their) (original|same|exact) (\w+)/i), f = String(forras || '');
  return x && new RegExp(String.raw`\b${x[1]} ${x[2]}\b`, 'i').test(f) && !new RegExp(String.raw`\b(?:roughly|about|nearly|approximately|close to|similar to|more or less)\b[^.]{0,20}\b${x[1]} ${x[2]}\b`, 'i').test(f);
});
/** „improved audio”, pedig a forrás a HALLÁSÁT (audio perception) mondja jobbnak, nem a hangját. */
export const hallasbolHang = (md, forras) => (/\baudio perception\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:improved|better) (?:audio|sound)\b(?! perception)/i.test(m)) : []);
/** „its main example”, ha a forrás nem nevez meg fő példát. */
export const foPelda = (md, forras) => (forras && !/\b(?:main|primary) example\b/i.test(forras) ? mondatok(md).filter(m => /\b(?:as|is) (?:its|the|their) (?:main|primary) example\b/i.test(m)) : []);
// 6. adag (12-31). „built on its Eleven v4 model”, a forrás szerint a hang az Eleven v4-HEZ készül („built for”).
export const raEpult = (md, forras) => mondatok(md).filter(m => {
  const x = m.match(/\bbuilt on (?:its |the |their )?(?:own )?([A-Z][\w-]*(?: v?\d[\w.]*)?)/), f = String(forras || '');
  return x && f.includes('built for ' + x[1]) && !new RegExp('(?:built|based|runs) on (?:its |the |our )?' + x[1].replace(/[.]/g, '\\.')).test(f);
});
/** „only if your organization enables it”, miközben a forrás szerint az új ügyfeleknél alapból BE van kapcsolva. */
export const alapbolBe = (md, forras) => (/\b(?:turns?|is|are) on by default\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bonly if (?:your|the|an) (?:organi[sz]ation|admin(?:istrator)?|company)\b[^.]*\b(?:enables?|turns?|switch(?:es)?)\b/i.test(m)) : []);
/** „nem tanít az adatokon”, de elmarad a forrás kivétele (a ChatGPT-ben megnyíló beszélgetésre a szokásos beállítás él). */
export const tanitasKivetel = (md, forras) => (/\bsubject to the same training settings\b/i.test(String(forras || '')) && !/\b(?:training|data) settings?\b/i.test(torzs(md)) ? mondatok(md).filter(m => /\b(?:doesn['’]t|does not|never|won['’]t) train\b/i.test(m)) : []);
/** Helymegjelölés a képernyőn („at the top of your Google apps”), ha a forrásban semmilyen ilyen hely nincs. */
export const kitalaltHely = (md, forras) => (forras && !/\b(?:top|bottom|sidebar|corner)\b/i.test(forras) ? mondatok(md).filter(m => /\b(?:at the (?:top|bottom) of (?:your|the) (?:\w+ )?(?:apps?|screen|page|window)|(?:top|bottom)[- ](?:right|left) corner|(?:left|right) sidebar)\b/i.test(m)) : []);
// 7. adag (12-31). A forrás kizár egy térséget (EU, EGT, Egyesült Királyság), a cikk nem szól róla: az ottani olvasó hiába keresi.
const TERSEG = String.raw`(?:\bU\.K\.|\bUK\b|\bEU\b|\bEEA\b|\bEuropean (?:Union|Economic Area)\b|\bEurope\b)`;
const KIZAR = new RegExp(String.raw`\b(?:excludes?|excluding|(?:not|isn['’]t|aren['’]t)(?: \w+)? available|unavailable|except)\b[^.]{0,60}${TERSEG}`, 'i');
export const kimaradtTerseg = (md, forras) => { const x = String(forras || '').match(KIZAR); return x && !/\b(?:EU|EEA|UK|European?)\b|\bU\.K\./.test(torzs(md)) ? [x[0]] : []; };
/** A forrás szerint jóváhagyást kér, mielőtt elküld / átír valamit; a cikk úgy írja, mintha magától intézné. */
export const elmaradtJovahagyas = (md, forras) => { const x = String(forras || '').match(/\b(?:first )?ask(?:s)? (?:for )?your (?:permission|approval|confirmation)\b/i); return x && !/\b(?:permission|approv|confirm)|\basks? (?:you|first|before)\b/i.test(torzs(md)) ? [x[0]] : []; };
/** A cikk szerint „jön” valahová, a forrás eleje szerint ott már elérhető. („AI Authorship Tracking Is Coming to Classrooms”: általános irány, nem hiba.) */
export const marElerheto = (md, forras) => {
  const eleje = String(forras || '').slice(0, 600), f = String(forras || '');
  const terjed = mondatok(md).filter(m => [...m.matchAll(/\brolling out (?:in|on|to) ((?:the )?[A-Z]\w+ app)\b/g)].some(x => f.includes('vailable today in ' + x[1])));
  if (terjed.length) return terjed;
  if (!/\b(?:is|are) (?:now|already) (?:available|live) (?:in|on|to)\b/i.test(eleje)) return [];
  return mondatok(md).filter(m => { const x = m.match(/\bcoming (?:soon )?to (?:its |the )?([A-Z]\w+)/i); return (x && eleje.includes(x[1])) || /\b(?:has not|hasn['’]t) given a launch date\b/i.test(m); });
};
// 8. adag (12-31). A forrás szerint még csak a tesztelők (Insiders) kapják, a cikk úgy írja, mintha mindenkinél ott lenne.
export const csakTesztelok = (md, forras) => { const x = String(forras || '').match(/\brolling out to (?:\w+ ){0,3}Insiders\b/i); return x && !/\bInsiders?\b/.test(torzs(md)) ? [x[0]] : []; };
/** Egyetlen akciós hét (Cyber Week) adata a cikkben az egész ünnepi időszaké lett. */
export const tagabbIdoszak = (md, forras) => (/\b(?:during|over|in) (?:this |the )?(?:past |last )?Cyber Week\b/i.test(String(forras || '')) && !/\bCyber Week\b/i.test(torzs(md)) ? mondatok(md).filter(m => /\bholiday (?:shopping|season|sales)\b/i.test(m)) : []);
/** A forrás kimondja, mi NINCS benne a számaiban, a cikk viszont csak a számokat adja tovább. */
export const kimaradtKorlat = (md, forras) => { const x = String(forras || '').match(/\bheadline numbers don['’]t include\b[^.(]*|\bWhat we still don['’]t know\b/i); return x && !/(?:\bnot|n['’]t|\bleaves? out|\bexcludes?|\bwithout) (?:\w+ ){0,3}(?:include|cover|count|train)/i.test(torzs(md)) ? [x[0]] : []; };
// 9. adag (12-31). „Users who have a Microsoft 365 Copilot license can ask Copilot…”: a cikk elején ott a helye, különben a többség hiába próbálja.
export const licencKell = (md, forras) => { const x = String(forras || '').match(/\bUsers (?:who have|with) an? ([A-Z][\w ]+?) license can\b/); return x && !/\blicen[sc]e/i.test((String(md || '').match(/^>.*$/m) || [''])[0]) ? [x[0]] : []; };
/** „Black Forest Labs points to its FLUX 3 Max model”, pedig ezt a Picsart írja: a forrásban nincs mondat, ahol a cég és a termék együtt áll. */
export const masAjanlja = (md, forras) => !forras ? [] : mondatok(md).filter(m => [...m.matchAll(/\b([A-Z][\w-]+(?: [A-Z][\w-]+)+) (?:also )?(?:points to|recommends|suggests) (?:its |the )?([A-Z][\w.-]*(?: [A-Z0-9][\w.-]*)+)/g)].some(([, ceg, mit]) => {
  const f = String(forras).toLowerCase().split(/(?<=[.!?])\s+/), c = ceg.toLowerCase(), t = mit.toLowerCase();
  return f.some(s => s.includes(c)) && f.some(s => s.includes(t)) && !f.some(s => s.includes(c) && s.includes(t));
}));
/** „This is the feature that surprises most people”: kitalált megfigyelés az olvasókról. */
export const kitaltOlvasok = (md, forras) => (/\bsurpris/i.test(String(forras || '')) ? [] : mondatok(md).filter(m => /\b(?:surprises?|confuses?|trips up) (?:most|many|a lot of) (?:people|users)\b/i.test(m)));
/** „in that skill's settings”, pedig a forrás nem mondja meg, hol van a kapcsoló. */
export const kitalaltBeallitas = (md, forras) => (!forras || /\bsettings?\b/i.test(forras) ? [] : mondatok(md).filter(m => /\bturn\b[^.]*\b(?:on|off)\b[^.]*\bin (?:that|the|each|its) (?:[\w'’]+ )?settings\b/i.test(m)));
/** A cikk önmagáról beszél: „This article does not list prices.” Az olvasónak semmit nem ad. */
export const arMegjegyzes = md => mondatok(md).filter(m => /\bthis (?:article|guide) (?:does not|doesn['’]t) list prices\b/i.test(m));
// 10. adag (12-31). „could run late, as long as a late finish is not a dealbreaker”: a forrásban a késői zárás KÍVÁNSÁG, nálunk feltétel lett.
export const kivansagbolFeltetel = (md, forras) => (/\b(?:but|though)\b[^.]*\b(?:isn['’]t|is not|not) a deal ?-?breaker\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:as long as|provided|if)\b[^.]*\bdeal ?-?breaker\b/i.test(m)) : []);
/** „searchable notes”, pedig a forrás nem mond keresést (kérdezni lehet a megbeszélésről, az más). */
export const kitalaltKereses = (md, forras) => (!forras || /search|\bfind\b|look up/i.test(forras) ? [] : mondatok(md).filter(m => /\bsearchable\b/i.test(m)));
/** „keep the connection read-only”: a kapcsolat a forrás szerint eleve csak olvas, nincs mit beállítani. */
export const adottBeallitas = (md, forras) => (/\bthrough a read-only connection\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:keep|set|make) (?:the|your|that) connection (?:to )?read-only\b/i.test(m)) : []);
/** Előre beígért eredmény: „notice how much faster you reach the pages”, „see how much better the suggestions get”. */
export const igertEredmeny = md => mondatok(md).filter(m => /\b(?:notice|see|feel) how much (?:faster|quicker|better|easier|sharper|smoother)\b/i.test(m));
/** „without constant supervision”: egy szűrő nem váltja ki a felügyeletet, és a forrás sem mondja. */
export const felugyeletNelkul = (md, forras) => (/\bsupervis/i.test(String(forras || '')) ? [] : mondatok(md).filter(m => /\bwithout (?:any |constant |your )?supervision\b/i.test(m)));
/** „in whatever language you think in”, miközben a forrás véges nyelvlistát ad. */
export const barmelyNyelv = (md, forras) => (/\b\d+ (?:\w+ )?languages\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:whatever|any) language you\b/i.test(m)) : []);
/** A forrás szerint alapból BE van kapcsolva, a cikk úgy írja, mintha a rendszergazdának kellene bekapcsolnia. */
export const alapbolBeKimaradt = (md, forras) => (/\bON by default for (?:eligible|most)\b/i.test(String(forras || '')) && !/\bby default\b/i.test(torzs(md)) ? mondatok(md).filter(m => /\bonce (?:an|your) admin(?:istrator)? has (?:enabled|turned)\b/i.test(m)) : []);
/** A Workspace-bejegyzés „Consumer:” sora megnevezi, melyik magánfiókos csomag kapja; a cikk hallgat róla. */
export const maganfiokKimarad = (md, forras) => { const x = String(forras || '').match(/\bConsumer: Google (AI (?:Pro|Plus|Ultra)[\w ]*?)(?= Other| Education| Frontline| Resources| Nonprofit| Note|\s*\(|$)/); return x && !/\bAI (?:Pro|Plus|Ultra)\b/.test(torzs(md)) ? [x[0]] : []; };
/** „Shorter notes”, pedig a forrás „Standard-length”-et mond: a normál hossz nem rövidebb, csak a hosszabb változat nincs meg. */
export const rovidebbJegyzet = (md, forras) => (/\bStandard ?-length\b/i.test(String(forras || '')) && !/\bshorter\b/i.test(forras) ? mondatok(md).filter(m => /\bshorter notes\b/i.test(m)) : []);
// 11. adag (12-31). „The announcement suggests starting with clear rules”: a bejelentésben ilyen tanács nincs, mi találtuk ki a nevében.
export const kitalaltTanacs = (md, forras) => (!forras || /\b(?:suggest|recommend|advis|should|tips?|best practice|start with)/i.test(forras) ? [] : mondatok(md).filter(m => /\b(?:announcement|post|article|source) (?:also )?(?:suggests|recommends|advises)\b/i.test(m)));
/** A forrás útmutató (/how-to-…), a cikk mégis „the announcement”-ként hivatkozik rá: nincs mit bejelenteni. */
export const utmutatoBejelentes = (md, linkek) => ((linkek || []).length && linkek.every(l => /\/how-to-/.test(String(l))) ? mondatok(md).filter(m => /\bthe announcement\b|['’]s announcement\b/i.test(m)) : []);
/** A záró részben bukkan fel először egy termék („the Tableau plugin is available now”): az olvasó nem tudja, mi az. */
export const zaroUjdonsag = md => { const [elotte, zaro] = torzs(md).split(/^## (?:Wrap-up|The bottom line|Bottom line).*$/m); return zaro ? [...zaro.matchAll(/\b[Tt]he ([A-Z][\w-]+(?: [A-Z][\w-]+)?) (?:plugin|app|extension)\b/g)].filter(x => !elotte.includes(x[1])).map(x => x[0]) : []; };
/** Az adat csak amerikai használatból jön, a cikk úgy írja, mintha mindenkire állna. */
export const csakAmerikaiAdat = (md, forras) => { const x = String(forras || '').match(/\b(?:aggregate|de-identified)[^.]{0,60}U\.S\.(?: English)? (?:activity|data|users)/i); return x && !/\bU\.S\. (?:English|users|data|activity|only)|\b(?:in|across|from) the (?:U\.S\.|United States)/i.test(torzs(md)) ? [x[0]] : []; };
/** A forrás felsorolásában „(API)” áll egy beállítás mellett, a cikk mégis a felületen kínálja mindenkinek. */
export const csakApiban = (md, forras) => [...String(forras || '').matchAll(/\b([A-Z][a-z]+): [^.:]{5,90} \(API\)\./g)].map(x => x[1]).filter(n => { const s = torzs(md).split('\n').find(l => l.includes('**' + n + '**')); return s && !/\bAPI\b/.test(s); });
// 12. adag (12-31). „Before a meeting that will be recorded, look for the Capturing badge”: a jelvény csak akkor látszik, amikor már rögzítenek.
export const korabbiJelveny = md => mondatok(md).filter(m => /\bbefore a (?:meeting|call)\b[^.]*\blook for the\b[^.]*\bbadge\b/i.test(m));
/** „clearer who is recording”: a forrás azt mondja, hogy MIT rögzítenek, nem azt, hogy ki. */
export const kiRogziti = (md, forras) => (/\bwho(?: is|['’]s) recording\b/i.test(String(forras || '')) ? [] : mondatok(md).filter(m => /\bwho is recording\b/i.test(m)));
/** A forrás egy újdonságot MINDEN Google-fióknak ad (magánfióknak is), a cikk csak a csomagokat sorolja. */
export const mindenkinekKimarad = (md, forras) => { const x = String(forras || '').match(/\bAvailable to all Google Workspace customers\b[^.]{0,80}\bpersonal Google accounts\b/i); return x && !/\bpersonal (?:Google )?accounts?\b|\b(?:for|to) (?:everyone|every account|all (?:users|Google))\b/i.test(torzs(md)) ? [x[0]] : []; };
/** Alapból bekapcsolt, de megbeszélésenként kikapcsolható: a cikk nem írja meg, hogy ki lehet kapcsolni. */
export const kikapcsolhatoKimarad = (md, forras) => { const x = String(forras || '').match(/\bON by default whenever\b[\s\S]{0,300}?\bUsers can turn off\b[^.]{0,60}/); return x && !/\bturn(?:ed|ing)? (?:[\w-]+ ){0,4}off\b/i.test(torzs(md)) ? [x[0].slice(-80)] : []; };
/** „Ask for a weekly pattern review”: ilyen időszakos összesítőt a forrás nem említ. */
export const kitaltOsszesito = (md, forras) => (!forras ? [] : mondatok(md).filter(m => { const x = m.match(/\bask (?:it )?for (?:a|your) (daily|weekly|monthly)\b/i); return x && !new RegExp({ daily: 'dai?ly?', weekly: 'week', monthly: 'month' }[x[1].toLowerCase()], 'i').test(forras); }));
/** „The attack was new”: a forrás nem mondja, hogy ilyen még nem volt. */
export const ujTamadas = (md, forras) => (/\bfirst (?:of its kind|time|known)\b|\bnew (?:kind|type|form) of attack\b|\bnever (?:been )?seen\b/i.test(String(forras || '')) ? [] : mondatok(md).filter(m => /\b(?:attack|scam) (?:was|is) new\b/i.test(m)));
/** „depends on … the current load”: a várakozás okát mi találtuk ki. */
export const kitaltTerheles = (md, forras) => (!forras || /\bload\b/i.test(forras) ? [] : mondatok(md).filter(m => /\b(?:current|server) load\b/i.test(m)));
/** „without setting anything up”: a forrás ezt nem ígéri. */
export const beallitasNelkul = (md, forras) => (!forras || /\bset(?:ting)?[ -]?up\b/i.test(forras) ? [] : mondatok(md).filter(m => /\bwithout setting anything up\b/i.test(m)));
/** „may someday help you”, pedig a forrás szerint már most elérhető. */
export const majdEgyszer = (md, forras) => (/\bavailable (?:via|now|today)\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:may|might|could) someday\b/i.test(m)) : []);
/** „According to MiniMax, that is enough room for…”: a hasonlat a miénk, nem a cégé. */
export const kitaltHasonlat = (md, forras) => (!forras || /\benough\b/i.test(forras) ? [] : mondatok(md).filter(m => /\b(?:According to [A-Z][\w-]+, |[A-Z][\w-]+ says )that(?: is|['’]s) enough (?:room|space)\b/.test(m)));
/** A forrás csak a GENERATÍV MI tanítását zárja ki, a cikk minden MI-tanítást. */
export const generativKimarad = (md, forras) => (/\bnot used to train generative AI models\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\btrain (?:its |their |Google['’]s )?AI models\b|\bout of AI training\b/i.test(m)) : []);
/** 13. adag: „now in public beta”, a forrás szerint viszont minden fióknak elérhető */
export const betaNincs = (md, forras) => (!forras || /\bbeta\b|\bpreview\b/i.test(forras) ? [] : mondatok(md).filter(m => /\b(?:in|new) public beta\b/i.test(m)));
/** 13. adag: „free accounts get a Pro trial through December 31, 2026”: a cikk hónapokig fent van, az ajánlat lejár */
export const lejaroAjanlat = md => mondatok(md).filter(m => /\b(?:trial|free|discount)\b[^.]*\b(?:through|until) (?:January|February|March|April|May|June|July|August|September|October|November|December) \d+/i.test(m));
/** 13. adag: „According to Qwen’s announcement”, pedig a forrás a Picsart bejegyzése */
export const idegenBejelentes = (md, linkek) => { const k = (linkek || []).map(kiadoNevek), van = k.flat(); return !k.length || !k.every(x => x.length) ? [] : [...torzs(md).matchAll(/\b[Aa]ccording to ([A-Z][\w-]+)['’]s (?:own )?(?:announcement|post|blog)\b/g)].filter(x => { const c = x[1].toLowerCase().replace(/[^a-z0-9]/g, ''); return !van.some(v => v.includes(c) || c.includes(v)) && !(TERMEK_CEG_ALIAS[c] || []).some(a => van.includes(a)); }).map(x => x[0]); };
/** 13. adag: a Meet beszédfordítása csak a jogosult előfizetőké, a cikk ezt nem írja */
export const meetElofizetes = (md, forras) => (/\bGoogle Meet\b[^.]{0,60}\beligible Google AI subscribers\b/i.test(String(forras || '')) && /\bGoogle Meet\b/.test(md) && !/\beligible\b|\bsubscri|\bAI (?:Pro|Ultra|Plus)\b/i.test(torzs(md)) ? mondatok(md).filter(m => /\bGoogle Meet\b/.test(m)).slice(0, 1) : []);
/** 13. adag: a gondolkodási szintet a forrás szerint a fejlesztők állíthatják, a cikk az olvasónak ajánlja */
export const fejlesztoiSzint = (md, forras) => (/\bdevelopers can (?:also )?(?:now )?adjust their thinking levels?\b/i.test(String(forras || '')) && !/\bdevelopers?\b[^.\n]*\bthinking level|\bthinking level[^.\n]*\bdevelopers?\b/i.test(torzs(md)) ? mondatok(md).filter(m => /\bthinking (?:level|setting)/i.test(m)).slice(0, 1) : []);
/** 13. adag: „Each example follows the same pattern … asks you to make the final call”: nem minden példában kérdez vissza */
export const egyformaPeldak = md => mondatok(md).filter(m => /\b(?:each|every) example follows the same pattern\b/i.test(m));
/** 13. adag: a rendszer magától is javít a futó automatizáláson, a cikk mégis csak azt írja: „you stay in control” */
export const onjavitasKimarad = (md, forras) => { const x = String(forras || '').match(/\b(?:find the problem and fix it|fixes it|fix any issues) on its own\b/i); return x && !/\bfix/i.test(torzs(md)) ? [x[0]] : []; };
/** 13. adag: „every plan includes access”, a forrás szerint viszont a több lépéses változathoz fizetős csomag kell */
export const fizetosKimarad = (md, forras) => { const x = String(forras || '').match(/\byou['’]ll need a paid plan\b[^.]*/i); return x && !/\b(?:paid|free) plan\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 13. adag: „current plugin version. If it is older than 2025.3”: a 2025.3 a JetBrains szerkesztő verziója, nem a bővítményé */
export const pluginVerzio = md => [...torzs(md).matchAll(/\bplugin version\. If it is older than 20\d\d\.\d/gi)].map(x => x[0]);
/** 13. adag: „AI review works better as a team”: a forrásban „often outperform” */
export const gyakranbolMindig = (md, forras) => (/\boften outperform/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bworks better as\b/i.test(m)) : []);
/** 13. adag: „Try Next with a written scene that has two speakers”: a többszereplős jelenet a másik modell tudása */
export const rosszSzereplos = (md, forras) => (!forras ? [] : mondatok(md).filter(m => { const x = m.match(/\bTry ([A-Z][\w.]+)\b[^.]*\btwo speakers\b/); return x && !String(forras).split(/(?<=[.!?])\s+/).some(s => s.includes(x[1]) && /\b(?:multi-speaker|several speakers|each speaker|two speakers)\b/i.test(s)); }));
/** 13. adag: a cikk végén ott maradt egy „---” vonal */
export const zaroVonal = md => (/\n---\s*$/.test(String(md || '')) ? ['---'] : []);
/** 14. adag: „10 Topaz models”, a hivatalos oldal szerint viszont már csak 5 van (hármat leváltottak) */
export const modellSzam = (md, forras) => { const SZ = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }, n = s => SZ[s.toLowerCase()] || +s, re = /\b(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten) (?:[A-Z][\w.-]+ )?models\b/gi; const f = new Set([...String(forras || '').matchAll(/\b(?:choose|pick) from (\d{1,2}|two|three|four|five|six|seven|eight|nine|ten) (?:[A-Z][\w.-]+ )?models\b/gi)].map(x => n(x[1]))); return f.size !== 1 ? [] : [...torzs(md).matchAll(/\b(?:choose|pick) from (\d{1,2}|two|three|four|five|six|seven|eight|nine|ten) (?:[A-Z][\w.-]+ )?models\b/gi)].filter(x => n(x[1]) > [...f][0]).map(x => x[0]); };
/** 14. adag: „people stopped typing short keywords”: a forrás szerint a kulcsszavak MELLETT kérdeztek mondatban is */
export const abbahagytak = (md, forras) => (/\balongside\b/i.test(String(forras || '')) && !/\bstopped\b/i.test(forras) ? mondatok(md).filter(m => /\b(?:people|users|shoppers|customers) (?:have )?stopped \w+ing\b/i.test(m)) : []);
/** 14. adag: „a 4K image in under 10 seconds”, a forrásban: „At its fastest” */
export const leggyorsabban = (md, forras) => { const x = [...String(forras || '').matchAll(/\bat its fastest\b[^.]*?\b(?:in )?under (\w+ (?:seconds?|minutes?))/gi)].map(y => y[1].toLowerCase()); return !x.length || /\bat (?:its|their) fastest\b|\bas (?:little|fast) as\b/i.test(torzs(md)) ? [] : mondatok(md).filter(m => x.some(t => m.toLowerCase().includes('under ' + t))); };
/** 14. adag: „Keep your brand colors and logo consistent …, as Pixlr advises”: a forrásban nincs szó logóról */
export const logoTanacs = (md, forras) => (!forras || /\blogos?\b/i.test(forras) ? [] : mondatok(md).filter(m => /\blogos?\b/i.test(m) && /\bas [A-Z][\w.-]+ (?:advises|recommends|suggests)\b/.test(m)));
/** 14. adag: „the brands that stood out made product details easy to find”, a forrás viszont tanácsot ad: „Brands that stand out will make …” */
export const jovobolMult = (md, forras) => (/\bthat stand out will\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bthat stood out\b/i.test(m)) : []);
/** 14. adag: „so features that depend on it keep working”: a rövid bejelentésben erről nincs szó */
export const mukodikMarad = (md, forras) => (!forras || /\b(?:keep|continue)s?\b[^.]{0,20}\bwork/i.test(forras) ? [] : mondatok(md).filter(m => /\bfeatures (?:that|which) depend on [^.]*\b(?:keep|continue)\b/i.test(m)));
/** 14. adag: „If your camera or connection is weaker, Meet will not be able to send Full HD”: a forrás csak azt mondja, hol van alapból bekapcsolva */
export const nemTudjaMajd = (md, forras) => (/\benabled by default on computers with\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bwill not be able to\b|\bwon['’]t be able to\b/i.test(m)) : []);
/** 14. adag: „Generative upscaling … is a type of AI model called a diffusion model”: a forrás ezt csak a Recover 3-ról írja */
export const diffuzioMind = (md, forras) => ((String(forras || '').match(/\bdiffusion\b/gi) || []).length === 1 ? mondatok(md).filter(m => /\bIt['’]s a type of AI model called a \*?diffusion\b/i.test(m)) : []);
/** 14. adag: „available through its own platform and a few partners”, a forrásban: „and other platforms” */
export const parPartner = (md, forras) => (/\band other platforms\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\ba few partners\b/i.test(m)) : []);
/** 15. adag: „… to Zapier Before November 30”: a cím és a cikk a határidő másnapján elavult */
export const hataridosCim = md => [...String(md || '').matchAll(/^(?:title:|# )[^\n]*\b(?:before|until|by) (?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}\b[^\n]*/gim)].slice(0, 1).map(x => x[0]);
/** 15. adag: „the announcement from ByteDance and Picsart”, pedig csak a Picsart írta */
export const kozosBejelentes = (md, linkek) => { const k = (linkek || []).map(kiadoNevek), van = k.flat(); return !k.length || !k.every(x => x.length) ? [] : [...torzs(md).matchAll(/\b(?:announcement|post|guide) (?:from|by) ([A-Z][\w-]+) and ([A-Z][\w-]+)/g)].filter(x => [x[1], x[2]].filter(n => { const c = n.toLowerCase(); return van.some(v => v.includes(c) || c.includes(v)); }).length === 1).map(x => x[0]); };
/** 15. adag: „readable on a phone”, a forrásban: „large enough to read on a laptop” */
export const telefonLaptop = (md, forras) => (/\bread on a laptop\b/i.test(String(forras || '')) && !/\bread(?:able)? on a phone\b/i.test(forras) ? mondatok(md).filter(m => /\bread(?:able)? on a phone\b/i.test(m)) : []);
/** 15. adag: a forrás figyelmeztet: „never a live customer account”, a képernyőfelvételről szóló cikk ezt kihagyta */
export const mintaAdatKimarad = (md, forras) => { const x = String(forras || '').match(/\bnever a live customer account\b/i); return x && !/\bsample data\b|\bdemo (?:account|environment)\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 15. adag: „in about the time it takes to write a text”, „takes minutes”: a forrás nem ír időt */
export const kitaltIdo = (md, forras) => (!forras || /\bminutes?\b/i.test(forras) ? [] : mondatok(md).filter(m => /\bin about the time it takes to\b|\btakes (?:only |just )?(?:a few )?minutes\b/i.test(m)));
/** 15. adag: „the workflow removes the background and redraws the subject”: az egyik sablon csak a színeket használja a fotóból */
export const mindenStilusra = (md, forras) => (/\bonly as a color reference\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bthe workflow removes the background\b/i.test(m) && !/\bmost\b|\bexcept\b|\bstyles?\b[^.]*\bthe workflow removes/i.test(m)) : []);
/** 15. adag: „an AI assistant like Claude, ChatGPT or Cursor”: a Cursor egyik forrásban sincs */
export const eszkozNincs = (md, forras) => (!forras ? [] : mondatok(md).flatMap(m => [...m.matchAll(/\bAI (?:assistant|agent|tool) (?:like|such as) ([A-Z][\w.]+)(?:, ([A-Z][\w.]+))?,? or ([A-Z][\w.]+)/g)]).filter(x => { const e = x.slice(1).filter(Boolean), nincs = e.filter(n => !forras.includes(n.replace(/\.$/, ''))); return nincs.length > 0 && nincs.length < e.length; }).map(x => x[0]));
/** 16. adag: a forrás kimondja: „unavailable for consumer use”, a cikk csak annyit ír, hogy a cég „nem közölte, mikor” */
export const nemFogyasztoi = (md, forras) => { const x = String(forras || '').match(/\b(?:unavailable|not available) for consumer use\b/i); return x && !/\b(?:unavailable|not (?:yet )?(?:available|open)) (?:for|to) (?:consumers?|everyday users|the public)\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 16. adag: words like "a little to the left", a forrásban: „a bit to the left” */
export const atirtIdezet = (md, forras) => { const n = s => String(s || '').toLowerCase().replace(/[“”„"’'.,!?]/g, '').replace(/\s+/g, ' ').trim(); const f = n(forras); return !f ? [] : [...torzs(md).matchAll(/\bsays that\b[^\n"“]{0,120}\bwords like ["“]([^"”\n]{6,60})["”]/g)].filter(x => !f.includes(n(x[1]))).map(x => x[1]); };
/** 16. adag: „Anyone can choose Hydrogen from the model drop-down”, a lábjegyzet szerint viszont az ingyenes felhasználó automatikus választással kapja */
export const ingyenesValaszt = (md, forras) => (/\bfree users will get access\b[^.]*\bauto model selection\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:anyone|everyone)\W+can (?:choose|pick|select)\b/i.test(m)) : []);
/** 16. adag: „The post names Claude, ChatGPT, and Cursor”: a bejegyzésben nincs szó a Cursorról */
export const megnevezettNincs = (md, forras) => (!forras ? [] : [...torzs(md).matchAll(/\b(?:post|guide|announcement|article) (?:names|mentions|lists) ([A-Z][\w.]+(?:, (?:and )?[A-Z][\w.]+)*(?:,? and [A-Z][\w.]+)?)/g)].filter(x => x[1].split(/, and |, | and /).some(n => !String(forras).includes(n.replace(/\.$/, '')))).map(x => x[0]));
/** 16. adag: a cikk a 8K-t emeli ki, de nem írja, hogy a hosszú kép csak 1K vagy 2K lehet */
export const hosszuKepMeret = (md, forras) => { const x = String(forras || '').match(/\bLong images render at ([^.]+)/i); return x && /\b8K\b/.test(md) && /\blong image/i.test(md) && !/\b1K\b/.test(md) ? [x[0]] : []; };
/** 17. adag: „a access key”, „a option”: magánhangzó előtt „an” kell */
export const anNevelo = md => [...torzs(md).matchAll(/\ba (?:(?!(?:one|once|oui|uni\w*|us\w*|eu\w*|ewe)\b)(?:[aio]|e(?!u))[a-z]{2,}(?:-[a-z]+)?)/g)].map(x => x[0]);
/** 17. adag: „check whether your software is on NVIDIA's supported list”: a bejegyzésben nincs ilyen lista */
export const tamogatottLista = (md, forras) => { const x = torzs(md).match(/\b(?:on [\w’']+(?:'s|’s) supported list|[\w’']+(?:'s|’s) list of supported)\b/); return forras && x && !/\b(?:supported (?:list|apps|software|applications)|list of supported|compatibility list)\b/i.test(String(forras)) ? [x[0]] : []; };
/** 17. adag: az RTX Spark Windows on Arm gép, a cikk viszont csak annyit ír: „native Windows versions” */
export const armKimarad = (md, forras) => { const n = (String(forras || '').match(/\bWindows on Arm\b/g) || []).length; return n > 1 && /\bWindows\b/.test(torzs(md)) && !/\bArm\b/.test(torzs(md)) ? ['Windows on Arm'] : []; };
/** 17. adag: a Meta-összekötő élő hirdetési fiókban módosíthat, de előtte engedélyt kér; a cikkből ez kimaradt */
export const engedelytKer = (md, forras) => { const x = String(forras || '').match(/\bcan make changes in your [\w ]*accounts?\b/i); return x && /\basks for your permission\b/i.test(String(forras)) && !/\basks?\b[^.]{0,40}\b(?:permission|approval|before)\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 17. adag: „Customize Connectors area”, a forrásban: Customize > Connectors, vagyis két egymás utáni menüpont */
export const menuOsszevonva = (md, forras) => [...String(forras || '').replace(/&gt;/g, '>').matchAll(/\b([A-Z][a-z]+) > ([A-Z][a-z]+)\b/g)].map(x => x[1] + ' ' + x[2]).filter((x, i, a) => a.indexOf(x) === i && new RegExp('\\b' + x + '\\b').test(torzs(md)));
/** 17. adag: „a partner store linked from the app”: a forrás csak az üzlet nevét írja */
export const kitaltPartnerbolt = (md, forras) => { const x = torzs(md).match(/\ba partner (?:store|shop|company|site)\b/i); return forras && x && !/\bpartner/i.test(String(forras)) ? [x[0]] : []; };
/** 18. adag: a forrás: „Users with personal Google accounts; Google AI Pro and Ultra”, a cikk szerint személyes fiókkal csak Pro és Ultra */
export const szemelyesFiokSzukitve = (md, forras) => { const x = String(forras || '').match(/\bUsers with personal Google accounts; Google AI [\w ,]+/); return x ? mondatok(md).filter(m => /\bpersonal (?:Google )?accounts?\b(?!,? and (?:to )?(?:Google AI|subscribers|people))[^.]*\bAI (?:Plus|Pro|Ultra)\b/i.test(m)) : []; };
/** 18. adag: „a custom voice that reads any text you give it, in seven languages”, pedig egy klónozott hang csak a saját nyelvén szól */
export const hangNyelve = (md, forras) => (/\bcloned voice speaks (?:only )?the language it was recorded in\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bvoice\b[^.]*\btext\b[^.]*\bin (?:\w+) languages\b/i.test(m)) : []);
/** 18. adag: „the more clean, consistent audio, the better”, a forrás szerint a minőség számít, nem a hossz */
export const tobbNemJobb = (md, forras) => (/\bquality matters more than (?:length|quantity)\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bthe more\b[^.]*\bthe better\b/i.test(m)) : []);
/** 18. adag: a klónozott hanggal készült beszéd vízjelet kap, a cikk nem említi */
export const vizjelKimarad = (md, forras) => { const x = String(forras || '').match(/\b(?:generated speech carries|every (?:image|video|clip) (?:carries|includes)|all (?:images|videos|clips|outputs) (?:carry|include)) an? (?:\w+ )?watermark\b/i); return x && !/\bwatermark|\bSynthID\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 18. adag: „Guardrails for prompts (preview)”, a cikk kész funkcióként írja */
export const elozetesKimarad = (md, forras) => { const x = String(forras || '').match(/\bGuardrails[\w ]{0,30} \(preview\)/); return x && /\bsafety\b|\bguardrails?\b/i.test(torzs(md)) && !/\bpreview\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 18. adag: „The steps follow fixed rules, so they run the same way every time”, a Zapier szerint van MI-t használó lépés is */
export const mindenLepesRogzitett = (md, forras) => (/\bAI (?:only )?for (?:the )?steps that need judgment\b/i.test(String(forras || '')) && !/\bAI\b[^.]*\b(?:judgment|decision|decide)/i.test(torzs(md)) ? mondatok(md).filter(m => /\bsteps follow fixed rules\b/i.test(m)) : []);
/** 19. adag: „OpenAI's newest coding models”: néhány hét múlva nem igaz (11 élő cikk, a GPT-6.2 és a Flux 3 után már jött újabb) */
export const legujabbModell = md => [...String(md || '').matchAll(/^(?:title:|subtitle:|# )[^\n]*\b(?:newest|latest)\b[^\n.]{0,40}\bmodels?\b|\b(?:is|its|called|[A-Z][\w ]*['’]s) (?:the )?newest (?:[\w-]+ ){0,3}\**(?:image |video |voice )?(?:models?|family)\b/gm)].map(x => x[0]);
/** 19. adag: „OpenAI says both models show stronger coding judgment”, pedig ezt a GitHub írta a saját oldalán */
export const masCegMondja = (md, linkek) => ((linkek || []).length && linkek.every(l => /github\.blog/.test(String(l))) ? mondatok(md).filter(m => /\b(?:OpenAI|Anthropic|Google|xAI|Moonshot AI) (?:says|reports|claims)\b/.test(m)) : []);
/** 19. adag: „that step is no longer required”, a forrás szerint az utasításos mód csak egy másik lehetőség, a betanított modell megmaradt */
export const masikUtMarad = (md, forras) => (/\b(?:offer|as) (?:\w+ )?an alternative (?:method|way)\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bno longer (?:required|needed|necessary)\b/i.test(m) && !/\bif you\b|\boption/i.test(m)) : []);
/** 19. adag: „ki használhatja” cikk, amelyből kimaradt, hogy a Feladat mód csak hat országban indul */
export const orszagKimarad = (md, forras) => { const x = String(forras || '').match(/\b(?:rolling out|available)\b[^.]{0,90}\bacross the U\.S\.(?:, [A-Z][^.]*)?/); return x && !/\bU\.S\.|\bUnited States\b|\bAmerican customers\b/.test(torzs(md)) ? [x[0]] : []; };
/** 19. adag: a forrás tetején álló frissítés („now powered by GPT-6.3 Astra”) kimaradt */
export const azotaMasModell = (md, forras) => { const x = String(forras || '').match(/\bis now powered by ([A-Z]+[‑-]\d+(?:\.\d+)?)/); return x && !torzs(md).includes(x[1].replace('‑', '-')) ? [x[0]] : []; };
/** 19. adag: „Availability … varies by plan, region, and workspace settings”, a cikk nem említi */
export const elerhetosegValtozik = (md, forras) => { const x = String(forras || '').match(/\bAvailability of [^.]{3,80} varies by [^.]+/); return x && !/\b(?:var(?:y|ies)|depends?|differs?)\b[^.]*\b(?:plan|region|country)/i.test(torzs(md)) ? [x[0]] : []; };
/** 20. adag: „on by default for your organization but can be disabled in the Admin console”, a cikk nem említi */
export const szervezetAlap = (md, forras) => { const x = String(forras || '').match(/\bon by default for your organization,? (?:but|and) can be (?:disabled|turned off)[^.]*/i); return x && !/\bby default\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 20. adag: „Zapier MCP (a standard that lets AI tools reach your apps)”: a szabvány az MCP, a Zapier MCP a Zapier saját kapcsolata */
export const mcpNemSzabvany = md => mondatok(md).filter(m => /\b[A-Z][\w-]+ MCP\*{0,2} \((?:a|an|the) (?:open )?standard\b/.test(m));
/** 20. adag: „MiniMax describes this as its first model for still images”, pedig ezt a Picsart írta */
export const gyartoLeirja = (md, linkek) => ((linkek || []).length && linkek.every(l => /picsart\.com/.test(String(l))) ? mondatok(md).filter(m => /\b(?:MiniMax|ByteDance|Black Forest Labs|OpenAI|Google|Runway|PixVerse|Ideogram|Kuaishou|Alibaba) describes (?:this|it) as its first\b/.test(m)) : []);
/** 20. adag: a forrás: az ingyenes csomagban nincs hangklónozás, a cikk nem szól róla */
export const ingyenesbenNincs = (md, forras) => { const x = String(forras || '').match(/\bfree plan\b[^.]{0,90}\bdoes not include [^.]+/i); return x && !/\bfree plan\b|\bpaid plan\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 20. adag: „testing with real people before deciding whether to keep it”: a Google ilyet nem írt */
export const kiserletSorsa = (md, forras) => (!forras || /\bdecid(?:e|ing) (?:whether|if)\b/i.test(forras) ? [] : mondatok(md).filter(m => /\bbefore (?:it )?decid(?:es|ing) (?:whether|if) to (?:keep|launch|release|continue)\b/i.test(m)));
/** 20. adag: „Choose the one your audience will find easiest to follow”: a Gemini hangja a felhasználónak szól, nem közönségnek */
export const kitaltKozonseg = (md, forras) => (/\bregional voices\b/i.test(String(forras || '')) && !/\baudience\b/i.test(forras) ? mondatok(md).filter(m => /\byour audience\b/i.test(m)) : []);
/** 21. adag: „According to the company's announcement…”, de a cikk sehol nem írja le, melyik cégről van szó (D-ID) */
export const cegNincsMegnevezve = (md, linkek) => { const m = torzs(md).match(/\b(?:according to )?the company\b[^.\n]*/i); if (!m || !(linkek || []).length) return []; const b = torzs(md).toLowerCase(); const nevek = u => { let h = ''; try { h = new URL(u).hostname; } catch { return ['']; } const n = h.match(/google|amazon|github|microsoft/); return n ? [n[0]] : h.split('.').filter(z => z.length > 2 && !/^(?:www|blog|blogs|com|net|org|the|help|support|news|docs)$/.test(z)); }; return linkek.every(u => !nevek(u).some(y => b.includes(y))) ? [m[0]] : []; };
/** 21. adag: „Google describes three tiers”, pedig a forrás a Zapier útmutatója */
export const zapierIrta = (md, linkek) => ((linkek || []).length && linkek.every(l => /zapier\.com/.test(String(l))) ? mondatok(md).filter(m => /\b(?:Google|OpenAI|Anthropic|Microsoft)(?: also)? (?:says|describes)\b/.test(m)) : []);
/** 21. adag: „through a partner called dots”: a dots az OpenAI saját ügynöke, nem partnercég */
export const sajatTermekPartner = (md, forras) => (!forras ? [] : [...torzs(md).matchAll(/\bpartner(?: company)? (?:called|named) \*{0,2}([\w-]+)/gi)].filter(m => !new RegExp('\\bpartners?\\b[^.]{0,60}\\b' + m[1], 'i').test(forras)).map(m => m[0]));
/** 21. adag: a forrás négy partnert sorol, a cikk hármat (a Chase kimaradt) */
export const partnerKimarad = (md, forras) => { const x = String(forras || '').match(/\bin partnership with ((?:[A-Z][\w.]*(?: [A-Z][\w.]*)*, ){2,}(?:and )?[A-Z][\w.]*(?: [A-Z]\w*)*)/); if (!x) return []; const n = x[1].split(/, (?:and )?/), v = n.filter(y => md.includes(y)); return v.length >= 2 && v.length < n.length ? n.filter(y => !md.includes(y)) : []; };
/** 21. adag: „subscribers aged 18 and older in the US”: a cikk nem írja a korhatárt */
export const korhatarKimarad = (md, forras) => { const x = String(forras || '').match(/\b(?:users|subscribers|members|people|customers) (?:who are )?aged? (\d\d) (?:and|or) (?:older|over)\b/i); return x && !new RegExp('\\b' + x[1] + '\\b').test(torzs(md)) ? [x[0]] : []; };
/** 21. adag: „PIXLR gives two examples”, a forrásban három számozott példa van */
export const peldaSzam = (md, forras) => { const m = torzs(md).match(/\b(?:gives|offers|shows|lists|shares) (two|three|four) (?:short |quick )?examples\b/i), r = String(forras || '').split(/\bEXAMPLES:/)[1]; if (!m || !r) return []; const n = Math.max(0, ...[...r.matchAll(/(?:^|\s)([1-9])\. [A-Z]/g)].map(q => +q[1])); return n > { two: 2, three: 3, four: 4 }[m[1].toLowerCase()] ? [m[0]] : []; };
/** 21. adag: a forrás: a kizárásokat a fő promptba is beírhatod („without”, „do not include”); a cikk csak külön mezőről ír */
export const modszerKimarad = (md, forras) => (/\bdirectly into your main prompt\b/i.test(String(forras || '')) && !/\b(?:in|into|to) (?:the|your) main prompt\b[^.\n]*(?:without|do not include)|(?:without|do not include)[^.\n]*\b(?:in|into|to) (?:the|your) main prompt\b/i.test(torzs(md)) ? ['exclusions in the main prompt'] : []);
/** 21. adag: a megosztott ügynök annak a hozzáférésével fut, aki használja; a cikk csak a megosztást említi */
export const megosztottHozzaferes = (md, forras) => (/\bruns with the access of the person using it\b/i.test(String(forras || '')) && /\bshare\b/i.test(torzs(md)) && !/\baccess of (?:the|whoever|each)|\b(?:their|that person's) own access\b/i.test(torzs(md)) ? ['shared agent: access of the person using it'] : []);
/** 21. adag: „This bold line is a section title, but it was flagged as a visually styled heading”: ez éppen a helyes jelzés, nem téves */
export const jogosJelzes = md => mondatok(md).filter(m => /\bis a (?:section )?title,? but (?:it )?was flagged as a visually styled heading\b/i.test(m));
/** 22. adag: „in the U.S. and South Korea”: a cikk csak az USA-t írja */
export const masikOrszagKimarad = (md, forras) => { const x = String(forras || '').match(/\bin the U\.S\. and (South Korea|Canada|Japan|India|the U\.K\.|Mexico)\b/); if (!x) return []; const o = x[1].replace('the ', ''), n = o === 'South Korea' ? /\bKorea\b/ : o === 'U.K.' ? /\bU\.?K\b|\bBritain\b/ : new RegExp('\\b' + o + '\\b'); return n.test(torzs(md)) ? [] : [x[0]]; };
/** 22. adag: a szemüveg csak megfelelő telefonnal működik (Compatibility … running), a cikk nem írja */
export const tarsEszkozKimarad = (md, forras) => (/\bCompatibility:? [^.]{0,200}\brunning\b/.test(String(forras || '')) && !/\bcompatible\b/i.test(torzs(md)) ? ['compatible phone needed'] : []);
/** 22. adag: „You won't have to download a file, open a separate app and upload it back”: a Google bejelentése ezt nem írja */
export const igertKenyelem = (md, forras) => (!forras || /\b(?:download|upload)/i.test(forras) ? [] : mondatok(md).filter(m => /\bYou won['’]t (?:have|need) to (?:download|upload)\b/i.test(m)));
/** 22. adag: „it is already reaching Search and Chrome”: a forrás a Hydrogent nem köti a Chrome-hoz, a chrome-os tipp külön bejegyzés */
export const modellChromeban = (md, forras) => { const n = (String(md || '').match(/^title: "Gemini \d(?:\.\d)? (\w+)/m) || [])[1]; if (!n || !forras || forras.split(/(?<=[.!?])\s/).some(m => /\bin Chrome\b/.test(m) && m.includes(n))) return []; return (String(md).match(/^(?:title|subtitle):.*\bChrome\b.*$/gm) || []); };
/** 22. adag: az ingyenes felhasználó nem választhatja a modellt, a Gemini dönti el, mikor használja; a cikk csak annyit ír: elérhető */
export const autoModellIngyenes = (md, forras) => { const x = String(forras || '').match(/\bfree users will get access to [^.]* via auto model selection[^.]*/i); return x && !/\bfree\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 22. adag: „AI classification (where the system suggests a label)”: a forrás szerint a rendszer fel is teszi a címkét */
export const cimkeCsakJavaslat = (md, forras) => (/\bautomatically appl(?:y|ied) (?:classification )?labels?\b|\blabels? (?:is|are) automatically applied\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bsuggests? a label\b/i.test(m)) : []);
/** 22. adag: alcím: „in about 10 seconds”, a szövegben és a forrásban „under 10 seconds” */
export const gyorsabbKozel = md => { const x = String(md || '').match(/^(?:title|subtitle):.*\babout (\d+) (seconds|minutes|hours)\b.*$/m); return x && new RegExp('\\bunder ' + x[1] + ' ' + x[2]).test(torzs(md)) ? [x[0]] : []; };
/** 22. adag: „According to ByteDance, it keeps images steady…”, pedig ezt a Picsart írta le a saját szavaival */
export const byteDancePicsart = (md, linkek) => ((linkek || []).length && linkek.every(l => /picsart\.com/.test(String(l))) ? mondatok(md).filter(m => /\bAccording to ByteDance\b|\bByteDance says (?:it built|Seed\w+ \d(?:\.\d)? is designed)\b/.test(m)) : []);
/** 23. adag: „The announcement does not list which consumer apps have adopted Scribe”, pedig a forrás megnevezi: „also powers ElevenAI, our app” */
export const appFelsorolas = (md, forras) => (/\bpowers [A-Z]\w+ ?, our app\b/.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:does not|doesn['’]t) (?:list|say|name) which [^.]*\bapps?\b/i.test(m)) : []);
/** 23. adag: „AWS has launched AWS Quick”: a forrás névváltásról és márkakampányról szól („we're now AWS Quick”), nem új termékről */
export const nevvaltasIndulas = (md, forras) => { const n = (String(forras || '').match(/\bwe['’]re now ([A-Z]\w+(?: [A-Z]\w+)*)/) || [])[1]; return n ? (String(md || '').match(new RegExp('\\b(?:has launched|launches|introduces|its new tool,) ' + n + '\\b[^.\\n]*', 'g')) || []) : []; };
/** 23. adag: „IT admins cannot read chat transcripts”: a forrásban csak annyi áll, hogy a beszélgetések privátak */
export const adminNemOlvas = (md, forras) => (!forras || /\badmin[^.]{0,80}\b(?:read|see|view|access)|\b(?:read|see|view|access)[^.]{0,80}\badmin/i.test(forras) ? [] : mondatok(md).filter(m => /\badmin\w* (?:cannot|can['’]t|can not) (?:read|see|view)\b/i.test(m)));
/** 23. adag: a forrás tetején frissítés: november 19. óta az USA-n kívüli cégek is; a cikk még csak az USA-t írja */
export const kesobbiBovites = (md, forras) => { const x = String(forras || '').match(/\bUpdate on [^:]{5,30}: [^.]*(?:\.S\.)?[^.]*\boutside the U\.S\. are now eligible\b/); return x && !/\boutside the (?:U\.S\.|United States)/i.test(torzs(md)) ? [x[0]] : []; };
/** 23. adag: a Chat-ütemező csak Business Standard/Plus, Enterprise Standard/Plus… kiadásban van; a cikk minden Workspace-felhasználót sejtet */
export const elofizetesFajta = (md, forras) => (/\bAvailability Business: Business Standard and Plus\b/.test(String(forras || '')) && !/\b(?:Business|Enterprise) (?:Standard|Plus)\b|\beditions?\b|\bpaid\b|\beligible\b/i.test(torzs(md)) ? ['Business Standard and Plus'] : []);
/** 23. adag: „Gemini Intelligence is spreading …, and its Gmail and Chat tools”: a Gmail- és Chat-funkció nem a telefonos Gemini Intelligence része */
export const intelligenceGmail = md => String(md || '').match(/^(?:title: |# ).*\bGemini Intelligence Adds to\b.*\b(?:Gmail|Google Chat)\b.*$|\bGemini Intelligence\b[^.\n]*\bits (?:Gmail|Chat)\b[^.\n]*/gm) || [];
/** 23. adag: „it puts you in charge of the facts ChatGPT shows about you”: a forrás szerint a cég csak információt ad meg */
export const iranyitasIgeret = md => mondatok(md).filter(m => /\bputs you in (?:charge|control) of (?:the facts|what) \w+ (?:shows|says)\b/i.test(m));
/** 23. adag: „Check with your admin, since they control the Gmail features”: a forrás szerint a felhasználó is kikapcsolhatja */
export const csakAdminDont = (md, forras) => (/\bcan be disabled by the user\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\badmin\b[^.]*\bsince they control\b/i.test(m)) : []);
/** 23. adag: készséget létrehozni csak a weben lehet, a cikk nem írja */
export const csakWebenKeszul = (md, forras) => { const x = String(forras || '').match(/\bCreating, [^.]{3,80} are available on the web\b/); return x && !/\b(?:on the web|browser)\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 23. adag: egy bekezdésben kétszer: „now part of the real-time model for the first time … also brings diarization to realtime transcription for the first time” */
export const ketszerElsoKent = md => torzs(md).split('\n').filter(b => (b.match(/\bfor the first time\b/gi) || []).length > 1);
/** 24. adag: „an administrator must switch it on first”: ez csak a Business és az Enterprise csomagra igaz, a Pro+ és a Max előfizető maga választhatja */
export const adminMindenkinek = (md, forras) => (/\bBusiness plan administrators must enable\b/.test(String(forras || '')) ? mondatok(md).filter(m => /\ban administrator must (?:switch|turn) it on first\b/i.test(m) && !/\b(?:Business|Enterprise|company) /.test(m)) : []);
/** 24. adag: „Anthropic says Fable 5.2 is its most capable … model”: a forrás az AWS és a GitHub bejegyzése */
export const anthropicBeszelo = (md, linkek) => ((linkek || []).length && !linkek.some(l => /anthropic\.com|claude\.(?:com|ai)/.test(String(l))) ? mondatok(md).filter(m => /\bAnthropic (?:says|states)\b/.test(m)) : []);
/** 24. adag: a GitHub szerint év végéig, az AWS szerint legalább 2027. június 30-ig él a kivétel; a cikk csak az elsőt írta */
export const ketHatarido = (md, forras) => { const x = String(forras || '').match(/\bthrough at least ((?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, \d{4})/); return x && /\bthrough the end of the calendar year\b/.test(forras) && !torzs(md).includes(x[1]) ? [x[0]] : []; };
/** 24. adag: a Dropbox AI-ja egyelőre csak Standard és Advanced csapatcsomagban, az USA-ban, az Egyesült Királyságban és Ausztráliában, angolul él; a cikk nem írta */
export const elsoKorOrszagok = (md, forras) => { const x = String(forras || '').match(/\binitial rollout focuses on [^.]*/); if (!x) return []; const o = (x[0].match(/\b(?:Australia|Canada|Japan|India|Germany|France)\b/g) || []); return o.length && !o.every(n => torzs(md).includes(n)) ? [x[0]] : []; };
/** 24. adag: „with your approval at each step”: a forrás szerint a tervet egyszer kell jóváhagyni, utána az AI végigcsinálja */
export const lepesenkentJovahagy = (md, forras) => (!forras || /\bapprov\w* (?:at |of )?(?:each|every) (?:step|action)\b/i.test(forras) ? [] : mondatok(md).filter(m => /\byour approval at (?:each|every) step\b/i.test(m)));
/** 24. adag: „Dropbox shared two customer stories”: a forrásban három ügyfél szólal meg */
export const ugyfelSzam = (md, forras) => { const x = torzs(md).match(/\bshared (one|two|three) customer stor(?:y|ies)\b/i); if (!x || !forras) return []; const n = new Set((String(forras).match(/[”"] said [A-Z]\w+ [A-Z]\w+/g) || []).map(s => s.slice(2))).size; return n > { one: 1, two: 2, three: 3 }[x[1].toLowerCase()] ? [x[0] + ' / ' + n] : []; };
/** 24. adag: „You'll be surprised how much clearer your next AI request becomes”: biztosra ígért eredmény */
export const meglepetesIgeret = md => mondatok(md).filter(m => /\bYou(?:['’]ll| will) be (?:surprised|amazed)\b/i.test(m));
/** 24. adag: alcím: „the four building blocks”, alatta „The three main pieces” */
export const elemSzamElter = md => { const a = String(md || '').match(/^(?:title|subtitle):.*\b(two|three|four|five|six) (?:building blocks|pieces|parts)\b.*$/im), b = String(md || '').match(/^## .*\b(two|three|four|five|six) (?:main |key )?(?:building blocks|pieces|parts)\b.*$/im); return a && b && a[1].toLowerCase() !== b[1].toLowerCase() ? [a[0]] : []; };
/** 24. adag: „Each route can leave you with a copy…”: a forrás ezt csak a kézi exportról írja */
export const mindenUtHiba = (md, forras) => (/\bManual exports result in\b/.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:Each|Every) (?:route|option) can leave\b/i.test(m)) : []);
/** 24. adag: a Smart Approvals alapból be van kapcsolva, a cikk ezt nem írta */
export const alapbolBeKimarad = (md, forras) => { const x = String(forras || '').match(/\bBecause [A-Z][\w ]{2,40} is on by default\b/); return x && !/\bby default\b|\balready on\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 25. adag: a Zapier bejegyzésének fordulópontja az AI-bíráló (Auto mód) és a YOLO mód kivezetése; a cikk egyiket sem írta */
export const aiBiraloKimarad = (md, forras) => (/\bAI reviewer\b[\s\S]{0,400}\byour rules\b/.test(String(forras || '')) && !/\b(?:AI reviewer|(?:second|another|separate) (?:AI|model))\b/i.test(torzs(md)) ? ['AI reviewer'] : []);
/** 25. adag: „tools that already exist in ChatGPT: markup, SVG export, complexity”: a forrás ezt csak a kép megjelöléséről írja */
export const marLetezikMind = (md, forras) => { const f = String(forras || ''); if ((f.match(/\balready (?:available|exists?) in\b/g) || []).length !== 1) return []; return (torzs(md).match(/^[^\n]*\balready exist in [^\n]*:\s*\n+(?:[-*] [^\n]*\n?){2,}/gm) || []).map(x => x.split('\n')[0]); };
/** 25. adag: „Picsart describes 720p as a middle step”: a forrás szerint a 720p az alapbeállítás */
export const alapertekKozeplepes = (md, forras) => mondatok(md).filter(m => { const x = m.match(/\b(\d{3,4}p|4K)\b as a middle step\b/); return x && new RegExp(x[1] + ' is the default|' + x[1] + ' as the default').test(String(forras || '')); });
/** 25. adag: „help pages will show … what each one costs in credits”: a forrás szerint az ár a futtatás előtt ott megjelenik */
export const arElore = (md, forras) => (/\bcost appears before\b/.test(String(forras || '')) ? mondatok(md).filter(m => /\bhelp pages\b.*\bcosts? in credits\b/i.test(m)) : []);
/** 25. adag: „You will learn more from two quick drafts than from one polished attempt”: ígéret, a forrásban nincs */
export const tobbetTanulsz = md => mondatok(md).filter(m => /\bYou(?:['’]ll| will) learn more from\b/i.test(m));
/** 25. adag: „The option started by invitation with U.S. customers”: a forrásban nincs ilyen */
export const meghivasosIndulas = (md, forras) => (!forras || /\binvit|\bwaitlist/i.test(forras) ? [] : mondatok(md).filter(m => /\b(?:started|launched|began) by invitation\b|\binvitation[- ]only\b/i.test(m)));
/** 25. adag: „review what it saved in your account settings”: a forrás nem írja, hogy ott megnézhető */
export const mentettBeallitas = (md, forras) => (!forras || /\b(?:account )?settings\b/i.test(forras) ? [] : mondatok(md).filter(m => /\b(?:saved|remembers?|stored)\b.*\bin your account settings\b/i.test(m)));
/** 25. adag: „a third post … is coming soon”: a forrás csak a sorozat harmadik részének címét adja meg, időt nem */
export const hamarosanKitalalt = (md, forras) => (!forras || /\bsoon\b|\bcoming\b|\bupcoming\b|\blater (?:this|in|on)\b|\broadmap\b|\bplanned\b|\bworking on\b/i.test(forras) ? [] : mondatok(md).filter(m => /\bcoming soon\b/i.test(m)));
/** 25. adag: a „reviewer” a Deep Insightban nem AI, hanem az a lépés, ahol ember hagyja jóvá a tervet */
export const emberiEllenor = (md, forras) => (/\bPlan Reviewer\b[^.]*\bhuman-in-the-loop\b/.test(String(forras || '')) ? mondatok(md).filter(m => /\ba planner, a (?:plan )?reviewer, a\b/i.test(m)) : []);
/** 25. adag: a 💬 példakérés szó szerint a Perplexity súgójának mondata volt (a fájlnevet tartalmazó, lépéshez kötött parancs maradhat) */
export const peldaMasolt = (md, forras) => { const n = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}#]+/gu, ' ').trim(), f = n(forras); return f ? torzs(md).split('\n').filter(x => x.includes('💬')).map(x => (x.match(/[“"]([^”"]{40,})[”"]/) || [])[1]).filter(x => x && !/\w\/\w/.test(x) && n(x).split(' ').length >= 12 && f.includes(n(x))) : []; };
/** 26. adag: a Google leállította a saját fotós Vids-avatar bevezetését; a cikk dátumokkal, elérhetőként írta */
export const szunetelBevezetes = (md, forras) => { const x = String(forras || '').match(/\brollout (?:for this feature |of this feature )?(?:is|has been) (?:currently )?paused\b/i); return x && !/\bpaused\b|\bon hold\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 26. adag: a Samsung szerint a funkció még nem érhető el mindenhol („expansion to more countries”); a cikk nem írta */
export const tobbOrszagKesobb = (md, forras) => { const x = String(forras || '').match(/\bpaving the way for expansion to more countries\b|\bcontinue to expand the feature[’']s availability\b/i); return x && !/\b(?:countr(?:y|ies)|regions?|markets?|everywhere)\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 26. adag: „Decide whether viewers should be told…”: a forrás szerint 2026. augusztus 2. óta az EU-ban deepfake-nél ez kötelező */
export const jelolesiKotelezettseg = (md, forras) => (/\bArticle 50 of the EU AI Act\b/.test(String(forras || '')) && !/\bAI Act\b/.test(torzs(md)) ? mondatok(md).filter(m => /\bDecide whether\b.*\bAI-generated\b/i.test(m)) : []);
/** 26. adag: a Google Health Coachhoz külön Google Health Premium-előfizetés kell; a cikk nem írta */
export const kulonElofizetes = (md, forras) => { const f = String(forras || ''), x = f.match(/\brequires? (?:an? )?((?:[A-Z][\w+]* ){1,4})subscription \(sold separately\)/i); if (!x) return []; const nev = x[1].trim(), t = torzs(md); return /\bHealth Coach\b/.test(t) && !t.includes(nev) ? [x[0]] : []; };
/** 26. adag: „Google says it uses these simulations to train robots”: a forrás csak azt írja, hogy a Genie 4 előrelépés a biztonságos gyakorlókörnyezetek felé */
export const marHasznalja = (md, forras) => (/\bour ability to create safe training environments\b/.test(String(forras || '')) ? mondatok(md).filter(m => /\buses these simulations to train\b/i.test(m)) : []);
/** 26. adag: „If you've ever wondered how a phone app gets built, you've heard of Xcode”: nem igaz mindenkire */
export const olvasoHallott = md => mondatok(md).filter(m => /\bIf you(?:['’]ve| have) ever wondered\b.*\byou(?:['’]ve| have) heard of\b/i.test(m));
/** 26. adag: „the battery and accuracy figures are Google's own claims”: pontossági adat nincs a cikkben és a forrásban sem */
export const pontossagiSzam = (md, forras) => (!forras || /\baccura(?:cy|te)\b[^.]*\d|\d[^.]*\baccura(?:cy|te)\b/i.test(forras) ? [] : mondatok(md).filter(m => /\baccuracy figures?\b/i.test(m)));
/** 27. adag: „Leo now encrypts your prompts”: a Brave szerint ez csak akkor igaz, ha a GLM 5.3 Flash modellt választod; a cikk minden Leo-csevegésre írta */
export const egyModellTitkos = (md, forras) => { const x = String(forras || '').match(/\bSelect ([A-Z][\w.]*(?: [\w.]+){0,3}) in Brave Leo\b/); return x && /\bencrypt/i.test(torzs(md)) && !torzs(md).includes(x[1]) ? [x[0]] : []; };
/** 27. adag: „The chat is encrypted on your device before it's uploaded”: a DuckDuckGo szerint a szerveren titkosítja, előtte biztonsági ellenőrzés is lehet */
export const szerverTitkosit = (md, forras) => (/\bencrypt the shared chat with a server-generated key\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bchat is encrypted on your device\b/i.test(m)) : []);
/** 27. adag: a Bee Alexa+-kapcsolatához és teendőihez Bee Pro-előfizetés kell; a cikk alapszolgáltatásként írta */
export const csomagFunkciok = (md, forras) => { const x = String(forras || '').match(/\bWith an? ((?:[A-Z][\w+]* ){1,3})subscription, (?:users|customers|members|you) (?:receive|get)\b/); return x && !torzs(md).includes(x[1].trim()) ? [x[0]] : []; };
/** 27. adag: „Bee Eclipse asks call participants for permission”: a forrás szerint a tulajdonost figyelmezteti, hogy ő kérjen engedélyt */
export const engedelytKi = (md, forras) => (/\busers are prompted to gain permission from\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\basks? (?:call )?participants for permission\b/i.test(m)) : []);
/** 27. adag: alcím: „devices record and summarize your conversations” — az Amazon szerint hangot soha nem tárol */
export const nemTarolHangot = (md, forras) => (/\baudio is (?:n?ever|not) stored\b/i.test(String(forras || '')) ? String(md || '').split(/\n+|(?<=[.!?])\s+/).filter(m => /\bdevices? record and summarize\b/i.test(m)) : []);
/** 27. adag: az OpenAI a közös robots.txt-jelzést csak „in the coming months” vezeti be; a cikk szerint már most jelezni lehet vele */
export const kesobbVezetikBe = (md, forras) => { const x = String(forras || '').match(/\bWe (?:aim|plan|expect) to (?:implement|launch|release|roll out)\b[^.]{0,80}\bin the coming (?:months|weeks)\b/i); return x && !/\bcoming (?:months|weeks)\b|\bnot (?:live|available|working|in use) yet\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 27. adag: „monitoring protect people who chat with the AI”: az OpenAI megfigyelése a saját ügynökeit nézi tanításkor és belső használatkor */
export const megfigyelesKit = (md, forras) => (/\binternal monitoring system\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bmonitoring protects? (?:the )?people who chat\b/i.test(m)) : []);
/** 27. adag: a Model Spec öt értéke közé a „sound judgment” került, amely nincs köztük */
export const ertekLista = (md, forras) => (/\bfive underlying values: faithfulness to human intent\b/i.test(String(forras || '').replace(/\s+/g, ' ')) ? mondatok(md).filter(m => /\b(?:of them|values)\b.*\bsound judgment\b/i.test(m)) : []);
/** 28. adag: „Google also says the result is designed to be ATS-friendly”: ez csak a Google mintakérésében szerepel, nem ígéret */
export const mintakeresIgeret = (md, forras) => (/“[^”]*\bATS-friendly/.test(String(forras || '')) || /"[^"]*\bATS-friendly/.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:Google (?:also )?says\b|according to Google\b).*\bATS-friendly\b/i.test(m)) : []);
/** 28. adag: a Copilot biztonsági bővítménye és a közös automatizálás AI-krediteket fogyaszt; a cikkek nem írták */
export const kreditKimarad = (md, forras) => { const x = String(forras || '').match(/\b(?:consumes? AI credits|AI credits are billed)\b/i); return x && !/\bcredits?\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 28. adag: „What isn't confirmed yet” cím alatt a bejelentésben leírt csomagok és felületek álltak */
export const nincsMegerositve = md => (String(md || '').match(/^#{2,3} What isn['’]t confirmed yet.*$/gim) || []);
/** 28. adag: „the others are still in early stages”: a Copilot Memory a forrás szerint már mindenki számára elérhető a fizetős csomagokban */
export const tobbiKorai = (md, forras) => (/\bnow generally available\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bthe others are still in early stages\b/i.test(m)) : []);
/** 28. adag: a helyi modell használata mellett is a felhőben dől el, melyik modell dolgozik; a cikk nem írta */
export const helyiNemOffline = (md, forras) => (/\bLocal inference doesn[’']t make your session offline\b/i.test(String(forras || '')) && /\blocal model\b/i.test(torzs(md)) && !/\boffline\b/i.test(torzs(md)) ? ['Local inference doesn’t make your session offline'] : []);
/** 28. adag: a Diák-szerkesztés magasabb kerete csak átmeneti, utána felhasználónkénti korlát jön; a cikk nem írta */
export const atmenetiKeret = (md, forras) => { const x = String(forras || '').match(/\bpromotional access\b[^.]{0,80}|\bPer-user usage limits will apply after that date\b/i); return x && !/\blimit(?:s|ed)?\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 29. adag: az „In short” doboz után nincs üres sor, ezért a cikk első bekezdése is a dobozba csúszott (4 élő cikk) */
export const dobozOsszefoly = md => { const x = String(md || '').replace(/\r\n/g, '\n').match(/^> .*\n(?!>|[ \t]*\n|$)(.{1,60})/m); return x ? [x[1]] : []; };
/** 29. adag: „the meeting keys stay on the participants' devices”: a Meet-súgó szerint a szervezet külső kulcskezelő szolgáltatása tartja őket */
export const kulcsHelye = md => mondatok(md).filter(m => /\bclient-side encrypt/i.test(m) && /\bkeys stay on the participants['’] devices\b/i.test(m));
/** 29. adag: a megkérdezett 15 egyetemista a Google diáknagykövete; a cikk egyszerűen egyetemistákat írt */
export const nagykovetek = (md, forras) => (/\bGoogle Student Ambassadors\b/.test(String(forras || '')) && !/\bambassadors?\b/i.test(torzs(md)) ? ['Google Student Ambassadors'] : []);
/** 29. adag: a Picsart-magyarázóvideónál kimaradt, hogy a szöveges csomópontnál nyelvi modellt kell választani és le kell futtatni */
export const szovegModellLepes = (md, forras) => { const x = String(forras || '').match(/\bselect a large language model\b/i); return x && /\btext node\b/i.test(torzs(md)) && !/\blanguage model\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 29. adag: „the details of that use are not covered in the material available here”: az író munkapéldányára utal */
export const elerhetoAnyag = md => mondatok(md).filter(m => /\b(?:material|text|source|excerpt)s? (?:that is |that are )?(?:available|provided|given) (?:here|to us)\b/i.test(m));
/** 29. adag: a Gemini Notebook külső megosztása alapból ki van kapcsolva; a cikk nem írta */
export const alapbolKi = (md, forras) => { const x = String(forras || '').match(/\bexternal sharing is OFF by default\b/); return x && !/\boff by default\b/i.test(torzs(md)) ? [x[0]] : []; };
/** 30. adag: „is what the quest is about, not the name of a bigger program with Polar Peaks inside it”: egy korábbi javítás magyarázkodása maradt a cikkben */
export const javitasNyoma = md => mondatok(md).filter(m => /\bnot the name of (?:a|an|the)\b[^.]*\b(?:program|project|product|series|feature)\b/i.test(m));
/** 30. adag: „The module follows next month”: hetekkel később már félrevezető; konkrét hónap kell */
export const csuszoDatum = md => mondatok(md).filter(m => /\b(?:follows?|arrives?|launch(?:es|ing)|comes?|coming|expected|available|rolls? out|rolling out)\s+(?:\w+ ){0,2}(?:next|later this|this) (?:month|week)\b/i.test(m));
/** 30. adag: a forrás: öt meghívó, mindegyikhez egy 6 másodperces videó; a cikk magát a meghívót írta videónak */
export const kepEsVideo = (md, forras) => (/\beach with an? (?:matching )?\d+-second\b[^.]*\bvideo\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\beach one is an? (?:\w+ )?\d+-second\b/i.test(m)) : []);
/** 30. adag: „so each tool offers only the actions that group should be able to take”: közös szerveren minden eszköz ugyanazt látja; a külön beállításhoz külön szerver kell */
export const kozosSzerver = md => (/\bshared (?:MCP )?server\b|\bsame server\b/i.test(torzs(md)) ? mondatok(md).filter(m => /\beach tool (?:offers|shows|sees|runs) only\b/i.test(m)) : []);
/** 30. adag: „announcement is mainly a set of promises” egy aznap elérhető modellről */
export const igeretnekNevez = (md, forras) => (/\bavailable (?:today|now)\b|\brolls out today\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:mainly|mostly|largely|just) (?:a set of )?promises\b/i.test(m)) : []);
/** 30. adag: a Docs Live egyelőre csak angolul működik (Docs-súgó); a cikk nem írta */
export const docsLiveAngol = md => { const x = torzs(md); return (x.match(/\bDocs Live\b/g) || []).length >= 3 && !/\bEnglish\b/.test(x) ? ['Docs Live']: []; };
/** 30. adag: a Workspace-bejegyzés csak fizetős csomagokat sorol fel, a cikk egyiket sem említette (Chat-összefoglaló, Docs Live) */
export const csomagKimarad = (md, forras) => { const f = String(forras || ''); const x = f.match(/\bAvailability Business: Business Standard\b/); if (!x || /\bAvailable to all Google Workspace customers\b/i.test(f)) return []; return /\bBusiness (?:Standard|Plus|Starter)\b|\bGoogle AI (?:Plus|Pro|Ultra)\b|\bpaid\b|\bWorkspace (?:business|enterprise)\b/i.test(torzs(md)) ? [] : [x[0]]; };
/** 31. adag: a Meet beszédfordítása megbeszélésenként 90 percig (Ultra: 8 óráig) megy; a cikk nem írta */
export const idokorlatKimarad = (md, forras) => { const x = String(forras || '').match(/\bup to (\d+) (?:minutes|hours) per (?:meeting|call|day|session)\b/i); return x && !new RegExp('\\b' + x[1] + '(?:[- ]minutes?| hours?)\\b', 'i').test(torzs(md)) ? [x[0]] : []; };
/** 31. adag: „Google's announcement doesn't describe exact screens or button placement”: a hivatalos súgó leírja, onnan kell megírni */
export const gombokHelyett = md => mondatok(md).filter(m => /\b(?:announcement|blog|post|release notes)\b[^.]*\b(?:doesn['’]t|does not) (?:describe|show|list|specify) (?:the |any )?(?:exact |specific )?(?:screens?|buttons?|menus?|steps|labels)\b/i.test(m));
/** 31. adag: a Vectorize kész logóból, rajzból, képből dolgozik; a cikk „JPEG, PNG or WebP photo”-t írt */
export const fotoHelyettKep = (md, forras) => (/\bany JPEG, PNG or WebP\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bJPEG, PNG,? or WebP photo\b/i.test(m)) : []);
/** 31. adag: a Gemini Omni klipje legfeljebb 10 másodperc; a videómodellről szóló cikk nem írta */
export const klipHossz = (md, forras) => { const x = String(forras || '').match(/\bevery video is capped at (\d+) seconds\b/i); return x && !new RegExp('\\b(?:' + x[1] + '|ten)[- ]seconds?\\b', 'i').test(torzs(md)) ? [x[0]] : []; };
/** 32. adag: a cikk szerint a Picsart nem ír az árról, pedig a forrás: a kredit-költség a készítés előtt látszik */
export const koltsegMegvan = (md, forras) => (/\bcosts? (?:is|are) shown\b|\bcredit quote\b|\bsee the cost before\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:does not|doesn['’]t|do not|don['’]t) (?:list|give|include|mention|provide|say)\b[^.]*\b(?:pricing|prices?|costs?)\b/i.test(m)) : []);
/** 32. adag: „They don't need a Gemini account to use it”: a bejelentés nem írja, a megnyitás a megosztási beállítástól függ */
export const fiokNelkul = (md, forras) => (/\b(?:without|no|don['’]t need|doesn['’]t (?:need|require)|not (?:need|require))\b[^.]{0,40}\b(?:account|sign(?:ing)?[- ]?(?:in|up)|log(?:ging)?[- ]?in)\b/i.test(String(forras || '')) || !String(forras || '').trim() ? [] : mondatok(md).filter(m => /\b(?:they|visitors|recipients|students|coworkers) (?:don['’]t|do not|won['’]t) need an? (?:\w+ )?account\b|\bno account needed\b/i.test(m)));
/** 32. adag: a Gemini a Sheetsben iPhone-on nem szerkeszt, csak az aktív lapot elemzi; a cikk nem írta */
export const telefonKorlat = (md, forras) => { const x = String(forras || '').match(/[^.]*\bcurrently not supported on (?:iPhone|Android|mobile)[^.]*/i); return x && !/\b(?:can['’]t|cannot|can not|doesn['’]t|not supported)\b/i.test(torzs(md)) ? [x[0].trim()] : []; };
/** 32. adag: a Pixlr útmutatója arról szól, hogy SAJÁT MAGADAT teszed a jelenetbe; a cikk általános képkészítésről írt */
export const sajatFotoKimarad = (md, forras) => { const x = String(forras || '').match(/[^.]*\bwith themselves as the subject\b[^.]*/i); return x && !/\b(?:photo|picture|selfie) of (?:you|yourself)\b|\byour own (?:photo|picture|face|selfie)\b/i.test(torzs(md)) ? [x[0].trim()] : []; };
/** 32. adag: „4K … roughly four times sharper than standard HD”: négyszer annyi KÉPPONT, nem négyszeres élesség */
export const negyszerElesebb = md => mondatok(md).filter(m => /\b(?:four|4) times (?:sharper|clearer|crisper)\b/i.test(m));
/** 32. adag: a Kling 4.0 és a Kling 4.0 Omni két MODELL; a cikk „two main modes inside Kling 4.0”-t írt */
export const modellMod = (md, forras) => (/\btwo models\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\btwo (?:main |different )?modes (?:inside|in|of)\b/i.test(m)) : []);
/** 33. adag: „the exact menu names and step-by-step paths inside the app are not publicly documented”: a forrás számozott lépéseket ad */
export const lepesekTagadva = (md, forras) => (/\bstep (?:1|one)\b|\b(?:in|with) \d+ steps\b|\b(?:four|five|six|seven|three) (?:production )?steps\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:menu names?|steps?|step-by-step paths?)\b[^.]*\b(?:are|is)(?: not|n['’]t) (?:publicly )?(?:documented|available|described|detailed)\b/i.test(m)) : []);
/** 33. adag: az AI Inbox a Starter és az Education csomagba később érkezik; a cikk már elérhetőnek írta */
export const csomagKesobb = (md, forras) => { const x = String(forras || '').match(/[^.]*\bwill roll ?out later to\b[^.]*/i); return x && !/\b(?:later|coming months|not yet|next year)\b/i.test(torzs(md)) ? [x[0].trim()] : []; };
/** 33. adag: a MiniMax Lip Sync 5–14,8 másodperces hangot fogad; a cikk 30 másodperces hangjegyzetet javasolt */
export const hangHossz = (md, forras) => { const x = String(forras || '').match(/\b(?:set by the audio|voice track|audio),? (?:of|from) (\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) seconds\b/i); return x && !torzs(md).includes(x[2]) && !new RegExp('\\b' + Math.round(+x[2]) + '[- ]seconds?\\b').test(torzs(md)) ? [x[0]] : []; };
/** 33. adag: „AI Video Tools Just Got Faster, Quieter…”: a forrásban szó sincs halkabbról, sőt az eszközök hangot adnak */
export const cimTulzas = (md, forras) => { const c = (String(md || '').match(/^title:.*$/m) || [''])[0] + ' ' + (String(md || '').match(/^# .*$/m) || [''])[0]; const f = String(forras || ''); return f.trim() ? [...new Set((c.match(/\b(?:quieter|safer|healthier|greener)\b/gi) || []).map(x => x.toLowerCase()))].filter(x => !new RegExp('\\b' + x.slice(0, 4), 'i').test(f)) : []; };
/** 33. adag: „Short, silent clips are easier for AI tools to learn from”: a forrás nem írja */
export const aiKonnyebb = (md, forras) => (/\beasier for (?:the )?(?:AI|model)/i.test(String(forras || '')) ? [] : mondatok(md).filter(m => /\beasier for (?:the )?(?:AI|models?)(?: tools?| models?)? to (?:learn|understand|process|read)\b/i.test(m)));
/** 33. adag: a Gmail Live az e-mailekből válaszol; a cikk „What's my next meeting today?” kérdést ajánlott (az a naptár) */
export const liveNaptar = md => (/\bGmail Live\b/.test(md) ? mondatok(md).filter(m => /\bnext meeting\b/i.test(m)) : []);
/** 33. adag: „this is the first generation of Windows laptops where…”: a forrás nem mondja elsőnek */
export const elsoNemzedek = (md, forras) => (!String(forras || '').trim() || /\bfirst(?:-ever)?\b/i.test(String(forras)) ? [] : mondatok(md).filter(m => /\b(?:this|it) is the first (?:generation|time|laptop|tool|app|phone|model)\b/i.test(m)));
/** 33. adag: a D-ID ügynöke ott folytatja, ahol abbahagyta; a cikk „goes back to the next slide”-ot írt */
export const hovaTerVissza = (md, forras) => (/\b(?:picks up|continues|resumes)(?: right)? where (?:it|you|they) left off\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bgoes (?:back )?(?:on )?to the next slide\b/i.test(m)) : []);
/** 33. adag: a D-ID minden beszélgetést leirattal elment; a cikk nem szólt róla */
export const leiratMentes = (md, forras) => { const x = String(forras || '').match(/[^.]*\b(?:saves? every (?:session|conversation)|every question is saved|each session is (?:saved|stored))\b[^.]*/i); return x && !/\b(?:transcripts?|saves?|saved|stores?|stored|records?|recorded)\b/i.test(torzs(md)) ? [x[0].trim()] : []; };
/** 33. adag: a Picsart Capture & Create mentéséhez és az AI-hoz Picsart-fiók kell; a cikk nem írta */
export const fiokKell = (md, forras) => { const x = String(forras || '').match(/\bYou need an? (?:connected )?[A-Z]\w+ account\b[^.]*/); return x && !/\baccount\b/i.test(torzs(md)) ? [x[0].trim()] : []; };
/** 34. adag: Meet: a feltétel az, hogy mindkettőre meghívtak; a cikk „two separate meeting links”-et és két meghívót követelt */
export const ketLink = (md, forras) => (!String(forras || '').trim() || /\btwo (?:separate |distinct |different )?(?:links?|invitations?|invites?)\b/i.test(String(forras)) ? [] : mondatok(md).filter(m => /\btwo (?:separate |distinct |different )?(?:meeting )?(?:links?|invitations?|invites?)\b/i.test(m.replace(/\*/g, ''))));
/** 34. adag: Workspace skills: a forrás tetején „Update (November 9, 2026): … starting rolling out”; a cikk még elhalasztottnak írta */
export const frissitesKimaradt = (md, forras) => (/\bUpdate \([A-Z][a-z]+ \d{1,2}, 20\d\d\)[^.]*\b(?:start\w* rolling out|now available|has launched|complete)/.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:delayed|postponed|on hold) (?:until|for)\b/i.test(m)) : []);
/** 34. adag: a Picsart Captions csomópontja legfeljebb 5 perces, 50 MB-os MP4/MOV fájlt fogad; a cikk nem írta */
export const fajlKorlat = (md, forras) => { const x = String(forras || '').match(/\bInput: [^.]*?\bup to (\d+) minutes? and (\d+) ?MB\b/i); return x && !(new RegExp('\\b' + x[2] + ' ?MB').test(torzs(md)) && new RegExp('\\b' + x[1] + '[ -]minutes?').test(torzs(md))) ? [x[0]] : []; };
/** 34. adag: a Picsart Reshoot 4–30 másodperces klipet fogad; a cikk nem írta */
export const klipTartomany = (md, forras) => { const x = String(forras || '').match(/\bClip length (\d+) to (\d+) seconds\b/i); return x && !new RegExp('\\b' + x[1] + '(?: to | and |[-–])' + x[2] + '[- ]seconds?').test(torzs(md)) ? [x[0]] : []; };
/** 34. adag: „aren't something I can map out step by step”, „I'll be honest: the announcement doesn't say”: az író a hiányos olvasást magyarázza */
export const enNemTudom = md => mondatok(md).filter(m => /\b(?:are|is)(?: not|n['’]t) something I can\b|\bI['’]ll be honest\b|\bI['’]m working from\b|\bmy source\b|\bI (?:can['’]t|cannot|couldn['’]t) (?:map|confirm|tell|find)\b/i.test(m.replace(/["“][^"”]*["”]/g, '')) && !/^\s*(?:💬|>|-?\s*\*?["“])/.test(m));
/** 34. adag: „doesn't list the 30 styles by name”: a forrás megnevezi a Buzz, Magazine, Neon… stílust */
export const stilusNevek = (md, forras) => (/\b(?:styles?|templates?|presets?|voices?),? (?:such as|like|including) [A-Z]\w+, [A-Z]/.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:does(?: not|n['’]t)|do(?: not|n['’]t)) (?:list|name)\b[^.]*\b(?:styles?|templates?|presets?|voices?)\b/i.test(m)) : []);
/** 34. adag: „Gemini doesn't remember past conversations once you close them”: bejelentkezve, bekapcsolt History mellett a Google menti a beszélgetéseket */
export const geminiElozmeny = md => (/\bGemini\b/.test(md) ? mondatok(md).filter(m => /\bGemini (?:doesn['’]t|does not|won['’]t) (?:remember|save|keep)\b[^.]*\b(?:conversations?|chats?)\b/i.test(m) || /\bAssuming Gemini remembers past chats\b/i.test(m)) : []);
/** 34. adag: a Gemini alkalmazásait a Customize > Connectors alatt kell összekötni; a cikk „Settings… Apps, sometimes labeled Extensions”-t írt */
export const geminiOsszekotok = md => (/\bGemini\b/.test(md) ? mondatok(md).filter(m => /\bApps\b[^.]*\bsometimes labell?ed\b[^.]*\bExtensions\b/i.test(m.replace(/\*/g, '')) || (/\bSettings → Apps\b/.test(m.replace(/\*/g, '')) && /\b(?:toggles?|Gmail|Drive)\b/i.test(m))) : []);
/** 34. adag: „Samsung is investing seriously in on-device translation”: a forrás nem írja, hogy a fordítás a készüléken fut */
export const eszkozonFordit = (md, forras) => (!String(forras || '').trim() || /\bon[- ]device\b|\b(?:on|runs? on) (?:the|your) (?:device|phone)\b|\blocally\b|\boffline\b/i.test(String(forras)) ? [] : mondatok(md).filter(m => /\bon-device (?:translation|transcription|AI|processing)\b/i.test(m)));
/** 34. adag: a Google súgójában „More ⋮ > Settings” két gomb (az ikon kiesik a szövegből); az útmutató egyetlen „More Settings” gombot írt */
export const moreSettings = md => (/\b(?:Google|Gmail|Gemini|YouTube)\b/.test(md) ? mondatok(md).filter(m => /\*\*More Settings\*\*/.test(m)) : []);
/** 35. adag: „Google also published a prompting guide”: a 14 promptos útmutató a Picsarté */
export const utmutatoGazda = (md, forras) => (!String(forras || '').trim() || /\bGoogle(?:['’]s)?[^.]{0,40}\bprompt(?:ing)? guide\b/i.test(String(forras)) ? [] : mondatok(md).filter(m => /\bGoogle(?:['’]s| also)?[^.]{0,30}\bprompt(?:ing)? guide\b/i.test(m)));
/** 35. adag: „14 Prompts to Try” a címben, a cikkben egyetlen prompt sem volt */
export const cimPromptSzam = md => { const c = (String(md || '').match(/^# .*$/m) || [''])[0]; const x = c.match(/\b(\d+) (?:[\w-]+ ){0,2}prompts?\b/i); const db = (String(md).match(/^(?:>\s*)?(?:[-*]\s*)?💬/gm) || []).length; return x && db < +x[1] ? [c + ' (' + db + ')'] : []; };
/** 35. adag: a forrás felsorolja a modell ismert gyengéit (apró betű, bal–jobb), a cikk egyet sem írt */
export const gyengePont = (md, forras) => (/\b(?:known limitations?|weak spots?)\b/i.test(String(forras || '')) && !/\b(?:weak|limits?|limitations?|blurr?y|struggles?|not always|doesn['’]t always|gets? wrong|mix(?:es)? up|mistakes?)\b/i.test(torzs(md)) ? [String(forras).match(/[^.]*\b(?:known limitations?|weak spots?)\b[^.]*/i)[0].trim()] : []);
/** 35. adag: a HeyGen Video 5–15 másodperces klipet ad; a cikk csak „short clip”-et írt */
export const klipIdotartam = (md, forras) => { const x = String(forras || '').match(/\bClips last (\d+) to (\d+) seconds\b/i); return x && !new RegExp('\\b' + x[1] + '(?: to | and |[-–])' + x[2] + '[- ]seconds?').test(torzs(md)) ? [x[0]] : []; };
/** 35. adag: „let the model figure out how to combine them”: a promptban névvel (Picture 1) kell hivatkozni a fájlokra */
export const fajlNev = (md, forras) => (/\bPicture 1\b/.test(String(forras || '')) ? mondatok(md).filter(m => /\blet the (?:model|AI|tool) figure out\b/i.test(m)) : []);
/** 35. adag: a régi Zapier-ügynököt AI-lépésként újra létre kell hozni; a cikk szerint „carries over” */
export const ujraEpites = (md, forras) => { const x = String(forras || '').match(/[^.]*\bmigration is to recreate\b[^.]*/i); return x && !/\b(?:recreate|migrat\w+|rebuild|set (?:it|them) up again)\b/i.test(torzs(md)) ? [x[0].trim()] : []; };
/** 35. adag: a Zapier eszközönként jóváhagyást kérhet; a cikk csak azt írta, hogy az AI cselekszik helyetted */
export const jovahagyasHiany = (md, forras) => (/\bRequire approval before running\b/i.test(String(forras || '')) && !/\bapprov\w+/i.test(torzs(md)) ? ['Require approval before running'] : []);
/** 36. adag: „Most image models accept one or two visual guides”: a forrás semmi ilyet nem mond a többi modellről */
export const tobbsegAllitas = (md, forras) => (!String(forras || '').trim() || /\bmost (?:image|video|AI|language|other) models\b/i.test(String(forras)) ? [] : mondatok(md).filter(m => /\bmost (?:image|video|other) models (?:accept|take|only|stop|can(?:not|['’]t)|give|support)\b/i.test(m)));
/** 36. adag: a Flux 3 Image promptjában ref_image_0, ref_image_1… néven kell hivatkozni a képekre; a cikk nem írta */
export const refSorszam = (md, forras) => (/\bref_image_0\b/.test(String(forras || '')) && !/\bref_image_\d/.test(String(md)) ? ['ref_image_0'] : []);
/** 36. adag: a DGX Spark 64GB október 23-tól kapható; a cikk még decemberben is azt írta, hogy „will soon be available” */
export const megjelenesNapja = (md, forras) => (/\b(?:available|starting)\b[^.]{0,60}\b(?:Jan|Feb|Mar|Apr|Aug|Sept?|Oct|Nov|Dec)\. \d{1,2}\b/i.test(String(forras || '')) ? mondatok(md).filter(m => /\bwill (?:soon be|be) available\b[^.]{0,40}(?:soon|with|["“”]?this month)|\bwill soon be available\b/i.test(m)) : []);
/** 36. adag: „one of the first pieces of hardware sold specifically for that purpose”: a forrásban nincs */
export const elsokKozott = (md, forras) => (!String(forras || '').trim() || /\b(?:one of|among) the first\b/i.test(String(forras)) ? [] : mondatok(md).filter(m => /\bone of the first (?:pieces of hardware|machines|devices|computers|tools|apps)\b/i.test(m)));
/** 36. adag: a Gemini Enterprise külön fizetős termék; a cikk a Workspace újdonságaként adta el az összekötőit */
export const kulonTermek = (md, forras) => (/\bGemini Enterprise is a paid product\b/i.test(String(forras || '')) && /\bconnectors?\b/i.test(torzs(md)) && !/\b(?:separate|paid)\b/i.test(torzs(md)) ? ['Gemini Enterprise is a paid product'] : []);
/** 36. adag: „so your saved instructions don’t quietly vanish”: a Google készséggé alakítja a megmaradt Gemeket */
export const csendbenEltunik = (md, forras) => (!String(forras || '').trim() ? [] : mondatok(md).filter(m => /\bquietly (?:vanish|disappear)/i.test(m)));
/** 36. adag: az OpenAI GPT-6-útmutatója fejlesztőknek (API, Codex) szól; a cikk „everyday users”-nek szóló útmutatónak írta le */
export const fejlesztoknek = (md, forras) => ((String(forras || '').match(/\bIn the API\b/g) || []).length >= 3 && /\bguide\b/i.test(String(forras)) ? mondatok(md).filter(m => /\bguide\b[^.]{0,40}\b(?:shows?|for|helps?|reminds) (?:everyday|ordinary|regular) (?:users|people)\b/i.test(m)) : []);
/** 36. adag: „this often looks like a slider or a dropdown labeled thinking, effort, or depth”: a forrásban nincs ilyen vezérlő */
export const kitalaltVezerlo = (md, forras) => (!String(forras || '').trim() || /\b(?:slider|drop-?down)\b/i.test(String(forras)) ? [] : mondatok(md).filter(m => /\b(?:often|usually|probably|typically) (?:looks? like|appears? as|shows? up as) an? (?:slider|drop-?down|button|toggle|switch)\b/i.test(m)));
/** 36. adag: a modellválasztó cikk egyetlen modellt sem nevezett meg, pedig a forrás mindháromhoz leírja, mire való */
export const modellNevek = (md, forras) => { const n = [...new Set((String(forras || '').match(/\bGPT[-‑]6(?:\.\d)? (?:Astra|Sol|Luna)\b/g) || []).map(x => x.split(' ').pop()))]; return n.length >= 3 && /^# .*\b(?:pick|choose)\b.*\bmodel\b/im.test(String(md)) && n.some(x => !torzs(md).includes(x)) ? [n.join(', ')] : []; };
/** 36. adag: a készségek a Workspace-ben csak 18 év felett használhatók; a diákoknak szóló cikk nem írta */
export const korhatar18 = (md, forras) => { const x = String(forras || '').match(/[^.]*\bonly to users over age 18\b[^.]*/i); return x && /\bstudents?\b/i.test(torzs(md)) && !/\b18\b/.test(torzs(md)) ? [x[0].trim()] : []; };
/** 36. adag: a „lesson planning skill” a Google példája arra, mit készíthetsz; a cikk beépített készségként írta le */
export const beepitettPelda = (md, forras) => (/\byou can create\b[^.]*\bskill\b/i.test(String(forras || '')) && !/\bbuilt-in (?:skill|option)/i.test(String(forras)) ? mondatok(md).filter(m => /\bbuilt-in (?:skills?|ones?|options?)\b/i.test(m)) : []);
/** 36. adag: „skills are rolling out over the coming weeks”: a forrás megadja, hogy november közepéig tart */
export const hetekenBelul = (md, forras) => (/\bexpected completion by (?:mid-)?[A-Z][a-z]+/.test(String(forras || '')) ? mondatok(md).filter(m => /\b(?:over|in|during) the (?:coming|next few) weeks\b/i.test(m)) : []);
/** 37. adag: „the template called something like “Cartoon yourself””, „usually labeled “Animate””: a cikk találgatta a gombneveket, pedig a forrás megadja a sablon nevét */
export const valamiOlyan = (md, forras) => (!String(forras || '').trim() ? [] : mondatok(md).filter(m => /\b(?:called|labeled|named) something like\b|\b(?:usually|often|typically) (?:labeled|called|named) \W*["“]/i.test(m)));
/** 37. adag: a forrás megnevezi a sablont, amelyet le kell másolni; a cikk más nevet talált ki */
export const sablonNev = (md, forras) => { const x = String(forras || '').match(/\bStart with ((?:[A-Z][\w’'-]+|to|of|and|a)(?: (?:[A-Z][\w’'-]+|to|of|and|a)){2,8}) and clone it\b/); return x && !String(md).includes(x[1]) ? [x[1]] : []; };
/** 37. adag: a Gemini Omni 3–10 másodperces klipet ad; a cikk nem írta */
export const klipHatar = (md, forras) => { const x = String(forras || '').match(/\bclips run (\d+) to (\d+) seconds\b/i); return x && !new RegExp('\\b' + x[1] + '(?: to | and |[-–])' + x[2] + '[- ]seconds?').test(torzs(md)) ? [x[0]] : []; };
/** 37. adag: a videós cikk Veót, Runwayt és Klinget ajánlott, a nyári fotós a Microsoft Designert, miközben a forrásuk egészen más eszközről szólt */
export const idegenEszkozok = (md, forras) => { const f = String(forras || ''); if (!f.trim()) return []; const n = ['Runway', 'Pika', 'Kling', 'Luma Dream Machine', 'Midjourney', 'DALL-E', 'Stable Diffusion', 'CapCut', 'DaVinci Resolve', 'Microsoft Designer', 'Adobe Firefly'].filter(x => torzs(md).includes(x) && !f.toLowerCase().includes(x.toLowerCase())); return n.length >= 2 ? [n.join(', ')] : []; };
/** 37. adag: „short cross-dissolves (4–8 frames)”: a forrásban nincs ilyen érték */
export const kockaszam = (md, forras) => (!String(forras || '').trim() ? [] : mondatok(md).filter(m => { const x = m.match(/\b\d+(?:[–-]\d+)? frames\b/i); return x && !String(forras).includes(x[0]); }));
/** 37. adag: a Google megadja, milyen szavakkal kérj szimulációt („show me”, „help me visualize”); a cikk saját varázsszavakat talált ki */
export const kerdesMinta = (md, forras) => (/\bask Gemini to [“"]show me[”"] or [“"]help me visualize[”"]/i.test(String(forras || '')) && !/help me visualize/i.test(String(md)) ? ['help me visualize'] : []);
/** 37. adag: „Within a week, you’ll wonder how you managed without it”; „the single best habit you can build” */
export const csodaIgeret = md => mondatok(md).filter(m => /\byou['’]ll wonder how you (?:ever )?managed without\b|\bthe single best (?:habit|thing|trick|way)\b/i.test(m));
/** 38. adag: a Meet-cikk fél évvel a bevezetés után is türelmet kért: „July 22, 2026 … If you don’t see the folder yet, check again later” */
export const regiBevezetes = (md, forras, ma = Date.now()) => torzs(md).split('\n').filter(s => { if (!/\b(?:roll(?:ing |s |ed )?out|rollout)\b/i.test(s) || !/\b(?:yet|check again|check back|try again later)\b/i.test(s)) return false; const d = [...s.matchAll(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2}, 20\d\d\b/g)].map(x => Date.parse(x[0])); return d.length > 0 && Math.max(...d) < ma - 90 * 864e5; });
/** 38. adag: a Forge ajánlott csomagja PyTorch 2.3.1-es, az 50-es sorozatú NVIDIA-kártyákhoz viszont a WebUI wikije szerint 2.7 kell; a cikk nem figyelmeztetett rá */
export const ujKartya = md => (/\bPytorch 2\.[0-6](?:\.\d+)?\b/i.test(md) && !/\b50[- ]Series\b/i.test(md) ? ['50 Series'] : []);
/** 39. adag: „fewer workers feel that way means more people are actually getting real value”: a Zapier szerint 92%-ról 83%-ra csökkent, hányan érzik magukat hatékonyabbnak */
export const forditottEredmeny = md => mondatok(md).filter(m => /\bfewer (?:workers|people|users)\b[^.]*\bmeans? (?:that )?more (?:workers|people|users)\b/i.test(m));
/** 39. adag: „It’s one of the largest government rollouts of consumer AI tools to date, and other states will likely be watching”: a bejelentésben nincs ilyen */
export const legnagyobbak = (md, forras) => (!String(forras || '').trim() ? [] : mondatok(md).filter(m => (/\bone of the (?:largest|biggest)\b[^.]*\bto date\b/i.test(m) && !/\bone of the (?:largest|biggest)\b/i.test(String(forras))) || /\bother (?:states|countries|companies) will likely be watching\b/i.test(m)));
/** 39. adag: a heti cikk szerint „Microsoft just refreshed the app”, pedig a frissítést csak az Insider-tesztelők kapták meg */
export const tesztelokKapjak = (md, forras) => (/\b(?:rolling out|available)\b[^.]{0,120}\bMicrosoft 365 Insiders?\b/i.test(String(forras || '')) && !/\bInsiders?\b/.test(torzs(md)) ? ['Microsoft 365 Insiders'] : []);
/** 39. adag: „the kind of visual understanding we’ve only seen in science fiction”; „We Now Know Exactly How Much…” */
export const sciFi = md => mondatok(md).filter(m => /\b(?:only seen in|straight out of|like something from) (?:science fiction|sci-fi)\b|\bwe now know exactly how\b/i.test(m));
/** Ugyanaz a „Ha már használod” felirat kétszer, vagy egy bent felejtett „(as a second note)”. */
export function kettosCimke(md) {
  const c = [...torzs(md).matchAll(/^\s*[-*] \*\*([^*\n]+?):?\*\*:?\s*(\((?:as )?an? (?:second|extra|additional|third) (?:note|point|tip)\))?/gm)];
  const nev = c.map(x => x[1].toLowerCase().trim()).filter(x => /^(?:if you|for your|in everyday|in daily)/.test(x));
  return [...new Set([...nev.filter((x, i) => nev.indexOf(x) !== i), ...c.filter(x => x[2]).map(x => x[1] + ' ' + x[2])])];
}

/** Az Ellenőrző jelzései egy hírre. */
export function allitasJelzesek(md, linkek, forras) {
  const out = [], j = (kod, l, sz) => { if (l.length) out.push(`${kod}: ${sz} ${l.slice(0, 3).map(s => `"${s.slice(0, 160)}"`).join(' | ')}`); };
  j('SILENCE_OVERCLAIM', cegHallgat(md), 'Only the announcement was read, so the article cannot say the whole company is silent. Drop the sentence or say "check the official help pages":');
  j('SHARE_OF_REQUESTS', keresbolEmber(md, forras), 'The source gives a share of REQUESTS, the article turns it into a share of people:');
  j('THIRD_PARTY_PLAN', idegenCsomag(md, linkek), 'Plan rules of another company\'s product, taken from a third-party blog. Drop them and send readers to the maker\'s help pages:');
  j('COUNT_TOO_NARROW', szukKinalat(md, forras), 'This reads as if these were the only ones; the source mentions many more. Write "has added two more":');
  j('CLAIM_BY_OTHER', masAllitasa(md, linkek, forras), 'Credits a claim to a company that did not make it in the source, or denies an outside measurement the source names. Name only who said it:');
  j('ACCESS_TOO_WIDE', keresoMindenkinek(md, forras), 'The source gives this in Google Search only to Google AI Pro and Ultra subscribers (AI Mode). Say so:');
  j('ACCESS_TOO_WIDE', fizetosMind(md, forras), 'The source groups Go (a paid plan) with Free, so "paid plans" is too wide. Name the plans that get it:');
  j('ACCESS_TOO_WIDE', oktatasMind(md, forras), 'The source lists only Education Plus, not every Education edition. Name it:');
  j('SCOPE_WIDER', tulzas(md, forras), 'A sweeping claim that the source does not make:');
  j('SCOPE_WIDER', lazitott(md, forras), 'The source sets a strict condition, the article softens it with "roughly". Keep it as the source says:');
  j('SCOPE_WIDER', hallasbolHang(md, forras), 'The source says the model HEARS better (audio perception), not that it sounds better:');
  j('ACCESS_TOO_WIDE', kimaradtTerseg(md, forras), 'The source rules out a region (often in a footnote) and the article never says so. Add one sentence naming where it is not available:');
  j('ACCESS_TOO_WIDE', csakTesztelok(md, forras), 'The source says only Insiders (preview testers) get it for now. Say so in the summary and where it says who can use it:');
  j('ACCESS_TOO_WIDE', licencKell(md, forras), 'The source says this needs a license. Name it in the summary at the top:');
  j('CLAIM_BY_OTHER', masAjanlja(md, forras), 'The source does not say this company recommends it. Name who really says so:');
  j('SCOPE_WIDER', kitaltOlvasok(md, forras), 'An invented remark about what people feel. Delete it:');
  j('SCOPE_WIDER', kitalaltBeallitas(md, forras), 'The source never says where this switch is. Leave the place out:');
  j('SCOPE_WIDER', arMegjegyzes(md), 'The article talks about itself. Delete the sentence:');
  j('SCOPE_WIDER', kivansagbolFeltetel(md, forras), 'In the source this is a wish ("nice to have"), the article turns it into a condition:');
  j('SCOPE_WIDER', kitalaltKereses(md, forras), 'The source never mentions searching. Drop "searchable" or say what the source says:');
  j('SCOPE_WIDER', adottBeallitas(md, forras), 'The connection is read-only by design, there is no such setting. State it as a fact:');
  j('SCOPE_WIDER', igertEredmeny(md), 'Promises a result nobody measured. Write "see whether it helps":');
  j('SCOPE_WIDER', felugyeletNelkul(md, forras), 'The source does not say supervision is no longer needed:');
  j('ACCESS_TOO_WIDE', barmelyNyelv(md, forras), 'The source gives a fixed list of languages, not any language:');
  j('ACCESS_TOO_WIDE', alapbolBeKimaradt(md, forras), 'The source says it is ON by default for eligible editions. Say so:');
  j('ACCESS_TOO_WIDE', maganfiokKimarad(md, forras), 'The source names which personal (consumer) plans get it. Name them:');
  j('SCOPE_WIDER', rovidebbJegyzet(md, forras), 'The source says Standard-length, not shorter:');
  j('CLAIM_BY_OTHER', kitalaltTanacs(md, forras), 'The source gives no such advice. Drop it or say it in your own name:');
  j('CLAIM_BY_OTHER', utmutatoBejelentes(md, linkek), 'The source is a how-to guide, not an announcement. Call it a guide:');
  j('SCOPE_WIDER', zaroUjdonsag(md), 'The wrap-up names a product the article never explained. Explain it earlier or drop it:');
  j('SCOPE_WIDER', csakAmerikaiAdat(md, forras), 'The source data covers U.S. users only. Say so next to the numbers:');
  j('ACCESS_TOO_WIDE', csakApiban(md, forras), 'The source marks this option as API only. Say so:');
  j('SCOPE_WIDER', korabbiJelveny(md), 'The badge appears only while something is being captured, not before the meeting. Say "during":');
  j('SCOPE_WIDER', kiRogziti(md, forras), 'The source shows WHAT is being captured, not who does it:');
  j('ACCESS_TOO_WIDE', mindenkinekKimarad(md, forras), 'The source gives this part to every account, personal ones too, while the article names only plans. Say so:');
  j('SCOPE_WIDER', kikapcsolhatoKimarad(md, forras), 'It is ON by default and users can turn it off. Tell the reader:');
  j('SCOPE_WIDER', kitaltOsszesito(md, forras), 'The source mentions no such periodic report. Drop it:');
  j('SCOPE_WIDER', ujTamadas(md, forras), 'The source does not say this kind of attack is new:');
  j('SCOPE_WIDER', kitaltTerheles(md, forras), 'The source gives no such reason for the wait. Drop it:');
  j('SCOPE_WIDER', beallitasNelkul(md, forras), 'The source does not promise this. Just say where it is available:');
  j('SCOPE_WIDER', majdEgyszer(md, forras), 'The source says it is already available, so "someday" is wrong:');
  j('CLAIM_BY_OTHER', kitaltHasonlat(md, forras), 'This comparison is ours, not the company\'s. Drop the attribution:');
  j('SCOPE_WIDER', generativKimarad(md, forras), 'The source rules out training GENERATIVE AI models only. Keep that word:');
  j('SCOPE_WIDER', betaNincs(md, forras), "The source never calls this a beta. Say what it says about availability:");
  j('SCOPE_WIDER', lejaroAjanlat(md), "An offer with an end date goes stale. Drop it and send readers to the official pricing page:");
  j('CLAIM_BY_OTHER', idegenBejelentes(md, linkek), "The source was published by another company. Name the real publisher:");
  j('ACCESS_TOO_WIDE', meetElofizetes(md, forras), "In Google Meet this is only for eligible Google AI subscribers and Workspace customers. Say so:");
  j('ACCESS_TOO_WIDE', fejlesztoiSzint(md, forras), "Only developers can set the thinking level in the source. Say so:");
  j('SCOPE_WIDER', egyformaPeldak(md), "Not every example in the source works this way. Say what the source says about approvals:");
  j('SCOPE_WIDER', onjavitasKimarad(md, forras), "The source says it fixes a broken automation on its own (and asks before risky changes). Tell the reader:");
  j('ACCESS_TOO_WIDE', fizetosKimarad(md, forras), "The source says you need a paid plan for the full feature. Say so (no price):");
  j('SCOPE_WIDER', pluginVerzio(md), "That version number belongs to the JetBrains IDE, not the plugin:");
  j('SCOPE_WIDER', gyakranbolMindig(md, forras), "The source says \"often\". Keep it:");
  j('SCOPE_WIDER', rosszSzereplos(md, forras), "The source does not give this ability to that model. Name the right one:");
  j('SCOPE_WIDER', zaroVonal(md), "Delete the leftover \"---\" at the end:");
  j('SCOPE_WIDER', modellSzam(md, forras), "The source gives a different number of models. Use its number and drop the retired ones:");
  j('SCOPE_WIDER', abbahagytak(md, forras), "The source says this came alongside the old habit, not instead of it:");
  j('SCOPE_WIDER', leggyorsabban(md, forras), "The source says this is the best case (\"at its fastest\"). Keep it:");
  j('CLAIM_BY_OTHER', logoTanacs(md, forras), "The source gives no advice about the logo. Keep only what it says:");
  j('SCOPE_WIDER', jovobolMult(md, forras), "The source says what brands should do next, not what they did. Keep it as advice:");
  j('SCOPE_WIDER', mukodikMarad(md, forras), "The source does not promise that other features keep working. Drop it:");
  j('SCOPE_WIDER', nemTudjaMajd(md, forras), "The source only says where this is on by default. Do not turn that into a limit:");
  j('SCOPE_WIDER', diffuzioMind(md, forras), "The source says this about one model only. Name that model:");
  j('SCOPE_WIDER', parPartner(md, forras), "The source says \"other platforms\", not \"a few partners\":");
  j('SCOPE_WIDER', hataridosCim(md), "A title with a deadline is out of date the next day. Write the title so it stays true:");
  j('CLAIM_BY_OTHER', kozosBejelentes(md, linkek), "Only one company published the source. Name just that one:");
  j('SCOPE_WIDER', telefonLaptop(md, forras), "The source says a laptop, not a phone:");
  j('SCOPE_WIDER', mintaAdatKimarad(md, forras), "The source warns to record with sample data, never a live customer account. Tell the reader:");
  j('SCOPE_WIDER', kitaltIdo(md, forras), "The source gives no time for this. Drop the claim:");
  j('SCOPE_WIDER', mindenStilusra(md, forras), "One of the templates uses the photo only for its colors. Say which ones redraw the subject:");
  j('SCOPE_WIDER', eszkozNincs(md, forras), "The source does not name this tool. Use only the ones it names:");
  j('ACCESS_TOO_WIDE', nemFogyasztoi(md, forras), "The source says it is unavailable for consumer use. Say so plainly:");
  j('SCOPE_WIDER', atirtIdezet(md, forras), "This is in quotation marks but the source words it differently. Quote it exactly or drop the marks:");
  j('ACCESS_TOO_WIDE', ingyenesValaszt(md, forras), "A footnote says free users only get this model through automatic selection. Do not say anyone can choose it:");
  j('SCOPE_WIDER', megnevezettNincs(md, forras), "The source does not name this. List only what it really names:");
  j('SCOPE_WIDER', hosszuKepMeret(md, forras), "The source gives a lower limit for long images. Tell the reader:");
  j('SCOPE_WIDER', anNevelo(md, forras), "Use \"an\" before a vowel sound:");
  j('SCOPE_WIDER', tamogatottLista(md, forras), "The source has no such list. Tell the reader to check with the maker of the software instead:");
  j('SCOPE_WIDER', armKimarad(md, forras), "The source says Windows on Arm. The reader must know, because not every Windows program runs natively on it:");
  j('SCOPE_WIDER', engedelytKer(md, forras), "The source warns that the tool can change real accounts and asks for permission first. Tell the reader:");
  j('SCOPE_WIDER', menuOsszevonva(md, forras), "These are two menu items, one after the other. Write the path with >:");
  j('SCOPE_WIDER', kitaltPartnerbolt(md, forras), "The source does not call it a partner. Use only its name:");
  j('ACCESS_TOO_WIDE', szemelyesFiokSzukitve(md, forras), "The source lists personal Google accounts and the paid AI plans separately. Personal accounts get it too:");
  j('SCOPE_WIDER', hangNyelve(md, forras), "One cloned voice speaks only the language it was recorded in. Say it that way:");
  j('SCOPE_WIDER', tobbNemJobb(md, forras), "The source says quality matters more than length. Do not say more is better:");
  j('SCOPE_WIDER', vizjelKimarad(md, forras), "The source says the result carries a watermark. Tell the reader:");
  j('SCOPE_WIDER', elozetesKimarad(md, forras), "The source marks this feature as a preview. Say so:");
  j('SCOPE_WIDER', mindenLepesRogzitett(md, forras), "Some steps use AI for judgment. Do not call every step fixed:");
  j('SCOPE_WIDER', legujabbModell(md), "Do not call a model the newest or latest: it stops being true within weeks. Name the model and what it does:");
  j('CLAIM_BY_OTHER', masCegMondja(md, linkek), "Only GitHub said this. Write \"GitHub says\":");
  j('SCOPE_WIDER', masikUtMarad(md, forras), "The source calls this an alternative method. The older way still exists, so say it is another option:");
  j('ACCESS_TOO_WIDE', orszagKimarad(md, forras), "The source limits this to certain countries. Tell the reader which ones:");
  j('ACCESS_TOO_WIDE', azotaMasModell(md, forras), "The source carries a later update note. Mention it:");
  j('ACCESS_TOO_WIDE', elerhetosegValtozik(md, forras), "The source says availability varies by plan or region. Say so:");
  j('ACCESS_TOO_WIDE', szervezetAlap(md, forras), "The source says this is on by default for organizations and an admin can turn it off. Tell the reader:");
  j('SCOPE_WIDER', mcpNemSzabvany(md), "MCP is the standard; this product is one company's connection built on it. Say so:");
  j('CLAIM_BY_OTHER', gyartoLeirja(md, linkek), "Only Picsart said this. Write \"Picsart says\":");
  j('ACCESS_TOO_WIDE', ingyenesbenNincs(md, forras), "The source says the free plan does not include this. Tell the reader:");
  j('SCOPE_WIDER', kiserletSorsa(md, forras), "The source does not say what will happen to the experiment. Leave it out:");
  j('SCOPE_WIDER', kitaltKozonseg(md, forras), "The source describes a voice that talks to the user, not to an audience. Suggest a use the source supports:");
  j('CLAIM_BY_OTHER', cegNincsMegnevezve(md, linkek), "The article never says which company this is. Name it at the first mention:");
  j('CLAIM_BY_OTHER', zapierIrta(md, linkek), "The only source is Zapier's guide. Write \"Zapier's guide says\", or cite the maker's own page by name:");
  j('SCOPE_WIDER', sajatTermekPartner(md, forras), "The source does not call this a partner. Check whether it is the company's own product:");
  j('SCOPE_WIDER', partnerKimarad(md, forras), "The source lists more partners than the article. Add the missing one, or name none:");
  j('ACCESS_TOO_WIDE', korhatarKimarad(md, forras), "The source sets an age limit. Tell the reader:");
  j('SCOPE_WIDER', peldaSzam(md, forras), "The source has a different number of examples. Count them again:");
  j('SCOPE_WIDER', modszerKimarad(md, forras), "The source says exclusions can go straight into the main prompt. Tell the reader how:");
  j('SCOPE_WIDER', megosztottHozzaferes(md, forras), "The source warns that a shared agent runs with the access of the person using it. Tell the reader:");
  j('SCOPE_WIDER', jogosJelzes(md), "This flag would be correct, so it is not an example of a wrong one. Use a line that is not a heading:");
  j('SCOPE_WIDER', masikOrszagKimarad(md, forras), "The source names a second country. Add it:");
  j('ACCESS_TOO_WIDE', tarsEszkozKimarad(md, forras), "The source lists compatible phones. Tell the reader a compatible phone is needed:");
  j('SCOPE_WIDER', igertKenyelem(md, forras), "The source does not promise this. Write \"may\" or leave it out:");
  j('SCOPE_WIDER', modellChromeban(md, forras), "The source does not say the new model runs in Chrome. Keep the two apart:");
  j('ACCESS_TOO_WIDE', autoModellIngyenes(md, forras), "The source says free users only get the model through automatic selection. Tell the reader:");
  j('SCOPE_WIDER', cimkeCsakJavaslat(md, forras), "The source says the label is applied automatically, not suggested:");
  j('SCOPE_WIDER', gyorsabbKozel(md), "The subtitle and the text give the number differently. Use the source wording in both:");
  j('CLAIM_BY_OTHER', byteDancePicsart(md, linkek), "This is Picsart's description. Write \"Picsart says\":");
  j('SCOPE_WIDER', appFelsorolas(md, forras), "The source names an app that uses it. Name it instead of saying it is not listed:");
  j('SCOPE_WIDER', nevvaltasIndulas(md, forras), "The source describes a new name, not a launch. Say the product now has this name:");
  j('SCOPE_WIDER', adminNemOlvas(md, forras), "The source does not say this about admins. Remove it:");
  j('SCOPE_WIDER', kesobbiBovites(md, forras), "The source was updated: businesses outside the U.S. are now eligible. Say so:");
  j('ACCESS_TOO_WIDE', elofizetesFajta(md, forras), "The source limits this to certain Workspace editions. Name them:");
  j('SCOPE_WIDER', intelligenceGmail(md), "Gemini Intelligence is for devices. The Gmail and Chat tools are separate Gemini features:");
  j('SCOPE_WIDER', iranyitasIgeret(md), "The source only says businesses can provide information. Do not promise control:");
  j('SCOPE_WIDER', csakAdminDont(md, forras), "The source says users can turn this off themselves. Say so:");
  j('SCOPE_WIDER', csakWebenKeszul(md, forras), "The source says creating is available on the web. Tell the reader:");
  j('SCOPE_WIDER', ketszerElsoKent(md), "The paragraph says the same news twice. Keep one:");
  j('SCOPE_WIDER', adminMindenkinek(md, forras), "The source asks this only of business plan admins. Say which plans need it:");
  j('CLAIM_BY_OTHER', anthropicBeszelo(md, linkek), "The sources are other companies' posts. Name the company that wrote it:");
  j('SCOPE_WIDER', ketHatarido(md, forras), "One source gives another date for the same exemption. Give both, with the company name:");
  j('ACCESS_TOO_WIDE', elsoKorOrszagok(md, forras), "The source limits the first rollout. Name the plans, countries and language:");
  j('SCOPE_WIDER', lepesenkentJovahagy(md, forras), "The source says you approve the plan once, not each step:");
  j('SCOPE_WIDER', ugyfelSzam(md, forras), "The source quotes more customers. Fix the number or write \"several\":");
  j('SCOPE_WIDER', meglepetesIgeret(md), "Do not promise the reader a result. Say what they can check:");
  j('SCOPE_WIDER', elemSzamElter(md), "The subtitle and the heading count the parts differently. Use one number:");
  j('SCOPE_WIDER', mindenUtHiba(md, forras), "The source says this only about manual exports. Keep it to that one:");
  j('SCOPE_WIDER', alapbolBeKimarad(md, forras), "The source says it is on by default. Tell the reader, because it changes what they should check:");
  j('SCOPE_WIDER', aiBiraloKimarad(md, forras), "The source's main change is the AI reviewer for uncovered actions. Say how it works:");
  j('SCOPE_WIDER', marLetezikMind(md, forras), "The source says \"already available\" about one item only. Do not apply it to the whole list:");
  j('SCOPE_WIDER', alapertekKozeplepes(md, forras), "The source calls this the default setting. Say so:");
  j('SCOPE_WIDER', arElore(md, forras), "The source says the credit cost appears before anything runs. Say that instead:");
  j('SCOPE_WIDER', tobbetTanulsz(md), "Do not promise what the reader will learn. Suggest what to check:");
  j('SCOPE_WIDER', meghivasosIndulas(md, forras), "The source does not mention an invitation. Remove it:");
  j('SCOPE_WIDER', mentettBeallitas(md, forras), "The source does not name a place to review saved data. Remove it:");
  j('SCOPE_WIDER', hamarosanKitalalt(md, forras), "The source gives no timing. Do not write \"coming soon\":");
  j('SCOPE_WIDER', emberiEllenor(md, forras), "In the source this step is a person approving the plan, not an AI agent. Say so:");
  j('SCOPE_WIDER', peldaMasolt(md, forras), "This example prompt is copied word for word from the source. Write your own example:");
  j('ACCESS_TOO_WIDE', szunetelBevezetes(md, forras), "The source says the rollout is paused. Say so in the \"In short\" part:");
  j('ACCESS_TOO_WIDE', tobbOrszagKesobb(md, forras), "The source says more countries will follow later. Tell the reader it is not available everywhere:");
  j('SCOPE_WIDER', jelolesiKotelezettseg(md, forras), "The source says EU law requires disclosure for deepfakes. Do not present it as a free choice:");
  j('ACCESS_TOO_WIDE', kulonElofizetes(md, forras), "The source says this needs a separate subscription. Name it:");
  j('SCOPE_WIDER', marHasznalja(md, forras), "The source describes a step toward this, not something already in use:");
  j('SCOPE_WIDER', olvasoHallott(md), "Do not claim that the reader has heard of something. Explain it:");
  j('SCOPE_WIDER', pontossagiSzam(md, forras), "There is no accuracy figure in the source. Remove the mention:");
  j('ACCESS_TOO_WIDE', egyModellTitkos(md, forras), "This works only with one model that the user has to select. Name the model in the \"In short\" part:");
  j('SCOPE_WIDER', szerverTitkosit(md, forras), "The source says the server encrypts the copy, and that checks may run before that. Correct the place:");
  j('ACCESS_TOO_WIDE', csomagFunkciok(md, forras), "The source lists features that come only with a subscription. Name the plan and what it adds:");
  j('SCOPE_WIDER', engedelytKi(md, forras), "The device reminds its owner to get permission. It does not ask the other people itself:");
  j('SCOPE_WIDER', nemTarolHangot(md, forras), "The source says audio is never stored. Write \"listen to\" instead of \"record\":");
  j('ACCESS_TOO_WIDE', kesobbVezetikBe(md, forras), "The source says this will be implemented in the coming months. Say that it does not work yet:");
  j('SCOPE_WIDER', megfigyelesKit(md, forras), "The monitoring in the source watches the company's own AI agents, not the people who chat:");
  j('SCOPE_WIDER', ertekLista(md, forras), "This item is not in the list that the source gives. Use the exact list:");
  j('SCOPE_WIDER', mintakeresIgeret(md, forras), "These words come from the sample prompt, not from a promise by the company. Say so:");
  j('ACCESS_TOO_WIDE', kreditKimarad(md, forras), "The source says this uses credits. Tell the reader (without a price):");
  j('SCOPE_WIDER', nincsMegerositve(md), "The source does confirm these points. Rename the section after what it contains:");
  j('SCOPE_WIDER', tobbiKorai(md, forras), "The source says one of these is generally available. Correct the status:");
  j('SCOPE_WIDER', helyiNemOffline(md, forras), "The source warns that a local model does not make the session offline. Add it:");
  j('ACCESS_TOO_WIDE', atmenetiKeret(md, forras), "The source says the higher limits are temporary. Say that usage limits apply afterward:");
  j('SCOPE_WIDER', dobozOsszefoly(md), "Put an empty line after the \"In short\" box:");
  j('SCOPE_WIDER', kulcsHelye(md), "With client-side encryption in Google Meet, the organization connects its own key service. Correct where the keys are kept:");
  j('SCOPE_WIDER', nagykovetek(md, forras), "The people quoted are ambassadors of the company. Tell the reader:");
  j('SCOPE_WIDER', szovegModellLepes(md, forras), "The source has a step that the article skips. Add it:");
  j('SCOPE_WIDER', elerhetoAnyag(md), "The reader does not see your source material. Delete this:");
  j('SCOPE_WIDER', alapbolKi(md, forras), "The source says this is off by default. Say so:");
  j('SCOPE_WIDER', javitasNyoma(md), "This sentence argues with an earlier draft. The reader never saw it, so delete it:");
  j('SCOPE_WIDER', csuszoDatum(md), "Relative dates go stale. Write the month and the year:");
  j('SCOPE_WIDER', kepEsVideo(md, forras), "The source says each result comes with a video, so there is an image and a video. Say both:");
  j('SCOPE_WIDER', kozosSzerver(md), "On a shared server, every tool sees the same setup. A tool with its own needs stays on its own server. Correct:");
  j('SCOPE_WIDER', igeretnekNevez(md, forras), "The product is already available, so do not call the announcement promises:");
  j('SCOPE_WIDER', docsLiveAngol(md), "Google's Docs help page says creating documents with voice works in English only for now. Say so:");
  j('SCOPE_WIDER', csomagKimarad(md, forras), "The source limits this to certain paid plans. Name them:");
  j('SCOPE_WIDER', idokorlatKimarad(md, forras), "The source gives a time limit per meeting. Tell the reader:");
  j('SCOPE_WIDER', gombokHelyett(md), "The official help page has the steps. Write them from there instead of this sentence:");
  j('SCOPE_WIDER', fotoHelyettKep(md, forras), "The tool takes any image file, and it suits finished artwork. Do not call it a photo:");
  j('SCOPE_WIDER', klipHossz(md, forras), "The source says how long a clip can be. Tell the reader:");
  j('SCOPE_WIDER', koltsegMegvan(md, forras), "The source does explain how the cost works. Say that (without amounts) instead of this sentence:");
  j('SCOPE_WIDER', fiokNelkul(md, forras), "The source does not say people can use it without an account. Remove the claim or explain the sharing setting:");
  j('SCOPE_WIDER', telefonKorlat(md, forras), "The help page says what the phone version cannot do. Tell the reader:");
  j('SCOPE_WIDER', sajatFotoKimarad(md, forras), "The whole point of the source is that the reader uses a photo of themselves. Say it and explain how:");
  j('SCOPE_WIDER', negyszerElesebb(md), "4K has four times as many pixels as Full HD. It is not \"four times sharper\":");
  j('SCOPE_WIDER', modellMod(md, forras), "These are two separate models, not modes of one model:");
  j('SCOPE_WIDER', lepesekTagadva(md, forras), "The source has numbered steps. Give them instead of saying they are not documented:");
  j('SCOPE_WIDER', csomagKesobb(md, forras), "Some plans get this later. Say which ones:");
  j('SCOPE_WIDER', hangHossz(md, forras), "The source limits the length of the audio. Tell the reader:");
  j('SCOPE_WIDER', cimTulzas(md, forras), "The title makes a claim the source does not make:");
  j('SCOPE_WIDER', aiKonnyebb(md, forras), "The source does not give this reason. Remove it:");
  j('SCOPE_WIDER', liveNaptar(md), "Gmail Live answers from your emails, not from your calendar. Use a question an email can answer:");
  j('SCOPE_WIDER', elsoNemzedek(md, forras), "The source does not call this the first. Remove the claim:");
  j('SCOPE_WIDER', hovaTerVissza(md, forras), "The source says it picks up where it left off. Do not say it moves to the next slide:");
  j('SCOPE_WIDER', leiratMentes(md, forras), "The tool saves what people say. Tell the reader:");
  j('SCOPE_WIDER', fiokKell(md, forras), "The source says an account is needed. Tell the reader:");
  j('SCOPE_WIDER', ketLink(md, forras), "The source only says viewers must be invited to both. It does not ask for two links or two invitations:");
  j('SCOPE_WIDER', frissitesKimaradt(md, forras), "The source has a newer update at the top. Use it:");
  j('SCOPE_WIDER', fajlKorlat(md, forras), "The source limits the file you can use. Tell the reader:");
  j('SCOPE_WIDER', klipTartomany(md, forras), "The source limits the length of the clip. Tell the reader:");
  j('SCOPE_WIDER', enNemTudom(md), "Do not explain what you could not find out. Read the source and give the steps, or leave it out:");
  j('SCOPE_WIDER', stilusNevek(md, forras), "The source does name some of them. Use those names:");
  j('SCOPE_WIDER', geminiElozmeny(md), "Signed-in Gemini chats are saved while History is on. Correct this:");
  j('SCOPE_WIDER', geminiOsszekotok(md), "In Gemini, apps are connected under Customize > Connectors. Fix the path:");
  j('SCOPE_WIDER', eszkozonFordit(md, forras), "The source does not say this runs on the device. Remove it:");
  j('SCOPE_WIDER', moreSettings(md), "In Google help this is two buttons: More, then Settings. Write both:");
  j('SCOPE_WIDER', utmutatoGazda(md, forras), "The source does not say Google published this guide. Name the company that did:");
  j('SCOPE_WIDER', cimPromptSzam(md), "The title promises more prompts than the article has. Add them or change the number:");
  j('SCOPE_WIDER', idegenSor(md), "The example mentions something that is nowhere else in the article. Use a detail from the running example:");
  j('SCOPE_WIDER', cimCimzett(md), "The title says the explanation is for someone else, but the example prompts explain it to the reader. Change the title:");
  j('SCOPE_WIDER', gyengePont(md, forras), "The source lists known weak spots. Tell the reader the most important ones:");
  j('SCOPE_WIDER', klipIdotartam(md, forras), "The source says how long the clips are. Tell the reader:");
  j('SCOPE_WIDER', fajlNev(md, forras), "The source says you name each file in the prompt (such as Picture 1). Say so:");
  j('SCOPE_WIDER', ujraEpites(md, forras), "The source says the old version has to be recreated. Tell the reader:");
  j('SCOPE_WIDER', jovahagyasHiany(md, forras), "The source has an approval setting. Tell the reader:");
  j('SCOPE_WIDER', tobbsegAllitas(md, forras), "The source says nothing about what most other models do. Delete this:");
  j('SCOPE_WIDER', refSorszam(md, forras), "The source gives the names you use in the prompt for your reference files. Tell the reader:");
  j('SCOPE_WIDER', megjelenesNapja(md, forras), "The source gives the exact release day. Write the date instead of \"soon\" or \"this month\":");
  j('SCOPE_WIDER', elsokKozott(md, forras), "The source does not call it one of the first. Delete this:");
  j('SCOPE_WIDER', kulonTermek(md, forras), "The source says Gemini Enterprise is a separate paid product, not the normal Gemini in Workspace. Say so clearly:");
  j('SCOPE_WIDER', csendbenEltunik(md, forras), "The source does not say anything disappears. Delete this or say what really happens:");
  j('SCOPE_WIDER', fejlesztoknek(md, forras), "The source is written for people who build with the API or Codex. Say so instead of calling it a guide for everyday users:");
  j('SCOPE_WIDER', kitalaltVezerlo(md, forras), "The source does not describe this control. Do not guess what it looks like:");
  j('SCOPE_WIDER', modellNevek(md, forras), "The source names each model and what it is for. Name them:");
  j('SCOPE_WIDER', korhatar18(md, forras), "The source has an age limit. Tell the reader:");
  j('SCOPE_WIDER', beepitettPelda(md, forras), "In the source this is an example of a skill you create yourself, not a built-in one. Correct it:");
  j('SCOPE_WIDER', hetekenBelul(md, forras), "The source says when the rollout ends. Give that date instead:");
  j('SCOPE_WIDER', valamiOlyan(md, forras), "Do not guess names of buttons or templates. Use the exact name from the source or leave it out:");
  j('SCOPE_WIDER', sablonNev(md, forras), "The source gives the exact template to open. Use its name:");
  j('SCOPE_WIDER', klipHatar(md, forras), "The source says how long a clip can be. Tell the reader:");
  j('SCOPE_WIDER', idegenEszkozok(md, forras), "The source does not mention these tools, so nothing you say about them is checked. Write about the tool in the source:");
  j('SCOPE_WIDER', kockaszam(md, forras), "The source does not give this number. Delete it:");
  j('SCOPE_WIDER', kerdesMinta(md, forras), "The source gives the exact words to use in the prompt. Tell the reader:");
  j('SCOPE_WIDER', csodaIgeret(md), "This is an empty promise. Delete it:");
  j('SCOPE_WIDER', regiBevezetes(md, forras), "The rollout in this line ended months ago. Say that it has finished, and drop the \"check again later\" advice:");
  j('SCOPE_WIDER', ujKartya(md), "NVIDIA 50 Series cards need PyTorch 2.7, and this package has an older one. Warn the reader:");
  j('SCOPE_WIDER', forditottEredmeny(md), "The survey number went down and the article turns it into good news. State the drop as it is:");
  j('SCOPE_WIDER', legnagyobbak(md, forras), "The source does not say this record or prediction. Delete it:");
  j('SCOPE_WIDER', tesztelokKapjak(md, forras), "The source says only Insiders (early testers) get this for now. Tell the reader:");
  j('SCOPE_WIDER', sciFi(md), "This is hype, not a fact from the source. Delete it:");
  j('SCOPE_WIDER', tagabbIdoszak(md, forras), 'The source gives this for Cyber Week only, not for the whole holiday season:');
  j('SCOPE_WIDER', kimaradtKorlat(md, forras), 'The source says what its numbers leave out. Add one sentence on it:');
  j('SCOPE_WIDER', elmaradtJovahagyas(md, forras), 'The source says it asks for permission before such actions. Add that:');
  j('SCOPE_WIDER', marElerheto(md, forras), 'The source says it is already available, the article says it is still coming:');
  j('SCOPE_WIDER', raEpult(md, forras), 'The source says it is built FOR that model, not ON it:');
  j('SCOPE_WIDER', alapbolBe(md, forras), 'The source says it is ON by default for some customers. Say who has it on and who must opt in:');
  j('SCOPE_WIDER', tanitasKivetel(md, forras), 'The source names an exception to the no-training promise. Add it:');
  j('SCOPE_WIDER', kitalaltHely(md, forras), 'The source never says where this sits on the screen. Name the menu it does give:');
  j('SCOPE_WIDER', foPelda(md, forras), 'The source does not call this its main example. Write "one of its examples":');
  return out;
}
/** 57. adag: „filled in like this: *0. Turn this…”: a valódi próba elején ott maradt a lista sorszáma (bármely nyelven) */
export const probaSorszam = md => String(md || '').match(/^\*\*[^\n]{0,260}: \*\s*\d{1,2}\s*[.)]\s[^\n]{0,60}/gm) || [];
/** 57. adag: törött turmixgépes levélhez „remove the line about my mother”: a minta olyasmit töröltet, ami a cikkben sehol nincs */
export const idegenSor = md => [...String(md || '').matchAll(/\bremove the (?:line|sentence|part) about (?:my |the |a |an |your )?([a-z]{4,})/gi)].filter(x => (String(md).match(new RegExp('\\b' + x[1] + '\\b', 'gi')) || []).length < 2).map(x => x[0]);
/** 57. adag: „Explain a Confusing School Email to Your Child”: a cím a gyereknek magyaráztat, a mintakérések a szülőnek */
export const cimCimzett = md => { const x = String(md || '').match(/^# .*\bexplain\b.* to your (child|kid|son|daughter|parents?|grandparents?|partner)\b.*$/im); if (!x) return []; const m = (String(md).match(/^.*💬.*$/gm) || []).join('\n'); return new RegExp('\\bexplain[^.]{0,80}\\b(?:to|for) (?:a|an|my) (?:[\\w-]+ )?(?:' + x[1] + '|\\d+)', 'i').test(m) ? [] : [x[0]]; };
export function mintaJelzes(md) {
  const h = hianyosMinta(md);
  return h.length ? `EXAMPLE_INCOMPLETE: The example prompt that writes the instructions never mentions ${h.map(x => `"${x}"`).join(', ')}, yet a later step expects it as the answer. Put every rule and label into the example prompt.` : '';
}
