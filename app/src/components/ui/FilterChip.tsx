import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';
import { DISABLED, FOCUS_RING } from '../../constants/interactions';
import { PILL_RADIUS } from './controlStyles';

export interface FilterChipProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-pressed' | 'type'> {
  /** Whether the filter is on: said by `aria-pressed`, by the ink ground and by the check, never by colour alone. */
  pressed: boolean;
  /** How many rows the filter keeps, after its words. */
  count?: number;
  children: ReactNode;
}

const OFF = 'border-ink-300 bg-transparent text-ink-600 hover:border-ink-600 hover:text-ink-900 dark:border-ink-700 dark:text-ink-400 dark:hover:border-ink-400 dark:hover:text-ink-50';
const ON = 'border-inv bg-inv text-inv-ink';

/** A row of filters: they wrap, 6 px apart. Name it with `role="group"` and an `aria-label`. */
export const FILTER_CHIP_ROW = 'flex flex-wrap items-center gap-1.5';

/**
 * A switch among filters (rifinitura 2, §4.2): off it is an outline, on it is ink with a check, so a row of them says at
 * a glance which are chosen (C5: every court a black pill, whatever its state). One at a time or several, as the row
 * that holds it decides: it only says `aria-pressed` and calls `onClick`. 44 px to touch on a phone, 28 from `md`.
 */
export const FilterChip = forwardRef<HTMLButtonElement, FilterChipProps>(({ pressed, count, children, className, ...props }, ref) => (
  <button
    // The caller's attributes first: `type` and `aria-pressed` are the chip's own, whatever is spread in.
    {...props}
    ref={ref}
    type="button"
    aria-pressed={pressed}
    className={cn(
      'inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap border px-3 font-sans text-xs font-medium md:min-h-7',
      'transition-colors duration-(--dur-press) ease-out',
      PILL_RADIUS,
      pressed ? ON : OFF,
      FOCUS_RING,
      DISABLED,
      className,
    )}
  >
    {pressed && <Check size={12} strokeWidth={2.5} aria-hidden data-filter-check />}
    {children}
    {count !== undefined && (
      <span data-filter-count className="text-[11px] tabular-nums opacity-80">
        <span className="sr-only">, </span>
        {/* «12.345», as an Italian count is written */}
        {count.toLocaleString('it-IT')}
      </span>
    )}
  </button>
));
FilterChip.displayName = 'FilterChip';
