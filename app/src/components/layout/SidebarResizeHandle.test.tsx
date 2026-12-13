import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SidebarResizeHandle } from './SidebarResizeHandle';
import {
  SIDEBAR_KEY_STEP,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_RAIL_WIDTH,
  SIDEBAR_SNAP_WIDTH,
  SIDEBAR_WIDE_WIDTH,
  sidebarWidthStore,
} from './sidebarWidth';

/** The handle as `Layout` draws it: its width and state follow the store, in a column that starts at the window's left edge. */
function Host() {
  const collapsed = sidebarWidthStore((s) => s.collapsed);
  const width = sidebarWidthStore((s) => s.width);
  return (
    <div>
      <SidebarResizeHandle width={collapsed ? SIDEBAR_RAIL_WIDTH : width} collapsed={collapsed} />
    </div>
  );
}

// jsdom has no PointerEvent: without one `fireEvent.pointerDown` sends a bare Event with no button and no position.
const nativePointerEvent = window.PointerEvent;
beforeAll(() => {
  class TestPointerEvent extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: MouseEventInit & { pointerId?: number } = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
    }
  }
  window.PointerEvent = TestPointerEvent as unknown as typeof PointerEvent;
});
afterAll(() => {
  window.PointerEvent = nativePointerEvent;
});

const handle = () => screen.getByRole('separator', { name: 'Larghezza della barra laterale' });
const state = () => sidebarWidthStore.getState();

beforeEach(() => {
  window.localStorage.removeItem('visualex-sidebar');
  sidebarWidthStore.setState({ collapsed: false, width: SIDEBAR_WIDE_WIDTH, dragging: false });
});
afterEach(() => {
  cleanup();
  document.body.style.userSelect = '';
  document.body.style.cursor = '';
});

describe('SidebarResizeHandle', () => {
  it('is a vertical separator that says its value, its range and what it moves, in Italian', () => {
    render(<Host />);
    expect(handle()).toHaveAttribute('aria-orientation', 'vertical');
    expect(handle()).toHaveAttribute('aria-valuenow', String(SIDEBAR_WIDE_WIDTH));
    expect(handle()).toHaveAttribute('aria-valuemin', String(SIDEBAR_RAIL_WIDTH));
    expect(handle()).toHaveAttribute('aria-valuemax', String(SIDEBAR_MAX_WIDTH));
    expect(handle()).toHaveAttribute('aria-valuetext', `${SIDEBAR_WIDE_WIDTH} pixel`);
    expect(handle()).toHaveAttribute('tabindex', '0');
  });

  it('follows the pointer between the narrowest and the widest bar, and is let go on release', () => {
    render(<Host />);
    fireEvent.pointerDown(handle(), { button: 0, clientX: 224, pointerId: 1 });
    expect(state().dragging).toBe(true);
    fireEvent.pointerMove(handle(), { clientX: 288, pointerId: 1 });
    expect(state().width).toBe(288);
    expect(handle()).toHaveAttribute('aria-valuenow', '288');
    fireEvent.pointerMove(handle(), { clientX: 900, pointerId: 1 });
    expect(state().width).toBe(SIDEBAR_MAX_WIDTH);
    fireEvent.pointerMove(handle(), { clientX: SIDEBAR_SNAP_WIDTH + 1, pointerId: 1 });
    expect(state()).toMatchObject({ collapsed: false, width: SIDEBAR_MIN_WIDTH });
    fireEvent.pointerUp(handle(), { pointerId: 1 });
    expect(state().dragging).toBe(false);
    // Nothing follows the pointer once it is up.
    fireEvent.pointerMove(handle(), { clientX: 330, pointerId: 1 });
    expect(state().width).toBe(SIDEBAR_MIN_WIDTH);
  });

  it('narrows to the rail when dragged under the snap, remembers the width it had, and opens again from the rail', () => {
    render(<Host />);
    fireEvent.pointerDown(handle(), { button: 0, clientX: 224, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientX: 250, pointerId: 1 });
    fireEvent.pointerMove(handle(), { clientX: SIDEBAR_SNAP_WIDTH - 1, pointerId: 1 });
    expect(state()).toMatchObject({ collapsed: true, width: 250 });
    expect(handle()).toHaveAttribute('aria-valuenow', String(SIDEBAR_RAIL_WIDTH));
    expect(handle()).toHaveAttribute('aria-valuetext', 'Solo icone');
    fireEvent.pointerMove(handle(), { clientX: 320, pointerId: 1 });
    expect(state()).toMatchObject({ collapsed: false, width: 320 });
    fireEvent.pointerCancel(handle(), { pointerId: 1 });
    expect(state().dragging).toBe(false);
  });

  it('ignores a secondary button, and locks the page\'s text selection only while dragging', () => {
    render(<Host />);
    fireEvent.pointerDown(handle(), { button: 2, clientX: 224, pointerId: 1 });
    expect(state().dragging).toBe(false);
    fireEvent.pointerDown(handle(), { button: 0, clientX: 224, pointerId: 1 });
    expect(document.body.style.userSelect).toBe('none');
    fireEvent.pointerUp(handle(), { pointerId: 1 });
    expect(document.body.style.userSelect).toBe('');
  });

  it('is moved by the arrows on the focused handle, 16 px a time, within its range', () => {
    render(<Host />);
    handle().focus();
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(state().width).toBe(SIDEBAR_WIDE_WIDTH + SIDEBAR_KEY_STEP);
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    expect(state().width).toBe(SIDEBAR_WIDE_WIDTH);
    fireEvent.keyDown(handle(), { key: 'End' });
    expect(state().width).toBe(SIDEBAR_MAX_WIDTH);
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(state().width).toBe(SIDEBAR_MAX_WIDTH);
  });

  it('narrows to the rail with ← past the narrowest bar and with Home, and → opens it at the width it had', () => {
    render(<Host />);
    sidebarWidthStore.setState({ width: SIDEBAR_MIN_WIDTH + 4 });
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    expect(state()).toMatchObject({ collapsed: true, width: SIDEBAR_MIN_WIDTH + 4 });
    fireEvent.keyDown(handle(), { key: 'ArrowLeft' });
    expect(state().collapsed).toBe(true);
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(state()).toMatchObject({ collapsed: false, width: SIDEBAR_MIN_WIDTH + 4 });
    fireEvent.keyDown(handle(), { key: 'Home' });
    expect(state().collapsed).toBe(true);
  });

  it('leaves other keys to the browser, and gives the default width back on a double click', () => {
    render(<Host />);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    handle().dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
    const arrow = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
    handle().dispatchEvent(arrow);
    expect(arrow.defaultPrevented).toBe(true);
    sidebarWidthStore.setState({ width: 330 });
    fireEvent.doubleClick(handle());
    expect(state()).toMatchObject({ collapsed: false, width: SIDEBAR_WIDE_WIDTH });
  });

  it('a handle that goes while dragged ends the drag: the page is selectable again (the review of #147)', () => {
    const view = render(<Host />);
    const handle = screen.getByRole('separator');
    fireEvent.pointerDown(handle, { button: 0, pointerId: 1, clientX: 224 });
    expect(document.body.style.userSelect).toBe('none');
    view.unmount();
    expect(document.body.style.userSelect).toBe('');
    expect(document.body.style.cursor).toBe('');
  });
});
