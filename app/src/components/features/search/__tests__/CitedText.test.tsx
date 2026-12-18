import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { CitedText } from '../CitedText';
import type { CitationSpan, SpansAnswer } from '../../../../utils/citationSpans';

// The core and the web meet in conventions/contract/citations.json (the example «synthetic-community-gloss»): the core's
// suite gives this answer for this text, and here the web draws it. The example is hand-written.
interface Example { id: string; text: string; answer: SpansAnswer & { spans: CitationSpan[]; region: { start: number; end: number } } }

function example(id: string): Example {
  for (let dir = __dirname; ; dir = dirname(dir)) {
    const candidate = join(dir, 'conventions', 'contract', 'citations.json');
    if (existsSync(candidate)) return (JSON.parse(readFileSync(candidate, 'utf8')) as { examples: Example[] }).examples.find((e) => e.id === id)!;
    if (dirname(dir) === dir) throw new Error('conventions/contract/citations.json not found above ' + __dirname);
  }
}

const GLOSS = example('synthetic-community-gloss');
const drawn = (text: string, answer?: SpansAnswer | null) => render(<CitedText text={text} answer={answer} className="whitespace-pre-wrap" />).container;

describe('CitedText: the contract example of a gloss', () => {
  it('draws the text as it is: the words of every span in place, not a character moved', () => {
    const container = drawn(GLOSS.text, GLOSS.answer);
    expect(container.textContent).toBe(GLOSS.text);
    expect(container.querySelector('p')).toHaveClass('whitespace-pre-wrap');
  });

  it('makes a link of the norm with an article, on its words, as the reader draws it', () => {
    const links = [...drawn(GLOSS.text, GLOSS.answer).querySelectorAll<HTMLElement>('.citation-hover')];
    expect(links.map((a) => a.textContent)).toEqual(['art. 2043 c.c.']);
    const [link] = links;
    expect(link).toHaveAttribute('role', 'link');
    expect(link).toHaveAttribute('tabindex', '0');
    expect(link).not.toHaveClass('citation-deduced');
    expect(JSON.parse(link.dataset.citation!)).toMatchObject({ act_type: 'codice civile', article: '2043' });
    expect(link.dataset.cacheKey).toBeTruthy();
  });

  it('marks «art. 7» with its reason and never links it, and leaves the decision as text', () => {
    const container = drawn(GLOSS.text, GLOSS.answer);
    const open = [...container.querySelectorAll<HTMLElement>('.citation-open')];
    expect(open.map((a) => [a.textContent, a.title])).toEqual([['art. 7', "Riferimento trovato: l'atto non è indicato qui"]]);
    expect(open[0].closest('.citation-hover')).toBeNull();
    expect(container.querySelectorAll('.citation-hover, .citation-open, .decision-cite')).toHaveLength(2);
    expect(container.textContent).toContain('Cass. civ., Sez. III, n. 1234/2020');
  });

  it('draws a deduced norm dashed, with the rule that gave its act', () => {
    const text = 'Vedi anche l’art. 2 e basta.';
    const answer: SpansAnswer = {
      sha256: 'x', status: 'ready', region: { start: 0, end: text.length },
      spans: [{ id: 's1', start: text.indexOf('art. 2'), end: text.indexOf('art. 2') + 6, text: 'art. 2', kind: 'norma', status: 'deduced', reason: null, deduced: { rule: 'same_act' },
        norm: { tipo_atto: 'codice civile', data: null, numero_atto: null, numero_articolo: '2', allegato: null } }],
    };
    const [link] = [...drawn(text, answer).querySelectorAll<HTMLElement>('.citation-hover')];
    expect(link).toHaveClass('citation-deduced');
    expect(link.dataset.deducedRule).toBe('same_act');
  });
});

describe('CitedText: the plain text it always was', () => {
  const plain = (text: string) => drawn(text, null).innerHTML;

  it('is the paragraph and its text, with no answer, one not ready, or one read on other words', () => {
    const expected = `<p class="whitespace-pre-wrap">${GLOSS.text}</p>`;
    expect(drawn(GLOSS.text, undefined).innerHTML).toBe(expected);
    expect(plain(GLOSS.text)).toBe(expected);
    expect(drawn(GLOSS.text, { ...GLOSS.answer, status: 'pending' }).innerHTML).toBe(expected);
    expect(drawn(GLOSS.text, { ...GLOSS.answer, status: 'unknown', spans: undefined }).innerHTML).toBe(expected);
    // An answer about a text of another length is another text's.
    expect(drawn(GLOSS.text, { ...GLOSS.answer, region: { start: 0, end: GLOSS.text.length - 1 } }).innerHTML).toBe(expected);
    expect(drawn(GLOSS.text + ' ', GLOSS.answer).innerHTML).toBe(`<p class="whitespace-pre-wrap">${GLOSS.text} </p>`);
  });

  it('drops a span that is not on its words, and an answer with nothing to show leaves the text as it is', () => {
    const moved: SpansAnswer = { ...GLOSS.answer, spans: GLOSS.answer.spans.map((s) => ({ ...s, start: s.start + 1, end: s.end + 1 })) };
    expect(drawn(GLOSS.text, moved).innerHTML).toBe(drawn(GLOSS.text, null).innerHTML);
    const decisionOnly: SpansAnswer = { ...GLOSS.answer, spans: GLOSS.answer.spans.filter((s) => s.kind === 'giurisprudenza') };
    expect(drawn(GLOSS.text, decisionOnly).innerHTML).toBe(drawn(GLOSS.text, null).innerHTML);
  });

  it('keeps one span of two that overlap, and the text whole', () => {
    const [first, second] = GLOSS.answer.spans;
    const overlapping: SpansAnswer = { ...GLOSS.answer, spans: [first, { ...second, start: first.start + 2, end: first.start + 2 + second.text.length, text: GLOSS.text.slice(first.start + 2, first.start + 2 + second.text.length) }] };
    const container = drawn(GLOSS.text, overlapping);
    expect(container.textContent).toBe(GLOSS.text);
    expect(container.querySelectorAll('.citation-hover')).toHaveLength(1);
  });

  it('never reads a user’s words as HTML, with or without spans', () => {
    const hostile = '<img src=x onerror="alert(1)"> art. 2043 c.c. <b>ok</b>';
    const container = drawn(hostile, {
      sha256: 'x', status: 'ready', region: { start: 0, end: hostile.length },
      spans: [{ id: 's1', start: hostile.indexOf('art.'), end: hostile.indexOf('art.') + 14, text: 'art. 2043 c.c.', kind: 'norma', status: 'resolved', reason: null, deduced: null,
        norm: { tipo_atto: 'codice civile', data: null, numero_atto: null, numero_articolo: '2043', allegato: null } }],
    });
        expect(container.textContent).toBe(hostile);
    expect(container.querySelector('img, b')).toBeNull();
    expect(container.querySelectorAll('.citation-hover')).toHaveLength(1);
    expect(drawn(hostile, null).querySelector('img, b')).toBeNull();
  });
});
