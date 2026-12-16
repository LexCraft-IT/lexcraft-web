import { cn } from '../../../../lib/utils';
import { counterWords, type CharacterLimit, type CounterTone } from './characterCount';

// The highlighters' own inks, as a term's tones (`TermChip`): amber near the limit, red over it. The reference line is
// grey: with no value of the case the app does not say whether the limit binds.
const FILL: Record<CounterTone, string> = {
  plain: 'bg-ink-900 dark:bg-ink-50',
  near: 'bg-[hsl(var(--hl-yellow-fg))] dark:bg-warning',
  over: 'bg-[hsl(var(--hl-red-fg))] dark:bg-destructive',
  reference: 'bg-ink-400 dark:bg-ink-500',
  off: '',
};

/**
 * The editor's counter against the limit of D.M. 110/2023 (G-819): the characters written, spaces left out, of the
 * limit of the kind of act, with the decree and what the count leaves to the lawyer said beside the number. It draws
 * nothing until both data are there (`count` from the engine, `limit` from the server), and it never blocks anything:
 * over the limit it says so and points to art. 5. Its place is the right end of `EditorBar` (`counter`).
 */
export function CharacterCounter({ count, limit, className }: { count: number | null | undefined; limit: CharacterLimit | null | undefined; className?: string }) {
  const words = counterWords(count, limit);
  if (!words) return null;
  return (
    <div
      data-character-counter
      data-tone={words.tone}
      role="group"
      aria-label="Lunghezza dell’atto"
      title={words.title}
      className={cn('flex min-w-0 flex-col gap-0.5 py-1 font-sans text-[13px]/[18px] tabular-nums text-ink-600 dark:text-ink-400 md:items-end', className)}
    >
      <span className="inline-flex items-center gap-2 whitespace-nowrap">
        {words.full !== null && (
          <span aria-hidden className="block h-1 w-[84px] overflow-hidden rounded-[2px] bg-ink-200 dark:bg-ink-800">
            <span data-counter-fill className={cn('block h-full rounded-[2px]', FILL[words.tone])} style={{ width: `${words.full}%` }} />
          </span>
        )}
        <span>
          <b className={cn('font-semibold', words.tone === 'over' ? 'text-[hsl(var(--hl-red-fg))] dark:text-destructive' : 'text-ink-900 dark:text-ink-50')}>{words.count}</b>
          {words.after}
        </span>
      </span>
      <span className="text-xs/4 md:max-w-md md:text-right">{words.notes.join(' · ')}</span>
      {/* Said when the tone turns, not at every letter: the sentence has no count in it. */}
      <span role="status" className="sr-only">{words.said}</span>
    </div>
  );
}
