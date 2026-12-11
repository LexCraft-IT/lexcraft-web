import { afterEach, describe, expect, it } from 'vitest';
import { isSearchReady, parseLegalCitation } from '../citationParser';
import { citationFromServer } from '../normQuery';
import { citationSearchParams } from '../../hooks/useSearchQuery';
import { searchRequestBody } from '../searchRequest';
import { setArticlePartsSwitch } from '../../store/articlePartsSwitch';

// «art. 1, comma 773, l. 296/2006» opens the part of the article that holds the comma (G-387).

const filters = { source: 'all' as const, onlyHistorical: false };
afterEach(() => setArticlePartsSwitch(false));

describe('the comma a citation names', () => {
  it.each([
    ['art. 1, comma 773, l. 296/2006', '773'],
    ['art 1 co. 773 legge 296 del 2006', '773'],
    ['art. 1 c. 773 l. 296/2006', '773'],
    ['art. 1 l. 296/2006 comma 773', '773'],
    ['comma 773 art. 1 l. 296/2006', '773'],
    ['art. 1, comma 4-bis, l. 296/2006', '4-bis'],
    ['art. 1 comma 4 bis l. 296/2006', '4-bis'],
    ['art. 1, comma 773, lett. a), l. 296/2006', '773'],
  ])('%s', (typed, comma) => {
    expect(parseLegalCitation(typed)).toMatchObject({ act_type: 'legge', act_number: '296', date: '2006', article: '1', comma });
  });

  it('reads «1° comma» after the act', () => {
    expect(parseLegalCitation('art. 3 Cost. 1° comma')).toMatchObject({ act_type: 'costituzione', article: '3', comma: '1' });
  });

  it.each(['art. 1 l. 296/2006', 'artt. 1-3, comma 2, l. 296/2006', 'artt. 1, 2 e 3, comma 2, l. 241/1990', 'art. 2, commi 3 e 4, l. 241/1990', 'art. 2043 c.c.', 'art. 5 c.p.c.'])(
    '%s names none', (typed) => {
      expect(parseLegalCitation(typed)).not.toBeNull();
      expect(parseLegalCitation(typed)).not.toHaveProperty('comma');
    });

  it('comes from the server\'s reading too', () => {
    expect(citationFromServer({ recognized: true, parsed: { act_type: 'legge', article: '1', comma: '773' } })).toMatchObject({ comma: '773' });
    expect(citationFromServer({ recognized: true, parsed: { act_type: 'legge', article: '1', comma: null } })).not.toHaveProperty('comma');
  });
});

describe('the search of a comma', () => {
  const citation = parseLegalCitation('art. 1, comma 773, l. 296/2006')!;

  it('asks for it with the parts on; off, the search is the one of before', () => {
    expect(isSearchReady(citation)).toBe(true);
    expect(searchRequestBody(citationSearchParams(citation, { filters }))).not.toHaveProperty('comma');
    setArticlePartsSwitch(true);
    expect(searchRequestBody(citationSearchParams(citation, { filters }))).toMatchObject({ article: '1', comma: '773' });
  });
});
