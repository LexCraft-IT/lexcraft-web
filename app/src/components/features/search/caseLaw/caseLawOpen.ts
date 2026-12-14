const storageKey = (tabId: string) => `visualex:case-law-open:${tabId}`;

/**
 * Whether «Giurisprudenza» was left open in this host (a practice, one of its windows), for the session: what the
 * section starts from, and the page that owns its opening (the margin's voice, R4) with it.
 */
export function caseLawLeftOpen(tabId: string | undefined): boolean {
  if (!tabId) return false;
  try {
    return window.sessionStorage.getItem(storageKey(tabId)) === '1';
  } catch {
    return false;
  }
}

export function rememberCaseLawOpen(tabId: string | undefined, open: boolean): void {
  if (!tabId) return;
  try {
    window.sessionStorage.setItem(storageKey(tabId), open ? '1' : '0');
  } catch {
    // storage may be unavailable: the section just does not remember
  }
}
