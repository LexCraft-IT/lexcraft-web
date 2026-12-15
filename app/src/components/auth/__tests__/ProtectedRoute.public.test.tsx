import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: false, loading: false, user: null, retrying: false }) }));
const place = vi.hoisted(() => ({ surface: 'web' as 'web' | 'app' | undefined }));
vi.mock('../../../hooks/useSurface', () => ({ useSurface: () => place.surface }));

import { ProtectedRoute } from '../ProtectedRoute';

function Where() {
  const { pathname } = useLocation();
  return <p data-testid="where">{pathname}</p>;
}

function at(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/norme" element={<Where />} />
        <Route path="/login" element={<Where />} />
        <Route path="*" element={<ProtectedRoute><p>dentro</p></ProtectedRoute>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  place.surface = 'web';
});

describe('ProtectedRoute without an account (G-774)', () => {
  it('opens the search page on the norms read without signing in', () => {
    at('/');
    expect(screen.getByTestId('where')).toHaveTextContent('/norme');
  });

  it('keeps every other page, and the search with a query, behind the sign-in', () => {
    at('/pratiche');
    expect(screen.getByTestId('where')).toHaveTextContent('/login');
  });

  it('keeps the search with a query behind the sign-in', () => {
    at('/?q=2043');
    expect(screen.getByTestId('where')).toHaveTextContent('/login');
  });

  it('sends to the sign-in in the desktop app, which has no page for readers without an account', () => {
    place.surface = 'app';
    at('/');
    expect(screen.getByTestId('where')).toHaveTextContent('/login');
  });
});
