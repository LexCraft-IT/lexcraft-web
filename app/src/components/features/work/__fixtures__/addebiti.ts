import type { WorkAccounts, WorkCollection, WorkCollectionsPage, WorkFeeDocument, WorkFeeDocumentDetail, WorkFeeDocumentsPage, WorkFees, WorkPracticeAccounts, WorkQuote, WorkQuotesPage, WorkToBill } from '../../../../types/work';
import type { FakeWorkRoutes } from './fakeWorkApi';
import { anna, members, organisation, proceedingCivil, subjectCard } from './index';
import { entryExpense, entryTime } from './tempo';

/**
 * Fee documents and collections on practice P-001: a draft proforma with the hour to bill, an issued proforma with the
 * expense and a part-collection, the practice's accounts and the two views. Cents and minutes. Invented content.
 */
const at = '2027-03-06T09:00:00.000Z';
const RATES = { generalExpensesBp: 1500, cpaBp: 400, vatBp: 2200, withholdingBp: 2000 };
const NO_OWN = { generalExpensesBp: null, cpaBp: null, vatBp: null, withholdingBp: null };
/** The draft's lines: 225 € of fee, 15% general expenses, 4% CPA, 22% VAT, no withholding (core spec 2026-12-13 §3.3). */
const draftLines = {
  grossFeeCents: 22500, advancesCents: 0, feeCents: 22500, generalExpensesCents: 3375, taxableExpensesCents: 0, cpaCents: 1035, vatBaseCents: 26910,
  vatCents: 5920, exemptExpensesCents: 0, stampCents: 0, totalCents: 32830, withholdingCents: 0, netCents: 32830,
};
/** A document issued before the lines: one amount, its total and its net. */
const legacyLines = (amount: number) => ({
  grossFeeCents: amount, advancesCents: 0, feeCents: amount, generalExpensesCents: 0, taxableExpensesCents: 0, cpaCents: 0, vatBaseCents: 0,
  vatCents: 0, exemptExpensesCents: 0, stampCents: 0, totalCents: amount, withholdingCents: 0, netCents: amount,
});
const docBase: WorkFeeDocument = {
  id: 'a01f2a3b-0000-4000-8000-000000000002', version: 1, kind: 'proforma', status: 'draft', state: 'draft', number: 'P-001/2', practice: { code: 'P-001' },
  proceeding: null, dueOn: null, responsible: null, proforma: null, invoice: null, invoiceNumber: null, invoicedOn: null, recipient: null, reason: null, amountCents: 22500, amountSet: false,
  entriesCents: 22500, entriesMinutes: 90, entriesCount: 1, issuedOn: null, collectedCents: 0, collectedOn: null, outstandingCents: 0,
  missing: ['recipient', 'reason'], notes: null, createdAt: at, updatedAt: at,
  regime: 'ordinary', rates: RATES, ownRates: NO_OWN, withholding: false, stamp: true, lines: draftLines, totalCents: 32830, netCents: 32830,
  advance: false, advanceSettledCents: 0, advanceLeftCents: 0, deductions: [],
};
/** A draft that cannot be issued yet: no recipient, no reason. */
export const feeDraft: WorkFeeDocument = docBase;
/** An issued proforma, part collected. */
export const feeIssued: WorkFeeDocument = {
  ...docBase, id: 'a01f2a3b-0000-4000-8000-000000000001', number: 'P-001/1', status: 'issued', state: 'part_collected', recipient: { id: subjectCard.id, name: subjectCard.name },
  reason: 'Assistenza nel giudizio di primo grado', amountCents: 100000, amountSet: true, entriesCents: 4500, entriesMinutes: 0, entriesCount: 1,
  issuedOn: '2027-02-20', collectedCents: 40000, collectedOn: '2027-03-01', outstandingCents: 60000, missing: [],
  regime: null, lines: legacyLines(100000), totalCents: 100000, netCents: 100000,
};
/** An issued proforma that was cancelled: it keeps its number and totals and counts nowhere. */
export const feeCancelled: WorkFeeDocument = {
  ...feeIssued, id: 'a01f2a3b-0000-4000-8000-000000000004', number: 'P-001/4', status: 'cancelled', state: 'cancelled',
  collectedCents: 0, collectedOn: null, outstandingCents: 0,
};
export const feeCancelledDetail: WorkFeeDocumentDetail = { ...feeCancelled, entries: [], collections: [] };
/** A quote of the practice, sent, for 4.500 €. */
export const quoteSent: WorkQuote = {
  id: 'c01f2a3b-0000-4000-8000-000000000001', version: 1, number: 'PP-001', practice: { code: 'P-001' }, proceeding: { code: proceedingCivil.code },
  date: '2027-02-10', description: 'Primo grado', amountCents: 450000, status: 'sent', dueOn: '2027-03-31', responsible: anna, notes: null, createdAt: at, updatedAt: at,
};
export const quotesPage: WorkQuotesPage = { quotes: [quoteSent] };

