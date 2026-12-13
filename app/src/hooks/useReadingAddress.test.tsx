import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { forgetReadingAddress, readingAddressShown, resetReadingAddressForTests, useReadingAddress } from './useReadingAddress';

function Reader({ value, on = true }: { value: string | null; on?: boolean }) {
  useReadingAddress(value, on);
  return null;
}
const draw = (value: string | null, on = true) => <BrowserRouter><Reader value={value} on={on} /></BrowserRouter>;
const norma = () => new URLSearchParams(window.location.search).get('norma');

beforeEach(() => {
  resetReadingAddressForTests();
  window.history.replaceState(null, '', '/');
});
afterEach(() => resetReadingAddressForTests());

describe('the reading address (F5)', () => {
  it('the first article read takes the address in place, each next one is a step back can undo', () => {
    const start = window.history.length;
    const view = render(draw('AAA'));
    expect(norma()).toBe('AAA');
    expect(window.history.length).toBe(start);
    expect(readingAddressShown()).toBe('AAA');
    view.rerender(draw('BBB'));
    expect(norma()).toBe('BBB');
    expect(window.history.length).toBe(start + 1);
  });

  it('writes nothing when off, with no article, or away from the search page', () => {
    const view = render(draw('AAA', false));
    expect(norma()).toBeNull();
    view.rerender(draw(null));
    expect(norma()).toBeNull();
    window.history.replaceState(null, '', '/pratiche');
    view.rerender(draw('CCC'));
    expect(window.location.pathname).toBe('/pratiche');
    expect(norma()).toBeNull();
  });

  it('an address already right is left as it is; after the reading ends the next one takes it in place again', () => {
    window.history.replaceState(null, '', '/?norma=AAA');
    const start = window.history.length;
    const view = render(draw('AAA'));
    expect(window.history.length).toBe(start);
    forgetReadingAddress();
    window.history.replaceState(null, '', '/?norma=AAA');
    view.rerender(draw('DDD'));
    expect(norma()).toBe('DDD');
    expect(window.history.length).toBe(start);
  });
});
