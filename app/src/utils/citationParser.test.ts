import { describe, it, expect } from 'vitest';
import { FULL_ACT_NAMES, extractArticleRefs, formatParsedCitation, isSearchReady, parseLegalCitation, toApiArticleNumber, withoutPartClauses } from './citationParser';
import type { CustomAlias } from '../types';

describe('formatParsedCitation — date shown in a citation', () => {
  it('shows the year when the resolver answered with a full ISO date', () => {
    // The server resolver returns "2012-06-28" for acts it knows by name; a
    // citation names the year. The full date stays in the search params.
    expect(formatParsedCitation({ article: '18', act_type: 'legge', act_number: '92', date: '2012-06-28', confidence: 1 }))
      .toBe('art. 18 l. 92/2012');
  });

  it('leaves a year-only date alone', () => {
    expect(formatParsedCitation({ article: '5', act_type: 'regolamento ue', act_number: '679', date: '2016', confidence: 1 }))
      .toBe('art. 5 reg. (UE) 2016/679');
  });

  it('keeps a codice without number or date unchanged', () => {
    expect(formatParsedCitation({ article: '2043', act_type: 'codice civile', confidence: 1 }))
      .toBe('art. 2043 c.c.');
  });
});

// EU acts are cited "year/number" since 2015 ("Regolamento (UE) 2016/679",
// "Regolamento (UE) 2024/2847"), and Italian practice also writes the pair
// the other way round ("reg. ue 679/2016"). The parser must accept both, and
// the "(UE)" marker in parentheses is the official spelling, not noise.
describe('parseLegalCitation — EU acts', () => {
  const parse = (input: string) => parseLegalCitation(input);

  it('reads "Regolamento (UE) 2024/2847 art. 1" as number 2847 of 2024', () => {
    const r = parse('Regolamento (UE) 2024/2847 art. 1');
    expect(r).toMatchObject({ act_type: 'Regolamento UE', act_number: '2847', date: '2024', article: '1' });
    expect(isSearchReady(r)).toBe(true);
  });

  it('recognises the act even without an article', () => {
    const r = parse('Regolamento (UE) 2024/2847');
    expect(r).toMatchObject({ act_type: 'Regolamento UE', act_number: '2847', date: '2024' });
    expect(r?.article).toBeUndefined();
  });

  it('accepts the "Reg. UE" abbreviation without parentheses', () => {
    expect(parse('Reg. UE 2024/2847 art. 1'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '2847', date: '2024', article: '1' });
  });

  it('still accepts the Italian order number/year', () => {
    expect(parse('reg. ue 2847/2024 art. 1'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '2847', date: '2024', article: '1' });
  });

  it('tolerates "n." before the pair', () => {
    expect(parse('Regolamento (UE) n. 2016/679 art. 5'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '679', date: '2016', article: '5' });
  });

  it('places the article before the act', () => {
    expect(parse('art. 5 regolamento (ue) 2016/679'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '679', date: '2016', article: '5' });
  });

  it('maps a pre-Lisbon "(CE)" regulation to the same EU type', () => {
    expect(parse('Regolamento (CE) n. 1/2003 art. 3'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '1', date: '2003', article: '3' });
  });

  it('expands a two-digit year in the old "(CEE)" numbering', () => {
    expect(parse('Regolamento (CEE) n. 2913/92 art. 4'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '2913', date: '1992', article: '4' });
  });

  it('keeps number-first when both halves look like years before 2015', () => {
    // Regulation (EC) No 2006/2004: number 2006, year 2004.
    expect(parse('Regolamento (CE) n. 2006/2004 art. 3'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '2006', date: '2004', article: '3' });
  });

  it('reads a directive in the new numbering', () => {
    expect(parse('Direttiva (UE) 2016/680 art. 3'))
      .toMatchObject({ act_type: 'Direttiva UE', act_number: '680', date: '2016', article: '3' });
  });

  it('reads an old directive with the trailing "/CE" marker', () => {
    expect(parse('Direttiva 2002/58/CE art. 5'))
      .toMatchObject({ act_type: 'Direttiva UE', act_number: '58', date: '2002', article: '5' });
  });

  it('expands a two-digit year in an old directive', () => {
    expect(parse('Direttiva 95/46/CE art. 6'))
      .toMatchObject({ act_type: 'Direttiva UE', act_number: '46', date: '1995', article: '6' });
  });

  it('accepts the Italian order for a directive abbreviation', () => {
    expect(parse('dir. ue 2555/2022 art. 21'))
      .toMatchObject({ act_type: 'Direttiva UE', act_number: '2555', date: '2022', article: '21' });
  });

  it('leaves Italian acts on the number/year reading', () => {
    expect(parse('l. 241/1990 art. 1'))
      .toMatchObject({ act_type: 'legge', act_number: '241', date: '1990', article: '1' });
  });
});

