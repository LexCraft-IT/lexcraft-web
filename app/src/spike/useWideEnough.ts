// Spike (branch spike/scrivania-layout, never merged): whether an element is at least `minRem` wide, kept in step
// with its size. Variant B asks it of the article's reader, so the script and the stylesheet decide on one measure
// whether the panel stands beside the text.
import { useLayoutEffect, useState, type RefObject } from 'react';

export function useWideEnough(ref: RefObject<HTMLElement | null>, minRem: number): boolean {
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const check = () => {
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setWide(element.getBoundingClientRect().width >= minRem * rem - 0.5);
    };
    check();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, minRem]);
  return wide;
}
