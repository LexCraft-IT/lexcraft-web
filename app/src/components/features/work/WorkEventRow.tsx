import { Fragment, type ReactNode } from 'react';
import { Flag, User } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { FOCUS_RING } from '../../../constants/interactions';
import type { WorkEvent } from '../../../types/work';
import { PRIORITY_LABEL } from '../planner/taskDates';
import { PRIORITY_FLAG, PRIORITY_TEXT } from '../planner/plannerStyles';
import { memberLabel } from './useWorkMembers';
import { answering } from './useWorkAgenda';
import { PracticeLink } from './PracticeLink';
import { termDay, termTime } from './term';
import { TermChip } from './TermChip';
import { useRuleReference } from './useRuleReference';
import { WorkCode } from './WorkCode';
import { EVENT_STATUS_LABEL, EVENT_TYPE_LABEL } from './workLabels';
import { BADGE_TONE, QUADRO_SECOND } from './workStyles';
import { openWorkEvent } from './workStore';

/**
 * One event in a list (`<ul>`), the same row wherever Work lists events — the Agenda, a practice's «Quadro», a
 * proceeding, the acts (rifinitura 2: the same thing has the same look). Three columns from `sm`: the day it counts on,
 * with its year when it is not this one and a hearing's time under it; its name in the reader's serif over one quiet
 * line; how far it is (`TermChip`, R10: red once past, amber within seven days, plain beyond). The quiet line says its
 * code and kind, the practice by its name (a link to its page, unless `showPractice` is false), the norm of the rule
 * that computed its date (`WorkRule.reference`, else the rule's code), then what asks for a look: «perentorio», a rule
 * not validated, the server's marks («La data si è spostata per un sabato…»), an alarm that is not «overdue» (the count
 * says that), the tasks the core made from it, its priority and who answers for it. A closed event is struck through,
 * says «fatto» and how it was closed. The name opens the event's sheet (`openWorkEvent`). `today` is the server's day.
 * It reads the event; it names nothing in a toast or a log (a title may be a client's).
 */
export function WorkEventRow({ event, today, showPractice = true }: { event: WorkEvent; today: string; showPractice?: boolean }) {
  const day = event.effectiveDate;
  const time = termTime(event.time);
  const computed = event.rule !== null && event.computedDate !== null && event.manualOverride === null;
  const reference = useRuleReference(computed ? event.rule : null);
  // `rule-unvalidated` is said once, from `ruleValidated`.
  const marks = event.marks.filter((mark) => mark.code !== 'rule-unvalidated');
  // «Scaduto» says what the count already says.
  const alarm = event.alarm?.code === 'overdue' ? null : event.alarm;
  const tasks = event.open ? event.openTasks.length : 0;
  // The impegno's priority (a hearing is born urgent) and who answers for it, as a task's row says them.
  const priority = event.impegno && event.impegno.priority < 4 ? (event.impegno.priority as 1 | 2 | 3) : null;
  const responsible = memberLabel(answering(event));
  const parts: ReactNode[] = [
    <span key="kind" className="whitespace-nowrap"><WorkCode code={event.code} /> {EVENT_TYPE_LABEL[event.type]}</span>,
    showPractice && <PracticeLink key="practice" code={event.practice} className="text-ink-600 dark:text-ink-400" />,
    computed && <span key="rule">{reference ?? `regola ${event.rule}`}</span>,
    event.peremptory && <span key="peremptory" className={BADGE_TONE.warn}>perentorio</span>,
    event.ruleValidated === false && <span key="unvalidated" className={BADGE_TONE.warn}>regola non convalidata</span>,
    ...marks.map((mark) => <span key={mark.code} className={BADGE_TONE.warn}>{mark.text}</span>),
    alarm && <span key="alarm" className={BADGE_TONE.alarm}>{alarm.text}</span>,
    // The tasks the core made from this event: its own, listed nowhere else on the Agenda.
    tasks > 0 && <span key="tasks">{tasks === 1 ? '1 compito collegato' : `${tasks} compiti collegati`}</span>,
    priority !== null && (
      <span key="priority" className={cn('inline-flex items-center gap-1 font-semibold', PRIORITY_TEXT[priority])}>
        <Flag size={12} aria-hidden className={cn('shrink-0', PRIORITY_FLAG[priority])} />
        {priority === 1 ? 'urgente' : `priorità ${PRIORITY_LABEL[priority].toLowerCase()}`}
      </span>
    ),
    responsible && (
      <span key="responsible" className="inline-flex items-center gap-1">
        <User size={12} aria-hidden />
        <span className="sr-only">Responsabile: </span>
        {responsible}
      </span>
    ),
    // How it was closed, when it is not plainly «done» (the chip's word).
    !event.open && event.status !== 'done' && <span key="status">{EVENT_STATUS_LABEL[event.status].toLowerCase()}</span>,
  ].filter(Boolean);
  return (
    <li
      data-event={event.code}
      className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3.5 gap-y-0.5 border-b border-ink-200 py-2.5 sm:grid-cols-[7.25rem_minmax(0,1fr)_auto] dark:border-ink-800"
    >
      {/* The day, with its year when it is not this one; a hearing's time under it from `sm`, beside it on a phone. */}
      <time dateTime={day ?? undefined} className="text-[13px]/[18px] font-medium tabular-nums text-ink-600 dark:text-ink-400">
        <span className="sr-only">Data: </span>
        <span className="whitespace-nowrap">{day ? termDay(day, today) : 'senza data'}</span>
        {time && <span className="whitespace-nowrap font-normal max-sm:before:content-[',_'] sm:block">ore {time}</span>}
      </time>
      <div className="min-w-0 max-sm:order-last max-sm:col-span-2">
        {/* bare-button: the event's own name, in the list's serif; it opens the event's sheet. */}
        <button
          type="button"
          onClick={() => openWorkEvent(event.code)}
          className={cn(
            'rounded-sm text-left font-serif text-lg/[23px] underline decoration-transparent underline-offset-4 transition-colors duration-(--dur-press) ease-out hover:decoration-ink-400',
            event.open ? 'text-ink-900 dark:text-ink-50' : 'text-ink-600 line-through decoration-ink-300 dark:text-ink-400 dark:decoration-ink-700',
            FOCUS_RING,
          )}
        >
          {event.title}
        </button>
        <p className={cn('flex flex-wrap items-baseline gap-x-1.5', QUADRO_SECOND)}>
          {parts.map((part, index) => (
            // The dots are drawn, not read: a screen reader hears the parts one after the other.
            <Fragment key={index}>{index > 0 && <span aria-hidden>·</span>}{part}</Fragment>
          ))}
        </p>
      </div>
      {event.open ? (day ? <TermChip day={day} today={today} /> : <span className={QUADRO_SECOND}>da fissare</span>) : <TermChip today={today} done />}
    </li>
  );
}
