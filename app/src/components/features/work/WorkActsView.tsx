import type { WorkEvent } from '../../../types/work';
import { workService } from '../../../services/workService';
import { useWorkLoad } from './WorkAgendaRead';
import { WorkBlock, WorkLoading, WorkReadError } from './WorkAgendaLoad';
import { WorkActRow } from './WorkActRow';
import { usePracticeNames, type PracticeIdentity } from './usePracticeNames';
import { WorkHeading } from './WorkHeading';

/** A named list of acts, each with the practice it belongs to by name. */
function ActList({ label, events, today, identity }: { label: string; events: WorkEvent[]; today: string; identity: (code: string) => PracticeIdentity }) {
  return (
    <ul aria-label={label}>
      {events.map((event) => <WorkActRow key={event.code} event={event} today={today} practice={identity(event.practice)} />)}
    </ul>
  );
}

/**
 * `/work/depositi` («Atti»): the open deadlines, in date order, that are an act to prepare or to file (`GET /views/acts`).
 * The server's list holds only what is still open, so a filing already made (depositato, accettato) is not here: its
 * missing receipts come up among the alerts. Grouped by what is left to do, as the event's own state says. Each act names its practice (`usePracticeNames`) and links to its page.
 */
export function WorkActsView() {
  const { identity } = usePracticeNames();
  const { data, failed, loading, reload } = useWorkLoad(() => workService.actsView(), 'acts');
  const draft = data?.events.filter((event) => event.status === 'draft') ?? [];
  const todo = data?.events.filter((event) => event.status !== 'draft') ?? [];
  return (
    <div className="grid gap-4">
      <WorkHeading title="Atti" same />
      {failed && <WorkReadError onRetry={reload} />}
      {loading && <WorkLoading />}
      {data && data.events.length === 0 && <p role="status" className="text-sm text-slate-700 dark:text-slate-300">Nessun atto da preparare o depositare.</p>}
      {data && todo.length > 0 && (
        <WorkBlock id="work-acts-todo" heading="Da depositare" count={todo.length}>
          <ActList identity={identity} label="Atti da depositare" events={todo} today={data.today} />
        </WorkBlock>
      )}
      {data && draft.length > 0 && (
        <WorkBlock id="work-acts-draft" heading="In bozza" count={draft.length}>
          <ActList identity={identity} label="Atti in bozza" events={draft} today={data.today} />
        </WorkBlock>
      )}
    </div>
  );
}
