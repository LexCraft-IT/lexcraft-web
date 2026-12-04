import { useRef, useState } from 'react';
import { Clock } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { buttonClassName } from '../../ui/buttonStyles';
import { MenuButton } from '../../ui/MenuButton';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { WorkConflictError, workService } from '../../../services/workService';
import type { WorkAlert } from '../../../types/work';
import { at, snoozeChoices, snoozeUntil } from './WorkAlertSnooze';
import { PracticeLink } from './PracticeLink';
import { EVENT_TYPE_LABEL } from './workLabels';
import { openWorkEvent } from './workStore';
import { BADGE, BADGE_TONE, EVENT_ROW, META } from './workStyles';

/**
 * One alert: what it says, the event it is about (opens its sheet), its date, the registers it comes from, and «Rimanda»
 * with the times the server allows (`snooze.latest`); where that is null it cannot be snoozed, and no choice is offered.
 * `onSnoozed` gets the server's words after a snooze or a refusal.
 */
export function WorkAlertRow({ alert, onDone, isNew = false, also = [] }: { alert: WorkAlert; onDone: (message: string, ok: boolean) => void; isNew?: boolean; also?: readonly string[] }) {
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const snooze = async (until: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await workService.snoozeAlert(alert.id, until);
      onDone('Avviso rimandato.', true);
    } catch (error) {
      // The server's Italian detail is fixed text; nothing of the alert is echoed.
      onDone(error instanceof WorkConflictError ? error.message : 'Non riesco a rimandare l’avviso.', false);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const { event } = alert;
  return (
    <li className={EVENT_ROW} data-alert={alert.id}>
      <Button variant="quiet" size="lg" onClick={() => openWorkEvent(event.code)} className="h-auto min-h-11 min-w-0 flex-1 basis-60 flex-col items-start justify-center gap-0 rounded-lg px-2 text-left">
        <span className="flex items-baseline gap-2">
          <span className="text-xs text-slate-600 dark:text-slate-400">{EVENT_TYPE_LABEL[event.type]}</span>
        </span>
        <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{event.title}</span>
      </Button>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 sm:min-h-11 sm:px-0">
        {isNew && <span className={cn(BADGE, BADGE_TONE.info)}>Nuovo</span>}
        <span className={cn(BADGE, BADGE_TONE.alarm)}>{alert.text}</span>
        {/* The event's other alerts: one row per event, the rest said here. */}
        {also.map((text) => <span key={text} className={cn(BADGE, BADGE_TONE.warn)}>{text}</span>)}
        {event.peremptory && <span className={cn(BADGE, BADGE_TONE.warn)}>Perentorio</span>}
        <span className={META}>
          <span className="sr-only">Data: </span>
          {alert.effectiveDate ? `${formatDateForDisplay(alert.effectiveDate)}${event.time ? ` ore ${event.time}` : ''}` : 'Senza data'}
        </span>
        <PracticeLink code={event.practice} className="max-w-60 text-xs text-slate-600 dark:text-slate-400" />
        {alert.registers.length > 0 && <span className={META}>{alert.registers.map((register) => register.name).join(', ')}</span>}
        {alert.snoozedUntil && <span className={META}>Rimandato fino alle {at(alert.snoozedUntil)}</span>}
      </span>
      {alert.snooze.latest ? (
        <MenuButton
          label={`Rimanda: ${event.code}`}
          triggerClassName={cn(buttonClassName('secondary'), 'gap-2', busy && 'pointer-events-none opacity-60')}
          items={snoozeChoices(alert.snooze.latest, Date.now()).map((choice) => ({ label: choice.label, onSelect: () => void snooze(snoozeUntil(choice.minutes, alert.snooze.latest as string, Date.now())) }))}
        >
          <Clock size={16} aria-hidden /> Rimanda
        </MenuButton>
      ) : (
        <span className={cn(META, 'flex items-center px-1 sm:min-h-11')}>Non si può rimandare</span>
      )}
    </li>
  );
}
