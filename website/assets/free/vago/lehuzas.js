// 📱 Szerkesztőablak — telefonon a felcsúszó lap lehúzással is zárható (2026-12-27; a szerkeszto.js-ből kiemelve, változatlanul).
// Csak a lap tetejére görgetve indul, a csúszkákon, szövegmezőn és a zene hullámán nem.

const KUSZOB_PX = 50;   // ennyi után zár

/** A lap fejében lévő nyíl (data-lapzar) is zár. @param {HTMLElement} panel @param {MediaQueryList} telefon @param {(gombbal?: boolean) => void} zar */
export function lapLehuzas(panel, telefon, zar) {
  let lehuzas = null;
  panel.addEventListener('click', (e) => { if (e.target.closest('[data-lapzar]')) zar(true); });
  panel.addEventListener('touchstart', (e) => {
    const kezd = telefon.matches && panel.scrollTop <= 0 && !e.target.closest('input,select,textarea,.sz-zhullam');
    lehuzas = kezd ? { x: e.touches[0].clientX, y: e.touches[0].clientY, dy: 0 } : null;
  }, { passive: true });
  panel.addEventListener('touchmove', (e) => {
    if (!lehuzas) return;
    const dy = e.touches[0].clientY - lehuzas.y;
    if (dy < Math.abs(e.touches[0].clientX - lehuzas.x)) { lehuzas = null; return; }   // felfelé vagy oldalra: nem lehúzás
    lehuzas.dy = dy;
    if (e.cancelable) e.preventDefault();   // ne az oldal görögjön a lap alatt
  }, { passive: false });
  panel.addEventListener('touchend', () => {
    if (lehuzas && lehuzas.dy > KUSZOB_PX) zar();
    lehuzas = null;
  });
  panel.addEventListener('touchcancel', () => { lehuzas = null; });
}
