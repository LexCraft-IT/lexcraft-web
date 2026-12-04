/**
 * Work in three levels (practice → proceeding → event): the shapes `/api/work` answers and takes, as the server's
 * serializers and request schemas write them (`apps/server/src/work/`, lexcraft-core). Field names are the server's own
 * (camelCase on the wire: nothing is mapped). Only the routes of stage 1-2 are here: no Excel link, folder or mirror, and
 * no register merge or archive.
 *
 * Almost every field of a practice, a proceeding or an event may name a client: nothing that reads one of these types
 * may put a value into a toast, a log or an error (`workService.ts` logs a status only).
 */

import type { RecurrenceFrom, RecurrenceRule, Task, TaskInput } from './tasks';

// --- The closed lists the server validates against (`validation.ts`) -----------------------------------------

export type PracticeStatus = 'active' | 'in_decision' | 'waiting' | 'suspended' | 'closed';
export type QuoteStatus = 'to_do' | 'sent' | 'accepted' | 'not_needed';
export type ProceedingStatus = 'open' | 'closed';
export type EventType = 'hearing' | 'deadline' | 'check';
export type EventStatus = 'to_do' | 'draft' | 'done' | 'filed' | 'accepted' | 'held' | 'postponed' | 'not_due';
export type EventMode = 'in_person' | 'written' | 'remote';
export type EventChannel = 'telematic' | 'pec';
export type RuleDirection = 'forward' | 'backward';
export type RuleUnit = 'days' | 'months' | 'years';
export type HolidayPolicy = 'extend' | 'anticipate';
export type WorkListName = 'persons' | 'courts' | 'proceeding_types' | 'rites' | 'client_roles' | 'hearing_modes';
export type WorkArea = 'judicial' | 'out_of_court' | 'enforcement' | 'insolvency';
/** `rule_validation` is written by the server when a rule is validated; the page writes `note` and `outcome`. */
export type DiaryKind = 'note' | 'outcome' | 'rule_validation';
export type AlertKind =
  | 'overdue'
  | 'hearing_without_outcome'
  | 'held_without_outcome'
  | 'receipt_missing'
  | 'no_date'
  | 'due'
  | 'recheck'
  | 'receipt_to_archive';
/** What marks a computed date (`MARK_TEXT`); `rule-unvalidated` is added by the server for a rule not yet validated. */
export type TermMarkCode = 'suspension-not-stated' | 'pec-after-21' | 'saturday-moved' | 'rule-unvalidated';
export type AlarmCode = 'overdue' | 'hearing_without_outcome' | 'held_without_outcome' | 'no_date';

export const WORK_AREAS: readonly WorkArea[] = ['judicial', 'out_of_court', 'enforcement', 'insolvency'];
export const WORK_LISTS: readonly WorkListName[] = ['persons', 'courts', 'proceeding_types', 'rites', 'client_roles', 'hearing_modes'];

// --- Rows ----------------------------------------------------------------------------------------------------

export interface WorkRegister {
  id: string;
  name: string;
  kind: 'main' | 'branch' | 'excel';
  state: string;
  parentId: string | null;
  forkedAt: string | null;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
}

/** `GET /status`: the one read that says Work exists (200) or not (404, the web). */
export interface WorkStatus {
  register: WorkRegister;
  branches: WorkRegister[];
  link: { state: 'none' };
  /** The alerts ringing now: raised and not snoozed. */
  alerts: number;
  /** The server's Rome day. */
  today: string;
}

export interface WorkPractice {
  code: string;
  dossierId: string;
  client: string | null;
  counterparty: string | null;
  counterpartyLawyer: string | null;
  counterpartyLawyerPec: string | null;
  responsible: string | null;
  collaborator: string | null;
  status: PracticeStatus;
  outcome: string | null;
  quoteStatus: QuoteStatus | null;
  quoteAmountCents: number | null;
  notes: string | null;
  insolvencyProcedure: boolean;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  deletedAt: string | null;
}

