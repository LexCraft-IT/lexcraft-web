import { useEffect, useRef } from 'react';

/**
 * ⌘. (Ctrl+. elsewhere): «A margine» closed and opened again from the keyboard, wherever the focus is (R4, G-811).
 * Only while the margin stands beside the text (`enabled`): under the text there is nothing to close. With more than
 * one reader on the page (two acts on the table) the first one to hear the key takes it: the switch is one for all of
 * them (`usePanelClosed`), and a second toggle would undo the first.
 */
export function useMarginShortcut(enabled: boolean, onToggle: () => void): void {
  const toggle = useRef(onToggle);
  useEffect(() => { toggle.current = onToggle; });
  useEffect(() => {
    if (!enabled) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '.' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey || event.defaultPrevented) return;
      event.preventDefault();
      toggle.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}
