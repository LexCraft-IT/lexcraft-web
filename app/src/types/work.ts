/**
 * Work in three levels (practice → proceeding → event): the shapes `/api/work` answers and takes, as the server's
 * serializers and request schemas write them (`apps/server/src/work/`, lexcraft-core). Field names are the server's own
 * (camelCase on the wire: nothing is mapped). Only the routes of stage 1-2 are here: no Excel link, folder or mirror, and
 * no register merge or archive.
 *
 * Almost every field of a practice, a proceeding or an event may name a client: nothing that reads one of these types
 * may put a value into a toast, a log or an error (`workService.ts` logs a status only).
 */

import type { Task } from './tasks';

// --- The closed lists the server validates against (`validation.ts`) -----------------------------------------

export type PracticeStatus = 'active' | 'in_decision' | 'waiting' | 'suspended' | 'closed';
/** A practice's quote status: its latest quote's, or typed when it has none (`not_needed`). */
export type QuoteStatus = 'to_do' | 'sent' | 'accepted' | 'rejected' | 'not_needed';
/** A quote document's own states: a practice's, without «not_needed». */
export type QuoteDocumentStatus = 'to_do' | 'sent' | 'accepted' | 'rejected';
export type ProceedingStatus = 'open' | 'closed';
export type EventType = 'hearing' | 'deadline' | 'check';
export type EventStatus = 'to_do' | 'draft' | 'done' | 'filed' | 'accepted' | 'held' | 'postponed' | 'not_due';
export type EventMode = 'in_person' | 'written' | 'remote';
/** `unep` and `other` have no receipts to follow. */
export type EventChannel = 'telematic' | 'pec' | 'unep' | 'other';
export type RuleDirection = 'forward' | 'backward';
export type RuleUnit = 'days' | 'months' | 'years';
export type HolidayPolicy = 'extend' | 'anticipate';
export type WorkListName = 'courts' | 'proceeding_types' | 'rites' | 'client_roles' | 'hearing_modes';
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
  | 'receipt_to_archive'
  | 'receipt_anomaly';
/** What marks a computed date (`MARK_TEXT`); `rule-unvalidated` is added by the server for a rule not yet validated. */
export type TermMarkCode = 'suspension-not-stated' | 'pec-after-21' | 'saturday-moved' | 'rule-unvalidated';
export type AlarmCode = 'overdue' | 'hearing_without_outcome' | 'held_without_outcome' | 'no_date';

export const WORK_AREAS: readonly WorkArea[] = ['judicial', 'out_of_court', 'enforcement', 'insolvency'];
export const WORK_LISTS: readonly WorkListName[] = ['courts', 'proceeding_types', 'rites', 'client_roles', 'hearing_modes'];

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

// --- The firm's members (core spec 2026-12-03 §3; core `work/contract.ts`) ----------------------------------------

export type MemberRole = 'owner' | 'associate' | 'collaborator' | 'trainee' | 'staff';
export type MemberState = 'active' | 'invited' | 'left';
export type Visibility = 'firm' | 'group' | 'own';
/** «Tutto lo studio / I miei». */
export type WorkScope = 'firm' | 'mine';

/** A member as other rows carry it. */
export interface MemberRef {
  id: string;
  name: string;
  shortName: string | null;
  state: MemberState;
}

/** `GET /org`. `self` is the id of the member that holds the session's account. */
export interface WorkOrganisation {
  id: string;
  name: string;
  /** The firm's accounting (core spec 2026-12-13-work-contabilita-design §2.4, §3.1); percentages in basis points. */
  taxRegime: TaxRegime;
  generalExpensesBp: number;
  cpaBp: number;
  vatBp: number;
  withholdingBp: number;
  billingMode: BillingMode;
  timeTracking: boolean;
  version: number;
  self: string;
  /** The self member was made up by the members step and is still to be claimed. */
  selfUnclaimed: boolean;
}

