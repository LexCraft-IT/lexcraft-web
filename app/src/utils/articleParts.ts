import type { NormaVisitata } from '../types';

/**
 * A part of an article Normattiva splits («art. 1 (commi 701-800)», l. 296/2006; G-387 (a), G-389): the article plus its
 * comma range, as the API writes it. The first part has no `parte`: it is what the article's URN serves, with the keys
 * and the text it always had (root rule 23). The server's copy of this pattern is `apps/server/src/norms/parts.ts`.
 */
const PART = String.raw`\d{1,5}[a-z-]{0,12}-\d{1,5}[a-z-]{0,12}`;
export const PART_RANGE = new RegExp(`^${PART}$`);
const PART_ID = new RegExp(`^(.*)~c(${PART})$`);

/** The part a stored or answered norm names, or undefined: a value of any other shape is no part. */
export function partOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.length <= 40 && PART_RANGE.test(value) ? value : undefined;
}

/** An article's number as ids carry it: «1», and a part «1~c701-800». No annex. */
export function articleNumberId(norma: Pick<NormaVisitata, 'numero_articolo' | 'parte'>): string {
  const part = partOf(norma.parte);
  return part ? `${norma.numero_articolo}~c${part}` : norma.numero_articolo;
}

/** The article and the part an id without its annex names («1~c701-800»). */
export function splitArticleNumberId(id: string): { article: string; parte?: string } {
  const match = PART_ID.exec(id);
  return match ? { article: match[1], parte: match[2] } : { article: id };
}

/** «1 (commi 701-800)», as Normattiva labels a part; a whole article is its number alone. */
export function articleNumberLabel(norma: Pick<NormaVisitata, 'numero_articolo' | 'parte'>): string {
  const part = partOf(norma.parte);
  return part ? `${norma.numero_articolo} (commi ${part})` : norma.numero_articolo;
}

/** Where a part stands among its article's: the first has none, the others their first comma. */
export function partRank(parte: unknown): number {
  const part = partOf(parte);
  return part ? parseInt(part, 10) : 0;
}
