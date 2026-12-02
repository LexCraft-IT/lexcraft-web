import { cn } from '../../../lib/utils';
import { buttonClassName } from '../../ui/buttonStyles';
import { CARD_RADIUS } from '../../ui/controlStyles';
import { DEADLINE_TONE, META } from '../planner/plannerStyles';

/**
 * Work's classes, the planner's tokens (`plannerStyles.ts`) reused: a row's quiet signs, the deadline tones, the 44 px
 * controls. No text under 11 px; a control is 44 px at every width (`Button`, `buttonClassName`).
 */
export { DEADLINE_TONE, META };

/** A small sign on a row: a rule, a mark, an alarm. Bordered, 12 px. */
export const BADGE = cn('inline-flex items-center gap-1 border px-1.5 py-0.5 text-xs font-medium', CARD_RADIUS);

export const BADGE_TONE = {
  info: 'border-slate-300 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
  warn: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200',
  alarm: 'border-red-300 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200',
} as const;

/** A link in a row (a practice's code): a quiet button's look, 44 px. */
export const ROW_LINK = cn(buttonClassName('quiet', 'lg'), 'min-w-11 px-2');

/** One row of a list of events. */
export const EVENT_ROW = cn('flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-slate-200 py-2 dark:border-slate-800');

/** The code of a practice, a proceeding or an event: tabular, so a column of them lines up. */
export const CODE_TEXT = 'font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400';
