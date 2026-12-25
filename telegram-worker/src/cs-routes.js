// ===================================================================
// CS-ROUTES — /chat és /contact végpontok + védelem (2026-07-20).
// Kétszintű limit (10/nap/IP+munkamenet, 300/nap globális) — mint a havi
// vész-stop elve: degradáció (emailre terelés), nem összeomlás.
// IP-t CSAK hashelve tárolunk (adatvédelem). Kill-switch: env.CS_ENABLED.
// ===================================================================
import { answer } from './cs-engine.js';
import { tg } from './tg.js';

const ORIGINS = ['https://aiworldhq.com', 'https://www.aiworldhq.com'];
const LANGS = ['en', 'hu', 'es'];
const SESSION_MAX = 10;      // üzenet / munkamenet
const IP_DAILY_MAX = 10;     // üzenet / nap / látogató
const CONTACT_DAILY_MAX = 5;  // kapcsolat-űrlap / nap / IP — KÜLÖN a chat keretétől
const GLOBAL_DAILY_MAX = 300; // AI-hívás / nap összesen (chat+email)

export const LIMIT_MSG = {
  en: 'I have reached today’s free answer limit. Please use the contact form below — a human will get back to you by email. 💛',
  hu: 'Mára elfogyott az ingyenes válasz-keretem. Kérlek, használd a lenti űrlapot — emailben válaszolunk. 💛',
  es: 'He alcanzado el límite de respuestas gratuitas de hoy. Usa el formulario de contacto — te responderemos por correo. 💛',
};
export const ESC_FALLBACK = {
  en: 'I’m not able to help with that here — please use the contact form and a human will reply by email.',
  hu: 'Ebben itt nem tudok segíteni — kérlek, használd az űrlapot, és emailben válaszolunk.',
  es: 'No puedo ayudarte con eso aquí — usa el formulario y te responderemos por correo.',
};

function cors(request) {
  const o = request.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json'
  };
}
const j = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: h });

export function dayKey() { return new Date().toISOString().slice(0, 10); }

async function hashIp(ip) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cs-salt:' + ip));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}

async function bump(env, key, ttl) {
  const n = parseInt(await env.FEEDBACK.get(key) || '0', 10) + 1;
  await env.FEEDBACK.put(key, String(n), { expirationTtl: ttl });
  return n;
}

// Napi riport-számlálók: chat-válasz / email-válasz / emberi kézbe adva
export async function bumpCs(env, kind) {
  await bump(env, `cs:${kind}:${dayKey()}`, 172800);
}
/** Egy nap számlálói (alapból a mai). A lezárt tegnapot a csExport adja mellé a reggeli riportnak. */
export async function csCounters(env, d = dayKey()) {
  const out = {};
  // ⚠️ A `replyfail` 2026-09-08-tól van itt: a bukott AUTO-VÁLASZ eddig csak
  // `console.log`-ba ment, tehát sehova. Élesben meg is történt — és csak
  // abból derült ki, hogy egy KV-kulcs HIÁNYZOTT, amit a sikeres ág írt volna.
  // ⚡ PÁRHUZAMOSAN (11-19) — lásd pdf-dl.js dlExport
  const nevek = ['chat', 'mail', 'esc', 'replyfail', 'noreply'];
  const ertekek = await Promise.all(nevek.map(k => env.FEEDBACK.get(`cs:${k}:${d}`)));
  nevek.forEach((k, i) => { out[k] = parseInt(ertekek[i] || '0', 10); });
  // Az OK is kimegy: egy szám önmagában nem javítható hiba.
  out.replyfailWhy = out.replyfail > 0
    ? (await env.FEEDBACK.get(`cs:replyfailwhy:${d}`) || null)
    : null;
  return out;
}
export async function globalLimitReached(env) {
  return parseInt(await env.FEEDBACK.get(`cs:global:${dayKey()}`) || '0', 10) >= GLOBAL_DAILY_MAX;
}

