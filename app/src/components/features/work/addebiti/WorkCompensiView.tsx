import { ComingArea } from '../ComingArea';

/** `/work/compensi`: what was issued and collected, month by month (`workService.feesView`). Mounted by `App.tsx`. */
export function WorkCompensiView() {
  return <ComingArea title="Compensi">In arrivo: quanto è stato fatturato e quanto incassato, mese per mese.</ComingArea>;
}
