import { create } from 'zustand';

/**
 * The switch `lingo_traces` (spec 2026-12-03-learn-exam-traces-design, part 1a), as `GET /api/features` says it
 * (`lingoTraces`), read with the courses' in the one features read (`loadAssistantFeatures`). `unknown` until the first
 * answer; a failed read keeps what was known. Off, nothing of the traces is drawn.
 */
export type TracesSwitch = 'unknown' | 'on' | 'off';

export const tracesSwitchStore = create<{ state: TracesSwitch }>()(() => ({ state: 'unknown' }));

export function setTracesSwitch(on: boolean): void {
  tracesSwitchStore.setState({ state: on ? 'on' : 'off' });
}

/** At logout: the next account's answer is read again. */
export function resetTracesSwitch(): void {
  tracesSwitchStore.setState({ state: 'unknown' });
}

export const useTracesSwitch = (): TracesSwitch => tracesSwitchStore((s) => s.state);
