import type { HolidayPolicy, RuleDirection, RuleUnit, WorkRule } from '../../../types/work';

export const DIRECTION_LABEL: Record<RuleDirection, string> = { forward: 'In avanti dall’origine', backward: 'A ritroso dall’origine' };
export const UNIT_LABEL: Record<RuleUnit, [string, string]> = { days: ['giorno', 'giorni'], months: ['mese', 'mesi'], years: ['anno', 'anni'] };
export const POLICY_LABEL: Record<HolidayPolicy, string> = { extend: 'Slitta al primo giorno utile', anticipate: 'Si anticipa al giorno utile precedente' };

export function ruleCount(rule: Pick<WorkRule, 'quantity' | 'unit'>): string {
  return `${rule.quantity} ${UNIT_LABEL[rule.unit][rule.quantity === 1 ? 0 : 1]}`;
}

const CODE = /^[A-Z0-9][A-Z0-9-]{1,39}$/;

/** The server's checks (`rules.ts`), run first so a slip is told at the field; the server still has the last word. */
export function checkRule(f: { code?: string; description: string; reference: string; quantity: string; unit: RuleUnit; direction: RuleDirection; notes: string }) {
  const errors: Partial<Record<'code' | 'description' | 'reference' | 'quantity' | 'unit' | 'notes', string>> = {};
  if (f.code !== undefined && !CODE.test(f.code)) errors.code = 'Codice non valido (lettere maiuscole, cifre e trattini; da 2 a 40 caratteri).';
  if (!f.description.trim()) errors.description = 'La descrizione è obbligatoria.';
  else if (f.description.length > 300) errors.description = 'Il testo è troppo lungo.';
  if (f.reference.length > 300) errors.reference = 'Il testo è troppo lungo.';
  if (!/^\d+$/.test(f.quantity.trim())) errors.quantity = 'La quantità è un numero intero, zero o più.';
  else if (Number(f.quantity) > 3650) errors.quantity = 'La quantità è troppo grande.';
  if (f.direction === 'backward' && f.unit !== 'days') errors.unit = 'Un termine a ritroso si conta solo in giorni.';
  if (f.notes.length > 10_000) errors.notes = 'Il testo è troppo lungo.';
  return errors;
}

