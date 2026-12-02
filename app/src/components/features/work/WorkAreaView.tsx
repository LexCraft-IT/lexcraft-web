import { Link, Navigate, useParams } from 'react-router-dom';
import { workService } from '../../../services/workService';
import { WORK_AREAS, type WorkArea } from '../../../types/work';
import { asOf, useWorkLoad } from './WorkAgendaRead';
import { WorkEventList, WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { WorkHeading } from './WorkHeading';
import { AREA_LABEL, WORK_PATH } from './workLabels';
import { ROW_LINK } from './workStyles';

function AreaEvents({ area }: { area: WorkArea }) {
  const { data, failed, loading, reload } = useWorkLoad(() => workService.areaView(area), `area:${area}`);
  return (
    <div className="grid gap-4">
      <WorkHeading title={`Area: ${AREA_LABEL[area]}`} line={data ? asOf(data.today) : ' '} />
      <Link to={WORK_PATH.agenda} className={`${ROW_LINK} w-fit`}>Torna all’agenda</Link>
      {failed && <WorkReadError onRetry={reload} />}
      {loading && <WorkLoading />}
      {data && (data.events.length === 0
        ? <p role="status" className="text-sm text-slate-700 dark:text-slate-300">Nessun evento aperto in quest’area.</p>
        : <WorkEventList label={`Eventi: ${AREA_LABEL[area]}`} events={data.events} today={data.today} />)}
    </div>
  );
}

/** `/work/area/:area`: the open events of the proceedings whose type the firm placed in an area (`GET /views/area/:area`). */
export function WorkAreaView() {
  const { area = '' } = useParams();
  return (WORK_AREAS as readonly string[]).includes(area) ? <AreaEvents area={area as WorkArea} /> : <Navigate to={WORK_PATH.agenda} replace />;
}
