import { Modal } from '../../ui/Modal';
import { closeWorkEvent, workStore } from './workStore';

/**
 * STUB: another agent fills this file. The sheet of an event, opened by code from any view (`openWorkEvent`) and mounted
 * once in Work's page (`OpusPage`). It draws nothing while no event is open.
 */
export function WorkEventSheet() {
  const code = workStore((s) => s.eventCode);
  return (
    <Modal isOpen={code !== null} onClose={closeWorkEvent} title={code ? `Evento ${code}` : undefined} size="lg">
      <p className="text-sm text-slate-600 dark:text-slate-400">In preparazione.</p>
    </Modal>
  );
}
