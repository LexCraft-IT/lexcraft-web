import { useEffect } from 'react';
import { useInDesktopApp } from './useInDesktopApp';

// Whether the page runs in the desktop app, as the hook last learnt it: `openExternal` reads it outside React.
let inAppNow = false;

/**
 * Opens a page of another site: a new tab on the web, the system browser in the desktop app, where a new window is
 * never asked of the shell (see `useExternalLinksInApp`). For the controls that open a page from code (a menu's item).
 */
export function openExternal(url: string): void {
  if (inAppNow) window.location.assign(url);
  else window.open(url, '_blank', 'noopener,noreferrer');
}

/** The address an external link in a new tab would open, or null: http(s) or mailto, never the page's own origin. */
export function externalNewTabUrl(link: HTMLAnchorElement, page: Location = window.location): string | null {
  if (link.target !== '_blank' || link.hasAttribute('download')) return null;
  const raw = link.getAttribute('href');
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw, page.href);
  } catch {
    return null;
  }
  if (url.protocol === 'mailto:') return url.href;
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  return url.origin === page.origin ? null : url.href;
}

/**
 * In the desktop app a link to another site that opens a new tab («Apri sulla fonte», a source's page, a mail address)
 * goes to the system browser. The app's window (WebKit on macOS) never asks the shell for the new window such a link
 * wants, so the click did nothing (Corte EDU, 17/12). Here it becomes a navigation of the window itself, which the shell
 * already sends to the system browser and cancels, the page staying as it was (lexcraft-app `window::decide`, External).
 * On the web nothing changes: the browser opens its tab.
 */
export function useExternalLinksInApp(): void {
  const inApp = useInDesktopApp();
  useEffect(() => {
    inAppNow = inApp;
    if (!inApp) return undefined;
    const onClick = (event: MouseEvent) => {
      // A control that took the click for itself keeps it.
      if (event.defaultPrevented || event.button !== 0) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = externalNewTabUrl(link);
      if (!url) return;
      event.preventDefault();
      window.location.assign(url);
    };
    // Bubbling, on the document: React's own handlers (on the root) have run by then.
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [inApp]);
}
