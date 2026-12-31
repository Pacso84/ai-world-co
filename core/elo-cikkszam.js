// 📏 HÁNY ÚTMUTATÓ VAN KINT MOST (2026-12-31): a próbák „nem futott-e üresen” küszöbe ehhez mér, nem fix 300-hoz.
// Miért: a user kérésére 76 útmutató lement, és hét próba tévesen hibát jelzett. A fájlnévből számol, a cikk tartalmától függetlenül.
import { readdirSync } from 'node:fs';
import { utmutatoE } from './guide-kind.js';
const D = new URL('../content/articles/', import.meta.url);
export const utmutatoFajlok = () => readdirSync(D).filter(f => f.endsWith('.json') && utmutatoE(f, {})).length;
/** Legalább ennyit kell látnia a próbának (alapból az útmutatók 60%-át); 60 alatt a mappa maga a gyanús. */
export const varhatoUtmutato = (arany = 0.6) => Math.max(60, Math.floor(utmutatoFajlok() * arany));
