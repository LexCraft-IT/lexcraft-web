import type { WorkAccounts } from '../../../types/work';
import { hoursText, money } from './addebiti/addebitiFormat';

/**
 * The accounts in words, the figures apart so they can be set in a stronger voice: «2 h 30 registrate, 545,00 € di
 * spese. Niente ancora fatturato.» What is zero is not said («0 min registrate»); with nothing at all, one sentence.
 */
export function accountsSentence(accounts: Pick<WorkAccounts, 'minutes' | 'expensesCents' | 'issuedCents' | 'collectedCents'>): Array<string | { figure: string }> {
  const { minutes, expensesCents, issuedCents, collectedCents } = accounts;
  if (minutes === 0 && expensesCents === 0 && issuedCents === 0) return ['Niente ancora registrato.'];
  const parts: Array<string | { figure: string }> = [];
  if (minutes > 0) parts.push({ figure: hoursText(minutes) }, ' registrate');
  if (expensesCents > 0) parts.push(minutes > 0 ? ', ' : '', { figure: money(expensesCents) }, ' di spese');
  if (parts.length > 0) parts.push('. ');
  parts.push(issuedCents > 0 ? `Fatturato ${money(issuedCents)}, incassato ${money(collectedCents)}.` : 'Niente ancora fatturato.');
  return parts;
}
