import { useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { ListChecks, Trash2 } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { Modal } from '../../ui/Modal';
import { workService } from '../../../services/workService';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import type { WorkEvent } from '../../../types/work';
import { PracticeLink } from './PracticeLink';
import { WorkCode } from './WorkCode';
import { WorkEventActions } from './WorkEventActions';
import { WorkEventTasks } from './WorkEventTasks';
import { ImpegnoEventSection } from './ImpegnoEventSection';
import { DirtyContext } from './WorkDirtyGuard';
import { EVENT_FIELDS } from './WorkRegisterFields';
import { MUTED, SECTION, ReadError, ReadSkeleton } from './WorkRegisterParts';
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
      {event.origin === null && event.date !== null && <p className={cn('text-sm', MUTED)}>Data scritta a mano.</p>}
      {event.origin === null && event.date === null && <p className={cn('text-sm', MUTED)}>Senza data: finché non la scrivi tra i dati dell’evento, resta tra gli avvisi.</p>}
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

/** The practice's link in the header: a plain click on it leaves the sheet, so it asks first when text is unsaved. */
type Leave = (event: MouseEvent<HTMLAnchorElement>) => void;

function SheetBody({ code, today, leave, onTitle }: { code: string; today: string; leave: Leave; onTitle: (named: { code: string; title: string } | null) => void }) {
  const event = useWorkRead(() => workService.getEvent(code), code);
  // The window is titled with the event's name once it is read (its code is the subtitle).
  const name = event.data?.title ?? null;
  useEffect(() => onTitle(name === null ? null : { code, title: name }), [name, code, onTitle]);
  // The event whose proposed tasks are on screen: this one, asked for, or the hearing an action has just created.
  const [tasksFor, setTasksFor] = useState<string | null>(null);
  const save = useWorkWrite();
  const act = useWorkWrite();
  if (!event.data) {
    if (event.status === 404) {
      return (
        <div className="grid justify-items-start gap-3">
          <p role="status" className="text-sm">Questo evento non c’è più.</p>
          <Button size="lg" variant="secondary" onClick={closeWorkEvent}>Chiudi</Button>
        </div>
      );
    }
    return event.failed ? <ReadError what="l’evento" onRetry={event.retry} /> : <ReadSkeleton />;
  }
  const ev = event.data;
  const count = ev.effectiveDate && ev.open ? countdown(ev.effectiveDate, today) : null;
  // Without its day an event has no time of day either: the day taken away takes the hour with it (the server refuses one without the other).
  const onSave = async (patch: Record<string, unknown>) => {
    const body = patch.date === null && ev.time !== null ? { ...patch, time: null } : patch;
    return (await save.run(() => workService.updateEvent(ev.code, { ...body, version: ev.version }), 'Non riesco a salvare l’evento. Riprova.')) !== undefined;
  };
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
        <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-sm', MUTED)}>
          <WorkCode code={ev.code} />
          <span>{EVENT_TYPE_LABEL[ev.type]}</span>
          <span>{EVENT_STATUS_LABEL[ev.status]}</span>
          <PracticeLink code={ev.practice} onClick={leave} className="inline-flex min-h-11 items-center underline" />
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

      <ImpegnoEventSection key={`${ev.code}:${ev.version}`} event={ev} />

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
  // The forms of the sheet that hold unsaved text (`useReportDirty`); a ref, as nothing is drawn from it.
  // The name belongs to the code it was read for: another event's name is never shown for this one.
  const [named, setNamed] = useState<{ code: string; title: string } | null>(null);
  const nameOf = named?.code === code ? named.title : null;
  const dirty = useRef(new Set<string>());
  const report = useCallback((id: string, isDirty: boolean) => {
    if (isDirty) dirty.current.add(id);
    else dirty.current.delete(id);
  }, []);
  // Every way out (Esc, the backdrop, ✕, the practice's link) comes here: with unsaved text it asks, else it closes as before.
  const [ask, setAsk] = useState<{ link: HTMLElement | null } | null>(null);
  const close = () => {
    if (dirty.current.size === 0) closeWorkEvent();
    else setAsk({ link: null });
  };
  const leave: Leave = (event) => {
    if (dirty.current.size === 0) return closeWorkEvent();
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setAsk({ link: event.currentTarget });
  };
  return (
    <DirtyContext.Provider value={report}>
      <Modal isOpen={code !== null} onClose={close} title={code ? (nameOf ?? `Evento ${code}`) : undefined} description={code && nameOf ? `Evento ${code}` : undefined} size="lg" phoneFullScreen>
        {code && <SheetBody key={code} code={code} today={today} leave={leave} onTitle={setNamed} />}
      </Modal>
      <ConfirmDialog
        open={ask !== null}
        variant="danger"
        focusCancel
        title="Chiudere la scheda?"
        message="Hai scritto qualcosa che non è stato salvato: chiudendo, il testo va perso."
        confirmLabel="Chiudi senza salvare"
        cancelLabel="Resta qui"
        origin={ask?.link ?? null}
        onCancel={() => setAsk(null)}
        onConfirm={() => {
          const link = ask?.link;
          setAsk(null);
          dirty.current.clear();
          // The practice's link asked: pressed again, now clean, it closes the sheet and goes where it points.
          if (link) link.click();
          else closeWorkEvent();
        }}
      />
    </DirtyContext.Provider>
  );
}
