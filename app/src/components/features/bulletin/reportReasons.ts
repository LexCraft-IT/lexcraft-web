import type { ReportReason } from '../../../types/moderation';

/** The reasons of a report, and the categories a contribution is hidden under (the server's closed list), in order. */
export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  offensivo: 'Offensivo o violento',
  dati_personali: 'Dati personali',
  spam: 'Spam o pubblicità',
  fuori_tema: 'Fuori tema',
  diritti: 'Viola diritti altrui',
  altro: 'Altro',
};

export const REPORT_REASONS = Object.keys(REPORT_REASON_LABEL) as ReportReason[];

/** A category as it is written, or null for none or one this page does not know. */
export const reasonLabel = (reason: string | null): string | null =>
  (reason && REPORT_REASON_LABEL[reason as ReportReason]) || null;
