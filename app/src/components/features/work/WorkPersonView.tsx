import { Link, useParams } from 'react-router-dom';
import { workService } from '../../../services/workService';
import { asOf, useWorkLoad } from './WorkAgendaRead';
import { WorkEventList, WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { WorkHeading } from './WorkHeading';
import { WORK_PATH } from './workLabels';
import { ROW_LINK } from './workStyles';

/** `/work/persona/:person`: the open events a person answers for (`GET /views/person/:person`). */
export function WorkPersonView() {
  const { person = '' } = useParams();
  const { data, failed, loading, reload } = useWorkLoad(() => workService.personView(person), `person:${person}`);
  return (
    <div className="grid gap-4">
      <WorkHeading title={`Persona: ${person}`} line={data ? asOf(data.today) : ' '} />
      <Link to={WORK_PATH.agenda} className={`${ROW_LINK} w-fit`}>Torna all’agenda</Link>
      {failed && <WorkReadError onRetry={reload} />}
      {loading && <WorkLoading />}
      {data && (data.events.length === 0
        ? <p role="status" className="text-sm text-slate-700 dark:text-slate-300">Nessun evento aperto per questa persona.</p>
        : <WorkEventList label={`Eventi di ${person}`} events={data.events} today={data.today} />)}
    </div>
  );
}
