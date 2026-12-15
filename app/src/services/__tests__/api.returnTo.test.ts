import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleUnauthenticated } from '../api';
import { isAuthenticated, isSessionKnown } from '../authService';

// jsdom cannot navigate: stand in for window.location, so the redirect can be read.
const realLocation = window.location;

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('location', {
    pathname: '/sentenze/cassazione/99999/2024',
    search: '?sezione=3',
    hash: '',
    href: 'http://localhost/sentenze/cassazione/99999/2024?sezione=3',
  });
});

afterEach(() => {
  vi.stubGlobal('location', realLocation);
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
});

describe('handleUnauthenticated', () => {
  it('keeps the address the reader was on, forgets the session and sends them to the login', () => {
    handleUnauthenticated();
    // Kept with whose session ended and when (G-678 §6 #15).
    expect(JSON.parse(sessionStorage.getItem('vlx:return-to')!)).toMatchObject({ path: '/sentenze/cassazione/99999/2024?sezione=3' });
    expect(window.location.href).toBe('/login');
    expect([isSessionKnown(), isAuthenticated()]).toEqual([true, false]);
  });
});
