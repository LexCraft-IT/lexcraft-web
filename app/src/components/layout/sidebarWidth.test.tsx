import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import {
  clampSidebarWidth,
  sidebarWidthStore,
  useDesktopSidebar,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_RAIL_WIDTH,
  SIDEBAR_WIDE_WIDTH,
} from './sidebarWidth';

/** A `matchMedia` that answers `xl` as told, and lets the test fire a change. */
function stubViewport(wide: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  const mql = {
    matches: wide,
    addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
  };
  vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => {
    expect(query).toBe('(min-width: 1280px)');
    return mql as unknown as MediaQueryList;
  });
  return (matches: boolean) => {
    mql.matches = matches;
    listeners.forEach((fn) => fn({ matches } as MediaQueryListEvent));
  };
}

beforeEach(() => {
  window.localStorage.removeItem('visualex-sidebar');
  sidebarWidthStore.setState({ collapsed: false, width: SIDEBAR_WIDE_WIDTH, dragging: false });
});
afterEach(() => vi.restoreAllMocks());

describe('the desktop sidebar\'s width (Gymnasium spec §4)', () => {
  it('shows the words from xl, wide by default, with a toggle', () => {
    stubViewport(true);
    const { result } = renderHook(() => useDesktopSidebar());
    expect(result.current.layout).toBe('wide');
    expect(result.current.width).toBe(SIDEBAR_WIDE_WIDTH);
    expect(result.current.toggle).toBeTypeOf('function');
  });

  it.each([false, true])('is the icon rail below xl, with no toggle, whatever the stored choice (narrowed: %s)', (collapsed) => {
    sidebarWidthStore.setState({ collapsed });
    stubViewport(false);
    const { result } = renderHook(() => useDesktopSidebar());
    expect(result.current).toMatchObject({ layout: 'rail', width: SIDEBAR_RAIL_WIDTH, toggle: undefined });
  });

  it('narrows and widens, and remembers it in the browser', () => {
    stubViewport(true);
    const { result } = renderHook(() => useDesktopSidebar());
    act(() => result.current.toggle?.());
    expect(result.current.layout).toBe('rail');
    expect(JSON.parse(window.localStorage.getItem('visualex-sidebar') ?? '{}').state).toEqual({ collapsed: true, width: SIDEBAR_WIDE_WIDTH });
    act(() => result.current.toggle?.());
    expect(result.current.layout).toBe('wide');
  });

  it('follows the window across xl', () => {
    const resize = stubViewport(true);
    const { result } = renderHook(() => useDesktopSidebar());
    act(() => resize(false));
    expect(result.current.layout).toBe('rail');
    act(() => resize(true));
    expect(result.current.layout).toBe('wide');
  });

  it('is as wide as the user drew it, kept with the choice to narrow it, and the rail is the rail whatever the width', () => {
    stubViewport(true);
    const { result } = renderHook(() => useDesktopSidebar());
    expect(result.current.resizable).toBe(true);
    act(() => sidebarWidthStore.getState().setWidth(300));
    expect(result.current).toMatchObject({ layout: 'wide', width: 300 });
    expect(JSON.parse(window.localStorage.getItem('visualex-sidebar') ?? '{}').state).toEqual({ collapsed: false, width: 300 });
    // «Riduci» narrows it at any width, and widening gives the drawn width back.
    act(() => result.current.toggle?.());
    expect(result.current).toMatchObject({ layout: 'rail', width: SIDEBAR_RAIL_WIDTH });
    act(() => result.current.toggle?.());
    expect(result.current).toMatchObject({ layout: 'wide', width: 300 });
    // Setting a width from the rail opens it.
    act(() => sidebarWidthStore.getState().collapse());
    act(() => sidebarWidthStore.getState().setWidth(260));
    expect(result.current).toMatchObject({ layout: 'wide', width: 260 });
  });

  it('keeps its width between the narrowest and the widest bar, and the default for a value that is not a number', () => {
    expect(clampSidebarWidth(10)).toBe(SIDEBAR_MIN_WIDTH);
    expect(clampSidebarWidth(9999)).toBe(SIDEBAR_MAX_WIDTH);
    expect(clampSidebarWidth(250.4)).toBe(250);
    expect(clampSidebarWidth('wide')).toBe(SIDEBAR_WIDE_WIDTH);
    expect(clampSidebarWidth(Number.NaN)).toBe(SIDEBAR_WIDE_WIDTH);
    stubViewport(true);
    // A width edited by hand in the browser's storage is drawn clamped.
    sidebarWidthStore.setState({ width: 5000 });
    const { result } = renderHook(() => useDesktopSidebar());
    expect(result.current.width).toBe(SIDEBAR_MAX_WIDTH);
  });

  it('offers no handle below xl, where the bar is the rail', () => {
    stubViewport(false);
    const { result } = renderHook(() => useDesktopSidebar());
    expect(result.current.resizable).toBe(false);
  });

  it('keeps the choice for the session when the browser refuses to store it', () => {
    stubViewport(true);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    const { result } = renderHook(() => useDesktopSidebar());
    act(() => result.current.toggle?.());
    expect(result.current.layout).toBe('rail');
    expect(warn).toHaveBeenCalled();
  });
});
