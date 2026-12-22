import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type Ref } from 'react';
import { SCROLL_RAIL } from '../../lib/motion';
import { cn } from '../../lib/utils';
import { BookMark } from './BookMark';

/**
 * The column scrollbar (L-94, Luca 3-12, variant A; prototype «Barra di scorrimento a colonna»): the native bar is
 * hidden; beside the area a 1 px rail in the line colour, a column of its own in the grid so a highlighted row stops
 * before it, and on it the logo's column (`BookMark`) as the cursor. The cursor comes in while the area scrolls or the
 * pointer is over it and fades after `SCROLL_RAIL.hold` ms; it stays while the rail has the focus or is dragged. No
 * overflow, no rail. The scrolling element is `ref`'s (a virtualised list, `scrollIntoView` and the sticky rows read it
 * as before); `className` is the wrapper's, `viewClassName` and the other props are the scrolling element's.
 * Shortcut: a vertical area only; text fields, selects, short menus and horizontal scrolls stay native.
 */
export interface ScrollAreaProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  ref?: Ref<HTMLDivElement>;
  viewClassName?: string;
  /** The rail's name for a screen reader. */
  label?: string;
  /**
   * Keep the rail's 24 px column whether or not the content overflows. Without it the column comes and goes as the content
   * crosses the height of the area, and the area, and what is centred in it, moves by half of it at a click. For the page and
   * the lists whose length changes with what is done in them; a dialog's short body does not need the empty column.
   */
  reserve?: boolean;
  children?: React.ReactNode;
}

const THUMB = 31;
/** The air above and below the line, as in `.sa-rail` (index.css): the cursor travels the line, not the column's full height. */
const INSET = 16;

export function ScrollArea({ ref, className, viewClassName, label = 'Scorrimento', reserve = false, children, id, ...rest }: ScrollAreaProps) {
  const auto = useId();
  const viewId = id ?? `scroll-${auto}`;
  const viewRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  const [on, setOn] = useState(false);
  const [drag, setDrag] = useState(false);
  const idle = useRef<ReturnType<typeof setTimeout>>(undefined);
  const grab = useRef(0);

  const setView = useCallback((el: HTMLDivElement | null) => {
    viewRef.current = el;
    if (typeof ref === 'function') ref(el);
    else if (ref) ref.current = el;
  }, [ref]);

  const update = useCallback(() => {
    const view = viewRef.current;
    if (!view) return;
    const max = view.scrollHeight - view.clientHeight;
    setOverflow(max > 1);
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!rail || !thumb || max <= 1) return;
    const travel = Math.max(0, rail.clientHeight - THUMB - 2 * INSET);
    thumb.style.transform = `translateY(${(view.scrollTop / max) * travel}px)`;
    rail.setAttribute('aria-valuemax', String(Math.round(max)));
    rail.setAttribute('aria-valuenow', String(Math.round(view.scrollTop)));
    rail.setAttribute('aria-valuetext', `${Math.round((view.scrollTop / max) * 100)}%`);
  }, []);

  useEffect(() => {
    const view = viewRef.current;
    if (!view) return undefined;
    let frame = 0;
    const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(); }); };
    const sizes = new ResizeObserver(schedule);
    const watch = () => { sizes.disconnect(); sizes.observe(view); Array.from(view.children).forEach((child) => sizes.observe(child)); };
    // A list that grows or shrinks with no resize of its box (rows arriving, a group opening) changes the range too.
    const changes = new MutationObserver(() => { watch(); schedule(); });
    changes.observe(view, { childList: true, subtree: true });
    watch();
    update();
    return () => { sizes.disconnect(); changes.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, [update]);

  // The rail mounts after the first overflow: place the cursor then.
  useEffect(() => { if (overflow) update(); }, [overflow, update]);
  useEffect(() => () => clearTimeout(idle.current), []);

  const onScroll = () => {
    update();
    setOn(true);
    clearTimeout(idle.current);
    idle.current = setTimeout(() => setOn(false), SCROLL_RAIL.hold);
  };

  const max = () => (viewRef.current ? viewRef.current.scrollHeight - viewRef.current.clientHeight : 0);
  const toY = (clientY: number) => {
    const view = viewRef.current;
    const rail = railRef.current;
    if (!view || !rail) return;
    const r = rail.getBoundingClientRect();
    const travel = Math.max(1, rail.clientHeight - THUMB - 2 * INSET);
    view.scrollTop = Math.min(1, Math.max(0, (clientY - r.top - INSET - grab.current) / travel)) * max();
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    railRef.current?.focus({ preventScroll: true });
    const t = thumbRef.current?.getBoundingClientRect();
    // On the cursor: keep where it was taken. On the rail: jump there and centre the cursor on the click.
    grab.current = t && e.clientY >= t.top && e.clientY <= t.bottom ? e.clientY - t.top : THUMB / 2;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag(true);
    toY(e.clientY);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => { if (e.currentTarget.hasPointerCapture?.(e.pointerId)) toY(e.clientY); };
  const end = (e: PointerEvent<HTMLDivElement>) => {
    setDrag(false);
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const key = (e: KeyboardEvent<HTMLDivElement>) => {
    const view = viewRef.current;
    if (!view) return;
    const step = ({ ArrowDown: 40, ArrowUp: -40, PageDown: view.clientHeight * 0.9, PageUp: -view.clientHeight * 0.9 } as Record<string, number>)[e.key];
    if (step !== undefined) view.scrollTop += step;
    else if (e.key === 'Home') view.scrollTop = 0;
    else if (e.key === 'End') view.scrollTop = max();
    else return;
    e.preventDefault();
  };

  return (
    <div
      data-scroll-area=""
      data-rail={overflow ? '' : undefined}
      data-on={on || drag ? '' : undefined}
      data-drag={drag ? '' : undefined}
      className={cn('sa grid min-h-0 min-w-0 [grid-template-rows:minmax(0,1fr)]', overflow || reserve ? '[grid-template-columns:minmax(0,1fr)_24px]' : '[grid-template-columns:minmax(0,1fr)_0px]', className)}
      style={{ '--sa-in': `${SCROLL_RAIL.in}ms`, '--sa-out': `${SCROLL_RAIL.out}ms`, '--sa-grow': `${SCROLL_RAIL.grow}ms` } as CSSProperties}
    >
      <div ref={setView} id={viewId} className={cn('sa-view min-h-0 overflow-y-scroll', viewClassName)} onScroll={onScroll} {...rest}>
        {children}
      </div>
      {overflow && (
        <div
          ref={railRef}
          className="sa-rail"
          role="scrollbar"
          aria-controls={viewId}
          aria-orientation="vertical"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={0}
          aria-valuenow={0}
          tabIndex={0}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onKeyDown={key}
        >
          <div ref={thumbRef} className="sa-thumb" style={{ height: THUMB }}>
            <BookMark size={THUMB} />
          </div>
        </div>
      )}
    </div>
  );
}
