import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { cn } from '../../../lib/utils';
import { useAppStore } from '../../../store/useAppStore';
import type { BesideRef } from '../../../utils/practice';
import { WINDOW_GAP } from './besideLayout';
import { PRACTICE_VT, practiceTransitionName } from './practiceSwitch';

/** The strip's edge, in pixels, within which a window being dragged scrolls the strip, and how fast (a frame's pixels). */
const EDGE = 56;
const EDGE_SPEED = 14;
/** A header pressed and moved less than this is a press, not a drag. */
const DRAG_START = 5;
/** What a press on these never starts a drag. */
const NOT_A_HANDLE = 'button, a, input, textarea, select, [role="menuitem"], [role="tab"]';

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export interface WindowStripProps {
  practiceId: string;
  windows: readonly BesideRef[];
  /** One width for every window (`windowSizes`). */
  windowWidth: number;
  render: (ref: BesideRef, index: number) => ReactNode;
}

interface Drag {
  id: string;
  from: number;
  /** Where the pointer was, and the strip's scroll, when it went down. */
  x0: number;
  scroll0: number;
  /** The pointer now, and the strip's scroll now (kept here so a render never reads the strip). */
  clientX: number;
  scroll: number;
  /** The place the window would take if let go now. */
  to: number;
  moved: boolean;
}

/**
 * The windows beside the practice, in one row that scrolls sideways (spec §4.3). Each keeps `windowWidth`; the row scrolls
 * — with the wheel or trackpad sideways, or by pressing the background and dragging — and the edge of every window is
 * a snap point. A window is moved by its header: dragged to another place (the row scrolls by itself at its edges), or
 * with Alt and the arrows from the keyboard. The arrows alone go from one window to the next. Under reduced motion
 * nothing is animated, neither the scroll nor the neighbours making room.
 */
