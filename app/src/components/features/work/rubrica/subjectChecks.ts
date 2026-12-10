import type { SubjectFieldKey } from './rubricaLabels';

/**
 * The one rule for an address in Work, «x@y.z». The core checks only its length, so an address already saved may not
 * pass: `opened` is what the form opened with, and one left as it was never stops the rest from being saved.
 */
export function addressError(value: string, opened: string): string | undefined {
  const written = value.trim();
  return written && written !== opened.trim() && !/^\S+@\S+\.\S+$/.test(written) ? 'L’indirizzo non sembra completo.' : undefined;
}

/**
 * The shape checks of a subject's form, with the core's own words for the tax code and the VAT number
 * (`service/subjects.ts` there). `opened`: the values the form opened with (`addressError`).
 * A blank field is «nothing» and never an error.
 */
export function subjectFieldErrors(values: Record<SubjectFieldKey, string>, opened: Record<SubjectFieldKey, string>): Partial<Record<SubjectFieldKey, string>> {
  const errors: Partial<Record<SubjectFieldKey, string>> = {};
  const tax = values.taxCode.trim().toUpperCase();
  if (tax && !/^(?:[A-Z0-9]{16}|[0-9]{11})$/.test(tax)) errors.taxCode = 'Un codice fiscale ha 16 lettere e cifre, oppure 11 cifre.';
  if (values.vatNumber.trim() && !/^[0-9]{11}$/.test(values.vatNumber.trim())) errors.vatNumber = 'Una partita IVA ha 11 cifre.';
  for (const key of ['email', 'pec'] as const) {
    const error = addressError(values[key], opened[key]);
    if (error) errors[key] = error;
  }
  return errors;
}