export interface WorkMember {
  id: string;
  name: string;
  shortName: string | null;
  email: string | null;
  role: MemberRole;
  state: MemberState;
  /** In cents; null: no rate. */
  hourlyRateCents: number | null;
  /** What a lawyer signs with: written before the name («Avv.»), then the card a document's template reads. */
  title: string | null;
  taxCode: string | null;
  vatNumber: string | null;
  bar: string | null;
  address: string | null;
  phone: string | null;
  pec: string | null;
  position: number;
  isSelf: boolean;
  groups: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface MemberInput {
  name: string;
  shortName?: string | null;
  email?: string | null;
  role: MemberRole;
  state?: MemberState;
  hourlyRateCents?: number | null;
  title?: string | null;
  taxCode?: string | null;
  vatNumber?: string | null;
  bar?: string | null;
  address?: string | null;
  phone?: string | null;
  pec?: string | null;
}

export interface WorkGroup {
  id: string;
  name: string;
  members: string[];
  version: number;
}

/** A member's name as a list shows it: the short name when there is one. */
export const memberName = (member: Pick<MemberRef, 'name' | 'shortName'> | null | undefined): string | null =>
  member ? member.shortName?.trim() || member.name : null;

// --- The address book and the parties (core spec 2026-12-03 §2) -------------------------------------------------
// Every field of a subject is personal: nothing that reads one may put it into a toast, a log or an error.

export type SubjectKind = 'person' | 'organisation';
export type PartyRole = 'client' | 'counterparty' | 'counterparty_lawyer' | 'co_counsel' | 'domiciliary' | 'judge' | 'expert' | 'third_party' | 'trustee' | 'other';
export type PartySide = 'ours' | 'theirs' | 'neutral';

export interface WorkSubject {
  id: string;
  kind: SubjectKind;
  name: string;
  /** The names of the subjects merged into this one. */
  aliases: string[];
  taxCode: string | null;
  vatNumber: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  pec: string | null;
  notes: string | null;
  mergedIntoId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

/** A subject's place in a practice: the codes, never the names. */
export interface SubjectRole {
  practice: string;
  proceeding: string | null;
  role: PartyRole;
  side: PartySide;
}

export interface SubjectRow {
  id: string;
  kind: SubjectKind;
  name: string;
  taxCode: string | null;
  roles: SubjectRole[];
  version: number;
}
export interface SubjectList {
  items: SubjectRow[];
  nextCursor: string | null;
}
export interface SubjectQuery {
  q?: string;
  kind?: SubjectKind;
  role?: PartyRole;
  practice?: string;
  cursor?: string;
  trashed?: boolean;
}

/** «Da controllare, compare anche dall'altra parte»: a warning, never a refusal. */
export interface PartyConflict {
  /** Who stands in `practice`: two parties of one role are told apart by it. */
  subjectId: string;
  practice: string;
  role: PartyRole;
  side: PartySide;
  against: { practice: string; role: PartyRole; side: PartySide };
  by: 'same_subject' | 'same_tax_code';
}

export interface SubjectCard extends WorkSubject {
  roles: SubjectRole[];
  conflicts: PartyConflict[];
}

export interface SubjectInput {
  kind: SubjectKind;
  name: string;
  taxCode?: string | null;
  vatNumber?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  pec?: string | null;
  notes?: string | null;
}

export interface DuplicatePair {
  a: SubjectRow;
  b: SubjectRow;
  by: 'same_name' | 'same_tax_code';
}
export interface MergeResult {
  into: WorkSubject;
  movedParties: number;
  trashedParties: number;
  leftAside: Partial<SubjectInput>;
}

export interface WorkParty {
  id: string;
  practice: string;
  /** Null: of the whole practice. */
  proceeding: string | null;
  subject: { id: string; kind: SubjectKind; name: string };
  role: PartyRole;
  side: PartySide;
  label: string | null;
  position: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}
export interface PartyList {
  items: WorkParty[];
  conflicts: PartyConflict[];
}
export interface PartyInput {
  subjectId: string;
  proceeding?: string | null;
  role: PartyRole;
  /** The role's default when absent. */
  side?: PartySide;
  label?: string | null;
}

export interface WorkPractice {
  code: string;
  dossierId: string;
  responsible: MemberRef | null;
  collaborator: MemberRef | null;
  /** Stored and served, not enforced. */
  visibility: Visibility;
  group: { id: string; name: string } | null;
  /** The names of the first client and the first counterparty among its parties, for the lists. */
  parties: { client: string | null; counterparty: string | null };
  /** What was agreed for this matter, an hour, in cents. */
  hourlyRateCents?: number | null;
  /** How it is billed; null: as the firm bills. */
  billingMode?: BillingMode | null;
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
  /** Its own responsible. */
  responsible: MemberRef | null;
  /** Its own responsible, or else the practice's: who answers for it. */
  answeringMember?: MemberRef | null;
  noticeDays: number | null;
  toVerify: boolean;
  notes: string | null;
  status: EventStatus;
  open: boolean;
  alarm: WorkAlarm | null;
  openTasks: WorkLinkedTask[];
  /** The task that IS this event (the impegno's): its id, to keep it off the task lists. */
  impegno?: { id: string; priority: number; labels: string[]; recurrence: string | null; recurrenceFrom: string } | null;
  /** A task planned after the date it is now due. */
  taskWarnings: WorkLinkedTask[];
  doneDate: string | null;
  recheckOn: string | null;
  hearingOutcome: string | null;
  channel: EventChannel | null;
  receiptsComplete: boolean;
  receiptsAnomaly: boolean;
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
  validatedBy: MemberRef | null;
  /** The catalogue's own mark, which is not a member. */
  validatedByText?: string | null;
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
  /** A member, for what the app writes. */
  author: MemberRef | null;
  /** A written name, from the workbook or an import. */
  authorText?: string | null;
  text: string;
  kind: DiaryKind;
  version: number;
  createdAt: string | null;
}

/** An entry as the practice card carries it (no code, no version). */
export type WorkCardDiaryEntry = Pick<WorkDiaryEntry, 'id' | 'date' | 'author' | 'authorText' | 'text' | 'kind'>;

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
  assignee: MemberRef | null;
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
    responsible: MemberRef | null;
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
  scope: WorkScope;
  first: string;
  last: string;
  area: WorkArea | null;
  /**
   * 42 days from `first`, each with its events and, since the core's agenda spec, the open plain tasks of the day (planned
   * there, else due there; none when an area is asked, a task has none). The tasks are the snake_case wire tasks.
   */
  days: Array<{ date: string; events: WorkEvent[]; tasks: WorkRangeTask[] }>;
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
  member: MemberRef;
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
  responsibleMemberId: string | null;
  collaboratorMemberId: string | null;
  visibility: Visibility;
  groupId: string | null;
  hourlyRateCents: number | null;
  billingMode: BillingMode | null;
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
  member?: string;
  scope?: WorkScope;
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
  responsibleMemberId: string | null;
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
  receiptsAnomaly: boolean;
  receiptsArchived: boolean;
  receiptsArchivedOn: string | null;
}

/**
 * A date written by hand (`date`) or computed from another event with a rule (`origin` and `rule`), never both; with neither
 * the event has no date at all («Senza data», T199: the firm's register has them, and the app raises an alert until it is
 * dated). A time only with a written date.
 */
export type CreateEventInput = Partial<EventFields> &
  Pick<EventFields, 'title' | 'type'> & {
    proceeding: string;
    status?: 'to_do' | 'draft';
  } & ({ date: string; origin?: undefined; rule?: undefined } | { origin: string; rule: string; date?: undefined } | { date?: undefined; origin?: undefined; rule?: undefined; time?: null });

/**
 * «Held» and «postponed» are set with the actions, not here. `date: null` takes the day away (the event is then «Senza data»,
 * and has no time: it goes with it, `time: null`); a day written on an undated event dates it.
 */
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
  /** The session's member when absent. */
  authorMemberId?: string;
  kind?: 'note' | 'outcome';
}

