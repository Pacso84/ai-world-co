// 📊 SZERKESZTŐ-HASZNÁLAT — a napi Telegram-riport sora (2027-01-02). Számláló: telegram-worker/src/szerkeszto-szamlalo.js
// (export `__szk`). Csend, ha 7 napja senki nem nyitott meg fájlt; a lekérdezési hiba külön mondat (az „elromlott” ne látsszon
// „senki nem használta”-nak).
const nap = (now, vissza) => new Date(now - vissza * 864e5).toISOString().slice(0, 10);

export function szerkHasznalatSor(szk, now = Date.now()) {
  if (!szk || typeof szk !== 'object') return '';
  if (szk.error) return '🎬 Szerkesztő: a használatszámlálót nem sikerült lekérdezni.';
  const ossz = (jel, napok) => Array.from({ length: napok }, (_, i) => Number(szk[nap(now, i + 1)]?.[jel]) || 0).reduce((a, b) => a + b, 0);
  const resz = n => `videó ${ossz('video:nyit', n)} megnyitva / ${ossz('video:kesz', n)} letöltve, fotó ${ossz('foto:nyit', n)} / ${ossz('foto:kesz', n)}`;
  if (!['video:nyit', 'video:kesz', 'foto:nyit', 'foto:kesz'].some(j => ossz(j, 7))) return '';
  return `🎬 Szerkesztő tegnap: ${resz(1)} · 7 nap: ${resz(7)}`;
}
export default { szerkHasznalatSor };
