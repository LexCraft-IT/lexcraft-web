/**
 * «Cerca aggiornamenti» (the desktop app only; lexcraft-core's `src/local/updates.ts`). The page only asks: the app looks
 * for a new version, answers in a window of its own and installs only when the lawyer chooses to restart there.
 */
import { apiClient } from './api';

/** The app takes one request every two seconds. */
export const ASK_AGAIN_MS = 2100;

/** Asks the app to look now. Too soon after the last time (429) the click still gets its answer: asked once more. */
export async function checkForUpdates(): Promise<void> {
  try {
    await apiClient.post('/local/updates/check');
  } catch (error) {
    if ((error as { status?: unknown } | null)?.status !== 429) throw error;
    await new Promise((resolve) => setTimeout(resolve, ASK_AGAIN_MS));
    await apiClient.post('/local/updates/check');
  }
}
