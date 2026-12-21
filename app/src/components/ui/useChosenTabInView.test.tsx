import { afterEach, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { useChosenTabInView } from './useChosenTabInView';

afterEach(() => vi.restoreAllMocks());

function Strip({ choice }: { choice: string }) {
  const around = useChosenTabInView<HTMLDivElement>(choice);
  return (
    <div ref={around}>
      <div role="tablist" aria-label="Schede">
        {['quadro', 'tempo'].map((id) => <button key={id} type="button" role="tab" aria-selected={id === choice}>{id}</button>)}
      </div>
    </div>
  );
}

it('moves the row, and only the row, so that the chosen tab is in its middle', () => {
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function offset(this: HTMLElement) { return this.textContent === 'tempo' ? 500 : 0; });
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(100);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360);
  const view = render(<Strip choice="quadro" />);
  expect(screen.getByRole('tablist').scrollLeft).toBe(0);
  view.rerender(<Strip choice="tempo" />);
  expect(screen.getByRole('tablist').scrollLeft).toBe(370);
});