/** What `POST /events/:code/tasks` answers: the tasks made (the planner's, mapped by `taskFromApi`) with their subtasks. */
export interface EventTasksAnswer {
  event: string;
  tasks: Array<Task & { workEvent: string; subtasks: Task[] }>;
}

// --- Impegni (core spec 2026-12-04, `work/service/impegni.ts`) ------------------------------------------------------

/**
 * A task as the core's `serializeTask` writes it, **snake_case**, unlike the rest of Work's contract (camelCase):
 * `GET /impegni`, `POST /impegni` and the answers that carry a task keep this shape, and no conversion is made here.
 * `taskFromApi` (`services/taskService.ts`) is the planner's own mapping, for whoever wants a `Task`. The two last
 * fields exist only on the local server, which is the only one that answers `/work`.
 */
export interface WorkTaskWire {
  id: string;
  title: string;
  description: string | null;
  priority: number;
  labels: string[];
  position: number;
  parent_id: string | null;
  dossier_id: string | null;
  dossier_item_id: string | null;
  planned_date: string | null;
  planned_time: string | null;
  due_date: string | null;
  due_time: string | null;
  recurrence: string | null;
  recurrence_from: string;
  origin: string;
  completed_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  /** The event the task is linked to (the one it IS, or the one that generated it). */
  work_event_id: string | null;
  /** True for the task that IS a hearing, a term or a check. */
  is_event_task: boolean;
}

/** An impegno as every route answers it. `responsible` is a member: for an event the event's, for a plain task its assignee. */
export interface WorkImpegno {
  task: WorkTaskWire;
  /** The hearing, term or check the task IS; null for a plain task. */
  event: WorkEvent | null;
  responsible: MemberRef | null;
}

export type ImpegnoKind = 'task' | 'hearing' | 'deadline' | 'check';
export type ImpegnoEventKind = Exclude<ImpegnoKind, 'task'>;

/** What a plain task writes, `POST /api/tasks`' own fields (camelCase on the way in, snake_case on the way out). */
export interface ImpegnoTaskFields {
  description?: string | null;
  priority?: 1 | 2 | 3 | 4;
  labels?: string[];
  dossierId?: string | null;
  dossierItemId?: string | null;
  parentId?: string | null;
  plannedDate?: string | null;
  plannedTime?: string | null;
  dueDate?: string | null;
  dueTime?: string | null;
  recurrence?: string | null;
  recurrenceFrom?: 'pianificata' | 'completamento';
  origin?: 'lavoro' | 'studio' | 'forum';
}

/**
 * `POST /impegni`. A plain task (`kind: 'task'`) or a hearing, term or check, which names its proceeding (or a practice
 * that has only one) and what the event adds in `event` (`createEventSchema`'s fields: `date`, `time`, `origin`, `rule`,
 * `mode`, `peremptory`, `noticeDays`…, never `proceeding`, `title` or `type`). Who answers for it is
 * `responsibleMemberId`, a member's id or null; no name is written. Only a check repeats (400 on a hearing or a term).
 */
export type CreateImpegnoInput =
  | ({ kind: 'task'; title: string; responsibleMemberId?: string | null } & ImpegnoTaskFields)
  | {
      kind: ImpegnoEventKind;
      title: string;
      practice?: string;
      proceeding?: string;
      event?: Partial<EventFields> & Record<string, unknown>;
      description?: string | null;
      priority?: 1 | 2 | 3 | 4;
      labels?: string[];
      responsibleMemberId?: string | null;
      recurrence?: string | null;
      recurrenceFrom?: 'pianificata' | 'completamento';
    };