describe('parseLegalCitation — EU acts, hardening', () => {
  const parse = (input: string) => parseLegalCitation(input);

  it('does not read a day/month/year date as an EU pair', () => {
    const r = parse('direttiva 1/2/2016 art. 1');
    expect(r?.act_type).toBeUndefined();
    expect(isSearchReady(r)).toBe(false);
  });

  it('refuses a pair in which no half can be the year', () => {
    const r = parse('reg. ue 123/456 art. 1');
    expect(r?.date).toBeUndefined();
    expect(isSearchReady(r)).toBe(false);
  });

  it('keeps a (CE) act on the old numbering even when the first half reads as a recent year', () => {
    expect(parse('Regolamento (CE) n. 2015/2006 art. 1'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '2015', date: '2006', article: '1' });
  });

  it('reads an implementing regulation', () => {
    expect(parse('regolamento di esecuzione (UE) 2015/2447 art. 3'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '2447', date: '2015', article: '3' });
  });

  it('reads a delegated regulation', () => {
    expect(parse('Regolamento delegato (UE) 2015/2446 art. 1'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '2446', date: '2015', article: '1' });
  });

  it('reads a three-letter trailing marker', () => {
    expect(parse('Direttiva 93/13/CEE art. 3'))
      .toMatchObject({ act_type: 'Direttiva UE', act_number: '13', date: '1993', article: '3' });
  });

  it('strips parentheses for every act, not only EU ones', () => {
    expect(parse('art. 2043 (codice civile)')).toMatchObject({ act_type: 'codice civile', article: '2043' });
  });

  it('expands a two-digit year on the same pivot as the backend', () => {
    expect(parse('l. 89/35 art. 1')).toMatchObject({ act_type: 'legge', act_number: '89', date: '1935' });
    expect(parse('d.lgs. 36/23 art. 1')).toMatchObject({ act_type: 'decreto legislativo', act_number: '36', date: '2023' });
  });

  it('does not take a three-digit second half for a year', () => {
    const r = parse('legge 241/456 art. 1');
    expect(r?.act_type).toBe('legge');
    expect(r?.date).toBeUndefined();
  });

  it('does not throw on a custom alias trigger that carries regex characters', () => {
    const alias = (trigger: string): CustomAlias => ({
      id: 'a1', trigger, type: 'reference', expandTo: 'GDPR', createdAt: '', usageCount: 0,
      searchParams: { act_type: 'Regolamento UE', act_number: '679', date: '2016' },
    });
    // "c++" once built the regex /\bc++\b/, which throws on construction.
    expect(() => parseLegalCitation('art. 5 gdpr', [alias('c++')])).not.toThrow();
    expect(parseLegalCitation('art. 5 reg+ue', [alias('reg+ue')]))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '679', date: '2016', article: '5', fromAlias: true });
  });

  it('matches a custom alias trigger written with parentheses', () => {
    const alias: CustomAlias = {
      id: 'a2', trigger: 'reg (ue)', type: 'reference', expandTo: 'GDPR', createdAt: '', usageCount: 0,
      searchParams: { act_type: 'Regolamento UE', act_number: '679', date: '2016' },
    };
    expect(parseLegalCitation('art. 5 reg (ue)', [alias]))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '679', date: '2016', article: '5', fromAlias: true });
  });
});

