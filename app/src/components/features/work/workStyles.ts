import { cn } from '../../../lib/utils';
import { buttonClassName } from '../../ui/buttonStyles';
import { DEADLINE_TONE, META } from '../planner/plannerStyles';

/**
 * Work's classes, the planner's tokens (`plannerStyles.ts`) reused: a row's quiet signs, the deadline tones, the 44 px
 * controls. No text under 11 px; a control is 44 px at every width (`Button`, `buttonClassName`).
 */
export { DEADLINE_TONE, META };

/** The deadline count, bordered as the planner's row draws it. */
export const COUNT_PILL = 'inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-xs font-semibold';

/** A quiet sign on a row (a rule, a mark, an alarm): plain 12 px text like the planner's, a colour only for what needs a look. */
export const BADGE = 'inline-flex items-center gap-1 text-xs';

export const BADGE_TONE = {
  info: 'text-slate-600 dark:text-slate-400',
  warn: 'font-medium text-amber-800 dark:text-amber-300',
  alarm: 'font-medium text-red-800 dark:text-red-300',
} as const;

/** A link in a row (a practice's code): a quiet button's look, 44 px. */
export const ROW_LINK = cn(buttonClassName('quiet', 'lg'), 'min-w-11 px-2');

/** One row of a list of events. */
export const EVENT_ROW = cn('flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-slate-200 py-2 dark:border-slate-800');

/** The code of a practice, a proceeding or an event: the body font (the planner never uses monospace), tabular figures, so a column of them lines up. */
export const CODE_TEXT = 'font-sans text-xs tabular-nums text-slate-600 dark:text-slate-400';