/**
 * `PATCH /impegni/:taskId`: **no `version`** (the event's own `version` is read by the core). On a hearing, a term or a
 * check the dates of the task are the event's: sending `plannedDate`, `plannedTime`, `dueDate` or `dueTime` is a 409, and
 * so is a dossier change; the date moves through `event`. On a plain task `event` is a 400.
 */
export interface UpdateImpegnoInput extends ImpegnoTaskFields {
  title?: string;
  responsibleMemberId?: string | null;
  event?: Partial<EventFields> & Record<string, unknown>;
}

/** `POST /impegni/:taskId/complete`, the body optional: the day ticked of a repeating task, `forever`, or an event's outcome. */
export interface CompleteImpegnoInput {
  plannedDate?: string | null;
  forever?: boolean;
  event?: Record<string, unknown>;
}

/**
 * What completing answers. An event impegno: `{ task, event, responsible }` with `event` as the outcome left it. A plain
 * task: the planner's own answer (`recurred`: a repeating task moves its planned date instead of closing) beside
 * `event: null` and `responsible`.
 */
export interface CompleteImpegnoAnswer {
  task: WorkTaskWire;
  event: WorkEvent | null;
  responsible: MemberRef | null;
  recurred?: { previousPlannedDate: string; plannedDate: string } | null;
}

/** `DELETE /impegni/:taskId`: an event impegno goes to the trash with its event (`event` is its code); a plain task alone. */
export interface TrashImpegnoAnswer {
  id: string;
  deletedAt: string;
  event: string | null;
}

/** A plain task of an interval: the wire task with its day (planned, else due), its practice's code and its assignee. */
export interface WorkRangeTask extends WorkTaskWire {
  day: string | null;
  practice: string | null;
  responsible: MemberRef | null;
}

/** `GET /impegni?from=&to=` (an interval of at most a year): the open plain tasks and the events (open or closed) in it. */
export interface WorkImpegniRange {
  from: string;
  to: string;
  tasks: WorkRangeTask[];
  events: WorkEvent[];
}

/** `GET /impegni?undated=true`: Oggi's «Senza data», the open plain tasks with no date at all. */
export interface WorkUndatedImpegni {
  tasks: Array<WorkTaskWire & { responsible: MemberRef | null }>;
}

/** `GET /tasks/assignees?scope=`: whose the planner's tasks are. */
export interface WorkTaskAssignees {
  scope: WorkScope;
  assignees: Array<{ task: string; assignee: MemberRef }>;
}

/** `POST /tasks/:taskId/assignee`; 409 on a task that IS an event (its responsible is the event's). */
export interface WorkTaskAssignee {
  task: string;
  assignee: MemberRef | null;
  assigneeUserId: string | null;
}

// --- Time, expenses and fee documents (core spec 2026-12-07) --------------------------------------------------------
// Every amount is whole cents, every duration whole minutes, every day `YYYY-MM-DD`.

/** `fee`: a fixed amount for an act, a phase or the practice (core spec 2026-12-13 §2.1). */
export type EntryKind = 'time' | 'expense' | 'fee';
/** An expense advanced in the client's name (art. 15 d.P.R. 633/1972), or taxable. */
export type ExpenseKind = 'exempt' | 'taxable';
export type BillingMode = 'hourly' | 'flat' | 'per_act';
export type TaxRegime = 'ordinary' | 'flat_rate';
export type EntryBilling = 'not_billable' | 'to_bill' | 'drafted' | 'billed';
export type FeeDocumentKind = 'proforma' | 'invoice';
/** Read, never stored: where a document stands from what was collected. */
export type FeeDocumentState = 'draft' | 'issued' | 'part_collected' | 'collected' | 'invoiced' | 'cancelled';
export type FeeDocumentMissing = 'recipient' | 'reason' | 'amount' | 'invoiceNumber';

/** A practice, a proceeding or an event, as a row names it: the code, never a name. */
export interface CodeRef {
  code: string;
}

/** A fee document, as a row names it. */
export interface FeeDocumentRef {
  id: string;
  number: string;
  kind: FeeDocumentKind;
  state: FeeDocumentState;
}

/** A piece of work or a cost on a practice: «voce». */
export interface WorkEntry {
  id: string;
  version: number;
  kind: EntryKind;
  /** An expense's; null on time and fees. */
  expenseKind: ExpenseKind | null;
  practice: CodeRef;
  proceeding: CodeRef | null;
  event: CodeRef | null;
  date: string;
  /** Time only. */
  minutes: number | null;
  /** Expense only. */
  amountCents: number | null;
  /** Time only: its own rate; null when it follows its practice's or its member's. */
  rateCents: number | null;
  /** Time only: the rate the value was computed with; null when there is none. */
  appliedRateCents: number | null;
  /** Time by its applied rate, an expense by its amount; null for time with no rate. */
  valueCents: number | null;
  member: MemberRef | null;
  description: string;
  billable: boolean;
  billing: EntryBilling;
  feeDocument: FeeDocumentRef | null;
  createdAt: string;
  updatedAt: string;
}

