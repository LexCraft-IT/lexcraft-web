import { MAX_DOCUMENT_BYTES } from '../../../../services/workDocumentsService';

/** Why a file is not worth sending, in the core's own words; null when it may go. */
export function refusedFile(file: File): string | null {
  if (file.size === 0) return 'Il file è vuoto.';
  return file.size > MAX_DOCUMENT_BYTES ? 'Il file supera 100 MB.' : null;
}
