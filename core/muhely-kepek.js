// 🎬 A KREÁTOR-MŰHELY KILENC LÉPÉSÉNEK KÉPKOCKÁI (2026-12-28, user: a rajzolt ikonok „kezdetlegesek … rajzfilmes … stílus, élénk színekkel”)
// Saját, kitalált rajzfilmfigura (vörös kontyos videókészítő sárga pulóverben) végigviszi a kilenc lépést. MI-vel készültek (FLUX.2 klein 4B),
// ezért a lapon jelölve vannak (muhely.kepJel). Fájlok: website/assets/muhely/lepes-1…9.webp, a sorrend a `muhely.lepesek` sorrendje.
// `fokusz`: a kép melyik része maradjon látszó, ha a kocka levág belőle. `szin`: a képkocka háttere, amíg a kép betölt.
const KOCKAK = [['#0a7f0a', '50% 0'], ['#19b8ad', '30% 0'], ['#8a12c9', '50% 0'], ['#eda010', '50% 0'], ['#0d6df0', '25% 0'], ['#ee5a4d', '60% 20%'], ['#ee0a72', '50% 0'], ['#a3dc0c', '50% 0'], ['#2a10b5', '50% 0']];
export const LEPES_KOCKA = KOCKAK.map(([szin, fokusz], i) => ({ szin, html: alt => `<img src="/assets/muhely/lepes-${i + 1}.webp" alt="${alt}" width="560" height="315" decoding="async" style="object-position:${fokusz}">` }));

/**
 * A képkockák mozgása (user: „lehet nyugodtan motion designt is használni”): amikor a sor a képernyőre ér (.mh-lejatszik, videovago-oldal.js
 * MUHELY_JS), a kockák SORBAN megugranak, a jelenet közelít, és fénycsík fut át rajta; ≈ 6 mp után megállnak. Egérre a saját kockája
 * újra lejátszik. A mozgás a kész képből indul és oda tér vissza → szkript nélkül is teljes. Csökkentett mozgásnál semmi nem mozog.
 */
const mozgas = (sel, ut, kesl) => `  ${sel} .mh-kocka { animation: mm-ugrik${ut} 1.1s cubic-bezier(.3, 0, .2, 1) ${kesl}; }
  ${sel} .mh-kocka img { animation: mm-kozelit${ut} 1.6s cubic-bezier(.3, 0, .2, 1) ${kesl}; }
  ${sel} .mh-kocka::before { animation: mm-feny${ut} 1.1s ease-in-out ${kesl}; }`;
const KEPKOCKAK = {
  ugrik: '30% { transform: translateY(-9px) rotate(-1.5deg); } 55% { transform: translateY(2px) rotate(.8deg); } 75% { transform: translateY(-3px); }',
  kozelit: '35% { transform: scale(1.22) rotate(3deg); } 65% { transform: scale(1.12) rotate(-2deg); }',
  feny: 'from { transform: translateX(-130%) skewX(-18deg); } to { transform: translateX(330%) skewX(-18deg); }'
};
export const LEPES_MOZGAS_CSS = `.mh-kocka::before { content: ''; position: absolute; z-index: 1; inset: 0 auto 0 0; width: 40%; background: linear-gradient(90deg, transparent, rgba(255, 255, 255, .55), transparent); transform: translateX(-130%) skewX(-18deg); }
@media (prefers-reduced-motion: no-preference) {
${mozgas('.mh-lejatszik', '', 'calc(var(--mh-i) * .5s + .3s)')}
${mozgas('.mh-lepes summary:hover', '-u', '0s')}
}
${Object.entries(KEPKOCKAK).map(([n, k]) => `@keyframes mm-${n} { ${k} } @keyframes mm-${n}-u { ${k} }`).join('\n')}
`;
