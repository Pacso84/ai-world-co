// 🔢 LÉPÉSSZÁM-ÍGÉRET ŐR (2027-01-01): „négylépéses rutint tanulhatsz meg” — és öt lépés van (fotómegosztós útmutató),
// „négy lépés, egy gomb” — és hat van (Upscayl). Csak azt a mondatot nézi, amely magára az ÚTMUTATÓRA ígér lépésszámot;
// a promptlánc, a recept vagy a „kétlépéses azonosítás” lépései nem ide tartoznak. 💬 példasort nem néz.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const SZ = {
  en: { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 },
  hu: { két: 2, három: 3, négy: 4, öt: 5, hat: 6, hét: 7, nyolc: 8, kilenc: 9, tíz: 10 },
  es: { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 }
};
const n = l => `(${Object.keys(SZ[l]).join('|')}|\\d{1,2})`;
const IGERET = {
  en: [`this guide[^.\\n]{0,80}?\\b${n('en')}[- ](?:short |simple |easy )*steps?\\b`, `\\bpractice the ${n('en')} steps\\b`, `\\*\\* ${n('en')} steps, one button`],
  hu: [`útmutató[^.\\n]{0,80}?(?<!\\p{L})${n('hu')}(?:lépéses| (?:rövid |egyszerű )*lépésben)`, `gyakorolhatod a(?:z)? ${n('hu')} lépést`, `\\*\\* ${n('hu')} lépés, egy gomb`],
  es: [`esta guía[^.\\n]{0,80}?\\b${n('es')} pasos\\b`, `practicar los ${n('es')} pasos`, `\\*\\* ${n('es')} pasos, un botón`]
};
const FEJ = { en: /^#{2,3} *Step \d+/gmu, hu: /^#{2,3} *\d+\. lépés/gmu, es: /^#{2,3} *Paso \d+/gmu };

/** A hibás ígéretek: [{ igert, valodi, mondat }] — üres, ha minden szám egyezik. */
export function lepesszamElteres(md, l = 'en') {
  const t = String(md || '');
  const valodi = (t.match(FEJ[l]) || []).length;
  if (!valodi) return [];
  const x = t.replace(/^.*💬.*$/gmu, '');
  return IGERET[l].flatMap(m => [...x.matchAll(new RegExp(m, 'giu'))])
    .map(m => ({ igert: SZ[l][m[1].toLowerCase()] || +m[1], valodi, mondat: m[0] }))
    .filter(h => h.igert !== h.valodi);
}

/** Kimenet-őr: a cikkek [{ slug, en, hu, es }] listájából egy jelzés vagy null. */
export function lepesszamEllenorzes(cikkek) {
  const rossz = cikkek.flatMap(c => ['en', 'hu', 'es'].flatMap(l => lepesszamElteres(c[l], l).map(h => `${c.slug} [${l}] ${h.igert}≠${h.valodi}`)));
  return rossz.length
    ? { code: 'STEP_COUNT_WRONG', uzenet: `🔢 ${rossz.length} helyen más lépésszámot ígér az útmutató, mint ahány van. pl. ${rossz.slice(0, 3).join(', ')}`, pelda: rossz.slice(0, 5) }
    : null;
}

/** Az élő cikkek és fordításaik a lemezről (a kimenet-őrnek és a korpusz-tesztnek). */
export function cikkekLemezrol(gyoker) {
  const olvas = p => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return {}; } };
  const A = join(gyoker, 'content', 'articles'), T = join(gyoker, 'content', 'translations');
  return readdirSync(A).filter(f => f.endsWith('.json')).map(f => {
    const a = olvas(join(A, f)), t = olvas(join(T, f));
    return { slug: a._meta?.slug || f, en: a.article_markdown, hu: t.hu, es: t.es };
  });
}

export default { cikkekLemezrol, lepesszamElteres, lepesszamEllenorzes };