describe('parseLegalCitation — full dates and article lists', () => {
  const parse = (input: string) => parseLegalCitation(input);

  it('reads a day/month/year date before the act number', () => {
    expect(parse('art. 1 legge 7/8/1990 n. 241'))
      .toMatchObject({ act_type: 'legge', act_number: '241', date: '1990-08-07', article: '1' });
  });

  it('reads an Italian long date', () => {
    expect(parse('legge 7 agosto 1990 n. 241 art. 1'))
      .toMatchObject({ act_type: 'legge', act_number: '241', date: '1990-08-07', article: '1' });
  });

  it('reads an ISO date', () => {
    expect(parse('art. 1 legge 1990-08-07 n. 241'))
      .toMatchObject({ act_type: 'legge', act_number: '241', date: '1990-08-07', article: '1' });
  });

  it('shows only the year of a full date in the preview', () => {
    expect(formatParsedCitation(parse('art. 1 legge 7/8/1990 n. 241')!)).toBe('art. 1 l. 241/1990');
  });

  it('collects an "e"-separated list of articles', () => {
    expect(parse('artt. 5 e 6 cc')).toMatchObject({ act_type: 'codice civile', article: '5,6' });
  });

  it('collects a comma-and-e list without reading a member as the act number', () => {
    const r = parse('artt. 1, 2 e 3 cc');
    expect(r).toMatchObject({ act_type: 'codice civile', article: '1,2,3' });
    expect(r?.act_number).toBeUndefined();
  });

  it('keeps a range', () => {
    expect(parse('artt. 1-10 cc')).toMatchObject({ act_type: 'codice civile', article: '1-10' });
  });

  it('collects a list on an EU act', () => {
    expect(parse('reg. ue 2016/679 artt. 5 e 6'))
      .toMatchObject({ act_type: 'Regolamento UE', act_number: '679', date: '2016', article: '5,6' });
  });

  it('still separates the act from the article on a comma', () => {
    expect(parse('d.lgs. 196/2003, art. 7'))
      .toMatchObject({ act_type: 'decreto legislativo', act_number: '196', date: '2003', article: '7' });
  });
});

describe('parseLegalCitation — comma clauses', () => {
  const parse = (input: string) => parseLegalCitation(input);

  it('does not read "comma 1" as the act number', () => {
    const r = parse('art. 5, comma 1, cc');
    expect(r).toMatchObject({ act_type: 'codice civile', article: '5' });
    expect(r?.act_number).toBeUndefined();
  });

  it('skips a comma and letter clause before a numbered act', () => {
    expect(parse('art. 2, co. 3, lett. b) d.lgs. 196/2003'))
      .toMatchObject({ act_type: 'decreto legislativo', act_number: '196', date: '2003', article: '2' });
  });
});

describe('parseLegalCitation — date sanity', () => {
  const parse = (input: string) => parseLegalCitation(input);

  it('rejects an impossible month and does not feed it to the number/year pair', () => {
    expect(parse('art. 1 legge 31/13/1990 n. 400'))
      .toMatchObject({ act_type: 'legge', act_number: '400', date: '1990' });
  });

  it('keeps searching after an impossible date', () => {
    expect(parse('art. 1 legge 31/13/1990 del 12 agosto 1991 n. 400')?.date).toBe('1991-08-12');
  });
});

describe('FULL_ACT_NAMES', () => {
  it('lists the acts a text can name in full, without the numbered ones or the abbreviations', () => {
    const names = FULL_ACT_NAMES.map(([name]) => name);
    expect(names).toEqual(expect.arrayContaining(['codice civile', 'codice penale', 'costituzione', 'codice del consumo']));
    for (const excluded of ['legge', 'decreto legislativo', 'cc', 'cost', 'c.c.', 'tue']) {
      expect(names).not.toContain(excluded);
    }
  });

  it('maps every name to the act type the palette resolves it to', () => {
    expect(Object.fromEntries(FULL_ACT_NAMES)).toMatchObject({ 'codice civile': 'codice civile', 'costituzione': 'costituzione' });
  });
});

