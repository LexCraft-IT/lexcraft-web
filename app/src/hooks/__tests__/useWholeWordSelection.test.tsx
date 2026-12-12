import { useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { wrapCitationsInHtml } from '../../utils/citationMatcher';
import { readerRange, useWholeWordSelection } from '../useWholeWordSelection';

const HTML = wrapCitationsInHtml('<p>Si applica l\'art. 575 del codice penale, salvo il 2027, a ogni caso.</p>');

function Host() {
  const ref = useRef<HTMLDivElement>(null);
  useWholeWordSelection(ref);
  return <div ref={ref} data-testid="host" dangerouslySetInnerHTML={{ __html: HTML }} />;
}

/** A range over `text`'s characters [from, to) in the host's text, whatever spans it crosses. */
function rangeOf(root: HTMLElement, from: number, to: number): Range {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let at = 0;
  let started = false;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const end = at + node.data.length;
    if (!started && from < end) { range.setStart(node, from - at); started = true; }
    if (to <= end) { range.setEnd(node, to - at); break; }
    at = end;
  }
  return range;
}

const select = (root: HTMLElement, from: number, to: number) => {
  const range = rangeOf(root, from, to);
  const selection = document.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  return selection;
};

describe('useWholeWordSelection', () => {
  it('a piece of a word, outside any citation, takes the whole word', () => {
    render(<Host />);
    const root = screen.getByTestId('host');
    const text = root.textContent!;
    const at = text.indexOf('ogni');
    const selection = select(root, at + 1, at + 3);
    fireEvent.pointerUp(root);
    expect(selection.toString()).toBe('ogni');
  });

  it('a piece of a citation takes the citation whole', () => {
    render(<Host />);
    const root = screen.getByTestId('host');
    const cite = root.querySelector('.citation-hover')!;
    expect(cite).not.toBeNull();
    const text = root.textContent!;
    const at = text.indexOf('penale');
    const selection = select(root, at + 2, at + 4);
    fireEvent.pointerUp(root);
    expect(selection.toString()).toContain(cite.textContent!.trim());
  });

  it('a selection already on whole words is left alone', () => {
    render(<Host />);
    const root = screen.getByTestId('host');
    const text = root.textContent!;
    const at = text.indexOf('salvo');
    const range = rangeOf(root, at, at + 5);
    expect(readerRange(root, range)).toBe(range);
  });

  it('the same norm cited again further on is not taken in (its spans share a key)', () => {
    const html = wrapCitationsInHtml('<p>Vedi l\'art. 2043 c.c. qui. Molte altre parole in mezzo. E di nuovo l\'art. 2043 c.c. alla fine.</p>');
    function Twice() {
      const ref = useRef<HTMLDivElement>(null);
      useWholeWordSelection(ref);
      return <div ref={ref} data-testid="twice" dangerouslySetInnerHTML={{ __html: html }} />;
    }
    render(<Twice />);
    const root = screen.getByTestId('twice');
    const [first] = root.querySelectorAll('.citation-hover');
    const text = root.textContent!;
    const at = text.indexOf(first.textContent!) + 1;
    const selection = select(root, at, at + 2);
    fireEvent.pointerUp(root);
    expect(selection.toString()).toBe(first.textContent);
    expect(selection.toString()).not.toContain('Molte');
  });
});
