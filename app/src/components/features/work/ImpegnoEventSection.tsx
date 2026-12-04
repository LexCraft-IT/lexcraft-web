import { useState } from 'react';
import { ListChecks } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import type { WorkEvent } from '../../../types/work';
import { PracticeLink } from './PracticeLink';
import { WorkCode } from './WorkCode';
import { WorkEventActions } from './WorkEventActions';
import { WorkEventTasks } from './WorkEventTasks';
import { EVENT_FIELDS } from './WorkRegisterFields';
import { MUTED, SECTION } from './WorkRegisterParts';
import { WorkRegisterRecord } from './WorkRegisterRecord';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { EVENT_STATUS_LABEL, EVENT_TYPE_LABEL } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE } from './workStyles';
import { closeWorkEvent, openWorkEvent } from './workStore';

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

/**
 * What is proper to a hearing, a term or a check, as a section of the impegno's one window (the task's sheet): its kind,
 * state and date (and where the date comes from), the actions that close it (held, postponed, not due, done), the
 * tasks it proposes and has generated, and the event's own data, edited at the version read. The title, priority,
 * labels, responsible and repetition are the sheet's fields, not repeated here. `onPractice` runs when the practice's
 * link is followed (the window closes).
 */
export function ImpegnoEventSection({ event, today, onPractice }: { event: WorkEvent; today: string; onPractice?: () => void }) {
  // The event whose proposed tasks are on screen: this one, asked for, or the hearing an action has just created.
  const [tasksFor, setTasksFor] = useState<string | null>(null);
  const save = useWorkWrite();
  const act = useWorkWrite();
  const count = event.effectiveDate && event.open ? countdown(event.effectiveDate, today) : null;
  const onSave = async (patch: Record<string, unknown>) =>
    (await save.run(() => workService.updateEvent(event.code, { ...patch, version: event.version }), 'Non riesco a salvare l’evento. Riprova.')) !== undefined;
  return (
    <section aria-label={`${EVENT_TYPE_LABEL[event.type]} ${event.code}`} data-impegno-event className={cn('grid gap-4', SECTION)}>
      <header className="grid gap-2">
        <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm', MUTED)}>
          <WorkCode code={event.code} />
          <span>{EVENT_TYPE_LABEL[event.type]}</span>
          <span>{EVENT_STATUS_LABEL[event.status]}</span>
          <PracticeLink code={event.practice} onClick={onPractice ?? closeWorkEvent} className="inline-flex min-h-11 items-center underline" />
        </p>
        <p className="flex flex-wrap items-center gap-2 text-base">
          <span>
            <span className="sr-only">Data: </span>
            {event.effectiveDate ? `${formatDateForDisplay(event.effectiveDate)}${event.time ? ` ore ${event.time}` : ''}` : 'Senza data'}
          </span>
          {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
          {event.peremptory && <span className={cn(BADGE, BADGE_TONE.warn)}>Perentorio</span>}
          {event.alarm && event.alarm.code !== 'overdue' && <span className={cn(BADGE, BADGE_TONE.alarm)}>{event.alarm.text}</span>}
        </p>
        <DateOrigin event={event} />
        {event.hearingOutcome && <p className="text-sm"><span className={MUTED}>Esito: </span>{event.hearingOutcome}</p>}
        {event.type === 'check' && event.recheckOn && event.open && <p className="text-sm"><span className={MUTED}>Da ricontrollare il </span>{formatDateForDisplay(event.recheckOn)}</p>}
        {event.taskWarnings.length > 0 && (
          <p className={cn(BADGE, BADGE_TONE.warn, 'w-fit')}>
            {event.taskWarnings.length === 1 ? 'Un compito è pianificato dopo la scadenza.' : `${event.taskWarnings.length} compiti sono pianificati dopo la scadenza.`}
          </p>
        )}
      </header>

      <WorkEventActions event={event} today={today} act={act} onDone={(next) => next && setTasksFor(next)} />

      {tasksFor ? (
        <WorkEventTasks key={tasksFor} code={tasksFor} onClose={() => setTasksFor(null)} />
      ) : (
        event.open && (
          <div>
            <Button size="lg" variant="quiet" icon={<ListChecks size={16} aria-hidden />} onClick={() => setTasksFor(event.code)}>Compiti proposti</Button>
          </div>
        )
      )}

      {event.openTasks.length > 0 && (
        <section aria-label="Compiti collegati" className="grid gap-1">
          <h3 className={cn('text-xs font-semibold', MUTED)}>Compiti collegati</h3>
          <ul className="text-sm">
            {event.openTasks.map((task) => (
              <li key={task.id}>{task.title}{task.dueDate ? ` · scadenza ${formatDateForDisplay(task.dueDate)}` : ''}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Dati dell’evento" className="grid gap-2">
        <WorkRegisterRecord
          model="WorkEvent"
          fields={EVENT_FIELDS}
          values={event as unknown as Record<string, unknown>}
          version={event.version}
          onSave={onSave}
          busy={save.busy}
          error={save.error}
          editLabel="Modifica i dati dell’evento"
          idPrefix={`event-${event.code}`}
        />
      </section>
    </section>
  );
}
