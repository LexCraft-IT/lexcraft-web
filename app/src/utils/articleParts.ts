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

/** An article id without its annex, as a reader sees it: «1~c701-800» reads «1 (commi 701-800)». */
export function articleIdLabel(id: string): string {
  const { article, parte } = splitArticleNumberId(id);
  return articleNumberLabel({ numero_articolo: article, parte });
}

/** The parts an answer lists beside its text (`parti`), in order; `[]` for a whole article or a list of any other shape. */
export function listedParts(parti: unknown): Array<{ range: string; to: string }> {
  if (!Array.isArray(parti)) return [];
  return parti.flatMap((part: { commi_dal?: unknown; commi_al?: unknown } | null) => {
    const range = partOf(`${part?.commi_dal}-${part?.commi_al}`);
    return range ? [{ range, to: String(part?.commi_al) }] : [];
  });
}

/** The range of commas `range` names holds the comma typed («773», also «773-bis»). */
export function rangeHoldsComma(range: string, typed: string): boolean {
  const comma = /^(\d{1,5})(?:[ -]?[a-z]{2,12})?$/i.exec(typed.trim());
  const bounds = /^(\d{1,5})[a-z-]*?-(\d{1,5})/.exec(range);
  return !!comma && !!bounds && Number(comma[1]) >= Number(bounds[1]) && Number(comma[1]) <= Number(bounds[2]);
}

interface TreeItem { numero?: unknown; allegato?: unknown; parte?: unknown; commi?: unknown }

/** The split articles of one part of the act («null»: the main text), by article number: every range, the first included. */
export function treeParts(tree: readonly unknown[] | null | undefined, annex: string | null): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const raw of tree ?? []) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as TreeItem;
    const range = partOf(item.commi);
    if (!range || item.numero === undefined || String(item.allegato ?? '') !== (annex ?? '')) continue;
    const numero = String(item.numero);
    found.set(numero, [...(found.get(numero) ?? []), range]);
  }
  return found;
}

/** `ids` with each split article followed by its other parts, in the order the arrows walk. */
export function withParts(ids: readonly string[], parts: ReadonlyMap<string, string[]>): string[] {
  return ids.flatMap((id) => [id, ...(parts.get(id) ?? []).slice(1).map((parte) => articleNumberId({ numero_articolo: id, parte }))]);
}
