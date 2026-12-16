import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PrivacyPage } from '../PrivacyPage';
import { NOTICE_MARKDOWN, noticeTitle, noticeVersion, parseInline, parseNotice, sectionId } from '../../content/privacy/privacyNotice';

beforeEach(() => {
  // jsdom draws nothing, so it has no scrollIntoView.
  Element.prototype.scrollIntoView = vi.fn();
});

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <PrivacyPage />
    </MemoryRouter>,
  );

/**
 * The notice's characters, its Markdown marks and all whitespace aside, in the order a reader meets them: a block at a
 * time, a table a cell at a time (its head too where it is drawn once, on a wide screen; on a phone each card repeats it
 * as labels).
 */
function characters(markdown: string, tableHead: boolean): string[] {
  const squeeze = (text: string) => text.replace(/\*\*|`/g, '').replace(/\s+/g, '');
  const units: string[] = [];
  for (const block of markdown.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = block.split('\n');
    if (lines.length > 1 && /^\|?\s*-{3,}/.test(lines[1].trim())) {
      const cells = (line: string) => line.trim().replace(/^\||\|$/g, '').split('|').map(squeeze);
      if (tableHead) units.push(...cells(lines[0]));
      for (const row of lines.slice(2)) units.push(...cells(row));
    } else {
      units.push(squeeze(lines.map((line) => line.replace(/^#{1,2} /, '').replace(/^- /, '')).join('\n')));
    }
  }
  return units.filter(Boolean);
}

describe('parseNotice', () => {
  it('reads sections, paragraphs, lists with their continued lines, and tables', () => {
    const blocks = parseNotice(
      ['# Titolo', '', '## 1. Chi', 'una riga', 'e la seguente.', '', '- primo', '  continua', '- secondo', '', '| a | b |', '| --- | --- |', '| **x** | y |'].join('\n'),
    );
    expect(blocks).toEqual([
      { kind: 'section', id: 'sezione-1', text: '1. Chi' },
      { kind: 'paragraph', text: 'una riga e la seguente.' },
      { kind: 'list', items: ['primo continua', 'secondo'] },
      { kind: 'table', head: ['a', 'b'], rows: [['**x**', 'y']] },
    ]);
  });

  it('names a section by its number, or by its words', () => {
    expect(sectionId('6. Cookie e memoria del browser')).toBe('sezione-6');
    expect(sectionId('In breve')).toBe('in-breve');
  });

  it('keeps a line it cannot read as a paragraph of its own, and moves on', () => {
    expect(parseNotice('### x\n| a |\ntesto')).toEqual([
      { kind: 'paragraph', text: '### x' },
      { kind: 'paragraph', text: '| a |' },
      { kind: 'paragraph', text: 'testo' },
    ]);
  });

  it('reads the title and the date with Windows line ends too', () => {
    expect(noticeTitle('# Titolo\r\n\r\nVersione del 1 gennaio 2027.\r\n')).toBe('Titolo');
    expect(noticeVersion('# Titolo\r\n\r\nVersione del 1 gennaio 2027.\r\n')).toBe('Versione del 1 gennaio 2027.');
  });

  it('keeps an unmatched mark as text', () => {
    expect(parseInline('**a** e `b` e **c')).toEqual([
      { kind: 'bold', text: 'a' },
      { kind: 'text', text: ' e ' },
      { kind: 'code', text: 'b' },
      { kind: 'text', text: ' e **c' },
    ]);
  });
});

describe('PrivacyPage', () => {
  it('is titled with the notice’s own title and dated', () => {
    renderAt('/privacy');
    expect(screen.getByRole('heading', { level: 1, name: 'Informativa sul trattamento dei dati personali — LexCraft' })).toBeInTheDocument();
    expect(screen.getByText(/^Versione del \d+ \w+ \d{4}\.$/)).toBeInTheDocument();
  });

  // A wide screen reads the tables, a phone the cards: each view, on its own, holds every character, in order.
  it.each([
    ['a wide screen', 'ul.md\\:hidden', true],
    ['a phone', 'table', false],
  ])('shows every character of the approved notice, in order, on %s', (_view, hidden, tableHead) => {
    const { container } = renderAt('/privacy');
    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelectorAll(hidden).forEach((other) => other.remove());
    const shown = (clone.textContent ?? '').replace(/\s+/g, '');
    let from = 0;
    for (const block of characters(NOTICE_MARKDOWN, tableHead)) {
      const at = shown.indexOf(block, from);
      expect(at, block.slice(0, 60)).toBeGreaterThanOrEqual(0);
      from = at + block.length;
    }
  });

  // «Acco/unt» (Guglielmo on 1.83.1): `overflow-wrap: anywhere` let the table break a word at any letter. A word breaks
  // only when longer than its whole column, and the first column is as wide as its longest word.
  it('never breaks a word of a table at any letter, and fits the first column to its longest word', () => {
    const { container } = renderAt('/privacy');
    const tables = [...container.querySelectorAll('table')];
    expect(tables.length).toBeGreaterThan(0);
    for (const table of tables) {
      expect(table).toHaveClass('[overflow-wrap:break-word]', 'w-full');
      expect(table.querySelector('th')).toHaveClass('first:w-px');
      for (const cell of table.querySelectorAll('th, td')) expect(cell.className).not.toContain('anywhere');
    }
  });

  it('titles each phone card with its first column and labels the others', () => {
    const { container } = renderAt('/privacy');
    const card = container.querySelector('ul.md\\:hidden > li');
    expect(card?.querySelector('[data-card-title]')?.textContent).toBe('Account');
    expect([...(card?.querySelectorAll('dt') ?? [])].map((dt) => dt.textContent)).toEqual(['Quali dati', 'Perché', 'Base giuridica']);
    expect(card?.querySelector('[data-card-title]')?.tagName).toBe('H3');
    expect(card).toHaveClass('[overflow-wrap:break-word]');
  });

  it('has the sections a link points at, and goes to one by its anchor', () => {
    renderAt('/privacy#sezione-6');
    const cookies = screen.getByRole('heading', { level: 2, name: /^6\. Cookie/ });
    expect(cookies).toHaveAttribute('id', 'sezione-6');
    expect(document.activeElement).toBe(cookies);
    expect(screen.getByRole('heading', { level: 2, name: /^9\. L.app da scrivania/ })).toHaveAttribute('id', 'sezione-9');
  });
});
