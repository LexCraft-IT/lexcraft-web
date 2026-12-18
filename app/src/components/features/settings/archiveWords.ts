import type { ArchivePreview } from '../../../services/archiveService';

const DAY = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** When and with what the archive was made; a date that does not read is left out, never thrown. */
export function exportedOn(preview: Pick<ArchivePreview, 'exportedAt' | 'appVersion' | 'formatVersion'>): string {
  const when = new Date(preview.exportedAt);
  const date = Number.isFinite(when.getTime()) ? ` il ${DAY.format(when)}` : '';
  return `Archivio esportato${date}${preview.appVersion ? ` con LexCraft ${preview.appVersion}` : ''}, formato ${preview.formatVersion}.`;
}
