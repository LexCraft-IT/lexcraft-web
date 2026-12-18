/**
 * Fixtures of Work in three levels: every response shape of `/api/work`, typed against `types/work.ts`. The data is
 * invented (fictional persons, courts and numbers); the day is `TODAY`, Rome's, as the server would say it. Tests and
 * the screen agents build on these: spread one to vary a field (`{ ...eventHearing, status: 'held' }`).
 */
import type {
  EventHeldAnswer, EventPostponeAnswer, RulePreview, TaskProposalsAnswer, WorkActsView, WorkAlarmsView, WorkAlert,
  WorkAlertsAnswer, WorkAreaView, WorkDiaryEntry, WorkEvent, WorkFieldClass, WorkHoliday, WorkListItem, WorkMonthView, WorkRangeTask,
  WorkPersonView, WorkPractice, WorkPracticeCard, WorkProceeding, WorkRule, WorkStatus, WorkTaskTemplate, WorkWeekView,
  MemberRef, WorkMember, WorkOrganisation, SubjectCard, WorkParty, PartyList, SubjectList,
} from '../../../../types/work';

export const TODAY = '2027-03-10';

export const status: WorkStatus = {
  register: {
    id: 'reg-0001', name: 'Registro principale', kind: 'main', state: 'active', parentId: null, forkedAt: null, version: 1,
    createdAt: '2027-01-11T09:00:00.000Z', updatedAt: '2027-01-11T09:00:00.000Z',
  },
  branches: [],
  link: { state: 'none' },
  alerts: 2,
  today: TODAY,
};

const stamps = { createdAt: '2027-01-12T09:00:00.000Z', updatedAt: '2027-02-01T09:00:00.000Z', deletedAt: null } as const;

// The firm's members (fictional names). Anna Rossi holds the session's account.
const memberRow = (id: string, name: string, role: WorkMember['role'], position: number, isSelf = false): WorkMember => ({
  id, name, shortName: null, email: null, role, state: 'active', hourlyRateCents: null, title: null, taxCode: null, vatNumber: null, bar: null, address: null, phone: null, pec: null, position, isSelf, groups: [], version: 1, ...stamps,
});
export const memberAnna = memberRow('0b6c4f1e-0000-4000-8000-000000000001', 'Anna Rossi', 'owner', 0, true);
export const memberCarlo = memberRow('0b6c4f1e-0000-4000-8000-000000000002', 'Carlo Neri', 'associate', 1);
export const memberLuca = memberRow('0b6c4f1e-0000-4000-8000-000000000003', 'Luca Bianchi', 'collaborator', 2);
export const members: WorkMember[] = [memberAnna, memberCarlo, memberLuca];
export const refOf = (member: WorkMember): MemberRef => ({ id: member.id, name: member.name, shortName: member.shortName, state: member.state });
export const anna = refOf(memberAnna);
export const carlo = refOf(memberCarlo);
export const luca = refOf(memberLuca);
export const organisation: WorkOrganisation = {
  id: 'org-0001', name: 'Studio Esempio', version: 1, self: memberAnna.id, selfUnclaimed: false,
  taxRegime: 'ordinary', generalExpensesBp: 1500, cpaBp: 400, vatBp: 2200, withholdingBp: 2000, billingMode: 'hourly', timeTracking: true,
};

export const practiceActive: WorkPractice = {
  code: 'P-001', dossierId: 'dos-0001', parties: { client: 'Società Alfa Esempio S.r.l.', counterparty: 'Beta Fittizia S.p.A.' },
  responsible: anna, collaborator: luca, visibility: 'firm', group: null, hourlyRateCents: null, status: 'active', outcome: null, quoteStatus: 'accepted', quoteAmountCents: 450000,
  notes: 'Pratica di esempio.', insolvencyProcedure: false, version: 3, ...stamps,
};
export const practiceClosed: WorkPractice = {
  ...practiceActive, code: 'P-002', dossierId: 'dos-0002', parties: { client: 'Gamma Immaginaria S.r.l.', counterparty: null },
  responsible: carlo, collaborator: null, status: 'closed',
  outcome: 'Transazione.', quoteStatus: 'not_needed', quoteAmountCents: null, notes: null, version: 5,
};
export const practiceList: WorkPractice[] = [practiceActive, practiceClosed];

