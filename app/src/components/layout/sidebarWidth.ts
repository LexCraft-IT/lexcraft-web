import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { guardedStorage } from '../../utils/guardedStorage';
import { useMediaQuery } from '../../hooks/useIsDesktop';

/** How the sidebar draws its entries: icons with a label on hover and focus, icons and words, or the phone's drawer. */
export type SidebarLayout = 'rail' | 'wide' | 'drawer';

/** The desktop column's widths, in px: the icon rail, the bar with words as it opens, and the range the user can drag it through. */
export const SIDEBAR_RAIL_WIDTH = 64;
export const SIDEBAR_WIDE_WIDTH = 224;
export const SIDEBAR_MIN_WIDTH = 200;
export const SIDEBAR_MAX_WIDTH = 360;
/** What an arrow key on the drag handle moves the edge by. */
export const SIDEBAR_KEY_STEP = 16;
/** Dragged under this, the bar lets go of its words and becomes the rail: half way between the rail and the narrowest bar. */
export const SIDEBAR_SNAP_WIDTH = (SIDEBAR_RAIL_WIDTH + SIDEBAR_MIN_WIDTH) / 2;

/** Tailwind's `xl`: from here the desktop column can show its words. */
const WIDE_QUERY = '(min-width: 1280px)';

/** A width the bar can be drawn at with words: whole pixels, inside the range; the default for anything else (a value edited by hand in the browser). */
export function clampSidebarWidth(width: unknown): number {
  if (typeof width !== 'number' || !Number.isFinite(width)) return SIDEBAR_WIDE_WIDTH;
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(width)));
}

interface SidebarWidthState {
  /** The bar narrowed to its icons. */
  collapsed: boolean;
  /** The width the bar has with words (`SIDEBAR_MIN_WIDTH`..`SIDEBAR_MAX_WIDTH`); kept while the bar is narrowed, so widening restores it. */
  width: number;
  /** The edge is being dragged: the column follows the pointer at once instead of springing to it. Never kept. */
  dragging: boolean;
  toggle: () => void;
  /** Widens the bar to `width` (clamped); a narrowed bar opens. */
  setWidth: (width: number) => void;
  collapse: () => void;
  setDragging: (dragging: boolean) => void;
}

/**
 * How wide the user wants the sidebar: narrowed to its icons or not, and how wide with words (dragged by its edge or
 * with the arrow keys, `SidebarResizeHandle`), kept in the browser (no account setting: it is a matter of this
 * screen). Wide (224 px) by default. A write the browser refuses is logged and the choice holds for the session.
 */
export const sidebarWidthStore = create<SidebarWidthState>()(
  persist(
    (set) => ({
      collapsed: false,
      width: SIDEBAR_WIDE_WIDTH,
      dragging: false,
      toggle: () => set((s) => ({ collapsed: !s.collapsed })),
      setWidth: (width) => set({ collapsed: false, width: clampSidebarWidth(width) }),
      collapse: () => set({ collapsed: true }),
      setDragging: (dragging) => set({ dragging }),
    }),
    {
      name: 'visualex-sidebar',
      partialize: (s) => ({ collapsed: s.collapsed, width: s.width }),
      storage: createJSONStorage(() =>
        guardedStorage(localStorage, ({ error }) => console.warn('[sidebar] the width could not be saved in the browser', error)),
      ),
    },
  ),
);

/**
 * The desktop column's layout: from `xl` the bar with words, as wide as the user drew it, unless narrowed to the
 * rail; between `lg` and `xl` the icon rail, with no toggle and no handle (there is no room for words beside a
 * reading row).
 */
export function useDesktopSidebar() {
  const roomForWords = useMediaQuery(WIDE_QUERY);
  const collapsed = sidebarWidthStore((s) => s.collapsed);
  const storedWidth = sidebarWidthStore((s) => s.width);
  const dragging = sidebarWidthStore((s) => s.dragging);
  const toggle = sidebarWidthStore((s) => s.toggle);
  const layout: SidebarLayout = roomForWords && !collapsed ? 'wide' : 'rail';
  return {
    layout,
    width: layout === 'wide' ? clampSidebarWidth(storedWidth) : SIDEBAR_RAIL_WIDTH,
    /** Offered only where the words fit. */
    toggle: roomForWords ? toggle : undefined,
    /** The edge can be dragged only where the words fit too. */
    resizable: roomForWords,
    dragging,
  };
}
