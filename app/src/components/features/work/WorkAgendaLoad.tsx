import { Button } from '../../ui/Button';
import { Skeleton } from '../../ui/Skeleton';
import type { WorkEvent } from '../../../types/work';
import { WorkEventRow } from './WorkEventRow';

/** The first read on its way: rows held at their size, said once to a screen reader. */
export function WorkLoading() {
  return (
    <div role="status" className="grid gap-2">
      <span className="sr-only">Caricamento in corso</span>
      {[0, 1, 2].map((i) => <Skeleton key={i} variant="text" className="h-10 w-full" />)}
    </div>
  );
}

/** A read that failed, with «Riprova». */
export function WorkReadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
      <p>Non riesco a leggere i dati.</p>
      <Button variant="secondary" onClick={onRetry}>Riprova</Button>
    </div>
  );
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
      <h3 id={headingId} className="border-b border-slate-300 py-2 font-serif text-lg font-medium text-ink-900 dark:border-slate-700 dark:text-ink-50">
        {heading}
        <span className="ml-2 font-sans text-sm font-normal text-slate-600 dark:text-slate-400">
          <span className="sr-only">, </span>{count}<span className="sr-only">{count === 1 ? ' evento' : ' eventi'}</span>
        </span>
      </h3>
      {children}
    </section>
  );
}
