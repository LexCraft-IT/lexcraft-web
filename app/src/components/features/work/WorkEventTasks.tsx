import { useState } from 'react';
import { Button } from '../../ui/Button';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { plannerStore } from '../planner/plannerStore';
import { WorkCode } from './WorkCode';
import { MUTED, SECTION, ReadError, ReadSkeleton, WriteError } from './WorkRegisterParts';
import { memberName } from '../../../types/work';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';

/**
 * The tasks an event may generate, as the firm's templates propose them (`/events/:code/task-proposals`): each with its
 * planned day, deadline and subtasks, and a checkbox. Nothing is created until «Crea i compiti scelti»; the tasks go to
 * the practice's dossier, due on the event's date. The event's own date may change later and the tasks follow it.
 */
export function WorkEventTasks({ code, onClose }: { code: string; onClose: () => void }) {
  const proposals = useWorkRead(() => workService.taskProposals(code), code);
  const [skipped, setSkipped] = useState<Record<string, boolean>>({});
  const [made, setMade] = useState<number | null>(null);
  const { busy, error, run } = useWorkWrite();
  const list = proposals.data?.proposals ?? [];
  const chosen = list.filter((p) => !skipped[p.template]);
  const create = async () => {
    const answer = await run(() => workService.createEventTasks(code, { proposals: chosen.map((p) => ({ template: p.template })) }), 'Non riesco a creare i compiti. Riprova.');
    if (!answer) return;
    plannerStore.getState().changed();
    setMade(answer.tasks.length);
  };
  if (made !== null) {
    return (
      <div role="status" className={`flex flex-wrap items-center gap-3 ${SECTION}`}>
        <p className="text-sm">{made === 1 ? 'Creato 1 compito.' : `Creati ${made} compiti.`}</p>
        <Button size="lg" variant="secondary" onClick={onClose}>Chiudi</Button>
      </div>
    );
  }
  return (
    <section aria-labelledby={`work-tasks-${code}`} className={`grid gap-2 ${SECTION}`}>
      <h3 id={`work-tasks-${code}`} className="flex items-baseline gap-2 text-sm font-semibold text-ink-900 dark:text-ink-50">Compiti proposti <WorkCode code={code} /></h3>
      {proposals.loading && <ReadSkeleton rows={2} />}
      {proposals.failed && <ReadError what="le proposte di compiti" onRetry={proposals.retry} />}
      {proposals.data && list.length === 0 && <p className={`text-sm ${MUTED}`}>Nessun compito da proporre per questo evento.</p>}
      {list.length > 0 && (
        <>
          <p className={`text-xs ${MUTED}`}>Non viene creato nulla finché non confermi.</p>
          <ul>
            {list.map((p) => (
              <li key={p.template} className="border-b border-slate-200 py-1 dark:border-slate-800">
                <label className="flex min-h-11 items-start gap-2 py-1 text-sm">
                  <input type="checkbox" className="mt-0.5 size-5 shrink-0" checked={!skipped[p.template]} onChange={(e) => setSkipped((s) => ({ ...s, [p.template]: !e.target.checked }))} />
                  <span className="grid gap-0.5">
                    <span className="font-medium text-ink-900 dark:text-ink-50">{p.title}</span>
                    <span className={`text-xs ${MUTED}`}>
                      {p.plannedDate ? `Da fare il ${formatDateForDisplay(p.plannedDate)}` : 'Senza giorno pianificato'}
                      {p.dueDate ? `, scadenza ${formatDateForDisplay(p.dueDate)}` : ''}
                      {p.assignee ? ` · ${memberName(p.assignee)}` : ''}
                    </span>
                    {p.subtasks.length > 0 && <span className={`text-xs ${MUTED}`}>Sottocompiti: {p.subtasks.join('; ')}</span>}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
      <WriteError message={error} />
      <div className="flex flex-wrap gap-2">
        {list.length > 0 && <Button size="lg" loading={busy} disabled={chosen.length === 0} onClick={create}>Crea i compiti scelti</Button>}
        <Button size="lg" variant="secondary" onClick={onClose} disabled={busy}>Non ora</Button>
      </div>
    </section>
  );
}
