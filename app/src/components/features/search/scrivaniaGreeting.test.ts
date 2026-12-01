import { describe, expect, it } from 'vitest';
import { deskLine, greeting } from './scrivaniaGreeting';

describe('the Scrivania greeting', () => {
  it('follows the hour in Rome, and past midnight is still the evening', () => {
    expect(greeting(0)).toBe('Buonasera.');
    expect(greeting(4)).toBe('Buonasera.');
    expect(greeting(5)).toBe('Buongiorno.');
    expect(greeting(12)).toBe('Buongiorno.');
    expect(greeting(13)).toBe('Buon pomeriggio.');
    expect(greeting(18)).toBe('Buonasera.');
    expect(greeting(23)).toBe('Buonasera.');
  });
});

describe('the Scrivania line of facts (Luca 27-11)', () => {
  it('says the tasks of today and the practices kept, and nothing it does not know yet', () => {
    expect(deskLine(3, 12)).toBe('3 compiti per oggi o scaduti · 12 pratiche');
    expect(deskLine(1, 1)).toBe('1 compito per oggi o scaduto · 1 pratica');
    expect(deskLine(0, 0)).toBe('Nessun compito per oggi');
    expect(deskLine(null, 4)).toBe('4 pratiche');
    expect(deskLine(null, 0)).toBe('');
  });
});
