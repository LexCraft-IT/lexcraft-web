import { describe, expect, it } from 'vitest';
import { isArticleString } from '../actTree';
import { canonicalArticleNumber } from '../articleSuffixes';
import { parseArticleStructure } from '../articleStructure';
import { extractCitations } from '../citationMatcher';
import { extractArticleRefs, parseLegalCitation } from '../citationParser';
import { readQueryCitation } from '../citationSearch';
import { parseNormattivaUrl } from '../normattivaParser';
import { rebuildNormEntry } from '../sources/normEntry';
import { normalizeArticleId } from '../treeUtils';

// An article numbered with a dot is read whole, wherever a number is read (24 December 2026). «art. 648-ter.1 c.p.»
// (autoriciclaggio) opened art. 648-ter, «art. 601.1 c.p.» art. 601: other articles, with no notice. Real numbers all.
const NUMBERS = [
  '648-ter.1', '601.1', '473-bis.12', '270-bis.1', '25-octies.1', '154.5', '190.1-bis', '60-bis.4-bis', '2409-septiesdecies.1',
  '126-viciesbis', '135-septies-decies', '70-unvicies', '2043', '615-ter',
];
const spellings = (n: string) => [n, n.replace(/-/g, ' '), n.replace(/-/g, '\u2011'), n.replace(/-/g, ' - ')];

describe.each(NUMBERS)('art. %s', (number) => {
  it('is read by the search in every spelling and place', () => {
    for (const typed of spellings(number).filter((s) => !(number === '135-septies-decies' && s.includes(' - ')))) {
      expect(canonicalArticleNumber(typed)).toBe(number);
      for (const query of [`art. ${typed} c.p.`, `${typed} cp`, `cp ${typed}`, `art. ${typed}, comma 2, c.p.`, `art. ${typed} d.lgs. 231/2001`, `d.lgs. 231/2001, art. ${typed}`]) {
        expect(parseLegalCitation(query)?.article, query).toBe(number);
      }
    }
  });

  it('is the article of a link in a text, the full stop left out', () => {
    const text = `Ai sensi dell'art. ${number} c.p. e dell'art. ${number} del codice penale. L'art. ${number}. Il giudice decide.`;
    const found = extractCitations(text, { tipo_atto: 'codice penale' } as Parameters<typeof extractCitations>[1]);
    expect(found.map((c) => c.parsed.article)).toEqual([number, number, number]);
    expect(found[2].text.endsWith(number)).toBe(true);
    expect(extractArticleRefs(`v. art. ${number} c.p.`)[0].numero).toBe(number);
  });

  it('is found, listed, headed, stored and read from its address', () => {
    expect(readQueryCitation(`art. ${number} c.p.`)).toMatchObject({ article: number });
    expect(isArticleString(number.replace(/-/g, ' '))).toBe(true);
    expect(normalizeArticleId(number.replace(/-/g, ''))).toBe(normalizeArticleId(number));
    const raw = `Art. ${number}. (Rubrica)\n\n1. Testo.`;
    const heading = parseArticleStructure(raw).blocks[0];
    expect(raw.slice(heading.start, heading.end)).toContain(number);
    const url = `https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:1990-08-07;241~art${number.replace(/-/g, '')}`;
    if (number !== '135-septies-decies') expect(parseNormattivaUrl(url).params?.article).toBe(number);
  });
});

