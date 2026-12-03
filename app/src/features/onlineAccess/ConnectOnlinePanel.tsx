import { useEffect } from 'react';
import { CheckCircle2, Link2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { useOnlineSignIn } from '../../hooks/useOnlineSignIn';
import { ONLINE_PRIVACY_SENTENCE } from '../../services/localOnline';

/** How long «Collegato a LexCraft online» stays before the search that failed runs again. */
export const CONNECTED_MOMENT_MS = 1200;

interface ConnectOnlinePanelProps {
  /** Runs the request that failed, once the sign-in is in (the search again). */
  onConnected: () => void;
  className?: string;
}

/**
 * What the desktop app shows where a source request failed with `online_sign_in` (G-659, contract §7.5): the app is
 * not yet signed in to LexCraft online, which the public sources go through. «Collega» asks the app to open the
 * browser for the sign-in; the panel waits (the hook polls the app's local server) and, once it is in, runs the
 * request again by itself.
 */
export function ConnectOnlinePanel({ onConnected, className }: ConnectOnlinePanelProps) {
  const { phase, start } = useOnlineSignIn((state) => state.signedIn, { checkFirst: true });

  useEffect(() => {
    if (phase !== 'connected') return undefined;
    const timer = window.setTimeout(onConnected, CONNECTED_MOMENT_MS);
    return () => window.clearTimeout(timer);
    // `onConnected` is the caller's closure of the request: it must not restart the moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const asking = phase === 'idle' || phase === 'starting' || phase === 'failed' || phase === 'timeout';

  return (
    <Card role="region" aria-label="Collega LexCraft online" className={className ?? 'w-full max-w-md p-4 shadow-lg'}>
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-primary-50 text-primary-600 dark:bg-primary-900/20 dark:text-primary-400">
          {phase === 'connected' ? <CheckCircle2 size={20} aria-hidden /> : <Link2 size={20} aria-hidden />}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          {phase === 'connected' ? (
            <p role="status" className="pt-2 text-sm font-semibold text-slate-900 dark:text-white">
              Collegato a LexCraft online
            </p>
          ) : phase === 'waiting' ? (
            <p role="status" className="pt-2 text-sm font-semibold text-slate-900 dark:text-white">
              Completa l’accesso nel browser…
            </p>
          ) : phase === 'unavailable' ? (
            <p role="alert" className="pt-2 text-sm text-slate-700 dark:text-slate-200">
              Questa copia di LexCraft non ha un collegamento online.
            </p>
          ) : (
            <>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Collega LexCraft al tuo account per cercare norme e sentenze.
              </p>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">{ONLINE_PRIVACY_SENTENCE}</p>
              {phase === 'failed' && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                  Non sono riuscito ad avviare l’accesso. Riprova.
                </p>
              )}
              {phase === 'timeout' && (
                <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                  L’accesso non è stato completato. Riprova.
                </p>
              )}
            </>
          )}
          {asking && (
            <Button size="sm" onClick={() => void start()} loading={phase === 'starting'}>
              Collega
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