export interface WorkProceeding {
  code: string;
  /** The practice's code. */
  practice: string;
  type: string | null;
  rite: string | null;
  degree: string | null;
  subject: string | null;
  clientRole: string | null;
  court: string | null;
  section: string | null;
  judge: string | null;
  docketNumber: string | null;
  decisionNumber: string | null;
  valueCents: number | null;
  valueIndeterminable: boolean;
  costsAwardedCents: number | null;
  costsCollectedCents: number | null;
  status: ProceedingStatus;
  outcome: string | null;
  notes: string | null;
  summerSuspension: 'yes' | 'no' | null;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  deletedAt: string | null;
}

export interface WorkMark {
  code: TermMarkCode | string;
  /** The server's Italian words for it. */
  text: string;
}

export interface WorkAlarm {
  code: AlarmCode;
  text: string;
  /** Days past the date, for the two alarms about a past date. */
  daysPast?: number;
}

/** A task an event generated that is still to do (spec §2.8). */
export interface WorkLinkedTask {
  id: string;
  title: string;
  plannedDate: string | null;
  dueDate: string | null;
}

export interface WorkEvent {
  code: string;
  /** The proceeding's code. */
  proceeding: string;
  /** The practice's code. */
  practice: string;
  type: EventType;
  title: string;
  /** The date written by hand; null for a computed event. */
  date: string | null;
  time: string | null;
  /** The event it is computed from. */
  origin: string | null;
  /** The rule that computed it. */
  rule: string | null;
  manualOverride: string | null;
  computedDate: string | null;
  /** The date the event counts on: manual override, else computed, else its own. */
  effectiveDate: string | null;
  daysLeft: number | null;
  /** Null when the event has no rule. */
  ruleValidated: boolean | null;
  marks: WorkMark[];
  mode: EventMode | null;
  peremptory: boolean;
  responsible: string | null;
  noticeDays: number | null;
  toVerify: boolean;
  notes: string | null;
  status: EventStatus;
  open: boolean;
  alarm: WorkAlarm | null;
  openTasks: WorkLinkedTask[];
  /** The task that IS this event (made as an impegno), when it has one: not among `openTasks`, which are the tasks the event generated. */
  impegno?: WorkImpegnoTask | null;
  /** A task planned after the date it is now due. */
  taskWarnings: WorkLinkedTask[];
  doneDate: string | null;
  recheckOn: string | null;
  hearingOutcome: string | null;
  channel: EventChannel | null;
  receiptsComplete: boolean;
  receiptsArchived: boolean;
  receiptsArchivedOn: string | null;
  receivedAtTime: string | null;
  expectedAmountCents: number | null;
  paidAmountCents: number | null;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  deletedAt: string | null;
}

export interface WorkRule {
  code: string;
  description: string;
  reference: string | null;
  direction: RuleDirection;
  quantity: number;
  unit: RuleUnit;
  summerSuspension: boolean;
  holidayPolicy: HolidayPolicy;
  saturdayIsHoliday: boolean;
  followsPostponement: boolean;
  validated: boolean;
  validatedAt: string | null;
  validatedBy: string | null;
  notes: string | null;
  origin: string | null;
  version: number;
  updatedAt: string | null;
  deletedAt: string | null;
}

export interface WorkHoliday {
  id: string;
  date: string;
  label: string;
  /** '' is every court. */
  court: string;
  version: number;
}

export interface WorkListItem {
  id: string;
  list: WorkListName;
  value: string;
  position: number;
  /** A proceeding type's area; nothing else is kept. */
  extra: { area?: WorkArea } | null;
  version: number;
}

export interface WorkDiaryEntry {
  id: string;
  /** The practice's code. */
  practice: string;
  date: string;
  author: string | null;
  text: string;
  kind: DiaryKind;
  version: number;
  createdAt: string | null;
}

/** An entry as the practice card carries it (no code, no version). */
export type WorkCardDiaryEntry = Pick<WorkDiaryEntry, 'id' | 'date' | 'author' | 'text' | 'kind'>;

