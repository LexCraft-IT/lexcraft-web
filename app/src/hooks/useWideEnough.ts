import { useLayoutEffect, useState } from 'react';

/**
 * Whether an element is at least `rem` wide, kept as it is resized: what a container query decides in CSS, for the
 * code that must know it too (the decision's margin beside the text from 61rem, `scrivania.css`). `false` until
 * measured, and where nothing measures (no ResizeObserver).
 */
export function useWideEnough(element: Element | null, rem: number): boolean {
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    // The content box, as a container query measures it.
    const measure = () => {
      const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setWide(element.clientWidth - padding(element) >= rem * root);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [element, rem]);
  return wide;
}

function padding(element: Element): number {
  const style = getComputedStyle(element);
  return (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
}
