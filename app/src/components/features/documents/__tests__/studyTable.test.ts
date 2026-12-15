import { describe, expect, it } from 'vitest';
import { extractDecisionCitations } from '../../../../utils/decisionCitationMatcher';
import type { DocumentCitation } from '../documentCandidates';
import { TABLE_MAX_ARTICLES, studyTable, studyTableNotice } from '../studyTable';

const CC = { act_type: 'codice civile' };
const GDPR = { act_type: 'regolamento ue', act_number: '679', date: '2016' };
let at = 0;
const cite = (article: string, act?: DocumentCitation['act']): DocumentCitation =>
  ({ start: (at += 10), end: at + 5, article, state: act ? 'resolved' : 'incomplete', ...(act ? { act } : {}) });

describe('studyTable (Luca 27-11: a dropped document → a study table)', () => {
  it('one search per act, the most cited article first; a row to complete is not opened', () => {
    const table = studyTable([cite('2043', CC), cite('5', GDPR), cite('1218', CC), cite('1218', CC), cite('46')], []);
    expect(table.searches.map((s) => [s.act_type, s.article])).toEqual([['codice civile', '1218,2043'], ['regolamento ue', '5']]);
    expect(table.searches[1]).toMatchObject({ act_number: '679', date: '2016', version: 'vigente' });
    expect(table.articles).toEqual({ found: 3, opened: 3 });
  });

  it('a range opens its first article; «2-bis» stays whole', () => {
    const table = studyTable([cite('1362-1371', CC), cite('2-bis', CC)], []);
    expect(table.searches[0].article).toBe('1362,2-bis');
  });

  it(`opens at most ${TABLE_MAX_ARTICLES} articles and says how many are left`, () => {
    const many = Array.from({ length: 34 }, (_, i) => cite(String(i + 1), CC));
    const table = studyTable(many, []);
    expect(table.articles).toEqual({ found: 34, opened: TABLE_MAX_ARTICLES });
    expect(table.searches[0].article.split(',')).toHaveLength(TABLE_MAX_ARTICLES);
    expect(studyTableNotice(table)).toBe('Aperte 20 norme su 34');
  });

  it('the decisions cited, once each, closed under «Giurisprudenza»', () => {
    const text = 'Come chiarito da Cass. civ., sez. III, n. 1234/2020 e ancora da Cass. civ., sez. III, n. 1234/2020.';
    const table = studyTable([cite('2043', CC)], extractDecisionCitations(text));
    expect(table.decisions).toHaveLength(1);
    expect(studyTableNotice(table)).toBe('Aperta 1 norma · 1 pronuncia in Giurisprudenza');
  });
});
