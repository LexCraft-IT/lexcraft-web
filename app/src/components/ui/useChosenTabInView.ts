import { useEffect, useRef } from 'react';

/**
 * A row of `SegmentedTabs` wider than a phone scrolls sideways: the chosen tab comes into view when it changes, or when
 * the page opens on it. It moves the row only, never the page. The ref goes on an element around the row.
 */
export function useChosenTabInView<E extends HTMLElement>(choice: string) {
  const around = useRef<E>(null);
  useEffect(() => {
    const tab = around.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
    const row = around.current?.querySelector<HTMLElement>('[role="tablist"]');
    if (!tab || !row) return;
    row.scrollLeft = Math.max(0, tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2);
  }, [choice]);
  return around;
}
