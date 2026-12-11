import { apiClient, NO_ANSWER_MESSAGE } from './api';
import { legalFetch } from './legalFetch';
import { mapFailure } from './workService';
import type { WorkDocumentDetail, WorkDocumentPatch, WorkDocumentQuery, WorkDocumentsPage, WorkDocumentsSummary } from '../types/workDocuments';

/**
 * A practice's documents (`/api/work/documents…`, the desktop app's local server only). The files travel through
 * `legalFetch`, as the dossier's do (`praticaFilesService.ts`): axios drops multipart bodies, a blob answer would hide the
 * server's `detail`, and a file of 100 MB outlives the client's 30 seconds. A failure is `workService`'s: a 409 is a
 * `WorkConflictError`, any other `{ status, message }`. A document's name may name a client: nothing here logs one.
 */

/** The core's ceiling for one file. */
export const MAX_DOCUMENT_BYTES = 100 * 1024 * 1024;

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const base = '/work/documents';
const path = (id: string, rest = '') => `${base}/${encodeURIComponent(id)}${rest}`;

const call = <T>(request: Promise<{ data: T }>): Promise<T> => request.then((answer) => answer.data, mapFailure);

/** A file's request of Work, through `fetch`: refused as `workService` refuses. */
export async function sendWorkFile(url: string, init?: RequestInit): Promise<Response> {
  let response: Response;
  try {
    response = await legalFetch(`${API_BASE_URL}${url}`, { credentials: 'include', ...init });
  } catch {
    throw { status: undefined, message: NO_ANSWER_MESSAGE };
  }
  if (response.ok) return response;
  const data = (await response.json().catch(() => null)) as { detail?: unknown; error?: unknown } | null;
  const message = typeof data?.detail === 'string' ? data.detail : `Richiesta non riuscita (errore ${response.status}). Riprova tra poco.`;
  return mapFailure({ status: response.status, message, data });
}

async function upload(url: string, file: File, fields: Record<string, string>): Promise<WorkDocumentDetail> {
  const form = new FormData();
  // The fields before the file: the server reads the parts in their order.
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  form.append('file', file);
  return (await sendWorkFile(url, { method: 'POST', body: form })).json();
}

export const workDocumentsService = {
  list: ({ trashed, ...query }: WorkDocumentQuery) => call(apiClient.get<WorkDocumentsPage>(base, { params: { ...query, trashed: String(trashed ?? false) } })),
  summary: (practice: string) => call(apiClient.get<WorkDocumentsSummary>(`/work/practices/${encodeURIComponent(practice)}/documents/summary`)),
  get: (id: string) => call(apiClient.get<WorkDocumentDetail>(path(id))),
  /** A new document of the practice, with the file's own name and today's date. */
  add: (practice: string, folder: string, file: File) => upload(base, file, { practice, folder }),
  /** A new file over a document; `rename`: the document takes its name. */
  addVersion: (id: string, file: File, input: { version: number; note: string; rename: boolean }) =>
    upload(path(id, '/versions'), file, { version: String(input.version), note: input.note, rename: String(input.rename) }),
  update: (id: string, patch: WorkDocumentPatch) => call(apiClient.patch<WorkDocumentDetail>(path(id), patch)),
  trash: (id: string, version: number) => call(apiClient.delete<{ id: string; version: number }>(path(id), { params: { version } })),
  restore: (id: string, version: number) => call(apiClient.post<WorkDocumentDetail>(path(id, '/restore'), { version })),
  /** From the trash only. Every version's file goes with it: nothing brings it back. */
  removeForGood: (id: string, version: number) => call(apiClient.delete<unknown>(path(id, '/permanent'), { params: { version } })),
  /** A version's file (the current one without `number`), always as plain bytes: the server never says what they are. */
  content: async (id: string, number?: number) => (await sendWorkFile(path(id, `/content${number === undefined ? '' : `?number=${number}`}`))).blob(),
  /** The current version's bytes, for what the page draws itself. */
  bytes: async (id: string) => new Uint8Array(await (await sendWorkFile(path(id, '/content'))).arrayBuffer()),
  /** A Word file's text as HTML the core built from its own short list of tags. */
  wordPreview: (id: string) => call(apiClient.get<{ html: string }>(path(id, '/preview'))),
};
