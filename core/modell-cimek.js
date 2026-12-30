// 📦 A böngészős MI-modellek külső címei, a valódi forrásfájlokból kiolvasva (2026-12-30).
// MIÉRT: a fotószerkesztő kitöltő modelljének rögzített fájlja 404 lett, és az áthelyezés/eltüntetés mindenkinél visszapattant —
// erről a usertől tudtuk meg. A core/live-guard.js minden futásban végigkérdezi ezeket; lelet: MODELL_ELTUNT.
import { readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
const VAGO = join(dirname(fileURLToPath(import.meta.url)), '..', 'website/assets/free/vago');

/** Egy forrás szövegéből: teljes letöltési címek + 'tár/név' … VALTOZAT = '40 hexa' párok + a Whisper-modellek. */
export function modellCimek(s) {
  const ki = new Set([...s.matchAll(/https:\/\/huggingface\.co\/[^\s'"`]+\/resolve\/[^\s'"`]+/g)].map(x => x[0]));
  for (const x of s.matchAll(/= '([\w.-]+\/[\w.-]+)',\s*\w*VALTOZAT = '([0-9a-f]{40})'/g)) ki.add(`https://huggingface.co/${x[1]}/resolve/${x[2]}/config.json`);
  if (s.includes("'onnx-community/whisper-' + modell + '_timestamped'")) for (const m of ['tiny', 'base']) ki.add(`https://huggingface.co/onnx-community/whisper-${m}_timestamped/resolve/main/config.json`);
  for (const x of s.matchAll(/'(https:\/\/cdn\.jsdelivr\.net\/npm\/[^']+\.js)'/g)) ki.add(x[1]);
  return [...ki];
}
export const osszesModellCim = () => [...new Set(readdirSync(VAGO).filter(f => f.endsWith('.js')).flatMap(f => modellCimek(readFileSync(join(VAGO, f), 'utf-8'))))];
