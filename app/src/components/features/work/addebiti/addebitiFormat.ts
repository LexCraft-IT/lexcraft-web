import type { FeeDocumentKind, FeeDocumentMissing, FeeDocumentState } from '../../../../types/work';
import { todayInRome } from '../../../../utils/dateUtils';
import { workStore } from '../workStore';

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: true });
/** Cents on the contract, euros on the screen. */
export const money = (cents: number) => euro.format(cents / 100);

/**
 * «150», «150,5», «1.250,00» → cents; null for what is not an amount (empty included). At most two decimals: «0,005» is
 * refused rather than rounded, so the lawyer never signs an amount he did not write.
 */
export function parseEuros(text: string): number | null {
  const clean = text.trim().replace(/\s/g, '').replace(/^€/, '');
  const grouped = /^\d{1,3}(\.\d{3})+$/; // «1.250», «1.250.000»: the dot is the thousands'
  let normal: string;
  if (clean.includes(',')) {
    const [whole, fraction, ...rest] = clean.split(',');
    if (rest.length > 0 || !/^\d{1,2}$/.test(fraction) || !(/^\d+$/.test(whole) || grouped.test(whole))) return null;
    normal = `${whole.replace(/\./g, '')}.${fraction}`;
  } else if (grouped.test(clean)) {
    normal = clean.replace(/\./g, '');
  } else if (/^\d+(\.\d{1,2})?$/.test(clean)) {
    normal = clean; // «12.50»: a dot with one or two digits after it is the decimal point
  } else {
    return null;
  }
  return Math.round(Number(normal) * 100);
}
/** Cents as the input shows them: «1250,00». */
export const eurosText = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

/** «1 h 30», «45 min». */
export function hoursText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

export const KIND_LABEL: Record<FeeDocumentKind, string> = { proforma: 'Proforma', invoice: 'Parcella' };
export const STATE_LABEL: Record<FeeDocumentState, string> = {
  draft: 'Bozza',
  issued: 'Emesso',
  part_collected: 'Incassato in parte',
  collected: 'Incassato',
  invoiced: 'Fatturato',
  cancelled: 'Annullata',
};
/** What keeps a draft from being issued, in the lawyer's words. */
export const MISSING_LABEL: Record<FeeDocumentMissing, string> = {
  recipient: 'a chi si chiede (il destinatario)',
  reason: 'la causale',
  amount: 'l’importo (è zero)',
  invoiceNumber: 'il numero e la data della parcella',
};

/** Today as the server says it (Rome's), else Rome's from the clock. */
export function todayIso(): string {
  const gate = workStore.getState().gate;
  if (gate.state === 'present') return gate.status.today;
  return todayInRome();
}

/** «2027-03» → «marzo 2027». */
export function monthText(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('it-IT', { month: 'long', year: 'numeric' }).format(new Date(year, number - 1, 1));
}

/** The document as a sentence: «Proforma P-001/2». */
export const documentName = (doc: { kind: FeeDocumentKind; number: string }) => `${KIND_LABEL[doc.kind]} ${doc.number}`;

/** A percentage in basis points, as the page says it: «15%», «4%», «22,5%». */
export function percentText(bp: number): string {
  return `${new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 }).format(bp / 100)}%`;
}