export function WindowStrip({ practiceId, windows, windowWidth, render }: WindowStripProps) {
  const moveBeside = useAppStore((s) => s.moveBeside);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const [panning, setPanning] = useState(false);

  const setDragNow = useCallback((next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  // The window a place of the strip belongs to, from the pointer's place in the strip's own coordinates.
  const placeAt = useCallback((x: number) => {
    const slot = windowWidth + WINDOW_GAP;
    return Math.max(0, Math.min(windows.length - 1, Math.floor(x / slot)));
  }, [windowWidth, windows.length]);

  // ── Panning: the background of the strip (the gaps and the edge) is a handle for the whole row. ──
  const pan = useRef<{ x: number; scroll: number; id: number } | null>(null);
  const onStripPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    const scroller = e.currentTarget;
    pan.current = { x: e.clientX, scroll: scroller.scrollLeft, id: e.pointerId };
    scroller.setPointerCapture(e.pointerId);
    setPanning(true);
  };
  const onStripPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const held = pan.current;
    if (!held || held.id !== e.pointerId) return;
    e.currentTarget.scrollLeft = held.scroll - (e.clientX - held.x);
  };
  const endPan = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pan.current) return;
    pan.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    setPanning(false);
  };

  // ── Moving a window by its header. ──
  const onHeaderDown = (e: ReactPointerEvent<HTMLDivElement>, ref: BesideRef, index: number) => {
    if (e.button !== 0 || windows.length < 2) return;
    const target = e.target instanceof Element ? e.target : null;
    const header = target?.closest('[data-reading-window-header]');
    if (!header || target?.closest(NOT_A_HANDLE)) return;
    const scroller = scrollerRef.current;
    if (!scroller) return;
    header.setPointerCapture(e.pointerId);
    setDragNow({ id: ref.id, from: index, x0: e.clientX, scroll0: scroller.scrollLeft, clientX: e.clientX, scroll: scroller.scrollLeft, to: index, moved: false });
  };

  const dx = (d: Drag) => d.clientX - d.x0 + (d.scroll - d.scroll0);
  const onHeaderMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    const scroller = scrollerRef.current;
    if (!d || !scroller) return;
    const moved = d.moved || Math.abs(e.clientX - d.x0) >= DRAG_START;
    if (!moved) return;
    const centre = d.from * (windowWidth + WINDOW_GAP) + windowWidth / 2 + dx({ ...d, clientX: e.clientX, scroll: scroller.scrollLeft });
    setDragNow({ ...d, clientX: e.clientX, scroll: scroller.scrollLeft, moved: true, to: placeAt(centre) });
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = dragRef.current;
    if (!d) return;
    const header = (e.target instanceof Element ? e.target.closest('[data-reading-window-header]') : null) as HTMLElement | null;
    if (header?.hasPointerCapture(e.pointerId)) header.releasePointerCapture(e.pointerId);
    setDragNow(null);
    if (!cancelled && d.moved && d.to !== d.from) moveBeside(practiceId, d.id, d.to);
  };

  // The strip scrolls by itself while a window is held at its edge.
  const dragging = drag?.moved === true;
  useEffect(() => {
    if (!dragging) return undefined;
    let frame = 0;
    const step = () => {
      const scroller = scrollerRef.current;
      const d = dragRef.current;
      if (scroller && d) {
        const rect = scroller.getBoundingClientRect();
        const push = d.clientX < rect.left + EDGE ? -EDGE_SPEED : d.clientX > rect.right - EDGE ? EDGE_SPEED : 0;
        if (push !== 0 && !reducedMotion()) {
          const before = scroller.scrollLeft;
          scroller.scrollLeft += push;
          if (scroller.scrollLeft !== before) {
            const now = { ...d, scroll: scroller.scrollLeft };
            const centre = d.from * (windowWidth + WINDOW_GAP) + windowWidth / 2 + dx(now);
            setDragNow({ ...now, to: placeAt(centre) });
          }
        }
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [dragging, windowWidth, placeAt, setDragNow]);

  // ── The keyboard: the arrows go from one window to the next, Alt and the arrows move the window. ──
  const keptFocus = useRef<string | null>(null);
  useEffect(() => {
    const id = keptFocus.current;
    if (!id) return;
    keptFocus.current = null;
    // The window moved is drawn again in its new place: the focus goes back to its header.
    const header = scrollerRef.current?.querySelector<HTMLElement>(`[data-window-id="${CSS.escape(id)}"] [data-reading-window-header]`);
    header?.focus({ preventScroll: true });
    header?.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  }, [windows]);
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const target = e.target instanceof HTMLElement ? e.target : null;
    // Only from the window itself or its header: inside the text or a field the arrows are the reader's.
    const header = target?.closest<HTMLElement>('[data-reading-window-header]');
    const slotEl = target?.closest<HTMLElement>('[data-window-id]');
    if (!target || !slotEl || !(target === slotEl || target === header)) return;
    const id = slotEl.dataset.windowId as string;
    const at = windows.findIndex((w) => w.id === id);
    if (at < 0) return;
    const step = e.key === 'ArrowRight' ? 1 : -1;
    e.preventDefault();
    if (e.altKey) {
      if (at + step < 0 || at + step >= windows.length) return;
      keptFocus.current = id;
      moveBeside(practiceId, id, at + step);
      return;
    }
    const next = scrollerRef.current?.querySelectorAll<HTMLElement>('[data-window-id]')[at + step];
    if (!next) return;
    const nextHeader = next.querySelector<HTMLElement>('[data-reading-window-header]');
    (nextHeader && target === header ? nextHeader : next).focus({ preventScroll: true });
    next.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
  };

  const slotStyle = (index: number, ref: BesideRef): CSSProperties => {
    const base: CSSProperties = { width: windowWidth, ['--vlx-vt' as string]: practiceTransitionName('practice-window', String(index)) };
    if (!drag?.moved) return base;
    const move = windowWidth + WINDOW_GAP;
    if (ref.id === drag.id) return { ...base, transform: `translateX(${dx(drag)}px)`, zIndex: 2, transition: 'none' };
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return { ...base, transform: `translateX(${-move}px)` };
    if (drag.from > drag.to && index >= drag.to && index < drag.from) return { ...base, transform: `translateX(${move}px)` };
    return base;
  };

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label="Finestre di lettura"
      data-testid="reading-row-strip"
      data-panning={panning ? '' : undefined}
      onPointerDown={onStripPointerDown}
      onPointerMove={onStripPointerMove}
      onPointerUp={endPan}
      onPointerCancel={endPan}
      onKeyDown={onKeyDown}
      style={{ gap: WINDOW_GAP }}
      className={cn(
        // The strip is the column the windows were: it holds its place while the table beside it scrolls.
        'sticky top-4 flex h-app-row min-w-0 flex-1 items-stretch overflow-x-auto overflow-y-hidden overscroll-x-contain py-0.5',
        'scroll-smooth motion-reduce:scroll-auto',
        panning || drag?.moved ? 'cursor-grabbing snap-none select-none scroll-auto' : 'snap-x snap-mandatory',
      )}
    >
      {windows.map((ref, index) => (
        <div
          key={ref.id}
          data-testid="reading-row-window"
          onPointerDown={(e) => onHeaderDown(e, ref, index)}
          onPointerMove={onHeaderMove}
          onPointerUp={(e) => endDrag(e, false)}
          onPointerCancel={(e) => endDrag(e, true)}
          // A piece of the passage between the views (L-62): the window comes in from the right, and goes back there.
          className={cn(
            'h-full flex-none snap-start scroll-ml-0 motion-safe:transition-transform motion-safe:duration-(--dur-pop) motion-safe:ease-(--ease-out)',
            drag?.moved && drag.id === ref.id && 'cursor-grabbing',
            PRACTICE_VT,
          )}
          style={slotStyle(index, ref)}
        >
          {render(ref, index)}
        </div>
      ))}
    </div>
  );
}
