import { Link } from 'react-router-dom';
import type { Dossier } from '../../../types';
import { cn } from '../../../lib/utils';
import { countsParts } from '../dossier/dossierLayout';
import { DayBlock, TermChip } from './TermChip';
import { termDay, termTime } from './term';
import { practiceParties } from './practiceIndex';
import { proceedingLine, type PracticeDeadline } from './practiceDeadlines';
import { PRACTICE_STATUS_LABEL, WORK_PATH } from './workLabels';

interface Props {
  /** The dossiers to list, already filtered and ordered. */
  dossiers: Dossier[];
  /** Dossier id → its Work practice, with what it waits for first. */
  practices: ReadonlyMap<string, PracticeDeadline>;
  /** The server's day. */
  today: string;
  /** False while the events are not read: a row then says nothing of a term, never «nessun termine» of what was not read. */
  ready: boolean;
  /** The list's name, which says its order («Pratiche, dalla scadenza più vicina»). */
  label: string;
}

// One row, a link (R8): the day in a block, the name with the practice's line, what there is to do and when, how far it
// is. Four columns from `md`; on a phone the block and, beside it, the three in a column.
const ROW = cn(
  'grid grid-cols-[3.1rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1.5 border-b border-ink-200 py-3.5 dark:border-ink-800',
  'md:grid-cols-[4.4rem_minmax(0,1.3fr)_minmax(0,1fr)_9.5rem] md:items-center md:gap-x-5 md:pr-2',
  // The pointer's veil comes in from the left edge, so the day's block is never boxed by it.
  'transition-colors duration-(--dur-press) ease-out',
  'hover:bg-linear-to-r hover:from-transparent hover:via-ink-200/60 hover:via-8% hover:to-ink-200/60 dark:hover:via-ink-800/60 dark:hover:to-ink-800/60',
);
const SECOND = 'text-[13px]/[18px] text-ink-500 dark:text-ink-400';

/**
 * The practices as a list that says what expires (R8, G-815; W7): the next term's day in large, the thing to do, how
 * far it is. A dossier that is not a Work practice keeps its row, with what it holds and no term. The order and the
 * filters are the page's (`DossierListView`).
 */
export function PracticeDeadlineList({ dossiers, practices, today, ready, label }: Props) {
  return (
    <ul aria-label={label} className="border-t border-ink-300 dark:border-ink-700">
      {dossiers.map((dossier) => {
        const entry = practices.get(dossier.id);
        const closed = entry?.practice.status === 'closed';
        const due = closed ? null : (entry?.due ?? null);
        // The practice's line: its state when it is not «Attiva», then its matter, court and R.G.; with no proceeding to
        // say them, its parties. A dossier that is no practice says what it holds.
        const matter = entry ? proceedingLine(entry.proceeding) : [];
        const line = entry
          ? [entry.practice.status === 'active' ? '' : PRACTICE_STATUS_LABEL[entry.practice.status], ...(matter.length > 0 ? matter : [practiceParties(entry, dossier.title)])].filter(Boolean)
          : countsParts(dossier.items);
        const time = termTime(due?.time);
        return (
          <li key={dossier.id}>
            <Link to={entry ? WORK_PATH.practiceInDossier(dossier.id) : `/pratiche?dossier=${encodeURIComponent(dossier.id)}`} data-deadline-row={entry?.practice.code ?? ''} className={ROW}>
              <DayBlock day={ready ? due?.day : null} today={today} />
              <span className="min-w-0">
                <span data-practice-name className="block font-serif text-lg/[23px] text-ink-900 [overflow-wrap:anywhere] md:text-xl/[25px] dark:text-ink-50">{dossier.title}</span>
                <span className={cn('mt-px block', SECOND)}>
                  {entry && <b className="font-semibold tabular-nums text-ink-600 dark:text-ink-400">{entry.practice.code}</b>}
                  {line.map((part, index) => <span key={part}>{entry || index > 0 ? ' · ' : ''}{part}</span>)}
                </span>
              </span>
              {entry && ready ? (
                <>
                  <span className="min-w-0 text-sm/[19px] text-ink-900 max-md:col-start-2 dark:text-ink-50">
                    {due ? (
                      <>
                        <span className="sr-only">Prossima scadenza: </span>
                        {due.title}{time && `, ore ${time}`}
                        <small className={cn('block', SECOND)}>{termDay(due.day, today)}{due.reference && ` · ${due.reference}`}</small>
                      </>
                    ) : closed ? (
                      <span className="text-ink-600 dark:text-ink-400">Pratica chiusa</span>
                    ) : (
                      <>
                        Nessun evento in arrivo
                        <small className={cn('block', SECOND)}>Aggiungi un procedimento o un compito</small>
                      </>
                    )}
                  </span>
                  {!closed && <TermChip day={due?.day} today={today} className="max-md:col-start-2 max-md:justify-self-start md:justify-self-end" />}
                </>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
