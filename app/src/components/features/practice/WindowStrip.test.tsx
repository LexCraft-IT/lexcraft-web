import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { appStore, useAppStore } from '../../../store/useAppStore';
import type { BesideRef } from '../../../utils/practice';
import { WindowStrip } from './WindowStrip';

const s = () => appStore.getState();
const refs = (n: number): BesideRef[] => Array.from({ length: n }, (_, i) => ({ id: `search:w${i}`, kind: 'decision-search', query: { tema: `t${i}` }, label: `T${i}` }));
let practiceId = '';

/** The strip as the row draws it: its windows are the practice's, read from the store. */
function Strip({ width }: { width: number }) {
  const windows = useAppStore((st) => st.practices.find((p) => p.id === practiceId)?.beside ?? []);
  return (
    <WindowStrip
      practiceId={practiceId}
      windows={windows}
      windowWidth={width}
      render={(ref) => (
        <section tabIndex={-1} data-window-id={ref.id} aria-label={ref.id}>
          <div data-reading-window-header tabIndex={0} aria-label={`header ${ref.id}`}>
            {ref.id}<button type="button">x</button>
          </div>
        </section>
      )}
    />
  );
}
function mount(n: number, width = 560) {
  practiceId = s().createPractice('P');
  for (const ref of refs(n)) s().openBeside(practiceId, ref);
  return render(<Strip width={width} />);
}
const order = () => s().practices.find((p) => p.id === practiceId)!.beside.map((b) => b.id);
const header = (i: number) => screen.getAllByLabelText(/^header /)[i];

beforeEach(() => {
  appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, readingBackStack: [], windowFocusRequest: null });
  vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
  // jsdom has no pointer events (the clientX and the button would be dropped) and no pointer capture.
  class FakePointerEvent extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: MouseEventInit & { pointerId?: number } = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
    }
  }
  vi.stubGlobal('PointerEvent', FakePointerEvent);
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.releasePointerCapture = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('WindowStrip', () => {
  it('is one named group that scrolls sideways, snapping to the edge of each window', () => {
    mount(3);
    const strip = screen.getByRole('group', { name: 'Finestre di lettura' });
    expect(strip).toHaveClass('overflow-x-auto', 'snap-x', 'snap-mandatory');
    expect(screen.getAllByTestId('reading-row-window')).toHaveLength(3);
    for (const slot of screen.getAllByTestId('reading-row-window')) expect(slot).toHaveClass('snap-start');
    expect((slot0() as HTMLElement).style.width).toBe('560px');
  });

  it('the arrows go from one header to the next, and stop at the ends', () => {
    mount(3);
    header(0).focus();
    fireEvent.keyDown(header(0), { key: 'ArrowRight' });
    expect(header(1)).toHaveFocus();
    fireEvent.keyDown(header(1), { key: 'ArrowRight' });
    expect(header(2)).toHaveFocus();
    fireEvent.keyDown(header(2), { key: 'ArrowRight' });
    expect(header(2)).toHaveFocus();
    fireEvent.keyDown(header(2), { key: 'ArrowLeft' });
    expect(header(1)).toHaveFocus();
    expect(order()).toEqual(['search:w0', 'search:w1', 'search:w2']);
  });

  it('the arrows are the reader\'s inside a control of the window: nothing moves', () => {
    mount(2);
    const button = screen.getAllByRole('button', { name: 'x' })[0];
    button.focus();
    fireEvent.keyDown(button, { key: 'ArrowRight' });
    expect(button).toHaveFocus();
  });

  it('Alt and the arrows move the window, and the focus follows it', () => {
    mount(3);
    header(0).focus();
    fireEvent.keyDown(header(0), { key: 'ArrowRight', altKey: true });
    expect(order()).toEqual(['search:w1', 'search:w0', 'search:w2']);
    expect(screen.getByLabelText('header search:w0')).toHaveFocus();
    fireEvent.keyDown(screen.getByLabelText('header search:w0'), { key: 'ArrowLeft', altKey: true });
    expect(order()).toEqual(['search:w0', 'search:w1', 'search:w2']);
    // No place past the first one.
    fireEvent.keyDown(screen.getByLabelText('header search:w0'), { key: 'ArrowLeft', altKey: true });
    expect(order()).toEqual(['search:w0', 'search:w1', 'search:w2']);
  });

  it('dragging a header past its neighbour reorders; a press that hardly moves does not', () => {
    mount(3);
    const grip = header(0);
    fireEvent.pointerDown(grip, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(grip, { clientX: 102, pointerId: 1 });
    fireEvent.pointerUp(grip, { clientX: 102, pointerId: 1 });
    expect(order()).toEqual(['search:w0', 'search:w1', 'search:w2']);

    fireEvent.pointerDown(grip, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(grip, { clientX: 400, pointerId: 1 });
    fireEvent.pointerMove(grip, { clientX: 700, pointerId: 1 });
    fireEvent.pointerUp(grip, { clientX: 700, pointerId: 1 });
    expect(order()).toEqual(['search:w1', 'search:w0', 'search:w2']);
  });

  it('a press on a control in the header is not a drag', () => {
    mount(2);
    const button = screen.getAllByRole('button', { name: 'x' })[0];
    fireEvent.pointerDown(button, { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(button, { clientX: 900, pointerId: 1 });
    fireEvent.pointerUp(button, { clientX: 900, pointerId: 1 });
    expect(order()).toEqual(['search:w0', 'search:w1']);
  });

  it('a single window is not a handle: nothing to reorder', () => {
    mount(1);
    fireEvent.pointerDown(header(0), { button: 0, clientX: 100, pointerId: 1 });
    fireEvent.pointerMove(header(0), { clientX: 700, pointerId: 1 });
    fireEvent.pointerUp(header(0), { clientX: 700, pointerId: 1 });
    expect(order()).toEqual(['search:w0']);
  });

  it('no animated scroll or neighbour shift under reduced motion', () => {
    mount(2);
    const strip = screen.getByTestId('reading-row-strip');
    expect(strip).toHaveClass('motion-reduce:scroll-auto');
    for (const slot of screen.getAllByTestId('reading-row-window')) expect(slot).toHaveClass('motion-safe:transition-transform');
    act(() => {});
  });
});

function slot0() {
  return screen.getAllByTestId('reading-row-window')[0];
}
