import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import type { WorkEvent } from '../../../types/work';
import { countdown } from '../planner/taskDates';
import { PracticeLink } from './PracticeLink';
import { WorkCode } from './WorkCode';
import { EVENT_STATUS_LABEL, EVENT_TYPE_LABEL } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE, EVENT_ROW, EVENT_ROW_BUTTON, META, ROW_LINK } from './workStyles';
import { openWorkEvent } from './workStore';

/**
 * One event in a list (`<ul>`): code, kind, the date it counts on and its signs — «Calcolata dalla regola …» for a date a
 * rule gave, «Regola non convalidata», the server's marks («La data si è spostata per un sabato…»), the alarm — with the
 * practice's code as a link to its card. The title opens the event's sheet (`openWorkEvent`). `today` is the server's day.
 * It reads the event; it names nothing in a toast or a log (a title may be a client's).
 */
export function WorkEventRow({ event, today, showPractice = true }: { event: WorkEvent; today: string; showPractice?: boolean }) {
  const day = event.effectiveDate;
  const count = day && event.open ? countdown(day, today) : null;
  const computed = event.rule !== null && event.computedDate !== null && event.manualOverride === null;
  // `rule-unvalidated` is said once, from `ruleValidated`.
  const marks = event.marks.filter((mark) => mark.code !== 'rule-unvalidated');
  // «Scaduto» says what the count already says.
  const alarm = event.alarm?.code === 'overdue' ? null : event.alarm;
  const tasks = event.open ? event.openTasks.length : 0;
  const signs = event.peremptory || computed || event.ruleValidated === false || marks.length > 0 || alarm || tasks > 0;
  return (
    <li className={EVENT_ROW} data-event={event.code}>
      <div className="min-w-0 flex-1 basis-60">
        <Button
          variant="quiet"
          size="lg"
          onClick={() => openWorkEvent(event.code)}
          className={cn(EVENT_ROW_BUTTON, 'h-auto min-h-11 w-full min-w-0 flex-col items-start justify-center gap-0 px-1 text-left')}
        >
          <span className="flex items-baseline gap-2">
            <WorkCode code={event.code} />
            <span className="text-xs text-slate-600 dark:text-slate-400">{EVENT_TYPE_LABEL[event.type]}</span>
          </span>
          <span className="text-sm font-medium text-ink-900 dark:text-ink-50">{event.title}</span>
        </Button>
        {signs && (
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 pb-1">
            {event.peremptory && <span className={cn(BADGE, BADGE_TONE.warn)}>Perentorio</span>}
            {computed && <span className={cn(BADGE, BADGE_TONE.info)}>Calcolata dalla regola {event.rule}</span>}
            {event.ruleValidated === false && <span className={cn(BADGE, BADGE_TONE.warn)}>Regola non convalidata</span>}
            {marks.map((mark) => (
              <span key={mark.code} className={cn(BADGE, BADGE_TONE.warn)}>{mark.text}</span>
            ))}
            {alarm && <span className={cn(BADGE, BADGE_TONE.alarm)}>{alarm.text}</span>}
            {/* The tasks the core made from this event: its own, listed nowhere else on the Agenda. */}
            {tasks > 0 && <span className={cn(BADGE, BADGE_TONE.info)}>{tasks === 1 ? '1 compito collegato' : `${tasks} compiti collegati`}</span>}
          </span>
        )}
      </div>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1 px-1 sm:min-h-11 sm:px-0">
        <span className={META}>
          <span className="sr-only">Data: </span>
          {day ? `${formatDateForDisplay(day)}${event.time ? ` ore ${event.time}` : ''}` : 'Senza data'}
        </span>
        {count && <span className={cn(COUNT_PILL, DEADLINE_TONE[count.tone])}>{count.text}</span>}
        {!event.open && <span className={META}>{EVENT_STATUS_LABEL[event.status]}</span>}
      </span>
      {showPractice && <PracticeLink code={event.practice} className={cn(ROW_LINK, 'max-w-60 justify-start')} />}
    </li>
  );
}