/** `POST /entries`; `PATCH /entries/:id` takes any of these but `kind` and `practice`, with the `version` read. */
export interface EntryInput {
  kind: EntryKind;
  practice: string;
  proceeding?: string | null;
  event?: string | null;
  date: string;
  /** 1 to 1440. */
  minutes?: number;
  amountCents?: number;
  rateCents?: number | null;
  /** An expense's only; omitted on creation: `exempt`. */
  expenseKind?: ExpenseKind;
  /** Omitted on creation: the session's member. */
  memberId?: string | null;
  description: string;
  billable?: boolean;
}
export type UpdateEntryInput = Partial<Omit<EntryInput, 'kind' | 'practice'>> & { version: number };

export interface EntryQuery {
  practice?: string;
  member?: string;
  kind?: EntryKind;
  billing?: EntryBilling;
  from?: string;
  to?: string;
  scope?: WorkScope;
  /** The last row's id of the page before. */
  cursor?: string;
  trashed?: boolean;
}

/** `GET /entries`: 100 a page, the newest day first. */
export interface WorkEntriesPage {
  entries: WorkEntry[];
  nextCursor: string | null;
}

/** A subject of the address book, as a document names its recipient. */
export interface SubjectRef {
  id: string;
  name: string;
}

/** A request for money: a proforma or an invoice, with one amount. */
export interface WorkFeeDocument {
  id: string;
  version: number;
  kind: FeeDocumentKind;
  /** `cancelled`: «Annullata», kept with its lines and totals, counted nowhere. */
  status: 'draft' | 'issued' | 'cancelled';
  state: FeeDocumentState;
  /** The firm's label (the practice's code and a counter): not a fiscal number. */
  number: string;
  practice: CodeRef;
  /** The proceeding it is for, the day it is due by («Entro il») and the member who follows it: each may change after the issue. */
  proceeding: CodeRef | null;
  dueOn: string | null;
  responsible: MemberRef | null;
  /** On an invoice: the proforma it follows. */
  proforma: FeeDocumentRef | null;
  /** On a proforma: the live invoice that follows it, a draft included. */
  invoice: FeeDocumentRef | null;
  /** Typed by the lawyer, as his invoicing program gave it. */
  invoiceNumber: string | null;
  invoicedOn: string | null;
  recipient: SubjectRef | null;
  reason: string | null;
  /** The fee: the lawyer's own amount, or the value of its time and fixed fees. Its expenses are lines of their own. */
  amountCents: number;
  /** True when the lawyer wrote the amount; false when it follows the entries. Always true once issued. */
  amountSet: boolean;
  entriesCents: number;
  /** The regime its lines follow; null on a document issued before the lines. */
  regime: TaxRegime | null;
  /** The percentages its lines follow (basis points): its own, or the firm's. */
  rates: DocumentRates;
  /** Its own percentages; null where it follows the firm. */
  ownRates: { generalExpensesBp: number | null; cpaBp: number | null; vatBp: number | null; withholdingBp: number | null };
  /** The client withholds: chosen on each document. */
  withholding: boolean;
  /** The stamp duty is charged when due. */
  stamp: boolean;
  lines: DocumentLines;
  totalCents: number;
  /** What the client pays: the total less the withholding. */
  netCents: number;
  advance: boolean;
  /** An advance's: how much of its fee was deducted, and what is left. */
  advanceSettledCents: number;
  advanceLeftCents: number;
  /** What it deducts, advance by advance. */
  deductions: Array<{ advance: FeeDocumentRef; cents: number }>;
  entriesMinutes: number;
  entriesCount: number;
  issuedOn: string | null;
  collectedCents: number;
  collectedOn: string | null;
  outstandingCents: number;
  /** What keeps a draft from being issued; empty once issued. */
  missing: FeeDocumentMissing[];
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `GET /fee-documents/:id`, and what every write of a document answers. */
export interface WorkFeeDocumentDetail extends WorkFeeDocument {
  entries: WorkEntry[];
  collections: WorkCollection[];
}

/**
 * `POST /fee-documents`: `practice` and `kind` are required; `proformaId` (an invoice's, the issued proforma it follows)
 * and `take` (true: every entry of the practice that is to bill) are on creation only, and never with `entryIds`.
 * `PATCH` takes the rest and the `version` read.
 */
export interface FeeDocumentInput {
  practice: string;
  kind: FeeDocumentKind;
  proformaId?: string;
  take?: boolean;
  entryIds?: string[];
  recipientSubjectId?: string | null;
  reason?: string | null;
  /** Null gives the amount back to the entries, a draft's only. */
  amountCents?: number | null;
  invoiceNumber?: string | null;
  invoicedOn?: string | null;
  notes?: string | null;
  /** A proceeding code of the practice, or null: writable after the issue too, as `dueOn` and `responsibleMemberId`. */
  proceeding?: string | null;
  dueOn?: string | null;
  responsibleMemberId?: string | null;
  withholding?: boolean;
  stamp?: boolean;
  generalExpensesBp?: number | null;
  cpaBp?: number | null;
  vatBp?: number | null;
  withholdingBp?: number | null;
  /** On creation only: an advance's document. */
  advance?: boolean;
  /** On creation only, an advance's: what the client pays. */
  advanceNetCents?: number;
}

/** The percentages a document's lines follow, in basis points. */
export interface DocumentRates {
  generalExpensesBp: number;
  cpaBp: number;
  vatBp: number;
  withholdingBp: number;
}

/** A document's lines (core spec 2026-12-13 §3.3), whole cents. */
export interface DocumentLines {
  grossFeeCents: number;
  advancesCents: number;
  feeCents: number;
  generalExpensesCents: number;
  taxableExpensesCents: number;
  cpaCents: number;
  vatBaseCents: number;
  vatCents: number;
  exemptExpensesCents: number;
  stampCents: number;
  totalCents: number;
  withholdingCents: number;
  netCents: number;
}

/** `PATCH /org`: the firm's accounting settings. */
export type OrganisationAccountsInput = Partial<Pick<WorkOrganisation, 'taxRegime' | 'generalExpensesBp' | 'cpaBp' | 'vatBp' | 'withholdingBp' | 'billingMode' | 'timeTracking'>>;

/** `GET /views/balances`: each recipient's net, collections and balance; the advances not yet billed. */
export interface WorkBalances {
  rows: Array<{ subject: SubjectRef; practices: CodeRef[]; netCents: number; collectedCents: number; balanceCents: number }>;
  unbilledAdvancesCents: number;
}
export type UpdateFeeDocumentInput = Partial<Omit<FeeDocumentInput, 'practice' | 'kind' | 'proformaId' | 'take' | 'advance' | 'advanceNetCents'>> & { version: number };

export interface FeeDocumentQuery {
  practice?: string;
  kind?: FeeDocumentKind;
  state?: FeeDocumentState;
  scope?: WorkScope;
  cursor?: string;
  trashed?: boolean;
}

/** `GET /fee-documents`: 50 a page, the drafts first, then the newest. */
export interface WorkFeeDocumentsPage {
  documents: WorkFeeDocument[];
  nextCursor: string | null;
}

/** A quote («Preventivo»): a document of the accounting beside the fee documents; its practice follows its latest one. */
export interface WorkQuote {
  id: string;
  version: number;
  /** The firm's code, `PP-001`. */
  number: string;
  practice: CodeRef;
  proceeding: CodeRef | null;
  date: string | null;
  description: string | null;
  amountCents: number | null;
  status: QuoteDocumentStatus;
  dueOn: string | null;
  responsible: MemberRef | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `GET /quotes`: by number. */
export interface WorkQuotesPage {
  quotes: WorkQuote[];
}

export interface QuoteQuery {
  practice?: string;
  trashed?: boolean;
}

/** `POST /quotes`: only `practice` is required. */
export interface QuoteFields {
  proceeding: string | null;
  date: string | null;
  description: string | null;
  amountCents: number | null;
  status: QuoteDocumentStatus;
  dueOn: string | null;
  responsibleMemberId: string | null;
  notes: string | null;
}
export type CreateQuoteInput = Partial<QuoteFields> & { practice: string };
export type UpdateQuoteInput = Partial<QuoteFields> & { version: number };

/** The claim's state in an insolvency proceeding («Stato della domanda»). */
export type ClaimStatus = 'to_file' | 'filed' | 'late_to_file' | 'late_filed' | 'admitted' | 'partly_admitted' | 'excluded' | 'closed';

/** An insolvency proceeding's own data: the debtor and the curator are parties, the credit is the value, the dates are events. */
export interface WorkInsolvency {
  proceeding: CodeRef;
  version: number;
  procedureType: string | null;
  rank: string | null;
  claimStatus: ClaimStatus | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `PUT` writes all four fields (one left out is emptied); `version` is the row's, 0 when the proceeding has none. */
export interface InsolvencyInput {
  version: number;
  procedureType: string | null;
  rank: string | null;
  claimStatus: ClaimStatus | null;
  notes: string | null;
}

/** Money that came in: on a document, or an advance on the practice. */
export interface WorkCollection {
  id: string;
  version: number;
  practice: CodeRef;
  feeDocument: FeeDocumentRef | null;
  date: string;
  amountCents: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

/** `POST /collections`: a document's id, or for an advance a practice's code; one of the two. */
export interface CollectionInput {
  feeDocumentId?: string | null;
  practice?: string;
  date: string;
  /** More than zero. */
  amountCents: number;
  note?: string | null;
}
export type UpdateCollectionInput = Partial<Omit<CollectionInput, 'practice'>> & { version: number };

export interface CollectionQuery {
  practice?: string;
  from?: string;
  to?: string;
  scope?: WorkScope;
  cursor?: string;
  trashed?: boolean;
}

/** `GET /collections`: 100 a page, the newest day first; `totalCents` is the sum of everything the filter finds. */
export interface WorkCollectionsPage {
  collections: WorkCollection[];
  totalCents: number;
  nextCursor: string | null;
}

/** The totals of one practice, or of all the practices of a scope. A proforma and its invoice count once. */
export interface WorkAccounts {
  minutes: number;
  /** What the billable work is worth: time and fixed fees. */
  timeCents: number;
  /** Of `timeCents`, the fixed fees. */
  feesCents: number;
  expensesCents: number;
  toBillMinutes: number;
  toBillCents: number;
  /** Of `toBillMinutes`, the ones with no rate that applies: worth nothing yet. */
  unratedMinutes: number;
  issuedCents: number;
  collectedCents: number;
  outstandingCents: number;
}

/** `GET /practices/:code/accounts`. */
export interface WorkPracticeAccounts {
  practice: CodeRef;
  accounts: WorkAccounts;
  quote: { status: string | null; amountCents: number | null };
  /** The practice's own hourly rate; null when it has none. */
  rateCents: number | null;
  /** The hourly rate of the practice's responsible, which applies to his time when the practice has none. */
  responsibleRateCents: number | null;
  /** The drafts that take entries («Prepara il proforma»): with one, the page adds to it. */
  drafts: FeeDocumentRef[];
}

/** `GET /views/to-bill`: one row per practice with something to bill. */
export interface WorkToBill {
  practices: Array<{
    practice: CodeRef;
    minutes: number;
    timeCents: number;
    expensesCents: number;
    totalCents: number;
    unratedMinutes: number;
    /** Who the entries to bill are of: who worked, and who paid an expense. */
    members: MemberRef[];
    drafts: FeeDocumentRef[];
  }>;
  totalCents: number;
}

/** `GET /views/fees`: the totals and, by calendar month (`YYYY-MM`, the current one last), what was issued and collected. */
export interface WorkFees {
  accounts: WorkAccounts;
  months: Array<{ month: string; issuedCents: number; collectedCents: number }>;
}

/** `GET /views/hours`: one row per day of the range (at most 62 days), the empty days included. */
export interface WorkHours {
  from: string;
  to: string;
  days: Array<{ date: string; minutes: number }>;
  totalMinutes: number;
}

// --- Excel (core spec 2026-12-03 §5.8, §5.10) -------------------------------------------------------------------------

/** `GET /excel`. `import` is there from the core's #801: a server without it does not offer the import. */
export interface WorkExcelStatus {
  linked: boolean;
  export: boolean;
  import?: boolean;
}

/** `POST /excel/export`: the body holds `includeLog` and nothing else; the file is chosen in the system's dialog. */
export interface WorkExcelExportInput {
  includeLog?: boolean;
}

/** The sheets of the firm's format, by the core's id (`firmLayout.ts`): the keys of an export's report. */
export type WorkFirmSheetId = 'practices' | 'proceedings' | 'events' | 'diary' | 'accounting' | 'insolvency' | 'rules' | 'holidays' | 'lists';

/**
 * `POST /excel/firm/export` (T199, core PR E): the body is strict, `changeTemplate` asks for another template. The shell's two
 * dialogs follow (the template, remembered after the first time, then where to save): the page names no path.
 */
export interface WorkFirmExportInput {
  changeTemplate?: boolean;
}

/** What the export into the firm's template did, and what the template could not hold: counted, never hidden. */
export interface WorkFirmExportReport {
  written: true;
  /** The file's name only. */
  name: string;
  /** Rows written, by sheet. */
  rows: Partial<Record<WorkFirmSheetId, number>>;
  /** Rows the template was given, by sheet: its prepared rows did not hold the data. */
  lengthened: Partial<Record<WorkFirmSheetId, number>>;
  /** The events whose date the template computes differently from the app: their codes. The app's day is in «Data». */
  differentDates: string[];
  cut: {
    /** The values of a list the template has no place for, by list. */
    lists: Array<{ list: string; cut: number }>;
    /** The proceedings (codes) whose costs were collected in part: the file can say only yes or no. */
    partialCosts: string[];
    /** The fee notes (codes) with more than one collection, written as their sum and the last day. */
    severalCollections: string[];
    /** The holidays of one court, which the template has no place for. */
    courtHolidays: number;
    /** The parties of a role the template has no column for. */
    partiesWithoutColumn: number;
    /** The codes of «Preventivi e parcelle» that two documents hold: written once, the other left out. */
    duplicateCodes: string[];
    /** The template's views that show fewer open events than there are (core PR E): absent from an older server. */
    views?: Array<{ view: string; open: number; shown: number }>;
  };
  /** Sheets and columns the template does not have, so nothing was written for them. */
  missing: { sheets: string[]; columns: Array<{ sheet: string; header: string }> };
}

/** The file written, by its name only. A dialog closed without a choice is a refusal (`Esportazione annullata.`). */
export interface WorkExcelExportAnswer {
  written: true;
  name: string;
}

/** What an import would do with a row of the file. */
export type WorkExcelOutcome = 'create' | 'update' | 'unchanged' | 'conflict' | 'invalid';
export type WorkExcelCounts = Record<WorkExcelOutcome, number>;

/** A row that does something or cannot (the unchanged ones are only counted). The values are already in the words of the sheet. */
export interface WorkExcelRow {
  line: number;
  code: string | null;
  outcome: WorkExcelOutcome;
  /** Why it is skipped (`conflict`, `invalid`). */
  reasons: string[];
  /** What the lawyer should know of a row that is imported. */
  notes: string[];
  changes: Array<{ field: string; before: string | null; after: string | null }>;
}

/**
 * Why rows of a sheet are not imported (`refusedBy`) or are imported with a correction (`adjustedBy`), over ALL the refused rows and not only the listed ones: the server's fixed text of the reason
 * (no code and no name of the file in it) and how many rows it refuses. A row with two reasons is counted under each.
 */
export interface WorkExcelRefusal {
  reason: string;
  rows: number;
}

export interface WorkExcelSheet {
  id: string;
  name: string;
  /** Why the sheet cannot be read at all. */
  error: string | null;
  warnings: string[];
  counts: WorkExcelCounts;
  rows: WorkExcelRow[];
  truncated: boolean;
  /** The refused rows grouped by reason, the most numerous first; empty when the sheet refuses none. */
  refusedBy: WorkExcelRefusal[];
  /** The created rows the import had to adjust (a calculation it could not keep): the same grouping as `refusedBy`, but the rows are imported. */
  adjustedBy: WorkExcelRefusal[];
}

/** The checks that repeat and that the file closes: each gives the next one, which the file does not name (G-721). */
export interface WorkExcelNextChecks {
  count: number;
  text: string | null;
  truncated: boolean;
  rows: Array<{ after: string; code: string; title: string; date: string | null }>;
}

/** The format the preview recognised, by the header rows and never by the file's name. */
export interface WorkExcelFormat {
  id: 'lexcraft' | 'firm';
  /** «LexCraft», «Scadenzario dello studio (v3)». */
  name: string;
}

/**
 * A name of the firm's workbook that is no member (spec §4). `reason` says why it cannot be made one by a click: a composite name
 * («Rossi & Bianchi») or a name equal to a party listed apart («Mario» when «Mario Rossi» is a client).
 */
export interface WorkExcelPersonChoice {
  key: string;
  name: string;
  /** The rows of the file that name him. */
  rows: number;
  /** The sheets they are on, in the firm's words. */
  sheets: string[];
  reason: 'composite' | 'party' | null;
  /**
   * What the page offers first: a name that answers for something is a person to create, one that only wrote the diary is left empty.
   * None when there is a `reason` (the lawyer decides) or when the server has no suggestion; the lawyer can change it either way.
   */
  suggested: 'create' | 'leave' | null;
}

/** A party's name that could be several subjects of the address book. */
export interface WorkExcelSubjectChoice {
  key: string;
  name: string;
  rows: number;
  candidates: Array<{ id: string; name: string; pec: string | null; kind: string }>;
}

/** What a firm's workbook leaves to the lawyer; both lists are empty for LexCraft's own format. */
export interface WorkExcelChoices {
  people: WorkExcelPersonChoice[];
  subjects: WorkExcelSubjectChoice[];
}

/** One answer to a name that is no member: make one, say which member it is, or leave the field empty. */
export type WorkExcelPersonAnswer =
  | { name: string; action: 'create' }
  | { name: string; action: 'member'; memberId: string }
  | { name: string; action: 'leave' };

/** The apply's body for a firm's workbook (`applyBodySchema`, strict): an answer for every name and every question. `subjectId` null is «a new one». */
export interface WorkExcelApplyInput {
  people?: WorkExcelPersonAnswer[];
  subjects?: Array<{ key: string; subjectId: string | null }>;
}

/** `POST /excel/import/preview` (empty body, the file is chosen in the system's dialog): nothing is written. Held for 15 minutes. */
export interface WorkExcelPreview {
  previewId: string;
  expiresAt: string;
  file: { sha256: string; bytes: number };
  format: WorkExcelFormat;
  choices: WorkExcelChoices;
  /** False while `blocking` says something: the import cannot be applied. */
  canApply: boolean;
  blocking: string[];
  ignoredSheets: string[];
  totals: WorkExcelCounts;
  /** The dates the import moves without the file naming them (a holiday, a rule that changes). */
  indirectDates: { count: number; text: string | null; truncated: boolean; rows: Array<{ code: string; before: string | null; after: string | null }> };
  nextChecks: WorkExcelNextChecks;
  sheets: WorkExcelSheet[];
}

/** `POST /excel/import/:previewId/apply` (the choices of a firm's workbook, else an empty body): all of it or nothing. */
export interface WorkExcelImportAnswer {
  applied: true;
  created: number;
  updated: number;
  unchanged: number;
  skipped: { conflict: number; invalid: number };
  nextChecks: WorkExcelNextChecks;
}

/** The names the core gives a 409 (`WorkError.error`); `detail` is always the Italian sentence to show. */
export type WorkErrorName =
  | 'version_conflict'
  | 'subject_in_use'
  | 'party_exists'
  | 'entry_billed'
  | 'fee_document_draft'
  | 'fee_document_issued'
  | 'fee_document_incomplete'
  | 'fee_document_collected'
  | 'fee_document_changed'
  | 'fee_document_cancelled'
  | 'quote_number_taken'
  | 'advance_settled'
  | 'proforma_invoiced'
  | 'self_member'
  | 'member_in_use'
  | 'group_in_use'
  | 'members_pending'
  | 'work_upgrading'
  | 'work_upgrade_failed'
  // The import of a workbook: the choices a firm's workbook leaves to the lawyer. The preview stays held in both.
  | 'excel_choices_missing'
  | 'excel_choices_invalid'
  // The export into the firm's template.
  | 'excel_template'
  | 'excel_template_lengthen'
  | 'excel_template_target';
