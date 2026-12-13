import { describe, expect, it } from 'vitest';
import { euDatesLines, type EuActDates } from './euActDates';

const TODAY = '2026-12-13';
const none: EuActDates = { entrata_in_vigore: null, applicazione: [], recepimento: [], fine_validita: null };

describe('euDatesLines', () => {
  it('a regulation in force and applying from a later day (GDPR)', () => {
    expect(euDatesLines({ ...none, entrata_in_vigore: '2016-05-24', applicazione: ['2018-05-25'] }, TODAY))
      .toEqual(['In vigore dal 24 maggio 2016', 'Si applica dal 25 maggio 2018']);
  });

  it('a staged application (AI Act), days still to come included', () => {
    expect(euDatesLines({ ...none, entrata_in_vigore: '2024-08-01', applicazione: ['2025-02-02', '2025-08-02', '2026-08-02', '2027-08-02'] }, TODAY))
      .toEqual([
        'In vigore dal 1° agosto 2024',
        'Si applica per gradi, dalle date indicate nell’atto: 2 febbraio 2025, 2 agosto 2025, 2 agosto 2026, 2 agosto 2027',
      ]);
  });

  it('a directive and its deadlines to transpose, the day elided where Italian elides it', () => {
    expect(euDatesLines({ ...none, entrata_in_vigore: '2019-12-16', recepimento: ['2021-12-17', '2023-12-17'] }, TODAY))
      .toEqual(['In vigore dal 16 dicembre 2019', 'Termini di recepimento: 17 dicembre 2021, 17 dicembre 2023']);
    expect(euDatesLines({ ...none, entrata_in_vigore: '2020-08-11' }, TODAY)).toEqual(["In vigore dall'11 agosto 2020"]);
  });

  it('an act no longer in force, and one not in force yet', () => {
    // the end is the last day it held (95/46: 24 May 2018, repealed from the 25th); what applied is no longer said
    expect(euDatesLines({ ...none, entrata_in_vigore: '1995-12-13', applicazione: ['1998-10-24'], fine_validita: '2018-05-24' }, TODAY))
      .toEqual(['Non più in vigore dal 25 maggio 2018']);
    expect(euDatesLines({ ...none, entrata_in_vigore: '2020-01-01', fine_validita: TODAY }, TODAY))
      .toEqual(['In vigore dal 1° gennaio 2020 fino al 13 dicembre 2026']);
    expect(euDatesLines({ ...none, fine_validita: '2030-06-30' }, TODAY)).toEqual(['In vigore fino al 30 giugno 2030']);
    expect(euDatesLines({ ...none, entrata_in_vigore: '2027-01-01', applicazione: ['2028-01-01'] }, TODAY))
      .toEqual(['Entra in vigore il 1° gennaio 2027', 'Si applicherà dal 1° gennaio 2028']);
  });

  it('nothing to say when nothing is known', () => {
    expect(euDatesLines(none, TODAY)).toEqual([]);
  });
});
