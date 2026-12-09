import { ComingArea } from '../ComingArea';

/** `/work/da-fatturare`: what is ready to bill, practice by practice (`workService.toBillView`). Mounted by `App.tsx`. */
export function WorkDaFatturareView() {
  return <ComingArea title="Da fatturare">In arrivo: le pratiche con ore e spese ancora da fatturare.</ComingArea>;
}
