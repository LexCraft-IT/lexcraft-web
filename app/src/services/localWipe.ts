/**
 * «Cancella i dati di questo computer» (T201; lexcraft-core's spec 2026-12-17-desktop-wipe-local-data-design): the
 * desktop app's local server checks the request and tells the shell, which stops it, deletes this computer's data and
 * starts the app again. The route exists only in the app.
 */
import { apiClient } from './api';

/** What the lawyer types to confirm, as the local server checks it. */
export const WIPE_CONFIRM = 'CANCELLA';

/** Asks for the deletion (202); `folders`: «Cancella anche le cartelle delle pratiche». A failure is thrown. */
export async function wipeComputer(folders: boolean): Promise<void> {
  await apiClient.post('/local/wipe', { confirm: WIPE_CONFIRM, folders });
}
