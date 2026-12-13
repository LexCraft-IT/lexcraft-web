import type { WorkEntriesPage, WorkEntry, WorkHours } from '../../../../types/work';
import type { FakeWorkRoutes } from './fakeWorkApi';
import { anna, organisation } from './index';

/**
 * Time and expenses on practice P-001: an hour of work at the practice's rate (to bill), and an expense already on an
 * issued document (billed). Amounts in cents, durations in minutes. Invented content.
 */
const at = '2027-03-05T09:00:00.000Z';
const entryBase: WorkEntry = {
  id: '9e1f2a3b-0000-4000-8000-000000000001', version: 1, kind: 'time', expenseKind: null, practice: { code: 'P-001' }, proceeding: { code: 'P-001-A' }, event: null,
  date: '2027-03-05', minutes: 90, amountCents: null, rateCents: null, appliedRateCents: 15000, valueCents: 22500, member: anna,
  description: 'Studio della memoria avversaria', billable: true, billing: 'to_bill', feeDocument: null, createdAt: at, updatedAt: at,
};
export const entryTime: WorkEntry = entryBase;
export const entryExpense: WorkEntry = {
  ...entryBase, id: '9e1f2a3b-0000-4000-8000-000000000002', kind: 'expense', expenseKind: 'exempt', minutes: null, amountCents: 4500, appliedRateCents: null, valueCents: 4500,
  description: 'Contributo unificato', billing: 'billed', feeDocument: { id: 'a01f2a3b-0000-4000-8000-000000000001', number: 'P-001/1', kind: 'proforma', state: 'issued' },
};
/** A time with no rate anywhere: it counts its minutes and nothing in euros (`valueCents` null). */
export const entryUnrated: WorkEntry = {
  ...entryBase, id: '9e1f2a3b-0000-4000-8000-000000000003', minutes: 45, appliedRateCents: null, valueCents: null, description: 'Telefonata con il cliente',
};
export const entriesPage: WorkEntriesPage = { entries: [entryTime, entryExpense], nextCursor: null };

export const hours: WorkHours = {
  from: '2027-03-01', to: '2027-03-07',
  days: ['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07'].map((date) => ({ date, minutes: date === '2027-03-05' ? 90 : 0 })),
  totalMinutes: 90,
};

export const tempoRoutes: FakeWorkRoutes = {
  'GET /work/entries': { data: entriesPage },
  'POST /work/entries': { status: 201, data: entryTime },
  [`PATCH /work/entries/${entryTime.id}`]: { data: entryTime },
  [`DELETE /work/entries/${entryTime.id}`]: { data: entryTime },
  [`POST /work/entries/${entryTime.id}/restore`]: { data: entryTime },
  [`PATCH /work/entries/${entryExpense.id}`]: { status: 409, data: { detail: 'La voce è su un documento emesso: si riapre prima il documento.', error: 'entry_billed' } },
  'GET /work/views/hours': { data: hours },
  'GET /work/org': { data: organisation },
};
