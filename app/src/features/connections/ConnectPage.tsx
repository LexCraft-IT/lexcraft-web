import { useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Link2, ShieldAlert } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { CARD_RADIUS } from '../../components/ui/controlStyles';
import { cn } from '../../lib/utils';
import { getErrorMessage } from '../../utils/errors';
import { ONLINE_PRIVACY_SENTENCE } from '../../services/localOnline';
import { connectionsService, type AuthorizationRequestView } from './connectionsService';

type PageState =
  | { status: 'loading' }
  | { status: 'ready'; request: AuthorizationRequestView }
  | { status: 'deciding'; request: AuthorizationRequestView }
  | { status: 'redirecting' }
  | { status: 'error'; message: string };

/** Only an http(s) address may receive the browser: never a script or a data URI. */
function isWebAddress(uri: string): boolean {
  try {
    const { protocol } = new URL(uri);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * The consent page of the authorization server (MCP spike, spec 4.2). An
 * application such as Claude Code sent the browser here through
 * `/oauth/authorize`; the user sees which application, where it sends them
 * back, that nobody verified it, and what it may do, then approves or refuses.
 * Either way the browser goes back to the application. Everything the client
 * chose (its name) is rendered as text.
 */
export function ConnectPage() {
  const [params] = useSearchParams();
  const requestId = params.get('request');
  const [state, setState] = useState<PageState>({ status: 'loading' });
  const [allowDelete, setAllowDelete] = useState(false);
  /** Publishing in the community from the app (G-851): never ticked in advance. */
  const [allowPublish, setAllowPublish] = useState(false);
  const publishWords = useId();
  /** The computer's name as the lawyer leaves it (G-679, D5): the app's neutral one to start with. */
  const [deviceName, setDeviceName] = useState('');

  useEffect(() => {
    if (!requestId) {
      setState({ status: 'error', message: 'Collegamento non valido: manca la richiesta. Riavvia il collegamento dall’applicazione.' });
      return;
    }
    let cancelled = false;
    connectionsService
      .getRequest(requestId)
      .then((request) => {
        if (cancelled) return;
        // The app on a computer never asks to delete: nothing of the deletion box carries over to it.
        setAllowDelete(request.client.kind !== 'desktop' && Boolean(request.deletion?.granted));
        setDeviceName(request.client.name ?? '');
        setState({ status: 'ready', request });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ status: 'error', message: getErrorMessage(error) ?? 'Impossibile leggere la richiesta di collegamento.' });
      });
    return () => {
      cancelled = true;
    };
  }, [requestId]);

  const decide = async (approve: boolean) => {
    if (state.status !== 'ready' || !requestId) return;
    setState({ status: 'deciding', request: state.request });
    try {
      // A new name only for the app on a computer, only when approving, and only when the lawyer changed it.
      const renamed = deviceName.trim();
      const newName = approve && state.request.client.kind === 'desktop' && renamed && renamed !== (state.request.client.name ?? '') ? renamed : undefined;
      const consented = approve && allowPublish ? state.request.community?.version : undefined;
      const { redirectTo } = newName || consented !== undefined
        ? await connectionsService.decide(requestId, approve, approve && allowDelete, newName, ...(consented !== undefined ? [consented] : []))
        : await connectionsService.decide(requestId, approve, approve && allowDelete);
      if (!isWebAddress(redirectTo)) throw new Error('Indirizzo di ritorno non valido.');
      setState({ status: 'redirecting' });
      window.location.assign(redirectTo);
    } catch (error: unknown) {
      setState({ status: 'error', message: getErrorMessage(error) ?? 'Impossibile registrare la decisione.' });
    }
  };

  // The desktop app on one computer (G-659): one screen of its own, without the AI application's warnings.
  const desktop = (state.status === 'ready' || state.status === 'deciding') && state.request.client.kind === 'desktop';

  return (
    <main className="min-h-svh flex items-center justify-center bg-slate-50 dark:bg-slate-900 px-4 py-10">
      {/* `Card`'s box (LC116): a region named by its heading, as the `section` it was. */}
      <Card role="region" aria-labelledby="connect-title" className="w-full max-w-lg p-6 shadow-sm">
        <h1 id="connect-title" className="flex items-center gap-2 text-lg font-semibold text-slate-900 dark:text-slate-50">
          <Link2 size={20} aria-hidden /> {desktop ? 'Collega questo computer a LexCraft' : 'Collegare un’applicazione a LexCraft'}
        </h1>

        {state.status === 'loading' && <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Caricamento della richiesta…</p>}

        {state.status === 'redirecting' && (
          <p role="status" className="mt-4 text-sm text-slate-600 dark:text-slate-300">
            Decisione registrata. Ritorno all’applicazione… Se non succede nulla, puoi chiudere questa finestra.
          </p>
        )}

        {state.status === 'error' && (
          <p role="alert" className={cn('mt-4 flex items-start gap-2 bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300', CARD_RADIUS)}>
            <AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden />
            <span>{state.message}</span>
          </p>
        )}

        {desktop && (state.status === 'ready' || state.status === 'deciding') && (
          <div className="mt-4 space-y-4">
            <Input
              label="Nome di questo computer"
              value={deviceName}
              maxLength={80}
              placeholder="LexCraft — Mac"
              helperText="Lo vedrai in Impostazioni → Applicazioni collegate. Evita il tuo nome o quello dello studio."
              onChange={(event) => setDeviceName(event.target.value)}
              disabled={state.status === 'deciding'}
            />

            <div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">L’app potrà:</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
                {state.request.scopes.map((scope) => (
                  <li key={scope.scope}>{scope.label}</li>
                ))}
              </ul>
            </div>

            {state.request.community && (
              <div className={cn('space-y-2 border border-slate-200 p-3 text-sm text-slate-600 dark:border-slate-700 dark:text-slate-300', CARD_RADIUS)}>
                <label className="flex items-start gap-2 font-semibold text-slate-800 dark:text-slate-100">
                  {/* bare-input: a permission to grant is a checkbox (its role and its label read as one), not a switch. */}
                  <input
                    type="checkbox"
                    className="mt-0.5 dark:[color-scheme:dark]"
                    checked={allowPublish}
                    onChange={(event) => setAllowPublish(event.target.checked)}
                    disabled={state.status === 'deciding'}
                    aria-describedby={publishWords}
                  />
                  <span>{state.request.community.label}</span>
                </label>
                {/* The owner's approved words, the server's, whole: nothing is folded away. */}
                <div id={publishWords} className="space-y-2">
                  <p>{state.request.community.intro}</p>
                  <ul className="list-disc space-y-1 pl-5">
                    {state.request.community.points.map((point) => (
                      <li key={point.strong}><strong className="font-semibold">{point.strong}</strong>{point.text}</li>
                    ))}
                  </ul>
                  <p>{state.request.community.closing}</p>
                </div>
              </div>
            )}

            <p
              role="note"
              aria-label="Dati personali"
              className={cn('flex items-start gap-2 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300', CARD_RADIUS)}
            >
              <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>{ONLINE_PRIVACY_SENTENCE}</span>
            </p>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Vai avanti solo se hai appena premuto «Collega» nell’app. Puoi togliere il collegamento in qualsiasi momento da Impostazioni → Applicazioni collegate.
            </p>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => void decide(false)} disabled={state.status === 'deciding'}>
                Annulla
              </Button>
              <Button onClick={() => void decide(true)} loading={state.status === 'deciding'} disabled={state.status === 'deciding'}>
                Collega
              </Button>
            </div>
          </div>
        )}

        {!desktop && (state.status === 'ready' || state.status === 'deciding') && (
          <div className="mt-4 space-y-4">
            <div>
              <p className="text-sm text-slate-500 dark:text-slate-400">L’applicazione</p>
              <p className="text-base font-semibold text-slate-900 dark:text-slate-50 break-words">
                {state.request.client.name ?? 'Applicazione senza nome'}
              </p>
              {/* An application known by the address of its document (CIMD): the host that publishes it is the one
                  thing about it that it did not simply say of itself. */}
              {state.request.client.idHost && (
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Si presenta con il documento pubblicato da <span className="font-mono break-all">{state.request.client.idHost}</span>.
                </p>
              )}
              <p className="text-sm text-slate-600 dark:text-slate-300">
                chiede di accedere al tuo account. Dopo la tua decisione tornerai a{' '}
                <span className="font-mono">{state.request.client.redirectHost}</span>.
              </p>
            </div>

            {state.request.client.registeredAutomatically && (
              <p className={cn('flex items-start gap-2 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300', CARD_RADIUS)}>
                <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
                {state.request.client.idHost ? (
                  <span>
                    Applicazione non verificata: il nome è quello dichiarato nel documento pubblicato da{' '}
                    <span className="font-mono break-all">{state.request.client.idHost}</span>.
                    {state.request.client.loopbackRedirect && ' Dopo il consenso l’accesso passa a un programma su questo computer, che LexCraft non può riconoscere.'}{' '}
                    Autorizza solo se hai appena avviato tu il collegamento.
                  </span>
                ) : (
                  <span>
                    Applicazione registrata automaticamente, non verificata: il nome lo ha scelto l’applicazione stessa.
                    Autorizza solo se hai appena avviato tu il collegamento.
                  </span>
                )}
              </p>
            )}

            <div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Potrà:</p>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
                {state.request.scopes.map((scope) => (
                  <li key={scope.scope}>{scope.label}</li>
                ))}
              </ul>
            </div>

            {state.request.deletion && (
              <label className={cn('flex items-start gap-2 border border-slate-200 p-3 text-sm text-slate-700 dark:border-slate-700 dark:text-slate-200', CARD_RADIUS)}>
                {/* bare-input: a permission to grant is a checkbox (its role and its label read as one), not a switch. */}
                <input
                  type="checkbox"
                  className="mt-0.5 dark:[color-scheme:dark]"
                  checked={allowDelete}
                  onChange={(event) => setAllowDelete(event.target.checked)}
                  disabled={state.status === 'deciding'}
                />
                <span>{state.request.deletion.label}</span>
              </label>
            )}

            <p
              role="note"
              aria-label="Dati personali"
              className={cn('flex items-start gap-2 bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/30 dark:text-amber-300', CARD_RADIUS)}
            >
              <ShieldAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                <span className="font-semibold">Dati personali:</span> secondo i permessi qui sopra, l’app leggerà
                i nomi dei tuoi dossier di studio, i titoli e i riferimenti delle voci, il testo delle norme e delle sentenze, le tue note,
                le tue schede e i tuoi percorsi di studio, e li passerà al servizio di intelligenza artificiale che usa. Le pratiche restano fuori: stanno solo
                nell’app LexCraft sul computer. Nei testi che l’app legge non scrivere dati personali dei clienti, oppure autorizza solo app AI di cui ti fidi.
              </span>
            </p>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Puoi revocare il collegamento, o togliergli il permesso di eliminare, in qualsiasi momento da Impostazioni → Applicazioni collegate.
            </p>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => void decide(false)} disabled={state.status === 'deciding'}>
                Rifiuta
              </Button>
              <Button onClick={() => void decide(true)} loading={state.status === 'deciding'} disabled={state.status === 'deciding'}>
                Autorizza
              </Button>
            </div>
          </div>
        )}
      </Card>
    </main>
  );
}
