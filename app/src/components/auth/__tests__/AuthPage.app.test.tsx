import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ login: vi.fn(), loading: false, error: null }) }));
const enterLocalProfile = vi.fn();
vi.mock('../../../services/authService', () => ({ isSessionKnown: () => true, getSignupStatus: async () => ({ open: true }), register: vi.fn(), resendVerification: vi.fn(), enterLocalProfile: () => enterLocalProfile() }));
const place = vi.hoisted(() => ({ surface: 'app' as 'web' | 'app' | undefined }));
vi.mock('../../../hooks/useSurface', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../hooks/useSurface')>()),
  useSurface: () => place.surface,
}));

import { renderAuth } from './renderAuth';

beforeEach(() => {
  enterLocalProfile.mockReset();
  place.surface = 'app';
});

// T201 (Luca, 17/12): in the desktop app the sign-in page was a dead end. Its form sent the password to a local server
// that has no sign-in, and the answer said only that none was needed. Now the app's page leads back into the local profile.
describe('AuthPage in the desktop app', () => {
  it('offers «Entra nel profilo locale», which leads back in without a password', () => {
    renderAuth('/login');
    fireEvent.click(screen.getByRole('button', { name: 'Entra nel profilo locale' }));
    expect(enterLocalProfile).toHaveBeenCalledTimes(1);
  });

  it('has no sign-in or sign-up form, and no page for readers without an account', () => {
    renderAuth('/register');
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(document.querySelector('input')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Cerca una norma senza accedere' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Privacy' })).toBeInTheDocument();
  });

  it('keeps the forms on the web', () => {
    place.surface = 'web';
    renderAuth('/login');
    expect(screen.getByRole('tablist', { name: 'Accedi o registrati' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Entra nel profilo locale' })).toBeNull();
  });
});
