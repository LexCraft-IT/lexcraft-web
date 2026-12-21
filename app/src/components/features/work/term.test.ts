import { describe, expect, it } from 'vitest';
import { dayBlockParts, termDay, termDayLong, termOf, termTime, TERM_NEAR_DAYS } from './term';

const TODAY = '2026-12-14';

describe('termOf — how far a term is, in three tones (R10)', () => {
  it('is red once past, and says by how many days', () => {
    expect(termOf('2026-12-11', TODAY)).toEqual({ text: 'scaduto da 3 giorni', tone: 'overdue', daysLeft: -3 });
    expect(termOf('2026-12-13', TODAY)).toEqual({ text: 'scaduto da 1 giorno', tone: 'overdue', daysLeft: -1 });
  });

  it('is amber from today to seven days on: «oggi», «domani», «tra N giorni»', () => {
    expect(termOf(TODAY, TODAY)).toEqual({ text: 'oggi', tone: 'near', daysLeft: 0 });
    expect(termOf('2026-12-15', TODAY)).toEqual({ text: 'domani', tone: 'near', daysLeft: 1 });
    expect(termOf('2026-12-21', TODAY)).toEqual({ text: `tra ${TERM_NEAR_DAYS} giorni`, tone: 'near', daysLeft: 7 });
  });

  it('is plain beyond the seven days, across a year\'s end too', () => {
    expect(termOf('2026-12-22', TODAY)).toEqual({ text: 'tra 8 giorni', tone: 'later', daysLeft: 8 });
    expect(termOf('2027-01-05', TODAY)).toEqual({ text: 'tra 22 giorni', tone: 'later', daysLeft: 22 });
  });

  it('says «nessun termine» with no day, and nothing of a count while today is not known', () => {
    expect(termOf(null, TODAY)).toEqual({ text: 'nessun termine', tone: 'none', daysLeft: null });
    expect(termOf(undefined, TODAY).tone).toBe('none');
    expect(termOf('2026-12-15', '').tone).toBe('none');
  });
});

describe('the words of a term\'s day', () => {
  it('the block is the date over the short month', () => {
    expect(dayBlockParts('2026-12-07')).toEqual({ date: '7', month: 'dic' });
    expect(dayBlockParts('2027-01-05')).toEqual({ date: '5', month: 'gen' });
  });

  it('a row writes «gio 17 dic», with the year when it is not today\'s', () => {
    expect(termDay('2026-12-17', TODAY)).toBe('gio 17 dic');
    expect(termDay('2027-01-05', TODAY)).toBe('mar 5 gen 2027');
  });

  it('the title is the day in full', () => {
    expect(termDayLong('2026-12-17')).toBe('giovedì 17 dicembre 2026');
  });

  it('a time loses its leading zero, and an absent one says nothing', () => {
    expect(termTime('09:30')).toBe('9:30');
    expect(termTime('15:00')).toBe('15:00');
    expect(termTime(null)).toBe('');
  });
});
