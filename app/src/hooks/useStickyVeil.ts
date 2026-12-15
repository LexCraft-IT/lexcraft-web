import { useEffect } from 'react';

/**
 * Which pinned rows have something scrolling under them (Pietra 2, Luca 3-12): a row with `.sticky-veil` is bare at rest
 * and gets `data-stuck` once the content passes under its pinned edge; `index.css` then draws its veil. One listener on
 * the page's scroller for every such row (a top or a bottom one). Shortcut: reads the rows on each scroll, no observer
 * of rows added later; a row that arrives with the page already scrolled waits for the next scroll.
 */
export function isStuck(el: HTMLElement, scroller: HTMLElement): boolean {
  const cs = getComputedStyle(el);
  if (cs.position !== 'sticky') return false;
  const at = scroller.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (cs.top !== 'auto') return scroller.scrollTop > 0 && r.top <= at.top + (parseFloat(cs.top) || 0) + 0.5;
  const below = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight > 1;
  return below && r.bottom >= at.bottom - (parseFloat(cs.bottom) || 0) - 0.5;
}

export function useStickyVeil(scroller: HTMLElement | null, resetKey?: string): void {
  useEffect(() => {
    if (!scroller) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      scroller.querySelectorAll<HTMLElement>('.sticky-veil').forEach((el) => el.toggleAttribute('data-stuck', isStuck(el, scroller)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    scroller.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    schedule();
    return () => {
      scroller.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [scroller, resetKey]);
}
