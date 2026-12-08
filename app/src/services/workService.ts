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
  constructor(message: string, stale: boolean) {
    super(message);
    this.name = 'WorkConflictError';
    this.stale = stale;
  }
}

/** A 409 as `api.ts` rejects it becomes a `WorkConflictError`; any other failure passes as it is. */
function mapFailure(error: unknown): never {
  const failure = error as { status?: number; message?: unknown; data?: { error?: unknown } } | null;
  if (failure?.status === 409) {
    throw new WorkConflictError(typeof failure.message === 'string' ? failure.message : 'La scheda è stata modificata altrove.', failure.data?.error === 'version_conflict');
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
};
