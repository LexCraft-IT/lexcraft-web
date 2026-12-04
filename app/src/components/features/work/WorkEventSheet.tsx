import { useEffect, useState } from 'react';
import { ListChecks, Trash2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { Select } from '../../ui/Select';
import { parseLabels } from '../planner/taskDraft';
import { PRIORITY_LABEL, RECURRENCE_LABEL } from '../planner/taskDates';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import { RECURRENCE_RULES, type RecurrenceRule, type Task } from '../../../types/tasks';
import type { WorkEvent } from '../../../types/work';
import { PracticeLink } from './PracticeLink';
import { WorkCode } from './WorkCode';
import { WorkEventActions } from './WorkEventActions';
import { WorkEventTasks } from './WorkEventTasks';
import { EVENT_FIELDS } from './WorkRegisterFields';
import { MUTED, SECTION, ReadError, ReadSkeleton, WorkInput, WriteError } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { offerUndo } from './WorkRegisterTrash';
import { EVENT_STATUS_LABEL, EVENT_TYPE_LABEL } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE } from './workStyles';
import { closeWorkEvent, openWorkEvent, readWorkStatus, workStore } from './workStore';

/** The rule that gave the date: its words and, when it is not validated, the warning. */
function RuleLine({ event }: { event: WorkEvent }) {
  const rule = useWorkRead(() => workService.getRule(event.rule as string), event.rule as string);
  return (
    <p className="text-sm">
      Regola <WorkCode code={event.rule as string} />
      {rule.data && <> · {rule.data.description}{rule.data.reference ? ` (${rule.data.reference})` : ''}</>}
      {event.ruleValidated === false && <span className={cn(BADGE, BADGE_TONE.warn, 'ml-2')}>Regola non convalidata</span>}
    </p>
  );
}

/** Where the date comes from: written by hand, replaced by hand, or computed from another event with a rule. */
function DateOrigin({ event }: { event: WorkEvent }) {
  const marks = event.marks.filter((mark) => mark.code !== 'rule-unvalidated');
  return (
    <div className="grid gap-1">
      {event.origin === null && <p className={cn('text-sm', MUTED)}>Data scritta a mano.</p>}
      {event.origin !== null && event.manualOverride !== null && (
        <p className={cn('text-sm', MUTED)}>
          Data scritta a mano al posto di quella calcolata{event.computedDate ? ` (${formatDateForDisplay(event.computedDate)})` : ''}.
        </p>
      )}
      {event.origin !== null && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          Calcolata dall’evento
          <Button variant="quiet" size="lg" onClick={() => openWorkEvent(event.origin as string)}>{event.origin}</Button>
        </p>
      )}
      {event.rule !== null && <RuleLine event={event} />}
      {marks.map((mark) => (
        <p key={mark.code} className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>{mark.text}</p>
      ))}
    </div>
  );
}

/** What the impegno keeps on its task, edited in the event's own window (one window for every impegno): priority and labels. */
function ImpegnoTaskFields({ event }: { event: WorkEvent }) {
  const own = event.impegno as NonNullable<WorkEvent['impegno']>;
  const [priority, setPriority] = useState<Task['priority']>(own.priority);
  const [labels, setLabels] = useState(own.labels.join(', '));
  const [repeat, setRepeat] = useState<RecurrenceRule | ''>(own.recurrence ?? '');
  const save = useWorkWrite();
  const repeats = event.type === 'check';
  const changed = priority !== own.priority || parseLabels(labels).join('\n') !== own.labels.join('\n') || (repeats && repeat !== (own.recurrence ?? ''));
  return (
    <section aria-label="Priorità, etichette e ripetizione" className={cn('grid gap-3', SECTION)}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Select size="lg" label="Priorità" value={String(priority)} onChange={(e) => setPriority(Number(e.target.value) as Task['priority'])}>
          {([1, 2, 3, 4] as const).map((level) => <option key={level} value={level}>{PRIORITY_LABEL[level]}</option>)}
        </Select>
        <WorkInput label="Etichette" value={labels} onChange={(e) => setLabels(e.target.value)} helperText="Separate da una virgola." autoComplete="off" />
        {/* Only a check repeats: a hearing is fixed by the court, a term runs once from the act that starts it. */}
        {repeats && (
          <Select size="lg" label="Si ripete" value={repeat} onChange={(e) => setRepeat(e.target.value as RecurrenceRule | '')} helperText="Chiusa la verifica, ne nasce un’altra alla data successiva.">
            <option value="">Non si ripete</option>
            {Object.values(RECURRENCE_RULES).map((rule) => <option key={rule} value={rule}>{RECURRENCE_LABEL[rule]}</option>)}
          </Select>
        )}
      </div>
      <WriteError message={save.error} />
      {changed && (
        <div>
          <Button size="lg" variant="secondary" loading={save.busy} onClick={() => void save.run(() => workService.updateImpegno(own.id, { priority, labels: parseLabels(labels), ...(repeats ? { recurrence: repeat || null } : {}) }), 'Non riesco a salvare. Riprova.')}>
            Salva le modifiche
          </Button>
        </div>
      )}
    </section>
  );
}