describe('ordinals are not numbering suffixes', () => {
  it('parseLegalCitation reads "art. 480 terzo comma c.p.c." as article 480', () => {
    expect(parseLegalCitation('art. 480 terzo comma c.p.c.'))
      .toMatchObject({ act_type: 'codice di procedura civile', article: '480' });
  });

  it('extractArticleRefs reads "articolo 480 terzo comma" as article 480', () => {
    const refs = extractArticleRefs("nell'articolo 480 terzo comma, con atto", 'codice di procedura civile');
    expect(refs.map(r => r.numero)).toEqual(["480"]);
  });

  it('extractArticleRefs still reads a spaced suffix', () => {
    const refs = extractArticleRefs("l'articolo 480 ter e l'art. 615-bis", 'codice di procedura civile');
    expect(refs.map(r => r.numero)).toEqual(['480-ter', '615-bis']);
  });
});

describe('toApiArticleNumber', () => {
  it('writes every suffix form the way parse_article_input reads it', () => {
    expect(toApiArticleNumber('480 ter')).toBe('480-ter');
    expect(toApiArticleNumber('480ter')).toBe('480-ter');
    expect(toApiArticleNumber('480 - ter')).toBe('480-ter');
    expect(toApiArticleNumber('480-ter')).toBe('480-ter');
    expect(toApiArticleNumber('480')).toBe('480');
    expect(toApiArticleNumber('1 - 10')).toBe('1-10');
    // The suffix table, not a private list: a long suffix must hyphenate too.
    expect(toApiArticleNumber('25 quinquiesdecies')).toBe('25-quinquiesdecies');
  });
});

// Same gap as the in-text matcher: the command palette parses what the user
// types, and "art. 25-terdecies d.lgs. 231/2001" used to reach the API as
// article "25-ter" — an article that exists, so nothing looked wrong.
describe('parseLegalCitation — article suffixes past decies', () => {
  const parse = (input: string) => parseLegalCitation(input);

  it.each([
    'undecies', 'duodecies', 'terdecies', 'quaterdecies',
    'quinquiesdecies', 'sexiesdecies', 'septiesdecies', 'undevicies', 'nonies',
  ])('keeps "art. 25-%s d.lgs. 231/2001" whole', (suffix) => {
    expect(parse(`art. 25-${suffix} d.lgs. 231/2001`))
      .toMatchObject({ act_type: 'decreto legislativo', act_number: '231', date: '2001', article: `25-${suffix}` });
  });

  it('reads art. 21-nonies l. 241/1990 as itself, never as art. 21 (Normattiva spells the ninth «nonies»)', () => {
    expect(parse('art. 21-nonies l. 241/1990')).toMatchObject({ act_type: 'legge', act_number: '241', article: '21-nonies' });
    expect(parse('art. 21 nonies legge 241/1990')).toMatchObject({ article: '21-nonies' });
  });

  it('normalises the spaced spelling to the API form', () => {
    expect(parse('art. 25 terdecies d.lgs. 231/2001'))
      .toMatchObject({ act_type: 'decreto legislativo', act_number: '231', article: '25-terdecies' });
  });

  it('collects a list of long suffixes', () => {
    expect(parse('artt. 25-undecies e 25-terdecies d.lgs. 231/2001'))
      .toMatchObject({ act_type: 'decreto legislativo', act_number: '231', article: '25-undecies,25-terdecies' });
  });

  it('reads a standalone long suffix once the act type is known', () => {
    // Senza "art.": è il ramo STANDALONE_NUMBER_PATTERN.
    expect(parse('dlgs 231/2001 25 quinquiesdecies'))
      .toMatchObject({ act_type: 'decreto legislativo', act_number: '231', article: '25-quinquiesdecies' });
  });
});

describe('extractArticleRefs — article suffixes past decies', () => {
  it('extracts the whole suffix from a footnote', () => {
    const refs = extractArticleRefs('cfr. art. 25-septiesdecies e art. 25-ter', 'decreto legislativo');
    expect(refs.map(r => r.numero)).toEqual(['25-septiesdecies', '25-ter']);
  });
});

