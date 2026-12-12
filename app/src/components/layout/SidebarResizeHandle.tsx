import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { cn } from '../../lib/utils';
import { Z_INDEX } from '../../constants/zIndex';
import {
  SIDEBAR_KEY_STEP,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_RAIL_WIDTH,
  SIDEBAR_SNAP_WIDTH,
  SIDEBAR_WIDE_WIDTH,
  sidebarWidthStore,
} from './sidebarWidth';

/**
 * The sidebar's edge, to drag (asked by the owners in their walkthrough of 12 Dec 2026: «dopo tre giorni lo imparo»): the bar follows the
 * pointer between `SIDEBAR_MIN_WIDTH` and `SIDEBAR_MAX_WIDTH`, and dragged under `SIDEBAR_SNAP_WIDTH` it lets go of its
 * words and becomes the rail; dragged out of the rail it opens at the width the pointer reaches. On the focused handle
 * ← and → move the edge by 16 px (← past the narrowest bar narrows to the rail, → out of the rail opens it), Home
 * narrows to the rail, End opens at the widest, and a double click gives back 224 px. A `separator` that can be moved (ARIA's
 * «window splitter»): its value is the width drawn, 64 for the rail. It sits over the bar's right border, in the
 * `Layout`'s column (`relative`), above the bar, and is drawn only from `xl`, where the words fit.
 */
export function SidebarResizeHandle({ width, collapsed }: { width: number; collapsed: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const store = sidebarWidthStore;

  /** The pointer's distance from the window's left edge is the bar's width (the column starts there). */
  const follow = (clientX: number) => {
    const left = ref.current?.parentElement?.getBoundingClientRect().left ?? 0;
    const wanted = clientX - left;
    if (wanted < SIDEBAR_SNAP_WIDTH) {
      if (!store.getState().collapsed) store.getState().collapse();
    } else {
      const state = store.getState();
      const next = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(wanted)));
      if (state.collapsed || state.width !== next) state.setWidth(next);
    }
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // A secondary button does not drag (a touch or a pen reports 0).
    if (e.button > 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    store.getState().setDragging(true);
    // The text under the pointer is not selected as the edge moves across it.
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'col-resize';
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!store.getState().dragging) return;
    follow(e.clientX);
  };
  const stop = (e: PointerEvent<HTMLDivElement>) => {
    if (!store.getState().dragging) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture?.(e.pointerId);
    store.getState().setDragging(false);
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  };
  // The handle can go while it is dragged (⌘B hides the sidebar, full screen, a window under 1280 px): no pointerup will
  // come to it, and the body would stay unselectable for the whole app (the review of #147). Its unmount ends the drag.
  useEffect(() => () => {
    if (!store.getState().dragging) return;
    store.getState().setDragging(false);
    document.body.style.userSelect = '';
    document.body.style.cursor = '';
  }, [store]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const state = store.getState();
    const current = state.collapsed ? SIDEBAR_RAIL_WIDTH : state.width;
    switch (e.key) {
      case 'ArrowRight':
        // Out of the rail it opens at the width it had (or the default), then widens step by step.
        if (state.collapsed) state.setWidth(state.width);
        else state.setWidth(current + SIDEBAR_KEY_STEP);
        break;
      case 'ArrowLeft':
        if (state.collapsed) break;
        if (current - SIDEBAR_KEY_STEP < SIDEBAR_MIN_WIDTH) state.collapse();
        else state.setWidth(current - SIDEBAR_KEY_STEP);
        break;
      case 'Home':
        state.collapse();
        break;
      case 'End':
        state.setWidth(SIDEBAR_MAX_WIDTH);
        break;
      default:
        return;
    }
    e.preventDefault();
  };

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation="vertical"
      aria-label="Larghezza della barra laterale"
      aria-valuenow={width}
      aria-valuemin={SIDEBAR_RAIL_WIDTH}
      aria-valuemax={SIDEBAR_MAX_WIDTH}
      aria-valuetext={collapsed ? 'Solo icone' : `${width} pixel`}
      tabIndex={0}
      title="Trascina per cambiare la larghezza della barra"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onDoubleClick={() => store.getState().setWidth(SIDEBAR_WIDE_WIDTH)}
      onKeyDown={onKeyDown}
      className={cn(
        // 12 px of grip over the bar's border (the bar ends at the middle), `touch-none` so a touch screen drags it too.
        'group absolute inset-y-0 -right-1.5 w-3 cursor-col-resize touch-none focus-visible:outline-none',
        Z_INDEX.sidebar,
      )}
    >
      {/* The line that says it can be taken: only on hover, focus and while dragged. */}
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-transparent transition-colors duration-(--dur-pop) group-hover:bg-primary-400 group-focus-visible:bg-primary-500 group-active:bg-primary-500 dark:group-hover:bg-toga-400 dark:group-focus-visible:bg-toga-300 dark:group-active:bg-toga-300"
      />
    </div>
  );
}
