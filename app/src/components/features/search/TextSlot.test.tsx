import { useEffect, useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { TextSlot } from './TextSlot';
import { plainOffsetAt, rangeFromPlainOffsets } from '../../../utils/selectionOffset';

const TEXT = '<div class="vlx-b vlx-rubrica">(Risarcimento per fatto illecito).</div>'
  + '<div class="vlx-b vlx-comma">Qualunque fatto doloso o colposo.</div>';
const afterRubrica = (root: HTMLElement) => root.querySelector('.vlx-rubrica');

// The test's handle on the reader's text: set from an effect, read by the test.
const handle: { redraw: (html: string) => void } = { redraw: () => {} };
function Reader({ after = afterRubrica }: { after?: (root: HTMLElement) => Element | null }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [html, setHtml] = useState(TEXT);
  useEffect(() => { handle.redraw = setHtml; }, []);
  return (
    <>
      <div ref={rootRef} data-testid="root" dangerouslySetInnerHTML={{ __html: html }} />
      <TextSlot rootRef={rootRef} after={after} className="font-sans">
        <button type="button">In vigore dal 19 aprile 1942</button>
      </TextSlot>
    </>
  );
}

describe('TextSlot', () => {
  it('stands after its block, inside the text, in an element of the page\'s own', () => {
    render(<Reader />);
    const slot = screen.getByRole('button', { name: 'In vigore dal 19 aprile 1942' }).parentElement as HTMLElement;
    expect(slot).toHaveAttribute('data-reader-slot');
    expect(slot).toHaveClass('font-sans');
    expect(slot.previousElementSibling).toHaveClass('vlx-rubrica');
    expect(slot.nextElementSibling).toHaveClass('vlx-comma');
  });

  it('adds nothing to the offsets of the text around it (rule 23)', () => {
    render(<Reader />);
    const root = screen.getByTestId('root');
    const comma = root.querySelector('.vlx-comma') as HTMLElement;
    const rubrica = '(Risarcimento per fatto illecito).';
    // The first character of the comma is right after the rubrica's last: the slot between them counts nothing.
    expect(plainOffsetAt(root, comma.firstChild as Node, 0)).toBe(rubrica.length);
    const range = rangeFromPlainOffsets(root, rubrica.length, rubrica.length + 'Qualunque'.length);
    expect(range?.toString()).toBe('Qualunque');
    // And its own words are no place of the text.
    const inSlot = screen.getByRole('button', { name: 'In vigore dal 19 aprile 1942' }).firstChild as Node;
    expect(plainOffsetAt(root, inSlot, 3)).toBe(-1);
  });

  it('is put back after its block when the text is drawn again', () => {
    render(<Reader />);
    act(() => handle.redraw(TEXT.replace('doloso', '<mark>doloso</mark>')));
    const slot = screen.getByRole('button', { name: 'In vigore dal 19 aprile 1942' }).parentElement as HTMLElement;
    expect(slot.isConnected).toBe(true);
    expect(slot.previousElementSibling).toHaveClass('vlx-rubrica');
    expect(screen.getByTestId('root').querySelectorAll('[data-reader-slot]')).toHaveLength(1);
  });

  it('draws nothing while its block is not in the text, and comes when it is', () => {
    render(<Reader />);
    act(() => handle.redraw('<div class="vlx-b vlx-comma">Qualunque fatto doloso o colposo.</div>'));
    expect(screen.queryByRole('button', { name: 'In vigore dal 19 aprile 1942' })).toBeNull();
    expect(screen.getByTestId('root').querySelector('[data-reader-slot]')).toBeNull();
    act(() => handle.redraw(TEXT));
    expect(screen.getByRole('button', { name: 'In vigore dal 19 aprile 1942' })).toBeInTheDocument();
  });

  it('leaves the text when its reader goes', () => {
    const { unmount } = render(<Reader />);
    const root = screen.getByTestId('root');
    unmount();
    expect(root.querySelector('[data-reader-slot]')).toBeNull();
  });

  it('stands after its block at the first render even when the text root comes after it in the tree', () => {
    function Before() {
      const rootRef = useRef<HTMLDivElement>(null);
      return (
        <>
          <TextSlot rootRef={rootRef} after={afterRubrica}><span>Stato</span></TextSlot>
          <div ref={rootRef} data-testid="root2" dangerouslySetInnerHTML={{ __html: TEXT }} />
        </>
      );
    }
    render(<Before />);
    const slot = screen.getByTestId('root2').querySelector('[data-reader-slot]');
    expect(slot?.previousElementSibling).toHaveClass('vlx-rubrica');
    expect(slot).toHaveTextContent('Stato');
  });
});
