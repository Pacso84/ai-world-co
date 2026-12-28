// 🎬 A KREÁTOR-MŰHELY KILENC LÉPÉSÉNEK KÉPKOCKÁI (2026-12-28, user: a tömör csempék „nagyon csúnyák, valami jobb dizájnt kéne”)
// Képes forgatókönyv: lépésenként egy saját, lapos rajz színes képkockán. A 3–5. lépés (hang, csend, felirat) színe a szerkesztő
// azonos eszközének színe (szerkeszto-oldal.js ESZK_SZIN). K = krém, S = sárga kiemelés, A = árnyék. A sorrend a `muhely.lepesek` sorrendje.
const K = '#fbf5e6', S = '#f7c948', A = 'rgba(0,0,0,.26)';
const vonal = (d, szin = K, v = 3) => `<path d="${d}" fill="none" stroke="${szin}" stroke-width="${v}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ember = (x, y, m = 1) => `<g transform="translate(${x} ${y}) scale(${m})" fill="${K}"><circle cx="0" cy="-9" r="7.5"/><path d="M-14 15a14 14 0 0128 0z"/></g>`;
const KOCKAK = [
  // 1. ötlet: égő villanykörte
  ['#43705d', `<circle cx="60" cy="33" r="25" fill="${A}"/><g class="mm-pattan"><path d="M60 15a16 16 0 00-9 29.3V49h18v-4.7A16 16 0 0060 15z" fill="${S}"/>${vonal('M55 35l5-5 5 5M60 31v17', '#43705d', 2.4)}<path d="M52 52h16v4a4 4 0 01-4 4h-8a4 4 0 01-4-4z" fill="${K}"/></g><g class="mm-villan">${vonal('M31 33h-7M96 33h-7M39 12l-5-5M81 12l5-5', S)}</g>`],
  // 2. fény: lámpa a szereplő előtt
  ['#2f7d86', `<g class="mm-villan"><path d="M36 19L190 -10v99L36 41z" fill="${S}" opacity=".32"/></g><path d="M36 17v26l-13-6V23z" fill="${S}"/>${vonal('M23 37l-4 25M23 37l8 25')}${ember(82, 49, 1.25)}`],
  // 3. hang: fejhallgató, körülötte tiszta hullám
  ['#7d5d87', `<g class="mm-hullam">${vonal('M12 36h.1M21 30v12M30 24v24M90 24v24M99 30v12M108 36h.1', S, 4)}</g>${vonal('M42 42V34a18 18 0 0136 0v8', K, 4.5)}<rect x="37" y="38" width="12" height="20" rx="5" fill="${K}"/><rect x="71" y="38" width="12" height="20" rx="5" fill="${K}"/>`],
  // 4. csend: kettévágott klip, köztük az olló
  ['#a07a2c', `<g class="mm-balfel"><rect x="10" y="24" width="36" height="26" rx="5" fill="${K}"/>${vonal('M18 33v8M25 29v16M32 32v10M39 35v4', '#a07a2c', 2.8)}</g><g class="mm-jobbfel"><rect x="74" y="24" width="36" height="26" rx="5" fill="${K}"/>${vonal('M82 35v4M89 30v14M96 28v18M103 33v8', '#a07a2c', 2.8)}</g><g class="mm-pattan" fill="none" stroke="${S}" stroke-width="3.4" stroke-linecap="round"><path d="M54 12l9.5 36M66 12l-9.5 36"/><circle cx="53" cy="54" r="5.5"/><circle cx="67" cy="54" r="5.5"/></g>`],
  // 5. felirat: szereplő a képen, alatta a felirat egy kiemelt szóval
  ['#4f6f93', `<rect x="24" y="8" width="72" height="56" rx="7" fill="${A}"/>${ember(60, 31)}<rect x="30" y="49" width="60" height="10" rx="3" fill="${K}"/><rect x="34" y="52" width="13" height="4" rx="2" fill="#4f6f93"/><g class="mm-szo"><rect x="50" y="51" width="19" height="6" rx="2" fill="${S}"/></g><rect x="72" y="52" width="14" height="4" rx="2" fill="#4f6f93"/>`],
  // 6. álló kép: telefon a fekvő kép helyett
  ['#a85c3e', `<rect x="20" y="20" width="80" height="34" rx="5" fill="none" stroke="${K}" stroke-width="2.4" stroke-dasharray="5 5" opacity=".7"/><g class="mm-fordul"><rect x="42" y="5" width="36" height="62" rx="7" fill="${K}"/><rect x="46" y="11" width="28" height="48" rx="3" fill="#a85c3e"/><g transform="translate(60 42)" fill="${S}"><circle cx="0" cy="-9" r="6.5"/><path d="M-11 14a11 11 0 0122 0z"/></g></g>`],
  // 7. narráció: stúdiómikrofon
  ['#a24e76', `<rect x="49" y="8" width="22" height="34" rx="11" fill="${S}"/>${vonal('M55 19h10M55 26h10', '#a24e76', 2.4)}${vonal('M41 31a19 19 0 0038 0M60 50v11M49 62h22')}<g class="mm-villan">${vonal('M29 18a22 22 0 000 24M19 12a34 34 0 000 36M91 18a22 22 0 010 24M101 12a34 34 0 010 36', K, 2.6)}</g>`],
  // 8. MI-jelölés: függőcímke pipával
  ['#6c7a2b', `<g class="mm-leng"><g transform="rotate(-9 60 36)"><path d="M40 14h50a6 6 0 016 6v32a6 6 0 01-6 6H40L21 36z" fill="${K}"/><circle cx="37" cy="36" r="4.5" fill="#6c7a2b"/><text x="67" y="45" text-anchor="middle" font-family="'Schibsted Grotesk',sans-serif" font-size="25" font-weight="800" fill="#4d581d">AI</text></g></g>${vonal('M33 38C22 46 16 40 9 47', S, 2.8)}`],
  // 9. poszt: kész videó pipával
  ['#3f5570', `<rect x="28" y="10" width="58" height="48" rx="8" fill="${K}"/><path d="M50 23l19 11-19 11z" fill="#3f5570"/><g class="mm-pattan"><circle cx="87" cy="54" r="13" fill="${S}"/>${vonal('M81 54l4.5 4.5 8-9', '#3f5570', 3.4)}</g>`],
];
/**
 * A képkockák mozgása (12-28, user: „lehet nyugodtan motion designt is használni”): amikor a sor a képernyőre ér (.mh-lejatszik,
 * core/videovago-oldal.js MUHELY_JS), a lépések SORBAN megelevenednek, majd megállnak (≈ 6 mp); egérre a saját kockája újra lejátszik.
 * Minden mozgás a KÉSZ rajzból indul és oda tér vissza, ezért szkript vagy mozgás nélkül is teljes a kép. Csökkentett mozgásnál semmi nem mozog.
 */
export const LEPES_MOZGAS_CSS = `.mh-kocka svg g[class^="mm-"] { transform-box: fill-box; transform-origin: center; }
@media (prefers-reduced-motion: no-preference) {
  .mh-lejatszik .mh-kocka svg g[class^="mm-"] { animation-duration: 1.5s; animation-timing-function: cubic-bezier(.35, 0, .25, 1); animation-delay: calc(var(--mh-i) * .5s + .3s); }
  .mh-lepes summary:hover .mh-kocka svg g[class^="mm-"] { animation-duration: 1.4s; animation-timing-function: cubic-bezier(.35, 0, .25, 1); animation-delay: 0s; }
${['pattan', 'villan', 'hullam', 'balfel', 'jobbfel', 'szo', 'fordul', 'leng'].map(n => `  .mh-lejatszik .mm-${n} { animation-name: mm-${n}; } .mh-lepes summary:hover .mm-${n} { animation-name: mm-${n}-u; }`).join('\n')}
}
${Object.entries({
  pattan: '30% { transform: scale(.82); } 60% { transform: scale(1.16); }',
  villan: '20%, 60% { opacity: .1; } 40%, 80% { opacity: 1; }',
  hullam: '20% { transform: scaleY(.35); } 40% { transform: scaleY(1.35); } 60% { transform: scaleY(.5); } 80% { transform: scaleY(1.2); }',
  balfel: '30%, 50% { transform: translateX(14px); } 70% { transform: translateX(-5px); }',
  jobbfel: '30%, 50% { transform: translateX(-14px); } 70% { transform: translateX(5px); }',
  szo: '20%, 40% { transform: translateX(-18px); } 65%, 85% { transform: translateX(19px); }',
  fordul: '25%, 45% { transform: rotate(-90deg); } 80% { transform: rotate(6deg); }',
  leng: '20% { transform: rotate(13deg); } 45% { transform: rotate(-11deg); } 70% { transform: rotate(6deg); }'
}).map(([n, k]) => `@keyframes mm-${n} { ${k} } @keyframes mm-${n}-u { ${k} }`).join('\n')}
`;
export const LEPES_KOCKA = KOCKAK.map(([szin, rajz]) => ({ szin, svg: `<svg viewBox="0 0 120 72" aria-hidden="true" focusable="false">${rajz}</svg>` }));