// The palette reads what a user types or pastes, and `extractArticleRefs` reads footnotes: a long
// run of spaces must cost time proportional to its length (a quadratic time froze the tab).
describe('the palette parser — long runs in linear time', () => {
  const spaces = ' '.repeat(100_000);
  const hostile: Record<string, string> = {
    'spaces after «regolamento»': `regolamento${spaces}x`,
    'spaces after «regolamento (»': `regolamento (${spaces}ue`,
    'spaces inside a marker': `regolamento (ue${spaces}) 2016/679`,
    'spaces after «reg. ue»': `reg. ue${spaces}2016${spaces}/${spaces}679`,
    'spaces after «direttiva»': `direttiva${spaces}95/46`,
    'spaces after «direttiva (UE)»': `direttiva (UE)${spaces}2016/680`,
    'spaces after «art. 1» and «direttiva (UE)»': `art. 1 della direttiva (UE)${spaces}x`,
    'spaces after «art. 1»': `art. 1${spaces}x`,
    'spaces after «art. 1» and a code': `art. 1${spaces}c.c.`,
    'spaces after «art.»': `art.${spaces}1`,
    'spaces after «art. 1-»': `art. 1-${spaces}x`,
    'spaces around a hyphen': `art. 1${spaces}-${spaces}bis`,
    'spaces after an act': `legge 241/1990${spaces}x`,
    'spaces inside an act': `legge${spaces}241${spaces}/${spaces}1990`,
    'a long number': `art. ${'1'.repeat(100_000)}x`,
  };

  for (const [name, text] of Object.entries(hostile)) {
    it(name, () => {
      const start = performance.now();
      parseLegalCitation(text);
      extractArticleRefs(text);
      expect(performance.now() - start).toBeLessThan(1500);
    });
  }

  it('still reads an article across a gap of spaces and a spaced suffix', () => {
    expect(extractArticleRefs(`art. 5${' '.repeat(500)}c.c.`)).toEqual([{ numero: '5', tipoAtto: 'codice civile', confidence: 0.9 }]);
    expect(extractArticleRefs('art. 5 - bis e art. 6-ter').map((r) => r.numero)).toEqual(['5-bis', '6-ter']);
  });
});

// The owners' walkthrough of 12 December 2026: «se io inverto cc e 2043 non lo piglia». After a code's sigla, or the
// Constitution's, a bare number can only be the article: a code has no number of its own.
describe('a code and a bare number: the number is the article', () => {
  it.each([
    ['cc 2043', 'codice civile', '2043'],
    ['2043 cc', 'codice civile', '2043'],
    ['c.c. 2043', 'codice civile', '2043'],
    ['2043 c.c.', 'codice civile', '2043'],
    ['codice civile 2043', 'codice civile', '2043'],
    ['cp 575', 'codice penale', '575'],
    ['575 c.p.', 'codice penale', '575'],
    ['cpc 115', 'codice di procedura civile', '115'],
    ['cost 3', 'costituzione', '3'],
  ])('%s', (input, act, article) => {
    const parsed = parseLegalCitation(input);
    expect(parsed).toMatchObject({ act_type: act, article });
    expect(parsed?.date).toBeUndefined();
    expect(parsed?.act_number).toBeUndefined();
  });

  it('a numbered act keeps its number and year', () => {
    expect(parseLegalCitation('l. 241/1990')).toMatchObject({ act_number: '241', date: '1990' });
    expect(parseLegalCitation('legge 241 1990')?.article).toBeUndefined();
  });
});

describe('the paragraph and the letter of an article (the palette, «art. 6 GDPR par. 1 lett. f)»)', () => {
  it('are not the number of the act', () => {
    for (const typed of ['art. 6 c.c. par. 1', 'art. 6 c.c. par. 1 lett. f)', 'art. 6 cc paragrafo 1, lettera f)', 'art. 6, par. 1, lett. f), c.c.']) {
      const parsed = parseLegalCitation(typed);
      expect(parsed, typed).toMatchObject({ act_type: 'codice civile', article: '6' });
      expect(parsed?.act_number, typed).toBeUndefined();
    }
  });

  it('leave the EU act as the typed number and year give it', () => {
    expect(parseLegalCitation('art. 6 reg. (UE) 2016/679 par. 1 lett. f)')).toMatchObject({
      act_type: 'Regolamento UE', act_number: '679', date: '2016', article: '6',
    });
  });

  it('do not eat the comma or the abbreviation that follows', () => {
    expect(parseLegalCitation('art. 5 comma 1 lett. b) c.p.c.')).toMatchObject({ act_type: 'codice di procedura civile', article: '5', comma: '1' });
    expect(parseLegalCitation('art. 6 lett. c.c.')?.act_type).toBe('codice civile');
  });
});

