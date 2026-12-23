import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '../../ui/Button';
import { checkForUpdates } from '../../../services/localUpdates';
import type { LocalAbout } from './versionAbout';

/**
 * «Cerca aggiornamenti» (Guglielmo, 23/12), beside the version installed: in the desktop app, and only in a build that
 * updates itself. The outcome is the app's to say, in its own window: here only that it was asked, or that it could not be.
 */
export function AppUpdates({ app }: { app: LocalAbout | undefined }) {
  const [state, setState] = useState<'idle' | 'asking' | 'asked' | 'failed'>('idle');
  if (app?.updates !== true) return null;
  const ask = async () => {
    setState('asking');
    try {
      await checkForUpdates();
      setState('asked');
    } catch (error) {
      console.error('The app could not be asked for updates:', (error as { status?: unknown } | null)?.status ?? 'no answer');
      setState('failed');
    }
  };
  return (
    <div className="mt-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {app.app && <p className="text-sm text-slate-700 dark:text-slate-300">Versione installata: {app.app}</p>}
        <Button type="button" variant="secondary" icon={<RefreshCw size={16} aria-hidden />} loading={state === 'asking'} onClick={() => void ask()}>
          Cerca aggiornamenti
        </Button>
      </div>
      <p role="status" className="text-xs text-slate-600 dark:text-slate-400">
        {state === 'asked' && 'Richiesta inviata: LexCraft risponde in una finestra.'}
        {state === 'failed' && 'La richiesta non è arrivata all’app. Riprova.'}
      </p>
    </div>
  );
}