export interface WorkTaskTemplate {
  id: string;
  eventType: EventType | null;
  ruleCode: string | null;
  title: string;
  daysBefore: number;
  subtasks: string[];
  version: number;
}

export interface WorkTaskProposal {
  /** The template's id: what `createEventTasks` names. */
  template: string;
  title: string;
  daysBefore: number;
  plannedDate: string | null;
  dueDate: string | null;
  assignee: string | null;
  subtasks: string[];
}

/** `GET /classes`: the data class and mirror rule of every classified field (spec §11.1). */
export type WorkDataClass = 'personal' | 'pseudonymisable' | 'non-personal';
export type WorkMirrorRule = 'never' | 'confirm' | 'pseudonymise' | 'yes';
export interface WorkFieldClass {
  model: string;
  field: string;
  class: WorkDataClass | string;
  mirror: WorkMirrorRule | string;
}

// --- Alerts (spec §6) ------------------------------------------------------------------------------------------

export interface WorkAlert {
  /** `E-0001.2027-03-10.to_do.due`: what the page snoozes by. */
  id: string;
  kind: AlertKind;
  text: string;
  state: EventStatus | string;
  effectiveDate: string | null;
  daysLeft: number | null;
  event: {
    code: string;
    title: string;
    type: EventType;
    practice: string;
    proceeding: string;
    time: string | null;
    peremptory: boolean;
    responsible: string | null;
    marks: WorkMark[];
  };
  registers: Array<{ id: string; name: string }>;
  /** Present only while the snooze holds. */
  snoozedUntil: string | null;
  /** Whether the page ever showed it: `false` is a missed one. */
  shown: boolean;
  /** The latest instant it may be snoozed to; null: not at all (a peremptory term on its last day). */
  snooze: { latest: string | null };
}

export interface WorkAlertsAnswer {
  today: string;
  alerts: WorkAlert[];
}

// --- Views -----------------------------------------------------------------------------------------------------

export interface WorkWeekView {
  today: string;
  hearingDays: number;
  otherDays: number;
  events: WorkEvent[];
}

export interface WorkMonthView {
  today: string;
  first: string;
  last: string;
  area: WorkArea | null;
  /** 42 days from `first`, each with its events and the open tasks planned (or due) that day. */
  days: Array<{ date: string; events: WorkEvent[]; tasks: Task[] }>;
}

export interface WorkActsView {
  today: string;
  events: WorkEvent[];
}

export interface WorkAlarmsView {
  today: string;
  events: WorkEvent[];
}

export interface WorkPersonView {
  today: string;
  person: string;
  events: WorkEvent[];
}

export interface WorkAreaView {
  today: string;
  area: WorkArea;
  events: WorkEvent[];
}

export interface WorkPracticeCard {
  today: string;
  practice: WorkPractice;
  proceedings: WorkProceeding[];
  events: WorkEvent[];
  nextEvent: { code: string; title: string; effectiveDate: string | null; daysLeft: number | null } | null;
  alarm: WorkAlarm | null;
  /** The latest twenty. */
  diary: WorkCardDiaryEntry[];
}

// --- Requests --------------------------------------------------------------------------------------------------

export interface PracticeFields {
  client: string | null;
  counterparty: string | null;
  counterpartyLawyer: string | null;
  counterpartyLawyerPec: string | null;
  responsible: string | null;
  collaborator: string | null;
  status: PracticeStatus;
  outcome: string | null;
  quoteStatus: QuoteStatus | null;
  quoteAmountCents: number | null;
  notes: string | null;
  insolvencyProcedure: boolean;
}

/** `dossierId` names a work dossier; `name` creates one: not both. */
export type CreatePracticeInput = Partial<PracticeFields> & { code?: string; dossierId?: string; name?: string };
export type UpdatePracticeInput = Partial<PracticeFields> & { version: number };
export interface PracticeQuery {
  status?: PracticeStatus;
  person?: string;
  area?: WorkArea;
  text?: string;
  trashed?: boolean;
}

