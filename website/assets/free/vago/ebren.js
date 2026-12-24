// 🔆 Szerkesztőablak — a képernyő ébren tartása munka közben (a szerkeszto.js-ből kiemelve 2026-12-24, 2. kör; a vago.js mintája).
// MIÉRT VAN: telefonon a renderelés percekig tarthat; ha a képernyő elalszik, a lap „megakad”. A hibát elnyeljük: csak kényelem.
const ebren = { kell: false, zar: null, keres: false };
export async function ebrenTart() {
  ebren.kell = true;
  if (ebren.zar || ebren.keres || !navigator.wakeLock || document.visibilityState !== 'visible') return;
  ebren.keres = true;
  try {
    const zar = await navigator.wakeLock.request('screen');
    if (!ebren.kell) zar.release().catch(() => { /* már elengedve */ });
    else {
      ebren.zar = zar;
      zar.addEventListener('release', () => { if (ebren.zar === zar) ebren.zar = null; });
    }
  } catch (e) { /* nem kritikus (pl. energiatakarékos mód) */ }
  finally { ebren.keres = false; }
}

export function ebrenEngedd() {
  ebren.kell = false;
  const zar = ebren.zar;
  ebren.zar = null;
  if (zar) zar.release().catch(() => { /* már elengedve */ });
}
// a böngésző a lap elrejtésekor magától elengedi — ha közben még dolgozunk, visszatéréskor újra kérjük
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ebren.kell) ebrenTart(); });
