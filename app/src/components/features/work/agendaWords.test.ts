import { describe, expect, it } from 'vitest';
import * as fx from './__fixtures__';
import { agendaSentence, dayTitle } from './agendaWords';

describe('dayTitle — a day as its group\'s title', () => {
  it('today and tomorrow by their names, the day in full beside them', () => {
    expect(dayTitle('2027-03-10', fx.TODAY)).toEqual({ title: 'Oggi', second: 'mercoledì 10 marzo' });
    expect(dayTitle('2027-03-11', fx.TODAY)).toEqual({ title: 'Domani', second: 'giovedì 11 marzo' });
  });

  it('any other day by its weekday, its date beside it', () => {
    expect(dayTitle('2027-03-12', fx.TODAY)).toEqual({ title: 'Venerdì', second: '12 marzo' });
    expect(dayTitle('2027-03-16', fx.TODAY)).toEqual({ title: 'Martedì', second: '16 marzo' });
  });
});

describe('agendaSentence — the day and what expires', () => {
  it('says the day in full, the terms past and the ones within seven days', () => {
    // The fixture's week: a payment five days late, a check in two days, a hearing in eight, a term in thirty-eight.
    expect(agendaSentence(fx.weekView.events, fx.TODAY)).toBe('Mercoledì 10 marzo 2027. Udienze e termini: 1 scaduto, 1 entro sette giorni.');
    expect(agendaSentence([fx.eventOverdue, { ...fx.eventOverdue, code: 'E-9' }, fx.eventCheck, { ...fx.eventCheck, code: 'E-8', effectiveDate: fx.TODAY }], fx.TODAY))
      .toBe('Mercoledì 10 marzo 2027. Udienze e termini: 2 scaduti, 2 entro sette giorni.');
  });

  it('with nothing near says so; a closed event and one with no date are neither', () => {
    expect(agendaSentence([fx.eventComputed, fx.eventFiled, fx.eventNoDate], fx.TODAY)).toBe('Mercoledì 10 marzo 2027. Nessuna udienza o termine entro sette giorni.');
    expect(agendaSentence([], fx.TODAY)).toBe('Mercoledì 10 marzo 2027. Nessuna udienza o termine entro sette giorni.');
  });

  it('says only what there is', () => {
    expect(agendaSentence([fx.eventCheck], fx.TODAY)).toBe('Mercoledì 10 marzo 2027. Udienze e termini: 1 entro sette giorni.');
    expect(agendaSentence([fx.eventOverdue], fx.TODAY)).toBe('Mercoledì 10 marzo 2027. Udienze e termini: 1 scaduto.');
  });
});