export interface ProceedingFields {
  type: string | null;
  rite: string | null;
  degree: string | null;
  subject: string | null;
  clientRole: string | null;
  court: string | null;
  section: string | null;
  judge: string | null;
  docketNumber: string | null;
  decisionNumber: string | null;
  valueCents: number | null;
  valueIndeterminable: boolean;
  costsAwardedCents: number | null;
  costsCollectedCents: number | null;
  status: ProceedingStatus;
  outcome: string | null;
  notes: string | null;
  summerSuspension: 'yes' | 'no' | null;
}
export type CreateProceedingInput = Partial<ProceedingFields> & { practice: string };
export type UpdateProceedingInput = Partial<ProceedingFields> & { version: number };
export interface ProceedingQuery {
  practice?: string;
  area?: WorkArea;
  trashed?: boolean;
}

export interface EventFields {
  title: string;
  type: EventType;
  time: string | null;
  mode: EventMode | null;
  peremptory: boolean;
  responsible: string | null;
  noticeDays: number | null;
  toVerify: boolean;
  notes: string | null;
  channel: EventChannel | null;
  receivedAtTime: string | null;
  expectedAmountCents: number | null;
  paidAmountCents: number | null;
  recheckOn: string | null;
  hearingOutcome: string | null;
  doneDate: string | null;
  receiptsComplete: boolean;
  receiptsArchived: boolean;
  receiptsArchivedOn: string | null;
}

/**
 * A date written by hand (`date`) or computed from another event with a rule (`origin` and `rule`), never both and never
 * neither; a time only with a written date.
 */
export type CreateEventInput = Partial<EventFields> &
  Pick<EventFields, 'title' | 'type'> & {
    proceeding: string;
    status?: 'to_do' | 'draft';
  } & ({ date: string; origin?: undefined; rule?: undefined } | { origin: string; rule: string; date?: undefined });

/** «Held» and «postponed» are set with the actions, not here. */
export type UpdateEventInput = Partial<EventFields> & {
  version: number;
  date?: string | null;
  origin?: string | null;
  rule?: string | null;
  manualOverride?: string | null;
  status?: 'to_do' | 'draft' | 'done' | 'filed' | 'accepted' | 'not_due';
};
export interface EventQuery {
  practice?: string;
  proceeding?: string;
  status?: EventStatus;
  trashed?: boolean;
}

/** A date is required unless the status is `not_due`. */
export interface EventDoneInput {
  version: number;
  status: 'done' | 'filed' | 'accepted' | 'not_due';
  date?: string;
}
/** The outcome is required for a judicial hearing. */
export interface EventHeldInput {
  version: number;
  outcome?: string;
  nextHearing?: { date: string; time?: string; title?: string; mode?: EventMode | null };
}
export interface EventPostponeInput {
  version: number;
  date: string;
  time?: string;
  /** The events computed from this hearing that move to the new one; the server's default is the rules that follow a postponement. */
  follow?: string[];
}
/** A new date to look on, or `close`: one of the two. */
export type EventRecheckInput = { version: number } & ({ recheckOn: string; close?: undefined } | { close: true; recheckOn?: undefined });
export interface EventPaymentInput {
  version: number;
  date: string;
  /** In cents, at least 1. */
  amount: number;
  full: boolean;
}

export interface EventHeldAnswer {
  event: WorkEvent;
  nextHearing: WorkEvent | null;
}
export interface EventPostponeAnswer {
  event: WorkEvent;
  nextHearing: WorkEvent;
  relinked: string[];
  notRelinked: string[];
}

/** What `DELETE` answers: the code and the version it now has. */
export interface WorkTrashed {
  code: string;
  version: number;
}

export interface TaskProposalsAnswer {
  event: string;
  effectiveDate: string | null;
  proposals: WorkTaskProposal[];
}
export interface CreateEventTasksInput {
  proposals: Array<{ template: string; title?: string; plannedDate?: string | null }>;
}