export const proceedingCivil: WorkProceeding = {
  code: 'P-001-A', practice: 'P-001', type: 'Cognizione ordinaria', rite: 'Ordinario', degree: 'Primo grado',
  subject: 'Contratto di fornitura di esempio.', clientRole: 'Attore', court: 'Tribunale di Esempiopoli', section: 'Sezione II',
  docketNumber: '1234/2027', decisionNumber: null, valueCents: 12000000, valueIndeterminable: false,
  costsAwardedCents: null, costsCollectedCents: null, status: 'open', outcome: null, notes: null, summerSuspension: 'yes',
  version: 2, ...stamps,
};
export const proceedingClosed: WorkProceeding = {
  ...proceedingCivil, code: 'P-002-A', practice: 'P-002', type: 'Decreto ingiuntivo', rite: null, degree: null,
  court: 'Tribunale di Esempiopoli', section: null, docketNumber: '88/2026', decisionNumber: '410/2026',
  valueCents: 3500000, costsAwardedCents: 250000, costsCollectedCents: 100000, status: 'closed', outcome: 'Pagato.', version: 4,
};
export const proceedingList: WorkProceeding[] = [proceedingCivil, proceedingClosed];

const eventBase: WorkEvent = {
  code: 'E-0001', proceeding: 'P-001-A', practice: 'P-001', type: 'hearing', title: 'Prima udienza', date: '2027-03-18',
  time: '09:30', origin: null, rule: null, manualOverride: null, computedDate: null, effectiveDate: '2027-03-18', daysLeft: 8,
  ruleValidated: null, marks: [], mode: 'in_person', peremptory: false, responsible: anna, answeringMember: anna, noticeDays: null, toVerify: false,
  notes: null, status: 'to_do', open: true, alarm: null, openTasks: [], taskWarnings: [], doneDate: null, recheckOn: null,
  hearingOutcome: null, channel: null, receiptsComplete: false, receiptsAnomaly: false, receiptsArchived: false, receiptsArchivedOn: null,
  receivedAtTime: null, expectedAmountCents: null, paidAmountCents: null, version: 1, ...stamps,
};

/** A hearing with a hand-written date, in 8 days. */
export const eventHearing: WorkEvent = eventBase;

/** A deadline whose date a validated rule computed from the hearing above. */
export const eventComputed: WorkEvent = {
  ...eventBase, code: 'E-0002', type: 'deadline', title: 'Memoria ex art. 183, sesto comma, n. 1', date: null, time: null,
  origin: 'E-0001', rule: 'MEM183-1', computedDate: '2027-04-17', effectiveDate: '2027-04-17', daysLeft: 38, ruleValidated: true,
  mode: null, peremptory: true, marks: [],
};

/** A computed deadline whose rule is not validated, moved off a Saturday, with the summer suspension not stated. */
export const eventUnvalidatedRule: WorkEvent = {
  ...eventComputed, code: 'E-0003', title: 'Memoria di replica', rule: 'MEM183-2', computedDate: '2027-04-27', effectiveDate: '2027-04-27',
  daysLeft: 48, ruleValidated: false,
  marks: [
    { code: 'saturday-moved', text: 'La data si è spostata per un sabato: verificare la regola' },
    { code: 'suspension-not-stated', text: 'Il procedimento non dice se vale la sospensione feriale, che qui sposta la data: si mostra quella che scade prima' },
    { code: 'rule-unvalidated', text: 'Regola non validata' },
  ],
};

/** A deadline with a date written by hand over a computed one. */
export const eventOverride: WorkEvent = {
  ...eventComputed, code: 'E-0004', title: 'Deposito della memoria', manualOverride: '2027-04-20', effectiveDate: '2027-04-20', daysLeft: 41,
};

