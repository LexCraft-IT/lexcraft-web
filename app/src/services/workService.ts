import { apiClient } from './api';
import { taskFromApi } from './taskService';
import type {
  CreateDiaryInput, CreateEventInput, CreateEventTasksInput, CreatePracticeInput, CreateProceedingInput, CreateRuleInput,
  EventDoneInput, EventHeldAnswer, EventHeldInput, EventPaymentInput, EventPostponeAnswer, EventPostponeInput, EventQuery,
  EventRecheckInput, EventTasksAnswer, HolidayInput, ListItemInput, PracticeQuery, ProceedingQuery, RulePreview,
  RulePreviewQuery, RuleValidateAnswer, TaskProposalsAnswer, TaskTemplateInput, UpdateEventInput, UpdatePracticeInput,
  UpdateProceedingInput, UpdateRuleInput, WorkActsView, WorkAlarmsView, WorkAlertsAnswer, WorkArea, WorkAreaView,
  WorkDiaryEntry, WorkEvent, WorkFieldClass, WorkHoliday, WorkListItem, WorkListName, WorkMonthView, WorkPersonView,
  WorkPractice, WorkPracticeCard, WorkProceeding, WorkRegister, WorkRule, WorkStatus, WorkTaskTemplate, WorkTrashed,
  WorkWeekView, WorkOrganisation, WorkMember, MemberInput, WorkGroup, SubjectList, SubjectQuery, SubjectCard, SubjectInput,
  DuplicatePair, MergeResult, PartyList, PartyInput, WorkParty, PartyRole, PartySide, MemberState,
  CollectionInput, CollectionQuery, CompleteImpegnoAnswer, CompleteImpegnoInput, CreateImpegnoInput, EntryInput, EntryQuery,
  FeeDocumentInput, FeeDocumentMissing, FeeDocumentQuery, TrashImpegnoAnswer, UpdateCollectionInput, UpdateEntryInput,
  UpdateFeeDocumentInput, UpdateImpegnoInput, WorkCollection, WorkCollectionsPage, WorkEntriesPage, WorkEntry,
  WorkErrorName, WorkExcelApplyInput, WorkExcelExportAnswer, WorkExcelExportInput, WorkExcelImportAnswer, WorkExcelPreview, WorkExcelStatus, WorkFeeDocumentDetail, WorkFirmExportInput, WorkFirmExportReport, WorkFeeDocumentsPage,
  WorkFees, WorkHours, WorkImpegno, WorkImpegniRange, WorkPracticeAccounts, WorkTaskAssignee, WorkTaskAssignees,
  WorkToBill, WorkUndatedImpegni, WorkScope, WorkBalances, OrganisationAccountsInput,
  CreateQuoteInput, InsolvencyInput, QuoteQuery, UpdateQuoteInput, WorkInsolvency, WorkQuote, WorkQuotesPage,
} from '../types/work';

/**
 * Work in three levels (`/api/work`, the desktop app's local server only: online every path answers 404). The answers
 * are camelCase already, so nothing is mapped but the tasks an event generates (the planner's snake_case). A failure
 * travels as `services/api.ts` shapes it (`{ status, message, data }`, `message` the server's Italian `detail`, which
 * never repeats what was sent), except two cases the screens recognise:
 * - `status()` answers `null` for a 404: Work is absent, which is not an error and never a toast;
 * - a 409 becomes a `WorkConflictError`: `stale` is true for a write that named an old version (`version_conflict`), and
 *   false for a refusal of another kind (a closed event, a snooze past its limit).
 * A title, a name or any field may name a client: nothing here logs one, and a failure is logged by its status only.
 */

