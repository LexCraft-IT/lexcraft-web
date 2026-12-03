import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { useOnlineSignIn } from '../../hooks/useOnlineSignIn';
import { getOnlineState, type OnlineState } from '../../services/localOnline';

interface GlosseReconnectProps {
  /** The app now may read the community's glosse: read them again. */
  onReconnected: () => void;
}

/**
 * Under the quiet note that the glosse live on the web (G-659, contract §7.5): in the desktop app, signed in to LexCraft
 * online but with a sign-in that does not reach the glosse, a link signs in again so they can be read here. Nothing is
 * drawn when the app's state cannot be read (the web online has no such route), when no origin is configured or when
 * the app is not signed in at all (the search's panel asks for that).
 */
export function GlosseReconnect({ onReconnected }: GlosseReconnectProps) {
  const [state, setState] = useState<OnlineState | null>(null);
  const { phase, start, reopen } = useOnlineSignIn((next) => next.glosse);

  useEffect(() => {
    let cancelled = false;
    getOnlineState()
      .then((read) => { if (!cancelled) setState(read); })
      .catch(() => { /* no state: no link */ });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (phase === 'connected') onReconnected();
    // `onReconnected` is the caller's closure: it must not run the reload again when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (phase === 'connected') return null;
  if (phase === 'waiting') {
    return (
      <div className="mt-1">
        <p role="status" className="text-xs text-slate-600 dark:text-slate-300">Completa l’accesso nel browser…</p>
        <Button type="button" variant="link" size="sm" onClick={reopen}>Riapri il browser</Button>
      </div>
    );
  }
  if (!state?.available || !state.signedIn || state.glosse) return null;
  return (
    <div className="mt-1">
      <Button type="button" variant="link" onClick={() => void start()} loading={phase === 'starting'}>
        Ricollega LexCraft per leggerle qui
      </Button>
      {(phase === 'failed' || phase === 'timeout') && (
        <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
          {phase === 'failed' ? 'Non sono riuscito ad avviare l’accesso. Riprova.' : 'L’accesso non è stato completato. Riprova.'}
        </p>
      )}
    </div>
  );
}
