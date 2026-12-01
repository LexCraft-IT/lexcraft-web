/**
 * «Tavolo di studio» (Luca 27-11): a document dropped on the Scrivania opens a new search named after the file, with the
 * norms it cites open (one tab per act, the articles in «Aperti») and the decisions it cites under «Giurisprudenza»,
 * closed. Pure: from the analysis already made in the browser to what the store is asked; nothing here reaches the
 * server. Opening the articles asks their text as any search does (the act and the article, never the document).
 */
import type { SearchParams } from '../../../types';
import type { DecisionReference } from '../../../types/decisions';
import type { DecisionCitationSpan } from '../../../utils/decisionCitationMatcher';
import type { DocumentCitation } from './documentCandidates';

/** Luca 27-11: at most 20 articles and 20 decisions open; the rest stay in the document's review (`/documents`). */
export const TABLE_MAX_ARTICLES = 20;
export const TABLE_MAX_DECISIONS = 20;

export interface StudyTable {
  /** One search per act, the articles joined as a dossier's «Apri tutto» joins them. */
  searches: SearchParams[];
  decisions: DecisionReference[];
  /** Distinct articles and decisions the document cites, and how many of them are opened. */
  articles: { found: number; opened: number };
  decisionsFound: number;
}

/** «artt. 1362-1371» opens the first; «2-bis» is one article. */
const firstOfRange = (article: string) => article.split(/\s*-\s*(?=\d)/)[0].trim();

/** The most cited first; between equals, the first written. */
function ranked<T>(items: Array<{ key: string; start: number; value: T }>): T[] {
  const seen = new Map<string, { count: number; start: number; value: T }>();
  for (const item of items) {
    const entry = seen.get(item.key);
    if (entry) entry.count += 1;
    else seen.set(item.key, { count: 1, start: item.start, value: item.value });
  }
  return [...seen.values()].sort((a, b) => b.count - a.count || a.start - b.start).map((e) => e.value);
}

export function studyTable(citations: readonly DocumentCitation[], decisionSpans: readonly DecisionCitationSpan[]): StudyTable {
  // A row to complete (an article with no act) is not opened: it is the review's work.
  const articles = ranked(citations.flatMap((c) => {
    if (c.state === 'incomplete' || !c.act) return [];
    const { act_type, act_number = '', date = '', annex = '' } = c.act;
    const actKey = [act_type, act_number, date, annex].join('::');
    const article = firstOfRange(c.article);
    return [{ key: `${actKey}::${article}`, start: c.start, value: { actKey, act: c.act, article } }];
  }));
  const opened = articles.slice(0, TABLE_MAX_ARTICLES);
  // The acts in the order of their best-ranked article.
  const byAct = new Map<string, { act: NonNullable<DocumentCitation['act']>; articles: string[] }>();
  for (const { actKey, act, article } of opened) {
    const group = byAct.get(actKey) ?? { act, articles: [] };
    group.articles.push(article);
    byAct.set(actKey, group);
  }
  const searches: SearchParams[] = [...byAct.values()].map(({ act, articles: list }) => ({
    act_type: act.act_type,
    act_number: act.act_number ?? '',
    date: act.date ?? '',
    article: list.join(','),
    version: 'vigente',
    version_date: '',
    ...(act.annex ? { annex: act.annex } : {}),
  }));
  const decisions = ranked(decisionSpans.map((d) => ({ key: d.path, start: d.start, value: d.reference })));
  return {
    searches,
    decisions: decisions.slice(0, TABLE_MAX_DECISIONS),
    articles: { found: articles.length, opened: opened.length },
    decisionsFound: decisions.length,
  };
}

/** The line said once the table is laid: what is open, and what is left to the review. */
export function studyTableNotice(table: StudyTable): string {
  const { found, opened } = table.articles;
  const norms = found === 0 ? 'Nessuna norma riconosciuta' : opened < found ? `Aperte ${opened} norme su ${found}` : found === 1 ? 'Aperta 1 norma' : `Aperte ${opened} norme`;
  const shown = table.decisions.length;
  const decisions = table.decisionsFound === 0 ? '' : shown < table.decisionsFound
    ? ` · ${shown} pronunce su ${table.decisionsFound} in Giurisprudenza`
    : ` · ${shown === 1 ? '1 pronuncia' : `${shown} pronunce`} in Giurisprudenza`;
  return `${norms}${decisions}`;
}
