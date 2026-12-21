import { create } from 'zustand';
import { workService } from '../../../services/workService';
import type { WorkFieldClass, WorkPractice, WorkRule, WorkStatus } from '../../../types/work';

/**
 * Work in three levels, as the gate and the views share it. The gate is whether `GET /api/work/status` answered 200
 * (`present`, the desktop app's local server) or 404 (`absent`, the web: every `/api/work` path is 404 there), and
 * `unknown` before the first answer: nothing of Work is drawn until it is `present`, and online no other `/api/work` call
 * is ever made. Server data is read per view, never kept here (gotcha 17); the store keeps the gate, the classes (they
 * do not change) and which event's sheet is open. Forgotten at sign-out (`userDataReset.ts`).
 */
export type WorkGate = { state: 'unknown' } | { state: 'absent' } | { state: 'present'; status: WorkStatus };

interface WorkState {
  gate: WorkGate;
  /** The event whose sheet is open (`WorkEventSheet`), by code. */
  eventCode: string | null;
  /** The data class of every classified field (`GET /classes`), once read. */
  classes: readonly WorkFieldClass[] | null;
  /** Goes up after every write: every view mounted reads again (as the planner's `version`). */
  version: number;
  /** The events (codes) the Avvisi band shows in its short list: the Agenda's own lists leave them out, one row per event on the page. */
  avvisiShown: readonly string[];
  /**
   * The first read of `/status` failed with something other than a 404 (the server did not answer, or answered 5xx): the gate
   * stays `unknown`, and this says «could not read» as against «still reading». Only ever set while the gate is `unknown`: a
   * gate already `present` (or `absent`) does not go back for a failed re-read.
   */
  statusFailed: boolean;
}

export const workStore = create<WorkState>()(() => ({ gate: { state: 'unknown' }, eventCode: null, classes: null, version: 0, avvisiShown: [], statusFailed: false }));

/** A write landed (or was refused as stale): the views mounted read again. */
export const workChanged = () => workStore.setState((s) => ({ version: s.version + 1 }));

/** Opens an event's sheet by its code, from any view. */
export const openWorkEvent = (code: string) => workStore.setState({ eventCode: code });
export const closeWorkEvent = () => workStore.setState({ eventCode: null });

// A read that started before a reset must not bring the old person's answer back.
let epoch = 0;
let reading: Promise<void> | null = null;

/**
 * Reads `/status`: 200 is `present`, 404 `absent`. Any other failure leaves the gate as it was (a status is logged, never a
 * value); while the gate is still `unknown` it also says `statusFailed`, so the page shows the error, not a blank.
 */
export function readWorkStatus(): Promise<void> {
  if (reading) return reading;
  const mine = epoch;
  reading = workService
    .status()
    .then(
      (status) => {
        if (mine === epoch) workStore.setState({ gate: status ? { state: 'present', status } : { state: 'absent' }, statusFailed: false });
      },
      (error: { status?: number } | null) => {
        console.warn('[work] the status could not be read', error?.status ?? 'no answer');
        if (mine === epoch && workStore.getState().gate.state === 'unknown') workStore.setState({ statusFailed: true });
      },
    )
    .finally(() => {
      if (mine === epoch) reading = null;
    });
  return reading;
}

/** «Riprova» of a status that could not be read: the error gives way to the wait, then to the page or to the error again. */
export function retryWorkStatus(): Promise<void> {
  workStore.setState({ statusFailed: false });
  return readWorkStatus();
}

let readingClasses: Promise<void> | null = null;

/** The classes, read once (only while the gate is `present`); marks asking at the same time share one read. */
export function readWorkClasses(): Promise<void> {
  if (workStore.getState().classes) return Promise.resolve();
  if (readingClasses) return readingClasses;
  const mine = epoch;
  readingClasses = workService
    .classes()
    .then(
      (classes) => {
        if (mine === epoch) workStore.setState({ classes });
      },
      (error: { status?: number } | null) => console.warn('[work] the data classes could not be read', error?.status ?? 'no answer'),
    )
    .finally(() => {
      if (mine === epoch) readingClasses = null;
    });
  return readingClasses;
}

/** One read of the practices per version of Work's data, shared by every row asking for a name (`usePracticeNames`); forgotten at sign-out. */
let practicesRead: { version: number; promise: Promise<WorkPractice[]> } | null = null;
export function readPracticesShared(): Promise<WorkPractice[]> {
  const { version } = workStore.getState();
  if (practicesRead?.version === version) return practicesRead.promise;
  const promise = workService.listPractices();
  practicesRead = { version, promise };
  // A failed read is not kept: the next ask reads again.
  promise.catch(() => {
    if (practicesRead?.promise === promise) practicesRead = null;
  });
  return promise;
}

/**
 * One read of the rules per version of Work's data, shared by every row that names the norm of the rule that computed
 * its term (`useRuleReference`): a list of twenty events asks once, not twenty times. Forgotten at sign-out.
 */
let rulesRead: { version: number; promise: Promise<WorkRule[]> } | null = null;
export function readRulesShared(): Promise<WorkRule[]> {
  const { version } = workStore.getState();
  if (rulesRead?.version === version) return rulesRead.promise;
  const promise = workService.listRules();
  rulesRead = { version, promise };
  // A failed read is not kept: the next ask reads again.
  promise.catch(() => {
    if (rulesRead?.promise === promise) rulesRead = null;
  });
  return promise;
}

/** The session ended: nothing of Work stays. */
export function resetWork(): void {
  epoch += 1;
  reading = null;
  readingClasses = null;
  practicesRead = null;
  rulesRead = null;
  workStore.setState({ gate: { state: 'unknown' }, eventCode: null, classes: null, avvisiShown: [], statusFailed: false });
}

/** Whether the server classes a field of a model as `personal` (spec §11.1): false while the classes are not read. */
export function isPersonalField(classes: readonly WorkFieldClass[] | null, model: string, field: string): boolean {
  return classes?.some((entry) => entry.model === model && entry.field === field && entry.class === 'personal') ?? false;
}