/** A check (monitoraggio) with its recheck date. */
export const eventCheck: WorkEvent = {
  ...eventBase, code: 'E-0005', type: 'check', title: 'Controllo della riserva del giudice', date: '2027-03-12', time: null, effectiveDate: '2027-03-12',
  daysLeft: 2, mode: null, recheckOn: '2027-03-12', responsible: null, answeringMember: anna,
};

/** A deadline overdue: raises the «Scaduto» alarm. */
export const eventOverdue: WorkEvent = {
  ...eventBase, code: 'E-0006', type: 'deadline', title: 'Pagamento del contributo unificato', date: '2027-03-05', time: null, effectiveDate: '2027-03-05',
  daysLeft: -5, mode: null, alarm: { code: 'overdue', text: 'Scaduto', daysPast: 5 }, expectedAmountCents: 31500,
};

/** A hearing in the past with no outcome: «Udienza senza esito». */
export const eventHearingNoOutcome: WorkEvent = {
  ...eventBase, code: 'E-0007', title: 'Udienza di precisazione delle conclusioni', date: '2027-03-03', effectiveDate: '2027-03-03', daysLeft: -7,
  alarm: { code: 'hearing_without_outcome', text: 'Udienza senza esito', daysPast: 7 },
};

/** An event with no date at all: «Senza data». */
export const eventNoDate: WorkEvent = {
  ...eventBase, code: 'E-0008', type: 'deadline', title: 'Termine da fissare', date: null, time: null, effectiveDate: null, daysLeft: null,
  mode: null, alarm: { code: 'no_date', text: 'Senza data' },
};

/** A telematic filing, accepted, with its receipts to archive. */
export const eventFiled: WorkEvent = {
  ...eventBase, code: 'E-0009', type: 'deadline', title: 'Deposito dell’atto di citazione', date: '2027-03-01', time: null, effectiveDate: '2027-03-01',
  daysLeft: -9, mode: null, status: 'filed', open: false, channel: 'telematic', doneDate: '2027-03-01', receiptsComplete: true,
};

/** A hearing held, with its outcome. */
export const eventHeld: WorkEvent = {
  ...eventBase, code: 'E-0010', title: 'Udienza di comparizione', date: '2027-02-10', effectiveDate: '2027-02-10', daysLeft: -28, status: 'held',
  open: false, hearingOutcome: 'Rinvio per la discussione.', doneDate: '2027-02-10',
};

/** A deadline with an open task planned after the date it is now due. */
export const eventWithTasks: WorkEvent = {
  ...eventComputed, code: 'E-0011', title: 'Deposito del documento', openTasks: [
    { id: 'tsk-0001', title: 'Preparare il documento', plannedDate: '2027-04-20', dueDate: '2027-04-17' },
  ],
  taskWarnings: [{ id: 'tsk-0001', title: 'Preparare il documento', plannedDate: '2027-04-20', dueDate: '2027-04-17' }],
};

export const eventList: WorkEvent[] = [eventHearing, eventComputed, eventUnvalidatedRule, eventCheck, eventOverdue, eventNoDate];

export const eventHeldAnswer: EventHeldAnswer = { event: eventHeld, nextHearing: { ...eventHearing, code: 'E-0012', date: '2027-04-08', effectiveDate: '2027-04-08', daysLeft: 29 } };
export const eventPostponeAnswer: EventPostponeAnswer = {
  event: { ...eventHearing, status: 'postponed', open: false, version: 2 },
  nextHearing: { ...eventHearing, code: 'E-0013', date: '2027-04-22', effectiveDate: '2027-04-22', daysLeft: 43 },
  relinked: ['E-0002'], notRelinked: ['E-0003'],
};

export const weekView: WorkWeekView = { today: TODAY, hearingDays: 14, otherDays: 30, events: [eventOverdue, eventCheck, eventHearing, eventComputed] };

