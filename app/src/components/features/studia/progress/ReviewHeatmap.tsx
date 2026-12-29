import { cn } from '../../../../lib/utils';

export interface ReviewDay {
  /** ISO date, yyyy-mm-dd. */
  date: string;
  /** Cards reviewed that day. */
  count: number;
}

/**
 * Review activity as a week-by-week heatmap (proposal inspired by the dashboard heatmaps
 * of MC2 UI, reimplemented from scratch for LexCraft: no MC2 code, whose licence is not
 * stated on its site). Pietra ink steps only, no colour scale and no judgement: a day is
 * darker the more cards were reviewed, nothing is «good» or «bad». The grid is decoration;
 * the same facts are announced in words for assistive technology.
 */
export function ReviewHeatmap({ days, className }: { days: ReviewDay[]; className?: string }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const active = days.filter((d) => d.count > 0).length;
  const level = (count: number) =>
    count === 0
      ? 'bg-slate-100 dark:bg-slate-800'
      : count / max < 0.34
        ? 'bg-slate-300 dark:bg-slate-600'
        : count / max < 0.67
          ? 'bg-slate-500 dark:bg-slate-400'
          : 'bg-slate-900 dark:bg-slate-50';
  return (
    <figure className={cn('space-y-2', className)}>
      <div aria-hidden className="grid w-fit grid-flow-col grid-rows-7 gap-1">
        {days.map((day) => (
          <span key={day.date} title={`${day.date}: ${day.count}`} className={cn('h-3 w-3 rounded-sm', level(day.count))} />
        ))}
      </div>
      <figcaption className="text-xs text-slate-600 dark:text-slate-400">
        {total} schede ripassate in {active} {active === 1 ? 'giorno' : 'giorni'} su {days.length}.
      </figcaption>
      <span className="sr-only">
        Attività di ripasso: {days.map((d) => `${d.date}, ${d.count} schede`).join('; ')}.
      </span>
    </figure>
  );
}
