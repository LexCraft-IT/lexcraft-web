/**
 * A practice's documents, as the core answers them (`/api/work/documents…`, the desktop app's local server only; core
 * spec 2026-12-07-work-documents-design §9, `apps/server/src/work/contract.ts`). Days are `YYYY-MM-DD`, sizes are bytes.
 */

/** What kind of file it is, from its name: a label only. */
export type WorkDocumentType = 'pdf' | 'word' | 'sheet' | 'image' | 'email' | 'archive' | 'other';
/** What a preview may draw of the current version, read from its bytes by the core; null where it draws nothing. */
export type WorkDocumentPreviewKind = 'pdf' | 'image' | 'docx';

export interface WorkDocumentVersion {
  number: number;
  fileName: string;
  size: number;
  addedBy: { id: string; name: string } | null;
  note: string | null;
  createdAt: string;
  /** The template it was made from; null (or not there, on an older core) for a file brought in. */
  template?: { id: string; name: string; number: number } | null;
}

export interface WorkDocument {
  id: string;
  version: number;
  practice: { code: string };
  proceeding: { code: string } | null;
  event: { code: string } | null;
  name: string;
  /** Names separated by `/`, at most four; empty: «Da smistare». */
  folder: string;
  type: WorkDocumentType;
  date: string;
  currentVersion: number;
  size: number;
  /** False when the current version's file is not in the archive: listed, and not to be opened. */
  hasFile: boolean;
  preview: WorkDocumentPreviewKind | null;
  createdAt: string;
  updatedAt: string;
}

/** The newest version first. */
export interface WorkDocumentDetail extends WorkDocument {
  versions: WorkDocumentVersion[];
}

/** 100 a page, the newest date first. */
export interface WorkDocumentsPage {
  documents: WorkDocument[];
  nextCursor: string | null;
}

/** `folder` is that folder and the ones inside it; the empty one is «Da smistare» alone. */
export interface WorkDocumentQuery {
  /** Left out: every practice's (the app's «Documenti»); `folder` then only the empty one, «Da smistare». */
  practice?: string;
  folder?: string;
  trashed?: boolean;
  cursor?: string;
}

export interface WorkDocumentPatch {
  version: number;
  name?: string;
  folder?: string;
  date?: string;
  proceeding?: string | null;
  event?: string | null;
}

export interface WorkDocumentsSummary {
  practice: { code: string };
  count: number;
  /** Every version of every document, the trash's left out. */
  bytes: number;
  byType: { type: WorkDocumentType; count: number; bytes: number }[];
  /** Each folder that holds a document itself. */
  folders: { folder: string; count: number }[];
}