const monthDays = Array.from({ length: 42 }, (_, i) => {
  const date = new Date(Date.UTC(2027, 2, 1 + i)).toISOString().slice(0, 10);
  return { date, events: [] as WorkEvent[], tasks: [] as WorkRangeTask[] };
});
for (const event of [eventHearing, eventCheck, eventOverdue, eventHearingNoOutcome]) {
  monthDays.find((day) => day.date === event.effectiveDate)?.events.push(event);
}
export const monthView: WorkMonthView = { today: TODAY, scope: 'firm', first: '2027-03-01', last: '2027-04-11', area: null, days: monthDays };

export const actsView: WorkActsView = { today: TODAY, events: [eventOverdue, eventComputed, eventUnvalidatedRule, eventNoDate] };
export const alarmsView: WorkAlarmsView = { today: TODAY, events: [eventHearingNoOutcome, eventOverdue, eventNoDate] };
export const personView: WorkPersonView = { today: TODAY, member: anna, events: [eventHearing, eventComputed] };
export const areaView: WorkAreaView = { today: TODAY, area: 'judicial', events: [eventHearing, eventComputed, eventOverdue] };

export const diary: WorkDiaryEntry[] = [
  { id: 'dia-0002', practice: 'P-001', date: '2027-03-08', author: anna, authorText: null, text: 'Telefonata con il cliente: conferma la strategia.', kind: 'note', version: 1, createdAt: '2027-03-08T10:00:00.000Z' },
  { id: 'dia-0001', practice: 'P-001', date: '2027-02-10', author: null, authorText: 'Anna Rossi', text: 'Rinvio per la discussione.', kind: 'outcome', version: 1, createdAt: '2027-02-10T12:00:00.000Z' },
];

export const practiceCard: WorkPracticeCard = {
  today: TODAY, practice: practiceActive, proceedings: [proceedingCivil], events: [eventOverdue, eventHearing, eventComputed, eventUnvalidatedRule],
  nextEvent: { code: 'E-0001', title: 'Prima udienza', effectiveDate: '2027-03-18', daysLeft: 8 },
  alarm: { code: 'overdue', text: 'Scaduto', daysPast: 5 },
  diary: diary.map(({ id, date, author, authorText, text, kind }) => ({ id, date, author, authorText, text, kind })),
};

export const ruleValidated: WorkRule = {
  code: 'MEM183-1', description: 'Memoria ex art. 183, sesto comma, n. 1: trenta giorni dall’udienza.', reference: 'Esempio normativo', direction: 'forward', quantity: 30,
  unit: 'days', summerSuspension: true, holidayPolicy: 'extend', saturdayIsHoliday: true, followsPostponement: true, validated: true,
  validatedAt: '2027-02-02T09:00:00.000Z', validatedBy: anna, validatedByText: null, notes: null, origin: 'lexcraft', version: 2, updatedAt: '2027-02-02T09:00:00.000Z', deletedAt: null,
};
export const ruleUnvalidated: WorkRule = {
  ...ruleValidated, code: 'MEM183-2', description: 'Memoria di replica: venti giorni dalla prima memoria.', quantity: 20, validated: false, validatedAt: null,
  validatedBy: null, validatedByText: null, followsPostponement: false, version: 1,
};
export const rules: WorkRule[] = [ruleValidated, ruleUnvalidated];

export const rulePreview: RulePreview = {
  ok: true, day: '2027-04-17', marks: [{ code: 'rule-unvalidated', text: 'Regola non validata' }],
};
export const rulePreviewRefused: RulePreview = { ok: false, refused: 'La data non esiste nel calendario.' };

export const holidays: WorkHoliday[] = [
  { id: 'hol-0001', date: '2027-04-26', label: 'Festa del patrono (esempio)', court: 'Tribunale di Esempiopoli', version: 1 },
  { id: 'hol-0002', date: '2027-08-16', label: 'Chiusura dell’ufficio (esempio)', court: '', version: 2 },
];

