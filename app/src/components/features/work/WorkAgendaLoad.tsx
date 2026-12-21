import { Skeleton } from '../../ui/Skeleton';
import type { WorkEvent } from '../../../types/work';
import { WorkEventRow } from './WorkEventRow';
import { ReadError } from './WorkRegisterParts';

/** The first read on its way: rows held at their size, said once to a screen reader. */
export function WorkLoading() {
  return (
    <div role="status" className="grid gap-2">
      <span className="sr-only">Caricamento in corso</span>
      {[0, 1, 2].map((i) => <Skeleton key={i} variant="text" className="h-10 w-full" />)}
    </div>
  );
}

/** A read that failed, with «Riprova»: the one look and the one announcement of every read error in Work. */
export function WorkReadError({ onRetry }: { onRetry: () => void }) {
  return <ReadError what="i dati" onRetry={onRetry} />;
}

/** A named list of event rows. */
export function WorkEventList({ label, events, today, showPractice = true }: { label: string; events: WorkEvent[]; today: string; showPractice?: boolean }) {
  return (
    <ul aria-label={label}>
      {events.map((event) => <WorkEventRow key={event.code} event={event} today={today} showPractice={showPractice} />)}
    </ul>
  );
}

/** A heading over a block of rows, with its count. */
export function WorkBlock({ id, heading, count, children }: { id?: string; heading: string; count: number; children: React.ReactNode }) {
  const headingId = `work-block-${id ?? heading}`;
  return (
    <section id={id} aria-labelledby={headingId} className="min-w-0">
      <h3 id={headingId} className="border-b border-slate-300 py-2 text-base font-semibold text-ink-900 dark:border-slate-700 dark:text-ink-50">
        {heading}
        <span className="ml-2 font-sans text-sm font-normal text-slate-600 dark:text-slate-400">
          <span className="sr-only">, </span>{count}<span className="sr-only">{count === 1 ? ' evento' : ' eventi'}</span>
        </span>
      </h3>
      {children}
    </section>
  );
}
