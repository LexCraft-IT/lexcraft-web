import { cn } from '../../../lib/utils';
import { formatDateForDisplay } from '../../../utils/dateUtils';
import { countdown } from '../planner/taskDates';
import type { DossierPractice } from './practiceIndex';
import { WorkCode } from './WorkCode';
import { MUTED } from './WorkRegisterParts';
import { PRACTICE_STATUS_LABEL } from './workLabels';
import { BADGE, BADGE_TONE, COUNT_PILL, DEADLINE_TONE } from './workStyles';

/**
 * The practice's head on its dossier's card in «Pratiche» (W7): code, state and alarm over the title. A dossier with no
 * practice has no such line, so the two no longer look the same.
 */
export function PracticeCardHead({ entry }: { entry: DossierPractice }) {
  const { practice, alarm } = entry;
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
      <WorkCode code={practice.code} />
      <span className={cn('text-xs', MUTED)}>{PRACTICE_STATUS_LABEL[practice.status]}</span>
      {alarm && practice.status !== 'closed' && <span className={cn(BADGE, BADGE_TONE.alarm)}>Avviso</span>}
    </span>
  );
}

/**
 * The practice's next open event with its count («11/03/2027 · Memoria integrativa n. 1», «mancano 88 giorni»), or
 * «Nessun evento in arrivo»; nothing while the events are not read, never «none» of what was not read.
 */
export function PracticeNextEvent({ entry, today, eventsRead, className }: { entry: DossierPractice; today: string; eventsRead: boolean; className?: string }) {
  const { next } = entry;
  if (!eventsRead) return null;
  if (!next?.effectiveDate) return <span className={cn('text-sm', MUTED, className)}>Nessun evento in arrivo</span>;
  const count = today ? countdown(next.effectiveDate, today) : null;
  return (
    <span className={cn('flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-800 dark:text-slate-200', className)}>
      <span className="sr-only">Prossimo evento: </span>
      <span className="min-w-0 truncate">{formatDateForDisplay(next.effectiveDate)} · {next.title}</span>
      {count && <span className={cn(COUNT_PILL, 'shrink-0 whitespace-nowrap', DEADLINE_TONE[count.tone])}>{count.text}</span>}
    </span>
  );
}
