/** The articles whose first decisions came in this session (R3): shown at once when read again, the search cached too.
 *  In memory only: a new page load waits its second again. */
export const caseLawPreviewAsked = new Set<string>();

/** Tests: the session's memory forgotten. */
export function forgetCaseLawPreviews(): void {
  caseLawPreviewAsked.clear();
}
