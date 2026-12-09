import { ComingArea } from '../ComingArea';

/**
 * The practice's «Tempo e spese»: the entries of time and expense (`workService.entries`, `createEntry`, `updateEntry`…).
 * Mounted by `WorkPracticeSection` for the section `tempo`. `practice` is the practice's code.
 */
export function WorkTempoSection({ practice }: { practice: string }) {
  return <ComingArea title="Tempo e spese" level={3}>{`In arrivo: le ore e le spese della pratica ${practice}.`}</ComingArea>;
}
