import { beforeEach, describe, expect, it } from 'vitest';
import { RETURN_TO_LIFETIME_MS, authPageTab, forgetReturnTo, isLoginPage, keepReturnToOnlyFor, locationToPath, safeReturnPath, stashReturnTo, takeReturnTo } from './returnTo';

beforeEach(() => sessionStorage.clear());

describe('the return address', () => {
  it('accepts only paths of the app itself', () => {
    expect(safeReturnPath('/sentenze/cassazione/99999/2024?sezione=3')).toBe('/sentenze/cassazione/99999/2024?sezione=3');
    for (const bad of ['//evil.example/x', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', '/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/..//x', '/.//x', '/a/..//x', '?x', '#x', '', null, 42]) {
      expect(safeReturnPath(bad)).toBeNull();
    }
  });

  it('normalises a backslash inside a path instead of refusing it', () => {
    expect(safeReturnPath('/a\\b')).toBe('/a/b');
    expect(safeReturnPath('/.%2e/x')).toBe('/x');
  });

  it('keeps the query and the fragment of a router location', () => {
    expect(locationToPath({ pathname: '/', search: '?norma=abc', hash: '#x' })).toBe('/?norma=abc#x');
    expect(locationToPath(undefined)).toBeNull();
  });

  it('a stashed address is read once', () => {
    stashReturnTo('/sentenze/corte-costituzionale/1/2014');
    expect(takeReturnTo()).toBe('/sentenze/corte-costituzionale/1/2014');
    expect(takeReturnTo()).toBeNull();
  });

  it('never stashes the login page or a foreign address', () => {
    stashReturnTo('/login');
    stashReturnTo('//evil.example');
    expect(takeReturnTo()).toBeNull();
  });

  it('never stashes the login page, with a slash, a query or a fragment after it', () => {
    for (const login of ['/login/', '/login#x', '/login?next=/x', '/LOGIN', '/login//', '/%6cogin']) {
      stashReturnTo(login);
      expect(takeReturnTo()).toBeNull();
    }
  });

  it('never stashes the sign-up tab either: it is the same page', () => {
    for (const register of ['/register', '/register/', '/Register?x=1', '/%72egister']) {
      stashReturnTo(register);
      expect(takeReturnTo()).toBeNull();
    }
  });

  it('names the tab of the sign-in page a path opens, and nothing else', () => {
    expect(authPageTab('/login')).toBe('login');
    expect(authPageTab('/LOGIN//')).toBe('login');
    expect(authPageTab('/register')).toBe('register');
    expect(authPageTab('/%52egister')).toBe('register');
    expect(authPageTab('/registered')).toBeNull();
    expect(authPageTab('/pratiche')).toBeNull();
    expect(authPageTab('/%E0%A4%A')).toBeNull(); // a malformed escape is read raw
    expect(isLoginPage('/register')).toBe(true);
    expect(isLoginPage('/')).toBe(false);
  });

  it('forgets the stash on request', () => {
    stashReturnTo('/pratiche');
    forgetReturnTo();
    expect(takeReturnTo()).toBeNull();
  });

  it('brings back only the person whose session ended, and only within the hour (G-678 §6 #15)', () => {
    stashReturnTo('/pratiche/p-1', 'alice');
    keepReturnToOnlyFor('bob');
    expect(takeReturnTo()).toBeNull();

    stashReturnTo('/pratiche/p-1', 'alice');
    keepReturnToOnlyFor('alice');
    expect(takeReturnTo()).toBe('/pratiche/p-1');

    // Nobody known when it was kept: nobody is sent there.
    stashReturnTo('/pratiche/p-1', null);
    keepReturnToOnlyFor('alice');
    expect(takeReturnTo()).toBeNull();

    stashReturnTo('/pratiche/p-1', 'alice');
    const kept = JSON.parse(sessionStorage.getItem('vlx:return-to')!);
    sessionStorage.setItem('vlx:return-to', JSON.stringify({ ...kept, at: Date.now() - RETURN_TO_LIFETIME_MS - 1 }));
    expect(takeReturnTo()).toBeNull();

    // An address kept the old way (a plain string) is spent, not used.
    sessionStorage.setItem('vlx:return-to', '/pratiche');
    expect(takeReturnTo()).toBeNull();
    expect(sessionStorage.getItem('vlx:return-to')).toBeNull();
  });
});
