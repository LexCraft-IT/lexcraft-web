import { describe, expect, it } from 'vitest';
import { searchRequestBody } from './searchRequest';
import type { SearchParams } from '../types';

const NORM = { act_type: 'codice civile', act_number: '', date: '', article: '2043', version: 'vigente' as const };

describe('searchRequestBody: what a search sends to the sources service', () => {
  it('keeps the norm and drops where the result lands on this screen', () => {
    const params: SearchParams = {
      ...NORM,
      version_date: '2020-01-01',
      annex: '2',
      // The name of a file dropped on the desk, of a dossier or of a practice: often a client's.
      tabLabel: 'atto-di-citazione-cliente',
      targetPracticeId: 'practice-1',
      besideId: 'window-1',
      filters: { source: 'normattiva', onlyHistorical: false, yearFrom: 1990, yearTo: 2020 },
    };
    expect(searchRequestBody(params)).toEqual({ ...NORM, version_date: '2020-01-01', annex: '2' });
  });

  it('names its fields: one it does not know never travels', () => {
    // A link opened from outside, or a field added to SearchParams later.
    const params = { ...NORM, clientName: 'cliente', note: 'riservata' } as SearchParams;
    expect(Object.keys(searchRequestBody(params)).sort()).toEqual(['act_number', 'act_type', 'article', 'date', 'version']);
  });

  it('sends each norm field as it was given: an empty annex is the main text, an absent one is no choice', () => {
    expect(searchRequestBody({ ...NORM, annex: '' })).toEqual({ ...NORM, annex: '' });
    expect(searchRequestBody({ ...NORM, version_date: '' })).toEqual({ ...NORM, version_date: '' });
    expect('annex' in searchRequestBody(NORM)).toBe(false);
    expect('version_date' in searchRequestBody({ ...NORM, version_date: undefined })).toBe(false);
  });
});
