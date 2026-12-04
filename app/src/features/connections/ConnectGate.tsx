import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Link2 } from 'lucide-react';
import { LoginForm } from '../../components/auth/LoginForm';
import { SessionKeptUnreachable, SessionLoading } from '../../components/auth/ProtectedRoute';
import { Card } from '../../components/ui/Card';
import { LexCraftLogo } from '../../components/ui/LexCraftLogo';
import { useAuth } from '../../hooks/useAuth';
import { ConnectPage } from './ConnectPage';

/**
 * The route of the consent page: signed in, the page itself; not signed in, the sign-in form on this very page, and the
 * consent in place once it is done (G-659), with no detour through `/login`. Which kind of application asks is known
 * only to a signed-in user (the request is read with the session), so every request meets the same form here, MCP
 * applications' included: it is what `ProtectedRoute` and the sign-in page did, on one address. The session checks are
 * `ProtectedRoute`'s.
 */
export function ConnectGate() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  // A request in flight: only the sign-in form's own, never the check of the session `useAuth` runs on mounting.
  const [busy, setBusy] = useState(false);

  // `useAuth` also says «loading» while a sign-in is in flight: the form stays on screen for it.
  if (auth.loading && !busy) return <SessionLoading retrying={auth.retrying} />;

  if (auth.isAuthenticated) {
    if (!auth.user) return <SessionKeptUnreachable />;
    return <ConnectPage />;
  }

  return (
    <main className="min-h-svh flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4 py-10">
      <Card role="region" aria-labelledby="connect-sign-in-title" className="w-full max-w-lg p-6 shadow-sm">
        <LexCraftLogo className="mb-4 block h-auto w-[160px]" />
        <h1 id="connect-sign-in-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
          <Link2 size={20} aria-hidden /> Accedi a LexCraft per continuare
        </h1>
        <p className="mb-5 mt-1 text-sm text-slate-600 dark:text-slate-300">Dopo l’accesso potrai decidere il collegamento.</p>
        <LoginForm
          auth={{ login: auth.login, loading: busy, error: auth.error }}
          onBusy={setBusy}
          // Signed in: `useAuth` now holds the user, and this gate draws the consent where the form was.
          onSignedIn={() => {}}
          onSwitch={() => navigate('/register', { state: { from: location } })}
        />
      </Card>
    </main>
  );
}
