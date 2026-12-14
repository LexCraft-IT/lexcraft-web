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
// The hover is the whole row's (Luca 4-12: a pill over the title alone stopped at the date); the title's own button keeps none.
export const EVENT_ROW = cn('flex flex-wrap items-start gap-x-3 gap-y-1 rounded-md border-b border-slate-200 px-1 py-2 transition-colors hover:bg-ink-100/70 dark:border-slate-800 dark:hover:bg-ink-800/50');
/** The title's button inside `EVENT_ROW`: no ground of its own, the row has it. */
export const EVENT_ROW_BUTTON = 'rounded-md hover:bg-transparent active:bg-transparent dark:hover:bg-transparent dark:active:bg-transparent';

/** The code of a practice, a proceeding or an event: the body font (the planner never uses monospace), tabular figures, so a column of them lines up. */
export const CODE_TEXT = 'font-sans text-xs tabular-nums text-slate-600 dark:text-slate-400';

/** A block's heading on a practice's page (R9) — the Quadro's blocks, «Documenti» and «Atti» in their tab: the reader's serif at 22 px. */
export const QUADRO_HEADING = 'font-serif text-[22px]/7 font-medium text-ink-900 dark:text-ink-50';
/** A list of the Quadro: a firmer rule over it, a thin one under each row (the row's own). */
export const QUADRO_LIST = 'border-t border-ink-300 dark:border-ink-700';
/** The second voice of a Quadro's row: 13 px, quiet. */
export const QUADRO_SECOND = 'text-[13px]/[18px] text-ink-500 dark:text-ink-400';
