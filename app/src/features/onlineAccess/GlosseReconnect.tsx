import { useEffect, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { useOnlineSignIn } from '../../hooks/useOnlineSignIn';
import {
  PRACTICES_STAY_SENTENCE,
  getLocalChoices,
  getOnlineState,
  glosseTurnedOff,
  openSourcesChoice,
  type LocalChoices,
  type OnlineState,
} from '../../services/localOnline';

interface GlosseReconnectProps {
  /** The app now may read the community's glosse: read them again. */
  onReconnected: () => void;
}

/**
 * Under the quiet note that the glosse live on the web (G-659, contract §7.5), in the desktop app: the way to read them
 * here, by what keeps them away (T201, spec 2026-12-17-desktop-connect-online-account-design):
 * - the lawyer turned the glosse off at first start (or has not chosen, with the sources read on the computer): said, with
 *   «Fonti e dati…», where the choice is changed; never a sign-in, which would not bring them;
 * - the app is not connected to an account: «Collega», and the glosse are read once it is;
 * - connected with a sign-in that does not reach the glosse: «Ricollega».
 * Nothing is drawn when the app's state cannot be read (the web online has no such route) or no origin is configured. A
 * core that does not say the choices is taken as one that leaves the glosse on.
 */
export function GlosseReconnect({ onReconnected }: GlosseReconnectProps) {
  const [state, setState] = useState<OnlineState | null>(null);
  // `undefined` until read: nothing is drawn before, so «Collega» never shows for a moment where the choice is off.
  const [choices, setChoices] = useState<LocalChoices | null | undefined>(undefined);
  const [choosing, setChoosing] = useState<'idle' | 'asked' | 'failed'>('idle');
  // Not connected: done once connected (a sign-in without the glosse' scope then shows «Ricollega», the panel reading
  // again); connected without the glosse: done once they are in reach.
  const { phase, start, reopen } = useOnlineSignIn((next) => (state?.signedIn ? next.glosse : next.signedIn));

  useEffect(() => {
    let cancelled = false;
    getOnlineState()
      .then((read) => { if (!cancelled) setState(read); })
      .catch(() => { /* no state: no link */ });
    void getLocalChoices().then((read) => { if (!cancelled) setChoices(read); });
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
  if (!state?.available || choices === undefined) return null;

  // The lawyer's choice first: with the glosse off, connected or not, only «Fonti e dati…» brings them.
  if (choices && glosseTurnedOff(choices)) {
    const choose = () => {
      setChoosing('asked');
      openSourcesChoice().catch(() => setChoosing('failed'));
    };
    return (
      <div className="mt-1 space-y-1">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          {choices.glosse === 'off' ? 'Hai scelto di non leggere le glosse della comunità.' : 'Non hai ancora scelto di leggere le glosse della comunità.'} Puoi cambiarlo in Fonti e dati.
        </p>
        <Button type="button" variant="link" onClick={choose}>Fonti e dati…</Button>
        {choosing === 'failed' && (
          <p role="alert" className="text-xs text-red-700 dark:text-red-300">Non sono riuscito ad aprire Fonti e dati. Riprova.</p>
        )}
      </div>
    );
  }

  if (state.glosse) return null;
  const failure = (phase === 'failed' || phase === 'timeout') && (
    <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
      {phase === 'failed' ? 'Non sono riuscito ad avviare l’accesso. Riprova.' : 'L’accesso non è stato completato. Riprova.'}
    </p>
  );
  if (!state.signedIn) {
    return (
      <div className="mt-1 space-y-1">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Collega il tuo account LexCraft per vedere le glosse della comunità{state.publishOffered ? '.' : '; si scrivono sul web di LexCraft.'} {PRACTICES_STAY_SENTENCE}
        </p>
        <Button type="button" variant="link" onClick={() => void start()} loading={phase === 'starting'}>
          Collega
        </Button>
        {failure}
      </div>
    );
  }
  return (
    <div className="mt-1">
      <Button type="button" variant="link" onClick={() => void start()} loading={phase === 'starting'}>
        Ricollega LexCraft per leggerle qui
      </Button>
      {failure}
    </div>
  );
}
