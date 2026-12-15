import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { CONTROL_RADIUS, PILL_RADIUS } from '../../ui/controlStyles';
import { dayBlockParts, termDayLong, termOf, type Term, type TermTone } from './term';

/**
 * The tones of a term, in the highlighters' own inks (Pietra's `--hl-*`): no colour of its own. In the dark Pietra turns
 * the highlighters over (a dark ground, a light ink), so the ink there is the state colour and the ground a veil of the
 * highlighter's.
 */
const TONE: Record<TermTone, string> = {
  overdue: 'bg-[hsl(var(--hl-red-bg)/0.6)] text-[hsl(var(--hl-red-fg))] dark:bg-[hsl(var(--hl-red-bg)/0.4)] dark:text-destructive',
  near: 'bg-[hsl(var(--hl-yellow-bg)/0.55)] text-[hsl(var(--hl-yellow-fg))] dark:bg-[hsl(var(--hl-yellow-bg)/0.38)] dark:text-warning',
  done: 'bg-[hsl(var(--hl-green-bg)/0.6)] text-[hsl(var(--hl-green-fg))] dark:bg-[hsl(var(--hl-green-bg)/0.45)] dark:text-success',
  later: 'bg-ink-200/60 text-ink-600 dark:bg-ink-800/60 dark:text-ink-400',
  none: 'bg-ink-200/60 text-ink-600 dark:bg-ink-800/60 dark:text-ink-400',
};

const CHIP = cn('inline-flex min-h-[22px] items-center gap-1.5 whitespace-nowrap px-2.5 font-sans text-xs font-semibold leading-none tabular-nums', PILL_RADIUS);

/**
 * A small label in one of the term's tones, for what is said beside a term in the same voice: a practice's state
 * («Attiva» in the green of a term kept). The words say it; the tone only repeats it.
 */
export function ToneChip({ tone, children, className }: { tone: TermTone; children: ReactNode; className?: string }) {
  return <span data-tone={tone} className={cn(CHIP, TONE[tone], className)}>{children}</span>;
}

/**
 * How far a term is, said in days: «scaduto da 3 giorni», «oggi», «domani», «tra 23 giorni», «nessun termine»; a term
 * kept says «fatto». One look in the list of practices, on a practice's page and in the Agenda (R10). The day in full is
 * its title; the tone is never the only sign, the words say it.
 */
export function TermChip({ day, today, done = false, term, className }: { day?: string | null; today: string; done?: boolean; term?: Term; className?: string }) {
  if (done) {
    return (
      <span data-term="done" className={cn(CHIP, TONE.done, className)}>
        <Check size={12} strokeWidth={2.5} aria-hidden />
        fatto
      </span>
    );
  }
  const shown = term ?? termOf(day, today);
  return (
    <span data-term={shown.tone} title={day ? termDayLong(day) : undefined} className={cn(CHIP, TONE[shown.tone], className)}>
      {shown.text}
    </span>
  );
}

const BLOCK_EDGE: Record<TermTone, string> = {
  overdue: 'border-[color-mix(in_oklab,hsl(var(--hl-red-fg))_45%,transparent)] dark:border-[color-mix(in_oklab,var(--color-destructive)_45%,transparent)]',
  near: 'border-[color-mix(in_oklab,hsl(var(--hl-yellow-fg))_50%,transparent)] dark:border-[color-mix(in_oklab,var(--color-warning)_50%,transparent)]',
  later: 'border-ink-300 dark:border-ink-700',
  done: 'border-ink-300 dark:border-ink-700',
  none: 'border-dashed border-ink-300 dark:border-ink-700',
};

/**
 * The day a practice is waiting for, as a small block: the date in the reader's serif over the month. Its edge takes the
 * term's tone and the date turns red once past; with no day it is a dashed, empty block. Decoration: the row says the
 * day in words beside it.
 */
export function DayBlock({ day, today, className }: { day: string | null | undefined; today: string; className?: string }) {
  const tone = termOf(day, today).tone;
  const parts = day ? dayBlockParts(day) : null;
  return (
    <span
      aria-hidden
      data-day-block={tone}
      className={cn(
        'grid size-[3.1rem] shrink-0 content-center justify-items-center border md:size-[3.6rem]',
        CONTROL_RADIUS,
        parts ? 'bg-card shadow-xs' : 'bg-transparent',
        BLOCK_EDGE[tone],
        className,
      )}
    >
      {parts ? (
        <>
          <b className={cn('font-serif text-[22px] font-medium leading-[22px] lining-nums md:text-2xl md:leading-6', tone === 'overdue' ? 'text-[hsl(var(--hl-red-fg))] dark:text-destructive' : 'text-ink-900 dark:text-ink-50')}>{parts.date}</b>
          <span className="text-[11px] font-semibold uppercase leading-[13px] tracking-[0.09em] text-ink-500 dark:text-ink-400">{parts.month}</span>
        </>
      ) : (
        <b className="font-serif text-lg font-medium text-ink-500 dark:text-ink-400">—</b>
      )}
    </span>
  );
}
