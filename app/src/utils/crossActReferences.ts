import { extractCitations, formatCitationLabel, generateCacheKey, htmlBeforeNotes, type ParsedCitationData } from './citationMatcher';

/** The act being read, as the citation matcher takes it (a subset of `NormaVisitata`). */
interface ActBeingRead {
  tipo_atto: string;
  numero_atto?: string;
  data?: string;
}

export interface CrossActReference {
  /** The citation's own key (`data-cache-key` on its links in the text): one entry a norm, however often it is cited. */
  key: string;
  /** The norm as the source convention names it: «art. 2635 c.c.». */
  label: string;
  citation: ParsedCitationData;
  /** How many times the text cites it. */
  count: number;
}

const same = (a: string | undefined, b: string | undefined) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

/** Whether a citation points into the act being read: its type, and its number where both say one. */
function inSameAct(citation: ParsedCitationData, act: ActBeingRead): boolean {
  if (!same(citation.act_type, act.tipo_atto)) return false;
  return !citation.act_number || !act.numero_atto || same(citation.act_number, act.numero_atto);
}

/**
 * «Rinvii ad altri atti» (R4): the norms of other acts an article's text cites, each once with how often, in the order
 * the text meets them. Read from the rendered text with the same matcher that draws its links (`wrapCitationsInHtml`),
 * so the list names exactly what the text links, and each entry finds its links by `key`. The update notes are left
 * out (they cite the acts that changed the text, not what the text refers to), and so are the references inside the
 * act being read: a bare «articolo 6» is read on that act whatever follows it (F1), and until the core tells the two
 * apart only what names another act is certain.
 */
export function crossActReferences(html: string, act: ActBeingRead): CrossActReference[] {
  return collect(extractCitations(htmlBeforeNotes(html), act).map(({ parsed, cacheKey }) => ({ parsed, cacheKey })), act);
}

/**
 * The same list when citex read the whole text (`citationMarks`' `whole`): the links of the text are the marks', so the
 * list is made of them, not of a second reading. A reference citex held back has no link and no entry; one only citex
 * saw has both; and the key is the one the link carries. `notes`: where the update notes begin, left out as above.
 */
export function crossActReferencesOfLinks(
  links: ReadonlyArray<{ start: number; parsed: ParsedCitationData }>, act: ActBeingRead, notes: number | null,
): CrossActReference[] {
  return collect(
    links.filter((link) => notes === null || link.start < notes).map(({ parsed }) => ({ parsed, cacheKey: generateCacheKey(parsed) })),
    act,
  );
}

function collect(citations: Array<{ parsed: ParsedCitationData; cacheKey: string }>, act: ActBeingRead): CrossActReference[] {
  const found = new Map<string, CrossActReference>();
  for (const { parsed, cacheKey } of citations) {
    if (inSameAct(parsed, act)) continue;
    const entry = found.get(cacheKey);
    if (entry) entry.count += 1;
    else found.set(cacheKey, { key: cacheKey, label: formatCitationLabel(parsed), citation: parsed, count: 1 });
  }
  return [...found.values()];
}
