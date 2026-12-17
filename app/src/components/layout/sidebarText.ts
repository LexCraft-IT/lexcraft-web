import { useCallback, useState, type FocusEvent, type KeyboardEvent, type PointerEvent } from 'react';

/**
 * The colour of the bar's 11 px texts (the groups' headings, the shortcut): AA for small text, 4.5:1, on
 * the bar's glass over the page and over the phone's backdrop, light and dark (`theme.test.ts`). Slate 500
 * and 400 fell short (3.8 and 2.6 on the light drawer, 3.8 for the dark shortcut).
 */
export const SIDEBAR_SMALL_TEXT = 'text-slate-600 dark:text-slate-400';

/**
 * The narrow/widen control's colour: the entries' words', slate 700 / dark slate 300 (10:1 and 12:1 on the
 * bar, `theme.test.ts`). It was slate 500 / dark slate 400 — AA on paper (4.7:1, 6.9:1) but fainter than every
 * word beside it, and read as faint in dark mode on the owner's pass.
 */
export const SIDEBAR_TOGGLE_TEXT = 'text-slate-700 dark:text-slate-300';

/**
 * When a control's label shows: for a mouse pointer over it (not a touch, which would leave it on
 * screen after a tap, nor a click, which has done its work), and on keyboard focus (`:focus-visible`
 * only: a click focuses too). Esc, a scroll of the navigation and a resize take it away.
 */
export function useSidebarLabel() {
  const [shown, setShown] = useState(false);
  const hide = useCallback(() => setShown(false), []);
  const handlers = {
    onPointerEnter: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') setShown(true);
    },
    onPointerLeave: hide,
    onFocus: (e: FocusEvent<HTMLElement>) => {
      try {
        if (e.currentTarget.matches(':focus-visible')) setShown(true);
      } catch {
        // A browser without `:focus-visible`: the label stays a pointer's.
      }
    },
    onBlur: hide,
    onKeyDown: (e: KeyboardEvent<HTMLElement>) => {
      if (e.key === 'Escape') hide();
    },
  };
  return { shown, hide, handlers };
}
