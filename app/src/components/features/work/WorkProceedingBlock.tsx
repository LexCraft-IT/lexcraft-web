import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { cn } from '../../../lib/utils';
import { TILE } from '../studia/progress/tokens';
import { workService } from '../../../services/workService';
import type { WorkEvent, WorkProceeding } from '../../../types/work';
import { WorkCode } from './WorkCode';
import { WorkEventNew } from './WorkEventNew';
import { WorkEventRow } from './WorkEventRow';
import { WorkInsolvencyBlock } from './WorkInsolvencyBlock';
import { PROCEEDING_FIELDS } from './WorkRegisterFields';
import { MUTED, WriteError } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkWrite } from './WorkRegisterRead';
import { offerUndo } from './WorkRegisterTrash';
import { PROCEEDING_STATUS_LABEL } from './workLabels';
import { plannerStore } from '../planner/plannerStore';
import { byDateOpenFirst } from './workEventOrder';

/**
 * One proceeding of a practice's card: its code and status, its fields edited where they stand, its events (each opens
 * its sheet) and «Nuovo evento». «Sposta nel cestino» leaves «Annulla» for ten seconds.
 */
export function WorkProceedingBlock({ proceeding, events, practiceEvents, today }: {
  proceeding: WorkProceeding;
  events: WorkEvent[];
  practiceEvents: WorkEvent[];
  today: string;
}) {
  const [adding, setAdding] = useState(false);
  const save = useWorkWrite();
  const trash = useWorkWrite();
  const headingId = `work-proceeding-${proceeding.code}`;

  const onSave = async (patch: Record<string, unknown>) =>
    (await save.run(() => workService.updateProceeding(proceeding.code, { ...patch, version: proceeding.version }), 'Non riesco a salvare il procedimento. Riprova.')) !== undefined;
  const onTrash = async () => {
    const trashed = await trash.run(() => workService.trashProceeding(proceeding.code, proceeding.version), 'Non riesco a spostare il procedimento nel cestino. Riprova.');
    if (trashed) offerUndo(trashed, (t) => workService.restoreProceeding(t.code, t.version), 'Procedimento spostato nel cestino');
  };

  return (
    <section aria-labelledby={headingId} className={cn(TILE, 'grid gap-3 p-3 md:p-4')}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={headingId} className="flex items-baseline gap-2 text-base font-medium text-ink-900 dark:text-ink-50">
          <WorkCode code={proceeding.code} />
          <span>{proceeding.type ?? 'Procedimento'}</span>
          <span className={`text-xs font-normal ${MUTED}`}>{PROCEEDING_STATUS_LABEL[proceeding.status]}</span>
        </h3>
        <Button size="lg" variant="quiet" icon={<Trash2 size={16} aria-hidden />} loading={trash.busy} onClick={onTrash} aria-label={`Sposta ${proceeding.code} nel cestino`}>
          Sposta nel cestino
        </Button>
      </div>
      <WriteError message={trash.error} />
      <WorkRegisterRecord
        model="WorkProceeding"
        fields={PROCEEDING_FIELDS}
        values={proceeding as unknown as Record<string, unknown>}
        version={proceeding.version}
        onSave={onSave}
        busy={save.busy}
        error={save.error}
        editLabel={`Modifica i dati di ${proceeding.code}`}
        idPrefix={`proc-${proceeding.code}`}
      />
      <WorkInsolvencyBlock proceeding={proceeding} />
      <div className="grid gap-1">
        <h4 className={`text-xs font-semibold ${MUTED}`}>Eventi</h4>
        {events.length > 0 ? (
          <ul>
            {byDateOpenFirst(events).map((event) => <WorkEventRow key={event.code} event={event} today={today} showPractice={false} />)}
          </ul>
        ) : (
          <p className={`text-sm ${MUTED}`}>Nessun evento.</p>
        )}
      </div>
      {adding ? (
        <WorkEventNew
          proceeding={proceeding}
          practiceEvents={practiceEvents}
          onClose={() => setAdding(false)}
          onCreated={(event) => {
            setAdding(false);
            // W11: the event is in the list below, by its date; its sheet no longer opens over the page on its own.
            plannerStore.getState().notify(`Evento aggiunto: ${event.title}`);
          }}
        />
      ) : (
        <div>
          <Button size="lg" variant="secondary" icon={<Plus size={16} aria-hidden />} onClick={() => setAdding(true)} aria-label={`Nuovo evento in ${proceeding.code}`}>
            Nuovo evento
          </Button>
        </div>
      )}
    </section>
  );
}
