import { ComingArea } from '../ComingArea';

/**
 * `/work/rubrica`: the address book of the subjects (list, card, duplicates, merge, trash: `workService.subjects`,
 * `subjectDuplicates`, `mergeSubject`…). Mounted by `App.tsx` under Work's frame, behind `WorkRoute`.
 */
export function WorkRubricaView() {
  return <ComingArea title="Rubrica">In arrivo: le persone e le società che compaiono nelle pratiche.</ComingArea>;
}
