import type { CommunityFeedItem } from '../../../types/community';
import { anchorLabel } from '../studia/studiaLabels';

/** «1 risposta», «3 risposte». */
export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The source as it is cited, as the discussion's own link says it (`CommunityTarget`): «art. 2056 c.c.», «Cass. civ., n. …». */
export function sourceLabel(item: CommunityFeedItem): string {
  if (item.target.kind === 'decision') return item.decisionLabel ?? 'una sentenza';
  return (item.articleUrn && anchorLabel({ urn: item.articleUrn })) || item.articleLabel || `art. ${item.articleId}`;
}

export function rowTitle(item: CommunityFeedItem) {
  if (item.deleted) return 'Discussione cancellata dall’autore';
  if (item.title) return item.title;
  return item.passage?.quote ? `«${item.passage.quote}»` : 'Discussione su un passo';
}

