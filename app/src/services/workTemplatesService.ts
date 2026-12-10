import { apiClient } from './api';
import { mapFailure } from './workService';
import { sendWorkFile } from './workDocumentsService';
import type {
  DocumentFromTemplate, DocumentFromTemplateInput, DocumentTemplate, DocumentTemplateDetail, DocumentTemplateInput, Letterhead, TemplateExport,
  TemplateFieldInfo, TemplatePlaceFound, TemplatePreview, TemplateUse,
} from '../types/workTemplates';

/**
 * Document templates and the letterhead (`/api/work/document-templates…`, the desktop app's local server only). A failure is
 * `workService`'s: a 409 is a `WorkConflictError`, any other `{ status, message }`. A template may hold a client's words:
 * nothing here logs one.
 */
const base = '/work/document-templates';
const path = (id: string, rest = '') => `${base}/${encodeURIComponent(id)}${rest}`;
const call = <T>(request: Promise<{ data: T }>): Promise<T> => request.then((answer) => answer.data, mapFailure);

/** An export the core refused, with where the known data are (never what they say). */
export class TemplateNamesPeople extends Error {
  readonly status = 409;
  readonly places: TemplatePlaceFound[];
  constructor(message: string, places: TemplatePlaceFound[]) {
    super(message);
    this.places = places;
    this.name = 'TemplateNamesPeople';
  }
}

export const workTemplatesService = {
  list: async (trashed = false) => (await call(apiClient.get<{ templates: DocumentTemplate[] }>(base, { params: { trashed: String(trashed) } }))).templates,
  fields: async () => (await call(apiClient.get<{ fields: TemplateFieldInfo[] }>(`${base}/fields`))).fields,
  get: (id: string) => call(apiClient.get<DocumentTemplateDetail>(path(id))),
  create: (input: DocumentTemplateInput) => call(apiClient.post<DocumentTemplateDetail>(base, input)),
  update: (id: string, patch: Partial<DocumentTemplateInput> & { version: number }) => call(apiClient.patch<DocumentTemplateDetail>(path(id), patch)),
  copy: (id: string, name: string) => call(apiClient.post<DocumentTemplateDetail>(path(id, '/copy'), { name })),
  trash: (id: string, version: number) => call(apiClient.delete<{ id: string; version: number }>(path(id), { params: { version } })),
  restore: (id: string, version: number) => call(apiClient.post<DocumentTemplateDetail>(path(id, '/restore'), { version })),
  removeForGood: (id: string, version: number) => call(apiClient.delete<unknown>(path(id, '/permanent'), { params: { version } })),
  /** Writes nothing: what each field says for a practice, what is missing, what is asked. */
  preview: (id: string, use: TemplateUse) => call(apiClient.post<TemplatePreview>(path(id, '/preview'), use)),
  makeDocument: (input: DocumentFromTemplateInput) => call(apiClient.post<DocumentFromTemplate>('/work/documents/from-template', input)),
  /** The template with nothing of a client or of the firm, or `TemplateNamesPeople`. */
  async export(id: string): Promise<TemplateExport> {
    try {
      return (await apiClient.get<TemplateExport>(path(id, '/export'))).data;
    } catch (error) {
      const failure = error as { message?: string; data?: { error?: unknown; places?: TemplatePlaceFound[] } } | null;
      if (failure?.data?.error === 'template_names_people') throw new TemplateNamesPeople(failure.message ?? 'Il modello contiene dati di persone.', failure.data.places ?? []);
      return mapFailure(error);
    }
  },

  letterhead: () => call(apiClient.get<Letterhead>('/work/letterhead')),
  /** The logo has routes of its own: whether there is one is read, never sent. */
  saveLetterhead: (letterhead: Letterhead) => call(apiClient.put<Letterhead>('/work/letterhead', { ...letterhead, hasLogo: undefined })),
  logo: async () => new Uint8Array(await (await sendWorkFile('/work/letterhead/logo')).arrayBuffer()),
  async saveLogo(file: File, version: number): Promise<Letterhead> {
    const form = new FormData();
    form.append('file', file);
    return (await sendWorkFile(`/work/letterhead/logo?version=${version}`, { method: 'PUT', body: form })).json();
  },
  removeLogo: (version: number) => call(apiClient.delete<Letterhead>('/work/letterhead/logo', { params: { version } })),
};