// ===================================================================
// 📮 KÉZBESÍTETLEN KAPCSOLAT-ŰRLAP-ÜZENETEK (2026-08-30)
// ===================================================================
// MIÉRT KÜLÖN KULCS-ELŐTAG (`cs:unsent:<ts>`), és miért NEM a meglévő
// `cs:msg:` rekordba tett `delivered:false` mező:
//
//  1. AZ EXPORTNAK SZÁMOLNIA KELL, NEM OLVASNIA. A `list({prefix})` egyetlen
//     KV-művelet, és CSAK a bukásokat adja vissza (élesben tipikusan nullát).
//     A `cs:msg:`-be tett mezőhöz minden riport-lekéréskor ki kellene listázni
//     ÉS BE IS OLVASNI 30 nap összes üzenetét, hogy kiderüljön: nincs baj.
//  2. A `cs:msg:*` KULCSOKAT SENKI NEM OLVASSA (egyetlen írás az egész
//     repóban). Ha a javítást egy olyan rekord mezőjére akasztanánk, amit
//     senki nem néz, pontosan azt a hibát ismételnénk meg, amit javítunk.
//  3. A KÉT ÍRÁS FÜGGETLEN: a `cs:msg:` mentés akkor is áll, ha ez elbukik.
//
// A kulcs neve hordozza az időbélyeget, így a számolás ÉRTÉKET SEM OLVAS.
// TTL 30 nap — mint a `cs:msg:`. Kézi ürítés (miután megválaszoltad őket):
//   wrangler kv key list --prefix "cs:unsent:" … | wrangler kv key delete …
const UNSENT_PREFIX = 'cs:unsent:';
const UNSENT_TTL = 2592000;      // 30 nap — ugyanaz, mint a cs:msg:
const UNSENT_MAX_PAGES = 5;      // 5×1000 kulcs bőven elég; véghetetlen lapozás nincs

/**
 * Az üzenet-azonosító: `<ezredmásodperc>-<8 véletlen jegy>`.
 *
 * ⚠️ AZ ALAKJA SZERZŐDÉS, nem ízlés: a `csUnsent()` az időbélyeget a kulcs
 * ELSŐ szakaszából olvassa ki, ÉRTÉK-OLVASÁS NÉLKÜL (így egy listázás nem
 * kerül N darab KV-get-be). Ha a két hely külön képezné az azonosítót, a
 * formátum előbb-utóbb szétcsúszna, és a „legutóbbi kézbesítetlen" dátuma
 * némán elromlana. Ezért ez EGY függvény, és mindkét ág ezt hívja.
 *
 * ⚠️ A VÉLETLEN RÉSZ SEM DÍSZ (2026-08-30, a saját teszt hozta elő): a puszta
 * ezredmásodperc NEM egyedi — két ugyanabban a milliszekundumban érkező
 * üzenet közül a második NÉMÁN felülírta volna az elsőt.
 */
export function uzenetAzonosito(ts = Date.now()) {
  return `${ts}-${crypto.randomUUID().slice(0, 8)}`;
}

/**
 * A kézbesítetlen üzenet nyoma. SOHA nem tartalmaz tokent — a riportba megy.
 * Az `id` UGYANAZ, mint a `cs:msg:` rekordé (`<ts>-<véletlen>`), így a kettő
 * párosítható, és két egyszerre érkező üzenet nem írja felül egymást.
 *
 * ⚠️ EXPORTÁLT (2026-09-08): az EMAIL-ág is ezt használja. Addig csak az
 * űrlap volt védve — a `cs-email.js` elküldte a Telegram-másolatot, és a
 * `tg()` visszatérési értékét ELDOBTA. Az email-ág ráadásul SEMMIT nem ment
 * a KV-be, tehát egy bukott Telegram-küldésnél a levél nyomtalanul elveszett
 * volna. Ugyanaz a hiba, amit 2026-08-29-én az űrlapon már megjavítottunk —
 * csak a másik ágon maradt bent.
 */
export async function markUnsent(env, id, rec, hiba) {
  await env.FEEDBACK.put(`${UNSENT_PREFIX}${id}`, JSON.stringify({
    ...rec,
    delivered: false,
    reason: String(hiba || '').slice(0, 200)
  }), { expirationTtl: UNSENT_TTL });
}

/** @returns {{unsent:number, unsentLast:string|null}} — érték-olvasás nélkül. */
export async function csUnsent(env) {
  let cursor = null, count = 0, last = null;
  for (let lap = 0; lap < UNSENT_MAX_PAGES; lap++) {
    const r = await env.FEEDBACK.list({ prefix: UNSENT_PREFIX, cursor: cursor || undefined });
    for (const k of r?.keys || []) {
      count++;
      // A kulcs `<ts>-<véletlen>`; az időbélyeg az első szakasz.
      const ts = Number(String(k.name).slice(UNSENT_PREFIX.length).split('-')[0]);
      if (Number.isFinite(ts) && ts > 0 && (last === null || ts > last)) last = ts;
    }
    if (r?.list_complete !== false || !r?.cursor) break;
    cursor = r.cursor;
  }
  return { unsent: count, unsentLast: last === null ? null : new Date(last).toISOString() };
}

