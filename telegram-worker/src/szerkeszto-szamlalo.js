// ===================================================================
// 📊 SZERKESZTŐ-HASZNÁLAT (2027-01-02, user: „ezt majd holnap!”) — névtelen darabszám a videó- és fotószerkesztőből.
// POST /szerk-hit, a törzs a négy jel egyike → KV: szk:<UTC-nap> = { 'video:nyit': n, … } (EGY kulcs naponta).
// Látogatóról semmit nem tárolunk (se IP, se nyelv, se fájlnév). Az adatvédelmi lap ezt írja (website/build.js privStatsP).
// A KV ingyenes kerete napi 1000 írás, MINDEN számlálóra együtt → szűk napi plafon; fölötte a szám „legalább ennyi”.
// ===================================================================
export const JELEK = ['video:nyit', 'video:kesz', 'foto:nyit', 'foto:kesz'];
export const NAPI_OSSZ = 300;
const MEGORZES_MP = 400 * 24 * 3600;
const HONLAP = 'https://aiworldhq.com';
const CORS = { 'Access-Control-Allow-Origin': HONLAP, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' };
const valasz = (szoveg, status) => new Response(szoveg, { status, headers: CORS });
const napKulcs = ms => 'szk:' + new Date(ms).toISOString().slice(0, 10);
const olvas = async (env, kulcs) => {
  const nyers = await env.FEEDBACK.get(kulcs);
  let o = {};
  try { o = JSON.parse(nyers) || {}; } catch { /* sérült vagy üres nap */ }
  return Object.fromEntries(JELEK.map(j => [j, Number(o[j]) || 0]));
};
const osszeg = nap => JELEK.reduce((s, j) => s + nap[j], 0);

export async function handleSzerkHit(request, env, now = Date.now()) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return valasz('method', 405);
  if (request.headers.get('Origin') !== HONLAP) return valasz('origin', 403);
  const jel = (await request.text()).slice(0, 40);
  if (!JELEK.includes(jel)) return valasz('bad input', 400);
  const kulcs = napKulcs(now), nap = await olvas(env, kulcs);
  if (osszeg(nap) >= NAPI_OSSZ) return valasz('cap', 429);
  nap[jel]++;
  await env.FEEDBACK.put(kulcs, JSON.stringify(nap), { expirationTtl: MEGORZES_MP });
  return valasz('ok', 200);
}

/** Az utolsó `napok` nap: { 'YYYY-MM-DD': { 'video:nyit': n, … } }, az üres napok nélkül. Hibánál { error: true }. */
export async function szerkExport(env, now = Date.now(), napok = 14) {
  try {
    const kulcsok = Array.from({ length: napok + 1 }, (_, i) => napKulcs(now - i * 864e5));
    const adat = await Promise.all(kulcsok.map(k => olvas(env, k)));
    return Object.fromEntries(kulcsok.map((k, i) => [k.slice(4), adat[i]]).filter(([, n]) => osszeg(n)));
  } catch { return { error: true }; }
}
