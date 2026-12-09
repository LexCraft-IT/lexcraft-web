import { ComingArea } from '../ComingArea';

/**
 * The practice's «Parti»: who is in it, with role, side and order, and the warnings of conflict (`workService.parties`,
 * `createParty`, `updateParty`, `orderParties`). Mounted by `WorkPracticeSection` for the section `parti`, in the
 * practice's page under the dossier's tabs. `practice` is the practice's code.
 */
export function WorkPartiSection({ practice }: { practice: string }) {
  return <ComingArea title="Parti" level={3}>{`In arrivo: le parti della pratica ${practice}, con il loro ruolo.`}</ComingArea>;
}
