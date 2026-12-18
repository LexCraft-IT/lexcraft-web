/**
 * «Esporta tutto» and «Importa tutto» (T207; lexcraft-core's spec 2026-12-17-desktop-export-all-design): Work's whole
 * archive, one encrypted .zip, in the desktop app only (the local server's `/api/work/archive…`; online they are 404). The
 * file is always chosen in the system's dialog, never named by the page: the requests wait for the lawyer, so they have
 * no timeout of their own. A password is sent to the local server and nowhere else, and this module keeps none.
 */
import { apiClient } from './api';

/** What the page proposes and the rules a password must meet, as the server checks them. */
export interface ArchiveRules {
  phrase: string;
  minCharacters: number;
  minWords: number;
}

export interface ArchiveExportAnswer {
  written: true;
  /** The file's name, never its folder. */
  name: string;
  practices: number;
  documents: number;
  attiFiles: number;
  /** The password was handed to the keychain (asked, not confirmed). */
  keychain: boolean;
}

export type ArchiveCounts = Record<'practices' | 'proceedings' | 'events' | 'subjects' | 'documents' | 'attiFiles' | 'feeDocuments' | 'entries' | 'quotes' | 'tasks' | 'trashed', number>;

export interface ArchivePreview {
  previewId: string;
  exportedAt: string;
  appVersion: string | null;
  formatVersion: number;
  counts: ArchiveCounts;
  /** Files that do not match what was exported: then `canApply` is false. */
  badFiles: number;
  canApply: boolean;
}

/** A refusal: the server's Italian words, and its stable name (`archive_password`, `excel_cancelled`…). */
export class ArchiveError extends Error {
  readonly code: string | null;
  constructor(message: string, code: string | null) {
    super(message);
    this.name = 'ArchiveError';
    this.code = code;
  }
}

const FALLBACK = 'Operazione non riuscita: riprovare.';

async function call<T>(request: Promise<{ data: T }>): Promise<T> {
  try {
    return (await request).data;
  } catch (error) {
    const failure = error as { message?: unknown; data?: { error?: unknown } } | null;
    throw new ArchiveError(typeof failure?.message === 'string' && failure.message ? failure.message : FALLBACK, typeof failure?.data?.error === 'string' ? failure.data.error : null);
  }
}

export const archiveService = {
  rules: () => call(apiClient.get<ArchiveRules>('/work/archive')),
  /** null when the password may be used, otherwise why not. */
  checkPassword: async (password: string): Promise<string | null> => (await call(apiClient.post<{ ok: boolean; problem: string | null }>('/work/archive/password', { password }))).problem,
  exportAll: (password: string, savePassword: boolean) => call(apiClient.post<ArchiveExportAnswer>('/work/archive/export', { password, savePassword }, { timeout: 0 })),
  /** With the password typed, or with the one the keychain keeps for the file chosen. Writes nothing. */
  previewImport: (input: { password: string } | { useSaved: true }) => call(apiClient.post<ArchivePreview>('/work/archive/import/preview', input, { timeout: 0 })),
  applyImport: (previewId: string) => call(apiClient.post<{ imported: true; counts: ArchiveCounts }>(`/work/archive/import/${encodeURIComponent(previewId)}/apply`, {}, { timeout: 0 })),
};
