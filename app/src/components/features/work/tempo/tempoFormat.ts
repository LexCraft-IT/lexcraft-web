import type { EntryBilling, WorkEntry } from '../../../../types/work';

/** An amount in cents, as euros on screen («1.234,50 €»): the contract is whole cents, the screen is euros. */
export function euro(cents: number): string {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR', useGrouping: true }).format(cents / 100);
}

/** Whole minutes as «1 h 30 min», «45 min», «2 h». */
export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * What the lawyer typed as an amount of euros («45», «45,5», «1234.50») in whole cents; null when it is not an amount.
 * Dots are decimals only when two digits or fewer follow, as «1.234» is a thousand in Italian.
 */
export function eurosToCents(text: string): number | null {
  const clean = text.trim().replace(/\s|€/g, '');
  if (!clean) return null;
  const italian = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean) ? clean.replace(/\./g, '').replace(',', '.') : clean.replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(italian)) return null;
  return Math.round(Number(italian) * 100);
}

/** Cents as the text a field takes back: «45,50». */
export function centsToField(cents: number | null | undefined): string {
  return cents === null || cents === undefined ? '' : (cents / 100).toFixed(2).replace('.', ',');
}

/**
 * Where an entry stands, in words (the colour never carries it alone): one name for one state, time or expense alike
 * (T169, K4: «Anticipata» said the same state as «Da fatturare»).
 */
export const BILLING_LABEL: Record<EntryBilling, string> = { not_billable: 'Non fatturabile', to_bill: 'Da fatturare', drafted: 'In bozza', billed: 'Fatturato' };
export function billingLabel(entry: Pick<WorkEntry, 'billing'>): string {
  return BILLING_LABEL[entry.billing];
}

/** What kind of entry it is, in words: time, a fixed fee, an expense advanced for the client or a taxable one. */
export function entryKindLabel(entry: Pick<WorkEntry, 'kind' | 'expenseKind'>): string {
  if (entry.kind === 'time') return 'Tempo';
  if (entry.kind === 'fee') return 'Compenso';
  return entry.expenseKind === 'taxable' ? 'Spesa imponibile' : 'Spesa anticipata';
}
