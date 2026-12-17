import { useEffect } from 'react';
import { useInDesktopApp } from './useInDesktopApp';

// Whether the page runs in the desktop app, as the hook last learnt it: `openExternal` reads it outside React.
let inAppNow = false;

/**
 * Opens a page of another site: a new tab on the web, the system browser in the desktop app, where a new window is
 * never asked of the shell (see `useExternalLinksInApp`). For the controls that open a page from code (a menu's item).
 */
export function openExternal(url: string): void {
  // Only a page of the web or a mail: an address read from a server (a MERL-T source) is never run as a script.
  const page = safeExternalUrl(url);
  if (!page) return;
  if (inAppNow) window.location.assign(page);
  else window.open(page, '_blank', 'noopener,noreferrer');
}

/** The address, normalised, when it is http(s) or mailto; null for anything else (javascript:, data:, file:, blob:…). */
function safeExternalUrl(raw: string, page: Location = window.location): string | null {
  let url: URL;
  try {
    url = new URL(raw, page.href);
  } catch {
    return null;
  }
  return url.protocol === 'https:' || url.protocol === 'http:' || url.protocol === 'mailto:' ? url.href : null;
}

/** The address an external link in a new tab would open, or null: http(s) or mailto, never the page's own origin. */
export function externalNewTabUrl(link: HTMLAnchorElement, page: Location = window.location): string | null {
  if (link.target !== '_blank' || link.hasAttribute('download')) return null;
  const raw = link.getAttribute('href');
  const href = raw ? safeExternalUrl(raw, page) : null;
  if (!href) return null;
  return href.startsWith('mailto:') || new URL(href).origin !== page.origin ? href : null;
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
      if (event.button !== 0) return;
      const link = event.target instanceof Element ? event.target.closest('a') : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = externalNewTabUrl(link);
      if (!url) return;
      // Decided once the click has gone everywhere: a control that took it for itself (preventDefault) keeps it. In the
      // app the link's own action does nothing, so nothing is lost by waiting.
      window.setTimeout(() => {
        if (!event.defaultPrevented) window.location.assign(url);
      }, 0);
    };
    // Capturing, on the window: before a dialog's panel stops the click on its way up (`Modal`, Study mode).
    window.addEventListener('click', onClick, true);
    return () => window.removeEventListener('click', onClick, true);
  }, [inApp]);
}
