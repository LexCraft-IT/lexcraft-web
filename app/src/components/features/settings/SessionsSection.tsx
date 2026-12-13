import { useCallback, useEffect, useRef, useState } from 'react';
import { LogOut, MonitorSmartphone } from 'lucide-react';
import { accountService, type WebSession } from '../../../services/accountService';
import { useAuth } from '../../../hooks/useAuth';
import { getErrorMessage } from '../../../utils/errors';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/Button';
import { CARD_RADIUS, CONTROL_BORDER } from '../../ui/controlStyles';
import { WireConfirm } from '../../ui/wireConfirm/WireConfirm';

type ListState =
  | { status: 'loading' }
  | { status: 'ready'; sessions: WebSession[] }
  | { status: 'error'; message: string };

/** What a confirmation is about: one session, or all of them. */
type Asked = { kind: 'one'; session: WebSession } | { kind: 'all' };

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('it-IT', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** The session in use first; the others stay as the server gives them, the most recently used first. */
const currentFirst = (sessions: WebSession[]) => [...sessions.filter((s) => s.current), ...sessions.filter((s) => !s.current)];

/**
 * «Dispositivi e sessioni»: where the account is open on the web, which of them is this one, and how to close one or
 * all. Closing this one alone is «Esci» in the sidebar, so its row has no button. The connected applications are not
 * sessions: they keep their access until they are revoked in their own part, and the section says so.
 */
export function SessionsSection() {
  const { logoutAll } = useAuth();
  const [state, setState] = useState<ListState>({ status: 'loading' });
  const [message, setMessage] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  // The sessions being closed, or closed and waiting for their «Chiusa ✓» to go: their button does not answer twice.
  const [closing, setClosing] = useState<string[]>([]);
  // Those closed, oldest first: each row goes when its own tick has been said.
  const closedQueue = useRef<string[]>([]);
  const [open, setOpen] = useState(false);
  // Kept while the confirmation leaves, so its words do not empty.
  const [asked, setAsked] = useState<Asked | null>(null);
  const [from, setFrom] = useState<HTMLElement | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const load = useCallback(
    () =>
      accountService.listSessions().then(
        (sessions): ListState => ({ status: 'ready', sessions: currentFirst(sessions) }),
        (error: unknown): ListState => ({ status: 'error', message: getErrorMessage(error) ?? 'Impossibile leggere le sessioni aperte.' }),
      ),
    [],
  );

  useEffect(() => {
    let live = true;
    void load().then((next) => live && setState(next));
    return () => {
      live = false;
    };
  }, [load]);

  const retry = () => {
    setState({ status: 'loading' });
    // «Riprova» goes as it is pressed: the focus stays in the section.
    boxRef.current?.focus({ preventScroll: true });
    void load().then(setState);
  };

  const ask = (next: Asked, button: HTMLElement) => {
    setMessage(null);
    setFailure(null);
    setAsked(next);
    setFrom(button);
    setOpen(true);
  };

  const closeOne = async (session: WebSession): Promise<string | null> => {
    setClosing((ids) => [...ids, session.id]);
    try {
      await accountService.endSession(session.id);
      setMessage(`Sessione chiusa: ${session.label}.`);
    } catch (error: unknown) {
      // 404: it had ended meanwhile (closed there, or expired). What was asked is so: the row goes.
      if ((error as { status?: unknown } | null)?.status !== 404) {
        setClosing((ids) => ids.filter((id) => id !== session.id));
        setFailure(getErrorMessage(error) ?? 'Impossibile chiudere la sessione.');
        return null;
      }
      setMessage(`La sessione era già chiusa: ${session.label}.`);
    }
    closedQueue.current.push(session.id);
    return 'Chiusa';
  };

  const closeAll = async (): Promise<null> => {
    setLeaving(true);
    try {
      // On success the page leaves for the sign-in.
      await logoutAll();
    } catch (error: unknown) {
      setLeaving(false);
      // No answer does not say whether the server did it: the words promise neither.
      setFailure(`Non risulta l’uscita da tutti i dispositivi. ${getErrorMessage(error) ?? 'Riprova tra poco.'}`);
    }
    return null;
  };

  const confirm = async (): Promise<string | null> => {
    setOpen(false);
    if (!asked) return null;
    return asked.kind === 'all' ? closeAll() : closeOne(asked.session);
  };

  // The closed session's row goes; the focus it held goes to the next «Chiudi», else to the section's box.
  const dropClosed = () => {
    const id = closedQueue.current.shift();
    if (!id) return;
    const buttons = [...(boxRef.current?.querySelectorAll<HTMLButtonElement>('[data-session]') ?? [])];
    const at = buttons.findIndex((button) => button.dataset.session === id);
    const lost = boxRef.current?.contains(document.activeElement) || document.activeElement === document.body;
    setState((current) =>
      current.status === 'ready' ? { status: 'ready', sessions: current.sessions.filter((s) => s.id !== id) } : current,
    );
    setClosing((ids) => ids.filter((other) => other !== id));
    if (lost) (buttons[at + 1] ?? buttons[at - 1] ?? boxRef.current)?.focus({ preventScroll: true });
  };

  const sessions = state.status === 'ready' ? state.sessions : [];

  return (
    <div>
      <h3 className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">Dispositivi e sessioni</h3>
      <div ref={boxRef} tabIndex={-1} className={cn('space-y-3 p-3 focus:outline-none', CARD_RADIUS, CONTROL_BORDER)}>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          I browser in cui il tuo account è aperto. Se non ne riconosci uno, chiudilo e cambia la password.
        </p>

        {state.status === 'loading' && <p role="status" className="text-xs text-slate-500 dark:text-slate-400">Caricamento…</p>}

        {state.status === 'error' && (
          <div className="space-y-2">
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">{state.message}</p>
            <Button type="button" variant="secondary" size="sm" className="min-h-[44px] md:min-h-9" onClick={retry}>Riprova</Button>
          </div>
        )}

        {state.status === 'ready' && sessions.length === 0 && (
          <p className="text-xs text-slate-500 dark:text-slate-400">Nessuna sessione aperta da mostrare.</p>
        )}

        {sessions.length > 0 && (
          <ul aria-label="Sessioni aperte" className="space-y-2">
            {sessions.map((session) => (
              <li key={session.id} className={cn('flex items-center justify-between gap-3 bg-slate-50 p-2 dark:bg-slate-800', CARD_RADIUS)}>
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium text-slate-800 dark:text-slate-100">{session.label}</p>
                  {session.current && <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">Questo dispositivo, in uso ora</p>}
                  <p className="text-xs text-slate-600 dark:text-slate-300">Accesso: {formatDate(session.created_at)}</p>
                  {!session.current && <p className="text-xs text-slate-600 dark:text-slate-300">Ultimo uso: {formatDate(session.last_used_at)}</p>}
                </div>
                {!session.current && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="min-h-[44px] shrink-0 md:min-h-9"
                    data-session={session.id}
                    disabled={leaving || closing.includes(session.id)}
                    onClick={(event) => ask({ kind: 'one', session }, event.currentTarget)}
                    // Two browsers alike have the same label: the sign-in tells them apart.
                    aria-label={`Chiudi la sessione ${session.label}, accesso del ${formatDate(session.created_at)}`}
                  >
                    Chiudi
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}

        {/* There even when the list cannot be read: who fears for the account must be able to close everything. */}
        {state.status !== 'loading' && (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            icon={<LogOut size={16} aria-hidden />}
            loading={leaving}
            onClick={(event) => ask({ kind: 'all' }, event.currentTarget)}
          >
            Esci da tutti i dispositivi
          </Button>
        )}

        <p className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
          <MonitorSmartphone size={14} aria-hidden className="mt-0.5 shrink-0" />
          <span>L’app sul computer e le app AI non sono in questo elenco: si scollegano da «Applicazioni collegate».</span>
        </p>

        {message && <p role="status" className="text-xs text-slate-600 dark:text-slate-300">{message}</p>}
        {failure && <p role="alert" className="text-xs text-red-700 dark:text-red-300">{failure}</p>}
      </div>

      <WireConfirm
        open={open}
        variant="danger"
        title={asked?.kind === 'all' ? 'Uscire da tutti i dispositivi?' : 'Chiudere la sessione?'}
        message={
          asked?.kind === 'all'
            ? 'Il tuo account si chiude in ogni browser, compreso questo: dovrai accedere di nuovo. Le applicazioni collegate restano collegate.'
            : asked
              ? `${asked.session.label}: per usare di nuovo LexCraft da lì servirà la password.`
              : ''
        }
        confirmLabel={asked?.kind === 'all' ? 'Esci da tutti' : 'Chiudi'}
        onConfirm={confirm}
        origin={from}
        onOutcomeDone={dropClosed}
        onCancel={() => setOpen(false)}
      />
    </div>
  );
}
