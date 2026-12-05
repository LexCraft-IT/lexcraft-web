import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { workService } from '../../../services/workService';
import { TaskSheet } from '../planner/TaskSheet';
import { trashImpegnoWithUndo } from '../planner/taskActions';
import type { Task } from '../../../types/tasks';
import type { Optimistic } from '../planner/taskActions';
import { ImpegnoEventSection } from './ImpegnoEventSection';
import { ReadError, ReadSkeleton } from './WorkRegisterParts';
import { useWorkRead, useWorkWrite } from './WorkRegisterRead';
import { offerUndo } from './WorkRegisterTrash';
import { closeWorkEvent, readWorkStatus, workStore } from './workStore';

/** The window of an event with no task of its own (an event the server has not given one yet): its section alone. */
function BareEvent({ code, today }: { code: string; today: string }) {
  const event = useWorkRead(() => workService.getEvent(code), code);
  const act = useWorkWrite();
  if (!event.data) {
    if (event.status === 404) return <p className="text-sm">Questo evento non c’è più.</p>;
    return event.failed ? <ReadError what="l’evento" onRetry={event.retry} /> : <ReadSkeleton />;
  }
  const ev = event.data;
  const onTrash = async () => {
    const trashed = await act.run(() => workService.trashEvent(ev.code, ev.version), 'Non riesco a spostare l’evento nel cestino. Riprova.');
    if (!trashed) return;
    closeWorkEvent();
    offerUndo(trashed, (t) => workService.restoreEvent(t.code, t.version), 'Evento spostato nel cestino');
  };
  return (
    <div className="grid gap-4">
      <h3 className="text-lg font-medium text-ink-900 dark:text-ink-50">{ev.title}</h3>
      <ImpegnoEventSection event={ev} today={today} />
      <div>
        <Button size="lg" variant="quiet" icon={<Trash2 size={16} aria-hidden />} loading={act.busy} onClick={onTrash}>Sposta nel cestino</Button>
      </div>
    </div>
  );
}

/** No row is waiting on a write here: the sheet was opened by a code, not from a list. */
const NO_ROWS: Optimistic = { hide: () => undefined, show: () => undefined, landed: () => undefined };

/** The impegno's own sheet, opened by the event's code: the same window a task opens, with the event's section in it. */
function ImpegnoOfEvent({ code, today }: { code: string; today: string }) {
  const event = useWorkRead(() => workService.getEvent(code), code);
  const impegno = event.data?.impegno?.id;
  const read = useWorkRead(() => (impegno ? workService.readImpegno(impegno) : Promise.resolve(null)), impegno ?? 'none');
  // The copy a save brought back, until a newer read.
  const [saved, setSaved] = useState<Task | null>(null);
  if (!event.data) {
    if (event.status === 404) return <Modal isOpen onClose={closeWorkEvent} title={`Evento ${code}`} size="lg" phoneFullScreen><p className="text-sm">Questo evento non c’è più.</p></Modal>;
    return (
      <Modal isOpen onClose={closeWorkEvent} title={`Evento ${code}`} size="lg" phoneFullScreen>
        {event.failed ? <ReadError what="l’evento" onRetry={event.retry} /> : <ReadSkeleton />}
      </Modal>
    );
  }
  if (!impegno) {
    return (
      <Modal isOpen onClose={closeWorkEvent} title={`Evento ${code}`} size="lg" phoneFullScreen>
        <BareEvent code={code} today={today} />
      </Modal>
    );
  }
  const task = read.data?.task;
  if (!task) {
    return (
      <Modal isOpen onClose={closeWorkEvent} title={`Evento ${code}`} size="lg" phoneFullScreen>
        {read.failed ? <ReadError what="l’impegno" onRetry={read.retry} /> : <ReadSkeleton />}
      </Modal>
    );
  }
  const current = saved && saved.id === task.id && saved.updatedAt > task.updatedAt ? saved : task;
  return (
    <TaskSheet
      task={current}
      today={today}
      optimistic={NO_ROWS}
      neighbours={{ previous: false, next: false }}
      onStep={() => undefined}
      onOpenTask={() => undefined}
      onDone={() => undefined}
      onCompleteForever={() => undefined}
      onTrash={(t) => {
        closeWorkEvent();
        void trashImpegnoWithUndo(t, NO_ROWS);
      }}
      onSaved={setSaved}
      onClose={closeWorkEvent}
    />
  );
}

/**
 * The sheet of an event, opened by its code from any view (`openWorkEvent`) and mounted once, in Work's page. An event
 * has its own task (the impegno), and the impegno has one window, the task's sheet: this opens it, with the event's
 * section in it (`ImpegnoEventSection`). It reads the event itself (never a copy from the list), so a write made
 * elsewhere is what it shows; every write names the version read and a 409 is said in the server's words before the
 * sheet reads again. It draws nothing while no event is open.
 */
export function WorkEventSheet() {
  const code = workStore((s) => s.eventCode);
  const gate = workStore((s) => s.gate);
  const today = gate.state === 'present' ? gate.status.today : '';
  // The status read at mount may be a day old after midnight: the sheet takes the server's day again each time it opens.
  useEffect(() => {
    if (code) void readWorkStatus();
  }, [code]);
  return code ? <ImpegnoOfEvent key={code} code={code} today={today} /> : null;
}
