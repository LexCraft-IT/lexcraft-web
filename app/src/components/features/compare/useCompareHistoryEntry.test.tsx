import { act, cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CompareView } from './CompareView';
import { COMPARE_ENTRY } from './useCompareHistoryEntry';
import { closeCompare, closeCompareForNavigation, getCompareState, openCompareWithArticle, type CompareArticle } from '../../../hooks/useCompare';

const side = (n: string): CompareArticle => ({
  article: { article_text: `${n}. Testo.`, norma_data: { tipo_atto: 'codice civile', data: '1942-03-16', numero_articolo: n } },
  sourceNorma: { tipo_atto: 'codice civile' },
  label: `art. ${n} c.c.`,
});

// The router's own entry, as BrowserRouter leaves it on the reader.
const ROUTER_STATE = { usr: null, key: 'reader', idx: 3 };

const marked = () => (window.history.state as Record<string, unknown> | null)?.[COMPARE_ENTRY] === true;
const back = async () => {
  await act(async () => {
    window.history.back();
    await vi.waitFor(() => expect(marked()).toBe(false));
  });
};

beforeEach(() => {
  closeCompare();
  window.history.replaceState(ROUTER_STATE, '');
});

afterEach(async () => {
  vi.restoreAllMocks();
  cleanup();
  closeCompare();
  // The comparison's own Back, asked for on closing, arrives before the next test: no second Back, and its flag clear.
  await vi.waitFor(() => expect(marked()).toBe(false));
  await new Promise((r) => setTimeout(r, 10));
});

describe('the comparison and the browser history (P2)', () => {
  it('holds one entry, at the same address, however many times the second source changes; one Back closes it', async () => {
    render(<CompareView />);
    const push = vi.spyOn(window.history, 'pushState');
    const address = window.location.href;
    act(() => openCompareWithArticle(side('1284')));
    act(() => openCompareWithArticle(side('1224')));
    act(() => openCompareWithArticle(side('2043')));
    act(() => openCompareWithArticle(side('2059')));
    expect(push).toHaveBeenCalledTimes(1);
    expect(window.location.href).toBe(address);
    expect(window.history.state).toEqual({ ...ROUTER_STATE, [COMPARE_ENTRY]: true, lexcraftCompareId: expect.any(Number) });
    expect(getCompareState().rightArticle?.label).toBe('art. 2059 c.c.');

    await back();
    expect(getCompareState().isOpen).toBe(false);
    expect(window.history.state).toEqual(ROUTER_STATE);
  });

  it('takes its entry away when closed from its own controls, so no Back is left that does nothing', async () => {
    render(<CompareView />);
    act(() => openCompareWithArticle(side('1284')));
    expect(marked()).toBe(true);
    act(() => closeCompare());
    await vi.waitFor(() => expect(window.history.state).toEqual(ROUTER_STATE));
  });

  it('keeps its one entry when React runs its effects twice', async () => {
    // Mounted already open, as `Layout` mounts it: the mount is where strict mode runs the effect twice.
    const push = vi.spyOn(window.history, 'pushState');
    const go = vi.spyOn(window.history, 'back');
    act(() => openCompareWithArticle(side('1284')));
    render(<StrictMode><CompareView /></StrictMode>);
    await new Promise((r) => setTimeout(r, 10));
    expect(push).toHaveBeenCalledTimes(1);
    expect(go).not.toHaveBeenCalled();
    expect(marked()).toBe(true);
    expect(getCompareState().isOpen).toBe(true);
  });

  it('asks for its Back before the task ends, so nothing runs when the page is already gone', async () => {
    const view = render(<CompareView />);
    act(() => openCompareWithArticle(side('1284')));
    const go = vi.spyOn(window.history, 'back');
    view.unmount();
    closeCompare();
    await Promise.resolve();
    expect(go).toHaveBeenCalledTimes(1);
  });

  it('opened again before its old entry went, it stays open and holds a new one', async () => {
    render(<CompareView />);
    act(() => openCompareWithArticle(side('1284')));
    act(() => closeCompare());
    await new Promise((r) => setTimeout(r, 0)); // its Back is asked for, not yet arrived
    act(() => openCompareWithArticle(side('2043')));
    await vi.waitFor(() => expect(marked()).toBe(true));
    await new Promise((r) => setTimeout(r, 10));
    expect(getCompareState().isOpen).toBe(true);
    expect(window.history.state).toEqual({ ...ROUTER_STATE, [COMPARE_ENTRY]: true, lexcraftCompareId: expect.any(Number) });
  });

  it('closed by a change of page, its entry behind the new page is passed over, by Back and by Forward', async () => {
    render(<CompareView />);
    act(() => openCompareWithArticle(side('1284')));
    expect(marked()).toBe(true);
    // The router opens another page over it (⌘D), then `Layout` closes it.
    window.history.pushState({ usr: null, key: 'pratiche', idx: 4 }, '', '/pratiche');
    act(() => closeCompareForNavigation());
    await new Promise((r) => setTimeout(r, 10));
    expect(window.history.state).toEqual({ usr: null, key: 'pratiche', idx: 4 });

    // One Back: past the comparison's entry, to the reader.
    window.history.back();
    await vi.waitFor(() => expect(window.history.state).toEqual(ROUTER_STATE));
    await new Promise((r) => setTimeout(r, 10));
    expect(window.history.state).toEqual(ROUTER_STATE);
    // One Forward: past it again, to the page that was opened.
    window.history.forward();
    await vi.waitFor(() => expect(window.history.state).toEqual({ usr: null, key: 'pratiche', idx: 4 }));
    expect(getCompareState().isOpen).toBe(false);
    window.history.back();
    await vi.waitFor(() => expect(window.history.state).toEqual(ROUTER_STATE));
    window.history.replaceState(ROUTER_STATE, '', '/');
  });
});
