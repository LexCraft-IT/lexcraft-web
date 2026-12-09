import { ComingArea } from '../ComingArea';

/** `/work/ore`: the hours by day (`workService.hoursView`, at most 62 days). Mounted by `App.tsx` under Work's frame. */
export function WorkOreView() {
  return <ComingArea title="Ore">In arrivo: le ore registrate, giorno per giorno.</ComingArea>;
}