export const collectionPart: WorkCollection = {
  id: 'b01f2a3b-0000-4000-8000-000000000001', version: 1, practice: { code: 'P-001' }, feeDocument: { id: feeIssued.id, number: feeIssued.number, kind: 'proforma', state: 'part_collected' },
  date: '2027-03-01', amountCents: 40000, note: null, createdAt: at, updatedAt: at,
};
export const feeDraftDetail: WorkFeeDocumentDetail = { ...feeDraft, entries: [entryTime], collections: [] };
export const feeIssuedDetail: WorkFeeDocumentDetail = { ...feeIssued, entries: [entryExpense], collections: [collectionPart] };
export const feeDocumentsPage: WorkFeeDocumentsPage = { documents: [feeDraft, feeIssued], nextCursor: null };
export const collectionsPage: WorkCollectionsPage = { collections: [collectionPart], totalCents: collectionPart.amountCents, nextCursor: null };

export const accounts: WorkAccounts = {
  minutes: 90, timeCents: 22500, feesCents: 0, expensesCents: 4500, toBillMinutes: 90, toBillCents: 22500, unratedMinutes: 0, issuedCents: 100000, collectedCents: 40000, outstandingCents: 60000,
};
export const practiceAccounts: WorkPracticeAccounts = {
  practice: { code: 'P-001' }, accounts, quote: { status: 'accepted', amountCents: 450000 }, rateCents: 15000, responsibleRateCents: null,
  drafts: [{ id: feeDraft.id, number: feeDraft.number, kind: 'proforma', state: 'draft' }],
};
export const toBill: WorkToBill = {
  practices: [{ practice: { code: 'P-001' }, minutes: 90, timeCents: 22500, expensesCents: 0, totalCents: 22500, unratedMinutes: 0, members: [anna], drafts: practiceAccounts.drafts }],
  totalCents: 22500,
};
export const fees: WorkFees = {
  accounts,
  months: [
    { month: '2026-12', issuedCents: 0, collectedCents: 0 }, { month: '2027-01', issuedCents: 0, collectedCents: 0 },
    { month: '2027-02', issuedCents: 100000, collectedCents: 0 }, { month: '2027-03', issuedCents: 0, collectedCents: 40000 },
  ],
};

export const addebitiRoutes: FakeWorkRoutes = {
  // The names of the practices (`PracticeLink`): none here, so a row says «Pratica».
  'GET /work/practices': { data: { practices: [] } },
  'GET /work/subjects': { data: { items: [], nextCursor: null } },
  'GET /work/fee-documents': { data: feeDocumentsPage },
  'POST /work/fee-documents': { status: 201, data: feeDraftDetail },
  [`GET /work/fee-documents/${feeDraft.id}`]: { data: feeDraftDetail },
  [`GET /work/fee-documents/${feeIssued.id}`]: { data: feeIssuedDetail },
  [`PATCH /work/fee-documents/${feeDraft.id}`]: { data: feeDraftDetail },
  [`POST /work/fee-documents/${feeDraft.id}/take`]: { data: feeDraftDetail },
  // Issuing a draft with something missing writes nothing and says what, by name.
  [`POST /work/fee-documents/${feeDraft.id}/issue`]: {
    status: 409, data: { detail: 'Mancano dei dati per emettere il documento.', error: 'fee_document_incomplete', missing: feeDraft.missing },
  },
  [`POST /work/fee-documents/${feeIssued.id}/reopen`]: { status: 409, data: { detail: 'Sul documento c’è un incasso: si toglie prima.', error: 'fee_document_collected' } },
  'GET /work/members': { data: { members } },
  'GET /work/proceedings': { data: { proceedings: [proceedingCivil] } },
  'GET /work/quotes': { data: quotesPage },
  'GET /work/collections': { data: collectionsPage },
  'POST /work/collections': { status: 201, data: collectionPart },
  'GET /work/practices/P-001/accounts': { data: practiceAccounts },
  'GET /work/views/to-bill': { data: toBill },
  'GET /work/views/fees': { data: fees },
  'GET /work/views/balances': { data: { rows: [{ subject: { id: subjectCard.id, name: subjectCard.name }, practices: [{ code: 'P-001' }], netCents: 100000, collectedCents: 40000, balanceCents: 60000 }], unbilledAdvancesCents: 5000 } },
  'GET /work/org': { data: organisation },
};