describe('what is no dotted number', () => {
  const article = (query: string) => parseLegalCitation(query)?.article;

  it('keeps lists, ranges, thousands and dates', () => {
    expect(article('artt. 473-bis.12 e 473-bis.13 c.p.c.')).toBe('473-bis.12,473-bis.13');
    expect(article('artt. 473 bis.12 – 473 bis.15 c.p.c.')).toBe('473-bis.12-473-bis.15');
    expect(article('artt. 1-10 c.c.')).toBe('1-10');
    expect(article('art. 2.043 c.c.')).toBe('2043');
    expect(article('art. 1. c.c.')).toBe('1');
    expect(article('art. 648-ter 1 c.p.')).toBe('648-ter.1');
    const texts = extractCitations('l\'art. 5 del d.lgs. 5.12.2005; l\'art. 3. 1. Il comma', { tipo_atto: 'codice civile' } as Parameters<typeof extractCitations>[1]);
    expect(texts.every((c) => !c.parsed.article?.includes('.'))).toBe(true);
  });

  it('reads the dot of the GDPR and of the Costituzione as the paragraph', () => {
    expect(parseLegalCitation('art. 6.1 reg. UE 2016/679')).toMatchObject({ article: '6', comma: '1' });
    expect(parseLegalCitation('art. 111.2 Cost.')).toMatchObject({ article: '111', comma: '2' });
    expect(extractCitations('ai sensi dell\'art. 6.1 del regolamento (UE) 2016/679')[0].parsed.article).toBe('6');
  });

  it('drops the paragraphs of a list', () => {
    expect(article('artt. 6.1 e 9 reg. UE 2016/679')).toBe('6,9');
    expect(article('articoli 5.1, 5.2 e 9 Cost.')).toBe('5,9');
  });

  it('leaves out a clause after a hyphen', () => {
    expect(article('art. 3-comma 2 c.c.')).toBe('3');
    expect(article('art. 1-ultimo comma l. 241/1990')).toBe('1');
  });

  it.each([['digits', '1'.repeat(20_000)], ['spaces', `1${' '.repeat(20_000)}bis`], ['dots', '1.1'.repeat(7_000)], ['dashes', '1-'.repeat(10_000)]])(
    'reads a long run of %s in no time', (_, run) => {
      const start = performance.now();
      extractCitations(`art. ${run} c.c.`, { tipo_atto: 'codice civile' } as Parameters<typeof extractCitations>[1]);
      canonicalArticleNumber(run);
      expect(performance.now() - start).toBeLessThan(3000);
    });

  it('opens nothing for a number it reads only in part', () => {
    for (const typed of ['648-ter.100', '126-undequinvicies', '601.1.2', '615.ter']) expect(parseLegalCitation(`art. ${typed} c.p.`), typed).toBeNull();
  });

  it('never names the article the first figures of a longer number name', () => {
    for (const query of ['648-ter.1 e 648-ter c.p.', '601.1 e 602 c.p.', '648-ter.100 c.p.']) {
      expect(['648', '601', '648-ter']).not.toContain(parseLegalCitation(query)?.article);
    }
    const penal = { tipo_atto: 'codice penale' } as Parameters<typeof extractCitations>[1];
    for (const typed of ['648-ter.100', '126-undequinvicies', '615.ter']) expect(extractCitations(`l'art. ${typed} c.p. dispone`, penal), typed).toEqual([]);
    expect(extractCitations('ai sensi dell\'art. 2.043. Il giudice', penal)[0].parsed.article).toBe('2043');
  });

  it('reads a paragraph with an ordinal as the paragraph', () => {
    expect(parseLegalCitation('art. 8.3 bis direttiva 2011/16/UE')).toMatchObject({ article: '8', comma: '3-bis' });
    expect(extractCitations('l\'art. 8.3 bis della direttiva 2011/16/UE')[0].parsed.article).toBe('8');
  });

  it('gives a range in a text to the act it names', () => {
    const civil = { tipo_atto: 'codice civile' } as Parameters<typeof extractCitations>[1];
    const [range] = extractCitations('ai sensi degli artt. 473-bis.12-473-bis.15 c.p.c.', civil);
    expect(range.parsed).toMatchObject({ act_type: 'codice di procedura civile', article: '473-bis.12' });
    expect(extractCitations('gli artt. 1321-1324 c.p.', civil)[0].parsed).toMatchObject({ act_type: 'codice penale', article: '1321' });
  });

  it('leaves the ids of an annex as they are', () => {
    expect(normalizeArticleId('all1:2bis')).toBe('all1:2bis');
  });

  it('is not an article of a list or of an entry', () => {
    expect(isArticleString('TITOLO I')).toBe(false);
    expect(rebuildNormEntry({ tipo_atto: 'decreto legislativo', numero_articolo: '60-bis.4-bis' }).ok).toBe(true);
    expect(rebuildNormEntry({ tipo_atto: 'decreto legislativo', numero_articolo: '70-unvicies' }).ok).toBe(true);
    expect(rebuildNormEntry({ tipo_atto: 'decreto legislativo', numero_articolo: '60-bis.4-premi' }).ok).toBe(false);
  });
});