/** A 409 of Work: the server's Italian `detail` as `message`. */
export class WorkConflictError extends Error {
  readonly status = 409;
  /** The write read an older version of the row: reload the sheet and try again. */
  readonly stale: boolean;
  /** The core's stable name for the refusal (`entry_billed`, `fee_document_incomplete`…), when it sent one. */
  readonly code: WorkErrorName | null;
  /** On `fee_document_incomplete` (issuing a draft): what keeps it from being issued. Nothing was written. */
  readonly missing: FeeDocumentMissing[];
  constructor(message: string, stale: boolean, code: WorkErrorName | null = null, missing: FeeDocumentMissing[] = []) {
    super(message);
    this.name = 'WorkConflictError';
    this.stale = stale;
    this.code = code;
    this.missing = missing;
  }
}

/** A 409 as `api.ts` rejects it becomes a `WorkConflictError`; any other failure passes as it is. */
export function mapFailure(error: unknown): never {
  const failure = error as { status?: number; message?: unknown; data?: { error?: unknown; missing?: unknown } } | null;
  if (failure?.status === 409) {
    const code = typeof failure.data?.error === 'string' ? (failure.data.error as WorkErrorName) : null;
    const missing = Array.isArray(failure.data?.missing) ? (failure.data.missing as FeeDocumentMissing[]) : [];
    throw new WorkConflictError(typeof failure.message === 'string' ? failure.message : 'La scheda è stata modificata altrove.', code === 'version_conflict', code, missing);
  }
  throw error;
}

async function call<T>(request: Promise<{ data: T }>): Promise<T> {
  try {
    return (await request).data;
  } catch (error) {
    return mapFailure(error);
  }
}

const base = '/work';
const code = (value: string) => encodeURIComponent(value);
/** Query values the server reads as `'true'`/`'false'`; undefined ones are left out by axios. */
const flag = (value: boolean | undefined) => (value === undefined ? undefined : String(value));

