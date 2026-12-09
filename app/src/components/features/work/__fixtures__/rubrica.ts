import type { DuplicatePair } from '../../../../types/work';
import type { FakeWorkRoutes } from './fakeWorkApi';
import { subjectBeta, subjectCard, subjectList } from './index';

/**
 * The address book: the subjects, one pair that looks like the same subject, and the routes. The cards are those of
 * `index.ts`, which the practice's tests already use. Invented content.
 */
const [rowA, rowB] = subjectList.items;
export const duplicatePair: DuplicatePair = { a: rowA, b: rowB, by: 'same_name' };

export const rubricaRoutes: FakeWorkRoutes = {
  'GET /work/subjects': { data: subjectList },
  'GET /work/subjects/duplicates': { data: { pairs: [duplicatePair] } },
  [`GET /work/subjects/${subjectCard.id}`]: { data: subjectCard },
  [`GET /work/subjects/${subjectBeta.id}`]: { data: subjectBeta },
  'POST /work/subjects': { status: 201, data: subjectCard },
};
