import type { DecisionSearchHit } from '../../../../types/decisions';

/** How long the reader reads before the margin asks the court (R3, G-810): a page leafed through asks nothing. */
export const PREVIEW_DELAY_MS = 1000;

/** What the margin knows of an article's first decisions (R3): asked (an answer pending or failed), or found. */
export type CaseLawPreviewState = { state: 'asked' } | { state: 'found'; total: number; approximate: boolean; hits: DecisionSearchHit[] };

/** The articles asked in this page load: asked again at once, and drawn at once once found (a remount never flashes
 *  the command back). In memory only; forgotten at logout (`userDataReset`). */
export const caseLawPreviews = new Map<string, CaseLawPreviewState>();

/** At logout and in tests: the session's memory forgotten. */
export function forgetCaseLawPreviews(): void {
  caseLawPreviews.clear();
}