const item = (list: WorkListItem['list'], id: string, value: string, position: number, extra: WorkListItem['extra'] = null): WorkListItem => ({ id, list, value, position, extra, version: 1 });
export const lists: Record<WorkListItem['list'], WorkListItem[]> = {
  courts: [item('courts', 'lst-c1', 'Tribunale di Esempiopoli', 0), item('courts', 'lst-c2', 'Corte d’appello di Esempiopoli', 1), item('courts', 'lst-c3', 'Giudice di pace di Esempiopoli', 2)],
  proceeding_types: [
    item('proceeding_types', 'lst-t1', 'Cognizione ordinaria', 0, { area: 'judicial' }),
    item('proceeding_types', 'lst-t2', 'Decreto ingiuntivo', 1, { area: 'judicial' }),
    item('proceeding_types', 'lst-t3', 'Mediazione', 2, { area: 'out_of_court' }),
  ],
  rites: [item('rites', 'lst-r1', 'Ordinario', 0), item('rites', 'lst-r2', 'Semplificato', 1)],
  client_roles: [item('client_roles', 'lst-k1', 'Attore', 0), item('client_roles', 'lst-k2', 'Convenuto', 1)],
  hearing_modes: [item('hearing_modes', 'lst-h1', 'In presenza', 0), item('hearing_modes', 'lst-h2', 'Trattazione scritta', 1)],
};

export const taskProposals: TaskProposalsAnswer = {
  event: 'E-0002', effectiveDate: '2027-04-17',
  proposals: [
    { template: 'tpl-0001', title: 'Preparare la memoria', daysBefore: 7, plannedDate: '2027-04-10', dueDate: '2027-04-17', assignee: anna, subtasks: ['Raccogliere i documenti', 'Rileggere con il cliente'] },
    { template: 'tpl-0002', title: 'Verificare il deposito', daysBefore: 0, plannedDate: '2027-04-17', dueDate: '2027-04-17', assignee: anna, subtasks: [] },
  ],
};
export const taskTemplates: WorkTaskTemplate[] = [
  { id: 'tpl-0001', eventType: 'deadline', ruleCode: null, title: 'Preparare la memoria', daysBefore: 7, subtasks: ['Raccogliere i documenti', 'Rileggere con il cliente'], version: 1 },
  { id: 'tpl-0002', eventType: null, ruleCode: 'MEM183-1', title: 'Verificare il deposito', daysBefore: 0, subtasks: [], version: 1 },
];

const alertBase: WorkAlert = {
  id: 'E-0006.2027-03-05.to_do.overdue', kind: 'overdue', text: 'Scaduto', state: 'to_do', effectiveDate: '2027-03-05', daysLeft: -5,
  event: { code: 'E-0006', title: 'Pagamento del contributo unificato', type: 'deadline', practice: 'P-001', proceeding: 'P-001-A', time: null, peremptory: false, responsible: anna, marks: [] },
  registers: [{ id: 'reg-0001', name: 'Registro principale' }], snoozedUntil: null, shown: true, snooze: { latest: '2027-03-10T22:59:59.999Z' },
};
/** An alert ringing, already shown. */
export const alertRinging: WorkAlert = alertBase;
/** A due alert on a term in notice. */
export const alertDue: WorkAlert = {
  ...alertBase, id: 'E-0001.2027-03-18.to_do.due', kind: 'due', text: 'In scadenza', effectiveDate: '2027-03-18', daysLeft: 8,
  event: { ...alertBase.event, code: 'E-0001', title: 'Prima udienza', type: 'hearing', time: '09:30' },
};
/** A missed alert: raised and never shown. */
export const alertMissed: WorkAlert = {
  ...alertBase, id: 'E-0007.2027-03-03.to_do.hearing_without_outcome', kind: 'hearing_without_outcome', text: 'Udienza senza esito', effectiveDate: '2027-03-03',
  daysLeft: -7, shown: false, event: { ...alertBase.event, code: 'E-0007', title: 'Udienza di precisazione delle conclusioni', type: 'hearing' },
};
/** A snoozed alert. */
export const alertSnoozed: WorkAlert = { ...alertDue, snoozedUntil: '2027-03-10T15:00:00.000Z', snooze: { latest: '2027-03-10T22:59:59.999Z' } };
/** A peremptory term on its last day: it cannot be snoozed. */
export const alertNotSnoozable: WorkAlert = {
  ...alertBase, id: 'E-0002.2027-03-10.to_do.due', kind: 'due', text: 'In scadenza', effectiveDate: '2027-03-10', daysLeft: 0,
  event: { ...alertBase.event, code: 'E-0002', title: 'Memoria ex art. 183, sesto comma, n. 1', peremptory: true }, snooze: { latest: null },
};
export const alerts: WorkAlertsAnswer = { today: TODAY, alerts: [alertRinging, alertMissed, alertDue] };
export const alertsMissed: WorkAlertsAnswer = { today: TODAY, alerts: [alertMissed] };

