// 👂 Szerkesztőablak — egy hangrészlet lejátszása a panelekről (a zajszűrés összehasonlítása, a zene meghallgatása) (2026-12-24).
// MIÉRT VAN: a Zajszűrés és a Zene panel is belehallgat egy hangba; egyetlen lejátszóval soha nem szól kettő egyszerre, és elég egy
// hangkimenet (telefonon kevés nyitható). A hangpanel.js-ből kiemelve, a viselkedése ugyanaz.
const INDUL_MS = 1000;   // ennyi idő alatt a hangkimenetnek el kell indulnia, különben jelezzük

/**
 * @param {(igen: boolean) => void} hiba   igen = a részlet nem játszható le; nem = a jelzés okafogyott
 * @returns {{indit(forras: () => {puffer: AudioBuffer, tol: number}, vege: () => void): boolean, stop(): void, ido(): number}}
 *   indit: CSAK koppintásból hívható; ami eddig szólt, elhallgat. true = szól; a `vege` pontosan egyszer jön, amikor elhallgat.
 *   ido: hol tart a most hallható hang a pufferben (mp)
 */
export function hallgatoLetrehoz(hiba) {
  let ctx = null;    // az első koppintáskor jön létre (a böngésző csak gesztusra enged hangot)
  let szol = null;   // { node, vege, tol, kezd }: a most szóló részlet; kezd = a kontextus órája az induláskor
  let hibas = false; // a „nem sikerült lejátszani” jelzés kint van

  /** Csendben ne fogyasszon (telefon). */
  function altat() { if (ctx) ctx.suspend().catch(() => { /* marad ébren */ }); }

  function stop() {
    if (hibas) { hibas = false; hiba(false); }
    const volt = szol;
    szol = null;
    if (!volt) return;
    volt.node.stop();
    volt.node.disconnect();
    volt.vege();
    altat();
  }

  function bukott(e) {
    console.warn('[szerkeszto] részlet:', e);
    hibas = true;
    hiba(true);
  }

  function indit(forras, vege) {
    stop();
    try { indul(forras, vege); return true; }
    catch (e) { altat(); bukott(e); return false; }   // nincs hangkimenet, vagy a részlet nem fért a memóriába (a kimenet addigra már ébred)
  }

  function indul(forras, vege) {
    if (!ctx) ctx = new AudioContext();
    // feltétel nélkül: egy még úton lévő elaltatás alatt a state 'running'
    ctx.resume().catch(() => { /* a lenti őr jelzi, a következő koppintás újra próbálja */ });
    const { puffer, tol } = forras(), node = ctx.createBufferSource();
    node.buffer = puffer;
    node.connect(ctx.destination);
    node.onended = () => { if (szol && szol.node === node) stop(); };
    node.start(0, tol);
    const ez = szol = { node, vege, tol, kezd: ctx.currentTime };
    setTimeout(() => {
      if (szol !== ez || ctx.state === 'running') return;
      stop();
      bukott('a hangkimenet nem indult el');
    }, INDUL_MS);
  }

  return { indit, stop,
    // a kimenet késését (vezeték nélküli fülhallgatónál akár 0,2 mp) levonjuk: az számít, amit a látogató hall
    ido: () => (szol ? szol.tol + Math.max(0, ctx.currentTime - szol.kezd - (ctx.outputLatency || 0)) : 0)
  };
}