function SheetBody({ code, today }: { code: string; today: string }) {
  const event = useWorkRead(() => workService.getEvent(code), code);
  // The event whose proposed tasks are on screen: this one, asked for, or the hearing an action has just created.
  const [tasksFor, setTasksFor] = useState<string | null>(null);
  const save = useWorkWrite();
  const act = useWorkWrite();
  if (!event.data) {
    if (event.status === 404) return <p className="text-sm">Questo evento non c’è più.</p>;
    return event.failed ? <ReadError what="l’evento" onRetry={event.retry} /> : <ReadSkeleton />;
  }
  const ev = event.data;
  const count = ev.effectiveDate && ev.open ? countdown(ev.effectiveDate, today) : null;
  const onSave = async (patch: Record<string, unknown>) =>
    (await save.run(() => workService.updateEvent(ev.code, { ...patch, version: ev.version }), 'Non riesco a salvare l’evento. Riprova.')) !== undefined;
  const onTrash = async () => {
    const trashed = await act.run(() => workService.trashEvent(ev.code, ev.version), 'Non riesco a spostare l’evento nel cestino. Riprova.');
    if (!trashed) return;
    closeWorkEvent();
    offerUndo(trashed, (t) => workService.restoreEvent(t.code, t.version), 'Evento spostato nel cestino');
  };
  return (
    <div className="grid gap-4">
      {event.failed && <ReadError what="l’evento" onRetry={event.retry} />}
      <header className="grid gap-2">
        <h3 className="text-lg font-medium text-ink-900 dark:text-ink-50">{ev.title}</h3>
        <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm', MUTED)}>
          <WorkCode code={ev.code} />
          <span>{EVENT_TYPE_LABEL[ev.type]}</span>
          <span>{EVENT_STATUS_LABEL[ev.status]}</span>
          <PracticeLink code={ev.practice} onClick={closeWorkEvent} className="inline-flex min-h-11 items-center underline" />
        </p>
        <p className="flex flex-wrap items-center gap-2 text-base">
          <span>
            <span className="sr-only">Data: </span>
            {ev.effectiveDate ? `${formatDateForDisplay(ev.effectiveDate)}${ev.time ? ` ore ${ev.time}` : ''}` : 'Senza data'}
          </span>
          {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
          {ev.peremptory && <span className={cn(BADGE, BADGE_TONE.warn)}>Perentorio</span>}
          {ev.alarm && ev.alarm.code !== 'overdue' && <span className={cn(BADGE, BADGE_TONE.alarm)}>{ev.alarm.text}</span>}
        </p>
        <DateOrigin event={ev} />
        {ev.hearingOutcome && <p className="text-sm"><span className={MUTED}>Esito: </span>{ev.hearingOutcome}</p>}
        {ev.type === 'check' && ev.recheckOn && ev.open && <p className="text-sm"><span className={MUTED}>Da ricontrollare il </span>{formatDateForDisplay(ev.recheckOn)}</p>}
        {ev.taskWarnings.length > 0 && (
          <p className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>
            {ev.taskWarnings.length === 1 ? 'Un compito è pianificato dopo la scadenza.' : `${ev.taskWarnings.length} compiti sono pianificati dopo la scadenza.`}
          </p>
        )}
      </header>

      {ev.impegno && ev.open && <ImpegnoTaskFields key={`${ev.impegno.id}:${ev.impegno.priority}:${ev.impegno.labels.join()}`} event={ev} />}

      <WorkEventActions event={ev} today={today} act={act} onDone={(next) => next && setTasksFor(next)} />

      {tasksFor ? (
        <WorkEventTasks key={tasksFor} code={tasksFor} onClose={() => setTasksFor(null)} />
      ) : (
        ev.open && (
          <div>
            <Button size="lg" variant="quiet" icon={<ListChecks size={16} aria-hidden />} onClick={() => setTasksFor(ev.code)}>Compiti proposti</Button>
          </div>
        )
      )}

      {ev.openTasks.length > 0 && (
        <section aria-label="Compiti collegati" className="grid gap-1">
          <h3 className={cn('text-xs font-semibold', MUTED)}>Compiti collegati</h3>
          <ul className="text-sm">
            {ev.openTasks.map((task) => (
              <li key={task.id}>{task.title}{task.dueDate ? ` · scadenza ${formatDateForDisplay(task.dueDate)}` : ''}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Dati dell’evento" className={cn('grid gap-2', SECTION)}>
        <WorkRegisterRecord
          model="WorkEvent"
          fields={EVENT_FIELDS}
          values={ev as unknown as Record<string, unknown>}
          version={ev.version}
          onSave={onSave}
          busy={save.busy}
          error={save.error}
          editLabel="Modifica i dati dell’evento"
          idPrefix={`event-${ev.code}`}
        />
      </section>
      <div>
        <Button size="lg" variant="quiet" icon={<Trash2 size={16} aria-hidden />} loading={act.busy} onClick={onTrash}>Sposta nel cestino</Button>
      </div>
    </div>
  );
}

/**
 * The sheet of an event, opened by its code from any view (`openWorkEvent`) and mounted once, in Work's page. It reads
 * the event itself (never a copy from the list), so a write made elsewhere is what it shows; every write names the
 * version read and a 409 is said in the server's words before the sheet reads again. It draws nothing while no event
 * is open.
 */
export function WorkEventSheet() {
  const code = workStore((s) => s.eventCode);
  const gate = workStore((s) => s.gate);
  const today = gate.state === 'present' ? gate.status.today : '';
  // The status read at mount may be a day old after midnight: the sheet takes the server's day again each time it opens.
  useEffect(() => {
    if (code) void readWorkStatus();
  }, [code]);
  return (
    <Modal isOpen={code !== null} onClose={closeWorkEvent} title={code ? `Evento ${code}` : undefined} size="lg" phoneFullScreen>
      {code && <SheetBody key={code} code={code} today={today} />}
    </Modal>
  );
}
