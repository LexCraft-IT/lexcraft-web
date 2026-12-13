import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { ScrollArea } from '../ScrollArea';

// Layout does not exist in jsdom: the heights are what each test says.
const metrics = { scrollHeight: 1000, clientHeight: 400, railHeight: 400 };
beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', { configurable: true, get: () => metrics.scrollHeight });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return (this as HTMLElement).getAttribute('role') === 'scrollbar' ? metrics.railHeight : metrics.clientHeight; } });
});
afterEach(() => { metrics.scrollHeight = 1000; vi.useRealTimers(); });

describe('ScrollArea (Luca 3-12, L-94)', () => {
  it('has no rail when the content does not scroll', () => {
    metrics.scrollHeight = 300;
    render(<ScrollArea><p>corto</p></ScrollArea>);
    expect(screen.queryByRole('scrollbar')).toBeNull();
  });

  it('draws a named, controlled rail with its range, and moves with the keys', () => {
    const ref = createRef<HTMLDivElement>();
    render(<ScrollArea ref={ref} id="vista"><p>lungo</p></ScrollArea>);
    const rail = screen.getByRole('scrollbar');
    expect(rail).toHaveAttribute('aria-controls', 'vista');
    expect(rail).toHaveAttribute('aria-orientation', 'vertical');
    expect(rail).toHaveAttribute('aria-valuemin', '0');
    expect(rail).toHaveAttribute('aria-valuemax', '600');
    expect(rail).toHaveAttribute('aria-valuetext', '0%');
    expect(ref.current).toBe(document.getElementById('vista'));
    fireEvent.keyDown(rail, { key: 'End' });
    expect(ref.current!.scrollTop).toBe(600);
    fireEvent.scroll(ref.current!);
    expect(rail).toHaveAttribute('aria-valuetext', '100%');
    fireEvent.keyDown(rail, { key: 'Home' });
    expect(ref.current!.scrollTop).toBe(0);
    fireEvent.keyDown(rail, { key: 'PageDown' });
    expect(ref.current!.scrollTop).toBe(360);
  });

  it('places the cursor along the rail by the scroll position, with a transform only', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<ScrollArea ref={ref}><p>lungo</p></ScrollArea>);
    ref.current!.scrollTop = 300; // half of 600
    fireEvent.scroll(ref.current!);
    // The rail is 400 px, the cursor 31, 16 px of air at each end (Luca 4-12): its travel is 337.
    expect((container.querySelector('.sa-thumb') as HTMLElement).style.transform).toBe('translateY(168.5px)');
  });

  it('shows the cursor while it scrolls and lets it go after the hold', () => {
    vi.useFakeTimers();
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<ScrollArea ref={ref}><p>lungo</p></ScrollArea>);
    const area = container.querySelector('[data-scroll-area]')!;
    expect(area).not.toHaveAttribute('data-on');
    fireEvent.scroll(ref.current!);
    expect(area).toHaveAttribute('data-on');
    act(() => { vi.advanceTimersByTime(950); });
    expect(area).not.toHaveAttribute('data-on');
  });
});