describe('the paragraph clause in linear time', () => {
  it('reads long runs of spaces and repeated clauses quickly', () => {
    for (const text of [`art. 6 par. 1${' '.repeat(100_000)}x`, `art. 6${' '.repeat(100_000)}par. 1`, `${'par. 1 '.repeat(15_000)}x`, `${'par '.repeat(25_000)}x`, `${'lett. '.repeat(15_000)}x`, `art. 6 par. 1,${' '.repeat(100_000)}lett`]) {
      const began = performance.now();
      withoutPartClauses(text);
      expect(performance.now() - began, text.slice(0, 20)).toBeLessThan(2000);
    }
  });
});

// The suffix of a letter or of a paragraph belongs to it: stripped apart, «b-bis)» left «-bis)» to make art. 2-bis.
describe('the paragraph and the letter with a suffix, and the words that only begin like «lett.»', () => {
  it('keeps the article as typed', () => {
    expect(parseLegalCitation('art. 2 lett. b-bis) d.lgs. 81/2008')).toMatchObject({ act_type: 'decreto legislativo', act_number: '81', date: '2008', article: '2' });
    expect(parseLegalCitation('art. 3 par. 2-bis reg. ue 2016/679')).toMatchObject({ act_type: 'Regolamento UE', act_number: '679', date: '2016', article: '3' });
    expect(parseLegalCitation('art. 3 paragrafo 2bis reg. ue 2016/679')).toMatchObject({ article: '3' });
  });

  it('drops a two-letter letter, with its suffix', () => {
    expect(withoutPartClauses('art. 6 GDPR par. 1 lett. aa)')).toBe('art. 6 GDPR');
    expect(withoutPartClauses('art. 6 GDPR lettera b-bis)')).toBe('art. 6 GDPR');
    expect(withoutPartClauses('art. 6 GDPR par. 2-bis lett. f)')).toBe('art. 6 GDPR');
  });

  it('does not take «letto», «letta», «lette», «letti» for «lett.» and a letter', () => {
    for (const word of ['letto', 'letta', 'lette', 'letti', 'lettere']) {
      const typed = `art. 6 GDPR ${word}`;
      expect(withoutPartClauses(typed), typed).toBe(typed);
    }
    expect(withoutPartClauses('art. 6 GDPR lett b)')).toBe('art. 6 GDPR');
  });

  it('is linear on «lett.» runs and long suffixes', () => {
    for (const text of [`${'lett. b-'.repeat(10_000)}x`, `par. 1${'a'.repeat(100_000)}`, `lett.${' '.repeat(100_000)}b-`, `${'lett '.repeat(20_000)}x`]) {
      const began = performance.now();
      withoutPartClauses(text);
      expect(performance.now() - began, text.slice(0, 20)).toBeLessThan(2000);
    }
  });
});

describe('what follows the article is never the article', () => {
  it.each([
    ['61 n. 2 c.p.', '61', undefined], ['c.p. 61 n. 2', '61', undefined], ['c.p.c. 360 n. 5', '360', undefined], ['360 nn. 3 e 5 cpc', '360', undefined],
    ['601.1 n. 2 c.p.', '601.1', undefined], ['cost n. 5', '5', undefined],
    ['cc 2043 comma 1 bis', '2043', '1-bis'], ['2043 cc comma 1-bis', '2043', '1-bis'], ['cc 2043, comma 4-bis', '2043', '4-bis'], ['cc 2043 bis', '2043-bis', undefined],
  ])('%s → art. %s', (query, article, comma) => {
    expect(parseLegalCitation(query)).toMatchObject({ article, ...(comma ? { comma } : {}) });
  });

  it.each(['c.p. 126-undequinvicies', 'cp 126 undequinvicies', '126-undequinvicies cp'])('an ordinal of no table opens nothing: %s', (query) => {
    expect(parseLegalCitation(query)?.article).toBeUndefined();
  });
});
