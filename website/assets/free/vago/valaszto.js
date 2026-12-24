// 🔘 Szerkesztőablak — az eszközök „Ki · …” választója rádiócsoportként, billentyűzettel (2026-12-24, 2. kör, Task 7).
// MIÉRT VAN: a gombok role="radio"-k, de a nyilak nem működtek, és mind külön Tab-megálló volt — a felolvasó mást ígért.
//
// Egy csoport EGY Tab-megálló (a kijelölt gomb); a nyilak, a Home és az End csak a FÓKUSZT viszik, választani a Szóköz / Enter
// (vagy a kattintás) választ. A nyíl azért nem választ, mert végiglépkedve elindítaná a 41–77 MB-os letöltést és külön ↶-lépéseket írna.

/** Az egyik csoport gombjai: melyik van kijelölve, és melyik a Tab-megálló. */
export function valasztoJelol(gombok, ertek) {
  gombok.forEach((g) => {
    const ez = g.dataset.opc === ertek;
    g.setAttribute('aria-checked', String(ez));
    g.setAttribute('tabindex', ez ? '0' : '-1');
  });
}

/** @param {HTMLElement} panel  az eszközpanel (benne a .sz-valaszto csoportok; a választást a vezérlő kattintás-kezelője intézi) */
export function valasztoBillentyuk(panel) {
  const csoport = (e) => { const g = e.target.closest('[data-opc]'); return g && Array.from(g.parentElement.children); };
  const megallo = (gombok, melyik) => gombok.forEach((g) => g.setAttribute('tabindex', g === melyik ? '0' : '-1'));

  panel.addEventListener('keydown', (e) => {
    const gombok = csoport(e);
    if (!gombok || e.altKey || e.ctrlKey || e.metaKey) return;
    const n = gombok.length, i = gombok.indexOf(e.target.closest('[data-opc]'));
    const cel = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i + n - 1) % n, ArrowUp: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (cel === undefined) return;
    e.preventDefault();
    megallo(gombok, gombok[cel]);
    gombok[cel].focus();
  });
  // választás nélkül továbblépve a megálló visszaáll a kijelöltre
  panel.addEventListener('focusout', (e) => {
    const gombok = csoport(e);
    if (gombok && !gombok.includes(e.relatedTarget)) megallo(gombok, gombok.find((g) => g.getAttribute('aria-checked') === 'true'));
  });
}
