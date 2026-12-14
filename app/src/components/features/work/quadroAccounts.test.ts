import { describe, expect, it } from 'vitest';
import { accountsSentence } from './quadroAccounts';

const said = (accounts: Parameters<typeof accountsSentence>[0]) => accountsSentence(accounts).map((part) => (typeof part === 'string' ? part : part.figure)).join('').replace(/\u00a0/g, ' ');

describe('accountsSentence — a practice\'s time and money in words', () => {
  it('says the time, the expenses and that nothing is billed yet', () => {
    expect(said({ minutes: 150, expensesCents: 54500, issuedCents: 0, collectedCents: 0 })).toBe('2 h 30 registrate, 545,00 € di spese. Niente ancora fatturato.');
  });

  it('says what was billed and collected once something is', () => {
    expect(said({ minutes: 90, expensesCents: 4500, issuedCents: 100000, collectedCents: 40000 })).toBe('1 h 30 registrate, 45,00 € di spese. Fatturato 1.000,00 €, incassato 400,00 €.');
  });

  it('never says a zero: the expenses alone, the time alone, a document alone', () => {
    expect(said({ minutes: 0, expensesCents: 4500, issuedCents: 0, collectedCents: 0 })).toBe('45,00 € di spese. Niente ancora fatturato.');
    expect(said({ minutes: 45, expensesCents: 0, issuedCents: 0, collectedCents: 0 })).toBe('45 min registrate. Niente ancora fatturato.');
    expect(said({ minutes: 0, expensesCents: 0, issuedCents: 50000, collectedCents: 0 })).toBe('Fatturato 500,00 €, incassato 0,00 €.');
  });

  it('with nothing at all, one sentence', () => {
    expect(said({ minutes: 0, expensesCents: 0, issuedCents: 0, collectedCents: 0 })).toBe('Niente ancora registrato.');
  });

  it('the figures are apart from the words, to be set in a stronger voice', () => {
    expect(accountsSentence({ minutes: 150, expensesCents: 0, issuedCents: 0, collectedCents: 0 })[0]).toEqual({ figure: '2 h 30' });
  });
});