export interface CreateRuleInput {
  code: string;
  description: string;
  reference?: string | null;
  direction: RuleDirection;
  quantity: number;
  unit: RuleUnit;
  summerSuspension: boolean;
  holidayPolicy: HolidayPolicy;
  saturdayIsHoliday: boolean;
  followsPostponement: boolean;
  notes?: string | null;
}
export type UpdateRuleInput = Partial<Omit<CreateRuleInput, 'code'>> & { version: number };
export interface RuleValidateAnswer {
  rule: WorkRule;
  /** How many practices got a diary entry. */
  practices: number;
}
export interface RulePreviewQuery {
  origin: string;
  suspension?: 'yes' | 'no' | 'not_stated';
  court?: string;
  time?: string;
  pec?: boolean;
}
export type RulePreview = { ok: true; day: string; marks: WorkMark[] } | { ok: false; refused: string };

/** A holiday saved before names `id` and `version`; a new one names neither. `court` '' (or left out) is every court. */
export interface HolidayInput {
  id?: string;
  version?: number;
  date: string;
  label: string;
  court?: string;
}
/** A list item saved before names `id` and `version`; what a read answers may be sent back as it is. */
export interface ListItemInput {
  id?: string;
  version?: number;
  list?: string;
  position?: number;
  value: string;
  extra?: { area?: WorkArea };
}
export interface TaskTemplateInput {
  id?: string;
  version?: number;
  /** An event type or a rule: one of the two. */
  eventType?: EventType | null;
  ruleCode?: string | null;
  title: string;
  daysBefore?: number;
  subtasks?: string[];
}

export interface CreateDiaryInput {
  practice: string;
  text: string;
  date?: string;
  author?: string;
  kind?: 'note' | 'outcome';
}

/** What `POST /events/:code/tasks` answers: the tasks made (the planner's, mapped by `taskFromApi`) with their subtasks. */
export interface EventTasksAnswer {
  event: string;
  tasks: Array<Task & { workEvent: string; subtasks: Task[] }>;
}

/** The impegno (docs/superpowers/specs/2026-12-04-agenda-impegni-design.md in lexcraft-core): a task, a hearing, a deadline (a term) or a check, entered one way. */
export type ImpegnoKind = 'task' | EventType;

export type CreateImpegnoInput =
  // A plain task: the fields of `/api/tasks`, through the same door as the rest.
  | ({ kind: 'task'; title: string } & Omit<TaskInput, 'title'>)
  | {
      kind: EventType;
      title: string;
      practice?: string;
      proceeding?: string;
      priority?: Task['priority'];
      labels?: string[];
      description?: string | null;
      /** A name of the firm's list (`persons`). */
      responsible?: string | null;
      /** Only a check repeats: a hearing is the court's, a term runs once (the core refuses them with the reason). */
      recurrence?: RecurrenceRule | null;
      recurrenceFrom?: RecurrenceFrom;
      /** For an event: its date (`date`, `time`) or the rule (`origin`, `rule`), and what the event adds. */
      event?: Omit<CreateEventInput, 'proceeding' | 'title' | 'type'>;
    };

/** What the impegno keeps on its task: the task that IS a hearing, a term or a check, as the event answers it. */
export interface WorkImpegnoTask {
  id: string;
  priority: Task['priority'];
  labels: string[];
  /** Only a check repeats (`Task.recurrence`); null for a hearing and a term. */
  recurrence?: RecurrenceRule | null;
  recurrenceFrom?: RecurrenceFrom;
}

/** What `POST /work/impegni` answers: the task, and for a hearing, a term or a check its event. */
export interface ImpegnoAnswer {
  task: Task;
  event: WorkEvent | null;
}

/** What an impegno's edit may carry (`PATCH /work/impegni/:id`): its task's fields, and the event's with their version. */
export type ImpegnoPatch = TaskInput & { event?: UpdateEventInput };