export const workService = {
  /** 200: Work is here. 404: it is not (online): `null`. Any other failure is thrown, and the gate stays as it was. */
  async status(): Promise<WorkStatus | null> {
    try {
      return (await apiClient.get<WorkStatus>(`${base}/status`)).data;
    } catch (error) {
      if ((error as { status?: number } | null)?.status === 404) return null;
      throw error;
    }
  },
  async classes(): Promise<WorkFieldClass[]> {
    return (await call(apiClient.get<{ classes: WorkFieldClass[] }>(`${base}/classes`))).classes;
  },
  async registers(): Promise<WorkRegister[]> {
    return (await call(apiClient.get<{ registers: WorkRegister[] }>(`${base}/registers`))).registers;
  },

  // Practices
  async listPractices(query: PracticeQuery = {}): Promise<WorkPractice[]> {
    return (await call(apiClient.get<{ practices: WorkPractice[] }>(`${base}/practices`, { params: { ...query, trashed: flag(query.trashed) } }))).practices;
  },
  createPractice: (input: CreatePracticeInput) => call(apiClient.post<WorkPractice>(`${base}/practices`, input)),
  getPractice: (practice: string) => call(apiClient.get<WorkPractice>(`${base}/practices/${code(practice)}`)),
  updatePractice: (practice: string, input: UpdatePracticeInput) => call(apiClient.patch<WorkPractice>(`${base}/practices/${code(practice)}`, input)),
  trashPractice: (practice: string, version: number) => call(apiClient.delete<WorkTrashed>(`${base}/practices/${code(practice)}`, { params: { version } })),
  restorePractice: (practice: string, version: number) => call(apiClient.post<WorkPractice>(`${base}/practices/${code(practice)}/restore`, { version })),

  // Proceedings
  async listProceedings(query: ProceedingQuery = {}): Promise<WorkProceeding[]> {
    return (await call(apiClient.get<{ proceedings: WorkProceeding[] }>(`${base}/proceedings`, { params: { ...query, trashed: flag(query.trashed) } }))).proceedings;
  },
  createProceeding: (input: CreateProceedingInput) => call(apiClient.post<WorkProceeding>(`${base}/proceedings`, input)),
  getProceeding: (proceeding: string) => call(apiClient.get<WorkProceeding>(`${base}/proceedings/${code(proceeding)}`)),
  updateProceeding: (proceeding: string, input: UpdateProceedingInput) => call(apiClient.patch<WorkProceeding>(`${base}/proceedings/${code(proceeding)}`, input)),
  trashProceeding: (proceeding: string, version: number) => call(apiClient.delete<WorkTrashed>(`${base}/proceedings/${code(proceeding)}`, { params: { version } })),
  restoreProceeding: (proceeding: string, version: number) => call(apiClient.post<WorkProceeding>(`${base}/proceedings/${code(proceeding)}/restore`, { version })),

  // Events and their actions
  async listEvents(query: EventQuery = {}): Promise<WorkEvent[]> {
    return (await call(apiClient.get<{ events: WorkEvent[] }>(`${base}/events`, { params: { ...query, trashed: flag(query.trashed) } }))).events;
  },
  createEvent: (input: CreateEventInput) => call(apiClient.post<WorkEvent>(`${base}/events`, input)),
  getEvent: (event: string) => call(apiClient.get<WorkEvent>(`${base}/events/${code(event)}`)),
  updateEvent: (event: string, input: UpdateEventInput) => call(apiClient.patch<WorkEvent>(`${base}/events/${code(event)}`, input)),
  trashEvent: (event: string, version: number) => call(apiClient.delete<WorkTrashed>(`${base}/events/${code(event)}`, { params: { version } })),
  restoreEvent: (event: string, version: number) => call(apiClient.post<WorkEvent>(`${base}/events/${code(event)}/restore`, { version })),
  markDone: (event: string, input: EventDoneInput) => call(apiClient.post<WorkEvent>(`${base}/events/${code(event)}/done`, input)),
  markHeld: (event: string, input: EventHeldInput) => call(apiClient.post<EventHeldAnswer>(`${base}/events/${code(event)}/held`, input)),
  postponeHearing: (event: string, input: EventPostponeInput) => call(apiClient.post<EventPostponeAnswer>(`${base}/events/${code(event)}/postpone`, input)),
  recheckEvent: (event: string, input: EventRecheckInput) => call(apiClient.post<WorkEvent>(`${base}/events/${code(event)}/recheck`, input)),
  recordPayment: (event: string, input: EventPaymentInput) => call(apiClient.post<WorkEvent>(`${base}/events/${code(event)}/payment`, input)),

  // Tasks generated by events
  taskProposals: (event: string) => call(apiClient.get<TaskProposalsAnswer>(`${base}/events/${code(event)}/task-proposals`)),
  async createEventTasks(event: string, input: CreateEventTasksInput): Promise<EventTasksAnswer> {
    type Wire = Parameters<typeof taskFromApi>[0];
    const data = await call(apiClient.post<{ event: string; tasks: Array<Wire & { work_event: string; subtasks: Wire[] }> }>(`${base}/events/${code(event)}/tasks`, input));
    return { event: data.event, tasks: data.tasks.map((task) => ({ ...taskFromApi(task), workEvent: task.work_event, subtasks: task.subtasks.map(taskFromApi) })) };
  },
  async taskTemplates(): Promise<WorkTaskTemplate[]> {
    return (await call(apiClient.get<{ templates: WorkTaskTemplate[] }>(`${base}/task-templates`))).templates;
  },
  /** Replaces the firm's list: one with an `id` names the version it read, one without is new, one left out goes to the trash. */
  async putTaskTemplates(templates: TaskTemplateInput[]): Promise<WorkTaskTemplate[]> {
    return (await call(apiClient.put<{ templates: WorkTaskTemplate[] }>(`${base}/task-templates`, { templates }))).templates;
  },

  // Alerts: on the server's clock, no request names `now`
  alerts: () => call(apiClient.get<WorkAlertsAnswer>(`${base}/alerts`)),
  missedAlerts: () => call(apiClient.get<WorkAlertsAnswer>(`${base}/alerts/missed`)),
  /** `until`: an instant of the same day, as `2027-03-10T10:00:00+01:00`; the server refuses a later one (409). */
  snoozeAlert: (id: string, until: string) => call(apiClient.post<WorkAlertsAnswer['alerts'][number]>(`${base}/alerts/${code(id)}/snooze`, { until })),
  /** The page showed them: without `ids`, all the missed ones. */
  markMissedSeen: (ids?: string[]) => call(apiClient.post<{ marked: number }>(`${base}/alerts/missed/seen`, ids ? { ids } : {})),

  // Views: `today` is the server's, a request names one only to look at another day
  weekView: (today?: string) => call(apiClient.get<WorkWeekView>(`${base}/views/week`, { params: { today } })),
  monthView: (query: { month?: string; area?: WorkArea; today?: string } = {}) => call(apiClient.get<WorkMonthView>(`${base}/views/month`, { params: query })),
  actsView: (today?: string) => call(apiClient.get<WorkActsView>(`${base}/views/acts`, { params: { today } })),
  alarmsView: (today?: string) => call(apiClient.get<WorkAlarmsView>(`${base}/views/alarms`, { params: { today } })),
  practiceCard: (practice: string, today?: string) => call(apiClient.get<WorkPracticeCard>(`${base}/views/practice/${code(practice)}`, { params: { today } })),
  personView: (memberId: string, today?: string) => call(apiClient.get<WorkPersonView>(`${base}/views/person/${code(memberId)}`, { params: { today } })),
  areaView: (area: WorkArea, today?: string) => call(apiClient.get<WorkAreaView>(`${base}/views/area/${code(area)}`, { params: { today } })),
  /** `from` and `to` are days, at most 62 apart; `scope: 'mine'` is the session's member's own time. */
  hoursView: (query: { from: string; to: string; scope?: WorkScope }) => call(apiClient.get<WorkHours>(`${base}/views/hours`, { params: query })),
  /** One row per practice with something to bill; `member` narrows it to the entries of one member. */
  toBillView: (query: { scope?: WorkScope; member?: string } = {}) => call(apiClient.get<WorkToBill>(`${base}/views/to-bill`, { params: query })),
  /** The totals and the last `months` calendar months (1 to 12, the core's default 4). */
  feesView: (query: { scope?: WorkScope; months?: number } = {}) => call(apiClient.get<WorkFees>(`${base}/views/fees`, { params: query })),
  /** What each recipient was asked and paid (core spec 2026-12-13 §4). */
  balancesView: (query: { scope?: WorkScope } = {}) => call(apiClient.get<WorkBalances>(`${base}/views/balances`, { params: query })),

  // Rules
  async listRules(trashed = false): Promise<WorkRule[]> {
    return (await call(apiClient.get<{ rules: WorkRule[] }>(`${base}/rules`, { params: { trashed: trashed ? 'true' : undefined } }))).rules;
  },
  createRule: (input: CreateRuleInput) => call(apiClient.post<WorkRule>(`${base}/rules`, input)),
  getRule: (rule: string) => call(apiClient.get<WorkRule>(`${base}/rules/${code(rule)}`)),
  updateRule: (rule: string, input: UpdateRuleInput) => call(apiClient.patch<WorkRule>(`${base}/rules/${code(rule)}`, input)),
  trashRule: (rule: string, version: number) => call(apiClient.delete<WorkTrashed>(`${base}/rules/${code(rule)}`, { params: { version } })),
  restoreRule: (rule: string, version: number) => call(apiClient.post<WorkRule>(`${base}/rules/${code(rule)}/restore`, { version })),
  /** Without `validatedByMemberId`, the session's member validates it. */
  validateRule: (rule: string, input: { version: number; validatedByMemberId?: string }) => call(apiClient.post<RuleValidateAnswer>(`${base}/rules/${code(rule)}/validate`, input)),
  previewRule: (rule: string, query: RulePreviewQuery) => call(apiClient.get<RulePreview>(`${base}/rules/${code(rule)}/preview`, { params: { ...query, pec: flag(query.pec) } })),

  // Holidays, lists, diary
  async holidays(): Promise<WorkHoliday[]> {
    return (await call(apiClient.get<{ holidays: WorkHoliday[] }>(`${base}/holidays`))).holidays;
  },
  async putHolidays(items: HolidayInput[]): Promise<WorkHoliday[]> {
    return (await call(apiClient.put<{ holidays: WorkHoliday[] }>(`${base}/holidays`, { items }))).holidays;
  },
  async list(list: WorkListName): Promise<WorkListItem[]> {
    return (await call(apiClient.get<{ items: WorkListItem[] }>(`${base}/lists/${code(list)}`))).items;
  },
  async putList(list: WorkListName, items: ListItemInput[]): Promise<WorkListItem[]> {
    return (await call(apiClient.put<{ items: WorkListItem[] }>(`${base}/lists/${code(list)}`, { items }))).items;
  },
  async diary(practice: string): Promise<WorkDiaryEntry[]> {
    return (await call(apiClient.get<{ entries: WorkDiaryEntry[] }>(`${base}/diary`, { params: { practice } }))).entries;
  },
  createDiaryEntry: (input: CreateDiaryInput) => call(apiClient.post<WorkDiaryEntry>(`${base}/diary`, input)),

  // The firm: organisation, members, groups
  org: () => call(apiClient.get<WorkOrganisation>(`${base}/org`)),
  renameOrg: (name: string, version: number) => call(apiClient.patch<WorkOrganisation>(`${base}/org`, { name, version })),
  /** The firm's accounting (core spec 2026-12-13 §3.1): any of the settings, with the version read. */
  updateOrgAccounts: (input: OrganisationAccountsInput & { version: number }) => call(apiClient.patch<WorkOrganisation>(`${base}/org`, input)),
  async members(state?: MemberState): Promise<WorkMember[]> {
    return (await call(apiClient.get<{ members: WorkMember[] }>(`${base}/members`, { params: { state } }))).members;
  },
  createMember: (input: MemberInput) => call(apiClient.post<WorkMember>(`${base}/members`, input)),
  updateMember: (id: string, input: Partial<MemberInput> & { version: number }) => call(apiClient.patch<WorkMember>(`${base}/members/${code(id)}`, input)),
  trashMember: (id: string, version: number) => call(apiClient.delete<unknown>(`${base}/members/${code(id)}`, { params: { version } })),
  /** «Quale di questi nomi sei tu?»: the member takes the session's account. */
  claimMember: (id: string, version: number) => call(apiClient.post<WorkMember>(`${base}/members/${code(id)}/claim`, { version })),
  async groups(): Promise<WorkGroup[]> {
    return (await call(apiClient.get<{ groups: WorkGroup[] }>(`${base}/groups`))).groups;
  },

  // The address book and the parties
  subjects: (query: SubjectQuery = {}) => call(apiClient.get<SubjectList>(`${base}/subjects`, { params: { ...query, trashed: flag(query.trashed) } })),
  async subjectDuplicates(): Promise<DuplicatePair[]> {
    return (await call(apiClient.get<{ pairs: DuplicatePair[] }>(`${base}/subjects/duplicates`))).pairs;
  },
  subject: (id: string) => call(apiClient.get<SubjectCard>(`${base}/subjects/${code(id)}`)),
  createSubject: (input: SubjectInput) => call(apiClient.post<SubjectCard>(`${base}/subjects`, input)),
  updateSubject: (id: string, input: Partial<SubjectInput> & { version: number }) => call(apiClient.patch<SubjectCard>(`${base}/subjects/${code(id)}`, input)),
  trashSubject: (id: string, version: number) => call(apiClient.delete<unknown>(`${base}/subjects/${code(id)}`, { params: { version } })),
  restoreSubject: (id: string, version: number) => call(apiClient.post<SubjectCard>(`${base}/subjects/${code(id)}/restore`, { version })),
  /** Merges `id` into `into`: `id` goes to the trash, its parties move. */
  mergeSubject: (id: string, input: { into: string; version: number; intoVersion: number }) => call(apiClient.post<MergeResult>(`${base}/subjects/${code(id)}/merge`, input)),
  parties: (practice: string) => call(apiClient.get<PartyList>(`${base}/practices/${code(practice)}/parties`)),
  createParty: (practice: string, input: PartyInput) => call(apiClient.post<WorkParty>(`${base}/practices/${code(practice)}/parties`, input)),
  updateParty: (id: string, input: { role?: PartyRole; side?: PartySide; label?: string | null; proceeding?: string | null; version: number }) =>
    call(apiClient.patch<WorkParty>(`${base}/parties/${code(id)}`, input)),
  trashParty: (id: string, version: number) => call(apiClient.delete<unknown>(`${base}/parties/${code(id)}`, { params: { version } })),
  orderParties: (practice: string, ids: string[]) => call(apiClient.put<PartyList>(`${base}/practices/${code(practice)}/parties/order`, { ids })),

  // Impegni: a task, a hearing, a term or a check, one way in. `task` is the core's snake_case wire task, never mapped here.
  createImpegno: (input: CreateImpegnoInput) => call(apiClient.post<WorkImpegno>(`${base}/impegni`, input)),
  /** The open plain tasks and the events (open or closed) of an interval of at most a year. */
  impegni: (range: { from: string; to: string }) => call(apiClient.get<WorkImpegniRange>(`${base}/impegni`, { params: range })),
  /** Oggi's «Senza data»: the open plain tasks with no date at all. */
  undatedImpegni: () => call(apiClient.get<WorkUndatedImpegni>(`${base}/impegni`, { params: { undated: 'true' } })),
  getImpegno: (taskId: string) => call(apiClient.get<WorkImpegno>(`${base}/impegni/${code(taskId)}`)),
  /** No `version`: the core reads the event's own. A 409 here is a refusal (the event's date, its dossier), never `stale`. */
  updateImpegno: (taskId: string, input: UpdateImpegnoInput) => call(apiClient.patch<WorkImpegno>(`${base}/impegni/${code(taskId)}`, input)),
  completeImpegno: (taskId: string, input: CompleteImpegnoInput = {}) => call(apiClient.post<CompleteImpegnoAnswer>(`${base}/impegni/${code(taskId)}/complete`, input)),
  trashImpegno: (taskId: string) => call(apiClient.delete<TrashImpegnoAnswer>(`${base}/impegni/${code(taskId)}`)),

  // Who a plain task is given to (the planner's tasks; an impegno that is an event names its responsible in the event)
  taskAssignees: (scope: WorkScope = 'firm') => call(apiClient.get<WorkTaskAssignees>(`${base}/tasks/assignees`, { params: { scope } })),
  /** `memberId: null` gives it to nobody. 409 on a task that IS an event. */
  assignTask: (taskId: string, memberId: string | null) => call(apiClient.post<WorkTaskAssignee>(`${base}/tasks/${code(taskId)}/assignee`, { memberId })),

  // Time and expenses: «voci»
  entries: (query: EntryQuery = {}) => call(apiClient.get<WorkEntriesPage>(`${base}/entries`, { params: { ...query, trashed: flag(query.trashed) } })),
  createEntry: (input: EntryInput) => call(apiClient.post<WorkEntry>(`${base}/entries`, input)),
  /** 409 `entry_billed` while the entry is on an issued document. */
  updateEntry: (id: string, input: UpdateEntryInput) => call(apiClient.patch<WorkEntry>(`${base}/entries/${code(id)}`, input)),
  trashEntry: (id: string, version: number) => call(apiClient.delete<WorkEntry>(`${base}/entries/${code(id)}`, { params: { version } })),
  restoreEntry: (id: string, version: number) => call(apiClient.post<WorkEntry>(`${base}/entries/${code(id)}/restore`, { version })),

  // Fee documents: proforma and invoice
  feeDocuments: (query: FeeDocumentQuery = {}) => call(apiClient.get<WorkFeeDocumentsPage>(`${base}/fee-documents`, { params: { ...query, trashed: flag(query.trashed) } })),
  /** 409 `proforma_invoiced` (a second invoice from a proforma) or `fee_document_draft` (from a proforma not issued). */
  createFeeDocument: (input: FeeDocumentInput) => call(apiClient.post<WorkFeeDocumentDetail>(`${base}/fee-documents`, input)),
  feeDocument: (id: string) => call(apiClient.get<WorkFeeDocumentDetail>(`${base}/fee-documents/${code(id)}`)),
  /** 409 `fee_document_issued` on a field an issued document does not take. */
  updateFeeDocument: (id: string, input: UpdateFeeDocumentInput) => call(apiClient.patch<WorkFeeDocumentDetail>(`${base}/fee-documents/${code(id)}`, input)),
  /** «Prendi le voci»: the draft takes every entry of its practice that is to bill. */
  takeEntries: (id: string, version: number) => call(apiClient.post<WorkFeeDocumentDetail>(`${base}/fee-documents/${code(id)}/take`, { version })),
  /** With something missing nothing is written and a `WorkConflictError` (`code: 'fee_document_incomplete'`) says what, in `missing`. */
  /** `totalCents` and `netCents`: the figures the page showed; the core refuses (409 `fee_document_changed`) if they moved. */
  issueFeeDocument: (id: string, input: { version: number; issuedOn: string; totalCents?: number; netCents?: number }) => call(apiClient.post<WorkFeeDocumentDetail>(`${base}/fee-documents/${code(id)}/issue`, input)),
  /** 409 `fee_document_collected` (a collection is on it) or `proforma_invoiced` (an invoice follows it). */
  reopenFeeDocument: (id: string, version: number) => call(apiClient.post<WorkFeeDocumentDetail>(`${base}/fee-documents/${code(id)}/reopen`, { version })),
  trashFeeDocument: (id: string, version: number) => call(apiClient.delete<unknown>(`${base}/fee-documents/${code(id)}`, { params: { version } })),
  restoreFeeDocument: (id: string, version: number) => call(apiClient.post<WorkFeeDocumentDetail>(`${base}/fee-documents/${code(id)}/restore`, { version })),
  /** An issued document stays, with its number, lines and totals, and counts nowhere. 409 as for a reopen, or `fee_document_draft` on a draft. */
  cancelFeeDocument: (id: string, version: number) => call(apiClient.post<WorkFeeDocumentDetail>(`${base}/fee-documents/${code(id)}/cancel`, { version })),

  // Quotes («preventivi»): a document of the accounting beside the fee documents
  quotes: (query: QuoteQuery = {}) => call(apiClient.get<WorkQuotesPage>(`${base}/quotes`, { params: { ...query, trashed: flag(query.trashed) } })),
  createQuote: (input: CreateQuoteInput) => call(apiClient.post<WorkQuote>(`${base}/quotes`, input)),
  updateQuote: (id: string, input: UpdateQuoteInput) => call(apiClient.patch<WorkQuote>(`${base}/quotes/${code(id)}`, input)),
  trashQuote: (id: string, version: number) => call(apiClient.delete<{ version: number }>(`${base}/quotes/${code(id)}`, { params: { version } })),
  restoreQuote: (id: string, version: number) => call(apiClient.post<WorkQuote>(`${base}/quotes/${code(id)}/restore`, { version })),

  // An insolvency proceeding's own data, one per proceeding
  insolvency: async (proceeding: string): Promise<WorkInsolvency | null> => (await call(apiClient.get<{ insolvency: WorkInsolvency | null }>(`${base}/proceedings/${code(proceeding)}/insolvency`))).insolvency,
  /** Writes all four fields: one left out is emptied. `version` 0 when the proceeding has none yet. */
  putInsolvency: (proceeding: string, input: InsolvencyInput) => call(apiClient.put<WorkInsolvency>(`${base}/proceedings/${code(proceeding)}/insolvency`, input)),
  trashInsolvency: (proceeding: string, version: number) => call(apiClient.delete<{ version: number }>(`${base}/proceedings/${code(proceeding)}/insolvency`, { params: { version } })),

  // Collections («incassi») and a practice's accounts
  collections: (query: CollectionQuery = {}) => call(apiClient.get<WorkCollectionsPage>(`${base}/collections`, { params: { ...query, trashed: flag(query.trashed) } })),
  /** On a document (`feeDocumentId`) or, for an advance, on a practice (`practice`): one of the two. 409 `fee_document_draft` on a draft. */
  createCollection: (input: CollectionInput) => call(apiClient.post<WorkCollection>(`${base}/collections`, input)),
  updateCollection: (id: string, input: UpdateCollectionInput) => call(apiClient.patch<WorkCollection>(`${base}/collections/${code(id)}`, input)),
  trashCollection: (id: string, version: number) => call(apiClient.delete<WorkCollection>(`${base}/collections/${code(id)}`, { params: { version } })),
  restoreCollection: (id: string, version: number) => call(apiClient.post<WorkCollection>(`${base}/collections/${code(id)}/restore`, { version })),
  practiceAccounts: (practice: string) => call(apiClient.get<WorkPracticeAccounts>(`${base}/practices/${code(practice)}/accounts`)),

  // Excel. The file is chosen in the system's dialog, never named by the page: the answer waits for the person (the server
  // ends the wait by itself), so these requests have no timeout of their own (the client's 30 s would cut a slow choice).
  excelStatus: () => call(apiClient.get<WorkExcelStatus>(`${base}/excel`)),
  exportExcel: (input: WorkExcelExportInput = {}) => call(apiClient.post<WorkExcelExportAnswer>(`${base}/excel/export`, input, { timeout: 0 })),
  /** Writes nothing. A dialog closed without a choice is a 409 («Importazione annullata.»), as is a file that is refused. */
  previewExcelImport: () => call(apiClient.post<WorkExcelPreview>(`${base}/excel/import/preview`, {}, { timeout: 0 })),
  /**
   * 404: the preview expired or was used; 409: the data changed since. Nothing is written in either case. A firm's workbook
   * takes the choices of its preview (`WorkExcelApplyInput`); a missing or not allowed one is a 409 `excel_choices_missing` /
   * `excel_choices_invalid`, and the preview stays held for the page to ask again. The apply is one transaction over the whole file
   * and can take minutes (the server allows up to ten): no timeout of the client's own, or axios' 30 s would cut it while it writes.
   */
  applyExcelImport: (previewId: string, choices: WorkExcelApplyInput = {}) => call(apiClient.post<WorkExcelImportAnswer>(`${base}/excel/import/${code(previewId)}/apply`, choices, { timeout: 0 })),
  /**
   * The export into the firm's own template: the shell asks for the template (remembered after the first time), then where to save.
   * A closed dialog is a 409 («Esportazione annullata.»), as are a template that is not the firm's (`excel_template`), one that
   * cannot be lengthened (`excel_template_lengthen`) and a target equal to the template (`excel_template_target`).
   */
  exportFirmExcel: (input: WorkFirmExportInput = {}) => call(apiClient.post<WorkFirmExportReport>(`${base}/excel/firm/export`, input, { timeout: 0 })),
};
