import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';

vi.mock('../practice/ReadingRow', () => ({ ReadingRow: () => null }));
vi.mock('../practice/PracticePhoneView', () => ({ PracticePhoneView: () => null }));
vi.mock('../practice/PracticeTable', () => ({ PracticeTable: () => null }));
vi.mock('./ReadingBackControl', () => ({ ReadingBackControl: () => null }));

import { appStore } from '../../../store/useAppStore';
import { articleDeepLinkValue } from '../../../utils/deepLinks';
import { articleRowKey, practiceArticleKey } from '../../../utils/practice';
import { L24, article } from '../../../utils/__fixtures__/savedWorkspaces';
import { readingAddressShown, resetReadingAddressForTests, useReadingAddress } from '../../../hooks/useReadingAddress';
import { SearchPanel } from './SearchPanel';

beforeEach(() => {
  appStore.setState({ practices: [], activePracticeId: null, practiceRows: {}, pendingReveal: null, pendingDecision: null });
  resetReadingAddressForTests();
  window.history.replaceState(null, '', '/');
});
afterEach(() => {
  vi.restoreAllMocks();
  resetReadingAddressForTests();
});

describe('SearchPanel — the reading address (F5)', () => {
  it('«indietro» to an article the practice holds shows it again, with no search', () => {
    const held = article(L24, '5');
    const { practiceId, actId } = appStore.getState().addArticlesToPractice(null, L24, [held, article(L24, '6')]);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const value = articleDeepLinkValue(held.norma_data);
    render(<StrictMode><MemoryRouter initialEntries={[`/?norma=${value}`]}><SearchPanel /></MemoryRouter></StrictMode>);
    expect(appStore.getState().pendingReveal).toEqual({ practiceId, rowKey: articleRowKey(practiceId, actId, practiceArticleKey(held)) });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('the reading closed, its address goes: a reload does not bring it back', () => {
    const held = article(L24, '5');
    appStore.getState().addArticlesToPractice(null, L24, [held]);
    const value = articleDeepLinkValue(held.norma_data);
    function Reader() {
      useReadingAddress(value, true);
      return null;
    }
    render(<BrowserRouter><Reader /><SearchPanel /></BrowserRouter>);
    expect(new URLSearchParams(window.location.search).get('norma')).toBe(value);
    act(() => { appStore.setState({ practices: [], activePracticeId: null }); });
    expect(new URLSearchParams(window.location.search).get('norma')).toBeNull();
  });
});

describe('SearchPanel — back on the search page (F5)', () => {
  it('leaving the page forgets what was shown, so coming back to its address opens it again', () => {
    const held = article(L24, '5');
    appStore.getState().addArticlesToPractice(null, L24, [held]);
    const value = articleDeepLinkValue(held.norma_data);
    function Reader() {
      useReadingAddress(value, true);
      return null;
    }
    const view = render(<BrowserRouter><Reader /><SearchPanel /></BrowserRouter>);
    expect(readingAddressShown()).toBe(value);
    view.unmount();
    expect(readingAddressShown()).toBeNull();
  });
});
