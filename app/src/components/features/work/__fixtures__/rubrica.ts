import type { DuplicatePair, MergeResult, PartyConflict, PartyList, SubjectCard } from '../../../../types/work';
import type { FakeWorkRoutes } from './fakeWorkApi';
import { partyClient, partyCounterparty, practiceList, subjectBeta, subjectCard, subjectList } from './index';

/**
 * The address book: the subjects, one pair that looks like the same subject, the practice's parties with a conflict, and
 * the routes. The cards are those of `index.ts`, which the practice's tests already use. Invented content.
 */
const [rowA, rowB] = subjectList.items;
export const duplicatePair: DuplicatePair = { a: rowA, b: rowB, by: 'same_name' };

/** What the core says when a subject stands on both sides: the client of P-001 is a counterparty in P-002. */
export const conflict: PartyConflict = {
  subjectId: subjectCard.id, practice: 'P-001', role: 'client', side: 'ours', against: { practice: 'P-002', role: 'counterparty', side: 'theirs' }, by: 'same_subject',
};
export const subjectWithConflict: SubjectCard = { ...subjectCard, conflicts: [conflict] };
export const partiesWithConflict: PartyList = { items: [partyClient, partyCounterparty], conflicts: [conflict] };

export const mergeResult: MergeResult = {
  into: subjectCard, movedParties: 1, trashedParties: 0, leftAside: { vatNumber: '09876543210' },
};

/** A second page of the list, for «Mostra altri». */
export const subjectPage2 = {
  items: [{ id: '5a1b2c3d-0000-4000-8000-000000000003', kind: 'person' as const, name: 'Carla Verdi Esempio', taxCode: null, roles: [], version: 1 }],
  nextCursor: null,
};

export const rubricaRoutes: FakeWorkRoutes = {
  'GET /work/proceedings': { data: { proceedings: [] } },
  'GET /work/practices': { data: { practices: practiceList } },
  'GET /work/subjects': { data: subjectList },
  'GET /work/subjects/duplicates': { data: { pairs: [duplicatePair] } },
  [`GET /work/subjects/${subjectCard.id}`]: { data: subjectCard },
  [`GET /work/subjects/${subjectBeta.id}`]: { data: subjectBeta },
  'POST /work/subjects': { status: 201, data: subjectCard },
  [`POST /work/subjects/${subjectBeta.id}/merge`]: { data: mergeResult },
  'GET /work/practices/P-001/parties': { data: partiesWithConflict },
  'POST /work/practices/P-001/parties': { status: 201, data: partyClient },
  'PUT /work/practices/P-001/parties/order': { data: { items: [partyCounterparty, partyClient], conflicts: [] } },
};
