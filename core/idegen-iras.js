// 🈲 IDEGEN ÍRÁSJEL AZ ANGOL CIKKBEN (2026-12-20)
//
// MIÉRT VAN: az író modell néha kínai szót ejt egy angol mondat közepére („feel less like机器 (machine-made)”, 12-20-i
// heti vázlat; „how many hours of活动 time”, élő útmutató). A bíráló látta, mégis átengedte. A fordításoknál 11-07 óta
// van őr (core/translation-guard.js), az angol eredetinél nem volt. ELUTASÍT (core/auto-check-codes.js FOREIGN_SCRIPT).
// NEM hiba az idézett vagy zárójelbe tett eredeti név („「見せないズ」” dalcím, "你好", (茶)).
const CJK = '\\u3040-\\u30ff\\u3400-\\u4dbf\\u4e00-\\u9fff\\uac00-\\ud7af\\uf900-\\ufaff';
const FUTAM = new RegExp(`[${CJK}]+(?:[\\s・、。]*[${CJK}]+)*`, 'g');
const NYITO = /["“'‘(（「『《*_`]\s*$/;
const ZARO = /^\s*["”'’)）」』》*_`]/;

/** @returns {string|null} elutasító jelzés az első idézetlen kínai/japán/koreai szóról */
export function idegenIrasJelzes(md) {
  const s = String(md || '');
  for (const m of s.matchAll(FUTAM)) {
    const elotte = s.slice(0, m.index), utana = s.slice(m.index + m[0].length);
    if (NYITO.test(elotte.slice(-3)) && ZARO.test(utana.slice(0, 3))) continue;
    const korny = (elotte.slice(-30) + m[0] + utana.slice(0, 20)).replace(/\s+/g, ' ').trim();
    return `FOREIGN_SCRIPT: kínai/japán/koreai írásjel az angol szövegben — „${korny}”. Fix: replace "${m[0]}" with the plain English word the sentence needs.`;
  }
  return null;
}
