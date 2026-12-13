import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { useRef } from 'react';
import { FakeHighlight } from '../utils/__fixtures__/openFind';
import { useComposingMark, type ComposingSpan } from './useComposingMark';

const TEXT = 'Qualunque fatto doloso, che cagiona ad altri un danno ingiusto, obbliga a risarcire.';
const registry = () => (globalThis as unknown as { CSS: { highlights: Map<string, FakeHighlight> } }).CSS.highlights;
const saved = { css: (globalThis as unknown as { CSS?: unknown }).CSS, highlight: (globalThis as unknown as { Highlight?: unknown }).Highlight };

beforeEach(() => {
  const g = globalThis as unknown as { CSS?: unknown; Highlight?: unknown };
  g.CSS = { highlights: new Map() };
  g.Highlight = FakeHighlight;
});
afterEach(() => {
  const g = globalThis as unknown as { CSS?: unknown; Highlight?: unknown };
  g.CSS = saved.css;
  g.Highlight = saved.highlight;
});

function Reader({ span, plain = TEXT }: { span: ComposingSpan | null; plain?: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  useComposingMark(rootRef, plain, span, plain);
  return <div ref={rootRef} data-testid="root">{TEXT}</div>;
}

describe('useComposingMark: the words a note or a gloss is written on stay marked (12 Dec 2026)', () => {
  it('paints the span through the custom highlight and touches no node of the text (root rule 23)', () => {
    const { getByTestId, rerender } = render(<Reader span={null} />);
    const before = getByTestId('root').innerHTML;
    rerender(<Reader span={{ start: TEXT.indexOf('un danno ingiusto'), text: 'un danno ingiusto' }} />);
    const marked = registry().get('vlx-composing');
    expect(marked?.ranges.map(String)).toEqual(['un danno ingiusto']);
    expect(getByTestId('root').innerHTML).toBe(before);
    expect(getByTestId('root').textContent).toBe(TEXT);
    rerender(<Reader span={null} />);
    expect(registry().has('vlx-composing')).toBe(false);
  });

  it('clears the mark when the editor closes (the span goes) and when the reader unmounts', () => {
    const view = render(<Reader span={{ start: 0, text: 'Qualunque' }} />);
    expect(registry().has('vlx-composing')).toBe(true);
    view.rerender(<Reader span={null} />);
    expect(registry().has('vlx-composing')).toBe(false);
    view.rerender(<Reader span={{ start: 0, text: 'Qualunque' }} />);
    view.unmount();
    expect(registry().has('vlx-composing')).toBe(false);
  });

  it('paints nothing for words that no longer read the same at their offset', () => {
    render(<Reader span={{ start: 3, text: 'un danno ingiusto' }} />);
    expect(registry().has('vlx-composing')).toBe(false);
  });

  it('is a no-op where the Custom Highlight API is missing', () => {
    const g = globalThis as unknown as { CSS?: unknown };
    g.CSS = {};
    expect(() => render(<Reader span={{ start: 0, text: 'Qualunque' }} />)).not.toThrow();
  });
});
