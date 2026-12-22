import type { SearchParams } from '../types';

/**
 * The fields of a search the sources service reads: the norm asked for, its version and its annex.
 *
 * `SearchParams` carries more than that: where the result lands on this screen (`tabLabel`, `targetPracticeId`,
 * `besideId`) and the filters applied here to what comes back. A label is the name of a dossier, of a practice or of a
 * file dropped on the desk, often a client's name: none of it travels with a search (G-621, G-678). The fields are
 * named, not removed, so one added to `SearchParams` later stays here until it is added to this list.
 */
const NORM_FIELDS = ['act_type', 'act_number', 'date', 'article', 'version', 'version_date', 'annex', 'parte', 'comma'] as const;

export type SearchRequestBody = Pick<SearchParams, (typeof NORM_FIELDS)[number]>;

/**
 * The body of a search request. Each field goes as it was given: the service reads an empty `annex` as the main text
 * and an absent one as no choice.
 */
export function searchRequestBody(params: SearchParams): SearchRequestBody {
  const body: Partial<Record<(typeof NORM_FIELDS)[number], unknown>> = {};
  for (const field of NORM_FIELDS) {
    if (params[field] !== undefined) body[field] = params[field];
  }
  return body as SearchRequestBody;
}
