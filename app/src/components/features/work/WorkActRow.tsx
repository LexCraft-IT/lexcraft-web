import { Link } from 'react-router-dom';
import { Folder } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import type { WorkEvent } from '../../../types/work';
import { countdown } from '../planner/taskDates';
import type { PracticeIdentity } from './usePracticeNames';
import { EVENT_STATUS_LABEL, WORK_PATH } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE, EVENT_ROW, EVENT_ROW_BUTTON, META } from './workStyles';
import { openWorkEvent } from './workStore';

/**
 * One act to prepare or to file (`/work/depositi`): what it is (its title opens the event's sheet), the date it counts
 * on with its count, its state, and — the link the view is about — the practice it belongs to, by its real name, to
 * the practice's page. Never the practice's code: that is the page's own label.
 */
export function WorkActRow({ event, today, practice }: { event: WorkEvent; today: string; practice: PracticeIdentity }) {
  const day = event.effectiveDate;
  const count = day && event.open ? countdown(day, today) : null;
  const alarm = event.alarm?.code === 'overdue' ? null : event.alarm;
  return (
    <li className={EVENT_ROW} data-event={event.code}>
      <div className="min-w-0 flex-1 basis-60">
        <Button
          variant="quiet"
          size="lg"
          onClick={() => openWorkEvent(event.code)}
          className={cn(EVENT_ROW_BUTTON, 'h-auto min-h-11 w-full min-w-0 flex-col items-start justify-center gap-0 px-1 text-left')}
        >
          <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{event.title}</span>
          <span className={cn('flex flex-wrap items-baseline gap-x-2 text-xs font-normal', META)}>
            {EVENT_STATUS_LABEL[event.status]}
            {event.peremptory && <span className={cn(BADGE, BADGE_TONE.warn)}>Perentorio</span>}
            {alarm && <span className={cn(BADGE, BADGE_TONE.alarm)}>{alarm.text}</span>}
          </span>
        </Button>
        <p className="px-1 pb-1">
          {practice.dossierId ? (
            <Link
              to={WORK_PATH.practiceInDossier(practice.dossierId)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-sm text-ink-900 underline decoration-ink-300 underline-offset-2 hover:decoration-current dark:text-ink-50 dark:decoration-ink-600"
            >
              <Folder size={14} aria-hidden className="shrink-0" />
              <span className="sr-only">Pratica: </span>
              {practice.name}
            </Link>
          ) : (
            <span className={cn('inline-flex min-h-11 items-center gap-1.5 text-sm', META)}>
              <Folder size={14} aria-hidden className="shrink-0" />
              <span className="sr-only">Pratica: </span>
              {practice.name}
            </span>
          )}
        </p>
      </div>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 sm:min-h-11 sm:px-0">
        <span className={META}>
          <span className="sr-only">Data: </span>
          {day ? `${formatDateForDisplay(day)}${event.time ? ` ore ${event.time}` : ''}` : 'Senza data'}
        </span>
        {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
      </span>
    </li>
  );
}
