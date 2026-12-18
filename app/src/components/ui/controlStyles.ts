import { FOCUS_RING } from '../../constants/interactions';

/**
 * One radius, one height per size and one border for `Button`, `IconButton`, `Input` and `Select` (LC97): written here
 * once so a field set beside a button lines up with it. «Pietra 2»: a button is a pill (`PILL_RADIUS`), a field has
 * `CONTROL_RADIUS` (14 px, `--radius-md`), a box that holds things `CARD_RADIUS` (18 px, `--radius-lg`).
 */
export type ControlSize = 'sm' | 'md' | 'lg';

export const CONTROL_RADIUS = 'rounded-md';

/** A button, a segmented control, a sidebar entry, the header's search: a pill. */
export const PILL_RADIUS = 'rounded-full';

/** A box that holds things (`Card`): 18 px, against the 14 px of a field (the consultant's rule, LC106). */
export const CARD_RADIUS = 'rounded-lg';

/** 44 px on a phone (the touch target); 32, 36 and 44 px on a desktop. `min-h`, so a long label wraps. */
export const CONTROL_HEIGHT: Record<ControlSize, string> = {
  sm: 'min-h-11 md:min-h-8',
  md: 'min-h-11 md:min-h-9',
  lg: 'min-h-11',
};

/** The outline of `Button variant="secondary"` and of a card. */
export const CONTROL_BORDER = 'border border-ink-200 dark:border-ink-800';

/** The outline of a field: `--field` (Pietra `#8a8478`, `#80796b` in the dark), 3:1 on the card and on the paper. */
export const FIELD_BORDER = 'border border-(--field)';

/** A field's label and its message, one form for `Input` and `Select`. */
export const FIELD_LABEL = 'mb-1 block text-xs font-semibold tracking-wide text-ink-600 dark:text-ink-300';
export const FIELD_HELP = 'text-xs text-ink-600 dark:text-ink-300';
export const FIELD_ERROR = 'text-xs font-medium text-red-600 dark:text-red-400';

/**
 * A field's ground, the one a field is known by: `Input`'s, `Select`'s, `Textarea`'s and the quick add's box (LC111). In
 * the light the card's paper. In the dark a light veil of black over what lies under it (LC116, the consultant: on the
 * card's own grey a field was known by its border alone; Luca 4-12: 40 % was near black beside a card, now 20 %): a warm
 * grey a step below the card, and below the page. An opaque ground cannot do both: none lies between the two.
 */
export const FIELD_SURFACE = 'bg-card dark:bg-black/20';

/**
 * A field's box, `Input`'s and `Select`'s: the paper of a card, the field outline, a darker edge on focus (`--focus-line`, LC146:
 * no ring, no halo). The height comes from `CONTROL_HEIGHT`.
 */
export const FIELD_CONTROL = [
  'w-full py-1.5 font-medium',
  CONTROL_RADIUS,
  FIELD_BORDER,
  FIELD_SURFACE, 'inset-shadow-xs text-ink-900 dark:text-ink-50',
  'placeholder:text-ink-500 dark:placeholder:text-ink-400',
  'focus:border-(--focus-line)',
  'transition-colors duration-(--dur-press) ease-out',
  FOCUS_RING,
  'disabled:cursor-not-allowed disabled:opacity-50 disabled:bg-ink-100 dark:disabled:bg-ink-800',
  // In the dark theme the browser's own parts (a date's calendar, a time's clock, a select's list) are drawn dark.
  'dark:[color-scheme:dark]',
].join(' ');

/** A field with an error: the red stays (a functional colour). */
export const FIELD_CONTROL_INVALID = 'border-red-300 bg-red-50 dark:border-red-700 dark:bg-red-900/10';

/** A quiet button that destroys something (an account, this computer's data): red words, a pale red on hover. */
export const DANGER_QUIET = 'w-full text-red-700 hover:bg-red-50 hover:text-red-800 dark:text-red-300 dark:hover:bg-red-950/30 dark:hover:text-red-200';