/**
 * A `/feedback-export` `__cs` objektuma egy helyen összeállítva (a worker
 * csak beemeli). KÉT KÜLÖN try: egy KV-list hiba NE vigye magával a napi
 * számlálókat, és — fontos — a sikertelen listázás NE látsszon
 * „0 kézbesítetlen"-nek. Az „elromlott" és a „nem volt dolga" kívülről
 * egyformán néz ki, ha nincs külön jelzés: ezért van `unsentError`.
 */
export async function csExport(env) {
  const out = {};
  try { Object.assign(out, await csCounters(env)); } catch { /* a többi mehet */ }
  try { out.tegnap = await csCounters(env, new Date(Date.now() - 864e5).toISOString().slice(0, 10)); } catch { /* a riport a mait írja */ }
  try { Object.assign(out, await csUnsent(env)); } catch { out.unsentError = true; }
  return out;
}

async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return false; // nincs beállítva → zárva (mint a MailerLite-minta)
  try {
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(token || ''), remoteip: ip })
    });
    return (await r.json()).success === true;
  } catch { return false; }
}

export async function handleChat(request, env) {
  const h = cors(request);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (request.method !== 'POST') return j({ error: 'method' }, 405, h);
  if (env.CS_ENABLED !== 'true') return j({ error: 'off' }, 503, h);
  let body;
  try { body = await request.json(); } catch { return j({ error: 'bad json' }, 400, h); }
  const lang = LANGS.includes(body.lang) ? body.lang : 'en';
  const message = String(body.message || '').trim().slice(0, 500);
  if (!message) return j({ error: 'empty' }, 400, h);
  try {
    return await chatFlow(request, env, h, lang, message, body);
  } catch (e) {
    // KV/hálózati hiba (2026-07-22 audit): enélkül a Worker NYERS hibát adott
    // vissza — CORS-fejléc nélkül, így a böngésző csak egy értelmezhetetlen
    // hibát látott. Most szabályos válasz megy, és a látogató az űrlapra kerül.
    console.log('handleChat hiba', e && e.message);
    return j({ error: 'temporary', answer: ESC_FALLBACK[lang], links: [], escalate: true }, 503, h);
  }
}

async function chatFlow(request, env, h, lang, message, body) {
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const iph = await hashIp(ip);

  // Munkamenet: első üzenetnél Turnstile, utána sessionId (KV, 1h)
  let sessionId = String(body.sessionId || '');
  let sess = sessionId ? await env.FEEDBACK.get(`cs:sess:${sessionId}`) : null;
  if (!sess) {
    if (!(await verifyTurnstile(env, body.token, ip))) return j({ error: 'turnstile' }, 403, h);
    sessionId = crypto.randomUUID();
    sess = '0';
    // A munkamenetet AZONNAL rögzítjük (végső review I3): ha az első kérés
    // limitbe ütközik, a visszaadott sessionId létező legyen — a retry NE
    // kérjen újra Turnstile-t (az már elhasznált token → 403 lenne).
    await env.FEEDBACK.put(`cs:sess:${sessionId}`, '0', { expirationTtl: 3600 });
  }
  const sessCount = parseInt(sess, 10);
  if (sessCount >= SESSION_MAX) return j({ limit: true, answer: LIMIT_MSG[lang], links: [], escalate: true, sessionId }, 429, h);
  const ipCount = parseInt(await env.FEEDBACK.get(`cs:ip:${iph}:${dayKey()}`) || '0', 10);
  if (ipCount >= IP_DAILY_MAX) return j({ limit: true, answer: LIMIT_MSG[lang], links: [], escalate: true, sessionId }, 429, h);
  if (await globalLimitReached(env)) return j({ limit: true, answer: LIMIT_MSG[lang], links: [], escalate: true, sessionId }, 429, h);

  const r = await answer(env, { message, lang });
  await env.FEEDBACK.put(`cs:sess:${sessionId}`, String(sessCount + 1), { expirationTtl: 3600 });
  await bump(env, `cs:ip:${iph}:${dayKey()}`, 172800);
  await bump(env, `cs:global:${dayKey()}`, 172800);
  await bumpCs(env, 'chat');
  if (r.escalate) await bumpCs(env, 'esc');
  const text = r.text || ESC_FALLBACK[lang];
  return j({ answer: text, links: r.links, escalate: r.escalate, sessionId }, 200, h);
}

