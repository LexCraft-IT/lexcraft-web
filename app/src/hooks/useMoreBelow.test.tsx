import { describe, expect, it } from 'vitest';
import { act, render } from '@testing-library/react';
import { useState } from 'react';
import { useMoreBelow } from './useMoreBelow';

function Column() {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useMoreBelow(el);
  return <aside ref={setEl} data-testid="column"><p>voce</p></aside>;
}

function size(el: HTMLElement, scrollHeight: number, clientHeight: number) {
  Object.defineProperty(el, 'scrollHeight', { configurable: true, value: scrollHeight });
  Object.defineProperty(el, 'clientHeight', { configurable: true, value: clientHeight });
}

describe('useMoreBelow', () => {
  it('marks the column while more lies under its foot, and clears the mark at the end', () => {
    const { getByTestId } = render(<Column />);
    const column = getByTestId('column');
    expect(column).not.toHaveAttribute('data-more-below');

    size(column, 900, 400);
    act(() => { column.dispatchEvent(new Event('scroll')); });
    expect(column).toHaveAttribute('data-more-below');

    act(() => { column.scrollTop = 500; column.dispatchEvent(new Event('scroll')); });
    expect(column).not.toHaveAttribute('data-more-below');
  });

  it('measures again when its content changes', async () => {
    const { getByTestId } = render(<Column />);
    const column = getByTestId('column');
    size(column, 900, 400);
    await act(async () => { column.append(document.createElement('p')); await Promise.resolve(); });
    expect(column).toHaveAttribute('data-more-below');
  });

  it('takes its mark away when it unmounts', () => {
    const { getByTestId, unmount } = render(<Column />);
    const column = getByTestId('column');
    size(column, 900, 400);
    act(() => { column.dispatchEvent(new Event('scroll')); });
    unmount();
    expect(column).not.toHaveAttribute('data-more-below');
  });
});
