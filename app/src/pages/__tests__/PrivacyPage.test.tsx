import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PrivacyPage } from '../PrivacyPage';
import { NOTICE_MARKDOWN, parseInline, parseNotice, sectionId } from '../../content/privacy/privacyNotice';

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

/** The notice's characters, its Markdown marks and all whitespace aside: what a reader must find, all of it, in order. */
function characters(markdown: string): string[] {
  return markdown
    .split('\n')
    .filter((line) => !line.startsWith('# ') && !/^\|?\s*-{3,}/.test(line.trim()))
    .map((line) => line.replace(/^## /, '').replace(/^- /, ''))
    .join('\n')
    .split(/\n\s*\n/)
    .map((block) => block.replace(/\*\*|`|\|/g, '').replace(/\s+/g, ''))
    .filter(Boolean);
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
  it('is titled, dated, and shows every word of the approved notice', () => {
    const { container } = renderAt('/privacy');
    expect(screen.getByRole('heading', { level: 1, name: 'Informativa privacy' })).toBeInTheDocument();
    expect(screen.getByText(/^Versione del \d+ \w+ \d{4}\.$/)).toBeInTheDocument();
    // Below 768 px a table is drawn as cards too: read the table alone, as a wide screen shows it.
    const clone = container.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('ul.md\\:hidden').forEach((cards) => cards.remove());
    const shown = (clone.textContent ?? '').replace(/\s+/g, '');
    let from = 0;
    for (const block of characters(NOTICE_MARKDOWN)) {
      const at = shown.indexOf(block, from);
      expect(at, block.slice(0, 60)).toBeGreaterThanOrEqual(0);
      from = at + block.length;
    }
  });

  it('has the sections a link points at, and goes to one by its anchor', () => {
    renderAt('/privacy#sezione-6');
    const cookies = screen.getByRole('heading', { level: 2, name: /^6\. Cookie/ });
    expect(cookies).toHaveAttribute('id', 'sezione-6');
    expect(document.activeElement).toBe(cookies);
    expect(screen.getByRole('heading', { level: 2, name: /^9\. L.app da scrivania/ })).toHaveAttribute('id', 'sezione-9');
  });
});
