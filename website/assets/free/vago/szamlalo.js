// 📊 Névtelen használatszámláló a szerkesztőhöz (2027-01-02, user kérte 01-01): csak annyi, hogy megnyitottak-e egy fájlt, és
// elkészült-e a letöltés. A fájl nem hagyja el a gépet: innen KIZÁRÓLAG a lenti négy rögzített szöveg egyike mehet ki — se név,
// se méret, se hossz, se azonosító. Laponként mindegyik legfeljebb egyszer. Semmit nem tárol; a hibája néma.
// Fogadó: telegram-worker/src/szerkeszto-szamlalo.js. Az adatvédelmi lapon leírva (website/build.js, privStatsP).
const JELEK = ['video:nyit', 'video:kesz', 'foto:nyit', 'foto:kesz'];
const volt = new Set();

export function szamol(jel) {
  if (!JELEK.includes(jel) || volt.has(jel)) return;
  volt.add(jel);
  if (location.hostname !== 'aiworldhq.com') return;   // helyi próba ne számítson
  try { fetch('https://api.aiworldhq.com/szerk-hit', { method: 'POST', body: jel, keepalive: true }).catch(() => { /* csendes */ }); } catch (e) { /* régi böngésző */ }
}