export async function handleContact(request, env) {
  const h = cors(request);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (request.method !== 'POST') return j({ error: 'method' }, 405, h);
  if (env.CS_ENABLED !== 'true') return j({ error: 'off' }, 503, h);
  let body;
  try { body = await request.json(); } catch { return j({ error: 'bad json' }, 400, h); }
  if (body.web) return j({ ok: true }, 200, h); // honeypot: bot volt, csendes eldobás
  const email = String(body.email || '').trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return j({ error: 'bad email' }, 400, h);
  const message = String(body.message || '').trim().slice(0, 2000);
  if (!message) return j({ error: 'empty' }, 400, h);
  const lang = LANGS.includes(body.lang) ? body.lang : 'en';
  const name = String(body.name || '').trim().slice(0, 80);
  try {
    return await contactFlow(request, env, h, { email, message, lang, name, token: body.token });
  } catch (e) {
    // Mint a chatnél: KV/Telegram-hiba se adjon nyers worker-hibát CORS nélkül.
    console.log('handleContact hiba', e && e.message);
    return j({ error: 'temporary', ok: false }, 503, h);
  }
}

async function contactFlow(request, env, h, { email, message, lang, name, token }) {
  const ip = request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const iph = await hashIp(ip);
  if (!(await verifyTurnstile(env, token, ip))) return j({ error: 'turnstile' }, 403, h);
  // Napi IP-limit (végső review I2, majd IGAZÍTÁS): a kapcsolat-űrlapnak
  // SAJÁT napi kerete (nem a chatével közös), hogy a chat-limitet elért
  // látogató is elérje az űrlapot.
  const cipCount = parseInt(await env.FEEDBACK.get(`cs:cip:${iph}:${dayKey()}`) || '0', 10);
  if (cipCount >= CONTACT_DAILY_MAX) return j({ error: 'limit', ok: false }, 429, h);

  const ts = Date.now();
  // ⚠️ AZ EZREDMÁSODPERC NEM EGYEDI KULCS (2026-08-30, a saját tesztem hozta
  // elő, véletlenszerűen bukó esetként). A `cs:msg:<ts>` kulcsból két
  // UGYANABBAN az ezredmásodpercben érkező üzenet ugyanazt adta: a második
  // NÉMÁN FELÜLÍRTA az elsőt. Pontosan az a csendes veszteség, amit itt
  // javítunk — csak a másik végén. Az időbélyeg a kulcs ELEJÉN marad
  // (rendezhetőség + a `csUnsent` innen olvassa ki, érték-olvasás nélkül).
  const id = uzenetAzonosito(ts);
  const rec = { email, name, message, lang, ts };
  await env.FEEDBACK.put(`cs:msg:${id}`, JSON.stringify(rec), { expirationTtl: 2592000 }); // 30 nap
  await bumpCs(env, 'esc');
  const kuldes = await tg(env, env.OWNER_CHAT_ID, `📝 ÚJ ÜGYFÉL-ÜZENET (űrlap, ${lang})\nFeladó: ${name ? name + ' — ' : ''}${email}\n\n${message.slice(0, 600)}\n\n(Válasz: sima email a feladónak.)`);

  // 📮 A TELEGRAM AZ EGYETLEN ÉRTESÍTÉSI ÚT. Ha nem ment ki, a KV-mentés
  // önmagában NEM értesítés (a `cs:msg:*` kulcsokat semmi nem olvassa) —
  // a látogató „válaszolunk"-ot kapna egy üzenetre, amiről sosem tudnánk.
  // A nyom ezért olyan helyre kerül, ahonnan a /feedback-export FELVISZI a
  // napi riportba: oda, ahol a tulajdonos tényleg ránéz.
  if (!kuldes?.ok) {
    // ⚠️ Ez NEM try/catch-elt: ha a nyom írása IS elbukik, nincs mit ígérni.
    // A kivétel a handleContact 503-ára fut ki, a látogató „próbáld később"-t
    // lát — és nem egy hamis {ok:true}-t. Ez az EGYETLEN eset, amiben a
    // látogató válasza változik; a sikeres úton minden változatlan.
    await markUnsent(env, id, rec, kuldes.description);
  }

  await bump(env, `cs:cip:${iph}:${dayKey()}`, 172800);
  return j({ ok: true }, 200, h);
}
