import { cn } from '../../../lib/utils';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import type { DossierPractice } from './practiceIndex';
import { MUTED } from './WorkRegisterParts';
import { COUNT_PILL, DEADLINE_TONE } from './workStyles';

/**
 * The practice's next open event with its count («11/03/2027 · Memoria integrativa n. 1», «mancano 88 giorni»), or
 * «Nessun evento in arrivo» (or «Senza data · …» for an open event with no date and nothing dated to come); nothing while the events are not read, never «none» of what was not read.
 */
export function PracticeNextEvent({ entry, today, eventsRead, className }: { entry: DossierPractice; today: string; eventsRead: boolean; className?: string }) {
  const { next } = entry;
  if (!eventsRead) return null;
  if (!next) return <span className={cn('text-sm', MUTED, className)}>Nessun evento in arrivo</span>;
  // An open event with no date and nothing dated before it: said with its words, and no count (there is no day to count to).
  if (!next.effectiveDate) {
    return (
      <span className={cn('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-800 dark:text-slate-200', className)}>
        <span className="sr-only">Prossimo evento: </span>
        <span className="min-w-0 truncate">Senza data · {next.title}</span>
      </span>
    );
  }
  const count = today ? countdown(next.effectiveDate, today) : null;
  return (
    <span className={cn('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-800 dark:text-slate-200', className)}>
      <span className="sr-only">Prossimo evento: </span>
      <span className="min-w-0 truncate">{formatDateForDisplay(next.effectiveDate)} · {next.title}</span>
      {count && <span className={cn(COUNT_PILL, 'shrink-0 whitespace-nowrap', DEADLINE_TONE[count.tone])}>{count.text}</span>}
    </span>
  );
}