export const classes: WorkFieldClass[] = [
  { model: 'WorkPractice', field: 'responsibleMemberId', class: 'personal', mirror: 'never' },
  { model: 'WorkPractice', field: 'notes', class: 'pseudonymisable', mirror: 'pseudonymise' },
  { model: 'WorkPractice', field: 'status', class: 'non-personal', mirror: 'yes' },
  { model: 'WorkProceeding', field: 'docketNumber', class: 'personal', mirror: 'never' },
  { model: 'WorkProceeding', field: 'court', class: 'personal', mirror: 'confirm' },
  { model: 'WorkProceeding', field: 'type', class: 'non-personal', mirror: 'yes' },
  { model: 'WorkEvent', field: 'title', class: 'pseudonymisable', mirror: 'pseudonymise' },
  { model: 'WorkEvent', field: 'date', class: 'personal', mirror: 'confirm' },
  { model: 'WorkEvent', field: 'peremptory', class: 'non-personal', mirror: 'yes' },
];

// The address book and the parties (fictional names and codes).
export const subjectCard: SubjectCard = {
  id: '5a1b2c3d-0000-4000-8000-000000000001', kind: 'organisation', name: 'Società Alfa Esempio S.r.l.', aliases: [], taxCode: null,
  vatNumber: '01234567890', address: 'Via di Esempio 1, Esempiopoli', phone: null, email: null, pec: 'alfa@pec.esempio.invalid', notes: null,
  mergedIntoId: null, version: 1, ...stamps, roles: [{ practice: 'P-001', proceeding: null, role: 'client', side: 'ours' }], conflicts: [],
};
export const subjectBeta: SubjectCard = {
  ...subjectCard, id: '5a1b2c3d-0000-4000-8000-000000000002', name: 'Beta Fittizia S.p.A.', vatNumber: null, pec: null, address: null,
  roles: [{ practice: 'P-001', proceeding: null, role: 'counterparty', side: 'theirs' }],
};
export const subjectList: SubjectList = {
  items: [subjectCard, subjectBeta].map(({ id, kind, name, taxCode, roles, version }) => ({ id, kind, name, taxCode, roles, version })),
  nextCursor: null,
};
export const partyClient: WorkParty = {
  id: '6b1c2d3e-0000-4000-8000-000000000001', practice: 'P-001', proceeding: null, subject: { id: subjectCard.id, kind: 'organisation', name: subjectCard.name },
  role: 'client', side: 'ours', label: null, position: 0, version: 1, ...stamps,
};
export const partyCounterparty: WorkParty = {
  ...partyClient, id: '6b1c2d3e-0000-4000-8000-000000000002', subject: { id: subjectBeta.id, kind: 'organisation', name: subjectBeta.name },
  role: 'counterparty', side: 'theirs', position: 1,
};
export const parties: PartyList = { items: [partyClient, partyCounterparty], conflicts: [] };
