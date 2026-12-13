import type { SubjectFieldKey } from './rubricaLabels';

/**
 * The shape checks of a subject's form, with the core's own words for the tax code and the VAT number
 * (`service/subjects.ts` there). The core does not check an email's shape (only its length); this form asks for the
 * plain «x@y.z» so a typo is seen before sending. A blank field is «nothing» and never an error.
 */
export function subjectFieldErrors(values: Record<SubjectFieldKey, string>): Partial<Record<SubjectFieldKey, string>> {
  const errors: Partial<Record<SubjectFieldKey, string>> = {};
  const tax = values.taxCode.trim().toUpperCase();
  if (tax && !/^(?:[A-Z0-9]{16}|[0-9]{11})$/.test(tax)) errors.taxCode = 'Un codice fiscale ha 16 lettere e cifre, oppure 11 cifre.';
  if (values.vatNumber.trim() && !/^[0-9]{11}$/.test(values.vatNumber.trim())) errors.vatNumber = 'Una partita IVA ha 11 cifre.';
  for (const key of ['email', 'pec'] as const) {
    const value = values[key].trim();
    if (value && !/^\S+@\S+\.\S+$/.test(value)) errors[key] = 'L’indirizzo non sembra completo.';
  }
  return errors;
}
