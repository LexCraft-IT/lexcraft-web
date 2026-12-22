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

  it('a voice asked for the article the address named is not carried to the next one (T188)', () => {
    window.history.replaceState(null, '', '/?norma=AAA&voce=glosse');
    const view = render(draw('AAA'));
    view.rerender(draw('BBB'));
    expect(norma()).toBe('BBB');
    expect(new URLSearchParams(window.location.search).get('voce')).toBeNull();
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

describe('the reading address mounted on another article (F5, review)', () => {
  it('writes nothing until the article the address names is shown: no step added, the way forward kept', () => {
    window.history.replaceState(null, '', '/?norma=OLD');
    resetReadingAddressForTests();
    render(draw('AAA'));
    // A previous article had been shown in this session: the address is «indietro» to OLD.
    const start = window.history.length;
    const view = render(draw('BBB'));
    expect(norma()).toBe('OLD');
    expect(window.history.length).toBe(start);
    view.rerender(draw('OLD'));
    expect(norma()).toBe('OLD');
    view.rerender(draw('CCC'));
    expect(norma()).toBe('CCC');
  });
});
