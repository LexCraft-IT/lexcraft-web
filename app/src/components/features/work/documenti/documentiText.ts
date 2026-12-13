import type { WorkDocument, WorkDocumentType } from '../../../../types/workDocuments';
import { weight } from '../../atti/attiText';

const TYPE_LABEL: Record<WorkDocumentType, string> = {
  pdf: 'PDF', word: 'Testo', sheet: 'Foglio di calcolo', image: 'Immagine', email: 'Email', archive: 'Archivio', other: 'Altro file',
};

/** The folder of a document that was not filed yet: the empty path. */
export const UNSORTED = 'Da smistare';
export const folderText = (folder: string): string => (folder === '' ? UNSORTED : folder.split('/').join(' › '));

export const howMany = (count: number): string => (count === 1 ? '1 documento' : `${count} documenti`);

/** A row's second line: what it is, how much it weighs, which version. Where it is filed and its day are shown beside it. */
export const factsOf = (document: WorkDocument): string =>
  [TYPE_LABEL[document.type], weight(document.size), document.currentVersion > 1 ? `versione ${document.currentVersion}` : null].filter(Boolean).join(' · ');

/** What the page can draw of a document here: its Word text and its images. A PDF is read with «Scarica» for now. */
export const canPreview = (document: WorkDocument): boolean => document.hasFile && (document.preview === 'docx' || document.preview === 'image');

const starts = (bytes: Uint8Array, signature: number[], at = 0) => signature.every((byte, i) => bytes[at + i] === byte);

/** An image's type, from its own first bytes and never from its name; null for anything else, which is not drawn. */
export function imageType(bytes: Uint8Array): string | null {
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (starts(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (starts(bytes, [0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (starts(bytes, [0x52, 0x49, 0x46, 0x46]) && starts(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  return null;
}
