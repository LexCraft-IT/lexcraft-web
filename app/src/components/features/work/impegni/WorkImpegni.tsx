import { ComingArea } from '../ComingArea';

/**
 * Impegni: the one «Nuovo impegno» (task, hearing, term, check), Oggi, Settimana, Mese. The planner already is the page
 * (`planner/OpusPage`, `work/AgendaMonthView`): no route of its own, so this is not mounted. The session of the area
 * works in `planner/Opus*`, `planner/Task*` and `work/Agenda*`, `work/Impegno*`, `work/WorkEvent*`, and puts here what
 * it makes new. Client: `workService.createImpegno`, `impegni`, `undatedImpegni`, `updateImpegno`, `completeImpegno`.
 */
export function WorkImpegni() {
  return <ComingArea title="Impegni" />;
}
