/**
 * Document templates and the letterhead, as the core answers them (`/api/work/document-templates…`, `/api/work/letterhead…`,
 * the desktop app's local server only; core spec 2026-12-10-work-document-templates-design §10, `apps/server/src/work/contract.ts`).
 */
import type { WorkDocumentDetail } from './workDocuments';

/** A field of the closed list: `GET /document-templates/fields` answers `{ fields }`. */
export interface TemplateFieldInfo {
  name: string;
  label: string;
  group: string;
}
export type TemplateMark = 'bold' | 'italic' | 'underline';
export type TemplateInline =
  | { type: 'text'; text: string; marks?: TemplateMark[] }
  /** A name of the list. */
  | { type: 'field'; name: string; marks?: TemplateMark[] }
  /** A question asked when the template is used; `long`: a box of several lines. */
  | { type: 'ask'; label: string; long?: boolean; marks?: TemplateMark[] }
  | { type: 'break' };
export interface TemplateParagraph {
  type: 'paragraph';
  style: 'text' | 'title' | 'subtitle' | 'heading' | 'quote' | 'signature';
  align?: 'left' | 'center' | 'right' | 'justify';
  content: TemplateInline[];
}
/** Up to three levels, one inside the other. */
export interface TemplateList {
  type: 'list';
  ordered: boolean;
  items: Array<{ content: Array<TemplateParagraph | TemplateList> }>;
}
/** Rows of cells, each of one or more paragraphs; as many cells in every row. */
export interface TemplateTable {
  type: 'table';
  headerRow: boolean;
  rows: TemplateParagraph[][][];
}
export interface TemplateText {
  schemaVersion: 1;
  content: Array<TemplateParagraph | TemplateList | TemplateTable | { type: 'pageBreak' }>;
}

export interface DocumentTemplate {
  /** A uuid, or the key of one of the app's. */
  id: string;
  origin: 'lexcraft' | 'firm';
  version: number;
  name: string;
  description: string | null;
  /** Where its documents go; empty: «Da smistare». */
  folder: string;
  letterhead: boolean;
  currentVersion: number;
  /** The fields it uses, by name, and its questions: each once, in reading order. */
  fields: string[];
  asks: Array<{ label: string; long: boolean }>;
  /** The app's only: the day its text was approved; null: «Da approvare». Always null for the firm's. */
  approvedOn: string | null;
  copiedFrom: string | null;
  /** Null for the app's: they change with the app. */
  updatedAt: string | null;
  deletedAt: string | null;
}
/** `GET /document-templates/:id` (`?number=`: that version's text), and the answer of every write. The newest version first. */
export interface DocumentTemplateDetail extends DocumentTemplate {
  body: TemplateText;
  versions: Array<{ number: number; addedBy: { id: string; name: string } | null; createdAt: string }>;
  /** The app's only: where its text comes from, its licence, the norms it rests on. */
  source: { text: string; licence: string | null; norms: string[] } | null;
}
/** `POST /document-templates`; `PATCH /document-templates/:id` takes any of these and `version`. */
export interface DocumentTemplateInput {
  name: string;
  description?: string | null;
  folder?: string;
  letterhead?: boolean;
  body: TemplateText;
}

/** The body of `POST /document-templates/:id/preview`. */
export interface TemplateUse {
  practice: string;
  proceeding?: string | null;
  event?: string | null;
  /** A member's id; left out: the practice's responsible. */
  signer?: string | null;
  /** By the question's label; one left out, or empty, is missing. Each up to 4,000 characters. */
  answers?: Array<{ ask: string; value: string }>;
}
export interface TemplatePreview {
  /** The template's version the preview was made with. */
  number: number;
  /** The fields and the questions the template uses; `value` null: missing. */
  fields: Array<{ name: string; label: string; value: string | null }>;
  asks: Array<{ ask: string; value: string | null }>;
  /** Over one, the page says which was taken: the first. */
  clients: number;
  counterparties: number;
  proposedName: string;
  folder: string;
  /** False: one of the app's that nobody approved yet. The document will say so too. */
  approved: boolean;
  /** The text with the values in place: what is missing is still a `field` or an `ask`. */
  body: TemplateText;
}
/** `POST /documents/from-template`. */
export interface DocumentFromTemplateInput extends TemplateUse {
  template: string;
  /** The `number` the preview answered; the template changed since: 409 `template_changed`. */
  number: number;
  name?: string;
  folder?: string;
  date?: string;
}
export interface DocumentFromTemplate {
  document: WorkDocumentDetail;
  missing: { fields: string[]; asks: string[] };
}
/** `GET /document-templates/:id/export`: nothing of a client or of the firm. */
export interface TemplateExport {
  format: 'lexcraft-template';
  formatVersion: 1;
  name: string;
  description: string | null;
  body: TemplateText;
}
/** Each of `places`, in the 409 `template_names_people` of an export: where, by the text's block, never what. */
export interface TemplatePlaceFound {
  where: 'name' | 'description' | 'text';
  block: number | null;
  kind: 'name' | 'code' | 'contact' | 'address';
}

export interface LetterheadLine {
  text: string;
  align: 'left' | 'center' | 'right';
  bold: boolean;
}
/** `GET /letterhead`; `PUT` takes it without `hasLogo`. `version` is 0 until the first save. */
export interface Letterhead {
  version: number;
  above: LetterheadLine[];
  below: LetterheadLine[];
  /** Read and written at `/letterhead/logo`. */
  hasLogo: boolean;
  logoPlace: 'left' | 'center' | 'right';
  pageNumbers: boolean;
  font: string;
  /** Points. */
  size: number;
  spacing: 'single' | 'oneAndHalf' | 'double';
  /** Millimetres. */
  margins: { top: number; right: number; bottom: number; left: number };
}

