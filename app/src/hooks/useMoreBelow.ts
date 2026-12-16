import { useEffect } from 'react';

/** Marks `element` with `data-more-below` while its own scroll holds more under its edge, so the page can draw a fade
 *  there in place of a scroll bar. Re-measured on scroll, on resize and when its content changes. */
export function useMoreBelow(element: HTMLElement | null): void {
  useEffect(() => {
    if (!element) return;
    const measure = () => {
      element.toggleAttribute('data-more-below', element.scrollHeight - element.scrollTop - element.clientHeight > 1);
    };
    measure();
    element.addEventListener('scroll', measure, { passive: true });
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    resized?.observe(element);
    const changed = new MutationObserver(measure);
    changed.observe(element, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden', 'open', 'aria-expanded'] });
    return () => {
      element.removeEventListener('scroll', measure);
      resized?.disconnect();
      changed.disconnect();
      element.removeAttribute('data-more-below');
    };
  }, [element]);
}
